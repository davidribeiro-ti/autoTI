import { NodeResizer, type NodeProps } from '@xyflow/react';
import { StickyNote, X } from 'lucide-react';
import type { OpsFlowNode } from '../types';

export interface StickyNoteCallbacks {
  onChangeText: (id: string, text: string) => void;
  onChangeColor: (id: string, color: 'yellow' | 'green' | 'blue' | 'gray') => void;
  onDelete: (id: string) => void;
}

let sharedCallbacks: StickyNoteCallbacks = {
  onChangeText: () => {},
  onChangeColor: () => {},
  onDelete: () => {},
};

export function setStickyNoteCallbacks(cb: StickyNoteCallbacks) {
  sharedCallbacks = cb;
}

const COLOR_STYLES: Record<
  'yellow' | 'green' | 'blue' | 'gray',
  { bg: string; border: string; header: string; dot: string }
> = {
  yellow: { bg: '#FEF9C3', border: '#EAB308', header: '#FEF08A', dot: '#EAB308' },
  green: { bg: '#ECFCCB', border: '#84CC16', header: '#D9F99D', dot: '#65A30D' },
  blue: { bg: '#E0F2FE', border: '#38BDF8', header: '#BAE6FD', dot: '#0284C7' },
  gray: { bg: '#F1F5F9', border: '#94A3B8', header: '#E2E8F0', dot: '#64748B' },
};

export function StickyNoteNode({ id, data, selected }: NodeProps<OpsFlowNode>) {
  const colorKey = (data.color as 'yellow' | 'green' | 'blue' | 'gray') || 'yellow';
  const palette = COLOR_STYLES[colorKey] || COLOR_STYLES.yellow;

  return (
    <>
      <NodeResizer
        isVisible={true}
        minWidth={180}
        minHeight={110}
        lineStyle={{
          borderColor: 'transparent',
          borderWidth: 5,
        }}
        handleStyle={{
          width: 12,
          height: 12,
          backgroundColor: 'transparent',
          border: 'none',
        }}
      />

      <div
        style={{
          backgroundColor: palette.bg,
          borderColor: palette.border,
          color: '#1E293B',
        }}
        className={`group flex h-full w-full flex-col rounded-xl border transition-shadow ${
          selected ? 'shadow-md' : 'shadow-sm'
        }`}
      >
        {/* Header / Drag Handle */}
        <div
          style={{ backgroundColor: palette.header, borderColor: palette.border }}
          className="flex shrink-0 items-center justify-between border-b px-2.5 py-1.5 rounded-t-[10px]"
        >
          <div className="flex items-center gap-1.5 text-[11px] font-bold text-[#1E293B]">
            <StickyNote className="w-3.5 h-3.5" />
            <span>Nota / Runbook</span>
          </div>

          <div className="flex items-center gap-1">
            {(['yellow', 'green', 'blue', 'gray'] as const).map((c) => (
              <button
                key={c}
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  sharedCallbacks.onChangeColor(id, c);
                }}
                title={`Cor ${c}`}
                className={`nodrag h-3 w-3 rounded-full border ${
                  colorKey === c ? 'border-[#1E293B] scale-110' : 'border-black/20'
                }`}
                style={{ backgroundColor: COLOR_STYLES[c].dot }}
              />
            ))}
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                sharedCallbacks.onDelete(id);
              }}
              title="Remover nota"
              className="nodrag ml-1 rounded p-0.5 text-[#334155] hover:bg-black/10"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        {/* Editable Content filling stretched height/width */}
        <textarea
          value={String(data.text ?? '')}
          onChange={(e) => sharedCallbacks.onChangeText(id, e.target.value)}
          placeholder="Documente o procedimento (runbook) ou estique esta nota para agrupar nós em cima dela..."
          className="nodrag nowheel flex-1 min-h-0 w-full resize-none bg-transparent p-2.5 text-xs leading-relaxed text-[#1E293B] placeholder:text-[#64748B] focus:outline-none"
        />
      </div>
    </>
  );
}
