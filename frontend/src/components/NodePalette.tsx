import { useMemo, useState } from 'react';
import {
  ChevronDown,
  ChevronRight,
  PanelLeftClose,
  Search,
  X,
} from 'lucide-react';
import { NodeIcon } from './icons';
import type { NodeCatalogItem, NodeCategory } from '../types';

interface NodePaletteProps {
  categories: NodeCategory[];
  nodes: NodeCatalogItem[];
  mobileOpen: boolean;
  desktopCollapsed: boolean;
  onCloseMobile: () => void;
  onToggleDesktop: () => void;
  onAddNode: (item: NodeCatalogItem) => void;
}

const SHORT_CAT_LABELS: Record<string, string> = {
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

export function NodePalette({
  categories,
  nodes,
  mobileOpen,
  desktopCollapsed,
  onCloseMobile,
  onToggleDesktop,
  onAddNode,
}: NodePaletteProps) {
  const [search, setSearch] = useState('');
  const [activeCategory, setActiveCategory] = useState<string>('all');
  const [collapsed, setCollapsed] = useState<Record<string, boolean>>({});

  const q = search.trim().toLowerCase();

  const filtered = useMemo(() => {
    return nodes.filter((n) => {
      if (activeCategory !== 'all' && n.category !== activeCategory) return false;
      if (!q) return true;
      return (
        n.label.toLowerCase().includes(q) ||
        n.description.toLowerCase().includes(q) ||
        n.type.toLowerCase().includes(q)
      );
    });
  }, [nodes, activeCategory, q]);

  const toggleCat = (id: string) =>
    setCollapsed((prev) => ({ ...prev, [id]: !prev[id] }));

  const handleSelectNode = (item: NodeCatalogItem) => {
    onAddNode(item);
    onCloseMobile();
  };

  const panelContent = (
    <div className="flex h-full w-full flex-col bg-white">
      {/* Header */}
      <div className="border-b border-[#E2E7CE] p-3.5 space-y-2.5">
        <div className="flex items-center justify-between gap-2">
          <span className="text-xs font-bold text-[#1F291A] truncate">Blocos</span>

          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={onToggleDesktop}
              title="Recolher"
              className="hidden lg:inline-flex rounded-md p-1 text-[#56634E] hover:bg-[#F7F9F1] hover:text-[#1F291A]"
            >
              <PanelLeftClose className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={onCloseMobile}
              title="Fechar"
              className="lg:hidden inline-flex rounded-md p-1 text-[#56634E] hover:bg-[#F7F9F1] hover:text-[#1F291A]"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Search Input */}
        <div className="relative">
          <Search className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-[#56634E]" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Buscar bloco..."
            className="w-full h-8 rounded-lg border border-[#BEC383] bg-[#F7F9F1] pl-8 pr-7 text-xs text-[#1F291A] placeholder:text-[#7A8772] focus:border-[#4EA427] focus:bg-white focus:outline-none transition-colors"
          />
          {search && (
            <button
              type="button"
              onClick={() => setSearch('')}
              aria-label="Limpar busca"
              className="absolute right-2 top-1/2 -translate-y-1/2 rounded p-0.5 text-[#56634E] hover:text-[#1F291A]"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>

        {/* Quick Category Filter Pills */}
        <div className="flex flex-wrap gap-1">
          <button
            type="button"
            onClick={() => setActiveCategory('all')}
            className={`rounded-md px-2 py-1 text-[11px] font-medium transition-colors ${
              activeCategory === 'all'
                ? 'bg-[#141D13] text-[#D8E987] font-semibold'
                : 'border border-[#E2E7CE] bg-[#F7F9F1] text-[#4A5544] hover:border-[#4EA427]'
            }`}
          >
            Todos
          </button>
          {categories.map((cat) => (
            <button
              key={cat.id}
              type="button"
              onClick={() => setActiveCategory(cat.id)}
              className={`rounded-md px-2 py-1 text-[11px] font-medium transition-colors ${
                activeCategory === cat.id
                  ? 'bg-[#141D13] text-[#D8E987] font-semibold'
                  : 'border border-[#E2E7CE] bg-[#F7F9F1] text-[#4A5544] hover:border-[#4EA427]'
              }`}
            >
              {SHORT_CAT_LABELS[cat.id] || cat.label}
            </button>
          ))}
        </div>
      </div>

      {/* Node Grid */}
      <div className="flex-1 overflow-y-auto p-4 space-y-5">
        {filtered.length === 0 && (
          <div className="rounded-xl border border-dashed border-[#BEC383] bg-[#F7F9F1] p-8 text-center text-xs text-[#56634E]">
            Nenhum nó encontrado para "{search}".
          </div>
        )}

        {categories.map((cat) => {
          const catNodes = filtered.filter((n) => n.category === cat.id);
          if (catNodes.length === 0) return null;
          const isCollapsed = collapsed[cat.id] && !q && activeCategory === 'all';

          return (
            <div key={cat.id} className="space-y-2.5">
              <button
                type="button"
                onClick={() => toggleCat(cat.id)}
                className="flex w-full items-center justify-between rounded-lg bg-[#F7F9F1] px-2.5 py-1.5 text-left hover:bg-[#D8E987]/35 transition-colors"
              >
                <span className="flex items-center gap-2 text-[11px] font-bold uppercase tracking-wide text-[#1F291A]">
                  <span
                    className="h-2.5 w-2.5 rounded-full shrink-0"
                    style={{
                      backgroundColor: cat.color || 'var(--brand-primary)',
                    }}
                  />
                  {cat.label}
                </span>
                <span className="flex items-center gap-1.5 text-[10px] font-bold text-[#56634E]">
                  <span className="rounded-full border border-[#E2E7CE] bg-white px-2 py-0.5">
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
                <div className="grid grid-cols-2 gap-2">
                  {catNodes.map((item) => (
                    <div
                      key={item.type}
                      draggable
                      onDragStart={(e) => {
                        e.dataTransfer.setData('application/opsflow-node', item.type);
                        e.dataTransfer.effectAllowed = 'move';
                      }}
                      onClick={() => handleSelectNode(item)}
                      title={item.description}
                      className="group relative flex cursor-grab items-center gap-2.5 rounded-lg border border-[#E2E7CE] bg-[#F7F9F1]/60 p-2.5 text-left transition-colors hover:border-[#4EA427] hover:bg-white active:cursor-grabbing"
                    >
                      <div className="icon-tile flex h-8 w-8 shrink-0 items-center justify-center rounded-md border border-[#E2E7CE] bg-white">
                        <NodeIcon name={item.icon} className="w-4 h-4" />
                      </div>
                      <div className="line-clamp-2 text-[11px] font-semibold leading-tight text-[#1F291A] group-hover:text-[#348315]">
                        {item.label}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );

  return (
    <>
      {/* Desktop Collapsible Minimal Sidebar */}
      {!desktopCollapsed && (
        <aside className="hidden lg:flex h-full w-[330px] shrink-0 border-r border-[#BEC383] bg-white">
          {panelContent}
        </aside>
      )}

      {/* Mobile / Tablet Responsive Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-40 flex lg:hidden">
          <div
            className="fixed inset-0 bg-[#141D13]/45"
            onClick={onCloseMobile}
          />
          <aside className="relative z-50 flex h-full w-[330px] max-w-[90vw] border-r border-[#BEC383] bg-white shadow-xl">
            {panelContent}
          </aside>
        </div>
      )}
    </>
  );
}
