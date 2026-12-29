import express from 'express';
import cors from 'cors';
import fs from 'node:fs';
import net from 'node:net';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  initStorage,
  listWorkflows,
  getWorkflow,
  saveWorkflow,
  deleteWorkflow,
  listExecutions,
  getExecution,
  clearExecutions,
  seedExampleExecutions,
  listCredentials,
  saveCredential,
  deleteCredential,
  seedExampleCredentials,
  getSettings,
  saveSettings,
  changeAccountPassword,
  listApiKeys,
  createApiKey,
  verifyApiKey,
  deleteApiKey,
  pauseAllWorkflows,
  exportBackup,
  restoreBackup,
  listVariables,
  getVariablesMap,
  saveVariable,
  deleteVariable,
  seedExampleVariables,
  listAssets,
  getAssetsMap,
  assetSlug,
  saveAsset,
  deleteAsset,
  seedExampleAssets,
  listMaintenanceWindows,
  saveMaintenanceWindow,
  deleteMaintenanceWindow,
  getActiveMaintenanceWindow,
  listDedupEntries,
  deleteDedupEntry,
  clearDedupEntries,
  listGlpiTickets,
  getGlpiTicket,
  saveGlpiTicket,
  moveGlpiTicket,
  addGlpiTicketComment,
  deleteGlpiTicket,
  listApprovals,
  createApproval,
  decideApproval,
  deleteApproval,
  listAuditLogs,
  appendAuditLog,
  clearAuditLogs,
  closeStorage,
  DATA_DIR,
} from './storage.js';
import { NODE_CATALOG, NODE_CATEGORIES, executeNode } from './nodes/registry.js';
import { IT_TEMPLATES } from './templates.js';
import { runWorkflow, resumeWorkflowFromApproval } from './engine/executor.js';
import { syncScheduler, getScheduledSummary } from './engine/scheduler.js';
import {
  cancelAllExecutions,
  cancelExecution,
  executionEvents,
  getQueueStats,
} from './engine/queue.js';
import {
  checkLoginRateLimit,
  clearFailedLogins,
  clearSessionCookie,
  countUsers,
  createUser,
  deleteSessionByToken,
  extractSessionToken,
  getAuthStatus,
  issueUserSession,
  recordFailedLogin,
  requireApiAuth,
  resolveAuthenticatedUser,
  updateUserOnboarding,
  verifyUserCredentials,
} from './security/auth.js';
import { errorHandler, securityHeaders } from './middleware/security.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PORT = Number(process.env.PORT) || 3001;

const app = express();
app.disable('x-powered-by');
app.use(securityHeaders);
app.use(cors({ origin: true, credentials: true }));
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true, limit: '2mb' }));

initStorage();
const scheduledCount = syncScheduler();

// ==================== AUTHENTICATION & FIRST-LOGIN ONBOARDING ====================
app.get('/api/auth/status', (req, res) => {
  res.json(getAuthStatus(req));
});

