import { useMemo, useState } from 'react';
import {
  ArrowRight,
  ChevronDown,
  ChevronUp,
  Search,
} from 'lucide-react';
import {
  ActivityEvent,
  ApprovalRequest,
  BudgetGovernorConfig,
  Finding,
  NavSection,
  TestingGoal,
  WorkerAgent,
} from '../types/artex';

interface OverviewViewProps {
  goals: TestingGoal[];
  workers: WorkerAgent[];
  activity: ActivityEvent[];
  approvals: ApprovalRequest[];
  findings: Finding[];
  budgets: BudgetGovernorConfig;
  isRunning: boolean;
  onApproveAction: (id: string, mode: 'approved' | 'denied') => void;
  onInspectApproval: (request: ApprovalRequest) => void;
  onNavigate: (section: NavSection) => void;
  onOpenAssetInGraph: (assetId: string) => void;
}

const ACTOR_LABELS: Record<ActivityEvent['actor'], string> = {
  planner: 'Planner',
  'worker-01': 'worker-01',
  'worker-02': 'worker-02',
  'worker-03': 'worker-03',
  'worker-04': 'worker-04',
  proxy: 'Recording Proxy',
  guardrail: 'Guardrail',
};

const OUTCOME_TEXT: Record<ActivityEvent['outcome'], string> = {
  nominal: 'text-slate-600 dark:text-slate-400',
  flagged: 'text-amber-700 dark:text-amber-400',
  blocked: 'text-red-700 dark:text-red-400',
  proved: 'text-emerald-700 dark:text-emerald-400',
  pending: 'text-amber-700 dark:text-amber-400',
};

