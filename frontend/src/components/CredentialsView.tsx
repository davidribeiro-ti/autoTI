import { useMemo, useState } from 'react';
import { Plus, Search, Sparkles, Trash2, X } from 'lucide-react';
import { CustomSelect } from './CustomSelect';
import { NodeIcon } from './icons';
import type { CredentialRecord } from '../types';

interface CredentialsViewProps {
  credentials: CredentialRecord[];
  onSave: (cred: Partial<CredentialRecord>) => Promise<void>;
  onDelete: (id: string) => Promise<void>;
  onSeedExamples: () => Promise<void>;
}

interface ServiceMeta {
  label: string;
  shortLabel: string;
  icon: string;
  fields: Array<{ key: string; label: string; secret?: boolean; placeholder?: string }>;
}

const SERVICE_META: Record<CredentialRecord['type'], ServiceMeta> = {
  smtp: {
    label: 'E-mail SMTP (M365 / Exchange / Gmail)',
    shortLabel: 'SMTP',
    icon: 'Mail',
    fields: [
      { key: 'host', label: 'Host SMTP', placeholder: 'smtp.office365.com' },
      { key: 'port', label: 'Porta', placeholder: '587' },
      { key: 'user', label: 'Usuário', placeholder: 'autoti@empresa.com' },
      { key: 'pass', label: 'Senha / App Password', secret: true },
    ],
  },
  ssh: {
    label: 'Servidor SSH (Linux / VPS)',
    shortLabel: 'SSH',
    icon: 'Terminal',
    fields: [
      { key: 'host', label: 'Host padrão (opcional)', placeholder: '10.0.10.25' },
      { key: 'port', label: 'Porta', placeholder: '22' },
      { key: 'username', label: 'Usuário SSH', placeholder: 'opsbot' },
      { key: 'password', label: 'Senha SSH', secret: true },
    ],
  },
  telegram: {
    label: 'Telegram Bot API',
    shortLabel: 'Telegram',
    icon: 'Telegram',
    fields: [
      { key: 'botToken', label: 'Bot Token (@BotFather)', secret: true, placeholder: '123456:ABC-DEF...' },
      { key: 'chatId', label: 'Chat ID / Grupo padrão', placeholder: '-1001234567890' },
    ],
  },
  whatsapp: {
    label: 'WhatsApp (Evolution / Cloud API)',
    shortLabel: 'WhatsApp',
    icon: 'WhatsApp',
    fields: [
      { key: 'apiUrl', label: 'URL Evolution / Cloud API', placeholder: 'http://10.0.10.30:8080' },
      { key: 'instance', label: 'Instância / Phone Number ID', placeholder: 'plantao-ti' },
      { key: 'apiKey', label: 'API Key / Bearer Token', secret: true },
    ],
  },
  itsm: {
    label: 'GLPI / Jira Service Desk',
    shortLabel: 'ITSM',
    icon: 'Ticket',
    fields: [
      { key: 'baseUrl', label: 'URL Base API', placeholder: 'https://glpi.empresa.local/apirest.php' },
      { key: 'appToken', label: 'App-Token / E-mail Jira' },
      { key: 'userToken', label: 'User-Token / API Token', secret: true },
    ],
  },
  zabbix: {
    label: 'Zabbix API (JSON-RPC)',
    shortLabel: 'Zabbix',
    icon: 'ZabbixBrand',
    fields: [
      { key: 'apiUrl', label: 'URL api_jsonrpc.php', placeholder: 'https://zabbix.empresa.local/api_jsonrpc.php' },
      { key: 'apiToken', label: 'API Token', secret: true },
    ],
  },
  ldap: {
    label: 'Active Directory / LDAP',
    shortLabel: 'Active Directory',
    icon: 'ActiveDirectory',
    fields: [
      { key: 'serverUrl', label: 'Servidor AD / Gateway', placeholder: 'ldaps://dc01.empresa.local:636' },
      { key: 'baseDn', label: 'Base DN', placeholder: 'DC=empresa,DC=local' },
      { key: 'bindUser', label: 'Bind DN / Usuário' },
      { key: 'bindPassword', label: 'Senha', secret: true },
    ],
  },
  github: {
    label: 'GitHub / GitLab Token',
    shortLabel: 'GitHub',
    icon: 'GitHub',
    fields: [
      { key: 'token', label: 'Personal Access Token', secret: true, placeholder: 'ghp_...' },
      { key: 'repo', label: 'Repositório padrão (owner/repo)', placeholder: 'empresa/infra-automacao' },
    ],
  },
  m365: {
    label: 'Microsoft 365 / Entra ID (Graph)',
    shortLabel: 'M365',
    icon: 'Microsoft365',
    fields: [
      { key: 'tenantId', label: 'Tenant ID', placeholder: 'xxxxxxxx-xxxx-xxxx-xxxx-xxxxxxxxxxxx' },
      { key: 'accessToken', label: 'Graph Access Token', secret: true },
    ],
  },
  proxmox: {
    label: 'Proxmox VE API',
    shortLabel: 'Proxmox',
    icon: 'Proxmox',
    fields: [
      { key: 'apiUrl', label: 'URL API Proxmox', placeholder: 'https://pve01.empresa.local:8006/api2/json' },
      { key: 'apiToken', label: 'PVEAPIToken', secret: true },
    ],
  },
  ai: {
    label: 'IA (Gemini / OpenAI / Ollama)',
    shortLabel: 'IA',
    icon: 'GeminiAI',
    fields: [
      { key: 'apiKey', label: 'API Key (Gemini / OpenAI)', secret: true },
      { key: 'apiUrl', label: 'URL Custom / Ollama (opcional)', placeholder: 'http://localhost:11434/api/generate' },
    ],
  },
  generic: {
    label: 'API Key / Genérico',
    shortLabel: 'API Key',
    icon: 'ApiKey',
    fields: [
      { key: 'apiUrl', label: 'URL / Host' },
      { key: 'apiKey', label: 'Token / API Key', secret: true },
    ],
  },
};

