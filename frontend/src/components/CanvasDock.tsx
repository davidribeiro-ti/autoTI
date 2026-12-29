import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Grid3X3,
  Hand,
  HelpCircle,
  LayoutGrid,
  Maximize2,
  Minus,
  MousePointer2,
  Plus,
  Search,
  StickyNote,
  X,
} from 'lucide-react';
import { NodeIcon } from './icons';
import type { NodeCatalogItem, OpsFlowNode } from '../types';

export type CanvasGridStyle = 'dots' | 'lines' | 'none';

interface CanvasDockProps {
  toolMode: 'select' | 'pan';
  ctrlPressed: boolean;
  zoomPercent: number;
  gridStyle: CanvasGridStyle;
  nodes: OpsFlowNode[];
  catalogMap: Record<string, NodeCatalogItem>;
  onChangeToolMode: (mode: 'select' | 'pan') => void;
  onOpenAddNode: () => void;
  onAddStickyNote: () => void;
  onAutoLayout: () => void;
  onZoomIn: () => void;
  onZoomOut: () => void;
  onFitView: () => void;
  onCycleGridStyle: () => void;
  onFocusNode: (node: OpsFlowNode) => void;
}

const GRID_LABELS: Record<CanvasGridStyle, string> = {
  dots: 'Grade: Pontos',
  lines: 'Grade: Linhas',
  none: 'Grade: Limpa',
};