app.post('/api/auth/setup', (req, res) => {
  try {
    if (countUsers() > 0) {
      return res.status(409).json({ error: 'O administrador inicial já foi configurado. Faça login.' });
    }
    const { name, username, email, password, role, organization } = req.body || {};
    const user = createUser({ name, username, email, password, role, organization });
    const token = issueUserSession(user, req, res);
    appendAuditLog({
      actor: user.name,
      action: 'auth.setup',
      category: 'system',
      target: user.username,
      details: 'Conta administrativa inicial criada com sucesso.',
    });
    res.status(201).json({
      ok: true,
      user,
      token,
      onboardingRequired: !user.onboardingCompleted,
    });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

app.post('/api/auth/login', (req, res) => {
  const clientIp = req.ip || req.socket?.remoteAddress || 'local';
  const rate = checkLoginRateLimit(clientIp);
  if (!rate.allowed) {
    return res.status(429).json({
      error: `Muitas tentativas de login. Aguarde ${rate.retryAfterSec}s e tente novamente.`,
    });
  }

  const { identifier, username, password } = req.body || {};
  const loginId = identifier || username || '';
  const user = verifyUserCredentials(loginId, password || '');
  if (!user) {
    recordFailedLogin(clientIp);
    return res.status(401).json({ error: 'Usuário/e-mail ou senha inválidos.' });
  }

  clearFailedLogins(clientIp);
  const token = issueUserSession(user, req, res);
  appendAuditLog({
    actor: user.name,
    action: 'auth.login',
    category: 'system',
    target: user.username,
    details: 'Sessão autenticada iniciada.',
  });
  res.json({
    ok: true,
    user,
    token,
    onboardingRequired: !user.onboardingCompleted,
  });
});

app.post('/api/auth/logout', (req, res) => {
  const token = extractSessionToken(req);
  if (token) deleteSessionByToken(token);
  clearSessionCookie(res);
  res.json({ ok: true });
});

app.post('/api/auth/onboarding', (req, res) => {
  const user = resolveAuthenticatedUser(req);
  if (!user) {
    return res.status(401).json({ error: 'Sessão inválida ou expirada.' });
  }
  try {
    const updatedUser = updateUserOnboarding(user.id, req.body || {});
    const selectedTemplates = Array.isArray(req.body?.selectedTemplates) ? req.body.selectedTemplates : [];
    const importedWorkflows = [];

    if (selectedTemplates.length > 0) {
      const existingNames = new Set(listWorkflows().map((w) => w.name));
      for (const tplId of selectedTemplates) {
        const tpl = IT_TEMPLATES.find((t) => t.id === tplId);
        if (!tpl || existingNames.has(tpl.name)) continue;
        const saved = saveWorkflow({
          name: tpl.name,
          description: tpl.description,
          active: false,
          tags: tpl.tags || [],
          nodes: tpl.nodes,
          edges: tpl.edges,
        });
        importedWorkflows.push(saved);
      }
    }

    appendAuditLog({
      actor: updatedUser.name,
      action: 'auth.onboarding',
      category: 'system',
      target: updatedUser.username,
      details: `Onboarding concluído (${(updatedUser.onboarding?.useCases || []).length} casos de uso selecionados).`,
    });

    res.json({
      ok: true,
      user: updatedUser,
      importedWorkflows,
    });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

// Protect all /api/* routes with session cookie/Bearer token or scoped X-API-Key
app.use('/api', requireApiAuth);

// ==================== REAL-TIME EXECUTION EVENTS (SSE) ====================
app.get('/api/events', (req, res) => {
  res.setHeader('Content-Type', 'text/event-stream');
  res.setHeader('Cache-Control', 'no-cache');
  res.setHeader('Connection', 'keep-alive');
  res.flushHeaders?.();

  const send = (event, payload) => {
    res.write(`event: ${event}\ndata: ${JSON.stringify(payload)}\n\n`);
  };

  send('connected', { timestamp: new Date().toISOString(), queue: getQueueStats() });

  const onStart = (data) => send('execution:start', data);
  const onStep = (data) => send('execution:step', data);
  const onFinish = (data) => send('execution:finish', data);

  executionEvents.on('execution:start', onStart);
  executionEvents.on('execution:step', onStep);
  executionEvents.on('execution:finish', onFinish);

  const heartbeat = setInterval(() => {
    res.write(': heartbeat\n\n');
  }, 25000);

  req.on('close', () => {
    clearInterval(heartbeat);
    executionEvents.off('execution:start', onStart);
    executionEvents.off('execution:step', onStep);
    executionEvents.off('execution:finish', onFinish);
  });
});

// ==================== HEALTH & METADATA ====================
app.get('/api/health', (_req, res) => {
  res.json({
    ok: true,
    service: 'autoti-backend',
    storage: 'sqlite-wal',
    encryption: 'aes-256-gcm',
    uptimeSeconds: Math.round(process.uptime()),
    scheduledJobs: getScheduledSummary().length,
    queue: getQueueStats(),
    timestamp: new Date().toISOString(),
  });
});

app.get('/api/nodes', (_req, res) => {
  res.json({
    categories: NODE_CATEGORIES,
    nodes: NODE_CATALOG,
  });
});

app.post('/api/nodes/test', async (req, res) => {
  const { node, input = {}, nodesContext = {} } = req.body || {};
  if (!node) return res.status(400).json({ error: 'Nó não informado para teste.' });

  const start = Date.now();
  const nodeLabel = node.data?.label || node.id;
  const nodeType = node.data?.nodeType || node.type;

  try {
    let result;
    if (node.data?.pinEnabled && node.data?.pinnedOutput !== undefined && node.data?.pinnedOutput !== null) {
      result = {
        output: node.data.pinnedOutput,
        logs: ['Saída fixada (Pin Data) retornada no teste isolado.'],
      };
    } else {
      result = await executeNode(node, input, {
        input,
        nodes: nodesContext,
        trigger: input,
        triggerSource: 'manual',
        triggerPayload: input,
        vars: getVariablesMap(),
        env: process.env,
      });
    }
    res.json({
      nodeId: node.id,
      label: nodeLabel,
      nodeType,
      status: 'success',
      durationMs: Date.now() - start,
      input,
      output: result.output,
      branch: result.branch || null,
      logs: result.logs || [],
      error: null,
      executedAt: new Date().toISOString(),
    });
  } catch (err) {
    res.json({
      nodeId: node.id,
      label: nodeLabel,
      nodeType,
      status: 'error',
      durationMs: Date.now() - start,
      input,
      output: null,
      branch: null,
      logs: [`ERRO: ${err.message}`],
      error: err.message,
      executedAt: new Date().toISOString(),
    });
  }
});

app.get('/api/templates', (_req, res) => {
  res.json(IT_TEMPLATES);
});

// ==================== WORKFLOWS CRUD ====================
app.get('/api/workflows', (_req, res) => {
  res.json(listWorkflows());
});

app.get('/api/workflows/:id', (req, res) => {
  const wf = getWorkflow(req.params.id);
  if (!wf) return res.status(404).json({ error: 'Fluxo não encontrado.' });
  res.json(wf);
});

app.post('/api/workflows', (req, res) => {
  const saved = saveWorkflow(req.body || {});
  syncScheduler();
  appendAuditLog({
    action: 'workflow.create',
    category: 'workflow',
    target: saved.name,
    details: `Projeto criado (${saved.nodes?.length || 0} nós).`,
  });
  res.status(201).json(saved);
});

app.put('/api/workflows/:id', (req, res) => {
  const saved = saveWorkflow({ ...(req.body || {}), id: req.params.id });
  syncScheduler();
  appendAuditLog({
    action: 'workflow.update',
    category: 'workflow',
    target: saved.name,
    details: `Projeto atualizado (${saved.active ? 'Ativo' : 'Inativo'}, ${saved.nodes?.length || 0} nós).`,
  });
  res.json(saved);
});

app.delete('/api/workflows/:id', (req, res) => {
  const existing = getWorkflow(req.params.id);
  const deleted = deleteWorkflow(req.params.id);
  if (!deleted) return res.status(404).json({ error: 'Fluxo não encontrado.' });
  syncScheduler();
  appendAuditLog({
    action: 'workflow.delete',
    category: 'workflow',
    target: existing?.name || req.params.id,
    details: 'Projeto excluído permanentemente.',
    severity: 'warning',
  });
  res.json({ ok: true });
});

app.post('/api/workflows/:id/execute', async (req, res) => {
  try {
    // Allow executing either unsaved draft passed in body or saved workflow
    const draft = req.body?.workflow;
    const dryRun = Boolean(req.body?.dryRun);
    const wf = draft ? { ...draft, id: req.params.id } : getWorkflow(req.params.id);
    if (!wf) return res.status(404).json({ error: 'Fluxo não encontrado.' });

    const execution = await runWorkflow(wf, {
      triggerSource: 'manual',
      triggerPayload: req.body?.payload || null,
      dryRun,
    });
    appendAuditLog({
      actor: req.user?.name,
      action: dryRun ? 'workflow.dry_run' : 'workflow.execute',
      category: 'execution',
      target: wf.name,
      details: `${dryRun ? '[DRY-RUN] Simulação' : 'Execução manual'} (${execution.status}) em ${execution.durationMs}ms (${execution.steps.length} passos).`,
      severity: execution.status === 'error' ? 'warning' : 'info',
    });
    res.json(execution);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ==================== DYNAMIC WEBHOOKS ====================
app.all('/webhook/:slug', async (req, res) => {
  const slug = req.params.slug;
  const method = req.method.toUpperCase();
  const workflows = listWorkflows();

  const matches = [];
  for (const wf of workflows) {
    for (const node of wf.nodes || []) {
      if ((node.data?.nodeType || node.type) !== 'webhook_trigger') continue;
      const cfgPath = String(node.data?.config?.path || '').replace(/^\/+/, '');
      const cfgMethod = String(node.data?.config?.method || 'POST').toUpperCase();
      if (cfgPath === slug && (cfgMethod === 'ANY' || cfgMethod === method)) {
        matches.push({ wf, node });
      }
    }
  }

  // Prefer active workflows; fallback to inactive only if ?test=1 is passed
  const activeMatches = matches.filter((m) => m.wf.active);
  const targetMatches = activeMatches.length > 0 ? activeMatches : req.query.test === '1' ? matches : [];

  if (targetMatches.length === 0) {
    return res.status(404).json({
      error: `Nenhum fluxo ativo escutando o webhook "/webhook/${slug}" (${method}). Ative o fluxo ou passe ?test=1.`,
    });
  }

  const payload = {
    ...(typeof req.body === 'object' && req.body !== null ? req.body : { rawBody: req.body }),
    _webhook: {
      slug,
      method,
      query: req.query,
      headers: {
        'user-agent': req.headers['user-agent'],
        'content-type': req.headers['content-type'],
        'x-forwarded-for': req.headers['x-forwarded-for'],
      },
      receivedAt: new Date().toISOString(),
    },
  };

  const results = [];
  for (const { wf, node } of targetMatches) {
    const exec = await runWorkflow(wf, {
      triggerSource: 'webhook',
      triggerNodeId: node.id,
      triggerPayload: payload,
    });
    results.push({
      workflowId: wf.id,
      workflowName: wf.name,
      executionId: exec.id,
      status: exec.status,
      durationMs: exec.durationMs,
    });
  }

  res.json({ ok: true, triggered: results.length, executions: results });
});

// ==================== HOSTED INTERNAL WEB FORMS (/form/:slug) ====================
function findFormMatch(slug, allowInactive = false) {
  const workflows = listWorkflows();
  const matches = [];
  for (const wf of workflows) {
    for (const node of wf.nodes || []) {
      if ((node.data?.nodeType || node.type) !== 'form_trigger') continue;
      const cfgSlug = String(node.data?.config?.slug || '').replace(/^\/+/, '');
      if (cfgSlug === slug) matches.push({ wf, node });
    }
  }
  const active = matches.find((m) => m.wf.active);
  if (active) return active;
  if (allowInactive && matches[0]) return matches[0];
  return null;
}

function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function resolveFormTheme(cfg, settings) {
  const ap = settings.appearance || {};
  const st = cfg.style || {};
  const mode = st.themeMode || 'inherit';

  let isDark = ap.mode === 'dark';
  if (mode === 'light') isDark = false;
  if (mode === 'dark') isDark = true;

  const isCustom = mode === 'custom';
  const pageBg = isCustom ? st.pageBg || '#F7F9F1' : isDark ? '#0C1013' : '#F7F9F1';
  const cardBg = isCustom ? st.cardBg || '#FFFFFF' : isDark ? '#13181C' : '#FFFFFF';
  const accent = isCustom || st.accentColor ? st.accentColor || ap.primary || '#4EA427' : ap.primary || '#4EA427';
  const textColor = isCustom ? st.textColor || '#1F291A' : isDark ? '#F1F5F2' : '#1F291A';
  const mutedColor = isCustom ? textColor : isDark ? '#93A39A' : '#56634E';
  const borderColor = isDark && !isCustom ? '#2D3A43' : ap.border || '#BEC383';
  const inputBg = isDark && !isCustom ? '#0C1013' : cardBg;
  const buttonText = st.buttonTextColor || '#FFFFFF';

  const fontMap = {
    inter: 'Inter, system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif',
    serif: 'Georgia, Cambria, "Times New Roman", serif',
    mono: '"JetBrains Mono", ui-monospace, SFMono-Regular, Menlo, monospace',
  };
  const radiusMap = {
    sm: { card: '8px', input: '5px' },
    md: { card: '16px', input: '10px' },
    lg: { card: '24px', input: '14px' },
  };
  const rad = radiusMap[st.radius] || radiusMap.md;
  const font = fontMap[st.fontFamily] || fontMap.inter;
  const layout = st.layout || 'card'; // 'card' | 'wide' | 'split'
  const headerAlign = st.headerAlign === 'center' ? 'center' : 'left';
  const brand = ap.appName || 'autoTI';
  const logo = st.formLogo || (isDark ? ap.logoDark || ap.logoLight : ap.logoLight || ap.logoDark) || '';
  const coverImage = st.coverImage || '';
  const submitLabel = st.submitLabel || 'Enviar Solicitação';
  const footerText = st.footerText || '';
  const showStatusBadge = st.showStatusBadge !== false;
  const customCss = String(st.customCss || '').replace(/<\/style>/gi, '');

  return {
    pageBg,
    cardBg,
    accent,
    textColor,
    mutedColor,
    borderColor,
    inputBg,
    buttonText,
    rad,
    font,
    layout,
    headerAlign,
    brand,
    logo,
    coverImage,
    submitLabel,
    footerText,
    showStatusBadge,
    customCss,
  };
}

app.get('/form/:slug', (req, res) => {
  const match = findFormMatch(req.params.slug, true);
  if (!match) {
    return res
      .status(404)
      .send('<h2>Formulário não encontrado</h2><p>Verifique o endereço ou salve o fluxo com o nó Formulário Web Interno.</p>');
  }

  const cfg = match.node.data?.config || {};
  const t = resolveFormTheme(cfg, getSettings());

  let fields = [];
  try {
    fields = JSON.parse(cfg.fieldsJson || '[]');
  } catch {
    fields = [];
  }

  const fieldsHtml = fields
    .map((f) => {
      const reqAttr = f.required ? 'required' : '';
      const name = escapeHtml(f.name || 'campo');
      const label = escapeHtml(f.label || f.name || 'Campo');
      const placeholder = escapeHtml(f.placeholder || '');
      const widthCls = f.width === 'half' ? 'field half' : 'field full';

      if (f.type === 'checkbox') {
        return `<div class="${widthCls}"><label class="chk"><input id="${name}" name="${name}" type="checkbox" value="true" ${reqAttr} /><span>${label}${f.required ? ' *' : ''}</span></label></div>`;
      }
      if (f.type === 'textarea') {
        return `<div class="${widthCls}"><label for="${name}">${label}${f.required ? ' *' : ''}</label><textarea id="${name}" name="${name}" rows="4" placeholder="${placeholder}" ${reqAttr}></textarea></div>`;
      }
      if (f.type === 'select' && Array.isArray(f.options)) {
        const opts = f.options.map((o) => `<option value="${escapeHtml(o)}">${escapeHtml(o)}</option>`).join('');
        return `<div class="${widthCls}"><label for="${name}">${label}${f.required ? ' *' : ''}</label><select id="${name}" name="${name}" ${reqAttr}>${opts}</select></div>`;
      }
      const inputType = ['email', 'number', 'date', 'tel'].includes(f.type) ? f.type : 'text';
      return `<div class="${widthCls}"><label for="${name}">${label}${f.required ? ' *' : ''}</label><input id="${name}" name="${name}" type="${inputType}" placeholder="${placeholder}" ${reqAttr} /></div>`;
    })
    .join('');

  const isSplit = t.layout === 'split';
  const maxWidth = t.layout === 'wide' ? '780px' : isSplit ? '900px' : '560px';

  res.send(`<!doctype html>
<html lang="pt-BR">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${escapeHtml(cfg.formTitle || match.wf.name)} — ${escapeHtml(t.brand)}</title>
  <style>
    * { box-sizing: border-box; font-family: ${t.font}; }
    body { margin: 0; min-height: 100vh; display: flex; align-items: center; justify-content: center; padding: 24px; background: ${t.pageBg}; color: ${t.textColor}; }
    .card { width: 100%; max-width: ${maxWidth}; background: ${t.cardBg}; border: 1px solid ${t.borderColor}; border-radius: ${t.rad.card}; overflow: hidden; box-shadow: 0 12px 32px rgba(0,0,0,0.08); ${isSplit ? 'display: grid; grid-template-columns: 280px 1fr;' : ''} }
    .bar { height: 6px; background: ${t.accent}; }
    .cover { height: 150px; width: 100%; background: ${t.accent}; background-size: cover; background-position: center; }
    .split-side { background: ${t.accent}; color: ${t.buttonText}; padding: 32px 26px; display: flex; flex-direction: column; justify-content: space-between; ${t.coverImage ? `background-image: linear-gradient(rgba(0,0,0,0.45), rgba(0,0,0,0.55)), url('${t.coverImage}'); background-size: cover; background-position: center;` : ''} }
    .split-side h1 { color: #FFFFFF; margin: 16px 0 8px; font-size: 22px; }
    .split-side p.desc { color: rgba(255,255,255,0.88); margin: 0; font-size: 13px; line-height: 1.55; }
    .body { padding: 28px 30px; }
    .brand { margin-bottom: 18px; display: flex; align-items: center; justify-content: ${t.headerAlign === 'center' ? 'center' : 'space-between'}; gap: 12px; flex-wrap: wrap; }
    .brand img { max-height: 36px; max-width: 170px; object-fit: contain; }
    .brand-txt { font-weight: 800; font-size: 18px; color: ${isSplit ? '#FFFFFF' : t.accent}; }
    .badge { font-size: 11px; padding: 3px 10px; border-radius: 999px; border: 1px solid ${t.borderColor}; opacity: 0.85; }
    .header { text-align: ${t.headerAlign}; margin-bottom: 22px; }
    h1 { margin: 0 0 6px; font-size: 21px; line-height: 1.25; }
    p.desc { margin: 0; font-size: 13px; color: ${t.mutedColor}; opacity: 0.85; line-height: 1.55; }
    .fields-grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 14px; }
    .field.full { grid-column: span 2; }
    .field.half { grid-column: span 1; }
    label { display: block; font-size: 12px; font-weight: 600; margin-bottom: 5px; }
    label.chk { display: flex; align-items: center; gap: 8px; padding: 10px 12px; border: 1px solid ${t.borderColor}; border-radius: ${t.rad.input}; cursor: pointer; margin: 0; }
    label.chk input { width: 16px; height: 16px; margin: 0; accent-color: ${t.accent}; }
    input, textarea, select { width: 100%; padding: 10px 12px; font-size: 13px; border-radius: ${t.rad.input}; border: 1px solid ${t.borderColor}; background: ${t.inputBg}; color: ${t.textColor}; outline: none; transition: border-color 0.15s; }
    input:focus, textarea:focus, select:focus { border-color: ${t.accent}; }
    button { width: 100%; margin-top: 18px; padding: 12px 18px; border: 0; border-radius: ${t.rad.input}; background: ${t.accent}; color: ${t.buttonText}; font-size: 13px; font-weight: 700; cursor: pointer; }
    button:hover { filter: brightness(0.92); }
    .footer { margin-top: 16px; text-align: center; font-size: 11px; color: ${t.mutedColor}; opacity: 0.78; }
    @media (max-width: 680px) {
      .card { display: block !important; }
      .fields-grid { grid-template-columns: 1fr; }
      .field.half, .field.full { grid-column: span 1; }
    }
    ${t.customCss}
  </style>
</head>
<body>
  <div class="card">
    ${
      isSplit
        ? `<div class="split-side">
            <div>
              ${t.logo ? `<img src="${t.logo}" alt="${escapeHtml(t.brand)}" style="max-height:36px;max-width:160px;object-fit:contain;" />` : `<div class="brand-txt">${escapeHtml(t.brand)}</div>`}
              <h1>${escapeHtml(cfg.formTitle || match.wf.name)}</h1>
              <p class="desc">${escapeHtml(cfg.formDescription || '')}</p>
            </div>
            ${t.footerText ? `<div style="font-size:11px;opacity:0.8;margin-top:24px;">${escapeHtml(t.footerText)}</div>` : ''}
          </div>`
        : t.coverImage
        ? `<div class="cover" style="background-image:url('${t.coverImage}')"></div>`
        : `<div class="bar"></div>`
    }
    <div class="body">
      ${
        !isSplit
          ? `<div class="brand">
              ${t.logo ? `<img src="${t.logo}" alt="${escapeHtml(t.brand)}" />` : `<span class="brand-txt">${escapeHtml(t.brand)}</span>`}
              ${t.showStatusBadge ? `<span class="badge">${match.wf.active ? 'Ativo' : 'Modo Teste'}</span>` : ''}
            </div>
            <div class="header">
              <h1>${escapeHtml(cfg.formTitle || match.wf.name)}</h1>
              <p class="desc">${escapeHtml(cfg.formDescription || '')}</p>
            </div>`
          : ''
      }
      <form method="POST" action="/form/${encodeURIComponent(req.params.slug)}">
        <div class="fields-grid">
          ${fieldsHtml}
        </div>
        <button type="submit">${escapeHtml(t.submitLabel)}</button>
      </form>
      ${!isSplit && t.footerText ? `<div class="footer">${escapeHtml(t.footerText)}</div>` : ''}
    </div>
  </div>
</body>
</html>`);
});

app.post('/form/:slug', async (req, res) => {
  const match = findFormMatch(req.params.slug, true);
  if (!match) {
    return res.status(404).json({ error: `Formulário "/form/${req.params.slug}" não encontrado.` });
  }

  const payload = {
    ...(req.body || {}),
    _form: {
      slug: req.params.slug,
      submittedAt: new Date().toISOString(),
    },
  };

  const exec = await runWorkflow(match.wf, {
    triggerSource: 'form',
    triggerNodeId: match.node.id,
    triggerPayload: payload,
  });

  if (req.headers.accept && req.headers.accept.includes('application/json')) {
    return res.json({ ok: exec.status === 'success', executionId: exec.id, status: exec.status });
  }

  const cfg = match.node.data?.config || {};
  const t = resolveFormTheme(cfg, getSettings());

  res.send(`<!doctype html>
<html lang="pt-BR">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Enviado — ${escapeHtml(cfg.formTitle || match.wf.name)}</title>
  <style>
    * { box-sizing: border-box; font-family: ${t.font}; }
    body { margin:0; min-height:100vh; display:flex; align-items:center; justify-content:center; padding:24px; background:${t.pageBg}; color:${t.textColor}; }
    .box { max-width:480px; width:100%; background:${t.cardBg}; border:1px solid ${t.borderColor}; border-radius:${t.rad.card}; padding:32px; text-align:center; box-shadow: 0 12px 32px rgba(0,0,0,0.08); }
    .ok { display:inline-block; padding:6px 14px; border-radius:999px; background:${t.accent}; color:${t.buttonText}; font-weight:700; font-size:12px; margin-bottom:14px; }
    h2 { margin:0 0 8px; font-size:19px; }
    p { margin:0 0 18px; font-size:13px; color:${t.mutedColor}; opacity:0.85; line-height:1.5; }
    a { display:inline-block; padding:10px 18px; border-radius:${t.rad.input}; background:${t.accent}; color:${t.buttonText}; text-decoration:none; font-size:12px; font-weight:700; }
    .id { font-family:monospace; font-size:11px; color:${t.mutedColor}; opacity:0.8; margin-bottom:18px; }
  </style>
</head>
<body>
  <div class="box">
    <div class="ok">${exec.status === 'success' ? 'Solicitação Enviada' : 'Registrado com Alerta'}</div>
    <h2>${escapeHtml(cfg.formTitle || 'Formulário Recebido')}</h2>
    <p>${escapeHtml(cfg.successMessage || 'Sua solicitação foi registrada pela automação de TI.')}</p>
    <div class="id">Protocolo de execução: ${escapeHtml(exec.id)}</div>
    <a href="/form/${encodeURIComponent(req.params.slug)}">Enviar outra solicitação</a>
  </div>
</body>
</html>`);
});

// ==================== EXECUTIONS ====================
app.get('/api/executions', (req, res) => {
  const workflowId = req.query.workflowId ? String(req.query.workflowId) : null;
  const limit = Math.min(Number(req.query.limit) || 50, 200);
  res.json(listExecutions(workflowId, limit));
});

app.get('/api/executions/:id', (req, res) => {
  const exec = getExecution(req.params.id);
  if (!exec) return res.status(404).json({ error: 'Execução não encontrada.' });
  res.json(exec);
});

app.post('/api/executions/:id/cancel', (req, res) => {
  const result = cancelExecution(req.params.id);
  if (!result.cancelled) {
    return res.status(404).json({ error: 'Execução não está em andamento ou na fila.' });
  }
  appendAuditLog({
    actor: req.user?.name,
    action: 'execution.cancel',
    category: 'execution',
    target: req.params.id,
    details: `Execução cancelada (estado anterior: ${result.state}).`,
    severity: 'warning',
  });
  res.json({ ok: true, ...result });
});

app.post('/api/executions/seed', (_req, res) => {
  const added = seedExampleExecutions();
  res.json({ ok: true, added, executions: listExecutions(null, 50) });
});

app.delete('/api/executions', (req, res) => {
  const workflowId = req.query.workflowId ? String(req.query.workflowId) : null;
  const removed = clearExecutions(workflowId);
  res.json({ ok: true, removed });
});

// ==================== CREDENTIALS ====================
app.get('/api/credentials', (_req, res) => {
  res.json(listCredentials(true));
});

app.post('/api/credentials', (req, res) => {
  const saved = saveCredential(req.body || {});
  appendAuditLog({
    action: 'credential.save',
    category: 'credential',
    target: saved.name,
    details: `Credencial (${saved.type}) salva no cofre.`,
  });
  res.status(201).json({ ...saved, data: listCredentials(true).find((c) => c.id === saved.id)?.data });
});

app.post('/api/credentials/seed', (_req, res) => {
  const added = seedExampleCredentials();
  res.json({ ok: true, added, credentials: listCredentials(true) });
});

app.delete('/api/credentials/:id', (req, res) => {
  const ok = deleteCredential(req.params.id);
  if (!ok) return res.status(404).json({ error: 'Credencial não encontrada.' });
  appendAuditLog({
    action: 'credential.delete',
    category: 'credential',
    target: req.params.id,
    details: 'Credencial removida do cofre.',
    severity: 'warning',
  });
  res.json({ ok: true });
});

// ==================== GLOBAL VARIABLES ====================
app.get('/api/variables', (_req, res) => {
  res.json(listVariables(true));
});

app.post('/api/variables', (req, res) => {
  try {
    const saved = saveVariable(req.body || {});
    appendAuditLog({
      action: 'variable.save',
      category: 'variable',
      target: saved.key,
      details: `Variável global (${saved.scope}${saved.secret ? ', secreta' : ''}) atualizada.`,
    });
    const masked = listVariables(true).find((v) => v.id === saved.id) || saved;
    res.status(201).json(masked);
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

app.post('/api/variables/seed', (_req, res) => {
  const added = seedExampleVariables();
  res.json({ ok: true, added, variables: listVariables(true) });
});

app.delete('/api/variables/:id', (req, res) => {
  const ok = deleteVariable(req.params.id);
  if (!ok) return res.status(404).json({ error: 'Variável não encontrada.' });
  appendAuditLog({
    action: 'variable.delete',
    category: 'variable',
    target: req.params.id,
    details: 'Variável global removida.',
    severity: 'warning',
  });
  res.json({ ok: true });
});

// ==================== IT ASSETS & RENEWALS (ITAM / MINI-CMDB) ====================
app.get('/api/assets', (_req, res) => {
  const workflows = listWorkflows();
  const assets = listAssets().map((a) => {
    const slug = assetSlug(a.name);
    const idSlug = assetSlug(a.identifier);
    const usedBy = workflows
      .filter((wf) => {
        const raw = JSON.stringify(wf.nodes || []);
        return (
          (slug && raw.includes(slug)) ||
          (idSlug && raw.includes(idSlug)) ||
          (a.identifier && a.identifier.length >= 4 && raw.includes(a.identifier))
        );
      })
      .map((wf) => ({ id: wf.id, name: wf.name, active: wf.active }));
    return {
      ...a,
      slug,
      templateVar: `{{ $assets.${slug || a.id}.identifier }}`,
      usedByWorkflows: usedBy,
    };
  });
  res.json(assets);
});

app.post('/api/assets', (req, res) => {
  const saved = saveAsset(req.body || {});
  appendAuditLog({
    actor: req.user?.name,
    action: 'asset.save',
    category: 'asset',
    target: saved.name,
    details: `Ativo (${saved.category}, ${saved.status}) cadastrado/atualizado.`,
  });
  res.status(201).json(saved);
});

app.post('/api/assets/:id/ping', async (req, res) => {
  const asset = listAssets().find((a) => a.id === req.params.id);
  if (!asset) return res.status(404).json({ error: 'Ativo não encontrado.' });

  const rawTarget = String(asset.identifier || '').trim();
  if (!rawTarget || rawTarget.startsWith('*.')) {
    return res.json({
      ok: false,
      latencyMs: 0,
      message: 'Identificador não é um host/IP direto para teste de conectividade.',
    });
  }

  const start = Date.now();
  try {
    if (/^https?:\/\//i.test(rawTarget)) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 4000);
      const r = await fetch(rawTarget, { method: 'GET', signal: controller.signal });
      clearTimeout(timer);
      return res.json({
        ok: r.ok,
        statusCode: r.status,
        latencyMs: Date.now() - start,
        message: `HTTP ${r.status} em ${Date.now() - start}ms`,
      });
    }

    const [host, portStr] = rawTarget.split(':');
    const port = Number(portStr) || (asset.category === 'servidor' ? 22 : 443);
    const reachable = await new Promise((resolve) => {
      const socket = new net.Socket();
      socket.setTimeout(3000);
      socket.once('connect', () => {
        socket.destroy();
        resolve(true);
      });
      socket.once('timeout', () => {
        socket.destroy();
        resolve(false);
      });
      socket.once('error', () => {
        socket.destroy();
        resolve(false);
      });
      socket.connect(port, host);
    });
    const latencyMs = Date.now() - start;
    res.json({
      ok: reachable,
      host,
      port,
      latencyMs,
      message: reachable
        ? `Porta ${port} acessível em ${host} (${latencyMs}ms)`
        : `Sem resposta em ${host}:${port} (timeout/recusado)`,
    });
  } catch (err) {
    res.json({ ok: false, latencyMs: Date.now() - start, message: err.message });
  }
});

app.post('/api/assets/seed', (_req, res) => {
  const added = seedExampleAssets();
  res.json({ ok: true, added, assets: listAssets() });
});

app.delete('/api/assets/:id', (req, res) => {
  const ok = deleteAsset(req.params.id);
  if (!ok) return res.status(404).json({ error: 'Ativo não encontrado.' });
  appendAuditLog({
    actor: req.user?.name,
    action: 'asset.delete',
    category: 'asset',
    target: req.params.id,
    details: 'Ativo removido do inventário.',
    severity: 'warning',
  });
  res.json({ ok: true });
});

// ==================== PORTAL N1 (SELF-SERVICE RUNBOOK CATALOG) ====================
app.get('/api/portal/actions', (_req, res) => {
  const workflows = listWorkflows();
  const actions = workflows
    .filter((wf) => {
      if (wf.settings?.portalEnabled) return true;
      return (wf.nodes || []).some((n) => (n.data?.nodeType || n.type) === 'form_trigger');
    })
    .map((wf) => {
      const formNode = (wf.nodes || []).find((n) => (n.data?.nodeType || n.type) === 'form_trigger');
      let fields = Array.isArray(wf.settings?.portalFields) ? wf.settings.portalFields : [];
      if (fields.length === 0 && formNode?.data?.config?.fieldsJson) {
        try {
          const parsed = JSON.parse(formNode.data.config.fieldsJson);
          if (Array.isArray(parsed)) fields = parsed;
        } catch {
          fields = [];
        }
      }
      return {
        workflowId: wf.id,
        name: wf.name,
        description:
          wf.settings?.portalDescription ||
          formNode?.data?.config?.formDescription ||
          wf.description ||
          'Runbook operacional pronto para execução assistida pela equipe N1.',
        category: wf.settings?.portalCategory || 'Operações',
        active: wf.active,
        explicitPortal: Boolean(wf.settings?.portalEnabled),
        fields,
        nodeCount: (wf.nodes || []).length,
        updatedAt: wf.updatedAt,
      };
    });
  res.json(actions);
});

app.post('/api/portal/actions/:id/run', async (req, res) => {
  try {
    const wf = getWorkflow(req.params.id);
    if (!wf) return res.status(404).json({ error: 'Runbook não encontrado.' });
    const fieldsPayload = req.body?.fields && typeof req.body.fields === 'object' ? req.body.fields : {};
    const dryRun = Boolean(req.body?.dryRun);
    const actor = req.user?.name || getSettings().profile?.name || 'Analista N1';

    const execution = await runWorkflow(wf, {
      triggerSource: 'portal',
      triggerPayload: {
        ...fieldsPayload,
        _portal: {
          requestedBy: actor,
          requestedAt: new Date().toISOString(),
        },
      },
      dryRun,
    });

    appendAuditLog({
      actor,
      action: dryRun ? 'portal.dry_run' : 'portal.execute',
      category: 'execution',
      target: wf.name,
      details: `Runbook disparado via Portal N1 (${execution.status}) em ${execution.durationMs}ms.`,
      severity: execution.status === 'error' ? 'warning' : 'info',
    });

    res.json(execution);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ==================== MAINTENANCE WINDOWS ====================
app.get('/api/maintenance-windows', (_req, res) => {
  res.json({
    activeNow: getActiveMaintenanceWindow(),
    windows: listMaintenanceWindows(),
  });
});

app.post('/api/maintenance-windows', (req, res) => {
  const saved = saveMaintenanceWindow(req.body || {});
  appendAuditLog({
    actor: req.user?.name,
    action: 'maintenance.save',
    category: 'system',
    target: saved.name,
    details: `Janela ${saved.startTime}–${saved.endTime} (${saved.mode}) ${saved.active ? 'ativada' : 'salva inativa'}.`,
  });
  res.status(201).json(saved);
});

app.delete('/api/maintenance-windows/:id', (req, res) => {
  const ok = deleteMaintenanceWindow(req.params.id);
  if (!ok) return res.status(404).json({ error: 'Janela não encontrada.' });
  appendAuditLog({
    actor: req.user?.name,
    action: 'maintenance.delete',
    category: 'system',
    target: req.params.id,
    details: 'Janela de manutenção removida.',
    severity: 'warning',
  });
  res.json({ ok: true });
});

// ==================== ALERT DEDUP / ANTI-FLOOD ====================
app.get('/api/dedup', (_req, res) => {
  res.json(listDedupEntries());
});

app.delete('/api/dedup/:key', (req, res) => {
  const ok = deleteDedupEntry(decodeURIComponent(req.params.key));
  res.json({ ok });
});

app.delete('/api/dedup', (_req, res) => {
  const removed = clearDedupEntries();
  res.json({ ok: true, removed });
});

// ==================== GLPI TICKETS (KANBAN + TIMELINE) ====================
app.get('/api/glpi-tickets', (req, res) => {
  const status = req.query.status ? String(req.query.status) : null;
  res.json(listGlpiTickets(status));
});

app.post('/api/glpi-tickets', (req, res) => {
  try {
    const actor = req.user?.name || getSettings().profile?.name || 'Administrador de TI';
    const saved = saveGlpiTicket({ ...(req.body || {}), actor });
    appendAuditLog({
      actor,
      action: req.body?.id ? 'glpi.update' : 'glpi.create',
      category: 'workflow',
      target: `${saved.ticketNumber} — ${saved.title}`,
      details: `Chamado GLPI (${saved.priority}, ${saved.status}) salvo no Kanban.`,
    });
    res.status(201).json(saved);
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

app.patch('/api/glpi-tickets/:id/status', (req, res) => {
  try {
    const actor = req.user?.name || getSettings().profile?.name || 'Administrador de TI';
    const updated = moveGlpiTicket(req.params.id, {
      status: req.body?.status,
      note: req.body?.note,
      actor,
    });
    if (!updated) return res.status(404).json({ error: 'Chamado GLPI não encontrado.' });
    appendAuditLog({
      actor,
      action: 'glpi.move',
      category: 'workflow',
      target: `${updated.ticketNumber} — ${updated.title}`,
      details: `Status alterado para "${updated.status}".`,
    });
    res.json(updated);
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

app.post('/api/glpi-tickets/:id/comments', (req, res) => {
  try {
    const actor = req.user?.name || getSettings().profile?.name || 'Administrador de TI';
    const updated = addGlpiTicketComment(req.params.id, {
      message: req.body?.message,
      actor,
    });
    if (!updated) return res.status(404).json({ error: 'Chamado GLPI não encontrado.' });
    res.json(updated);
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

app.delete('/api/glpi-tickets/:id', (req, res) => {
  const existing = getGlpiTicket(req.params.id);
  const ok = deleteGlpiTicket(req.params.id);
  if (!ok) return res.status(404).json({ error: 'Chamado GLPI não encontrado.' });
  appendAuditLog({
    actor: req.user?.name,
    action: 'glpi.delete',
    category: 'workflow',
    target: existing ? `${existing.ticketNumber} — ${existing.title}` : req.params.id,
    details: 'Chamado removido do quadro Kanban GLPI.',
    severity: 'warning',
  });
  res.json({ ok: true });
});

// ==================== APPROVALS (HUMAN-IN-THE-LOOP) ====================
app.get('/api/approvals', (req, res) => {
  const status = req.query.status ? String(req.query.status) : null;
  res.json(listApprovals(status));
});

app.post('/api/approvals', (req, res) => {
  const created = createApproval(req.body || {});
  appendAuditLog({
    actor: created.requestedBy,
    action: 'approval.create',
    category: 'approval',
    target: created.title,
    details: `Solicitação de aprovação (${created.priority}) criada.`,
    severity: created.priority === 'critica' ? 'warning' : 'info',
  });
  res.status(201).json(created);
});

app.post('/api/approvals/:id/decide', async (req, res) => {
  const { decision, note, decidedBy } = req.body || {};
  if (!['approved', 'rejected'].includes(decision)) {
    return res.status(400).json({ error: 'Decisão inválida. Use "approved" ou "rejected".' });
  }
  const actor = decidedBy || req.user?.name || getSettings().profile?.name || 'Administrador de TI';
  const updated = decideApproval(req.params.id, { decision, note, decidedBy: actor });
  if (!updated) return res.status(404).json({ error: 'Solicitação não encontrada.' });
  appendAuditLog({
    actor: updated.decidedBy,
    action: decision === 'approved' ? 'approval.approve' : 'approval.reject',
    category: 'approval',
    target: updated.title,
    details:
      decision === 'approved'
        ? `Ação aprovada${updated.decisionNote ? `: ${updated.decisionNote}` : '.'}`
        : `Ação recusada${updated.decisionNote ? `: ${updated.decisionNote}` : '.'}`,
    severity: decision === 'rejected' ? 'warning' : 'info',
  });

  let resumedExecution = null;
  try {
    resumedExecution = await resumeWorkflowFromApproval(updated, decision, updated.decidedBy, updated.decisionNote);
  } catch (err) {
    appendAuditLog({
      actor: updated.decidedBy,
      action: 'approval.resume_error',
      category: 'execution',
      target: updated.workflowName || updated.title,
      details: `Erro ao retomar fluxo após decisão: ${err.message}`,
      severity: 'warning',
    });
  }

  res.json({ ...updated, resumedExecution });
});

app.delete('/api/approvals/:id', (req, res) => {
  const ok = deleteApproval(req.params.id);
  if (!ok) return res.status(404).json({ error: 'Solicitação não encontrada.' });
  appendAuditLog({
    action: 'approval.delete',
    category: 'approval',
    target: req.params.id,
    details: 'Registro de aprovação removido.',
    severity: 'warning',
  });
  res.json({ ok: true });
});

// ==================== AUDIT LOGS ====================
app.get('/api/audit', (req, res) => {
  const limit = Math.min(Number(req.query.limit) || 200, 500);
  const category = req.query.category ? String(req.query.category) : null;
  res.json(listAuditLogs(limit, category));
});

app.get('/api/audit/export', (req, res) => {
  const format = String(req.query.format || 'csv').toLowerCase();
  const category = req.query.category ? String(req.query.category) : null;
  const logs = listAuditLogs(1000, category);

  if (format === 'json') {
    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename="autoti-audit-${new Date().toISOString().slice(0, 10)}.json"`);
    return res.send(JSON.stringify(logs, null, 2));
  }

  const esc = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`;
  const header = ['timestamp', 'actor', 'category', 'action', 'severity', 'target', 'details'].join(',');
  const rows = logs.map((l) =>
    [l.timestamp, l.actor, l.category, l.action, l.severity, l.target, l.details].map(esc).join(',')
  );
  res.setHeader('Content-Type', 'text/csv; charset=utf-8');
  res.setHeader('Content-Disposition', `attachment; filename="autoti-audit-${new Date().toISOString().slice(0, 10)}.csv"`);
  res.send(`\uFEFF${header}\n${rows.join('\n')}`);
});

app.delete('/api/audit', (_req, res) => {
  const removed = clearAuditLogs();
  appendAuditLog({
    action: 'audit.clear',
    category: 'system',
    target: 'Logs de Auditoria',
    details: `Histórico limpo (${removed} registros removidos).`,
    severity: 'critical',
  });
  res.json({ ok: true, removed });
});

// ==================== PROFILE & SYSTEM CONTROL ====================
app.get('/api/settings', (_req, res) => {
  res.json(getSettings());
});

app.put('/api/settings', (req, res) => {
  const saved = saveSettings(req.body || {});
  const jobs = syncScheduler();
  appendAuditLog({
    action: 'settings.update',
    category: 'system',
    target: 'Configurações & Aparência',
    details: `Preferências atualizadas (modo ${saved.appearance?.mode || 'light'}).`,
  });
  res.json({ ...saved, scheduledJobs: jobs });
});

app.post('/api/account/password', (req, res) => {
  try {
    const { currentPassword, newPassword } = req.body || {};
    const saved = changeAccountPassword({ currentPassword, newPassword, userId: req.user?.id || null });
    appendAuditLog({
      actor: req.user?.name,
      action: 'account.password_change',
      category: 'system',
      target: req.user?.username || saved.profile?.username || 'Administrador',
      details: 'Senha da conta administrativa atualizada com sucesso.',
      severity: 'warning',
    });
    res.json({ ok: true, settings: saved });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

// ==================== PUBLIC API KEYS ====================
app.get('/api/api-keys', (_req, res) => {
  res.json(listApiKeys());
});

app.post('/api/api-keys', (req, res) => {
  try {
    const created = createApiKey(req.body || {});
    appendAuditLog({
      action: 'apikey.create',
      category: 'system',
      target: created.record.name,
      details: `Chave de API criada (escopo: ${created.record.scope}, validade: ${created.record.expiresAt || 'sem expiração'}).`,
      severity: 'warning',
    });
    res.status(201).json(created);
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

app.post('/api/api-keys/verify', (req, res) => {
  const token = req.headers['x-api-key'] || req.body?.token || '';
  const result = verifyApiKey(String(token));
  res.status(result.valid ? 200 : 401).json(result);
});

app.delete('/api/api-keys/:id', (req, res) => {
  const ok = deleteApiKey(req.params.id);
  if (!ok) return res.status(404).json({ error: 'Chave de API não encontrada.' });
  appendAuditLog({
    action: 'apikey.revoke',
    category: 'system',
    target: req.params.id,
    details: 'Chave de API revogada permanentemente.',
    severity: 'warning',
  });
  res.json({ ok: true });
});

// ==================== DISCOVERED WEBHOOKS / FORMS / CRONS ====================
app.get('/api/endpoints', (_req, res) => {
  const baseUrl = String(getSettings().system?.baseUrl || `http://localhost:${PORT}`).replace(/\/+$/, '');
  const workflows = listWorkflows();
  const items = [];

  for (const wf of workflows) {
    for (const node of wf.nodes || []) {
      const nodeType = node.data?.nodeType || node.type;
      const cfg = node.data?.config || {};
      if (nodeType === 'webhook_trigger') {
        const slug = String(cfg.path || 'default').replace(/^\/+/, '');
        items.push({
          id: `${wf.id}:${node.id}`,
          kind: 'webhook',
          method: String(cfg.method || 'POST').toUpperCase(),
          path: `/webhook/${slug}`,
          url: `${baseUrl}/webhook/${slug}`,
          workflowId: wf.id,
          workflowName: wf.name,
          nodeLabel: node.data?.label || 'Webhook HTTP',
          active: Boolean(wf.active),
        });
      } else if (nodeType === 'form_trigger') {
        const slug = String(cfg.slug || 'abrir-incidente').replace(/^\/+/, '');
        items.push({
          id: `${wf.id}:${node.id}`,
          kind: 'form',
          method: 'GET/POST',
          path: `/form/${slug}`,
          url: `${baseUrl}/form/${slug}`,
          workflowId: wf.id,
          workflowName: wf.name,
          nodeLabel: node.data?.label || 'Formulário Web',
          active: Boolean(wf.active),
        });
      } else if (nodeType === 'cron_trigger') {
        items.push({
          id: `${wf.id}:${node.id}`,
          kind: 'cron',
          method: 'CRON',
          path: String(cfg.expression || '*/5 * * * *'),
          url: String(cfg.timezone || 'America/Sao_Paulo'),
          workflowId: wf.id,
          workflowName: wf.name,
          nodeLabel: node.data?.label || 'Agendamento Cron',
          active: Boolean(wf.active),
        });
      }
    }
  }

  res.json(items);
});

app.get('/api/system/status', (_req, res) => {
  const workflows = listWorkflows();
  const executions = listExecutions(null, 200);
  const credentials = listCredentials(true);
  const variables = listVariables(true);
  const assets = listAssets();
  const approvals = listApprovals();
  const auditLogs = listAuditLogs(500);
  const settings = getSettings();
  const mem = process.memoryUsage();
  const nowMs = Date.now();
  const expiringAssets = assets.filter((a) => {
    if (!a.expiresAt) return false;
    const diffDays = Math.ceil((new Date(`${a.expiresAt}T23:59:59`).getTime() - nowMs) / 86400000);
    return diffDays <= 30;
  }).length;
  res.json({
    hostname: os.hostname(),
    platform: `${os.platform()} (${os.arch()})`,
    osRelease: os.release(),
    nodeVersion: process.version,
    uptimeSeconds: Math.round(process.uptime()),
    memoryRssMb: Math.round(mem.rss / 1024 / 1024),
    totalMemMb: Math.round(os.totalmem() / 1024 / 1024),
    freeMemMb: Math.round(os.freemem() / 1024 / 1024),
    dataDir: DATA_DIR,
    storageEngine: 'sqlite-wal',
    encryption: 'aes-256-gcm',
    queue: getQueueStats(),
    schedulerEnabled: settings.system.schedulerEnabled,
    scheduledJobs: getScheduledSummary(),
    counts: {
      workflows: workflows.length,
      activeWorkflows: workflows.filter((w) => w.active).length,
      executions: executions.length,
      credentials: credentials.length,
      variables: variables.length,
      assets: assets.length,
      expiringAssets,
      pendingApprovals: approvals.filter((a) => a.status === 'pending').length,
      auditLogs: auditLogs.length,
    },
    timestamp: new Date().toISOString(),
  });
});

app.post('/api/system/sync-scheduler', (_req, res) => {
  const count = syncScheduler();
  res.json({ ok: true, scheduledJobs: count });
});

app.post('/api/system/pause-all', (_req, res) => {
  const paused = pauseAllWorkflows();
  syncScheduler();
  appendAuditLog({
    action: 'system.pause_all',
    category: 'system',
    target: 'Todos os Fluxos',
    details: `${paused} fluxo(s) ativo(s) pausado(s) em lote.`,
    severity: 'critical',
  });
  res.json({ ok: true, paused });
});

app.get('/api/system/backup', (_req, res) => {
  appendAuditLog({
    action: 'system.backup',
    category: 'system',
    target: 'Backup Completo (.json)',
    details: 'Exportação completa de projetos, credenciais, variáveis e ativos.',
  });
  res.json(exportBackup());
});

app.post('/api/system/restore', (req, res) => {
  try {
    const result = restoreBackup(req.body);
    syncScheduler();
    appendAuditLog({
      action: 'system.restore',
      category: 'system',
      target: 'Restauração de Backup',
      details: `Importados ${result.restoredWorkflows} fluxo(s), ${result.restoredCredentials} credencial(is), ${result.restoredVariables || 0} variável(is).`,
      severity: 'warning',
    });
    res.json({ ok: true, ...result });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

// ==================== PRODUCTION STATIC FRONTEND ====================
const frontendDist = path.resolve(__dirname, '../../frontend/dist');
if (fs.existsSync(frontendDist)) {
  app.use(express.static(frontendDist));
  app.get('*', (req, res, next) => {
    if (req.path.startsWith('/api') || req.path.startsWith('/webhook')) return next();
    res.sendFile(path.join(frontendDist, 'index.html'));
  });
}

app.use(errorHandler);

const server = app.listen(PORT, '0.0.0.0', () => {
  console.log(`🚀 autoTI Backend rodando em http://localhost:${PORT} (SQLite WAL + AES-256-GCM | ${scheduledCount} cron job(s) ativos)`);
});

function gracefulShutdown(signal) {
  console.log(`\n[autoTI] Recebido ${signal}. Encerrando com segurança...`);
  cancelAllExecutions();
  server.close(() => {
    closeStorage();
    process.exit(0);
  });
  setTimeout(() => {
    closeStorage();
    process.exit(0);
  }, 5000).unref();
}

process.on('SIGINT', () => gracefulShutdown('SIGINT'));
process.on('SIGTERM', () => gracefulShutdown('SIGTERM'));
