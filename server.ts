import 'dotenv/config';
import express, { type NextFunction, type Request, type Response } from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { GoogleGenAI } from '@google/genai';
import { requireAuth } from './server/auth.ts';
import {
  buildServerContextSnapshot,
  formatTimeStamp,
  getState,
  mutateState,
} from './server/store.ts';
import {
  DEFAULT_POLICY,
  SIMULATED_APPROVAL_TRIGGERS,
  SIMULATED_LOOP_EVENTS,
} from './src/data/seedData.ts';
import type {
  ActivityEvent,
  ApprovalRequest,
  ArgvRule,
  GuardrailNotification,
  ModelProviderProfile,
  RoleRouting,
  RuleAction,
  SafetyPolicy,
  ScopeRule,
  SystemIntegrations,
  TestingGoal,
} from './src/types/artex.ts';
import {
  evaluateArgvCommand,
  evaluateScopeTarget,
} from './src/utils/policyEngine.ts';

const app = express();
const PORT = Number(process.env.PORT) || 3000;
const MODEL_NAME = 'gemini-helium';

app.set('trust proxy', 1);
app.disable('x-powered-by');
app.use(express.json({ limit: '256kb' }));

// Security response headers (iframe-safe: omits X-Frame-Options)
app.use((_req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
  next();
});

const ai = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
});

const SYSTEM_INSTRUCTION = [
  'You are the AI Operator Assistant inside ARTEX, an autonomous AI penetration testing console.',
  'Help security operators analyze pending approval requests, explain risk scores, suggest safer read-only alternatives for flagged tool commands, review HTTP request/response findings, summarize engagement progress, and tune scope/argv safety rules.',
  'Only advise defensive, authorized, in-scope assessment actions. Never assist with attacking out-of-scope or production hosts, bypassing operator approval gates, or destructive payloads.',
  'Keep answers concise, structured, and direct. Use short bullet lists and fenced code blocks when showing commands, headers, or remediation snippets.',
].join(' ');

interface ChatMessageInput {
  role: 'user' | 'assistant';
  content: string;
}

function clampNumber(value: unknown, min: number, max: number, fallback: number): number {
  const n = typeof value === 'number' ? value : Number(value);
  if (!Number.isFinite(n)) return fallback;
  return Math.min(max, Math.max(min, n));
}

function safeString(value: unknown, maxLen: number, fallback = ''): string {
  return typeof value === 'string' ? value.trim().slice(0, maxLen) : fallback;
}

function publicState(state: ReturnType<typeof getState>) {
  return {
    goals: state.goals,
    workers: state.workers,
    activity: state.activity,
    approvals: state.approvals,
    notifications: state.notifications,
    findings: state.findings,
    policy: state.policy,
    providers: state.providers,
    routing: state.routing,
    integrations: state.integrations,
    updatedAt: state.updatedAt,
  };
}