export function CanvasDock({
  toolMode,
  ctrlPressed,
  zoomPercent,
  gridStyle,
  nodes,
  catalogMap,
  onChangeToolMode,
  onOpenAddNode,
  onAddStickyNote,
  onAutoLayout,
  onZoomIn,
  onZoomOut,
  onFitView,
  onCycleGridStyle,
  onFocusNode,
}: CanvasDockProps) {
  const [searchOpen, setSearchOpen] = useState(false);
  const [helpOpen, setHelpOpen] = useState(false);
  const [query, setQuery] = useState('');
  const searchInputRef = useRef<HTMLInputElement | null>(null);

  const effectivePan = toolMode === 'pan' || ctrlPressed;

  // Keyboard shortcuts: Ctrl+K (search), V (select), H (pan)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement)?.tagName;
      const inInput = tag === 'INPUT' || tag === 'TEXTAREA';

      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setHelpOpen(false);
        setSearchOpen((prev) => !prev);
        return;
      }
      if (e.key === 'Escape') {
        setSearchOpen(false);
        setHelpOpen(false);
        return;
      }
      if (inInput) return;

      if (!e.ctrlKey && !e.metaKey && !e.altKey) {
        if (e.key.toLowerCase() === 'v') {
          onChangeToolMode('select');
        } else if (e.key.toLowerCase() === 'h') {
          onChangeToolMode('pan');
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onChangeToolMode]);

  useEffect(() => {
    if (searchOpen) {
      setTimeout(() => searchInputRef.current?.focus(), 20);
    } else {
      setQuery('');
    }
  }, [searchOpen]);

  const flowNodes = useMemo(
    () => nodes.filter((n) => n.type !== 'stickyNote'),
    [nodes]
  );

  const matchingNodes = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return flowNodes;
    return flowNodes.filter((n) => {
      const cat = catalogMap[n.data.nodeType];
      return (
        String(n.data.label || '').toLowerCase().includes(q) ||
        String(n.data.nodeType || '').toLowerCase().includes(q) ||
        String(cat?.label || '').toLowerCase().includes(q)
      );
    });
  }, [catalogMap, flowNodes, query]);

  return (
    <div className="relative flex flex-col items-center gap-2">
      {/* Floating Node Quick-Jump Popover (Ctrl+K) */}
      {searchOpen && (
        <div className="w-[340px] max-w-[90vw] overflow-hidden rounded-2xl border border-[#BEC383] bg-white shadow-xl">
          <div className="flex items-center gap-2 border-b border-[#E2E7CE] bg-[#F7F9F1] px-3 py-2">
            <Search className="h-3.5 w-3.5 shrink-0 text-[#348315]" />
            <input
              ref={searchInputRef}
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Ir para um nó do fluxo..."
              className="w-full bg-transparent text-xs text-[#1F291A] placeholder:text-[#56634E] focus:outline-none"
            />
            <button
              type="button"
              onClick={() => setSearchOpen(false)}
              className="rounded p-0.5 text-[#56634E] hover:text-[#1F291A]"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
          <div className="max-h-56 overflow-y-auto p-1.5 space-y-0.5">
            {matchingNodes.length === 0 ? (
              <div className="py-5 text-center text-[11px] text-[#56634E]">
                Nenhum nó encontrado neste fluxo.
              </div>
            ) : (
              matchingNodes.map((n) => {
                const cat = catalogMap[n.data.nodeType];
                return (
                  <button
                    key={n.id}
                    type="button"
                    onClick={() => {
                      onFocusNode(n);
                      setSearchOpen(false);
                    }}
                    className="flex w-full items-center gap-2.5 rounded-xl px-2.5 py-2 text-left hover:bg-[#D8E987]/45 transition-colors"
                  >
                    <div className="icon-tile flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border border-[#E2E7CE] bg-white">
                      <NodeIcon name={cat?.icon} className="h-4 w-4" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="truncate text-xs font-semibold text-[#1F291A]">
                        {n.data.label}
                      </div>
                      <div className="truncate text-[10px] text-[#56634E]">
                        {cat?.label || n.data.nodeType}
                      </div>
                    </div>
                  </button>
                );
              })
            )}
          </div>
        </div>
      )}

      {/* Floating Keyboard Shortcuts Popover (?) */}
      {helpOpen && (
        <div className="w-[330px] max-w-[90vw] overflow-hidden rounded-2xl border border-[#BEC383] bg-white shadow-xl">
          <div className="flex items-center justify-between border-b border-[#E2E7CE] bg-[#F7F9F1] px-3.5 py-2.5">
            <span className="text-xs font-bold text-[#1F291A]">Atalhos & Navegação do Canvas</span>
            <button
              type="button"
              onClick={() => setHelpOpen(false)}
              className="rounded p-0.5 text-[#56634E] hover:text-[#1F291A]"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
          <div className="p-3 space-y-2 text-[11px]">
            {[
              { keys: 'Arrastar (Esq.)', desc: 'Seleção por retângulo (modo Selecionar)' },
              { keys: 'Ctrl + Arrastar', desc: 'Mover / arrastar o canvas livremente' },
              { keys: 'V / H', desc: 'Alternar entre Selecionar e Mãozinha' },
              { keys: 'Duplo Clique', desc: 'Abrir editor de propriedades do nó' },
              { keys: 'Botão Direito', desc: 'Menu rápido do canvas ou do nó' },
              { keys: 'Puxar Conexão', desc: 'Soltar no vazio para auto-conectar novo nó' },
              { keys: 'Ctrl + K', desc: 'Localizar e centralizar nó no fluxo' },
              { keys: 'Ctrl + Z / Y', desc: 'Desfazer / Refazer alterações' },
            ].map((row) => (
              <div key={row.keys} className="flex items-center justify-between gap-3">
                <span className="text-[#56634E]">{row.desc}</span>
                <kbd className="shrink-0 rounded-md border border-[#BEC383] bg-[#F7F9F1] px-1.5 py-0.5 font-mono text-[10px] font-bold text-[#348315]">
                  {row.keys}
                </kbd>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Main Studio Dock */}
      <div className="flex items-center gap-1 rounded-lg border border-[#243222] bg-[#111910] px-2 py-1.5 text-[#E6EFE2] shadow-lg">
        {/* Tool Mode Toggle (Select vs Pan) */}
        <div className="inline-flex items-center rounded-xl border border-[#243222] bg-[#0D140C] p-0.5">
          <button
            type="button"
            onClick={() => onChangeToolMode('select')}
            title="Selecionar por retângulo (V)"
            className={`inline-flex h-8 w-8 items-center justify-center rounded-lg transition-colors ${
              !effectivePan
                ? 'bg-[#348315] text-[#D8E987]'
                : 'text-[#8DA388] hover:text-white'
            }`}
          >
            <MousePointer2 className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={() => onChangeToolMode('pan')}
            title="Mover canvas / Mãozinha (H ou segurar Ctrl)"
            className={`inline-flex h-8 w-8 items-center justify-center rounded-lg transition-colors ${
              effectivePan
                ? 'bg-[#348315] text-[#D8E987]'
                : 'text-[#8DA388] hover:text-white'
            }`}
          >
            <Hand className="h-3.5 w-3.5" />
          </button>
        </div>

        <span className="mx-1 h-5 w-px bg-[#243222]" />

        {/* Creation & Layout Tools */}
        <button
          type="button"
          onClick={onOpenAddNode}
          title="Adicionar novo nó ao fluxo"
          className="inline-flex h-8 items-center gap-1.5 rounded-xl bg-[#4EA427] px-3 text-xs font-semibold text-white hover:bg-[#5BB830] transition-colors"
        >
          <Plus className="h-3.5 w-3.5" />
          <span className="hidden sm:inline">Bloco</span>
        </button>

        <button
          type="button"
          onClick={onAddStickyNote}
          title="Adicionar Nota no canvas"
          className="inline-flex h-8 items-center gap-1.5 rounded-xl px-2.5 text-xs font-medium text-[#C2D1BE] hover:bg-[#1E2B1C] hover:text-white transition-colors"
        >
          <StickyNote className="h-3.5 w-3.5 text-[#D8E987]" />
          <span className="hidden md:inline">Nota</span>
        </button>

        <button
          type="button"
          onClick={onAutoLayout}
          title="Organizar nós automaticamente"
          className="inline-flex h-8 items-center gap-1.5 rounded-xl px-2.5 text-xs font-medium text-[#C2D1BE] hover:bg-[#1E2B1C] hover:text-white transition-colors"
        >
          <LayoutGrid className="h-3.5 w-3.5 text-[#D8E987]" />
          <span className="hidden md:inline">Organizar</span>
        </button>

        <span className="mx-1 h-5 w-px bg-[#243222]" />

        {/* Zoom Controls */}
        <div className="inline-flex items-center gap-0.5 rounded-xl border border-[#243222] bg-[#0D140C] px-1 py-0.5">
          <button
            type="button"
            onClick={onZoomOut}
            title="Diminuir zoom"
            className="inline-flex h-7 w-7 items-center justify-center rounded-lg text-[#9EB299] hover:bg-[#1E2B1C] hover:text-white"
          >
            <Minus className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={onFitView}
            title="Ajustar fluxo na tela"
            className="tabular-nums h-7 min-w-[44px] rounded-lg px-1.5 font-mono text-[11px] font-bold text-[#D8E987] hover:bg-[#1E2B1C]"
          >
            {zoomPercent}%
          </button>
          <button
            type="button"
            onClick={onZoomIn}
            title="Aumentar zoom"
            className="inline-flex h-7 w-7 items-center justify-center rounded-lg text-[#9EB299] hover:bg-[#1E2B1C] hover:text-white"
          >
            <Plus className="h-3.5 w-3.5" />
          </button>
        </div>

        <button
          type="button"
          onClick={onFitView}
          title="Centralizar e enquadrar fluxo"
          className="inline-flex h-8 w-8 items-center justify-center rounded-xl text-[#9EB299] hover:bg-[#1E2B1C] hover:text-[#D8E987]"
        >
          <Maximize2 className="h-3.5 w-3.5" />
        </button>

        <span className="mx-1 h-5 w-px bg-[#243222]" />

        {/* Grid, Search & Shortcuts */}
        <button
          type="button"
          onClick={onCycleGridStyle}
          title={GRID_LABELS[gridStyle]}
          className="inline-flex h-8 w-8 items-center justify-center rounded-xl text-[#9EB299] hover:bg-[#1E2B1C] hover:text-[#D8E987]"
        >
          <Grid3X3 className="h-3.5 w-3.5" />
        </button>

        <button
          type="button"
          onClick={() => {
            setHelpOpen(false);
            setSearchOpen((v) => !v);
          }}
          title="Localizar nó no fluxo (Ctrl+K)"
          className={`inline-flex h-8 w-8 items-center justify-center rounded-xl transition-colors ${
            searchOpen
              ? 'bg-[#348315] text-[#D8E987]'
              : 'text-[#9EB299] hover:bg-[#1E2B1C] hover:text-white'
          }`}
        >
          <Search className="h-3.5 w-3.5" />
        </button>

        <button
          type="button"
          onClick={() => {
            setSearchOpen(false);
            setHelpOpen((v) => !v);
          }}
          title="Atalhos e dicas do canvas"
          className={`inline-flex h-8 w-8 items-center justify-center rounded-xl transition-colors ${
            helpOpen
              ? 'bg-[#348315] text-[#D8E987]'
              : 'text-[#9EB299] hover:bg-[#1E2B1C] hover:text-white'
          }`}
        >
          <HelpCircle className="h-3.5 w-3.5" />
        </button>
      </div>
    </div>
  );
}
