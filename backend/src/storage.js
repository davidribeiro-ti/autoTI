import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { IT_TEMPLATES } from './templates.js';
import { getDb, closeDb, getMeta, setMeta } from './db/database.js';
import {
  encryptSecret,
  decryptSecret,
  hashPassword,
  verifyPassword,
  sha256Hex,
} from './security/crypto.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

export function getDataDir() {
  return process.env.OPSFLOW_DATA_DIR || path.resolve(__dirname, '../data');
}

export const DATA_DIR = getDataDir();

const DEFAULT_SETTINGS = {
  profile: {
    name: 'Administrador de TI',
    username: 'admin.ti',
    role: 'Operações & Infraestrutura',
    email: 'admin.ti@empresa.local',
    organization: 'Departamento de TI',
  },
  security: {
    requireApiKey: false,
    passwordUpdatedAt: '',
  },
  system: {
    baseUrl: 'http://localhost:3001',
    timezone: 'America/Sao_Paulo',
    schedulerEnabled: true,
    maxStepsPerRun: 100,
    maxConcurrentRuns: 5,
    defaultTimeoutMs: 10000,
    executionRetention: 200,
  },
  appearance: {
    mode: 'light',
    preset: 'verde',
    primary: '#4EA427',
    primaryDark: '#348315',
    accentSoft: '#D8E987',
    border: '#BEC383',
    appName: 'autoTI',
    logoLight: '',
    logoDark: '',
    fontFamily: 'geist',
    fontScale: 'normal',
    radius: 'rounded',
    surfaceStyle: 'bordered',
    density: 'normal',
    bgTone: 'organic',
    edgeType: 'default',
    edgeAnimated: false,
  },
};

function db() {
  return getDb(getDataDir());
}

function safeId(id) {
  return String(id).replace(/[^a-zA-Z0-9_-]/g, '');
}

function parseJsonSafe(raw, fallback) {
  try {
    return JSON.parse(raw);
  } catch {
    return fallback;
  }
}

function readLegacyJson(filePath, fallback = null) {
  try {
    if (!fs.existsSync(filePath)) return fallback;
    return JSON.parse(fs.readFileSync(filePath, 'utf-8'));
  } catch {
    return fallback;
  }
}

function daysFromNowIso(days) {
  const d = new Date();
  d.setDate(d.getDate() + days);
  return d.toISOString().slice(0, 10);
}

function minutesAgoIso(minutes) {
  return new Date(Date.now() - minutes * 60000).toISOString();
}

export const EXAMPLE_CREDENTIALS = [
  {
    id: 'cred_ex_smtp',
    name: 'SMTP Corporativo (Microsoft 365)',
    type: 'smtp',
    data: {
      host: 'smtp.office365.com',
      port: '587',
      user: 'autoti@empresa.com.br',
      pass: 'exemplo-senha-app-smtp',
    },
  },
  {
    id: 'cred_ex_ssh',
    name: 'Servidor Linux Produção (SSH)',
    type: 'ssh',
    data: {
      host: '10.0.10.25',
      port: '22',
      username: 'opsbot',
      password: 'exemplo-senha-ssh',
    },
  },
  {
    id: 'cred_ex_telegram',
    name: 'Bot Alertas Infra (Telegram)',
    type: 'telegram',
    data: {
      botToken: '7123456789:AAExEmPlO_ToKeN_TeLeGrAm_TI',
      chatId: '-1001987654321',
    },
  },
  {
    id: 'cred_ex_whatsapp',
    name: 'Plantão TI (WhatsApp Evolution)',
    type: 'whatsapp',
    data: {
      apiUrl: 'http://10.0.10.30:8080',
      instance: 'plantao-ti',
      apiKey: 'evo-key-exemplo-2026',
    },
  },
  {
    id: 'cred_ex_itsm',
    name: 'GLPI Service Desk Interno',
    type: 'itsm',
    data: {
      baseUrl: 'https://glpi.empresa.local/apirest.php',
      appToken: 'glpi-app-token-exemplo',
      userToken: 'glpi-user-token-exemplo',
    },
  },
  {
    id: 'cred_ex_zabbix',
    name: 'Zabbix Monitoramento NOC',
    type: 'zabbix',
    data: {
      apiUrl: 'https://zabbix.empresa.local/api_jsonrpc.php',
      apiToken: 'zbx-api-token-exemplo-2026',
    },
  },
  {
    id: 'cred_ex_ldap',
    name: 'Active Directory Matriz (DC01)',
    type: 'ldap',
    data: {
      serverUrl: 'ldaps://dc01.empresa.local:636',
      baseDn: 'DC=empresa,DC=local',
      bindUser: 'CN=svc_autoti,OU=Servicos,DC=empresa,DC=local',
      bindPassword: 'exemplo-senha-ldap',
    },
  },
  {
    id: 'cred_ex_github',
    name: 'GitHub Organização Infra',
    type: 'github',
    data: {
      token: 'ghp_ExemploTokenGitHubInfra2026',
      repo: 'empresa/infra-automacao',
    },
  },
];

export const EXAMPLE_VARIABLES = [
  {
    id: 'var_ex_ambiente',
    key: 'AMBIENTE_ATUAL',
    value: 'producao',
    scope: 'producao',
    description: 'Identificação do ambiente principal de execução das automações.',
    secret: false,
  },
  {
    id: 'var_ex_email_ti',
    key: 'EMAIL_PLANTAO_TI',
    value: 'plantao.ti@empresa.local',
    scope: 'global',
    description: 'Lista de distribuição do plantão de infraestrutura para alertas críticos.',
    secret: false,
  },
  {
    id: 'var_ex_erp_ip',
    key: 'SERVIDOR_ERP_IP',
    value: '10.0.10.42',
    scope: 'producao',
    description: 'Endereço IP interno do servidor principal do ERP corporativo.',
    secret: false,
  },
  {
    id: 'var_ex_dominio',
    key: 'DOMINIO_CORPORATIVO',
    value: 'empresa.com.br',
    scope: 'global',
    description: 'Domínio principal usado para validações de DNS, SSL e e-mails.',
    secret: false,
  },
  {
    id: 'var_ex_glpi_url',
    key: 'GLPI_BASE_URL',
    value: 'https://glpi.empresa.local/apirest.php',
    scope: 'global',
    description: 'Endpoint interno do Service Desk GLPI.',
    secret: false,
  },
];

export function getExampleAssets() {
  return [
    {
      id: 'asset_ex_ssl_portal',
      name: 'Certificado SSL Wildcard *.empresa.com.br',
      category: 'ssl',
      identifier: '*.empresa.com.br',
      owner: 'Equipe Infraestrutura',
      vendor: 'DigiCert / Let’s Encrypt',
      environment: 'producao',
      status: 'critico',
      expiresAt: daysFromNowIso(9),
      costMonthly: 0,
      notes: 'Renovar via fluxo de certificado e recarregar Nginx/Ingress.',
    },
    {
      id: 'asset_ex_m365',
      name: 'Licenças Microsoft 365 Business Premium (85 usuários)',
      category: 'licenca',
      identifier: 'TENANT-M365-BR',
      owner: 'Gestão de TI',
      vendor: 'Microsoft CSP',
      environment: 'producao',
      status: 'ativo',
      expiresAt: daysFromNowIso(22),
      costMonthly: 9350,
      notes: 'Revisar usuários inativos no Entra ID antes da renovação.',
    },
    {
      id: 'asset_ex_dominio',
      name: 'Domínio Corporativo empresa.com.br',
      category: 'dominio',
      identifier: 'empresa.com.br',
      owner: 'Equipe Redes & DNS',
      vendor: 'Registro.br',
      environment: 'producao',
      status: 'ativo',
      expiresAt: daysFromNowIso(64),
      costMonthly: 40,
      notes: 'DNS autoritativo hospedado em Cloudflare.',
    },
    {
      id: 'asset_ex_firewall',
      name: 'Contrato Fortigate 100F (UTM + Suporte 24x7)',
      category: 'contrato',
      identifier: 'FG100F-MATRIZ-01',
      owner: 'Segurança da Informação',
      vendor: 'Fortinet Partner',
      environment: 'producao',
      status: 'ativo',
      expiresAt: daysFromNowIso(145),
      costMonthly: 1850,
      notes: 'Link redundante matriz + VPN SSL corporativa.',
    },
    {
      id: 'asset_ex_srv_db',
      name: 'Servidor Banco de Dados SRV-DB-01 (PostgreSQL 16)',
      category: 'servidor',
      identifier: '10.0.10.25',
      owner: 'DBA & Infra',
      vendor: 'Dell PowerEdge R650',
      environment: 'producao',
      status: 'ativo',
      expiresAt: '',
      costMonthly: 0,
      notes: 'Backup diário às 02:00 verificado via autoTI.',
    },
    {
      id: 'asset_ex_proxmox',
      name: 'Cluster Proxmox VE (Nó PVE-01 / PVE-02)',
      category: 'servidor',
      identifier: '10.0.10.10',
      owner: 'Virtualização TI',
      vendor: 'Proxmox Enterprise',
      environment: 'producao',
      status: 'ativo',
      expiresAt: daysFromNowIso(290),
      costMonthly: 420,
      notes: 'Subscrição enterprise para repositório estável.',
    },
  ];
}