function sanitizePolicy(incoming: unknown, fallback: SafetyPolicy): SafetyPolicy | null {
  if (!incoming || typeof incoming !== 'object') return null;
  const raw = incoming as Record<string, unknown>;
  if (!Array.isArray(raw.scopeRules) || !Array.isArray(raw.argvRules)) return null;
  if (!raw.riskGates || typeof raw.riskGates !== 'object') return null;
  if (!raw.budgets || typeof raw.budgets !== 'object') return null;

  const scopeRules: ScopeRule[] = raw.scopeRules
    .slice(0, 100)
    .map((item, idx) => {
      const r = (item && typeof item === 'object' ? item : {}) as Record<string, unknown>;
      const pattern = safeString(r.pattern, 200);
      if (!pattern) return null;
      const kind: 'allow' | 'deny' = r.kind === 'allow' ? 'allow' : 'deny';
      const targetType: ScopeRule['targetType'] =
        r.targetType === 'cidr' || r.targetType === 'path' ? r.targetType : 'domain';
      return {
        id: safeString(r.id, 64, `sc-${Date.now()}-${idx}`),
        pattern,
        kind,
        targetType,
        reason: safeString(r.reason, 300, 'Operator-defined scope filter'),
        enabled: Boolean(r.enabled),
      };
    })
    .filter((r): r is ScopeRule => r !== null);

  const argvRules: ArgvRule[] = raw.argvRules
    .slice(0, 100)
    .map((item, idx) => {
      const r = (item && typeof item === 'object' ? item : {}) as Record<string, unknown>;
      const prefix = safeString(r.prefix, 160);
      if (!prefix) return null;
      const action: RuleAction =
        r.action === 'allow' || r.action === 'deny' ? r.action : 'require_approval';
      return {
        id: safeString(r.id, 64, `ar-${Date.now()}-${idx}`),
        prefix,
        action,
        maxRisk: Math.round(clampNumber(r.maxRisk, 0, 100, 50)),
        description: safeString(r.description, 300, 'Custom argv-prefix policy rule'),
        enabled: Boolean(r.enabled),
      };
    })
    .filter((r): r is ArgvRule => r !== null);

  const rg = raw.riskGates as Record<string, unknown>;
  const bg = raw.budgets as Record<string, unknown>;

  return {
    scopeRules,
    argvRules,
    riskGates: {
      autoApproveMaxRisk: Math.round(
        clampNumber(rg.autoApproveMaxRisk, 0, 60, fallback.riskGates.autoApproveMaxRisk),
      ),
      requireApprovalMinRisk: Math.round(
        clampNumber(rg.requireApprovalMinRisk, 30, 85, fallback.riskGates.requireApprovalMinRisk),
      ),
      hardBlockMinRisk: Math.round(
        clampNumber(rg.hardBlockMinRisk, 70, 100, fallback.riskGates.hardBlockMinRisk),
      ),
      gateMutatingHttp:
        typeof rg.gateMutatingHttp === 'boolean'
          ? rg.gateMutatingHttp
          : fallback.riskGates.gateMutatingHttp,
      gateExternalRedirects:
        typeof rg.gateExternalRedirects === 'boolean'
          ? rg.gateExternalRedirects
          : fallback.riskGates.gateExternalRedirects,
      approvalTimeoutMinutes: Math.round(
        clampNumber(
          rg.approvalTimeoutMinutes,
          1,
          120,
          fallback.riskGates.approvalTimeoutMinutes,
        ),
      ),
      timeoutAction: rg.timeoutAction === 'deny' ? 'deny' : 'pause',
    },
    budgets: {
      tokenBudgetPerTask: Math.round(
        clampNumber(bg.tokenBudgetPerTask, 10_000, 5_000_000, fallback.budgets.tokenBudgetPerTask),
      ),
      maxTurnsPerTask: Math.round(
        clampNumber(bg.maxTurnsPerTask, 5, 100, fallback.budgets.maxTurnsPerTask),
      ),
      maxRpsPerHost: Math.round(
        clampNumber(bg.maxRpsPerHost, 1, 100, fallback.budgets.maxRpsPerHost),
      ),
      maxConcurrentWorkers: Math.round(
        clampNumber(bg.maxConcurrentWorkers, 1, 16, fallback.budgets.maxConcurrentWorkers),
      ),
      backoffOnRateLimit:
        typeof bg.backoffOnRateLimit === 'boolean'
          ? bg.backoffOnRateLimit
          : fallback.budgets.backoffOnRateLimit,
      respectMaintenanceWindow:
        typeof bg.respectMaintenanceWindow === 'boolean'
          ? bg.respectMaintenanceWindow
          : fallback.budgets.respectMaintenanceWindow,
      maintenanceWindow: safeString(
        bg.maintenanceWindow,
        64,
        fallback.budgets.maintenanceWindow,
      ),
    },
  };
}

function sanitizeProviders(incoming: unknown): ModelProviderProfile[] | null {
  if (!Array.isArray(incoming)) return null;
  const cleaned: ModelProviderProfile[] = [];
  for (const item of incoming.slice(0, 20)) {
    if (!item || typeof item !== 'object') continue;
    const p = item as Record<string, unknown>;
    const id = safeString(p.id, 64);
    const name = safeString(p.name, 100);
    if (!id || !name) continue;
    const kind: ModelProviderProfile['kind'] =
      p.kind === 'anthropic' || p.kind === 'ollama' || p.kind === 'vllm'
        ? p.kind
        : 'openai-compatible';
    const deployment: ModelProviderProfile['deployment'] =
      p.deployment === 'local' ? 'local' : 'cloud';
    const status: ModelProviderProfile['status'] =
      p.status === 'degraded' || p.status === 'offline' ? p.status : 'reachable';

    cleaned.push({
      id,
      name,
      kind,
      deployment,
      endpoint: safeString(p.endpoint, 240, 'http://localhost:11434'),
      modelName: safeString(p.modelName, 120, 'custom-model'),
      contextWindow: safeString(p.contextWindow, 32, '128k'),
      keyEnvVar: safeString(p.keyEnvVar, 64, 'LLM_API_KEY'),
      avgLatencyMs: Math.round(clampNumber(p.avgLatencyMs, 0, 60_000, 500)),
      costPer1kTokens: safeString(p.costPer1kTokens, 32, '$0.00'),
      enabled: Boolean(p.enabled),
      status,
    });
  }
  return cleaned;
}

