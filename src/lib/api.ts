import { getIdToken } from './auth';
import type {
  ActivityEvent,
  ApprovalRequest,
  Finding,
  GuardrailNotification,
  ModelProviderProfile,
  RoleRouting,
  SafetyPolicy,
  SystemIntegrations,
  TestingGoal,
  WorkerAgent,
} from '../types/artex';

export interface BackendStateResponse {
  goals: TestingGoal[];
  workers: WorkerAgent[];
  activity: ActivityEvent[];
  approvals: ApprovalRequest[];
  notifications: GuardrailNotification[];
  findings: Finding[];
  policy: SafetyPolicy;
  providers: ModelProviderProfile[];
  routing: RoleRouting;
  integrations: SystemIntegrations;
  updatedAt: string;
}

export class ApiError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.status = status;
  }
}

async function apiFetch<T>(path: string, init: RequestInit = {}): Promise<T> {
  const idToken = await getIdToken();
  if (!idToken) {
    throw new ApiError('Your session expired. Please sign in again.', 401);
  }

  const headers = new Headers(init.headers);
  headers.set('Authorization', `Bearer ${idToken}`);
  if (init.body && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }

  const response = await fetch(path, { ...init, headers });
  const data = (await response.json().catch(() => ({}))) as { error?: string } & T;

  if (!response.ok) {
    throw new ApiError(
      data.error || `Server request failed (${response.status}).`,
      response.status,
    );
  }

  return data;
}

export const artexApi = {
  getState: () => apiFetch<BackendStateResponse>('/api/state'),

  createGoal: (payload: { title: string; target: string; objective: string }) =>
    apiFetch<{ goal: TestingGoal; state: BackendStateResponse }>('/api/goals', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  stepLoop: () =>
    apiFetch<{
      triggered: ApprovalRequest | null;
      event: ActivityEvent | null;
      state: BackendStateResponse;
    }>('/api/loop/step', { method: 'POST' }),

  triggerGuardrail: () =>
    apiFetch<{ approval: ApprovalRequest; state: BackendStateResponse }>(
      '/api/approvals/trigger',
      { method: 'POST' },
    ),

  decideApproval: (
    id: string,
    payload: {
      decision: 'approved' | 'approved_prefix' | 'approved_modified' | 'denied';
      modifiedCommand?: string;
      note?: string;
    },
  ) =>
    apiFetch<{ state: BackendStateResponse }>(
      `/api/approvals/${encodeURIComponent(id)}/decision`,
      {
        method: 'POST',
        body: JSON.stringify(payload),
      },
    ),

  verifyFinding: (id: string) =>
    apiFetch<{ state: BackendStateResponse }>(
      `/api/findings/${encodeURIComponent(id)}/verify`,
      { method: 'POST' },
    ),

  savePolicy: (policy: SafetyPolicy) =>
    apiFetch<{ policy: SafetyPolicy; updatedAt: string }>('/api/policy', {
      method: 'PUT',
      body: JSON.stringify({ policy }),
    }),

  resetPolicy: () =>
    apiFetch<{ policy: SafetyPolicy; updatedAt: string }>('/api/policy/reset', {
      method: 'POST',
    }),

  saveProviders: (providers: ModelProviderProfile[]) =>
    apiFetch<{ providers: ModelProviderProfile[]; updatedAt: string }>(
      '/api/providers',
      {
        method: 'PUT',
        body: JSON.stringify({ providers }),
      },
    ),

  saveRouting: (routing: RoleRouting) =>
    apiFetch<{ routing: RoleRouting; updatedAt: string }>('/api/routing', {
      method: 'PUT',
      body: JSON.stringify({ routing }),
    }),

  saveIntegrations: (integrations: Partial<SystemIntegrations>) =>
    apiFetch<{ integrations: SystemIntegrations; updatedAt: string }>(
      '/api/integrations',
      {
        method: 'PUT',
        body: JSON.stringify({ integrations }),
      },
    ),

  runAssetSync: (id: string) =>
    apiFetch<{ state: BackendStateResponse }>(
      `/api/asset-sync/${encodeURIComponent(id)}/run`,
      { method: 'POST' },
    ),

  testChatbot: (id: string) =>
    apiFetch<{ state: BackendStateResponse }>(
      `/api/chatbots/${encodeURIComponent(id)}/test`,
      { method: 'POST' },
    ),

  markAllNotificationsRead: () =>
    apiFetch<{ notifications: GuardrailNotification[] }>(
      '/api/notifications/read-all',
      { method: 'POST' },
    ),

  markNotificationRead: (id: string) =>
    apiFetch<{ notifications: GuardrailNotification[] }>(
      `/api/notifications/${encodeURIComponent(id)}/read`,
      { method: 'POST' },
    ),

  askAssistant: (messages: { role: 'user' | 'assistant'; content: string }[]) =>
    apiFetch<{ reply: string; model: string }>('/api/assistant', {
      method: 'POST',
      body: JSON.stringify({ messages }),
    }),
};
