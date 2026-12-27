import fs from 'node:fs';
import path from 'node:path';
import {
  DEFAULT_POLICY,
  INITIAL_ACTIVITY,
  INITIAL_APPROVALS,
  INITIAL_FINDINGS,
  INITIAL_GOALS,
  INITIAL_PROVIDERS,
  INITIAL_ROUTING,
  INITIAL_WORKERS,
} from '../src/data/seedData.ts';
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
} from '../src/types/artex.ts';

export interface ArtexStoreState {
  version: number;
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
  goalSeq: number;
  simCursor: number;
  triggerCursor: number;
  updatedAt: string;
}

const DATA_DIR = path.resolve(process.cwd(), 'data');
const STORE_PATH = path.join(DATA_DIR, 'artex-state.json');

const INITIAL_NOTIFICATIONS: GuardrailNotification[] = [
  {
    id: 'ntf-1',
    timestamp: '15:57:42',
    severity: 'warning',
    title: 'worker-02 paused at approval gate',
    message: 'Mutating POST probe to hooks.staging.acme.test scored 72/100.',
    workerId: 'worker-02',
    approvalId: 'APR-204',
    read: false,
  },
  {
    id: 'ntf-2',
    timestamp: '15:58:09',
    severity: 'warning',
    title: 'worker-01 exceeded risk ceiling',
    message: 'Concurrent refresh-token replay check scored 63/100.',
    workerId: 'worker-01',
    approvalId: 'APR-205',
    read: false,
  },
];

export const DEFAULT_INTEGRATIONS: SystemIntegrations = {
  assetSync: [
    {
      id: 'sync-dns',
      name: 'DNS & TLS SAN Enumeration',
      target: '*.staging.acme.test',
      lastSync: '2026-12-26 15:40',
      nodesSynced: 6,
      enabled: true,
    },
    {
      id: 'sync-k8s',
      name: 'Kubernetes Ingress Inventory',
      target: 'staging-cluster / ingress-nginx',
      lastSync: '2026-12-26 15:18',
      nodesSynced: 4,
      enabled: true,
    },
    {
      id: 'sync-openapi',
      name: 'OpenAPI Route Sync',
      target: 'https://api.staging.acme.test/openapi.json',
      lastSync: '2026-12-26 14:55',
      nodesSynced: 12,
      enabled: true,
    },
  ],
  mcpServers: [
    {
      id: 'mcp-proxy',
      name: 'Recording Proxy MCP',
      transport: 'stdio / local socket',
      tools: 6,
      desc: 'Provides structured lookup and replay access over captured HTTP request/response pairs.',
      enabled: true,
    },
    {
      id: 'mcp-graph',
      name: 'Asset Graph MCP',
      transport: 'stdio / local socket',
      tools: 8,
      desc: 'Reads and anchors hosts, services, endpoints, and task exploration edges.',
      enabled: true,
    },
    {
      id: 'mcp-browser',
      name: 'Browser Extension MCP',
      transport: 'ws://127.0.0.1:9442',
      tools: 5,
      desc: 'Drives isolated Chromium tabs to verify OAuth redirects, cookies, and authenticated flows.',
      enabled: true,
    },
    {
      id: 'mcp-policy',
      name: 'Policy Gate MCP',
      transport: 'stdio / read-only',
      tools: 3,
      desc: 'Evaluates proposed scope targets and argv prefixes prior to sandbox invocation.',
      enabled: true,
    },
  ],
  skills: [
    {
      id: 'sk-idor',
      name: 'Multi-Tenant IDOR Verification',
      phase: 'Execute / Verify',
      desc: 'Compares object-level authorization responses between Tenant A and Tenant B sessions and records HTTP proof pairs.',
      enabled: true,
    },
    {
      id: 'sk-oauth',
      name: 'OAuth2 Redirect & Refresh Audit',
      phase: 'Execute',
      desc: 'Checks redirect_uri normalization, state entropy, and refresh-token reuse revocation windows.',
      enabled: true,
    },
    {
      id: 'sk-ssrf',
      name: 'SSRF Egress Filter Check',
      phase: 'Gated',
      desc: 'Validates loopback, RFC1918, and link-local blocking on outbound webhook endpoints.',
      enabled: true,
    },
    {
      id: 'sk-ingress',
      name: 'Ingress Port & Header Baseline',
      phase: 'Observe',
      desc: 'Enumerates exposed TLS services, diagnostic routes, and missing transport security headers.',
      enabled: true,
    },
  ],
  notificationChannels: {
    inApp: true,
    webhook: false,
    email: false,
  },
  chatbots: [
    {
      id: 'bot-slack',
      name: 'Slack Security Ops',
      target: '#artex-approvals',
      desc: 'Routes paused guardrail approvals and high-severity verified findings to Slack.',
      enabled: true,
    },
    {
      id: 'bot-telegram',
      name: 'Telegram Alert Bot',
      target: 'On-call group',
      desc: 'Sends concise approve/reject alerts when risk scores cross your gate threshold.',
      enabled: false,
    },
    {
      id: 'bot-webhook',
      name: 'Custom Webhook Bridge',
      target: 'Internal SIEM / SOAR endpoint',
      desc: 'Dispatches structured JSON events for human-in-the-loop audit pipelines.',
      enabled: false,
    },
  ],
};

