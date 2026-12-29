import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'autoti-test-'));
process.env.OPSFLOW_DATA_DIR = tmpDir;

const {
  encryptSecret,
  decryptSecret,
  isEncryptedValue,
  hashPassword,
  verifyPassword,
  signSessionToken,
  verifySessionToken,
  resetMasterKeyCache,
} = await import('../src/security/crypto.js');

const {
  initStorage,
  closeStorage,
  createUser,
  verifyUserCredentials,
  updateUserOnboarding,
  saveCredential,
  getCredential,
  listCredentials,
  saveVariable,
  getVariablesMap,
  saveWorkflow,
  getWorkflow,
  deleteWorkflow,
  createApiKey,
  verifyApiKey,
  saveAsset,
  getAssetsMap,
  listApprovals,
  decideApproval,
  listGlpiTickets,
  moveGlpiTicket,
  addGlpiTicketComment,
} = await import('../src/storage.js');

const { evaluateExpression, resolveValue } = await import('../src/engine/template.js');
const { runWorkflow, resumeWorkflowFromApproval } = await import('../src/engine/executor.js');
const { IT_TEMPLATES } = await import('../src/templates.js');
const { NODE_CATALOG } = await import('../src/nodes/catalog.js');

test.after(() => {
  closeStorage();
  resetMasterKeyCache();
  fs.rmSync(tmpDir, { recursive: true, force: true });
});

test('AES-256-GCM encryption & decryption round-trip', () => {
  const secret = 's3nha-super-secreta-TI-2026!';
  const encrypted = encryptSecret(secret, tmpDir);
  assert.equal(isEncryptedValue(encrypted), true);
  assert.notEqual(encrypted, secret);
  assert.equal(decryptSecret(encrypted, tmpDir), secret);
  // Legacy plaintext passthrough
  assert.equal(decryptSecret('plain-legacy', tmpDir), 'plain-legacy');
});

test('scrypt password hashing & HMAC session tokens', () => {
  const { hash, salt } = hashPassword('Minh@SenhaForte123');
  assert.equal(verifyPassword('Minh@SenhaForte123', hash, salt), true);
  assert.equal(verifyPassword('SenhaErrada', hash, salt), false);

  const token = signSessionToken({ sub: 'usr_123', username: 'admin.ti' }, tmpDir, 3600);
  const decoded = verifySessionToken(token, tmpDir);
  assert.equal(decoded?.sub, 'usr_123');
  assert.equal(decoded?.username, 'admin.ti');
  assert.equal(verifySessionToken(`${token}tampered`, tmpDir), null);
});

test('SQLite storage: users, onboarding, encrypted credentials, variables, API keys', () => {
  initStorage();

  const user = createUser({
    name: 'Engenheiro de TI',
    username: 'eng.ti',
    email: 'eng.ti@empresa.local',
    password: 'Password123!',
    organization: 'Infra & NOC',
  });
  assert.equal(user.onboardingCompleted, false);

  const validLogin = verifyUserCredentials('eng.ti', 'Password123!');
  assert.equal(validLogin?.id, user.id);
  assert.equal(verifyUserCredentials('eng.ti', 'wrong'), null);

  const afterOnboarding = updateUserOnboarding(user.id, {
    role: 'DevOps / SRE',
    useCases: ['monitoring', 'ssh_scripts'],
    teamSize: 'small',
    primaryGoal: 'Automatizar diagnósticos de servidores',
  });
  assert.equal(afterOnboarding.onboardingCompleted, true);
  assert.deepEqual(afterOnboarding.onboarding.useCases, ['monitoring', 'ssh_scripts']);

  const cred = saveCredential({
    name: 'SSH Teste',
    type: 'ssh',
    data: { host: '10.0.0.5', username: 'root', password: 'secret-ssh-password' },
  });
  const masked = listCredentials(true).find((c) => c.id === cred.id);
  assert.equal(masked?.data.password, '••••••••');
  const unmasked = getCredential(cred.id);
  assert.equal(unmasked?.data.password, 'secret-ssh-password');

  saveVariable({ key: 'TOKEN_INTERNO', value: 'tok_999', secret: true, scope: 'producao' });
  assert.equal(getVariablesMap().TOKEN_INTERNO, 'tok_999');

  const { token } = createApiKey({ name: 'Zabbix CI', scope: 'execute', expiresInDays: 7 });
  const check = verifyApiKey(token);
  assert.equal(check.valid, true);
  assert.equal(check.key.scope, 'execute');
});

