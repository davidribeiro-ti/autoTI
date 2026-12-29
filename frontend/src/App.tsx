import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  addEdge,
  Background,
  BackgroundVariant,
  MiniMap,
  Panel,
  ReactFlow,
  SelectionMode,
  useEdgesState,
  useNodesState,
  useReactFlow,
  type Connection,
  type Edge,
  type FinalConnectionState,
} from '@xyflow/react';
import {
  ArrowLeft,
  ChevronDown,
  ChevronUp,
  Download,
  FlaskConical,
  FolderKanban,
  History,
  Kanban,
  KeyRound,
  Loader2,
  LogOut,
  Map as MapIcon,
  Menu,
  Moon,
  PanelLeftClose,
  PanelLeftOpen,
  Play,
  Plus,
  Power,
  Redo2,
  Save,
  Search,
  Settings2,
  ShieldCheck,
  SlidersHorizontal,
  Sparkles,
  Sun,
  Terminal,
  Trash2,
  Undo2,
  X,
} from 'lucide-react';
import { api } from './api';
import { OpsNode, setOpsNodeMeta } from './components/OpsNode';
import { StickyNoteNode, setStickyNoteCallbacks } from './components/StickyNoteNode';
import { NodePalette } from './components/NodePalette';
import { NodeInspector, type VariableSuggestion } from './components/NodeInspector';
import { ExecutionConsole } from './components/ExecutionConsole';
import { ExecutionsView } from './components/ExecutionsView';
import { CredentialsView } from './components/CredentialsView';
import { ProjectsView } from './components/ProjectsView';
import { TemplatesView } from './components/TemplatesView';
import { ProfileView } from './components/ProfileView';
import { PortalView } from './components/PortalView';
import { OperationsView } from './components/OperationsView';
import { GlpiKanbanView } from './components/GlpiKanbanView';
import { ConfirmModal, type ConfirmDialogState } from './components/ConfirmModal';
import { CanvasActionMenu, type CanvasMenuState } from './components/CanvasActionMenu';
import { CanvasDock, type CanvasGridStyle } from './components/CanvasDock';
import { AuthView } from './components/AuthView';
import { OnboardingView } from './components/OnboardingView';
import { CommandPalette } from './components/CommandPalette';
import type {
  ApiKeyRecord,
  AppearanceConfig,
  AppSettings,
  AuthStatus,
  CredentialRecord,
  DiscoveredEndpoint,
  ExecutionRecord,
  ExecutionStep,
  GlobalVariableRecord,
  NodeCatalogItem,
  NodeCategory,
  OnboardingPayload,
  OpsFlowNode,
  SystemStatus,
  TemplateItem,
  WorkflowRecord,
  WorkflowSettings,
} from './types';

const nodeTypes = { opsNode: OpsNode, stickyNote: StickyNoteNode };
const FIT_VIEW_OPTIONS = { padding: 0.22, maxZoom: 0.92, minZoom: 0.35 };

const FONT_STACKS: Record<string, string> = {
  geist: "'Geist', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif",
  inter: "'Geist', 'Inter', ui-sans-serif, system-ui, -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif",
  jakarta: "'Plus Jakarta Sans', ui-sans-serif, system-ui, sans-serif",
  ibm: "'IBM Plex Sans', ui-sans-serif, system-ui, sans-serif",
  space: "'Space Grotesk', ui-sans-serif, system-ui, sans-serif",
  mono: "'Geist Mono', 'JetBrains Mono', ui-monospace, SFMono-Regular, Menlo, monospace",
  serif: "Georgia, Cambria, 'Times New Roman', Times, serif",
};

const FONT_SCALE_PX: Record<string, string> = {
  compact: '15px',
  normal: '16.5px',
  large: '18px',
};

function styleEdge(edge: Edge, appearance?: AppearanceConfig): Edge {
  const isTrue = edge.sourceHandle === 'true';
  const isFalse = edge.sourceHandle === 'false';
  return {
    ...edge,
    type: appearance?.edgeType || 'default',
    animated: Boolean(appearance?.edgeAnimated),
    style: {
      stroke: isTrue
        ? 'var(--brand-primary)'
        : isFalse
        ? 'var(--text-muted)'
        : 'var(--brand-border)',
      strokeWidth: 2,
    },
  };
}

