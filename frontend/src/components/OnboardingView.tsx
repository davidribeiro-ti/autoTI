import { useMemo, useState } from 'react';
import {
  Activity,
  ArrowLeft,
  ArrowRight,
  Bot,
  Check,
  CheckCircle2,
  Cpu,
  Headphones,
  Loader2,
  Server,
  Shield,
  Sparkles,
  Terminal,
  Users,
  Webhook,
  Wrench,
} from 'lucide-react';
import type { AuthUser, OnboardingPayload, TemplateItem } from '../types';

interface OnboardingViewProps {
  user: AuthUser;
  brandName: string;
  templates: TemplateItem[];
  onComplete: (payload: OnboardingPayload) => Promise<void>;
}

const ROLE_OPTIONS = [
  {
    id: 'Infraestrutura & Redes',
    label: 'Infraestrutura & Redes',
    desc: 'Servidores, switches, monitoramento, backups e rotinas SSH.',
    icon: Server,
  },
  {
    id: 'DevOps / SRE',
    label: 'DevOps / SRE',
    desc: 'CI/CD, observabilidade, auto-remediação e webhooks.',
    icon: Cpu,
  },
  {
    id: 'Service Desk / ITSM',
    label: 'Service Desk / ITSM',
    desc: 'GLPI, Jira, triagem de chamados e onboarding de colaboradores.',
    icon: Headphones,
  },
  {
    id: 'Segurança / SecOps',
    label: 'Segurança / SecOps',
    desc: 'Certificados SSL, auditoria, alertas e controle de acessos.',
    icon: Shield,
  },
  {
    id: 'Gestão de TI',
    label: 'Gestão de TI',
    desc: 'Governança, aprovações, ativos e indicadores operacionais.',
    icon: Users,
  },
  {
    id: 'Desenvolvimento & Automação',
    label: 'Desenvolvimento & Automação',
    desc: 'APIs, integrações customizadas e scripts em JavaScript/SQL.',
    icon: Terminal,
  },
];

const USE_CASE_OPTIONS = [
  {
    id: 'monitoring',
    label: 'Monitoramento & Alertas (HTTP, Zabbix, SSL)',
    desc: 'Detectar quedas e notificar automaticamente via Teams, Slack ou Telegram.',
    icon: Activity,
  },
  {
    id: 'itsm',
    label: 'Service Desk & Chamados (GLPI / Jira)',
    desc: 'Abrir, classificar e atualizar tickets automaticamente.',
    icon: Headphones,
  },
  {
    id: 'onboarding',
    label: 'Onboarding & Active Directory / M365',
    desc: 'Criar usuários, grupos e licenças sem trabalho manual repetitivo.',
    icon: Users,
  },
  {
    id: 'ssh_scripts',
    label: 'Comandos SSH & Remediação em Servidores',
    desc: 'Executar diagnósticos, reiniciar serviços e coletar logs remotamente.',
    icon: Terminal,
  },
  {
    id: 'webhooks_apis',
    label: 'Integrações via Webhooks, Formulários & APIs',
    desc: 'Conectar sistemas internos e portais de solicitação sem código complexo.',
    icon: Webhook,
  },
  {
    id: 'ai_ops',
    label: 'IA aplicada a Operações de TI (AIOps)',
    desc: 'Triagem inteligente de incidentes e resumos automáticos com LLMs.',
    icon: Bot,
  },
];

const TEAM_SIZES = [
  { id: 'solo', label: 'Uso pessoal / Homelab', desc: 'Projetos próprios ou estudos' },
  { id: 'small', label: 'Pequena equipe (2–10)', desc: 'Time enxuto de TI' },
  { id: 'medium', label: 'Média empresa (11–50)', desc: 'Operação estruturada' },
  { id: 'enterprise', label: 'Corporativo (50+)', desc: 'Múltiplas equipes e SLAs' },
];

