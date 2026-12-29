import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowRight,
  FolderKanban,
  History,
  KeyRound,
  LogOut,
  Moon,
  Plus,
  Search,
  Settings2,
  Sparkles,
  Sun,
  Workflow,
} from 'lucide-react';
import type { WorkflowRecord } from '../types';

interface CommandItem {
  id: string;
  group: 'Fluxos' | 'Navegação' | 'Ações';
  label: string;
  sub?: string;
  badge?: string;
  icon: typeof Workflow;
  action: () => void;
}

interface CommandPaletteProps {
  open: boolean;
  onClose: () => void;
  workflows: WorkflowRecord[];
  isDark: boolean;
  onOpenWorkflow: (wf: WorkflowRecord) => void;
  onNavigate: (view: 'home' | 'executions' | 'templates' | 'credentials' | 'profile') => void;
  onCreateWorkflow: () => void;
  onToggleTheme: () => void;
  onLogout: () => void;
}

export function CommandPalette({
  open,
  onClose,
  workflows,
  isDark,
  onOpenWorkflow,
  onNavigate,
  onCreateWorkflow,
  onToggleTheme,
  onLogout,
}: CommandPaletteProps) {
  const [query, setQuery] = useState('');
  const [activeIndex, setActiveIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (open) {
      setQuery('');
      setActiveIndex(0);
      requestAnimationFrame(() => inputRef.current?.focus());
    }
  }, [open]);

  const allItems = useMemo<CommandItem[]>(() => {
    const wfItems: CommandItem[] = workflows.map((wf) => ({
      id: `wf:${wf.id}`,
      group: 'Fluxos',
      label: wf.name,
      sub: wf.description || `${(wf.nodes || []).length} blocos`,
      badge: wf.active ? 'ON' : 'OFF',
      icon: Workflow,
      action: () => onOpenWorkflow(wf),
    }));

    const navItems: CommandItem[] = [
      {
        id: 'nav:home',
        group: 'Navegação',
        label: 'Ir para Meus Projetos',
        sub: 'Tabela operacional de fluxos',
        icon: FolderKanban,
        action: () => onNavigate('home'),
      },
      {
        id: 'nav:executions',
        group: 'Navegação',
        label: 'Ir para Histórico de Execuções',
        sub: 'Logs, latências e diagnósticos',
        icon: History,
        action: () => onNavigate('executions'),
      },
      {
        id: 'nav:templates',
        group: 'Navegação',
        label: 'Ir para Templates de TI',
        sub: 'Blueprints prontos de automação',
        icon: Sparkles,
        action: () => onNavigate('templates'),
      },
      {
        id: 'nav:credentials',
        group: 'Navegação',
        label: 'Ir para Cofre & Credenciais',
        sub: 'Segredos protegidos com AES-256-GCM',
        icon: KeyRound,
        action: () => onNavigate('credentials'),
      },
      {
        id: 'nav:profile',
        group: 'Navegação',
        label: 'Ir para Sistema & Perfil',
        sub: 'Chaves de API, variáveis e backup',
        icon: Settings2,
        action: () => onNavigate('profile'),
      },
    ];

    const actionItems: CommandItem[] = [
      {
        id: 'act:new',
        group: 'Ações',
        label: 'Criar Novo Fluxo de Automação',
        sub: 'Abrir assistente de criação',
        icon: Plus,
        action: onCreateWorkflow,
      },
      {
        id: 'act:theme',
        group: 'Ações',
        label: isDark ? 'Alternar para Modo Claro' : 'Alternar para Modo Escuro',
        sub: 'Atualizar aparência instantaneamente',
        icon: isDark ? Sun : Moon,
        action: onToggleTheme,
      },
      {
        id: 'act:logout',
        group: 'Ações',
        label: 'Encerrar Sessão (Sair)',
        sub: 'Voltar para tela de login',
        icon: LogOut,
        action: onLogout,
      },
    ];

    return [...actionItems, ...wfItems, ...navItems];
  }, [isDark, onCreateWorkflow, onLogout, onNavigate, onOpenWorkflow, onToggleTheme, workflows]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return allItems.slice(0, 12);
    return allItems.filter(
      (item) =>
        item.label.toLowerCase().includes(q) ||
        (item.sub || '').toLowerCase().includes(q) ||
        item.group.toLowerCase().includes(q)
    );
  }, [allItems, query]);

  useEffect(() => {
    setActiveIndex(0);
  }, [query]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      } else if (e.key === 'ArrowDown') {
        e.preventDefault();
        setActiveIndex((i) => (filtered.length > 0 ? (i + 1) % filtered.length : 0));
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        setActiveIndex((i) => (filtered.length > 0 ? (i - 1 + filtered.length) % filtered.length : 0));
      } else if (e.key === 'Enter' && filtered[activeIndex]) {
        e.preventDefault();
        filtered[activeIndex].action();
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [activeIndex, filtered, onClose, open]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center bg-[#141D13]/55 px-4 pt-[12vh] backdrop-blur-[2px]"
      onClick={onClose}
    >
      <div
        className="ui-pop w-full max-w-lg overflow-hidden rounded-xl border border-[#2A3B27] bg-[#141D13] text-[#E6EFE2] shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Search Input */}
        <div className="flex items-center gap-3 border-b border-[#243222] px-4 py-3">
          <Search className="h-4 w-4 shrink-0 text-[#D8E987]" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Buscar fluxo, tela ou comando..."
            className="w-full bg-transparent text-sm text-white placeholder:text-[#7A9175] focus:outline-none"
          />
          <kbd className="rounded border border-[#2A3B27] bg-[#0F160E] px-1.5 py-0.5 font-mono text-[10px] text-[#8DA388]">
            ESC
          </kbd>
        </div>

        {/* Results */}
        <div className="max-h-80 overflow-y-auto p-2 space-y-0.5">
          {filtered.length === 0 ? (
            <div className="py-10 text-center text-xs text-[#8DA388]">
              Nenhum comando ou fluxo encontrado para &ldquo;{query}&rdquo;.
            </div>
          ) : (
            filtered.map((item, idx) => {
              const Icon = item.icon;
              const isSelected = idx === activeIndex;
              return (
                <button
                  key={item.id}
                  type="button"
                  onMouseEnter={() => setActiveIndex(idx)}
                  onClick={() => {
                    item.action();
                    onClose();
                  }}
                  className={`flex w-full items-center justify-between gap-3 rounded-lg px-3 py-2 text-left transition-colors ${
                    isSelected ? 'bg-[#21301F] text-white' : 'text-[#C2D1BE] hover:bg-[#1B2719]'
                  }`}
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <span
                      className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-md border ${
                        isSelected
                          ? 'border-[#4EA427] bg-[#348315] text-[#D8E987]'
                          : 'border-[#243222] bg-[#10170F] text-[#8DA388]'
                      }`}
                    >
                      <Icon className="h-3.5 w-3.5" />
                    </span>
                    <div className="min-w-0">
                      <div className="truncate text-xs font-semibold">{item.label}</div>
                      {item.sub && (
                        <div className="truncate text-[11px] text-[#8DA388]">{item.sub}</div>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    {item.badge && (
                      <span
                        className={`rounded px-1.5 py-0.5 font-mono text-[9px] font-bold ${
                          item.badge === 'ON'
                            ? 'bg-[#348315] text-[#D8E987]'
                            : 'bg-[#1C271A] text-[#7A9175]'
                        }`}
                      >
                        {item.badge}
                      </span>
                    )}
                    <span className="font-mono text-[10px] text-[#7A9175]">{item.group}</span>
                    {isSelected && <ArrowRight className="h-3 w-3 text-[#D8E987]" />}
                  </div>
                </button>
              );
            })
          )}
        </div>

        {/* Footer hints */}
        <div className="flex items-center justify-between border-t border-[#243222] bg-[#10170F] px-4 py-2 font-mono text-[10px] text-[#7A9175]">
          <span>↑↓ navegar · Enter abrir</span>
          <span>autoTI Command</span>
        </div>
      </div>
    </div>
  );
}
