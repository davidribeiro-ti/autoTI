import { useMemo, useRef, useState } from 'react';
import {
  Activity,
  ArrowRight,
  Clock,
  Copy,
  Download,
  Play,
  Plus,
  Radio,
  Search,
  Sparkles,
  Trash2,
  Upload,
  Webhook,
  Workflow,
  X,
} from 'lucide-react';
import { CustomSelect } from './CustomSelect';
import type { ExecutionRecord, TemplateItem, WorkflowRecord } from '../types';

interface ProjectsViewProps {
  workflows: WorkflowRecord[];
  executions: ExecutionRecord[];
  templates: TemplateItem[];
  createModalOpen: boolean;
  onSetCreateModalOpen: (open: boolean) => void;
  onOpenWorkflow: (wf: WorkflowRecord) => void;
  onCreateWorkflow: (payload: {
    name: string;
    description: string;
    starter: string;
  }) => Promise<void>;
  onToggleActive: (wf: WorkflowRecord) => Promise<void>;
  onDuplicateWorkflow: (wf: WorkflowRecord) => Promise<void>;
  onExportWorkflow: (wf: WorkflowRecord) => void;
  onImportWorkflowFile: (wf: Partial<WorkflowRecord>) => Promise<void>;
  onDeleteWorkflow: (wf: WorkflowRecord) => Promise<void>;
}

function getTriggerLabel(wf: WorkflowRecord): { label: string; kind: 'cron' | 'webhook' | 'form' | 'manual' } {
  const types = (wf.nodes || []).map((n) => n.data?.nodeType);
  if (types.includes('webhook_trigger')) return { label: 'Webhook', kind: 'webhook' };
  if (types.includes('cron_trigger')) return { label: 'Cron', kind: 'cron' };
  if (types.includes('form_trigger')) return { label: 'Formulário', kind: 'form' };
  return { label: 'Manual', kind: 'manual' };
}

function getStepNames(wf: WorkflowRecord): string[] {
  return (wf.nodes || [])
    .filter((n) => n.type !== 'stickyNote' && n.data?.nodeType !== 'sticky_note')
    .slice(0, 4)
    .map((n) => String(n.data?.label || n.data?.nodeType || 'Bloco'));
}