export default function App() {
  const [view, setView] = useState<'home' | 'portal' | 'glpi' | 'operations' | 'templates' | 'executions' | 'credentials' | 'profile' | 'editor'>('home');
  const [categories, setCategories] = useState<NodeCategory[]>([]);
  const [catalog, setCatalog] = useState<NodeCatalogItem[]>([]);
  const [templates, setTemplates] = useState<TemplateItem[]>([]);
  const [workflows, setWorkflows] = useState<WorkflowRecord[]>([]);
  const [activeWorkflowId, setActiveWorkflowId] = useState<string>('');
  const [workflowName, setWorkflowName] = useState('Novo Fluxo de TI');
  const [workflowDescription, setWorkflowDescription] = useState('');
  const [workflowActive, setWorkflowActive] = useState(false);
  const [workflowSettings, setWorkflowSettings] = useState<WorkflowSettings>({});
  const [workflowOpsModalOpen, setWorkflowOpsModalOpen] = useState(false);
  const [pendingApprovalsCount, setPendingApprovalsCount] = useState(0);

  const [nodes, setNodes, onNodesChange] = useNodesState<OpsFlowNode>([]);
  const [edges, setEdges, onEdgesChange] = useEdgesState<Edge>([]);
  const [selectedNodeId, setSelectedNodeId] = useState<string | null>(null);
  const [dirty, setDirty] = useState(false);

  const [executions, setExecutions] = useState<ExecutionRecord[]>([]);
  const [latestExecution, setLatestExecution] = useState<ExecutionRecord | null>(null);
  const [nodeSteps, setNodeSteps] = useState<Record<string, ExecutionStep>>({});
  const [testingNodeId, setTestingNodeId] = useState<string | null>(null);
  const [credentials, setCredentials] = useState<CredentialRecord[]>([]);
  const [apiKeys, setApiKeys] = useState<ApiKeyRecord[]>([]);
  const [endpoints, setEndpoints] = useState<DiscoveredEndpoint[]>([]);
  const [variables, setVariables] = useState<GlobalVariableRecord[]>([]);

  // Undo / Redo stacks
  const [historyPast, setHistoryPast] = useState<Array<{ nodes: OpsFlowNode[]; edges: Edge[] }>>([]);
  const [historyFuture, setHistoryFuture] = useState<Array<{ nodes: OpsFlowNode[]; edges: Edge[] }>>([]);
  const [settings, setSettings] = useState<AppSettings>({
    profile: {
      name: 'Administrador de TI',
      role: 'Operações & Infraestrutura',
      email: 'admin.ti@empresa.local',
      organization: 'Departamento de TI',
    },
    system: {
      baseUrl: 'http://localhost:3001',
      timezone: 'America/Sao_Paulo',
      schedulerEnabled: true,
      maxStepsPerRun: 100,
      defaultTimeoutMs: 10000,
      executionRetention: 200,
    },
    appearance: {
      mode: 'light',
      preset: 'verde',
      primary: '#4EA427',
      primaryDark: '#348315',
      accentSoft: '#D8E987',
      border: '#BEC383',
      appName: 'autoTI',
      logoLight: '',
      logoDark: '',
    },
  });
  const [systemStatus, setSystemStatus] = useState<SystemStatus | null>(null);

  const applyAppearance = useCallback((appearance: AppearanceConfig) => {
    const root = document.documentElement;
    root.setAttribute('data-theme', appearance.mode === 'dark' ? 'dark' : 'light');
    root.setAttribute('data-radius', appearance.radius || 'rounded');
    root.setAttribute('data-surface', appearance.surfaceStyle || 'bordered');
    root.setAttribute('data-density', appearance.density || 'normal');
    root.setAttribute('data-bg-tone', appearance.bgTone || 'organic');
    root.style.setProperty('--brand-primary', appearance.primary || '#4EA427');
    root.style.setProperty('--brand-dark', appearance.primaryDark || '#348315');
    root.style.setProperty('--brand-soft', appearance.accentSoft || '#D8E987');
    root.style.setProperty(
      '--brand-border',
      appearance.mode === 'dark'
        ? '#2B3740'
        : appearance.border === '#BEC383' || !appearance.border
        ? '#D2DBC9'
        : appearance.border
    );
    root.style.setProperty('--font-ui', FONT_STACKS[appearance.fontFamily || 'geist'] || FONT_STACKS.geist);
    root.style.fontSize = FONT_SCALE_PX[appearance.fontScale || 'normal'] || '16px';
    document.title = `${appearance.appName || 'autoTI'} — Automação Visual de TI`;
  }, []);

  useEffect(() => {
    applyAppearance(settings.appearance);
    setEdges((eds) => eds.map((e) => styleEdge(e, settings.appearance)));
  }, [settings.appearance, applyAppearance, setEdges]);

  const [loading, setLoading] = useState(true);
  const [authStatus, setAuthStatus] = useState<AuthStatus>({
    needsSetup: false,
    authenticated: false,
    onboardingRequired: false,
    user: null,
  });
  const [saving, setSaving] = useState(false);
  const [running, setRunning] = useState(false);
  const [createModalOpen, setCreateModalOpen] = useState(false);
  const [paletteMobileOpen, setPaletteMobileOpen] = useState(false);
  const [paletteDesktopCollapsed, setPaletteDesktopCollapsed] = useState(true);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);
  const [commandOpen, setCommandOpen] = useState(false);
  const [miniMapOpen, setMiniMapOpen] = useState(true);
  const [toolMode, setToolMode] = useState<'select' | 'pan'>('select');
  const [gridStyle, setGridStyle] = useState<CanvasGridStyle>('dots');
  const [zoomPercent, setZoomPercent] = useState(85);
  const [ctrlPressed, setCtrlPressed] = useState(false);
  const [canvasMenu, setCanvasMenu] = useState<CanvasMenuState | null>(null);
  const menuClosedAtRef = useRef<number>(0);
  const [confirmDialog, setConfirmDialog] = useState<ConfirmDialogState | null>(null);

  const closeCanvasMenu = useCallback(() => {
    menuClosedAtRef.current = Date.now();
    setCanvasMenu(null);
  }, []);
  const confirmResolverRef = useRef<((confirmed: boolean) => void) | null>(null);
  const [toast, setToast] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const askConfirm = useCallback(
    (opts: { title: string; message: string; confirmLabel?: string }) =>
      new Promise<boolean>((resolve) => {
        confirmResolverRef.current = resolve;
        setConfirmDialog({
          ...opts,
          onConfirm: () => {
            confirmResolverRef.current = null;
            setConfirmDialog(null);
            resolve(true);
          },
        });
      }),
    []
  );

  const cancelConfirm = useCallback(() => {
    setConfirmDialog(null);
    if (confirmResolverRef.current) {
      const fn = confirmResolverRef.current;
      confirmResolverRef.current = null;
      fn(false);
    }
  }, []);

  const reactFlowWrapper = useRef<HTMLDivElement | null>(null);
  const { screenToFlowPosition, fitView, zoomIn, zoomOut, setCenter, getZoom } = useReactFlow();

  const notify = useCallback((text: string, type: 'ok' | 'err' = 'ok') => {
    setToast({ type, text });
    setTimeout(() => setToast((prev) => (prev?.text === text ? null : prev)), 3200);
  }, []);

  const catalogMap = useMemo(
    () => Object.fromEntries(catalog.map((c) => [c.type, c])),
    [catalog]
  );
  const categoryMap = useMemo(
    () => Object.fromEntries(categories.map((c) => [c.id, c])),
    [categories]
  );

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Control' || e.ctrlKey) setCtrlPressed(true);
    };
    const onKeyUp = (e: KeyboardEvent) => {
      if (e.key === 'Control' || !e.ctrlKey) setCtrlPressed(false);
    };
    const onBlur = () => setCtrlPressed(false);
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', onBlur);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', onBlur);
    };
  }, []);

  // Global Workspace Command Palette shortcut (Ctrl+K / Cmd+K outside editor)
  useEffect(() => {
    const onGlobalKey = (e: KeyboardEvent) => {
      if (view === 'editor' || !authStatus.authenticated || authStatus.onboardingRequired) return;
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setCommandOpen((o) => !o);
      }
    };
    window.addEventListener('keydown', onGlobalKey);
    return () => window.removeEventListener('keydown', onGlobalKey);
  }, [authStatus.authenticated, authStatus.onboardingRequired, view]);

  useEffect(() => {
    setOpsNodeMeta({ catalogMap, categoryMap });
  }, [catalogMap, categoryMap]);

  const pushHistory = useCallback(() => {
    setHistoryPast((prev) => [...prev.slice(-29), { nodes: structuredClone(nodes), edges: structuredClone(edges) }]);
    setHistoryFuture([]);
  }, [edges, nodes]);

  const handleUndo = useCallback(() => {
    setHistoryPast((past) => {
      if (past.length === 0) return past;
      const previous = past[past.length - 1];
      setHistoryFuture((fut) => [{ nodes: structuredClone(nodes), edges: structuredClone(edges) }, ...fut.slice(0, 29)]);
      setNodes(previous.nodes);
      setEdges(previous.edges);
      setDirty(true);
      return past.slice(0, -1);
    });
  }, [edges, nodes, setEdges, setNodes]);

  const handleRedo = useCallback(() => {
    setHistoryFuture((fut) => {
      if (fut.length === 0) return fut;
      const next = fut[0];
      setHistoryPast((past) => [...past.slice(-29), { nodes: structuredClone(nodes), edges: structuredClone(edges) }]);
      setNodes(next.nodes);
      setEdges(next.edges);
      setDirty(true);
      return fut.slice(1);
    });
  }, [edges, nodes, setEdges, setNodes]);

  useEffect(() => {
    if (view !== 'editor') return;
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA') return;
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') {
        e.preventDefault();
        if (e.shiftKey) handleRedo();
        else handleUndo();
      } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'y') {
        e.preventDefault();
        handleRedo();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handleRedo, handleUndo, view]);

  const fitCanvasToWorkflow = useCallback(
    (duration = 260) => {
      const flowNodes = nodes.filter(
        (n) => n.type !== 'stickyNote' && n.data?.nodeType !== 'sticky_note'
      );
      const targetIds = flowNodes.length > 0 ? flowNodes.map((n) => ({ id: n.id })) : undefined;
      fitView({
        ...FIT_VIEW_OPTIONS,
        ...(targetIds ? { nodes: targetIds } : {}),
        duration,
      });
      setTimeout(() => {
        try {
          setZoomPercent(Math.round(getZoom() * 100));
        } catch {
          // ignore
        }
      }, duration + 30);
    },
    [fitView, getZoom, nodes]
  );

  // Automatically center & zoom comfortably whenever opening or switching workflows in the editor
  useEffect(() => {
    if (view !== 'editor' || !activeWorkflowId) return;
    let raf1 = 0;
    let raf2 = 0;
    let timer: ReturnType<typeof setTimeout> | null = null;
    raf1 = requestAnimationFrame(() => {
      raf2 = requestAnimationFrame(() => {
        fitCanvasToWorkflow(0);
        timer = setTimeout(() => fitCanvasToWorkflow(220), 140);
      });
    });
    return () => {
      cancelAnimationFrame(raf1);
      cancelAnimationFrame(raf2);
      if (timer) clearTimeout(timer);
    };
    // Intentionally triggered when opening a workflow in the editor
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [view, activeWorkflowId]);

  const openWorkflowInEditor = useCallback(
    (wf: WorkflowRecord) => {
      setActiveWorkflowId(wf.id);
      setWorkflowName(wf.name);
      setWorkflowDescription(wf.description || '');
      setWorkflowActive(Boolean(wf.active));
      setWorkflowSettings(wf.settings || {});
      setNodes(
        (wf.nodes || []).map((n) => {
          const isSticky = n.type === 'stickyNote' || n.data?.nodeType === 'sticky_note';
          return {
            ...n,
            type: isSticky ? 'stickyNote' : 'opsNode',
            ...(isSticky
              ? {
                  zIndex: -10,
                  style: {
                    width: (n.style?.width as number) || n.width || 320,
                    height: (n.style?.height as number) || n.height || 180,
                    ...n.style,
                  },
                }
              : {}),
            data: { ...n.data, executionStep: null },
          };
        })
      );
      setEdges((wf.edges || []).map((e) => styleEdge(e, settings.appearance)));
      setSelectedNodeId(null);
      setCanvasMenu(null);
      setPaletteMobileOpen(false);
      setPaletteDesktopCollapsed(true);
      setLatestExecution(null);
      setNodeSteps({});
      setHistoryPast([]);
      setHistoryFuture([]);
      setDirty(false);
      setView('editor');
    },
    [setEdges, setNodes, settings.appearance]
  );

  const loadWorkspaceData = useCallback(async () => {
    const [nodeMeta, tpls, wfs, execs, creds, cfg, st, keys, eps, vars, pendingAprs] = await Promise.all([
      api.getNodes(),
      api.getTemplates(),
      api.listWorkflows(),
      api.listExecutions(),
      api.listCredentials(),
      api.getSettings(),
      api.getSystemStatus(),
      api.listApiKeys().catch(() => []),
      api.listEndpoints().catch(() => []),
      api.listVariables().catch(() => []),
      api.listApprovals('pending').catch(() => []),
    ]);
    setCategories(nodeMeta.categories);
    setCatalog(nodeMeta.nodes);
    setTemplates(tpls);
    setWorkflows(wfs);
    setExecutions(execs);
    setCredentials(creds);
    setSettings(cfg);
    setSystemStatus(st);
    setApiKeys(keys);
    setEndpoints(eps);
    setVariables(vars);
    setPendingApprovalsCount(pendingAprs.length);
  }, []);

  useEffect(() => {
    (async () => {
      try {
        const status = await api.getAuthStatus();
        setAuthStatus(status);
        if (status.authenticated) {
          await loadWorkspaceData();
        }
      } catch (err) {
        notify(`Falha ao carregar backend: ${(err as Error).message}`, 'err');
      } finally {
        setLoading(false);
      }
    })();
  }, [loadWorkspaceData, notify]);

  const handleSetupAdmin = useCallback(
    async (payload: {
      name: string;
      username: string;
      email: string;
      password: string;
      organization: string;
    }) => {
      const res = await api.setupAdmin(payload);
      await loadWorkspaceData();
      setAuthStatus({
        needsSetup: false,
        authenticated: true,
        onboardingRequired: res.onboardingRequired,
        user: res.user,
      });
      return res;
    },
    [loadWorkspaceData]
  );

  const handleLogin = useCallback(
    async (payload: { identifier: string; password: string }) => {
      const res = await api.login(payload);
      await loadWorkspaceData();
      setAuthStatus({
        needsSetup: false,
        authenticated: true,
        onboardingRequired: res.onboardingRequired,
        user: res.user,
      });
      return res;
    },
    [loadWorkspaceData]
  );

  const handleCompleteOnboarding = useCallback(
    async (payload: OnboardingPayload) => {
      const res = await api.completeOnboarding(payload);
      const [wfs, cfg] = await Promise.all([api.listWorkflows(), api.getSettings()]);
      setWorkflows(wfs);
      setSettings(cfg);
      setAuthStatus((prev) => ({
        ...prev,
        onboardingRequired: false,
        user: res.user,
      }));
      notify(
        res.importedWorkflows.length > 0
          ? `Workspace pronto! ${res.importedWorkflows.length} modelo(s) inicial(is) importado(s).`
          : 'Bem-vindo ao autoTI! Seu workspace está pronto.'
      );
    },
    [notify]
  );

  const handleLogout = useCallback(async () => {
    try {
      await api.logout();
    } catch {
      // ignore
    }
    setView('home');
    setAuthStatus({
      needsSetup: false,
      authenticated: false,
      onboardingRequired: false,
      user: null,
    });
  }, []);

  const onConnect = useCallback(
    (connection: Connection) => {
      pushHistory();
      setEdges((eds) =>
        addEdge(styleEdge({ ...connection, id: `e_${Date.now()}` } as Edge, settings.appearance), eds)
      );
      setDirty(true);
    },
    [pushHistory, setEdges, settings.appearance]
  );

  const createNodeInstance = useCallback(
    (
      item: NodeCatalogItem,
      position?: { x: number; y: number },
      connection?: {
        fromNodeId: string;
        fromHandleId?: string | null;
        fromHandleType?: 'source' | 'target';
      },
      openInspector = false
    ) => {
      pushHistory();
      const id = `node_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 5)}`;
      const pos = position || {
        x: 180 + Math.round(Math.random() * 140),
        y: 120 + Math.round(Math.random() * 140),
      };
      const newNode: OpsFlowNode = {
        id,
        type: 'opsNode',
        position: pos,
        data: {
          nodeType: item.type,
          label: item.label,
          config: structuredClone(item.defaults || {}),
        },
      };
      setNodes((nds) => [...nds, newNode]);
      if (connection?.fromNodeId) {
        const isReverse = connection.fromHandleType === 'target';
        const newEdge: Edge = isReverse
          ? {
              id: `e_${Date.now()}`,
              source: id,
              target: connection.fromNodeId,
              ...(connection.fromHandleId ? { targetHandle: connection.fromHandleId } : {}),
            }
          : {
              id: `e_${Date.now()}`,
              source: connection.fromNodeId,
              ...(connection.fromHandleId ? { sourceHandle: connection.fromHandleId } : {}),
              target: id,
            };
        setEdges((eds) => addEdge(styleEdge(newEdge, settings.appearance), eds));
      }
      if (openInspector) setSelectedNodeId(id);
      setDirty(true);
    },
    [pushHistory, setEdges, setNodes, settings.appearance]
  );

  const handleAddStickyNote = useCallback(
    (position: { x: number; y: number }) => {
      pushHistory();
      const id = `note_${Date.now().toString(36)}`;
      const noteNode: OpsFlowNode = {
        id,
        type: 'stickyNote',
        zIndex: -10,
        position,
        style: { width: 320, height: 180 },
        data: {
          nodeType: 'sticky_note',
          label: 'Nota / Runbook',
          color: 'yellow',
          text: '',
          config: {},
        },
      };
      setNodes((nds) => [...nds, noteNode]);
      setDirty(true);
    },
    [pushHistory, setNodes]
  );

  const handleConnectEnd = useCallback(
    (event: MouseEvent | TouchEvent, connectionState: FinalConnectionState) => {
      if (connectionState.isValid || !connectionState.fromNode) return;
      const point = 'changedTouches' in event ? event.changedTouches[0] : event;
      if (!point) return;

      const clientX = point.clientX;
      const clientY = point.clientY;
      setCanvasMenu({
        kind: 'connect-drop',
        x: clientX,
        y: clientY,
        flowPos: screenToFlowPosition({ x: clientX, y: clientY }),
        fromNodeId: connectionState.fromNode.id,
        fromHandleId: connectionState.fromHandle?.id ?? null,
        fromHandleType: connectionState.fromHandle?.type === 'target' ? 'target' : 'source',
      });
    },
    [screenToFlowPosition]
  );

  const handleDuplicateNode = useCallback(
    (sourceNode: OpsFlowNode) => {
      const id = `node_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 5)}`;
      const copy: OpsFlowNode = {
        ...sourceNode,
        id,
        selected: false,
        position: {
          x: sourceNode.position.x + 48,
          y: sourceNode.position.y + 56,
        },
        data: {
          nodeType: sourceNode.data.nodeType,
          label: `${sourceNode.data.label} (Cópia)`,
          config: structuredClone(sourceNode.data.config || {}),
          executionStep: null,
        },
      };
      setNodes((nds) => [...nds, copy]);
      setDirty(true);
      notify(`Nó "${sourceNode.data.label}" duplicado.`);
    },
    [notify, setNodes]
  );

  const handleDisconnectNode = useCallback(
    async (nodeId: string) => {
      const target = nodes.find((n) => n.id === nodeId);
      const count = edges.filter((e) => e.source === nodeId || e.target === nodeId).length;
      if (count === 0) return;
      const ok = await askConfirm({
        title: 'Desconectar conexões do nó?',
        message: `Deseja remover ${count} conexão(ões) ligadas ao nó "${target?.data.label || nodeId}"?`,
        confirmLabel: 'Desconectar',
      });
      if (!ok) return;
      setEdges((eds) => eds.filter((e) => e.source !== nodeId && e.target !== nodeId));
      setDirty(true);
    },
    [askConfirm, edges, nodes, setEdges]
  );

  const handleAutoLayout = useCallback(() => {
    if (nodes.length === 0) return;
    const incomingCount = new Map<string, number>();
    const adj = new Map<string, string[]>();
    for (const n of nodes) {
      incomingCount.set(n.id, 0);
      adj.set(n.id, []);
    }
    for (const e of edges) {
      if (adj.has(e.source) && incomingCount.has(e.target)) {
        adj.get(e.source)!.push(e.target);
        incomingCount.set(e.target, (incomingCount.get(e.target) || 0) + 1);
      }
    }

    const levelMap = new Map<string, number>();
    const queue = nodes.filter((n) => (incomingCount.get(n.id) || 0) === 0).map((n) => n.id);
    if (queue.length === 0) queue.push(nodes[0].id);
    for (const id of queue) levelMap.set(id, 0);

    const visited = new Set<string>(queue);
    while (queue.length > 0) {
      const curr = queue.shift()!;
      const currLvl = levelMap.get(curr) || 0;
      for (const nxt of adj.get(curr) || []) {
        levelMap.set(nxt, Math.max(levelMap.get(nxt) || 0, currLvl + 1));
        if (!visited.has(nxt)) {
          visited.add(nxt);
          queue.push(nxt);
        }
      }
    }
    for (const n of nodes) {
      if (!levelMap.has(n.id)) levelMap.set(n.id, 0);
    }

    const columns = new Map<number, string[]>();
    for (const n of nodes) {
      const lvl = levelMap.get(n.id) || 0;
      if (!columns.has(lvl)) columns.set(lvl, []);
      columns.get(lvl)!.push(n.id);
    }

    setNodes((nds) =>
      nds.map((n) => {
        const lvl = levelMap.get(n.id) || 0;
        const col = columns.get(lvl) || [n.id];
        const rowIdx = col.indexOf(n.id);
        return {
          ...n,
          position: {
            x: 80 + lvl * 310,
            y: 80 + rowIdx * 170,
          },
        };
      })
    );
    setDirty(true);
    setTimeout(() => fitCanvasToWorkflow(260), 60);
    notify('Layout do fluxo organizado!');
  }, [edges, fitCanvasToWorkflow, nodes, notify, setNodes]);

  const onDragOver = useCallback((event: React.DragEvent) => {
    event.preventDefault();
    event.dataTransfer.dropEffect = 'move';
  }, []);

  const onDrop = useCallback(
    (event: React.DragEvent) => {
      event.preventDefault();
      const nodeType = event.dataTransfer.getData('application/opsflow-node');
      if (!nodeType) return;
      const item = catalogMap[nodeType];
      if (!item) return;
      const position = screenToFlowPosition({ x: event.clientX, y: event.clientY });
      createNodeInstance(item, position);
    },
    [catalogMap, createNodeInstance, screenToFlowPosition]
  );

  const handleUpdateNode = useCallback(
    (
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
    ) => {
      setNodes((nds) =>
        nds.map((n) =>
          n.id === id
            ? {
                ...n,
                data: {
                  ...n.data,
                  ...(patch.label !== undefined ? { label: patch.label } : {}),
                  ...(patch.config !== undefined ? { config: patch.config } : {}),
                  ...(patch.pinEnabled !== undefined ? { pinEnabled: patch.pinEnabled } : {}),
                  ...(patch.pinnedOutput !== undefined ? { pinnedOutput: patch.pinnedOutput } : {}),
                  ...(patch.retryOnFail !== undefined ? { retryOnFail: patch.retryOnFail } : {}),
                  ...(patch.maxRetries !== undefined ? { maxRetries: patch.maxRetries } : {}),
                  ...(patch.continueOnFail !== undefined ? { continueOnFail: patch.continueOnFail } : {}),
                  ...(patch.timeoutMs !== undefined ? { timeoutMs: patch.timeoutMs } : {}),
                },
              }
            : n
        )
      );
      setDirty(true);
    },
    [setNodes]
  );

  const handleTestSingleNode = useCallback(
    async (nodeId: string) => {
      const targetNode = nodes.find((n) => n.id === nodeId);
      if (!targetNode) return;
      setTestingNodeId(nodeId);
      try {
        // Build nodesContext from known step outputs & pinned outputs
        const nodesContext: Record<string, unknown> = {};
        for (const n of nodes) {
          const out = n.data.pinEnabled
            ? n.data.pinnedOutput
            : nodeSteps[n.id]?.output;
          if (out !== undefined) {
            nodesContext[n.id] = out;
            nodesContext[n.data.label] = out;
          }
        }
        // Find immediate upstream node's output as input
        const incomingEdge = edges.find((e) => e.target === nodeId);
        const upstreamNode = incomingEdge ? nodes.find((n) => n.id === incomingEdge.source) : null;
        const input = upstreamNode
          ? upstreamNode.data.pinEnabled
            ? upstreamNode.data.pinnedOutput ?? {}
            : nodeSteps[upstreamNode.id]?.output ?? {}
          : {};

        const step = await api.testNode(targetNode, input, nodesContext);
        setNodeSteps((prev) => ({ ...prev, [nodeId]: step }));
        setNodes((nds) =>
          nds.map((n) =>
            n.id === nodeId ? { ...n, data: { ...n.data, executionStep: step } } : n
          )
        );
        notify(
          step.status === 'success'
            ? `Nó "${targetNode.data.label}" testado em ${step.durationMs}ms!`
            : `Erro no teste de "${targetNode.data.label}": ${step.error}`,
          step.status === 'success' ? 'ok' : 'err'
        );
      } catch (err) {
        notify(`Falha ao testar nó: ${(err as Error).message}`, 'err');
      } finally {
        setTestingNodeId(null);
      }
    },
    [edges, nodeSteps, nodes, notify, setNodes]
  );

  const handleDeleteNode = useCallback(
    async (id: string) => {
      const target = nodes.find((n) => n.id === id);
      const ok = await askConfirm({
        title: target?.type === 'stickyNote' ? 'Excluir nota?' : 'Excluir nó do fluxo?',
        message: `Tem certeza que deseja remover "${target?.data.label || id}"?`,
        confirmLabel: 'Excluir',
      });
      if (!ok) return;
      pushHistory();
      setNodes((nds) => nds.filter((n) => n.id !== id));
      setEdges((eds) => eds.filter((e) => e.source !== id && e.target !== id));
      setSelectedNodeId((prev) => (prev === id ? null : prev));
      setDirty(true);
    },
    [askConfirm, nodes, pushHistory, setEdges, setNodes]
  );

  useEffect(() => {
    setStickyNoteCallbacks({
      onChangeText: (id, text) => {
        setNodes((nds) =>
          nds.map((n) => (n.id === id ? { ...n, data: { ...n.data, text } } : n))
        );
        setDirty(true);
      },
      onChangeColor: (id, color) => {
        setNodes((nds) =>
          nds.map((n) => (n.id === id ? { ...n, data: { ...n.data, color } } : n))
        );
        setDirty(true);
      },
      onDelete: (id) => {
        handleDeleteNode(id);
      },
    });
  }, [handleDeleteNode, setNodes]);

  const handleBeforeCanvasDelete = useCallback(
    async ({ nodes: delNodes, edges: delEdges }: { nodes: OpsFlowNode[]; edges: Edge[] }) => {
      if (delNodes.length === 0 && delEdges.length === 0) return true;
      const parts: string[] = [];
      if (delNodes.length > 0) parts.push(`${delNodes.length} nó(s)`);
      if (delEdges.length > 0) parts.push(`${delEdges.length} conexão(ões)`);
      const ok = await askConfirm({
        title: 'Confirmar exclusão no canvas',
        message: `Deseja realmente excluir ${parts.join(' e ')} selecionado(s)?`,
        confirmLabel: 'Excluir',
      });
      return ok;
    },
    [askConfirm]
  );

  const stripRuntimeNodeData = useCallback(
    (list: OpsFlowNode[]) =>
      list.map((n) => ({
        ...n,
        data: {
          nodeType: n.data.nodeType,
          label: n.data.label,
          config: n.data.config,
          ...(n.data.pinEnabled ? { pinEnabled: true, pinnedOutput: n.data.pinnedOutput } : {}),
          ...(n.data.text !== undefined ? { text: n.data.text } : {}),
          ...(n.data.color !== undefined ? { color: n.data.color } : {}),
        },
      })),
    []
  );

  const handleExportSingleWorkflow = useCallback(
    (wf: Partial<WorkflowRecord>) => {
      const payload = {
        format: 'autoti-workflow-v1',
        exportedAt: new Date().toISOString(),
        name: wf.name || workflowName,
        description: wf.description ?? workflowDescription,
        tags: wf.tags || [],
        nodes: wf.nodes || stripRuntimeNodeData(nodes),
        edges: wf.edges || edges,
      };
      const slug = String(payload.name || 'fluxo')
        .toLowerCase()
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-|-$/g, '');
      const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${slug || 'fluxo-autoti'}.json`;
      a.click();
      URL.revokeObjectURL(url);
      notify(`Fluxo "${payload.name}" exportado em JSON!`);
    },
    [edges, nodes, notify, stripRuntimeNodeData, workflowDescription, workflowName]
  );

  const handleImportWorkflowFile = useCallback(
    async (raw: Partial<WorkflowRecord>) => {
      if (!raw || !Array.isArray(raw.nodes)) {
        notify('Arquivo JSON não parece ser um fluxo válido.', 'err');
        return;
      }
      const created = await api.createWorkflow({
        name: raw.name ? `${raw.name} (Importado)` : 'Fluxo Importado',
        description: raw.description || '',
        tags: Array.isArray(raw.tags) ? raw.tags : ['Importado'],
        active: false,
        nodes: raw.nodes,
        edges: Array.isArray(raw.edges) ? raw.edges : [],
      });
      setWorkflows((prev) => [created, ...prev]);
      openWorkflowInEditor(created);
      notify(`Fluxo "${created.name}" importado com sucesso!`);
    },
    [notify, openWorkflowInEditor]
  );

  const handleSave = async (overrideActive?: boolean) => {
    if (!activeWorkflowId) return;
    setSaving(true);
    try {
      const nextActive = overrideActive !== undefined ? overrideActive : workflowActive;
      const saved = await api.saveWorkflow(activeWorkflowId, {
        name: workflowName.trim() || 'Projeto sem nome',
        description: workflowDescription,
        active: nextActive,
        nodes: stripRuntimeNodeData(nodes),
        edges,
        settings: workflowSettings,
      });
      setWorkflows((prev) => prev.map((w) => (w.id === saved.id ? saved : w)));
      setWorkflowActive(saved.active);
      setDirty(false);
      notify(
        overrideActive !== undefined
          ? saved.active
            ? 'Projeto ativado (Cron/Webhooks ativos)!'
            : 'Projeto pausado.'
          : 'Projeto salvo em JSON!'
      );
    } catch (err) {
      notify(`Erro ao salvar: ${(err as Error).message}`, 'err');
    } finally {
      setSaving(false);
    }
  };

  const handleExecute = async (dryRun = false) => {
    if (!activeWorkflowId) return;
    setRunning(true);
    try {
      const draft = {
        id: activeWorkflowId,
        name: workflowName,
        description: workflowDescription,
        active: workflowActive,
        nodes: stripRuntimeNodeData(nodes),
        edges,
        settings: workflowSettings,
      };
      const exec = await api.executeWorkflow(activeWorkflowId, draft, undefined, { dryRun });
      setLatestExecution(exec);
      setNodeSteps(exec.nodeResults || {});
      setExecutions((prev) => [exec, ...prev]);

      setNodes((nds) =>
        nds.map((n) => ({
          ...n,
          data: {
            ...n.data,
            executionStep: exec.nodeResults[n.id] || null,
          },
        }))
      );

      if (exec.status === 'waiting_approval') {
        setPendingApprovalsCount((c) => c + 1);
        notify('Fluxo pausado aguardando aprovação em Operações → Aprovações.', 'ok');
      } else if (exec.status === 'suppressed') {
        notify('Execução suprimida (Janela de Manutenção / Anti-Flood).', 'ok');
      } else if (exec.status === 'success') {
        notify(
          dryRun
            ? `[DRY-RUN] Simulação segura concluída em ${exec.durationMs}ms (${exec.steps.length} passos)`
            : `Fluxo executado em ${exec.durationMs}ms (${exec.steps.length} passos)`,
          'ok'
        );
      } else {
        notify(`Execução falhou: ${exec.error}`, 'err');
      }
    } catch (err) {
      notify(`Erro na execução: ${(err as Error).message}`, 'err');
    } finally {
      setRunning(false);
    }
  };

  const handleCreateProject = async ({
    name,
    description,
    starter,
  }: {
    name: string;
    description: string;
    starter: string;
  }) => {
    const matchedTemplate = templates.find((t) => t.id === starter);
    let initialNodes: OpsFlowNode[] = [];
    let initialEdges: Edge[] = [];
    let tags: string[] = [];

    if (matchedTemplate) {
      initialNodes = matchedTemplate.nodes;
      initialEdges = matchedTemplate.edges;
      tags = matchedTemplate.tags || [];
    } else if (starter === 'webhook') {
      const wh = catalogMap['webhook_trigger'];
      const js = catalogMap['code_js'];
      initialNodes = [
        {
          id: 'node_wh',
          type: 'opsNode',
          position: { x: 100, y: 180 },
          data: {
            nodeType: 'webhook_trigger',
            label: 'Webhook HTTP',
            config: {
              ...(wh?.defaults || {}),
              path:
                name
                  .toLowerCase()
                  .normalize('NFD')
                  .replace(/[\u0300-\u036f]/g, '')
                  .replace(/[^a-z0-9]+/g, '-')
                  .replace(/^-|-$/g, '') || 'webhook-ti',
            },
          },
        },
        {
          id: 'node_js',
          type: 'opsNode',
          position: { x: 420, y: 180 },
          data: {
            nodeType: 'code_js',
            label: 'Processar Payload',
            config: structuredClone(js?.defaults || {}),
          },
        },
      ];
      initialEdges = [{ id: 'e_init_1', source: 'node_wh', target: 'node_js' }];
      tags = ['Webhook'];
    } else if (starter === 'cron') {
      const cr = catalogMap['cron_trigger'];
      const hc = catalogMap['health_check'];
      initialNodes = [
        {
          id: 'node_cron',
          type: 'opsNode',
          position: { x: 100, y: 180 },
          data: {
            nodeType: 'cron_trigger',
            label: 'Agendamento Cron',
            config: structuredClone(cr?.defaults || {}),
          },
        },
        {
          id: 'node_hc',
          type: 'opsNode',
          position: { x: 420, y: 180 },
          data: {
            nodeType: 'health_check',
            label: 'Monitoramento HTTP',
            config: structuredClone(hc?.defaults || {}),
          },
        },
      ];
      initialEdges = [{ id: 'e_init_1', source: 'node_cron', target: 'node_hc' }];
      tags = ['Monitoramento'];
    } else {
      const manualItem = catalogMap['manual_trigger'];
      initialNodes = manualItem
        ? [
            {
              id: 'node_start',
              type: 'opsNode',
              position: { x: 120, y: 180 },
              data: {
                nodeType: 'manual_trigger',
                label: 'Disparo Manual',
                config: structuredClone(manualItem.defaults),
              },
            },
          ]
        : [];
    }

    const created = await api.createWorkflow({
      name,
      description,
      tags,
      active: false,
      nodes: initialNodes,
      edges: initialEdges,
    });
    setWorkflows((prev) => [created, ...prev]);
    openWorkflowInEditor(created);
    notify(`Projeto "${created.name}" criado!`);
  };

  const handleImportTemplate = async (tpl: TemplateItem) => {
    const created = await api.createWorkflow({
      name: tpl.name,
      description: tpl.description,
      tags: tpl.tags,
      active: false,
      nodes: tpl.nodes,
      edges: tpl.edges,
    });
    setWorkflows((prev) => [created, ...prev]);
    openWorkflowInEditor(created);
    notify(`Projeto criado a partir do template "${tpl.name}"!`);
  };

  const handleToggleWorkflowFromCard = async (wf: WorkflowRecord) => {
    const saved = await api.saveWorkflow(wf.id, { ...wf, active: !wf.active });
    setWorkflows((prev) => prev.map((w) => (w.id === saved.id ? saved : w)));
    if (saved.id === activeWorkflowId) setWorkflowActive(saved.active);
    notify(saved.active ? `"${saved.name}" ativado!` : `"${saved.name}" pausado.`);
  };

  const handleDuplicateWorkflow = async (wf: WorkflowRecord) => {
    const created = await api.createWorkflow({
      name: `${wf.name} (Cópia)`,
      description: wf.description,
      tags: wf.tags,
      active: false,
      nodes: wf.nodes,
      edges: wf.edges,
    });
    setWorkflows((prev) => [created, ...prev]);
    notify(`Projeto "${created.name}" duplicado!`);
  };

  const handleDeleteWorkflowById = async (wf: WorkflowRecord) => {
    const ok = await askConfirm({
      title: 'Excluir projeto?',
      message: `Tem certeza que deseja excluir permanentemente o projeto "${wf.name}"? Todos os nós e configurações deste fluxo serão removidos.`,
      confirmLabel: 'Excluir projeto',
    });
    if (!ok) return;
    await api.deleteWorkflow(wf.id);
    const remaining = workflows.filter((w) => w.id !== wf.id);
    setWorkflows(remaining);
    if (activeWorkflowId === wf.id) {
      setActiveWorkflowId('');
      setNodes([]);
      setEdges([]);
      if (view === 'editor') setView('home');
    }
    notify(`Projeto "${wf.name}" excluído.`);
  };

  const selectedNode = useMemo(
    () => nodes.find((n) => n.id === selectedNodeId && n.type !== 'stickyNote') || null,
    [nodes, selectedNodeId]
  );

  const variableSuggestions = useMemo<VariableSuggestion[]>(() => {
    if (!selectedNode) return [];
    const list: VariableSuggestion[] = [];
    const seen = new Set<string>();

    const addFromObj = (prefix: string, obj: unknown) => {
      if (!obj || typeof obj !== 'object' || Array.isArray(obj)) return;
      for (const [k, v] of Object.entries(obj as Record<string, unknown>)) {
        if (k.startsWith('_')) continue;
        const expr = `{{ ${prefix}.${k} }}`;
        if (seen.has(expr)) continue;
        seen.add(expr);
        const preview =
          v === null || v === undefined
            ? ''
            : typeof v === 'object'
            ? JSON.stringify(v).slice(0, 40)
            : String(v).slice(0, 40);
        list.push({ label: `${prefix}.${k}`, expr, preview });
      }
    };

    const incoming = edges.find((e) => e.target === selectedNode.id);
    if (incoming) {
      const up = nodes.find((n) => n.id === incoming.source);
      const upOut = up?.data.pinEnabled ? up.data.pinnedOutput : nodeSteps[incoming.source]?.output;
      addFromObj('$input', upOut);
    }

    for (const n of nodes) {
      if (n.id === selectedNode.id || n.type === 'stickyNote') continue;
      const out = n.data.pinEnabled ? n.data.pinnedOutput : nodeSteps[n.id]?.output;
      if (out && typeof out === 'object') {
        addFromObj(`$nodes["${n.data.label}"]`, out);
      }
    }

    for (const v of variables) {
      const expr = `{{ $vars.${v.key} }}`;
      if (!seen.has(expr)) {
        seen.add(expr);
        list.push({
          label: `$vars.${v.key}`,
          expr,
          preview: v.secret ? '••••••••' : String(v.value || '').slice(0, 40),
        });
      }
    }
    return list;
  }, [edges, nodeSteps, nodes, selectedNode, variables]);

  const triggerSummary = useMemo(() => {
    const flowNodes = nodes.filter((n) => n.type !== 'stickyNote');
    const trig = flowNodes.find((n) =>
      ['cron_trigger', 'webhook_trigger', 'form_trigger', 'imap_trigger', 'manual_trigger'].includes(
        n.data.nodeType
      )
    );
    let label = 'Fluxo livre';
    if (trig?.data.nodeType === 'cron_trigger') {
      label = `Cron · ${String(trig.data.config?.expression || '*/5 * * * *')}`;
    } else if (trig?.data.nodeType === 'webhook_trigger') {
      label = `Webhook · /webhook/${String(trig.data.config?.path || 'default').replace(/^\/+/, '')}`;
    } else if (trig?.data.nodeType === 'form_trigger') {
      label = `Formulário · /form/${String(trig.data.config?.slug || 'abrir-incidente').replace(/^\/+/, '')}`;
    } else if (trig?.data.nodeType === 'imap_trigger') {
      label = `E-mail IMAP · ${String(trig.data.config?.mailbox || 'INBOX')}`;
    } else if (trig?.data.nodeType === 'manual_trigger') {
      label = 'Disparo Manual';
    }
    return { label, nodeCount: flowNodes.length, edgeCount: edges.length };
  }, [edges.length, nodes]);

  if (loading) {
    return (
      <div className="flex h-screen w-screen items-center justify-center bg-white text-[#34402D] gap-2">
        <Loader2 className="w-5 h-5 animate-spin text-[#4EA427]" />
        <span className="text-sm font-medium">Carregando autoTI...</span>
      </div>
    );
  }

  const currentBrandLogo =
    settings.appearance.mode === 'dark'
      ? settings.appearance.logoDark || settings.appearance.logoLight
      : settings.appearance.logoLight || settings.appearance.logoDark;
  const currentBrandName = settings.appearance.appName || 'autoTI';

  if (!authStatus.authenticated) {
    return (
      <AuthView
        mode={authStatus.needsSetup ? 'setup' : 'login'}
        brandName={currentBrandName}
        logo={currentBrandLogo}
        onSetup={handleSetupAdmin}
        onLogin={handleLogin}
      />
    );
  }

  if (authStatus.onboardingRequired && authStatus.user) {
    return (
      <OnboardingView
        user={authStatus.user}
        brandName={currentBrandName}
        templates={templates}
        onComplete={handleCompleteOnboarding}
      />
    );
  }

  // ==================== FOCUSED CANVAS EDITOR SHELL ====================
  if (view === 'editor') {
    const isPanning = toolMode === 'pan' || ctrlPressed;
    const gridColor =
      settings.appearance.mode === 'dark' ? '#2A363E' : settings.appearance.border || '#BEC383';

    const openCenterNodePicker = () => {
      const rect = reactFlowWrapper.current?.getBoundingClientRect();
      const cx = rect ? rect.left + rect.width / 2 : window.innerWidth / 2;
      const cy = rect ? rect.top + rect.height / 2 : window.innerHeight / 2;
      setCanvasMenu({
        kind: 'pane',
        x: cx - 260,
        y: Math.max(72, cy - 260),
        flowPos: screenToFlowPosition({ x: cx, y: cy }),
        initialPicking: true,
      });
    };

    const addCenterStickyNote = () => {
      const rect = reactFlowWrapper.current?.getBoundingClientRect();
      const cx = rect ? rect.left + rect.width / 2 : window.innerWidth / 2;
      const cy = rect ? rect.top + rect.height / 2 : window.innerHeight / 2;
      const pos = screenToFlowPosition({ x: cx - 160, y: cy - 90 });
      handleAddStickyNote(pos);
    };

    return (
      <div className="flex h-screen w-screen flex-col overflow-hidden bg-white text-[#1F291A]">
        {/* Refined Studio Editor Header */}
        <header className="flex h-14 shrink-0 items-center justify-between border-b border-white/[0.08] bg-[#111910] px-4 sm:px-5 gap-4 text-[#E6EFE2]">
          {/* Left: Back + Breadcrumb + Editable Workflow Title */}
          <div className="flex items-center gap-3 min-w-0 flex-1">
            <button
              type="button"
              onClick={() => setView('home')}
              className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-white/[0.08] bg-white/[0.04] px-2.5 text-xs font-medium text-[#C5D4C1] hover:border-white/[0.16] hover:bg-white/[0.08] hover:text-white transition-colors shrink-0"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Projetos</span>
            </button>

            <span className="hidden sm:block h-4 w-px bg-white/[0.1] shrink-0" />

            <div className="flex items-center gap-2 min-w-0 flex-1 max-w-[420px]">
              <input
                type="text"
                value={workflowName}
                onChange={(e) => {
                  setWorkflowName(e.target.value);
                  setDirty(true);
                }}
                aria-label="Nome do projeto"
                className="w-full min-w-[140px] truncate rounded-lg border border-transparent bg-transparent px-2.5 py-1.5 text-sm font-semibold text-white hover:border-white/[0.1] hover:bg-white/[0.04] focus:border-[#4EA427] focus:bg-[#0B110A] focus:outline-none transition-colors"
              />
              {dirty && (
                <span
                  title="Alterações não salvas"
                  className="h-2 w-2 shrink-0 rounded-full bg-amber-400"
                />
              )}
            </div>
          </div>

          {/* Right: History + Active Switch + Save + Run */}
          <div className="flex items-center gap-2.5 shrink-0">
            {/* Undo / Redo */}
            <div className="hidden md:flex items-center rounded-lg border border-white/[0.08] bg-white/[0.03] p-0.5">
              <button
                type="button"
                onClick={handleUndo}
                disabled={historyPast.length === 0}
                title="Desfazer (Ctrl+Z)"
                className="inline-flex h-7 w-7 items-center justify-center rounded-md text-[#A8B9A3] hover:bg-white/[0.08] hover:text-white disabled:opacity-25 transition-colors"
              >
                <Undo2 className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={handleRedo}
                disabled={historyFuture.length === 0}
                title="Refazer (Ctrl+Y)"
                className="inline-flex h-7 w-7 items-center justify-center rounded-md text-[#A8B9A3] hover:bg-white/[0.08] hover:text-white disabled:opacity-25 transition-colors"
              >
                <Redo2 className="w-3.5 h-3.5" />
              </button>
            </div>

            <span className="hidden md:block h-4 w-px bg-white/[0.1]" />

            {/* Tactile Active Toggle Switch (n8n style) */}
            <button
              type="button"
              role="switch"
              aria-checked={workflowActive}
              onClick={() => handleSave(!workflowActive)}
              title="Ativar ou pausar gatilhos automáticos"
              className="inline-flex h-8 items-center gap-2 rounded-lg px-2 text-xs font-medium text-[#C5D4C1] hover:bg-white/[0.05] hover:text-white transition-colors"
            >
              <span className="hidden sm:inline">
                {workflowActive ? 'Ativo' : 'Inativo'}
              </span>
              <span
                className={`relative inline-flex h-5 w-9 shrink-0 items-center rounded-full transition-colors ${
                  workflowActive ? 'bg-[#4EA427]' : 'bg-white/[0.16]'
                }`}
              >
                <span
                  className={`inline-block h-3.5 w-3.5 transform rounded-full bg-white shadow-xs transition-transform ${
                    workflowActive ? 'translate-x-4.5' : 'translate-x-1'
                  }`}
                />
              </span>
            </button>

            <span className="hidden sm:block h-4 w-px bg-white/[0.1]" />

            {/* Workflow Ops Settings (Portal N1 & Anti-Flood) */}
            <button
              type="button"
              onClick={() => setWorkflowOpsModalOpen(true)}
              title="Opções de Portal N1 e Anti-Flood"
              className={`inline-flex h-8 items-center gap-1.5 rounded-lg border px-2.5 text-xs font-medium transition-colors ${
                workflowSettings.portalEnabled || workflowSettings.dedupEnabled
                  ? 'border-[#4EA427]/50 bg-[#4EA427]/10 text-[#D8E987]'
                  : 'border-white/[0.1] bg-white/[0.04] text-[#C5D4C1] hover:border-white/[0.2] hover:bg-white/[0.08] hover:text-white'
              }`}
            >
              <SlidersHorizontal className="w-3.5 h-3.5" />
              <span className="hidden lg:inline">Opções</span>
            </button>

            {/* Save Button */}
            <button
              type="button"
              onClick={() => handleSave()}
              disabled={saving}
              className={`inline-flex h-8 items-center gap-1.5 rounded-lg border px-3 text-xs font-medium transition-colors disabled:opacity-50 ${
                dirty
                  ? 'border-[#4EA427]/60 bg-[#4EA427]/15 text-[#D8E987] hover:bg-[#4EA427]/25'
                  : 'border-white/[0.1] bg-white/[0.04] text-[#E6EFE2] hover:border-white/[0.2] hover:bg-white/[0.08]'
              }`}
            >
              <Save className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">{saving ? 'Salvando...' : 'Salvar'}</span>
            </button>

            {/* Safe Dry-Run Button */}
            <button
              type="button"
              onClick={() => handleExecute(true)}
              disabled={running || !activeWorkflowId}
              title="Simular execução sem aplicar alterações reais (Dry-Run)"
              className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-white/[0.12] bg-white/[0.05] px-3 text-xs font-medium text-[#D8E987] hover:border-[#4EA427]/60 hover:bg-white/[0.1] disabled:opacity-50 transition-colors"
            >
              <FlaskConical className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Simular</span>
            </button>

            {/* Primary Execute Button */}
            <button
              type="button"
              onClick={() => handleExecute(false)}
              disabled={running || !activeWorkflowId}
              className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-[#4EA427] px-4 text-xs font-semibold text-white hover:bg-[#57B32E] disabled:opacity-50 transition-colors"
            >
              {running ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Play className="w-3.5 h-3.5 fill-current" />
              )}
              <span>{running ? 'Rodando...' : 'Executar'}</span>
            </button>
          </div>
        </header>

        {/* Canvas Body */}
        <div className="flex flex-1 overflow-hidden">
          <NodePalette
            categories={categories}
            nodes={catalog}
            mobileOpen={paletteMobileOpen}
            desktopCollapsed={paletteDesktopCollapsed}
            onCloseMobile={() => setPaletteMobileOpen(false)}
            onToggleDesktop={() => setPaletteDesktopCollapsed((c) => !c)}
            onAddNode={(item) => createNodeInstance(item)}
          />

          <div className="flex flex-1 flex-col overflow-hidden">
            <div ref={reactFlowWrapper} className="relative flex-1">
              <ReactFlow
                key={activeWorkflowId}
                nodes={nodes}
                edges={edges}
                nodeTypes={nodeTypes}
                onNodesChange={(changes) => {
                  onNodesChange(changes);
                  if (
                    changes.some(
                      (c) => c.type === 'position' || c.type === 'remove' || c.type === 'dimensions'
                    )
                  ) {
                    setDirty(true);
                  }
                }}
                onEdgesChange={(changes) => {
                  onEdgesChange(changes);
                  if (changes.some((c) => c.type === 'remove')) setDirty(true);
                }}
                onConnect={onConnect}
                onConnectEnd={handleConnectEnd}
                onDrop={onDrop}
                onDragOver={onDragOver}
                onNodeClick={() => {
                  if (canvasMenu) closeCanvasMenu();
                }}
                onNodeDragStart={() => {
                  if (canvasMenu) closeCanvasMenu();
                }}
                onNodeDoubleClick={(_evt, node) => {
                  if (node.type === 'stickyNote') return;
                  closeCanvasMenu();
                  setSelectedNodeId(node.id);
                }}
                onNodeContextMenu={(evt, node) => {
                  if (node.type === 'stickyNote') return;
                  evt.preventDefault();
                  setCanvasMenu({
                    kind: 'node',
                    x: evt.clientX,
                    y: evt.clientY,
                    node,
                  });
                }}
                onPaneClick={() => {
                  if (canvasMenu) closeCanvasMenu();
                  if (selectedNodeId) setSelectedNodeId(null);
                }}
                onPaneContextMenu={(evt) => {
                  evt.preventDefault();
                  setCanvasMenu({
                    kind: 'pane',
                    x: evt.clientX,
                    y: evt.clientY,
                    flowPos: screenToFlowPosition({ x: evt.clientX, y: evt.clientY }),
                  });
                }}
                onBeforeDelete={handleBeforeCanvasDelete}
                deleteKeyCode={['Backspace', 'Delete']}
                panActivationKeyCode="Control"
                selectionOnDrag={!isPanning}
                selectionMode={SelectionMode.Partial}
                panOnDrag={isPanning ? [0, 1] : [1]}
                className={isPanning ? 'canvas-pan-mode' : 'canvas-select-mode'}
                onInit={(inst) => {
                  const flowNodes = nodes.filter(
                    (n) => n.type !== 'stickyNote' && n.data?.nodeType !== 'sticky_note'
                  );
                  const targetIds =
                    flowNodes.length > 0 ? flowNodes.map((n) => ({ id: n.id })) : undefined;
                  inst.fitView({
                    ...FIT_VIEW_OPTIONS,
                    ...(targetIds ? { nodes: targetIds } : {}),
                    duration: 0,
                  });
                  setZoomPercent(Math.round(inst.getZoom() * 100));
                }}
                onMove={(_evt, viewport) => setZoomPercent(Math.round(viewport.zoom * 100))}
                fitView
                fitViewOptions={FIT_VIEW_OPTIONS}
                minZoom={0.25}
                maxZoom={1.75}
                proOptions={{ hideAttribution: true }}
              >
                {gridStyle === 'dots' && (
                  <Background
                    variant={BackgroundVariant.Dots}
                    gap={24}
                    size={1.6}
                    color={gridColor}
                  />
                )}
                {gridStyle === 'lines' && (
                  <Background
                    variant={BackgroundVariant.Lines}
                    gap={28}
                    lineWidth={0.8}
                    color={
                      settings.appearance.mode === 'dark'
                        ? 'rgba(42, 54, 62, 0.7)'
                        : 'rgba(190, 195, 131, 0.38)'
                    }
                  />
                )}

                {/* Bottom-Center Studio Floating Dock */}
                <Panel position="bottom-center" className="!mb-4">
                  <CanvasDock
                    toolMode={toolMode}
                    ctrlPressed={ctrlPressed}
                    zoomPercent={zoomPercent}
                    gridStyle={gridStyle}
                    nodes={nodes}
                    catalogMap={catalogMap}
                    onChangeToolMode={setToolMode}
                    onOpenAddNode={openCenterNodePicker}
                    onAddStickyNote={addCenterStickyNote}
                    onAutoLayout={handleAutoLayout}
                    onZoomIn={() => {
                      zoomIn({ duration: 180 });
                      setTimeout(() => setZoomPercent(Math.round(getZoom() * 100)), 200);
                    }}
                    onZoomOut={() => {
                      zoomOut({ duration: 180 });
                      setTimeout(() => setZoomPercent(Math.round(getZoom() * 100)), 200);
                    }}
                    onFitView={() => fitCanvasToWorkflow(240)}
                    onCycleGridStyle={() =>
                      setGridStyle((s) =>
                        s === 'dots' ? 'lines' : s === 'lines' ? 'none' : 'dots'
                      )
                    }
                    onFocusNode={(node) => {
                      setCenter(node.position.x + 120, node.position.y + 45, {
                        zoom: 0.9,
                        duration: 300,
                      });
                      setSelectedNodeId(node.id);
                    }}
                  />
                </Panel>

                {/* Bottom-Right Collapsible MiniMap */}
                <Panel position="bottom-right" className="!m-3">
                  {miniMapOpen ? (
                    <div className="overflow-hidden rounded-xl border border-[#BEC383] bg-white shadow-sm">
                      <div className="flex items-center justify-between border-b border-[#E2E7CE] bg-[#F7F9F1] px-2.5 py-1">
                        <span className="inline-flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-[#56634E]">
                          <MapIcon className="h-3 w-3 text-[#348315]" />
                          Mapa
                        </span>
                        <button
                          type="button"
                          onClick={() => setMiniMapOpen(false)}
                          title="Minimizar mapa"
                          className="rounded p-0.5 text-[#56634E] hover:bg-[#D8E987]/60 hover:text-[#1F291A] transition-colors"
                        >
                          <ChevronDown className="h-3.5 w-3.5" />
                        </button>
                      </div>
                      <MiniMap
                        pannable
                        zoomable
                        className="!static !m-0 !border-0 !rounded-none !shadow-none"
                        nodeColor={() => settings.appearance.primary || '#4EA427'}
                        maskColor={
                          settings.appearance.mode === 'dark'
                            ? 'rgba(12, 16, 19, 0.55)'
                            : 'rgba(15, 23, 42, 0.08)'
                        }
                      />
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setMiniMapOpen(true)}
                      title="Expandir mapa do canvas"
                      className="inline-flex items-center gap-1.5 rounded-xl border border-[#BEC383] bg-white px-3 py-1.5 text-[11px] font-semibold text-[#34402D] shadow-sm hover:border-[#4EA427] hover:bg-[#D8E987]/40 transition-colors"
                    >
                      <MapIcon className="h-3.5 w-3.5 text-[#348315]" />
                      <span>Mapa</span>
                      <ChevronUp className="h-3.5 w-3.5 text-[#56634E]" />
                    </button>
                  )}
                </Panel>
              </ReactFlow>
            </div>

            <ExecutionConsole
              execution={latestExecution}
              onSelectNode={(nodeId) => setSelectedNodeId(nodeId)}
            />
          </div>

          {selectedNode && (
            <NodeInspector
              node={selectedNode}
              catalog={catalogMap[selectedNode.data.nodeType]}
              category={
                catalogMap[selectedNode.data.nodeType]
                  ? categoryMap[catalogMap[selectedNode.data.nodeType].category]
                  : undefined
              }
              credentials={credentials}
              baseUrl={settings.system.baseUrl}
              step={nodeSteps[selectedNode.id] || latestExecution?.nodeResults[selectedNode.id] || null}
              testingNode={testingNodeId === selectedNode.id}
              variableSuggestions={variableSuggestions}
              onUpdateNode={handleUpdateNode}
              onTestNode={handleTestSingleNode}
              onDeleteNode={handleDeleteNode}
              onClose={() => setSelectedNodeId(null)}
            />
          )}
        </div>

        <CanvasActionMenu
          menu={canvasMenu}
          catalog={catalog}
          categories={categories}
          categoryMap={categoryMap}
          hasEdgesForNode={
            canvasMenu?.kind === 'node'
              ? edges.some((e) => e.source === canvasMenu.node.id || e.target === canvasMenu.node.id)
              : false
          }
          onClose={closeCanvasMenu}
          onAddNodeAt={(item, pos, connection) =>
            createNodeInstance(item, pos, connection, false)
          }
          onAddNodeAtScreen={(item, screenPos, connection) =>
            createNodeInstance(item, screenToFlowPosition(screenPos), connection, false)
          }
          onOpenPalette={() => {
            setPaletteDesktopCollapsed(false);
            setPaletteMobileOpen(true);
          }}
          onAddStickyNote={handleAddStickyNote}
          onExportWorkflow={() => handleExportSingleWorkflow({})}
          onFitView={() => fitCanvasToWorkflow(250)}
          onAutoLayout={handleAutoLayout}
          onExecute={() => handleExecute(false)}
          onSave={() => handleSave()}
          onEditNode={(nodeId) => setSelectedNodeId(nodeId)}
          onDuplicateNode={handleDuplicateNode}
          onDisconnectNode={handleDisconnectNode}
          onDeleteNode={handleDeleteNode}
        />

        {workflowOpsModalOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-[2px]">
            <div className="w-full max-w-lg rounded-2xl border border-[#E2E7CE] bg-white shadow-xl overflow-hidden">
              <div className="flex items-center justify-between border-b border-[#E2E7CE] px-5 py-3.5">
                <h3 className="text-sm font-semibold text-[#1F291A]">Opções Operacionais do Fluxo</h3>
                <button
                  type="button"
                  onClick={() => setWorkflowOpsModalOpen(false)}
                  className="p-1 text-[#5A6754]"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <div className="p-5 space-y-5 text-xs max-h-[70vh] overflow-y-auto">
                {/* Portal N1 */}
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <div>
                      <div className="text-sm font-semibold text-[#1F291A]">Publicar no Portal N1</div>
                      <div className="text-xs text-[#5A6754]">
                        Disponibiliza este fluxo como runbook self-service para a equipe de suporte.
                      </div>
                    </div>
                    <input
                      type="checkbox"
                      checked={Boolean(workflowSettings.portalEnabled)}
                      onChange={(e) => {
                        setWorkflowSettings((p) => ({ ...p, portalEnabled: e.target.checked }));
                        setDirty(true);
                      }}
                      className="h-4 w-4 accent-[#4EA427]"
                    />
                  </div>
                  {workflowSettings.portalEnabled && (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pl-1">
                      <div>
                        <label className="block font-medium text-[#1F291A] mb-1">Categoria no Portal</label>
                        <input
                          value={workflowSettings.portalCategory || 'Operações'}
                          onChange={(e) => {
                            setWorkflowSettings((p) => ({ ...p, portalCategory: e.target.value }));
                            setDirty(true);
                          }}
                          placeholder="Acessos, Infra, Rede..."
                          className="h-9 w-full rounded-lg border border-[#D7E0D1] bg-white px-3 text-sm text-[#1F291A]"
                        />
                      </div>
                      <div>
                        <label className="block font-medium text-[#1F291A] mb-1">Descrição curta</label>
                        <input
                          value={workflowSettings.portalDescription || ''}
                          onChange={(e) => {
                            setWorkflowSettings((p) => ({ ...p, portalDescription: e.target.value }));
                            setDirty(true);
                          }}
                          placeholder="Resumo para o analista N1"
                          className="h-9 w-full rounded-lg border border-[#D7E0D1] bg-white px-3 text-sm text-[#1F291A]"
                        />
                      </div>
                    </div>
                  )}
                </div>

                <hr className="border-[#E2E7CE]" />

                {/* Anti-Flood */}
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <div>
                      <div className="text-sm font-semibold text-[#1F291A]">Anti-Flood (Deduplicação / Cooldown)</div>
                      <div className="text-xs text-[#5A6754]">
                        Evita disparos repetidos de alertas e chamados duplicados em gatilhos Cron/Webhook.
                      </div>
                    </div>
                    <input
                      type="checkbox"
                      checked={Boolean(workflowSettings.dedupEnabled)}
                      onChange={(e) => {
                        setWorkflowSettings((p) => ({
                          ...p,
                          dedupEnabled: e.target.checked,
                          cooldownMinutes: p.cooldownMinutes || 15,
                          dedupKeyTemplate: p.dedupKeyTemplate || '{{ $trigger.host || $workflow.id }}',
                        }));
                        setDirty(true);
                      }}
                      className="h-4 w-4 accent-[#4EA427]"
                    />
                  </div>
                  {workflowSettings.dedupEnabled && (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pl-1">
                      <div>
                        <label className="block font-medium text-[#1F291A] mb-1">Cooldown (minutos)</label>
                        <input
                          type="number"
                          min={1}
                          max={1440}
                          value={workflowSettings.cooldownMinutes ?? 15}
                          onChange={(e) => {
                            setWorkflowSettings((p) => ({
                              ...p,
                              cooldownMinutes: Number(e.target.value) || 15,
                            }));
                            setDirty(true);
                          }}
                          className="h-9 w-full rounded-lg border border-[#D7E0D1] bg-white px-3 text-sm text-[#1F291A]"
                        />
                      </div>
                      <div>
                        <label className="block font-medium text-[#1F291A] mb-1">Chave de Agrupamento</label>
                        <input
                          value={workflowSettings.dedupKeyTemplate || '{{ $trigger.host || $workflow.id }}'}
                          onChange={(e) => {
                            setWorkflowSettings((p) => ({ ...p, dedupKeyTemplate: e.target.value }));
                            setDirty(true);
                          }}
                          className="h-9 w-full rounded-lg border border-[#D7E0D1] bg-white px-3 font-mono text-xs text-[#1F291A]"
                        />
                      </div>
                    </div>
                  )}
                </div>
              </div>
              <div className="flex justify-end gap-2 border-t border-[#E2E7CE] bg-[#F7F9F1]/60 px-5 py-3">
                <button
                  type="button"
                  onClick={() => setWorkflowOpsModalOpen(false)}
                  className="h-8 rounded-lg border border-[#D7E0D1] bg-white px-3.5 text-xs font-medium text-[#1F291A]"
                >
                  Fechar
                </button>
                <button
                  type="button"
                  onClick={async () => {
                    setWorkflowOpsModalOpen(false);
                    await handleSave();
                  }}
                  className="h-8 rounded-lg bg-[#4EA427] px-4 text-xs font-semibold text-white hover:bg-[#348315]"
                >
                  Salvar Opções
                </button>
              </div>
            </div>
          </div>
        )}

        <ConfirmModal dialog={confirmDialog} onCancel={cancelConfirm} />

        {toast && (
          <div
            className={`fixed bottom-5 right-5 z-50 rounded-xl border px-4 py-2.5 text-xs font-semibold shadow-md ${
              toast.type === 'ok'
                ? 'border-[#348315] bg-[#348315] text-white'
                : 'border-[#B91C1C] bg-[#FEF2F2] text-[#991B1B]'
            }`}
          >
            {toast.text}
          </div>
        )}
      </div>
    );
  }

  // ==================== WORKSPACE CONSOLE SHELL (BOTANICAL-INK SIDEBAR + CONTENT) ====================
  const navGroups = [
    {
      label: 'Automação',
      items: [
        { id: 'home' as const, label: 'Meus Projetos', icon: FolderKanban, count: workflows.length },
        { id: 'executions' as const, label: 'Execuções', icon: History, count: executions.length },
        { id: 'templates' as const, label: 'Templates de TI', icon: Sparkles, count: templates.length },
      ],
    },
    {
      label: 'Atendimento',
      items: [
        { id: 'glpi' as const, label: 'Chamados GLPI', icon: Kanban, count: 0 },
        { id: 'portal' as const, label: 'Portal N1', icon: Terminal, count: 0 },
      ],
    },
    {
      label: 'Governança',
      items: [
        { id: 'operations' as const, label: 'Operações', icon: ShieldCheck, count: pendingApprovalsCount },
        { id: 'credentials' as const, label: 'Cofre & Credenciais', icon: KeyRound, count: credentials.length },
      ],
    },
  ];

  const openProfileView = async () => {
    setView('profile');
    setMobileSidebarOpen(false);
    const [st, keys, eps, vars] = await Promise.all([
      api.getSystemStatus(),
      api.listApiKeys().catch(() => []),
      api.listEndpoints().catch(() => []),
      api.listVariables().catch(() => []),
    ]);
    setSystemStatus(st);
    setApiKeys(keys);
    setEndpoints(eps);
    setVariables(vars);
  };

  const navigateWorkspace = async (
    target: 'home' | 'glpi' | 'portal' | 'operations' | 'templates' | 'executions' | 'credentials'
  ) => {
    setView(target);
    setMobileSidebarOpen(false);
    if (target === 'executions') {
      setExecutions(await api.listExecutions());
    }
  };

  const profileInitials = String(settings.profile.name || 'TI')
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .map((p, i, arr) => (i === 0 || i === arr.length - 1 ? p[0] : ''))
    .join('')
    .slice(0, 2)
    .toUpperCase() || 'TI';

  const activeLogo =
    settings.appearance.mode === 'dark'
      ? settings.appearance.logoDark || settings.appearance.logoLight
      : settings.appearance.logoLight || settings.appearance.logoDark;

  const brandName = settings.appearance.appName || 'autoTI';
  const activeWorkflowsCount = workflows.filter((w) => w.active).length;

  const renderSidebarContent = (collapsed: boolean) => (
    <div className="shell-sidebar-bg flex h-full flex-col text-[#E6EFE2] select-none">
      {/* Minimal Brand Row */}
      <div className={`flex h-13 shrink-0 items-center ${collapsed ? 'justify-center px-2' : 'justify-between px-4'}`}>
        <button
          type="button"
          onClick={() => navigateWorkspace('home')}
          className="flex items-center gap-2.5 min-w-0 focus:outline-none"
        >
          {activeLogo ? (
            <img src={activeLogo} alt={brandName} className="max-h-7 max-w-[130px] object-contain" />
          ) : (
            <>
              <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-[#4EA427] text-[#141D13]">
                <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
                  <circle cx="6" cy="6" r="2.5" />
                  <circle cx="18" cy="18" r="2.5" />
                  <circle cx="18" cy="6" r="2.5" />
                  <path d="M8.5 6h7" />
                  <path d="M6 8.5V14a4 4 0 0 0 4 4h5.5" />
                </svg>
              </span>
              {!collapsed && (
                <span className="truncate text-base font-bold tracking-tight text-white">
                  {brandName === 'autoTI' ? (
                    <>
                      auto<span className="text-[#D8E987]">TI</span>
                    </>
                  ) : (
                    brandName
                  )}
                </span>
              )}
            </>
          )}
        </button>

        {!collapsed && (
          <button
            type="button"
            onClick={() => setSidebarCollapsed(true)}
            title="Recolher"
            className="hidden lg:inline-flex h-7 w-7 items-center justify-center rounded-md text-[#7A9175] hover:bg-[#1E2B1C] hover:text-white transition-colors"
          >
            <PanelLeftClose className="h-4 w-4" />
          </button>
        )}
      </div>

      {/* Primary Action */}
      <div className={`px-3 pb-3 pt-1 ${collapsed ? 'px-2' : ''}`}>
        <button
          type="button"
          onClick={() => {
            setView('home');
            setCreateModalOpen(true);
            setMobileSidebarOpen(false);
          }}
          title="Novo Fluxo"
          className={`flex w-full items-center justify-center gap-2 rounded-lg bg-[#4EA427] py-2 text-xs font-semibold text-white hover:bg-[#5BB830] transition-colors ${
            collapsed ? 'px-0' : 'px-3'
          }`}
        >
          <Plus className="h-4 w-4 shrink-0" />
          {!collapsed && <span>Novo Fluxo</span>}
        </button>
      </div>

      {/* Clean Minimal Navigation Grouped by Function */}
      <nav aria-label="Navegação principal" className="flex-1 overflow-y-auto px-2.5 py-1 space-y-4">
        {navGroups.map((group, groupIdx) => (
          <div key={group.label} className="space-y-0.5">
            {collapsed ? (
              groupIdx > 0 && <div className="mx-2 my-2 h-px bg-white/[0.08]" />
            ) : (
              <div className="px-3 pb-1 pt-1 text-[10px] font-semibold uppercase tracking-wider text-[#62785E]">
                {group.label}
              </div>
            )}
            {group.items.map((item) => {
              const Icon = item.icon;
              const isActive = view === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  title={collapsed ? item.label : undefined}
                  onClick={() => navigateWorkspace(item.id)}
                  className={`group relative flex w-full items-center rounded-lg py-2 text-xs transition-colors ${
                    collapsed ? 'justify-center px-0' : 'gap-2.5 px-3'
                  } ${
                    isActive
                      ? 'bg-[#1F2D1D] text-white font-semibold'
                      : 'text-[#A8B9A3] hover:bg-[#1A2518] hover:text-white font-medium'
                  }`}
                >
                  {isActive && (
                    <span className="absolute left-0 top-2 bottom-2 w-[3px] rounded-r bg-[#D8E987]" />
                  )}
                  <Icon
                    className={`h-4 w-4 shrink-0 ${
                      isActive ? 'text-[#D8E987]' : 'text-[#7A9175] group-hover:text-[#B4C4AF]'
                    }`}
                  />
                  {!collapsed && (
                    <span className="flex flex-1 items-center justify-between gap-2 truncate">
                      <span className="truncate">{item.label}</span>
                      {item.id === 'operations' && pendingApprovalsCount > 0 && (
                        <span className="rounded-full bg-[#4EA427] px-1.5 py-0.5 text-[10px] font-bold text-white leading-none">
                          {pendingApprovalsCount}
                        </span>
                      )}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        ))}
      </nav>

      {/* Expand button when collapsed */}
      {collapsed && (
        <div className="flex justify-center pb-2">
          <button
            type="button"
            onClick={() => setSidebarCollapsed(false)}
            title="Expandir"
            className="hidden lg:inline-flex h-8 w-8 items-center justify-center rounded-lg text-[#7A9175] hover:bg-[#1E2B1C] hover:text-white"
          >
            <PanelLeftOpen className="h-4 w-4" />
          </button>
        </div>
      )}

      {/* Minimal Footer: User (opens Settings) + Theme + Logout */}
      <div className={`border-t border-[#223020] p-2.5 flex items-center ${collapsed ? 'flex-col gap-1.5' : 'justify-between gap-1'}`}>
        <button
          type="button"
          onClick={openProfileView}
          title={`${settings.profile.name} — Configurações`}
          className={`group relative flex items-center gap-2 min-w-0 rounded-lg p-1.5 text-left transition-colors flex-1 ${
            view === 'profile'
              ? 'bg-[#1F2D1D] text-white'
              : 'hover:bg-[#1A2518] text-[#E6EFE2]'
          }`}
        >
          {view === 'profile' && (
            <span className="absolute left-0 top-1.5 bottom-1.5 w-[3px] rounded-r bg-[#D8E987]" />
          )}
          <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md bg-[#348315] font-mono text-[11px] font-bold text-[#D8E987]">
            {profileInitials}
          </span>
          {!collapsed && (
            <div className="flex flex-1 items-center justify-between gap-1.5 min-w-0">
              <div className="min-w-0">
                <div className="truncate text-xs font-semibold leading-tight text-white">
                  {settings.profile.name}
                </div>
                <div className="truncate text-[10px] text-[#7A9175]">
                  Configurações
                </div>
              </div>
              <Settings2
                className={`h-3.5 w-3.5 shrink-0 transition-colors ${
                  view === 'profile'
                    ? 'text-[#D8E987]'
                    : 'text-[#7A9175] group-hover:text-[#D8E987]'
                }`}
              />
            </div>
          )}
        </button>

        <div className={`flex items-center ${collapsed ? 'flex-col gap-1' : 'gap-0.5'}`}>
          <button
            type="button"
            onClick={async () => {
              const nextMode = settings.appearance.mode === 'dark' ? 'light' : 'dark';
              const nextSettings: AppSettings = {
                ...settings,
                appearance: { ...settings.appearance, mode: nextMode },
              };
              setSettings(nextSettings);
              try {
                await api.saveSettings(nextSettings);
              } catch {
                // ignore
              }
            }}
            title={settings.appearance.mode === 'dark' ? 'Modo Claro' : 'Modo Escuro'}
            className="inline-flex h-7 w-7 items-center justify-center rounded-md text-[#7A9175] hover:bg-[#1E2B1C] hover:text-[#D8E987] transition-colors"
          >
            {settings.appearance.mode === 'dark' ? <Sun className="h-3.5 w-3.5" /> : <Moon className="h-3.5 w-3.5" />}
          </button>
          <button
            type="button"
            onClick={handleLogout}
            title="Sair"
            className="inline-flex h-7 w-7 items-center justify-center rounded-md text-[#7A9175] hover:bg-[#2A1D1D] hover:text-[#FCA5A5] transition-colors"
          >
            <LogOut className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>
    </div>
  );

  return (
    <div className="flex h-screen w-screen overflow-hidden bg-[#F7F9F1] text-[#1F291A]">
      {/* Desktop Flush Dark Botanical Rail */}
      <aside
        className={`hidden lg:block shrink-0 border-r border-[#212E1F] transition-[width] duration-150 ${
          sidebarCollapsed ? 'w-[60px]' : 'w-[224px]'
        }`}
      >
        {renderSidebarContent(sidebarCollapsed)}
      </aside>

      {/* Mobile Sidebar Drawer */}
      {mobileSidebarOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div className="relative w-[256px] max-w-[82vw] h-full shadow-2xl">
            {renderSidebarContent(false)}
            <button
              type="button"
              onClick={() => setMobileSidebarOpen(false)}
              className="absolute right-3 top-3.5 rounded-md p-1 text-[#8DA388] hover:bg-[#1E2B1C] hover:text-white"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
          <div
            className="flex-1 bg-black/50"
            onClick={() => setMobileSidebarOpen(false)}
          />
        </div>
      )}

      {/* Flush Open-Source Workbench Area */}
      <div className="flex flex-1 flex-col min-w-0 overflow-hidden bg-[#F7F9F1]">
        {/* Mobile-only compact top bar */}
        <header className="flex h-12 shrink-0 items-center justify-between border-b border-[#BEC383] bg-white px-4 lg:hidden">
          <button
            type="button"
            onClick={() => setMobileSidebarOpen(true)}
            className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-[#E2E7CE] text-[#1F291A]"
          >
            <Menu className="h-4 w-4" />
          </button>
          <span className="text-sm font-bold tracking-tight text-[#1F291A]">
            auto<span className="text-[#348315]">TI</span>
          </span>
          <button
            type="button"
            onClick={() => {
              setView('home');
              setCreateModalOpen(true);
            }}
            className="inline-flex h-8 items-center gap-1 rounded-lg bg-[#4EA427] px-2.5 text-xs font-semibold text-white"
          >
            <Plus className="h-3.5 w-3.5" />
            Novo
          </button>
        </header>

        {/* Active Workspace Screen */}
        <main className="flex flex-1 overflow-hidden">
        {view === 'home' && (
          <ProjectsView
            workflows={workflows}
            executions={executions}
            templates={templates}
            createModalOpen={createModalOpen}
            onSetCreateModalOpen={setCreateModalOpen}
            onOpenWorkflow={openWorkflowInEditor}
            onCreateWorkflow={handleCreateProject}
            onToggleActive={handleToggleWorkflowFromCard}
            onDuplicateWorkflow={handleDuplicateWorkflow}
            onExportWorkflow={handleExportSingleWorkflow}
            onImportWorkflowFile={handleImportWorkflowFile}
            onDeleteWorkflow={handleDeleteWorkflowById}
          />
        )}

        {view === 'glpi' && (
          <GlpiKanbanView
            onOpenWorkflow={(wfId) => {
              const found = workflows.find((w) => w.id === wfId);
              if (found) openWorkflowInEditor(found);
            }}
            onNotify={(msg, type) => notify(msg, type === 'error' ? 'err' : 'ok')}
          />
        )}

        {view === 'portal' && (
          <PortalView
            onOpenWorkflow={(wfId) => {
              const found = workflows.find((w) => w.id === wfId);
              if (found) openWorkflowInEditor(found);
            }}
            onNotify={(msg, type) => notify(msg, type === 'error' ? 'err' : 'ok')}
          />
        )}

        {view === 'operations' && (
          <OperationsView
            onPendingApprovalsChange={setPendingApprovalsCount}
            onOpenWorkflow={(wfId) => {
              const found = workflows.find((w) => w.id === wfId);
              if (found) openWorkflowInEditor(found);
            }}
            onNotify={(msg, type) => notify(msg, type === 'error' ? 'err' : 'ok')}
          />
        )}

        {view === 'templates' && (
          <TemplatesView
            templates={templates}
            onUseTemplate={handleImportTemplate}
          />
        )}

        {view === 'executions' && (
          <ExecutionsView
            executions={executions}
            onRefresh={async () => setExecutions(await api.listExecutions())}
            onSeedExamples={async () => {
              const res = await api.seedExampleExecutions();
              setExecutions(res.executions);
              notify(
                res.added > 0
                  ? `${res.added} execução(ões) de exemplo adicionada(s)!`
                  : 'Todas as execuções de exemplo já estão carregadas.'
              );
            }}
            onClear={async () => {
              if (executions.length === 0) return;
              const ok = await askConfirm({
                title: 'Limpar histórico de execuções?',
                message: `Deseja excluir permanentemente todos os ${executions.length} registro(s) de execução salvos?`,
                confirmLabel: 'Limpar histórico',
              });
              if (!ok) return;
              await api.clearExecutions();
              setExecutions([]);
              notify('Histórico de execuções limpo.');
            }}
          />
        )}

        {view === 'credentials' && (
          <CredentialsView
            credentials={credentials}
            onSave={async (cred) => {
              await api.saveCredential(cred);
              setCredentials(await api.listCredentials());
              notify('Credencial salva com sucesso!');
            }}
            onSeedExamples={async () => {
              const res = await api.seedExampleCredentials();
              setCredentials(res.credentials);
              notify(
                res.added > 0
                  ? `${res.added} credencial(is) de exemplo adicionada(s)!`
                  : 'Todas as credenciais de exemplo já estão cadastradas.'
              );
            }}
            onDelete={async (id) => {
              const target = credentials.find((c) => c.id === id);
              const ok = await askConfirm({
                title: 'Excluir credencial?',
                message: `Tem certeza que deseja excluir a credencial "${target?.name || id}"? Fluxos que dependem dela deixarão de autenticar automaticamente.`,
                confirmLabel: 'Excluir credencial',
              });
              if (!ok) return;
              await api.deleteCredential(id);
              setCredentials(await api.listCredentials());
              notify('Credencial removida.');
            }}
          />
        )}
        {view === 'profile' && (
          <ProfileView
            settings={settings}
            status={systemStatus}
            apiKeys={apiKeys}
            endpoints={endpoints}
            variables={variables}
            onPreviewAppearance={(appearance) => {
              setSettings((prev) => ({ ...prev, appearance }));
            }}
            onSaveSettings={async (next) => {
              const saved = await api.saveSettings(next);
              setSettings(saved);
              setSystemStatus(await api.getSystemStatus());
              notify('Perfil, tema e configurações do sistema salvos!');
            }}
            onChangePassword={async (currentPassword, newPassword) => {
              const res = await api.changePassword(currentPassword, newPassword);
              setSettings(res.settings);
              notify('Senha da conta atualizada com sucesso!');
            }}
            onCreateApiKey={async (payload) => {
              const created = await api.createApiKey(payload);
              setApiKeys(await api.listApiKeys());
              notify(`Chave de API "${created.record.name}" gerada!`);
              return created;
            }}
            onVerifyApiKey={async (token) => {
              try {
                const res = await api.verifyApiKey(token);
                setApiKeys(await api.listApiKeys());
                return res;
              } catch (err) {
                return { valid: false, reason: (err as Error).message };
              }
            }}
            onRevokeApiKey={async (id) => {
              const target = apiKeys.find((k) => k.id === id);
              const ok = await askConfirm({
                title: 'Revogar chave de API?',
                message: `Tem certeza que deseja revogar "${target?.name || id}"? Qualquer script ou integração usando esta chave perderá acesso imediatamente.`,
                confirmLabel: 'Revogar chave',
              });
              if (!ok) return;
              await api.deleteApiKey(id);
              setApiKeys(await api.listApiKeys());
              notify('Chave de API revogada.');
            }}
            onRefreshEndpoints={async () => {
              setEndpoints(await api.listEndpoints().catch(() => []));
            }}
            onOpenWorkflowById={(workflowId) => {
              const found = workflows.find((w) => w.id === workflowId);
              if (found) openWorkflowInEditor(found);
            }}
            onSaveVariable={async (item) => {
              await api.saveVariable(item);
              setVariables(await api.listVariables());
              notify('Variável global salva!');
            }}
            onSeedVariables={async () => {
              const res = await api.seedExampleVariables();
              setVariables(res.variables);
              notify(
                res.added > 0
                  ? `${res.added} variável(is) de exemplo adicionada(s)!`
                  : 'Todas as variáveis de exemplo já estão cadastradas.'
              );
            }}
            onDeleteVariable={async (id) => {
              const target = variables.find((v) => v.id === id);
              const ok = await askConfirm({
                title: 'Excluir variável global?',
                message: `Tem certeza que deseja remover "{{ $vars.${target?.key || id} }}"?`,
                confirmLabel: 'Excluir',
              });
              if (!ok) return;
              await api.deleteVariable(id);
              setVariables(await api.listVariables());
              notify('Variável global removida.');
            }}
            onRefreshStatus={async () => {
              const [st, keys, eps, vars] = await Promise.all([
                api.getSystemStatus(),
                api.listApiKeys().catch(() => []),
                api.listEndpoints().catch(() => []),
                api.listVariables().catch(() => []),
              ]);
              setSystemStatus(st);
              setApiKeys(keys);
              setEndpoints(eps);
              setVariables(vars);
              notify('Status do servidor atualizado.');
            }}
            onSyncScheduler={async () => {
              const res = await api.syncScheduler();
              setSystemStatus(await api.getSystemStatus());
              notify(`Agendador sincronizado (${res.scheduledJobs} job(s) ativos).`);
            }}
            onPauseAll={async () => {
              const ok = await askConfirm({
                title: 'Pausar todos os fluxos ativos?',
                message: 'Todos os projetos ativos terão Webhooks e agendamentos Cron desativados imediatamente.',
                confirmLabel: 'Pausar todos',
              });
              if (!ok) return;
              const res = await api.pauseAllWorkflows();
              const [wfs, st] = await Promise.all([api.listWorkflows(), api.getSystemStatus()]);
              setWorkflows(wfs);
              setSystemStatus(st);
              setWorkflowActive(false);
              notify(`${res.paused} projeto(s) pausado(s).`);
            }}
            onExportBackup={async () => {
              const data = await api.exportBackup();
              const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
              const url = URL.createObjectURL(blob);
              const a = document.createElement('a');
              a.href = url;
              a.download = `autoti-backup-${new Date().toISOString().slice(0, 10)}.json`;
              a.click();
              URL.revokeObjectURL(url);
              notify('Backup JSON exportado com sucesso!');
            }}
            onRestoreBackup={async (data) => {
              const ok = await askConfirm({
                title: 'Restaurar backup do sistema?',
                message: 'Projetos, credenciais e configurações contidos no arquivo serão importados e atualizados no servidor.',
                confirmLabel: 'Restaurar backup',
              });
              if (!ok) return;
              const res = await api.restoreBackup(data);
              const [wfs, creds, cfg, st] = await Promise.all([
                api.listWorkflows(),
                api.listCredentials(),
                api.getSettings(),
                api.getSystemStatus(),
              ]);
              setWorkflows(wfs);
              setCredentials(creds);
              setSettings(cfg);
              setSystemStatus(st);
              notify(
                `Backup restaurado: ${res.restoredWorkflows} projeto(s) e ${res.restoredCredentials} credencial(is).`
              );
            }}
            onClearExecutions={async () => {
              if (executions.length === 0) {
                notify('O histórico de execuções já está vazio.');
                return;
              }
              const ok = await askConfirm({
                title: 'Limpar todo o histórico de execuções?',
                message: `Deseja excluir permanentemente todos os ${executions.length} registro(s) de execução salvos?`,
                confirmLabel: 'Limpar histórico',
              });
              if (!ok) return;
              await api.clearExecutions();
              setExecutions([]);
              setSystemStatus(await api.getSystemStatus());
              notify('Histórico de execuções limpo.');
            }}
          />
        )}
        </main>
      </div>

      <CommandPalette
        open={commandOpen}
        onClose={() => setCommandOpen(false)}
        workflows={workflows}
        isDark={settings.appearance.mode === 'dark'}
        onOpenWorkflow={openWorkflowInEditor}
        onNavigate={(target) => {
          if (target === 'profile') openProfileView();
          else navigateWorkspace(target);
        }}
        onCreateWorkflow={() => {
          setView('home');
          setCreateModalOpen(true);
        }}
        onToggleTheme={async () => {
          const nextMode = settings.appearance.mode === 'dark' ? 'light' : 'dark';
          const nextSettings: AppSettings = {
            ...settings,
            appearance: { ...settings.appearance, mode: nextMode },
          };
          setSettings(nextSettings);
          try {
            await api.saveSettings(nextSettings);
          } catch {
            // ignore
          }
        }}
        onLogout={handleLogout}
      />

      <ConfirmModal dialog={confirmDialog} onCancel={cancelConfirm} />

      {/* Toast */}
      {toast && (
        <div
          className={`ui-toast-in fixed bottom-5 right-5 z-50 rounded-lg border px-4 py-2.5 text-xs font-semibold shadow-lg ${
            toast.type === 'ok'
              ? 'border-[#348315] bg-[#141D13] text-[#D8E987]'
              : 'border-[#B91C1C] bg-[#FEF2F2] text-[#991B1B]'
          }`}
        >
          {toast.text}
        </div>
      )}
    </div>
  );
}