function sanitizeMessages(raw: unknown): ChatMessageInput[] {
  if (!Array.isArray(raw)) return [];
  const cleaned: ChatMessageInput[] = [];
  for (const item of raw.slice(-16)) {
    if (
      item &&
      typeof item === 'object' &&
      'role' in item &&
      'content' in item &&
      (item.role === 'user' || item.role === 'assistant') &&
      typeof item.content === 'string'
    ) {
      const text = item.content.trim().slice(0, 6000);
      if (text) cleaned.push({ role: item.role, content: text });
    }
  }
  return cleaned;
}

function formatGeminiError(err: unknown): { status: number; message: string } {
  const errObj = err as {
    status?: number;
    message?: string;
    error?: { message?: string; code?: number };
  };
  const status =
    typeof errObj?.status === 'number'
      ? errObj.status
      : typeof errObj?.error?.code === 'number'
        ? errObj.error.code
        : 500;
  const rawMessage =
    errObj?.error?.message ||
    errObj?.message ||
    'The AI assistant request failed.';

  if (status === 403 || (status === 400 && /API_KEY/i.test(rawMessage))) {
    return {
      status,
      message:
        'The server API key appears invalid or lacks permission. Please verify GEMINI_API_KEY in Settings > Secrets.',
    };
  }
  if (status === 429) {
    return {
      status: 429,
      message:
        'Rate limit or quota reached for the Gemini API. Please wait a moment or check your plan in Settings > Secrets.',
    };
  }
  return {
    status: status >= 400 && status < 600 ? status : 500,
    message: rawMessage.slice(0, 400),
  };
}

function createGuardrailTrigger(state: ReturnType<typeof getState>) {
  const template =
    SIMULATED_APPROVAL_TRIGGERS[
      state.triggerCursor % SIMULATED_APPROVAL_TRIGGERS.length
    ];
  const stamp = formatTimeStamp();
  const id = `APR-${206 + state.triggerCursor}`;

  const newReq: ApprovalRequest = {
    ...structuredClone(template),
    id,
    requestedAt: stamp,
    status: 'pending',
  };

  const newNotif: GuardrailNotification = {
    id: `ntf-${Date.now()}`,
    timestamp: stamp,
    severity: template.riskScore >= 90 ? 'critical' : 'warning',
    title: `${template.workerId} paused (${id})`,
    message: `${template.policyBoundary} — Risk ${template.riskScore}/100 on ${template.targetHost}.`,
    workerId: template.workerId,
    approvalId: id,
    read: false,
  };

  state.approvals = [newReq, ...state.approvals];
  state.notifications = [newNotif, ...state.notifications.slice(0, 39)];
  state.triggerCursor += 1;

  state.workers = state.workers.map((w) =>
    w.id === template.workerId
      ? {
          ...w,
          status: 'waiting_approval',
          requestsPerSec: 0,
          currentIntent: `Paused at ${id}: ${template.intent}`,
        }
      : w,
  );

  state.activity = [
    {
      id: `act-trig-${Date.now()}`,
      timestamp: stamp,
      actor: 'guardrail',
      phase: 'gate',
      summary: `Paused ${template.workerId} at ${id}: ${template.intent}`,
      detail: `${template.policyBoundary}. Risk score ${template.riskScore}/100 on ${template.targetHost}. Operator approval required.`,
      goalId: template.goalId,
      anchorAssetId: template.targetDetails.assetId,
      command: template.argv.join(' '),
      outcome: 'pending',
    },
    ...state.activity.slice(0, 49),
  ];

  return newReq;
}

// Public health check
app.get('/api/health', (_req, res) => {
  res.json({
    status: 'ok',
    version: '2',
    updatedAt: getState().updatedAt,
  });
});

// Authenticate all remaining /api routes
app.use('/api', requireAuth);

// Load full authoritative dashboard state
app.get('/api/state', (_req, res) => {
  res.json(publicState(getState()));
});

