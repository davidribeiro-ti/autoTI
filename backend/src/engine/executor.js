import crypto from 'node:crypto';
import { executeNode } from '../nodes/registry.js';
import {
  saveExecution,
  getExecution,
  getWorkflow,
  getSettings,
  getVariablesMap,
  getAssetsMap,
  createApproval,
  getActiveMaintenanceWindow,
  checkAndRecordDedup,
  appendAuditLog,
} from '../storage.js';
import { resolveValue } from './template.js';
import { enqueueExecution, executionEvents } from './queue.js';

const TRIGGER_TYPES = new Set([
  'manual_trigger',
  'webhook_trigger',
  'cron_trigger',
  'form_trigger',
  'imap_trigger',
]);

const AUTO_TRIGGER_SOURCES = new Set(['cron', 'webhook', 'imap']);

const ALERT_NODE_TYPES = new Set([
  'send_email',
  'telegram_send',
  'telegram_send_file',
  'whatsapp_message',
  'whatsapp_group_alert',
  'teams_webhook',
  'slack_webhook',
  'discord_webhook',
  'sms_twilio',
]);

const DESTRUCTIVE_OR_MUTATING_TYPES = new Set([
  'ssh_command',
  'powershell_script',
  'shell_command',
  'ad_manage_user',
  'ad_manage_group',
  'm365_manage_user',
  'm365_license',
  'glpi_ticket',
  'jira_issue',
  'servicenow_incident',
  'firewall_rule',
  'cloudflare_dns',
  'cloudflare_purge_cache',
  'proxmox_vm_action',
  'docker_action',
  'kubernetes_action',
  'github_issue',
  'backup_verify',
  ...ALERT_NODE_TYPES,
]);

function isMutatingNode(node, resolvedConfig) {
  const type = node.data?.nodeType || node.type;
  if (DESTRUCTIVE_OR_MUTATING_TYPES.has(type)) return true;
  if (type === 'http_request') {
    const method = String(resolvedConfig?.method || node.data?.config?.method || 'GET').toUpperCase();
    return method !== 'GET' && method !== 'HEAD';
  }
  return false;
}

function maskSensitiveConfig(obj) {
  if (!obj || typeof obj !== 'object') return obj;
  if (Array.isArray(obj)) return obj.map(maskSensitiveConfig);
  const out = {};
  for (const [k, v] of Object.entries(obj)) {
    if (/pass|secret|token|key|auth/i.test(k) && v) {
      out[k] = '••••••••';
    } else if (v && typeof v === 'object') {
      out[k] = maskSensitiveConfig(v);
    } else {
      out[k] = v;
    }
  }
  return out;
}

function sleep(ms, signal) {
  return new Promise((resolve, reject) => {
    if (signal?.aborted) return reject(new Error('Execução cancelada.'));
    const timer = setTimeout(() => {
      signal?.removeEventListener?.('abort', onAbort);
      resolve();
    }, ms);
    const onAbort = () => {
      clearTimeout(timer);
      reject(new Error('Execução cancelada.'));
    };
    signal?.addEventListener?.('abort', onAbort, { once: true });
  });
}

function withTimeout(promise, timeoutMs, signal) {
  if (!timeoutMs || timeoutMs <= 0) return promise;
  return new Promise((resolve, reject) => {
    if (signal?.aborted) {
      return reject(new Error('Execução cancelada.'));
    }
    const timer = setTimeout(() => {
      signal?.removeEventListener?.('abort', onAbort);
      reject(new Error(`Timeout do nó excedido (${timeoutMs}ms).`));
    }, timeoutMs);
    const onAbort = () => {
      clearTimeout(timer);
      reject(new Error('Execução cancelada pelo operador.'));
    };
    signal?.addEventListener?.('abort', onAbort, { once: true });

    Promise.resolve(promise).then(
      (val) => {
        clearTimeout(timer);
        signal?.removeEventListener?.('abort', onAbort);
        resolve(val);
      },
      (err) => {
        clearTimeout(timer);
        signal?.removeEventListener?.('abort', onAbort);
        reject(err);
      }
    );
  });
}

