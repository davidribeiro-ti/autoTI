import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Activity,
  Braces,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Clock,
  Copy,
  Download,
  Edit3,
  ExternalLink,
  Eye,
  EyeOff,
  HardDrive,
  KeyRound,
  Lock,
  Moon,
  Palette,
  PauseCircle,
  Plus,
  RefreshCw,
  RotateCcw,
  Save,
  Server,
  Settings2,
  Shield,
  ShieldCheck,
  Sparkles,
  Sun,
  Terminal,
  Trash2,
  Upload,
  User,
  Webhook,
  Wrench,
  X,
} from 'lucide-react';
import { CustomSelect } from './CustomSelect';
import type {
  ApiKeyRecord,
  AppearanceConfig,
  AppSettings,
  DiscoveredEndpoint,
  GlobalVariableRecord,
  SystemStatus,
} from '../types';

interface ProfileViewProps {
  settings: AppSettings;
  status: SystemStatus | null;
  apiKeys: ApiKeyRecord[];
  endpoints: DiscoveredEndpoint[];
  variables: GlobalVariableRecord[];
  onSaveSettings: (next: AppSettings) => Promise<void>;
  onChangePassword: (currentPassword: string, newPassword: string) => Promise<void>;
  onCreateApiKey: (payload: {
    name: string;
    scope: 'full' | 'execute' | 'readonly';
    expiresInDays?: number;
    customExpiresAt?: string;
  }) => Promise<{ token: string; record: ApiKeyRecord }>;
  onVerifyApiKey: (token: string) => Promise<{ valid: boolean; reason: string; key?: ApiKeyRecord }>;
  onRevokeApiKey: (id: string) => Promise<void>;
  onRefreshEndpoints: () => Promise<void>;
  onOpenWorkflowById: (workflowId: string) => void;
  onSaveVariable: (item: Partial<GlobalVariableRecord>) => Promise<void>;
  onSeedVariables: () => Promise<void>;
  onDeleteVariable: (id: string) => Promise<void>;
  onPreviewAppearance: (appearance: AppearanceConfig) => void;
  onRefreshStatus: () => Promise<void>;
  onSyncScheduler: () => Promise<void>;
  onPauseAll: () => Promise<void>;
  onExportBackup: () => Promise<void>;
  onRestoreBackup: (data: unknown) => Promise<void>;
  onClearExecutions: () => Promise<void>;
}

type AdminSection = 'account' | 'api' | 'endpoints' | 'variables' | 'system' | 'appearance';

const THEME_PRESETS = [
  {
    id: 'verde',
    name: 'Verde Corporativo',
    primary: '#4EA427',
    primaryDark: '#348315',
    accentSoft: '#D8E987',
    border: '#BEC383',
  },
  {
    id: 'azul',
    name: 'Azul Enterprise',
    primary: '#2563EB',
    primaryDark: '#1D4ED8',
    accentSoft: '#DBEAFE',
    border: '#93C5FD',
  },
  {
    id: 'teal',
    name: 'Petróleo / Teal',
    primary: '#0D9488',
    primaryDark: '#0F766E',
    accentSoft: '#CCFBF1',
    border: '#81BDB6',
  },
  {
    id: 'indigo',
    name: 'Índigo Tech',
    primary: '#4F46E5',
    primaryDark: '#3730A3',
    accentSoft: '#E0E7FF',
    border: '#A5B4FC',
  },
  {
    id: 'esmeralda',
    name: 'Esmeralda',
    primary: '#059669',
    primaryDark: '#047857',
    accentSoft: '#D1FAE5',
    border: '#6EE7B7',
  },
  {
    id: 'grafite',
    name: 'Grafite / Slate',
    primary: '#334155',
    primaryDark: '#1E293B',
    accentSoft: '#E2E8F0',
    border: '#94A3B8',
  },
  {
    id: 'ambar',
    name: 'Âmbar Corporativo',
    primary: '#D97706',
    primaryDark: '#B45309',
    accentSoft: '#FEF3C7',
    border: '#D6B882',
  },
  {
    id: 'bordo',
    name: 'Bordô Executivo',
    primary: '#BE123C',
    primaryDark: '#9F1239',
    accentSoft: '#FFE4E6',
    border: '#FDA4AF',
  },
];

const FONT_OPTIONS: Array<{
  id: NonNullable<AppearanceConfig['fontFamily']>;
  label: string;
  tag: string;
  css: string;
}> = [
  { id: 'geist', label: 'Geist', tag: 'Padrão / Nítida', css: "'Geist', system-ui, sans-serif" },
  { id: 'inter', label: 'Inter', tag: 'Corporativa', css: "'Inter', system-ui, sans-serif" },
  { id: 'jakarta', label: 'Plus Jakarta', tag: 'Moderna', css: "'Plus Jakarta Sans', system-ui, sans-serif" },
  { id: 'ibm', label: 'IBM Plex Sans', tag: 'TI / Técnica', css: "'IBM Plex Sans', system-ui, sans-serif" },
  { id: 'space', label: 'Space Grotesk', tag: 'Geométrica', css: "'Space Grotesk', system-ui, sans-serif" },
  { id: 'mono', label: 'JetBrains Mono', tag: 'Terminal / Dev', css: "'JetBrains Mono', monospace" },
  { id: 'serif', label: 'Georgia Serif', tag: 'Editorial', css: "Georgia, Cambria, serif" },
];

const BG_TONE_OPTIONS: Array<{
  id: NonNullable<AppearanceConfig['bgTone']>;
  label: string;
  lightSwatch: string;
  darkSwatch: string;
}> = [
  { id: 'organic', label: 'Orgânico', lightSwatch: '#F7F9F1', darkSwatch: '#0C1013' },
  { id: 'neutral', label: 'Neutro Puro', lightSwatch: '#F8FAFC', darkSwatch: '#0A0E17' },
  { id: 'warm', label: 'Papel Quente', lightSwatch: '#FAF7F2', darkSwatch: '#12100E' },
  { id: 'slate', label: 'Cinza Técnico', lightSwatch: '#F1F5F9', darkSwatch: '#0F172A' },
];

const RADIUS_OPTIONS: Array<{
  id: NonNullable<AppearanceConfig['radius']>;
  label: string;
  previewRadius: string;
}> = [
  { id: 'sharp', label: 'Reto', previewRadius: '2px' },
  { id: 'soft', label: 'Sutil', previewRadius: '6px' },
  { id: 'rounded', label: 'Padrão', previewRadius: '11px' },
  { id: 'pill', label: 'Suave', previewRadius: '18px' },
];

const SURFACE_OPTIONS: Array<{
  id: NonNullable<AppearanceConfig['surfaceStyle']>;
  label: string;
  desc: string;
}> = [
  { id: 'bordered', label: 'Bordas Clássicas', desc: 'Contorno limpo 1px' },
  { id: 'elevated', label: 'Elevado', desc: 'Sombras suaves nos cards' },
  { id: 'flat', label: 'Minimalista Flat', desc: 'Superfícies discretas' },
  { id: 'crisp', label: 'Alto Contraste', desc: 'Bordas reforçadas 1.5px' },
];

const API_DOCS_ENDPOINTS = [
  { method: 'GET', path: '/api/health', desc: 'Status de saúde e uptime do servidor autoTI' },
  { method: 'GET', path: '/api/workflows', desc: 'Lista todos os projetos de automação salvos' },
  { method: 'POST', path: '/api/workflows/:id/execute', desc: 'Dispara a execução de um fluxo remotamente' },
  { method: 'GET', path: '/api/executions', desc: 'Consulta o histórico de execuções e resultados' },
  { method: 'GET', path: '/api/credentials', desc: 'Lista credenciais configuradas (segredos mascarados)' },
  { method: 'GET', path: '/api/variables', desc: 'Lista variáveis globais ($vars) do ambiente' },
  { method: 'GET', path: '/api/endpoints', desc: 'Lista todos os Webhooks, Formulários e Crons ativos' },
  { method: 'POST', path: '/webhook/:slug', desc: 'Dispara qualquer fluxo escutando o webhook configurado' },
];