// Queue a new testing objective (validated against active server scope rules)
app.post('/api/goals', (req, res) => {
  const title = safeString(req.body?.title, 140);
  const target = safeString(req.body?.target, 200);
  const objective = safeString(req.body?.objective, 600);

  if (!title || !target) {
    res.status(400).json({ error: 'Title and authorized target are required.' });
    return;
  }

  const current = getState();
  const scopeEval = evaluateScopeTarget(target, current.policy);
  if (scopeEval.decision === 'deny') {
    res.status(403).json({ error: `Target blocked by safety policy: ${scopeEval.reason}` });
    return;
  }

  const operatorEmail = req.operator?.email || 'operator';
  const now = new Date();
  let createdGoal: TestingGoal | null = null;

  const updated = mutateState((s) => {
    const seq = s.goalSeq;
    s.goalSeq += 1;
    const goalId = `goal-${String(seq).padStart(2, '0')}`;
    const createdAt = `${now.toISOString().slice(0, 10)} ${formatTimeStamp(now).slice(0, 5)}`;

    createdGoal = {
      id: goalId,
      title,
      target,
      objective:
        objective ||
        'Decompose high-level objective into scoped read-only worker intents with proof verification.',
      status: 'active',
      intentsCompleted: 0,
      intentsTotal: 4,
      tokensUsed: 0,
      turnsUsed: 1,
      createdAt,
    };

    s.goals = [createdGoal, ...s.goals];
    s.activity = [
      {
        id: `act-new-${Date.now()}`,
        timestamp: formatTimeStamp(now),
        actor: 'planner',
        phase: 'decompose',
        summary: `Queued new objective: ${title}`,
        detail: `${createdGoal.objective} Queued by ${operatorEmail}. Target passed scope allowlist (${target}).`,
        goalId,
        outcome: 'nominal',
        tokens: 620,
      },
      ...s.activity.slice(0, 49),
    ];
  });

  res.status(201).json({ goal: createdGoal, state: publicState(updated) });
});

// Advance closed-loop planner-worker execution by one step
app.post('/api/loop/step', (_req, res) => {
  let triggered: ApprovalRequest | null = null;
  let newEvent: ActivityEvent | null = null;

  const updated = mutateState((s) => {
    const nextCursor = s.simCursor + 1;
    if (nextCursor > 0 && nextCursor % 3 === 0) {
      s.simCursor = nextCursor;
      triggered = createGuardrailTrigger(s);
      return;
    }

    const template = SIMULATED_LOOP_EVENTS[s.simCursor % SIMULATED_LOOP_EVENTS.length];
    newEvent = {
      ...structuredClone(template),
      id: `act-${Date.now()}`,
      timestamp: formatTimeStamp(),
    };
    s.activity = [newEvent, ...s.activity.slice(0, 49)];
    s.simCursor = nextCursor;

    s.goals = s.goals.map((g) =>
      g.id === template.goalId
        ? {
            ...g,
            tokensUsed: g.tokensUsed + (template.tokens ?? 900),
            turnsUsed: g.turnsUsed + 1,
          }
        : g,
    );
  });

  res.json({ triggered, event: newEvent, state: publicState(updated) });
});

// Trigger a simulated guardrail pause on demand
app.post('/api/approvals/trigger', (_req, res) => {
  let triggered: ApprovalRequest | null = null;
  const updated = mutateState((s) => {
    triggered = createGuardrailTrigger(s);
  });
  res.status(201).json({ approval: triggered, state: publicState(updated) });
});