async function executeNodeWithResilience(node, input, ctx, systemSettings, signal) {
  if (node.data?.pinEnabled && node.data?.pinnedOutput !== undefined && node.data?.pinnedOutput !== null) {
    return {
      output: node.data.pinnedOutput,
      logs: ['Saída fixada (Pin Data) utilizada sem executar chamada externa.'],
      attempts: 1,
    };
  }

  const retryEnabled = Boolean(node.data?.retryOnFail || node.data?.config?.retryOnFail);
  const maxRetries = retryEnabled
    ? Math.min(Math.max(Number(node.data?.maxRetries ?? node.data?.config?.maxRetries ?? 2), 0), 5)
    : 0;
  const baseDelayMs = Math.min(
    Math.max(Number(node.data?.retryDelayMs ?? node.data?.config?.retryDelayMs ?? 1000), 100),
    15000
  );
  const nodeTimeoutMs = Number(
    node.data?.timeoutMs ?? node.data?.config?.timeoutMs ?? systemSettings?.defaultTimeoutMs ?? 30000
  );

  let lastError = null;
  const retryLogs = [];

  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    if (signal?.aborted) {
      throw new Error('Execução cancelada pelo operador.');
    }
    try {
      const res = await withTimeout(executeNode(node, input, ctx), nodeTimeoutMs, signal);
      return {
        ...res,
        logs: [...retryLogs, ...(res.logs || [])],
        attempts: attempt + 1,
      };
    } catch (err) {
      lastError = err;
      if (attempt < maxRetries && !signal?.aborted) {
        const waitMs = baseDelayMs * Math.pow(2, attempt);
        retryLogs.push(
          `Tentativa ${attempt + 1} falhou (${err.message}). Aguardando ${waitMs}ms para nova tentativa...`
        );
        await sleep(waitMs, signal);
      }
    }
  }

  const finalErr = lastError || new Error('Falha desconhecida ao executar nó.');
  finalErr.retryLogs = retryLogs;
  throw finalErr;
}

