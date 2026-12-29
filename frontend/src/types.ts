import type { Node, Edge } from '@xyflow/react';

export interface NodeCategory {
  id: string;
  label: string;
  color: string;
}

export interface NodeFieldDef {
  name: string;
  label: string;
  type: 'text' | 'number' | 'password' | 'select' | 'textarea' | 'code' | 'checkbox' | 'credential';
  options?: string[];
  placeholder?: string;
  help?: string;
  language?: string;
  credentialType?: string;
}

export interface NodeCatalogItem {
  type: string;
  label: string;
  category: string;
  icon: string;
  description: string;
  isTrigger?: boolean;
  inputs: number;
  outputs: string[];
  defaults: Record<string, unknown>;
  fields: NodeFieldDef[];
}

export interface OpsNodeData extends Record<string, unknown> {
  nodeType: string;
  label: string;
  config: Record<string, unknown>;
  executionStep?: ExecutionStep | null;
  pinEnabled?: boolean;
  pinnedOutput?: unknown;
  text?: string;
  color?: 'yellow' | 'green' | 'blue' | 'gray';
}

export type OpsFlowNode = Node<OpsNodeData>;

export interface PortalFieldDef {
  name: string;
  label: string;
  type?: 'text' | 'textarea' | 'select' | 'number' | 'email';
  required?: boolean;
  placeholder?: string;
  options?: string[];
}

export interface WorkflowSettings {
  portalEnabled?: boolean;
  portalCategory?: string;
  portalDescription?: string;
  portalFields?: PortalFieldDef[];
  dedupEnabled?: boolean;
  cooldownMinutes?: number;
  dedupKeyTemplate?: string;
}

export interface WorkflowRecord {
  id: string;
  name: string;
  description: string;
  active: boolean;
  tags: string[];
  nodes: OpsFlowNode[];
  edges: Edge[];
  settings?: WorkflowSettings;
  createdAt: string;
  updatedAt: string;
}

export interface ExecutionStep {
  nodeId: string;
  label: string;
  nodeType: string;
  status: 'success' | 'error' | 'skipped' | 'waiting_approval';
  durationMs: number;
  input: unknown;
  output: unknown;
  branch?: string | null;
  logs: string[];
  error: string | null;
  executedAt: string;
}

export interface ExecutionRecord {
  id: string;
  workflowId: string;
  workflowName: string;
  triggerSource: 'manual' | 'webhook' | 'cron' | 'form' | 'imap' | 'sub_workflow' | 'portal';
  status: 'success' | 'error' | 'waiting_approval' | 'suppressed';
  error: string | null;
  dryRun?: boolean;
  startedAt: string;
  finishedAt: string;
  durationMs: number;
  steps: ExecutionStep[];
  nodeResults: Record<string, ExecutionStep>;
}

export interface CredentialRecord {
  id: string;
  name: string;
  type:
    | 'smtp'
    | 'ssh'
    | 'ldap'
    | 'itsm'
    | 'zabbix'
    | 'telegram'
    | 'whatsapp'
    | 'github'
    | 'm365'
    | 'proxmox'
    | 'ai'
    | 'generic';
  data: Record<string, string>;
  createdAt?: string;
  updatedAt?: string;
}

export interface TemplateItem {
  id: string;
  category?: 'infra' | 'servicedesk' | 'acessos' | 'seguranca' | 'gestao';
  name: string;
  description: string;
  tags: string[];
  nodes: OpsFlowNode[];
  edges: Edge[];
}

export interface UserProfile {
  name: string;
  username?: string;
  role: string;
  email: string;
  organization: string;
}

export interface SecurityConfig {
  requireApiKey: boolean;
  hasPassword?: boolean;
  passwordUpdatedAt?: string;
}

export interface SystemConfig {
  baseUrl: string;
  timezone: string;
  schedulerEnabled: boolean;
  maxStepsPerRun: number;
  defaultTimeoutMs: number;
  executionRetention: number;
}

export interface AppearanceConfig {
  mode: 'light' | 'dark';
  preset: string;
  primary: string;
  primaryDark: string;
  accentSoft: string;
  border: string;
  appName: string;
  logoLight: string;
  logoDark: string;
  fontFamily?: 'geist' | 'inter' | 'jakarta' | 'ibm' | 'space' | 'mono' | 'serif';
  fontScale?: 'compact' | 'normal' | 'large';
  radius?: 'sharp' | 'soft' | 'rounded' | 'pill';
  surfaceStyle?: 'bordered' | 'elevated' | 'flat' | 'crisp';
  density?: 'compact' | 'normal' | 'spacious';
  bgTone?: 'organic' | 'neutral' | 'warm' | 'slate';
  edgeType?: 'default' | 'smoothstep' | 'straight';
  edgeAnimated?: boolean;
}

export interface AppSettings {
  profile: UserProfile;
  system: SystemConfig;
  appearance: AppearanceConfig;
  security?: SecurityConfig;
}

export interface ApiKeyRecord {
  id: string;
  name: string;
  prefix: string;
  scope: 'full' | 'execute' | 'readonly';
  expiresAt: string | null;
  createdAt: string;
  lastUsedAt: string | null;
  status: 'active' | 'expired';
}

