import { useState } from 'react';
import { Check, CheckCircle2, ChevronDown, ChevronUp, Copy, Terminal, XCircle } from 'lucide-react';
import type { ExecutionRecord } from '../types';

interface ExecutionConsoleProps {
  execution: ExecutionRecord | null;
  onSelectNode: (nodeId: string) => void;
}

export function ExecutionConsole({ execution, onSelectNode }: ExecutionConsoleProps) {
  const [open, setOpen] = useState(true);
  const [selectedStepIdx, setSelectedStepIdx] = useState(0);
  const [copied, setCopied] = useState(false);

  if (!execution) return null;

  const activeStep = execution.steps[selectedStepIdx] || execution.steps[0];

  const handleCopyOutput = () => {
    if (!activeStep) return;
    navigator.clipboard.writeText(JSON.stringify(activeStep.output ?? {}, null, 2));
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  };

  return (
    <div className="border-t border-[#243222] bg-[#141D13] text-[#E6EFE2]">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        className="flex w-full items-center justify-between px-4 py-2 text-xs hover:bg-[#1B2719] transition-colors"
      >
        <div className="flex items-center gap-3">
          <Terminal className="w-3.5 h-3.5 text-[#D8E987]" />
          <span className="font-mono text-[11px] font-bold uppercase tracking-wider text-white">
            Console de Execução
          </span>
          <span
            className={`tabular-nums inline-flex items-center gap-1 rounded px-2 py-0.5 font-mono text-[10px] font-bold ${
              execution.status === 'success'
                ? 'bg-[#348315] text-[#D8E987]'
                : 'bg-[#7F1D1D] text-[#FECACA]'
            }`}
          >
            {execution.status === 'success' ? (
              <CheckCircle2 className="w-3 h-3" />
            ) : (
              <XCircle className="w-3 h-3" />
            )}
            {execution.status === 'success' ? 'OK' : 'ERRO'} · {execution.durationMs}ms
          </span>
          <span className="font-mono text-[10px] text-[#8DA388] tabular-nums">
            {execution.steps.length} bloco(s)
          </span>
        </div>
        {open ? (
          <ChevronDown className="w-4 h-4 text-[#8DA388]" />
        ) : (
          <ChevronUp className="w-4 h-4 text-[#8DA388]" />
        )}
      </button>

      {open && (
        <div className="grid h-52 grid-cols-12 border-t border-[#243222]">
          {/* Steps rail */}
          <div className="col-span-4 overflow-y-auto border-r border-[#243222] bg-[#141D13] p-2 space-y-1">
            {execution.steps.map((step, idx) => (
              <button
                key={`${step.nodeId}-${idx}`}
                type="button"
                onClick={() => {
                  setSelectedStepIdx(idx);
                  onSelectNode(step.nodeId);
                }}
                className={`flex w-full items-center justify-between rounded-md px-2.5 py-1.5 text-left text-xs transition-colors ${
                  idx === selectedStepIdx
                    ? 'bg-[#21301F] text-white border border-[#4EA427]'
                    : 'hover:bg-[#1B2719] text-[#B4C4AF] border border-transparent'
                }`}
              >
                <span className="flex items-center gap-2 truncate">
                  {step.status === 'success' ? (
                    <CheckCircle2 className="w-3.5 h-3.5 shrink-0 text-[#4EA427]" />
                  ) : (
                    <XCircle className="w-3.5 h-3.5 shrink-0 text-[#F87171]" />
                  )}
                  <span className="truncate font-medium">{step.label}</span>
                </span>
                <span className="tabular-nums font-mono text-[10px] text-[#8DA388]">
                  {step.durationMs}ms
                </span>
              </button>
            ))}
          </div>

          {/* Active step dark terminal output */}
          <div className="col-span-8 flex flex-col overflow-hidden bg-[#0F160E]">
            <div className="flex items-center justify-between border-b border-[#1E2B1C] px-3 py-1.5 font-mono text-[10px] text-[#8DA388]">
              <span>OUTPUT // {activeStep?.label || '—'}</span>
              {activeStep && (
                <button
                  type="button"
                  onClick={handleCopyOutput}
                  className="inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-[#D8E987] hover:bg-[#1E2B1C]"
                >
                  {copied ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                  {copied ? 'Copiado' : 'Copiar JSON'}
                </button>
              )}
            </div>
            <div className="flex-1 overflow-y-auto p-3 font-mono text-[11px]">
              {activeStep ? (
                <div className="space-y-2">
                  {activeStep.logs.length > 0 && (
                    <div className="text-[#9EB299] space-y-0.5">
                      {activeStep.logs.map((l, i) => (
                        <div key={i}>
                          <span className="text-[#4EA427]">▸</span> {l}
                        </div>
                      ))}
                    </div>
                  )}
                  {activeStep.error && (
                    <div className="rounded border border-[#7F1D1D] bg-[#450A0A]/60 px-2.5 py-1.5 text-[#FCA5A5] font-semibold">
                      ERRO: {activeStep.error}
                    </div>
                  )}
                  <pre className="text-[#D8E987] whitespace-pre-wrap leading-relaxed">
                    {JSON.stringify(activeStep.output, null, 2)}
                  </pre>
                </div>
              ) : (
                <div className="text-[#7A9175]">Nenhum passo executado.</div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