async function runExecutionLoop({
  workflow,
  executionId,
  triggerSource,
  triggerPayload,
  depth,
  dryRun,
  startedAt,
  startMs,
  nodes,
  edges,
  nodeMap,
  queue,
  nodeResults,
  nodeOutputsByName,
  steps,
  signal,
  activeWindow,
}) {
  const systemSettings = getSettings().system || {};
  const MAX_STEPS = Math.min(Math.max(Number(systemSettings.maxStepsPerRun) || 100, 10), 500);
  let stepCount = steps.length;
  let overallStatus = 'success';
  let overallError = null;

  while (queue.length > 0 && stepCount < MAX_STEPS) {
    if (signal?.aborted) {
      overallStatus = 'error';
      overallError = 'Execução cancelada pelo operador.';
      break;
    }

    const current = queue.shift();
    const node = nodeMap.get(current.nodeId);
    if (!node) continue;

    stepCount++;
    const nodeStart = Date.now();
    const nodeLabel = node.data?.label || node.id;
    const nodeType = node.data?.nodeType || node.type;

    const ctx = {
      input: current.input,
      nodes: { ...nodeOutputsByName },
      trigger: triggerPayload ?? {},
      triggerSource,
      triggerPayload,
      workflowId: workflow.id,
      workflowName: workflow.name,
      executionId,
      depth,
      dryRun,
      vars: getVariablesMap(),
      assets: getAssetsMap(),
      env: process.env,
    };

    const resolvedConfig = resolveValue(node.data?.config || {}, ctx);

    // 1. Human Approval Gate (Change Control)
    if (nodeType === 'human_approval') {
      if (dryRun) {
        const stepRecord = {
          nodeId: node.id,
          label: nodeLabel,
          nodeType,
          status: 'success',
          durationMs: Date.now() - nodeStart,
          input: current.input,
          output: {
            dryRun: true,
            simulated: true,
            wouldRequestApproval: {
              title: resolvedConfig.title || `Aprovação: ${workflow.name}`,
              category: resolvedConfig.category || 'mudanca',
              priority: resolvedConfig.priority || 'alta',
            },
          },
          branch: 'true',
          logs: ['[DRY-RUN] Porta de aprovação humana simulada — seguindo ramo Aprovado sem criar pendência.'],
          error: null,
          executedAt: new Date().toISOString(),
        };
        nodeResults[node.id] = stepRecord;
        nodeOutputsByName[node.id] = stepRecord.output;
        nodeOutputsByName[nodeLabel] = stepRecord.output;
        steps.push(stepRecord);
        const outgoing = edges.filter(
          (e) => e.source === node.id && e.sourceHandle !== 'error' && (e.sourceHandle || 'true') === 'true'
        );
        for (const edge of outgoing) queue.push({ nodeId: edge.target, input: stepRecord.output });
        continue;
      }

      const approval = createApproval({
        title: resolvedConfig.title || `Aprovação: ${workflow.name}`,
        description:
          resolvedConfig.description ||
          `Execução ${executionId} pausada no bloco "${nodeLabel}" aguardando liberação de TI.`,
        category: resolvedConfig.category || 'mudanca',
        priority: resolvedConfig.priority || 'alta',
        requestedBy: `Fluxo: ${workflow.name}`,
        workflowId: workflow.id,
        workflowName: workflow.name,
        executionId,
        nodeId: node.id,
        payload: {
          input: current.input,
          _resume: {
            nodeId: node.id,
            nodeOutputsByName: { ...nodeOutputsByName },
            pendingQueue: queue.slice(),
            triggerSource,
            triggerPayload,
          },
        },
      });

      const stepRecord = {
        nodeId: node.id,
        label: nodeLabel,
        nodeType,
        status: 'waiting_approval',
        durationMs: Date.now() - nodeStart,
        input: current.input,
        output: {
          approvalId: approval.id,
          status: 'pending',
          title: approval.title,
          priority: approval.priority,
        },
        branch: null,
        logs: [
          `Execução pausada aguardando aprovação humana (${approval.id}).`,
          'Acesse Operações → Aprovações para liberar ou recusar a continuação do fluxo.',
        ],
        error: null,
        executedAt: new Date().toISOString(),
      };

      nodeResults[node.id] = stepRecord;
      steps.push(stepRecord);
      overallStatus = 'waiting_approval';

      appendAuditLog({
        actor: `Fluxo: ${workflow.name}`,
        action: 'approval.requested',
        category: 'approval',
        target: approval.title,
        details: `Execução ${executionId} pausada no bloco "${nodeLabel}" aguardando decisão.`,
        severity: approval.priority === 'critica' ? 'warning' : 'info',
      });

      executionEvents.emit('execution:step', { executionId, workflowId: workflow.id, step: stepRecord });
      executionEvents.emit('approval:created', { approval });
      break;
    }

    // 2. Maintenance Window Guard (for automatic triggers)
    if (activeWindow && !dryRun) {
      if (
        (activeWindow.mode === 'block_destructive' && isMutatingNode(node, resolvedConfig)) ||
        (activeWindow.mode === 'silence_alerts' && ALERT_NODE_TYPES.has(nodeType))
      ) {
        const reason =
          activeWindow.mode === 'silence_alerts'
            ? `[MANUTENÇÃO] Alerta silenciado pela janela "${activeWindow.name}" (${activeWindow.startTime}–${activeWindow.endTime}).`
            : `[MANUTENÇÃO] Ação destrutiva bloqueada pela janela "${activeWindow.name}" (${activeWindow.startTime}–${activeWindow.endTime}).`;
        const stepRecord = {
          nodeId: node.id,
          label: nodeLabel,
          nodeType,
          status: 'skipped',
          durationMs: Date.now() - nodeStart,
          input: current.input,
          output: {
            skippedByMaintenance: true,
            windowId: activeWindow.id,
            windowName: activeWindow.name,
            mode: activeWindow.mode,
          },
          branch: null,
          logs: [reason],
          error: null,
          executedAt: new Date().toISOString(),
        };
        nodeResults[node.id] = stepRecord;
        nodeOutputsByName[node.id] = stepRecord.output;
        nodeOutputsByName[nodeLabel] = stepRecord.output;
        steps.push(stepRecord);
        executionEvents.emit('execution:step', { executionId, workflowId: workflow.id, step: stepRecord });
        const outgoing = edges.filter((e) => e.source === node.id && e.sourceHandle !== 'error');
        for (const edge of outgoing) queue.push({ nodeId: edge.target, input: stepRecord.output });
        continue;
      }
    }

    // 3. Dry-Run Safe Interception for Mutating / Side-Effect Nodes
    if (dryRun && isMutatingNode(node, resolvedConfig)) {
      const safePreview = maskSensitiveConfig(resolvedConfig);
      const stepRecord = {
        nodeId: node.id,
        label: nodeLabel,
        nodeType,
        status: 'success',
        durationMs: Date.now() - nodeStart,
        input: current.input,
        output: {
          dryRun: true,
          simulated: true,
          interceptedNodeType: nodeType,
          wouldExecute: safePreview,
        },
        branch: null,
        logs: [
          `[DRY-RUN] Ação "${nodeLabel}" (${nodeType}) interceptada com segurança — nenhuma alteração real foi aplicada.`,
        ],
        error: null,
        executedAt: new Date().toISOString(),
      };
      nodeResults[node.id] = stepRecord;
      nodeOutputsByName[node.id] = stepRecord.output;
      nodeOutputsByName[nodeLabel] = stepRecord.output;
      steps.push(stepRecord);
      executionEvents.emit('execution:step', { executionId, workflowId: workflow.id, step: stepRecord });
      const outgoing = edges.filter((e) => e.source === node.id && e.sourceHandle !== 'error');
      for (const edge of outgoing) queue.push({ nodeId: edge.target, input: stepRecord.output });
      continue;
    }

    // 4. Normal Node Execution
    try {
      const res = await executeNodeWithResilience(node, current.input, ctx, systemSettings, signal);
      const durationMs = Date.now() - nodeStart;
      const stepRecord = {
        nodeId: node.id,
        label: nodeLabel,
        nodeType,
        status: 'success',
        durationMs,
        input: current.input,
        output: res.output,
        branch: res.branch || null,
        logs: res.logs || [],
        error: null,
        executedAt: new Date().toISOString(),
      };

      nodeResults[node.id] = stepRecord;
      nodeOutputsByName[node.id] = res.output;
      nodeOutputsByName[nodeLabel] = res.output;
      steps.push(stepRecord);

      executionEvents.emit('execution:step', {
        executionId,
        workflowId: workflow.id,
        step: stepRecord,
      });

      const outgoing = edges.filter((e) => {
        if (e.source !== node.id) return false;
        if (e.sourceHandle === 'error') return false;
        if (res.branch) {
          const handle = e.sourceHandle || 'true';
          return handle === res.branch;
        }
        return true;
      });

      for (const edge of outgoing) {
        queue.push({
          nodeId: edge.target,
          input: res.output,
        });
      }
    } catch (err) {
      const durationMs = Date.now() - nodeStart;
      const continueOnFail = Boolean(node.data?.continueOnFail || node.data?.config?.continueOnFail);
      const errorEdges = edges.filter((e) => e.source === node.id && e.sourceHandle === 'error');
      const retryLogs = Array.isArray(err.retryLogs) ? err.retryLogs : [];

      const errorPayload = {
        error: true,
        message: err.message,
        nodeId: node.id,
        nodeLabel,
        nodeType,
        input: current.input,
        failedAt: new Date().toISOString(),
      };

      const stepRecord = {
        nodeId: node.id,
        label: nodeLabel,
        nodeType,
        status: 'error',
        durationMs,
        input: current.input,
        output: continueOnFail || errorEdges.length > 0 ? errorPayload : null,
        branch: errorEdges.length > 0 ? 'error' : null,
        logs: [...retryLogs, `ERRO: ${err.message}`],
        error: err.message,
        executedAt: new Date().toISOString(),
      };
      nodeResults[node.id] = stepRecord;
      nodeOutputsByName[node.id] = stepRecord.output;
      nodeOutputsByName[nodeLabel] = stepRecord.output;
      steps.push(stepRecord);

      executionEvents.emit('execution:step', {
        executionId,
        workflowId: workflow.id,
        step: stepRecord,
      });

      if (errorEdges.length > 0) {
        for (const edge of errorEdges) {
          queue.push({ nodeId: edge.target, input: errorPayload });
        }
      } else if (continueOnFail) {
        const nextEdges = edges.filter((e) => e.source === node.id && e.sourceHandle !== 'error');
        for (const edge of nextEdges) {
          queue.push({ nodeId: edge.target, input: errorPayload });
        }
      } else {
        overallStatus = 'error';
        overallError = `Erro no nó "${nodeLabel}": ${err.message}`;
      }
    }
  }

  if (stepCount >= MAX_STEPS) {
    overallStatus = 'error';
    overallError = `Limite de ${MAX_STEPS} passos excedido (possível loop infinito).`;
  }

  const execution = {
    id: executionId,
    workflowId: workflow.id,
    workflowName: workflow.name,
    triggerSource,
    status: overallStatus,
    error: overallError,
    dryRun: Boolean(dryRun),
    startedAt,
    finishedAt: new Date().toISOString(),
    durationMs: Date.now() - startMs,
    steps,
    nodeResults,
  };

  saveExecution(execution);
  executionEvents.emit('execution:finish', {
    executionId: execution.id,
    workflowId: execution.workflowId,
    status: execution.status,
    durationMs: execution.durationMs,
    dryRun: execution.dryRun,
  });

  return execution;
}

