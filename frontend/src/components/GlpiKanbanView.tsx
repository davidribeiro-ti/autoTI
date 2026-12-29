import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowRight,
  Clock,
  ExternalLink,
  GitBranch,
  Kanban,
  ListTree,
  Loader2,
  MessageSquare,
  Plus,
  RefreshCw,
  Search,
  Send,
  Trash2,
  User,
  X,
} from 'lucide-react';
import { api } from '../api';
import type { GlpiTicketRecord, GlpiTicketStatus } from '../types';

interface GlpiKanbanViewProps {
  onOpenWorkflow: (workflowId: string) => void;
  onNotify: (msg: string, type?: 'success' | 'error' | 'info') => void;
}

const COLUMNS: Array<{
  id: GlpiTicketStatus;
  label: string;
  dot: string;
}> = [
  { id: 'open', label: 'Aberto', dot: 'bg-red-500' },
  { id: 'triage', label: 'Triagem', dot: 'bg-amber-500' },
  { id: 'in_progress', label: 'Em Atendimento', dot: 'bg-sky-500' },
  { id: 'waiting', label: 'Aguardando', dot: 'bg-purple-500' },
  { id: 'resolved', label: 'Resolvido', dot: 'bg-[#4EA427]' },
];

const PRIORITY_STYLE: Record<GlpiTicketRecord['priority'], { label: string; cls: string }> = {
  critica: { label: 'Crítica', cls: 'bg-red-500/15 text-red-700 border-red-500/30' },
  alta: { label: 'Alta', cls: 'bg-amber-500/15 text-amber-700 border-amber-500/30' },
  media: { label: 'Média', cls: 'bg-sky-500/15 text-sky-700 border-sky-500/30' },
  baixa: { label: 'Baixa', cls: 'bg-[#F7F9F1] text-[#5A6754] border-[#D7E0D1]' },
};

function formatRelative(iso: string) {
  const diffMin = Math.max(0, Math.round((Date.now() - new Date(iso).getTime()) / 60000));
  if (diffMin < 1) return 'agora';
  if (diffMin < 60) return `${diffMin}m`;
  const h = Math.floor(diffMin / 60);
  if (h < 24) return `${h}h`;
  return `${Math.floor(h / 24)}d`;
}