test('Template engine evaluates expressions & helper functions safely', () => {
  const ctx = {
    input: { host: 'srv-01', cpu: 94 },
    vars: { AMBIENTE: 'producao' },
    workflowId: 'wf_1',
    workflowName: 'Alerta CPU',
  };
  assert.equal(resolveValue('Host {{ $input.host }} ({{ $vars.AMBIENTE }})', ctx), 'Host srv-01 (producao)');
  assert.equal(evaluateExpression('$input.cpu > 90', ctx), true);
  assert.equal(evaluateExpression('$base64("autoTI")', ctx), 'YXV0b1RJ');
  assert.equal(evaluateExpression('$workflow.name', ctx), 'Alerta CPU');
});

test('Workflow execution engine runs branching, continueOnFail, and error routing', async () => {
  const wf = saveWorkflow({
    name: 'Fluxo de Teste Unitário',
    nodes: [
      {
        id: 'n_trigger',
        type: 'opsNode',
        position: { x: 0, y: 0 },
        data: { nodeType: 'manual_trigger', label: 'Início', config: {} },
      },
      {
        id: 'n_set',
        type: 'opsNode',
        position: { x: 200, y: 0 },
        data: {
          nodeType: 'set_transform',
          label: 'Preparar Dados',
          config: { payload: '{"host": "srv-db-01", "status": "critical", "cpu": 97}' },
        },
      },
      {
        id: 'n_if',
        type: 'opsNode',
        position: { x: 400, y: 0 },
        data: {
          nodeType: 'if_condition',
          label: 'CPU Crítica?',
          config: { leftValue: '{{ $input.cpu }}', operator: 'greater_than', rightValue: '90' },
        },
      },
      {
        id: 'n_code',
        type: 'opsNode',
        position: { x: 600, y: 0 },
        data: {
          nodeType: 'code_js',
          label: 'Formatar Alerta',
          config: { code: 'return { alerta: `CPU alta em ${input.host}: ${input.cpu}%` };' },
        },
      },
    ],
    edges: [
      { id: 'e1', source: 'n_trigger', target: 'n_set' },
      { id: 'e2', source: 'n_set', target: 'n_if' },
      { id: 'e3', source: 'n_if', sourceHandle: 'true', target: 'n_code' },
    ],
  });

  const exec = await runWorkflow(wf, { triggerSource: 'manual' });
  assert.equal(exec.status, 'success');
  assert.equal(exec.steps.length, 4);
  assert.equal(exec.nodeResults.n_code.output.alerta, 'CPU alta em srv-db-01: 97%');

  // Test error branch routing when a node throws
  const wfErr = saveWorkflow({
    name: 'Fluxo com Ramo de Erro',
    nodes: [
      {
        id: 'n_start',
        type: 'opsNode',
        position: { x: 0, y: 0 },
        data: { nodeType: 'manual_trigger', label: 'Início', config: {} },
      },
      {
        id: 'n_fail',
        type: 'opsNode',
        position: { x: 200, y: 0 },
        data: {
          nodeType: 'code_js',
          label: 'Falha Simulada',
          config: { code: 'throw new Error("Serviço indisponível");' },
        },
      },
      {
        id: 'n_recover',
        type: 'opsNode',
        position: { x: 400, y: 0 },
        data: {
          nodeType: 'code_js',
          label: 'Tratar Erro',
          config: { code: 'return { handled: true, reason: input.message };' },
        },
      },
    ],
    edges: [
      { id: 'e1', source: 'n_start', target: 'n_fail' },
      { id: 'e2', source: 'n_fail', sourceHandle: 'error', target: 'n_recover' },
    ],
  });

  const execErr = await runWorkflow(wfErr, { triggerSource: 'manual' });
  assert.equal(execErr.status, 'success');
  assert.equal(execErr.nodeResults.n_recover.output.handled, true);
  assert.equal(execErr.nodeResults.n_recover.output.reason, 'Serviço indisponível');

  assert.equal(getWorkflow(wf.id)?.id, wf.id);
  assert.equal(deleteWorkflow(wf.id), true);
  assert.equal(deleteWorkflow(wfErr.id), true);
});

