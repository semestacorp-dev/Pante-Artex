import { useMemo, useState } from 'react';
import {
  Download,
  Moon,
  Pause,
  Play,
  Search,
  Send,
  StepForward,
  Sun,
} from 'lucide-react';
import type {
  ActivityEvent,
  ApprovalRequest,
  ChatbotConnector,
  GuardrailNotification,
  McpServerConfig,
  NavSection,
  NotificationChannels,
  SafetyPolicy,
  SkillModuleConfig,
  WorkerAgent,
} from '../types/artex';
import { SafetyRulesView } from './SafetyRulesView';

/* -------------------------------------------------------------------------- */
/*                              AgentConfigView                               */
/* -------------------------------------------------------------------------- */

interface AgentConfigViewProps {
  workers: WorkerAgent[];
  isRunning: boolean;
  onToggleLoop: () => void;
  onStepLoop: () => void;
}

export function AgentConfigView({
  workers,
  isRunning,
  onToggleLoop,
  onStepLoop,
}: AgentConfigViewProps) {
  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h2 className="font-display text-lg font-semibold text-slate-900 dark:text-slate-100">
            Agent Architecture
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            Central Planner orchestrating numbered Worker sandboxes in a closed execution loop.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onStepLoop}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#111827] text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer whitespace-nowrap"
          >
            <StepForward className="h-3.5 w-3.5" />
            Step Loop
          </button>
          <button
            type="button"
            onClick={onToggleLoop}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-md bg-blue-700 hover:bg-blue-800 text-white cursor-pointer whitespace-nowrap"
          >
            {isRunning ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
            {isRunning ? 'Pause Loop' : 'Resume Loop'}
          </button>
        </div>
      </div>

      <section className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {workers.map((w) => (
          <div
            key={w.id}
            className="bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-lg p-5 space-y-3"
          >
            <div className="flex items-center justify-between text-xs">
              <span className="font-mono font-semibold text-slate-900 dark:text-slate-100">
                {w.id} · {w.sandboxId}
              </span>
              <span
                className={`font-medium capitalize ${
                  w.status === 'running'
                    ? 'text-emerald-700 dark:text-emerald-400'
                    : w.status === 'waiting_approval'
                      ? 'text-amber-700 dark:text-amber-400'
                      : w.status === 'blocked'
                        ? 'text-red-700 dark:text-red-400'
                        : 'text-slate-500 dark:text-slate-400'
                }`}
              >
                {w.status === 'waiting_approval' ? 'Awaiting approval' : w.status}
              </span>
            </div>
            <p className="text-xs text-slate-700 dark:text-slate-300 leading-relaxed">
              {w.currentIntent}
            </p>
            <div className="pt-2 border-t border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-500 dark:text-slate-400">
              <span>{w.isolation}</span>
              <span className="font-mono tabular-nums">
                {w.requestsPerSec.toFixed(1)} rps · {(w.tokensUsed / 1000).toFixed(1)}k tok · {w.uptime}
              </span>
            </div>
          </div>
        ))}
      </section>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/*                                  McpView                                   */
/* -------------------------------------------------------------------------- */

export function McpView({
  servers,
  onToggleServer,
}: {
  servers: McpServerConfig[];
  onToggleServer: (id: string, name: string, enabled: boolean) => void;
}) {
  return (
    <div className="space-y-6">
      <div>
        <h2 className="font-display text-lg font-semibold text-slate-900 dark:text-slate-100">
          MCP Servers
        </h2>
        <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
          Model Context Protocol integrations exposed to the Planner and Worker sandboxes. Changes persist on the server.
        </p>
      </div>

      <section className="bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-lg divide-y divide-slate-200 dark:divide-slate-800">
        {servers.map((srv) => (
          <div key={srv.id} className="p-5 flex items-start justify-between gap-4">
            <div className="space-y-1">
              <div className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                {srv.name}
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400 max-w-2xl">{srv.desc}</p>
              <div className="text-[11px] font-mono text-slate-500 dark:text-slate-400 tabular-nums">
                {srv.transport} · {srv.tools} tools
              </div>
            </div>
            <Switch
              checked={srv.enabled}
              label={`Toggle ${srv.name}`}
              onChange={(next) => onToggleServer(srv.id, srv.name, next)}
            />
          </div>
        ))}
      </section>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/*                                 SkillView                                  */
/* -------------------------------------------------------------------------- */

export function SkillView({
  skills,
  onToggleSkill,
}: {
  skills: SkillModuleConfig[];
  onToggleSkill: (id: string, name: string, enabled: boolean) => void;
}) {
  return (
    <div className="space-y-6">
      <div>
        <h2 className="font-display text-lg font-semibold text-slate-900 dark:text-slate-100">
          Skills
        </h2>
        <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
          Reusable assessment playbooks available to the Planner during goal decomposition. Changes persist on the server.
        </p>
      </div>

      <section className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {skills.map((sk) => (
          <div
            key={sk.id}
            className="bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-lg p-5 flex items-start justify-between gap-4"
          >
            <div className="space-y-1.5">
              <div className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                {sk.name}
              </div>
              <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                Phase: {sk.phase}
              </div>
              <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                {sk.desc}
              </p>
            </div>
            <Switch
              checked={sk.enabled}
              label={`Toggle ${sk.name}`}
              onChange={(next) => onToggleSkill(sk.id, sk.name, next)}
            />
          </div>
        ))}
      </section>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/*                                 ToolsView                                  */
/* -------------------------------------------------------------------------- */

export function ToolsView({
  policy,
  onNavigate,
}: {
  policy: SafetyPolicy;
  onNavigate: (section: NavSection) => void;
}) {
  const binaries = [
    { name: 'httpx', category: 'HTTP Probing', purpose: 'Status, header, and TLS fingerprinting' },
    { name: 'curl', category: 'HTTP Replay', purpose: 'Targeted request reproduction and proof capture' },
    { name: 'nmap', category: 'Port Discovery', purpose: 'Service banner and open port enumeration' },
    { name: 'ffuf', category: 'Route Fuzzing', purpose: 'Endpoint and parameter discovery under RPS caps' },
    { name: 'sqlmap', category: 'Injection Testing', purpose: 'SQL injection verification (strictly gated)' },
    { name: 'prove_goal', category: 'Verifier', purpose: 'Closes testing goals only with linked HTTP evidence' },
  ];

  const matchedAction = (name: string) => {
    const rule = policy.argvRules.find(
      (r) => r.enabled && r.prefix.toLowerCase().startsWith(name.toLowerCase()),
    );
    return rule ? { action: rule.action, maxRisk: rule.maxRisk, prefix: rule.prefix } : null;
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h2 className="font-display text-lg font-semibold text-slate-900 dark:text-slate-100">
            Sandbox Tools
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            Registered security binaries cross-referenced against active argv-prefix interception rules.
          </p>
        </div>
        <button
          type="button"
          onClick={() => onNavigate('interception_rules')}
          className="px-3 py-2 text-xs font-medium rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#111827] text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer whitespace-nowrap"
        >
          Edit Interception Rules
        </button>
      </div>

      <section className="bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-lg overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-500 dark:text-slate-400 font-medium">
                <th className="py-3 px-5">Binary</th>
                <th className="py-3 px-4">Category</th>
                <th className="py-3 px-4">Purpose</th>
                <th className="py-3 px-4">Rule Policy</th>
                <th className="py-3 px-5 text-right">Max Risk</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
              {binaries.map((bin) => {
                const match = matchedAction(bin.name);
                return (
                  <tr key={bin.name}>
                    <td className="py-3 px-5 font-mono font-semibold text-slate-900 dark:text-slate-100 whitespace-nowrap">
                      {bin.name}
                    </td>
                    <td className="py-3 px-4 text-slate-600 dark:text-slate-400 whitespace-nowrap">
                      {bin.category}
                    </td>
                    <td className="py-3 px-4 text-slate-600 dark:text-slate-300">
                      {bin.purpose}
                    </td>
                    <td className="py-3 px-4 whitespace-nowrap font-medium">
                      {match ? (
                        <span
                          className={
                            match.action === 'allow'
                              ? 'text-emerald-700 dark:text-emerald-400'
                              : match.action === 'require_approval'
                                ? 'text-amber-700 dark:text-amber-400'
                                : 'text-red-700 dark:text-red-400'
                          }
                        >
                          {match.action.replace('_', ' ')}
                        </span>
                      ) : (
                        <span className="text-slate-500 dark:text-slate-400">Default gate</span>
                      )}
                    </td>
                    <td className="py-3 px-5 font-mono text-right tabular-nums text-slate-700 dark:text-slate-300">
                      {match ? match.maxRisk : '—'}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/*                             NotificationsView                              */
/* -------------------------------------------------------------------------- */

interface NotificationsViewProps {
  notifications: GuardrailNotification[];
  channels: NotificationChannels;
  onUpdateChannels: (next: NotificationChannels, label: string) => void;
  onMarkAllRead: () => void;
  onOpenNotification: (n: GuardrailNotification) => void;
}

export function NotificationsView({
  notifications,
  channels,
  onUpdateChannels,
  onMarkAllRead,
  onOpenNotification,
}: NotificationsViewProps) {
  const [filter, setFilter] = useState<'all' | 'unread'>('all');

  const visible = notifications.filter((n) => filter === 'all' || !n.read);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h2 className="font-display text-lg font-semibold text-slate-900 dark:text-slate-100">
            Notifications
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            Real-time guardrail alerts and server-saved delivery channel preferences.
          </p>
        </div>

        <button
          type="button"
          onClick={onMarkAllRead}
          className="px-3 py-2 text-xs font-medium rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#111827] text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer whitespace-nowrap"
        >
          Mark all read
        </button>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        <section className="xl:col-span-8 bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-lg overflow-hidden">
          <div className="px-5 py-3 border-b border-slate-200 dark:border-slate-800 flex items-center gap-1 bg-slate-50/70 dark:bg-slate-900/40">
            {(['all', 'unread'] as const).map((f) => (
              <button
                key={f}
                type="button"
                onClick={() => setFilter(f)}
                className={`px-3 py-1 text-xs font-medium capitalize rounded cursor-pointer ${
                  filter === f
                    ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 border border-slate-200 dark:border-slate-700'
                    : 'text-slate-600 dark:text-slate-400 border border-transparent'
                }`}
              >
                {f}
              </button>
            ))}
          </div>

          <div className="divide-y divide-slate-200 dark:divide-slate-800">
            {visible.length === 0 ? (
              <div className="py-12 px-5 text-center text-xs text-slate-500 dark:text-slate-400">
                No notifications in this view.
              </div>
            ) : (
              visible.map((n) => (
                <div
                  key={n.id}
                  className={`px-5 py-4 space-y-1.5 text-xs ${
                    n.read ? '' : 'bg-amber-50/35 dark:bg-amber-950/15'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2 text-[11px] text-slate-500 dark:text-slate-400">
                    <span className="font-mono tabular-nums">
                      {n.timestamp} · {n.workerId}
                    </span>
                    <span
                      className={`font-semibold capitalize ${
                        n.severity === 'critical'
                          ? 'text-red-700 dark:text-red-400'
                          : n.severity === 'warning'
                            ? 'text-amber-700 dark:text-amber-400'
                            : 'text-slate-500 dark:text-slate-400'
                      }`}
                    >
                      {n.severity}
                    </span>
                  </div>
                  <div className="text-sm font-medium text-slate-900 dark:text-slate-100">
                    {n.title}
                  </div>
                  <p className="text-slate-600 dark:text-slate-400 leading-relaxed">{n.message}</p>
                  {n.approvalId && (
                    <button
                      type="button"
                      onClick={() => onOpenNotification(n)}
                      className="pt-1 text-xs font-medium text-blue-700 dark:text-blue-400 hover:underline cursor-pointer"
                    >
                      Review &amp; decide ({n.approvalId})
                    </button>
                  )}
                </div>
              ))
            )}
          </div>
        </section>

        <section className="xl:col-span-4 bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-lg p-5 space-y-4">
          <h3 className="font-display text-sm font-semibold text-slate-900 dark:text-slate-100">
            Delivery Channels
          </h3>
          <div className="space-y-4">
            <div className="flex items-center justify-between gap-3">
              <div>
                <div className="text-xs font-medium text-slate-900 dark:text-slate-100">
                  In-app guardrail banner
                </div>
                <div className="text-[11px] text-slate-500 dark:text-slate-400">
                  Immediate pause banner and bell badge
                </div>
              </div>
              <Switch
                checked={channels.inApp}
                label="Toggle in-app notifications"
                onChange={(v) =>
                  onUpdateChannels(
                    { ...channels, inApp: v },
                    `In-app alerts ${v ? 'enabled' : 'disabled'}`,
                  )
                }
              />
            </div>

            <div className="flex items-center justify-between gap-3">
              <div>
                <div className="text-xs font-medium text-slate-900 dark:text-slate-100">
                  Outbound webhook
                </div>
                <div className="text-[11px] text-slate-500 dark:text-slate-400">
                  Signed POST on approval triggers
                </div>
              </div>
              <Switch
                checked={channels.webhook}
                label="Toggle webhook notifications"
                onChange={(v) =>
                  onUpdateChannels(
                    { ...channels, webhook: v },
                    `Webhook alerts ${v ? 'enabled' : 'disabled'}`,
                  )
                }
              />
            </div>

            <div className="flex items-center justify-between gap-3">
              <div>
                <div className="text-xs font-medium text-slate-900 dark:text-slate-100">
                  Email digest
                </div>
                <div className="text-[11px] text-slate-500 dark:text-slate-400">
                  Summary of proved findings and decisions
                </div>
              </div>
              <Switch
                checked={channels.email}
                label="Toggle email digest"
                onChange={(v) =>
                  onUpdateChannels(
                    { ...channels, email: v },
                    `Email digest ${v ? 'enabled' : 'disabled'}`,
                  )
                }
              />
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/*                                ChatbotView                                 */
/* -------------------------------------------------------------------------- */

export function ChatbotView({
  bots,
  onToggleBot,
  onTestBot,
}: {
  bots: ChatbotConnector[];
  onToggleBot: (id: string, name: string, enabled: boolean) => void;
  onTestBot: (id: string, name: string) => void;
}) {
  return (
    <div className="space-y-6">
      <div>
        <h2 className="font-display text-lg font-semibold text-slate-900 dark:text-slate-100">
          Chat bot
        </h2>
        <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
          Outbound chat-bot connectors for approval escalation and finding alerts. Test dispatches are logged on the server.
        </p>
      </div>

      <section className="bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-lg divide-y divide-slate-200 dark:divide-slate-800">
        {bots.map((bot) => (
          <div
            key={bot.id}
            className="p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
          >
            <div className="space-y-1">
              <div className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                {bot.name}
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400 max-w-2xl">{bot.desc}</p>
              <div className="font-mono text-[11px] text-slate-500 dark:text-slate-400">
                Destination: {bot.target}
              </div>
            </div>

            <div className="flex items-center gap-3 shrink-0">
              <button
                type="button"
                disabled={!bot.enabled}
                onClick={() => onTestBot(bot.id, bot.name)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-45 cursor-pointer whitespace-nowrap"
              >
                <Send className="h-3.5 w-3.5" />
                Send Test
              </button>
              <Switch
                checked={bot.enabled}
                label={`Toggle ${bot.name}`}
                onChange={(next) => onToggleBot(bot.id, bot.name, next)}
              />
            </div>
          </div>
        ))}
      </section>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/*                                  LogsView                                  */
/* -------------------------------------------------------------------------- */

interface LogsViewProps {
  activity: ActivityEvent[];
  approvals: ApprovalRequest[];
  onNotify: (msg: string) => void;
}

export function LogsView({ activity, approvals, onNotify }: LogsViewProps) {
  const [query, setQuery] = useState('');
  const [outcomeFilter, setOutcomeFilter] = useState('all');

  const records = useMemo(() => {
    const actLogs = activity.map((a) => ({
      id: a.id,
      timestamp: a.timestamp,
      actor: a.actor,
      category: a.phase,
      outcome: a.outcome,
      message: a.summary,
      detail: a.detail,
    }));
    const appLogs = approvals
      .filter((a) => a.decidedAt)
      .map((a) => ({
        id: `log-${a.id}`,
        timestamp: a.decidedAt!,
        actor: 'operator',
        category: 'approval',
        outcome: a.status === 'denied' ? 'blocked' : 'nominal',
        message: `${a.id}: ${a.status.replace('_', ' ')} (${a.targetHost})`,
        detail: a.decisionNote || a.intent,
      }));
    return [...appLogs, ...actLogs];
  }, [activity, approvals]);

  const filtered = records.filter((r) => {
    if (outcomeFilter !== 'all' && r.outcome !== outcomeFilter) return false;
    const q = query.trim().toLowerCase();
    if (!q) return true;
    return (
      r.message.toLowerCase().includes(q) ||
      r.actor.toLowerCase().includes(q) ||
      r.detail.toLowerCase().includes(q)
    );
  });

  const exportLogs = () => {
    const blob = new Blob([JSON.stringify(filtered, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'artex-audit-logs.json';
    a.click();
    URL.revokeObjectURL(url);
    onNotify('Exported audit logs JSON');
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h2 className="font-display text-lg font-semibold text-slate-900 dark:text-slate-100">
            Logs
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            Searchable audit trail of planner turns, sandbox actions, and operator approval decisions.
          </p>
        </div>

        <button
          type="button"
          onClick={exportLogs}
          className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#111827] text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer whitespace-nowrap"
        >
          <Download className="h-3.5 w-3.5" />
          Export Logs
        </button>
      </div>

      <section className="bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-lg overflow-hidden">
        <div className="px-5 py-3 border-b border-slate-200 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-slate-50/70 dark:bg-slate-900/40">
          <div className="flex items-center gap-1 overflow-x-auto">
            {['all', 'nominal', 'flagged', 'blocked', 'pending', 'proved'].map((o) => (
              <button
                key={o}
                type="button"
                onClick={() => setOutcomeFilter(o)}
                className={`px-2.5 py-1 text-xs font-medium capitalize rounded cursor-pointer whitespace-nowrap ${
                  outcomeFilter === o
                    ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 border border-slate-200 dark:border-slate-700'
                    : 'text-slate-600 dark:text-slate-400 border border-transparent'
                }`}
              >
                {o}
              </button>
            ))}
          </div>

          <div className="relative sm:w-64">
            <Search className="h-3.5 w-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search actor or message..."
              className="w-full pl-8 pr-3 py-1.5 text-xs rounded-md bg-white dark:bg-[#0B0F17] border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100"
            />
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-500 dark:text-slate-400 font-medium">
                <th className="py-3 px-5 whitespace-nowrap">Time</th>
                <th className="py-3 px-4 whitespace-nowrap">Actor</th>
                <th className="py-3 px-4 whitespace-nowrap">Category</th>
                <th className="py-3 px-4">Message</th>
                <th className="py-3 px-5 whitespace-nowrap">Outcome</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
              {filtered.map((r) => (
                <tr key={r.id}>
                  <td className="py-3 px-5 font-mono text-slate-500 dark:text-slate-400 tabular-nums whitespace-nowrap">
                    {r.timestamp}
                  </td>
                  <td className="py-3 px-4 font-mono text-slate-800 dark:text-slate-200 whitespace-nowrap">
                    {r.actor}
                  </td>
                  <td className="py-3 px-4 capitalize text-slate-600 dark:text-slate-400 whitespace-nowrap">
                    {r.category}
                  </td>
                  <td className="py-3 px-4">
                    <div className="text-slate-900 dark:text-slate-100">{r.message}</div>
                    <div className="text-[11px] text-slate-500 dark:text-slate-400 line-clamp-1">
                      {r.detail}
                    </div>
                  </td>
                  <td
                    className={`py-3 px-5 capitalize font-medium whitespace-nowrap ${
                      r.outcome === 'blocked'
                        ? 'text-red-700 dark:text-red-400'
                        : r.outcome === 'flagged' || r.outcome === 'pending'
                          ? 'text-amber-700 dark:text-amber-400'
                          : r.outcome === 'proved'
                            ? 'text-emerald-700 dark:text-emerald-400'
                            : 'text-slate-600 dark:text-slate-400'
                    }`}
                  >
                    {r.outcome}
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

/* -------------------------------------------------------------------------- */
/*                             SystemSettingsView                             */
/* -------------------------------------------------------------------------- */

interface SystemSettingsViewProps {
  darkMode: boolean;
  onToggleTheme: () => void;
  policy: SafetyPolicy;
  onUpdatePolicy: (policy: SafetyPolicy) => void;
  onResetPolicy: () => void;
  onNotify: (msg: string) => void;
}

export function SystemSettingsView({
  darkMode,
  onToggleTheme,
  policy,
  onUpdatePolicy,
  onResetPolicy,
  onNotify,
}: SystemSettingsViewProps) {
  return (
    <div className="space-y-6">
      <section className="bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-lg p-5 flex items-center justify-between gap-4">
        <div>
          <h3 className="font-display text-sm font-semibold text-slate-900 dark:text-slate-100">
            Appearance
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            Switch between crisp light and low-glare dark workspace surfaces.
          </p>
        </div>
        <button
          type="button"
          onClick={onToggleTheme}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-md border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer whitespace-nowrap"
        >
          {darkMode ? <Sun className="h-3.5 w-3.5" /> : <Moon className="h-3.5 w-3.5" />}
          {darkMode ? 'Light mode' : 'Dark mode'}
        </button>
      </section>

      <SafetyRulesView
        policy={policy}
        onUpdatePolicy={onUpdatePolicy}
        onResetPolicy={onResetPolicy}
        onNotify={onNotify}
        initialTab="budgets"
        heading="System Settings & Noise Governors"
      />
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/*                               Shared Switch                                */
/* -------------------------------------------------------------------------- */

function Switch({
  checked,
  label,
  onChange,
}: {
  checked: boolean;
  label: string;
  onChange: (next: boolean) => void;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      onClick={() => onChange(!checked)}
      className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors cursor-pointer ${
        checked ? 'bg-blue-700' : 'bg-slate-300 dark:bg-slate-700'
      }`}
    >
      <span
        className={`inline-block h-4 w-4 rounded-full bg-white transition-transform ${
          checked ? 'translate-x-6' : 'translate-x-1'
        }`}
      />
    </button>
  );
}
