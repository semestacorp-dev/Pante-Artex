export type NavSection =
  | 'dashboard'
  | 'chat'
  | 'tasks'
  | 'findings'
  | 'traffic'
  | 'browser'
  | 'tool_execution'
  | 'llm_recording'
  | 'assets'
  | 'asset_sync'
  | 'workspace'
  | 'llm'
  | 'agent'
  | 'mcp'
  | 'skill'
  | 'tools'
  | 'notifications'
  | 'chatbot'
  | 'interception_rules'
  | 'asset_interception'
  | 'approval_records'
  | 'logs'
  | 'system_settings';

export type CompanyScope = 'all' | 'api.staging.acme.test' | 'auth.staging.acme.test' | 'hooks.staging.acme.test' | 'edge-02';

export type Severity = 'critical' | 'high' | 'medium' | 'low' | 'info';

export type FindingStatus = 'verified' | 'review' | 'draft';

export type WorkerStatus = 'running' | 'waiting_approval' | 'idle' | 'blocked';

export type RuleAction = 'allow' | 'require_approval' | 'deny';

export type GoalStatus = 'active' | 'proved' | 'blocked' | 'queued';

export type ActivityActor = 'planner' | 'worker-01' | 'worker-02' | 'worker-03' | 'worker-04' | 'proxy' | 'guardrail';

export interface TestingGoal {
  id: string;
  title: string;
  objective: string;
  target: string;
  status: GoalStatus;
  intentsCompleted: number;
  intentsTotal: number;
  tokensUsed: number;
  turnsUsed: number;
  createdAt: string;
  provedByFindingId?: string;
}

export interface WorkerAgent {
  id: string;
  sandboxId: string;
  status: WorkerStatus;
  currentGoalId: string;
  currentIntent: string;
  lastTool: string;
  requestsPerSec: number;
  tokensUsed: number;
  uptime: string;
  isolation: string;
}

export interface ActivityEvent {
  id: string;
  timestamp: string;
  actor: ActivityActor;
  phase: 'decompose' | 'execute' | 'observe' | 'gate' | 'verify';
  summary: string;
  detail: string;
  goalId: string;
  anchorAssetId?: string;
  command?: string;
  outcome: 'nominal' | 'flagged' | 'blocked' | 'proved' | 'pending';
  tokens?: number;
}

export type AssetNodeKind = 'host' | 'subdomain' | 'port' | 'service' | 'endpoint';

export interface AssetGraphNode {
  id: string;
  label: string;
  kind: AssetNodeKind;
  x: number;
  y: number;
  meta: string;
  riskLevel: 'high' | 'medium' | 'low' | 'none';
  discoveredBy: string;
  anchorTaskIds: string[];
  linkedFindingId?: string;
  details: Record<string, string>;
}

export interface GraphEdge {
  id: string;
  from: string;
  to: string;
  label?: string;
}

export type TaskNodeKind = 'objective' | 'intent' | 'worker' | 'tool_output' | 'prove_goal';

export interface TaskGraphNode {
  id: string;
  label: string;
  kind: TaskNodeKind;
  x: number;
  y: number;
  actor: string;
  status: 'done' | 'active' | 'pending' | 'blocked' | 'proved';
  rationale: string;
  command?: string;
  outputExcerpt?: string;
  anchorAssetIds: string[];
  linkedFindingId?: string;
  timestamp: string;
}

export interface EvidencePair {
  id: string;
  capturedBy: 'Recording Proxy' | 'Browser Extension';
  capturedAt: string;
  method: string;
  url: string;
  statusCode: number;
  latencyMs: number;
  requestRaw: string;
  responseRaw: string;
}

export interface Finding {
  id: string;
  title: string;
  severity: Severity;
  cvss: number;
  status: FindingStatus;
  cwe: string;
  goalId: string;
  anchorAssetId: string;
  endpoint: string;
  workerId: string;
  summary: string;
  impact: string;
  remediation: string;
  reportedAt: string;
  verifiedAt?: string;
  evidence: EvidencePair[];
}

