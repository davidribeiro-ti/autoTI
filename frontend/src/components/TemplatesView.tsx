import { useMemo, useState } from 'react';
import { ArrowRight, Search } from 'lucide-react';
import type { TemplateItem } from '../types';

interface TemplatesViewProps {
  templates: TemplateItem[];
  onUseTemplate: (tpl: TemplateItem) => Promise<void>;
}

const CATEGORIES = [
  { id: 'all', label: 'Todos' },
  { id: 'infra', label: 'Infra & Servidores' },
  { id: 'servicedesk', label: 'Service Desk' },
  { id: 'acessos', label: 'Acessos & AD' },
  { id: 'seguranca', label: 'Redes & Segurança' },
  { id: 'gestao', label: 'Gestão & Rotinas' },
] as const;

function inferCategory(tpl: TemplateItem): string {
  if (tpl.category) return tpl.category;
  const hay = `${tpl.name} ${(tpl.tags || []).join(' ')}`.toLowerCase();
  if (hay.includes('ssl') || hay.includes('segur') || hay.includes('vpn') || hay.includes('porta')) return 'seguranca';
  if (hay.includes('onboarding') || hay.includes('ad') || hay.includes('m365')) return 'acessos';
  if (hay.includes('glpi') || hay.includes('chamado') || hay.includes('formul')) return 'servicedesk';
  if (hay.includes('relat') || hay.includes('manut') || hay.includes('snmp')) return 'gestao';
  return 'infra';
}

export function TemplatesView({ templates, onUseTemplate }: TemplatesViewProps) {
  const [category, setCategory] = useState<string>('all');
  const [search, setSearch] = useState('');

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return templates.filter((tpl) => {
      if (category !== 'all' && inferCategory(tpl) !== category) return false;
      if (!q) return true;
      return (
        tpl.name.toLowerCase().includes(q) ||
        tpl.description.toLowerCase().includes(q) ||
        (tpl.tags || []).some((t) => t.toLowerCase().includes(q))
      );
    });
  }, [category, search, templates]);

  return (
    <div className="flex-1 overflow-y-auto bg-[#F7F9F1]">
      <div className="w-full min-h-full px-6 lg:px-8 py-6 space-y-5">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h1 className="text-xl font-bold tracking-tight text-[#1F291A]">Playbooks de TI</h1>
            <p className="mt-0.5 text-[13px] text-[#56634E]">
              Modelos prontos para o dia a dia da equipe — clique para abrir no editor e adaptar.
            </p>
          </div>

          <div className="relative w-full sm:w-64">
            <Search className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-[#56634E]" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Buscar playbook..."
              className="w-full h-9 rounded-lg border border-[#BEC383] bg-white pl-9 pr-3 text-[13px] text-[#1F291A] placeholder:text-[#7A8772] focus:border-[#4EA427] focus:outline-none"
            />
          </div>
        </div>

        {/* Clean Discipline Filter Tabs */}
        <div className="flex flex-wrap items-center gap-1.5 border-b border-[#E2E7CE] pb-3.5">
          {CATEGORIES.map((cat) => {
            const active = category === cat.id;
            return (
              <button
                key={cat.id}
                type="button"
                onClick={() => setCategory(cat.id)}
                className={`rounded-lg px-3 py-1.5 text-[13px] font-medium transition-colors ${
                  active
                    ? 'bg-[#141D13] text-[#D8E987] font-semibold'
                    : 'bg-white border border-[#E2E7CE] text-[#56634E] hover:border-[#4EA427] hover:text-[#1F291A]'
                }`}
              >
                {cat.label}
              </button>
            );
          })}
        </div>

        {/* Playbooks Grid */}
        {filtered.length === 0 ? (
          <div className="rounded-xl border border-dashed border-[#BEC383] bg-white py-12 text-center text-sm text-[#56634E]">
            Nenhum playbook encontrado para este filtro.
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-3.5 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {filtered.map((tpl) => (
              <div
                key={tpl.id}
                className="flex flex-col justify-between rounded-xl border border-[#BEC383] bg-white p-5 shadow-[var(--shadow-xs)] transition-colors hover:border-[#4EA427]"
              >
                <div className="space-y-1.5">
                  <h2 className="text-[15px] font-semibold text-[#1F291A]">{tpl.name}</h2>
                  <p className="text-[13px] leading-relaxed text-[#56634E]">{tpl.description}</p>
                </div>

                <div className="mt-4 flex items-center justify-between pt-3 border-t border-[#E2E7CE]">
                  <span className="text-xs text-[#56634E] tabular-nums">
                    {tpl.nodes.length} blocos
                  </span>
                  <button
                    type="button"
                    onClick={() => onUseTemplate(tpl)}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-[#348315] px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-[#4EA427] transition-colors"
                  >
                    Usar modelo
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
