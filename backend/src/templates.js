import { EXTRA_IT_PLAYBOOKS } from './playbooks.js';

export const IT_TEMPLATES = [
  {
    id: 'monitor-http-incident',
    name: 'Monitoramento HTTP + Alerta & Chamado ITSM',
    description: 'Verifica um serviço HTTP/API. Se responder fora do esperado, formata o incidente em JS, alerta no Teams/Slack, abre chamado no GLPI e envia e-mail para a TI.',
    tags: ['Monitoramento', 'ITSM', 'Alertas'],
    nodes: [
      {
        id: 'node_trigger',
        type: 'opsNode',
        position: { x: 60, y: 180 },
        data: {
          nodeType: 'cron_trigger',
          label: 'Cron a cada 5 min',
          config: { expression: '*/5 * * * *', timezone: 'America/Sao_Paulo' },
        },
      },
      {
        id: 'node_health',
        type: 'opsNode',
        position: { x: 340, y: 180 },
        data: {
          nodeType: 'monitor_http',
          label: 'Check API Interna',
          config: {
            mode: 'http',
            target: 'http://127.0.0.1:3001/api/health',
            expectedStatus: 200,
            timeoutMs: 4000,
          },
        },
      },
      {
        id: 'node_if',
        type: 'opsNode',
        position: { x: 630, y: 180 },
        data: {
          nodeType: 'if_condition',
          label: 'Serviço Saudável?',
          config: {
            leftValue: '{{ $input.ok }}',
            operator: 'equals',
            rightValue: 'true',
          },
        },
      },
      {
        id: 'node_ok_log',
        type: 'opsNode',
        position: { x: 940, y: 70 },
        data: {
          nodeType: 'set_transform',
          label: 'Registrar OK',
          config: {
            keepInput: false,
            payload: '{\n  "statusOperacional": "ONLINE",\n  "latenciaMs": "{{ $input.latencyMs }}",\n  "verificadoEm": "{{ $now }}"\n}',
          },
        },
      },
      {
        id: 'node_format',
        type: 'opsNode',
        position: { x: 940, y: 280 },
        data: {
          nodeType: 'code_js',
          label: 'Formatar Incidente',
          config: {
            code: `const target = input.target || 'serviço-desconhecido';
const erro = input.error || ('HTTP ' + input.status);
console.log('Montando incidente crítico para:', target);

return {
  host: target,
  target,
  severidade: 'CRITICA',
  resumo: \`Falha detectada no monitoramento de \${target}. Motivo: \${erro}. Latência: \${input.latencyMs || 0}ms.\`,
  detectadoEm: new Date().toISOString()
};`,
          },
        },
      },
      {
        id: 'node_alert',
        type: 'opsNode',
        position: { x: 1240, y: 190 },
        data: {
          nodeType: 'teams_send',
          label: 'Alerta Teams TI',
          config: {
            provider: 'teams',
            webhookUrl: '',
            severity: 'critical',
            title: '🚨 Serviço Indisponível',
            message: '{{ $input.resumo }}',
            simulate: true,
          },
        },
      },
      {
        id: 'node_ticket',
        type: 'opsNode',
        position: { x: 1240, y: 360 },
        data: {
          nodeType: 'itsm_create_ticket',
          label: 'Abrir Chamado GLPI',
          config: {
            platform: 'glpi',
            baseUrl: 'https://glpi.empresa.local/apirest.php',
            title: '[AUTO] Queda detectada em {{ $input.host }}',
            description: '{{ $input.resumo }}',
            priority: 'Crítica',
            simulate: true,
          },
        },
      },
      {
        id: 'node_mail',
        type: 'opsNode',
        position: { x: 1540, y: 360 },
        data: {
          nodeType: 'send_email',
          label: 'E-mail Plantão TI',
          config: {
            host: 'smtp.empresa.local',
            port: 587,
            from: 'autoTI <autoti@empresa.local>',
            to: 'plantao-infra@empresa.local',
            subject: '[INCIDENTE {{ $input.ticketId }}] Queda de Serviço',
            body: 'Chamado {{ $input.ticketId }} aberto automaticamente.\n\nDetalhes:\n{{ $nodes["Formatar Incidente"].resumo }}',
            simulate: true,
          },
        },
      },
    ],
    edges: [
      { id: 'e1', source: 'node_trigger', target: 'node_health' },
      { id: 'e2', source: 'node_health', target: 'node_if' },
      { id: 'e3', source: 'node_if', sourceHandle: 'true', target: 'node_ok_log' },
      { id: 'e4', source: 'node_if', sourceHandle: 'false', target: 'node_format' },
      { id: 'e5', source: 'node_format', target: 'node_alert' },
      { id: 'e6', source: 'node_format', target: 'node_ticket' },
      { id: 'e7', source: 'node_ticket', target: 'node_mail' },
    ],
  },
  {
    id: 'zabbix-ssh-diagnostico',
    name: 'Webhook Zabbix → Diagnóstico SSH + E-mail',
    description: 'Recebe um alerta via Webhook do Zabbix, executa coleta SSH de disco/carga no servidor afetado, reconhece o evento e envia o relatório técnico por e-mail.',
    tags: ['Zabbix', 'SSH', 'Webhook'],
    nodes: [
      {
        id: 'n_wh',
        type: 'opsNode',
        position: { x: 60, y: 180 },
        data: {
          nodeType: 'webhook_trigger',
          label: 'Webhook Zabbix',
          config: {
            path: 'zabbix-alert',
            method: 'POST',
            samplePayload: '{\n  "host": "srv-db-01.corp.local",\n  "eventId": "99421",\n  "alert": "Disco / acima de 85%"\n}',
          },
        },
      },
      {
        id: 'n_ssh',
        type: 'opsNode',
        position: { x: 360, y: 180 },
        data: {
          nodeType: 'ssh_command',
          label: 'Coleta SSH (uptime/df)',
          config: {
            host: '{{ $input.host }}',
            port: 22,
            username: 'opsbot',
            command: 'uptime && df -h /',
            simulate: true,
          },
        },
      },
      {
        id: 'n_code',
        type: 'opsNode',
        position: { x: 670, y: 180 },
        data: {
          nodeType: 'code_js',
          label: 'Analisar Saída SSH',
          config: {
            code: `const webhook = nodes["Webhook Zabbix"] || {};
const usoDisco = (input.stdout || '').match(/(\\d+)%/)?.[1] || 'N/A';
console.log('Uso de disco detectado:', usoDisco + '%');

return {
  host: webhook.host || input.host,
  eventId: webhook.eventId || '99421',
  alerta: webhook.alert || 'Alerta de disco',
  usoDiscoPercent: Number(usoDisco) || 0,
  saidaSsh: input.stdout,
  resumo: \`Host \${input.host}: disco em \${usoDisco}%. Saída SSH anexada.\`
};`,
          },
        },
      },
      {
        id: 'n_zbx',
        type: 'opsNode',
        position: { x: 980, y: 100 },
        data: {
          nodeType: 'zabbix_ack_event',
          label: 'Ack no Zabbix',
          config: {
            action: 'ack_event',
            eventId: '{{ $input.eventId }}',
            ackMessage: 'Diagnóstico SSH coletado automaticamente: {{ $input.resumo }}',
            simulate: true,
          },
        },
      },
      {
        id: 'n_email',
        type: 'opsNode',
        position: { x: 980, y: 270 },
        data: {
          nodeType: 'send_email',
          label: 'Enviar Relatório Infra',
          config: {
            to: 'sysadmins@empresa.local',
            subject: '[Diagnóstico Automático] {{ $input.host }} - Disco {{ $input.usoDiscoPercent }}%',
            body: 'Alerta: {{ $input.alerta }}\n\nSaída SSH:\n{{ $input.saidaSsh }}',
            simulate: true,
          },
        },
      },
    ],
    edges: [
      { id: 'ez1', source: 'n_wh', target: 'n_ssh' },
      { id: 'ez2', source: 'n_ssh', target: 'n_code' },
      { id: 'ez3', source: 'n_code', target: 'n_zbx' },
      { id: 'ez4', source: 'n_code', target: 'n_email' },
    ],
  },
  {
    id: 'onboarding-colaborador-ti',
    name: 'Onboarding TI (Webhook → AD → Chamado → E-mail)',
    description: 'Automatiza a entrada de um novo colaborador: provisiona conta no Active Directory, abre chamado de entrega de notebook no ITSM e dispara e-mail de boas-vindas.',
    tags: ['Active Directory', 'Onboarding', 'ITSM'],
    nodes: [
      {
        id: 'ob_wh',
        type: 'opsNode',
        position: { x: 60, y: 170 },
        data: {
          nodeType: 'webhook_trigger',
          label: 'Webhook RH (Novo Func.)',
          config: {
            path: 'novo-colaborador',
            method: 'POST',
            samplePayload: '{\n  "nome": "Ana Beatriz Costa",\n  "departamento": "Engenharia",\n  "gestor": "carlos.ti@empresa.local"\n}',
          },
        },
      },
      {
        id: 'ob_js',
        type: 'opsNode',
        position: { x: 350, y: 170 },
        data: {
          nodeType: 'code_js',
          label: 'Gerar Login Corporativo',
          config: {
            code: `const partes = String(input.nome || 'novo usuario')
  .normalize('NFD').replace(/[\\u0300-\\u036f]/g, '')
  .toLowerCase().trim().split(/\\s+/);
const usuario = \`\${partes[0]}.\${partes[partes.length - 1]}\`;
console.log('Login gerado:', usuario);
return {
  ...input,
  usuario,
  emailCorporativo: \`\${usuario}@empresa.local\`,
  grupoAd: 'GRP_' + String(input.departamento || 'GERAL').toUpperCase()
};`,
          },
        },
      },
      {
        id: 'ob_ad',
        type: 'opsNode',
        position: { x: 650, y: 170 },
        data: {
          nodeType: 'ad_manage_user',
          label: 'Criar Conta no AD',
          config: {
            action: 'create_user',
            username: '{{ $input.usuario }}',
            groupName: '{{ $input.grupoAd }}',
            simulate: true,
          },
        },
      },
      {
        id: 'ob_ticket',
        type: 'opsNode',
        position: { x: 960, y: 90 },
        data: {
          nodeType: 'itsm_create_ticket',
          label: 'Chamado Notebook',
          config: {
            platform: 'jira',
            projectKey: 'IT',
            title: 'Preparar Notebook - {{ $nodes["Gerar Login Corporativo"].nome }}',
            description: 'Conta AD criada: {{ $input.user.sAMAccountName }} ({{ $input.user.mail }}). Preparar estação de trabalho.',
            priority: 'Alta',
            simulate: true,
          },
        },
      },
      {
        id: 'ob_mail',
        type: 'opsNode',
        position: { x: 960, y: 260 },
        data: {
          nodeType: 'send_email',
          label: 'Notificar Gestor',
          config: {
            to: '{{ $nodes["Gerar Login Corporativo"].gestor }}',
            subject: 'Acesso criado: {{ $input.user.sAMAccountName }}',
            body: 'O usuário {{ $input.user.sAMAccountName }} foi provisionado no AD com o e-mail {{ $input.user.mail }}.',
            simulate: true,
          },
        },
      },
    ],
    edges: [
      { id: 'eob1', source: 'ob_wh', target: 'ob_js' },
      { id: 'eob2', source: 'ob_js', target: 'ob_ad' },
      { id: 'eob3', source: 'ob_ad', target: 'ob_ticket' },
      { id: 'eob4', source: 'ob_ad', target: 'ob_mail' },
    ],
  },
  {
    id: 'inventario-sql-local',
    name: 'Auditoria Local (Shell + SQLite + Relatório)',
    description: 'Coleta o hostname do servidor local via Shell, grava um registro de auditoria no banco SQLite embutido e consulta os últimos registros.',
    tags: ['Shell', 'SQL', 'Auditoria'],
    nodes: [
      {
        id: 'au_trig',
        type: 'opsNode',
        position: { x: 60, y: 170 },
        data: {
          nodeType: 'manual_trigger',
          label: 'Execução Manual',
          config: { payload: '{\n  "motivo": "Auditoria de rotina"\n}' },
        },
      },
      {
        id: 'au_sh',
        type: 'opsNode',
        position: { x: 350, y: 170 },
        data: {
          nodeType: 'local_shell',
          label: 'Coletar Hostname',
          config: { command: 'hostname', timeoutMs: 5000 },
        },
      },
      {
        id: 'au_sql_write',
        type: 'opsNode',
        position: { x: 650, y: 170 },
        data: {
          nodeType: 'sql_execute',
          label: 'Salvar no SQLite',
          config: {
            databaseFile: 'audit_ti.sqlite',
            query: "CREATE TABLE IF NOT EXISTS audit_log (id INTEGER PRIMARY KEY AUTOINCREMENT, host TEXT, checked_at TEXT);\nINSERT INTO audit_log (host, checked_at) VALUES ('{{ $input.stdout }}', '{{ $now }}');",
          },
        },
      },
      {
        id: 'au_sql_read',
        type: 'opsNode',
        position: { x: 960, y: 170 },
        data: {
          nodeType: 'sql_select',
          label: 'Listar Últimos 5 Logs',
          config: {
            databaseFile: 'audit_ti.sqlite',
            query: 'SELECT * FROM audit_log ORDER BY id DESC LIMIT 5;',
          },
        },
      },
    ],
    edges: [
      { id: 'eau1', source: 'au_trig', target: 'au_sh' },
      { id: 'eau2', source: 'au_sh', target: 'au_sql_write' },
      { id: 'eau3', source: 'au_sql_write', target: 'au_sql_read' },
    ],
  },
  {
    id: 'monitor-ssl-telegram-whatsapp',
    name: 'Monitor de Certificado SSL → Telegram & WhatsApp',
    description: 'Verifica diariamente os dias restantes do certificado SSL de um domínio e dispara alertas automáticos no Telegram e WhatsApp da equipe de TI caso esteja próximo do vencimento.',
    tags: ['SSL', 'Telegram', 'WhatsApp'],
    nodes: [
      {
        id: 'ssl_cron',
        type: 'opsNode',
        position: { x: 60, y: 180 },
        data: {
          nodeType: 'cron_trigger',
          label: 'Cron Diário 08:00',
          config: { expression: '0 8 * * *', timezone: 'America/Sao_Paulo' },
        },
      },
      {
        id: 'ssl_chk',
        type: 'opsNode',
        position: { x: 350, y: 180 },
        data: {
          nodeType: 'ssl_check',
          label: 'Checar SSL Portal',
          config: { host: 'google.com', port: 443, warnDays: 30, timeoutMs: 5000 },
        },
      },
      {
        id: 'ssl_if',
        type: 'opsNode',
        position: { x: 650, y: 180 },
        data: {
          nodeType: 'if_condition',
          label: 'Vence em < 30 dias?',
          config: { leftValue: '{{ $input.expiringSoon }}', operator: 'equals', rightValue: 'true' },
        },
      },
      {
        id: 'ssl_tg',
        type: 'opsNode',
        position: { x: 960, y: 90 },
        data: {
          nodeType: 'telegram_send',
          label: 'Alerta Telegram TI',
          config: {
            chatId: '-1001234567890',
            parseMode: 'Markdown',
            message: '🔒 *Certificado SSL expirando!*\nDomínio: `{{ $input.host }}`\nDias restantes: *{{ $input.daysRemaining }}*\nEmissor: {{ $input.issuer }}',
            simulate: true,
          },
        },
      },
      {
        id: 'ssl_wa',
        type: 'opsNode',
        position: { x: 960, y: 260 },
        data: {
          nodeType: 'whatsapp_message',
          label: 'Alerta WhatsApp Plantão',
          config: {
            provider: 'evolution',
            to: '5511999999999',
            message: '[autoTI] SSL de {{ $input.host }} vence em {{ $input.daysRemaining }} dia(s)!',
            simulate: true,
          },
        },
      },
    ],
    edges: [
      { id: 'essl1', source: 'ssl_cron', target: 'ssl_chk' },
      { id: 'essl2', source: 'ssl_chk', target: 'ssl_if' },
      { id: 'essl3', source: 'ssl_if', sourceHandle: 'true', target: 'ssl_tg' },
      { id: 'essl4', source: 'ssl_if', sourceHandle: 'true', target: 'ssl_wa' },
    ],
  },
  {
    id: 'form-ia-glpi-telegram',
    name: 'Formulário Interno → IA Analista → GLPI & Telegram',
    description: 'Disponibiliza um formulário web interno (/form/abrir-incidente), usa IA para diagnosticar a provável causa raiz, abre o chamado no GLPI e notifica a equipe no Telegram.',
    tags: ['Formulário', 'IA', 'GLPI', 'Telegram'],
    nodes: [
      {
        id: 'note_runbook',
        type: 'stickyNote',
        zIndex: -10,
        position: { x: 40, y: 20 },
        style: { width: 380, height: 150 },
        data: {
          nodeType: 'sticky_note',
          label: 'Runbook de Triagem',
          color: 'yellow',
          text: '📋 Runbook: Formulário de Incidentes\n1. Compartilhe o link /form/abrir-incidente com os colaboradores.\n2. A IA classifica a urgência e sugere 3 passos técnicos antes de abrir o chamado no GLPI.',
          config: {},
        },
      },
      {
        id: 'f_trig',
        type: 'opsNode',
        position: { x: 60, y: 200 },
        data: {
          nodeType: 'form_trigger',
          label: 'Formulário Incidente TI',
          config: {
            slug: 'abrir-incidente',
            formTitle: 'Abertura de Incidente de TI',
            formDescription: 'Relate o problema encontrado para triagem automática com IA.',
            fieldsJson:
              '[\n  { "name": "solicitante", "label": "Seu Nome", "type": "text", "required": true },\n  { "name": "sistema", "label": "Sistema Afetado", "type": "text", "required": true },\n  { "name": "urgencia", "label": "Urgência", "type": "select", "options": ["Baixa", "Média", "Alta", "Crítica"] },\n  { "name": "descricao", "label": "Detalhes do Erro", "type": "textarea", "required": true }\n]',
            successMessage: 'Incidente enviado! Nossa IA analisou o relato e abriu o chamado no GLPI.',
            samplePayload:
              '{\n  "solicitante": "Lucas Mendes",\n  "sistema": "ERP Financeiro",\n  "urgencia": "Alta",\n  "descricao": "Erro 504 Gateway Timeout ao gerar boletos."\n}',
          },
        },
      },
      {
        id: 'f_ai',
        type: 'opsNode',
        position: { x: 370, y: 200 },
        data: {
          nodeType: 'ai_diagnose_log',
          label: 'IA Analista (Causa Raiz)',
          config: {
            provider: 'gemini',
            model: 'gemini-2.5-flash',
            prompt: 'Analise o incidente relatado e sugira a causa provável e 3 ações:\n{{ JSON.stringify($input, null, 2) }}',
            simulate: true,
          },
        },
      },
      {
        id: 'f_glpi',
        type: 'opsNode',
        position: { x: 690, y: 120 },
        data: {
          nodeType: 'itsm_create_ticket',
          label: 'Abrir Chamado GLPI',
          config: {
            platform: 'glpi',
            title: '[{{ $nodes["Formulário Incidente TI"].urgencia }}] {{ $nodes["Formulário Incidente TI"].sistema }}',
            description: 'Solicitante: {{ $nodes["Formulário Incidente TI"].solicitante }}\n\nDiagnóstico IA:\n{{ $input.resumo }}',
            priority: 'Alta',
            simulate: true,
          },
        },
      },
      {
        id: 'f_tg',
        type: 'opsNode',
        position: { x: 690, y: 290 },
        data: {
          nodeType: 'telegram_send',
          label: 'Notificar Grupo TI',
          config: {
            chatId: '-1001987654321',
            parseMode: 'Markdown',
            message: '🤖 *Novo Incidente Triado por IA*\nSistema: `{{ $nodes["Formulário Incidente TI"].sistema }}`\n{{ $input.resumo }}',
            simulate: true,
          },
        },
      },
    ],
    edges: [
      { id: 'ef1', source: 'f_trig', target: 'f_ai' },
      { id: 'ef2', source: 'f_ai', target: 'f_glpi' },
      { id: 'ef3', source: 'f_ai', target: 'f_tg' },
    ],
  },
  ...EXTRA_IT_PLAYBOOKS,
];
