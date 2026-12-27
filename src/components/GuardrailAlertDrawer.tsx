import { useEffect, useState } from 'react';
import { AlertTriangle, RotateCcw, ShieldCheck, X } from 'lucide-react';
import { ApprovalRequest, SafetyPolicy } from '../types/artex';
import { evaluateArgvCommand, evaluateScopeTarget } from '../utils/policyEngine';

interface GuardrailAlertDrawerProps {
  request: ApprovalRequest | null;
  policy: SafetyPolicy;
  onClose: () => void;
  onAskAssistant?: (prompt: string) => void;
  onDecide: (
    id: string,
    decision: 'approved' | 'approved_prefix' | 'approved_modified' | 'denied',
    options?: { modifiedCommand?: string; note?: string },
  ) => void;
}

export function GuardrailAlertDrawer({
  request,
  policy,
  onClose,
  onAskAssistant,
  onDecide,
}: GuardrailAlertDrawerProps) {
  const originalCommand = request ? request.argv.join(' ') : '';
  const [draftCommand, setDraftCommand] = useState(originalCommand);
  const [operatorNote, setOperatorNote] = useState('');

  useEffect(() => {
    if (request) {
      setDraftCommand((request.modifiedArgv ?? request.argv).join(' '));
      setOperatorNote('');
    }
  }, [request]);

  if (!request) return null;

  const isModified = draftCommand.trim() !== originalCommand.trim();
  const liveEval = evaluateArgvCommand(draftCommand, policy);
  const scopeEval = evaluateScopeTarget(request.targetHost, policy);

  const effectiveRisk = isModified ? liveEval.estimatedRisk : request.riskScore;
  const riskTone =
    effectiveRisk >= 80
      ? 'text-red-700 dark:text-red-400'
      : effectiveRisk >= 60
        ? 'text-amber-700 dark:text-amber-400'
        : 'text-emerald-700 dark:text-emerald-400';

  const riskBarTone =
    effectiveRisk >= 80
      ? 'bg-red-600 dark:bg-red-500'
      : effectiveRisk >= 60
        ? 'bg-amber-500 dark:bg-amber-400'
        : 'bg-emerald-600 dark:bg-emerald-500';

  const isPending = request.status === 'pending';

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end"
      role="dialog"
      aria-modal="true"
      aria-labelledby="guardrail-drawer-title"
    >
      <div
        className="fixed inset-0 bg-slate-950/45 backdrop-blur-[1px]"
        onClick={onClose}
        aria-hidden="true"
      />

      <div className="relative z-10 w-full max-w-xl h-full bg-white dark:bg-[#0F1520] border-l border-slate-200 dark:border-slate-800 shadow-2xl flex flex-col">
        {/* Header */}
        <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800 flex items-start justify-between gap-4">
          <div className="space-y-1 min-w-0">
            <div className="flex flex-wrap items-center gap-x-2 text-xs text-slate-500 dark:text-slate-400">
              <span className="inline-flex items-center gap-1 font-medium text-amber-700 dark:text-amber-400">
                <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
                {isPending ? 'Execution paused' : 'Decision recorded'}
              </span>
              <span aria-hidden="true">·</span>
              <span className="font-mono">{request.id}</span>
              <span aria-hidden="true">·</span>
              <span className="font-mono">{request.workerId}</span>
            </div>
            <h2
              id="guardrail-drawer-title"
              className="font-display text-base font-semibold text-slate-900 dark:text-slate-100 leading-snug"
            >
              {request.intent}
            </h2>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close approval review drawer"
            className="p-1.5 rounded-md text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer shrink-0"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Scrollable Body */}
        <div className="flex-1 overflow-y-auto px-6 py-5 space-y-6">
          {/* Risk & Policy Boundary */}
          <section className="space-y-3">
            <div className="flex items-center justify-between text-xs">
              <span className="font-medium text-slate-700 dark:text-slate-300">
                {request.policyBoundary}
              </span>
              <span className={`font-mono font-semibold tabular-nums ${riskTone}`}>
                Risk {effectiveRisk} / 100
              </span>
            </div>
            <div className="h-2 w-full rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
              <div
                className={`h-full rounded-full transition-all duration-200 ${riskBarTone}`}
                style={{ width: `${Math.max(4, Math.min(100, effectiveRisk))}%` }}
              />
            </div>
            <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
              {request.rationale}
            </p>
          </section>

          {/* Target Details */}
          <section className="pt-5 border-t border-slate-200 dark:border-slate-800 space-y-3">
            <h3 className="text-xs font-semibold text-slate-900 dark:text-slate-100">
              Target Details
            </h3>
            <dl className="grid grid-cols-2 gap-x-6 gap-y-3 text-xs">
              <div>
                <dt className="text-slate-500 dark:text-slate-400">Host</dt>
                <dd className="mt-0.5 font-mono text-slate-900 dark:text-slate-100 truncate">
                  {request.targetHost}
                </dd>
              </div>
              <div>
                <dt className="text-slate-500 dark:text-slate-400">IP / Port</dt>
                <dd className="mt-0.5 font-mono text-slate-900 dark:text-slate-100 tabular-nums">
                  {request.targetDetails.ip}:{request.targetDetails.port}
                </dd>
              </div>
              <div>
                <dt className="text-slate-500 dark:text-slate-400">Environment</dt>
                <dd className="mt-0.5 text-slate-900 dark:text-slate-100">
                  {request.targetDetails.environment}
                </dd>
              </div>
              <div>
                <dt className="text-slate-500 dark:text-slate-400">Protocol</dt>
                <dd className="mt-0.5 font-mono text-slate-900 dark:text-slate-100">
                  {request.targetDetails.protocol}
                </dd>
              </div>
              <div className="col-span-2">
                <dt className="text-slate-500 dark:text-slate-400">Scope Verification</dt>
                <dd
                  className={`mt-0.5 font-medium ${
                    scopeEval.decision === 'allow'
                      ? 'text-emerald-700 dark:text-emerald-400'
                      : 'text-red-700 dark:text-red-400'
                  }`}
                >
                  {scopeEval.decision === 'allow' ? 'In scope · ' : 'Scope blocked · '}
                  {scopeEval.reason}
                </dd>
              </div>
            </dl>
          </section>

          {/* Proposed Tool Command Editor + Live Re-evaluation */}
          <section className="pt-5 border-t border-slate-200 dark:border-slate-800 space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <label
                htmlFor="proposed-command-editor"
                className="text-xs font-semibold text-slate-900 dark:text-slate-100"
              >
                Proposed Tool Command (editable)
              </label>
              <div className="flex items-center gap-3">
                {onAskAssistant && (
                  <button
                    type="button"
                    onClick={() =>
                      onAskAssistant(
                        `Analyze paused approval ${request.id} (${request.workerId}) targeting ${request.targetHost} (${request.targetDetails.environment}). Command: \`${draftCommand}\`. Risk score: ${effectiveRisk}/100 (${request.policyBoundary}). Should I approve, reject, or modify it? If modify is best, provide a safer read-only alternative command.`,
                      )
                    }
                    className="text-[11px] font-medium text-blue-700 dark:text-blue-400 hover:underline cursor-pointer"
                  >
                    Ask AI for safer rewrite
                  </button>
                )}
                {isPending && isModified && (
                  <button
                    type="button"
                    onClick={() => setDraftCommand(originalCommand)}
                    className="inline-flex items-center gap-1 text-[11px] font-medium text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200 cursor-pointer"
                  >
                    <RotateCcw className="h-3 w-3" />
                    Revert
                  </button>
                )}
              </div>
            </div>

            <textarea
              id="proposed-command-editor"
              rows={4}
              value={draftCommand}
              disabled={!isPending}
              onChange={(e) => setDraftCommand(e.target.value)}
              className="w-full p-3.5 rounded-md bg-slate-50 dark:bg-[#0B0F17] border border-slate-300 dark:border-slate-700 font-mono text-xs leading-relaxed text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-600 disabled:opacity-70 resize-y"
            />

            <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
              <span className="text-slate-500 dark:text-slate-400">
                Live policy check: {liveEval.reason}
              </span>
              <span
                className={`font-mono font-semibold shrink-0 ${
                  liveEval.decision === 'allow'
                    ? 'text-emerald-700 dark:text-emerald-400'
                    : liveEval.decision === 'require_approval'
                      ? 'text-amber-700 dark:text-amber-400'
                      : 'text-red-700 dark:text-red-400'
                }`}
              >
                {liveEval.decision.replace('_', ' ')} ({liveEval.estimatedRisk})
              </span>
            </div>
          </section>

          {/* Risk Factors */}
          <section className="pt-5 border-t border-slate-200 dark:border-slate-800 space-y-2.5">
            <h3 className="text-xs font-semibold text-slate-900 dark:text-slate-100">
              Risk Score Factors
            </h3>
            <ul className="divide-y divide-slate-100 dark:divide-slate-800/80 text-xs">
              {request.riskFactors.map((factor) => (
                <li key={factor.label} className="py-2 flex items-center justify-between gap-4">
                  <span className="text-slate-700 dark:text-slate-300">{factor.label}</span>
                  <span className="font-mono font-medium text-slate-900 dark:text-slate-100 tabular-nums">
                    +{factor.weight}
                  </span>
                </li>
              ))}
            </ul>
          </section>

          {isPending && (
            <section className="pt-5 border-t border-slate-200 dark:border-slate-800 space-y-1.5">
              <label
                htmlFor="operator-decision-note"
                className="text-xs font-semibold text-slate-900 dark:text-slate-100"
              >
                Operator Audit Note (optional)
              </label>
              <input
                id="operator-decision-note"
                type="text"
                value={operatorNote}
                onChange={(e) => setOperatorNote(e.target.value)}
                placeholder="Reason for approving, modifying, or rejecting this command..."
                className="w-full px-3 py-2 text-xs rounded-md bg-white dark:bg-[#0B0F17] border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-600"
              />
            </section>
          )}
        </div>

        {/* Sticky Action Footer */}
        <div className="px-6 py-4 border-t border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-[#0B0F17]/70 flex flex-wrap items-center justify-between gap-2.5">
          {isPending ? (
            <>
              <button
                type="button"
                onClick={() => {
                  onDecide(request.id, 'denied', { note: operatorNote.trim() || undefined });
                  onClose();
                }}
                className="px-3.5 py-2 text-xs font-medium text-red-700 dark:text-red-400 border border-red-200 dark:border-red-900/70 hover:bg-red-50 dark:hover:bg-red-950/30 rounded-md transition-colors cursor-pointer"
              >
                Reject &amp; Replan
              </button>

              <div className="flex flex-wrap items-center gap-2">
                {!isModified && (
                  <button
                    type="button"
                    onClick={() => {
                      onDecide(request.id, 'approved_prefix', {
                        note: operatorNote.trim() || undefined,
                      });
                      onClose();
                    }}
                    className="px-3.5 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 border border-slate-300 dark:border-slate-700 hover:bg-white dark:hover:bg-slate-800 rounded-md transition-colors cursor-pointer"
                  >
                    Allow Prefix
                  </button>
                )}

                {isModified ? (
                  <button
                    type="button"
                    disabled={!draftCommand.trim()}
                    onClick={() => {
                      onDecide(request.id, 'approved_modified', {
                        modifiedCommand: draftCommand.trim(),
                        note: operatorNote.trim() || undefined,
                      });
                      onClose();
                    }}
                    className="px-4 py-2 text-xs font-medium text-white bg-blue-700 hover:bg-blue-800 disabled:opacity-40 rounded-md transition-colors cursor-pointer"
                  >
                    Modify &amp; Approve
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => {
                      onDecide(request.id, 'approved', { note: operatorNote.trim() || undefined });
                      onClose();
                    }}
                    className="px-4 py-2 text-xs font-medium text-white bg-blue-700 hover:bg-blue-800 rounded-md transition-colors cursor-pointer"
                  >
                    Approve &amp; Resume
                  </button>
                )}
              </div>
            </>
          ) : (
            <div className="w-full flex items-center justify-between text-xs text-slate-600 dark:text-slate-400">
              <span className="inline-flex items-center gap-1.5 font-medium">
                <ShieldCheck className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
                Status: {request.status.replace('_', ' ')} · {request.decidedAt ?? ''}
              </span>
              <button
                type="button"
                onClick={onClose}
                className="px-3.5 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 border border-slate-300 dark:border-slate-700 rounded-md hover:bg-white dark:hover:bg-slate-800 cursor-pointer"
              >
                Close
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