export function ProjectsView({
  workflows,
  executions,
  templates,
  createModalOpen,
  onSetCreateModalOpen,
  onOpenWorkflow,
  onCreateWorkflow,
  onToggleActive,
  onDuplicateWorkflow,
  onExportWorkflow,
  onImportWorkflowFile,
  onDeleteWorkflow,
}: ProjectsViewProps) {
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState<'all' | 'active' | 'inactive'>('all');
  const importFileRef = useRef<HTMLInputElement | null>(null);

  const [newName, setNewName] = useState('');
  const [newDesc, setNewDesc] = useState('');
  const [starter, setStarter] = useState<string>('blank');
  const [creating, setCreating] = useState(false);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return workflows.filter((wf) => {
      if (filter === 'active' && !wf.active) return false;
      if (filter === 'inactive' && wf.active) return false;
      if (!q) return true;
      return (
        wf.name.toLowerCase().includes(q) ||
        (wf.description || '').toLowerCase().includes(q)
      );
    });
  }, [workflows, search, filter]);

  const activeCount = workflows.filter((w) => w.active).length;
  const successCount = executions.filter((e) => e.status === 'success').length;
  const successRate = executions.length > 0 ? Math.round((successCount / executions.length) * 100) : 100;

  const lastExecutionByWorkflow = useMemo(() => {
    const map: Record<string, ExecutionRecord> = {};
    for (const ex of executions) {
      if (!map[ex.workflowId]) {
        map[ex.workflowId] = ex;
      }
    }
    return map;
  }, [executions]);

  const handleCreateSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newName.trim()) return;
    setCreating(true);
    try {
      await onCreateWorkflow({
        name: newName.trim(),
        description: newDesc.trim(),
        starter,
      });
      setNewName('');
      setNewDesc('');
      setStarter('blank');
      onSetCreateModalOpen(false);
    } finally {
      setCreating(false);
    }
  };

  return (
    <div className="flex-1 overflow-y-auto bg-[#F7F9F1]">
      <div className="w-full min-h-full px-6 lg:px-8 py-6 space-y-5 flex flex-col">
        {/* Open-Source Workbench Header */}
        <div className="flex flex-wrap items-center justify-between gap-4">
          <h1 className="text-xl font-bold tracking-tight text-[#1F291A]">Fluxos</h1>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => importFileRef.current?.click()}
              className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-[#BEC383] bg-white px-3.5 text-[13px] font-medium text-[#34402D] hover:border-[#4EA427] hover:text-[#1F291A] transition-colors"
            >
              <Upload className="w-4 h-4 text-[#56634E]" />
              Importar .json
            </button>
            <button
              type="button"
              onClick={() => onSetCreateModalOpen(true)}
              className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#348315] px-4 text-[13px] font-semibold text-white hover:bg-[#4EA427] transition-colors"
            >
              <Plus className="w-4 h-4" />
              Novo Fluxo
            </button>
            <input
              ref={importFileRef}
              type="file"
              accept="application/json,.json"
              className="hidden"
              onChange={async (e) => {
                const file = e.target.files?.[0];
                e.target.value = '';
                if (!file) return;
                try {
                  const parsed = JSON.parse(await file.text());
                  await onImportWorkflowFile(parsed);
                } catch {
                  alert('Arquivo JSON de fluxo inválido.');
                }
              }}
            />
          </div>
        </div>

        {/* Balanced 3-Card Summary Row */}
        <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-3">
          <div className="flex items-center justify-between rounded-xl border border-[#BEC383] bg-white px-5 py-4 shadow-[var(--shadow-xs)]">
            <div>
              <div className="text-xs font-medium text-[#56634E]">Fluxos criados</div>
              <div className="mt-1 text-2xl font-bold tracking-tight text-[#1F291A] tabular-nums">
                {workflows.length}
              </div>
            </div>
            <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-[#F7F9F1] border border-[#E2E7CE] text-[#348315]">
              <Workflow className="h-5 w-5" />
            </div>
          </div>

          <div className="flex items-center justify-between rounded-xl border border-[#BEC383] bg-white px-5 py-4 shadow-[var(--shadow-xs)]">
            <div>
              <div className="text-xs font-medium text-[#56634E]">Ativos em escuta</div>
              <div className="mt-1 flex items-baseline gap-2">
                <span className="text-2xl font-bold tracking-tight text-[#348315] tabular-nums">
                  {activeCount}
                </span>
                <span className="text-xs font-medium text-[#56634E]">
                  de {workflows.length}
                </span>
              </div>
            </div>
            <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-[#F7F9F1] border border-[#E2E7CE] text-[#348315]">
              <Radio className={`h-5 w-5 ${activeCount > 0 ? 'text-[#4EA427]' : 'text-[#56634E]'}`} />
            </div>
          </div>

          <div className="flex items-center justify-between rounded-xl border border-[#BEC383] bg-white px-5 py-4 shadow-[var(--shadow-xs)]">
            <div>
              <div className="text-xs font-medium text-[#56634E]">Execuções</div>
              <div className="mt-1 flex items-baseline gap-2">
                <span className="text-2xl font-bold tracking-tight text-[#1F291A] tabular-nums">
                  {executions.length}
                </span>
                <span className="text-xs font-semibold text-[#348315] tabular-nums">
                  {successRate}% OK
                </span>
              </div>
            </div>
            <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-[#F7F9F1] border border-[#E2E7CE] text-[#348315]">
              <Activity className="h-5 w-5" />
            </div>
          </div>
        </div>

        {/* Search & Status Filter */}
        <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between">
          <div className="relative flex-1 max-w-sm">
            <Search className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-[#56634E]" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Filtrar fluxos..."
              className="w-full h-9 rounded-lg border border-[#BEC383] bg-white pl-9 pr-3 text-[13px] text-[#1F291A] placeholder:text-[#7A8772] focus:border-[#4EA427] focus:outline-none"
            />
          </div>

          <div className="inline-flex h-9 items-center rounded-lg border border-[#BEC383] bg-white p-0.5">
            {(
              [
                { id: 'all', label: 'Todos' },
                { id: 'active', label: 'Ativos' },
                { id: 'inactive', label: 'Inativos' },
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setFilter(opt.id)}
                className={`h-full rounded-md px-3.5 text-[13px] font-medium transition-colors ${
                  filter === opt.id
                    ? 'bg-[#141D13] text-[#D8E987] font-semibold'
                    : 'text-[#56634E] hover:text-[#1F291A]'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        {/* n8n / GitHub Actions Style Workflow Rows */}
        <div className="space-y-2">
          {filtered.map((wf) => {
            const trigger = getTriggerLabel(wf);
            const lastExec = lastExecutionByWorkflow[wf.id];
            const steps = getStepNames(wf);
            const totalNodes = (wf.nodes || []).filter(
              (n) => n.type !== 'stickyNote' && n.data?.nodeType !== 'sticky_note'
            ).length;

            return (
              <div
                key={wf.id}
                onClick={() => onOpenWorkflow(wf)}
                className="group flex flex-col gap-3 rounded-lg border border-[#BEC383] bg-white px-4 py-3.5 transition-colors hover:border-[#4EA427] cursor-pointer sm:flex-row sm:items-center sm:justify-between"
              >
                {/* Left: Status dot + Name + Pipeline Step Chips */}
                <div className="min-w-0 flex-1 space-y-2">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span
                      className={`h-2.5 w-2.5 shrink-0 rounded-full ${
                        wf.active ? 'bg-[#4EA427]' : 'bg-[#C8D4C0]'
                      }`}
                    />
                    <span className="truncate text-[15px] font-semibold text-[#1F291A] group-hover:text-[#348315]">
                      {wf.name}
                    </span>
                    <span className="inline-flex shrink-0 items-center gap-1 rounded-md border border-[#E2E7CE] bg-[#F7F9F1] px-2 py-0.5 text-xs font-medium text-[#56634E]">
                      {trigger.kind === 'webhook' ? (
                        <Webhook className="w-3 h-3 text-[#348315]" />
                      ) : trigger.kind === 'cron' ? (
                        <Clock className="w-3 h-3 text-[#348315]" />
                      ) : (
                        <Play className="w-3 h-3 text-[#56634E]" />
                      )}
                      {trigger.label}
                    </span>
                  </div>

                  {/* Step Chain (clean sans-serif, never cramped 10px mono) */}
                  <div className="flex flex-wrap items-center gap-1.5 pl-5 text-xs text-[#56634E]">
                    {steps.map((s, idx) => (
                      <span key={`${wf.id}-s-${idx}`} className="inline-flex items-center gap-1.5">
                        <span className="rounded-md bg-[#F7F9F1] border border-[#E2E7CE] px-2 py-0.5 text-xs font-medium text-[#34402D]">
                          {s}
                        </span>
                        {idx < steps.length - 1 && <span className="text-[#9AA895]">→</span>}
                      </span>
                    ))}
                    {totalNodes > steps.length && (
                      <span className="text-xs font-medium text-[#7A8772]">+{totalNodes - steps.length}</span>
                    )}
                  </div>
                </div>

                {/* Right: Last Run + Switch + Actions */}
                <div
                  className="flex items-center justify-between gap-3 sm:justify-end shrink-0 pl-4 sm:pl-0"
                  onClick={(e) => e.stopPropagation()}
                >
                  {lastExec ? (
                    <span className="inline-flex items-center gap-1.5 font-mono text-[11px] tabular-nums text-[#56634E]">
                      <span
                        className={`h-1.5 w-1.5 rounded-full ${
                          lastExec.status === 'success' ? 'bg-[#4EA427]' : 'bg-[#B91C1C]'
                        }`}
                      />
                      {lastExec.status === 'success' ? `${lastExec.durationMs}ms` : 'erro'}
                    </span>
                  ) : (
                    <span className="font-mono text-[11px] text-[#9AA895]">—</span>
                  )}

                  <button
                    type="button"
                    role="switch"
                    aria-checked={wf.active}
                    onClick={() => onToggleActive(wf)}
                    title={wf.active ? 'Desativar fluxo' : 'Ativar fluxo'}
                    className={`relative inline-flex h-5 w-9 shrink-0 items-center rounded-full border transition-colors ${
                      wf.active
                        ? 'border-[#348315] bg-[#4EA427]'
                        : 'border-[#BEC383] bg-[#E2E7CE]'
                    }`}
                  >
                    <span
                      className={`inline-block h-3.5 w-3.5 transform rounded-full bg-white transition-transform ${
                        wf.active ? 'translate-x-4' : 'translate-x-0.5'
                      }`}
                    />
                  </button>

                  <div className="flex items-center gap-0.5">
                    <button
                      type="button"
                      onClick={() => onDuplicateWorkflow(wf)}
                      title="Duplicar"
                      className="rounded-md p-1.5 text-[#56634E] hover:bg-[#F7F9F1] hover:text-[#1F291A]"
                    >
                      <Copy className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => onExportWorkflow(wf)}
                      title="Exportar .json"
                      className="rounded-md p-1.5 text-[#56634E] hover:bg-[#F7F9F1] hover:text-[#1F291A]"
                    >
                      <Download className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => onDeleteWorkflow(wf)}
                      title="Excluir"
                      className="rounded-md p-1.5 text-[#56634E] hover:bg-[#FEE2E2] hover:text-[#991B1B]"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => onOpenWorkflow(wf)}
                      className="ml-1 inline-flex h-7 items-center gap-1 rounded-md border border-[#BEC383] bg-[#F7F9F1] px-2.5 text-xs font-semibold text-[#1F291A] hover:border-[#4EA427] hover:text-[#348315] transition-colors"
                    >
                      Editor
                      <ArrowRight className="w-3 h-3" />
                    </button>
                  </div>
                </div>
              </div>
            );
          })}

          {filtered.length === 0 && (
            <div className="rounded-lg border border-dashed border-[#BEC383] bg-white py-12 text-center space-y-2.5">
              <div className="text-xs text-[#56634E]">
                {workflows.length === 0
                  ? 'Nenhum fluxo criado ainda.'
                  : 'Nenhum fluxo encontrado para este filtro.'}
              </div>
              {workflows.length === 0 && (
                <button
                  type="button"
                  onClick={() => onSetCreateModalOpen(true)}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-[#348315] px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-[#4EA427]"
                >
                  <Plus className="w-3.5 h-3.5" />
                  Criar primeiro fluxo
                </button>
              )}
            </div>
          )}
        </div>

        {/* Quick-Start Open-Source Starters when workspace is still small */}
        {workflows.length <= 4 && templates.length > 0 && !search && (
          <div className="pt-4 space-y-3">
            <div className="flex items-center gap-2 text-xs font-semibold text-[#56634E]">
              <Sparkles className="w-3.5 h-3.5 text-[#348315]" />
              Comece rápido com um modelo pronto
            </div>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              {templates.slice(0, 3).map((tpl) => (
                <button
                  key={tpl.id}
                  type="button"
                  onClick={() =>
                    onCreateWorkflow({
                      name: tpl.name,
                      description: tpl.description,
                      starter: tpl.id,
                    })
                  }
                  className="group flex flex-col justify-between rounded-lg border border-[#E2E7CE] bg-white p-4 text-left transition-colors hover:border-[#4EA427]"
                >
                  <div>
                    <div className="text-sm font-semibold text-[#1F291A] group-hover:text-[#348315] line-clamp-1">
                      {tpl.name}
                    </div>
                    <div className="mt-1.5 text-[13px] text-[#56634E] line-clamp-2 leading-relaxed">
                      {tpl.description}
                    </div>
                  </div>
                  <div className="mt-3 inline-flex items-center gap-1 text-xs font-semibold text-[#348315]">
                    Usar modelo <ArrowRight className="w-3.5 h-3.5" />
                  </div>
                </button>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Create New Project Modal */}
      {createModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#141D13]/50 p-4">
          <form
            onSubmit={handleCreateSubmit}
            className="ui-pop w-full max-w-lg rounded-lg border border-[#BEC383] bg-white shadow-2xl overflow-visible"
          >
            <div className="flex items-center justify-between rounded-t-lg border-b border-[#E2E7CE] px-5 py-3.5">
              <h2 className="text-sm font-bold text-[#1F291A]">Novo Fluxo</h2>
              <button
                type="button"
                onClick={() => onSetCreateModalOpen(false)}
                className="rounded-md p-1 text-[#56634E] hover:text-[#1F291A]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 space-y-4">
              <div>
                <label className="mb-1 block text-xs font-semibold text-[#1F291A]">Nome *</label>
                <input
                  required
                  autoFocus
                  type="text"
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                  placeholder="Ex: Monitoramento ERP + Alerta"
                  className="w-full rounded-lg border border-[#BEC383] bg-white px-3 py-2 text-xs text-[#1F291A] focus:border-[#4EA427] focus:outline-none"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-[#1F291A]">Descrição</label>
                <input
                  type="text"
                  value={newDesc}
                  onChange={(e) => setNewDesc(e.target.value)}
                  placeholder="Opcional"
                  className="w-full rounded-lg border border-[#BEC383] bg-white px-3 py-2 text-xs text-[#1F291A] focus:border-[#4EA427] focus:outline-none"
                />
              </div>

              <div>
                <label className="mb-2 block text-xs font-semibold text-[#1F291A]">Início</label>
                <div className="grid grid-cols-3 gap-2">
                  {[
                    { id: 'blank', title: 'Em branco' },
                    { id: 'webhook', title: 'Webhook' },
                    { id: 'cron', title: 'Agendado' },
                  ].map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => setStarter(opt.id)}
                      className={`rounded-lg border px-3 py-2 text-xs font-medium transition-colors ${
                        starter === opt.id
                          ? 'border-[#348315] bg-[#D8E987]/50 text-[#1F291A] font-semibold'
                          : 'border-[#E2E7CE] bg-[#F7F9F1] text-[#56634E] hover:border-[#4EA427]'
                      }`}
                    >
                      {opt.title}
                    </button>
                  ))}
                </div>

                {templates.length > 0 && (
                  <div className="mt-3">
                    <CustomSelect
                      value={templates.some((t) => t.id === starter) ? starter : ''}
                      placeholder="Ou usar um template pronto..."
                      options={[
                        { value: '', label: 'Nenhum template' },
                        ...templates.map((t) => ({ value: t.id, label: t.name })),
                      ]}
                      onChange={(val) => setStarter(val || 'blank')}
                    />
                  </div>
                )}
              </div>
            </div>

            <div className="flex items-center justify-end gap-2 rounded-b-lg border-t border-[#E2E7CE] px-5 py-3">
              <button
                type="button"
                onClick={() => onSetCreateModalOpen(false)}
                className="rounded-lg px-3.5 py-1.5 text-xs font-medium text-[#56634E] hover:text-[#1F291A]"
              >
                Cancelar
              </button>
              <button
                type="submit"
                disabled={creating || !newName.trim()}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#348315] px-4 py-1.5 text-xs font-semibold text-white hover:bg-[#4EA427] disabled:opacity-50 transition-colors"
              >
                {creating ? 'Criando...' : 'Criar'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