function computeNextGoalSeq(goals: TestingGoal[]): number {
  let maxNum = goals.length;
  for (const g of goals) {
    const match = g.id.match(/^goal-(\d+)$/);
    if (match) {
      const n = Number(match[1]);
      if (Number.isFinite(n) && n > maxNum) maxNum = n;
    }
  }
  return maxNum + 1;
}

function createSeedState(): ArtexStoreState {
  return {
    version: 2,
    goals: structuredClone(INITIAL_GOALS),
    workers: structuredClone(INITIAL_WORKERS),
    activity: structuredClone(INITIAL_ACTIVITY),
    approvals: structuredClone(INITIAL_APPROVALS),
    notifications: structuredClone(INITIAL_NOTIFICATIONS),
    findings: structuredClone(INITIAL_FINDINGS),
    policy: structuredClone(DEFAULT_POLICY),
    providers: structuredClone(INITIAL_PROVIDERS),
    routing: structuredClone(INITIAL_ROUTING),
    integrations: structuredClone(DEFAULT_INTEGRATIONS),
    goalSeq: computeNextGoalSeq(INITIAL_GOALS),
    simCursor: 0,
    triggerCursor: 0,
    updatedAt: new Date().toISOString(),
  };
}

let memoryState: ArtexStoreState | null = null;

function persistToDisk(state: ArtexStoreState): void {
  fs.mkdirSync(DATA_DIR, { recursive: true });
  const tempPath = `${STORE_PATH}.${process.pid}.tmp`;
  fs.writeFileSync(tempPath, JSON.stringify(state, null, 2), 'utf8');
  fs.renameSync(tempPath, STORE_PATH);
}

