import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  ChevronDown,
  ChevronRight,
  Copy,
  Download,
  GripHorizontal,
  GripVertical,
  LayoutGrid,
  Maximize2,
  PanelLeftOpen,
  Play,
  Plus,
  Save,
  Search,
  Settings,
  StickyNote,
  Trash2,
  Unlink,
  X,
} from 'lucide-react';
import { NodeIcon } from './icons';
import type { NodeCatalogItem, NodeCategory, OpsFlowNode } from '../types';

export type CanvasMenuState =
  | {
      kind: 'pane';
      x: number;
      y: number;
      flowPos: { x: number; y: number };
      initialPicking?: boolean;
    }
  | {
      kind: 'node';
      x: number;
      y: number;
      node: OpsFlowNode;
    }
  | {
      kind: 'connect-drop';
      x: number;
      y: number;
      flowPos: { x: number; y: number };
      fromNodeId: string;
      fromHandleId: string | null;
      fromHandleType: 'source' | 'target';
    };

interface CanvasActionMenuProps {
  menu: CanvasMenuState | null;
  catalog: NodeCatalogItem[];
  categories: NodeCategory[];
  categoryMap: Record<string, NodeCategory>;
  hasEdgesForNode: boolean;
  onClose: () => void;
  onAddNodeAt: (
    item: NodeCatalogItem,
    pos: { x: number; y: number },
    connection?: {
      fromNodeId: string;
      fromHandleId?: string | null;
      fromHandleType?: 'source' | 'target';
    }
  ) => void;
  onAddNodeAtScreen: (
    item: NodeCatalogItem,
    screenPos: { x: number; y: number },
    connection?: {
      fromNodeId: string;
      fromHandleId?: string | null;
      fromHandleType?: 'source' | 'target';
    }
  ) => void;
  onOpenPalette: () => void;
  onAddStickyNote: (pos: { x: number; y: number }) => void;
  onExportWorkflow: () => void;
  onFitView: () => void;
  onAutoLayout: () => void;
  onExecute: () => void;
  onSave: () => void;
  onEditNode: (nodeId: string) => void;
  onDuplicateNode: (node: OpsFlowNode) => void;
  onDisconnectNode: (nodeId: string) => void;
  onDeleteNode: (nodeId: string) => void;
}

const SHORT_CAT: Record<string, string> = {
  triggers: 'Gatilhos',
  communication: 'Comunicação',
  monitoring: 'Rede & Monit.',
  servers: 'Servidores',
  cloud: 'Cloud',
  identity: 'Segurança & AD',
  devops: 'DevOps & Apps',
  data: 'Dados & SQL',
  logic: 'Lógica & IA',
};

function getPickerWidth() {
  return typeof window !== 'undefined' ? Math.min(580, window.innerWidth - 24) : 580;
}

function getPickerHeight() {
  return typeof window !== 'undefined' ? Math.min(580, window.innerHeight - 80) : 580;
}

