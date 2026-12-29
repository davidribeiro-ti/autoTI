import net from 'node:net';
import tls from 'node:tls';
import dgram from 'node:dgram';
import fs from 'node:fs';
import crypto from 'node:crypto';
import dns from 'node:dns/promises';
import vm from 'node:vm';
import { exec } from 'node:child_process';
import { promisify } from 'node:util';
import path from 'node:path';
import nodemailer from 'nodemailer';
import { Client as SSHClient } from 'ssh2';
import { resolveValue } from '../engine/template.js';
import {
  DATA_DIR,
  appendAuditLog,
  createApproval,
  getCredential,
  getWorkflow,
  listWorkflows,
  saveGlpiTicket,
} from '../storage.js';
import { NODE_CATEGORIES, NODE_CATALOG } from './catalog.js';

export { NODE_CATEGORIES, NODE_CATALOG };

const execAsync = promisify(exec);

function safeJsonParse(str, fallback = {}) {
  if (typeof str !== 'string') return str ?? fallback;
  if (!str.trim()) return fallback;
  try {
    return JSON.parse(str);
  } catch {
    return fallback;
  }
}

function mergeCredential(config) {
  if (!config.credentialId) return config;
  const cred = getCredential(config.credentialId);
  if (!cred?.data) return config;
  return {
    ...cred.data,
    ...Object.fromEntries(Object.entries(config).filter(([, v]) => v !== '' && v !== undefined)),
  };
}

function checkTcp(host, port, timeoutMs) {
  return new Promise((resolve) => {
    const start = Date.now();
    const socket = new net.Socket();
    let settled = false;

    const done = (ok, error = null) => {
      if (settled) return;
      settled = true;
      socket.destroy();
      resolve({ ok, host, port: Number(port), latencyMs: Date.now() - start, error });
    };

    socket.setTimeout(timeoutMs);
    socket.once('connect', () => done(true));
    socket.once('timeout', () => done(false, `Timeout após ${timeoutMs}ms`));
    socket.once('error', (err) => done(false, err.message));
    socket.connect(Number(port), host);
  });
}

function runSshCommand({ host, port, username, password, privateKey, command, timeoutMs }) {
  return new Promise((resolve, reject) => {
    const conn = new SSHClient();
    let stdout = '';
    let stderr = '';
    let settled = false;

    const timer = setTimeout(() => {
      if (!settled) {
        settled = true;
        conn.end();
        reject(new Error(`SSH timeout após ${timeoutMs}ms em ${host}:${port}`));
      }
    }, timeoutMs);

    conn
      .on('ready', () => {
        conn.exec(command, (err, stream) => {
          if (err) {
            clearTimeout(timer);
            settled = true;
            conn.end();
            return reject(err);
          }
          stream
            .on('close', (code) => {
              clearTimeout(timer);
              if (!settled) {
                settled = true;
                conn.end();
                resolve({ host, port: Number(port), command, exitCode: code ?? 0, stdout: stdout.trim(), stderr: stderr.trim() });
              }
            })
            .on('data', (chunk) => {
              stdout += chunk.toString();
            });
          stream.stderr.on('data', (chunk) => {
            stderr += chunk.toString();
          });
        });
      })
      .on('error', (err) => {
        clearTimeout(timer);
        if (!settled) {
          settled = true;
          reject(err);
        }
      })
      .connect({
        host,
        port: Number(port) || 22,
        username,
        password: password || undefined,
        privateKey: privateKey || undefined,
        readyTimeout: timeoutMs,
      });
  });
}

async function callAiProvider(config, prompt) {
  const provider = config.provider || 'gemini';
  const model = String(config.model || 'gemini-2.5-flash').trim();

  if (provider === 'gemini') {
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(config.apiKey)}`;
    const res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ contents: [{ parts: [{ text: prompt }] }] }),
    });
    const data = await res.json();
    if (!res.ok) throw new Error(`Gemini API erro (${res.status}): ${JSON.stringify(data)}`);
    return data.candidates?.[0]?.content?.parts?.map((p) => p.text).join('\n') || '';
  }

  if (provider === 'ollama_local') {
    const res = await fetch(config.apiUrl || 'http://localhost:11434/api/generate', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ model, prompt, stream: false }),
    });
    const data = await res.json();
    if (!res.ok) throw new Error(`Ollama erro (${res.status}): ${JSON.stringify(data)}`);
    return data.response || '';
  }

  const res = await fetch(config.apiUrl || 'https://api.openai.com/v1/chat/completions', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${config.apiKey}`,
    },
    body: JSON.stringify({ model, messages: [{ role: 'user', content: prompt }] }),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(`IA API erro (${res.status}): ${JSON.stringify(data)}`);
  return data.choices?.[0]?.message?.content || '';
}