export function getState(): ArtexStoreState {
  if (memoryState) return memoryState;

  try {
    if (fs.existsSync(STORE_PATH)) {
      const raw = JSON.parse(fs.readFileSync(STORE_PATH, 'utf8')) as Partial<ArtexStoreState>;
      if (raw && (raw.version === 1 || raw.version === 2) && Array.isArray(raw.goals) && raw.policy) {
        let migrated = false;
        const loaded = raw as ArtexStoreState;

        if (!loaded.integrations || typeof loaded.integrations !== 'object') {
          loaded.integrations = structuredClone(DEFAULT_INTEGRATIONS);
          migrated = true;
        } else {
          if (!Array.isArray(loaded.integrations.assetSync)) {
            loaded.integrations.assetSync = structuredClone(DEFAULT_INTEGRATIONS.assetSync);
            migrated = true;
          }
          if (!Array.isArray(loaded.integrations.mcpServers)) {
            loaded.integrations.mcpServers = structuredClone(DEFAULT_INTEGRATIONS.mcpServers);
            migrated = true;
          }
          if (!Array.isArray(loaded.integrations.skills)) {
            loaded.integrations.skills = structuredClone(DEFAULT_INTEGRATIONS.skills);
            migrated = true;
          }
          if (!loaded.integrations.notificationChannels) {
            loaded.integrations.notificationChannels = structuredClone(
              DEFAULT_INTEGRATIONS.notificationChannels,
            );
            migrated = true;
          }
          if (!Array.isArray(loaded.integrations.chatbots)) {
            loaded.integrations.chatbots = structuredClone(DEFAULT_INTEGRATIONS.chatbots);
            migrated = true;
          }
        }

        if (typeof loaded.goalSeq !== 'number' || !Number.isFinite(loaded.goalSeq)) {
          loaded.goalSeq = computeNextGoalSeq(loaded.goals);
          migrated = true;
        }

        if (loaded.version !== 2) {
          loaded.version = 2;
          migrated = true;
        }

        memoryState = loaded;
        if (migrated) persistToDisk(memoryState);
        return memoryState;
      }
    }
  } catch (err) {
    console.warn('Could not read persisted ARTEX state, re-seeding:', err);
  }

  memoryState = createSeedState();
  persistToDisk(memoryState);
  return memoryState;
}

export function mutateState(updater: (state: ArtexStoreState) => void): ArtexStoreState {
  const state = getState();
  updater(state);
  state.updatedAt = new Date().toISOString();
  persistToDisk(state);
  return state;
}

export function formatTimeStamp(date = new Date()): string {
  return `${String(date.getHours()).padStart(2, '0')}:${String(date.getMinutes()).padStart(2, '0')}:${String(date.getSeconds()).padStart(2, '0')}`;
}

export function buildServerContextSnapshot(state: ArtexStoreState): string {
  return JSON.stringify({
    goals: state.goals.map((g) => ({
      id: g.id,
      title: g.title,
      target: g.target,
      status: g.status,
      intents: `${g.intentsCompleted}/${g.intentsTotal}`,
      turns: g.turnsUsed,
    })),
    workers: state.workers.map((w) => ({
      id: w.id,
      status: w.status,
      lastTool: w.lastTool,
      intent: w.currentIntent,
      rps: w.requestsPerSec,
    })),
    pendingApprovals: state.approvals
      .filter((a) => a.status === 'pending')
      .map((a) => ({
        id: a.id,
        workerId: a.workerId,
        target: a.targetHost,
        riskScore: a.riskScore,
        boundary: a.policyBoundary,
        command: (a.modifiedArgv ?? a.argv).join(' '),
      })),
    findings: state.findings.map((f) => ({
      id: f.id,
      title: f.title,
      severity: f.severity,
      cvss: f.cvss,
      status: f.status,
      endpoint: f.endpoint,
      cwe: f.cwe,
    })),
    policySummary: {
      allowScope: state.policy.scopeRules
        .filter((r) => r.enabled && r.kind === 'allow')
        .map((r) => r.pattern),
      denyScope: state.policy.scopeRules
        .filter((r) => r.enabled && r.kind === 'deny')
        .map((r) => r.pattern),
      argvRulesCount: state.policy.argvRules.filter((r) => r.enabled).length,
      riskThresholds: {
        autoApproveMax: state.policy.riskGates.autoApproveMaxRisk,
        requireApprovalMin: state.policy.riskGates.requireApprovalMinRisk,
        hardBlockMin: state.policy.riskGates.hardBlockMinRisk,
      },
      maxRpsPerHost: state.policy.budgets.maxRpsPerHost,
    },
    integrations: {
      enabledMcpServers: state.integrations.mcpServers.filter((m) => m.enabled).length,
      enabledSkills: state.integrations.skills.filter((s) => s.enabled).length,
      enabledSyncConnectors: state.integrations.assetSync.filter((c) => c.enabled).length,
    },
  });
}