export function getExampleExecutions() {
  return [
    {
      id: 'exec_ex_zabbix_ssh',
      workflowId: 'wf_zabbix-ssh-diagnostico',
      workflowName: 'Webhook Zabbix → Diagnóstico SSH + Alerta',
      triggerSource: 'webhook',
      status: 'success',
      error: null,
      startedAt: minutesAgoIso(12),
      finishedAt: minutesAgoIso(11.98),
      durationMs: 1284,
      steps: [
        {
          nodeId: 'n_wh',
          label: 'Webhook Zabbix',
          nodeType: 'webhook_trigger',
          status: 'success',
          durationMs: 4,
          input: {},
          output: { host: '10.0.10.25', severity: 'High', trigger: 'High CPU utilization (> 92%)' },
          branch: null,
          logs: ['Payload recebido via POST /webhook/zabbix-alertas'],
          error: null,
          executedAt: minutesAgoIso(12),
        },
        {
          nodeId: 'n_ssh',
          label: 'Diagnóstico SSH',
          nodeType: 'ssh_command',
          status: 'success',
          durationMs: 920,
          input: { host: '10.0.10.25' },
          output: { exitCode: 0, stdout: 'load average: 2.18, 1.94, 1.40 | postgres: 41% CPU' },
          branch: null,
          logs: ['Conectado a opsbot@10.0.10.25:22'],
          error: null,
          executedAt: minutesAgoIso(12),
        },
      ],
      nodeResults: {},
    },
    {
      id: 'exec_ex_http_monitor',
      workflowId: 'wf_monitor-http-glpi',
      workflowName: 'Monitoramento HTTP → Alerta Teams + GLPI',
      triggerSource: 'cron',
      status: 'success',
      error: null,
      startedAt: minutesAgoIso(45),
      finishedAt: minutesAgoIso(44.99),
      durationMs: 248,
      steps: [
        {
          nodeId: 'n_cron',
          label: 'A cada 5 min',
          nodeType: 'cron_trigger',
          status: 'success',
          durationMs: 2,
          input: {},
          output: { expression: '*/5 * * * *' },
          branch: null,
          logs: ['Disparo agendado executado.'],
          error: null,
          executedAt: minutesAgoIso(45),
        },
        {
          nodeId: 'n_chk',
          label: 'Health Check ERP',
          nodeType: 'it_monitor',
          status: 'success',
          durationMs: 240,
          input: {},
          output: { ok: true, statusCode: 200, latencyMs: 142 },
          branch: null,
          logs: ['HTTP 200 OK em 142ms'],
          error: null,
          executedAt: minutesAgoIso(45),
        },
      ],
      nodeResults: {},
    },
  ];
}