export function OverviewView({
  goals,
  workers,
  activity,
  approvals,
  findings,
  budgets,
  isRunning,
  onApproveAction,
  onInspectApproval,
  onNavigate,
  onOpenAssetInGraph,
}: OverviewViewProps) {
  const [phaseFilter, setPhaseFilter] = useState<'all' | ActivityEvent['phase']>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [expandedId, setExpandedId] = useState<string | null>(activity[0]?.id ?? null);

  const pendingApprovals = approvals.filter((a) => a.status === 'pending');
  const verifiedFindings = findings.filter((f) => f.status === 'verified');
  const activeWorkers = workers.filter((w) => w.status === 'running').length;
  const totalTokens = goals.reduce((acc, g) => acc + g.tokensUsed, 0);
  const totalTokenBudget = Math.max(goals.length * budgets.tokenBudgetPerTask, 1);
  const totalRps = workers.reduce((acc, w) => acc + w.requestsPerSec, 0);
  const maxAggregateRps = Math.max(budgets.maxRpsPerHost * 2, 1);

  const filteredActivity = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return activity.filter((evt) => {
      if (phaseFilter !== 'all' && evt.phase !== phaseFilter) return false;
      if (!q) return true;
      return (
        evt.summary.toLowerCase().includes(q) ||
        evt.actor.toLowerCase().includes(q) ||
        evt.detail.toLowerCase().includes(q) ||
        (evt.command ?? '').toLowerCase().includes(q)
      );
    });
  }, [activity, phaseFilter, searchQuery]);

  const activeGoalTurns = Math.max(...goals.map((g) => g.turnsUsed), 0);

  return (
    <div className="space-y-8">
      {/* Unboxed KPI summary strip */}
      <section className="grid grid-cols-2 lg:grid-cols-4 border-y border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] rounded-lg border divide-y lg:divide-y-0 lg:divide-x divide-slate-200 dark:divide-slate-800">
        <div className="px-5 py-4">
          <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Testing Goals
          </div>
          <div className="mt-1.5 flex items-baseline gap-2">
            <span className="font-display text-2xl font-semibold text-slate-900 dark:text-slate-100 tabular-nums">
              {goals.length}
            </span>
            <span className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
              {goals.filter((g) => g.status === 'proved').length} proved
            </span>
          </div>
        </div>

        <div className="px-5 py-4">
          <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Worker Sandboxes
          </div>
          <div className="mt-1.5 flex items-baseline gap-2">
            <span className="font-display text-2xl font-semibold text-slate-900 dark:text-slate-100 tabular-nums">
              {activeWorkers}/{workers.length}
            </span>
            <span className="text-xs text-slate-500 dark:text-slate-400">
              {isRunning ? 'loop active' : 'paused'}
            </span>
          </div>
        </div>

        <div className="px-5 py-4">
          <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Pending Approvals
          </div>
          <div className="mt-1.5 flex items-baseline gap-2">
            <span
              className={`font-display text-2xl font-semibold tabular-nums ${
                pendingApprovals.length > 0
                  ? 'text-amber-700 dark:text-amber-400'
                  : 'text-slate-900 dark:text-slate-100'
              }`}
            >
              {pendingApprovals.length}
            </span>
            <span className="text-xs text-slate-500 dark:text-slate-400">
              human gates
            </span>
          </div>
        </div>

        <div className="px-5 py-4">
          <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Verified Findings
          </div>
          <div className="mt-1.5 flex items-baseline gap-2">
            <span className="font-display text-2xl font-semibold text-slate-900 dark:text-slate-100 tabular-nums">
              {verifiedFindings.length}
            </span>
            <span className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
              of {findings.length} total
            </span>
          </div>
        </div>
      </section>

      {/* Main two-column operational layout */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-8 items-start">
        {/* Left: Planner-Worker Activity Stream */}
        <section className="xl:col-span-8 bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-lg overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
            <div>
              <h2 className="font-display text-base font-semibold text-slate-900 dark:text-slate-100">
                Planner &amp; Worker Activity
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Closed-loop intent decomposition, sandbox execution, guardrail checks, and proof capture
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('assets')}
              className="inline-flex items-center gap-1.5 text-xs font-medium text-blue-700 dark:text-blue-400 hover:underline whitespace-nowrap shrink-0 cursor-pointer"
            >
              Open Dual Graphs
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>

          <div className="px-5 py-3 border-b border-slate-200 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-slate-50/70 dark:bg-slate-900/40">
            <div className="flex items-center gap-1 overflow-x-auto">
              {(
                [
                  ['all', 'All'],
                  ['decompose', 'Plan'],
                  ['execute', 'Execute'],
                  ['observe', 'Observe'],
                  ['gate', 'Gates'],
                  ['verify', 'Verify'],
                ] as const
              ).map(([value, label]) => (
                <button
                  key={value}
                  type="button"
                  onClick={() => setPhaseFilter(value)}
                  className={`px-2.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    phaseFilter === value
                      ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 shadow-xs border border-slate-200 dark:border-slate-700'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200 border border-transparent'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>

            <div className="relative sm:w-56">
              <Search className="h-3.5 w-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Filter activity or tool..."
                aria-label="Filter activity stream"
                className="w-full pl-8 pr-3 py-1.5 text-xs rounded-md bg-white dark:bg-[#0B0F17] border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-600"
              />
            </div>
          </div>

          <div className="divide-y divide-slate-200 dark:divide-slate-800">
            {filteredActivity.length === 0 ? (
              <div className="px-5 py-12 text-center text-sm text-slate-500 dark:text-slate-400">
                No agent events match your current filter.
              </div>
            ) : (
              filteredActivity.map((evt) => {
                const isExpanded = expandedId === evt.id;
                return (
                  <div
                    key={evt.id}
                    className="px-5 py-3.5 hover:bg-slate-50/70 dark:hover:bg-slate-800/30 transition-colors"
                  >
                    <button
                      type="button"
                      onClick={() => setExpandedId(isExpanded ? null : evt.id)}
                      className="w-full text-left flex items-start justify-between gap-4 cursor-pointer"
                    >
                      <div className="min-w-0 space-y-1">
                        <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-slate-500 dark:text-slate-400">
                          <span className="font-mono tabular-nums">{evt.timestamp}</span>
                          <span aria-hidden="true">·</span>
                          <span className="font-medium text-slate-800 dark:text-slate-200">
                            {ACTOR_LABELS[evt.actor]}
                          </span>
                          <span aria-hidden="true">·</span>
                          <span className="capitalize">{evt.phase}</span>
                          <span aria-hidden="true">·</span>
                          <span className={`font-medium capitalize ${OUTCOME_TEXT[evt.outcome]}`}>
                            {evt.outcome}
                          </span>
                        </div>
                        <div className="text-sm font-medium text-slate-900 dark:text-slate-100 leading-snug">
                          {evt.summary}
                        </div>
                      </div>
                      <span className="text-slate-400 shrink-0 mt-1">
                        {isExpanded ? (
                          <ChevronUp className="h-4 w-4" />
                        ) : (
                          <ChevronDown className="h-4 w-4" />
                        )}
                      </span>
                    </button>

                    {isExpanded && (
                      <div className="mt-3 pt-3 border-t border-slate-100 dark:border-slate-800/80 space-y-2.5 text-xs">
                        <p className="text-slate-600 dark:text-slate-300 leading-relaxed max-w-2xl">
                          {evt.detail}
                        </p>
                        {evt.command && (
                          <pre className="p-3 rounded-md bg-slate-100 dark:bg-[#0B0F17] border border-slate-200 dark:border-slate-800 font-mono text-[11px] text-slate-800 dark:text-slate-200 overflow-x-auto">
                            {evt.command}
                          </pre>
                        )}
                        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-slate-500 dark:text-slate-400">
                          <span className="font-mono">{evt.goalId}</span>
                          {evt.tokens && (
                            <span className="tabular-nums">
                              {evt.tokens.toLocaleString()} tokens
                            </span>
                          )}
                          {evt.anchorAssetId && (
                            <button
                              type="button"
                              onClick={() => onOpenAssetInGraph(evt.anchorAssetId!)}
                              className="font-medium text-blue-700 dark:text-blue-400 hover:underline cursor-pointer"
                            >
                              Trace anchor in Dual Graphs
                            </button>
                          )}
                        </div>
                      </div>
                    )}
                  </div>
                );
              })
            )}
          </div>
        </section>

        {/* Right rail: Approvals, Budgets & Worker Sandboxes */}
        <div className="xl:col-span-4 space-y-8">
          {/* Quick Human-in-the-loop Gate */}
          <section className="bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-lg overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-2">
              <h2 className="font-display text-sm font-semibold text-slate-900 dark:text-slate-100">
                Approval Queue
              </h2>
              <button
                type="button"
                onClick={() => onNavigate('approval_records')}
                className="text-xs font-medium text-blue-700 dark:text-blue-400 hover:underline cursor-pointer whitespace-nowrap"
              >
                View all
              </button>
            </div>

            {pendingApprovals.length === 0 ? (
              <div className="px-5 py-6 text-xs text-slate-500 dark:text-slate-400">
                No worker actions waiting for operator approval.
              </div>
            ) : (
              <div className="divide-y divide-slate-200 dark:divide-slate-800">
                {pendingApprovals.slice(0, 2).map((req) => (
                  <div key={req.id} className="px-5 py-4 space-y-2.5">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-mono text-slate-700 dark:text-slate-300">
                        {req.id} · {req.workerId}
                      </span>
                      <span className="font-mono font-semibold text-amber-700 dark:text-amber-400 tabular-nums">
                        Risk {req.riskScore}
                      </span>
                    </div>
                    <p className="text-xs font-medium text-slate-900 dark:text-slate-100 leading-snug">
                      {req.intent}
                    </p>
                    <p className="font-mono text-[11px] text-slate-500 dark:text-slate-400 truncate">
                      {req.argv.join(' ')}
                    </p>
                    <div className="flex flex-wrap items-center gap-2 pt-1">
                      <button
                        type="button"
                        onClick={() => onApproveAction(req.id, 'approved')}
                        className="px-3 py-1.5 text-xs font-medium text-white bg-slate-900 hover:bg-slate-800 dark:bg-blue-600 dark:hover:bg-blue-700 rounded-md transition-colors cursor-pointer"
                      >
                        Approve
                      </button>
                      <button
                        type="button"
                        onClick={() => onInspectApproval(req)}
                        className="px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-300 border border-slate-300 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 rounded-md transition-colors cursor-pointer"
                      >
                        Modify
                      </button>
                      <button
                        type="button"
                        onClick={() => onApproveAction(req.id, 'denied')}
                        className="px-3 py-1.5 text-xs font-medium text-red-700 dark:text-red-400 border border-red-200 dark:border-red-900/60 hover:bg-red-50 dark:hover:bg-red-950/30 rounded-md transition-colors cursor-pointer"
                      >
                        Reject
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>

          {/* Budget & Noise Governors */}
          <section className="bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-lg p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-sm font-semibold text-slate-900 dark:text-slate-100">
                Budgets &amp; Noise Governor
              </h2>
              <button
                type="button"
                onClick={() => onNavigate('interception_rules')}
                className="text-xs font-medium text-blue-700 dark:text-blue-400 hover:underline cursor-pointer"
              >
                Configure
              </button>
            </div>

            <div className="space-y-3.5 text-xs">
              <GaugeRow
                label="Engagement tokens"
                value={`${(totalTokens / 1000).toFixed(1)}k / ${(totalTokenBudget / 1000).toFixed(0)}k`}
                pct={Math.min(100, (totalTokens / totalTokenBudget) * 100)}
              />
              <GaugeRow
                label="Peak turns per goal"
                value={`${activeGoalTurns} / ${budgets.maxTurnsPerTask}`}
                pct={Math.min(100, (activeGoalTurns / Math.max(budgets.maxTurnsPerTask, 1)) * 100)}
              />
              <GaugeRow
                label="Aggregate target RPS"
                value={`${totalRps.toFixed(1)} / ${maxAggregateRps} rps`}
                pct={Math.min(100, (totalRps / maxAggregateRps) * 100)}
              />
              <GaugeRow
                label="Active worker sandboxes"
                value={`${activeWorkers} / ${budgets.maxConcurrentWorkers}`}
                pct={Math.min(100, (activeWorkers / Math.max(budgets.maxConcurrentWorkers, 1)) * 100)}
              />
            </div>
          </section>

          {/* Active Goals compact progress */}
          <section className="bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-lg overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800">
              <h2 className="font-display text-sm font-semibold text-slate-900 dark:text-slate-100">
                Goal Decomposition
              </h2>
            </div>
            <div className="divide-y divide-slate-200 dark:divide-slate-800">
              {goals.map((goal) => (
                <div key={goal.id} className="px-5 py-3.5 space-y-1">
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span className="font-mono text-slate-500 dark:text-slate-400">
                      {goal.id}
                    </span>
                    <span
                      className={`font-medium capitalize ${
                        goal.status === 'proved'
                          ? 'text-emerald-700 dark:text-emerald-400'
                          : goal.status === 'blocked'
                            ? 'text-red-700 dark:text-red-400'
                            : 'text-blue-700 dark:text-blue-400'
                      }`}
                    >
                      {goal.status === 'proved' ? 'Proved' : goal.status}
                    </span>
                  </div>
                  <div className="text-xs font-medium text-slate-900 dark:text-slate-100 leading-snug">
                    {goal.title}
                  </div>
                  <div className="flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400 font-mono tabular-nums">
                    <span className="truncate">{goal.target}</span>
                    <span className="shrink-0 ml-2">
                      {goal.intentsCompleted}/{goal.intentsTotal} intents
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </section>
        </div>
      </div>

      {/* Worker sandboxes dense table */}
      <section className="bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-lg overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800">
          <h2 className="font-display text-base font-semibold text-slate-900 dark:text-slate-100">
            Worker Sandboxes
          </h2>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 text-xs font-medium text-slate-500 dark:text-slate-400">
                <th className="py-3 px-5 whitespace-nowrap">Worker</th>
                <th className="py-3 px-4 whitespace-nowrap">State</th>
                <th className="py-3 px-4 whitespace-nowrap">Current Intent</th>
                <th className="py-3 px-4 whitespace-nowrap">Last Tool</th>
                <th className="py-3 px-4 whitespace-nowrap">Isolation</th>
                <th className="py-3 px-5 whitespace-nowrap text-right">RPS / Tokens</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 dark:divide-slate-800 text-xs">
              {workers.map((worker) => (
                <tr
                  key={worker.id}
                  className="hover:bg-slate-50/70 dark:hover:bg-slate-800/30 transition-colors"
                >
                  <td className="py-3 px-5 whitespace-nowrap">
                    <div className="font-mono font-medium text-slate-900 dark:text-slate-100">
                      {worker.id}
                    </div>
                    <div className="font-mono text-[11px] text-slate-500 dark:text-slate-400">
                      {worker.sandboxId}
                    </div>
                  </td>
                  <td className="py-3 px-4 whitespace-nowrap">
                    <span
                      className={`font-medium ${
                        worker.status === 'running'
                          ? 'text-emerald-700 dark:text-emerald-400'
                          : worker.status === 'waiting_approval'
                            ? 'text-amber-700 dark:text-amber-400'
                            : worker.status === 'blocked'
                              ? 'text-red-700 dark:text-red-400'
                              : 'text-slate-500 dark:text-slate-400'
                      }`}
                    >
                      {worker.status === 'waiting_approval'
                        ? 'Awaiting approval'
                        : worker.status.charAt(0).toUpperCase() + worker.status.slice(1)}
                    </span>
                  </td>
                  <td className="py-3 px-4 text-slate-700 dark:text-slate-300 max-w-xs truncate">
                    {worker.currentIntent}
                  </td>
                  <td className="py-3 px-4 font-mono text-slate-600 dark:text-slate-400 whitespace-nowrap">
                    {worker.lastTool}
                  </td>
                  <td className="py-3 px-4 text-slate-500 dark:text-slate-400 whitespace-nowrap">
                    {worker.isolation}
                  </td>
                  <td className="py-3 px-5 font-mono text-right tabular-nums whitespace-nowrap text-slate-700 dark:text-slate-300">
                    {worker.requestsPerSec.toFixed(1)} rps · {(worker.tokensUsed / 1000).toFixed(1)}k
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}

function GaugeRow({ label, value, pct }: { label: string; value: string; pct: number }) {
  const barTone =
    pct >= 85
      ? 'bg-red-600 dark:bg-red-500'
      : pct >= 65
        ? 'bg-amber-500 dark:bg-amber-400'
        : 'bg-blue-700 dark:bg-blue-500';

  return (
    <div className="space-y-1.5">
      <div className="flex items-center justify-between gap-2">
        <span className="text-slate-600 dark:text-slate-300">{label}</span>
        <span className="font-mono text-slate-900 dark:text-slate-100 tabular-nums">
          {value}
        </span>
      </div>
      <div className="h-1.5 w-full rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
        <div
          className={`h-full rounded-full transition-all duration-300 ${barTone}`}
          style={{ width: `${Math.max(4, pct)}%` }}
        />
      </div>
    </div>
  );
}