const SERVICE_TYPES = Object.keys(SERVICE_META) as CredentialRecord['type'][];

export function CredentialsView({
  credentials,
  onSave,
  onDelete,
  onSeedExamples,
}: CredentialsViewProps) {
  const [name, setName] = useState('');
  const [type, setType] = useState<CredentialRecord['type']>('telegram');
  const [data, setData] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);
  const [seeding, setSeeding] = useState(false);
  const [search, setSearch] = useState('');
  const [modalOpen, setModalOpen] = useState(false);

  const activeMeta = SERVICE_META[type] || SERVICE_META.generic;

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return credentials;
    return credentials.filter((c) => {
      const meta = SERVICE_META[c.type] || SERVICE_META.generic;
      return (
        c.name.toLowerCase().includes(q) ||
        c.type.toLowerCase().includes(q) ||
        meta.label.toLowerCase().includes(q)
      );
    });
  }, [credentials, search]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    setSaving(true);
    try {
      await onSave({ name: name.trim(), type, data });
      setName('');
      setData({});
      setModalOpen(false);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="flex-1 overflow-y-auto bg-[#F7F9F1]">
      <div className="w-full min-h-full px-6 lg:px-8 py-6 space-y-6">
        <div className="flex items-center justify-between gap-4">
          <h1 className="text-xl font-bold tracking-tight text-[#1F291A]">Credenciais</h1>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              disabled={seeding}
              onClick={async () => {
                setSeeding(true);
                try {
                  await onSeedExamples();
                } finally {
                  setSeeding(false);
                }
              }}
              className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-[#BEC383] bg-white px-3 text-xs font-medium text-[#34402D] hover:border-[#4EA427] disabled:opacity-50 transition-colors"
            >
              <Sparkles className="w-3.5 h-3.5 text-[#56634E]" />
              {seeding ? 'Carregando...' : 'Exemplos'}
            </button>
            <button
              type="button"
              onClick={() => setModalOpen(true)}
              className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-[#4EA427] px-3.5 text-xs font-semibold text-white hover:bg-[#348315] transition-colors"
            >
              <Plus className="w-3.5 h-3.5" />
              Nova Credencial
            </button>
          </div>
        </div>

        {/* Clean Search */}
        <div className="relative max-w-sm">
          <Search className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-[#56634E]" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Buscar credencial..."
            className="w-full h-9 rounded-lg border border-[#BEC383] bg-white pl-8 pr-3 text-xs text-[#1F291A] placeholder:text-[#7A8772] focus:border-[#4EA427] focus:outline-none"
          />
        </div>

        {/* Minimalist Vault Table */}
        <div className="overflow-hidden rounded-xl border border-[#BEC383] bg-white">
          {filtered.length === 0 ? (
            <div className="py-12 text-center text-xs text-[#56634E]">
              Nenhuma credencial cadastrada.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-left">
                <thead>
                  <tr className="border-b border-[#E2E7CE] text-[11px] font-medium text-[#56634E]">
                    <th className="py-2.5 pl-4 pr-3">Nome</th>
                    <th className="py-2.5 px-3 w-36">Serviço</th>
                    <th className="py-2.5 px-3 hidden md:table-cell">Destino / Usuário</th>
                    <th className="py-2.5 pl-3 pr-4 w-16 text-right" />
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E2E7CE]">
                  {filtered.map((cred) => {
                    const meta = SERVICE_META[cred.type] || SERVICE_META.generic;
                    const primaryEntry = Object.entries(cred.data || {}).find(
                      ([k, v]) => v && !/pass|secret|token|key/i.test(k)
                    );
                    return (
                      <tr
                        key={cred.id}
                        className="group transition-colors hover:bg-[#F7F9F1]"
                      >
                        <td className="py-3 pl-4 pr-3 align-middle">
                          <div className="flex items-center gap-3 min-w-0">
                            <div className="icon-tile flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-[#E2E7CE] bg-[#F7F9F1]">
                              <NodeIcon name={meta.icon} className="w-4 h-4" />
                            </div>
                            <span className="truncate text-[13px] font-semibold text-[#1F291A]">
                              {cred.name}
                            </span>
                          </div>
                        </td>

                        <td className="py-3 px-3 align-middle">
                          <span className="text-xs text-[#34402D]">{meta.shortLabel}</span>
                        </td>

                        <td className="py-3 px-3 align-middle hidden md:table-cell font-mono text-[11px] text-[#56634E] truncate max-w-xs">
                          {primaryEntry ? primaryEntry[1] : '••••••••'}
                        </td>

                        <td className="py-3 pl-3 pr-4 align-middle text-right">
                          <button
                            type="button"
                            onClick={() => onDelete(cred.id)}
                            title="Excluir"
                            className="rounded-md p-1.5 text-[#56634E] opacity-0 group-hover:opacity-100 hover:bg-[#FEE2E2] hover:text-[#991B1B] transition-opacity"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>

      {/* Create Credential Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#141D13]/50 p-4">
          <form
            onSubmit={handleSubmit}
            className="ui-pop w-full max-w-lg rounded-xl border border-[#BEC383] bg-white shadow-2xl overflow-visible"
          >
            <div className="flex items-center justify-between rounded-t-xl border-b border-[#E2E7CE] px-5 py-3.5">
              <div className="flex items-center gap-2.5">
                <div className="icon-tile flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-[#E2E7CE] bg-[#F7F9F1]">
                  <NodeIcon name={activeMeta.icon} className="w-4 h-4" />
                </div>
                <h2 className="text-sm font-bold text-[#1F291A]">Nova Credencial</h2>
              </div>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="rounded-md p-1 text-[#56634E] hover:text-[#1F291A]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-3.5 p-5">
              <div>
                <label className="mb-1 block text-xs font-semibold text-[#34402D]">
                  Nome da Credencial
                </label>
                <input
                  required
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Ex: Bot Alertas Infraestrutura"
                  className="w-full rounded-xl border border-[#BEC383] bg-white px-3 py-2 text-xs text-[#1F291A] focus:border-[#4EA427] focus:outline-none"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-[#34402D]">Serviço</label>
                <CustomSelect
                  value={type}
                  options={SERVICE_TYPES.map((t) => ({
                    value: t,
                    label: SERVICE_META[t].label,
                    icon: (
                      <span className="flex h-5 w-5 items-center justify-center text-[#348315]">
                        <NodeIcon name={SERVICE_META[t].icon} className="w-4 h-4" />
                      </span>
                    ),
                  }))}
                  onChange={(val) => {
                    setType(val as CredentialRecord['type']);
                    setData({});
                  }}
                />
              </div>

              {activeMeta.fields.map((f) => (
                <div key={f.key}>
                  <label className="mb-1 block text-xs font-semibold text-[#34402D]">{f.label}</label>
                  <input
                    type={f.secret ? 'password' : 'text'}
                    value={data[f.key] || ''}
                    placeholder={f.placeholder}
                    onChange={(e) => setData((prev) => ({ ...prev, [f.key]: e.target.value }))}
                    className="w-full rounded-xl border border-[#BEC383] bg-white px-3 py-2 text-xs text-[#1F291A] focus:border-[#4EA427] focus:outline-none"
                  />
                </div>
              ))}
            </div>

            <div className="flex items-center justify-end gap-2 rounded-b-2xl border-t border-[#E2E7CE] bg-[#F7F9F1] px-5 py-3.5">
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="rounded-xl border border-[#BEC383] bg-white px-4 py-2 text-xs font-semibold text-[#34402D] hover:bg-[#F7F9F1]"
              >
                Cancelar
              </button>
              <button
                type="submit"
                disabled={saving}
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#4EA427] px-4 py-2 text-xs font-semibold text-white hover:bg-[#348315] disabled:opacity-50 transition-colors"
              >
                <Plus className="w-4 h-4" />
                {saving ? 'Salvando...' : 'Salvar Credencial'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
