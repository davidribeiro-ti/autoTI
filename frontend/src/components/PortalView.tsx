import React, { useEffect, useMemo, useState } from 'react';
import {
  CheckCircle2,
  Clock,
  FlaskConical,
  Loader2,
  Play,
  RefreshCw,
  Search,
  ShieldAlert,
  Terminal,
  X,
  XCircle,
} from 'lucide-react';
import { api } from '../api';
import type { ExecutionRecord, PortalActionRecord } from '../types';

interface PortalViewProps {
  onOpenWorkflow: (workflowId: string) => void;
  onNotify: (msg: string, type?: 'success' | 'error' | 'info') => void;
}

export const PortalView: React.FC<PortalViewProps> = ({ onOpenWorkflow, onNotify }) => {
  const [actions, setActions] = useState<PortalActionRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('Todos');

  const [selected, setSelected] = useState<PortalActionRecord | null>(null);
  const [formValues, setFormValues] = useState<Record<string, string>>({});
  const [running, setRunning] = useState(false);
  const [lastResult, setLastResult] = useState<ExecutionRecord | null>(null);

  const loadActions = async () => {
    setLoading(true);
    try {
      const data = await api.listPortalActions();
      setActions(data);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Erro ao carregar Portal N1.', 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadActions();
  }, []);

  const categories = useMemo(() => {
    const set = new Set<string>(['Todos']);
    for (const a of actions) set.add(a.category || 'Operações');
    return Array.from(set);
  }, [actions]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return actions.filter((a) => {
      if (category !== 'Todos' && (a.category || 'Operações') !== category) return false;
      if (!q) return true;
      return (
        a.name.toLowerCase().includes(q) ||
        a.description.toLowerCase().includes(q) ||
        (a.category || '').toLowerCase().includes(q)
      );
    });
  }, [actions, search, category]);

  const openModal = (action: PortalActionRecord) => {
    const initial: Record<string, string> = {};
    for (const f of action.fields || []) {
      initial[f.name] = f.type === 'select' && f.options?.[0] ? f.options[0] : '';
    }
    setFormValues(initial);
    setLastResult(null);
    setSelected(action);
  };

  const handleRun = async (dryRun: boolean) => {
    if (!selected) return;
    for (const f of selected.fields || []) {
      if (f.required && !String(formValues[f.name] || '').trim()) {
        onNotify(`Preencha o campo obrigatório: ${f.label || f.name}`, 'error');
        return;
      }
    }
    setRunning(true);
    setLastResult(null);
    try {
      const exec = await api.runPortalAction(selected.workflowId, formValues, dryRun);
      setLastResult(exec);
      if (exec.status === 'waiting_approval') {
        onNotify('Runbook pausado aguardando aprovação em Operações → Aprovações.', 'info');
      } else if (exec.status === 'success') {
        onNotify(
          dryRun
            ? `Simulação (Dry-Run) concluída em ${exec.durationMs}ms.`
            : `Runbook executado com sucesso em ${exec.durationMs}ms.`,
          'success'
        );
      } else {
        onNotify(exec.error || 'Runbook finalizou com erro.', 'error');
      }
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Erro ao executar runbook.', 'error');
    } finally {
      setRunning(false);
    }
  };

  return (
    <div className="flex-1 w-full min-w-0 h-full overflow-y-auto bg-[#F7F9F1]">
      <div className="w-full min-h-full px-6 lg:px-8 py-6 space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-[#1F291A]">Portal N1</h1>
          <p className="mt-1 text-sm text-[#5A6754]">
            Catálogo self-service de runbooks aprovados para a equipe de suporte disparar sem acesso direto aos servidores.
          </p>
        </div>
        <button
          type="button"
          onClick={loadActions}
          className="inline-flex h-9 items-center gap-2 rounded-lg border border-[#D7E0D1] bg-white px-3.5 text-xs font-medium text-[#1F291A] hover:bg-[#F7F9F1] transition-colors self-start sm:self-auto"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
          Atualizar
        </button>
      </div>

      {/* Filter Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="relative flex-1 max-w-sm">
          <Search className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[#7A8873]" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Buscar runbook ou ação..."
            className="h-9 w-full rounded-lg border border-[#D7E0D1] bg-white pl-9 pr-3 text-sm text-[#1F291A] placeholder:text-[#8A9783] focus:border-[#4EA427] focus:outline-none"
          />
        </div>

        <div className="flex items-center gap-1.5 flex-wrap">
          {categories.map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setCategory(cat)}
              className={`h-8 rounded-lg px-3 text-xs font-medium transition-colors ${
                category === cat
                  ? 'bg-[#111910] text-white'
                  : 'border border-[#D7E0D1] bg-white text-[#5A6754] hover:bg-[#F7F9F1]'
              }`}
            >
              {cat}
            </button>
          ))}
        </div>
      </div>

      {/* Cards Grid */}
      {loading ? (
        <div className="flex items-center justify-center py-20 text-sm text-[#5A6754]">
          <Loader2 className="w-4 h-4 animate-spin mr-2" /> Carregando catálogo N1...
        </div>
      ) : filtered.length === 0 ? (
        <div className="rounded-xl border border-dashed border-[#D7E0D1] bg-white px-6 py-14 text-center">
          <Terminal className="w-8 h-8 mx-auto text-[#7A8873] mb-3" />
          <p className="text-sm font-medium text-[#1F291A]">Nenhum runbook publicado no Portal N1</p>
          <p className="mt-1 text-xs text-[#5A6754] max-w-md mx-auto">
            Abra qualquer fluxo no Editor e clique em <strong>Opções → Publicar no Portal N1</strong> para disponibilizar uma ação guiada para a equipe de suporte.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
          {filtered.map((action) => (
            <div
              key={action.workflowId}
              className="flex flex-col justify-between rounded-xl border border-[#E2E7CE] bg-white p-5 hover:border-[#4EA427]/60 transition-colors"
            >
              <div>
                <div className="flex items-center justify-between gap-2 mb-3">
                  <span className="inline-flex items-center rounded-md border border-[#E2E7CE] bg-[#F7F9F1] px-2 py-0.5 text-[11px] font-medium text-[#348315]">
                    {action.category || 'Operações'}
                  </span>
                  <span className="text-[11px] text-[#7A8873]">
                    {action.fields.length > 0 ? `${action.fields.length} campo(s)` : 'Disparo direto'}
                  </span>
                </div>
                <h3 className="text-sm font-semibold text-[#1F291A] leading-snug">{action.name}</h3>
                <p className="mt-1.5 text-xs text-[#5A6754] line-clamp-2 leading-relaxed">
                  {action.description}
                </p>
              </div>

              <div className="mt-5 pt-3.5 border-t border-[#E2E7CE]/70 flex items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={() => onOpenWorkflow(action.workflowId)}
                  className="text-xs font-medium text-[#5A6754] hover:text-[#1F291A] transition-colors"
                >
                  Ver fluxo
                </button>
                <button
                  type="button"
                  onClick={() => openModal(action)}
                  className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-[#4EA427] px-3.5 text-xs font-semibold text-white hover:bg-[#348315] transition-colors"
                >
                  <Play className="w-3 h-3 fill-current" />
                  Executar
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Runbook Execution Modal */}
      {selected && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-[2px]">
          <div className="w-full max-w-lg rounded-2xl border border-[#E2E7CE] bg-white shadow-xl overflow-hidden">
            <div className="flex items-start justify-between gap-3 border-b border-[#E2E7CE] px-5 py-4">
              <div>
                <span className="inline-flex items-center rounded-md border border-[#E2E7CE] bg-[#F7F9F1] px-2 py-0.5 text-[11px] font-medium text-[#348315] mb-1">
                  {selected.category}
                </span>
                <h2 className="text-base font-semibold text-[#1F291A]">{selected.name}</h2>
                <p className="mt-0.5 text-xs text-[#5A6754]">{selected.description}</p>
              </div>
              <button
                type="button"
                onClick={() => setSelected(null)}
                className="rounded-lg p-1.5 text-[#5A6754] hover:bg-[#F7F9F1]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="px-5 py-4 space-y-3.5 max-h-[65vh] overflow-y-auto">
              {selected.fields.length === 0 ? (
                <div className="rounded-lg border border-[#E2E7CE] bg-[#F7F9F1] p-3.5 text-xs text-[#5A6754]">
                  Este runbook não exige parâmetros adicionais. Clique em <strong>Simular</strong> para validar sem alterações reais ou em <strong>Executar Runbook</strong>.
                </div>
              ) : (
                selected.fields.map((f) => (
                  <div key={f.name}>
                    <label className="block text-xs font-medium text-[#1F291A] mb-1">
                      {f.label || f.name}
                      {f.required && <span className="text-red-500 ml-0.5">*</span>}
                    </label>
                    {f.type === 'textarea' ? (
                      <textarea
                        rows={3}
                        value={formValues[f.name] || ''}
                        onChange={(e) => setFormValues((prev) => ({ ...prev, [f.name]: e.target.value }))}
                        placeholder={f.placeholder || ''}
                        className="w-full rounded-lg border border-[#D7E0D1] bg-white px-3 py-2 text-sm text-[#1F291A] focus:border-[#4EA427] focus:outline-none"
                      />
                    ) : f.type === 'select' && f.options?.length ? (
                      <select
                        value={formValues[f.name] || ''}
                        onChange={(e) => setFormValues((prev) => ({ ...prev, [f.name]: e.target.value }))}
                        className="h-9 w-full rounded-lg border border-[#D7E0D1] bg-white px-3 text-sm text-[#1F291A] focus:border-[#4EA427] focus:outline-none"
                      >
                        {f.options.map((opt) => (
                          <option key={opt} value={opt}>
                            {opt}
                          </option>
                        ))}
                      </select>
                    ) : (
                      <input
                        type={f.type === 'number' || f.type === 'email' ? f.type : 'text'}
                        value={formValues[f.name] || ''}
                        onChange={(e) => setFormValues((prev) => ({ ...prev, [f.name]: e.target.value }))}
                        placeholder={f.placeholder || ''}
                        className="h-9 w-full rounded-lg border border-[#D7E0D1] bg-white px-3 text-sm text-[#1F291A] focus:border-[#4EA427] focus:outline-none"
                      />
                    )}
                  </div>
                ))
              )}

              {lastResult && (
                <div className="rounded-xl border border-[#E2E7CE] bg-[#F7F9F1] p-3.5 space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 text-xs font-semibold text-[#1F291A]">
                      {lastResult.status === 'success' ? (
                        <CheckCircle2 className="w-4 h-4 text-[#4EA427]" />
                      ) : lastResult.status === 'waiting_approval' ? (
                        <ShieldAlert className="w-4 h-4 text-amber-500" />
                      ) : (
                        <XCircle className="w-4 h-4 text-red-500" />
                      )}
                      <span>
                        {lastResult.dryRun && '[DRY-RUN] '}
                        {lastResult.status === 'success'
                          ? 'Concluído'
                          : lastResult.status === 'waiting_approval'
                          ? 'Aguardando Aprovação'
                          : 'Erro na Execução'}
                      </span>
                    </div>
                    <span className="inline-flex items-center gap-1 text-[11px] text-[#5A6754]">
                      <Clock className="w-3 h-3" /> {lastResult.durationMs}ms · {lastResult.steps.length} passo(s)
                    </span>
                  </div>
                  {lastResult.error && (
                    <p className="text-xs text-red-600">{lastResult.error}</p>
                  )}
                  <div className="space-y-1">
                    {lastResult.steps.map((s, idx) => (
                      <div key={`${s.nodeId}-${idx}`} className="flex items-center justify-between text-xs text-[#5A6754]">
                        <span className="truncate">{idx + 1}. {s.label}</span>
                        <span className="shrink-0 font-mono text-[11px]">{s.durationMs}ms</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>

            <div className="flex items-center justify-end gap-2 border-t border-[#E2E7CE] bg-[#F7F9F1]/60 px-5 py-3.5">
              <button
                type="button"
                onClick={() => handleRun(true)}
                disabled={running}
                className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-[#D7E0D1] bg-white px-3.5 text-xs font-medium text-[#1F291A] hover:bg-[#F7F9F1] disabled:opacity-50 transition-colors"
              >
                <FlaskConical className="w-3.5 h-3.5 text-[#348315]" />
                Simular (Dry-Run)
              </button>
              <button
                type="button"
                onClick={() => handleRun(false)}
                disabled={running}
                className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#4EA427] px-4 text-xs font-semibold text-white hover:bg-[#348315] disabled:opacity-50 transition-colors"
              >
                {running ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Play className="w-3.5 h-3.5 fill-current" />}
                {running ? 'Executando...' : 'Executar Runbook'}
              </button>
            </div>
          </div>
        </div>
      )}
      </div>
    </div>
  );
};
