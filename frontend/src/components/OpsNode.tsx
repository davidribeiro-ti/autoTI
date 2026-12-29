import { Handle, Position, type NodeProps } from '@xyflow/react';
import { CheckCircle2, Pin, XCircle } from 'lucide-react';
import { NodeIcon } from './icons';
import type { NodeCatalogItem, NodeCategory, OpsFlowNode } from '../types';

export interface OpsNodeMetaContext {
  catalogMap: Record<string, NodeCatalogItem>;
  categoryMap: Record<string, NodeCategory>;
}

let sharedMeta: OpsNodeMetaContext = { catalogMap: {}, categoryMap: {} };

export function setOpsNodeMeta(meta: OpsNodeMetaContext) {
  sharedMeta = meta;
}

function getPreview(nodeType: string, config: Record<string, unknown>): string {
  switch (nodeType) {
    case 'webhook_trigger':
      return `${config.method || 'POST'} /webhook/${config.path || 'default'}`;
    case 'cron_trigger':
      return String(config.expression || '*/5 * * * *');
    case 'form_trigger':
      return `/form/${config.slug || 'default'}`;
    case 'imap_trigger':
      return `IMAP · ${config.host || '-'} (${config.mailbox || 'INBOX'})`;
    case 'health_check':
    case 'monitor_http':
      return `HTTP · ${String(config.target || '')}`;
    case 'monitor_tcp_dns':
      return `${String(config.mode || 'tcp').toUpperCase()} · ${config.target || ''}${config.mode === 'tcp' ? `:${config.port || 443}` : ''}`;
    case 'ssh_command':
      return `${config.username || 'root'}@${config.host || 'host'}${config.simulate ? ' (sim)' : ''}`;
    case 'local_shell':
      return String(config.command || 'shell');
    case 'sql_query':
    case 'sql_select':
    case 'sql_execute':
      return `${config.databaseFile || ':memory:'}`;
    case 'if_condition':
      return `${config.leftValue || '?'} ${config.operator || '='} ${config.rightValue || ''}`;
    case 'switch_router':
      return `Switch (${config.value || '?'})`;
    case 'http_request':
      return `${config.method || 'GET'} ${config.url || ''}`;
    case 'send_email':
      return `Para: ${config.to || '-'}${config.simulate ? ' (sim)' : ''}`;
    case 'chat_alert':
      return `${String(config.provider || 'teams').toUpperCase()} · ${config.severity || 'info'}`;
    case 'slack_send':
      return `Slack · ${config.severity || 'info'}`;
    case 'teams_send':
      return `Teams · ${config.severity || 'info'}`;
    case 'telegram_bot':
    case 'telegram_send':
      return `Chat ${config.chatId || '-'}${config.simulate ? ' (sim)' : ''}`;
    case 'telegram_get_updates':
      return `Puxar até ${config.limit || 10} msgs`;
    case 'whatsapp_message':
      return `${config.provider || 'evolution'} · ${config.to || '-'}`;
    case 'discord_webhook':
      return `${config.username || 'Discord'} · ${config.severity || 'info'}`;
    case 'ad_ldap':
    case 'ad_search_user':
      return `Consultar · ${config.username || '-'}`;
    case 'ad_manage_user':
      return `${config.action || 'create_user'} · ${config.username || '-'}`;
    case 'ad_manage_group':
      return `${config.groupName || 'grupo'} · ${config.username || '-'}`;
    case 'itsm_ticket':
    case 'itsm_create_ticket':
      return `Abrir · ${String(config.platform || 'glpi').toUpperCase()} (${config.priority || 'Alta'})`;
    case 'itsm_get_tickets':
      return `Listar · ${String(config.platform || 'glpi').toUpperCase()} (${config.statusFilter || 'open'})`;
    case 'itsm_update_ticket':
      return `Atualizar · ${config.ticketId || '-'}`;
    case 'zabbix_action':
    case 'zabbix_get_alerts':
      return `Zabbix · ${config.action || 'get_problems'}`;
    case 'zabbix_ack_event':
      return `Ack evento #${config.eventId || '-'}`;
    case 'ssl_check':
      return `TLS ${config.host || '-'}:${config.port || 443}`;
    case 'docker_control':
    case 'docker_list_logs':
    case 'docker_control_state':
      return `docker ${config.action || 'ps'} ${config.container || ''}`.trim();
    case 'proxmox_vm':
    case 'proxmox_list_vms':
      return `PVE ${config.nodeName || 'pve01'} · Listar VMs`;
    case 'proxmox_snapshot':
      return `Snapshot VM ${config.vmid || ''} (${config.snapshotName || ''})`;
    case 'proxmox_power':
      return `VM ${config.vmid || ''} · ${config.action || 'start'}`;
    case 'port_scanner':
      return `${config.host || 'host'} · portas ${config.ports || ''}`;
    case 'wake_on_lan':
      return `MAC ${config.macAddress || '-'}`;
    case 'file_ops':
    case 'file_read_search':
    case 'file_write_append':
      return `${config.operation || 'read_tail'} · ${config.filePath || ''}`;
    case 'storage_backup':
    case 'backup_upload':
      return `Enviar · ${config.bucket || 'backups'}/${config.objectKey || ''}`;
    case 'backup_list_verify':
      return `Validar · backups/${config.bucket || 'backups-ti'}`;
    case 'network_device':
    case 'network_check_links':
      return `WAN · ${String(config.vendor || 'mikrotik').toUpperCase()}`;
    case 'network_check_vpn':
      return `${config.action || 'check_vpn'} · ${String(config.vendor || 'mikrotik').toUpperCase()}`;
    case 'parse_text':
      return `${config.mode || 'regex'} · ${config.pattern || config.delimiter || ''}`;
    case 'github_pull':
      return `Puxar ${config.resource || 'commits'} · ${config.repo || ''}`;
    case 'github_send':
    case 'github_gitlab':
      return `${config.mode === 'commit_file' ? 'Commit' : 'Issue'} · ${config.repo || ''}`;
    case 'github_trigger_ci':
      return `CI ${config.workflowFile || 'deploy.yml'} · ${config.repo || ''}`;
    case 'm365_entra':
    case 'm365_get_user':
      return `Consultar · ${config.userPrincipalName || '-'}`;
    case 'm365_block_revoke':
      return `${config.action || 'block_user'} · ${config.userPrincipalName || '-'}`;
    case 'm365_assign_license':
      return `Licença ${config.licenseSku || ''} · ${config.userPrincipalName || '-'}`;
    case 'ai_assistant':
    case 'ai_diagnose_log':
      return `Diagnóstico · ${String(config.provider || 'gemini').toUpperCase()}`;
    case 'ai_classify_ticket':
      return `Classificar · ${String(config.provider || 'gemini').toUpperCase()}`;
    case 'sub_workflow':
      return `Sub-fluxo · ${config.targetWorkflow || '-'}`;
    case 'whois_ip':
      return `Rede · ${config.target || '-'}`;
    case 'delay':
      return `Aguardar ${config.seconds ?? 1}s`;
    case 'code_js':
      return 'JavaScript Sandbox';
    case 'set_transform':
      return 'Transformação JSON';
    case 'manual_trigger':
      return 'Disparo Manual';
    default:
      return nodeType;
  }
}