export async function runWorkflow(workflow, options = {}) {
  const {
    triggerSource = 'manual',
    triggerNodeId = null,
    triggerPayload = null,
    depth = 0,
    dryRun = false,
  } = options;

  const executionId = `exec_${Date.now()}_${crypto.randomBytes(3).toString('hex')}`;
  const isAutoTrigger = AUTO_TRIGGER_SOURCES.has(triggerSource);

  // Check Maintenance Window (block_all) for automatic triggers
  const activeWindow = isAutoTrigger && !dryRun ? getActiveMaintenanceWindow() : null;
  if (activeWindow && activeWindow.mode === 'block_all') {
    const nowIso = new Date().toISOString();
    const execution = {
      id: executionId,
      workflowId: workflow.id,
      workflowName: workflow.name,
      triggerSource,
      status: 'suppressed',
      error: null,
      dryRun: false,
      startedAt: nowIso,
      finishedAt: nowIso,
      durationMs: 0,
      steps: [
        {
          nodeId: 'maintenance_guard',
          label: `Janela: ${activeWindow.name}`,
          nodeType: 'maintenance_guard',
          status: 'skipped',
          durationMs: 0,
          input: triggerPayload ?? {},
          output: { suppressed: true, reason: 'maintenance_window', window: activeWindow },
          branch: null,
          logs: [
            `Execução automática bloqueada pela janela de manutenção "${activeWindow.name}" (${activeWindow.startTime}–${activeWindow.endTime}).`,
          ],
          error: null,
          executedAt: nowIso,
        },
      ],
      nodeResults: {},
    };
    saveExecution(execution);
    return execution;
  }

  // Check Anti-Flood Deduplication / Cooldown for automatic triggers
  const wfSettings = workflow.settings || {};
  if (isAutoTrigger && !dryRun && wfSettings.dedupEnabled) {
    const dedupCtx = {
      trigger: triggerPayload ?? {},
      input: triggerPayload ?? {},
      workflowId: workflow.id,
      workflowName: workflow.name,
      vars: getVariablesMap(),
      assets: getAssetsMap(),
    };
    const rawKey = resolveValue(wfSettings.dedupKeyTemplate || '{{ $workflow.id }}', dedupCtx);
    const dedupKey = `${workflow.id}:${typeof rawKey === 'object' ? JSON.stringify(rawKey) : String(rawKey)}`;
    const dedupCheck = checkAndRecordDedup(dedupKey, workflow, wfSettings.cooldownMinutes || 15);
    if (dedupCheck.suppressed) {
      const nowIso = new Date().toISOString();
      const execution = {
        id: executionId,
        workflowId: workflow.id,
        workflowName: workflow.name,
        triggerSource,
        status: 'suppressed',
        error: null,
        dryRun: false,
        startedAt: nowIso,
        finishedAt: nowIso,
        durationMs: 0,
        steps: [
          {
            nodeId: 'antiflood_guard',
            label: 'Anti-Flood (Cooldown)',
            nodeType: 'antiflood_guard',
            status: 'skipped',
            durationMs: 0,
            input: triggerPayload ?? {},
            output: dedupCheck,
            branch: null,
            logs: [
              `Anti-Flood ativo para a chave "${dedupKey}". Execução suprimida (#${dedupCheck.suppressedCount} agrupada) até ${dedupCheck.expiresAt}.`,
            ],
            error: null,
            executedAt: nowIso,
          },
        ],
        nodeResults: {},
      };
      saveExecution(execution);
      return execution;
    }
  }

  return enqueueExecution(
    {
      executionId,
      workflowId: workflow.id,
      workflowName: workflow.name,
      depth,
    },
    async (signal) => {
      const startedAt = new Date().toISOString();
      const startMs = Date.now();

      executionEvents.emit('execution:start', {
        executionId,
        workflowId: workflow.id,
        workflowName: workflow.name,
        triggerSource,
        dryRun: Boolean(dryRun),
        startedAt,
      });

      const nodes = (Array.isArray(workflow.nodes) ? workflow.nodes : []).filter(
        (n) => n.type !== 'stickyNote' && n.data?.nodeType !== 'sticky_note'
      );
      const edges = Array.isArray(workflow.edges) ? workflow.edges : [];
      const nodeMap = new Map(nodes.map((n) => [n.id, n]));

      let startNodes = [];
      if (triggerNodeId && nodeMap.has(triggerNodeId)) {
        startNodes = [nodeMap.get(triggerNodeId)];
      } else {
        startNodes = nodes.filter((n) => TRIGGER_TYPES.has(n.data?.nodeType || n.type));
        if (startNodes.length === 0) {
          const incoming = new Set(edges.map((e) => e.target));
          startNodes = nodes.filter((n) => !incoming.has(n.id));
        }
      }

      const queue = startNodes.map((n) => ({
        nodeId: n.id,
        input: triggerPayload ?? {},
      }));

      return runExecutionLoop({
        workflow,
        executionId,
        triggerSource,
        triggerPayload,
        depth,
        dryRun: Boolean(dryRun),
        startedAt,
        startMs,
        nodes,
        edges,
        nodeMap,
        queue,
        nodeResults: {},
        nodeOutputsByName: {},
        steps: [],
        signal,
        activeWindow,
      });
    }
  );
}