test('All IT playbooks reference valid catalog node types and new SNMP/IP nodes run cleanly', async () => {
  const validTypes = new Set(NODE_CATALOG.map((n) => n.type));
  assert.ok(IT_TEMPLATES.length >= 15, 'Expected at least 15 curated IT playbooks');

  for (const tpl of IT_TEMPLATES) {
    assert.ok(tpl.id && tpl.name, 'Template must have id and name');
    for (const node of tpl.nodes) {
      if (node.type === 'stickyNote' || node.data?.nodeType === 'sticky_note') continue;
      const t = node.data?.nodeType;
      assert.ok(validTypes.has(t), `Template "${tpl.id}" references unknown nodeType "${t}"`);
    }
  }

  // Execute SNMP & IP Reputation playbooks end-to-end in simulation mode
  const snmpTpl = IT_TEMPLATES.find((t) => t.id === 'gestao-monitor-snmp-impressoras-nobreaks');
  const ipTpl = IT_TEMPLATES.find((t) => t.id === 'seg-defesa-forca-bruta');
  assert.ok(snmpTpl && ipTpl);

  const snmpExec = await runWorkflow({ ...snmpTpl, id: 'wf_test_snmp' }, { triggerSource: 'manual' });
  assert.equal(snmpExec.status, 'success');

  const ipExec = await runWorkflow(
    { ...ipTpl, id: 'wf_test_ip' },
    { triggerSource: 'webhook', triggerPayload: { ip: '185.220.101.42' } }
  );
  assert.equal(ipExec.status, 'success');
});

