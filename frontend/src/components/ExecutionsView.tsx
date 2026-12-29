import { useEffect, useMemo, useState } from 'react';
import {
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Copy,
  RefreshCw,
  Sparkles,
  Trash2,
  XCircle,
} from 'lucide-react';
import type { ExecutionRecord } from '../types';

interface ExecutionsViewProps {
  executions: ExecutionRecord[];
  onRefresh: () => void;
  onSeedExamples: () => void;
  onClear: () => void;
}

const TRIGGER_NAMES: Record<string, string> = {
  manual: 'Manual',
  webhook: 'Webhook',
  cron: 'Agendado',
  form: 'Formulário',
  imap: 'E-mail',
  sub_workflow: 'Sub-fluxo',
};

function formatShortTime(iso: string): string {
  try {
    const d = new Date(iso);
    return d.toLocaleString('pt-BR', {
      day: '2-digit',
      month: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return iso;
  }
}

export function ExecutionsView({
  executions,
  onRefresh,
  onSeedExamples,
  onClear,
}: ExecutionsViewProps) {
  const [statusFilter, setStatusFilter] = useState<'all' | 'success' | 'error'>('all');
  const [selectedId, setSelectedId] = useState<string | null>(executions[0]?.id || null);
  const [expandedSteps, setExpandedSteps] = useState<Record<number, boolean>>({});
  const [copiedStepIdx, setCopiedStepIdx] = useState<number | null>(null);

  const filtered = useMemo(() => {
    if (statusFilter === 'all') return executions;
    return executions.filter((e) => e.status === statusFilter);
  }, [executions, statusFilter]);

  const active = filtered.find((e) => e.id === selectedId) || filtered[0] || null;

  // By default keep all steps collapsed for a calm screen; auto-open only a failing step
  useEffect(() => {
    if (!active) {
      setExpandedSteps({});
      return;
    }
    const errIdx = active.steps.findIndex((s) => s.status === 'error');
    setExpandedSteps(errIdx >= 0 ? { [errIdx]: true } : {});
  }, [active?.id]);

  const toggleStep = (idx: number) => {
    setExpandedSteps((prev) => ({ ...prev, [idx]: !prev[idx] }));
  };

  const copyStepJson = (idx: number, output: unknown) => {
    navigator.clipboard.writeText(JSON.stringify(output ?? {}, null, 2));
    setCopiedStepIdx(idx);
    setTimeout(() => setCopiedStepIdx((prev) => (prev === idx ? null : prev)), 1500);
  };

  return (
    <div className="flex h-full flex-1 overflow-hidden bg-[#F7F9F1]">
      {/* Left Execution List — calm, 2 lines per item */}
      <div className="flex w-72 lg:w-80 shrink-0 flex-col border-r border-[#E2E7CE] bg-white">
        <div className="border-b border-[#E2E7CE] px-4 py-3.5 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-base font-bold text-[#1F291A]">Execuções</h2>
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={onRefresh}
                title="Atualizar"
                className="inline-flex h-7 w-7 items-center justify-center rounded-md text-[#56634E] hover:bg-[#F7F9F1] hover:text-[#1F291A]"
              >
                <RefreshCw className="w-3.5 h-3.5" />
              </button>
              {executions.length > 0 && (
                <button
                  type="button"
                  onClick={onClear}
                  title="Limpar histórico"
                  className="inline-flex h-7 w-7 items-center justify-center rounded-md text-[#56634E] hover:bg-[#FEE2E2] hover:text-[#991B1B]"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          </div>

          <div className="grid grid-cols-3 rounded-lg bg-[#F7F9F1] p-0.5 gap-0.5">
            {(
              [
                { id: 'all', label: 'Todas' },
                { id: 'success', label: 'Sucesso' },
                { id: 'error', label: 'Erros' },
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setStatusFilter(opt.id)}
                className={`rounded-md py-1.5 text-xs font-medium transition-colors ${
                  statusFilter === opt.id
                    ? 'bg-white text-[#1F291A] font-semibold shadow-xs'
                    : 'text-[#56634E] hover:text-[#1F291A]'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        <div className="flex-1 overflow-y-auto divide-y divide-[#E2E7CE]/70">
          {filtered.length === 0 && (
            <div className="py-12 px-4 text-center space-y-3">
              <div className="text-xs text-[#56634E]">Nenhuma execução encontrada.</div>
              {executions.length === 0 && (
                <button
                  type="button"
                  onClick={onSeedExamples}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-[#BEC383] bg-white px-3 py-1.5 text-xs font-medium text-[#348315] hover:border-[#4EA427]"
                >
                  <Sparkles className="w-3.5 h-3.5" />
                  Carregar exemplos
                </button>
              )}
            </div>
          )}

          {filtered.map((ex) => {
            const isSelected = active?.id === ex.id;
            return (
              <button
                key={ex.id}
                type="button"
                onClick={() => setSelectedId(ex.id)}
                className={`relative w-full px-4 py-3 text-left transition-colors ${
                  isSelected ? 'bg-[#F7F9F1]' : 'bg-white hover:bg-[#F7F9F1]/60'
                }`}
              >
                {isSelected && (
                  <span className="absolute left-0 top-2 bottom-2 w-[3px] rounded-r bg-[#348315]" />
                )}
                <div className="flex items-center gap-2 min-w-0">
                  <span
                    className={`h-2 w-2 shrink-0 rounded-full ${
                      ex.status === 'success' ? 'bg-[#4EA427]' : 'bg-[#DC2626]'
                    }`}
                  />
                  <span className="truncate text-[13px] font-semibold text-[#1F291A]">
                    {ex.workflowName}
                  </span>
                </div>
                <div className="mt-1 flex items-center justify-between pl-4 text-xs text-[#56634E] tabular-nums">
                  <span>{formatShortTime(ex.startedAt)}</span>
                  <span>{ex.durationMs}ms</span>
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Right Detail — Calm Progressive Disclosure */}
      <div className="flex-1 overflow-y-auto px-6 py-7 sm:px-8">
        {active ? (
          <div className="w-full space-y-6">
            {/* Simple, Calm Header */}
            <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[#E2E7CE] pb-5">
              <div className="space-y-1">
                <h3 className="text-lg font-bold tracking-tight text-[#1F291A]">
                  {active.workflowName}
                </h3>
                <div className="flex flex-wrap items-center gap-2 text-[13px] text-[#56634E] tabular-nums">
                  <span>{formatShortTime(active.startedAt)}</span>
                  <span className="text-[#BEC383]">·</span>
                  <span>{TRIGGER_NAMES[active.triggerSource] || active.triggerSource}</span>
                  <span className="text-[#BEC383]">·</span>
                  <span>{active.durationMs}ms</span>
                </div>
              </div>

              <div className="flex items-center gap-2">
                {active.dryRun && (
                  <span className="inline-flex items-center rounded-full border border-[#4EA427]/40 bg-[#F7F9F1] px-2.5 py-1 text-[11px] font-semibold text-[#348315]">
                    DRY-RUN
                  </span>
                )}
                <span
                  className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold ${
                    active.status === 'success'
                      ? 'bg-[#D8E987]/80 text-[#27690E]'
                      : active.status === 'waiting_approval'
                      ? 'bg-amber-100 text-amber-800'
                      : active.status === 'suppressed'
                      ? 'bg-[#F7F9F1] text-[#56634E] border border-[#D7E0D1]'
                      : 'bg-[#FEE2E2] text-[#991B1B]'
                  }`}
                >
                  {active.status === 'success' ? (
                    <CheckCircle2 className="w-3.5 h-3.5" />
                  ) : (
                    <XCircle className="w-3.5 h-3.5" />
                  )}
                  {active.status === 'success'
                    ? 'Concluído'
                    : active.status === 'waiting_approval'
                    ? 'Aguardando Aprovação'
                    : active.status === 'suppressed'
                    ? 'Suprimido'
                    : 'Falhou'}
                </span>
              </div>
            </div>

            {active.error && (
              <div className="rounded-lg border border-[#FCA5A5] bg-[#FEF2F2] px-4 py-3 text-[13px] text-[#991B1B]">
                {active.error}
              </div>
            )}

            {/* Collapsible Step List (click any step to inspect details) */}
            <div className="space-y-2">
              <div className="flex items-center justify-between text-xs text-[#56634E] px-1">
                <span className="font-medium">
                  Passos executados ({active.steps.length})
                </span>
                <span>Clique em um passo para ver os dados</span>
              </div>

              <div className="overflow-hidden rounded-xl border border-[#BEC383] bg-white divide-y divide-[#E2E7CE]">
                {active.steps.map((step, i) => {
                  const isOpen = Boolean(expandedSteps[i]);
                  const summaryLog = step.error || step.logs[0] || '';

                  return (
                    <div key={`${step.nodeId}-${i}`}>
                      <button
                        type="button"
                        onClick={() => toggleStep(i)}
                        className="flex w-full items-center justify-between gap-4 px-4 py-3.5 text-left transition-colors hover:bg-[#F7F9F1]"
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <span className="text-[#56634E] shrink-0">
                            {isOpen ? (
                              <ChevronDown className="w-4 h-4" />
                            ) : (
                              <ChevronRight className="w-4 h-4" />
                            )}
                          </span>

                          {step.status === 'success' ? (
                            <CheckCircle2 className="w-4 h-4 shrink-0 text-[#4EA427]" />
                          ) : (
                            <XCircle className="w-4 h-4 shrink-0 text-[#DC2626]" />
                          )}

                          <div className="min-w-0">
                            <div className="truncate text-sm font-semibold text-[#1F291A]">
                              {step.label}
                            </div>
                            {summaryLog && !isOpen && (
                              <div className="truncate text-xs text-[#56634E] max-w-md mt-0.5">
                                {summaryLog}
                              </div>
                            )}
                          </div>
                        </div>

                        <span className="shrink-0 text-xs text-[#56634E] tabular-nums">
                          {step.durationMs}ms
                        </span>
                      </button>

                      {isOpen && (
                        <div className="border-t border-[#E2E7CE] bg-[#F7F9F1] px-5 py-4 space-y-3">
                          {step.logs.length > 0 && (
                            <div className="space-y-1 text-xs text-[#34402D]">
                              {step.logs.map((line, idx) => (
                                <div key={idx}>{line}</div>
                              ))}
                            </div>
                          )}

                          {step.error && (
                            <div className="rounded-lg border border-[#FCA5A5] bg-[#FEF2F2] px-3 py-2 text-xs text-[#991B1B]">
                              {step.error}
                            </div>
                          )}

                          <div className="space-y-1.5">
                            <div className="flex items-center justify-between">
                              <span className="text-xs font-medium text-[#56634E]">
                                Dados retornados (JSON)
                              </span>
                              <button
                                type="button"
                                onClick={() => copyStepJson(i, step.output)}
                                className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-xs font-medium text-[#348315] hover:bg-[#D8E987]/50"
                              >
                                {copiedStepIdx === i ? (
                                  <Check className="w-3.5 h-3.5" />
                                ) : (
                                  <Copy className="w-3.5 h-3.5" />
                                )}
                                {copiedStepIdx === i ? 'Copiado' : 'Copiar'}
                              </button>
                            </div>
                            <pre className="max-h-72 overflow-auto rounded-lg border border-[#E2E7CE] bg-white p-3.5 font-mono text-xs leading-relaxed text-[#1F291A]">
                              {JSON.stringify(step.output, null, 2)}
                            </pre>
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        ) : (
          <div className="flex h-full items-center justify-center text-sm text-[#56634E]">
            Selecione uma execução à esquerda para ver os detalhes.
          </div>
        )}
      </div>
    </div>
  );
}