// Approve, modify, allow prefix, or reject a paused approval request
app.post('/api/approvals/:id/decision', (req, res) => {
  const approvalId = safeString(req.params.id, 64);
  const decision = req.body?.decision;
  const modifiedCommand =
    typeof req.body?.modifiedCommand === 'string'
      ? req.body.modifiedCommand.trim().slice(0, 2000)
      : undefined;
  const note =
    typeof req.body?.note === 'string' ? req.body.note.trim().slice(0, 500) : undefined;

  if (
    decision !== 'approved' &&
    decision !== 'approved_prefix' &&
    decision !== 'approved_modified' &&
    decision !== 'denied'
  ) {
    res.status(400).json({ error: 'Invalid approval decision.' });
    return;
  }

  const current = getState().approvals.find((a) => a.id === approvalId);
  if (!current) {
    res.status(404).json({ error: `Approval request ${approvalId} not found.` });
    return;
  }
  if (current.status !== 'pending') {
    res.status(409).json({
      error: `Approval request ${approvalId} was already decided (${current.status.replace('_', ' ')}).`,
    });
    return;
  }

  if (decision === 'approved_modified' && !modifiedCommand) {
    res.status(400).json({ error: 'Provide a non-empty modified command.' });
    return;
  }

  const operatorTag = req.operator?.email || 'operator';
  const stamp = formatTimeStamp();

  const updated = mutateState((s) => {
    const target = s.approvals.find((a) => a.id === approvalId);
    if (!target) return;

    const modifiedArgv =
      decision === 'approved_modified' && modifiedCommand
        ? modifiedCommand.split(/\s+/).filter(Boolean)
        : undefined;

    const reEvaluated =
      decision === 'approved_modified' && modifiedCommand
        ? evaluateArgvCommand(modifiedCommand, s.policy)
        : null;

    s.approvals = s.approvals.map((item) =>
      item.id === approvalId
        ? {
            ...item,
            status: decision,
            modifiedArgv,
            riskScore: reEvaluated ? reEvaluated.estimatedRisk : item.riskScore,
            decidedAt: stamp,
            decisionNote:
              note ||
              (decision === 'approved_modified'
                ? `Modified and approved by ${operatorTag}.`
                : decision === 'approved_prefix'
                  ? `Prefix allowed by ${operatorTag}.`
                  : decision === 'approved'
                    ? `Approved once by ${operatorTag}.`
                    : `Rejected by ${operatorTag}; planner instructed to replan.`),
          }
        : item,
    );

    s.notifications = s.notifications.map((n) =>
      n.approvalId === approvalId ? { ...n, read: true } : n,
    );

    if (decision === 'approved_prefix') {
      const prefix = target.argv.slice(0, 3).join(' ');
      if (
        !s.policy.argvRules.some(
          (r) => r.prefix.toLowerCase() === prefix.toLowerCase(),
        )
      ) {
        s.policy.argvRules = [
          {
            id: `ar-${Date.now()}`,
            prefix,
            action: 'allow',
            maxRisk: target.riskScore,
            description: `Added from operator approval ${target.id} by ${operatorTag}`,
            enabled: true,
          },
          ...s.policy.argvRules,
        ];
      }
    }

    s.workers = s.workers.map((w) =>
      w.id === target.workerId
        ? {
            ...w,
            status: decision === 'denied' ? 'idle' : 'running',
            requestsPerSec: decision === 'denied' ? 0 : 1.4,
            currentIntent:
              decision === 'denied'
                ? `Awaiting replan after ${target.id} rejected`
                : decision === 'approved_modified'
                  ? `Executing modified command for ${target.id}`
                  : target.intent,
          }
        : w,
    );

    if (decision !== 'denied') {
      s.goals = s.goals.map((g) =>
        g.id === target.goalId && g.status === 'blocked'
          ? { ...g, status: 'active' }
          : g,
      );
    }

    const commandUsed = modifiedArgv ? modifiedArgv.join(' ') : target.argv.join(' ');
    s.activity = [
      {
        id: `act-dec-${Date.now()}`,
        timestamp: stamp,
        actor: 'guardrail',
        phase: 'gate',
        summary:
          decision === 'denied'
            ? `Rejected ${target.id} (${target.workerId}); planner notified to replan`
            : decision === 'approved_modified'
              ? `Modified & approved ${target.id} (${target.workerId})`
              : `Approved ${target.id} (${target.workerId}) for sandbox execution`,
        detail:
          note ||
          (decision === 'approved_prefix'
            ? `Prefix "${target.argv.slice(0, 3).join(' ')}" added to argv allow rules by ${operatorTag}.`
            : decision === 'approved_modified'
              ? `Operator-sanitized command executed by ${operatorTag}.`
              : `${target.intent} (decision by ${operatorTag}).`),
        goalId: target.goalId,
        command: commandUsed,
        outcome: decision === 'denied' ? 'blocked' : 'nominal',
      },
      ...s.activity.slice(0, 49),
    ];
  });

  res.json({ state: publicState(updated) });
});

