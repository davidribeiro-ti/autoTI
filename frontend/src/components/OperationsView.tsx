import React, { useEffect, useMemo, useState } from 'react';
import {
  Activity,
  Check,
  Clock,
  Copy,
  Download,
  FileText,
  Flame,
  Loader2,
  Plus,
  RefreshCw,
  Search,
  Server,
  ShieldCheck,
  Trash2,
  X,
  XCircle,
} from 'lucide-react';
import { api } from '../api';
import type {
  ApprovalRecord,
  AssetRecord,
  AuditLogRecord,
  DedupEntryRecord,
  MaintenanceWindowRecord,
} from '../types';

type OpsTab = 'approvals' | 'assets' | 'governance' | 'audit';

interface OperationsViewProps {
  initialTab?: OpsTab;
  onPendingApprovalsChange?: (count: number) => void;
  onOpenWorkflow: (workflowId: string) => void;
  onNotify: (msg: string, type?: 'success' | 'error' | 'info') => void;
}

const DAY_LABELS = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'];

const MODE_LABELS: Record<MaintenanceWindowRecord['mode'], string> = {
  block_destructive: 'Bloquear ações destrutivas',
  silence_alerts: 'Silenciar alertas',
  block_all: 'Bloquear todas execuções',
};

export const OperationsView: React.FC<OperationsViewProps> = ({
  initialTab = 'approvals',
  onPendingApprovalsChange,
  onOpenWorkflow,
  onNotify,
}) => {
  const [tab, setTab] = useState<OpsTab>(initialTab);
  const [loading, setLoading] = useState(true);

  const [approvals, setApprovals] = useState<ApprovalRecord[]>([]);
  const [approvalNotes, setApprovalNotes] = useState<Record<string, string>>({});
  const [decidingId, setDecidingId] = useState<string | null>(null);

  const [assets, setAssets] = useState<AssetRecord[]>([]);
  const [pingingId, setPingingId] = useState<string | null>(null);
  const [pingResults, setPingResults] = useState<Record<string, { ok: boolean; message: string }>>({});
  const [assetModalOpen, setAssetModalOpen] = useState(false);
  const [assetDraft, setAssetDraft] = useState<Partial<AssetRecord>>({
    name: '',
    category: 'servidor',
    identifier: '',
    owner: '',
    vendor: '',
    environment: 'producao',
    status: 'ativo',
    expiresAt: '',
    notes: '',
  });

  const [windows, setWindows] = useState<MaintenanceWindowRecord[]>([]);
  const [activeWindowNow, setActiveWindowNow] = useState<MaintenanceWindowRecord | null>(null);
  const [dedupEntries, setDedupEntries] = useState<DedupEntryRecord[]>([]);
  const [windowModalOpen, setWindowModalOpen] = useState(false);
  const [windowDraft, setWindowDraft] = useState<Partial<MaintenanceWindowRecord>>({
    name: '',
    days: [1, 2, 3, 4, 5],
    startTime: '08:00',
    endTime: '18:00',
    mode: 'block_destructive',
    active: true,
    notes: '',
  });

  const [auditLogs, setAuditLogs] = useState<AuditLogRecord[]>([]);
  const [auditSearch, setAuditSearch] = useState('');
  const [auditCategory, setAuditCategory] = useState('all');

  const loadAll = async () => {
    setLoading(true);
    try {
      const [aprData, assetData, mwData, dedupData, auditData] = await Promise.all([
        api.listApprovals(),
        api.listAssets(),
        api.listMaintenanceWindows(),
        api.listDedupEntries(),
        api.listAuditLogs(250),
      ]);
      setApprovals(aprData);
      onPendingApprovalsChange?.(aprData.filter((a) => a.status === 'pending').length);
      setAssets(assetData);
      setWindows(mwData.windows);
      setActiveWindowNow(mwData.activeNow);
      setDedupEntries(dedupData);
      setAuditLogs(auditData);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Erro ao carregar Operações.', 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAll();
  }, []);

  const pendingCount = useMemo(
    () => approvals.filter((a) => a.status === 'pending').length,
    [approvals]
  );

  const handleDecide = async (id: string, decision: 'approved' | 'rejected') => {
    setDecidingId(id);
    try {
      const res = await api.decideApproval(id, {
        decision,
        note: approvalNotes[id] || '',
      });
      onNotify(
        decision === 'approved'
          ? res.resumedExecution
            ? `Aprovado e fluxo retomado (${res.resumedExecution.status}).`
            : 'Solicitação aprovada com registro na auditoria.'
          : 'Solicitação recusada e registrada na auditoria.',
        decision === 'approved' ? 'success' : 'info'
      );
      await loadAll();
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Erro ao registrar decisão.', 'error');
    } finally {
      setDecidingId(null);
    }
  };

  const handlePingAsset = async (asset: AssetRecord) => {
    setPingingId(asset.id);
    try {
      const res = await api.pingAsset(asset.id);
      setPingResults((prev) => ({ ...prev, [asset.id]: { ok: res.ok, message: res.message } }));
    } catch (err) {
      setPingResults((prev) => ({
        ...prev,
        [asset.id]: { ok: false, message: err instanceof Error ? err.message : 'Falha no teste' },
      }));
    } finally {
      setPingingId(null);
    }
  };

  const handleSaveAsset = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await api.saveAsset(assetDraft);
      setAssetModalOpen(false);
      onNotify('Ativo salvo no inventário CMDB.', 'success');
      await loadAll();
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Erro ao salvar ativo.', 'error');
    }
  };

  const handleDeleteAsset = async (id: string) => {
    await api.deleteAsset(id);
    onNotify('Ativo removido.', 'info');
    await loadAll();
  };

  const handleSaveWindow = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await api.saveMaintenanceWindow(windowDraft);
      setWindowModalOpen(false);
      onNotify('Janela de manutenção salva.', 'success');
      await loadAll();
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Erro ao salvar janela.', 'error');
    }
  };

  const handleToggleWindow = async (win: MaintenanceWindowRecord) => {
    await api.saveMaintenanceWindow({ ...win, active: !win.active });
    onNotify(`Janela "${win.name}" ${!win.active ? 'ativada' : 'pausada'}.`, 'info');
    await loadAll();
  };

  const handleDeleteWindow = async (id: string) => {
    await api.deleteMaintenanceWindow(id);
    onNotify('Janela removida.', 'info');
    await loadAll();
  };

  const handleCopySnippet = (text: string) => {
    navigator.clipboard.writeText(text).catch(() => {});
    onNotify(`Copiado: ${text}`, 'info');
  };

  const filteredAudit = useMemo(() => {
    const q = auditSearch.trim().toLowerCase();
    return auditLogs.filter((l) => {
      if (auditCategory !== 'all' && l.category !== auditCategory) return false;
      if (!q) return true;
      return (
        l.actor.toLowerCase().includes(q) ||
        l.action.toLowerCase().includes(q) ||
        l.target.toLowerCase().includes(q) ||
        l.details.toLowerCase().includes(q)
      );
    });
  }, [auditLogs, auditSearch, auditCategory]);

  return (
    <div className="flex-1 w-full min-w-0 h-full overflow-y-auto bg-[#F7F9F1]">
      <div className="w-full min-h-full px-6 lg:px-8 py-6 space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-[#1F291A]">Operações & Governança</h1>
          <p className="mt-1 text-sm text-[#5A6754]">
            Aprovações humanas, inventário CMDB, janelas de manutenção, anti-flood e trilha de auditoria.
          </p>
        </div>
        <button
          type="button"
          onClick={loadAll}
          className="inline-flex h-9 items-center gap-2 rounded-lg border border-[#D7E0D1] bg-white px-3.5 text-xs font-medium text-[#1F291A] hover:bg-[#F7F9F1] transition-colors self-start sm:self-auto"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
          Atualizar
        </button>
      </div>

      {/* Tabs */}
      <div className="flex items-center gap-1 border-b border-[#E2E7CE] overflow-x-auto">
        {(
          [
            { id: 'approvals', label: 'Aprovações', icon: ShieldCheck, badge: pendingCount },
            { id: 'assets', label: 'Ativos (CMDB)', icon: Server, badge: assets.length },
            { id: 'governance', label: 'Janelas & Anti-Flood', icon: Clock, badge: dedupEntries.length },
            { id: 'audit', label: 'Auditoria', icon: FileText, badge: 0 },
          ] as const
        ).map((item) => {
          const Icon = item.icon;
          const active = tab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setTab(item.id)}
              className={`inline-flex items-center gap-2 border-b-2 px-4 py-2.5 text-xs font-medium whitespace-nowrap transition-colors ${
                active
                  ? 'border-[#4EA427] text-[#1F291A]'
                  : 'border-transparent text-[#5A6754] hover:text-[#1F291A]'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              <span>{item.label}</span>
              {item.badge > 0 && (
                <span
                  className={`rounded-full px-1.5 py-0.5 text-[10px] font-semibold ${
                    item.id === 'approvals'
                      ? 'bg-[#4EA427] text-white'
                      : 'bg-[#F7F9F1] text-[#5A6754] border border-[#E2E7CE]'
                  }`}
                >
                  {item.badge}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {/* TAB 1: APPROVALS */}
      {tab === 'approvals' && (
        <div className="space-y-3">
          {approvals.length === 0 ? (
            <div className="rounded-xl border border-dashed border-[#D7E0D1] bg-white p-12 text-center text-sm text-[#5A6754]">
              Nenhuma solicitação de aprovação registrada. Adicione o nó <strong>Aprovação Humana</strong> em qualquer fluxo crítico.
            </div>
          ) : (
            approvals.map((apr) => {
              const isPending = apr.status === 'pending';
              const cleanPayload = Object.fromEntries(
                Object.entries(apr.payload || {}).filter(([k]) => k !== '_resume')
              );
              return (
                <div
                  key={apr.id}
                  className="rounded-xl border border-[#E2E7CE] bg-white p-5 space-y-3"
                >
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="space-y-1">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span
                          className={`inline-flex items-center rounded-md px-2 py-0.5 text-[11px] font-medium ${
                            apr.status === 'pending'
                              ? 'bg-amber-500/15 text-amber-700 border border-amber-500/30'
                              : apr.status === 'approved'
                              ? 'bg-[#4EA427]/15 text-[#348315] border border-[#4EA427]/30'
                              : 'bg-red-500/15 text-red-700 border border-red-500/30'
                          }`}
                        >
                          {apr.status === 'pending'
                            ? 'Pendente'
                            : apr.status === 'approved'
                            ? 'Aprovado'
                            : 'Recusado'}
                        </span>
                        <span className="text-[11px] uppercase tracking-wider font-medium text-[#7A8873]">
                          {apr.category} · prioridade {apr.priority}
                        </span>
                      </div>
                      <h3 className="text-sm font-semibold text-[#1F291A]">{apr.title}</h3>
                      {apr.description && (
                        <p className="text-xs text-[#5A6754] leading-relaxed">{apr.description}</p>
                      )}
                      <div className="text-[11px] text-[#7A8873]">
                        Solicitado por <strong>{apr.requestedBy}</strong> em{' '}
                        {new Date(apr.createdAt).toLocaleString('pt-BR')}
                        {apr.workflowId && (
                          <>
                            {' · '}
                            <button
                              type="button"
                              onClick={() => onOpenWorkflow(apr.workflowId!)}
                              className="underline hover:text-[#1F291A]"
                            >
                              Abrir fluxo
                            </button>
                          </>
                        )}
                      </div>
                    </div>
                  </div>

                  {Object.keys(cleanPayload).length > 0 && (
                    <pre className="rounded-lg border border-[#E2E7CE] bg-[#F7F9F1] p-3 text-[11px] font-mono text-[#1F291A] overflow-x-auto">
                      {JSON.stringify(cleanPayload, null, 2)}
                    </pre>
                  )}

                  {isPending ? (
                    <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 pt-1">
                      <input
                        type="text"
                        value={approvalNotes[apr.id] || ''}
                        onChange={(e) =>
                          setApprovalNotes((prev) => ({ ...prev, [apr.id]: e.target.value }))
                        }
                        placeholder="Justificativa / observação da mudança (opcional)..."
                        className="h-9 flex-1 rounded-lg border border-[#D7E0D1] bg-white px-3 text-xs text-[#1F291A] focus:border-[#4EA427] focus:outline-none"
                      />
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          disabled={decidingId === apr.id}
                          onClick={() => handleDecide(apr.id, 'rejected')}
                          className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-red-300 bg-white px-3.5 text-xs font-medium text-red-600 hover:bg-red-50 disabled:opacity-50"
                        >
                          <XCircle className="w-3.5 h-3.5" />
                          Recusar
                        </button>
                        <button
                          type="button"
                          disabled={decidingId === apr.id}
                          onClick={() => handleDecide(apr.id, 'approved')}
                          className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#4EA427] px-4 text-xs font-semibold text-white hover:bg-[#348315] disabled:opacity-50"
                        >
                          {decidingId === apr.id ? (
                            <Loader2 className="w-3.5 h-3.5 animate-spin" />
                          ) : (
                            <Check className="w-3.5 h-3.5" />
                          )}
                          Aprovar e Retomar
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div className="text-xs text-[#5A6754] pt-1 border-t border-[#E2E7CE]/70">
                      Decidido por <strong>{apr.decidedBy || 'Admin'}</strong>
                      {apr.decidedAt ? ` em ${new Date(apr.decidedAt).toLocaleString('pt-BR')}` : ''}
                      {apr.decisionNote ? ` — "${apr.decisionNote}"` : ''}
                    </div>
                  )}
                </div>
              );
            })
          )}
        </div>
      )}

      {/* TAB 2: ASSETS (CMDB) */}
      {tab === 'assets' && (
        <div className="space-y-4">
          <div className="flex items-center justify-between gap-3">
            <p className="text-xs text-[#5A6754]">
              Use a variável <code className="rounded bg-[#F7F9F1] px-1.5 py-0.5 font-mono text-[#348315]">{'{{ $assets.<slug>.identifier }}'}</code> em qualquer nó para centralizar IPs e domínios.
            </p>
            <button
              type="button"
              onClick={() => {
                setAssetDraft({
                  name: '',
                  category: 'servidor',
                  identifier: '',
                  owner: '',
                  vendor: '',
                  environment: 'producao',
                  status: 'ativo',
                  expiresAt: '',
                  notes: '',
                });
                setAssetModalOpen(true);
              }}
              className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-[#4EA427] px-3.5 text-xs font-semibold text-white hover:bg-[#348315] shrink-0"
            >
              <Plus className="w-3.5 h-3.5" />
              Novo Ativo
            </button>
          </div>

          <div className="rounded-xl border border-[#E2E7CE] bg-white overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-[#E2E7CE] bg-[#F7F9F1] text-[11px] font-semibold uppercase tracking-wider text-[#5A6754]">
                  <th className="px-4 py-3">Ativo</th>
                  <th className="px-4 py-3">Host / Identificador</th>
                  <th className="px-4 py-3">Ambiente</th>
                  <th className="px-4 py-3">Variável nos Fluxos</th>
                  <th className="px-4 py-3 text-right">Ações</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E2E7CE]/70 text-xs">
                {assets.map((a) => {
                  const ping = pingResults[a.id];
                  return (
                    <tr key={a.id} className="hover:bg-[#F7F9F1]/60 transition-colors">
                      <td className="px-4 py-3">
                        <div className="font-medium text-[#1F291A]">{a.name}</div>
                        <div className="text-[11px] text-[#7A8873]">
                          {a.category} · {a.owner || 'TI'}
                          {a.expiresAt ? ` · vence ${a.expiresAt}` : ''}
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        <div className="font-mono text-xs text-[#1F291A]">{a.identifier || '—'}</div>
                        {ping && (
                          <div className={`text-[11px] mt-0.5 ${ping.ok ? 'text-[#348315]' : 'text-red-500'}`}>
                            {ping.message}
                          </div>
                        )}
                      </td>
                      <td className="px-4 py-3">
                        <span className="inline-flex rounded-md border border-[#E2E7CE] bg-[#F7F9F1] px-2 py-0.5 text-[11px] text-[#5A6754]">
                          {a.environment}
                        </span>
                      </td>
                      <td className="px-4 py-3">
                        {a.templateVar && (
                          <button
                            type="button"
                            onClick={() => handleCopySnippet(a.templateVar!)}
                            className="inline-flex items-center gap-1.5 rounded-md border border-[#E2E7CE] bg-[#F7F9F1] px-2 py-1 font-mono text-[11px] text-[#348315] hover:border-[#4EA427]"
                            title="Copiar expressão"
                          >
                            <span className="max-w-[200px] truncate">{a.templateVar}</span>
                            <Copy className="w-3 h-3 shrink-0" />
                          </button>
                        )}
                      </td>
                      <td className="px-4 py-3 text-right">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            disabled={pingingId === a.id}
                            onClick={() => handlePingAsset(a)}
                            className="inline-flex h-7 items-center gap-1 rounded-md border border-[#D7E0D1] bg-white px-2.5 text-[11px] font-medium text-[#1F291A] hover:bg-[#F7F9F1]"
                          >
                            {pingingId === a.id ? (
                              <Loader2 className="w-3 h-3 animate-spin" />
                            ) : (
                              <Activity className="w-3 h-3 text-[#4EA427]" />
                            )}
                            Testar
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDeleteAsset(a.id)}
                            className="inline-flex h-7 w-7 items-center justify-center rounded-md text-[#7A8873] hover:text-red-600 hover:bg-red-50"
                            title="Remover ativo"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 3: MAINTENANCE WINDOWS & ANTI-FLOOD */}
      {tab === 'governance' && (
        <div className="space-y-6">
          {activeWindowNow && (
            <div className="flex items-center justify-between gap-3 rounded-xl border border-amber-500/40 bg-amber-500/10 px-4 py-3 text-xs text-amber-800">
              <div className="flex items-center gap-2 font-medium">
                <Clock className="w-4 h-4 shrink-0" />
                <span>
                  Janela ativa agora: <strong>{activeWindowNow.name}</strong> ({activeWindowNow.startTime}–
                  {activeWindowNow.endTime}) — {MODE_LABELS[activeWindowNow.mode]}.
                </span>
              </div>
            </div>
          )}

          {/* Maintenance Windows */}
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-sm font-semibold text-[#1F291A]">Janelas de Manutenção & Freeze</h2>
                <p className="text-xs text-[#5A6754]">
                  Proteja a produção impedindo ações destrutivas ou silenciando alertas automáticos em horários definidos.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setWindowModalOpen(true)}
                className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-[#4EA427] px-3.5 text-xs font-semibold text-white hover:bg-[#348315]"
              >
                <Plus className="w-3.5 h-3.5" />
                Nova Janela
              </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {windows.map((w) => (
                <div
                  key={w.id}
                  className="rounded-xl border border-[#E2E7CE] bg-white p-4 flex flex-col justify-between gap-3"
                >
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <h3 className="text-sm font-semibold text-[#1F291A]">{w.name}</h3>
                      <button
                        type="button"
                        role="switch"
                        aria-checked={w.active}
                        onClick={() => handleToggleWindow(w)}
                        className={`relative inline-flex h-5 w-9 shrink-0 items-center rounded-full transition-colors ${
                          w.active ? 'bg-[#4EA427]' : 'bg-[#D7E0D1]'
                        }`}
                      >
                        <span
                          className={`inline-block h-3.5 w-3.5 transform rounded-full bg-white transition-transform ${
                            w.active ? 'translate-x-4.5' : 'translate-x-1'
                          }`}
                        />
                      </button>
                    </div>
                    <div className="mt-1.5 flex items-center gap-2 text-xs text-[#5A6754]">
                      <span className="font-mono font-medium text-[#1F291A]">
                        {w.startTime} – {w.endTime}
                      </span>
                      <span>·</span>
                      <span>{w.days.map((d) => DAY_LABELS[d]).join(', ')}</span>
                    </div>
                    <div className="mt-2 inline-flex rounded-md border border-[#E2E7CE] bg-[#F7F9F1] px-2 py-0.5 text-[11px] font-medium text-[#348315]">
                      {MODE_LABELS[w.mode]}
                    </div>
                    {w.notes && <p className="mt-2 text-xs text-[#5A6754]">{w.notes}</p>}
                  </div>
                  <div className="flex justify-end border-t border-[#E2E7CE]/70 pt-2">
                    <button
                      type="button"
                      onClick={() => handleDeleteWindow(w.id)}
                      className="text-xs text-[#7A8873] hover:text-red-600"
                    >
                      Remover
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Anti-Flood Cooldowns */}
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-sm font-semibold text-[#1F291A]">Anti-Flood (Cooldowns Ativos)</h2>
                <p className="text-xs text-[#5A6754]">
                  Ative em qualquer fluxo no Editor (Opções → Anti-Flood) para evitar chamados e alertas duplicados.
                </p>
              </div>
              {dedupEntries.length > 0 && (
                <button
                  type="button"
                  onClick={async () => {
                    await api.clearDedupEntries();
                    onNotify('Cooldowns limpos.', 'info');
                    await loadAll();
                  }}
                  className="text-xs font-medium text-red-600 hover:underline"
                >
                  Limpar todos
                </button>
              )}
            </div>

            {dedupEntries.length === 0 ? (
              <div className="rounded-xl border border-dashed border-[#D7E0D1] bg-white p-8 text-center text-xs text-[#5A6754]">
                <Flame className="w-5 h-5 mx-auto mb-2 text-[#7A8873]" />
                Nenhum alerta em cooldown no momento.
              </div>
            ) : (
              <div className="rounded-xl border border-[#E2E7CE] bg-white divide-y divide-[#E2E7CE]/70">
                {dedupEntries.map((d) => (
                  <div key={d.dedupKey} className="flex items-center justify-between gap-3 px-4 py-3 text-xs">
                    <div>
                      <div className="font-medium text-[#1F291A]">{d.workflowName || d.workflowId}</div>
                      <div className="font-mono text-[11px] text-[#5A6754]">
                        Chave: {d.dedupKey} · {d.suppressedCount} suprimido(s) · expira{' '}
                        {new Date(d.expiresAt).toLocaleTimeString('pt-BR')}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={async () => {
                        await api.deleteDedupEntry(d.dedupKey);
                        await loadAll();
                      }}
                      className="rounded-md border border-[#D7E0D1] px-2.5 py-1 text-[11px] text-[#1F291A] hover:bg-[#F7F9F1]"
                    >
                      Liberar agora
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 4: AUDIT LOG */}
      {tab === 'audit' && (
        <div className="space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-center gap-2 flex-1">
              <div className="relative flex-1 max-w-xs">
                <Search className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-[#7A8873]" />
                <input
                  type="text"
                  value={auditSearch}
                  onChange={(e) => setAuditSearch(e.target.value)}
                  placeholder="Filtrar por ator, ação ou alvo..."
                  className="h-9 w-full rounded-lg border border-[#D7E0D1] bg-white pl-8 pr-3 text-xs text-[#1F291A] focus:border-[#4EA427] focus:outline-none"
                />
              </div>
              <select
                value={auditCategory}
                onChange={(e) => setAuditCategory(e.target.value)}
                className="h-9 rounded-lg border border-[#D7E0D1] bg-white px-3 text-xs text-[#1F291A] focus:border-[#4EA427] focus:outline-none"
              >
                <option value="all">Todas categorias</option>
                <option value="workflow">Fluxos</option>
                <option value="execution">Execuções</option>
                <option value="approval">Aprovações</option>
                <option value="asset">Ativos</option>
                <option value="credential">Credenciais</option>
                <option value="system">Sistema</option>
              </select>
            </div>

            <div className="flex items-center gap-2">
              <a
                href={`/api/audit/export?format=csv${auditCategory !== 'all' ? `&category=${auditCategory}` : ''}`}
                className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-[#D7E0D1] bg-white px-3 text-xs font-medium text-[#1F291A] hover:bg-[#F7F9F1]"
              >
                <Download className="w-3.5 h-3.5" />
                Exportar CSV
              </a>
              <a
                href={`/api/audit/export?format=json${auditCategory !== 'all' ? `&category=${auditCategory}` : ''}`}
                className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-[#D7E0D1] bg-white px-3 text-xs font-medium text-[#1F291A] hover:bg-[#F7F9F1]"
              >
                <Download className="w-3.5 h-3.5" />
                JSON
              </a>
            </div>
          </div>

          <div className="rounded-xl border border-[#E2E7CE] bg-white overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-[#E2E7CE] bg-[#F7F9F1] text-[11px] font-semibold uppercase tracking-wider text-[#5A6754]">
                  <th className="px-4 py-2.5">Data / Hora</th>
                  <th className="px-4 py-2.5">Ator</th>
                  <th className="px-4 py-2.5">Ação</th>
                  <th className="px-4 py-2.5">Alvo & Detalhes</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E2E7CE]/70 text-xs">
                {filteredAudit.map((l) => (
                  <tr key={l.id} className="hover:bg-[#F7F9F1]/60">
                    <td className="px-4 py-2.5 whitespace-nowrap font-mono text-[11px] text-[#5A6754]">
                      {new Date(l.timestamp).toLocaleString('pt-BR')}
                    </td>
                    <td className="px-4 py-2.5 whitespace-nowrap font-medium text-[#1F291A]">
                      {l.actor}
                    </td>
                    <td className="px-4 py-2.5 whitespace-nowrap">
                      <span
                        className={`inline-flex rounded px-1.5 py-0.5 font-mono text-[11px] ${
                          l.severity === 'critical'
                            ? 'bg-red-500/15 text-red-700'
                            : l.severity === 'warning'
                            ? 'bg-amber-500/15 text-amber-700'
                            : 'bg-[#F7F9F1] text-[#348315]'
                        }`}
                      >
                        {l.action}
                      </span>
                    </td>
                    <td className="px-4 py-2.5">
                      <span className="font-medium text-[#1F291A]">{l.target}</span>
                      {l.details && <span className="text-[#5A6754]"> — {l.details}</span>}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Modal: New Asset */}
      {assetModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-[2px]">
          <form
            onSubmit={handleSaveAsset}
            className="w-full max-w-md rounded-2xl border border-[#E2E7CE] bg-white shadow-xl overflow-hidden"
          >
            <div className="flex items-center justify-between border-b border-[#E2E7CE] px-5 py-3.5">
              <h3 className="text-sm font-semibold text-[#1F291A]">Novo Ativo no CMDB</h3>
              <button type="button" onClick={() => setAssetModalOpen(false)} className="p-1 text-[#5A6754]">
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-5 space-y-3 text-xs">
              <div>
                <label className="block font-medium text-[#1F291A] mb-1">Nome do Ativo *</label>
                <input
                  required
                  value={assetDraft.name || ''}
                  onChange={(e) => setAssetDraft((p) => ({ ...p, name: e.target.value }))}
                  placeholder="Ex: Servidor ERP Produção"
                  className="h-9 w-full rounded-lg border border-[#D7E0D1] bg-white px-3 text-sm text-[#1F291A]"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-medium text-[#1F291A] mb-1">Host / IP / Domínio</label>
                  <input
                    value={assetDraft.identifier || ''}
                    onChange={(e) => setAssetDraft((p) => ({ ...p, identifier: e.target.value }))}
                    placeholder="10.0.10.42"
                    className="h-9 w-full rounded-lg border border-[#D7E0D1] bg-white px-3 text-sm text-[#1F291A]"
                  />
                </div>
                <div>
                  <label className="block font-medium text-[#1F291A] mb-1">Categoria</label>
                  <select
                    value={assetDraft.category || 'servidor'}
                    onChange={(e) => setAssetDraft((p) => ({ ...p, category: e.target.value as AssetRecord['category'] }))}
                    className="h-9 w-full rounded-lg border border-[#D7E0D1] bg-white px-3 text-sm text-[#1F291A]"
                  >
                    <option value="servidor">Servidor</option>
                    <option value="rede">Rede / Firewall</option>
                    <option value="ssl">Certificado SSL</option>
                    <option value="dominio">Domínio</option>
                    <option value="licenca">Licença</option>
                    <option value="contrato">Contrato</option>
                  </select>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-medium text-[#1F291A] mb-1">Ambiente</label>
                  <select
                    value={assetDraft.environment || 'producao'}
                    onChange={(e) =>
                      setAssetDraft((p) => ({ ...p, environment: e.target.value as AssetRecord['environment'] }))
                    }
                    className="h-9 w-full rounded-lg border border-[#D7E0D1] bg-white px-3 text-sm text-[#1F291A]"
                  >
                    <option value="producao">Produção</option>
                    <option value="homologacao">Homologação</option>
                    <option value="interno">Interno</option>
                  </select>
                </div>
                <div>
                  <label className="block font-medium text-[#1F291A] mb-1">Responsável</label>
                  <input
                    value={assetDraft.owner || ''}
                    onChange={(e) => setAssetDraft((p) => ({ ...p, owner: e.target.value }))}
                    placeholder="Equipe Infra"
                    className="h-9 w-full rounded-lg border border-[#D7E0D1] bg-white px-3 text-sm text-[#1F291A]"
                  />
                </div>
              </div>
            </div>
            <div className="flex justify-end gap-2 border-t border-[#E2E7CE] bg-[#F7F9F1]/60 px-5 py-3">
              <button
                type="button"
                onClick={() => setAssetModalOpen(false)}
                className="h-8 rounded-lg border border-[#D7E0D1] bg-white px-3 text-xs font-medium text-[#1F291A]"
              >
                Cancelar
              </button>
              <button
                type="submit"
                className="h-8 rounded-lg bg-[#4EA427] px-4 text-xs font-semibold text-white hover:bg-[#348315]"
              >
                Salvar Ativo
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Modal: New Maintenance Window */}
      {windowModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-[2px]">
          <form
            onSubmit={handleSaveWindow}
            className="w-full max-w-md rounded-2xl border border-[#E2E7CE] bg-white shadow-xl overflow-hidden"
          >
            <div className="flex items-center justify-between border-b border-[#E2E7CE] px-5 py-3.5">
              <h3 className="text-sm font-semibold text-[#1F291A]">Nova Janela de Manutenção</h3>
              <button type="button" onClick={() => setWindowModalOpen(false)} className="p-1 text-[#5A6754]">
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-5 space-y-3.5 text-xs">
              <div>
                <label className="block font-medium text-[#1F291A] mb-1">Nome da Janela *</label>
                <input
                  required
                  value={windowDraft.name || ''}
                  onChange={(e) => setWindowDraft((p) => ({ ...p, name: e.target.value }))}
                  placeholder="Ex: Freeze Horário Comercial"
                  className="h-9 w-full rounded-lg border border-[#D7E0D1] bg-white px-3 text-sm text-[#1F291A]"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-medium text-[#1F291A] mb-1">Início</label>
                  <input
                    type="time"
                    value={windowDraft.startTime || '08:00'}
                    onChange={(e) => setWindowDraft((p) => ({ ...p, startTime: e.target.value }))}
                    className="h-9 w-full rounded-lg border border-[#D7E0D1] bg-white px-3 text-sm text-[#1F291A]"
                  />
                </div>
                <div>
                  <label className="block font-medium text-[#1F291A] mb-1">Fim</label>
                  <input
                    type="time"
                    value={windowDraft.endTime || '18:00'}
                    onChange={(e) => setWindowDraft((p) => ({ ...p, endTime: e.target.value }))}
                    className="h-9 w-full rounded-lg border border-[#D7E0D1] bg-white px-3 text-sm text-[#1F291A]"
                  />
                </div>
              </div>
              <div>
                <label className="block font-medium text-[#1F291A] mb-1.5">Dias da Semana</label>
                <div className="flex items-center gap-1.5 flex-wrap">
                  {DAY_LABELS.map((label, idx) => {
                    const selected = (windowDraft.days || []).includes(idx);
                    return (
                      <button
                        key={label}
                        type="button"
                        onClick={() =>
                          setWindowDraft((p) => {
                            const cur = p.days || [];
                            const next = cur.includes(idx) ? cur.filter((d) => d !== idx) : [...cur, idx].sort();
                            return { ...p, days: next };
                          })
                        }
                        className={`h-7 rounded-md px-2.5 text-xs font-medium ${
                          selected
                            ? 'bg-[#4EA427] text-white'
                            : 'border border-[#D7E0D1] bg-white text-[#5A6754]'
                        }`}
                      >
                        {label}
                      </button>
                    );
                  })}
                </div>
              </div>
              <div>
                <label className="block font-medium text-[#1F291A] mb-1">Comportamento</label>
                <select
                  value={windowDraft.mode || 'block_destructive'}
                  onChange={(e) =>
                    setWindowDraft((p) => ({
                      ...p,
                      mode: e.target.value as MaintenanceWindowRecord['mode'],
                    }))
                  }
                  className="h-9 w-full rounded-lg border border-[#D7E0D1] bg-white px-3 text-sm text-[#1F291A]"
                >
                  <option value="block_destructive">Bloquear ações destrutivas (SSH, AD, Firewall)</option>
                  <option value="silence_alerts">Silenciar alertas (Telegram, E-mail, WhatsApp)</option>
                  <option value="block_all">Bloquear todas execuções automáticas</option>
                </select>
              </div>
            </div>
            <div className="flex justify-end gap-2 border-t border-[#E2E7CE] bg-[#F7F9F1]/60 px-5 py-3">
              <button
                type="button"
                onClick={() => setWindowModalOpen(false)}
                className="h-8 rounded-lg border border-[#D7E0D1] bg-white px-3 text-xs font-medium text-[#1F291A]"
              >
                Cancelar
              </button>
              <button
                type="submit"
                className="h-8 rounded-lg bg-[#4EA427] px-4 text-xs font-semibold text-white hover:bg-[#348315]"
              >
                Salvar Janela
              </button>
            </div>
          </form>
        </div>
      )}
      </div>
    </div>
  );
};