function getCategoryAccent(categoryId?: string): string {
  switch (categoryId) {
    case 'triggers':
      return 'var(--brand-dark)';
    case 'infra':
      return 'var(--brand-primary)';
    case 'logic':
      return 'color-mix(in srgb, var(--brand-primary) 75%, var(--brand-border))';
    case 'communication':
      return 'color-mix(in srgb, var(--brand-primary) 55%, var(--brand-border))';
    case 'itsm':
      return 'color-mix(in srgb, var(--brand-dark) 85%, #111827)';
    default:
      return 'var(--brand-primary)';
  }
}

export function OpsNode({ data, selected }: NodeProps<OpsFlowNode>) {
  const catalog = sharedMeta.catalogMap[data.nodeType];
  const accent = getCategoryAccent(catalog?.category);
  const step = data.executionStep;
  const isIf = data.nodeType === 'if_condition';
  const isSwitch = data.nodeType === 'switch_router';
  const isTrigger = Boolean(catalog?.isTrigger);

  return (
    <div
      className={`group relative min-w-[248px] max-w-[280px] rounded-lg bg-white border transition-colors shadow-[var(--shadow-sm)] overflow-visible ${
        selected
          ? 'border-[#348315] ring-2 ring-[#D8E987]'
          : step?.status === 'error'
          ? 'border-[#B91C1C]'
          : step?.status === 'success'
          ? 'border-[#4EA427]'
          : 'border-[#BEC383] hover:border-[#4EA427]'
      }`}
    >
      {/* Left Hardware-Grade Category Rail */}
      <div
        className="absolute left-0 top-2 bottom-2 w-[3.5px] rounded-r-full"
        style={{ backgroundColor: accent }}
      />

      {/* Input Handle (hidden for Triggers) */}
      {!isTrigger && (
        <Handle
          type="target"
          position={Position.Left}
          style={{ borderColor: 'var(--brand-dark)', backgroundColor: 'var(--bg-panel)' }}
          className="!-left-[6px] !w-3 !h-3 !border-2 transition-transform hover:!scale-125"
        />
      )}

      <div className="py-3 pl-4 pr-3.5">
        <div className="flex items-start gap-2.5">
          <div className="icon-tile flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-[#E2E7CE] bg-[#F7F9F1]">
            <NodeIcon name={catalog?.icon} className="w-5 h-5" />
          </div>

          <div className="min-w-0 flex-1">
            <div className="flex items-center justify-between gap-1">
              <div className="truncate text-xs font-bold tracking-tight text-[#1F291A]">
                {data.label || catalog?.label || data.nodeType}
              </div>
              <div className="flex items-center gap-1 shrink-0">
                {data.pinEnabled && (
                  <span
                    title="Dados de saída fixados (Pin Data ativo)"
                    className="inline-flex items-center rounded bg-[#FEF3C7] border border-[#F59E0B]/50 p-0.5 text-[#B45309]"
                  >
                    <Pin className="w-2.5 h-2.5" />
                  </span>
                )}
                {step && (
                  <span
                    className={`tabular-nums inline-flex items-center gap-0.5 rounded px-1.5 py-0.5 font-mono text-[10px] font-semibold shrink-0 ${
                      step.status === 'success'
                        ? 'bg-[#D8E987] text-[#348315]'
                        : 'bg-[#FEE2E2] text-[#991B1B]'
                    }`}
                  >
                    {step.status === 'success' ? (
                      <CheckCircle2 className="w-3 h-3" />
                    ) : (
                      <XCircle className="w-3 h-3" />
                    )}
                    {step.durationMs}ms
                  </span>
                )}
              </div>
            </div>
            <div className="mt-0.5 truncate text-[10px] text-[#56634E]">
              {catalog?.label || data.nodeType}
            </div>
          </div>
        </div>

        <div className="mt-2.5 rounded-md bg-[#F7F9F1] border border-[#E2E7CE] px-2.5 py-1 text-[11px] font-mono text-[#34402D] truncate">
          {getPreview(data.nodeType, data.config || {})}
        </div>
      </div>

      {/* Dedicated Output Rows for Multi-Branch Nodes (zero overlap) */}
      {isIf ? (
        <div className="border-t border-[#E2E7CE] bg-[#F7F9F1]/60 rounded-b-[11px] divide-y divide-[#E2E7CE]/70">
          <div className="relative flex items-center justify-end px-3 py-1.5">
            <span className="rounded bg-[#D8E987] border border-[#4EA427]/40 px-1.5 py-0.5 text-[9px] font-bold uppercase text-[#348315]">
              True
            </span>
            <Handle
              id="true"
              type="source"
              position={Position.Right}
              style={{ backgroundColor: 'var(--brand-primary)', borderColor: 'var(--bg-panel)' }}
              className="!right-[-6px] !w-3 !h-3 !border-2"
            />
          </div>
          <div className="relative flex items-center justify-end px-3 py-1.5">
            <span className="rounded bg-white border border-[#BEC383] px-1.5 py-0.5 text-[9px] font-bold uppercase text-[#56634E]">
              False
            </span>
            <Handle
              id="false"
              type="source"
              position={Position.Right}
              style={{ backgroundColor: 'var(--brand-border)', borderColor: 'var(--bg-panel)' }}
              className="!right-[-6px] !w-3 !h-3 !border-2"
            />
          </div>
        </div>
      ) : isSwitch ? (
        <div className="border-t border-[#E2E7CE] bg-[#F7F9F1]/60 rounded-b-[11px] divide-y divide-[#E2E7CE]/70">
          {[
            { id: 'case1', label: String(data.config?.case1 || 'Caso 1'), color: 'var(--brand-dark)' },
            { id: 'case2', label: String(data.config?.case2 || 'Caso 2'), color: 'var(--brand-primary)' },
            { id: 'case3', label: String(data.config?.case3 || 'Caso 3'), color: 'color-mix(in srgb, var(--brand-primary) 65%, var(--brand-border))' },
            { id: 'default', label: 'Padrão', color: 'var(--brand-border)' },
          ].map((h) => (
            <div key={h.id} className="relative flex items-center justify-end px-3 py-1.5">
              <span className="max-w-[140px] truncate rounded bg-white border border-[#BEC383] px-1.5 py-0.5 text-[9px] font-bold uppercase text-[#34402D]">
                {h.label}
              </span>
              <Handle
                id={h.id}
                type="source"
                position={Position.Right}
                style={{ backgroundColor: h.color, borderColor: 'var(--bg-panel)' }}
                className="!right-[-6px] !w-3 !h-3 !border-2"
              />
            </div>
          ))}
        </div>
      ) : (
        <Handle
          type="source"
          position={Position.Right}
          style={{ backgroundColor: 'var(--brand-primary)', borderColor: 'var(--bg-panel)' }}
          className="!w-3 !h-3 !border-2 transition-colors"
        />
      )}
    </div>
  );
}