export function OnboardingView({ user, brandName, templates, onComplete }: OnboardingViewProps) {
  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [role, setRole] = useState(user.role || 'Infraestrutura & Redes');
  const [useCases, setUseCases] = useState<string[]>(['monitoring', 'itsm']);
  const [teamSize, setTeamSize] = useState('small');
  const [organization, setOrganization] = useState(user.organization || 'Departamento de TI');
  const [primaryGoal, setPrimaryGoal] = useState('');
  const [selectedTemplates, setSelectedTemplates] = useState<string[]>([]);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const recommendedTemplates = useMemo(() => {
    return templates.slice(0, 4);
  }, [templates]);

  function toggleUseCase(id: string) {
    setUseCases((prev) => (prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]));
  }

  function toggleTemplate(id: string) {
    setSelectedTemplates((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  }

  async function handleFinish(skip = false) {
    setError(null);
    setSaving(true);
    try {
      await onComplete(
        skip
          ? {
              role: user.role || 'Operações & Infraestrutura',
              organization: user.organization || 'Departamento de TI',
              useCases: [],
              teamSize: '',
              primaryGoal: '',
              selectedTemplates: [],
            }
          : {
              role,
              organization,
              useCases,
              teamSize,
              primaryGoal: primaryGoal.trim(),
              selectedTemplates,
            }
      );
    } catch (err) {
      setError((err as Error).message || 'Não foi possível salvar suas preferências.');
      setSaving(false);
    }
  }

  const firstName = (user.name || user.username || 'Administrador').split(' ')[0];

  return (
    <div className="flex h-screen w-screen overflow-hidden bg-[#F7F9F1] text-[#1F291A]">
      {/* Left Vertical Progress Rail (Deep Botanical Ink) */}
      <div className="hidden lg:flex lg:w-[300px] xl:w-[320px] shrink-0 flex-col justify-between bg-[#141D13] p-8 text-[#E6EFE2] border-r border-[#243222]">
        <div className="space-y-8">
          <div className="flex items-center gap-2.5">
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#4EA427] text-[#141D13]">
              <Sparkles className="h-4 w-4" />
            </span>
            <div>
              <div className="text-sm font-bold text-white leading-none">{brandName}</div>
              <div className="mt-0.5 font-mono text-[10px] uppercase tracking-widest text-[#8DA388]">
                Configuração Inicial
              </div>
            </div>
          </div>

          <div>
            <h1 className="text-lg font-bold text-white leading-snug">
              Olá, {firstName}. Vamos calibrar seu ambiente de TI.
            </h1>
            <p className="mt-1.5 text-xs text-[#9EB299] leading-relaxed">
              Três perguntas rápidas para adaptar o workspace ao seu perfil operacional.
            </p>
          </div>

          <div className="space-y-3">
            {[
              { n: 1, title: 'Seu perfil na TI', sub: 'Área principal de atuação' },
              { n: 2, title: 'Objetivos de automação', sub: 'Por que você vai usar' },
              { n: 3, title: 'Ambiente & Modelos', sub: 'Tamanho da equipe e início' },
            ].map((s) => (
              <div
                key={s.n}
                className={`flex items-start gap-3 rounded-lg border p-3 transition-colors ${
                  step === s.n
                    ? 'border-[#4EA427] bg-[#1E2B1C]'
                    : step > s.n
                    ? 'border-[#243222] bg-[#10170F]/70 opacity-85'
                    : 'border-transparent opacity-55'
                }`}
              >
                <span
                  className={`mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded font-mono text-[10px] font-bold ${
                    step > s.n
                      ? 'bg-[#4EA427] text-[#141D13]'
                      : step === s.n
                      ? 'bg-[#D8E987] text-[#141D13]'
                      : 'border border-[#3A4D37] text-[#8DA388]'
                  }`}
                >
                  {step > s.n ? <Check className="h-3 w-3" /> : s.n}
                </span>
                <div>
                  <div className="text-xs font-semibold text-white">{s.title}</div>
                  <div className="text-[11px] text-[#8DA388]">{s.sub}</div>
                </div>
              </div>
            ))}
          </div>
        </div>

        <button
          type="button"
          disabled={saving}
          onClick={() => handleFinish(true)}
          className="text-left font-mono text-[11px] text-[#8DA388] hover:text-[#D8E987] transition-colors"
        >
          Pular pesquisa e ir direto ao console →
        </button>
      </div>

      {/* Right Interactive Survey Workspace */}
      <div className="flex flex-1 flex-col overflow-y-auto">
        <div className="flex items-center justify-between border-b border-[#E2E7CE] bg-white px-6 py-3.5 lg:hidden">
          <span className="text-xs font-bold text-[#1F291A]">
            {brandName} · Passo {step} de 3
          </span>
          <button
            type="button"
            disabled={saving}
            onClick={() => handleFinish(true)}
            className="text-xs font-semibold text-[#56634E] hover:text-[#1F291A]"
          >
            Pular
          </button>
        </div>

        <div className="mx-auto flex w-full max-w-2xl flex-1 flex-col justify-center px-6 py-8">
          <div className="rounded-xl border border-[#BEC383] bg-white shadow-[var(--shadow-sm)] overflow-hidden">
            {/* Body */}
            <div className="p-6 sm:p-7">
          {error && (
            <div className="mb-4 rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-medium text-red-700">
              {error}
            </div>
          )}

          {step === 1 && (
            <div>
              <h2 className="text-base font-bold text-[#1F291A]">
                Qual é a sua principal atuação na área de TI?
              </h2>
              <p className="mt-1 text-xs text-[#56634E]">
                Isso ajuda a configurar seu perfil e priorizar recomendações relevantes para o seu dia a dia.
              </p>

              <div className="mt-4 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                {ROLE_OPTIONS.map((opt) => {
                  const Icon = opt.icon;
                  const active = role === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => setRole(opt.id)}
                      className={`flex items-start gap-3 rounded-xl border p-3.5 text-left transition-colors ${
                        active
                          ? 'border-[#348315] bg-[#D8E987]/35'
                          : 'border-[#E2E7CE] bg-white hover:border-[#4EA427]'
                      }`}
                    >
                      <span
                        className={`mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg ${
                          active ? 'bg-[#348315] text-white' : 'bg-[#F7F9F1] text-[#348315]'
                        }`}
                      >
                        <Icon className="h-4 w-4" />
                      </span>
                      <div className="min-w-0">
                        <div className="text-xs font-bold text-[#1F291A]">{opt.label}</div>
                        <div className="mt-0.5 text-[11px] leading-snug text-[#56634E]">
                          {opt.desc}
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {step === 2 && (
            <div>
              <h2 className="text-base font-bold text-[#1F291A]">
                O que você quer automatizar primeiro?
              </h2>
              <p className="mt-1 text-xs text-[#56634E]">
                Selecione um ou mais motivos pelos quais você está adotando o {brandName}.
              </p>

              <div className="mt-4 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                {USE_CASE_OPTIONS.map((opt) => {
                  const Icon = opt.icon;
                  const selected = useCases.includes(opt.id);
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => toggleUseCase(opt.id)}
                      className={`flex items-start gap-3 rounded-xl border p-3.5 text-left transition-colors ${
                        selected
                          ? 'border-[#348315] bg-[#D8E987]/35'
                          : 'border-[#E2E7CE] bg-white hover:border-[#4EA427]'
                      }`}
                    >
                      <span
                        className={`mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg ${
                          selected ? 'bg-[#348315] text-white' : 'bg-[#F7F9F1] text-[#348315]'
                        }`}
                      >
                        <Icon className="h-4 w-4" />
                      </span>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-bold text-[#1F291A]">{opt.label}</span>
                          {selected && <CheckCircle2 className="h-4 w-4 shrink-0 text-[#348315]" />}
                        </div>
                        <div className="mt-0.5 text-[11px] leading-snug text-[#56634E]">
                          {opt.desc}
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {step === 3 && (
            <div className="space-y-4">
              <div>
                <h2 className="text-base font-bold text-[#1F291A]">
                  Conte um pouco sobre seu ambiente
                </h2>
                <p className="mt-1 text-xs text-[#56634E]">
                  Últimos detalhes para deixar seu workspace pronto para operação.
                </p>
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-semibold text-[#34402D]">
                  Tamanho do ambiente / equipe
                </label>
                <div className="grid grid-cols-2 gap-2">
                  {TEAM_SIZES.map((t) => (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => setTeamSize(t.id)}
                      className={`rounded-xl border px-3 py-2.5 text-left transition-colors ${
                        teamSize === t.id
                          ? 'border-[#348315] bg-[#D8E987]/35'
                          : 'border-[#E2E7CE] bg-white hover:border-[#4EA427]'
                      }`}
                    >
                      <div className="text-xs font-bold text-[#1F291A]">{t.label}</div>
                      <div className="text-[11px] text-[#56634E]">{t.desc}</div>
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-[#34402D]">
                    Equipe / Departamento
                  </label>
                  <input
                    type="text"
                    value={organization}
                    onChange={(e) => setOrganization(e.target.value)}
                    placeholder="Ex.: Operações de TI"
                    className="w-full rounded-lg border border-[#BEC383] bg-white px-3 py-2 text-xs text-[#1F291A] outline-none focus:border-[#4EA427]"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-[#34402D]">
                    Qual problema você quer resolver hoje? (opcional)
                  </label>
                  <input
                    type="text"
                    value={primaryGoal}
                    onChange={(e) => setPrimaryGoal(e.target.value)}
                    placeholder="Ex.: Automatizar alertas do Zabbix e abrir GLPI"
                    className="w-full rounded-lg border border-[#BEC383] bg-white px-3 py-2 text-xs text-[#1F291A] outline-none focus:border-[#4EA427]"
                  />
                </div>
              </div>

              {recommendedTemplates.length > 0 && (
                <div>
                  <label className="mb-1.5 flex items-center gap-1.5 text-xs font-semibold text-[#34402D]">
                    <Wrench className="h-3.5 w-3.5 text-[#348315]" />
                    Importar modelos prontos para começar (opcional)
                  </label>
                  <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                    {recommendedTemplates.map((tpl) => {
                      const checked = selectedTemplates.includes(tpl.id);
                      return (
                        <button
                          key={tpl.id}
                          type="button"
                          onClick={() => toggleTemplate(tpl.id)}
                          className={`flex items-start justify-between gap-2 rounded-xl border p-3 text-left transition-colors ${
                            checked
                              ? 'border-[#348315] bg-[#D8E987]/35'
                              : 'border-[#E2E7CE] bg-[#F7F9F1]/60 hover:border-[#4EA427]'
                          }`}
                        >
                          <div className="min-w-0">
                            <div className="truncate text-xs font-bold text-[#1F291A]">{tpl.name}</div>
                            <div className="mt-0.5 line-clamp-2 text-[11px] text-[#56634E]">
                              {tpl.description}
                            </div>
                          </div>
                          <span
                            className={`mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded border ${
                              checked
                                ? 'border-[#348315] bg-[#348315] text-white'
                                : 'border-[#BEC383] bg-white'
                            }`}
                          >
                            {checked && <Check className="h-3 w-3" />}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Footer Actions */}
        <div className="flex items-center justify-between border-t border-[#E2E7CE] bg-[#F7F9F1]/60 px-6 py-3.5">
          {step > 1 ? (
            <button
              type="button"
              onClick={() => setStep((s) => (s === 3 ? 2 : 1))}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#BEC383] bg-white px-3.5 py-2 text-xs font-semibold text-[#34402D] hover:border-[#4EA427]"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              Voltar
            </button>
          ) : (
            <span className="font-mono text-[11px] text-[#56634E]">PASSO {step} / 3</span>
          )}

          {step < 3 ? (
            <button
              type="button"
              onClick={() => setStep((s) => (s === 1 ? 2 : 3))}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#141D13] px-4 py-2 text-xs font-bold text-[#D8E987] hover:bg-[#348315] hover:text-white transition-colors"
            >
              Continuar
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          ) : (
            <button
              type="button"
              disabled={saving}
              onClick={() => handleFinish(false)}
              className="inline-flex items-center gap-2 rounded-lg bg-[#4EA427] px-5 py-2 text-xs font-bold text-white hover:bg-[#348315] disabled:opacity-60"
            >
              {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Check className="h-4 w-4" />}
              Concluir e abrir console
            </button>
          )}
        </div>
          </div>
        </div>
      </div>
    </div>
  );
}