export async function resumeWorkflowFromApproval(approval, decision, decidedBy, note = '') {
  if (!approval?.workflowId || !approval?.executionId || !approval?.nodeId) {
    return null;
  }
  const workflow = getWorkflow(approval.workflowId);
  const execution = getExecution(approval.executionId);
  if (!workflow || !execution) return null;

  const resumeData = approval.payload?._resume || {};
  const branch = decision === 'approved' ? 'true' : 'false';
  const decidedAt = new Date().toISOString();

  const nodes = (Array.isArray(workflow.nodes) ? workflow.nodes : []).filter(
    (n) => n.type !== 'stickyNote' && n.data?.nodeType !== 'sticky_note'
  );
  const edges = Array.isArray(workflow.edges) ? workflow.edges : [];
  const nodeMap = new Map(nodes.map((n) => [n.id, n]));
  const approvalNode = nodeMap.get(approval.nodeId);
  const nodeLabel = approvalNode?.data?.label || approval.nodeId;

  const approvalOutput = {
    approvalId: approval.id,
    decision,
    approved: decision === 'approved',
    decidedBy,
    note: note || '',
    decidedAt,
    input: approval.payload?.input ?? {},
  };

  const steps = Array.isArray(execution.steps) ? [...execution.steps] : [];
  const nodeResults = { ...(execution.nodeResults || {}) };
  const idx = steps.findIndex((s) => s.nodeId === approval.nodeId && s.status === 'waiting_approval');
  const updatedStep = {
    ...(idx >= 0 ? steps[idx] : { nodeId: approval.nodeId, label: nodeLabel, nodeType: 'human_approval', durationMs: 0, input: approval.payload?.input ?? {} }),
    status: 'success',
    branch,
    output: approvalOutput,
    logs: [
      ...((idx >= 0 ? steps[idx].logs : []) || []),
      decision === 'approved'
        ? `Aprovado por ${decidedBy}${note ? ` — "${note}"` : ''}. Retomando fluxo pelo ramo Aprovado.`
        : `Recusado por ${decidedBy}${note ? ` — "${note}"` : ''}. Seguindo ramo Recusado.`,
    ],
    executedAt: decidedAt,
  };

  if (idx >= 0) steps[idx] = updatedStep;
  else steps.push(updatedStep);
  nodeResults[approval.nodeId] = updatedStep;

  const nodeOutputsByName = { ...(resumeData.nodeOutputsByName || {}) };
  nodeOutputsByName[approval.nodeId] = approvalOutput;
  nodeOutputsByName[nodeLabel] = approvalOutput;

  const outgoing = edges.filter((e) => {
    if (e.source !== approval.nodeId) return false;
    if (e.sourceHandle === 'error') return false;
    const handle = e.sourceHandle || 'true';
    return handle === branch;
  });

  const queue = [
    ...outgoing.map((e) => ({ nodeId: e.target, input: approvalOutput })),
    ...(Array.isArray(resumeData.pendingQueue) ? resumeData.pendingQueue : []),
  ];

  return enqueueExecution(
    {
      executionId: execution.id,
      workflowId: workflow.id,
      workflowName: workflow.name,
      depth: 0,
    },
    async (signal) => {
      return runExecutionLoop({
        workflow,
        executionId: execution.id,
        triggerSource: resumeData.triggerSource || execution.triggerSource || 'manual',
        triggerPayload: resumeData.triggerPayload ?? {},
        depth: 0,
        dryRun: false,
        startedAt: execution.startedAt,
        startMs: new Date(execution.startedAt).getTime() || Date.now(),
        nodes,
        edges,
        nodeMap,
        queue,
        nodeResults,
        nodeOutputsByName,
        steps,
        signal,
        activeWindow: null,
      });
    }
  );
}
