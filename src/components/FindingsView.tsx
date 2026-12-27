import { useMemo, useState } from 'react';
import { CheckCircle2, Copy, ExternalLink, Search } from 'lucide-react';
import { Finding, FindingStatus, Severity } from '../types/artex';

interface FindingsViewProps {
  findings: Finding[];
  onVerifyFinding: (findingId: string) => void;
  onOpenAssetInGraph: (assetId: string) => void;
  onAskAssistant?: (prompt: string) => void;
  onNotify: (message: string) => void;
}

const SEVERITY_TEXT: Record<Severity, string> = {
  critical: 'text-red-700 dark:text-red-400',
  high: 'text-orange-700 dark:text-orange-400',
  medium: 'text-amber-700 dark:text-amber-400',
  low: 'text-slate-600 dark:text-slate-400',
  info: 'text-slate-500 dark:text-slate-400',
};

export function FindingsView({
  findings,
  onVerifyFinding,
  onOpenAssetInGraph,
  onAskAssistant,
  onNotify,
}: FindingsViewProps) {
  const [statusFilter, setStatusFilter] = useState<'all' | FindingStatus>('all');
  const [query, setQuery] = useState('');
  const [selectedId, setSelectedId] = useState<string>(findings[0]?.id ?? '');
  const [evidenceIndex, setEvidenceIndex] = useState(0);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return findings.filter((f) => {
      if (statusFilter !== 'all' && f.status !== statusFilter) return false;
      if (!q) return true;
      return (
        f.title.toLowerCase().includes(q) ||
        f.id.toLowerCase().includes(q) ||
        f.endpoint.toLowerCase().includes(q) ||
        f.cwe.toLowerCase().includes(q)
      );
    });
  }, [findings, statusFilter, query]);

  const selected =
    filtered.find((f) => f.id === selectedId) ?? filtered[0] ?? null;

  const activeEvidence = selected?.evidence[evidenceIndex] ?? selected?.evidence[0] ?? null;

  const handleCopyEvidence = () => {
    if (!activeEvidence) return;
    const text = `${activeEvidence.requestRaw}\n\n---\n\n${activeEvidence.responseRaw}`;
    navigator.clipboard?.writeText(text).then(
      () => onNotify(`Copied HTTP pair ${activeEvidence.id} to clipboard`),
      () => onNotify('Clipboard permission unavailable in this browser frame'),
    );
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h2 className="font-display text-lg font-semibold text-slate-900 dark:text-slate-100">
            Evidence-Backed Findings
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            Every finding carries captured HTTP request/response pairs. Goals close only via verified proof.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center p-1 bg-slate-100 dark:bg-slate-800/80 rounded-md border border-slate-200 dark:border-slate-700">
            {(
              [
                ['all', 'All'],
                ['verified', 'Verified'],
                ['review', 'In Review'],
                ['draft', 'Draft'],
              ] as const
            ).map(([val, label]) => (
              <button
                key={val}
                type="button"
                onClick={() => setStatusFilter(val)}
                className={`px-2.5 py-1 text-xs font-medium rounded transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  statusFilter === val
                    ? 'bg-white dark:bg-[#111827] text-slate-900 dark:text-slate-100 shadow-xs'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          <div className="relative w-52">
            <Search className="h-3.5 w-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search ID, CWE, route..."
              aria-label="Search findings"
              className="w-full pl-8 pr-3 py-1.5 text-xs rounded-md bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-600"
            />
          </div>
        </div>
      </div>

      {/* Findings Master Table */}
      <section className="bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-lg overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 text-xs font-medium text-slate-500 dark:text-slate-400">
                <th className="py-3 px-5 whitespace-nowrap">ID</th>
                <th className="py-3 px-4 whitespace-nowrap">Finding</th>
                <th className="py-3 px-4 whitespace-nowrap">Severity</th>
                <th className="py-3 px-4 whitespace-nowrap">Endpoint</th>
                <th className="py-3 px-4 whitespace-nowrap">Proof</th>
                <th className="py-3 px-5 whitespace-nowrap text-right">CVSS</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 dark:divide-slate-800 text-xs">
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-10 text-center text-slate-500 dark:text-slate-400">
                    No findings match this filter.
                  </td>
                </tr>
              ) : (
                filtered.map((finding) => {
                  const isSelected = selected?.id === finding.id;
                  return (
                    <tr
                      key={finding.id}
                      onClick={() => {
                        setSelectedId(finding.id);
                        setEvidenceIndex(0);
                      }}
                      className={`cursor-pointer transition-colors ${
                        isSelected
                          ? 'bg-blue-50/60 dark:bg-blue-950/30'
                          : 'hover:bg-slate-50 dark:hover:bg-slate-800/30'
                      }`}
                    >
                      <td className="py-3 px-5 font-mono font-medium text-slate-700 dark:text-slate-300 whitespace-nowrap">
                        {finding.id}
                      </td>
                      <td className="py-3 px-4 font-medium text-slate-900 dark:text-slate-100 max-w-sm">
                        <div className="truncate">{finding.title}</div>
                        <div className="text-[11px] font-normal text-slate-500 dark:text-slate-400 mt-0.5">
                          {finding.cwe} · {finding.workerId} · {finding.reportedAt}
                        </div>
                      </td>
                      <td className="py-3 px-4 whitespace-nowrap">
                        <span className={`font-semibold capitalize ${SEVERITY_TEXT[finding.severity]}`}>
                          {finding.severity}
                        </span>
                      </td>
                      <td className="py-3 px-4 font-mono text-slate-600 dark:text-slate-400 whitespace-nowrap">
                        {finding.endpoint}
                      </td>
                      <td className="py-3 px-4 whitespace-nowrap">
                        <span
                          className={`font-medium ${
                            finding.status === 'verified'
                              ? 'text-emerald-700 dark:text-emerald-400'
                              : finding.status === 'review'
                                ? 'text-amber-700 dark:text-amber-400'
                                : 'text-slate-500 dark:text-slate-400'
                          }`}
                        >
                          {finding.status === 'verified'
                            ? 'Proved'
                            : finding.status === 'review'
                              ? 'Awaiting prove_goal'
                              : 'Draft'}
                        </span>
                      </td>
                      <td className="py-3 px-5 font-mono text-right tabular-nums text-slate-900 dark:text-slate-100 whitespace-nowrap">
                        {finding.cvss.toFixed(1)}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </section>

      {/* Selected Finding Detail + HTTP Proof Inspector */}
      {selected && (
        <section className="bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-lg overflow-hidden">
          <div className="px-6 py-5 border-b border-slate-200 dark:border-slate-800 flex flex-col lg:flex-row lg:items-start lg:justify-between gap-4">
            <div className="space-y-1.5 max-w-3xl">
              <div className="flex flex-wrap items-center gap-x-2 text-xs text-slate-500 dark:text-slate-400">
                <span className="font-mono text-slate-700 dark:text-slate-300">{selected.id}</span>
                <span aria-hidden="true">·</span>
                <span className={`font-semibold capitalize ${SEVERITY_TEXT[selected.severity]}`}>
                  {selected.severity} ({selected.cvss.toFixed(1)})
                </span>
                <span aria-hidden="true">·</span>
                <span>{selected.cwe}</span>
                <span aria-hidden="true">·</span>
                <span className="font-mono">{selected.goalId}</span>
              </div>
              <h3 className="font-display text-lg font-semibold text-slate-900 dark:text-slate-100">
                {selected.title}
              </h3>
              <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                {selected.summary}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2 shrink-0">
              {onAskAssistant && (
                <button
                  type="button"
                  onClick={() =>
                    onAskAssistant(
                      `Draft a concise engineering remediation plan and regression test checklist for ${selected.id}: "${selected.title}" (${selected.cwe}, CVSS ${selected.cvss}, endpoint ${selected.endpoint}). Summary: ${selected.summary}`,
                    )
                  }
                  className="px-3 py-2 text-xs font-medium rounded-md border border-slate-300 dark:border-slate-700 text-blue-700 dark:text-blue-400 hover:bg-blue-50 dark:hover:bg-blue-950/30 cursor-pointer whitespace-nowrap"
                >
                  Draft Remediation
                </button>
              )}
              <button
                type="button"
                onClick={() => onOpenAssetInGraph(selected.anchorAssetId)}
                className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-md border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer whitespace-nowrap"
              >
                <ExternalLink className="h-3.5 w-3.5" />
                View Asset Anchor
              </button>

              {selected.status !== 'verified' ? (
                <button
                  type="button"
                  onClick={() => onVerifyFinding(selected.id)}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-md bg-blue-700 hover:bg-blue-800 text-white transition-colors cursor-pointer whitespace-nowrap"
                >
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  Verify &amp; Close Goal
                </button>
              ) : (
                <span className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-emerald-700 dark:text-emerald-400">
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  Proved {selected.verifiedAt ?? ''}
                </span>
              )}
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 divide-y md:divide-y-0 md:divide-x divide-slate-200 dark:divide-slate-800 px-6 py-4 text-xs">
            <div className="pb-4 md:pb-0 md:pr-6 space-y-1">
              <div className="font-medium text-slate-500 dark:text-slate-400">Impact</div>
              <p className="text-slate-700 dark:text-slate-300 leading-relaxed">{selected.impact}</p>
            </div>
            <div className="pt-4 md:pt-0 md:pl-6 space-y-1">
              <div className="font-medium text-slate-500 dark:text-slate-400">Remediation</div>
              <p className="text-slate-700 dark:text-slate-300 leading-relaxed">{selected.remediation}</p>
            </div>
          </div>

          {/* Captured HTTP Request/Response Pair */}
          {activeEvidence && (
            <div className="border-t border-slate-200 dark:border-slate-800">
              <div className="px-6 py-3 bg-slate-50/70 dark:bg-slate-900/40 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3">
                <div className="flex flex-wrap items-center gap-2">
                  {selected.evidence.map((ev, idx) => (
                    <button
                      key={ev.id}
                      type="button"
                      onClick={() => setEvidenceIndex(idx)}
                      className={`px-2.5 py-1 text-xs font-mono rounded transition-colors cursor-pointer whitespace-nowrap ${
                        idx === evidenceIndex
                          ? 'bg-white dark:bg-[#111827] text-slate-900 dark:text-slate-100 border border-slate-200 dark:border-slate-700 shadow-xs'
                          : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                      }`}
                    >
                      Pair {idx + 1}: {ev.method} {ev.statusCode}
                    </button>
                  ))}
                  <span className="text-xs text-slate-500 dark:text-slate-400 ml-1">
                    {activeEvidence.capturedBy} · {activeEvidence.capturedAt} ·{' '}
                    <span className="font-mono tabular-nums">{activeEvidence.latencyMs}ms</span>
                  </span>
                </div>

                <button
                  type="button"
                  onClick={handleCopyEvidence}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-200/70 dark:hover:bg-slate-800 rounded transition-colors cursor-pointer whitespace-nowrap"
                >
                  <Copy className="h-3.5 w-3.5" />
                  Copy HTTP Pair
                </button>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-2 divide-y lg:divide-y-0 lg:divide-x divide-slate-200 dark:divide-slate-800">
                <div className="p-5 space-y-2">
                  <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
                    Recorded Request
                  </div>
                  <pre className="p-3.5 rounded-md bg-slate-50 dark:bg-[#0B0F17] border border-slate-200 dark:border-slate-800 font-mono text-[11px] leading-relaxed text-slate-800 dark:text-slate-200 overflow-x-auto">
                    {activeEvidence.requestRaw}
                  </pre>
                </div>
                <div className="p-5 space-y-2">
                  <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
                    Recorded Response
                  </div>
                  <pre className="p-3.5 rounded-md bg-slate-50 dark:bg-[#0B0F17] border border-slate-200 dark:border-slate-800 font-mono text-[11px] leading-relaxed text-slate-800 dark:text-slate-200 overflow-x-auto">
                    {activeEvidence.responseRaw}
                  </pre>
                </div>
              </div>
            </div>
          )}
        </section>
      )}
    </div>
  );
}