export interface ApprovalTargetDetails {
  ip: string;
  port: string;
  environment: string;
  protocol: string;
  scopeStatus: 'in_scope' | 'boundary_warning' | 'out_of_scope';
  assetId?: string;
}

export interface ApprovalRequest {
  id: string;
  requestedAt: string;
  workerId: string;
  goalId: string;
  targetHost: string;
  targetDetails: ApprovalTargetDetails;
  intent: string;
  rationale: string;
  argv: string[];
  modifiedArgv?: string[];
  matchedRule: string;
  policyBoundary: string;
  riskScore: number;
  riskFactors: { label: string; weight: number }[];
  status: 'pending' | 'approved' | 'approved_prefix' | 'approved_modified' | 'denied';
  decisionNote?: string;
  decidedAt?: string;
}

export interface GuardrailNotification {
  id: string;
  timestamp: string;
  severity: 'critical' | 'warning' | 'info';
  title: string;
  message: string;
  workerId: string;
  approvalId?: string;
  read: boolean;
}

export interface ScopeRule {
  id: string;
  pattern: string;
  kind: 'allow' | 'deny';
  targetType: 'domain' | 'cidr' | 'path';
  reason: string;
  enabled: boolean;
}

export interface ArgvRule {
  id: string;
  prefix: string;
  action: RuleAction;
  maxRisk: number;
  description: string;
  enabled: boolean;
}

export interface RiskGateConfig {
  autoApproveMaxRisk: number;
  requireApprovalMinRisk: number;
  hardBlockMinRisk: number;
  gateMutatingHttp: boolean;
  gateExternalRedirects: boolean;
  approvalTimeoutMinutes: number;
  timeoutAction: 'deny' | 'pause';
}

export interface BudgetGovernorConfig {
  tokenBudgetPerTask: number;
  maxTurnsPerTask: number;
  maxRpsPerHost: number;
  maxConcurrentWorkers: number;
  backoffOnRateLimit: boolean;
  respectMaintenanceWindow: boolean;
  maintenanceWindow: string;
}

export interface SafetyPolicy {
  scopeRules: ScopeRule[];
  argvRules: ArgvRule[];
  riskGates: RiskGateConfig;
  budgets: BudgetGovernorConfig;
}

export interface ModelProviderProfile {
  id: string;
  name: string;
  kind: 'openai-compatible' | 'anthropic' | 'ollama' | 'vllm';
  deployment: 'cloud' | 'local';
  endpoint: string;
  modelName: string;
  contextWindow: string;
  keyEnvVar: string;
  avgLatencyMs: number;
  costPer1kTokens: string;
  enabled: boolean;
  status: 'reachable' | 'degraded' | 'offline';
}

export interface RoleRouting {
  plannerProviderId: string;
  workerProviderId: string;
  verifierProviderId: string;
  fallbackProviderId: string;
}

export interface ScopeEvaluation {
  decision: 'allow' | 'deny';
  matchedRule: ScopeRule | null;
  reason: string;
}

export interface ArgvEvaluation {
  decision: RuleAction;
  matchedRule: ArgvRule | null;
  estimatedRisk: number;
  reason: string;
}

export interface AssetSyncConnector {
  id: string;
  name: string;
  target: string;
  lastSync: string;
  nodesSynced: number;
  enabled: boolean;
}

export interface McpServerConfig {
  id: string;
  name: string;
  transport: string;
  tools: number;
  desc: string;
  enabled: boolean;
}

export interface SkillModuleConfig {
  id: string;
  name: string;
  phase: string;
  desc: string;
  enabled: boolean;
}

export interface NotificationChannels {
  inApp: boolean;
  webhook: boolean;
  email: boolean;
}

export interface ChatbotConnector {
  id: string;
  name: string;
  target: string;
  desc: string;
  enabled: boolean;
}

export interface SystemIntegrations {
  assetSync: AssetSyncConnector[];
  mcpServers: McpServerConfig[];
  skills: SkillModuleConfig[];
  notificationChannels: NotificationChannels;
  chatbots: ChatbotConnector[];
}