// ==================== LEGACY JSON → SQLITE MIGRATION ====================
function migrateLegacyJsonIfNeeded() {
  const conn = db();
  if (getMeta(conn, 'migrated_json_v1') === '1') return;

  const dir = getDataDir();
  const wfDir = path.join(dir, 'workflows');
  if (fs.existsSync(wfDir)) {
    for (const f of fs.readdirSync(wfDir).filter((x) => x.endsWith('.json'))) {
      const wf = readLegacyJson(path.join(wfDir, f));
      if (wf && wf.id) {
        saveWorkflow(wf);
      }
    }
  }

  const execDir = path.join(dir, 'executions');
  if (fs.existsSync(execDir)) {
    for (const f of fs.readdirSync(execDir).filter((x) => x.endsWith('.json'))) {
      const ex = readLegacyJson(path.join(execDir, f));
      if (ex && ex.id) {
        saveExecution(ex);
      }
    }
  }

  const legacySettings = readLegacyJson(path.join(dir, 'settings.json'));
  if (legacySettings && typeof legacySettings === 'object') {
    conn
      .prepare('INSERT OR REPLACE INTO settings (id, data_json) VALUES (1, ?)')
      .run(JSON.stringify(legacySettings));
  }

  const legacyCreds = readLegacyJson(path.join(dir, 'credentials.json'), []);
  if (Array.isArray(legacyCreds)) {
    for (const c of legacyCreds) {
      if (c && c.name) saveCredential(c);
    }
  }

  const legacyVars = readLegacyJson(path.join(dir, 'variables.json'), []);
  if (Array.isArray(legacyVars)) {
    for (const v of legacyVars) {
      if (v && v.key) {
        try {
          saveVariable(v);
        } catch {
          // ignore duplicate
        }
      }
    }
  }

  const legacyAssets = readLegacyJson(path.join(dir, 'assets.json'), []);
  if (Array.isArray(legacyAssets)) {
    for (const a of legacyAssets) {
      if (a && a.name) saveAsset(a);
    }
  }

  const legacyApprovals = readLegacyJson(path.join(dir, 'approvals.json'), []);
  if (Array.isArray(legacyApprovals)) {
    for (const ap of legacyApprovals) {
      if (ap && ap.id) {
        conn
          .prepare(
            `INSERT OR IGNORE INTO approvals
            (id, title, description, category, priority, status, requested_by, workflow_id, workflow_name, execution_id, node_id, payload_json, decided_by, decided_at, decision_note, created_at)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
          )
          .run(
            safeId(ap.id),
            String(ap.title || ''),
            String(ap.description || ''),
            String(ap.category || 'infra'),
            String(ap.priority || 'alta'),
            String(ap.status || 'pending'),
            String(ap.requestedBy || ''),
            String(ap.workflowId || ''),
            String(ap.workflowName || ''),
            String(ap.executionId || ''),
            String(ap.nodeId || ''),
            JSON.stringify(ap.payload || {}),
            String(ap.decidedBy || ''),
            String(ap.decidedAt || ''),
            String(ap.decisionNote || ''),
            String(ap.createdAt || new Date().toISOString())
          );
      }
    }
  }

  const legacyAudit = readLegacyJson(path.join(dir, 'audit.json'), []);
  if (Array.isArray(legacyAudit)) {
    for (const l of legacyAudit.slice(0, 500)) {
      if (l && l.id) {
        conn
          .prepare(
            `INSERT OR IGNORE INTO audit_logs
            (id, timestamp, actor, action, category, target, details, severity)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
          )
          .run(
            safeId(l.id),
            String(l.timestamp || new Date().toISOString()),
            String(l.actor || 'Sistema'),
            String(l.action || 'system.event'),
            String(l.category || 'system'),
            String(l.target || ''),
            String(l.details || ''),
            String(l.severity || 'info')
          );
      }
    }
  }

  const legacyKeys = readLegacyJson(path.join(dir, 'api-keys.json'), []);
  if (Array.isArray(legacyKeys)) {
    for (const k of legacyKeys) {
      if (k && k.id && k.keyHash) {
        conn
          .prepare(
            `INSERT OR IGNORE INTO api_keys
            (id, name, prefix, scope, key_hash, expires_at, created_at, last_login_or_used_at)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
          )
          .run(
            safeId(k.id),
            String(k.name || 'Chave API'),
            String(k.prefix || ''),
            String(k.scope || 'full'),
            String(k.keyHash),
            k.expiresAt || null,
            String(k.createdAt || new Date().toISOString()),
            k.lastUsedAt || null
          );
      }
    }
  }

  setMeta(conn, 'migrated_json_v1', '1');
}

export function initStorage() {
  db();
  migrateLegacyJsonIfNeeded();

  if (listCredentials(false).length === 0) {
    seedExampleCredentials();
  }
  if (listExecutions(null, 5).length === 0) {
    seedExampleExecutions();
  }
  if (listVariables(false).length === 0) {
    seedExampleVariables();
  }
  if (listAssets().length === 0) {
    seedExampleAssets();
  }
  if (listApprovals().length === 0) {
    seedExampleApprovals();
  }
  if (listMaintenanceWindows().length === 0) {
    seedExampleMaintenanceWindows();
  }
  if (listGlpiTickets().length === 0) {
    seedExampleGlpiTickets();
  }
  if (listAuditLogs(10).length === 0) {
    appendAuditLog({
      actor: 'Sistema',
      action: 'system.init',
      category: 'system',
      target: 'autoTI',
      details: 'Banco SQLite (WAL) e cofre AES-256-GCM inicializados com sucesso.',
      severity: 'info',
    });
  }
  if (listWorkflows().length === 0) {
    for (const tpl of [IT_TEMPLATES[0], IT_TEMPLATES[1]].filter(Boolean)) {
      const now = new Date().toISOString();
      saveWorkflow({
        id: `wf_${tpl.id}`,
        name: tpl.name,
        description: tpl.description,
        active: false,
        tags: tpl.tags || [],
        nodes: tpl.nodes,
        edges: tpl.edges,
        createdAt: now,
        updatedAt: now,
      });
    }
  }
}

export function closeStorage() {
  closeDb();
}

// ==================== USERS, SESSIONS & ONBOARDING ====================
function mapUserRow(row, includeSecrets = false) {
  if (!row) return null;
  const base = {
    id: row.id,
    name: row.name,
    username: row.username,
    email: row.email,
    role: row.role,
    organization: row.organization,
    onboardingCompleted: Boolean(row.onboarding_completed),
    onboarding: parseJsonSafe(row.onboarding_json, {}),
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    lastLoginAt: row.last_login_at || '',
  };
  if (includeSecrets) {
    return {
      ...base,
      passwordHash: row.password_hash,
      passwordSalt: row.password_salt,
    };
  }
  return base;
}

export function countUsers() {
  const row = db().prepare('SELECT COUNT(*) AS total FROM users').get();
  return Number(row?.total || 0);
}

export function getUserById(id, includeSecrets = false) {
  const row = db().prepare('SELECT * FROM users WHERE id = ?').get(String(id));
  return mapUserRow(row, includeSecrets);
}

export function findUserByLogin(identifier, includeSecrets = false) {
  const clean = String(identifier || '').trim().toLowerCase();
  if (!clean) return null;
  const row = db()
    .prepare('SELECT * FROM users WHERE LOWER(username) = ? OR LOWER(email) = ? LIMIT 1')
    .get(clean, clean);
  return mapUserRow(row, includeSecrets);
}

export function getPrimaryUser(includeSecrets = false) {
  const row = db().prepare('SELECT * FROM users ORDER BY created_at ASC LIMIT 1').get();
  return mapUserRow(row, includeSecrets);
}

export function createUser({
  name,
  username,
  email = '',
  role = 'Operações & Infraestrutura',
  organization = 'Departamento de TI',
  password,
}) {
  const cleanName = String(name || '').trim();
  const cleanUsername = String(username || '')
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9._-]/g, '');
  const cleanEmail = String(email || '').trim().toLowerCase();
  const cleanPass = String(password || '');

  if (!cleanName) throw new Error('Informe seu nome completo.');
  if (cleanUsername.length < 3) throw new Error('O usuário deve ter pelo menos 3 caracteres.');
  if (cleanPass.length < 6) throw new Error('A senha deve ter pelo menos 6 caracteres.');

  const existing = findUserByLogin(cleanUsername) || (cleanEmail ? findUserByLogin(cleanEmail) : null);
  if (existing) throw new Error('Já existe uma conta cadastrada com este usuário ou e-mail.');

  const { hash, salt } = hashPassword(cleanPass);
  const id = `usr_${crypto.randomBytes(6).toString('hex')}`;
  const now = new Date().toISOString();

  db()
    .prepare(
      `INSERT INTO users
      (id, name, username, email, role, organization, password_hash, password_salt, onboarding_completed, onboarding_json, created_at, updated_at, last_login_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, 0, '{}', ?, ?, ?)`
    )
    .run(id, cleanName, cleanUsername, cleanEmail, role, organization, hash, salt, now, now, now);

  // Keep settings.profile synchronized
  saveSettings({
    profile: {
      name: cleanName,
      username: cleanUsername,
      email: cleanEmail || `${cleanUsername}@empresa.local`,
      role,
      organization,
    },
  });

  return getUserById(id, false);
}

export function verifyUserCredentials(identifier, password) {
  const user = findUserByLogin(identifier, true);
  if (!user) return null;
  const ok = verifyPassword(password, user.passwordHash, user.passwordSalt);
  if (!ok) return null;
  const now = new Date().toISOString();
  db().prepare('UPDATE users SET last_login_at = ?, updated_at = ? WHERE id = ?').run(now, now, user.id);
  return getUserById(user.id, false);
}

export function updateUserOnboarding(userId, onboardingData) {
  const existing = getUserById(userId, false);
  if (!existing) throw new Error('Usuário não encontrado.');

  const now = new Date().toISOString();
  const payload = {
    role: String(onboardingData?.role || existing.role || ''),
    useCases: Array.isArray(onboardingData?.useCases)
      ? onboardingData.useCases.map((u) => String(u)).slice(0, 10)
      : [],
    teamSize: String(onboardingData?.teamSize || ''),
    environment: String(onboardingData?.environment || ''),
    primaryGoal: String(onboardingData?.primaryGoal || '').trim().slice(0, 500),
    selectedTemplates: Array.isArray(onboardingData?.selectedTemplates)
      ? onboardingData.selectedTemplates.map((t) => String(t)).slice(0, 6)
      : [],
    completedAt: now,
  };

  const nextRole = payload.role || existing.role;
  const nextOrg = String(onboardingData?.organization || '').trim() || existing.organization;

  db()
    .prepare(
      `UPDATE users
       SET onboarding_completed = 1, onboarding_json = ?, role = ?, organization = ?, updated_at = ?
       WHERE id = ?`
    )
    .run(JSON.stringify(payload), nextRole, nextOrg, now, userId);

  saveSettings({
    profile: {
      role: nextRole,
      organization: nextOrg,
    },
  });

  return getUserById(userId, false);
}

export function updateUserPassword(userId, { currentPassword = '', newPassword = '' }) {
  const cleanNew = String(newPassword);
  if (cleanNew.length < 6) {
    throw new Error('A nova senha deve ter pelo menos 6 caracteres.');
  }
  const user = getUserById(userId, true);
  if (!user) throw new Error('Usuário não encontrado.');

  if (!verifyPassword(currentPassword, user.passwordHash, user.passwordSalt)) {
    throw new Error('A senha atual informada está incorreta.');
  }

  const { hash, salt } = hashPassword(cleanNew);
  const now = new Date().toISOString();
  db()
    .prepare('UPDATE users SET password_hash = ?, password_salt = ?, updated_at = ? WHERE id = ?')
    .run(hash, salt, now, userId);

  return getUserById(userId, false);
}

export function createSessionRecord({ userId, token, userAgent = '', ip = '', ttlSeconds = 60 * 60 * 24 * 7 }) {
  const id = `ses_${crypto.randomBytes(6).toString('hex')}`;
  const now = new Date();
  const expiresAt = new Date(now.getTime() + ttlSeconds * 1000).toISOString();
  db()
    .prepare(
      `INSERT INTO sessions (id, user_id, token_hash, user_agent, ip, expires_at, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?)`
    )
    .run(id, userId, sha256Hex(token), String(userAgent).slice(0, 200), String(ip).slice(0, 64), expiresAt, now.toISOString());

  // Prune expired sessions occasionally
  db().prepare('DELETE FROM sessions WHERE expires_at < ?').run(now.toISOString());
  return { id, expiresAt };
}

export function findSessionByToken(token) {
  if (!token) return null;
  const row = db()
    .prepare('SELECT * FROM sessions WHERE token_hash = ? LIMIT 1')
    .get(sha256Hex(token));
  if (!row) return null;
  if (new Date(row.expires_at).getTime() < Date.now()) {
    db().prepare('DELETE FROM sessions WHERE id = ?').run(row.id);
    return null;
  }
  return row;
}

export function deleteSessionByToken(token) {
  if (!token) return false;
  const info = db().prepare('DELETE FROM sessions WHERE token_hash = ?').run(sha256Hex(token));
  return info.changes > 0;
}

export function deleteUserSessions(userId) {
  db().prepare('DELETE FROM sessions WHERE user_id = ?').run(userId);
}

// ==================== WORKFLOWS ====================
function mapWorkflowRow(row) {
  if (!row) return null;
  return {
    id: row.id,
    name: row.name,
    description: row.description,
    active: Boolean(row.active),
    tags: parseJsonSafe(row.tags_json, []),
    nodes: parseJsonSafe(row.nodes_json, []),
    edges: parseJsonSafe(row.edges_json, []),
    settings: parseJsonSafe(row.settings_json || '{}', {}),
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export function listWorkflows() {
  const rows = db().prepare('SELECT * FROM workflows ORDER BY updated_at DESC').all();
  return rows.map(mapWorkflowRow);
}

export function getWorkflow(id) {
  const row = db().prepare('SELECT * FROM workflows WHERE id = ?').get(safeId(id));
  return mapWorkflowRow(row);
}

export function saveWorkflow(workflow) {
  const now = new Date().toISOString();
  const id = workflow.id ? safeId(workflow.id) : `wf_${crypto.randomBytes(6).toString('hex')}`;
  const existing = getWorkflow(id);
  const mergedSettings =
    workflow.settings && typeof workflow.settings === 'object'
      ? workflow.settings
      : existing?.settings || {};
  const record = {
    id,
    name: workflow.name || 'Novo Fluxo de TI',
    description: workflow.description || '',
    active: Boolean(workflow.active),
    tags: Array.isArray(workflow.tags) ? workflow.tags : [],
    nodes: Array.isArray(workflow.nodes) ? workflow.nodes : [],
    edges: Array.isArray(workflow.edges) ? workflow.edges : [],
    settings: mergedSettings,
    createdAt: existing?.createdAt || workflow.createdAt || now,
    updatedAt: now,
  };

  db()
    .prepare(
      `INSERT INTO workflows (id, name, description, active, tags_json, nodes_json, edges_json, settings_json, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
       ON CONFLICT(id) DO UPDATE SET
         name = excluded.name,
         description = excluded.description,
         active = excluded.active,
         tags_json = excluded.tags_json,
         nodes_json = excluded.nodes_json,
         edges_json = excluded.edges_json,
         settings_json = excluded.settings_json,
         updated_at = excluded.updated_at`
    )
    .run(
      record.id,
      record.name,
      record.description,
      record.active ? 1 : 0,
      JSON.stringify(record.tags),
      JSON.stringify(record.nodes),
      JSON.stringify(record.edges),
      JSON.stringify(record.settings || {}),
      record.createdAt,
      record.updatedAt
    );

  return record;
}

export function deleteWorkflow(id) {
  const info = db().prepare('DELETE FROM workflows WHERE id = ?').run(safeId(id));
  return info.changes > 0;
}

export function pauseAllWorkflows() {
  const info = db().prepare('UPDATE workflows SET active = 0 WHERE active = 1').run();
  return Number(info.changes || 0);
}

// ==================== EXECUTIONS ====================
function mapExecutionRow(row) {
  if (!row) return null;
  return {
    id: row.id,
    workflowId: row.workflow_id,
    workflowName: row.workflow_name,
    triggerSource: row.trigger_source,
    status: row.status,
    error: row.error ?? null,
    dryRun: Boolean(row.dry_run),
    startedAt: row.started_at,
    finishedAt: row.finished_at,
    durationMs: Number(row.duration_ms || 0),
    steps: parseJsonSafe(row.steps_json, []),
    nodeResults: parseJsonSafe(row.node_results_json, {}),
  };
}

export function saveExecution(execution) {
  const id = execution.id ? safeId(execution.id) : `exec_${Date.now()}_${crypto.randomBytes(3).toString('hex')}`;
  const record = { ...execution, id, dryRun: Boolean(execution.dryRun) };
  const conn = db();
  conn
    .prepare(
      `INSERT INTO executions
      (id, workflow_id, workflow_name, trigger_source, status, error, dry_run, started_at, finished_at, duration_ms, steps_json, node_results_json)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      ON CONFLICT(id) DO UPDATE SET
        status = excluded.status,
        error = excluded.error,
        dry_run = excluded.dry_run,
        finished_at = excluded.finished_at,
        duration_ms = excluded.duration_ms,
        steps_json = excluded.steps_json,
        node_results_json = excluded.node_results_json`
    )
    .run(
      record.id,
      String(record.workflowId || ''),
      String(record.workflowName || ''),
      String(record.triggerSource || 'manual'),
      String(record.status || 'success'),
      record.error ?? null,
      record.dryRun ? 1 : 0,
      String(record.startedAt || new Date().toISOString()),
      String(record.finishedAt || new Date().toISOString()),
      Number(record.durationMs || 0),
      JSON.stringify(record.steps || []),
      JSON.stringify(record.nodeResults || {})
    );

  // Enforce execution retention
  const retention = Math.min(Math.max(Number(getSettings().system?.executionRetention) || 200, 10), 1000);
  conn
    .prepare(
      `DELETE FROM executions WHERE id NOT IN (
         SELECT id FROM executions ORDER BY started_at DESC LIMIT ?
       )`
    )
    .run(retention);

  return record;
}

export function listExecutions(workflowId = null, limit = 50) {
  const safeLimit = Math.min(Math.max(Number(limit) || 50, 1), 500);
  const rows = workflowId
    ? db()
        .prepare('SELECT * FROM executions WHERE workflow_id = ? ORDER BY started_at DESC LIMIT ?')
        .all(String(workflowId), safeLimit)
    : db().prepare('SELECT * FROM executions ORDER BY started_at DESC LIMIT ?').all(safeLimit);
  return rows.map(mapExecutionRow);
}

export function getExecution(id) {
  const row = db().prepare('SELECT * FROM executions WHERE id = ?').get(safeId(id));
  return mapExecutionRow(row);
}

export function clearExecutions(workflowId = null) {
  const info = workflowId
    ? db().prepare('DELETE FROM executions WHERE workflow_id = ?').run(String(workflowId))
    : db().prepare('DELETE FROM executions').run();
  return Number(info.changes || 0);
}

export function seedExampleExecutions() {
  const existing = new Set(listExecutions(null, 500).map((e) => e.id));
  let added = 0;
  for (const ex of getExampleExecutions()) {
    if (!existing.has(ex.id)) {
      const nodeResults = Object.fromEntries(ex.steps.map((s) => [s.nodeId, s]));
      saveExecution({ ...ex, nodeResults });
      added++;
    }
  }
  return added;
}

// ==================== CREDENTIALS (AES-256-GCM AT REST) ====================
function decodeCredentialData(dataEncrypted) {
  try {
    const plainJson = decryptSecret(dataEncrypted, getDataDir());
    return parseJsonSafe(plainJson, {});
  } catch {
    return {};
  }
}

export function listCredentials(maskSecrets = true) {
  const rows = db().prepare('SELECT * FROM credentials ORDER BY updated_at DESC').all();
  return rows.map((row) => {
    const data = decodeCredentialData(row.data_encrypted);
    const outData = maskSecrets
      ? Object.fromEntries(
          Object.entries(data).map(([k, v]) => {
            const isSecret = /pass|secret|token|key/i.test(k);
            return [k, isSecret && v ? '••••••••' : v];
          })
        )
      : data;

    return {
      id: row.id,
      name: row.name,
      type: row.type,
      data: outData,
      createdAt: row.created_at,
      updatedAt: row.updated_at,
    };
  });
}

export function getCredential(id) {
  const row = db().prepare('SELECT * FROM credentials WHERE id = ?').get(safeId(id));
  if (!row) return null;
  return {
    id: row.id,
    name: row.name,
    type: row.type,
    data: decodeCredentialData(row.data_encrypted),
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export function saveCredential(cred) {
  const now = new Date().toISOString();
  const id = cred.id ? safeId(cred.id) : `cred_${crypto.randomBytes(5).toString('hex')}`;
  const existing = getCredential(id);

  const mergedData = { ...(cred.data || {}) };
  if (existing) {
    for (const [k, v] of Object.entries(mergedData)) {
      if (v === '••••••••' && existing.data?.[k]) {
        mergedData[k] = existing.data[k];
      }
    }
  }

  const encrypted = encryptSecret(JSON.stringify(mergedData), getDataDir());
  const record = {
    id,
    name: cred.name || 'Credencial sem nome',
    type: cred.type || 'generic',
    data: mergedData,
    createdAt: existing?.createdAt || now,
    updatedAt: now,
  };

  db()
    .prepare(
      `INSERT INTO credentials (id, name, type, data_encrypted, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?)
       ON CONFLICT(id) DO UPDATE SET
         name = excluded.name,
         type = excluded.type,
         data_encrypted = excluded.data_encrypted,
         updated_at = excluded.updated_at`
    )
    .run(record.id, record.name, record.type, encrypted, record.createdAt, record.updatedAt);

  return record;
}

export function deleteCredential(id) {
  const info = db().prepare('DELETE FROM credentials WHERE id = ?').run(safeId(id));
  return info.changes > 0;
}

export function seedExampleCredentials() {
  const existingIds = new Set(listCredentials(false).map((c) => c.id));
  let added = 0;
  for (const ex of EXAMPLE_CREDENTIALS) {
    if (!existingIds.has(ex.id)) {
      saveCredential(ex);
      added++;
    }
  }
  return added;
}

// ==================== SETTINGS ====================
export function getSettings(includeSecrets = false) {
  const row = db().prepare('SELECT data_json FROM settings WHERE id = 1').get();
  const saved = row ? parseJsonSafe(row.data_json, {}) : {};
  const rawSec = saved?.security || {};
  const primaryUser = getPrimaryUser(false);
  const publicSec = {
    requireApiKey: Boolean(rawSec.requireApiKey),
    hasPassword: Boolean(rawSec.passwordHash || primaryUser),
    passwordUpdatedAt: rawSec.passwordUpdatedAt || primaryUser?.updatedAt || '',
  };
  return {
    profile: { ...DEFAULT_SETTINGS.profile, ...(saved?.profile || {}) },
    system: { ...DEFAULT_SETTINGS.system, ...(saved?.system || {}) },
    appearance: { ...DEFAULT_SETTINGS.appearance, ...(saved?.appearance || {}) },
    security: includeSecrets
      ? { ...publicSec, passwordHash: rawSec.passwordHash || '', passwordSalt: rawSec.passwordSalt || '' }
      : publicSec,
  };
}

export function saveSettings(patch) {
  const current = getSettings(true);
  const next = {
    profile: { ...current.profile, ...(patch?.profile || {}) },
    system: {
      ...current.system,
      ...(patch?.system || {}),
      maxStepsPerRun: Math.min(Math.max(Number(patch?.system?.maxStepsPerRun ?? current.system.maxStepsPerRun) || 100, 10), 500),
      maxConcurrentRuns: Math.min(Math.max(Number(patch?.system?.maxConcurrentRuns ?? current.system.maxConcurrentRuns) || 5, 1), 30),
      defaultTimeoutMs: Math.min(Math.max(Number(patch?.system?.defaultTimeoutMs ?? current.system.defaultTimeoutMs) || 10000, 1000), 60000),
      executionRetention: Math.min(Math.max(Number(patch?.system?.executionRetention ?? current.system.executionRetention) || 200, 10), 1000),
    },
    appearance: {
      ...current.appearance,
      ...(patch?.appearance || {}),
      mode: patch?.appearance?.mode === 'dark' ? 'dark' : patch?.appearance?.mode === 'light' ? 'light' : current.appearance.mode,
    },
    security: {
      requireApiKey:
        patch?.security?.requireApiKey !== undefined
          ? Boolean(patch.security.requireApiKey)
          : Boolean(current.security.requireApiKey),
      passwordHash: current.security.passwordHash || '',
      passwordSalt: current.security.passwordSalt || '',
      passwordUpdatedAt: current.security.passwordUpdatedAt || '',
    },
  };
  db()
    .prepare('INSERT OR REPLACE INTO settings (id, data_json) VALUES (1, ?)')
    .run(JSON.stringify(next));
  return getSettings(false);
}

export function changeAccountPassword({ currentPassword = '', newPassword = '', userId = null }) {
  const targetUser = userId ? getUserById(userId, true) : getPrimaryUser(true);
  if (targetUser) {
    updateUserPassword(targetUser.id, { currentPassword, newPassword });
    const current = getSettings(true);
    const updatedAt = new Date().toISOString();
    current.security.passwordUpdatedAt = updatedAt;
    db()
      .prepare('INSERT OR REPLACE INTO settings (id, data_json) VALUES (1, ?)')
      .run(JSON.stringify(current));
    return getSettings(false);
  }

  // Fallback for legacy settings-only password
  const cleanNew = String(newPassword);
  if (cleanNew.length < 6) {
    throw new Error('A nova senha deve ter pelo menos 6 caracteres.');
  }
  const current = getSettings(true);
  if (current.security.passwordHash && current.security.passwordSalt) {
    if (!verifyPassword(currentPassword, current.security.passwordHash, current.security.passwordSalt)) {
      throw new Error('A senha atual informada está incorreta.');
    }
  }
  const { hash, salt } = hashPassword(cleanNew);
  const next = {
    ...current,
    security: {
      requireApiKey: Boolean(current.security.requireApiKey),
      passwordHash: hash,
      passwordSalt: salt,
      passwordUpdatedAt: new Date().toISOString(),
    },
  };
  db()
    .prepare('INSERT OR REPLACE INTO settings (id, data_json) VALUES (1, ?)')
    .run(JSON.stringify(next));
  return getSettings(false);
}

// ==================== GLOBAL VARIABLES (SECRET ENCRYPTED) ====================
export function listVariables(maskSecrets = true) {
  const rows = db().prepare('SELECT * FROM variables ORDER BY updated_at DESC').all();
  return rows.map((row) => {
    const isSecret = Boolean(row.secret);
    const rawVal = isSecret ? decryptSecret(row.value_stored, getDataDir()) : row.value_stored;
    return {
      id: row.id,
      key: row.key,
      value: maskSecrets && isSecret && rawVal ? '••••••••' : rawVal,
      scope: row.scope,
      description: row.description,
      secret: isSecret,
      createdAt: row.created_at,
      updatedAt: row.updated_at,
    };
  });
}

export function getVariablesMap() {
  const vars = listVariables(false);
  const map = {};
  for (const v of vars) {
    if (v?.key) map[v.key] = v.value ?? '';
  }
  return map;
}

export function saveVariable(item) {
  const now = new Date().toISOString();
  const cleanKey = String(item.key || '')
    .trim()
    .toUpperCase()
    .replace(/[^A-Z0-9_]/g, '_');
  if (!cleanKey) throw new Error('Informe uma chave válida para a variável.');

  const all = listVariables(false);
  const id = item.id ? safeId(item.id) : `var_${crypto.randomBytes(5).toString('hex')}`;
  const existing = all.find((v) => v.id === id || (!item.id && v.key === cleanKey));

  let nextVal = String(item.value ?? '');
  if (existing && nextVal === '••••••••' && existing.secret) {
    nextVal = existing.value;
  }

  const isSecret = Boolean(item.secret);
  const storedVal = isSecret && nextVal ? encryptSecret(nextVal, getDataDir()) : nextVal;
  const record = {
    id: existing ? existing.id : id,
    key: cleanKey,
    value: nextVal,
    scope: ['global', 'producao', 'homologacao'].includes(item.scope) ? item.scope : 'global',
    description: String(item.description || '').trim(),
    secret: isSecret,
    createdAt: existing ? existing.createdAt : now,
    updatedAt: now,
  };

  db()
    .prepare(
      `INSERT INTO variables (id, key, value_stored, scope, description, secret, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)
       ON CONFLICT(id) DO UPDATE SET
         key = excluded.key,
         value_stored = excluded.value_stored,
         scope = excluded.scope,
         description = excluded.description,
         secret = excluded.secret,
         updated_at = excluded.updated_at`
    )
    .run(record.id, record.key, storedVal, record.scope, record.description, isSecret ? 1 : 0, record.createdAt, record.updatedAt);

  return record;
}

export function deleteVariable(id) {
  const info = db().prepare('DELETE FROM variables WHERE id = ?').run(safeId(id));
  return info.changes > 0;
}

export function seedExampleVariables() {
  const existingKeys = new Set(listVariables(false).map((v) => v.key));
  let added = 0;
  for (const ex of EXAMPLE_VARIABLES) {
    if (!existingKeys.has(ex.key)) {
      saveVariable(ex);
      added++;
    }
  }
  return added;
}

// ==================== IT ASSETS & RENEWALS (ITAM) ====================
export function listAssets() {
  const rows = db().prepare('SELECT * FROM assets').all();
  const items = rows.map((r) => ({
    id: r.id,
    name: r.name,
    category: r.category,
    identifier: r.identifier,
    owner: r.owner,
    vendor: r.vendor,
    environment: r.environment,
    status: r.status,
    expiresAt: r.expires_at,
    costMonthly: Number(r.cost_monthly || 0),
    notes: r.notes,
    createdAt: r.created_at,
    updatedAt: r.updated_at,
  }));
  return items.sort((a, b) => {
    if (a.expiresAt && b.expiresAt) return String(a.expiresAt).localeCompare(String(b.expiresAt));
    if (a.expiresAt) return -1;
    if (b.expiresAt) return 1;
    return String(b.updatedAt || '').localeCompare(String(a.updatedAt || ''));
  });
}

export function saveAsset(asset) {
  const now = new Date().toISOString();
  const id = asset.id ? safeId(asset.id) : `asset_${crypto.randomBytes(5).toString('hex')}`;
  const existing = db().prepare('SELECT created_at FROM assets WHERE id = ?').get(id);

  const record = {
    id,
    name: String(asset.name || '').trim() || 'Ativo sem nome',
    category: ['servidor', 'dominio', 'ssl', 'licenca', 'contrato', 'rede'].includes(asset.category)
      ? asset.category
      : 'servidor',
    identifier: String(asset.identifier || '').trim(),
    owner: String(asset.owner || '').trim(),
    vendor: String(asset.vendor || '').trim(),
    environment: ['producao', 'homologacao', 'interno'].includes(asset.environment)
      ? asset.environment
      : 'producao',
    status: ['ativo', 'manutencao', 'critico', 'inativo'].includes(asset.status) ? asset.status : 'ativo',
    expiresAt: String(asset.expiresAt || '').trim(),
    costMonthly: Number(asset.costMonthly) || 0,
    notes: String(asset.notes || '').trim(),
    createdAt: existing?.created_at || now,
    updatedAt: now,
  };

  db()
    .prepare(
      `INSERT INTO assets
      (id, name, category, identifier, owner, vendor, environment, status, expires_at, cost_monthly, notes, created_at, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      ON CONFLICT(id) DO UPDATE SET
        name = excluded.name,
        category = excluded.category,
        identifier = excluded.identifier,
        owner = excluded.owner,
        vendor = excluded.vendor,
        environment = excluded.environment,
        status = excluded.status,
        expires_at = excluded.expires_at,
        cost_monthly = excluded.cost_monthly,
        notes = excluded.notes,
        updated_at = excluded.updated_at`
    )
    .run(
      record.id,
      record.name,
      record.category,
      record.identifier,
      record.owner,
      record.vendor,
      record.environment,
      record.status,
      record.expiresAt,
      record.costMonthly,
      record.notes,
      record.createdAt,
      record.updatedAt
    );

  return record;
}

export function deleteAsset(id) {
  const info = db().prepare('DELETE FROM assets WHERE id = ?').run(safeId(id));
  return info.changes > 0;
}

export function seedExampleAssets() {
  const existingIds = new Set(listAssets().map((a) => a.id));
  let added = 0;
  for (const ex of getExampleAssets()) {
    if (!existingIds.has(ex.id)) {
      saveAsset(ex);
      added++;
    }
  }
  return added;
}

export function assetSlug(str) {
  return String(str || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '');
}

export function getAssetsMap() {
  const assets = listAssets();
  const map = {};
  for (const a of assets) {
    const entry = {
      id: a.id,
      name: a.name,
      category: a.category,
      identifier: a.identifier,
      host: a.identifier,
      owner: a.owner,
      vendor: a.vendor,
      environment: a.environment,
      status: a.status,
      expiresAt: a.expiresAt,
      slug: assetSlug(a.name),
    };
    if (entry.slug) map[entry.slug] = entry;
    if (a.identifier) {
      map[a.identifier] = entry;
      const idSlug = assetSlug(a.identifier);
      if (idSlug) map[idSlug] = entry;
    }
    map[a.id] = entry;
  }
  return map;
}

// ==================== MAINTENANCE WINDOWS ====================
function mapMaintenanceRow(r) {
  return {
    id: r.id,
    name: r.name,
    days: parseJsonSafe(r.days_json, [0, 6]),
    startTime: r.start_time,
    endTime: r.end_time,
    mode: r.mode,
    active: Boolean(r.active),
    notes: r.notes,
    createdAt: r.created_at,
    updatedAt: r.updated_at,
  };
}

export function listMaintenanceWindows() {
  const rows = db().prepare('SELECT * FROM maintenance_windows ORDER BY created_at DESC').all();
  return rows.map(mapMaintenanceRow);
}

export function saveMaintenanceWindow(win) {
  const now = new Date().toISOString();
  const id = win.id ? safeId(win.id) : `mw_${crypto.randomBytes(4).toString('hex')}`;
  const existing = db().prepare('SELECT created_at FROM maintenance_windows WHERE id = ?').get(id);
  const days = Array.isArray(win.days)
    ? win.days.map(Number).filter((d) => d >= 0 && d <= 6)
    : [0, 6];
  const record = {
    id,
    name: String(win.name || 'Janela de Manutenção').trim(),
    days: days.length > 0 ? days : [0, 6],
    startTime: /^\d{2}:\d{2}$/.test(String(win.startTime || '')) ? String(win.startTime) : '02:00',
    endTime: /^\d{2}:\d{2}$/.test(String(win.endTime || '')) ? String(win.endTime) : '05:00',
    mode: ['block_destructive', 'silence_alerts', 'block_all'].includes(win.mode)
      ? win.mode
      : 'block_destructive',
    active: Boolean(win.active),
    notes: String(win.notes || '').trim(),
    createdAt: existing?.created_at || now,
    updatedAt: now,
  };

  db()
    .prepare(
      `INSERT INTO maintenance_windows (id, name, days_json, start_time, end_time, mode, active, notes, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
       ON CONFLICT(id) DO UPDATE SET
         name = excluded.name,
         days_json = excluded.days_json,
         start_time = excluded.start_time,
         end_time = excluded.end_time,
         mode = excluded.mode,
         active = excluded.active,
         notes = excluded.notes,
         updated_at = excluded.updated_at`
    )
    .run(
      record.id,
      record.name,
      JSON.stringify(record.days),
      record.startTime,
      record.endTime,
      record.mode,
      record.active ? 1 : 0,
      record.notes,
      record.createdAt,
      record.updatedAt
    );

  return record;
}

export function deleteMaintenanceWindow(id) {
  const info = db().prepare('DELETE FROM maintenance_windows WHERE id = ?').run(safeId(id));
  return info.changes > 0;
}

export function getActiveMaintenanceWindow(now = new Date()) {
  const windows = listMaintenanceWindows().filter((w) => w.active);
  if (windows.length === 0) return null;
  const day = now.getDay(); // 0=Dom .. 6=Sab
  const hh = String(now.getHours()).padStart(2, '0');
  const mm = String(now.getMinutes()).padStart(2, '0');
  const currentHHMM = `${hh}:${mm}`;

  for (const w of windows) {
    if (!w.days.includes(day)) continue;
    if (w.startTime <= w.endTime) {
      if (currentHHMM >= w.startTime && currentHHMM <= w.endTime) return w;
    } else {
      // Overnight window (e.g. 22:00 -> 05:00)
      if (currentHHMM >= w.startTime || currentHHMM <= w.endTime) return w;
    }
  }
  return null;
}

export function seedExampleMaintenanceWindows() {
  if (listMaintenanceWindows().length > 0) return 0;
  saveMaintenanceWindow({
    id: 'mw_ex_freeze_comercial',
    name: 'Freeze de Produção (Horário Comercial)',
    days: [1, 2, 3, 4, 5],
    startTime: '08:00',
    endTime: '18:00',
    mode: 'block_destructive',
    active: false,
    notes: 'Impede reinícios automáticos SSH/AD/Firewall em horário comercial sem aprovação.',
  });
  saveMaintenanceWindow({
    id: 'mw_ex_backup_domingo',
    name: 'Janela de Backup Semanal (Madrugada Domingo)',
    days: [0],
    startTime: '02:00',
    endTime: '05:00',
    mode: 'silence_alerts',
    active: false,
    notes: 'Silencia alertas de latência durante snapshot dos servidores.',
  });
  return 2;
}

// ==================== ALERT DEDUP / ANTI-FLOOD ====================
export function listDedupEntries() {
  const nowIso = new Date().toISOString();
  const rows = db()
    .prepare('SELECT * FROM alert_dedup WHERE expires_at > ? ORDER BY last_fired_at DESC')
    .all(nowIso);
  return rows.map((r) => ({
    dedupKey: r.dedup_key,
    workflowId: r.workflow_id,
    workflowName: r.workflow_name,
    lastFiredAt: r.last_fired_at,
    expiresAt: r.expires_at,
    suppressedCount: Number(r.suppressed_count || 0),
    status: r.status,
  }));
}

export function checkAndRecordDedup(dedupKey, workflow, cooldownMinutes = 15) {
  const key = String(dedupKey || workflow.id).slice(0, 200);
  const now = new Date();
  const nowIso = now.toISOString();
  const conn = db();
  const existing = conn.prepare('SELECT * FROM alert_dedup WHERE dedup_key = ?').get(key);

  if (existing && existing.expires_at > nowIso) {
    const nextCount = Number(existing.suppressed_count || 0) + 1;
    conn
      .prepare('UPDATE alert_dedup SET suppressed_count = ? WHERE dedup_key = ?')
      .run(nextCount, key);
    return {
      suppressed: true,
      dedupKey: key,
      expiresAt: existing.expires_at,
      suppressedCount: nextCount,
    };
  }

  const mins = Math.min(Math.max(Number(cooldownMinutes) || 15, 1), 1440);
  const expiresAt = new Date(now.getTime() + mins * 60000).toISOString();
  conn
    .prepare(
      `INSERT INTO alert_dedup (dedup_key, workflow_id, workflow_name, last_fired_at, expires_at, suppressed_count, status)
       VALUES (?, ?, ?, ?, ?, 0, 'active')
       ON CONFLICT(dedup_key) DO UPDATE SET
         workflow_id = excluded.workflow_id,
         workflow_name = excluded.workflow_name,
         last_fired_at = excluded.last_fired_at,
         expires_at = excluded.expires_at,
         suppressed_count = 0,
         status = 'active'`
    )
    .run(key, workflow.id, workflow.name || '', nowIso, expiresAt);

  return { suppressed: false, dedupKey: key, expiresAt, suppressedCount: 0 };
}

export function deleteDedupEntry(dedupKey) {
  const info = db().prepare('DELETE FROM alert_dedup WHERE dedup_key = ?').run(String(dedupKey));
  return info.changes > 0;
}

export function clearDedupEntries() {
  const info = db().prepare('DELETE FROM alert_dedup').run();
  return Number(info.changes || 0);
}

// ==================== GLPI TICKETS (KANBAN + TIMELINE) ====================
const VALID_GLPI_STATUSES = ['open', 'triage', 'in_progress', 'waiting', 'resolved'];
const GLPI_STATUS_LABELS = {
  open: 'Aberto',
  triage: 'Triagem',
  in_progress: 'Em Atendimento',
  waiting: 'Aguardando',
  resolved: 'Resolvido',
};

function mapGlpiTicketRow(r) {
  if (!r) return null;
  return {
    id: r.id,
    ticketNumber: r.ticket_number,
    title: r.title,
    description: r.description,
    status: r.status,
    priority: r.priority,
    category: r.category,
    requester: r.requester,
    assignee: r.assignee,
    workflowId: r.workflow_id,
    workflowName: r.workflow_name,
    executionId: r.execution_id,
    externalUrl: r.external_url,
    slaDueAt: r.sla_due_at,
    timeline: parseJsonSafe(r.timeline_json, []),
    createdAt: r.created_at,
    updatedAt: r.updated_at,
  };
}

export function listGlpiTickets(status = null) {
  const rows =
    status && status !== 'all'
      ? db().prepare('SELECT * FROM glpi_tickets WHERE status = ? ORDER BY updated_at DESC').all(status)
      : db().prepare('SELECT * FROM glpi_tickets ORDER BY updated_at DESC').all();
  return rows.map(mapGlpiTicketRow);
}

export function getGlpiTicket(id) {
  const row = db().prepare('SELECT * FROM glpi_tickets WHERE id = ?').get(safeId(id));
  return mapGlpiTicketRow(row);
}

export function saveGlpiTicket(ticket) {
  const now = new Date().toISOString();
  const id = ticket.id ? safeId(ticket.id) : `glpi_${Date.now().toString(36)}_${crypto.randomBytes(2).toString('hex')}`;
  const existing = getGlpiTicket(id);
  const status = VALID_GLPI_STATUSES.includes(ticket.status) ? ticket.status : existing?.status || 'open';
  const priorityRaw = String(ticket.priority || existing?.priority || 'alta').toLowerCase();
  const priority = ['baixa', 'media', 'alta', 'critica'].includes(priorityRaw)
    ? priorityRaw
    : priorityRaw.includes('crít') || priorityRaw.includes('crit')
    ? 'critica'
    : priorityRaw.includes('méd') || priorityRaw.includes('med')
    ? 'media'
    : priorityRaw.includes('bai')
    ? 'baixa'
    : 'alta';

  const ticketNumber =
    String(ticket.ticketNumber || existing?.ticketNumber || '').trim() ||
    `GLPI-${new Date().getFullYear()}-${Math.floor(1000 + Math.random() * 9000)}`;

  const actor = String(ticket.actor || ticket.requester || getSettings().profile?.name || 'Automação autoTI');
  let timeline = Array.isArray(ticket.timeline)
    ? ticket.timeline
    : existing?.timeline || [
        {
          id: `ev_${crypto.randomBytes(3).toString('hex')}`,
          type: 'created',
          actor,
          message: ticket.workflowName
            ? `Chamado aberto automaticamente pelo fluxo "${ticket.workflowName}".`
            : 'Chamado aberto manualmente no painel GLPI.',
          toStatus: status,
          at: now,
        },
      ];

  if (existing && existing.status !== status) {
    timeline = [
      ...timeline,
      {
        id: `ev_${crypto.randomBytes(3).toString('hex')}`,
        type: 'status',
        actor,
        fromStatus: existing.status,
        toStatus: status,
        message: `Movido de ${GLPI_STATUS_LABELS[existing.status] || existing.status} para ${GLPI_STATUS_LABELS[status] || status}.`,
        at: now,
      },
    ];
  }

  const record = {
    id,
    ticketNumber,
    title: String(ticket.title || existing?.title || 'Chamado GLPI').trim(),
    description: String(ticket.description ?? existing?.description ?? '').trim(),
    status,
    priority,
    category: String(ticket.category || existing?.category || 'Infra').trim(),
    requester: String(ticket.requester || existing?.requester || 'Automação autoTI').trim(),
    assignee: String(ticket.assignee ?? existing?.assignee ?? '').trim(),
    workflowId: String(ticket.workflowId ?? existing?.workflowId ?? ''),
    workflowName: String(ticket.workflowName ?? existing?.workflowName ?? ''),
    executionId: String(ticket.executionId ?? existing?.executionId ?? ''),
    externalUrl: String(ticket.externalUrl ?? existing?.externalUrl ?? ''),
    slaDueAt: String(ticket.slaDueAt ?? existing?.slaDueAt ?? ''),
    timeline,
    createdAt: existing?.createdAt || ticket.createdAt || now,
    updatedAt: now,
  };

  db()
    .prepare(
      `INSERT INTO glpi_tickets
      (id, ticket_number, title, description, status, priority, category, requester, assignee, workflow_id, workflow_name, execution_id, external_url, sla_due_at, timeline_json, created_at, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      ON CONFLICT(id) DO UPDATE SET
        ticket_number = excluded.ticket_number,
        title = excluded.title,
        description = excluded.description,
        status = excluded.status,
        priority = excluded.priority,
        category = excluded.category,
        requester = excluded.requester,
        assignee = excluded.assignee,
        workflow_id = excluded.workflow_id,
        workflow_name = excluded.workflow_name,
        execution_id = excluded.execution_id,
        external_url = excluded.external_url,
        sla_due_at = excluded.sla_due_at,
        timeline_json = excluded.timeline_json,
        updated_at = excluded.updated_at`
    )
    .run(
      record.id,
      record.ticketNumber,
      record.title,
      record.description,
      record.status,
      record.priority,
      record.category,
      record.requester,
      record.assignee,
      record.workflowId,
      record.workflowName,
      record.executionId,
      record.externalUrl,
      record.slaDueAt,
      JSON.stringify(record.timeline),
      record.createdAt,
      record.updatedAt
    );

  return record;
}

export function moveGlpiTicket(id, { status, actor, note }) {
  const existing = getGlpiTicket(id);
  if (!existing) return null;
  if (!VALID_GLPI_STATUSES.includes(status)) {
    throw new Error('Status inválido para chamado GLPI.');
  }
  const now = new Date().toISOString();
  const who = String(actor || getSettings().profile?.name || 'Administrador de TI');
  const nextTimeline = [...(existing.timeline || [])];

  if (existing.status !== status) {
    nextTimeline.push({
      id: `ev_${crypto.randomBytes(3).toString('hex')}`,
      type: 'status',
      actor: who,
      fromStatus: existing.status,
      toStatus: status,
      message:
        note && String(note).trim()
          ? `Movido para ${GLPI_STATUS_LABELS[status]}: ${String(note).trim()}`
          : `Movido de ${GLPI_STATUS_LABELS[existing.status]} para ${GLPI_STATUS_LABELS[status]}.`,
      at: now,
    });
  } else if (note && String(note).trim()) {
    nextTimeline.push({
      id: `ev_${crypto.randomBytes(3).toString('hex')}`,
      type: 'comment',
      actor: who,
      message: String(note).trim(),
      at: now,
    });
  }

  db()
    .prepare('UPDATE glpi_tickets SET status = ?, timeline_json = ?, updated_at = ? WHERE id = ?')
    .run(status, JSON.stringify(nextTimeline), now, existing.id);

  return getGlpiTicket(existing.id);
}

export function addGlpiTicketComment(id, { message, actor }) {
  const existing = getGlpiTicket(id);
  if (!existing) return null;
  const cleanMsg = String(message || '').trim();
  if (!cleanMsg) throw new Error('Informe o texto do acompanhamento.');
  const now = new Date().toISOString();
  const who = String(actor || getSettings().profile?.name || 'Administrador de TI');
  const nextTimeline = [
    ...(existing.timeline || []),
    {
      id: `ev_${crypto.randomBytes(3).toString('hex')}`,
      type: 'comment',
      actor: who,
      message: cleanMsg,
      at: now,
    },
  ];
  db()
    .prepare('UPDATE glpi_tickets SET timeline_json = ?, updated_at = ? WHERE id = ?')
    .run(JSON.stringify(nextTimeline), now, existing.id);
  return getGlpiTicket(existing.id);
}

export function deleteGlpiTicket(id) {
  const info = db().prepare('DELETE FROM glpi_tickets WHERE id = ?').run(safeId(id));
  return info.changes > 0;
}

export function seedExampleGlpiTickets() {
  if (listGlpiTickets().length > 0) return 0;
  const now = Date.now();
  const iso = (minsAgo) => new Date(now - minsAgo * 60000).toISOString();

  const samples = [
    {
      id: 'glpi_ex_ssl',
      ticketNumber: 'GLPI-2026-1048',
      title: 'Certificado SSL *.empresa.com.br vence em 9 dias',
      description: 'Monitoramento automático detectou expiração próxima no portal externo. Necessário renovar e aplicar no Nginx.',
      status: 'open',
      priority: 'critica',
      category: 'Segurança',
      requester: 'Monitor SSL autoTI',
      assignee: 'Infraestrutura',
      workflowName: 'Monitor de Certificado SSL → Telegram & WhatsApp',
      createdAt: iso(18),
      timeline: [
        { id: 'ev1', type: 'created', actor: 'autoTI Cron', message: 'Chamado aberto automaticamente após check SSL retornar 9 dias restantes.', toStatus: 'open', at: iso(18) },
      ],
    },
    {
      id: 'glpi_ex_vpn',
      ticketNumber: 'GLPI-2026-1046',
      title: 'Liberar acesso VPN + Grupo Financeiro para Camila Ferreira',
      description: 'Solicitação de onboarding recebida via Portal N1. Aguardando validação de gestor para provisionar AD.',
      status: 'triage',
      priority: 'media',
      category: 'Acessos',
      requester: 'Portal N1 / RH',
      assignee: 'Suporte N1',
      workflowName: 'Onboarding AD + Chamado ITSM',
      createdAt: iso(75),
      timeline: [
        { id: 'ev2', type: 'created', actor: 'Portal N1', message: 'Chamado aberto via formulário de Onboarding.', toStatus: 'open', at: iso(75) },
        { id: 'ev3', type: 'status', actor: 'Suporte N1', fromStatus: 'open', toStatus: 'triage', message: 'Movido de Aberto para Triagem.', at: iso(50) },
      ],
    },
    {
      id: 'glpi_ex_cpu',
      ticketNumber: 'GLPI-2026-1043',
      title: 'Alta utilização de CPU (>92%) em SRV-DB-01 (10.0.10.25)',
      description: 'Zabbix disparou webhook de alerta. Coleta SSH anexou top/load average e queries lentas no PostgreSQL.',
      status: 'in_progress',
      priority: 'alta',
      category: 'Infra',
      requester: 'Webhook Zabbix',
      assignee: 'DBA / Plantão',
      workflowName: 'Webhook Zabbix → Diagnóstico SSH + Alerta',
      createdAt: iso(140),
      timeline: [
        { id: 'ev4', type: 'created', actor: 'Webhook Zabbix', message: 'Chamado aberto automaticamente com diagnóstico SSH anexado.', toStatus: 'open', at: iso(140) },
        { id: 'ev5', type: 'status', actor: 'DBA / Plantão', fromStatus: 'open', toStatus: 'in_progress', message: 'Iniciada análise de índices e pool PgBouncer.', at: iso(110) },
        { id: 'ev6', type: 'comment', actor: 'DBA / Plantão', message: 'Identificada query de relatório sem índice; aplicando otimização.', at: iso(40) },
      ],
    },
    {
      id: 'glpi_ex_toner',
      ticketNumber: 'GLPI-2026-1039',
      title: 'Toner abaixo de 12% — Impressora HP Recepção (10.0.20.50)',
      description: 'Monitor SNMP detectou nível crítico de suprimento. Aguardando entrega do cartucho pelo almoxarifado.',
      status: 'waiting',
      priority: 'baixa',
      category: 'Service Desk',
      requester: 'Monitor SNMP',
      assignee: 'Field Support',
      workflowName: 'Monitor SNMP Impressoras & Nobreaks',
      createdAt: iso(320),
      timeline: [
        { id: 'ev7', type: 'created', actor: 'Monitor SNMP', message: 'Nível de toner em 11% detectado via SNMP v2c.', toStatus: 'open', at: iso(320) },
        { id: 'ev8', type: 'status', actor: 'Field Support', fromStatus: 'open', toStatus: 'waiting', message: 'Aguardando reposição de estoque do fornecedor.', at: iso(210) },
      ],
    },
    {
      id: 'glpi_ex_api',
      ticketNumber: 'GLPI-2026-1035',
      title: 'Latência acima de 2s na API Interna do ERP',
      description: 'Health Check HTTP detectou degradação momentânea. Pool de workers reciclado e latência normalizada para 47ms.',
      status: 'resolved',
      priority: 'alta',
      category: 'Infra',
      requester: 'Monitor HTTP autoTI',
      assignee: 'Equipe Infra',
      workflowName: 'Monitoramento HTTP + Alerta & Chamado ITSM',
      createdAt: iso(480),
      timeline: [
        { id: 'ev9', type: 'created', actor: 'Monitor HTTP', message: 'Chamado aberto após HTTP 503 consecutivo.', toStatus: 'open', at: iso(480) },
        { id: 'ev10', type: 'status', actor: 'Equipe Infra', fromStatus: 'open', toStatus: 'in_progress', message: 'Investigando containers do ERP.', at: iso(460) },
        { id: 'ev11', type: 'status', actor: 'Equipe Infra', fromStatus: 'in_progress', toStatus: 'resolved', message: 'Serviço normalizado (HTTP 200 em 47ms).', at: iso(410) },
      ],
    },
  ];

  for (const s of samples) {
    saveGlpiTicket(s);
  }
  return samples.length;
}

// ==================== APPROVALS ====================
function mapApprovalRow(r) {
  return {
    id: r.id,
    title: r.title,
    description: r.description,
    category: r.category,
    priority: r.priority,
    status: r.status,
    requestedBy: r.requested_by,
    workflowId: r.workflow_id,
    workflowName: r.workflow_name,
    executionId: r.execution_id,
    nodeId: r.node_id,
    payload: parseJsonSafe(r.payload_json, {}),
    decidedBy: r.decided_by,
    decidedAt: r.decided_at,
    decisionNote: r.decision_note,
    createdAt: r.created_at,
  };
}

export function listApprovals(status = null) {
  const rows =
    status && status !== 'all'
      ? db().prepare('SELECT * FROM approvals WHERE status = ? ORDER BY created_at DESC').all(status)
      : db().prepare('SELECT * FROM approvals ORDER BY created_at DESC').all();
  return rows.map(mapApprovalRow);
}

export function getApproval(id) {
  const row = db().prepare('SELECT * FROM approvals WHERE id = ?').get(safeId(id));
  return row ? mapApprovalRow(row) : null;
}

export function createApproval(data) {
  const now = new Date().toISOString();
  const id = data.id ? safeId(data.id) : `apr_${Date.now().toString(36)}_${crypto.randomBytes(2).toString('hex')}`;
  const record = {
    id,
    title: String(data.title || 'Solicitação de Aprovação de TI').trim(),
    description: String(data.description || '').trim(),
    category: ['infra', 'acesso', 'seguranca', 'mudanca', 'financeiro'].includes(data.category)
      ? data.category
      : 'infra',
    priority: ['baixa', 'media', 'alta', 'critica'].includes(data.priority) ? data.priority : 'alta',
    status: 'pending',
    requestedBy: String(data.requestedBy || 'Automação autoTI').trim(),
    workflowId: data.workflowId || '',
    workflowName: data.workflowName || '',
    executionId: data.executionId || '',
    nodeId: data.nodeId || '',
    payload: data.payload && typeof data.payload === 'object' ? data.payload : {},
    decidedBy: '',
    decidedAt: '',
    decisionNote: '',
    createdAt: now,
  };

  db()
    .prepare(
      `INSERT OR REPLACE INTO approvals
      (id, title, description, category, priority, status, requested_by, workflow_id, workflow_name, execution_id, node_id, payload_json, decided_by, decided_at, decision_note, created_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    )
    .run(
      record.id,
      record.title,
      record.description,
      record.category,
      record.priority,
      record.status,
      record.requestedBy,
      record.workflowId,
      record.workflowName,
      record.executionId,
      record.nodeId,
      JSON.stringify(record.payload),
      record.decidedBy,
      record.decidedAt,
      record.decisionNote,
      record.createdAt
    );

  return record;
}

export function decideApproval(id, { decision, decidedBy, note }) {
  const existing = getApproval(id);
  if (!existing) return null;
  const status = decision === 'approved' ? 'approved' : 'rejected';
  const actor = String(decidedBy || getSettings().profile?.name || 'Administrador de TI');
  const decidedAt = new Date().toISOString();
  const decisionNote = String(note || '').trim();
  db()
    .prepare('UPDATE approvals SET status = ?, decided_by = ?, decided_at = ?, decision_note = ? WHERE id = ?')
    .run(status, actor, decidedAt, decisionNote, existing.id);
  return getApproval(existing.id);
}

export function deleteApproval(id) {
  const info = db().prepare('DELETE FROM approvals WHERE id = ?').run(safeId(id));
  return info.changes > 0;
}

export function seedExampleApprovals() {
  if (listApprovals().length > 0) return 0;
  createApproval({
    id: 'apr_ex_restart_db',
    title: 'Reiniciar serviço PostgreSQL em SRV-DB-01',
    description:
      'Alerta do Zabbix detectou 96% de conexões ativas no pool do banco principal. O fluxo de remediação aguarda liberação para reiniciar o serviço fora da janela.',
    category: 'infra',
    priority: 'critica',
    requestedBy: 'Fluxo: Auto-Remediação Zabbix',
    workflowName: 'Webhook Zabbix → Diagnóstico SSH + Alerta',
    payload: {
      host: '10.0.10.25',
      service: 'postgresql@16-main',
      activeConnections: 192,
      maxConnections: 200,
    },
  });
  createApproval({
    id: 'apr_ex_vpn_ad',
    title: 'Provisionar acesso VPN + Grupo Financeiro no AD',
    description:
      'Solicitação recebida via Formulário Interno para criação de usuário no Active Directory e liberação de licença Microsoft 365 Business.',
    category: 'acesso',
    priority: 'media',
    requestedBy: 'RH / Formulário de Onboarding',
    workflowName: 'Onboarding AD + Chamado ITSM',
    payload: {
      colaborador: 'Camila Ferreira',
      departamento: 'Controladoria',
      gruposAD: ['GRP-Financeiro', 'GRP-VPN-Corporativa'],
      licencaM365: 'Business Standard',
    },
  });
  return 2;
}

// ==================== AUDIT LOGS ====================
export function listAuditLogs(limit = 200, category = null) {
  const safeLimit = Math.min(Math.max(Number(limit) || 200, 1), 1000);
  const rows =
    category && category !== 'all'
      ? db()
          .prepare('SELECT * FROM audit_logs WHERE category = ? ORDER BY timestamp DESC LIMIT ?')
          .all(category, safeLimit)
      : db().prepare('SELECT * FROM audit_logs ORDER BY timestamp DESC LIMIT ?').all(safeLimit);

  return rows.map((r) => ({
    id: r.id,
    timestamp: r.timestamp,
    actor: r.actor,
    action: r.action,
    category: r.category,
    target: r.target,
    details: r.details,
    severity: r.severity,
  }));
}

export function appendAuditLog({
  actor,
  action,
  category = 'system',
  target = '',
  details = '',
  severity = 'info',
}) {
  const profileName = actor || getSettings().profile?.name || 'Administrador de TI';
  const entry = {
    id: `aud_${Date.now().toString(36)}_${crypto.randomBytes(2).toString('hex')}`,
    timestamp: new Date().toISOString(),
    actor: String(profileName),
    action: String(action || 'system.event'),
    category: ['workflow', 'execution', 'credential', 'variable', 'asset', 'approval', 'system'].includes(category)
      ? category
      : 'system',
    target: String(target || ''),
    details: String(details || ''),
    severity: ['info', 'warning', 'critical'].includes(severity) ? severity : 'info',
  };

  const conn = db();
  conn
    .prepare(
      `INSERT INTO audit_logs (id, timestamp, actor, action, category, target, details, severity)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
    )
    .run(entry.id, entry.timestamp, entry.actor, entry.action, entry.category, entry.target, entry.details, entry.severity);

  conn
    .prepare(
      `DELETE FROM audit_logs WHERE id NOT IN (
         SELECT id FROM audit_logs ORDER BY timestamp DESC LIMIT 1000
       )`
    )
    .run();

  return entry;
}

export function clearAuditLogs() {
  const info = db().prepare('DELETE FROM audit_logs').run();
  return Number(info.changes || 0);
}

// ==================== API KEYS ====================
function sanitizeApiKeyRow(r) {
  const isExpired = Boolean(r.expires_at && new Date(r.expires_at).getTime() < Date.now());
  return {
    id: r.id,
    name: r.name,
    prefix: r.prefix,
    scope: r.scope,
    expiresAt: r.expires_at || null,
    createdAt: r.created_at,
    lastUsedAt: r.last_login_or_used_at || null,
    status: isExpired ? 'expired' : 'active',
  };
}

export function listApiKeys() {
  const rows = db().prepare('SELECT * FROM api_keys ORDER BY created_at DESC').all();
  return rows.map(sanitizeApiKeyRow);
}

export function createApiKey({ name, scope = 'full', expiresInDays = 30, customExpiresAt = '' }) {
  const cleanName = String(name || '').trim();
  if (!cleanName) throw new Error('Informe um nome para a chave de API.');

  const validScope = ['full', 'execute', 'readonly'].includes(scope) ? scope : 'full';
  const rawToken = `autoti_live_${crypto.randomBytes(24).toString('hex')}`;
  const prefix = `${rawToken.slice(0, 16)}••••${rawToken.slice(-4)}`;
  const now = new Date();
  let expiresAt = null;

  if (customExpiresAt) {
    const dt = new Date(`${String(customExpiresAt).slice(0, 10)}T23:59:59.000Z`);
    if (Number.isNaN(dt.getTime())) throw new Error('Data de validade inválida.');
    expiresAt = dt.toISOString();
  } else if (Number(expiresInDays) > 0) {
    const dt = new Date(now.getTime() + Number(expiresInDays) * 86400000);
    expiresAt = dt.toISOString();
  }

  const id = `key_${crypto.randomBytes(5).toString('hex')}`;
  const keyHash = sha256Hex(rawToken);
  const createdAt = now.toISOString();

  db()
    .prepare(
      `INSERT INTO api_keys (id, name, prefix, scope, key_hash, expires_at, created_at, last_login_or_used_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, NULL)`
    )
    .run(id, cleanName, prefix, validScope, keyHash, expiresAt, createdAt);

  const row = db().prepare('SELECT * FROM api_keys WHERE id = ?').get(id);
  return {
    token: rawToken,
    record: sanitizeApiKeyRow(row),
  };
}

export function verifyApiKey(rawToken) {
  if (!rawToken || typeof rawToken !== 'string') {
    return { valid: false, reason: 'Chave de API não informada.' };
  }
  const hash = sha256Hex(rawToken.trim());
  const row = db().prepare('SELECT * FROM api_keys WHERE key_hash = ? LIMIT 1').get(hash);
  if (!row) {
    return { valid: false, reason: 'Chave de API inválida ou revogada.' };
  }
  if (row.expires_at && new Date(row.expires_at).getTime() < Date.now()) {
    return { valid: false, reason: 'Chave de API expirada.', key: sanitizeApiKeyRow(row) };
  }
  const now = new Date().toISOString();
  db().prepare('UPDATE api_keys SET last_login_or_used_at = ? WHERE id = ?').run(now, row.id);
  return { valid: true, reason: 'Chave válida e ativa.', key: sanitizeApiKeyRow({ ...row, last_login_or_used_at: now }) };
}

export function deleteApiKey(id) {
  const info = db().prepare('DELETE FROM api_keys WHERE id = ?').run(safeId(id));
  return info.changes > 0;
}

// ==================== BACKUP & RESTORE ====================
export function exportBackup() {
  return {
    version: 3,
    engine: 'sqlite-aes256gcm',
    exportedAt: new Date().toISOString(),
    app: 'autoTI',
    settings: getSettings(),
    workflows: listWorkflows(),
    credentials: listCredentials(false),
    variables: listVariables(false),
    assets: listAssets(),
  };
}

export function restoreBackup(data) {
  if (!data || typeof data !== 'object') {
    throw new Error('Arquivo de backup inválido.');
  }
  let restoredWorkflows = 0;
  if (Array.isArray(data.workflows)) {
    for (const wf of data.workflows) {
      if (wf && wf.name) {
        saveWorkflow(wf);
        restoredWorkflows++;
      }
    }
  }
  if (data.settings && typeof data.settings === 'object') {
    saveSettings(data.settings);
  }
  let restoredCredentials = 0;
  if (Array.isArray(data.credentials)) {
    for (const cred of data.credentials) {
      if (cred && cred.name) {
        saveCredential(cred);
        restoredCredentials++;
      }
    }
  }
  let restoredVariables = 0;
  if (Array.isArray(data.variables)) {
    for (const v of data.variables) {
      if (v && v.key) {
        saveVariable(v);
        restoredVariables++;
      }
    }
  }
  let restoredAssets = 0;
  if (Array.isArray(data.assets)) {
    for (const a of data.assets) {
      if (a && a.name) {
        saveAsset(a);
        restoredAssets++;
      }
    }
  }
  return { restoredWorkflows, restoredCredentials, restoredVariables, restoredAssets };
}
