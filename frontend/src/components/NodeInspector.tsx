import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Braces,
  Check,
  ChevronDown,
  ChevronUp,
  Copy,
  ExternalLink,
  GripVertical,
  HelpCircle,
  Loader2,
  Maximize2,
  Minimize2,
  Palette,
  Pin,
  PinOff,
  Play,
  ShieldAlert,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import { NodeIcon } from './icons';
import { CustomSelect } from './CustomSelect';
import { FormStudioModal } from './FormStudioModal';
import type {
  CredentialRecord,
  ExecutionStep,
  NodeCatalogItem,
  NodeCategory,
  OpsFlowNode,
} from '../types';

export interface VariableSuggestion {
  label: string;
  expr: string;
  preview?: string;
}

interface NodeInspectorProps {
  node: OpsFlowNode;
  catalog?: NodeCatalogItem;
  category?: NodeCategory;
  credentials: CredentialRecord[];
  baseUrl?: string;
  step?: ExecutionStep | null;
  testingNode?: boolean;
  variableSuggestions: VariableSuggestion[];
  onUpdateNode: (
    id: string,
    patch: {
      label?: string;
      config?: Record<string, unknown>;
      pinEnabled?: boolean;
      pinnedOutput?: unknown;
      retryOnFail?: boolean;
      maxRetries?: number;
      continueOnFail?: boolean;
      timeoutMs?: number;
    }
  ) => void;
  onTestNode: (id: string) => Promise<void>;
  onDeleteNode: (id: string) => void;
  onClose: () => void;
}

const WIDTH_STORAGE_KEY = 'autoti.inspectorWidth';
const DEFAULT_WIDTH = 480;
const EXPANDED_WIDTH = 680;
const MIN_WIDTH = 380;
const MAX_WIDTH = 780;

function readInitialWidth(): number {
  try {
    const saved = Number(localStorage.getItem(WIDTH_STORAGE_KEY));
    if (saved >= MIN_WIDTH && saved <= MAX_WIDTH) return saved;
  } catch {
    // ignore
  }
  return DEFAULT_WIDTH;
}