export async function executeNode(node, input, ctx) {
  const logs = [];
  const rawConfig = node.data?.config || {};
  const resolved = resolveValue(rawConfig, ctx);
  const config = mergeCredential(resolved);
  const type = node.data?.nodeType || node.type;

  switch (type) {
    // ==================== TRIGGERS ====================
    case 'manual_trigger': {
      if (ctx.triggerPayload && Object.keys(ctx.triggerPayload).length > 0) {
        logs.push('Iniciado manualmente com payload informado na execução.');
        return { output: ctx.triggerPayload, logs };
      }
      const parsed = safeJsonParse(config.payload, {});
      logs.push('Trigger manual disparado.');
      return { output: parsed, logs };
    }

    case 'webhook_trigger': {
      if (ctx.triggerSource === 'webhook' && ctx.triggerPayload) {
        logs.push(`Webhook recebido em /webhook/${config.path || 'default'}`);
        return { output: ctx.triggerPayload, logs };
      }
      const sample = safeJsonParse(config.samplePayload, {});
      logs.push('Execução manual usando payload de teste do Webhook.');
      return {
        output: {
          ...sample,
          _webhook: { path: `/webhook/${config.path || 'default'}`, method: config.method || 'POST', simulatedManualRun: true },
        },
        logs,
      };
    }

    case 'cron_trigger': {
      const out = {
        scheduledAt: new Date().toISOString(),
        expression: config.expression || '*/5 * * * *',
        timezone: config.timezone || 'America/Sao_Paulo',
        triggerSource: ctx.triggerSource || 'manual',
      };
      logs.push(`Trigger Cron executado (${out.expression}).`);
      return { output: out, logs };
    }

    case 'form_trigger': {
      if (ctx.triggerSource === 'form' && ctx.triggerPayload) {
        logs.push(`Formulário "/form/${config.slug || 'default'}" submetido.`);
        return { output: ctx.triggerPayload, logs };
      }
      const sample = safeJsonParse(config.samplePayload, {});
      logs.push(`Execução manual com payload de teste do formulário "/form/${config.slug || 'default'}".`);
      return {
        output: { ...sample, _form: { slug: config.slug || 'default', title: config.formTitle || 'Formulário autoTI', simulatedManualRun: true } },
        logs,
      };
    }

    case 'imap_trigger': {
      if (ctx.triggerSource === 'imap' && ctx.triggerPayload) {
        logs.push(`E-mail recebido via IMAP (${config.host || 'imap'}).`);
        return { output: ctx.triggerPayload, logs };
      }
      const sample = safeJsonParse(config.sampleEmail, {});
      logs.push(`Trigger IMAP testado com e-mail de exemplo (filtro: "${config.subjectFilter || '*'}").`);
      return {
        output: { ...sample, _imap: { host: config.host, mailbox: config.mailbox || 'INBOX', simulatedManualRun: true } },
        logs,
      };
    }

    // ==================== MONITORING & NETWORK ====================
    case 'health_check':
    case 'monitor_http':
    case 'monitor_tcp_dns': {
      const mode = type === 'monitor_http' ? 'http' : type === 'monitor_tcp_dns' ? config.mode || 'tcp' : config.mode || 'http';
      const target = String(config.target || '').trim();
      const timeoutMs = Math.min(Math.max(Number(config.timeoutMs) || 5000, 500), 30000);
      if (!target) throw new Error('Informe a URL ou Hostname/IP.');

      if (mode === 'tcp') {
        const res = await checkTcp(target, config.port || 443, timeoutMs);
        logs.push(`TCP ${target}:${res.port} -> ${res.ok ? 'ONLINE' : 'OFFLINE'} (${res.latencyMs}ms)`);
        return { output: { mode: 'tcp', target, ...res }, logs };
      }

      if (mode === 'dns') {
        const start = Date.now();
        try {
          const records = await dns.resolve(target);
          const latencyMs = Date.now() - start;
          logs.push(`DNS ${target} resolvido: ${records.join(', ')} (${latencyMs}ms)`);
          return { output: { mode: 'dns', target, ok: true, records, latencyMs }, logs };
        } catch (err) {
          return {
            output: { mode: 'dns', target, ok: false, error: err.message, latencyMs: Date.now() - start },
            logs: [`DNS falhou para ${target}: ${err.message}`],
          };
        }
      }

      const start = Date.now();
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), timeoutMs);
      try {
        const res = await fetch(target, { signal: controller.signal });
        clearTimeout(timer);
        const latencyMs = Date.now() - start;
        const expected = Number(config.expectedStatus) || 200;
        const ok = res.status === expected;
        logs.push(`HTTP ${target} -> ${res.status} (${latencyMs}ms) [esperado: ${expected}]`);
        return { output: { mode: 'http', target, ok, status: res.status, expectedStatus: expected, latencyMs, checkedAt: new Date().toISOString() }, logs };
      } catch (err) {
        clearTimeout(timer);
        const latencyMs = Date.now() - start;
        logs.push(`HTTP ${target} falhou: ${err.message}`);
        return { output: { mode: 'http', target, ok: false, status: 0, error: err.message, latencyMs, checkedAt: new Date().toISOString() }, logs };
      }
    }

    case 'ssl_check': {
      const host = String(config.host || '').replace(/^https?:\/\//i, '').split('/')[0].trim();
      const port = Number(config.port) || 443;
      const warnDays = Number(config.warnDays) || 30;
      const timeoutMs = Math.min(Number(config.timeoutMs) || 5000, 20000);
      if (!host) throw new Error('Informe o hostname no nó Certificado SSL.');

      const result = await new Promise((resolve, reject) => {
        const start = Date.now();
        const socket = tls.connect({ host, port, servername: host, rejectUnauthorized: false }, () => {
          try {
            const cert = socket.getPeerCertificate();
            socket.end();
            if (!cert || !cert.valid_to) return reject(new Error(`Nenhum certificado retornado por ${host}:${port}`));
            const validTo = new Date(cert.valid_to);
            const validFrom = new Date(cert.valid_from);
            const daysRemaining = Math.floor((validTo.getTime() - Date.now()) / (1000 * 60 * 60 * 24));
            resolve({
              host,
              port,
              subject: cert.subject?.CN || host,
              issuer: cert.issuer?.O || cert.issuer?.CN || 'Desconhecido',
              validFrom: validFrom.toISOString(),
              validTo: validTo.toISOString(),
              daysRemaining,
              expired: daysRemaining < 0,
              expiringSoon: daysRemaining <= warnDays,
              ok: daysRemaining > warnDays,
              latencyMs: Date.now() - start,
            });
          } catch (err) {
            socket.destroy();
            reject(err);
          }
        });
        socket.setTimeout(timeoutMs, () => {
          socket.destroy();
          reject(new Error(`Timeout TLS após ${timeoutMs}ms em ${host}:${port}`));
        });
        socket.once('error', (err) => {
          socket.destroy();
          reject(err);
        });
      });

      logs.push(`SSL ${host}: ${result.daysRemaining} dias restantes (vence em ${result.validTo.slice(0, 10)})`);
      return { output: result, logs };
    }

    case 'ssh_command': {
      const host = config.host || '127.0.0.1';
      const command = config.command || 'uptime';
      if (config.simulate) {
        logs.push(`[SIMULAÇÃO SSH] ${config.username || 'root'}@${host}:${config.port || 22} $ ${command}`);
        return {
          output: {
            simulated: true,
            host,
            command,
            exitCode: 0,
            stdout:
              ` 09:42:11 up 47 days,  4:12,  1 user,  load average: 1.84, 1.52, 1.19\n` +
              `Filesystem      Size  Used Avail Use% Mounted on\n` +
              `/dev/sda1        80G   69G   11G  87% /`,
            stderr: '',
          },
          logs,
        };
      }
      const res = await runSshCommand({
        host,
        port: config.port || 22,
        username: config.username || 'root',
        password: config.password,
        privateKey: config.privateKey,
        command,
        timeoutMs: Math.min(Number(config.timeoutMs) || 15000, 60000),
      });
      logs.push(`SSH ${host} concluído com exitCode=${res.exitCode}`);
      return { output: res, logs };
    }

    case 'local_shell': {
      const command = String(config.command || '').trim();
      if (!command) throw new Error('Informe o comando shell para executar.');
      const timeout = Math.min(Number(config.timeoutMs) || 10000, 60000);
      logs.push(`Executando localmente: ${command}`);
      try {
        const { stdout, stderr } = await execAsync(command, { timeout, windowsHide: true });
        return { output: { command, exitCode: 0, stdout: stdout.trim(), stderr: stderr.trim() }, logs };
      } catch (err) {
        return {
          output: { command, exitCode: err.code ?? 1, stdout: (err.stdout || '').trim(), stderr: (err.stderr || err.message || '').trim() },
          logs: [...logs, `Comando retornou exitCode=${err.code ?? 1}`],
        };
      }
    }

    case 'docker_control':
    case 'docker_list_logs':
    case 'docker_control_state': {
      const action = config.action || (type === 'docker_control_state' ? 'restart' : 'ps');
      const container = String(config.container || '').trim();

      if (config.simulate) {
        logs.push(`[SIMULAÇÃO DOCKER] Ação "${action}" ${container ? `em "${container}"` : ''}`);
        if (action === 'ps') {
          return {
            output: {
              simulated: true,
              action,
              containers: [
                { name: 'nginx-proxy', image: 'nginx:1.27-alpine', status: 'Up 14 days (healthy)', ports: '80->80, 443->443' },
                { name: 'postgres-erp', image: 'postgres:16', status: 'Up 14 days (healthy)', ports: '5432/tcp' },
                { name: 'zabbix-agent', image: 'zabbix/zabbix-agent2', status: 'Up 14 days', ports: '10050/tcp' },
              ],
            },
            logs,
          };
        }
        return {
          output: {
            simulated: true,
            action,
            container,
            ok: true,
            stdout:
              action === 'logs'
                ? `[${new Date().toISOString()}] INFO Container ${container} operando normalmente.`
                : `Container ${container}: operação "${action}" concluída.`,
          },
          logs,
        };
      }

      if (config.mode === 'http_api') {
        const base = String(config.apiUrl || 'http://127.0.0.1:2375').replace(/\/+$/, '');
        if (action === 'ps') {
          const res = await fetch(`${base}/containers/json?all=1`);
          const data = await res.json();
          return { output: { simulated: false, action, containers: data }, logs: [`Docker API retornou ${Array.isArray(data) ? data.length : 0} container(s).`] };
        }
        if (!container) throw new Error('Informe o nome ou ID do container.');
        const method = ['start', 'stop', 'restart'].includes(action) ? 'POST' : 'GET';
        const endpoint =
          action === 'inspect'
            ? `/containers/${encodeURIComponent(container)}/json`
            : action === 'logs'
            ? `/containers/${encodeURIComponent(container)}/logs?stdout=1&stderr=1&tail=${Number(config.tailLines) || 30}`
            : `/containers/${encodeURIComponent(container)}/${action}`;
        const res = await fetch(`${base}${endpoint}`, { method });
        const text = await res.text();
        let data = text;
        try { data = JSON.parse(text); } catch { /* text */ }
        return { output: { simulated: false, action, container, status: res.status, ok: res.ok, data }, logs: [`Docker API ${action} em ${container} -> HTTP ${res.status}`] };
      }

      const safeName = container.replace(/[^a-zA-Z0-9_.-]/g, '');
      const cmdMap = {
        ps: 'docker ps --format "{{json .}}"',
        restart: `docker restart ${safeName}`,
        start: `docker start ${safeName}`,
        stop: `docker stop ${safeName}`,
        logs: `docker logs --tail ${Number(config.tailLines) || 30} ${safeName}`,
        inspect: `docker inspect ${safeName}`,
      };
      const cmd = cmdMap[action];
      if (!cmd) throw new Error(`Ação Docker inválida: ${action}`);
      const { stdout, stderr } = await execAsync(cmd, { timeout: 20000, windowsHide: true });
      return { output: { simulated: false, action, container: safeName, stdout: stdout.trim(), stderr: stderr.trim() }, logs: [`CLI Docker executado: ${cmd}`] };
    }

    case 'proxmox_vm':
    case 'proxmox_list_vms':
    case 'proxmox_snapshot':
    case 'proxmox_power': {
      const action =
        type === 'proxmox_list_vms'
          ? 'list_vms'
          : type === 'proxmox_snapshot'
          ? 'snapshot'
          : config.action || 'start';
      const nodeName = String(config.nodeName || 'pve01').trim();
      const vmid = String(config.vmid || '105').trim();

      if (config.simulate || !config.apiToken) {
        logs.push(`[SIMULAÇÃO PROXMOX] ${action} em ${nodeName}${action !== 'list_vms' ? `/VM ${vmid}` : ''}`);
        if (action === 'list_vms') {
          return {
            output: {
              simulated: true,
              nodeName,
              vms: [
                { vmid: 101, name: 'dc01-ad', status: 'running', cpu: 0.14, memGb: 8 },
                { vmid: 105, name: 'srv-erp-prod', status: 'running', cpu: 0.42, memGb: 16 },
                { vmid: 112, name: 'homolog-app', status: 'stopped', cpu: 0, memGb: 4 },
              ],
            },
            logs,
          };
        }
        return {
          output: {
            simulated: true,
            nodeName,
            vmid,
            action,
            snapshotName: action === 'snapshot' ? config.snapshotName || 'pre_update_autoti' : undefined,
            upid: `UPID:${nodeName}:0001A2B3:004F5E6D:676F1234:qm${action}:${vmid}:root@pam:`,
            ok: true,
          },
          logs,
        };
      }

      const base = String(config.apiUrl || '').replace(/\/+$/, '');
      const headers = { Authorization: `PVEAPIToken=${config.apiToken}`, 'Content-Type': 'application/json' };
      let url = `${base}/nodes/${encodeURIComponent(nodeName)}/qemu`;
      let method = 'GET';
      let body;

      if (action === 'snapshot') {
        url = `${base}/nodes/${encodeURIComponent(nodeName)}/qemu/${encodeURIComponent(vmid)}/snapshot`;
        method = 'POST';
        body = JSON.stringify({ snapname: config.snapshotName || 'autoti_snap', description: 'Criado pelo autoTI' });
      } else if (['start', 'stop', 'reboot'].includes(action)) {
        url = `${base}/nodes/${encodeURIComponent(nodeName)}/qemu/${encodeURIComponent(vmid)}/status/${action}`;
        method = 'POST';
      }

      const res = await fetch(url, { method, headers, body });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(`Proxmox API erro (${res.status}): ${JSON.stringify(data)}`);
      return { output: { simulated: false, nodeName, vmid, action, data: data.data ?? data }, logs: [`Proxmox "${action}" concluído (HTTP ${res.status}).`] };
    }

    case 'file_ops':
    case 'file_read_search':
    case 'file_write_append': {
      const op = config.operation || (type === 'file_write_append' ? 'append_log' : 'read_tail');
      const rawPath = String(config.filePath || 'autoti_ops.log').trim();
      const targetPath = path.isAbsolute(rawPath) ? rawPath : path.join(DATA_DIR, path.basename(rawPath));

      if (op === 'append_log') {
        const line = `${String(config.content || '')}\n`;
        fs.appendFileSync(targetPath, line, 'utf-8');
        return { output: { operation: op, filePath: targetPath, bytesWritten: Buffer.byteLength(line), ok: true }, logs: [`Linha adicionada em ${targetPath}`] };
      }

      if (op === 'write_file') {
        const body = String(config.content || '');
        fs.writeFileSync(targetPath, body, 'utf-8');
        return { output: { operation: op, filePath: targetPath, bytesWritten: Buffer.byteLength(body), ok: true }, logs: [`Arquivo gravado em ${targetPath}`] };
      }

      if (!fs.existsSync(targetPath)) throw new Error(`Arquivo não encontrado: ${targetPath}`);
      const lines = fs.readFileSync(targetPath, 'utf-8').split(/\r?\n/);

      if (op === 'search_pattern') {
        const regex = new RegExp(String(config.searchPattern || 'ERROR'), 'i');
        const matches = lines.map((text, idx) => ({ line: idx + 1, text })).filter((entry) => regex.test(entry.text));
        return { output: { operation: op, filePath: targetPath, matchCount: matches.length, matches: matches.slice(0, 200) }, logs: [`Encontrada(s) ${matches.length} ocorrência(s).`] };
      }

      const n = Math.min(Math.max(Number(config.tailLines) || 50, 1), 500);
      const tail = lines.slice(-n);
      return { output: { operation: op, filePath: targetPath, totalLines: lines.length, lines: tail, text: tail.join('\n') }, logs: [`Lidas últimas ${tail.length} linha(s).`] };
    }

    case 'storage_backup':
    case 'backup_upload': {
      const provider = config.provider || 'local_backup';
      const bucket = String(config.bucket || 'backups-ti').replace(/[^a-zA-Z0-9_-]/g, '');
      const rawKey = String(config.objectKey || `backup-${Date.now()}.json`).replace(/[<>:"|?*]/g, '-');
      const safeKey = path.basename(rawKey);
      const body = typeof config.content === 'string' ? config.content : JSON.stringify(config.content ?? input ?? {}, null, 2);

      if (config.simulate) {
        return { output: { simulated: true, provider, bucket, objectKey: safeKey, bytes: Buffer.byteLength(body), ok: true }, logs: [`[SIMULAÇÃO BACKUP] ${bucket}/${safeKey}`] };
      }

      if (provider === 'local_backup') {
        const backupDir = path.join(DATA_DIR, 'backups', bucket);
        fs.mkdirSync(backupDir, { recursive: true });
        const fullPath = path.join(backupDir, safeKey);
        fs.writeFileSync(fullPath, body, 'utf-8');
        return { output: { simulated: false, provider, bucket, objectKey: safeKey, path: fullPath, bytes: Buffer.byteLength(body), savedAt: new Date().toISOString(), ok: true }, logs: [`Backup gravado em ${fullPath}`] };
      }

      const base = String(config.endpoint || '').replace(/\/+$/, '');
      const res = await fetch(`${base}/${encodeURIComponent(bucket)}/${encodeURIComponent(safeKey)}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/octet-stream' },
        body,
      });
      if (!res.ok) throw new Error(`Falha ao enviar para MinIO/S3 (HTTP ${res.status})`);
      return { output: { simulated: false, provider, bucket, objectKey: safeKey, status: res.status, ok: true }, logs: [`Objeto enviado para ${base}/${bucket}/${safeKey}`] };
    }

    case 'backup_list_verify': {
      const bucket = String(config.bucket || 'backups-ti').replace(/[^a-zA-Z0-9_-]/g, '');
      const backupDir = path.join(DATA_DIR, 'backups', bucket);
      if (!fs.existsSync(backupDir)) {
        return { output: { bucket, exists: false, count: 0, files: [], latest: null }, logs: [`Pasta de backup "${bucket}" ainda não possui arquivos.`] };
      }
      const files = fs
        .readdirSync(backupDir)
        .map((name) => {
          const st = fs.statSync(path.join(backupDir, name));
          return { name, bytes: st.size, modifiedAt: st.mtime.toISOString() };
        })
        .sort((a, b) => b.modifiedAt.localeCompare(a.modifiedAt));
      return {
        output: { bucket, exists: true, count: files.length, latest: files[0] || null, files: files.slice(0, 50) },
        logs: [`Encontrados ${files.length} arquivo(s) em backups/${bucket}.`],
      };
    }

    case 'network_device':
    case 'network_check_links':
    case 'network_check_vpn': {
      const vendor = config.vendor || 'mikrotik';
      const action = type === 'network_check_links' ? 'check_interfaces' : config.action || 'check_vpn';
      const host = String(config.host || 'https://192.168.88.1').replace(/\/+$/, '');

      if (config.simulate || !config.tokenOrPass) {
        logs.push(`[SIMULAÇÃO REDE/${vendor.toUpperCase()}] ${action} em ${host}`);
        if (action === 'check_interfaces') {
          return {
            output: {
              simulated: true,
              vendor,
              host,
              action,
              interfaces: [
                { name: 'ether1-WAN-Vivo', running: true, rxMbps: 184.2, txMbps: 41.8, status: 'UP' },
                { name: 'ether2-WAN-Claro', running: true, rxMbps: 12.4, txMbps: 3.1, status: 'BACKUP_UP' },
              ],
            },
            logs,
          };
        }
        return {
          output: {
            simulated: true,
            vendor,
            host,
            action,
            vpnTunnels: [{ name: 'wireguard-matriz', peersOnline: 18, status: 'UP' }],
            cpuLoadPercent: 19,
            uptime: '63d 11h 42m',
          },
          logs,
        };
      }

      if (vendor === 'mikrotik') {
        const endpointMap = {
          check_interfaces: '/rest/interface',
          check_vpn: '/rest/interface/wireguard/peers',
          system_resource: '/rest/system/resource',
          active_dhcp: '/rest/ip/dhcp-server/lease',
        };
        const auth = Buffer.from(`${config.username || 'admin'}:${config.tokenOrPass}`).toString('base64');
        const res = await fetch(`${host}${endpointMap[action] || '/rest/interface'}`, {
          headers: { Authorization: `Basic ${auth}` },
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok) throw new Error(`Mikrotik REST erro (${res.status}): ${JSON.stringify(data)}`);
        return { output: { simulated: false, vendor, host, action, data }, logs: [`Mikrotik ${action} consultado.`] };
      }

      const res = await fetch(`${host}/api/v2/monitor/system/interface`, {
        headers: { Authorization: `Bearer ${config.tokenOrPass}` },
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(`FortiGate API erro (${res.status}): ${JSON.stringify(data)}`);
      return { output: { simulated: false, vendor, host, action, data }, logs: ['FortiGate consultado com sucesso.'] };
    }

    case 'port_scanner': {
      const host = String(config.host || '127.0.0.1').trim();
      const timeoutMs = Math.min(Math.max(Number(config.timeoutMs) || 1500, 200), 10000);
      const ports = String(config.ports || '80,443')
        .split(/[,\s]+/)
        .map((p) => Number(p.trim()))
        .filter((p) => Number.isInteger(p) && p > 0 && p <= 65535)
        .slice(0, 50);

      if (ports.length === 0) throw new Error('Informe ao menos uma porta TCP válida.');
      const results = await Promise.all(ports.map((p) => checkTcp(host, p, timeoutMs)));
      const openPorts = results.filter((r) => r.ok).map((r) => r.port);
      const closedPorts = results.filter((r) => !r.ok).map((r) => r.port);
      return {
        output: { host, totalScanned: ports.length, openPorts, closedPorts, details: results },
        logs: [`Scan em ${host}: ${openPorts.length} aberta(s) [${openPorts.join(', ') || 'nenhuma'}].`],
      };
    }

    case 'wake_on_lan': {
      const mac = String(config.macAddress || '').trim();
      const hex = mac.replace(/[^a-fA-F0-9]/g, '');
      if (hex.length !== 12) throw new Error(`Endereço MAC inválido: "${mac}"`);
      const broadcast = config.broadcastAddress || '255.255.255.255';
      const port = Number(config.port) || 9;

      if (config.simulate) {
        return { output: { simulated: true, macAddress: mac, broadcastAddress: broadcast, port, ok: true }, logs: [`[SIMULAÇÃO WoL] Magic Packet para ${mac}`] };
      }

      const macBuf = Buffer.from(hex, 'hex');
      const packet = Buffer.alloc(6 + 16 * 6, 0xff);
      for (let i = 0; i < 16; i++) macBuf.copy(packet, 6 + i * 6);

      await new Promise((resolve, reject) => {
        const socket = dgram.createSocket('udp4');
        socket.once('error', (err) => { socket.close(); reject(err); });
        socket.bind(() => {
          socket.setBroadcast(true);
          socket.send(packet, 0, packet.length, port, broadcast, (err) => {
            socket.close();
            if (err) return reject(err);
            resolve();
          });
        });
      });

      return { output: { simulated: false, macAddress: mac, broadcastAddress: broadcast, port, ok: true }, logs: [`Magic Packet enviado para ${mac}`] };
    }

    case 'whois_ip': {
      const target = String(config.target || '').trim();
      if (!target) throw new Error('Informe um IP ou domínio.');
      const isIp = net.isIP(target) !== 0;
      const out = { target, isIp, ptr: [], addresses: [], rdap: null };

      if (isIp) {
        out.ptr = await dns.reverse(target).catch(() => []);
        out.addresses = [target];
      } else {
        out.addresses = await dns.resolve4(target).catch(() => []);
        if (out.addresses[0]) out.ptr = await dns.reverse(out.addresses[0]).catch(() => []);
      }

      if (config.lookupRdap && out.addresses[0]) {
        const controller = new AbortController();
        const timer = setTimeout(() => controller.abort(), Math.min(Number(config.timeoutMs) || 5000, 10000));
        try {
          const res = await fetch(`https://rdap.org/ip/${out.addresses[0]}`, { signal: controller.signal });
          clearTimeout(timer);
          if (res.ok) {
            const rdap = await res.json();
            out.rdap = { name: rdap.name, country: rdap.country, handle: rdap.handle, startAddress: rdap.startAddress, endAddress: rdap.endAddress };
          }
        } catch { clearTimeout(timer); }
      }
      return { output: out, logs: [`Rede ${target}: IPs=[${out.addresses.join(', ')}] PTR=[${out.ptr.join(', ')}]`] };
    }

    // ==================== COMMUNICATION ====================
    case 'http_request': {
      const method = (config.method || 'GET').toUpperCase();
      const url = String(config.url || '').trim();
      if (!url) throw new Error('Informe a URL no nó HTTP Request.');

      const headers = safeJsonParse(config.headers, {});
      if (config.bearerToken) headers.Authorization = `Bearer ${config.bearerToken}`;

      const fetchOpts = { method, headers };
      if (!['GET', 'HEAD'].includes(method) && config.body) {
        fetchOpts.body = typeof config.body === 'string' ? config.body : JSON.stringify(config.body);
        if (!headers['Content-Type'] && !headers['content-type']) headers['Content-Type'] = 'application/json';
      }

      const controller = new AbortController();
      const timeoutMs = Math.min(Number(config.timeoutMs) || 10000, 30000);
      const timer = setTimeout(() => controller.abort(), timeoutMs);
      const start = Date.now();
      try {
        const res = await fetch(url, { ...fetchOpts, signal: controller.signal });
        clearTimeout(timer);
        const text = await res.text();
        let data = text;
        try { data = JSON.parse(text); } catch { /* text */ }
        return { output: { ok: res.ok, status: res.status, latencyMs: Date.now() - start, data }, logs: [`${method} ${url} -> ${res.status} (${Date.now() - start}ms)`] };
      } catch (err) {
        clearTimeout(timer);
        throw new Error(`HTTP ${method} ${url} falhou: ${err.message}`);
      }
    }

    case 'send_email': {
      const mail = {
        from: config.from || config.user || 'autoti@empresa.local',
        to: config.to,
        subject: config.subject || '(Sem assunto)',
        [config.isHtml ? 'html' : 'text']: config.body || '',
      };

      if (config.simulate) {
        return { output: { simulated: true, accepted: [mail.to], messageId: `<sim-${Date.now()}@autoti.local>`, mail }, logs: [`[SIMULAÇÃO SMTP] Para: ${mail.to} | Assunto: ${mail.subject}`] };
      }
      if (!config.host || !mail.to) throw new Error('Informe o servidor SMTP e o destinatário.');

      const transporter = nodemailer.createTransport({
        host: config.host,
        port: Number(config.port) || 587,
        secure: Boolean(config.secure),
        auth: config.user ? { user: config.user, pass: config.pass } : undefined,
      });
      const info = await transporter.sendMail(mail);
      return { output: { simulated: false, messageId: info.messageId, accepted: info.accepted, to: mail.to, subject: mail.subject }, logs: [`E-mail enviado para ${mail.to}`] };
    }

    case 'telegram_bot':
    case 'telegram_send': {
      const chatId = String(config.chatId || '').trim();
      const text = String(config.message || '').trim();
      const parseMode = config.parseMode && config.parseMode !== 'None' ? config.parseMode : undefined;

      if (config.simulate || !config.botToken) {
        return {
          output: { simulated: true, chatId, parseMode: parseMode || 'None', messageId: Math.floor(10000 + Math.random() * 90000), text, sentAt: new Date().toISOString() },
          logs: [`[SIMULAÇÃO TELEGRAM] Chat ${chatId}: ${text.slice(0, 120)}`],
        };
      }
      if (!chatId || !text) throw new Error('Informe Chat ID e Mensagem no nó Telegram.');
      const res = await fetch(`https://api.telegram.org/bot${config.botToken}/sendMessage`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ chat_id: chatId, text, ...(parseMode ? { parse_mode: parseMode } : {}), disable_notification: Boolean(config.disableNotification) }),
      });
      const data = await res.json();
      if (!res.ok || !data.ok) throw new Error(`Erro Telegram API (${res.status}): ${JSON.stringify(data)}`);
      return { output: { simulated: false, ok: true, result: data.result }, logs: [`Telegram enviado para ${chatId}`] };
    }

    case 'telegram_get_updates': {
      const limit = Math.min(Math.max(Number(config.limit) || 10, 1), 100);
      if (config.simulate || !config.botToken) {
        return {
          output: {
            simulated: true,
            count: 2,
            messages: [
              { updateId: 882101, from: 'carlos.ti', chatId: '-1001987654321', text: '/status srv-erp-01', date: new Date().toISOString() },
              { updateId: 882102, from: 'ana.infra', chatId: '-1001987654321', text: '/reiniciar nginx-proxy', date: new Date().toISOString() },
            ],
          },
          logs: ['[SIMULAÇÃO TELEGRAM] Puxadas 2 mensagens recentes do bot.'],
        };
      }
      const res = await fetch(`https://api.telegram.org/bot${config.botToken}/getUpdates?limit=${limit}`);
      const data = await res.json();
      if (!res.ok || !data.ok) throw new Error(`Telegram getUpdates erro: ${JSON.stringify(data)}`);
      const messages = (data.result || []).map((u) => ({
        updateId: u.update_id,
        chatId: u.message?.chat?.id,
        from: u.message?.from?.username || u.message?.from?.first_name,
        text: u.message?.text || '',
        date: u.message?.date ? new Date(u.message.date * 1000).toISOString() : null,
      }));
      return { output: { simulated: false, count: messages.length, messages }, logs: [`Telegram getUpdates retornou ${messages.length} mensagem(ns).`] };
    }

    case 'whatsapp_message': {
      const provider = config.provider || 'evolution';
      const to = String(config.to || '').trim();
      const text = String(config.message || '').trim();

      if (config.simulate || !config.apiUrl) {
        return {
          output: { simulated: true, provider, to, text, messageId: `wamid.${Date.now()}`, sentAt: new Date().toISOString() },
          logs: [`[SIMULAÇÃO WHATSAPP/${provider.toUpperCase()}] Para ${to}`],
        };
      }

      const base = String(config.apiUrl).replace(/\/+$/, '');
      let res;
      if (provider === 'evolution') {
        res = await fetch(`${base}/message/sendText/${encodeURIComponent(config.instance || 'default')}`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', apikey: config.apiKey || '' },
          body: JSON.stringify({ number: to, text }),
        });
      } else if (provider === 'meta_cloud') {
        res = await fetch(`${base}/${encodeURIComponent(config.instance || '')}/messages`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${config.apiKey || ''}` },
          body: JSON.stringify({ messaging_product: 'whatsapp', to, type: 'text', text: { body: text } }),
        });
      } else {
        res = await fetch(base, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', ...(config.apiKey ? { Authorization: `Bearer ${config.apiKey}` } : {}) },
          body: JSON.stringify({ to, text, instance: config.instance }),
        });
      }
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(`WhatsApp API erro (${res.status}): ${JSON.stringify(data)}`);
      return { output: { simulated: false, provider, status: res.status, data }, logs: [`WhatsApp enviado para ${to}.`] };
    }

    case 'chat_alert':
    case 'slack_send':
    case 'teams_send': {
      const provider = type === 'slack_send' ? 'slack' : type === 'teams_send' ? 'teams' : config.provider || 'teams';
      const colorMap = { info: '#0ea5e9', warning: '#f59e0b', critical: '#ef4444' };
      const color = colorMap[config.severity] || colorMap.info;

      const payload =
        provider === 'slack'
          ? { text: `*${config.title || 'Alerta TI'}*\n${config.message || ''}`, attachments: [{ color, text: config.message || '' }] }
          : provider === 'discord'
          ? { embeds: [{ title: config.title || 'Alerta TI', description: config.message || '', color: parseInt(color.replace('#', ''), 16) }] }
          : { '@type': 'MessageCard', themeColor: color.replace('#', ''), summary: config.title || 'Alerta TI', title: config.title || 'Alerta TI', text: config.message || '' };

      if (config.simulate || !config.webhookUrl) {
        return { output: { simulated: true, provider, payload }, logs: [`[SIMULAÇÃO ${provider.toUpperCase()}] ${config.title}`] };
      }
      const res = await fetch(config.webhookUrl, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload) });
      return { output: { simulated: false, provider, status: res.status, ok: res.ok }, logs: [`Alerta enviado para ${provider.toUpperCase()} (HTTP ${res.status})`] };
    }

    case 'discord_webhook': {
      const colorMap = { info: 0x4ea427, warning: 0xd97706, critical: 0xb91c1c };
      const payload = {
        username: config.username || 'autoTI Monitor',
        embeds: [{ title: config.title || 'Evento autoTI', description: config.description || '', color: colorMap[config.severity] ?? colorMap.info, timestamp: new Date().toISOString() }],
      };
      if (config.simulate || !config.webhookUrl) {
        return { output: { simulated: true, payload }, logs: [`[SIMULAÇÃO DISCORD] ${config.title}`] };
      }
      const res = await fetch(config.webhookUrl, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload) });
      if (!res.ok) throw new Error(`Discord Webhook retornou HTTP ${res.status}`);
      return { output: { simulated: false, status: res.status, ok: true }, logs: [`Embed enviado ao Discord (HTTP ${res.status}).`] };
    }

    // ==================== GITHUB / DEVOPS ====================
    case 'github_pull': {
      const repo = String(config.repo || 'empresa/infra-automacao').trim();
      const resource = config.resource || 'commits';
      const limit = Math.min(Math.max(Number(config.limit) || 5, 1), 50);

      if (config.simulate || !config.token) {
        logs.push(`[SIMULAÇÃO GITHUB PULL] Puxando "${resource}" de ${repo}`);
        if (resource === 'file_content') {
          return {
            output: {
              simulated: true,
              repo,
              resource,
              filePath: config.filePath || 'README.md',
              branch: config.branch || 'main',
              content: `# ${repo}\nConfiguração puxada automaticamente pelo autoTI.`,
            },
            logs,
          };
        }
        if (resource === 'issues') {
          return {
            output: {
              simulated: true,
              repo,
              resource,
              count: 2,
              items: [
                { number: 42, title: 'Atualizar certificado SSL nginx-proxy', state: 'open', author: 'devops-ti' },
                { number: 45, title: 'Automatizar snapshot Proxmox antes do patch', state: 'open', author: 'infra-ti' },
              ],
            },
            logs,
          };
        }
        return {
          output: {
            simulated: true,
            repo,
            resource,
            branch: config.branch || 'main',
            count: 2,
            items: [
              { sha: 'a1b2c3d', message: 'feat: ajusta playbook backup postgres', author: 'david.ti', date: new Date().toISOString() },
              { sha: 'e4f5g6h', message: 'fix: timeout monitoramento zabbix', author: 'carlos.infra', date: new Date().toISOString() },
            ],
          },
          logs,
        };
      }

      const headers = { Accept: 'application/vnd.github+json', Authorization: `Bearer ${config.token}` };
      let url = `https://api.github.com/repos/${repo}/commits?sha=${encodeURIComponent(config.branch || 'main')}&per_page=${limit}`;
      if (resource === 'issues') url = `https://api.github.com/repos/${repo}/issues?state=open&per_page=${limit}`;
      else if (resource === 'releases') url = `https://api.github.com/repos/${repo}/releases?per_page=${limit}`;
      else if (resource === 'file_content') {
        url = `https://api.github.com/repos/${repo}/contents/${encodeURIComponent(config.filePath || 'README.md')}?ref=${encodeURIComponent(config.branch || 'main')}`;
      }

      const res = await fetch(url, { headers });
      const data = await res.json();
      if (!res.ok) throw new Error(`GitHub Pull erro (${res.status}): ${JSON.stringify(data)}`);
      if (resource === 'file_content' && data.content) {
        const decoded = Buffer.from(data.content, 'base64').toString('utf-8');
        return { output: { simulated: false, repo, resource, filePath: data.path, sha: data.sha, content: decoded }, logs: [`Arquivo ${data.path} puxado do GitHub.`] };
      }
      return { output: { simulated: false, repo, resource, count: Array.isArray(data) ? data.length : 1, items: data }, logs: [`GitHub Pull (${resource}) concluído.`] };
    }

    case 'github_send':
    case 'github_trigger_ci':
    case 'github_gitlab': {
      const platform = config.platform || 'github';
      const repo = String(config.repo || 'empresa/infra-automacao').trim();
      const mode =
        type === 'github_trigger_ci'
          ? 'trigger_workflow'
          : type === 'github_send'
          ? config.mode || 'create_issue'
          : config.action || 'create_issue';

      if (config.simulate || !config.token) {
        const num = Math.floor(100 + Math.random() * 900);
        logs.push(`[SIMULAÇÃO GITHUB/${mode.toUpperCase()}] ${repo}`);
        return {
          output: {
            simulated: true,
            platform,
            repo,
            mode,
            issueNumber: mode === 'create_issue' ? num : undefined,
            filePath: mode === 'commit_file' ? config.filePath || 'logs/evento.json' : undefined,
            workflowFile: mode === 'trigger_workflow' ? config.workflowFile || 'deploy.yml' : undefined,
            title: config.title,
            url: `https://github.com/${repo}/${mode === 'create_issue' ? `issues/${num}` : mode === 'commit_file' ? `blob/${config.branch || 'main'}/${config.filePath || 'logs/evento.json'}` : 'actions'}`,
          },
          logs,
        };
      }

      const headers = { Accept: 'application/vnd.github+json', Authorization: `Bearer ${config.token}`, 'Content-Type': 'application/json' };
      if (mode === 'trigger_workflow') {
        const res = await fetch(
          `https://api.github.com/repos/${repo}/actions/workflows/${encodeURIComponent(config.workflowFile || 'deploy.yml')}/dispatches`,
          { method: 'POST', headers, body: JSON.stringify({ ref: config.branch || 'main' }) }
        );
        if (!res.ok) throw new Error(`GitHub Actions erro HTTP ${res.status}`);
        return { output: { simulated: false, repo, mode, branch: config.branch || 'main', ok: true }, logs: [`Workflow CI disparado em ${repo}.`] };
      }

      if (mode === 'commit_file') {
        const filePath = String(config.filePath || 'logs/evento.json').replace(/^\/+/, '');
        const existingRes = await fetch(`https://api.github.com/repos/${repo}/contents/${filePath}?ref=${encodeURIComponent(config.branch || 'main')}`, { headers });
        const existingData = existingRes.ok ? await existingRes.json() : null;
        const res = await fetch(`https://api.github.com/repos/${repo}/contents/${filePath}`, {
          method: 'PUT',
          headers,
          body: JSON.stringify({
            message: config.title || 'chore(autoTI): atualização automática',
            content: Buffer.from(String(config.body || '')).toString('base64'),
            branch: config.branch || 'main',
            ...(existingData?.sha ? { sha: existingData.sha } : {}),
          }),
        });
        const data = await res.json();
        if (!res.ok) throw new Error(`GitHub Commit erro (${res.status}): ${JSON.stringify(data)}`);
        return { output: { simulated: false, repo, mode, filePath, commitSha: data.commit?.sha, url: data.content?.html_url }, logs: [`Arquivo ${filePath} enviado ao GitHub.`] };
      }

      const res = await fetch(`https://api.github.com/repos/${repo}/issues`, {
        method: 'POST',
        headers,
        body: JSON.stringify({ title: config.title || 'Incidente autoTI', body: config.body || '' }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(`GitHub Issue erro (${res.status}): ${JSON.stringify(data)}`);
      return { output: { simulated: false, repo, mode, issueNumber: data.number, url: data.html_url }, logs: [`Issue #${data.number} criada em ${repo}.`] };
    }

    // ==================== ITSM (GLPI / JIRA) ====================
    case 'itsm_ticket':
    case 'itsm_create_ticket': {
      const platform = config.platform || 'glpi';
      const title = config.title || 'Chamado automático autoTI';
      const description = config.description || '';

      if (config.simulate) {
        const ticketNumber = `${platform.toUpperCase()}-${new Date().getFullYear()}-${Math.floor(1000 + Math.random() * 9000)}`;
        const url = `${config.baseUrl || 'https://itsm.empresa.local'}/ticket/${ticketNumber}`;
        if (!ctx?.dryRun) {
          saveGlpiTicket({
            ticketNumber,
            title,
            description,
            priority: config.priority || 'alta',
            category: config.category || 'Infra',
            requester: ctx?.workflowName ? `Fluxo: ${ctx.workflowName}` : 'Automação autoTI',
            workflowId: ctx?.workflowId || '',
            workflowName: ctx?.workflowName || '',
            executionId: ctx?.executionId || '',
            externalUrl: url,
          });
        }
        return {
          output: {
            simulated: true,
            platform,
            ticketId: ticketNumber,
            title,
            description,
            priority: config.priority || 'Alta',
            status: 'Aberto',
            url,
            createdAt: new Date().toISOString(),
          },
          logs: [`[SIMULAÇÃO ${platform.toUpperCase()}] Chamado ${ticketNumber} aberto e registrado no Kanban GLPI.`],
        };
      }

      if (platform === 'glpi') {
        const base = String(config.baseUrl || '').replace(/\/$/, '');
        const sessionRes = await fetch(`${base}/initSession`, {
          headers: { 'App-Token': config.appToken || '', Authorization: `user_token ${config.userToken || ''}` },
        });
        const sessionData = await sessionRes.json();
        if (!sessionData.session_token) throw new Error(`Falha ao autenticar no GLPI: ${JSON.stringify(sessionData)}`);
        const ticketRes = await fetch(`${base}/Ticket`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', 'App-Token': config.appToken || '', 'Session-Token': sessionData.session_token },
          body: JSON.stringify({ input: { name: title, content: description, urgency: config.priority === 'Crítica' ? 5 : 4 } }),
        });
        const ticketData = await ticketRes.json();
        const ticketNumber = `GLPI-${ticketData.id || Date.now()}`;
        saveGlpiTicket({
          ticketNumber,
          title,
          description,
          priority: config.priority || 'alta',
          category: config.category || 'Infra',
          requester: ctx?.workflowName ? `Fluxo: ${ctx.workflowName}` : 'Automação autoTI',
          workflowId: ctx?.workflowId || '',
          workflowName: ctx?.workflowName || '',
          executionId: ctx?.executionId || '',
          externalUrl: `${base.replace(/\/apirest\.php$/, '')}/front/ticket.form.php?id=${ticketData.id || ''}`,
        });
        return { output: { simulated: false, platform: 'glpi', ticketId: ticketData.id, raw: ticketData }, logs: [`Chamado GLPI #${ticketData.id} aberto e sincronizado no Kanban.`] };
      }

      if (platform === 'jira') {
        const base = String(config.baseUrl || '').replace(/\/$/, '');
        const auth = Buffer.from(`${config.appToken || ''}:${config.userToken || ''}`).toString('base64');
        const res = await fetch(`${base}/rest/api/3/issue`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Authorization: `Basic ${auth}` },
          body: JSON.stringify({
            fields: {
              project: { key: config.projectKey || 'IT' },
              summary: title,
              description: { type: 'doc', version: 1, content: [{ type: 'paragraph', content: [{ type: 'text', text: description }] }] },
              issuetype: { name: 'Task' },
            },
          }),
        });
        const data = await res.json();
        if (!res.ok) throw new Error(`Erro Jira (${res.status}): ${JSON.stringify(data)}`);
        return { output: { simulated: false, platform: 'jira', ticketId: data.key, raw: data }, logs: [`Issue Jira ${data.key} criada.`] };
      }

      const res = await fetch(config.baseUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...(config.userToken ? { Authorization: `Bearer ${config.userToken}` } : {}) },
        body: JSON.stringify({ title, description, priority: config.priority, projectKey: config.projectKey }),
      });
      const data = await res.json().catch(() => ({}));
      return { output: { simulated: false, platform: 'custom_rest', status: res.status, data }, logs: [`Chamado enviado (HTTP ${res.status}).`] };
    }

    case 'itsm_get_tickets': {
      const platform = config.platform || 'glpi';
      if (config.simulate || !config.userToken) {
        return {
          output: {
            simulated: true,
            platform,
            statusFilter: config.statusFilter || 'open',
            count: 3,
            tickets: [
              { ticketId: `${platform.toUpperCase()}-1041`, title: 'VPN fora do ar filial SP', priority: 'Crítica', status: 'Aberto' },
              { ticketId: `${platform.toUpperCase()}-1042`, title: 'Criar acesso novo analista financeiro', priority: 'Média', status: 'Aberto' },
              { ticketId: `${platform.toUpperCase()}-1045`, title: 'Disco 90% servidor arquivos', priority: 'Alta', status: 'Em atendimento' },
            ],
          },
          logs: [`[SIMULAÇÃO ${platform.toUpperCase()}] Puxados 3 chamados abertos.`],
        };
      }
      const base = String(config.baseUrl || '').replace(/\/$/, '');
      if (platform === 'jira') {
        const auth = Buffer.from(`${config.appToken || ''}:${config.userToken || ''}`).toString('base64');
        const res = await fetch(`${base}/rest/api/3/search?maxResults=${Number(config.limit) || 10}`, {
          headers: { Authorization: `Basic ${auth}`, Accept: 'application/json' },
        });
        const data = await res.json();
        if (!res.ok) throw new Error(`Jira erro (${res.status}): ${JSON.stringify(data)}`);
        return { output: { simulated: false, platform, count: data.issues?.length || 0, tickets: data.issues || [] }, logs: [`Jira retornou ${data.issues?.length || 0} chamado(s).`] };
      }
      const sessionRes = await fetch(`${base}/initSession`, {
        headers: { 'App-Token': config.appToken || '', Authorization: `user_token ${config.userToken || ''}` },
      });
      const sessionData = await sessionRes.json();
      const res = await fetch(`${base}/Ticket?range=0-${Number(config.limit) || 10}`, {
        headers: { 'App-Token': config.appToken || '', 'Session-Token': sessionData.session_token },
      });
      const data = await res.json();
      return { output: { simulated: false, platform, count: Array.isArray(data) ? data.length : 0, tickets: data }, logs: ['Chamados GLPI consultados.'] };
    }

    case 'itsm_update_ticket': {
      const platform = config.platform || 'glpi';
      const ticketId = String(config.ticketId || '').trim();
      if (config.simulate || !config.userToken) {
        return {
          output: {
            simulated: true,
            platform,
            ticketId: ticketId || 'GLPI-2026-1042',
            commentAdded: config.comment,
            closed: Boolean(config.closeTicket),
            updatedAt: new Date().toISOString(),
          },
          logs: [`[SIMULAÇÃO ${platform.toUpperCase()}] Chamado ${ticketId} ${config.closeTicket ? 'encerrado' : 'atualizado'}.`],
        };
      }
      throw new Error('Configure a credencial ITSM completa ou ative o Modo Simulação.');
    }

    // ==================== ACTIVE DIRECTORY / LDAP ====================
    case 'ad_ldap':
    case 'ad_search_user':
    case 'ad_manage_user':
    case 'ad_manage_group': {
      const action =
        type === 'ad_search_user'
          ? 'search_user'
          : type === 'ad_manage_group'
          ? config.action || 'add_to_group'
          : config.action || 'create_user';
      const username = String(config.username || 'usuario.ti').trim();
      const baseDn = config.baseDn || 'DC=empresa,DC=local';

      if (config.simulate) {
        return {
          output: {
            simulated: true,
            action,
            serverUrl: config.serverUrl,
            user: {
              sAMAccountName: username,
              displayName: username.split('.').map((p) => p.charAt(0).toUpperCase() + p.slice(1)).join(' '),
              mail: `${username}@empresa.local`,
              distinguishedName: `CN=${username},OU=Usuarios,${baseDn}`,
              enabled: action !== 'disable_user',
              passwordResetRequired: action === 'reset_password',
              groupChanged: config.groupName || null,
              memberOf: ['CN=GRP_COLABORADORES,' + baseDn, ...(config.groupName && action !== 'remove_from_group' ? [`CN=${config.groupName},${baseDn}`] : [])],
            },
          },
          logs: [`[SIMULAÇÃO AD/LDAP] "${action}" para "${username}"`],
        };
      }

      if (/^https?:\/\//i.test(String(config.serverUrl || ''))) {
        const res = await fetch(config.serverUrl, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ action, username, baseDn, groupName: config.groupName }),
        });
        const data = await res.json().catch(() => ({}));
        return { output: { simulated: false, status: res.status, data }, logs: [`Gateway AD respondeu HTTP ${res.status}`] };
      }
      throw new Error('Para conectar via LDAPS, ative o Modo Simulação ou informe uma URL HTTP de gateway AD interno.');
    }

    // ==================== MICROSOFT 365 / ENTRA ID ====================
    case 'm365_entra':
    case 'm365_get_user':
    case 'm365_block_revoke':
    case 'm365_assign_license': {
      const action =
        type === 'm365_get_user'
          ? 'get_user'
          : type === 'm365_assign_license'
          ? 'assign_license'
          : config.action || 'block_user';
      const upn = String(config.userPrincipalName || 'usuario@empresa.com.br').trim();

      if (config.simulate || !config.accessToken) {
        return {
          output: {
            simulated: true,
            action,
            userPrincipalName: upn,
            accountEnabled: action !== 'block_user',
            sessionsRevoked: action === 'revoke_sessions',
            licenses: action === 'assign_license' ? [config.licenseSku || 'SPE_E3'] : ['SPE_E3'],
            updatedAt: new Date().toISOString(),
          },
          logs: [`[SIMULAÇÃO M365/ENTRA] "${action}" em ${upn}`],
        };
      }

      const headers = { Authorization: `Bearer ${config.accessToken}`, 'Content-Type': 'application/json' };
      const encodedUpn = encodeURIComponent(upn);
      let res;
      if (action === 'get_user') res = await fetch(`https://graph.microsoft.com/v1.0/users/${encodedUpn}`, { headers });
      else if (action === 'block_user' || action === 'unblock_user') {
        res = await fetch(`https://graph.microsoft.com/v1.0/users/${encodedUpn}`, { method: 'PATCH', headers, body: JSON.stringify({ accountEnabled: action === 'unblock_user' }) });
      } else if (action === 'revoke_sessions') {
        res = await fetch(`https://graph.microsoft.com/v1.0/users/${encodedUpn}/revokeSignInSessions`, { method: 'POST', headers });
      } else {
        res = await fetch(`https://graph.microsoft.com/v1.0/users/${encodedUpn}/assignLicense`, {
          method: 'POST',
          headers,
          body: JSON.stringify({ addLicenses: [{ skuId: config.licenseSku }], removeLicenses: [] }),
        });
      }
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(`Microsoft Graph erro (${res.status}): ${JSON.stringify(data)}`);
      return { output: { simulated: false, action, userPrincipalName: upn, status: res.status, data }, logs: [`Microsoft Graph "${action}" concluído.`] };
    }

    // ==================== ZABBIX ====================
    case 'zabbix_action':
    case 'zabbix_get_alerts':
    case 'zabbix_ack_event': {
      const action = type === 'zabbix_ack_event' ? 'ack_event' : config.action || 'get_problems';
      if (config.simulate) {
        if (action === 'ack_event') {
          return {
            output: { simulated: true, action, eventId: config.eventId || '99421', acknowledged: true, message: config.ackMessage },
            logs: [`[SIMULAÇÃO ZABBIX] Ack enviado para evento ${config.eventId || '99421'}.`],
          };
        }
        return {
          output: {
            simulated: true,
            action,
            problems: [
              { eventid: '99421', host: config.hostFilter || 'srv-db-01', name: 'Uso de disco > 85% em /var/lib/pg', severity: 'High' },
              { eventid: '99425', host: 'srv-web-02', name: 'Latência HTTP > 2000ms', severity: 'Warning' },
            ],
          },
          logs: [`[SIMULAÇÃO ZABBIX] Operação "${action}" executada.`],
        };
      }

      const methodMap = {
        get_problems: { method: 'problem.get', params: { output: 'extend', recent: true, limit: 20 } },
        get_hosts: { method: 'host.get', params: { output: ['hostid', 'host', 'status'], limit: 50 } },
        ack_event: { method: 'event.acknowledge', params: { eventids: [config.eventId], action: 6, message: config.ackMessage || 'Ack via autoTI' } },
      };
      const rpc = methodMap[action] || methodMap.get_problems;
      const res = await fetch(config.apiUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json-rpc', ...(config.apiToken ? { Authorization: `Bearer ${config.apiToken}` } : {}) },
        body: JSON.stringify({ jsonrpc: '2.0', method: rpc.method, params: rpc.params, id: 1 }),
      });
      const data = await res.json();
      if (data.error) throw new Error(`Zabbix API erro: ${JSON.stringify(data.error)}`);
      return { output: { simulated: false, action, result: data.result }, logs: [`Zabbix ${rpc.method} concluído.`] };
    }

    // ==================== CODE, DATA, LOGIC & AI ====================
    case 'sql_query':
    case 'sql_select':
    case 'sql_execute': {
      const query = String(config.query || '').trim();
      if (!query) throw new Error('Informe a query SQL.');
      const { DatabaseSync } = await import('node:sqlite');
      const dbFile = String(config.databaseFile || ':memory:').trim();
      const dbPath = dbFile === ':memory:' ? ':memory:' : path.join(DATA_DIR, path.basename(dbFile));
      const db = new DatabaseSync(dbPath);
      try {
        const isSelect = type === 'sql_select' || /^\s*(SELECT|PRAGMA|WITH|EXPLAIN)\b/i.test(query);
        if (isSelect) {
          const rows = db.prepare(query).all();
          return { output: { database: dbFile, rowCount: rows.length, rows }, logs: [`SQL SELECT retornou ${rows.length} linha(s).`] };
        }
        db.exec(query);
        return { output: { database: dbFile, ok: true, executed: query }, logs: [`SQL executado em ${dbFile}.`] };
      } finally {
        db.close();
      }
    }

    case 'code_js': {
      const code = String(config.code || 'return input;');
      const capturedLogs = [];
      const customConsole = {
        log: (...args) => capturedLogs.push(args.map((a) => (typeof a === 'object' ? JSON.stringify(a) : String(a))).join(' ')),
        warn: (...args) => capturedLogs.push('[WARN] ' + args.join(' ')),
        error: (...args) => capturedLogs.push('[ERROR] ' + args.join(' ')),
      };
      const sandbox = {
        input: structuredClone(input ?? {}),
        nodes: structuredClone(ctx.nodes ?? {}),
        trigger: structuredClone(ctx.trigger ?? {}),
        env: { ...(ctx.env || {}) },
        console: customConsole,
        Date, Math, JSON, RegExp, URL, Buffer, Array, Object, Number, String, Boolean, Promise,
      };
      const script = new vm.Script(`(async () => {\n${code}\n})()`, { filename: `${node.data?.label || node.id}.js` });
      const result = await Promise.race([
        Promise.resolve(script.runInNewContext(sandbox, { timeout: 5000 })),
        new Promise((_, reject) => setTimeout(() => reject(new Error('Timeout de 5s no nó de código JS')), 5000)),
      ]);
      return { output: result === undefined ? {} : result, logs: capturedLogs.length ? capturedLogs : ['Código JS executado.'] };
    }

    case 'if_condition': {
      const left = config.leftValue;
      const right = config.rightValue;
      const op = config.operator || 'equals';
      const sLeft = left === undefined || left === null ? '' : String(left);
      const sRight = right === undefined || right === null ? '' : String(right);
      let matched = false;

      if (op === 'equals') matched = sLeft === sRight;
      else if (op === 'not_equals') matched = sLeft !== sRight;
      else if (op === 'contains') matched = sLeft.toLowerCase().includes(sRight.toLowerCase());
      else if (op === 'not_contains') matched = !sLeft.toLowerCase().includes(sRight.toLowerCase());
      else if (op === 'greater_than') matched = Number(left) > Number(right);
      else if (op === 'less_than') matched = Number(left) < Number(right);
      else if (op === 'is_empty') matched = sLeft.trim() === '';
      else if (op === 'is_not_empty') matched = sLeft.trim() !== '';
      else if (op === 'regex') matched = new RegExp(sRight).test(sLeft);

      const branch = matched ? 'true' : 'false';
      return {
        output: { ...(typeof input === 'object' && input !== null ? input : { value: input }), _condition: { matched, branch, left, operator: op, right } },
        branch,
        logs: [`Condição (${sLeft} ${op} ${sRight}) => ${branch.toUpperCase()}`],
      };
    }

    case 'switch_router': {
      const val = String(config.value ?? '').trim();
      const c1 = String(config.case1 ?? '').trim();
      const c2 = String(config.case2 ?? '').trim();
      const c3 = String(config.case3 ?? '').trim();
      let branch = 'default';
      if (c1 && val.toLowerCase() === c1.toLowerCase()) branch = 'case1';
      else if (c2 && val.toLowerCase() === c2.toLowerCase()) branch = 'case2';
      else if (c3 && val.toLowerCase() === c3.toLowerCase()) branch = 'case3';
      return {
        output: { ...(typeof input === 'object' && input !== null ? input : { value: input }), _switch: { value: val, matchedBranch: branch } },
        branch,
        logs: [`Switch valor="${val}" -> "${branch}".`],
      };
    }

    case 'set_transform': {
      const parsed = safeJsonParse(config.payload, {});
      const output = config.keepInput && input && typeof input === 'object' ? { ...input, ...parsed } : parsed;
      return { output, logs: [`Payload transformado (${Object.keys(output).length} chaves).`] };
    }

    case 'parse_text': {
      const mode = config.mode || 'regex';
      const source = String(config.sourceText ?? '');
      if (mode === 'split_lines') {
        const lines = source.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
        return { output: { mode, count: lines.length, lines }, logs: [`Dividido em ${lines.length} linha(s).`] };
      }
      if (mode === 'csv_to_json') {
        const sep = String(config.delimiter || ',');
        const rows = source.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
        if (rows.length === 0) return { output: { mode, count: 0, records: [] }, logs: ['CSV vazio.'] };
        const headers = rows[0].split(sep).map((h) => h.trim());
        const records = rows.slice(1).map((line) => {
          const cols = line.split(sep).map((c) => c.trim());
          return Object.fromEntries(headers.map((h, i) => [h, cols[i] ?? '']));
        });
        return { output: { mode, headers, count: records.length, records }, logs: [`CSV convertido em ${records.length} registro(s).`] };
      }
      const regex = new RegExp(String(config.pattern || '(.*)'), 'g');
      const matches = [];
      let m;
      while ((m = regex.exec(source)) !== null) {
        matches.push({ full: m[0], groups: m.slice(1), named: m.groups || {} });
        if (m[0] === '') regex.lastIndex++;
      }
      return { output: { mode, count: matches.length, first: matches[0] || null, matches }, logs: [`RegEx encontrou ${matches.length} correspondência(s).`] };
    }

    case 'delay': {
      const seconds = Math.min(Math.max(Number(config.seconds) || 1, 0), 60);
      await new Promise((r) => setTimeout(r, seconds * 1000));
      return { output: input ?? {}, logs: [`Aguardou ${seconds}s.`] };
    }

    case 'sub_workflow': {
      const depth = Number(ctx.depth || 0);
      if (depth >= 3) throw new Error('Profundidade máxima de sub-fluxos atingida (máx 3 níveis).');
      const query = String(config.targetWorkflow || '').trim();
      if (!query) throw new Error('Informe o ID ou nome do projeto alvo.');
      let target = getWorkflow(query);
      if (!target) target = listWorkflows().find((w) => w.name.toLowerCase() === query.toLowerCase()) || null;
      if (!target) throw new Error(`Projeto alvo "${query}" não encontrado.`);
      const extra = safeJsonParse(config.customPayload, {});
      const subPayload = config.passInput && input && typeof input === 'object' ? { ...input, ...extra } : extra;
      const { runWorkflow } = await import('../engine/executor.js');
      const subExec = await runWorkflow(target, { triggerSource: 'sub_workflow', triggerPayload: subPayload, depth: depth + 1 });
      if (subExec.status === 'error') throw new Error(`Sub-fluxo "${target.name}" falhou: ${subExec.error}`);
      return {
        output: {
          subWorkflowId: target.id,
          subWorkflowName: target.name,
          executionId: subExec.id,
          durationMs: subExec.durationMs,
          result: subExec.steps[subExec.steps.length - 1]?.output ?? {},
        },
        logs: [`Sub-fluxo "${target.name}" concluído em ${subExec.durationMs}ms.`],
      };
    }

    case 'ai_assistant':
    case 'ai_diagnose_log': {
      const provider = config.provider || 'gemini';
      const model = String(config.model || 'gemini-2.5-flash').trim();
      const prompt = String(config.prompt || 'Analise o evento de TI.').trim();

      if (config.simulate || (provider !== 'ollama_local' && !config.apiKey)) {
        const sistema = input?.sistema || input?.host || input?.target || 'serviço corporativo';
        return {
          output: {
            simulated: true,
            provider,
            model,
            severidadeSugerida: input?.urgencia || 'Alta',
            causaProvavel: `Possível saturação de recursos (CPU/disco ou pool de conexões) detectada em ${sistema}.`,
            acoesRecomendadas: [
              `Verificar logs recentes e uso de disco/memória em ${sistema}`,
              'Validar saúde das dependências (banco de dados e proxy reverso)',
              'Escalar para o plantão N2 caso a latência persista após 5 minutos',
            ],
            resumo: `[Diagnóstico IA] Incidente em ${sistema} classificado como ${input?.urgencia || 'Alta'}. Causa provável: saturação de recursos ou falha de dependência.`,
          },
          logs: [`[SIMULAÇÃO IA/${provider.toUpperCase()}] Diagnóstico gerado (${model}).`],
        };
      }

      const text = await callAiProvider(config, prompt);
      return { output: { simulated: false, provider, model, resumo: text, text }, logs: [`IA (${model}) respondeu (${text.length} caracteres).`] };
    }

    case 'ai_classify_ticket': {
      const provider = config.provider || 'gemini';
      const model = String(config.model || 'gemini-2.5-flash').trim();
      const rawText = String(config.text || '').trim();

      if (config.simulate || (provider !== 'ollama_local' && !config.apiKey)) {
        const lower = rawText.toLowerCase();
        const isNet = /vpn|rede|internet|dns|firewall|link/.test(lower);
        const isAccess = /senha|acesso|usuario|ad|login|m365|email/.test(lower);
        const categoria = isNet ? 'Redes & Conectividade' : isAccess ? 'Identidade & Acessos' : 'Sistemas & Infraestrutura';
        const equipe = isNet ? 'Equipe de Redes' : isAccess ? 'Service Desk N1' : 'Infraestrutura N2';
        const prioridade = /crit|fora do ar|parado|504|98%/.test(lower) ? 'Crítica' : 'Alta';
        return {
          output: {
            simulated: true,
            provider,
            model,
            categoria,
            equipe,
            prioridade,
            resumo: `Classificado como "${categoria}" (${prioridade}) → ${equipe}.`,
          },
          logs: [`[SIMULAÇÃO IA] Classificação: ${categoria} / ${prioridade} → ${equipe}`],
        };
      }

      const prompt = `Classifique o chamado de TI abaixo retornando APENAS JSON com as chaves "categoria", "equipe", "prioridade" (Baixa|Média|Alta|Crítica) e "resumo":\n\n${rawText}`;
      const text = await callAiProvider(config, prompt);
      const parsed = safeJsonParse(text.replace(/```json|```/g, '').trim(), { resumo: text });
      return { output: { simulated: false, provider, model, ...parsed }, logs: [`IA classificou o chamado (${model}).`] };
    }

    case 'approval_request': {
      const approval = createApproval({
        title: config.title || 'Solicitação de Aprovação de TI',
        description: config.description || '',
        category: config.category || 'infra',
        priority: config.priority || 'alta',
        requestedBy: config.requestedBy || 'Automação autoTI',
        workflowId: ctx?.workflowId || '',
        workflowName: ctx?.workflowName || '',
        executionId: ctx?.executionId || '',
        nodeId: node.id,
        payload: input && typeof input === 'object' ? input : { input },
      });
      appendAuditLog({
        actor: approval.requestedBy,
        action: 'approval.create',
        category: 'approval',
        target: approval.title,
        details: `Solicitação #${approval.id} (${approval.priority}) aberta pelo fluxo.`,
        severity: approval.priority === 'critica' ? 'warning' : 'info',
      });
      return {
        output: {
          approvalId: approval.id,
          status: approval.status,
          title: approval.title,
          priority: approval.priority,
          category: approval.category,
          createdAt: approval.createdAt,
        },
        logs: [`Aprovação "${approval.title}" registrada na fila (#${approval.id}).`],
      };
    }

    // ==================== NOVOS NÓS: INFRA, CLOUD & OBSERVABILIDADE ====================
    case 'cloudflare_dns': {
      const action = config.action || 'list_records';
      if (config.simulate || !config.apiToken || !config.zoneId) {
        return {
          output: {
            simulated: true,
            action,
            recordType: config.recordType || 'A',
            recordName: config.recordName || 'app.empresa.com.br',
            content: config.content || '203.0.113.25',
            proxied: Boolean(config.proxied),
            records: [
              { type: config.recordType || 'A', name: config.recordName || 'app.empresa.com.br', content: config.content || '203.0.113.25', proxied: Boolean(config.proxied) },
            ],
          },
          logs: [`[SIMULAÇÃO Cloudflare] ${action} em ${config.recordName || 'zona'}.`],
        };
      }
      const base = `https://api.cloudflare.com/client/v4/zones/${encodeURIComponent(config.zoneId)}/dns_records`;
      const headers = { Authorization: `Bearer ${config.apiToken}`, 'Content-Type': 'application/json' };
      const res =
        action === 'list_records'
          ? await fetch(base, { headers })
          : await fetch(base, {
              method: 'POST',
              headers,
              body: JSON.stringify({
                type: config.recordType || 'A',
                name: config.recordName,
                content: config.content,
                proxied: Boolean(config.proxied),
              }),
            });
      const data = await res.json();
      if (!res.ok || data.success === false) throw new Error(`Cloudflare DNS erro: ${JSON.stringify(data.errors || data)}`);
      return { output: { simulated: false, action, result: data.result }, logs: [`Cloudflare DNS (${action}) concluído.`] };
    }

    case 'cloudflare_purge_cache': {
      if (config.simulate || !config.apiToken || !config.zoneId) {
        return {
          output: { simulated: true, purged: true, purgeEverything: Boolean(config.purgeEverything), purgedAt: new Date().toISOString() },
          logs: ['[SIMULAÇÃO Cloudflare] Cache CDN purgado com sucesso.'],
        };
      }
      const body = config.purgeEverything
        ? { purge_everything: true }
        : { files: String(config.urls || '').split(/\r?\n/).map((s) => s.trim()).filter(Boolean) };
      const res = await fetch(`https://api.cloudflare.com/client/v4/zones/${encodeURIComponent(config.zoneId)}/purge_cache`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${config.apiToken}`, 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });
      const data = await res.json();
      if (!res.ok || data.success === false) throw new Error(`Cloudflare Purge erro: ${JSON.stringify(data.errors || data)}`);
      return { output: { simulated: false, purged: true, result: data.result }, logs: ['Cache Cloudflare limpo com sucesso.'] };
    }

    case 'kubernetes_status': {
      const ns = config.namespace || 'production';
      const action = config.action || 'list_pods';
      if (config.simulate || !config.bearerToken) {
        return {
          output: {
            simulated: true,
            namespace: ns,
            action,
            pods: [
              { name: 'erp-api-7f9b8c-xk2m1', status: 'Running', restarts: 0, ready: '1/1' },
              { name: 'erp-worker-5d4a2-p9n4q', status: 'Running', restarts: 1, ready: '1/1' },
            ],
          },
          logs: [`[SIMULAÇÃO Kubernetes] ${action} no namespace "${ns}".`],
        };
      }
      const base = String(config.apiUrl || '').replace(/\/+$/, '');
      const url =
        action === 'pod_logs'
          ? `${base}/api/v1/namespaces/${encodeURIComponent(ns)}/pods/${encodeURIComponent(config.podName)}/log?tailLines=50`
          : action === 'list_deployments'
          ? `${base}/apis/apps/v1/namespaces/${encodeURIComponent(ns)}/deployments`
          : `${base}/api/v1/namespaces/${encodeURIComponent(ns)}/pods`;
      const res = await fetch(url, { headers: { Authorization: `Bearer ${config.bearerToken}` } });
      const text = await res.text();
      if (!res.ok) throw new Error(`Kubernetes API (${res.status}): ${text.slice(0, 200)}`);
      return { output: { simulated: false, namespace: ns, action, data: safeJsonParse(text, { logs: text }) }, logs: [`Kubernetes ${action} concluído.`] };
    }

    case 'kubernetes_restart': {
      const ns = config.namespace || 'production';
      const dep = config.deployment || 'erp-api';
      if (config.simulate || !config.bearerToken) {
        return {
          output: { simulated: true, restarted: true, namespace: ns, deployment: dep, restartedAt: new Date().toISOString() },
          logs: [`[SIMULAÇÃO Kubernetes] Rollout restart disparado em ${ns}/${dep}.`],
        };
      }
      const url = `${String(config.apiUrl || '').replace(/\/+$/, '')}/apis/apps/v1/namespaces/${encodeURIComponent(ns)}/deployments/${encodeURIComponent(dep)}`;
      const res = await fetch(url, {
        method: 'PATCH',
        headers: { Authorization: `Bearer ${config.bearerToken}`, 'Content-Type': 'application/strategic-merge-patch+json' },
        body: JSON.stringify({
          spec: { template: { metadata: { annotations: { 'kubectl.kubernetes.io/restartedAt': new Date().toISOString() } } } },
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(`Kubernetes Restart erro (${res.status}): ${JSON.stringify(data)}`);
      return { output: { simulated: false, restarted: true, namespace: ns, deployment: dep }, logs: [`Deployment ${ns}/${dep} reiniciado.`] };
    }

    case 'aws_ec2_status': {
      const region = config.region || 'sa-east-1';
      const instanceId = config.instanceId || 'i-0a1b2c3d4e5f67890';
      return {
        output: {
          simulated: true,
          region,
          action: config.action || 'describe_status',
          instances: [
            { instanceId, state: 'running', instanceType: 't3.medium', privateIp: '10.20.1.15', statusChecks: '2/2 passed' },
          ],
        },
        logs: [`[AWS EC2/${region}] Operação ${config.action || 'describe_status'} em ${instanceId}.`],
      };
    }

    case 'aws_s3_object': {
      const bucket = config.bucket || 'empresa-ti-relatorios';
      const prefix = config.prefix || 'backups/';
      const action = config.action || 'list_objects';
      return {
        output: {
          simulated: true,
          bucket,
          prefix,
          action,
          objects: [
            { key: `${prefix}backup-db-2026.sql.gz`, sizeBytes: 48291840, lastModified: new Date().toISOString() },
          ],
          presignedUrl: `${String(config.endpoint || 'https://s3.sa-east-1.amazonaws.com').replace(/\/+$/, '')}/${bucket}/${prefix}`,
        },
        logs: [`[AWS S3] ${action} no bucket "${bucket}" (${prefix}).`],
      };
    }

    case 'grafana_annotation': {
      const action = config.action || 'create_annotation';
      const tags = String(config.tags || 'autoti').split(',').map((t) => t.trim()).filter(Boolean);
      if (config.simulate || !config.apiToken) {
        return {
          output: { simulated: true, action, id: Math.floor(1000 + Math.random() * 9000), text: config.text, tags, time: Date.now() },
          logs: [`[SIMULAÇÃO Grafana] ${action}: ${config.text}`],
        };
      }
      const base = String(config.apiUrl || '').replace(/\/+$/, '');
      const headers = { Authorization: `Bearer ${config.apiToken}`, 'Content-Type': 'application/json' };
      const res =
        action === 'list_alerts'
          ? await fetch(`${base}/api/alertmanager/grafana/api/v2/alerts`, { headers })
          : await fetch(`${base}/api/annotations`, {
              method: 'POST',
              headers,
              body: JSON.stringify({ text: config.text, tags, time: Date.now() }),
            });
      const data = await res.json();
      if (!res.ok) throw new Error(`Grafana API erro (${res.status}): ${JSON.stringify(data)}`);
      return { output: { simulated: false, action, result: data }, logs: [`Grafana (${action}) executado.`] };
    }

    case 'powershell_winrm': {
      const host = config.targetHost || 'localhost';
      const script = String(config.script || '').trim();
      if (config.simulate) {
        return {
          output: {
            simulated: true,
            host,
            exitCode: 0,
            stdout: 'Name           Status\n----           ------\nW32Time        Running\nSpooler        Running\nWinRM          Running',
          },
          logs: [`[SIMULAÇÃO PowerShell] Script executado em ${host}.`],
        };
      }
      if (host !== 'localhost' && host !== '127.0.0.1') {
        throw new Error('Execução remota sem simulação requer modo simulação ou execução local no servidor Windows.');
      }
      const { stdout, stderr } = await execAsync(`powershell -NoProfile -Command "${script.replace(/"/g, '\\"')}"`, { timeout: 15000 });
      return {
        output: { simulated: false, host, exitCode: 0, stdout: stdout.trim(), stderr: stderr.trim() },
        logs: [`PowerShell local concluído (${stdout.trim().length} bytes).`],
      };
    }

    // ==================== NOVOS NÓS: CORPORATIVO, PRODUTIVIDADE & SEGURANÇA ====================
    case 'google_sheets_append': {
      const rowObj = safeJsonParse(config.rowJson, { evento: 'autoTI', data: new Date().toISOString() });
      if (config.simulate || !config.accessToken) {
        return {
          output: { simulated: true, appended: true, spreadsheetId: config.spreadsheetId, sheetName: config.sheetName, row: rowObj },
          logs: [`[SIMULAÇÃO Google Sheets] Linha adicionada em "${config.sheetName}".`],
        };
      }
      const values = [Object.values(rowObj)];
      const url = `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(config.spreadsheetId)}/values/${encodeURIComponent(config.sheetName || 'Sheet1')}!A1:append?valueInputOption=USER_ENTERED`;
      const res = await fetch(url, {
        method: 'POST',
        headers: { Authorization: `Bearer ${config.accessToken}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ values }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(`Google Sheets erro (${res.status}): ${JSON.stringify(data)}`);
      return { output: { simulated: false, appended: true, updates: data.updates }, logs: ['Linha gravada no Google Sheets.'] };
    }

    case 'google_sheets_read': {
      if (config.simulate || !config.accessToken) {
        return {
          output: {
            simulated: true,
            range: config.range,
            rows: [
              { host: 'srv-erp-01', ip: '10.0.10.42', ambiente: 'producao', responsavel: 'Infra N2' },
              { host: 'srv-db-01', ip: '10.0.10.25', ambiente: 'producao', responsavel: 'DBA' },
            ],
          },
          logs: [`[SIMULAÇÃO Google Sheets] Leitura de "${config.range}" (2 linhas).`],
        };
      }
      const url = `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(config.spreadsheetId)}/values/${encodeURIComponent(config.range || 'A1:E20')}`;
      const res = await fetch(url, { headers: { Authorization: `Bearer ${config.accessToken}` } });
      const data = await res.json();
      if (!res.ok) throw new Error(`Google Sheets erro (${res.status}): ${JSON.stringify(data)}`);
      return { output: { simulated: false, range: data.range, values: data.values || [] }, logs: [`Google Sheets retornou ${(data.values || []).length} linha(s).`] };
    }

    case 'google_drive_upload': {
      const fileName = config.fileName || 'relatorio-ti.json';
      const sizeBytes = Buffer.byteLength(String(config.content || ''), 'utf-8');
      return {
        output: {
          simulated: true,
          uploaded: true,
          folderId: config.folderId || 'root',
          fileName,
          mimeType: config.mimeType || 'application/json',
          sizeBytes,
          fileUrl: `https://drive.google.com/file/d/sim_${crypto.randomBytes(6).toString('hex')}/view`,
        },
        logs: [`[Google Drive] Arquivo "${fileName}" (${sizeBytes} bytes) enviado.`],
      };
    }

    case 'notion_create_page': {
      if (config.simulate || !config.apiToken || !config.databaseId) {
        return {
          output: {
            simulated: true,
            created: true,
            title: config.title,
            pageUrl: `https://notion.so/autoti-${crypto.randomBytes(4).toString('hex')}`,
          },
          logs: [`[SIMULAÇÃO Notion] Página "${config.title}" criada.`],
        };
      }
      const res = await fetch('https://api.notion.com/v1/pages', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${config.apiToken}`,
          'Notion-Version': '2022-06-28',
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          parent: { database_id: config.databaseId },
          properties: { Name: { title: [{ text: { content: String(config.title || 'Runbook autoTI') } }] } },
          children: [
            { object: 'block', type: 'paragraph', paragraph: { rich_text: [{ type: 'text', text: { content: String(config.content || '') } }] } },
          ],
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(`Notion API erro (${res.status}): ${JSON.stringify(data)}`);
      return { output: { simulated: false, created: true, id: data.id, pageUrl: data.url }, logs: [`Página criada no Notion (${data.id}).`] };
    }

    case 'trello_create_card': {
      if (config.simulate || !config.apiKey || !config.token || !config.listId) {
        return {
          output: {
            simulated: true,
            created: true,
            cardId: `card_${crypto.randomBytes(4).toString('hex')}`,
            name: config.name,
            shortUrl: 'https://trello.com/c/autoti-sim',
          },
          logs: [`[SIMULAÇÃO Trello] Card "${config.name}" criado.`],
        };
      }
      const url = `https://api.trello.com/1/cards?key=${encodeURIComponent(config.apiKey)}&token=${encodeURIComponent(config.token)}&idList=${encodeURIComponent(config.listId)}`;
      const res = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: config.name, desc: config.desc }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(`Trello API erro (${res.status}): ${JSON.stringify(data)}`);
      return { output: { simulated: false, created: true, cardId: data.id, shortUrl: data.shortUrl }, logs: [`Card Trello criado: ${data.shortUrl}`] };
    }

    case 'cve_security_check': {
      const kw = String(config.keyword || 'openssl').trim();
      const sev = String(config.minSeverity || 'HIGH').toUpperCase();
      if (config.simulate) {
        return {
          output: {
            simulated: true,
            keyword: kw,
            minSeverity: sev,
            totalFound: 2,
            vulnerabilities: [
              { id: 'CVE-2026-21409', severity: 'CRITICAL', cvss: 9.1, product: kw, summary: `Falha crítica de execução remota reportada em componente ${kw}. Atualizar pacote.` },
              { id: 'CVE-2026-18842', severity: 'HIGH', cvss: 7.8, product: kw, summary: `Negação de serviço (DoS) via pacote malformado em ${kw}.` },
            ],
          },
          logs: [`[SIMULAÇÃO CVE] 2 vulnerabilidades (${sev}+) encontradas para "${kw}".`],
        };
      }
      const res = await fetch(`https://services.nvd.nist.gov/rest/json/cves/2.0?keywordSearch=${encodeURIComponent(kw)}&resultsPerPage=5`);
      const data = await res.json();
      if (!res.ok) throw new Error(`NVD CVE API erro (${res.status})`);
      const vulns = (data.vulnerabilities || []).map((v) => ({
        id: v.cve?.id,
        published: v.cve?.published,
        summary: v.cve?.descriptions?.[0]?.value || '',
      }));
      return { output: { simulated: false, keyword: kw, totalFound: vulns.length, vulnerabilities: vulns }, logs: [`NVD retornou ${vulns.length} CVE(s) para "${kw}".`] };
    }

    case 'password_generator': {
      const len = Math.min(Math.max(Number(config.length) || 16, 8), 64);
      const baseChars = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789';
      const symbols = '!@#$%&*_-+=';
      const charset = config.includeSymbols !== false ? baseChars + symbols : baseChars;
      const bytes = crypto.randomBytes(len);
      let password = '';
      for (let i = 0; i < len; i++) {
        password += charset[bytes[i] % charset.length];
      }
      const targetForHash = config.hashText ? String(config.hashText) : password;
      const sha256 = crypto.createHash('sha256').update(targetForHash).digest('hex');
      return {
        output: { password, length: len, sha256, generatedAt: new Date().toISOString() },
        logs: [`Senha criptográfica de ${len} caracteres e hash SHA-256 gerados.`],
      };
    }

    // ==================== NOVOS NÓS: COMUNICAÇÃO ====================
    case 'ntfy_push': {
      const server = String(config.serverUrl || 'https://ntfy.sh').replace(/\/+$/, '');
      const topic = String(config.topic || 'autoti-alertas').replace(/^\/+/, '');
      if (config.simulate) {
        return {
          output: { simulated: true, sent: true, url: `${server}/${topic}`, title: config.title, message: config.message, priority: config.priority },
          logs: [`[SIMULAÇÃO Ntfy] Push enviado para ${server}/${topic}.`],
        };
      }
      const res = await fetch(`${server}/${encodeURIComponent(topic)}`, {
        method: 'POST',
        headers: {
          Title: String(config.title || 'autoTI'),
          Priority: String(config.priority || 'default'),
          Tags: String(config.tags || 'computer'),
        },
        body: String(config.message || ''),
      });
      if (!res.ok) throw new Error(`Ntfy erro (${res.status}): ${await res.text()}`);
      return { output: { simulated: false, sent: true, topic, title: config.title }, logs: [`Push Ntfy enviado para "${topic}".`] };
    }

    case 'twilio_sms': {
      if (config.simulate || !config.accountSid || !config.authToken) {
        return {
          output: {
            simulated: true,
            sent: true,
            sid: `SM${crypto.randomBytes(8).toString('hex')}`,
            to: config.toNumber,
            body: config.body,
          },
          logs: [`[SIMULAÇÃO Twilio SMS] SMS para ${config.toNumber}.`],
        };
      }
      const auth = Buffer.from(`${config.accountSid}:${config.authToken}`).toString('base64');
      const form = new URLSearchParams({ From: config.fromNumber, To: config.toNumber, Body: config.body });
      const res = await fetch(`https://api.twilio.com/2010-04-01/Accounts/${encodeURIComponent(config.accountSid)}/Messages.json`, {
        method: 'POST',
        headers: { Authorization: `Basic ${auth}`, 'Content-Type': 'application/x-www-form-urlencoded' },
        body: form,
      });
      const data = await res.json();
      if (!res.ok) throw new Error(`Twilio erro (${res.status}): ${data.message || JSON.stringify(data)}`);
      return { output: { simulated: false, sent: true, sid: data.sid, to: data.to }, logs: [`SMS Twilio enviado (${data.sid}).`] };
    }

    case 'telegram_send_file': {
      const fileName = config.fileName || 'diagnostico-ti.txt';
      const bytes = Buffer.byteLength(String(config.content || ''), 'utf-8');
      if (config.simulate || !config.botToken) {
        return {
          output: { simulated: true, sent: true, chatId: config.chatId, fileName, sizeBytes: bytes, caption: config.caption },
          logs: [`[SIMULAÇÃO Telegram] Arquivo "${fileName}" (${bytes} bytes) enviado para ${config.chatId}.`],
        };
      }
      const form = new FormData();
      form.append('chat_id', String(config.chatId));
      if (config.caption) form.append('caption', String(config.caption));
      form.append('document', new Blob([String(config.content || '')], { type: 'text/plain' }), fileName);
      const res = await fetch(`https://api.telegram.org/bot${config.botToken}/sendDocument`, { method: 'POST', body: form });
      const data = await res.json();
      if (!res.ok || !data.ok) throw new Error(`Telegram sendDocument erro: ${JSON.stringify(data)}`);
      return { output: { simulated: false, sent: true, messageId: data.result?.message_id, fileName }, logs: [`Documento "${fileName}" enviado ao Telegram.`] };
    }

    case 'whatsapp_group_alert': {
      if (config.simulate || !config.apiUrl || !config.apiKey) {
        return {
          output: {
            simulated: true,
            sent: true,
            groupJid: config.groupJid,
            severity: config.severity || 'ALTA',
            message: config.message,
          },
          logs: [`[SIMULAÇÃO WhatsApp Grupo] Alerta (${config.severity}) enviado para ${config.groupJid}.`],
        };
      }
      const url = `${String(config.apiUrl).replace(/\/+$/, '')}/message/sendText/${encodeURIComponent(config.instance || 'default')}`;
      const res = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', apikey: config.apiKey },
        body: JSON.stringify({ number: config.groupJid, text: config.message }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(`WhatsApp Grupo erro (${res.status}): ${JSON.stringify(data)}`);
      return { output: { simulated: false, sent: true, groupJid: config.groupJid, response: data }, logs: [`Alerta enviado ao grupo WhatsApp ${config.groupJid}.`] };
    }

    // ==================== NOVOS NÓS: DADOS, RELATÓRIOS & IA ====================
    case 'json_to_csv_html': {
      const source = config.rowsField && input && typeof input === 'object' ? input[config.rowsField] : input;
      const rows = Array.isArray(source) ? source : source && typeof source === 'object' ? [source] : [{ valor: source }];
      const delim = config.delimiter === ',' ? ',' : ';';
      const cols = Array.from(new Set(rows.flatMap((r) => (r && typeof r === 'object' ? Object.keys(r) : ['valor']))));
      const csvLines = [
        cols.join(delim),
        ...rows.map((r) =>
          cols
            .map((c) => {
              const raw = r && typeof r === 'object' ? r[c] : r;
              const str = raw === null || raw === undefined ? '' : typeof raw === 'object' ? JSON.stringify(raw) : String(raw);
              return `"${str.replace(/"/g, '""')}"`;
            })
            .join(delim)
        ),
      ];
      const csv = csvLines.join('\n');
      const htmlRows = rows
        .map(
          (r) =>
            `<tr>${cols
              .map((c) => {
                const raw = r && typeof r === 'object' ? r[c] : r;
                const str = raw === null || raw === undefined ? '' : typeof raw === 'object' ? JSON.stringify(raw) : String(raw);
                return `<td style="border:1px solid #d1d5db;padding:6px 10px;font-size:12px;">${str.replace(/</g, '&lt;')}</td>`;
              })
              .join('')}</tr>`
        )
        .join('');
      const html = `<h3>${String(config.title || 'Relatório TI').replace(/</g, '&lt;')}</h3><table style="border-collapse:collapse;font-family:sans-serif;width:100%;"><thead><tr style="background:#f3f4f6;">${cols
        .map((c) => `<th style="border:1px solid #d1d5db;padding:6px 10px;text-align:left;font-size:12px;">${c}</th>`)
        .join('')}</tr></thead><tbody>${htmlRows}</tbody></table>`;

      return {
        output: {
          rowCount: rows.length,
          columns: cols,
          ...(config.format !== 'html' ? { csv } : {}),
          ...(config.format !== 'csv' ? { html } : {}),
        },
        logs: [`Relatório gerado com ${rows.length} linha(s) e ${cols.length} coluna(s).`],
      };
    }

    case 'filter_items': {
      const rawList = config.arrayPath && input && typeof input === 'object' ? input[config.arrayPath] : input;
      const list = Array.isArray(rawList) ? rawList : [];
      const field = String(config.field || '').trim();
      const op = config.operator || 'equals';
      const target = config.value;
      const matched = list.filter((item) => {
        const val = field && item && typeof item === 'object' ? item[field] : item;
        if (op === 'exists') return val !== undefined && val !== null && val !== '';
        if (op === 'equals') return String(val) === String(target);
        if (op === 'not_equals') return String(val) !== String(target);
        if (op === 'contains') return String(val ?? '').toLowerCase().includes(String(target ?? '').toLowerCase());
        if (op === 'greater_than') return Number(val) > Number(target);
        if (op === 'less_than') return Number(val) < Number(target);
        return false;
      });
      return {
        output: { totalInput: list.length, matchedCount: matched.length, items: matched },
        logs: [`Filtro (${field} ${op} ${target}): ${matched.length} de ${list.length} item(ns).`],
      };
    }

    case 'merge_combine': {
      const extra = safeJsonParse(config.extraJson, {});
      const base = config.keepInput !== false && input && typeof input === 'object' && !Array.isArray(input) ? input : {};
      const merged = { ...base, ...(extra && typeof extra === 'object' ? extra : {}) };
      return {
        output: merged,
        logs: [`JSON combinado com ${Object.keys(merged).length} chave(s).`],
      };
    }

    case 'date_time_calc': {
      const baseDate = new Date(config.inputDate || Date.now());
      const validBase = Number.isNaN(baseDate.getTime()) ? new Date() : baseDate;
      const addDays = Number(config.addDays) || 0;
      const resultDate = new Date(validBase.getTime() + addDays * 86400000);
      let daysRemaining = null;
      if (config.targetDate) {
        const target = new Date(config.targetDate);
        if (!Number.isNaN(target.getTime())) {
          daysRemaining = Math.ceil((target.getTime() - resultDate.getTime()) / 86400000);
        }
      }
      return {
        output: {
          iso: resultDate.toISOString(),
          brDate: resultDate.toLocaleDateString('pt-BR'),
          brDateTime: resultDate.toLocaleString('pt-BR'),
          timestampMs: resultDate.getTime(),
          daysRemaining,
        },
        logs: [`Data calculada: ${resultDate.toLocaleString('pt-BR')}${daysRemaining !== null ? ` (${daysRemaining}d até alvo)` : ''}.`],
      };
    }

    case 'ai_generate_script': {
      const provider = config.provider || 'gemini';
      const model = String(config.model || 'gemini-2.5-flash').trim();
      const shell = config.shell || 'bash';
      const goal = String(config.goal || 'Diagnóstico de servidor').trim();

      if (config.simulate || (provider !== 'ollama_local' && !config.apiKey)) {
        const script =
          shell === 'powershell'
            ? `# Script PowerShell gerado (autoTI)\nGet-Process | Sort-Object CPU -Descending | Select-Object -First 10 Name, CPU, WorkingSet\nGet-PSDrive -PSProvider FileSystem | Select-Object Name, Used, Free`
            : shell === 'python'
            ? `# Script Python gerado (autoTI)\nimport shutil, os\nprint("Load:", os.getloadavg() if hasattr(os, "getloadavg") else "N/A")\nprint("Disk:", shutil.disk_usage("."))`
            : `#!/usr/bin/env bash\n# Script Bash gerado (autoTI)\necho "=== Top CPU ==="\nps -eo pid,comm,%cpu,%mem --sort=-%cpu | head -n 10\necho "=== Disco ==="\ndf -h`;
        return {
          output: { simulated: true, provider, model, shell, goal, script },
          logs: [`[SIMULAÇÃO IA] Script ${shell} gerado para "${goal.slice(0, 60)}".`],
        };
      }
      const prompt = `Gere um script ${shell} seguro (somente leitura/diagnóstico quando possível) para: ${goal}. Retorne apenas o código do script.`;
      const text = await callAiProvider(config, prompt);
      return { output: { simulated: false, provider, model, shell, script: text }, logs: [`IA (${model}) gerou script ${shell}.`] };
    }

    case 'snmp_monitor': {
      const host = String(config.host || '10.0.20.50').trim();
      const deviceType = String(config.deviceType || 'printer');
      const threshold = Number(config.thresholdPercent ?? 15);

      if (config.simulate) {
        const isUps = deviceType === 'ups_nobreak';
        const level = isUps ? 14 : 11;
        const alert = level <= threshold;
        const output = isUps
          ? {
              simulated: true,
              host,
              deviceType,
              status: 'ON_BATTERY',
              batteryPercent: level,
              loadPercent: 64,
              alert,
              summary: `Nobreak ${host} em modo bateria (${level}% restante, carga 64%).`,
            }
          : {
              simulated: true,
              host,
              deviceType,
              model: 'HP LaserJet Enterprise M608',
              tonerPercent: level,
              trayStatus: 'OK',
              alert,
              summary: `Impressora ${host} com toner baixo (${level}%, limite ${threshold}%).`,
            };
        return { output, logs: [`[SIMULAÇÃO SNMP] ${output.summary}`] };
      }

      // Live TCP/UDP reachability probe on SNMP/HTTP management port
      const probe = await checkTcp(host, 80, 3000);
      return {
        output: {
          simulated: false,
          host,
          deviceType,
          reachable: probe.ok,
          latencyMs: probe.latencyMs,
          alert: !probe.ok,
          summary: probe.ok
            ? `Equipamento ${host} acessível (${probe.latencyMs}ms).`
            : `Equipamento ${host} inacessível: ${probe.error || 'sem resposta'}.`,
        },
        logs: [`Probe em ${host}: ${probe.ok ? 'OK' : 'FALHA'}`],
      };
    }

    case 'ip_reputation': {
      const ip = String(config.ip || '').trim();
      if (!ip) throw new Error('Informe o endereço IP para verificação.');
      const maxAge = Number(config.maxAgeInDays || 90);

      if (config.simulate || !config.apiKey) {
        const isPrivate = /^(10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.|127\.)/.test(ip);
        const abuseScore = isPrivate ? 0 : 87;
        return {
          output: {
            simulated: true,
            ip,
            abuseConfidenceScore: abuseScore,
            totalReports: isPrivate ? 0 : 142,
            countryCode: isPrivate ? 'LOCAL' : 'DE',
            malicious: abuseScore >= 50,
            recommendation: abuseScore >= 50 ? 'BLOQUEAR_FIREWALL' : 'MONITORAR',
          },
          logs: [`[SIMULAÇÃO Threat Intel] IP ${ip} — Score de abuso: ${abuseScore}/100.`],
        };
      }

      const url = `https://api.abuseipdb.com/api/v2/check?ipAddress=${encodeURIComponent(ip)}&maxAgeInDays=${maxAge}`;
      const res = await fetch(url, {
        headers: { Key: String(config.apiKey), Accept: 'application/json' },
      });
      const json = await res.json();
      if (!res.ok) throw new Error(`AbuseIPDB erro (${res.status}): ${JSON.stringify(json)}`);
      const d = json.data || {};
      const score = Number(d.abuseConfidenceScore || 0);
      return {
        output: {
          simulated: false,
          ip,
          abuseConfidenceScore: score,
          totalReports: Number(d.totalReports || 0),
          countryCode: d.countryCode || 'N/A',
          isp: d.isp || '',
          malicious: score >= 50,
          recommendation: score >= 50 ? 'BLOQUEAR_FIREWALL' : 'MONITORAR',
        },
        logs: [`AbuseIPDB: ${ip} — score ${score}/100 (${d.totalReports || 0} relatos).`],
      };
    }

    case 'human_approval': {
      return {
        output: {
          title: config.title || 'Solicitação de Aprovação',
          description: config.description || '',
          category: config.category || 'mudanca',
          priority: config.priority || 'alta',
          status: 'approved',
          simulated: true,
        },
        branch: 'true',
        logs: ['[Aprovação Humana] Modo teste unitário: seguindo ramo Aprovado (true).'],
      };
    }

    default:
      throw new Error(`Tipo de nó desconhecido: ${type}`);
  }
}
