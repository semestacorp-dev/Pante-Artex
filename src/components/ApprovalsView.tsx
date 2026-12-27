import { useState } from 'react';
import { Pencil, ShieldAlert } from 'lucide-react';
import { ApprovalRequest } from '../types/artex';

interface ApprovalsViewProps {
  approvals: ApprovalRequest[];
  onInspect: (request: ApprovalRequest) => void;
  onSimulateTrigger: () => void;
  onDecide: (
    id: string,
    decision: 'approved' | 'approved_prefix' | 'approved_modified' | 'denied',
  ) => void;
}

export function ApprovalsView({
  approvals,
  onInspect,
  onSimulateTrigger,
  onDecide,
}: ApprovalsViewProps) {
  const [filter, setFilter] = useState<'pending' | 'resolved' | 'all'>('pending');

  const visible = approvals.filter((req) => {
    if (filter === 'pending') return req.status === 'pending';
    if (filter === 'resolved') return req.status !== 'pending';
    return true;
  });

  const pendingCount = approvals.filter((a) => a.status === 'pending').length;

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h2 className="font-display text-lg font-semibold text-slate-900 dark:text-slate-100">
            Human-in-the-Loop Approval Gates
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            Intercepted worker commands paused by risk scoring, mutating HTTP rules, or scope boundaries.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={onSimulateTrigger}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-amber-800 dark:text-amber-300 border border-amber-300 dark:border-amber-800/80 bg-amber-50 dark:bg-amber-950/30 hover:bg-amber-100/80 dark:hover:bg-amber-950/60 rounded-md transition-colors cursor-pointer whitespace-nowrap"
          >
            <ShieldAlert className="h-3.5 w-3.5" />
            Simulate Guardrail Trigger
          </button>

          <div className="flex items-center p-1 bg-slate-100 dark:bg-slate-800/80 rounded-md border border-slate-200 dark:border-slate-700">
            {(
              [
                ['pending', `Pending (${pendingCount})`],
                ['resolved', 'Resolved'],
                ['all', 'All'],
              ] as const
            ).map(([val, label]) => (
              <button
                key={val}
                type="button"
                onClick={() => setFilter(val)}
                className={`px-3 py-1.5 text-xs font-medium rounded transition-colors whitespace-nowrap shrink-0 cursor-pointer tabular-nums ${
                  filter === val
                    ? 'bg-white dark:bg-[#111827] text-slate-900 dark:text-slate-100 shadow-xs'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {visible.length === 0 ? (
        <div className="bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-lg px-6 py-14 text-center space-y-2">
          <div className="text-sm font-medium text-slate-900 dark:text-slate-100">
            No {filter === 'pending' ? 'pending' : 'matching'} approval requests
          </div>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Commands exceeding your risk threshold or hitting a policy boundary pause here automatically.
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {visible.map((req) => {
            const riskTone =
              req.riskScore >= 80
                ? 'text-red-700 dark:text-red-400'
                : req.riskScore >= 60
                  ? 'text-amber-700 dark:text-amber-400'
                  : 'text-emerald-700 dark:text-emerald-400';

            const activeCmd = (req.modifiedArgv ?? req.argv).join(' ');

            return (
              <article
                key={req.id}
                className="bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-lg overflow-hidden"
              >
                <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-slate-500 dark:text-slate-400">
                    <span className="font-mono font-medium text-slate-900 dark:text-slate-100">
                      {req.id}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono">{req.workerId}</span>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono">{req.goalId}</span>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono tabular-nums">{req.requestedAt}</span>
                  </div>

                  <div className="flex items-center gap-3 text-xs">
                    <span className={`font-mono font-semibold tabular-nums ${riskTone}`}>
                      Risk {req.riskScore}/100
                    </span>
                    <span aria-hidden="true" className="text-slate-300 dark:text-slate-700">
                      |
                    </span>
                    <span
                      className={`font-medium capitalize ${
                        req.status === 'pending'
                          ? 'text-amber-700 dark:text-amber-400'
                          : req.status === 'denied'
                            ? 'text-red-700 dark:text-red-400'
                            : 'text-emerald-700 dark:text-emerald-400'
                      }`}
                    >
                      {req.status === 'approved_prefix'
                        ? 'Prefix allowed'
                        : req.status === 'approved_modified'
                          ? 'Modified & approved'
                          : req.status}
                    </span>
                  </div>
                </div>

                <div className="p-6 space-y-5">
                  <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                    <div className="lg:col-span-2 space-y-3">
                      <div>
                        <h3 className="font-display text-base font-semibold text-slate-900 dark:text-slate-100">
                          {req.intent}
                        </h3>
                        <p className="mt-1 text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                          {req.rationale}
                        </p>
                      </div>

                      <div className="space-y-1.5">
                        <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                          {req.modifiedArgv ? 'Modified command executed' : 'Proposed tool command'} · {req.matchedRule}
                        </div>
                        <pre className="p-3.5 rounded-md bg-slate-50 dark:bg-[#0B0F17] border border-slate-200 dark:border-slate-800 font-mono text-[11px] text-slate-900 dark:text-slate-100 overflow-x-auto whitespace-pre-wrap break-all">
                          {activeCmd}
                        </pre>
                      </div>
                    </div>

                    <div className="space-y-3">
                      <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                        Target &amp; Risk Breakdown
                      </div>
                      <div className="text-xs space-y-1 pb-2 border-b border-slate-100 dark:border-slate-800/70">
                        <div className="font-mono text-slate-900 dark:text-slate-100">
                          {req.targetHost}
                        </div>
                        <div className="text-slate-500 dark:text-slate-400 font-mono text-[11px]">
                          {req.targetDetails.ip}:{req.targetDetails.port} · {req.targetDetails.environment}
                        </div>
                      </div>
                      <ul className="space-y-2 text-xs">
                        {req.riskFactors.map((factor) => (
                          <li
                            key={factor.label}
                            className="flex items-center justify-between gap-3 py-1 border-b border-slate-100 dark:border-slate-800/70 last:border-0"
                          >
                            <span className="text-slate-700 dark:text-slate-300">
                              {factor.label}
                            </span>
                            <span className="font-mono font-medium text-slate-900 dark:text-slate-100 tabular-nums shrink-0">
                              +{factor.weight}
                            </span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  </div>

                  {req.status === 'pending' ? (
                    <div className="flex flex-wrap items-center justify-between gap-3 pt-4 border-t border-slate-200 dark:border-slate-800">
                      <span className="text-xs text-slate-500 dark:text-slate-400">
                        Boundary: {req.policyBoundary}
                      </span>
                      <div className="flex flex-wrap items-center gap-2">
                        <button
                          type="button"
                          onClick={() => onDecide(req.id, 'denied')}
                          className="px-3.5 py-2 text-xs font-medium text-red-700 dark:text-red-400 border border-red-200 dark:border-red-900/60 hover:bg-red-50 dark:hover:bg-red-950/30 rounded-md transition-colors cursor-pointer"
                        >
                          Reject
                        </button>
                        <button
                          type="button"
                          onClick={() => onInspect(req)}
                          className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 border border-slate-300 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 rounded-md transition-colors cursor-pointer"
                        >
                          <Pencil className="h-3 w-3" />
                          Modify Command
                        </button>
                        <button
                          type="button"
                          onClick={() => onDecide(req.id, 'approved')}
                          className="px-4 py-2 text-xs font-medium text-white bg-blue-700 hover:bg-blue-800 rounded-md transition-colors cursor-pointer"
                        >
                          Approve
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div className="pt-3 border-t border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400">
                      <span>
                        Decision recorded at {req.decidedAt ?? 'now'}
                        {req.decisionNote ? ` · ${req.decisionNote}` : ''}
                      </span>
                      <button
                        type="button"
                        onClick={() => onInspect(req)}
                        className="font-medium text-blue-700 dark:text-blue-400 hover:underline cursor-pointer"
                      >
                        Review details
                      </button>
                    </div>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