export function NodeInspector({
  node,
  catalog,
  category,
  credentials,
  baseUrl,
  step,
  testingNode = false,
  variableSuggestions,
  onUpdateNode,
  onTestNode,
  onDeleteNode,
  onClose,
}: NodeInspectorProps) {
  const [tab, setTab] = useState<'config' | 'io'>('config');
  const [copiedUrl, setCopiedUrl] = useState(false);
  const [copiedJson, setCopiedJson] = useState<'output' | 'input' | null>(null);
  const [copiedExpr, setCopiedExpr] = useState<string | null>(null);
  const [focusedField, setFocusedField] = useState<string | null>(null);
  const [showVars, setShowVars] = useState(false);
  const [showAdvanced, setShowAdvanced] = useState(false);
  const [showFormStudio, setShowFormStudio] = useState(false);
  const [panelWidth, setPanelWidth] = useState<number>(readInitialWidth);
  const [isResizing, setIsResizing] = useState(false);
  const [isDesktop, setIsDesktop] = useState<boolean>(() =>
    typeof window !== 'undefined' ? window.innerWidth >= 1024 : true
  );
  const dragStartRef = useRef<{ startX: number; startWidth: number } | null>(null);

  const [pinDraft, setPinDraft] = useState<string>(() =>
    node.data.pinnedOutput !== undefined ? JSON.stringify(node.data.pinnedOutput, null, 2) : ''
  );
  const [pinError, setPinError] = useState<string | null>(null);

  useEffect(() => {
    setPinDraft(
      node.data.pinnedOutput !== undefined ? JSON.stringify(node.data.pinnedOutput, null, 2) : ''
    );
    setPinError(null);
  }, [node.id, node.data.pinnedOutput]);

  useEffect(() => {
    const onResize = () => setIsDesktop(window.innerWidth >= 1024);
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  useEffect(() => {
    if (!isResizing) return;

    const onPointerMove = (e: MouseEvent) => {
      if (!dragStartRef.current) return;
      const delta = dragStartRef.current.startX - e.clientX;
      const maxAllowed = Math.min(MAX_WIDTH, Math.floor(window.innerWidth * 0.72));
      const next = Math.max(MIN_WIDTH, Math.min(maxAllowed, dragStartRef.current.startWidth + delta));
      setPanelWidth(next);
    };

    const onPointerUp = () => {
      setIsResizing(false);
      dragStartRef.current = null;
      document.body.style.cursor = '';
      document.body.style.userSelect = '';
    };

    document.body.style.cursor = 'col-resize';
    document.body.style.userSelect = 'none';
    window.addEventListener('mousemove', onPointerMove);
    window.addEventListener('mouseup', onPointerUp);
    return () => {
      window.removeEventListener('mousemove', onPointerMove);
      window.removeEventListener('mouseup', onPointerUp);
      document.body.style.cursor = '';
      document.body.style.userSelect = '';
    };
  }, [isResizing]);

  useEffect(() => {
    try {
      localStorage.setItem(WIDTH_STORAGE_KEY, String(panelWidth));
    } catch {
      // ignore
    }
  }, [panelWidth]);

  const startResize = (e: React.MouseEvent) => {
    e.preventDefault();
    dragStartRef.current = { startX: e.clientX, startWidth: panelWidth };
    setIsResizing(true);
  };

  const toggleExpandWidth = () => {
    const maxAllowed = Math.min(EXPANDED_WIDTH, Math.floor(window.innerWidth * 0.68));
    setPanelWidth((w) => (w >= maxAllowed - 40 ? DEFAULT_WIDTH : maxAllowed));
  };

  const config = node.data.config || {};
  const cleanBase = (baseUrl || window.location.origin).replace(/\/+$/, '');
  const isTrigger = Boolean(catalog?.isTrigger);
  const retryOnFail = Boolean(node.data.retryOnFail);
  const maxRetries = Number(node.data.maxRetries ?? 2);
  const continueOnFail = Boolean(node.data.continueOnFail);
  const timeoutMs = node.data.timeoutMs !== undefined ? Number(node.data.timeoutMs) : '';

  const setField = (name: string, value: unknown) => {
    onUpdateNode(node.id, { config: { ...config, [name]: value } });
  };

  const webhookUrl =
    node.data.nodeType === 'webhook_trigger'
      ? `${cleanBase}/webhook/${String(config.path || 'default').replace(/^\/+/, '')}`
      : null;

  const formUrl =
    node.data.nodeType === 'form_trigger'
      ? `${cleanBase}/form/${String(config.slug || 'abrir-incidente').replace(/^\/+/, '')}`
      : null;

  const copyLink = (url: string) => {
    navigator.clipboard.writeText(url);
    setCopiedUrl(true);
    setTimeout(() => setCopiedUrl(false), 1800);
  };

  const copyJsonBlock = (kind: 'output' | 'input', data: unknown) => {
    navigator.clipboard.writeText(JSON.stringify(data ?? {}, null, 2));
    setCopiedJson(kind);
    setTimeout(() => setCopiedJson((prev) => (prev === kind ? null : prev)), 1500);
  };

  const insertVariable = (expr: string) => {
    if (focusedField && catalog?.fields.some((f) => f.name === focusedField)) {
      const currentVal = String(config[focusedField] ?? '');
      setField(focusedField, currentVal ? `${currentVal}${expr}` : expr);
    } else {
      navigator.clipboard.writeText(expr);
    }
    setCopiedExpr(expr);
    setTimeout(() => setCopiedExpr((prev) => (prev === expr ? null : prev)), 1400);
  };

  const allSuggestions = useMemo<VariableSuggestion[]>(() => {
    const builtins: VariableSuggestion[] = [
      { label: '$now (Data/Hora atual)', expr: '{{ $now }}' },
      { label: '$today (Data de hoje)', expr: '{{ $today }}' },
      { label: '$input (Dados do bloco anterior)', expr: '{{ JSON.stringify($input) }}' },
    ];
    return [...variableSuggestions, ...builtins];
  }, [variableSuggestions]);

  const focusedFieldLabel = useMemo(() => {
    if (!focusedField) return null;
    return catalog?.fields.find((f) => f.name === focusedField)?.label || focusedField;
  }, [catalog?.fields, focusedField]);

  const handlePinCurrentOutput = () => {
    const dataToPin = step?.output ?? {};
    setPinDraft(JSON.stringify(dataToPin, null, 2));
    setPinError(null);
    onUpdateNode(node.id, { pinEnabled: true, pinnedOutput: dataToPin });
  };

  const handleSavePinDraft = () => {
    try {
      const parsed = JSON.parse(pinDraft || '{}');
      setPinError(null);
      onUpdateNode(node.id, { pinEnabled: true, pinnedOutput: parsed });
    } catch (err) {
      setPinError(`JSON inválido: ${(err as Error).message}`);
    }
  };

  const handleUnpin = () => {
    setPinError(null);
    onUpdateNode(node.id, { pinEnabled: false });
  };

  const isExpanded = panelWidth >= EXPANDED_WIDTH - 60;

  return (
    <aside
      style={isDesktop ? { width: `${panelWidth}px` } : undefined}
      className="fixed inset-y-14 right-0 z-30 flex h-[calc(100vh-3.5rem)] w-[480px] max-w-[96vw] shrink-0 flex-col border-l border-[#BEC383] bg-white shadow-xl lg:static lg:z-auto lg:h-full lg:max-w-[72vw] lg:shadow-none relative"
    >
      {/* Interactive Drag-to-Resize Handle (Desktop) */}
      <div
        role="separator"
        aria-orientation="vertical"
        aria-label="Redimensionar painel de edição"
        title="Arraste para aumentar ou diminuir a largura do painel"
        onMouseDown={startResize}
        className={`hidden lg:flex absolute inset-y-0 -left-1.5 z-20 w-3 cursor-col-resize items-center justify-center group ${
          isResizing ? 'bg-[#4EA427]/20' : 'hover:bg-[#4EA427]/15'
        }`}
      >
        <div
          className={`flex h-10 w-3 items-center justify-center rounded-full border transition-opacity ${
            isResizing
              ? 'border-[#348315] bg-[#D8E987] text-[#348315] opacity-100'
              : 'border-[#BEC383] bg-white text-[#56634E] opacity-0 group-hover:opacity-100'
          }`}
        >
          <GripVertical className="h-3 w-3" />
        </div>
      </div>

      {/* Header */}
      <div className="flex items-center justify-between border-b border-[#E2E7CE] px-4 py-3 gap-2">
        <div className="flex items-center gap-3 min-w-0">
          <div className="icon-tile flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-[#E2E7CE] bg-white">
            <NodeIcon name={catalog?.icon} className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <div className="truncate text-sm font-bold text-[#1F291A]">
              {catalog?.label || node.data.nodeType}
            </div>
            <div className="truncate text-[11px] text-[#56634E]">
              {isTrigger ? 'Gatilho' : category?.label || 'Ação'}
            </div>
          </div>
        </div>

        <div className="flex items-center gap-1 shrink-0">
          <button
            type="button"
            disabled={testingNode}
            onClick={async () => {
              await onTestNode(node.id);
              setTab('io');
            }}
            title="Testar apenas este bloco agora para ver o resultado"
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#4EA427] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#348315] disabled:opacity-50 transition-colors"
          >
            {testingNode ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <Play className="w-3 h-3 fill-current" />
            )}
            Testar
          </button>
          <button
            type="button"
            onClick={toggleExpandWidth}
            title={isExpanded ? 'Voltar ao tamanho padrão' : 'Expandir área de edição'}
            className="hidden lg:inline-flex rounded-lg p-1.5 text-[#56634E] hover:bg-[#D8E987]/60 hover:text-[#1F291A]"
          >
            {isExpanded ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />}
          </button>
          <button
            type="button"
            onClick={() => onDeleteNode(node.id)}
            title="Remover este bloco do fluxo"
            className="rounded-lg p-1.5 text-[#56634E] hover:bg-[#FEE2E2] hover:text-[#991B1B]"
          >
            <Trash2 className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={onClose}
            title="Fechar painel"
            className="rounded-lg p-1.5 text-[#56634E] hover:bg-[#D8E987]/60 hover:text-[#1F291A]"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex items-center justify-between border-b border-[#E2E7CE] px-4 pt-2.5 bg-[#F7F9F1]">
        <div className="flex gap-5">
          <button
            type="button"
            onClick={() => setTab('config')}
            className={`pb-2.5 text-xs font-semibold border-b-2 transition ${
              tab === 'config'
                ? 'border-[#348315] text-[#348315]'
                : 'border-transparent text-[#56634E] hover:text-[#1F291A]'
            }`}
          >
            Configuração
          </button>
          <button
            type="button"
            onClick={() => setTab('io')}
            className={`pb-2.5 text-xs font-semibold border-b-2 transition flex items-center gap-1.5 ${
              tab === 'io'
                ? 'border-[#348315] text-[#348315]'
                : 'border-transparent text-[#56634E] hover:text-[#1F291A]'
            }`}
          >
            Resultado & Pin
            {step && (
              <span
                className={`h-2 w-2 rounded-full ${
                  step.status === 'success' ? 'bg-[#4EA427]' : 'bg-[#B91C1C]'
                }`}
              />
            )}
          </button>
        </div>

        {tab === 'config' && (
          <button
            type="button"
            onClick={() => setShowVars((v) => !v)}
            title="Abrir variáveis dinâmicas dos blocos anteriores"
            className={`mb-2 inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-[11px] font-semibold transition-colors ${
              showVars
                ? 'border-[#348315] bg-[#D8E987] text-[#348315]'
                : 'border-[#BEC383] bg-white text-[#34402D] hover:border-[#4EA427]'
            }`}
          >
            <Braces className="w-3.5 h-3.5" />
            Inserir Variáveis ({allSuggestions.length})
          </button>
        )}
      </div>

      {/* Body */}
      <div className="flex-1 overflow-y-auto px-4 py-4 space-y-5">
        {tab === 'config' ? (
          <>
            {catalog?.description && (
              <p className="text-xs leading-relaxed text-[#56634E]">
                {catalog.description}
              </p>
            )}

            {/* Visual Variable Picker Drawer */}
            {showVars && (
              <div className="rounded-xl border border-[#4EA427] bg-[#F7F9F1] p-3.5 space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 text-xs font-bold text-[#348315]">
                    <Sparkles className="w-3.5 h-3.5" />
                    Dados disponíveis para reutilizar
                  </span>
                  <span className="text-[11px] font-medium text-[#56634E]">
                    {focusedFieldLabel ? `Inserindo em: ${focusedFieldLabel}` : 'Clique em um campo ou copie'}
                  </span>
                </div>
                <p className="text-[11px] leading-relaxed text-[#4A5544]">
                  Clique dentro de qualquer campo de texto abaixo e depois clique em uma variável para preenchê-lo automaticamente com dados reais da execução.
                </p>
                <div className="flex max-h-44 flex-wrap gap-1.5 overflow-y-auto pt-0.5">
                  {allSuggestions.map((s) => (
                    <button
                      key={s.expr}
                      type="button"
                      onClick={() => insertVariable(s.expr)}
                      title={s.preview ? `${s.expr} = ${s.preview}` : s.expr}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-[#BEC383] bg-white px-2.5 py-1 text-[11px] font-mono text-[#1F291A] hover:border-[#4EA427] hover:bg-[#D8E987]/50"
                    >
                      <span>{s.label}</span>
                      {copiedExpr === s.expr && <Check className="w-3 h-3 text-[#348315]" />}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* Node Display Name */}
            <div>
              <label className="mb-1.5 block text-xs font-semibold text-[#1F291A]">
                Nome do bloco
              </label>
              <input
                type="text"
                value={node.data.label}
                onChange={(e) => onUpdateNode(node.id, { label: e.target.value })}
                placeholder="Ex.: Verificar Servidor ERP"
                className="w-full rounded-lg border border-[#BEC383] bg-white px-3 py-2 text-xs text-[#1F291A] focus:border-[#4EA427] focus:outline-none"
              />
            </div>

            {webhookUrl && (
              <div className="rounded-xl border border-[#4EA427] bg-[#D8E987]/40 p-3.5 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-[#348315]">
                    Endereço do Webhook (URL de disparo)
                  </span>
                  <button
                    type="button"
                    onClick={() => copyLink(webhookUrl)}
                    className="inline-flex items-center gap-1 rounded-md bg-[#348315] px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-[#4EA427]"
                  >
                    {copiedUrl ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                    {copiedUrl ? 'Copiado!' : 'Copiar URL'}
                  </button>
                </div>
                <div className="break-all rounded-lg border border-[#BEC383] bg-white p-2 font-mono text-xs text-[#1F291A]">
                  {webhookUrl}
                </div>
                <div className="text-[11px] text-[#34402D] leading-relaxed">
                  Envie uma requisição HTTP para esta URL para disparar o fluxo. Salve e ative o fluxo no topo (ou adicione <code>?test=1</code> durante testes).
                </div>
              </div>
            )}

            {formUrl && (
              <div className="rounded-xl border border-[#4EA427] bg-[#D8E987]/40 p-3.5 space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-bold text-[#348315]">
                    Link do Formulário Web Interno
                  </span>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => copyLink(formUrl)}
                      className="inline-flex items-center gap-1 rounded-md bg-[#348315] px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-[#4EA427]"
                    >
                      {copiedUrl ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                      {copiedUrl ? 'Copiado' : 'Copiar'}
                    </button>
                    <a
                      href={formUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1 rounded-md border border-[#348315] bg-white px-2.5 py-1 text-[11px] font-semibold text-[#348315] hover:bg-[#F7F9F1]"
                    >
                      <ExternalLink className="w-3 h-3" />
                      Abrir
                    </a>
                  </div>
                </div>
                <div className="break-all rounded-lg border border-[#BEC383] bg-white p-2 font-mono text-xs text-[#1F291A]">
                  {formUrl}
                </div>
                <div className="text-[11px] text-[#34402D]">
                  Salve o fluxo primeiro para publicar o formulário neste endereço.
                </div>
                <button
                  type="button"
                  onClick={() => setShowFormStudio(true)}
                  className="inline-flex w-full items-center justify-center gap-1.5 rounded-lg bg-[#4EA427] px-3 py-2 text-xs font-semibold text-white hover:bg-[#348315] transition-colors"
                >
                  <Palette className="w-3.5 h-3.5" />
                  Personalizar Formulário (Cores, Layout e Campos)
                </button>
              </div>
            )}

            {/* Dynamic Node Parameters */}
            {(catalog?.fields || []).length > 0 && (
              <div className="space-y-4 border-t border-[#E2E7CE] pt-4">
                <div className="text-[11px] font-bold uppercase tracking-wider text-[#56634E]">
                  Parâmetros do Bloco
                </div>

                {(catalog?.fields || []).map((field) => {
                  const value = config[field.name];
                  const matchingCreds = credentials.filter(
                    (c) => !field.credentialType || c.type === field.credentialType || c.type === 'generic'
                  );
                  const supportsVars = field.type === 'text' || field.type === 'textarea' || field.type === 'code';

                  return (
                    <div key={field.name}>
                      {field.type !== 'checkbox' && (
                        <div className="mb-1.5 flex items-center justify-between gap-2">
                          <label className="text-xs font-semibold text-[#1F291A]">
                            {field.label}
                          </label>
                          {supportsVars && (
                            <button
                              type="button"
                              onClick={() => {
                                setFocusedField(field.name);
                                setShowVars(true);
                              }}
                              title="Inserir variável dinâmica neste campo"
                              className="inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-[10px] font-semibold text-[#348315] hover:bg-[#D8E987]/50"
                            >
                              <Braces className="w-3 h-3" />
                              Variável
                            </button>
                          )}
                        </div>
                      )}

                      {field.type === 'text' && (
                        <input
                          type="text"
                          value={String(value ?? '')}
                          placeholder={field.placeholder}
                          onFocus={() => setFocusedField(field.name)}
                          onChange={(e) => setField(field.name, e.target.value)}
                          className="w-full rounded-lg border border-[#BEC383] bg-white px-3 py-2 text-xs text-[#1F291A] placeholder:text-[#8E9A86] focus:border-[#4EA427] focus:outline-none"
                        />
                      )}

                      {field.type === 'password' && (
                        <input
                          type="password"
                          value={String(value ?? '')}
                          placeholder={field.placeholder || '••••••••'}
                          onChange={(e) => setField(field.name, e.target.value)}
                          className="w-full rounded-lg border border-[#BEC383] bg-white px-3 py-2 text-xs text-[#1F291A] placeholder:text-[#8E9A86] focus:border-[#4EA427] focus:outline-none"
                        />
                      )}

                      {field.type === 'number' && (
                        <input
                          type="number"
                          value={value === undefined ? '' : Number(value)}
                          placeholder={field.placeholder}
                          onChange={(e) =>
                            setField(field.name, e.target.value === '' ? '' : Number(e.target.value))
                          }
                          className="w-full rounded-lg border border-[#BEC383] bg-white px-3 py-2 text-xs text-[#1F291A] focus:border-[#4EA427] focus:outline-none"
                        />
                      )}

                      {field.type === 'select' && (
                        <CustomSelect
                          value={String(value ?? field.options?.[0] ?? '')}
                          options={(field.options || []).map((opt) => ({
                            value: opt,
                            label: opt,
                          }))}
                          onChange={(val) => setField(field.name, val)}
                        />
                      )}

                      {field.type === 'credential' && (
                        <CustomSelect
                          value={String(value ?? '')}
                          placeholder="Usar campos manuais abaixo"
                          options={[
                            { value: '', label: 'Usar campos manuais abaixo' },
                            ...matchingCreds.map((c) => ({
                              value: c.id,
                              label: `${c.name} (${c.type.toUpperCase()})`,
                            })),
                          ]}
                          onChange={(val) => setField(field.name, val)}
                        />
                      )}

                      {field.type === 'textarea' && (
                        <textarea
                          rows={4}
                          value={String(value ?? '')}
                          placeholder={field.placeholder}
                          onFocus={() => setFocusedField(field.name)}
                          onChange={(e) => setField(field.name, e.target.value)}
                          className="w-full rounded-lg border border-[#BEC383] bg-white p-2.5 text-xs leading-relaxed text-[#1F291A] placeholder:text-[#8E9A86] focus:border-[#4EA427] focus:outline-none"
                        />
                      )}

                      {field.type === 'code' && (
                        <textarea
                          rows={field.language === 'javascript' ? 11 : 6}
                          spellCheck={false}
                          value={String(value ?? '')}
                          placeholder={field.placeholder}
                          onFocus={() => setFocusedField(field.name)}
                          onChange={(e) => setField(field.name, e.target.value)}
                          className="w-full rounded-lg border border-[#BEC383] bg-[#F7F9F1] p-3 font-mono text-xs leading-relaxed text-[#1F291A] placeholder:text-[#8E9A86] focus:border-[#4EA427] focus:bg-white focus:outline-none"
                        />
                      )}

                      {field.type === 'checkbox' && (
                        <label className="flex cursor-pointer items-center gap-2.5 rounded-lg border border-[#E2E7CE] bg-[#F7F9F1] px-3 py-2.5 text-xs font-medium text-[#1F291A]">
                          <input
                            type="checkbox"
                            checked={Boolean(value)}
                            onChange={(e) => setField(field.name, e.target.checked)}
                            className="h-4 w-4 rounded border-[#BEC383] accent-[#348315]"
                          />
                          {field.label}
                        </label>
                      )}

                      {field.help && (
                        <p className="mt-1.5 text-[11px] leading-relaxed text-[#56634E]">
                          {field.help}
                        </p>
                      )}
                    </div>
                  );
                })}
              </div>
            )}

            {/* Collapsible Resilience & Advanced Settings */}
            {!isTrigger && (
              <div className="rounded-xl border border-[#E2E7CE] bg-[#F7F9F1]/60 overflow-hidden">
                <button
                  type="button"
                  onClick={() => setShowAdvanced((v) => !v)}
                  className="flex w-full items-center justify-between px-3.5 py-2.5 text-left text-xs font-semibold text-[#34402D] hover:bg-[#F7F9F1]"
                >
                  <span className="inline-flex items-center gap-2">
                    <ShieldAlert className="w-3.5 h-3.5 text-[#348315]" />
                    Opções Avançadas (Retentativas, Timeout e Erro)
                  </span>
                  {showAdvanced ? (
                    <ChevronUp className="w-4 h-4 text-[#56634E]" />
                  ) : (
                    <ChevronDown className="w-4 h-4 text-[#56634E]" />
                  )}
                </button>

                {showAdvanced && (
                  <div className="space-y-3 border-t border-[#E2E7CE] bg-white p-3.5">
                    <label className="flex cursor-pointer items-start gap-2.5 text-xs text-[#1F291A]">
                      <input
                        type="checkbox"
                        checked={retryOnFail}
                        onChange={(e) => onUpdateNode(node.id, { retryOnFail: e.target.checked })}
                        className="mt-0.5 h-4 w-4 rounded border-[#BEC383] accent-[#348315]"
                      />
                      <div>
                        <div className="font-semibold">Tentar novamente se falhar</div>
                        <div className="text-[11px] text-[#56634E]">
                          Útil para chamadas de rede, SSH ou APIs instáveis.
                        </div>
                      </div>
                    </label>

                    {retryOnFail && (
                      <div className="pl-6">
                        <label className="mb-1 block text-[11px] font-semibold text-[#34402D]">
                          Máximo de retentativas (1 a 5)
                        </label>
                        <input
                          type="number"
                          min={1}
                          max={5}
                          value={maxRetries}
                          onChange={(e) =>
                            onUpdateNode(node.id, {
                              maxRetries: Math.min(5, Math.max(1, Number(e.target.value) || 1)),
                            })
                          }
                          className="w-28 rounded-lg border border-[#BEC383] bg-white px-2.5 py-1.5 text-xs text-[#1F291A] focus:border-[#4EA427] focus:outline-none"
                        />
                      </div>
                    )}

                    <label className="flex cursor-pointer items-start gap-2.5 text-xs text-[#1F291A]">
                      <input
                        type="checkbox"
                        checked={continueOnFail}
                        onChange={(e) => onUpdateNode(node.id, { continueOnFail: e.target.checked })}
                        className="mt-0.5 h-4 w-4 rounded border-[#BEC383] accent-[#348315]"
                      />
                      <div>
                        <div className="font-semibold">Continuar fluxo mesmo com erro</div>
                        <div className="text-[11px] text-[#56634E]">
                          Envia os detalhes do erro para o próximo bloco em vez de interromper o fluxo.
                        </div>
                      </div>
                    </label>

                    <div>
                      <label className="mb-1 block text-[11px] font-semibold text-[#34402D]">
                        Tempo limite deste bloco em ms (opcional)
                      </label>
                      <input
                        type="number"
                        min={1000}
                        max={60000}
                        placeholder="Padrão do sistema (10000ms)"
                        value={timeoutMs}
                        onChange={(e) =>
                          onUpdateNode(node.id, {
                            timeoutMs: e.target.value ? Number(e.target.value) : undefined,
                          })
                        }
                        className="w-full rounded-lg border border-[#BEC383] bg-white px-3 py-1.5 text-xs text-[#1F291A] focus:border-[#4EA427] focus:outline-none"
                      />
                    </div>
                  </div>
                )}
              </div>
            )}
          </>
        ) : (
          <div className="space-y-4">
            {/* Pin Data Section */}
            <div className="rounded-xl border border-[#BEC383] bg-[#F7F9F1] p-3.5 space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5 text-xs font-bold text-[#1F291A]">
                  <Pin className="w-3.5 h-3.5 text-[#B45309]" />
                  Fixar Dados de Teste (Pin Data)
                </div>
                {node.data.pinEnabled ? (
                  <button
                    type="button"
                    onClick={handleUnpin}
                    className="inline-flex items-center gap-1 rounded-lg border border-[#BEC383] bg-white px-2.5 py-1 text-[11px] font-semibold text-[#991B1B] hover:bg-[#FEE2E2]"
                  >
                    <PinOff className="w-3 h-3" />
                    Desafixar
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={handlePinCurrentOutput}
                    className="inline-flex items-center gap-1 rounded-lg bg-[#4EA427] px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-[#348315]"
                  >
                    <Pin className="w-3 h-3" />
                    Fixar Saída Atual
                  </button>
                )}
              </div>

              <p className="text-[11px] leading-relaxed text-[#56634E]">
                Enquanto fixado, este bloco devolve o JSON abaixo instantaneamente sem chamar servidores, SSH ou e-mails reais — ideal para montar e testar fluxos com segurança.
              </p>

              {(node.data.pinEnabled || pinDraft) && (
                <div className="space-y-2">
                  <textarea
                    rows={5}
                    spellCheck={false}
                    value={pinDraft}
                    onChange={(e) => setPinDraft(e.target.value)}
                    placeholder='{ "host": "srv-01", "ok": true }'
                    className="w-full rounded-lg border border-[#BEC383] bg-white p-2.5 font-mono text-xs text-[#1F291A] focus:border-[#4EA427] focus:outline-none"
                  />
                  {pinError && <div className="text-xs text-[#991B1B]">{pinError}</div>}
                  <button
                    type="button"
                    onClick={handleSavePinDraft}
                    className="rounded-lg border border-[#4EA427] bg-[#D8E987] px-3 py-1.5 text-xs font-semibold text-[#348315] hover:opacity-90"
                  >
                    Aplicar JSON Fixado
                  </button>
                </div>
              )}
            </div>

            {/* Latest Execution Result */}
            {step ? (
              <div className="space-y-4">
                <div className="flex items-center justify-between rounded-xl border border-[#E2E7CE] bg-[#F7F9F1] p-3">
                  <span
                    className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                      step.status === 'success'
                        ? 'bg-[#D8E987] text-[#348315]'
                        : 'bg-[#FEE2E2] text-[#991B1B]'
                    }`}
                  >
                    {step.status === 'success' ? 'Executado com sucesso' : 'Erro na execução'}
                  </span>
                  <span className="text-xs font-mono text-[#56634E]">{step.durationMs}ms</span>
                </div>

                {step.error && (
                  <div className="rounded-xl border border-[#FCA5A5] bg-[#FEF2F2] p-3 text-xs text-[#991B1B] font-mono">
                    {step.error}
                  </div>
                )}

                {step.logs.length > 0 && (
                  <div>
                    <div className="mb-1.5 text-xs font-semibold text-[#1F291A]">Logs do Bloco</div>
                    <div className="rounded-xl border border-[#E2E7CE] bg-[#F7F9F1] p-3 font-mono text-xs text-[#1F291A] space-y-1">
                      {step.logs.map((line, i) => (
                        <div key={i}>{line}</div>
                      ))}
                    </div>
                  </div>
                )}

                <div>
                  <div className="mb-1.5 flex items-center justify-between">
                    <span className="text-xs font-semibold text-[#1F291A]">
                      Saída gerada (Output JSON)
                    </span>
                    <button
                      type="button"
                      onClick={() => copyJsonBlock('output', step.output)}
                      className="inline-flex items-center gap-1 rounded px-2 py-0.5 text-[11px] font-semibold text-[#348315] hover:bg-[#D8E987]/50"
                    >
                      {copiedJson === 'output' ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                      {copiedJson === 'output' ? 'Copiado' : 'Copiar'}
                    </button>
                  </div>
                  <pre className="max-h-72 overflow-auto rounded-xl border border-[#BEC383] bg-[#F7F9F1] p-3 font-mono text-xs text-[#1F291A]">
                    {JSON.stringify(step.output, null, 2)}
                  </pre>
                </div>

                <div>
                  <div className="mb-1.5 flex items-center justify-between">
                    <span className="text-xs font-semibold text-[#1F291A]">
                      Dados recebidos (Input JSON)
                    </span>
                    <button
                      type="button"
                      onClick={() => copyJsonBlock('input', step.input)}
                      className="inline-flex items-center gap-1 rounded px-2 py-0.5 text-[11px] font-semibold text-[#348315] hover:bg-[#D8E987]/50"
                    >
                      {copiedJson === 'input' ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                      {copiedJson === 'input' ? 'Copiado' : 'Copiar'}
                    </button>
                  </div>
                  <pre className="max-h-56 overflow-auto rounded-xl border border-[#E2E7CE] bg-white p-3 font-mono text-xs text-[#34402D]">
                    {JSON.stringify(step.input, null, 2)}
                  </pre>
                </div>
              </div>
            ) : (
              <div className="rounded-xl border border-dashed border-[#BEC383] bg-[#F7F9F1]/60 p-6 text-center space-y-2">
                <div className="text-xs font-bold text-[#1F291A]">Nenhum resultado ainda</div>
                <p className="text-xs text-[#56634E] leading-relaxed">
                  Clique em <strong>Testar</strong> no topo deste painel para executar apenas este bloco e ver exatamente o que entrou e o que saiu.
                </p>
              </div>
            )}
          </div>
        )}
      </div>

      {showFormStudio && (
        <FormStudioModal
          config={config}
          onApply={(nextConfig) => onUpdateNode(node.id, { config: nextConfig })}
          onClose={() => setShowFormStudio(false)}
        />
      )}
    </aside>
  );
}