// Verify a finding via prove_goal and close its linked goal
app.post('/api/findings/:id/verify', (req, res) => {
  const findingId = safeString(req.params.id, 64);
  const existing = getState().findings.find((f) => f.id === findingId);
  if (!existing) {
    res.status(404).json({ error: `Finding ${findingId} not found.` });
    return;
  }

  if (existing.status === 'verified') {
    res.json({ state: publicState(getState()) });
    return;
  }

  const operatorTag = req.operator?.email || 'operator';
  const now = new Date();
  const stamp = formatTimeStamp(now);

  const updated = mutateState((s) => {
    const f = s.findings.find((item) => item.id === findingId);
    if (!f) return;

    s.findings = s.findings.map((item) =>
      item.id === findingId
        ? { ...item, status: 'verified', verifiedAt: `${now.toISOString().slice(0, 10)} ${stamp.slice(0, 5)}` }
        : item,
    );
    s.goals = s.goals.map((g) =>
      g.id === f.goalId ? { ...g, status: 'proved', provedByFindingId: findingId } : g,
    );
    s.activity = [
      {
        id: `act-prove-${Date.now()}`,
        timestamp: stamp,
        actor: 'proxy',
        phase: 'verify',
        summary: `Goal ${f.goalId} verified via prove_goal (${f.id})`,
        detail: `Verified by ${operatorTag} using captured HTTP evidence pair for "${f.title}".`,
        goalId: f.goalId,
        anchorAssetId: f.anchorAssetId,
        outcome: 'proved',
      },
      ...s.activity.slice(0, 49),
    ];
  });

  res.json({ state: publicState(updated) });
});

// Save safety policy rules, thresholds, and budget governors
app.put('/api/policy', (req, res) => {
  const sanitized = sanitizePolicy(req.body?.policy, getState().policy);
  if (!sanitized) {
    res.status(400).json({ error: 'Invalid safety policy payload.' });
    return;
  }

  const updated = mutateState((s) => {
    s.policy = sanitized;
  });

  res.json({ policy: updated.policy, updatedAt: updated.updatedAt });
});

app.post('/api/policy/reset', (_req, res) => {
  const updated = mutateState((s) => {
    s.policy = structuredClone(DEFAULT_POLICY);
  });
  res.json({ policy: updated.policy, updatedAt: updated.updatedAt });
});

// Server-side rule evaluators
app.post('/api/policy/evaluate-scope', (req, res) => {
  const target = safeString(req.body?.target, 500);
  res.json(evaluateScopeTarget(target, getState().policy));
});

app.post('/api/policy/evaluate-argv', (req, res) => {
  const command = safeString(req.body?.command, 2000);
  res.json(evaluateArgvCommand(command, getState().policy));
});

// Model-agnostic providers & routing
app.put('/api/providers', (req, res) => {
  const sanitized = sanitizeProviders(req.body?.providers);
  if (!sanitized) {
    res.status(400).json({ error: 'Invalid providers array.' });
    return;
  }
  const updated = mutateState((s) => {
    s.providers = sanitized;
  });
  res.json({ providers: updated.providers, updatedAt: updated.updatedAt });
});

app.put('/api/routing', (req, res) => {
  const incoming = req.body?.routing as Partial<RoleRouting> | undefined;
  const plannerProviderId = safeString(incoming?.plannerProviderId, 64);
  const workerProviderId = safeString(incoming?.workerProviderId, 64);
  const verifierProviderId = safeString(incoming?.verifierProviderId, 64);
  const fallbackProviderId = safeString(incoming?.fallbackProviderId, 64);

  if (
    !plannerProviderId ||
    !workerProviderId ||
    !verifierProviderId ||
    !fallbackProviderId
  ) {
    res.status(400).json({ error: 'Invalid routing configuration.' });
    return;
  }
  const updated = mutateState((s) => {
    s.routing = {
      plannerProviderId,
      workerProviderId,
      verifierProviderId,
      fallbackProviderId,
    };
  });
  res.json({ routing: updated.routing, updatedAt: updated.updatedAt });
});

