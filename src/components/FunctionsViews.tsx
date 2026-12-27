import { useMemo, useState } from 'react';
import {
  Copy,
  Download,
  Plus,
  RefreshCw,
  Search,
} from 'lucide-react';
import { ASSET_GRAPH_NODES } from '../data/seedData';
import type {
  ActivityEvent,
  ApprovalRequest,
  AssetNodeKind,
  AssetSyncConnector,
  EvidencePair,
  Finding,
  ModelProviderProfile,
  RoleRouting,
  SafetyPolicy,
  TestingGoal,
  WorkerAgent,
} from '../types/artex';
import { DualGraphView } from './DualGraphView';

/* -------------------------------------------------------------------------- */
/*                                 TasksView                                  */
/* -------------------------------------------------------------------------- */

interface TasksViewProps {
  goals: TestingGoal[];
  findings: Finding[];
  selectedAssetId: string | null;
  darkMode: boolean;
  onSelectAsset: (id: string | null) => void;
  onVerifyFinding: (id: string) => void;
  onOpenFindings: () => void;
  onNewObjective: () => void;
}

export function TasksView({
  goals,
  findings,
  selectedAssetId,
  darkMode,
  onSelectAsset,
  onVerifyFinding,
  onOpenFindings,
  onNewObjective,
}: TasksViewProps) {
  const [mode, setMode] = useState<'list' | 'graph'>('list');
  const [statusFilter, setStatusFilter] = useState<'all' | TestingGoal['status']>('all');

  const filtered = goals.filter((g) => statusFilter === 'all' || g.status === statusFilter);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h2 className="font-display text-lg font-semibold text-slate-900 dark:text-slate-100">
            Tasks &amp; Exploration Goals
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            Planner goal decomposition, intent completion, and linked task exploration graph.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <div className="inline-flex rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#111827] p-0.5">
            <button
              type="button"
              onClick={() => setMode('list')}
              className={`px-3 py-1.5 text-xs font-medium rounded transition-colors cursor-pointer whitespace-nowrap ${
                mode === 'list'
                  ? 'bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-900'
                  : 'text-slate-600 dark:text-slate-300'
              }`}
            >
              Task List
            </button>
            <button
              type="button"
              onClick={() => setMode('graph')}
              className={`px-3 py-1.5 text-xs font-medium rounded transition-colors cursor-pointer whitespace-nowrap ${
                mode === 'graph'
                  ? 'bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-900'
                  : 'text-slate-600 dark:text-slate-300'
              }`}
            >
              Exploration Graph
            </button>
          </div>

          <button
            type="button"
            onClick={onNewObjective}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-white bg-blue-700 hover:bg-blue-800 rounded-md cursor-pointer whitespace-nowrap"
          >
            <Plus className="h-3.5 w-3.5" />
            New Task
          </button>
        </div>
      </div>

      {mode === 'graph' ? (
        <DualGraphView
          selectedAssetId={selectedAssetId}
          findings={findings}
          darkMode={darkMode}
          onSelectAsset={onSelectAsset}
          onVerifyFinding={onVerifyFinding}
          onOpenFindings={onOpenFindings}
        />
      ) : (
        <section className="bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-lg overflow-hidden">
          <div className="px-5 py-3 border-b border-slate-200 dark:border-slate-800 flex items-center gap-1 overflow-x-auto bg-slate-50/70 dark:bg-slate-900/40">
            {(['all', 'active', 'blocked', 'proved', 'queued'] as const).map((st) => (
              <button
                key={st}
                type="button"
                onClick={() => setStatusFilter(st)}
                className={`px-3 py-1.5 text-xs font-medium rounded-md capitalize cursor-pointer whitespace-nowrap ${
                  statusFilter === st
                    ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 border border-slate-200 dark:border-slate-700'
                    : 'text-slate-600 dark:text-slate-400 border border-transparent hover:text-slate-900 dark:hover:text-slate-200'
                }`}
              >
                {st}
              </button>
            ))}
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-500 dark:text-slate-400 font-medium">
                  <th className="py-3 px-5 whitespace-nowrap">Task</th>
                  <th className="py-3 px-4 whitespace-nowrap">Target</th>
                  <th className="py-3 px-4 whitespace-nowrap">Status</th>
                  <th className="py-3 px-4 whitespace-nowrap text-right">Intents</th>
                  <th className="py-3 px-4 whitespace-nowrap text-right">Turns</th>
                  <th className="py-3 px-4 whitespace-nowrap text-right">Tokens</th>
                  <th className="py-3 px-5 whitespace-nowrap">Created</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                {filtered.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="py-12 px-5 text-center text-slate-500 dark:text-slate-400">
                      No tasks match this filter in the current target scope.
                    </td>
                  </tr>
                ) : (
                  filtered.map((goal) => (
                    <tr
                      key={goal.id}
                      className="hover:bg-slate-50/70 dark:hover:bg-slate-800/30 transition-colors"
                    >
                      <td className="py-3.5 px-5 min-w-[260px]">
                        <div className="font-medium text-slate-900 dark:text-slate-100">
                          {goal.title}
                        </div>
                        <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 line-clamp-1">
                          <span className="font-mono">{goal.id}</span> · {goal.objective}
                        </div>
                      </td>
                      <td className="py-3.5 px-4 font-mono text-slate-700 dark:text-slate-300 whitespace-nowrap">
                        {goal.target}
                      </td>
                      <td className="py-3.5 px-4 whitespace-nowrap">
                        <span
                          className={`font-medium capitalize ${
                            goal.status === 'proved'
                              ? 'text-emerald-700 dark:text-emerald-400'
                              : goal.status === 'blocked'
                                ? 'text-red-700 dark:text-red-400'
                                : goal.status === 'active'
                                  ? 'text-blue-700 dark:text-blue-400'
                                  : 'text-slate-500 dark:text-slate-400'
                          }`}
                        >
                          {goal.status === 'proved'
                            ? `Proved${goal.provedByFindingId ? ` (${goal.provedByFindingId})` : ''}`
                            : goal.status}
                        </span>
                      </td>
                      <td className="py-3.5 px-4 font-mono text-right tabular-nums whitespace-nowrap text-slate-700 dark:text-slate-300">
                        {goal.intentsCompleted}/{goal.intentsTotal}
                      </td>
                      <td className="py-3.5 px-4 font-mono text-right tabular-nums whitespace-nowrap text-slate-700 dark:text-slate-300">
                        {goal.turnsUsed}
                      </td>
                      <td className="py-3.5 px-4 font-mono text-right tabular-nums whitespace-nowrap text-slate-700 dark:text-slate-300">
                        {(goal.tokensUsed / 1000).toFixed(1)}k
                      </td>
                      <td className="py-3.5 px-5 font-mono text-slate-500 dark:text-slate-400 tabular-nums whitespace-nowrap">
                        {goal.createdAt}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </section>
      )}
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/*                                TrafficView                                 */
/* -------------------------------------------------------------------------- */

interface TrafficViewProps {
  findings: Finding[];
  onNotify: (msg: string) => void;
}

interface TrafficEntry extends EvidencePair {
  findingId: string;
  findingTitle: string;
  severity: Finding['severity'];
}

export function TrafficView({ findings, onNotify }: TrafficViewProps) {
  const entries = useMemo<TrafficEntry[]>(
    () =>
      findings.flatMap((f) =>
        f.evidence.map((ev) => ({
          ...ev,
          findingId: f.id,
          findingTitle: f.title,
          severity: f.severity,
        })),
      ),
    [findings],
  );

  const [query, setQuery] = useState('');
  const [methodFilter, setMethodFilter] = useState('all');
  const [selectedId, setSelectedId] = useState<string | null>(entries[0]?.id ?? null);

  const filtered = entries.filter((item) => {
    if (methodFilter !== 'all' && item.method !== methodFilter) return false;
    const q = query.trim().toLowerCase();
    if (!q) return true;
    return (
      item.url.toLowerCase().includes(q) ||
      item.findingId.toLowerCase().includes(q) ||
      item.capturedBy.toLowerCase().includes(q) ||
      item.requestRaw.toLowerCase().includes(q)
    );
  });

  const selected =
    filtered.find((e) => e.id === selectedId) ?? filtered[0] ?? null;

  const copyRaw = (label: string, text: string) => {
    navigator.clipboard?.writeText(text).then(
      () => onNotify(`Copied ${label} to clipboard`),
      () => onNotify('Clipboard permission unavailable'),
    );
  };

  return (
    <div className="space-y-6">
      <div>
        <h2 className="font-display text-lg font-semibold text-slate-900 dark:text-slate-100">
          Traffic
        </h2>
        <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
          HTTP request and response pairs recorded by the built-in proxy and browser extension.
        </p>
      </div>

      <section className="bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-lg overflow-hidden">
        <div className="px-5 py-3 border-b border-slate-200 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-slate-50/70 dark:bg-slate-900/40">
          <div className="flex items-center gap-1">
            {['all', 'GET', 'POST', 'PUT', 'DELETE'].map((m) => (
              <button
                key={m}
                type="button"
                onClick={() => setMethodFilter(m)}
                className={`px-2.5 py-1 text-xs font-mono font-medium rounded cursor-pointer ${
                  methodFilter === m
                    ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 border border-slate-200 dark:border-slate-700'
                    : 'text-slate-600 dark:text-slate-400 border border-transparent'
                }`}
              >
                {m === 'all' ? 'ALL' : m}
              </button>
            ))}
          </div>

          <div className="relative sm:w-64">
            <Search className="h-3.5 w-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search URL, finding, header..."
              className="w-full pl-8 pr-3 py-1.5 text-xs rounded-md bg-white dark:bg-[#0B0F17] border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100"
            />
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-500 dark:text-slate-400 font-medium">
                <th className="py-3 px-5 whitespace-nowrap">Time</th>
                <th className="py-3 px-4 whitespace-nowrap">Method</th>
                <th className="py-3 px-4">URL</th>
                <th className="py-3 px-4 whitespace-nowrap text-right">Status</th>
                <th className="py-3 px-4 whitespace-nowrap text-right">Latency</th>
                <th className="py-3 px-4 whitespace-nowrap">Capture</th>
                <th className="py-3 px-5 whitespace-nowrap">Finding</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-12 px-5 text-center text-slate-500 dark:text-slate-400">
                    No captured HTTP traffic matches this filter.
                  </td>
                </tr>
              ) : (
                filtered.map((item) => (
                  <tr
                    key={item.id}
                    onClick={() => setSelectedId(item.id)}
                    className={`cursor-pointer transition-colors ${
                      selected?.id === item.id
                        ? 'bg-blue-50/70 dark:bg-blue-950/25'
                        : 'hover:bg-slate-50/70 dark:hover:bg-slate-800/30'
                    }`}
                  >
                    <td className="py-3 px-5 font-mono text-slate-500 dark:text-slate-400 tabular-nums whitespace-nowrap">
                      {item.capturedAt}
                    </td>
                    <td className="py-3 px-4 font-mono font-semibold text-slate-900 dark:text-slate-100 whitespace-nowrap">
                      {item.method}
                    </td>
                    <td className="py-3 px-4 font-mono text-slate-700 dark:text-slate-300 max-w-md truncate">
                      {item.url}
                    </td>
                    <td
                      className={`py-3 px-4 font-mono font-semibold text-right tabular-nums whitespace-nowrap ${
                        item.statusCode >= 500
                          ? 'text-red-700 dark:text-red-400'
                          : item.statusCode >= 300
                            ? 'text-amber-700 dark:text-amber-400'
                            : 'text-emerald-700 dark:text-emerald-400'
                      }`}
                    >
                      {item.statusCode}
                    </td>
                    <td className="py-3 px-4 font-mono text-right tabular-nums text-slate-600 dark:text-slate-400 whitespace-nowrap">
                      {item.latencyMs}ms
                    </td>
                    <td className="py-3 px-4 text-slate-600 dark:text-slate-400 whitespace-nowrap">
                      {item.capturedBy}
                    </td>
                    <td className="py-3 px-5 font-mono text-blue-700 dark:text-blue-400 whitespace-nowrap">
                      {item.findingId}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </section>

      {selected && (
        <section className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <div className="bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-lg overflow-hidden">
            <div className="px-4 py-2.5 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
              <span className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                Raw Request · {selected.method}
              </span>
              <button
                type="button"
                onClick={() => copyRaw('request', selected.requestRaw)}
                className="inline-flex items-center gap-1 text-[11px] text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white cursor-pointer"
              >
                <Copy className="h-3 w-3" />
                Copy
              </button>
            </div>
            <pre className="p-4 text-[11px] font-mono text-slate-800 dark:text-slate-200 bg-slate-50/70 dark:bg-[#0B0F17] overflow-x-auto whitespace-pre-wrap">
              {selected.requestRaw}
            </pre>
          </div>

          <div className="bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-lg overflow-hidden">
            <div className="px-4 py-2.5 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
              <span className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                Raw Response · HTTP {selected.statusCode}
              </span>
              <button
                type="button"
                onClick={() => copyRaw('response', selected.responseRaw)}
                className="inline-flex items-center gap-1 text-[11px] text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white cursor-pointer"
              >
                <Copy className="h-3 w-3" />
                Copy
              </button>
            </div>
            <pre className="p-4 text-[11px] font-mono text-slate-800 dark:text-slate-200 bg-slate-50/70 dark:bg-[#0B0F17] overflow-x-auto whitespace-pre-wrap">
              {selected.responseRaw}
            </pre>
          </div>
        </section>
      )}
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/*                                BrowserView                                 */
/* -------------------------------------------------------------------------- */

interface BrowserViewProps {
  findings: Finding[];
  onOpenTraffic: () => void;
}

export function BrowserView({ findings, onOpenTraffic }: BrowserViewProps) {
  const browserCaptures = useMemo(
    () =>
      findings.flatMap((f) =>
        f.evidence
          .filter((e) => e.capturedBy === 'Browser Extension')
          .map((e) => ({ ...e, findingId: f.id, title: f.title })),
      ),
    [findings],
  );

  const sessions = [
    {
      id: 'brw-session-01',
      worker: 'worker-01',
      profile: 'Headless Chromium · Isolated Profile A',
      origin: 'https://auth.staging.acme.test',
      redirectsBlocked: 2,
      capturedRequests: Math.max(browserCaptures.length, 4),
      status: 'Recording',
      lastAction: 'Inspected OAuth2 authorize redirect URI handling',
    },
    {
      id: 'brw-session-02',
      worker: 'worker-04',
      profile: 'Headless Chromium · Isolated Profile B',
      origin: 'https://api.staging.acme.test',
      redirectsBlocked: 0,
      capturedRequests: 11,
      status: 'Idle',
      lastAction: 'Verified tenant session cookies & SameSite flags',
    },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h2 className="font-display text-lg font-semibold text-slate-900 dark:text-slate-100">
            Browser Extension &amp; Sessions
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            Isolated headless browser sessions feeding DOM flows and redirect captures into the evidence store.
          </p>
        </div>

        <button
          type="button"
          onClick={onOpenTraffic}
          className="px-3 py-2 text-xs font-medium rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#111827] text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer whitespace-nowrap"
        >
          Inspect All Traffic
        </button>
      </div>

      <section className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {sessions.map((s) => (
          <div
            key={s.id}
            className="bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-lg p-5 space-y-3"
          >
            <div className="flex items-center justify-between gap-2 text-xs">
              <span className="font-mono font-semibold text-slate-900 dark:text-slate-100">
                {s.id} · {s.worker}
              </span>
              <span
                className={`font-medium ${
                  s.status === 'Recording'
                    ? 'text-emerald-700 dark:text-emerald-400'
                    : 'text-slate-500 dark:text-slate-400'
                }`}
              >
                {s.status}
              </span>
            </div>
            <div className="text-xs text-slate-700 dark:text-slate-300">{s.lastAction}</div>
            <div className="font-mono text-[11px] text-slate-500 dark:text-slate-400 truncate">
              {s.origin}
            </div>
            <div className="pt-2 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400">
              <span>{s.profile}</span>
              <span className="font-mono tabular-nums">
                {s.capturedRequests} captures · {s.redirectsBlocked} redirects held
              </span>
            </div>
          </div>
        ))}
      </section>

      <section className="bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-lg overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800">
          <h3 className="font-display text-sm font-semibold text-slate-900 dark:text-slate-100">
            Extension-Captured Flows
          </h3>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-500 dark:text-slate-400 font-medium">
                <th className="py-3 px-5 whitespace-nowrap">Captured</th>
                <th className="py-3 px-4 whitespace-nowrap">Method</th>
                <th className="py-3 px-4">Endpoint</th>
                <th className="py-3 px-4 text-right whitespace-nowrap">HTTP</th>
                <th className="py-3 px-5 whitespace-nowrap">Linked Finding</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
              {browserCaptures.length === 0 ? (
                <tr>
                  <td colSpan={5} className="py-10 px-5 text-center text-slate-500 dark:text-slate-400">
                    No browser-extension evidence captures recorded in this target scope.
                  </td>
                </tr>
              ) : (
                browserCaptures.map((cap) => (
                  <tr key={cap.id}>
                    <td className="py-3 px-5 font-mono text-slate-500 dark:text-slate-400 tabular-nums whitespace-nowrap">
                      {cap.capturedAt}
                    </td>
                    <td className="py-3 px-4 font-mono font-semibold text-slate-900 dark:text-slate-100">
                      {cap.method}
                    </td>
                    <td className="py-3 px-4 font-mono text-slate-700 dark:text-slate-300 max-w-md truncate">
                      {cap.url}
                    </td>
                    <td className="py-3 px-4 font-mono text-right tabular-nums text-slate-700 dark:text-slate-300">
                      {cap.statusCode}
                    </td>
                    <td className="py-3 px-5 text-slate-700 dark:text-slate-300 whitespace-nowrap">
                      <span className="font-mono text-blue-700 dark:text-blue-400">{cap.findingId}</span> · {cap.title}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/*                             ToolExecutionView                              */
/* -------------------------------------------------------------------------- */

interface ToolExecutionViewProps {
  activity: ActivityEvent[];
  approvals: ApprovalRequest[];
  workers: WorkerAgent[];
  onInspectApproval: (req: ApprovalRequest) => void;
}

export function ToolExecutionView({
  activity,
  approvals,
  workers,
  onInspectApproval,
}: ToolExecutionViewProps) {
  const [workerFilter, setWorkerFilter] = useState('all');
  const [query, setQuery] = useState('');

  const rows = useMemo(() => {
    const fromActivity = activity
      .filter((e) => Boolean(e.command))
      .map((e) => ({
        id: e.id,
        timestamp: e.timestamp,
        workerId: e.actor,
        goalId: e.goalId,
        summary: e.summary,
        command: e.command!,
        outcome: e.outcome,
        approval: undefined as ApprovalRequest | undefined,
      }));

    const fromApprovals = approvals.map((a) => ({
      id: a.id,
      timestamp: a.requestedAt,
      workerId: a.workerId,
      goalId: a.goalId,
      summary: a.intent,
      command: (a.modifiedArgv ?? a.argv).join(' '),
      outcome:
        a.status === 'pending'
          ? 'pending'
          : a.status === 'denied'
            ? 'blocked'
            : 'nominal',
      approval: a,
    }));

    return [...fromApprovals, ...fromActivity];
  }, [activity, approvals]);

  const filtered = rows.filter((r) => {
    if (workerFilter !== 'all' && r.workerId !== workerFilter) return false;
    const q = query.trim().toLowerCase();
    if (!q) return true;
    return (
      r.command.toLowerCase().includes(q) ||
      r.summary.toLowerCase().includes(q) ||
      r.goalId.toLowerCase().includes(q)
    );
  });

  return (
    <div className="space-y-6">
      <div>
        <h2 className="font-display text-lg font-semibold text-slate-900 dark:text-slate-100">
          Tool Execution
        </h2>
        <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
          Every sandboxed command executed or paused for guardrail approval across worker containers.
        </p>
      </div>

      <section className="bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-lg overflow-hidden">
        <div className="px-5 py-3 border-b border-slate-200 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-slate-50/70 dark:bg-slate-900/40">
          <div className="flex items-center gap-1 overflow-x-auto">
            <button
              type="button"
              onClick={() => setWorkerFilter('all')}
              className={`px-2.5 py-1 text-xs font-medium rounded cursor-pointer ${
                workerFilter === 'all'
                  ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 border border-slate-200 dark:border-slate-700'
                  : 'text-slate-600 dark:text-slate-400 border border-transparent'
              }`}
            >
              All workers
            </button>
            {workers.map((w) => (
              <button
                key={w.id}
                type="button"
                onClick={() => setWorkerFilter(w.id)}
                className={`px-2.5 py-1 text-xs font-mono font-medium rounded cursor-pointer whitespace-nowrap ${
                  workerFilter === w.id
                    ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 border border-slate-200 dark:border-slate-700'
                    : 'text-slate-600 dark:text-slate-400 border border-transparent'
                }`}
              >
                {w.id}
              </button>
            ))}
          </div>

          <div className="relative sm:w-64">
            <Search className="h-3.5 w-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Filter command or goal..."
              className="w-full pl-8 pr-3 py-1.5 text-xs rounded-md bg-white dark:bg-[#0B0F17] border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100"
            />
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-500 dark:text-slate-400 font-medium">
                <th className="py-3 px-5 whitespace-nowrap">Time</th>
                <th className="py-3 px-4 whitespace-nowrap">Worker</th>
                <th className="py-3 px-4">Command (argv)</th>
                <th className="py-3 px-4 whitespace-nowrap">Outcome</th>
                <th className="py-3 px-5 whitespace-nowrap text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={5} className="py-10 px-5 text-center text-slate-500 dark:text-slate-400">
                    No tool executions match your filter.
                  </td>
                </tr>
              ) : (
                filtered.map((row) => (
                  <tr key={row.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/30">
                    <td className="py-3 px-5 font-mono text-slate-500 dark:text-slate-400 tabular-nums whitespace-nowrap">
                      {row.timestamp}
                    </td>
                    <td className="py-3 px-4 font-mono text-slate-800 dark:text-slate-200 whitespace-nowrap">
                      {row.workerId}
                    </td>
                    <td className="py-3 px-4 min-w-[280px]">
                      <div className="font-mono text-[11px] text-slate-900 dark:text-slate-100 break-all">
                        {row.command}
                      </div>
                      <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                        {row.goalId} · {row.summary}
                      </div>
                    </td>
                    <td className="py-3 px-4 whitespace-nowrap">
                      <span
                        className={`font-medium capitalize ${
                          row.outcome === 'pending'
                            ? 'text-amber-700 dark:text-amber-400'
                            : row.outcome === 'blocked'
                              ? 'text-red-700 dark:text-red-400'
                              : row.outcome === 'proved'
                                ? 'text-emerald-700 dark:text-emerald-400'
                                : 'text-slate-600 dark:text-slate-400'
                        }`}
                      >
                        {row.outcome}
                      </span>
                    </td>
                    <td className="py-3 px-5 text-right whitespace-nowrap">
                      {row.approval ? (
                        <button
                          type="button"
                          onClick={() => onInspectApproval(row.approval!)}
                          className="text-xs font-medium text-blue-700 dark:text-blue-400 hover:underline cursor-pointer"
                        >
                          {row.approval.status === 'pending' ? 'Review' : 'Details'}
                        </button>
                      ) : (
                        <span className="text-slate-400">—</span>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/*                             LlmRecordingView                               */
/* -------------------------------------------------------------------------- */

interface LlmRecordingViewProps {
  activity: ActivityEvent[];
  providers: ModelProviderProfile[];
  routing: RoleRouting;
}

export function LlmRecordingView({
  activity,
  providers,
  routing,
}: LlmRecordingViewProps) {
  const records = useMemo(() => {
    const providerMap = new Map(providers.map((p) => [p.id, p]));
    return activity
      .filter((a) => (a.tokens ?? 0) > 0 || a.phase === 'decompose' || a.phase === 'verify')
      .map((a, idx) => {
        const role =
          a.actor === 'planner'
            ? 'Planner'
            : a.phase === 'verify'
              ? 'Verifier'
              : 'Worker';
        const routedId =
          role === 'Planner'
            ? routing.plannerProviderId
            : role === 'Verifier'
              ? routing.verifierProviderId
              : routing.workerProviderId;
        const prof = providerMap.get(routedId);
        return {
          id: `llm-${a.id}`,
          timestamp: a.timestamp,
          role,
          actor: a.actor,
          model: prof?.modelName ?? 'unassigned',
          provider: prof?.name ?? 'Default',
          tokens: a.tokens ?? 1840 + idx * 190,
          latencyMs: (prof?.avgLatencyMs ?? 720) + (idx % 4) * 140,
          summary: a.summary,
          excerpt: a.detail,
        };
      });
  }, [activity, providers, routing]);

  const [selectedId, setSelectedId] = useState<string | null>(records[0]?.id ?? null);
  const selected = records.find((r) => r.id === selectedId) ?? records[0] ?? null;

  return (
    <div className="space-y-6">
      <div>
        <h2 className="font-display text-lg font-semibold text-slate-900 dark:text-slate-100">
          LLM Recording
        </h2>
        <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
          Recorded reasoning calls across Planner, Worker, and Verifier model roles.
        </p>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        <section className="xl:col-span-7 bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-lg overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-500 dark:text-slate-400 font-medium">
                  <th className="py-3 px-5 whitespace-nowrap">Time</th>
                  <th className="py-3 px-4 whitespace-nowrap">Role</th>
                  <th className="py-3 px-4 whitespace-nowrap">Model</th>
                  <th className="py-3 px-4 text-right whitespace-nowrap">Tokens</th>
                  <th className="py-3 px-5 text-right whitespace-nowrap">Latency</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                {records.map((rec) => (
                  <tr
                    key={rec.id}
                    onClick={() => setSelectedId(rec.id)}
                    className={`cursor-pointer transition-colors ${
                      selected?.id === rec.id
                        ? 'bg-blue-50/70 dark:bg-blue-950/25'
                        : 'hover:bg-slate-50/70 dark:hover:bg-slate-800/30'
                    }`}
                  >
                    <td className="py-3 px-5 font-mono text-slate-500 dark:text-slate-400 tabular-nums whitespace-nowrap">
                      {rec.timestamp}
                    </td>
                    <td className="py-3 px-4 font-medium text-slate-900 dark:text-slate-100 whitespace-nowrap">
                      {rec.role}
                    </td>
                    <td className="py-3 px-4 font-mono text-slate-700 dark:text-slate-300 whitespace-nowrap">
                      {rec.model}
                    </td>
                    <td className="py-3 px-4 font-mono text-right tabular-nums text-slate-700 dark:text-slate-300">
                      {rec.tokens.toLocaleString()}
                    </td>
                    <td className="py-3 px-5 font-mono text-right tabular-nums text-slate-500 dark:text-slate-400">
                      {rec.latencyMs}ms
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        {selected && (
          <section className="xl:col-span-5 bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-lg p-5 space-y-4">
            <div className="flex items-center justify-between text-xs">
              <span className="font-semibold text-slate-900 dark:text-slate-100">
                {selected.role} Call Transcript
              </span>
              <span className="font-mono text-slate-500 dark:text-slate-400 tabular-nums">
                {selected.tokens.toLocaleString()} tok · {selected.latencyMs}ms
              </span>
            </div>
            <div className="text-xs text-slate-600 dark:text-slate-400">
              {selected.provider} · <span className="font-mono">{selected.model}</span>
            </div>
            <div className="space-y-1.5">
              <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                Summary
              </div>
              <div className="p-3 rounded-md bg-slate-50 dark:bg-[#0B0F17] border border-slate-200 dark:border-slate-800 text-xs text-slate-900 dark:text-slate-100">
                {selected.summary}
              </div>
            </div>
            <div className="space-y-1.5">
              <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                Output Excerpt
              </div>
              <p className="p-3 rounded-md bg-slate-50 dark:bg-[#0B0F17] border border-slate-200 dark:border-slate-800 text-xs text-slate-700 dark:text-slate-300 leading-relaxed">
                {selected.excerpt}
              </p>
            </div>
          </section>
        )}
      </div>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/*                                 AssetsView                                 */
/* -------------------------------------------------------------------------- */

interface AssetsViewProps {
  selectedAssetId: string | null;
  findings: Finding[];
  darkMode: boolean;
  onSelectAsset: (id: string | null) => void;
  onVerifyFinding: (id: string) => void;
  onOpenFindings: () => void;
}

export function AssetsView({
  selectedAssetId,
  findings,
  darkMode,
  onSelectAsset,
  onVerifyFinding,
  onOpenFindings,
}: AssetsViewProps) {
  const [mode, setMode] = useState<'graph' | 'inventory'>('graph');
  const [kindFilter, setKindFilter] = useState<'all' | AssetNodeKind>('all');
  const [query, setQuery] = useState('');

  const filteredAssets = ASSET_GRAPH_NODES.filter((node) => {
    if (kindFilter !== 'all' && node.kind !== kindFilter) return false;
    const q = query.trim().toLowerCase();
    if (!q) return true;
    return (
      node.label.toLowerCase().includes(q) ||
      node.meta.toLowerCase().includes(q) ||
      node.discoveredBy.toLowerCase().includes(q)
    );
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h2 className="font-display text-lg font-semibold text-slate-900 dark:text-slate-100">
            Assets &amp; Dual Graphs
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            Shared Asset Graph anchored to per-task exploration nodes and verified HTTP evidence.
          </p>
        </div>

        <div className="inline-flex rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#111827] p-0.5 self-start sm:self-auto">
          <button
            type="button"
            onClick={() => setMode('graph')}
            className={`px-3 py-1.5 text-xs font-medium rounded transition-colors cursor-pointer whitespace-nowrap ${
              mode === 'graph'
                ? 'bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-900'
                : 'text-slate-600 dark:text-slate-300'
            }`}
          >
            Dual Graph (D3)
          </button>
          <button
            type="button"
            onClick={() => setMode('inventory')}
            className={`px-3 py-1.5 text-xs font-medium rounded transition-colors cursor-pointer whitespace-nowrap ${
              mode === 'inventory'
                ? 'bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-900'
                : 'text-slate-600 dark:text-slate-300'
            }`}
          >
            Asset Inventory ({ASSET_GRAPH_NODES.length})
          </button>
        </div>
      </div>

      {mode === 'graph' ? (
        <DualGraphView
          selectedAssetId={selectedAssetId}
          findings={findings}
          darkMode={darkMode}
          onSelectAsset={onSelectAsset}
          onVerifyFinding={onVerifyFinding}
          onOpenFindings={onOpenFindings}
        />
      ) : (
        <section className="bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-lg overflow-hidden">
          <div className="px-5 py-3 border-b border-slate-200 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-slate-50/70 dark:bg-slate-900/40">
            <div className="flex items-center gap-1 overflow-x-auto">
              {(['all', 'host', 'subdomain', 'port', 'service', 'endpoint'] as const).map((k) => (
                <button
                  key={k}
                  type="button"
                  onClick={() => setKindFilter(k)}
                  className={`px-2.5 py-1 text-xs font-medium capitalize rounded cursor-pointer whitespace-nowrap ${
                    kindFilter === k
                      ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 border border-slate-200 dark:border-slate-700'
                      : 'text-slate-600 dark:text-slate-400 border border-transparent'
                  }`}
                >
                  {k}
                </button>
              ))}
            </div>

            <div className="relative sm:w-60">
              <Search className="h-3.5 w-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search asset label..."
                className="w-full pl-8 pr-3 py-1.5 text-xs rounded-md bg-white dark:bg-[#0B0F17] border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100"
              />
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-500 dark:text-slate-400 font-medium">
                  <th className="py-3 px-5">Asset</th>
                  <th className="py-3 px-4">Kind</th>
                  <th className="py-3 px-4">Meta</th>
                  <th className="py-3 px-4">Risk</th>
                  <th className="py-3 px-4 text-right">Anchors</th>
                  <th className="py-3 px-5 text-right">Inspect</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                {filteredAssets.map((node) => (
                  <tr key={node.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/30">
                    <td className="py-3 px-5 font-mono font-medium text-slate-900 dark:text-slate-100 whitespace-nowrap">
                      {node.label}
                    </td>
                    <td className="py-3 px-4 capitalize text-slate-600 dark:text-slate-400">
                      {node.kind}
                    </td>
                    <td className="py-3 px-4 text-slate-600 dark:text-slate-400">
                      {node.meta}
                    </td>
                    <td className="py-3 px-4 capitalize font-medium">
                      <span
                        className={
                          node.riskLevel === 'high'
                            ? 'text-red-700 dark:text-red-400'
                            : node.riskLevel === 'medium'
                              ? 'text-amber-700 dark:text-amber-400'
                              : 'text-slate-500 dark:text-slate-400'
                        }
                      >
                        {node.riskLevel}
                      </span>
                    </td>
                    <td className="py-3 px-4 font-mono text-right tabular-nums text-slate-700 dark:text-slate-300">
                      {node.anchorTaskIds.length}
                    </td>
                    <td className="py-3 px-5 text-right">
                      <button
                        type="button"
                        onClick={() => {
                          onSelectAsset(node.id);
                          setMode('graph');
                        }}
                        className="text-xs font-medium text-blue-700 dark:text-blue-400 hover:underline cursor-pointer"
                      >
                        Open in Graph
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/*                               AssetSyncView                                */
/* -------------------------------------------------------------------------- */

interface AssetSyncViewProps {
  connectors: AssetSyncConnector[];
  onToggleConnector: (id: string, enabled: boolean) => void;
  onRunSync: (id: string, name: string) => void;
}

export function AssetSyncView({
  connectors,
  onToggleConnector,
  onRunSync,
}: AssetSyncViewProps) {
  return (
    <div className="space-y-6">
      <div>
        <h2 className="font-display text-lg font-semibold text-slate-900 dark:text-slate-100">
          Asset Sync
        </h2>
        <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
          Discovery connectors that populate and refresh nodes in the Shared Asset Graph. Changes save to the server automatically.
        </p>
      </div>

      <section className="bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-lg divide-y divide-slate-200 dark:divide-slate-800">
        {connectors.map((c) => (
          <div
            key={c.id}
            className="p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
          >
            <div className="space-y-1">
              <div className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                {c.name}
              </div>
              <div className="font-mono text-xs text-slate-500 dark:text-slate-400">
                {c.target}
              </div>
              <div className="text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
                Last synced {c.lastSync} · {c.nodesSynced} nodes linked
              </div>
            </div>

            <div className="flex items-center gap-3 shrink-0">
              <button
                type="button"
                role="switch"
                aria-checked={c.enabled}
                aria-label={`Toggle ${c.name}`}
                onClick={() => onToggleConnector(c.id, !c.enabled)}
                className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors cursor-pointer ${
                  c.enabled ? 'bg-blue-700' : 'bg-slate-300 dark:bg-slate-700'
                }`}
              >
                <span
                  className={`inline-block h-4 w-4 rounded-full bg-white transition-transform ${
                    c.enabled ? 'translate-x-6' : 'translate-x-1'
                  }`}
                />
              </button>

              <button
                type="button"
                disabled={!c.enabled}
                onClick={() => onRunSync(c.id, c.name)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-45 cursor-pointer whitespace-nowrap"
              >
                <RefreshCw className="h-3.5 w-3.5" />
                Run Sync
              </button>
            </div>
          </div>
        ))}
      </section>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/*                               WorkspaceView                                */
/* -------------------------------------------------------------------------- */

interface WorkspaceViewProps {
  companyScopeLabel: string;
  goals: TestingGoal[];
  findings: Finding[];
  approvals: ApprovalRequest[];
  policy: SafetyPolicy;
  onNotify: (msg: string) => void;
}

export function WorkspaceView({
  companyScopeLabel,
  goals,
  findings,
  approvals,
  policy,
  onNotify,
}: WorkspaceViewProps) {
  const downloadJson = (filename: string, payload: unknown, label: string) => {
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.click();
    URL.revokeObjectURL(url);
    onNotify(`Downloaded ${label}`);
  };

  return (
    <div className="space-y-6">
      <div>
        <h2 className="font-display text-lg font-semibold text-slate-900 dark:text-slate-100">
          Workspace
        </h2>
        <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
          Engagement snapshot and portable JSON exports for <span className="font-medium text-slate-700 dark:text-slate-300">{companyScopeLabel}</span>.
        </p>
      </div>

      <section className="grid grid-cols-2 lg:grid-cols-4 border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] rounded-lg divide-y lg:divide-y-0 lg:divide-x divide-slate-200 dark:divide-slate-800">
        <div className="px-5 py-4">
          <div className="text-xs text-slate-500 dark:text-slate-400">Goals in view</div>
          <div className="mt-1 font-display text-2xl font-semibold text-slate-900 dark:text-slate-100 tabular-nums">
            {goals.length}
          </div>
        </div>
        <div className="px-5 py-4">
          <div className="text-xs text-slate-500 dark:text-slate-400">Verified findings</div>
          <div className="mt-1 font-display text-2xl font-semibold text-slate-900 dark:text-slate-100 tabular-nums">
            {findings.filter((f) => f.status === 'verified').length}
          </div>
        </div>
        <div className="px-5 py-4">
          <div className="text-xs text-slate-500 dark:text-slate-400">Approval records</div>
          <div className="mt-1 font-display text-2xl font-semibold text-slate-900 dark:text-slate-100 tabular-nums">
            {approvals.length}
          </div>
        </div>
        <div className="px-5 py-4">
          <div className="text-xs text-slate-500 dark:text-slate-400">Policy rules</div>
          <div className="mt-1 font-display text-2xl font-semibold text-slate-900 dark:text-slate-100 tabular-nums">
            {policy.scopeRules.length + policy.argvRules.length}
          </div>
        </div>
      </section>

      <section className="bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-lg divide-y divide-slate-200 dark:divide-slate-800">
        {[
          {
            title: 'Full Engagement Snapshot',
            desc: 'Includes active goals, findings with HTTP evidence, approval records, and safety policy.',
            file: 'artex-engagement-snapshot.json',
            data: { exportedAt: new Date().toISOString(), scope: companyScopeLabel, goals, findings, approvals, policy },
          },
          {
            title: 'Findings & Proof Bundle',
            desc: 'Structured vulnerability report containing CWE references, CVSS scores, and captured request/response pairs.',
            file: 'artex-findings-report.json',
            data: { exportedAt: new Date().toISOString(), scope: companyScopeLabel, findings },
          },
          {
            title: 'Safety Policy Configuration',
            desc: 'Portable scope allow/deny lists, argv-prefix rules, risk thresholds, and noise governor caps.',
            file: 'artex-safety-policy.json',
            data: policy,
          },
        ].map((exp) => (
          <div
            key={exp.file}
            className="p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
          >
            <div>
              <div className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                {exp.title}
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">{exp.desc}</p>
            </div>
            <button
              type="button"
              onClick={() => downloadJson(exp.file, exp.data, exp.title)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-md border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer whitespace-nowrap shrink-0"
            >
              <Download className="h-3.5 w-3.5" />
              Export JSON
            </button>
          </div>
        ))}
      </section>
    </div>
  );
}