test('IT Ops differentiators: Dry-Run, Human Approval pause/resume, Anti-Flood Cooldown, and $assets CMDB', async () => {
  // 1. $assets CMDB resolution
  saveAsset({
    id: 'asset_erp_test',
    name: 'ERP Principal',
    category: 'servidor',
    identifier: '10.99.0.15',
    owner: 'Infra',
    environment: 'producao',
    status: 'ativo',
  });
  const assetsMap = getAssetsMap();
  assert.equal(resolveValue('{{ $assets.erp_principal.identifier }}', { assets: assetsMap }), '10.99.0.15');

  // 2. Dry-Run intercepts mutating SSH command & masks password
  const wfOps = saveWorkflow({
    name: 'Fluxo Crítico com Aprovação e SSH',
    active: true,
    settings: {
      dedupEnabled: true,
      cooldownMinutes: 10,
      dedupKeyTemplate: '{{ $trigger.host }}',
    },
    nodes: [
      { id: 'n_start', type: 'opsNode', position: { x: 0, y: 0 }, data: { nodeType: 'manual_trigger', label: 'Início', config: {} } },
      {
        id: 'n_apr',
        type: 'opsNode',
        position: { x: 200, y: 0 },
        data: {
          nodeType: 'human_approval',
          label: 'Aprovar Reinício',
          config: { title: 'Reiniciar ERP {{ $assets.erp_principal.identifier }}', category: 'infra', priority: 'critica' },
        },
      },
      {
        id: 'n_ssh',
        type: 'opsNode',
        position: { x: 400, y: 0 },
        data: {
          nodeType: 'ssh_command',
          label: 'Restart SSH',
          config: { host: '{{ $assets.erp_principal.identifier }}', password: 'super-secret-ssh-pass', command: 'systemctl restart erp', simulate: true },
        },
      },
    ],
    edges: [
      { id: 'e1', source: 'n_start', target: 'n_apr' },
      { id: 'e2', source: 'n_apr', sourceHandle: 'true', target: 'n_ssh' },
    ],
  });

  const dryExec = await runWorkflow(wfOps, { triggerSource: 'manual', dryRun: true });
  assert.equal(dryExec.status, 'success');
  assert.equal(dryExec.dryRun, true);
  assert.equal(dryExec.nodeResults.n_ssh.output.dryRun, true);
  assert.equal(dryExec.nodeResults.n_ssh.output.wouldExecute.host, '10.99.0.15');
  assert.equal(dryExec.nodeResults.n_ssh.output.wouldExecute.password, '••••••••');

  // 3. Human Approval pauses execution and resumes cleanly when approved
  const pausedExec = await runWorkflow(wfOps, { triggerSource: 'manual', dryRun: false });
  assert.equal(pausedExec.status, 'waiting_approval');
  const pendingApr = listApprovals('pending').find((a) => a.executionId === pausedExec.id);
  assert.ok(pendingApr, 'Expected pending approval linked to paused execution');

  const decided = decideApproval(pendingApr.id, { decision: 'approved', decidedBy: 'David', note: 'Liberado' });
  const resumed = await resumeWorkflowFromApproval(decided, 'approved', 'David', 'Liberado');
  assert.equal(resumed.status, 'success');
  assert.ok(resumed.nodeResults.n_ssh, 'Expected downstream SSH node to run after approval');

  // 4. Anti-Flood Cooldown suppresses duplicate automatic webhook triggers
  const firstAuto = await runWorkflow(wfOps, {
    triggerSource: 'webhook',
    triggerPayload: { host: '10.99.0.15' },
  });
  assert.equal(firstAuto.status, 'waiting_approval');

  const secondAuto = await runWorkflow(wfOps, {
    triggerSource: 'webhook',
    triggerPayload: { host: '10.99.0.15' },
  });
  assert.equal(secondAuto.status, 'suppressed');
});

test('GLPI Kanban & Timeline syncs automatically from itsm_ticket node and tracks status transitions', async () => {
  const wfGlpi = saveWorkflow({
    name: 'Abertura Automática GLPI Teste',
    active: true,
    nodes: [
      { id: 'n_start', type: 'opsNode', position: { x: 0, y: 0 }, data: { nodeType: 'manual_trigger', label: 'Início', config: {} } },
      {
        id: 'n_glpi',
        type: 'opsNode',
        position: { x: 220, y: 0 },
        data: {
          nodeType: 'itsm_ticket',
          label: 'Abrir GLPI',
          config: { platform: 'glpi', title: 'Disco cheio SRV-APP-02', description: '95% ocupado', priority: 'Crítica', simulate: true },
        },
      },
    ],
    edges: [{ id: 'e1', source: 'n_start', target: 'n_glpi' }],
  });

  const exec = await runWorkflow(wfGlpi, { triggerSource: 'manual' });
  assert.equal(exec.status, 'success');

  const ticket = listGlpiTickets().find((t) => t.title === 'Disco cheio SRV-APP-02');
  assert.ok(ticket, 'Expected GLPI ticket to be synced into Kanban automatically');
  assert.equal(ticket.status, 'open');
  assert.equal(ticket.priority, 'critica');
  assert.equal(ticket.timeline.length, 1);

  const moved = moveGlpiTicket(ticket.id, { status: 'in_progress', actor: 'David', note: 'Limpando logs antigos' });
  assert.equal(moved.status, 'in_progress');
  assert.equal(moved.timeline.length, 2);

  const commented = addGlpiTicketComment(ticket.id, { message: 'Disco normalizado para 42%.', actor: 'David' });
  assert.equal(commented.timeline.length, 3);
});
