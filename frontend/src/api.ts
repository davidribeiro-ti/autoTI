import type {
  ApiKeyRecord,
  AppSettings,
  ApprovalRecord,
  AssetRecord,
  AuditLogRecord,
  AuthStatus,
  AuthUser,
  CredentialRecord,
  DedupEntryRecord,
  DiscoveredEndpoint,
  ExecutionRecord,
  ExecutionStep,
  GlpiTicketRecord,
  GlpiTicketStatus,
  GlobalVariableRecord,
  MaintenanceWindowRecord,
  NodeCatalogItem,
  NodeCategory,
  OnboardingPayload,
  OpsFlowNode,
  PortalActionRecord,
  SystemStatus,
  TemplateItem,
  WorkflowRecord,
} from './types';

export class ApiError extends Error {
  status: number;
  code?: string;
  constructor(message: string, status: number, code?: string) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
  }
}

async function request<T>(url: string, options?: RequestInit): Promise<T> {
  const res = await fetch(url, {
    credentials: 'include',
    headers: { 'Content-Type': 'application/json', ...(options?.headers || {}) },
    ...options,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new ApiError(data.error || `Erro HTTP ${res.status}`, res.status, data.code);
  }
  return data as T;
}

export const api = {
  getAuthStatus: () => request<AuthStatus>('/api/auth/status'),
  setupAdmin: (payload: {
    name: string;
    username: string;
    email?: string;
    password: string;
    organization?: string;
  }) =>
    request<{ ok: boolean; user: AuthUser; token: string; onboardingRequired: boolean }>(
      '/api/auth/setup',
      { method: 'POST', body: JSON.stringify(payload) }
    ),
  login: (payload: { identifier: string; password: string }) =>
    request<{ ok: boolean; user: AuthUser; token: string; onboardingRequired: boolean }>(
      '/api/auth/login',
      { method: 'POST', body: JSON.stringify(payload) }
    ),
  logout: () => request<{ ok: boolean }>('/api/auth/logout', { method: 'POST' }),
  completeOnboarding: (payload: OnboardingPayload) =>
    request<{ ok: boolean; user: AuthUser; importedWorkflows: WorkflowRecord[] }>(
      '/api/auth/onboarding',
      { method: 'POST', body: JSON.stringify(payload) }
    ),
  cancelExecution: (id: string) =>
    request<{ ok: boolean; cancelled: boolean; state: string }>(
      `/api/executions/${encodeURIComponent(id)}/cancel`,
      { method: 'POST' }
    ),
  getNodes: () => request<{ categories: NodeCategory[]; nodes: NodeCatalogItem[] }>('/api/nodes'),
  testNode: (node: OpsFlowNode, input: unknown, nodesContext: Record<string, unknown>) =>
    request<ExecutionStep>('/api/nodes/test', {
      method: 'POST',
      body: JSON.stringify({ node, input, nodesContext }),
    }),
  getTemplates: () => request<TemplateItem[]>('/api/templates'),
  listWorkflows: () => request<WorkflowRecord[]>('/api/workflows'),
  createWorkflow: (wf: Partial<WorkflowRecord>) =>
    request<WorkflowRecord>('/api/workflows', { method: 'POST', body: JSON.stringify(wf) }),
  saveWorkflow: (id: string, wf: Partial<WorkflowRecord>) =>
    request<WorkflowRecord>(`/api/workflows/${id}`, { method: 'PUT', body: JSON.stringify(wf) }),
  deleteWorkflow: (id: string) =>
    request<{ ok: boolean }>(`/api/workflows/${id}`, { method: 'DELETE' }),
  executeWorkflow: (
    id: string,
    workflow: Partial<WorkflowRecord>,
    payload?: unknown,
    options?: { dryRun?: boolean }
  ) =>
    request<ExecutionRecord>(`/api/workflows/${id}/execute`, {
      method: 'POST',
      body: JSON.stringify({ workflow, payload, dryRun: Boolean(options?.dryRun) }),
    }),
  listExecutions: (workflowId?: string) =>
    request<ExecutionRecord[]>(`/api/executions${workflowId ? `?workflowId=${encodeURIComponent(workflowId)}` : ''}`),
  seedExampleExecutions: () =>
    request<{ ok: boolean; added: number; executions: ExecutionRecord[] }>('/api/executions/seed', {
      method: 'POST',
    }),
  clearExecutions: (workflowId?: string) =>
    request<{ ok: boolean; removed: number }>(
      `/api/executions${workflowId ? `?workflowId=${encodeURIComponent(workflowId)}` : ''}`,
      { method: 'DELETE' }
    ),
  listCredentials: () => request<CredentialRecord[]>('/api/credentials'),
  saveCredential: (cred: Partial<CredentialRecord>) =>
    request<CredentialRecord>('/api/credentials', { method: 'POST', body: JSON.stringify(cred) }),
  seedExampleCredentials: () =>
    request<{ ok: boolean; added: number; credentials: CredentialRecord[] }>('/api/credentials/seed', {
      method: 'POST',
    }),
  deleteCredential: (id: string) =>
    request<{ ok: boolean }>(`/api/credentials/${id}`, { method: 'DELETE' }),
  getSettings: () => request<AppSettings>('/api/settings'),
  saveSettings: (settings: Partial<AppSettings>) =>
    request<AppSettings>('/api/settings', { method: 'PUT', body: JSON.stringify(settings) }),
  changePassword: (currentPassword: string, newPassword: string) =>
    request<{ ok: boolean; settings: AppSettings }>('/api/account/password', {
      method: 'POST',
      body: JSON.stringify({ currentPassword, newPassword }),
    }),
  listApiKeys: () => request<ApiKeyRecord[]>('/api/api-keys'),
  createApiKey: (payload: {
    name: string;
    scope: 'full' | 'execute' | 'readonly';
    expiresInDays?: number;
    customExpiresAt?: string;
  }) =>
    request<{ token: string; record: ApiKeyRecord }>('/api/api-keys', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  verifyApiKey: (token: string) =>
    request<{ valid: boolean; reason: string; key?: ApiKeyRecord }>('/api/api-keys/verify', {
      method: 'POST',
      body: JSON.stringify({ token }),
    }),
  deleteApiKey: (id: string) =>
    request<{ ok: boolean }>(`/api/api-keys/${id}`, { method: 'DELETE' }),
  listEndpoints: () => request<DiscoveredEndpoint[]>('/api/endpoints'),
  getSystemStatus: () => request<SystemStatus>('/api/system/status'),
  syncScheduler: () =>
    request<{ ok: boolean; scheduledJobs: number }>('/api/system/sync-scheduler', { method: 'POST' }),
  pauseAllWorkflows: () =>
    request<{ ok: boolean; paused: number }>('/api/system/pause-all', { method: 'POST' }),
  exportBackup: () => request<Record<string, unknown>>('/api/system/backup'),
  restoreBackup: (backup: unknown) =>
    request<{ ok: boolean; restoredWorkflows: number; restoredCredentials: number }>('/api/system/restore', {
      method: 'POST',
      body: JSON.stringify(backup),
    }),
  listVariables: () => request<GlobalVariableRecord[]>('/api/variables'),
  saveVariable: (item: Partial<GlobalVariableRecord>) =>
    request<GlobalVariableRecord>('/api/variables', { method: 'POST', body: JSON.stringify(item) }),
  seedExampleVariables: () =>
    request<{ ok: boolean; added: number; variables: GlobalVariableRecord[] }>('/api/variables/seed', {
      method: 'POST',
    }),
  deleteVariable: (id: string) =>
    request<{ ok: boolean }>(`/api/variables/${id}`, { method: 'DELETE' }),
  listAssets: () => request<AssetRecord[]>('/api/assets'),
  saveAsset: (asset: Partial<AssetRecord>) =>
    request<AssetRecord>('/api/assets', { method: 'POST', body: JSON.stringify(asset) }),
  seedExampleAssets: () =>
    request<{ ok: boolean; added: number; assets: AssetRecord[] }>('/api/assets/seed', {
      method: 'POST',
    }),
  deleteAsset: (id: string) =>
    request<{ ok: boolean }>(`/api/assets/${id}`, { method: 'DELETE' }),
  pingAsset: (id: string) =>
    request<{ ok: boolean; latencyMs: number; message: string }>(`/api/assets/${encodeURIComponent(id)}/ping`, {
      method: 'POST',
    }),
  listPortalActions: () => request<PortalActionRecord[]>('/api/portal/actions'),
  runPortalAction: (workflowId: string, fields: Record<string, unknown>, dryRun = false) =>
    request<ExecutionRecord>(`/api/portal/actions/${encodeURIComponent(workflowId)}/run`, {
      method: 'POST',
      body: JSON.stringify({ fields, dryRun }),
    }),
  listMaintenanceWindows: () =>
    request<{ activeNow: MaintenanceWindowRecord | null; windows: MaintenanceWindowRecord[] }>(
      '/api/maintenance-windows'
    ),
  saveMaintenanceWindow: (win: Partial<MaintenanceWindowRecord>) =>
    request<MaintenanceWindowRecord>('/api/maintenance-windows', {
      method: 'POST',
      body: JSON.stringify(win),
    }),
  deleteMaintenanceWindow: (id: string) =>
    request<{ ok: boolean }>(`/api/maintenance-windows/${encodeURIComponent(id)}`, { method: 'DELETE' }),
  listDedupEntries: () => request<DedupEntryRecord[]>('/api/dedup'),
  deleteDedupEntry: (key: string) =>
    request<{ ok: boolean }>(`/api/dedup/${encodeURIComponent(key)}`, { method: 'DELETE' }),
  clearDedupEntries: () => request<{ ok: boolean; removed: number }>('/api/dedup', { method: 'DELETE' }),
  listGlpiTickets: (status?: string) =>
    request<GlpiTicketRecord[]>(
      `/api/glpi-tickets${status && status !== 'all' ? `?status=${encodeURIComponent(status)}` : ''}`
    ),
  saveGlpiTicket: (ticket: Partial<GlpiTicketRecord>) =>
    request<GlpiTicketRecord>('/api/glpi-tickets', {
      method: 'POST',
      body: JSON.stringify(ticket),
    }),
  moveGlpiTicket: (id: string, payload: { status: GlpiTicketStatus; note?: string }) =>
    request<GlpiTicketRecord>(`/api/glpi-tickets/${encodeURIComponent(id)}/status`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),
  addGlpiTicketComment: (id: string, message: string) =>
    request<GlpiTicketRecord>(`/api/glpi-tickets/${encodeURIComponent(id)}/comments`, {
      method: 'POST',
      body: JSON.stringify({ message }),
    }),
  deleteGlpiTicket: (id: string) =>
    request<{ ok: boolean }>(`/api/glpi-tickets/${encodeURIComponent(id)}`, { method: 'DELETE' }),
  listApprovals: (status?: string) =>
    request<ApprovalRecord[]>(`/api/approvals${status ? `?status=${encodeURIComponent(status)}` : ''}`),
  createApproval: (item: Partial<ApprovalRecord>) =>
    request<ApprovalRecord>('/api/approvals', { method: 'POST', body: JSON.stringify(item) }),
  decideApproval: (id: string, payload: { decision: 'approved' | 'rejected'; note?: string; decidedBy?: string }) =>
    request<ApprovalRecord & { resumedExecution?: ExecutionRecord | null }>(`/api/approvals/${id}/decide`, {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  deleteApproval: (id: string) =>
    request<{ ok: boolean }>(`/api/approvals/${id}`, { method: 'DELETE' }),
  listAuditLogs: (limit = 200, category?: string) =>
    request<AuditLogRecord[]>(
      `/api/audit?limit=${limit}${category && category !== 'all' ? `&category=${encodeURIComponent(category)}` : ''}`
    ),
  clearAuditLogs: () => request<{ ok: boolean; removed: number }>('/api/audit', { method: 'DELETE' }),
};
