import { useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Code2,
  ListChecks,
  Monitor,
  Palette,
  Plus,
  Smartphone,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { CustomSelect } from './CustomSelect';

export interface FormFieldSchema {
  name: string;
  label: string;
  type: 'text' | 'email' | 'number' | 'tel' | 'date' | 'select' | 'textarea' | 'checkbox';
  placeholder?: string;
  required?: boolean;
  width?: 'full' | 'half';
  options?: string[];
}

export interface FormStyleConfig {
  layout: 'card' | 'wide' | 'split';
  themeMode: 'inherit' | 'light' | 'dark' | 'custom';
  pageBg: string;
  cardBg: string;
  accentColor: string;
  textColor: string;
  buttonTextColor: string;
  fontFamily: 'inter' | 'serif' | 'mono';
  radius: 'sm' | 'md' | 'lg';
  headerAlign: 'left' | 'center';
  submitLabel: string;
  footerText: string;
  formLogo: string;
  coverImage: string;
  showStatusBadge: boolean;
  customCss: string;
}

const DEFAULT_STYLE: FormStyleConfig = {
  layout: 'card',
  themeMode: 'inherit',
  pageBg: '#F7F9F1',
  cardBg: '#FFFFFF',
  accentColor: '#4EA427',
  textColor: '#1F291A',
  buttonTextColor: '#FFFFFF',
  fontFamily: 'inter',
  radius: 'md',
  headerAlign: 'left',
  submitLabel: 'Enviar Solicitação',
  footerText: '',
  formLogo: '',
  coverImage: '',
  showStatusBadge: true,
  customCss: '',
};

interface FormStudioModalProps {
  config: Record<string, unknown>;
  onApply: (patch: Record<string, unknown>) => void;
  onClose: () => void;
}

function parseFields(json: unknown): FormFieldSchema[] {
  if (Array.isArray(json)) return json as FormFieldSchema[];
  if (typeof json !== 'string') return [];
  try {
    const parsed = JSON.parse(json);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function FormStudioModal({ config, onApply, onClose }: FormStudioModalProps) {
  const [tab, setTab] = useState<'fields' | 'style' | 'css'>('style');
  const [previewDevice, setPreviewDevice] = useState<'desktop' | 'mobile'>('desktop');

  const [formTitle, setFormTitle] = useState(String(config.formTitle || 'Formulário de TI'));
  const [formDescription, setFormDescription] = useState(String(config.formDescription || ''));
  const [slug, setSlug] = useState(String(config.slug || 'abrir-incidente'));
  const [successMessage, setSuccessMessage] = useState(
    String(config.successMessage || 'Solicitação enviada com sucesso!')
  );
  const [fields, setFields] = useState<FormFieldSchema[]>(() => parseFields(config.fieldsJson));
  const [style, setStyle] = useState<FormStyleConfig>(() => ({
    ...DEFAULT_STYLE,
    ...((config.style as Partial<FormStyleConfig>) || {}),
  }));

  const logoInputRef = useRef<HTMLInputElement | null>(null);
  const coverInputRef = useRef<HTMLInputElement | null>(null);

  const updateStyle = (patch: Partial<FormStyleConfig>) => {
    setStyle((prev) => ({ ...prev, ...patch }));
  };

  const handleImageUpload = (key: 'formLogo' | 'coverImage') => (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (file.size > 2 * 1024 * 1024) {
      alert('A imagem deve ter no máximo 2 MB.');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        updateStyle({ [key]: reader.result });
      }
    };
    reader.readAsDataURL(file);
  };

  const addField = () => {
    const idx = fields.length + 1;
    setFields((prev) => [
      ...prev,
      {
        name: `campo_${idx}`,
        label: `Novo Campo ${idx}`,
        type: 'text',
        placeholder: '',
        width: 'full',
        required: false,
      },
    ]);
  };

  const updateField = (idx: number, patch: Partial<FormFieldSchema>) => {
    setFields((prev) => prev.map((f, i) => (i === idx ? { ...f, ...patch } : f)));
  };

  const moveField = (idx: number, dir: -1 | 1) => {
    const target = idx + dir;
    if (target < 0 || target >= fields.length) return;
    setFields((prev) => {
      const next = [...prev];
      const [item] = next.splice(idx, 1);
      next.splice(target, 0, item);
      return next;
    });
  };

  const removeField = (idx: number) => {
    setFields((prev) => prev.filter((_, i) => i !== idx));
  };

  const handleSaveAndClose = () => {
    onApply({
      ...config,
      slug,
      formTitle,
      formDescription,
      successMessage,
      fieldsJson: JSON.stringify(fields, null, 2),
      style,
    });
    onClose();
  };

  // Compute live preview styles
  const isDarkPreview = style.themeMode === 'dark';
  const isCustom = style.themeMode === 'custom';
  const pvPageBg = isCustom ? style.pageBg : isDarkPreview ? '#0C1013' : '#F7F9F1';
  const pvCardBg = isCustom ? style.cardBg : isDarkPreview ? '#13181C' : '#FFFFFF';
  const pvText = isCustom ? style.textColor : isDarkPreview ? '#F1F5F2' : '#1F291A';
  const pvBorder = isDarkPreview && !isCustom ? '#2D3A43' : '#CBD5E1';
  const pvRadiusCard = style.radius === 'sm' ? 8 : style.radius === 'lg' ? 24 : 16;
  const pvRadiusInput = style.radius === 'sm' ? 5 : style.radius === 'lg' ? 14 : 10;
  const pvFont =
    style.fontFamily === 'serif'
      ? 'Georgia, serif'
      : style.fontFamily === 'mono'
      ? 'ui-monospace, monospace'
      : 'Inter, system-ui, sans-serif';
  const isSplit = style.layout === 'split' && previewDevice === 'desktop';

  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center bg-[#1F291A]/50 p-3 sm:p-5">
      <div className="flex h-[90vh] w-full max-w-6xl flex-col rounded-2xl border border-[#BEC383] bg-white shadow-2xl overflow-hidden">
        {/* Top Bar */}
        <div className="flex items-center justify-between border-b border-[#E2E7CE] bg-[#F7F9F1] px-5 py-3">
          <div className="flex items-center gap-2.5">
            <Palette className="w-5 h-5 text-[#348315]" />
            <div>
              <h2 className="text-sm font-bold text-[#1F291A]">Estúdio de Formulário</h2>
              <p className="text-[11px] text-[#56634E]">
                Personalize campos, layout, cores, capa, logo e CSS com prévia ao vivo
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg border border-[#BEC383] bg-white px-3.5 py-1.5 text-xs font-semibold text-[#34402D] hover:bg-[#F7F9F1]"
            >
              Cancelar
            </button>
            <button
              type="button"
              onClick={handleSaveAndClose}
              className="rounded-lg bg-[#4EA427] px-4 py-1.5 text-xs font-semibold text-white hover:bg-[#348315] transition-colors"
            >
              Aplicar ao Nó
            </button>
          </div>
        </div>

        {/* Main Split Body */}
        <div className="grid flex-1 grid-cols-1 overflow-hidden lg:grid-cols-12">
          {/* LEFT: Controls */}
          <div className="flex flex-col overflow-hidden border-r border-[#E2E7CE] lg:col-span-5 bg-white">
            {/* Sub-tabs */}
            <div className="flex border-b border-[#E2E7CE] bg-[#F7F9F1] px-3 pt-2 gap-3">
              {(
                [
                  { id: 'style', label: 'Aparência & Layout', icon: Palette },
                  { id: 'fields', label: `Campos (${fields.length})`, icon: ListChecks },
                  { id: 'css', label: 'CSS Livre', icon: Code2 },
                ] as const
              ).map((t) => {
                const Icon = t.icon;
                return (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => setTab(t.id)}
                    className={`inline-flex items-center gap-1.5 border-b-2 pb-2 text-xs font-semibold transition-colors ${
                      tab === t.id
                        ? 'border-[#348315] text-[#348315]'
                        : 'border-transparent text-[#56634E] hover:text-[#1F291A]'
                    }`}
                  >
                    <Icon className="w-3.5 h-3.5" />
                    {t.label}
                  </button>
                );
              })}
            </div>

            <div className="flex-1 overflow-y-auto p-4 space-y-4">
              {tab === 'style' && (
                <>
                  {/* Basic Header Texts */}
                  <div className="space-y-2.5">
                    <div>
                      <label className="mb-1 block text-[11px] font-semibold text-[#34402D]">
                        Título do Formulário
                      </label>
                      <input
                        type="text"
                        value={formTitle}
                        onChange={(e) => setFormTitle(e.target.value)}
                        className="w-full rounded-lg border border-[#BEC383] bg-white px-2.5 py-1.5 text-xs text-[#1F291A] focus:border-[#4EA427] focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-[11px] font-semibold text-[#34402D]">
                        Descrição / Instruções
                      </label>
                      <textarea
                        rows={2}
                        value={formDescription}
                        onChange={(e) => setFormDescription(e.target.value)}
                        className="w-full rounded-lg border border-[#BEC383] bg-white p-2 text-xs text-[#1F291A] focus:border-[#4EA427] focus:outline-none"
                      />
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                      <div>
                        <label className="mb-1 block text-[11px] font-semibold text-[#34402D]">
                          Rota (/form/...)
                        </label>
                        <input
                          type="text"
                          value={slug}
                          onChange={(e) => setSlug(e.target.value)}
                          className="w-full rounded-lg border border-[#BEC383] bg-white px-2.5 py-1.5 text-xs font-mono text-[#1F291A] focus:border-[#4EA427] focus:outline-none"
                        />
                      </div>
                      <div>
                        <label className="mb-1 block text-[11px] font-semibold text-[#34402D]">
                          Texto do Botão
                        </label>
                        <input
                          type="text"
                          value={style.submitLabel}
                          onChange={(e) => updateStyle({ submitLabel: e.target.value })}
                          className="w-full rounded-lg border border-[#BEC383] bg-white px-2.5 py-1.5 text-xs text-[#1F291A] focus:border-[#4EA427] focus:outline-none"
                        />
                      </div>
                    </div>
                  </div>

                  {/* Layout & Theme Mode */}
                  <div className="grid grid-cols-2 gap-2.5">
                    <div>
                      <label className="mb-1 block text-[11px] font-semibold text-[#34402D]">
                        Layout da Página
                      </label>
                      <CustomSelect
                        value={style.layout}
                        options={[
                          { value: 'card', label: 'Cartão Centralizado' },
                          { value: 'wide', label: 'Amplo (2 colunas)' },
                          { value: 'split', label: 'Banner Lateral (Split)' },
                        ]}
                        onChange={(val) => updateStyle({ layout: val as FormStyleConfig['layout'] })}
                      />
                    </div>

                    <div>
                      <label className="mb-1 block text-[11px] font-semibold text-[#34402D]">
                        Tema de Cores
                      </label>
                      <CustomSelect
                        value={style.themeMode}
                        options={[
                          { value: 'inherit', label: 'Herdar do Sistema' },
                          { value: 'light', label: 'Claro' },
                          { value: 'dark', label: 'Escuro' },
                          { value: 'custom', label: 'Cores Personalizadas' },
                        ]}
                        onChange={(val) =>
                          updateStyle({ themeMode: val as FormStyleConfig['themeMode'] })
                        }
                      />
                    </div>
                  </div>

                  {/* Color Pickers */}
                  <div className="space-y-2">
                    <div className="text-[11px] font-semibold text-[#34402D]">Paleta de Cores</div>
                    <div className="grid grid-cols-2 gap-2">
                      <label className="flex items-center justify-between rounded-lg border border-[#E2E7CE] bg-[#F7F9F1] px-2.5 py-1.5 text-[11px] cursor-pointer">
                        <span>Cor Principal</span>
                        <input
                          type="color"
                          value={style.accentColor}
                          onChange={(e) => updateStyle({ accentColor: e.target.value })}
                          className="h-6 w-8 cursor-pointer bg-transparent border-0"
                        />
                      </label>
                      <label className="flex items-center justify-between rounded-lg border border-[#E2E7CE] bg-[#F7F9F1] px-2.5 py-1.5 text-[11px] cursor-pointer">
                        <span>Texto do Botão</span>
                        <input
                          type="color"
                          value={style.buttonTextColor}
                          onChange={(e) => updateStyle({ buttonTextColor: e.target.value })}
                          className="h-6 w-8 cursor-pointer bg-transparent border-0"
                        />
                      </label>
                      {style.themeMode === 'custom' && (
                        <>
                          <label className="flex items-center justify-between rounded-lg border border-[#E2E7CE] bg-[#F7F9F1] px-2.5 py-1.5 text-[11px] cursor-pointer">
                            <span>Fundo da Página</span>
                            <input
                              type="color"
                              value={style.pageBg}
                              onChange={(e) => updateStyle({ pageBg: e.target.value })}
                              className="h-6 w-8 cursor-pointer bg-transparent border-0"
                            />
                          </label>
                          <label className="flex items-center justify-between rounded-lg border border-[#E2E7CE] bg-[#F7F9F1] px-2.5 py-1.5 text-[11px] cursor-pointer">
                            <span>Fundo do Cartão</span>
                            <input
                              type="color"
                              value={style.cardBg}
                              onChange={(e) => updateStyle({ cardBg: e.target.value })}
                              className="h-6 w-8 cursor-pointer bg-transparent border-0"
                            />
                          </label>
                          <label className="flex items-center justify-between rounded-lg border border-[#E2E7CE] bg-[#F7F9F1] px-2.5 py-1.5 text-[11px] cursor-pointer">
                            <span>Cor do Texto</span>
                            <input
                              type="color"
                              value={style.textColor}
                              onChange={(e) => updateStyle({ textColor: e.target.value })}
                              className="h-6 w-8 cursor-pointer bg-transparent border-0"
                            />
                          </label>
                        </>
                      )}
                    </div>
                  </div>

                  {/* Typography, Radius, Alignment */}
                  <div className="grid grid-cols-3 gap-2">
                    <div>
                      <label className="mb-1 block text-[11px] font-semibold text-[#34402D]">Fonte</label>
                      <CustomSelect
                        value={style.fontFamily}
                        options={[
                          { value: 'inter', label: 'Moderna' },
                          { value: 'serif', label: 'Clássica' },
                          { value: 'mono', label: 'Técnica' },
                        ]}
                        onChange={(val) =>
                          updateStyle({ fontFamily: val as FormStyleConfig['fontFamily'] })
                        }
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-[11px] font-semibold text-[#34402D]">Bordas</label>
                      <CustomSelect
                        value={style.radius}
                        options={[
                          { value: 'sm', label: 'Retas' },
                          { value: 'md', label: 'Suaves' },
                          { value: 'lg', label: 'Redondas' },
                        ]}
                        onChange={(val) => updateStyle({ radius: val as FormStyleConfig['radius'] })}
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-[11px] font-semibold text-[#34402D]">Título</label>
                      <CustomSelect
                        value={style.headerAlign}
                        options={[
                          { value: 'left', label: 'Esquerda' },
                          { value: 'center', label: 'Centro' },
                        ]}
                        onChange={(val) =>
                          updateStyle({ headerAlign: val as FormStyleConfig['headerAlign'] })
                        }
                      />
                    </div>
                  </div>

                  {/* Logo & Cover Image Uploads */}
                  <div className="grid grid-cols-2 gap-2.5">
                    <div className="space-y-1">
                      <div className="flex items-center justify-between text-[11px] font-semibold text-[#34402D]">
                        <span>Logo do Formulário</span>
                        {style.formLogo && (
                          <button
                            type="button"
                            onClick={() => updateStyle({ formLogo: '' })}
                            className="text-[#991B1B]"
                          >
                            <X className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                      <button
                        type="button"
                        onClick={() => logoInputRef.current?.click()}
                        className="flex h-10 w-full items-center justify-center gap-1.5 rounded-lg border border-[#BEC383] bg-[#F7F9F1] text-[11px] font-medium text-[#34402D] hover:border-[#4EA427]"
                      >
                        <Upload className="w-3.5 h-3.5" />
                        {style.formLogo ? 'Trocar logo' : 'Enviar logo'}
                      </button>
                      <input
                        ref={logoInputRef}
                        type="file"
                        accept="image/svg+xml,image/png,image/jpeg,image/webp"
                        onChange={handleImageUpload('formLogo')}
                        className="hidden"
                      />
                    </div>

                    <div className="space-y-1">
                      <div className="flex items-center justify-between text-[11px] font-semibold text-[#34402D]">
                        <span>Imagem de Capa</span>
                        {style.coverImage && (
                          <button
                            type="button"
                            onClick={() => updateStyle({ coverImage: '' })}
                            className="text-[#991B1B]"
                          >
                            <X className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                      <button
                        type="button"
                        onClick={() => coverInputRef.current?.click()}
                        className="flex h-10 w-full items-center justify-center gap-1.5 rounded-lg border border-[#BEC383] bg-[#F7F9F1] text-[11px] font-medium text-[#34402D] hover:border-[#4EA427]"
                      >
                        <Upload className="w-3.5 h-3.5" />
                        {style.coverImage ? 'Trocar capa' : 'Enviar capa'}
                      </button>
                      <input
                        ref={coverInputRef}
                        type="file"
                        accept="image/png,image/jpeg,image/webp"
                        onChange={handleImageUpload('coverImage')}
                        className="hidden"
                      />
                    </div>
                  </div>

                  {/* Footer & Confirmation */}
                  <div className="space-y-2">
                    <div>
                      <label className="mb-1 block text-[11px] font-semibold text-[#34402D]">
                        Texto de Rodapé (opcional)
                      </label>
                      <input
                        type="text"
                        value={style.footerText}
                        onChange={(e) => updateStyle({ footerText: e.target.value })}
                        placeholder="Ex: Central de TI · Atendimento 08h às 18h"
                        className="w-full rounded-lg border border-[#BEC383] bg-white px-2.5 py-1.5 text-xs text-[#1F291A] focus:border-[#4EA427] focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-[11px] font-semibold text-[#34402D]">
                        Mensagem de Confirmação após Envio
                      </label>
                      <input
                        type="text"
                        value={successMessage}
                        onChange={(e) => setSuccessMessage(e.target.value)}
                        className="w-full rounded-lg border border-[#BEC383] bg-white px-2.5 py-1.5 text-xs text-[#1F291A] focus:border-[#4EA427] focus:outline-none"
                      />
                    </div>
                    <label className="flex items-center gap-2 text-xs text-[#34402D] cursor-pointer">
                      <input
                        type="checkbox"
                        checked={style.showStatusBadge}
                        onChange={(e) => updateStyle({ showStatusBadge: e.target.checked })}
                        className="h-3.5 w-3.5 accent-[#348315]"
                      />
                      Exibir selo de status (Ativo / Modo Teste)
                    </label>
                  </div>
                </>
              )}

              {tab === 'fields' && (
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-[#34402D]">
                      Campos do Formulário
                    </span>
                    <button
                      type="button"
                      onClick={addField}
                      className="inline-flex items-center gap-1 rounded-lg bg-[#4EA427] px-2.5 py-1.5 text-[11px] font-semibold text-white hover:bg-[#348315]"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      Adicionar Campo
                    </button>
                  </div>

                  {fields.map((f, idx) => (
                    <div
                      key={idx}
                      className="rounded-xl border border-[#BEC383] bg-[#F7F9F1] p-3 space-y-2.5"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-bold text-[#1F291A]">
                          #{idx + 1} · {f.label || f.name}
                        </span>
                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => moveField(idx, -1)}
                            disabled={idx === 0}
                            className="rounded p-1 text-[#56634E] hover:bg-white disabled:opacity-30"
                          >
                            <ArrowUp className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => moveField(idx, 1)}
                            disabled={idx === fields.length - 1}
                            className="rounded p-1 text-[#56634E] hover:bg-white disabled:opacity-30"
                          >
                            <ArrowDown className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => removeField(idx)}
                            className="rounded p-1 text-[#991B1B] hover:bg-[#FEE2E2]"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>

                      <div className="grid grid-cols-2 gap-2">
                        <input
                          type="text"
                          value={f.label}
                          placeholder="Rótulo visível"
                          onChange={(e) => updateField(idx, { label: e.target.value })}
                          className="rounded-lg border border-[#BEC383] bg-white px-2 py-1.5 text-xs text-[#1F291A] focus:border-[#4EA427] focus:outline-none"
                        />
                        <input
                          type="text"
                          value={f.name}
                          placeholder="chave_json"
                          onChange={(e) => updateField(idx, { name: e.target.value })}
                          className="rounded-lg border border-[#BEC383] bg-white px-2 py-1.5 text-xs font-mono text-[#1F291A] focus:border-[#4EA427] focus:outline-none"
                        />
                      </div>

                      <div className="grid grid-cols-2 gap-2">
                        <CustomSelect
                          value={f.type}
                          options={[
                            { value: 'text', label: 'Texto curto' },
                            { value: 'email', label: 'E-mail' },
                            { value: 'tel', label: 'Telefone' },
                            { value: 'number', label: 'Número' },
                            { value: 'date', label: 'Data' },
                            { value: 'select', label: 'Lista suspensa' },
                            { value: 'textarea', label: 'Texto longo' },
                            { value: 'checkbox', label: 'Caixa de seleção' },
                          ]}
                          onChange={(val) =>
                            updateField(idx, {
                              type: val as FormFieldSchema['type'],
                              ...(val === 'select' && !f.options ? { options: ['Opção 1', 'Opção 2'] } : {}),
                            })
                          }
                        />
                        <CustomSelect
                          value={f.width || 'full'}
                          options={[
                            { value: 'full', label: 'Largura 100%' },
                            { value: 'half', label: 'Largura 50% (lado a lado)' },
                          ]}
                          onChange={(val) =>
                            updateField(idx, { width: val as 'full' | 'half' })
                          }
                        />
                      </div>

                      <div className="flex items-center gap-2">
                        <input
                          type="text"
                          value={f.placeholder || ''}
                          placeholder="Placeholder (dica dentro do campo)"
                          onChange={(e) => updateField(idx, { placeholder: e.target.value })}
                          className="flex-1 rounded-lg border border-[#BEC383] bg-white px-2 py-1 text-xs text-[#1F291A] focus:border-[#4EA427] focus:outline-none"
                        />
                        <label className="inline-flex items-center gap-1.5 text-[11px] font-medium text-[#34402D] shrink-0">
                          <input
                            type="checkbox"
                            checked={Boolean(f.required)}
                            onChange={(e) => updateField(idx, { required: e.target.checked })}
                            className="h-3.5 w-3.5 accent-[#348315]"
                          />
                          Obrigatório
                        </label>
                      </div>

                      {f.type === 'select' && (
                        <div>
                          <label className="mb-1 block text-[10px] font-semibold text-[#56634E]">
                            Opções (separadas por vírgula)
                          </label>
                          <input
                            type="text"
                            value={(f.options || []).join(', ')}
                            onChange={(e) =>
                              updateField(idx, {
                                options: e.target.value
                                  .split(',')
                                  .map((s) => s.trim())
                                  .filter(Boolean),
                              })
                            }
                            className="w-full rounded-lg border border-[#BEC383] bg-white px-2 py-1 text-xs text-[#1F291A] focus:border-[#4EA427] focus:outline-none"
                          />
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )}

              {tab === 'css' && (
                <div className="space-y-2.5">
                  <div className="text-xs font-semibold text-[#1F291A]">
                    CSS Personalizado Avançado
                  </div>
                  <p className="text-[11px] text-[#56634E] leading-relaxed">
                    Escreva regras CSS extras aplicadas diretamente na página publicada do formulário (seletores disponíveis: <code>body</code>, <code>.card</code>, <code>.body</code>, <code>h1</code>, <code>input</code>, <code>button</code>).
                  </p>
                  <textarea
                    rows={14}
                    spellCheck={false}
                    value={style.customCss}
                    onChange={(e) => updateStyle({ customCss: e.target.value })}
                    placeholder={`.card {\n  box-shadow: 0 20px 50px rgba(0,0,0,0.12);\n}\nbutton {\n  letter-spacing: 0.03em;\n}`}
                    className="w-full rounded-xl border border-[#BEC383] bg-[#F7F9F1] p-3 font-mono text-[11px] leading-relaxed text-[#1F291A] focus:border-[#4EA427] focus:bg-white focus:outline-none"
                  />
                </div>
              )}
            </div>
          </div>

          {/* RIGHT: Live Real-Time Preview */}
          <div className="flex flex-col overflow-hidden lg:col-span-7 bg-[#E2E7CE]/35">
            <div className="flex items-center justify-between border-b border-[#E2E7CE] bg-white px-4 py-2">
              <span className="text-[11px] font-bold uppercase tracking-wider text-[#56634E]">
                Prévia ao Vivo (/form/{slug || 'abrir-incidente'})
              </span>
              <div className="inline-flex rounded-lg border border-[#BEC383] bg-[#F7F9F1] p-0.5">
                <button
                  type="button"
                  onClick={() => setPreviewDevice('desktop')}
                  className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-[11px] font-semibold ${
                    previewDevice === 'desktop'
                      ? 'bg-[#348315] text-white'
                      : 'text-[#56634E]'
                  }`}
                >
                  <Monitor className="w-3.5 h-3.5" />
                  Desktop
                </button>
                <button
                  type="button"
                  onClick={() => setPreviewDevice('mobile')}
                  className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-[11px] font-semibold ${
                    previewDevice === 'mobile'
                      ? 'bg-[#348315] text-white'
                      : 'text-[#56634E]'
                  }`}
                >
                  <Smartphone className="w-3.5 h-3.5" />
                  Mobile
                </button>
              </div>
            </div>

            <div
              style={{ backgroundColor: pvPageBg, fontFamily: pvFont }}
              className="flex flex-1 items-start justify-center overflow-y-auto p-6"
            >
              <div
                style={{
                  backgroundColor: pvCardBg,
                  color: pvText,
                  borderColor: pvBorder,
                  borderRadius: pvRadiusCard,
                  maxWidth:
                    previewDevice === 'mobile'
                      ? 360
                      : style.layout === 'wide'
                      ? 660
                      : isSplit
                      ? 720
                      : 490,
                  display: isSplit ? 'grid' : 'block',
                  gridTemplateColumns: isSplit ? '210px 1fr' : undefined,
                }}
                className="w-full border overflow-hidden shadow-lg"
              >
                {isSplit ? (
                  <div
                    style={{
                      backgroundColor: style.accentColor,
                      color: style.buttonTextColor,
                      backgroundImage: style.coverImage
                        ? `linear-gradient(rgba(0,0,0,0.45), rgba(0,0,0,0.55)), url('${style.coverImage}')`
                        : undefined,
                      backgroundSize: 'cover',
                      backgroundPosition: 'center',
                    }}
                    className="flex flex-col justify-between p-5"
                  >
                    <div>
                      {style.formLogo && (
                        <img
                          src={style.formLogo}
                          alt="Logo"
                          className="mb-3 max-h-8 max-w-[130px] object-contain"
                        />
                      )}
                      <div className="text-base font-bold text-white leading-snug">{formTitle}</div>
                      <p className="mt-1.5 text-[11px] text-white/85 leading-relaxed">
                        {formDescription}
                      </p>
                    </div>
                    {style.footerText && (
                      <div className="mt-6 text-[10px] text-white/80">{style.footerText}</div>
                    )}
                  </div>
                ) : style.coverImage ? (
                  <div
                    style={{
                      height: 110,
                      backgroundImage: `url('${style.coverImage}')`,
                      backgroundSize: 'cover',
                      backgroundPosition: 'center',
                    }}
                  />
                ) : (
                  <div style={{ height: 6, backgroundColor: style.accentColor }} />
                )}

                <div className="p-6">
                  {!isSplit && (
                    <div
                      style={{ textAlign: style.headerAlign }}
                      className="mb-5 space-y-1.5"
                    >
                      <div
                        className={`flex items-center gap-2 ${
                          style.headerAlign === 'center' ? 'justify-center' : 'justify-between'
                        }`}
                      >
                        {style.formLogo ? (
                          <img
                            src={style.formLogo}
                            alt="Logo"
                            className="max-h-8 max-w-[140px] object-contain"
                          />
                        ) : (
                          <span
                            style={{ color: style.accentColor }}
                            className="text-sm font-extrabold"
                          >
                            autoTI
                          </span>
                        )}
                        {style.showStatusBadge && (
                          <span
                            style={{ borderColor: pvBorder }}
                            className="rounded-full border px-2 py-0.5 text-[10px] opacity-75"
                          >
                            Ativo
                          </span>
                        )}
                      </div>
                      <div className="text-lg font-bold leading-snug">{formTitle}</div>
                      {formDescription && (
                        <p className="text-xs opacity-75 leading-relaxed">{formDescription}</p>
                      )}
                    </div>
                  )}

                  <div
                    className={`grid gap-3 ${
                      previewDevice === 'mobile' ? 'grid-cols-1' : 'grid-cols-2'
                    }`}
                  >
                    {fields.map((f, i) => (
                      <div
                        key={i}
                        className={
                          previewDevice === 'mobile' || f.width !== 'half'
                            ? 'col-span-full'
                            : 'col-span-1'
                        }
                      >
                        {f.type === 'checkbox' ? (
                          <div
                            style={{ borderColor: pvBorder, borderRadius: pvRadiusInput }}
                            className="flex items-center gap-2 border px-3 py-2 text-xs"
                          >
                            <input type="checkbox" readOnly className="h-3.5 w-3.5" />
                            <span>
                              {f.label}
                              {f.required ? ' *' : ''}
                            </span>
                          </div>
                        ) : (
                          <>
                            <div className="mb-1 text-[11px] font-semibold">
                              {f.label}
                              {f.required ? ' *' : ''}
                            </div>
                            {f.type === 'textarea' ? (
                              <div
                                style={{ borderColor: pvBorder, borderRadius: pvRadiusInput }}
                                className="h-16 w-full border px-2.5 py-2 text-xs opacity-60"
                              >
                                {f.placeholder || ''}
                              </div>
                            ) : f.type === 'select' ? (
                              <div
                                style={{ borderColor: pvBorder, borderRadius: pvRadiusInput }}
                                className="flex items-center justify-between border px-2.5 py-2 text-xs opacity-80"
                              >
                                <span>{f.options?.[0] || 'Selecione...'}</span>
                                <span>▾</span>
                              </div>
                            ) : (
                              <div
                                style={{ borderColor: pvBorder, borderRadius: pvRadiusInput }}
                                className="w-full border px-2.5 py-2 text-xs opacity-60"
                              >
                                {f.placeholder || `Campo (${f.type})`}
                              </div>
                            )}
                          </>
                        )}
                      </div>
                    ))}
                  </div>

                  <div
                    style={{
                      backgroundColor: style.accentColor,
                      color: style.buttonTextColor,
                      borderRadius: pvRadiusInput,
                    }}
                    className="mt-5 w-full py-2.5 text-center text-xs font-bold"
                  >
                    {style.submitLabel || 'Enviar Solicitação'}
                  </div>

                  {!isSplit && style.footerText && (
                    <div className="mt-3 text-center text-[10px] opacity-70">{style.footerText}</div>
                  )}
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