export function CanvasActionMenu({
  menu,
  catalog,
  categories,
  categoryMap,
  hasEdgesForNode,
  onClose,
  onAddNodeAt,
  onAddNodeAtScreen,
  onOpenPalette,
  onAddStickyNote,
  onExportWorkflow,
  onFitView,
  onAutoLayout,
  onExecute,
  onSave,
  onEditNode,
  onDuplicateNode,
  onDisconnectNode,
  onDeleteNode,
}: CanvasActionMenuProps) {
  const [pickingNode, setPickingNode] = useState(false);
  const [search, setSearch] = useState('');
  const [activeCat, setActiveCat] = useState<string>('all');
  const [collapsedCats, setCollapsedCats] = useState<Record<string, boolean>>({});
  const [pos, setPos] = useState<{ left: number; top: number }>({ left: 100, top: 100 });
  const [wasMoved, setWasMoved] = useState(false);
  const [isDraggingPanel, setIsDraggingPanel] = useState(false);

  const menuRef = useRef<HTMLDivElement | null>(null);
  const dragOffsetRef = useRef<{ dx: number; dy: number }>({ dx: 0, dy: 0 });

  // Reset position and state whenever a new menu opens
  useEffect(() => {
    const startInPicker =
      menu?.kind === 'connect-drop' || (menu?.kind === 'pane' && Boolean(menu.initialPicking));
    setPickingNode(startInPicker);
    setSearch('');
    setActiveCat('all');
    setWasMoved(false);
    setIsDraggingPanel(false);
    if (menu) {
      const w = startInPicker ? getPickerWidth() : 240;
      const h = startInPicker ? getPickerHeight() : 280;
      setPos({
        left: Math.min(Math.max(12, menu.x), Math.max(12, window.innerWidth - w - 12)),
        top: Math.min(Math.max(64, menu.y), Math.max(64, window.innerHeight - h - 12)),
      });
    }
  }, [menu]);

  // Keep panel within viewport when expanding to picker
  useEffect(() => {
    if (!pickingNode) return;
    const w = getPickerWidth();
    const h = getPickerHeight();
    setPos((prev) => ({
      left: Math.min(Math.max(12, prev.left), Math.max(12, window.innerWidth - w - 12)),
      top: Math.min(Math.max(64, prev.top), Math.max(64, window.innerHeight - h - 12)),
    }));
  }, [pickingNode]);

  // Drag panel listeners
  useEffect(() => {
    if (!isDraggingPanel) return;
    const onMove = (e: MouseEvent) => {
      const panelWidth = menuRef.current?.offsetWidth || (pickingNode ? 320 : 240);
      const panelHeight = menuRef.current?.offsetHeight || (pickingNode ? 420 : 260);
      const nextLeft = Math.min(
        Math.max(8, e.clientX - dragOffsetRef.current.dx),
        Math.max(8, window.innerWidth - panelWidth - 8)
      );
      const nextTop = Math.min(
        Math.max(60, e.clientY - dragOffsetRef.current.dy),
        Math.max(60, window.innerHeight - panelHeight - 8)
      );
      setPos({ left: nextLeft, top: nextTop });
      setWasMoved(true);
    };
    const onUp = () => setIsDraggingPanel(false);
    window.addEventListener('mousemove', onMove);
    window.addEventListener('mouseup', onUp);
    return () => {
      window.removeEventListener('mousemove', onMove);
      window.removeEventListener('mouseup', onUp);
    };
  }, [isDraggingPanel, pickingNode]);

  // Escape & outside-click handling (when pickingNode, keep open during drag; close on Esc or X or outside click)
  useEffect(() => {
    if (!menu) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    const onMouseDown = (e: MouseEvent) => {
      if (pickingNode) return; // In draggable node-picker mode, keep floating freely until closed via X/Esc or selecting a node!
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        onClose();
      }
    };
    window.addEventListener('keydown', onKey);
    document.addEventListener('mousedown', onMouseDown);
    return () => {
      window.removeEventListener('keydown', onKey);
      document.removeEventListener('mousedown', onMouseDown);
    };
  }, [menu, pickingNode, onClose]);

  const filteredCatalog = useMemo(() => {
    const q = search.trim().toLowerCase();
    const excludeTriggers =
      menu?.kind === 'node' || (menu?.kind === 'connect-drop' && menu.fromHandleType === 'source');
    return catalog.filter((n) => {
      if (excludeTriggers && n.isTrigger) return false;
      if (activeCat !== 'all' && n.category !== activeCat) return false;
      if (!q) return true;
      return (
        n.label.toLowerCase().includes(q) ||
        n.description.toLowerCase().includes(q) ||
        n.type.toLowerCase().includes(q)
      );
    });
  }, [catalog, activeCat, search, menu]);

  if (!menu) return null;

  const startPanelDrag = (e: React.MouseEvent) => {
    if ((e.target as HTMLElement).closest('button')) return;
    e.preventDefault();
    dragOffsetRef.current = {
      dx: e.clientX - pos.left,
      dy: e.clientY - pos.top,
    };
    setIsDraggingPanel(true);
  };

  const handlePickNode = (item: NodeCatalogItem) => {
    if (menu.kind === 'pane') {
      if (wasMoved) {
        onAddNodeAtScreen(item, { x: pos.left + 40, y: pos.top + 40 });
      } else {
        onAddNodeAt(item, menu.flowPos);
      }
    } else if (menu.kind === 'connect-drop') {
      const conn = {
        fromNodeId: menu.fromNodeId,
        fromHandleId: menu.fromHandleId,
        fromHandleType: menu.fromHandleType,
      };
      if (wasMoved) {
        onAddNodeAtScreen(item, { x: pos.left + 40, y: pos.top + 40 }, conn);
      } else {
        const dropPos =
          menu.fromHandleType === 'target'
            ? { x: menu.flowPos.x - 250, y: menu.flowPos.y - 45 }
            : { x: menu.flowPos.x, y: menu.flowPos.y - 45 };
        onAddNodeAt(item, dropPos, conn);
      }
    } else {
      onAddNodeAt(
        item,
        { x: menu.node.position.x + 310, y: menu.node.position.y },
        { fromNodeId: menu.node.id, fromHandleType: 'source' }
      );
    }
    onClose();
  };

  const showPicker = pickingNode || menu.kind === 'connect-drop';
  const menuWidth = showPicker ? getPickerWidth() : 240;

  return (
    <div
      ref={menuRef}
      style={{ left: pos.left, top: pos.top, width: menuWidth }}
      className={`fixed z-50 rounded-2xl border bg-white overflow-hidden select-none ${
        isDraggingPanel
          ? 'border-[#4EA427] shadow-2xl ring-2 ring-[#D8E987]'
          : 'border-[#BEC383] shadow-xl'
      }`}
    >
      {showPicker ? (
        <div className="flex flex-col" style={{ maxHeight: getPickerHeight() }}>
          {/* Draggable Header Bar */}
          <div
            onMouseDown={startPanelDrag}
            title="Clique e arraste para mover esta lista para qualquer lugar do canvas"
            className="flex cursor-grab items-center justify-between gap-2 border-b border-[#E2E7CE] bg-[#F7F9F1] px-4 py-3 active:cursor-grabbing"
          >
            <div className="flex items-center gap-2 min-w-0">
              {menu.kind !== 'connect-drop' && (
                <button
                  type="button"
                  onClick={() => setPickingNode(false)}
                  className="rounded-lg p-1 text-[#348315] hover:bg-[#D8E987]"
                  title="Voltar ao menu"
                >
                  <ArrowLeft className="w-4 h-4" />
                </button>
              )}
              <GripHorizontal className="w-4 h-4 shrink-0 text-[#7A8772]" />
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <span className="truncate text-xs font-bold text-[#1F291A]">
                    {menu.kind === 'connect-drop'
                      ? menu.fromHandleType === 'target'
                        ? 'Escolher nó anterior para ligar'
                        : `Auto-ligar próximo nó${menu.fromHandleId ? ` (${menu.fromHandleId})` : ''}`
                      : menu.kind === 'node'
                      ? 'Conectar próximo nó'
                      : 'Adicionar nó'}
                  </span>
                  <span className="rounded-full bg-[#D8E987] px-2 py-0.5 text-[10px] font-bold text-[#348315]">
                    {filteredCatalog.length}
                  </span>
                </div>
                <div className="truncate text-[10px] text-[#56634E]">
                  {menu.kind === 'connect-drop'
                    ? 'Clique em um nó para criar e conectar · Arraste a barra para mover'
                    : 'Arraste a barra superior para mover para qualquer lugar do canvas'}
                </div>
              </div>
            </div>

            <button
              type="button"
              onClick={onClose}
              title="Fechar (Esc)"
              className="rounded-lg p-1.5 text-[#56634E] hover:bg-[#D8E987] hover:text-[#1F291A]"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* Search & Category Pills */}
          <div className="border-b border-[#E2E7CE] p-3.5 space-y-2.5">
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-2.5 h-3.5 w-3.5 text-[#56634E]" />
              <input
                autoFocus
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Buscar Telegram, SSH, Docker, Formulário, IA..."
                className="w-full rounded-xl border border-[#BEC383] bg-[#F7F9F1] py-2 pl-8 pr-8 text-xs text-[#1F291A] placeholder:text-[#7A8772] focus:border-[#4EA427] focus:bg-white focus:outline-none"
              />
              {search && (
                <button
                  type="button"
                  onClick={() => setSearch('')}
                  className="absolute right-2.5 top-2 rounded p-0.5 text-[#56634E] hover:bg-[#D8E987]"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>

            <div className="flex flex-wrap gap-1.5">
              <button
                type="button"
                onClick={() => setActiveCat('all')}
                className={`rounded-lg px-2.5 py-1 text-[11px] font-semibold transition-colors ${
                  activeCat === 'all'
                    ? 'bg-[#348315] text-white'
                    : 'border border-[#E2E7CE] bg-[#F7F9F1] text-[#4A5544] hover:border-[#4EA427]'
                }`}
              >
                Todos ({catalog.filter((n) => !((menu?.kind === 'node' || (menu?.kind === 'connect-drop' && menu.fromHandleType === 'source')) && n.isTrigger)).length})
              </button>
              {categories.map((cat) => {
                const excludeTriggers =
                  menu?.kind === 'node' ||
                  (menu?.kind === 'connect-drop' && menu.fromHandleType === 'source');
                const catCount = catalog.filter(
                  (n) => n.category === cat.id && !(excludeTriggers && n.isTrigger)
                ).length;
                if (catCount === 0) return null;
                return (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => setActiveCat(cat.id)}
                    className={`rounded-lg px-2 py-1 text-[11px] font-semibold transition-colors ${
                      activeCat === cat.id
                        ? 'bg-[#348315] text-white'
                        : 'border border-[#E2E7CE] bg-[#F7F9F1] text-[#4A5544] hover:border-[#4EA427]'
                    }`}
                  >
                    {SHORT_CAT[cat.id] || cat.label}{' '}
                    <span className="opacity-75 text-[10px]">{catCount}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Grouped Spacious Grid of Draggable / Clickable Node Cards */}
          <div className="flex-1 overflow-y-auto p-3.5 space-y-4">
            {filteredCatalog.length > 0 ? (
              categories.map((cat) => {
                const catNodes = filteredCatalog.filter((n) => n.category === cat.id);
                if (catNodes.length === 0) return null;
                const isCollapsed = collapsedCats[cat.id] && !search.trim() && activeCat === 'all';
                return (
                  <div key={cat.id} className="space-y-2">
                    <button
                      type="button"
                      onClick={() =>
                        setCollapsedCats((prev) => ({ ...prev, [cat.id]: !prev[cat.id] }))
                      }
                      className="flex w-full items-center justify-between rounded-lg bg-[#F7F9F1] px-2.5 py-1.5 text-left hover:bg-[#D8E987]/35 transition-colors"
                    >
                      <span className="flex items-center gap-2 text-[11px] font-bold uppercase tracking-wide text-[#1F291A]">
                        <span
                          className="h-2.5 w-2.5 rounded-full shrink-0"
                          style={{ backgroundColor: cat.color || 'var(--brand-primary)' }}
                        />
                        {cat.label}
                      </span>
                      <span className="inline-flex items-center gap-1 text-[10px] font-bold text-[#56634E]">
                        <span className="rounded-full bg-white px-2 py-0.5 border border-[#E2E7CE]">
                          {catNodes.length}
                        </span>
                        {isCollapsed ? (
                          <ChevronRight className="w-3.5 h-3.5" />
                        ) : (
                          <ChevronDown className="w-3.5 h-3.5" />
                        )}
                      </span>
                    </button>

                    {!isCollapsed && (
                      <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                        {catNodes.map((item) => {
                          const catMeta = categoryMap[item.category];
                          return (
                            <div
                              key={item.type}
                              draggable
                              onDragStart={(e) => {
                                e.dataTransfer.setData('application/opsflow-node', item.type);
                                e.dataTransfer.effectAllowed = 'move';
                              }}
                              onClick={() => handlePickNode(item)}
                              title={item.description}
                              className="group relative flex cursor-grab flex-col items-center justify-start gap-2 rounded-xl border border-[#E2E7CE] bg-[#F7F9F1]/60 p-3 text-center transition-colors hover:border-[#4EA427] hover:bg-white active:cursor-grabbing"
                            >
                              <span className="absolute right-1.5 top-1.5 flex h-5 w-5 items-center justify-center rounded-md bg-[#D8E987] text-[#348315] opacity-0 group-hover:opacity-100 transition-opacity">
                                <Plus className="h-3 w-3" />
                              </span>

                              <div className="icon-tile flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-[#E2E7CE] bg-white transition-colors group-hover:border-[#4EA427]">
                                <NodeIcon name={item.icon} className="w-5 h-5" />
                              </div>

                              <div className="min-w-0 w-full">
                                <div className="line-clamp-2 text-[11px] font-bold leading-tight text-[#1F291A] group-hover:text-[#348315]">
                                  {item.label}
                                </div>
                                <div className="mt-0.5 truncate text-[10px] text-[#56634E]">
                                  {SHORT_CAT[catMeta?.id || ''] || catMeta?.label}
                                </div>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                );
              })
            ) : (
              <div className="py-10 text-center text-xs text-[#56634E]">
                Nenhum nó encontrado para "{search}".
              </div>
            )}
          </div>

          <div className="border-t border-[#E2E7CE] bg-[#F7F9F1] px-4 py-2 text-[11px] text-[#56634E]">
            Clique para inserir ou arraste qualquer bloco direto para o canvas.
          </div>
        </div>
      ) : menu.kind === 'pane' ? (
        <div>
          <div
            onMouseDown={startPanelDrag}
            className="flex cursor-grab items-center justify-between border-b border-[#E2E7CE] bg-[#F7F9F1] px-3.5 py-2 active:cursor-grabbing"
          >
            <span className="text-[10px] font-bold uppercase tracking-wider text-[#348315]">
              Ações do Canvas
            </span>
            <GripHorizontal className="w-3.5 h-3.5 text-[#7A8772]" />
          </div>
          <div className="p-1.5 space-y-0.5">
            <button
              type="button"
              onClick={() => setPickingNode(true)}
              className="flex w-full items-center gap-2.5 rounded-xl px-2.5 py-2 text-left text-xs font-semibold text-[#1F291A] hover:bg-[#D8E987]/60 hover:text-[#348315]"
            >
              <Plus className="w-4 h-4 text-[#4EA427]" />
              Adicionar Nó
            </button>
            <button
              type="button"
              onClick={() => {
                onOpenPalette();
                onClose();
              }}
              className="flex w-full items-center gap-2.5 rounded-xl px-2.5 py-2 text-left text-xs font-medium text-[#1F291A] hover:bg-[#F7F9F1]"
            >
              <PanelLeftOpen className="w-4 h-4 text-[#348315]" />
              Abrir Biblioteca Lateral
            </button>
            <button
              type="button"
              onClick={() => {
                onAddStickyNote(menu.flowPos);
                onClose();
              }}
              className="flex w-full items-center gap-2.5 rounded-xl px-2.5 py-2 text-left text-xs font-medium text-[#1F291A] hover:bg-[#F7F9F1]"
            >
              <StickyNote className="w-4 h-4 text-[#D97706]" />
              Adicionar Nota (Runbook)
            </button>

            <div className="my-1 border-t border-[#E2E7CE]" />

            <button
              type="button"
              onClick={() => {
                onFitView();
                onClose();
              }}
              className="flex w-full items-center gap-2.5 rounded-xl px-2.5 py-2 text-left text-xs font-medium text-[#1F291A] hover:bg-[#F7F9F1]"
            >
              <Maximize2 className="w-4 h-4 text-[#56634E]" />
              Enquadrar Fluxo (Fit View)
            </button>
            <button
              type="button"
              onClick={() => {
                onAutoLayout();
                onClose();
              }}
              className="flex w-full items-center gap-2.5 rounded-xl px-2.5 py-2 text-left text-xs font-medium text-[#1F291A] hover:bg-[#F7F9F1]"
            >
              <LayoutGrid className="w-4 h-4 text-[#56634E]" />
              Organizar Layout
            </button>

            <div className="my-1 border-t border-[#E2E7CE]" />

            <button
              type="button"
              onClick={() => {
                onExecute();
                onClose();
              }}
              className="flex w-full items-center gap-2.5 rounded-xl px-2.5 py-2 text-left text-xs font-semibold text-[#348315] hover:bg-[#D8E987]/50"
            >
              <Play className="w-4 h-4 fill-current text-[#4EA427]" />
              Executar Fluxo
            </button>
            <button
              type="button"
              onClick={() => {
                onSave();
                onClose();
              }}
              className="flex w-full items-center gap-2.5 rounded-xl px-2.5 py-2 text-left text-xs font-medium text-[#1F291A] hover:bg-[#F7F9F1]"
            >
              <Save className="w-4 h-4 text-[#56634E]" />
              Salvar Alterações
            </button>
            <button
              type="button"
              onClick={() => {
                onExportWorkflow();
                onClose();
              }}
              className="flex w-full items-center gap-2.5 rounded-xl px-2.5 py-2 text-left text-xs font-medium text-[#1F291A] hover:bg-[#F7F9F1]"
            >
              <Download className="w-4 h-4 text-[#56634E]" />
              Exportar Fluxo (.json)
            </button>
          </div>
        </div>
      ) : (
        <div>
          <div
            onMouseDown={startPanelDrag}
            className="flex cursor-grab items-center justify-between border-b border-[#E2E7CE] bg-[#F7F9F1] px-3.5 py-2 active:cursor-grabbing"
          >
            <div className="min-w-0">
              <div className="truncate text-xs font-bold text-[#1F291A]">
                {menu.node.data.label}
              </div>
              <div className="truncate text-[10px] text-[#56634E]">
                Ações do nó selecionado
              </div>
            </div>
            <GripHorizontal className="w-3.5 h-3.5 shrink-0 text-[#7A8772]" />
          </div>
          <div className="p-1.5 space-y-0.5">
            <button
              type="button"
              onClick={() => {
                onEditNode(menu.node.id);
                onClose();
              }}
              className="flex w-full items-center gap-2.5 rounded-xl px-2.5 py-2 text-left text-xs font-semibold text-[#1F291A] hover:bg-[#D8E987]/60 hover:text-[#348315]"
            >
              <Settings className="w-4 h-4 text-[#348315]" />
              Editar / Configurar Nó
            </button>
            <button
              type="button"
              onClick={() => setPickingNode(true)}
              className="flex w-full items-center gap-2.5 rounded-xl px-2.5 py-2 text-left text-xs font-medium text-[#1F291A] hover:bg-[#F7F9F1]"
            >
              <Plus className="w-4 h-4 text-[#4EA427]" />
              Conectar Próximo Nó
            </button>
            <button
              type="button"
              onClick={() => {
                onDuplicateNode(menu.node);
                onClose();
              }}
              className="flex w-full items-center gap-2.5 rounded-xl px-2.5 py-2 text-left text-xs font-medium text-[#1F291A] hover:bg-[#F7F9F1]"
            >
              <Copy className="w-4 h-4 text-[#56634E]" />
              Duplicar Nó
            </button>

            {hasEdgesForNode && (
              <button
                type="button"
                onClick={() => {
                  onDisconnectNode(menu.node.id);
                  onClose();
                }}
                className="flex w-full items-center gap-2.5 rounded-xl px-2.5 py-2 text-left text-xs font-medium text-[#1F291A] hover:bg-[#F7F9F1]"
              >
                <Unlink className="w-4 h-4 text-[#56634E]" />
                Desconectar Conexões
              </button>
            )}

            <div className="my-1 border-t border-[#E2E7CE]" />

            <button
              type="button"
              onClick={() => {
                onDeleteNode(menu.node.id);
                onClose();
              }}
              className="flex w-full items-center gap-2.5 rounded-xl px-2.5 py-2 text-left text-xs font-semibold text-[#991B1B] hover:bg-[#FEE2E2]"
            >
              <Trash2 className="w-4 h-4 text-[#B91C1C]" />
              Excluir Nó
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