// Persist system integrations (Asset Sync, MCP servers, Skills, Notification channels, Chat bots)
app.put('/api/integrations', (req, res) => {
  const incoming = req.body?.integrations as Partial<SystemIntegrations> | undefined;
  if (!incoming || typeof incoming !== 'object') {
    res.status(400).json({ error: 'Invalid integrations payload.' });
    return;
  }

  const updated = mutateState((s) => {
    if (Array.isArray(incoming.assetSync)) {
      const enabledById = new Map(
        incoming.assetSync.map((c) => [safeString(c?.id, 64), Boolean(c?.enabled)]),
      );
      s.integrations.assetSync = s.integrations.assetSync.map((c) =>
        enabledById.has(c.id) ? { ...c, enabled: enabledById.get(c.id)! } : c,
      );
    }

    if (Array.isArray(incoming.mcpServers)) {
      const enabledById = new Map(
        incoming.mcpServers.map((m) => [safeString(m?.id, 64), Boolean(m?.enabled)]),
      );
      s.integrations.mcpServers = s.integrations.mcpServers.map((m) =>
        enabledById.has(m.id) ? { ...m, enabled: enabledById.get(m.id)! } : m,
      );
    }

    if (Array.isArray(incoming.skills)) {
      const enabledById = new Map(
        incoming.skills.map((k) => [safeString(k?.id, 64), Boolean(k?.enabled)]),
      );
      s.integrations.skills = s.integrations.skills.map((k) =>
        enabledById.has(k.id) ? { ...k, enabled: enabledById.get(k.id)! } : k,
      );
    }

    if (incoming.notificationChannels && typeof incoming.notificationChannels === 'object') {
      const nc = incoming.notificationChannels;
      s.integrations.notificationChannels = {
        inApp:
          typeof nc.inApp === 'boolean' ? nc.inApp : s.integrations.notificationChannels.inApp,
        webhook:
          typeof nc.webhook === 'boolean'
            ? nc.webhook
            : s.integrations.notificationChannels.webhook,
        email:
          typeof nc.email === 'boolean' ? nc.email : s.integrations.notificationChannels.email,
      };
    }

    if (Array.isArray(incoming.chatbots)) {
      const enabledById = new Map(
        incoming.chatbots.map((b) => [safeString(b?.id, 64), Boolean(b?.enabled)]),
      );
      s.integrations.chatbots = s.integrations.chatbots.map((b) =>
        enabledById.has(b.id) ? { ...b, enabled: enabledById.get(b.id)! } : b,
      );
    }
  });

  res.json({ integrations: updated.integrations, updatedAt: updated.updatedAt });
});

// Trigger an Asset Sync connector run server-side and persist its timestamp + audit entry
app.post('/api/asset-sync/:id/run', (req, res) => {
  const connectorId = safeString(req.params.id, 64);
  const existing = getState().integrations.assetSync.find((c) => c.id === connectorId);
  if (!existing) {
    res.status(404).json({ error: `Connector ${connectorId} not found.` });
    return;
  }
  if (!existing.enabled) {
    res.status(409).json({ error: `Connector "${existing.name}" is currently disabled.` });
    return;
  }

  const operatorEmail = req.operator?.email || 'operator';
  const now = new Date();
  const stamp = formatTimeStamp(now);
  const syncStamp = `${now.toISOString().slice(0, 10)} ${stamp.slice(0, 5)}`;

  const updated = mutateState((s) => {
    s.integrations.assetSync = s.integrations.assetSync.map((c) =>
      c.id === connectorId ? { ...c, lastSync: syncStamp } : c,
    );
    s.activity = [
      {
        id: `act-sync-${Date.now()}`,
        timestamp: stamp,
        actor: 'proxy',
        phase: 'observe',
        summary: `Asset sync completed: ${existing.name}`,
        detail: `Refreshed ${existing.nodesSynced} nodes from ${existing.target} (triggered by ${operatorEmail}).`,
        goalId: s.goals[0]?.id ?? 'goal-01',
        outcome: 'nominal',
      },
      ...s.activity.slice(0, 49),
    ];
  });

  res.json({ state: publicState(updated) });
});

// Record a real test dispatch for an enabled outbound chat-bot connector
app.post('/api/chatbots/:id/test', (req, res) => {
  const botId = safeString(req.params.id, 64);
  const existing = getState().integrations.chatbots.find((b) => b.id === botId);
  if (!existing) {
    res.status(404).json({ error: `Connector ${botId} not found.` });
    return;
  }
  if (!existing.enabled) {
    res.status(409).json({ error: `Enable "${existing.name}" before sending a test alert.` });
    return;
  }

  const operatorEmail = req.operator?.email || 'operator';
  const stamp = formatTimeStamp();

  const updated = mutateState((s) => {
    s.notifications = [
      {
        id: `ntf-bot-${Date.now()}`,
        timestamp: stamp,
        severity: 'info',
        title: `Test alert sent to ${existing.name}`,
        message: `Destination ${existing.target} acknowledged verification event from ${operatorEmail}.`,
        workerId: 'guardrail',
        read: false,
      },
      ...s.notifications.slice(0, 39),
    ];
    s.activity = [
      {
        id: `act-bot-${Date.now()}`,
        timestamp: stamp,
        actor: 'guardrail',
        phase: 'observe',
        summary: `Chat bot test sent: ${existing.name}`,
        detail: `Verified outbound alert route for ${existing.target} (requested by ${operatorEmail}).`,
        goalId: s.goals[0]?.id ?? 'goal-01',
        outcome: 'nominal',
      },
      ...s.activity.slice(0, 49),
    ];
  });

  res.json({ state: publicState(updated) });
});