export const GlpiKanbanView: React.FC<GlpiKanbanViewProps> = ({ onOpenWorkflow, onNotify }) => {
  const [tickets, setTickets] = useState<GlpiTicketRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [mode, setMode] = useState<'kanban' | 'timeline'>('kanban');
  const [search, setSearch] = useState('');
  const [priorityFilter, setPriorityFilter] = useState<'all' | GlpiTicketRecord['priority']>('all');

  const [draggingId, setDraggingId] = useState<string | null>(null);
  const [dragOverCol, setDragOverCol] = useState<GlpiTicketStatus | null>(null);

  const [selectedTicket, setSelectedTicket] = useState<GlpiTicketRecord | null>(null);
  const [commentText, setCommentText] = useState('');
  const [submittingComment, setSubmittingComment] = useState(false);

  const [createOpen, setCreateOpen] = useState(false);
  const [draft, setDraft] = useState<Partial<GlpiTicketRecord>>({
    title: '',
    description: '',
    priority: 'alta',
    category: 'Infra',
    assignee: '',
    status: 'open',
  });

  const loadTickets = async () => {
    setLoading(true);
    try {
      const data = await api.listGlpiTickets();
      setTickets(data);
      setSelectedTicket((prev) => (prev ? data.find((t) => t.id === prev.id) || null : null));
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Erro ao carregar chamados GLPI.', 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadTickets();
  }, []);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return tickets.filter((t) => {
      if (priorityFilter !== 'all' && t.priority !== priorityFilter) return false;
      if (!q) return true;
      return (
        t.ticketNumber.toLowerCase().includes(q) ||
        t.title.toLowerCase().includes(q) ||
        t.category.toLowerCase().includes(q) ||
        (t.assignee || '').toLowerCase().includes(q) ||
        (t.workflowName || '').toLowerCase().includes(q)
      );
    });
  }, [tickets, search, priorityFilter]);

  const globalTimeline = useMemo(() => {
    const items: Array<{
      eventId: string;
      ticket: GlpiTicketRecord;
      type: 'created' | 'status' | 'comment';
      actor: string;
      message: string;
      at: string;
    }> = [];
    for (const t of filtered) {
      for (const ev of t.timeline || []) {
        items.push({
          eventId: `${t.id}-${ev.id}`,
          ticket: t,
          type: ev.type,
          actor: ev.actor,
          message: ev.message,
          at: ev.at,
        });
      }
    }
    return items.sort((a, b) => b.at.localeCompare(a.at));
  }, [filtered]);

  const handleMove = async (ticketId: string, nextStatus: GlpiTicketStatus) => {
    const current = tickets.find((t) => t.id === ticketId);
    if (!current || current.status === nextStatus) return;

    // Optimistic update
    setTickets((prev) => prev.map((t) => (t.id === ticketId ? { ...t, status: nextStatus } : t)));
    try {
      const updated = await api.moveGlpiTicket(ticketId, { status: nextStatus });
      setTickets((prev) => prev.map((t) => (t.id === ticketId ? updated : t)));
      if (selectedTicket?.id === ticketId) setSelectedTicket(updated);
      const colLabel = COLUMNS.find((c) => c.id === nextStatus)?.label || nextStatus;
      onNotify(`${updated.ticketNumber} movido para ${colLabel}.`, 'success');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Erro ao mover chamado.', 'error');
      await loadTickets();
    }
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const created = await api.saveGlpiTicket(draft);
      setCreateOpen(false);
      setDraft({ title: '', description: '', priority: 'alta', category: 'Infra', assignee: '', status: 'open' });
      onNotify(`Chamado ${created.ticketNumber} aberto no Kanban GLPI.`, 'success');
      await loadTickets();
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Erro ao criar chamado.', 'error');
    }
  };

  const handleAddComment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedTicket || !commentText.trim()) return;
    setSubmittingComment(true);
    try {
      const updated = await api.addGlpiTicketComment(selectedTicket.id, commentText.trim());
      setCommentText('');
      setTickets((prev) => prev.map((t) => (t.id === updated.id ? updated : t)));
      setSelectedTicket(updated);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Erro ao adicionar acompanhamento.', 'error');
    } finally {
      setSubmittingComment(false);
    }
  };

  const handleDelete = async (id: string) => {
    await api.deleteGlpiTicket(id);
    setSelectedTicket(null);
    onNotify('Chamado removido.', 'info');
    await loadTickets();
  };

  const getNextStatus = (status: GlpiTicketStatus): GlpiTicketStatus | null => {
    const idx = COLUMNS.findIndex((c) => c.id === status);
    if (idx < 0 || idx >= COLUMNS.length - 1) return null;
    return COLUMNS[idx + 1].id;
  };

  return (
    <div className="flex flex-1 w-full min-w-0 h-full flex-col overflow-hidden bg-[#F7F9F1]">
      {/* Top Bar */}
      <div className="shrink-0 border-b border-[#E2E7CE] bg-white px-6 py-4 space-y-3.5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h1 className="text-xl font-semibold tracking-tight text-[#1F291A]">Chamados GLPI</h1>
            <p className="text-xs text-[#5A6754] mt-0.5">
              Kanban e timeline sincronizados com os nós de abertura GLPI dos seus fluxos.
            </p>
          </div>
          <div className="flex items-center gap-2">
            {/* Mode Switcher: Kanban / Timeline */}
            <div className="inline-flex rounded-lg border border-[#D7E0D1] bg-[#F7F9F1] p-0.5">
              <button
                type="button"
                onClick={() => setMode('kanban')}
                className={`inline-flex h-7 items-center gap-1.5 rounded-md px-2.5 text-xs font-medium transition-colors ${
                  mode === 'kanban'
                    ? 'bg-white text-[#1F291A] shadow-xs'
                    : 'text-[#5A6754] hover:text-[#1F291A]'
                }`}
              >
                <Kanban className="w-3.5 h-3.5" />
                Kanban
              </button>
              <button
                type="button"
                onClick={() => setMode('timeline')}
                className={`inline-flex h-7 items-center gap-1.5 rounded-md px-2.5 text-xs font-medium transition-colors ${
                  mode === 'timeline'
                    ? 'bg-white text-[#1F291A] shadow-xs'
                    : 'text-[#5A6754] hover:text-[#1F291A]'
                }`}
              >
                <ListTree className="w-3.5 h-3.5" />
                Timeline
              </button>
            </div>

            <button
              type="button"
              onClick={loadTickets}
              title="Atualizar"
              className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-[#D7E0D1] bg-white text-[#5A6754] hover:bg-[#F7F9F1]"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            </button>

            <button
              type="button"
              onClick={() => setCreateOpen(true)}
              className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-[#4EA427] px-3.5 text-xs font-semibold text-white hover:bg-[#348315] transition-colors"
            >
              <Plus className="w-3.5 h-3.5" />
              Novo Chamado
            </button>
          </div>
        </div>

        {/* Search & Priority Filters */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
          <div className="relative flex-1 max-w-sm">
            <Search className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-[#7A8873]" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Buscar por número GLPI, título, responsável ou fluxo..."
              className="h-8 w-full rounded-lg border border-[#D7E0D1] bg-white pl-8 pr-3 text-xs text-[#1F291A] placeholder:text-[#8A9783] focus:border-[#4EA427] focus:outline-none"
            />
          </div>

          <div className="flex items-center gap-1.5 flex-wrap">
            {(
              [
                { id: 'all', label: 'Todas prioridades' },
                { id: 'critica', label: 'Crítica' },
                { id: 'alta', label: 'Alta' },
                { id: 'media', label: 'Média' },
                { id: 'baixa', label: 'Baixa' },
              ] as const
            ).map((p) => (
              <button
                key={p.id}
                type="button"
                onClick={() => setPriorityFilter(p.id)}
                className={`h-7 rounded-md px-2.5 text-[11px] font-medium transition-colors ${
                  priorityFilter === p.id
                    ? 'bg-[#111910] text-white'
                    : 'border border-[#D7E0D1] bg-white text-[#5A6754] hover:bg-[#F7F9F1]'
                }`}
              >
                {p.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Main Content */}
      {loading && tickets.length === 0 ? (
        <div className="flex flex-1 items-center justify-center text-sm text-[#5A6754]">
          <Loader2 className="w-4 h-4 animate-spin mr-2" /> Carregando quadro GLPI...
        </div>
      ) : mode === 'kanban' ? (
        /* KANBAN BOARD */
        <div className="flex-1 overflow-x-auto overflow-y-hidden p-5">
          <div className="flex h-full gap-4 min-w-[1120px]">
            {COLUMNS.map((col) => {
              const colTickets = filtered.filter((t) => t.status === col.id);
              const isDropTarget = dragOverCol === col.id;
              return (
                <div
                  key={col.id}
                  onDragOver={(e) => {
                    e.preventDefault();
                    if (dragOverCol !== col.id) setDragOverCol(col.id);
                  }}
                  onDragLeave={() => {
                    if (dragOverCol === col.id) setDragOverCol(null);
                  }}
                  onDrop={(e) => {
                    e.preventDefault();
                    const id = e.dataTransfer.getData('text/plain') || draggingId;
                    setDragOverCol(null);
                    setDraggingId(null);
                    if (id) handleMove(id, col.id);
                  }}
                  className={`flex w-64 lg:flex-1 flex-col rounded-xl border transition-colors ${
                    isDropTarget
                      ? 'border-[#4EA427] bg-[#4EA427]/5'
                      : 'kanban-lane'
                  }`}
                >
                  {/* Column Header */}
                  <div className="flex items-center justify-between px-3.5 py-3 border-b border-[#E2E7CE]/80">
                    <div className="flex items-center gap-2">
                      <span className={`h-2 w-2 rounded-full ${col.dot}`} />
                      <span className="text-xs font-semibold text-[#1F291A]">{col.label}</span>
                    </div>
                    <span className="rounded-full border border-[#E2E7CE] bg-white px-2 py-0.5 text-[11px] font-semibold text-[#5A6754] tabular-nums">
                      {colTickets.length}
                    </span>
                  </div>

                  {/* Column Cards */}
                  <div className="flex-1 overflow-y-auto p-2.5 space-y-2.5">
                    {colTickets.length === 0 ? (
                      <div className="rounded-lg border border-dashed border-[#D7E0D1] py-8 px-3 text-center text-[11px] text-[#8A9783]">
                        Arraste um chamado para cá
                      </div>
                    ) : (
                      colTickets.map((t) => {
                        const prio = PRIORITY_STYLE[t.priority] || PRIORITY_STYLE.alta;
                        const nextStatus = getNextStatus(t.status);
                        return (
                          <div
                            key={t.id}
                            draggable
                            onDragStart={(e) => {
                              setDraggingId(t.id);
                              e.dataTransfer.setData('text/plain', t.id);
                              e.dataTransfer.effectAllowed = 'move';
                            }}
                            onDragEnd={() => {
                              setDraggingId(null);
                              setDragOverCol(null);
                            }}
                            onClick={() => setSelectedTicket(t)}
                            className={`group cursor-pointer rounded-xl border border-[#E2E7CE] bg-white p-3.5 space-y-2.5 hover:border-[#4EA427]/70 transition-all ${
                              draggingId === t.id ? 'opacity-50' : ''
                            }`}
                          >
                            <div className="flex items-center justify-between gap-1.5">
                              <span className="font-mono text-[11px] font-semibold text-[#348315]">
                                {t.ticketNumber}
                              </span>
                              <div className="flex items-center gap-1">
                                <span className={`rounded border px-1.5 py-0.5 text-[10px] font-medium ${prio.cls}`}>
                                  {prio.label}
                                </span>
                                {nextStatus && (
                                  <button
                                    type="button"
                                    title="Avançar para próxima etapa"
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      handleMove(t.id, nextStatus);
                                    }}
                                    className="opacity-0 group-hover:opacity-100 inline-flex h-5 w-5 items-center justify-center rounded border border-[#D7E0D1] bg-[#F7F9F1] text-[#348315] hover:bg-[#4EA427] hover:text-white transition-all"
                                  >
                                    <ArrowRight className="w-3 h-3" />
                                  </button>
                                )}
                              </div>
                            </div>

                            <h3 className="text-[13px] font-semibold text-[#1F291A] leading-snug line-clamp-2">
                              {t.title}
                            </h3>

                            {t.workflowName && (
                              <div className="inline-flex max-w-full items-center gap-1 rounded-md bg-[#F7F9F1] border border-[#E2E7CE] px-2 py-0.5 text-[10px] text-[#5A6754]">
                                <GitBranch className="w-2.5 h-2.5 shrink-0 text-[#4EA427]" />
                                <span className="truncate">{t.workflowName}</span>
                              </div>
                            )}

                            <div className="flex items-center justify-between pt-1.5 border-t border-[#E2E7CE]/60 text-[11px] text-[#7A8873]">
                              <span className="inline-flex items-center gap-1 truncate max-w-[120px]">
                                <User className="w-3 h-3 shrink-0" />
                                <span className="truncate">{t.assignee || 'Sem dono'}</span>
                              </span>
                              <div className="flex items-center gap-2 shrink-0 tabular-nums">
                                <span className="inline-flex items-center gap-0.5">
                                  <MessageSquare className="w-3 h-3" />
                                  {(t.timeline || []).length}
                                </span>
                                <span className="inline-flex items-center gap-0.5">
                                  <Clock className="w-3 h-3" />
                                  {formatRelative(t.updatedAt)}
                                </span>
                              </div>
                            </div>
                          </div>
                        );
                      })
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      ) : (
        /* CHRONOLOGICAL TIMELINE VIEW */
        <div className="flex-1 overflow-y-auto p-6">
          <div className="w-full">
            {globalTimeline.length === 0 ? (
              <div className="rounded-xl border border-dashed border-[#D7E0D1] bg-white p-12 text-center text-sm text-[#5A6754]">
                Nenhum evento na linha do tempo GLPI ainda.
              </div>
            ) : (
              <div className="relative pl-6 space-y-4 before:absolute before:left-[9px] before:top-2 before:bottom-2 before:w-px before:bg-[#D7E0D1]">
                {globalTimeline.map((item) => (
                  <div
                    key={item.eventId}
                    onClick={() => setSelectedTicket(item.ticket)}
                    className="relative cursor-pointer rounded-xl border border-[#E2E7CE] bg-white p-4 hover:border-[#4EA427]/70 transition-colors"
                  >
                    <span
                      className={`absolute -left-[20px] top-5 h-2.5 w-2.5 rounded-full ring-4 ring-[#F7F9F1] ${
                        item.type === 'created'
                          ? 'bg-[#4EA427]'
                          : item.type === 'status'
                          ? 'bg-sky-500'
                          : 'bg-amber-500'
                      }`}
                    />
                    <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#7A8873]">
                      <div className="flex items-center gap-2">
                        <span className="font-mono font-semibold text-[#348315]">
                          {item.ticket.ticketNumber}
                        </span>
                        <span>·</span>
                        <span className="font-medium text-[#1F291A]">{item.actor}</span>
                      </div>
                      <span className="font-mono">{new Date(item.at).toLocaleString('pt-BR')}</span>
                    </div>
                    <div className="mt-1 text-sm font-semibold text-[#1F291A]">{item.ticket.title}</div>
                    <p className="mt-1 text-xs text-[#5A6754]">{item.message}</p>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Ticket Detail & Timeline Modal */}
      {selectedTicket && (
        <div className="fixed inset-0 z-50 flex items-center justify-end bg-black/45 backdrop-blur-[2px]">
          <div className="flex h-full w-full max-w-lg flex-col border-l border-[#E2E7CE] bg-white shadow-2xl">
            <div className="flex items-start justify-between gap-3 border-b border-[#E2E7CE] px-5 py-4">
              <div className="min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="font-mono text-xs font-semibold text-[#348315]">
                    {selectedTicket.ticketNumber}
                  </span>
                  <span
                    className={`rounded border px-1.5 py-0.5 text-[10px] font-medium ${
                      (PRIORITY_STYLE[selectedTicket.priority] || PRIORITY_STYLE.alta).cls
                    }`}
                  >
                    {(PRIORITY_STYLE[selectedTicket.priority] || PRIORITY_STYLE.alta).label}
                  </span>
                  <span className="text-[11px] text-[#7A8873]">{selectedTicket.category}</span>
                </div>
                <h2 className="mt-1 text-base font-semibold text-[#1F291A] leading-snug">
                  {selectedTicket.title}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setSelectedTicket(null)}
                className="rounded-lg p-1.5 text-[#5A6754] hover:bg-[#F7F9F1]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto px-5 py-4 space-y-5">
              {/* Stage Stepper */}
              <div className="space-y-1.5">
                <div className="text-[11px] font-semibold uppercase tracking-wider text-[#5A6754]">
                  Etapa do Chamado
                </div>
                <div className="grid grid-cols-5 gap-1">
                  {COLUMNS.map((c) => {
                    const active = selectedTicket.status === c.id;
                    return (
                      <button
                        key={c.id}
                        type="button"
                        onClick={() => handleMove(selectedTicket.id, c.id)}
                        className={`rounded-lg py-1.5 px-1 text-[11px] font-medium text-center transition-colors ${
                          active
                            ? 'bg-[#4EA427] text-white font-semibold'
                            : 'border border-[#E2E7CE] bg-[#F7F9F1] text-[#5A6754] hover:border-[#4EA427]'
                        }`}
                      >
                        {c.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              {selectedTicket.description && (
                <div className="rounded-xl border border-[#E2E7CE] bg-[#F7F9F1] p-3.5 text-xs text-[#1F291A] leading-relaxed">
                  {selectedTicket.description}
                </div>
              )}

              {/* Metadata */}
              <div className="grid grid-cols-2 gap-3 text-xs">
                <div className="rounded-lg border border-[#E2E7CE] p-2.5">
                  <div className="text-[11px] text-[#7A8873]">Solicitante</div>
                  <div className="font-medium text-[#1F291A] mt-0.5">{selectedTicket.requester}</div>
                </div>
                <div className="rounded-lg border border-[#E2E7CE] p-2.5">
                  <div className="text-[11px] text-[#7A8873]">Responsável</div>
                  <div className="font-medium text-[#1F291A] mt-0.5">
                    {selectedTicket.assignee || 'Não atribuído'}
                  </div>
                </div>
              </div>

              {(selectedTicket.workflowId || selectedTicket.externalUrl) && (
                <div className="flex items-center gap-3 flex-wrap text-xs">
                  {selectedTicket.workflowId && (
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedTicket(null);
                        onOpenWorkflow(selectedTicket.workflowId!);
                      }}
                      className="inline-flex items-center gap-1.5 text-[#348315] font-medium hover:underline"
                    >
                      <GitBranch className="w-3.5 h-3.5" />
                      Abrir fluxo: {selectedTicket.workflowName || 'Ver no Editor'}
                    </button>
                  )}
                  {selectedTicket.externalUrl && (
                    <a
                      href={selectedTicket.externalUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1 text-[#5A6754] hover:text-[#1F291A]"
                    >
                      <ExternalLink className="w-3.5 h-3.5" />
                      Abrir no GLPI
                    </a>
                  )}
                </div>
              )}

              {/* Ticket Timeline */}
              <div className="space-y-2.5">
                <div className="text-[11px] font-semibold uppercase tracking-wider text-[#5A6754]">
                  Timeline de Acompanhamento ({(selectedTicket.timeline || []).length})
                </div>
                <div className="relative pl-5 space-y-3 before:absolute before:left-[6px] before:top-2 before:bottom-2 before:w-px before:bg-[#D7E0D1]">
                  {(selectedTicket.timeline || []).map((ev) => (
                    <div key={ev.id} className="relative text-xs">
                      <span
                        className={`absolute -left-[18px] top-1.5 h-2 w-2 rounded-full ${
                          ev.type === 'created'
                            ? 'bg-[#4EA427]'
                            : ev.type === 'status'
                            ? 'bg-sky-500'
                            : 'bg-amber-500'
                        }`}
                      />
                      <div className="flex items-center justify-between gap-2 text-[11px] text-[#7A8873]">
                        <span className="font-medium text-[#1F291A]">{ev.actor}</span>
                        <span className="font-mono">{new Date(ev.at).toLocaleString('pt-BR')}</span>
                      </div>
                      <p className="mt-0.5 text-[#5A6754] leading-relaxed">{ev.message}</p>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            {/* Comment Composer + Delete */}
            <div className="border-t border-[#E2E7CE] bg-[#F7F9F1]/60 p-4 space-y-3">
              <form onSubmit={handleAddComment} className="flex items-center gap-2">
                <input
                  type="text"
                  value={commentText}
                  onChange={(e) => setCommentText(e.target.value)}
                  placeholder="Adicionar nota ou atualização na timeline..."
                  className="h-9 flex-1 rounded-lg border border-[#D7E0D1] bg-white px-3 text-xs text-[#1F291A] focus:border-[#4EA427] focus:outline-none"
                />
                <button
                  type="submit"
                  disabled={submittingComment || !commentText.trim()}
                  className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#4EA427] px-3.5 text-xs font-semibold text-white hover:bg-[#348315] disabled:opacity-50"
                >
                  <Send className="w-3.5 h-3.5" />
                  Enviar
                </button>
              </form>
              <div className="flex justify-end">
                <button
                  type="button"
                  onClick={() => handleDelete(selectedTicket.id)}
                  className="inline-flex items-center gap-1 text-[11px] text-[#7A8873] hover:text-red-600"
                >
                  <Trash2 className="w-3 h-3" />
                  Remover chamado
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Create Ticket Modal */}
      {createOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-[2px]">
          <form
            onSubmit={handleCreate}
            className="w-full max-w-md rounded-2xl border border-[#E2E7CE] bg-white shadow-xl overflow-hidden"
          >
            <div className="flex items-center justify-between border-b border-[#E2E7CE] px-5 py-3.5">
              <h3 className="text-sm font-semibold text-[#1F291A]">Novo Chamado GLPI</h3>
              <button type="button" onClick={() => setCreateOpen(false)} className="p-1 text-[#5A6754]">
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-5 space-y-3 text-xs">
              <div>
                <label className="block font-medium text-[#1F291A] mb-1">Título do Chamado *</label>
                <input
                  required
                  value={draft.title || ''}
                  onChange={(e) => setDraft((p) => ({ ...p, title: e.target.value }))}
                  placeholder="Ex: Sem acesso VPN na filial Sul"
                  className="h-9 w-full rounded-lg border border-[#D7E0D1] bg-white px-3 text-sm text-[#1F291A]"
                />
              </div>
              <div>
                <label className="block font-medium text-[#1F291A] mb-1">Descrição</label>
                <textarea
                  rows={3}
                  value={draft.description || ''}
                  onChange={(e) => setDraft((p) => ({ ...p, description: e.target.value }))}
                  placeholder="Contexto técnico, servidor afetado ou evidências..."
                  className="w-full rounded-lg border border-[#D7E0D1] bg-white px-3 py-2 text-sm text-[#1F291A]"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-medium text-[#1F291A] mb-1">Prioridade</label>
                  <select
                    value={draft.priority || 'alta'}
                    onChange={(e) =>
                      setDraft((p) => ({ ...p, priority: e.target.value as GlpiTicketRecord['priority'] }))
                    }
                    className="h-9 w-full rounded-lg border border-[#D7E0D1] bg-white px-3 text-sm text-[#1F291A]"
                  >
                    <option value="critica">Crítica</option>
                    <option value="alta">Alta</option>
                    <option value="media">Média</option>
                    <option value="baixa">Baixa</option>
                  </select>
                </div>
                <div>
                  <label className="block font-medium text-[#1F291A] mb-1">Categoria</label>
                  <input
                    value={draft.category || 'Infra'}
                    onChange={(e) => setDraft((p) => ({ ...p, category: e.target.value }))}
                    placeholder="Infra, Rede, Acessos..."
                    className="h-9 w-full rounded-lg border border-[#D7E0D1] bg-white px-3 text-sm text-[#1F291A]"
                  />
                </div>
              </div>
              <div>
                <label className="block font-medium text-[#1F291A] mb-1">Responsável (opcional)</label>
                <input
                  value={draft.assignee || ''}
                  onChange={(e) => setDraft((p) => ({ ...p, assignee: e.target.value }))}
                  placeholder="Ex: Suporte N1, Equipe Infra..."
                  className="h-9 w-full rounded-lg border border-[#D7E0D1] bg-white px-3 text-sm text-[#1F291A]"
                />
              </div>
            </div>
            <div className="flex justify-end gap-2 border-t border-[#E2E7CE] bg-[#F7F9F1]/60 px-5 py-3">
              <button
                type="button"
                onClick={() => setCreateOpen(false)}
                className="h-8 rounded-lg border border-[#D7E0D1] bg-white px-3 text-xs font-medium text-[#1F291A]"
              >
                Cancelar
              </button>
              <button
                type="submit"
                className="h-8 rounded-lg bg-[#4EA427] px-4 text-xs font-semibold text-white hover:bg-[#348315]"
              >
                Abrir Chamado
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