export interface DiscoveredEndpoint {
  id: string;
  kind: 'webhook' | 'form' | 'cron';
  method: string;
  path: string;
  url: string;
  workflowId: string;
  workflowName: string;
  nodeLabel: string;
  active: boolean;
}

export interface SystemStatus {
  hostname: string;
  platform: string;
  osRelease: string;
  nodeVersion: string;
  uptimeSeconds: number;
  memoryRssMb: number;
  totalMemMb: number;
  freeMemMb: number;
  dataDir: string;
  storageEngine?: string;
  encryption?: string;
  queue?: {
    running: number;
    queued: number;
    maxConcurrent: number;
    activeExecutions: Array<{
      executionId: string;
      workflowId: string;
      workflowName: string;
      startedAt: string;
    }>;
  };
  schedulerEnabled: boolean;
  scheduledJobs: string[];
  counts: {
    workflows: number;
    activeWorkflows: number;
    executions: number;
    credentials: number;
    variables?: number;
    assets?: number;
    expiringAssets?: number;
    pendingApprovals?: number;
    auditLogs?: number;
  };
  timestamp: string;
}

export interface OnboardingPayload {
  role: string;
  organization?: string;
  useCases: string[];
  teamSize: string;
  primaryGoal: string;
  selectedTemplates: string[];
}

export interface AuthUser {
  id: string;
  name: string;
  username: string;
  email: string;
  role: string;
  organization: string;
  onboardingCompleted: boolean;
  onboarding: Partial<OnboardingPayload> & { completedAt?: string };
  createdAt: string;
  updatedAt: string;
  lastLoginAt?: string;
}

export interface AuthStatus {
  needsSetup: boolean;
  authenticated: boolean;
  onboardingRequired: boolean;
  user: AuthUser | null;
}

export interface GlobalVariableRecord {
  id: string;
  key: string;
  value: string;
  scope: 'global' | 'producao' | 'homologacao';
  description: string;
  secret: boolean;
  createdAt?: string;
  updatedAt?: string;
}

export interface AssetRecord {
  id: string;
  name: string;
  category: 'servidor' | 'dominio' | 'ssl' | 'licenca' | 'contrato' | 'rede';
  identifier: string;
  owner: string;
  vendor: string;
  environment: 'producao' | 'homologacao' | 'interno';
  status: 'ativo' | 'manutencao' | 'critico' | 'inativo';
  expiresAt: string;
  costMonthly: number;
  notes: string;
  slug?: string;
  templateVar?: string;
  usedByWorkflows?: Array<{ id: string; name: string; active: boolean }>;
  createdAt?: string;
  updatedAt?: string;
}

export interface PortalActionRecord {
  workflowId: string;
  name: string;
  description: string;
  category: string;
  active: boolean;
  explicitPortal: boolean;
  fields: PortalFieldDef[];
  nodeCount: number;
  updatedAt: string;
}

export interface MaintenanceWindowRecord {
  id: string;
  name: string;
  days: number[];
  startTime: string;
  endTime: string;
  mode: 'block_destructive' | 'silence_alerts' | 'block_all';
  active: boolean;
  notes: string;
  createdAt?: string;
  updatedAt?: string;
}

export interface DedupEntryRecord {
  dedupKey: string;
  workflowId: string;
  workflowName: string;
  lastFiredAt: string;
  expiresAt: string;
  suppressedCount: number;
  status: string;
}

export type GlpiTicketStatus = 'open' | 'triage' | 'in_progress' | 'waiting' | 'resolved';

export interface GlpiTimelineEvent {
  id: string;
  type: 'created' | 'status' | 'comment';
  actor: string;
  message: string;
  fromStatus?: GlpiTicketStatus;
  toStatus?: GlpiTicketStatus;
  at: string;
}

export interface GlpiTicketRecord {
  id: string;
  ticketNumber: string;
  title: string;
  description: string;
  status: GlpiTicketStatus;
  priority: 'baixa' | 'media' | 'alta' | 'critica';
  category: string;
  requester: string;
  assignee: string;
  workflowId?: string;
  workflowName?: string;
  executionId?: string;
  externalUrl?: string;
  slaDueAt?: string;
  timeline: GlpiTimelineEvent[];
  createdAt: string;
  updatedAt: string;
}

export interface ApprovalRecord {
  id: string;
  title: string;
  description: string;
  category: 'infra' | 'acesso' | 'seguranca' | 'mudanca' | 'financeiro';
  priority: 'baixa' | 'media' | 'alta' | 'critica';
  status: 'pending' | 'approved' | 'rejected';
  requestedBy: string;
  workflowId?: string;
  workflowName?: string;
  executionId?: string;
  nodeId?: string;
  payload: Record<string, unknown>;
  decidedBy?: string;
  decidedAt?: string;
  decisionNote?: string;
  createdAt: string;
}

export interface AuditLogRecord {
  id: string;
  timestamp: string;
  actor: string;
  action: string;
  category: 'workflow' | 'execution' | 'credential' | 'variable' | 'asset' | 'approval' | 'system';
  target: string;
  details: string;
  severity: 'info' | 'warning' | 'critical';
}