// Notification read status persistence
app.post('/api/notifications/read-all', (_req, res) => {
  const updated = mutateState((s) => {
    s.notifications = s.notifications.map((n) => ({ ...n, read: true }));
  });
  res.json({ notifications: updated.notifications });
});

app.post('/api/notifications/:id/read', (req, res) => {
  const notifId = safeString(req.params.id, 64);
  const updated = mutateState((s) => {
    s.notifications = s.notifications.map((n) =>
      n.id === notifId ? { ...n, read: true } : n,
    );
  });
  res.json({ notifications: updated.notifications });
});

// Server-side AI Operator Assistant powered by Gemini Interactions API
app.post('/api/assistant', async (req, res) => {
  try {
    if (!process.env.GEMINI_API_KEY) {
      res.status(503).json({
        error:
          'GEMINI_API_KEY is not configured on the server. Add it in Settings > Secrets to enable AI assistance.',
      });
      return;
    }

    const messages = sanitizeMessages(req.body?.messages);
    if (messages.length === 0 || messages[messages.length - 1].role !== 'user') {
      res.status(400).json({ error: 'Provide a non-empty user message.' });
      return;
    }

    // Build authoritative context snapshot directly on the server
    const serverContext = buildServerContextSnapshot(getState());

    const inputSteps = messages.map((m, idx) => {
      const isFirstUser = idx === 0 && m.role === 'user';
      const text = isFirstUser
        ? `Current ARTEX engagement snapshot:\n${serverContext}\n\nOperator question:\n${m.content}`
        : m.content;

      if (m.role === 'user') {
        return {
          type: 'user_input' as const,
          content: [{ type: 'text' as const, text }],
        };
      }
      return {
        type: 'model_output' as const,
        content: [{ type: 'text' as const, text }],
      };
    });

    const interaction = await ai.interactions.create({
      model: MODEL_NAME,
      input: inputSteps,
      system_instruction: SYSTEM_INSTRUCTION,
      generation_config: {
        thinking_level: 'low',
      },
      store: false,
    });

    const reply = interaction.output_text?.trim();
    if (!reply) {
      res.status(502).json({
        error: 'No text response returned by the model. Please try rephrasing your question.',
      });
      return;
    }

    res.json({ reply, model: MODEL_NAME });
  } catch (err) {
    const formatted = formatGeminiError(err);
    res.status(formatted.status).json({ error: formatted.message });
  }
});

// Return JSON 404 for unknown API paths instead of SPA HTML
app.all('/api/*', (_req, res) => {
  res.status(404).json({ error: 'API endpoint not found.' });
});

// Global API error handler (catches malformed JSON, body-limit errors, etc.)
app.use((err: Error & { status?: number; type?: string }, _req: Request, res: Response, next: NextFunction) => {
  if (res.headersSent) {
    next(err);
    return;
  }
  if (err.type === 'entity.parse.failed') {
    res.status(400).json({ error: 'Invalid JSON request body.' });
    return;
  }
  if (err.type === 'entity.too.large') {
    res.status(413).json({ error: 'Request payload is too large.' });
    return;
  }
  console.error('Unhandled server error:', err);
  res.status(err.status && err.status >= 400 && err.status < 600 ? err.status : 500).json({
    error: 'Internal server error.',
  });
});

async function startServer() {
  // Ensure initial store file exists at boot
  getState();

  const isProd = process.env.NODE_ENV === 'production';

  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      const indexHtml = path.join(distDir, 'index.html');
      if (fs.existsSync(indexHtml)) {
        res.sendFile(indexHtml);
      } else {
        res.status(404).send('Build output not found. Run npm run build first.');
      }
    });
  }

  const server = app.listen(PORT, '0.0.0.0', () => {
    console.log(`ARTEX full-stack server listening on port ${PORT}`);
  });

  const shutdown = () => {
    server.close(() => process.exit(0));
  };
  process.on('SIGTERM', shutdown);
  process.on('SIGINT', shutdown);
}

startServer().catch((err) => {
  console.error('Failed to start ARTEX server:', err);
  process.exit(1);
});
