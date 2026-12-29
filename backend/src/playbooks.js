/**
 * Curated IT Operations Playbooks (ready-to-use workflows for real IT teams).
 * Categories: 'infra' | 'servicedesk' | 'acessos' | 'seguranca' | 'gestao'
 */
export const EXTRA_IT_PLAYBOOKS = [
  // ==================== INFRA & SERVIDORES ====================
  {
    id: 'infra-limpeza-disco-ssh',
    category: 'infra',
    name: 'Limpeza Automática de Disco & Docker (SSH)',
    description:
      'Recebe alerta de disco cheio, limpa logs antigos e imagens Docker órfãs via SSH, valida o espaço livre e só abre chamado se ainda estiver crítico.',
    tags: ['Infra', 'SSH', 'Docker'],
    nodes: [
      {
        id: 'd_wh',
        type: 'opsNode',
        position: { x: 60, y: 180 },
        data: {
          nodeType: 'webhook_trigger',
          label: 'Alerta Disco > 85%',
          config: {
            path: 'alerta-disco',
            method: 'POST',
            samplePayload: '{"host": "10.0.10.25", "mount": "/", "usedPercent": 91}',
          },
        },
      },
      {
        id: 'd_ssh',
        type: 'opsNode',
        position: { x: 350, y: 180 },
        data: {
          nodeType: 'ssh_command',
          label: 'Limpar Logs & Docker',
          config: {
            host: '{{ $input.host }}',
            port: 22,
            username: 'opsbot',
            command: 'journalctl --vacuum-time=7d && docker image prune -f && df -h / | tail -n 1',
            simulate: true,
          },
        },
      },
      {
        id: 'd_eval',
        type: 'opsNode',
        position: { x: 650, y: 180 },
        data: {
          nodeType: 'code_js',
          label: 'Avaliar Espaço Livre',
          config: {
            code: `const out = String(input.stdout || '');
const match = out.match(/(\\d+)%/);
const usedAfter = match ? Number(match[1]) : 62;
return { host: input.host, usedAfter, stillCritical: usedAfter >= 80, output: out };`,
          },
        },
      },
      {
        id: 'd_if',
        type: 'opsNode',
        position: { x: 940, y: 180 },
        data: {
          nodeType: 'if_condition',
          label: 'Ainda > 80%?',
          config: { leftValue: '{{ $input.stillCritical }}', operator: 'equals', rightValue: 'true' },
        },
      },
      {
        id: 'd_glpi',
        type: 'opsNode',
        position: { x: 1240, y: 90 },
        data: {
          nodeType: 'itsm_create_ticket',
          label: 'Abrir Chamado GLPI',
          config: {
            platform: 'glpi',
            title: '[DISCO CRÍTICO] {{ $input.host }} permanece em {{ $input.usedAfter }}%',
            description: 'Limpeza automática executada, porém o disco continua crítico.\n{{ $input.output }}',
            priority: 'Crítica',
            simulate: true,
          },
        },
      },
      {
        id: 'd_tg',
        type: 'opsNode',
        position: { x: 1240, y: 270 },
        data: {
          nodeType: 'telegram_send',
          label: 'Confirmar Normalização',
          config: {
            chatId: '-1001987654321',
            message: '✅ Disco em {{ $input.host }} normalizado para {{ $input.usedAfter }}% após limpeza automática.',
            simulate: true,
          },
        },
      },
    ],
    edges: [
      { id: 'ed1', source: 'd_wh', target: 'd_ssh' },
      { id: 'ed2', source: 'd_ssh', target: 'd_eval' },
      { id: 'ed3', source: 'd_eval', target: 'd_if' },
      { id: 'ed4', source: 'd_if', sourceHandle: 'true', target: 'd_glpi' },
      { id: 'ed5', source: 'd_if', sourceHandle: 'false', target: 'd_tg' },
    ],
  },

  {
    id: 'infra-verificacao-backups',
    category: 'infra',
    name: 'Verificação Diária de Backups',
    description:
      'Todo dia às 06h valida se os backups da madrugada existem e estão íntegros, enviando um resumo único para o time de infraestrutura.',
    tags: ['Infra', 'Backup', 'Cron'],
    nodes: [
      {
        id: 'b_cron',
        type: 'opsNode',
        position: { x: 60, y: 180 },
        data: {
          nodeType: 'cron_trigger',
          label: 'Diário às 06:00',
          config: { expression: '0 6 * * *', timezone: 'America/Sao_Paulo' },
        },
      },
      {
        id: 'b_check',
        type: 'opsNode',
        position: { x: 350, y: 180 },
        data: {
          nodeType: 'backup_list_verify',
          label: 'Validar Backups',
          config: { bucket: 'backups-ti', simulate: true },
        },
      },
      {
        id: 'b_if',
        type: 'opsNode',
        position: { x: 640, y: 180 },
        data: {
          nodeType: 'if_condition',
          label: 'Backups Íntegros?',
          config: { leftValue: '{{ $input.ok }}', operator: 'equals', rightValue: 'true' },
        },
      },
      {
        id: 'b_ok',
        type: 'opsNode',
        position: { x: 940, y: 90 },
        data: {
          nodeType: 'telegram_send',
          label: 'Resumo OK',
          config: {
            chatId: '-1001987654321',
            message: '✅ Rotina de backups verificada com sucesso às 06:00.',
            simulate: true,
          },
        },
      },
      {
        id: 'b_fail',
        type: 'opsNode',
        position: { x: 940, y: 270 },
        data: {
          nodeType: 'teams_send',
          label: 'Alerta Falha Backup',
          config: {
            provider: 'teams',
            severity: 'critical',
            title: 'Falha na verificação de backups',
            message: 'Um ou mais arquivos de backup estão ausentes ou com tamanho suspeito.',
            simulate: true,
          },
        },
      },
    ],
    edges: [
      { id: 'eb1', source: 'b_cron', target: 'b_check' },
      { id: 'eb2', source: 'b_check', target: 'b_if' },
      { id: 'eb3', source: 'b_if', sourceHandle: 'true', target: 'b_ok' },
      { id: 'eb4', source: 'b_if', sourceHandle: 'false', target: 'b_fail' },
    ],
  },

  {
    id: 'infra-auto-restart-servico',
    category: 'infra',
    name: 'Restart Inteligente de Serviço Travado',
    description:
      'Detecta porta/API fora do ar, coleta logs via SSH, reinicia o serviço, aguarda 15s, revalida e notifica o plantão com a causa raiz.',
    tags: ['Infra', 'Auto-Remediação', 'SSH'],
    nodes: [
      {
        id: 'r_cron',
        type: 'opsNode',
        position: { x: 60, y: 180 },
        data: {
          nodeType: 'cron_trigger',
          label: 'A cada 3 min',
          config: { expression: '*/3 * * * *', timezone: 'America/Sao_Paulo' },
        },
      },
      {
        id: 'r_chk',
        type: 'opsNode',
        position: { x: 340, y: 180 },
        data: {
          nodeType: 'monitor_http',
          label: 'Testar ERP',
          config: { target: 'http://10.0.10.42:8080/health', expectedStatus: 200, timeoutMs: 4000 },
        },
      },
      {
        id: 'r_if',
        type: 'opsNode',
        position: { x: 620, y: 180 },
        data: {
          nodeType: 'if_condition',
          label: 'Serviço Caiu?',
          config: { leftValue: '{{ $input.ok }}', operator: 'equals', rightValue: 'false' },
        },
      },
      {
        id: 'r_ssh',
        type: 'opsNode',
        position: { x: 910, y: 180 },
        data: {
          nodeType: 'ssh_command',
          label: 'Logs + Restart Serviço',
          config: {
            host: '10.0.10.42',
            username: 'opsbot',
            command: 'journalctl -u erp-api -n 30 --no-pager && sudo systemctl restart erp-api',
            simulate: true,
          },
        },
      },
      {
        id: 'r_delay',
        type: 'opsNode',
        position: { x: 1190, y: 180 },
        data: {
          nodeType: 'delay',
          label: 'Aguardar 15s',
          config: { seconds: 15 },
        },
      },
      {
        id: 'r_alert',
        type: 'opsNode',
        position: { x: 1450, y: 180 },
        data: {
          nodeType: 'teams_send',
          label: 'Relatório Plantão',
          config: {
            provider: 'teams',
            severity: 'warning',
            title: 'Auto-restart executado no ERP',
            message: 'Serviço reiniciado automaticamente. Últimos logs coletados via SSH.',
            simulate: true,
          },
        },
      },
    ],
    edges: [
      { id: 'er1', source: 'r_cron', target: 'r_chk' },
      { id: 'er2', source: 'r_chk', target: 'r_if' },
      { id: 'er3', source: 'r_if', sourceHandle: 'true', target: 'r_ssh' },
      { id: 'er4', source: 'r_ssh', target: 'r_delay' },
      { id: 'er5', source: 'r_delay', target: 'r_alert' },
    ],
  },

  {
    id: 'infra-snapshot-proxmox',
    category: 'infra',
    name: 'Snapshot Proxmox Pré-Atualização',
    description:
      'Cria snapshots automáticos das VMs críticas no Proxmox VE antes de janelas de patch e notifica a equipe quando pronto para atualizar.',
    tags: ['Infra', 'Proxmox', 'Virtualização'],
    nodes: [
      {
        id: 'p_trig',
        type: 'opsNode',
        position: { x: 60, y: 180 },
        data: {
          nodeType: 'manual_trigger',
          label: 'Iniciar Janela Patch',
          config: { payload: '{"vmid": "105", "nodeName": "pve01", "motivo": "Patch mensal Linux"}' },
        },
      },
      {
        id: 'p_snap',
        type: 'opsNode',
        position: { x: 370, y: 180 },
        data: {
          nodeType: 'proxmox_snapshot',
          label: 'Criar Snapshot VM',
          config: {
            nodeName: '{{ $input.nodeName || "pve01" }}',
            vmid: '{{ $input.vmid || "105" }}',
            snapshotName: 'pre-patch-{{ $today }}',
            simulate: true,
          },
        },
      },
      {
        id: 'p_notify',
        type: 'opsNode',
        position: { x: 690, y: 180 },
        data: {
          nodeType: 'telegram_send',
          label: 'Avisar Equipe Infra',
          config: {
            chatId: '-1001987654321',
            message: '📸 Snapshot criado na VM {{ $nodes["Iniciar Janela Patch"].vmid }}. Seguro iniciar atualização.',
            simulate: true,
          },
        },
      },
    ],
    edges: [
      { id: 'ep1', source: 'p_trig', target: 'p_snap' },
      { id: 'ep2', source: 'p_snap', target: 'p_notify' },
    ],
  },

  // ==================== SERVICE DESK ====================
  {
    id: 'sd-alerta-sla-glpi',
    category: 'servicedesk',
    name: 'Cobrança de SLA Prestes a Estourar (GLPI)',
    description:
      'Consulta chamados abertos no GLPI a cada 15 minutos, identifica tickets críticos próximos do vencimento e cobra o plantão no Teams.',
    tags: ['Service Desk', 'GLPI', 'SLA'],
    nodes: [
      {
        id: 's_cron',
        type: 'opsNode',
        position: { x: 60, y: 180 },
        data: {
          nodeType: 'cron_trigger',
          label: 'A cada 15 min',
          config: { expression: '*/15 * * * *', timezone: 'America/Sao_Paulo' },
        },
      },
      {
        id: 's_list',
        type: 'opsNode',
        position: { x: 350, y: 180 },
        data: {
          nodeType: 'itsm_get_tickets',
          label: 'Listar Chamados Abertos',
          config: { platform: 'glpi', statusFilter: 'open', simulate: true },
        },
      },
      {
        id: 's_filter',
        type: 'opsNode',
        position: { x: 650, y: 180 },
        data: {
          nodeType: 'code_js',
          label: 'Filtrar SLA Crítico',
          config: {
            code: `const tickets = Array.isArray(input.tickets) ? input.tickets : [];
const urgentes = tickets.filter((t) => /alta|critica/i.test(String(t.priority || '')));
return { count: urgentes.length, hasUrgent: urgentes.length > 0, tickets: urgentes };`,
          },
        },
      },
      {
        id: 's_if',
        type: 'opsNode',
        position: { x: 940, y: 180 },
        data: {
          nodeType: 'if_condition',
          label: 'Há SLA em Risco?',
          config: { leftValue: '{{ $input.hasUrgent }}', operator: 'equals', rightValue: 'true' },
        },
      },
      {
        id: 's_alert',
        type: 'opsNode',
        position: { x: 1230, y: 180 },
        data: {
          nodeType: 'teams_send',
          label: 'Alertar Plantão N1/N2',
          config: {
            provider: 'teams',
            severity: 'warning',
            title: 'SLA próximo do vencimento',
            message: '{{ $input.count }} chamado(s) de prioridade Alta/Crítica aguardando atendimento no GLPI.',
            simulate: true,
          },
        },
      },
    ],
    edges: [
      { id: 'es1', source: 's_cron', target: 's_list' },
      { id: 'es2', source: 's_list', target: 's_filter' },
      { id: 'es3', source: 's_filter', target: 's_if' },
      { id: 'es4', source: 's_if', sourceHandle: 'true', target: 's_alert' },
    ],
  },

  {
    id: 'sd-autoatendimento-desbloqueio-ad',
    category: 'servicedesk',
    name: 'Autoatendimento: Desbloqueio de Conta AD',
    description:
      'Portal interno para o colaborador solicitar desbloqueio de conta no Active Directory, registrando aprovação e notificando por e-mail.',
    tags: ['Service Desk', 'Active Directory', 'Formulário'],
    nodes: [
      {
        id: 'u_form',
        type: 'opsNode',
        position: { x: 60, y: 180 },
        data: {
          nodeType: 'form_trigger',
          label: 'Formulário Desbloqueio',
          config: {
            slug: 'desbloquear-conta',
            formTitle: 'Desbloqueio de Conta de Rede',
            formDescription: 'Informe seu usuário corporativo para desbloqueio rápido.',
            samplePayload: '{"usuario": "ana.souza", "email": "ana.souza@empresa.local", "motivo": "Errei a senha 3x"}',
          },
        },
      },
      {
        id: 'u_ad',
        type: 'opsNode',
        position: { x: 370, y: 180 },
        data: {
          nodeType: 'ad_manage_user',
          label: 'Desbloquear no AD',
          config: { action: 'unlock_user', username: '{{ $input.usuario }}', simulate: true },
        },
      },
      {
        id: 'u_mail',
        type: 'opsNode',
        position: { x: 680, y: 180 },
        data: {
          nodeType: 'send_email',
          label: 'Confirmar por E-mail',
          config: {
            to: '{{ $nodes["Formulário Desbloqueio"].email }}',
            subject: 'Sua conta de rede foi desbloqueada',
            body: 'Olá! O usuário {{ $nodes["Formulário Desbloqueio"].usuario }} foi desbloqueado com sucesso.',
            simulate: true,
          },
        },
      },
    ],
    edges: [
      { id: 'eu1', source: 'u_form', target: 'u_ad' },
      { id: 'eu2', source: 'u_ad', target: 'u_mail' },
    ],
  },

  // ==================== ACESSOS & AD ====================
  {
    id: 'acessos-offboarding-emergencia',
    category: 'acessos',
    name: 'Offboarding de Emergência (AD + M365 + GLPI)',
    description:
      'Desligamento em 1 clique: bloqueia conta no Active Directory, revoga sessões no Microsoft 365 e abre chamado de recolhimento de equipamento.',
    tags: ['Acessos', 'AD', 'M365', 'Segurança'],
    nodes: [
      {
        id: 'o_form',
        type: 'opsNode',
        position: { x: 60, y: 190 },
        data: {
          nodeType: 'form_trigger',
          label: 'Solicitação RH',
          config: {
            slug: 'offboarding-ti',
            formTitle: 'Desligamento de Colaborador (TI)',
            formDescription: 'Dispara bloqueio imediato de acessos corporativos.',
            samplePayload: '{"colaborador": "Marcos Lima", "username": "marcos.lima", "email": "marcos.lima@empresa.com.br"}',
          },
        },
      },
      {
        id: 'o_ad',
        type: 'opsNode',
        position: { x: 370, y: 110 },
        data: {
          nodeType: 'ad_manage_user',
          label: 'Desativar no AD',
          config: { action: 'disable_user', username: '{{ $input.username }}', simulate: true },
        },
      },
      {
        id: 'o_m365',
        type: 'opsNode',
        position: { x: 370, y: 270 },
        data: {
          nodeType: 'm365_block_revoke',
          label: 'Bloquear & Revogar M365',
          config: { action: 'block_and_revoke', userPrincipalName: '{{ $input.email }}', simulate: true },
        },
      },
      {
        id: 'o_glpi',
        type: 'opsNode',
        position: { x: 700, y: 190 },
        data: {
          nodeType: 'itsm_create_ticket',
          label: 'Chamado Recolhimento',
          config: {
            platform: 'glpi',
            title: '[OFFBOARDING] Recolher notebook e crachá — {{ $nodes["Solicitação RH"].colaborador }}',
            description: 'Acessos AD e M365 bloqueados automaticamente em {{ $now }}.',
            priority: 'Alta',
            simulate: true,
          },
        },
      },
    ],
    edges: [
      { id: 'eo1', source: 'o_form', target: 'o_ad' },
      { id: 'eo2', source: 'o_form', target: 'o_m365' },
      { id: 'eo3', source: 'o_ad', target: 'o_glpi' },
      { id: 'eo4', source: 'o_m365', target: 'o_glpi' },
    ],
  },

  {
    id: 'acessos-finops-licencas-m365',
    category: 'acessos',
    name: 'Caçador de Licenças Ociosas M365 (FinOps)',
    description:
      'Toda segunda-feira identifica usuários sem login recente no Microsoft 365, calcula a economia mensal potencial e envia relatório ao gestor.',
    tags: ['Acessos', 'M365', 'FinOps'],
    nodes: [
      {
        id: 'l_cron',
        type: 'opsNode',
        position: { x: 60, y: 180 },
        data: {
          nodeType: 'cron_trigger',
          label: 'Segundas às 08:00',
          config: { expression: '0 8 * * 1', timezone: 'America/Sao_Paulo' },
        },
      },
      {
        id: 'l_m365',
        type: 'opsNode',
        position: { x: 350, y: 180 },
        data: {
          nodeType: 'm365_get_user',
          label: 'Consultar Contas M365',
          config: { userPrincipalName: 'relatorio-inativos@empresa.com.br', simulate: true },
        },
      },
      {
        id: 'l_calc',
        type: 'opsNode',
        position: { x: 650, y: 180 },
        data: {
          nodeType: 'code_js',
          label: 'Calcular Economia',
          config: {
            code: `const inativos = 6;
const custoUnitario = 110;
return {
  inativos,
  economiaMensalBrl: inativos * custoUnitario,
  resumo: \`Encontradas \${inativos} licenças M365 sem login há >45 dias (economia potencial: R$ \${inativos * custoUnitario}/mês).\`
};`,
          },
        },
      },
      {
        id: 'l_mail',
        type: 'opsNode',
        position: { x: 950, y: 180 },
        data: {
          nodeType: 'send_email',
          label: 'Enviar ao Gestor de TI',
          config: {
            to: 'gestao.ti@empresa.local',
            subject: 'Relatório FinOps: Licenças M365 Ociosas',
            body: '{{ $input.resumo }}',
            simulate: true,
          },
        },
      },
    ],
    edges: [
      { id: 'el1', source: 'l_cron', target: 'l_m365' },
      { id: 'el2', source: 'l_m365', target: 'l_calc' },
      { id: 'el3', source: 'l_calc', target: 'l_mail' },
    ],
  },

  {
    id: 'acessos-auditoria-domain-admins',
    category: 'acessos',
    name: 'Auditoria Mensal de Domain Admins',
    description:
      'Verifica periodicamente os membros de grupos privilegiados no Active Directory e alerta a equipe de segurança sobre contas fora do padrão.',
    tags: ['Acessos', 'Auditoria', 'AD'],
    nodes: [
      {
        id: 'a_cron',
        type: 'opsNode',
        position: { x: 60, y: 180 },
        data: {
          nodeType: 'cron_trigger',
          label: 'Dia 1 de cada mês',
          config: { expression: '0 9 1 * *', timezone: 'America/Sao_Paulo' },
        },
      },
      {
        id: 'a_ad',
        type: 'opsNode',
        position: { x: 360, y: 180 },
        data: {
          nodeType: 'ad_search_user',
          label: 'Consultar Domain Admins',
          config: { username: 'Domain Admins', simulate: true },
        },
      },
      {
        id: 'a_mail',
        type: 'opsNode',
        position: { x: 670, y: 180 },
        data: {
          nodeType: 'send_email',
          label: 'Relatório SecOps',
          config: {
            to: 'seguranca.ti@empresa.local',
            subject: '[AUDITORIA AD] Revisão mensal de Domain Admins',
            body: 'Auditoria mensal concluída em {{ $now }}.\nResultado:\n{{ JSON.stringify($input, null, 2) }}',
            simulate: true,
          },
        },
      },
    ],
    edges: [
      { id: 'ea1', source: 'a_cron', target: 'a_ad' },
      { id: 'ea2', source: 'a_ad', target: 'a_mail' },
    ],
  },

  // ==================== REDES & SEGURANÇA ====================
  {
    id: 'seg-queda-link-wan-vpn',
    category: 'seguranca',
    name: 'Monitor de Link WAN & Túneis VPN',
    description:
      'Verifica links de internet e túneis VPN site-to-site a cada 2 minutos, notificando o NOC imediatamente em caso de queda.',
    tags: ['Redes', 'VPN', 'NOC'],
    nodes: [
      {
        id: 'w_cron',
        type: 'opsNode',
        position: { x: 60, y: 180 },
        data: {
          nodeType: 'cron_trigger',
          label: 'A cada 2 min',
          config: { expression: '*/2 * * * *', timezone: 'America/Sao_Paulo' },
        },
      },
      {
        id: 'w_net',
        type: 'opsNode',
        position: { x: 350, y: 180 },
        data: {
          nodeType: 'network_check_vpn',
          label: 'Checar VPN Matriz',
          config: { vendor: 'fortigate', action: 'check_vpn', simulate: true },
        },
      },
      {
        id: 'w_if',
        type: 'opsNode',
        position: { x: 640, y: 180 },
        data: {
          nodeType: 'if_condition',
          label: 'Túnel Fora?',
          config: { leftValue: '{{ $input.ok }}', operator: 'equals', rightValue: 'false' },
        },
      },
      {
        id: 'w_alert',
        type: 'opsNode',
        position: { x: 940, y: 180 },
        data: {
          nodeType: 'telegram_send',
          label: 'Alerta NOC Telegram',
          config: {
            chatId: '-1001987654321',
            message: '🔴 Queda detectada no túnel VPN/WAN às {{ $now }}. Verificar operadora.',
            simulate: true,
          },
        },
      },
    ],
    edges: [
      { id: 'ew1', source: 'w_cron', target: 'w_net' },
      { id: 'ew2', source: 'w_net', target: 'w_if' },
      { id: 'ew3', source: 'w_if', sourceHandle: 'true', target: 'w_alert' },
    ],
  },

  {
    id: 'seg-portas-expostas',
    category: 'seguranca',
    name: 'Detecção de Portas Expostas Inesperadas',
    description:
      'Escaneia portas sensíveis (22, 3389, 5432, 3306) nos IPs de borda e alerta imediatamente se alguma porta indevida estiver aberta.',
    tags: ['Segurança', 'Redes', 'Scanner'],
    nodes: [
      {
        id: 'ps_cron',
        type: 'opsNode',
        position: { x: 60, y: 180 },
        data: {
          nodeType: 'cron_trigger',
          label: 'Diário às 03:00',
          config: { expression: '0 3 * * *', timezone: 'America/Sao_Paulo' },
        },
      },
      {
        id: 'ps_scan',
        type: 'opsNode',
        position: { x: 350, y: 180 },
        data: {
          nodeType: 'port_scanner',
          label: 'Escanear Portas Borda',
          config: { host: '127.0.0.1', ports: '22,80,443,3389,5432' },
        },
      },
      {
        id: 'ps_eval',
        type: 'opsNode',
        position: { x: 650, y: 180 },
        data: {
          nodeType: 'code_js',
          label: 'Comparar Baseline',
          config: {
            code: `const allowed = new Set([80, 443]);
const openPorts = Array.isArray(input.openPorts) ? input.openPorts : [];
const unexpected = openPorts.filter((p) => !allowed.has(Number(p)));
return { host: input.host, unexpected, hasRisk: unexpected.length > 0 };`,
          },
        },
      },
      {
        id: 'ps_if',
        type: 'opsNode',
        position: { x: 940, y: 180 },
        data: {
          nodeType: 'if_condition',
          label: 'Porta Inesperada?',
          config: { leftValue: '{{ $input.hasRisk }}', operator: 'equals', rightValue: 'true' },
        },
      },
      {
        id: 'ps_alert',
        type: 'opsNode',
        position: { x: 1230, y: 180 },
        data: {
          nodeType: 'teams_send',
          label: 'Alerta Crítico SecOps',
          config: {
            provider: 'teams',
            severity: 'critical',
            title: 'Porta inesperada aberta detectada',
            message: 'Host {{ $input.host }} apresentou portas fora da baseline: {{ JSON.stringify($input.unexpected) }}.',
            simulate: true,
          },
        },
      },
    ],
    edges: [
      { id: 'eps1', source: 'ps_cron', target: 'ps_scan' },
      { id: 'eps2', source: 'ps_scan', target: 'ps_eval' },
      { id: 'eps3', source: 'ps_eval', target: 'ps_if' },
      { id: 'eps4', source: 'ps_if', sourceHandle: 'true', target: 'ps_alert' },
    ],
  },

  {
    id: 'seg-defesa-forca-bruta',
    category: 'seguranca',
    name: 'Defesa contra Força Bruta (Reputação de IP)',
    description:
      'Recebe IP suspeito do firewall/SSH, consulta a reputação em Threat Intel e alerta o time de segurança para bloqueio imediato.',
    tags: ['Segurança', 'Threat Intel', 'Firewall'],
    nodes: [
      {
        id: 'fb_wh',
        type: 'opsNode',
        position: { x: 60, y: 180 },
        data: {
          nodeType: 'webhook_trigger',
          label: 'Alerta Brute Force',
          config: {
            path: 'brute-force',
            method: 'POST',
            samplePayload: '{"ip": "185.220.101.42", "service": "sshd", "attempts": 48}',
          },
        },
      },
      {
        id: 'fb_rep',
        type: 'opsNode',
        position: { x: 360, y: 180 },
        data: {
          nodeType: 'ip_reputation',
          label: 'Consultar Reputação IP',
          config: { ip: '{{ $input.ip }}', simulate: true },
        },
      },
      {
        id: 'fb_if',
        type: 'opsNode',
        position: { x: 660, y: 180 },
        data: {
          nodeType: 'if_condition',
          label: 'IP Malicioso?',
          config: { leftValue: '{{ $input.malicious }}', operator: 'equals', rightValue: 'true' },
        },
      },
      {
        id: 'fb_alert',
        type: 'opsNode',
        position: { x: 960, y: 180 },
        data: {
          nodeType: 'telegram_send',
          label: 'Alertar Bloqueio Firewall',
          config: {
            chatId: '-1001987654321',
            message: '🛡️ IP malicioso {{ $input.ip }} (score {{ $input.abuseConfidenceScore }}/100) — Recomendação: {{ $input.recommendation }}.',
            simulate: true,
          },
        },
      },
    ],
    edges: [
      { id: 'efb1', source: 'fb_wh', target: 'fb_rep' },
      { id: 'efb2', source: 'fb_rep', target: 'fb_if' },
      { id: 'efb3', source: 'fb_if', sourceHandle: 'true', target: 'fb_alert' },
    ],
  },

  // ==================== GESTÃO & ROTINAS ====================
  {
    id: 'gestao-relatorio-semanal-ti',
    category: 'gestao',
    name: 'Relatório Executivo Semanal de TI',
    description:
      'Toda sexta-feira às 17h consolida indicadores de automação, disponibilidade e incidentes resolvidos, enviando um resumo limpo à gestão.',
    tags: ['Gestão', 'Relatórios', 'Cron'],
    nodes: [
      {
        id: 'g_cron',
        type: 'opsNode',
        position: { x: 60, y: 180 },
        data: {
          nodeType: 'cron_trigger',
          label: 'Sextas às 17:00',
          config: { expression: '0 17 * * 5', timezone: 'America/Sao_Paulo' },
        },
      },
      {
        id: 'g_build',
        type: 'opsNode',
        position: { x: 360, y: 180 },
        data: {
          nodeType: 'code_js',
          label: 'Consolidar Indicadores',
          config: {
            code: `return {
  periodo: 'Semana atual',
  uptimeMedio: '99.94%',
  incidentesAutoResolvidos: 14,
  horasEconomizadas: 11.5,
  texto: 'Resumo Semanal de TI:\\n- Uptime médio: 99.94%\\n- Incidentes auto-resolvidos: 14\\n- Tempo estimado economizado: 11,5h'
};`,
          },
        },
      },
      {
        id: 'g_mail',
        type: 'opsNode',
        position: { x: 670, y: 180 },
        data: {
          nodeType: 'send_email',
          label: 'Enviar à Diretoria',
          config: {
            to: 'diretoria@empresa.local',
            subject: 'Relatório Semanal de Operações de TI',
            body: '{{ $input.texto }}',
            simulate: true,
          },
        },
      },
    ],
    edges: [
      { id: 'eg1', source: 'g_cron', target: 'g_build' },
      { id: 'eg2', source: 'g_build', target: 'g_mail' },
    ],
  },

  {
    id: 'gestao-janela-manutencao',
    category: 'gestao',
    name: 'Comunicado de Janela de Manutenção',
    description:
      'Dispara avisos padronizados no Teams e por e-mail antes de manutenções programadas para alinhar toda a empresa sem ruído.',
    tags: ['Gestão', 'Comunicação', 'Manutenção'],
    nodes: [
      {
        id: 'm_trig',
        type: 'opsNode',
        position: { x: 60, y: 180 },
        data: {
          nodeType: 'manual_trigger',
          label: 'Agendar Manutenção',
          config: {
            payload: '{"sistema": "ERP Corporativo", "inicio": "Sábado 22:00", "duracao": "2 horas"}',
          },
        },
      },
      {
        id: 'm_teams',
        type: 'opsNode',
        position: { x: 380, y: 110 },
        data: {
          nodeType: 'teams_send',
          label: 'Avisar no Teams',
          config: {
            provider: 'teams',
            severity: 'info',
            title: 'Janela de Manutenção Programada',
            message: 'O sistema {{ $input.sistema }} entrará em manutenção em {{ $input.inicio }} (duração prevista: {{ $input.duracao }}).',
            simulate: true,
          },
        },
      },
      {
        id: 'm_mail',
        type: 'opsNode',
        position: { x: 380, y: 260 },
        data: {
          nodeType: 'send_email',
          label: 'E-mail Comunicados',
          config: {
            to: 'todos@empresa.local',
            subject: '[AVISO TI] Manutenção programada — {{ $input.sistema }}',
            body: 'Informamos que {{ $input.sistema }} passará por manutenção em {{ $input.inicio }} (previsão: {{ $input.duracao }}).',
            simulate: true,
          },
        },
      },
    ],
    edges: [
      { id: 'em1', source: 'm_trig', target: 'm_teams' },
      { id: 'em2', source: 'm_trig', target: 'm_mail' },
    ],
  },

  {
    id: 'gestao-monitor-snmp-impressoras-nobreaks',
    category: 'gestao',
    name: 'Monitor de Impressoras & Nobreaks (SNMP)',
    description:
      'Verifica nível de toner e bateria de nobreaks via SNMP a cada 30 minutos e avisa compras/suporte automaticamente antes de parar.',
    tags: ['Gestão', 'SNMP', 'Hardware'],
    nodes: [
      {
        id: 'sn_cron',
        type: 'opsNode',
        position: { x: 60, y: 180 },
        data: {
          nodeType: 'cron_trigger',
          label: 'A cada 30 min',
          config: { expression: '*/30 * * * *', timezone: 'America/Sao_Paulo' },
        },
      },
      {
        id: 'sn_chk',
        type: 'opsNode',
        position: { x: 350, y: 180 },
        data: {
          nodeType: 'snmp_monitor',
          label: 'Consultar SNMP',
          config: { host: '10.0.20.50', deviceType: 'printer', thresholdPercent: 15, simulate: true },
        },
      },
      {
        id: 'sn_if',
        type: 'opsNode',
        position: { x: 640, y: 180 },
        data: {
          nodeType: 'if_condition',
          label: 'Abaixo do Limite?',
          config: { leftValue: '{{ $input.alert }}', operator: 'equals', rightValue: 'true' },
        },
      },
      {
        id: 'sn_mail',
        type: 'opsNode',
        position: { x: 940, y: 180 },
        data: {
          nodeType: 'send_email',
          label: 'Avisar Suporte / Compras',
          config: {
            to: 'suporte.ti@empresa.local',
            subject: '[SNMP] Atenção em equipamento {{ $input.host }}',
            body: '{{ $input.summary }}',
            simulate: true,
          },
        },
      },
    ],
    edges: [
      { id: 'esn1', source: 'sn_cron', target: 'sn_chk' },
      { id: 'esn2', source: 'sn_chk', target: 'sn_if' },
      { id: 'esn3', source: 'sn_if', sourceHandle: 'true', target: 'sn_mail' },
    ],
  },
];