function getInitials(name: string): string {
  const parts = String(name || 'TI')
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (parts.length === 0) return 'TI';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

function formatUptime(seconds: number): string {
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  const s = seconds % 60;
  if (h > 0) return `${h}h ${m}m`;
  if (m > 0) return `${m}m ${s}s`;
  return `${s}s`;
}

function passwordStrength(pwd: string): { label: string; score: number; color: string } {
  if (!pwd) return { label: '', score: 0, color: '#BEC383' };
  let score = 0;
  if (pwd.length >= 6) score++;
  if (pwd.length >= 10) score++;
  if (/[A-Z]/.test(pwd) && /[a-z]/.test(pwd)) score++;
  if (/[0-9]/.test(pwd) && /[^A-Za-z0-9]/.test(pwd)) score++;
  if (score <= 1) return { label: 'Fraca', score: 1, color: '#DC2626' };
  if (score <= 2) return { label: 'Média', score: 2, color: '#D97706' };
  if (score === 3) return { label: 'Boa', score: 3, color: '#4EA427' };
  return { label: 'Forte', score: 4, color: '#348315' };
}

function daysUntil(iso: string | null): number | null {
  if (!iso) return null;
  const ms = new Date(iso).getTime() - Date.now();
  return Math.ceil(ms / 86400000);
}

export function ProfileView({
  settings,
  status,
  apiKeys,
  endpoints,
  variables,
  onSaveSettings,
  onChangePassword,
  onCreateApiKey,
  onVerifyApiKey,
  onRevokeApiKey,
  onRefreshEndpoints,
  onOpenWorkflowById,
  onSaveVariable,
  onSeedVariables,
  onDeleteVariable,
  onPreviewAppearance,
  onRefreshStatus,
  onSyncScheduler,
  onPauseAll,
  onExportBackup,
  onRestoreBackup,
  onClearExecutions,
}: ProfileViewProps) {
  const [section, setSection] = useState<AdminSection>('account');
  const [draft, setDraft] = useState<AppSettings>(settings);
  const [saving, setSaving] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [maintenanceOpen, setMaintenanceOpen] = useState(false);
  const [showCustomColors, setShowCustomColors] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  // Password form state
  const [currentPwd, setCurrentPwd] = useState('');
  const [newPwd, setNewPwd] = useState('');
  const [confirmPwd, setConfirmPwd] = useState('');
  const [showPwd, setShowPwd] = useState(false);
  const [pwdSaving, setPwdSaving] = useState(false);
  const [pwdError, setPwdError] = useState<string | null>(null);

  // API Key generator state
  const [keyName, setKeyName] = useState('');
  const [keyScope, setKeyScope] = useState<'full' | 'execute' | 'readonly'>('full');
  const [keyExpiryMode, setKeyExpiryMode] = useState<string>('30');
  const [keyCustomDate, setKeyCustomDate] = useState('');
  const [creatingKey, setCreatingKey] = useState(false);
  const [freshToken, setFreshToken] = useState<{ token: string; name: string } | null>(null);
  const [snippetLang, setSnippetLang] = useState<'curl' | 'powershell' | 'node'>('curl');
  const [testKeyInput, setTestKeyInput] = useState('');
  const [testKeyResult, setTestKeyResult] = useState<{ valid: boolean; reason: string } | null>(null);

  // Endpoints filter
  const [endpointFilter, setEndpointFilter] = useState<'all' | 'webhook' | 'form' | 'cron'>('all');

  // Variables modal/form
  const [varModalOpen, setVarModalOpen] = useState(false);
  const [varForm, setVarForm] = useState<Partial<GlobalVariableRecord>>({
    key: '',
    value: '',
    scope: 'global',
    description: '',
    secret: false,
  });
  const [savingVar, setSavingVar] = useState(false);

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const logoLightInputRef = useRef<HTMLInputElement | null>(null);
  const logoDarkInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    setDraft(settings);
  }, [settings]);

  const cleanBase = useMemo(
    () => (draft.system.baseUrl || 'http://localhost:3001').replace(/\/+$/, ''),
    [draft.system.baseUrl]
  );

  const copyText = (id: string, text: string) => {
    navigator.clipboard.writeText(text);
    setCopiedId(id);
    setTimeout(() => setCopiedId((prev) => (prev === id ? null : prev)), 1600);
  };

  const updateAppearance = (patch: Partial<AppearanceConfig>) => {
    setDraft((prev) => {
      const nextAppearance = { ...prev.appearance, ...patch };
      onPreviewAppearance(nextAppearance);
      return { ...prev, appearance: nextAppearance };
    });
  };

  const handleLogoUpload =
    (target: 'logoLight' | 'logoDark') => async (e: React.ChangeEvent<HTMLInputElement>) => {
      const file = e.target.files?.[0];
      e.target.value = '';
      if (!file) return;
      if (file.size > 2 * 1024 * 1024) {
        alert('A logo deve ter no máximo 2 MB.');
        return;
      }
      const reader = new FileReader();
      reader.onload = () => {
        if (typeof reader.result === 'string') {
          updateAppearance({ [target]: reader.result });
        }
      };
      reader.readAsDataURL(file);
    };

  const handleSaveSettings = async (e?: React.FormEvent) => {
    e?.preventDefault();
    setSaving(true);
    try {
      await onSaveSettings(draft);
    } finally {
      setSaving(false);
    }
  };

  const handlePasswordSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setPwdError(null);
    if (newPwd.length < 6) {
      setPwdError('A nova senha deve ter no mínimo 6 caracteres.');
      return;
    }
    if (newPwd !== confirmPwd) {
      setPwdError('A confirmação de senha não confere.');
      return;
    }
    setPwdSaving(true);
    try {
      await onChangePassword(currentPwd, newPwd);
      setCurrentPwd('');
      setNewPwd('');
      setConfirmPwd('');
    } catch (err) {
      setPwdError((err as Error).message);
    } finally {
      setPwdSaving(false);
    }
  };

  const handleCreateKey = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!keyName.trim()) return;
    setCreatingKey(true);
    try {
      const res = await onCreateApiKey({
        name: keyName.trim(),
        scope: keyScope,
        ...(keyExpiryMode === 'custom'
          ? { customExpiresAt: keyCustomDate }
          : { expiresInDays: Number(keyExpiryMode) }),
      });
      setFreshToken({ token: res.token, name: res.record.name });
      setTestKeyInput(res.token);
      setKeyName('');
      setKeyCustomDate('');
    } finally {
      setCreatingKey(false);
    }
  };

  const handleVerifyKey = async () => {
    if (!testKeyInput.trim()) return;
    const res = await onVerifyApiKey(testKeyInput.trim());
    setTestKeyResult({ valid: res.valid, reason: res.reason });
  };

  const handleRefresh = async () => {
    setRefreshing(true);
    try {
      await onRefreshStatus();
    } finally {
      setRefreshing(false);
    }
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const text = await file.text();
      const parsed = JSON.parse(text);
      await onRestoreBackup(parsed);
    } catch {
      alert('Arquivo JSON inválido para restauração.');
    }
  };

  const handleSaveVarSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!varForm.key?.trim()) return;
    setSavingVar(true);
    try {
      await onSaveVariable(varForm);
      setVarModalOpen(false);
    } finally {
      setSavingVar(false);
    }
  };

  const filteredEndpoints = useMemo(
    () =>
      endpointFilter === 'all'
        ? endpoints
        : endpoints.filter((e) => e.kind === endpointFilter),
    [endpointFilter, endpoints]
  );

  const sampleToken = freshToken?.token || 'autoti_live_SUA_CHAVE_AQUI';
  const apiSnippet = useMemo(() => {
    if (snippetLang === 'powershell') {
      return `Invoke-RestMethod -Uri "${cleanBase}/api/workflows" \`\n  -Headers @{ "X-API-Key" = "${sampleToken}" }`;
    }
    if (snippetLang === 'node') {
      return `const res = await fetch("${cleanBase}/api/workflows", {\n  headers: { "X-API-Key": "${sampleToken}" }\n});\nconsole.log(await res.json());`;
    }
    return `curl -X GET "${cleanBase}/api/workflows" \\\n  -H "X-API-Key: ${sampleToken}"`;
  }, [cleanBase, sampleToken, snippetLang]);

  const strength = passwordStrength(newPwd);
  const activeKeyCount = apiKeys.filter((k) => k.status === 'active').length;

  const menuItems: Array<{
    id: AdminSection;
    label: string;
    desc: string;
    icon: typeof User;
    badge?: number;
  }> = [
    { id: 'account', label: 'Minha Conta & Senha', desc: 'Perfil e credencial de acesso', icon: User },
    {
      id: 'api',
      label: 'API & Chaves',
      desc: 'Tokens com validade e REST API',
      icon: KeyRound,
      badge: activeKeyCount,
    },
    {
      id: 'endpoints',
      label: 'Webhooks & Rotas',
      desc: 'URLs ativas, forms e cron',
      icon: Webhook,
      badge: endpoints.length,
    },
    {
      id: 'variables',
      label: 'Variáveis Globais',
      desc: 'Parâmetros {{ $vars.* }}',
      icon: Braces,
      badge: variables.length,
    },
    { id: 'system', label: 'Sistema & Backup', desc: 'Servidor, limites e JSON', icon: Server },
    { id: 'appearance', label: 'Aparência e Marca', desc: 'Tema, cores e logos', icon: Palette },
  ];

  return (
    <div className="flex-1 overflow-y-auto bg-[#F7F9F1]">
      <div className="w-full min-h-full px-6 lg:px-8 py-6 space-y-6">
        {/* Clean Minimal Settings Header */}
        <div className="flex items-center justify-between gap-4">
          <h1 className="text-xl font-bold tracking-tight text-[#1F291A]">Configurações</h1>

          <button
            type="button"
            onClick={handleRefresh}
            className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-[#BEC383] bg-white px-3 text-xs font-medium text-[#34402D] hover:border-[#4EA427] hover:text-[#1F291A] transition-colors"
          >
            <RefreshCw className={`w-3.5 h-3.5 text-[#56634E] ${refreshing ? 'animate-spin' : ''}`} />
            Atualizar
          </button>
        </div>

        {/* Clean Settings Layout: Left Minimal Rail + Content Area */}
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 items-start">
          {/* Left Settings Menu */}
          <aside className="lg:col-span-3 space-y-0.5">
            {menuItems.map((m) => {
              const Icon = m.icon;
              const active = section === m.id;
              return (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => {
                    setSection(m.id);
                    if (m.id === 'endpoints') onRefreshEndpoints();
                  }}
                  className={`flex w-full items-center justify-between gap-2 rounded-lg px-3 py-2 text-left text-xs transition-colors ${
                    active
                      ? 'bg-[#141D13] text-[#D8E987] font-semibold'
                      : 'text-[#34402D] hover:bg-white hover:text-[#1F291A] font-medium'
                  }`}
                >
                  <span className="flex items-center gap-2.5 min-w-0">
                    <Icon
                      className={`w-3.5 h-3.5 shrink-0 ${active ? 'text-[#D8E987]' : 'text-[#56634E]'}`}
                    />
                    <span className="truncate">{m.label}</span>
                  </span>
                  {m.badge !== undefined && (
                    <span
                      className={`tabular-nums shrink-0 font-mono text-[10px] ${
                        active ? 'text-[#D8E987]/80' : 'text-[#7A8772]'
                      }`}
                    >
                      {m.badge}
                    </span>
                  )}
                </button>
              );
            })}
          </aside>

          {/* Right Settings Content */}
          <div className="lg:col-span-9 space-y-5">
            {/* ==================== 1. MINHA CONTA & SENHA ==================== */}
            {section === 'account' && (
              <>
                <form
                  onSubmit={handleSaveSettings}
                  className="rounded-2xl border border-[#BEC383] bg-white p-5 space-y-4"
                >
                  <div className="flex items-center justify-between border-b border-[#E2E7CE] pb-3">
                    <div className="flex items-center gap-2">
                      <User className="w-4 h-4 text-[#348315]" />
                      <h2 className="text-sm font-bold text-[#1F291A]">Dados da Conta</h2>
                    </div>
                    <span className="text-[11px] text-[#56634E]">Perfil do operador principal</span>
                  </div>

                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    <div>
                      <label className="mb-1 block text-xs font-semibold text-[#34402D]">
                        Nome Completo
                      </label>
                      <input
                        type="text"
                        value={draft.profile.name}
                        onChange={(e) =>
                          setDraft((d) => ({ ...d, profile: { ...d.profile, name: e.target.value } }))
                        }
                        className="w-full rounded-xl border border-[#BEC383] bg-white px-3 py-2 text-xs text-[#1F291A] focus:border-[#4EA427] focus:outline-none"
                      />
                    </div>

                    <div>
                      <label className="mb-1 block text-xs font-semibold text-[#34402D]">
                        Usuário de Acesso (Login)
                      </label>
                      <input
                        type="text"
                        value={draft.profile.username || ''}
                        placeholder="admin.ti"
                        onChange={(e) =>
                          setDraft((d) => ({
                            ...d,
                            profile: { ...d.profile, username: e.target.value },
                          }))
                        }
                        className="w-full rounded-xl border border-[#BEC383] bg-white px-3 py-2 font-mono text-xs text-[#1F291A] focus:border-[#4EA427] focus:outline-none"
                      />
                    </div>

                    <div>
                      <label className="mb-1 block text-xs font-semibold text-[#34402D]">
                        E-mail Corporativo
                      </label>
                      <input
                        type="email"
                        value={draft.profile.email}
                        onChange={(e) =>
                          setDraft((d) => ({ ...d, profile: { ...d.profile, email: e.target.value } }))
                        }
                        className="w-full rounded-xl border border-[#BEC383] bg-white px-3 py-2 text-xs text-[#1F291A] focus:border-[#4EA427] focus:outline-none"
                      />
                    </div>

                    <div>
                      <label className="mb-1 block text-xs font-semibold text-[#34402D]">
                        Cargo / Função
                      </label>
                      <input
                        type="text"
                        value={draft.profile.role}
                        onChange={(e) =>
                          setDraft((d) => ({ ...d, profile: { ...d.profile, role: e.target.value } }))
                        }
                        className="w-full rounded-xl border border-[#BEC383] bg-white px-3 py-2 text-xs text-[#1F291A] focus:border-[#4EA427] focus:outline-none"
                      />
                    </div>

                    <div className="sm:col-span-2">
                      <label className="mb-1 block text-xs font-semibold text-[#34402D]">
                        Empresa / Departamento
                      </label>
                      <input
                        type="text"
                        value={draft.profile.organization}
                        onChange={(e) =>
                          setDraft((d) => ({
                            ...d,
                            profile: { ...d.profile, organization: e.target.value },
                          }))
                        }
                        className="w-full rounded-xl border border-[#BEC383] bg-white px-3 py-2 text-xs text-[#1F291A] focus:border-[#4EA427] focus:outline-none"
                      />
                    </div>
                  </div>

                  <div className="flex justify-end pt-1">
                    <button
                      type="submit"
                      disabled={saving}
                      className="inline-flex items-center gap-2 rounded-xl bg-[#4EA427] px-4 py-2 text-xs font-semibold text-white hover:bg-[#348315] disabled:opacity-50 transition-colors"
                    >
                      <Save className="w-3.5 h-3.5" />
                      {saving ? 'Salvando...' : 'Salvar Dados da Conta'}
                    </button>
                  </div>
                </form>

                {/* Change Password Card */}
                <form
                  onSubmit={handlePasswordSubmit}
                  className="rounded-2xl border border-[#BEC383] bg-white p-5 space-y-4"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E2E7CE] pb-3">
                    <div className="flex items-center gap-2">
                      <Lock className="w-4 h-4 text-[#348315]" />
                      <h2 className="text-sm font-bold text-[#1F291A]">Segurança & Senha</h2>
                    </div>
                    <span className="inline-flex items-center gap-1.5 rounded-full border border-[#E2E7CE] bg-[#F7F9F1] px-2.5 py-0.5 text-[10px] font-semibold text-[#56634E]">
                      {settings.security?.hasPassword ? (
                        <>
                          <CheckCircle2 className="w-3 h-3 text-[#348315]" />
                          Senha configurada
                          {settings.security.passwordUpdatedAt &&
                            ` · ${new Date(settings.security.passwordUpdatedAt).toLocaleDateString('pt-BR')}`}
                        </>
                      ) : (
                        'Defina uma senha inicial'
                      )}
                    </span>
                  </div>

                  {pwdError && (
                    <div className="rounded-xl border border-[#FCA5A5] bg-[#FEF2F2] px-3.5 py-2 text-xs font-medium text-[#991B1B]">
                      {pwdError}
                    </div>
                  )}

                  <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-3">
                    {settings.security?.hasPassword && (
                      <div>
                        <label className="mb-1 block text-xs font-semibold text-[#34402D]">
                          Senha Atual *
                        </label>
                        <input
                          required
                          type={showPwd ? 'text' : 'password'}
                          value={currentPwd}
                          onChange={(e) => setCurrentPwd(e.target.value)}
                          placeholder="••••••••"
                          className="w-full rounded-xl border border-[#BEC383] bg-white px-3 py-2 text-xs text-[#1F291A] focus:border-[#4EA427] focus:outline-none"
                        />
                      </div>
                    )}

                    <div className={settings.security?.hasPassword ? '' : 'sm:col-span-1'}>
                      <label className="mb-1 block text-xs font-semibold text-[#34402D]">
                        Nova Senha *
                      </label>
                      <div className="relative">
                        <input
                          required
                          type={showPwd ? 'text' : 'password'}
                          value={newPwd}
                          onChange={(e) => setNewPwd(e.target.value)}
                          placeholder="Mínimo 6 caracteres"
                          className="w-full rounded-xl border border-[#BEC383] bg-white px-3 py-2 pr-9 text-xs text-[#1F291A] focus:border-[#4EA427] focus:outline-none"
                        />
                        <button
                          type="button"
                          onClick={() => setShowPwd((v) => !v)}
                          className="absolute right-2.5 top-2 text-[#56634E] hover:text-[#1F291A]"
                        >
                          {showPwd ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                        </button>
                      </div>
                    </div>

                    <div>
                      <label className="mb-1 block text-xs font-semibold text-[#34402D]">
                        Confirmar Nova Senha *
                      </label>
                      <input
                        required
                        type={showPwd ? 'text' : 'password'}
                        value={confirmPwd}
                        onChange={(e) => setConfirmPwd(e.target.value)}
                        placeholder="Repita a nova senha"
                        className="w-full rounded-xl border border-[#BEC383] bg-white px-3 py-2 text-xs text-[#1F291A] focus:border-[#4EA427] focus:outline-none"
                      />
                    </div>
                  </div>

                  {newPwd && (
                    <div className="flex items-center gap-2 text-[11px]">
                      <div className="flex gap-1 w-28">
                        {[1, 2, 3, 4].map((lvl) => (
                          <span
                            key={lvl}
                            className="h-1.5 flex-1 rounded-full"
                            style={{
                              backgroundColor: lvl <= strength.score ? strength.color : '#E2E7CE',
                            }}
                          />
                        ))}
                      </div>
                      <span className="font-semibold" style={{ color: strength.color }}>
                        Força: {strength.label}
                      </span>
                    </div>
                  )}

                  <div className="flex items-center justify-between pt-1">
                    <span className="text-[11px] text-[#56634E]">
                      Armazenada localmente com hash criptográfico <code className="font-mono">scrypt + salt</code>.
                    </span>
                    <button
                      type="submit"
                      disabled={pwdSaving}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-[#4EA427] px-4 py-2 text-xs font-semibold text-white hover:bg-[#348315] disabled:opacity-50 transition-colors"
                    >
                      <ShieldCheck className="w-3.5 h-3.5" />
                      {pwdSaving ? 'Atualizando...' : 'Atualizar Senha'}
                    </button>
                  </div>
                </form>
              </>
            )}

            {/* ==================== 2. API DO SISTEMA & CHAVES COM VALIDADE ==================== */}
            {section === 'api' && (
              <>
                {/* Generate New API Key */}
                <form
                  onSubmit={handleCreateKey}
                  className="rounded-2xl border border-[#BEC383] bg-white p-5 space-y-4"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E2E7CE] pb-3">
                    <div className="flex items-center gap-2">
                      <KeyRound className="w-4 h-4 text-[#348315]" />
                      <h2 className="text-sm font-bold text-[#1F291A]">
                        Gerar Chave da API do Sistema
                      </h2>
                    </div>
                    <span className="text-[11px] text-[#56634E]">
                      Header <code className="rounded bg-[#F7F9F1] px-1.5 py-0.5 font-mono text-[#348315]">X-API-Key</code>
                    </span>
                  </div>

                  <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-12">
                    <div className="sm:col-span-5">
                      <label className="mb-1 block text-xs font-semibold text-[#34402D]">
                        Nome / Aplicação *
                      </label>
                      <input
                        required
                        type="text"
                        value={keyName}
                        onChange={(e) => setKeyName(e.target.value)}
                        placeholder="Ex: Zabbix NOC, Script PowerShell, CI/CD"
                        className="w-full rounded-xl border border-[#BEC383] bg-white px-3 py-2 text-xs text-[#1F291A] focus:border-[#4EA427] focus:outline-none"
                      />
                    </div>

                    <div className="sm:col-span-4">
                      <label className="mb-1 block text-xs font-semibold text-[#34402D]">
                        Permissões (Escopo)
                      </label>
                      <CustomSelect
                        value={keyScope}
                        onChange={(v) => setKeyScope(v as 'full' | 'execute' | 'readonly')}
                        options={[
                          { value: 'full', label: 'Acesso Total (Full API)' },
                          { value: 'execute', label: 'Executar Fluxos & Ler' },
                          { value: 'readonly', label: 'Somente Leitura' },
                        ]}
                      />
                    </div>

                    <div className="sm:col-span-3">
                      <label className="mb-1 block text-xs font-semibold text-[#34402D]">
                        Validade
                      </label>
                      <CustomSelect
                        value={keyExpiryMode}
                        onChange={setKeyExpiryMode}
                        options={[
                          { value: '7', label: '7 dias' },
                          { value: '30', label: '30 dias' },
                          { value: '90', label: '90 dias' },
                          { value: '180', label: '180 dias' },
                          { value: '365', label: '1 ano (365d)' },
                          { value: '0', label: 'Sem expiração' },
                          { value: 'custom', label: 'Data específica...' },
                        ]}
                      />
                    </div>

                    {keyExpiryMode === 'custom' && (
                      <div className="sm:col-span-4">
                        <label className="mb-1 block text-xs font-semibold text-[#34402D]">
                          Data de Expiração *
                        </label>
                        <input
                          required
                          type="date"
                          value={keyCustomDate}
                          onChange={(e) => setKeyCustomDate(e.target.value)}
                          className="w-full rounded-xl border border-[#BEC383] bg-white px-3 py-2 text-xs text-[#1F291A] focus:border-[#4EA427] focus:outline-none"
                        />
                      </div>
                    )}
                  </div>

                  <div className="flex justify-end">
                    <button
                      type="submit"
                      disabled={creatingKey}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-[#4EA427] px-4 py-2 text-xs font-semibold text-white hover:bg-[#348315] disabled:opacity-50 transition-colors"
                    >
                      <Plus className="w-4 h-4" />
                      {creatingKey ? 'Gerando...' : 'Gerar Chave de API'}
                    </button>
                  </div>

                  {/* One-time generated token box */}
                  {freshToken && (
                    <div className="rounded-xl border border-[#4EA427] bg-[#D8E987]/40 p-3.5 space-y-2">
                      <div className="flex items-center justify-between gap-2">
                        <div className="text-xs font-bold text-[#1F291A]">
                          Chave gerada para "{freshToken.name}" — copie agora (não será exibida novamente):
                        </div>
                        <button
                          type="button"
                          onClick={() => setFreshToken(null)}
                          className="rounded p-0.5 text-[#56634E] hover:text-[#1F291A]"
                        >
                          <X className="w-4 h-4" />
                        </button>
                      </div>
                      <div className="flex items-center gap-2">
                        <code className="flex-1 overflow-x-auto rounded-lg border border-[#BEC383] bg-white px-3 py-2 font-mono text-xs font-bold text-[#348315]">
                          {freshToken.token}
                        </code>
                        <button
                          type="button"
                          onClick={() => copyText('fresh-key', freshToken.token)}
                          className="inline-flex shrink-0 items-center gap-1.5 rounded-lg bg-[#348315] px-3 py-2 text-xs font-semibold text-white hover:opacity-90"
                        >
                          {copiedId === 'fresh-key' ? (
                            <Check className="w-3.5 h-3.5" />
                          ) : (
                            <Copy className="w-3.5 h-3.5" />
                          )}
                          {copiedId === 'fresh-key' ? 'Copiada!' : 'Copiar'}
                        </button>
                      </div>
                    </div>
                  )}
                </form>

                {/* Active Keys List */}
                <section className="rounded-2xl border border-[#BEC383] bg-white overflow-hidden">
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E2E7CE] px-5 py-3.5">
                    <h3 className="text-sm font-bold text-[#1F291A]">
                      Chaves Geradas ({apiKeys.length})
                    </h3>
                    <div className="flex items-center gap-1.5">
                      <input
                        type="text"
                        value={testKeyInput}
                        onChange={(e) => {
                          setTestKeyInput(e.target.value);
                          setTestKeyResult(null);
                        }}
                        placeholder="Colar chave para validar..."
                        className="w-48 sm:w-56 rounded-lg border border-[#BEC383] bg-[#F7F9F1] px-2.5 py-1 font-mono text-[11px] text-[#1F291A] focus:border-[#4EA427] focus:bg-white focus:outline-none"
                      />
                      <button
                        type="button"
                        onClick={handleVerifyKey}
                        className="rounded-lg border border-[#BEC383] bg-white px-2.5 py-1 text-[11px] font-semibold text-[#348315] hover:border-[#4EA427] hover:bg-[#D8E987]/40"
                      >
                        Testar
                      </button>
                    </div>
                  </div>

                  {testKeyResult && (
                    <div
                      className={`border-b border-[#E2E7CE] px-5 py-2 text-xs font-semibold ${
                        testKeyResult.valid
                          ? 'bg-[#D8E987]/40 text-[#348315]'
                          : 'bg-[#FEF2F2] text-[#991B1B]'
                      }`}
                    >
                      {testKeyResult.valid ? '✓ ' : '✕ '}
                      {testKeyResult.reason}
                    </div>
                  )}

                  {apiKeys.length === 0 ? (
                    <div className="p-8 text-center text-xs text-[#56634E]">
                      Nenhuma chave de API gerada ainda. Crie uma acima para integrar scripts e sistemas externos.
                    </div>
                  ) : (
                    <div className="divide-y divide-[#E2E7CE]">
                      {apiKeys.map((k) => {
                        const days = daysUntil(k.expiresAt);
                        const expired = k.status === 'expired';
                        return (
                          <div
                            key={k.id}
                            className="flex flex-col gap-2.5 px-5 py-3.5 sm:flex-row sm:items-center sm:justify-between hover:bg-[#F7F9F1]"
                          >
                            <div className="min-w-0 space-y-1">
                              <div className="flex flex-wrap items-center gap-2">
                                <span className="text-xs font-bold text-[#1F291A]">{k.name}</span>
                                <span className="rounded-md border border-[#E2E7CE] bg-[#F7F9F1] px-2 py-0.5 text-[10px] font-bold uppercase text-[#34402D]">
                                  {k.scope === 'full'
                                    ? 'Full API'
                                    : k.scope === 'execute'
                                    ? 'Executar & Ler'
                                    : 'Leitura'}
                                </span>
                                <span
                                  className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                                    expired
                                      ? 'bg-[#FEE2E2] text-[#991B1B]'
                                      : days !== null && days <= 7
                                      ? 'bg-[#FEF3C7] text-[#92400E]'
                                      : 'bg-[#D8E987] text-[#348315]'
                                  }`}
                                >
                                  {expired
                                    ? 'Expirada'
                                    : days === null
                                    ? 'Sem expiração'
                                    : `Vence em ${days}d`}
                                </span>
                              </div>
                              <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5 text-[11px] text-[#56634E]">
                                <code className="font-mono text-[#34402D]">{k.prefix}</code>
                                <span>
                                  Criada em {new Date(k.createdAt).toLocaleDateString('pt-BR')}
                                </span>
                                {k.lastUsedAt && (
                                  <span>
                                    Último uso: {new Date(k.lastUsedAt).toLocaleString('pt-BR')}
                                  </span>
                                )}
                              </div>
                            </div>

                            <button
                              type="button"
                              onClick={() => onRevokeApiKey(k.id)}
                              className="inline-flex shrink-0 items-center gap-1 self-end sm:self-auto rounded-lg border border-[#FCA5A5] bg-white px-2.5 py-1.5 text-[11px] font-semibold text-[#991B1B] hover:bg-[#FEE2E2]"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                              Revogar
                            </button>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </section>

                {/* System REST API Explorer */}
                <section className="rounded-2xl border border-[#BEC383] bg-white p-5 space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E2E7CE] pb-3">
                    <div className="flex items-center gap-2">
                      <Terminal className="w-4 h-4 text-[#348315]" />
                      <h3 className="text-sm font-bold text-[#1F291A]">API REST do Sistema</h3>
                    </div>
                    <div className="flex items-center gap-2">
                      <code className="rounded-lg border border-[#E2E7CE] bg-[#F7F9F1] px-2.5 py-1 font-mono text-[11px] text-[#348315]">
                        {cleanBase}/api
                      </code>
                      <button
                        type="button"
                        onClick={() => copyText('base-api', `${cleanBase}/api`)}
                        className="rounded-lg border border-[#BEC383] p-1.5 text-[#348315] hover:bg-[#D8E987]/50"
                        title="Copiar URL Base da API"
                      >
                        {copiedId === 'base-api' ? (
                          <Check className="w-3.5 h-3.5" />
                        ) : (
                          <Copy className="w-3.5 h-3.5" />
                        )}
                      </button>
                    </div>
                  </div>

                  {/* Quick Copy Snippets */}
                  <div className="space-y-2">
                    <div className="flex items-center justify-between">
                      <div className="inline-flex rounded-lg border border-[#E2E7CE] bg-[#F7F9F1] p-0.5">
                        {(
                          [
                            { id: 'curl', label: 'cURL' },
                            { id: 'powershell', label: 'PowerShell' },
                            { id: 'node', label: 'Node.js' },
                          ] as const
                        ).map((l) => (
                          <button
                            key={l.id}
                            type="button"
                            onClick={() => setSnippetLang(l.id)}
                            className={`rounded-md px-2.5 py-1 text-[11px] font-semibold transition-colors ${
                              snippetLang === l.id
                                ? 'bg-[#348315] text-white'
                                : 'text-[#56634E] hover:text-[#1F291A]'
                            }`}
                          >
                            {l.label}
                          </button>
                        ))}
                      </div>
                      <button
                        type="button"
                        onClick={() => copyText('snippet', apiSnippet)}
                        className="inline-flex items-center gap-1 rounded-lg border border-[#BEC383] bg-white px-2.5 py-1 text-[11px] font-semibold text-[#348315] hover:bg-[#D8E987]/40"
                      >
                        {copiedId === 'snippet' ? (
                          <Check className="w-3.5 h-3.5" />
                        ) : (
                          <Copy className="w-3.5 h-3.5" />
                        )}
                        {copiedId === 'snippet' ? 'Copiado!' : 'Copiar comando'}
                      </button>
                    </div>

                    <pre className="overflow-x-auto rounded-xl border border-[#E2E7CE] bg-[#F7F9F1] p-3 font-mono text-[11px] text-[#1F291A]">
                      {apiSnippet}
                    </pre>
                  </div>

                  {/* Endpoints Reference Table */}
                  <div className="divide-y divide-[#E2E7CE] rounded-xl border border-[#E2E7CE] overflow-hidden">
                    {API_DOCS_ENDPOINTS.map((ep) => {
                      const fullUrl = `${cleanBase}${ep.path}`;
                      return (
                        <div
                          key={`${ep.method}-${ep.path}`}
                          className="flex items-center justify-between gap-3 px-3.5 py-2.5 text-xs hover:bg-[#F7F9F1]"
                        >
                          <div className="flex flex-wrap items-center gap-2 min-w-0">
                            <span
                              className={`w-12 text-center rounded px-1.5 py-0.5 font-mono text-[10px] font-bold ${
                                ep.method === 'POST'
                                  ? 'bg-[#D8E987] text-[#348315]'
                                  : 'bg-[#F7F9F1] border border-[#BEC383] text-[#34402D]'
                              }`}
                            >
                              {ep.method}
                            </span>
                            <code className="font-mono font-semibold text-[#1F291A]">{ep.path}</code>
                            <span className="text-[11px] text-[#56634E] truncate">{ep.desc}</span>
                          </div>
                          <button
                            type="button"
                            onClick={() => copyText(ep.path, fullUrl)}
                            title={`Copiar ${fullUrl}`}
                            className="shrink-0 rounded-lg p-1.5 text-[#56634E] hover:bg-white hover:text-[#348315]"
                          >
                            {copiedId === ep.path ? (
                              <Check className="w-3.5 h-3.5 text-[#348315]" />
                            ) : (
                              <Copy className="w-3.5 h-3.5" />
                            )}
                          </button>
                        </div>
                      );
                    })}
                  </div>
                </section>
              </>
            )}

            {/* ==================== 3. WEBHOOKS, FORMULÁRIOS & CRONS ATIVOS ==================== */}
            {section === 'endpoints' && (
              <section className="rounded-2xl border border-[#BEC383] bg-white overflow-hidden">
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E2E7CE] px-5 py-4">
                  <div>
                    <h2 className="text-sm font-bold text-[#1F291A]">
                      Diretório de Webhooks, Formulários e Crons
                    </h2>
                    <p className="text-[11px] text-[#56634E]">
                      Todos os gatilhos expostos pelos seus projetos em um único lugar para copiar ou abrir rapidamente.
                    </p>
                  </div>
                  <div className="flex items-center gap-1.5">
                    {(
                      [
                        { id: 'all', label: 'Todos' },
                        { id: 'webhook', label: 'Webhooks' },
                        { id: 'form', label: 'Formulários' },
                        { id: 'cron', label: 'Cron' },
                      ] as const
                    ).map((f) => (
                      <button
                        key={f.id}
                        type="button"
                        onClick={() => setEndpointFilter(f.id)}
                        className={`rounded-lg px-2.5 py-1 text-[11px] font-semibold transition-colors ${
                          endpointFilter === f.id
                            ? 'bg-[#D8E987] text-[#348315]'
                            : 'bg-[#F7F9F1] text-[#56634E] hover:text-[#1F291A]'
                        }`}
                      >
                        {f.label}
                      </button>
                    ))}
                  </div>
                </div>

                {filteredEndpoints.length === 0 ? (
                  <div className="p-8 text-center text-xs text-[#56634E]">
                    Nenhum gatilho deste tipo encontrado nos projetos salvos.
                  </div>
                ) : (
                  <div className="divide-y divide-[#E2E7CE]">
                    {filteredEndpoints.map((ep) => (
                      <div
                        key={ep.id}
                        className="flex flex-col gap-2.5 px-5 py-3.5 sm:flex-row sm:items-center sm:justify-between hover:bg-[#F7F9F1]"
                      >
                        <div className="min-w-0 space-y-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="rounded bg-[#D8E987] px-2 py-0.5 font-mono text-[10px] font-bold text-[#348315]">
                              {ep.method}
                            </span>
                            <button
                              type="button"
                              onClick={() => onOpenWorkflowById(ep.workflowId)}
                              className="text-xs font-bold text-[#1F291A] hover:text-[#348315] hover:underline truncate"
                            >
                              {ep.workflowName}
                            </button>
                            <span
                              className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                                ep.active
                                  ? 'bg-[#D8E987] text-[#348315]'
                                  : 'border border-[#E2E7CE] bg-[#F7F9F1] text-[#56634E]'
                              }`}
                            >
                              {ep.active ? 'Ativo' : 'Pausado'}
                            </span>
                          </div>
                          <div className="flex items-center gap-2 text-[11px] text-[#56634E] font-mono truncate">
                            {ep.kind === 'cron' ? (
                              <>
                                <Clock className="w-3 h-3 shrink-0" />
                                <span>
                                  {ep.path} ({ep.url})
                                </span>
                              </>
                            ) : (
                              <span className="truncate text-[#34402D]">{ep.url}</span>
                            )}
                          </div>
                        </div>

                        <div className="flex items-center gap-1.5 shrink-0">
                          {ep.kind !== 'cron' && (
                            <button
                              type="button"
                              onClick={() => copyText(ep.id, ep.url)}
                              className="inline-flex items-center gap-1 rounded-lg border border-[#BEC383] bg-white px-2.5 py-1.5 text-[11px] font-semibold text-[#348315] hover:bg-[#D8E987]/50"
                            >
                              {copiedId === ep.id ? (
                                <Check className="w-3.5 h-3.5" />
                              ) : (
                                <Copy className="w-3.5 h-3.5" />
                              )}
                              {copiedId === ep.id ? 'Copiada!' : 'Copiar URL'}
                            </button>
                          )}
                          {ep.kind === 'form' && (
                            <a
                              href={ep.url}
                              target="_blank"
                              rel="noreferrer"
                              className="inline-flex items-center gap-1 rounded-lg bg-[#4EA427] px-2.5 py-1.5 text-[11px] font-semibold text-white hover:bg-[#348315]"
                            >
                              <ExternalLink className="w-3.5 h-3.5" />
                              Abrir
                            </a>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </section>
            )}

            {/* ==================== 4. VARIÁVEIS GLOBAIS ($vars) ==================== */}
            {section === 'variables' && (
              <section className="rounded-2xl border border-[#BEC383] bg-white overflow-hidden">
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E2E7CE] px-5 py-4">
                  <div>
                    <h2 className="text-sm font-bold text-[#1F291A]">
                      Variáveis Globais de Automação
                    </h2>
                    <p className="text-[11px] text-[#56634E]">
                      Reutilize IPs, e-mails e domínios em qualquer nó com{' '}
                      <code className="rounded bg-[#F7F9F1] px-1 py-0.5 font-mono text-[#348315]">
                        {'{{ $vars.CHAVE }}'}
                      </code>
                      .
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={onSeedVariables}
                      className="inline-flex items-center gap-1.5 rounded-xl border border-[#BEC383] bg-[#F7F9F1] px-3 py-1.5 text-xs font-semibold text-[#348315] hover:border-[#4EA427]"
                    >
                      <Sparkles className="w-3.5 h-3.5" />
                      Exemplos
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setVarForm({
                          key: '',
                          value: '',
                          scope: 'global',
                          description: '',
                          secret: false,
                        });
                        setVarModalOpen(true);
                      }}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-[#4EA427] px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-[#348315]"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      Nova Variável
                    </button>
                  </div>
                </div>

                {variables.length === 0 ? (
                  <div className="p-8 text-center text-xs text-[#56634E]">
                    Nenhuma variável global cadastrada.
                  </div>
                ) : (
                  <div className="divide-y divide-[#E2E7CE]">
                    {variables.map((v) => {
                      const expr = `{{ $vars.${v.key} }}`;
                      return (
                        <div
                          key={v.id}
                          className="flex flex-col gap-2.5 px-5 py-3.5 sm:flex-row sm:items-center sm:justify-between hover:bg-[#F7F9F1]"
                        >
                          <div className="min-w-0 space-y-0.5">
                            <div className="flex flex-wrap items-center gap-2">
                              <code className="rounded border border-[#BEC383] bg-[#F7F9F1] px-2 py-0.5 font-mono text-xs font-bold text-[#348315]">
                                {v.key}
                              </code>
                              <span className="rounded-full border border-[#E2E7CE] bg-white px-2 py-0.5 text-[10px] font-semibold uppercase text-[#56634E]">
                                {v.scope}
                              </span>
                              {v.secret && (
                                <span className="rounded-full bg-[#FEF3C7] px-2 py-0.5 text-[10px] font-bold text-[#92400E]">
                                  Secreta
                                </span>
                              )}
                            </div>
                            <div className="font-mono text-xs text-[#1F291A] break-all">{v.value}</div>
                            {v.description && (
                              <div className="text-[11px] text-[#56634E]">{v.description}</div>
                            )}
                          </div>

                          <div className="flex items-center gap-1.5 shrink-0">
                            <button
                              type="button"
                              onClick={() => copyText(v.id, expr)}
                              className="inline-flex items-center gap-1 rounded-lg border border-[#BEC383] bg-white px-2.5 py-1.5 font-mono text-[11px] font-semibold text-[#348315] hover:bg-[#D8E987]/50"
                            >
                              {copiedId === v.id ? (
                                <Check className="w-3.5 h-3.5" />
                              ) : (
                                <Copy className="w-3.5 h-3.5" />
                              )}
                              {copiedId === v.id ? 'Copiado!' : '$vars'}
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setVarForm({ ...v });
                                setVarModalOpen(true);
                              }}
                              className="rounded-lg p-1.5 text-[#56634E] hover:bg-white hover:text-[#348315]"
                              title="Editar variável"
                            >
                              <Edit3 className="w-4 h-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() => onDeleteVariable(v.id)}
                              className="rounded-lg p-1.5 text-[#56634E] hover:bg-[#FEE2E2] hover:text-[#991B1B]"
                              title="Excluir variável"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </section>
            )}

            {/* ==================== 5. SISTEMA, SERVIDOR & BACKUP ==================== */}
            {section === 'system' && (
              <>
                {/* Live Server Status Cards */}
                <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-4">
                  <div className="rounded-xl border border-[#BEC383] bg-white p-4">
                    <div className="flex items-center justify-between text-xs text-[#56634E]">
                      <span>Servidor</span>
                      <Server className="w-4 h-4 text-[#348315]" />
                    </div>
                    <div className="mt-1.5 truncate text-xs font-bold text-[#1F291A] font-mono">
                      {status?.hostname || '—'}
                    </div>
                    <div className="mt-0.5 text-[10px] text-[#56634E]">
                      {status ? `Node ${status.nodeVersion}` : '—'}
                    </div>
                  </div>

                  <div className="rounded-xl border border-[#BEC383] bg-white p-4">
                    <div className="flex items-center justify-between text-xs text-[#56634E]">
                      <span>Agendador</span>
                      <Activity className="w-4 h-4 text-[#348315]" />
                    </div>
                    <div className="mt-1.5 flex items-center gap-1.5">
                      <span
                        className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                          status?.schedulerEnabled
                            ? 'bg-[#D8E987] text-[#348315]'
                            : 'bg-[#FEE2E2] text-[#991B1B]'
                        }`}
                      >
                        {status?.schedulerEnabled ? 'Ativo' : 'Pausado'}
                      </span>
                      <span className="text-xs font-semibold text-[#1F291A]">
                        {status?.scheduledJobs.length ?? 0} job(s)
                      </span>
                    </div>
                    <div className="mt-0.5 text-[10px] text-[#56634E]">
                      Uptime: {status ? formatUptime(status.uptimeSeconds) : '—'}
                    </div>
                  </div>

                  <div className="rounded-xl border border-[#BEC383] bg-white p-4">
                    <div className="flex items-center justify-between text-xs text-[#56634E]">
                      <span>Memória</span>
                      <HardDrive className="w-4 h-4 text-[#348315]" />
                    </div>
                    <div className="mt-1.5 text-xs font-bold text-[#1F291A] font-mono">
                      {status ? `${status.memoryRssMb} MB` : '—'}
                    </div>
                    <div className="mt-0.5 text-[10px] text-[#56634E]">
                      {status ? `Livre: ${status.freeMemMb} MB` : '—'}
                    </div>
                  </div>

                  <div className="rounded-xl border border-[#BEC383] bg-white p-4">
                    <div className="flex items-center justify-between text-xs text-[#56634E]">
                      <span>Fluxos Ativos</span>
                      <Settings2 className="w-4 h-4 text-[#348315]" />
                    </div>
                    <div className="mt-1.5 text-xs font-bold text-[#348315]">
                      {status ? `${status.counts.activeWorkflows} / ${status.counts.workflows}` : '—'}
                    </div>
                    <div className="mt-0.5 text-[10px] text-[#56634E]">
                      {status ? `${status.counts.executions} execuções` : '—'}
                    </div>
                  </div>
                </div>

                {/* System Configuration Form */}
                <form
                  onSubmit={handleSaveSettings}
                  className="rounded-2xl border border-[#BEC383] bg-white p-5 space-y-4"
                >
                  <div className="flex items-center gap-2 border-b border-[#E2E7CE] pb-3">
                    <Settings2 className="w-4 h-4 text-[#348315]" />
                    <h2 className="text-sm font-bold text-[#1F291A]">Parâmetros Globais do Motor</h2>
                  </div>

                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    <div>
                      <label className="mb-1 block text-xs font-semibold text-[#34402D]">
                        URL Base do Servidor (Webhooks & API)
                      </label>
                      <input
                        type="text"
                        value={draft.system.baseUrl}
                        placeholder="http://localhost:3001"
                        onChange={(e) =>
                          setDraft((d) => ({
                            ...d,
                            system: { ...d.system, baseUrl: e.target.value },
                          }))
                        }
                        className="w-full rounded-xl border border-[#BEC383] bg-white px-3 py-2 font-mono text-xs text-[#1F291A] focus:border-[#4EA427] focus:outline-none"
                      />
                    </div>

                    <div>
                      <label className="mb-1 block text-xs font-semibold text-[#34402D]">
                        Fuso Horário Padrão (Cron)
                      </label>
                      <CustomSelect
                        value={draft.system.timezone}
                        options={[
                          { value: 'America/Sao_Paulo', label: 'America/Sao_Paulo (Brasília)' },
                          { value: 'America/Manaus', label: 'America/Manaus (Amazonas)' },
                          { value: 'America/Recife', label: 'America/Recife (Nordeste)' },
                          { value: 'America/Fortaleza', label: 'America/Fortaleza' },
                          { value: 'UTC', label: 'UTC (Tempo Universal)' },
                        ]}
                        onChange={(val) =>
                          setDraft((d) => ({ ...d, system: { ...d.system, timezone: val } }))
                        }
                      />
                    </div>

                    <div>
                      <label className="mb-1 block text-xs font-semibold text-[#34402D]">
                        Limite de Passos / Execução
                      </label>
                      <input
                        type="number"
                        min={10}
                        max={500}
                        value={draft.system.maxStepsPerRun}
                        onChange={(e) =>
                          setDraft((d) => ({
                            ...d,
                            system: { ...d.system, maxStepsPerRun: Number(e.target.value) || 100 },
                          }))
                        }
                        className="w-full rounded-xl border border-[#BEC383] bg-white px-3 py-2 text-xs text-[#1F291A] focus:border-[#4EA427] focus:outline-none"
                      />
                    </div>

                    <div>
                      <label className="mb-1 block text-xs font-semibold text-[#34402D]">
                        Retenção de Execuções
                      </label>
                      <CustomSelect
                        value={String(draft.system.executionRetention)}
                        options={[
                          { value: '50', label: 'Últimas 50 execuções' },
                          { value: '100', label: 'Últimas 100 execuções' },
                          { value: '200', label: 'Últimas 200 execuções' },
                          { value: '500', label: 'Últimas 500 execuções' },
                        ]}
                        onChange={(val) =>
                          setDraft((d) => ({
                            ...d,
                            system: { ...d.system, executionRetention: Number(val) },
                          }))
                        }
                      />
                    </div>
                  </div>

                  <label className="flex cursor-pointer items-center justify-between rounded-xl border border-[#BEC383] bg-[#F7F9F1] px-3.5 py-2.5">
                    <div>
                      <div className="text-xs font-semibold text-[#1F291A]">
                        Agendador Cron Global Habilitado
                      </div>
                      <div className="text-[11px] text-[#56634E]">
                        Desative para modo manutenção sem apagar seus agendamentos
                      </div>
                    </div>
                    <input
                      type="checkbox"
                      checked={draft.system.schedulerEnabled}
                      onChange={(e) =>
                        setDraft((d) => ({
                          ...d,
                          system: { ...d.system, schedulerEnabled: e.target.checked },
                        }))
                      }
                      className="h-4 w-4 accent-[#348315]"
                    />
                  </label>

                  <div className="flex justify-end">
                    <button
                      type="submit"
                      disabled={saving}
                      className="inline-flex items-center gap-2 rounded-xl bg-[#4EA427] px-4 py-2 text-xs font-semibold text-white hover:bg-[#348315] disabled:opacity-50 transition-colors"
                    >
                      <Save className="w-3.5 h-3.5" />
                      {saving ? 'Salvando...' : 'Salvar Configurações'}
                    </button>
                  </div>
                </form>

                {/* Collapsible Operations, Backup & Maintenance */}
                <section className="rounded-2xl border border-[#BEC383] bg-white overflow-hidden">
                  <button
                    type="button"
                    onClick={() => setMaintenanceOpen((o) => !o)}
                    className="flex w-full items-center justify-between gap-3 px-5 py-3.5 text-left hover:bg-[#F7F9F1] transition-colors"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <Wrench className="w-4 h-4 shrink-0 text-[#348315]" />
                      <span className="text-sm font-bold text-[#1F291A]">
                        Operações, Backup e Manutenção
                      </span>
                      <span className="hidden sm:inline text-xs text-[#56634E]">
                        · Cron, backup JSON e limpeza
                      </span>
                    </div>
                    {maintenanceOpen ? (
                      <ChevronUp className="w-4 h-4 text-[#56634E]" />
                    ) : (
                      <ChevronDown className="w-4 h-4 text-[#56634E]" />
                    )}
                  </button>

                  {maintenanceOpen && (
                    <div className="border-t border-[#E2E7CE] p-5 space-y-4">
                      <p className="text-xs text-[#56634E]">
                        Armazenamento JSON em:{' '}
                        <code className="rounded bg-[#F7F9F1] px-1.5 py-0.5 font-mono text-[11px] text-[#34402D]">
                          {status?.dataDir || 'backend/data'}
                        </code>
                      </p>

                      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                        <button
                          type="button"
                          onClick={onSyncScheduler}
                          className="flex items-center gap-3 rounded-xl border border-[#BEC383] bg-[#F7F9F1] p-3.5 text-left hover:border-[#4EA427] hover:bg-[#D8E987]/40"
                        >
                          <RefreshCw className="w-4 h-4 shrink-0 text-[#348315]" />
                          <div>
                            <div className="text-xs font-bold text-[#1F291A]">Sincronizar Cron</div>
                            <div className="text-[11px] text-[#56634E]">Recarrega agendamentos ativos</div>
                          </div>
                        </button>

                        <button
                          type="button"
                          onClick={onExportBackup}
                          className="flex items-center gap-3 rounded-xl border border-[#BEC383] bg-[#F7F9F1] p-3.5 text-left hover:border-[#4EA427] hover:bg-[#D8E987]/40"
                        >
                          <Download className="w-4 h-4 shrink-0 text-[#348315]" />
                          <div>
                            <div className="text-xs font-bold text-[#1F291A]">Exportar Backup (.json)</div>
                            <div className="text-[11px] text-[#56634E]">Fluxos, credenciais e variáveis</div>
                          </div>
                        </button>

                        <button
                          type="button"
                          onClick={() => fileInputRef.current?.click()}
                          className="flex items-center gap-3 rounded-xl border border-[#BEC383] bg-[#F7F9F1] p-3.5 text-left hover:border-[#4EA427] hover:bg-[#D8E987]/40"
                        >
                          <Upload className="w-4 h-4 shrink-0 text-[#348315]" />
                          <div>
                            <div className="text-xs font-bold text-[#1F291A]">Restaurar Backup (.json)</div>
                            <div className="text-[11px] text-[#56634E]">Importar dados salvos</div>
                          </div>
                        </button>
                        <input
                          ref={fileInputRef}
                          type="file"
                          accept="application/json,.json"
                          onChange={handleFileChange}
                          className="hidden"
                        />

                        <button
                          type="button"
                          onClick={onPauseAll}
                          className="flex items-center gap-3 rounded-xl border border-[#FCA5A5] bg-white p-3.5 text-left hover:bg-[#FEF2F2]"
                        >
                          <PauseCircle className="w-4 h-4 shrink-0 text-[#991B1B]" />
                          <div>
                            <div className="text-xs font-bold text-[#991B1B]">Pausar Todos os Fluxos</div>
                            <div className="text-[11px] text-[#56634E]">Desativa webhooks e crons agora</div>
                          </div>
                        </button>

                        <button
                          type="button"
                          onClick={onClearExecutions}
                          className="flex items-center gap-3 rounded-xl border border-[#FCA5A5] bg-white p-3.5 text-left hover:bg-[#FEF2F2] sm:col-span-2"
                        >
                          <Trash2 className="w-4 h-4 shrink-0 text-[#991B1B]" />
                          <div>
                            <div className="text-xs font-bold text-[#991B1B]">Limpar Histórico de Execuções</div>
                            <div className="text-[11px] text-[#56634E]">Apaga todos os logs salvos</div>
                          </div>
                        </button>
                      </div>
                    </div>
                  )}
                </section>
              </>
            )}

            {/* ==================== 6. APARÊNCIA E MARCA ==================== */}
            {section === 'appearance' && (
              <form
                onSubmit={handleSaveSettings}
                className="rounded-2xl border border-[#BEC383] bg-white overflow-hidden divide-y divide-[#E2E7CE] px-5"
              >
                {/* Row 1: Light / Dark Mode + Reset */}
                <div className="flex flex-wrap items-center justify-between gap-3 py-4">
                  <div>
                    <div className="text-sm font-bold text-[#1F291A]">Modo de exibição</div>
                    <div className="text-[11px] text-[#56634E]">
                      Alterna toda a interface entre tema claro e escuro em tempo real
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <div className="inline-flex rounded-lg border border-[#BEC383] bg-[#F7F9F1] p-0.5">
                      <button
                        type="button"
                        onClick={() => updateAppearance({ mode: 'light' })}
                        className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-semibold transition-colors ${
                          draft.appearance.mode === 'light'
                            ? 'bg-[#348315] text-white'
                            : 'text-[#56634E] hover:text-[#1F291A]'
                        }`}
                      >
                        <Sun className="w-3.5 h-3.5" />
                        Claro
                      </button>
                      <button
                        type="button"
                        onClick={() => updateAppearance({ mode: 'dark' })}
                        className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-semibold transition-colors ${
                          draft.appearance.mode === 'dark'
                            ? 'bg-[#348315] text-white'
                            : 'text-[#56634E] hover:text-[#1F291A]'
                        }`}
                      >
                        <Moon className="w-3.5 h-3.5" />
                        Escuro
                      </button>
                    </div>

                    <button
                      type="button"
                      title="Restaurar tema padrão completo"
                      onClick={() =>
                        updateAppearance({
                          mode: 'light',
                          preset: 'verde',
                          primary: '#4EA427',
                          primaryDark: '#348315',
                          accentSoft: '#D8E987',
                          border: '#BEC383',
                          fontFamily: 'inter',
                          fontScale: 'normal',
                          radius: 'rounded',
                          surfaceStyle: 'bordered',
                          density: 'normal',
                          bgTone: 'organic',
                          edgeType: 'default',
                          edgeAnimated: false,
                        })
                      }
                      className="inline-flex items-center gap-1 rounded-lg border border-[#E2E7CE] bg-[#F7F9F1] px-2.5 py-1.5 text-[11px] font-semibold text-[#56634E] hover:border-[#4EA427] hover:text-[#1F291A]"
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                      Padrão
                    </button>
                  </div>
                </div>

                {/* Row 2: Color Palette & Surface Tone */}
                <div className="py-4 space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <div className="text-xs font-bold text-[#1F291A]">Cor principal do tema</div>
                      <div className="text-[11px] text-[#56634E]">
                        Escolha entre 8 paletas corporativas ou ajuste as 4 cores manualmente
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      {THEME_PRESETS.map((p) => {
                        const active = draft.appearance.preset === p.id;
                        return (
                          <button
                            key={p.id}
                            type="button"
                            title={p.name}
                            onClick={() =>
                              updateAppearance({
                                preset: p.id,
                                primary: p.primary,
                                primaryDark: p.primaryDark,
                                accentSoft: p.accentSoft,
                                border: p.border,
                              })
                            }
                            className={`h-7 w-7 rounded-full border-2 transition-transform hover:scale-105 ${
                              active ? 'border-[#1F291A] scale-110' : 'border-transparent'
                            }`}
                            style={{ backgroundColor: p.primary }}
                          />
                        );
                      })}

                      <button
                        type="button"
                        onClick={() => setShowCustomColors((v) => !v)}
                        className="ml-1 rounded-lg border border-[#BEC383] bg-[#F7F9F1] px-2.5 py-1 text-[11px] font-semibold text-[#34402D] hover:border-[#4EA427]"
                      >
                        {showCustomColors ? 'Ocultar cores' : 'Personalizar'}
                      </button>
                    </div>
                  </div>

                  {showCustomColors && (
                    <div className="flex flex-wrap items-center gap-3">
                      {(
                        [
                          { key: 'primary', label: 'Primária' },
                          { key: 'primaryDark', label: 'Escura' },
                          { key: 'accentSoft', label: 'Suave' },
                          { key: 'border', label: 'Borda' },
                        ] as const
                      ).map((item) => (
                        <label
                          key={item.key}
                          className="inline-flex items-center gap-2 rounded-lg border border-[#E2E7CE] bg-[#F7F9F1] px-2.5 py-1.5 text-[11px] font-medium text-[#34402D] cursor-pointer"
                        >
                          <input
                            type="color"
                            value={draft.appearance[item.key]}
                            onChange={(e) =>
                              updateAppearance({
                                preset: 'custom',
                                [item.key]: e.target.value,
                              })
                            }
                            className="h-5 w-5 cursor-pointer rounded border-0 bg-transparent p-0"
                          />
                          <span>{item.label}</span>
                        </label>
                      ))}
                    </div>
                  )}

                  {/* Background Surface Tone */}
                  <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                    <div>
                      <div className="text-xs font-semibold text-[#1F291A]">Tom do fundo</div>
                      <div className="text-[11px] text-[#56634E]">Nuance da área de trabalho e do canvas</div>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      {BG_TONE_OPTIONS.map((t) => {
                        const active = (draft.appearance.bgTone || 'organic') === t.id;
                        const swatch =
                          draft.appearance.mode === 'dark' ? t.darkSwatch : t.lightSwatch;
                        return (
                          <button
                            key={t.id}
                            type="button"
                            onClick={() => updateAppearance({ bgTone: t.id })}
                            className={`inline-flex items-center gap-2 rounded-lg border px-2.5 py-1.5 text-[11px] font-semibold transition-colors ${
                              active
                                ? 'border-[#348315] bg-[#D8E987] text-[#348315]'
                                : 'border-[#E2E7CE] bg-[#F7F9F1] text-[#34402D] hover:border-[#4EA427]'
                            }`}
                          >
                            <span
                              className="h-3.5 w-3.5 rounded-full border border-[#BEC383]"
                              style={{ backgroundColor: swatch }}
                            />
                            {t.label}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </div>

                {/* Row 3: Typography (Font Family + Scale) */}
                <div className="py-4 space-y-3.5">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <div className="text-xs font-bold text-[#1F291A]">Fonte do sistema</div>
                      <div className="text-[11px] text-[#56634E]">
                        Altera a tipografia de toda a plataforma instantaneamente
                      </div>
                    </div>

                    <div className="inline-flex rounded-lg border border-[#BEC383] bg-[#F7F9F1] p-0.5">
                      {(
                        [
                          { id: 'compact', label: 'A- Compacta' },
                          { id: 'normal', label: 'A Padrão' },
                          { id: 'large', label: 'A+ Grande' },
                        ] as const
                      ).map((sc) => (
                        <button
                          key={sc.id}
                          type="button"
                          onClick={() => updateAppearance({ fontScale: sc.id })}
                          className={`rounded-md px-2.5 py-1 text-[11px] font-semibold transition-colors ${
                            (draft.appearance.fontScale || 'normal') === sc.id
                              ? 'bg-[#348315] text-white'
                              : 'text-[#56634E] hover:text-[#1F291A]'
                          }`}
                        >
                          {sc.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
                    {FONT_OPTIONS.map((f) => {
                      const active = (draft.appearance.fontFamily || 'inter') === f.id;
                      return (
                        <button
                          key={f.id}
                          type="button"
                          onClick={() => updateAppearance({ fontFamily: f.id })}
                          className={`flex items-center gap-3 rounded-xl border p-2.5 text-left transition-colors ${
                            active
                              ? 'border-[#348315] bg-[#D8E987]/60'
                              : 'border-[#E2E7CE] bg-[#F7F9F1] hover:border-[#4EA427]'
                          }`}
                        >
                          <span
                            style={{ fontFamily: f.css }}
                            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-[#E2E7CE] bg-white text-base font-bold text-[#1F291A]"
                          >
                            Aa
                          </span>
                          <div className="min-w-0">
                            <div
                              style={{ fontFamily: f.css }}
                              className="truncate text-xs font-bold text-[#1F291A]"
                            >
                              {f.label}
                            </div>
                            <div className="truncate text-[10px] text-[#56634E]">{f.tag}</div>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Row 4: Element Design (Border Radius, Card Surface Style, Density) */}
                <div className="py-4 space-y-4">
                  <div>
                    <div className="text-xs font-bold text-[#1F291A]">Design dos elementos</div>
                    <div className="text-[11px] text-[#56634E]">
                      Defina o formato dos cantos, acabamento dos cards e espaçamento da tela
                    </div>
                  </div>

                  {/* Border Radius */}
                  <div className="grid grid-cols-1 gap-3 md:grid-cols-12 md:items-center">
                    <div className="md:col-span-3 text-xs font-semibold text-[#34402D]">
                      Cantos / Arredondamento
                    </div>
                    <div className="md:col-span-9 grid grid-cols-2 gap-2 sm:grid-cols-4">
                      {RADIUS_OPTIONS.map((r) => {
                        const active = (draft.appearance.radius || 'rounded') === r.id;
                        return (
                          <button
                            key={r.id}
                            type="button"
                            onClick={() => updateAppearance({ radius: r.id })}
                            className={`flex items-center gap-2 rounded-xl border px-3 py-2 text-xs font-semibold transition-colors ${
                              active
                                ? 'border-[#348315] bg-[#D8E987] text-[#348315]'
                                : 'border-[#E2E7CE] bg-[#F7F9F1] text-[#34402D] hover:border-[#4EA427]'
                            }`}
                          >
                            <span
                              style={{ borderRadius: r.previewRadius }}
                              className="h-4 w-4 shrink-0 border-2 border-current"
                            />
                            {r.label}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Card Surface Style */}
                  <div className="grid grid-cols-1 gap-3 md:grid-cols-12 md:items-center">
                    <div className="md:col-span-3 text-xs font-semibold text-[#34402D]">
                      Estilo dos Cards
                    </div>
                    <div className="md:col-span-9 grid grid-cols-2 gap-2 sm:grid-cols-4">
                      {SURFACE_OPTIONS.map((s) => {
                        const active = (draft.appearance.surfaceStyle || 'bordered') === s.id;
                        return (
                          <button
                            key={s.id}
                            type="button"
                            onClick={() => updateAppearance({ surfaceStyle: s.id })}
                            className={`rounded-xl border px-2.5 py-2 text-left transition-colors ${
                              active
                                ? 'border-[#348315] bg-[#D8E987] text-[#348315]'
                                : 'border-[#E2E7CE] bg-[#F7F9F1] text-[#34402D] hover:border-[#4EA427]'
                            }`}
                          >
                            <div className="text-[11px] font-bold">{s.label}</div>
                            <div className="text-[10px] opacity-80 truncate">{s.desc}</div>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Interface Density */}
                  <div className="grid grid-cols-1 gap-3 md:grid-cols-12 md:items-center">
                    <div className="md:col-span-3 text-xs font-semibold text-[#34402D]">
                      Densidade da Tela
                    </div>
                    <div className="md:col-span-9 inline-flex flex-wrap gap-2">
                      {(
                        [
                          { id: 'compact', label: 'Compacta (mais dados)' },
                          { id: 'normal', label: 'Padrão' },
                          { id: 'spacious', label: 'Espaçosa (mais respiro)' },
                        ] as const
                      ).map((d) => {
                        const active = (draft.appearance.density || 'normal') === d.id;
                        return (
                          <button
                            key={d.id}
                            type="button"
                            onClick={() => updateAppearance({ density: d.id })}
                            className={`rounded-xl border px-3 py-1.5 text-xs font-semibold transition-colors ${
                              active
                                ? 'border-[#348315] bg-[#D8E987] text-[#348315]'
                                : 'border-[#E2E7CE] bg-[#F7F9F1] text-[#34402D] hover:border-[#4EA427]'
                            }`}
                          >
                            {d.label}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </div>

                {/* Row 5: Canvas Connection Lines Style */}
                <div className="py-4 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <div className="text-xs font-bold text-[#1F291A]">Conexões do Canvas</div>
                      <div className="text-[11px] text-[#56634E]">
                        Personalize o traçado das linhas que ligam os nós nos fluxos
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      {(
                        [
                          { id: 'default', label: 'Curva Suave' },
                          { id: 'smoothstep', label: 'Ortogonal (90°)' },
                          { id: 'straight', label: 'Linha Reta' },
                        ] as const
                      ).map((et) => {
                        const active = (draft.appearance.edgeType || 'default') === et.id;
                        return (
                          <button
                            key={et.id}
                            type="button"
                            onClick={() => updateAppearance({ edgeType: et.id })}
                            className={`rounded-lg border px-2.5 py-1.5 text-[11px] font-semibold transition-colors ${
                              active
                                ? 'border-[#348315] bg-[#D8E987] text-[#348315]'
                                : 'border-[#E2E7CE] bg-[#F7F9F1] text-[#34402D] hover:border-[#4EA427]'
                            }`}
                          >
                            {et.label}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <label className="inline-flex items-center gap-2 text-xs font-medium text-[#34402D] cursor-pointer">
                    <input
                      type="checkbox"
                      checked={Boolean(draft.appearance.edgeAnimated)}
                      onChange={(e) => updateAppearance({ edgeAnimated: e.target.checked })}
                      className="h-4 w-4 accent-[#4EA427]"
                    />
                    Animar fluxo pontilhado nas conexões do canvas
                  </label>
                </div>

                {/* Row 6: Brand Name & Light/Dark Logos */}
                <div className="py-4 grid grid-cols-1 gap-3 md:grid-cols-12 md:items-center">
                  <div className="md:col-span-4">
                    <label className="mb-1 block text-[11px] font-semibold text-[#56634E]">
                      Nome da marca
                    </label>
                    <input
                      type="text"
                      value={draft.appearance.appName}
                      onChange={(e) => updateAppearance({ appName: e.target.value })}
                      placeholder="autoTI"
                      className="w-full rounded-lg border border-[#BEC383] bg-white px-2.5 py-1.5 text-xs text-[#1F291A] focus:border-[#4EA427] focus:outline-none"
                    />
                  </div>

                  <div className="md:col-span-4">
                    <div className="mb-1 flex items-center justify-between text-[11px] font-semibold text-[#56634E]">
                      <span className="inline-flex items-center gap-1">
                        <Sun className="w-3 h-3" /> Logo Claro
                      </span>
                      {draft.appearance.logoLight && (
                        <button
                          type="button"
                          onClick={() => updateAppearance({ logoLight: '' })}
                          className="text-[#991B1B]"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                    <button
                      type="button"
                      onClick={() => logoLightInputRef.current?.click()}
                      style={{ backgroundColor: '#FFFFFF', borderColor: '#BEC383' }}
                      className="flex h-10 w-full items-center justify-center gap-2 rounded-lg border px-3 text-[11px] font-medium text-[#475569]"
                    >
                      {draft.appearance.logoLight ? (
                        <img
                          src={draft.appearance.logoLight}
                          alt="Logo Claro"
                          className="max-h-7 max-w-[140px] object-contain"
                        />
                      ) : (
                        <>
                          <Upload className="w-3.5 h-3.5" />
                          <span>Enviar logo clara</span>
                        </>
                      )}
                    </button>
                    <input
                      ref={logoLightInputRef}
                      type="file"
                      accept="image/svg+xml,image/png,image/jpeg,image/webp"
                      onChange={handleLogoUpload('logoLight')}
                      className="hidden"
                    />
                  </div>

                  <div className="md:col-span-4">
                    <div className="mb-1 flex items-center justify-between text-[11px] font-semibold text-[#56634E]">
                      <span className="inline-flex items-center gap-1">
                        <Moon className="w-3 h-3" /> Logo Escuro
                      </span>
                      {draft.appearance.logoDark && (
                        <button
                          type="button"
                          onClick={() => updateAppearance({ logoDark: '' })}
                          className="text-[#991B1B]"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                    <button
                      type="button"
                      onClick={() => logoDarkInputRef.current?.click()}
                      style={{ backgroundColor: '#13181C', borderColor: '#33414B' }}
                      className="flex h-10 w-full items-center justify-center gap-2 rounded-lg border px-3 text-[11px] font-medium text-[#CBD5E1]"
                    >
                      {draft.appearance.logoDark ? (
                        <img
                          src={draft.appearance.logoDark}
                          alt="Logo Escuro"
                          className="max-h-7 max-w-[140px] object-contain"
                        />
                      ) : (
                        <>
                          <Upload className="w-3.5 h-3.5" />
                          <span>Enviar logo escura</span>
                        </>
                      )}
                    </button>
                    <input
                      ref={logoDarkInputRef}
                      type="file"
                      accept="image/svg+xml,image/png,image/jpeg,image/webp"
                      onChange={handleLogoUpload('logoDark')}
                      className="hidden"
                    />
                  </div>
                </div>

                {/* Footer Save */}
                <div className="flex items-center justify-between py-3.5">
                  <span className="text-[11px] text-[#56634E]">
                    As alterações são aplicadas ao vivo — clique em salvar para persistir no servidor.
                  </span>
                  <button
                    type="submit"
                    disabled={saving}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-[#4EA427] px-4 py-2 text-xs font-semibold text-white hover:bg-[#348315] disabled:opacity-50"
                  >
                    <Save className="w-3.5 h-3.5" />
                    {saving ? 'Salvando...' : 'Salvar Aparência'}
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      </div>

      {/* Global Variable Modal */}
      {varModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#1F291A]/40 p-4">
          <form
            onSubmit={handleSaveVarSubmit}
            className="w-full max-w-lg rounded-2xl border border-[#BEC383] bg-white shadow-xl overflow-visible"
          >
            <div className="flex items-center justify-between rounded-t-2xl border-b border-[#E2E7CE] bg-[#F7F9F1] px-5 py-4">
              <h2 className="text-sm font-bold text-[#1F291A]">
                {varForm.id ? 'Editar Variável Global' : 'Nova Variável Global'}
              </h2>
              <button
                type="button"
                onClick={() => setVarModalOpen(false)}
                className="rounded-lg p-1 text-[#56634E] hover:bg-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-3.5 p-5">
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-[#34402D]">Chave *</label>
                  <input
                    required
                    type="text"
                    value={varForm.key || ''}
                    onChange={(e) =>
                      setVarForm({
                        ...varForm,
                        key: e.target.value.toUpperCase().replace(/[^A-Z0-9_]/g, '_'),
                      })
                    }
                    placeholder="SERVIDOR_ERP_IP"
                    className="w-full rounded-xl border border-[#BEC383] bg-white px-3 py-2 font-mono text-xs text-[#1F291A] focus:border-[#4EA427] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-[#34402D]">Ambiente</label>
                  <CustomSelect
                    value={varForm.scope || 'global'}
                    onChange={(v) =>
                      setVarForm({ ...varForm, scope: v as GlobalVariableRecord['scope'] })
                    }
                    options={[
                      { value: 'global', label: 'Global' },
                      { value: 'producao', label: 'Produção' },
                      { value: 'homologacao', label: 'Homologação' },
                    ]}
                  />
                </div>
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-[#34402D]">Valor *</label>
                <input
                  required
                  type={varForm.secret ? 'password' : 'text'}
                  value={varForm.value || ''}
                  onChange={(e) => setVarForm({ ...varForm, value: e.target.value })}
                  placeholder="Ex: 10.0.10.42"
                  className="w-full rounded-xl border border-[#BEC383] bg-white px-3 py-2 font-mono text-xs text-[#1F291A] focus:border-[#4EA427] focus:outline-none"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-[#34402D]">Descrição</label>
                <input
                  type="text"
                  value={varForm.description || ''}
                  onChange={(e) => setVarForm({ ...varForm, description: e.target.value })}
                  placeholder="Finalidade dessa variável na operação de TI"
                  className="w-full rounded-xl border border-[#BEC383] bg-white px-3 py-2 text-xs text-[#1F291A] focus:border-[#4EA427] focus:outline-none"
                />
              </div>

              <label className="flex items-center gap-2.5 rounded-xl border border-[#E2E7CE] bg-[#F7F9F1] px-3 py-2.5 text-xs font-semibold text-[#1F291A] cursor-pointer">
                <input
                  type="checkbox"
                  checked={Boolean(varForm.secret)}
                  onChange={(e) => setVarForm({ ...varForm, secret: e.target.checked })}
                  className="h-4 w-4 accent-[#4EA427]"
                />
                Mascarar valor na tela (variável secreta)
              </label>
            </div>

            <div className="flex items-center justify-end gap-2 rounded-b-2xl border-t border-[#E2E7CE] bg-[#F7F9F1] px-5 py-3.5">
              <button
                type="button"
                onClick={() => setVarModalOpen(false)}
                className="rounded-xl border border-[#BEC383] bg-white px-4 py-2 text-xs font-semibold text-[#34402D]"
              >
                Cancelar
              </button>
              <button
                type="submit"
                disabled={savingVar}
                className="rounded-xl bg-[#4EA427] px-4 py-2 text-xs font-semibold text-white hover:bg-[#348315] disabled:opacity-50"
              >
                {savingVar ? 'Salvando...' : 'Salvar Variável'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
