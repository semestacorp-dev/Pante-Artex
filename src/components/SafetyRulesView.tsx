import { FormEvent, useEffect, useState } from 'react';
import { Download, Plus, RotateCcw, Trash2 } from 'lucide-react';
import type {
  ArgvRule,
  RuleAction,
  SafetyPolicy,
  ScopeRule,
} from '../types/artex';
import { evaluateArgvCommand, evaluateScopeTarget } from '../utils/policyEngine';

export type SafetyTab = 'scope' | 'argv' | 'gates' | 'budgets';

interface SafetyRulesViewProps {
  policy: SafetyPolicy;
  onUpdatePolicy: (policy: SafetyPolicy) => void;
  onResetPolicy: () => void;
  onNotify: (msg: string) => void;
  initialTab?: SafetyTab;
  heading?: string;
}

export function SafetyRulesView({
  policy,
  onUpdatePolicy,
  onResetPolicy,
  onNotify,
  initialTab = 'scope',
  heading = 'Safety & Autonomy Guardrails',
}: SafetyRulesViewProps) {
  const [tab, setTab] = useState<SafetyTab>(initialTab);

  useEffect(() => {
    setTab(initialTab);
  }, [initialTab]);

  // Scope rule form & tester
  const [scopePattern, setScopePattern] = useState('');
  const [scopeKind, setScopeKind] = useState<'allow' | 'deny'>('deny');
  const [scopeTargetType, setScopeTargetType] = useState<'domain' | 'cidr' | 'path'>('domain');
  const [scopeReason, setScopeReason] = useState('');
  const [scopeTestInput, setScopeTestInput] = useState('https://hooks.staging.acme.test/v1/test');

  // Argv rule form & tester
  const [argvPrefix, setArgvPrefix] = useState('');
  const [argvAction, setArgvAction] = useState<RuleAction>('require_approval');
  const [argvMaxRisk, setArgvMaxRisk] = useState(70);
  const [argvDescription, setArgvDescription] = useState('');
  const [argvTestInput, setArgvTestInput] = useState('curl -X POST https://hooks.staging.acme.test/v1/test');

  const scopeResult = evaluateScopeTarget(scopeTestInput, policy);
  const argvResult = evaluateArgvCommand(argvTestInput, policy);

  const handleAddScope = (e: FormEvent) => {
    e.preventDefault();
    if (!scopePattern.trim()) return;
    const rule: ScopeRule = {
      id: `sc-${Date.now()}`,
      pattern: scopePattern.trim(),
      kind: scopeKind,
      targetType: scopeTargetType,
      reason: scopeReason.trim() || 'Operator-defined scope filter',
      enabled: true,
    };
    onUpdatePolicy({ ...policy, scopeRules: [rule, ...policy.scopeRules] });
    setScopePattern('');
    setScopeReason('');
    onNotify(`Added ${scopeKind} scope rule "${rule.pattern}"`);
  };

  const handleAddArgv = (e: FormEvent) => {
    e.preventDefault();
    if (!argvPrefix.trim()) return;
    const rule: ArgvRule = {
      id: `ar-${Date.now()}`,
      prefix: argvPrefix.trim(),
      action: argvAction,
      maxRisk: Math.max(0, Math.min(100, Number(argvMaxRisk) || 0)),
      description: argvDescription.trim() || 'Custom argv-prefix policy rule',
      enabled: true,
    };
    onUpdatePolicy({ ...policy, argvRules: [rule, ...policy.argvRules] });
    setArgvPrefix('');
    setArgvDescription('');
    onNotify(`Added argv rule "${rule.prefix}"`);
  };

  const handleExport = () => {
    const blob = new Blob([JSON.stringify(policy, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'artex-safety-policy.json';
    a.click();
    URL.revokeObjectURL(url);
    onNotify('Exported safety policy JSON');
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h2 className="font-display text-lg font-semibold text-slate-900 dark:text-slate-100">
            {heading}
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            Changes save immediately to server policy storage and govern all live worker sandboxes.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handleExport}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#111827] text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer whitespace-nowrap"
          >
            <Download className="h-3.5 w-3.5" />
            Export Policy
          </button>
          <button
            type="button"
            onClick={onResetPolicy}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#111827] text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer whitespace-nowrap"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            Reset Defaults
          </button>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex items-center gap-1 border-b border-slate-200 dark:border-slate-800 overflow-x-auto">
        {(
          [
            ['scope', 'Scope & Deny Filters'],
            ['argv', 'argv-Prefix Grammar'],
            ['gates', 'Risk & Approval Gates'],
            ['budgets', 'Budgets & Noise Governors'],
          ] as const
        ).map(([id, label]) => (
          <button
            key={id}
            type="button"
            onClick={() => setTab(id)}
            className={`px-4 py-2.5 text-sm font-medium border-b-2 -mb-px transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              tab === id
                ? 'border-blue-700 text-blue-700 dark:border-blue-400 dark:text-blue-400'
                : 'border-transparent text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {/* Tab 1: Scope & Deny Filters */}
      {tab === 'scope' && (
        <div className="space-y-6">
          {/* Interactive Scope Tester */}
          <section className="bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-lg p-5 space-y-3">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <h3 className="font-display text-sm font-semibold text-slate-900 dark:text-slate-100">
                Live Scope Evaluator
              </h3>
              <span
                className={`text-xs font-semibold ${
                  scopeResult.decision === 'allow'
                    ? 'text-emerald-700 dark:text-emerald-400'
                    : 'text-red-700 dark:text-red-400'
                }`}
              >
                {scopeResult.decision === 'allow' ? 'Allowed' : 'Blocked'}
              </span>
            </div>
            <input
              type="text"
              value={scopeTestInput}
              onChange={(e) => setScopeTestInput(e.target.value)}
              placeholder="Paste URL, domain, or IPv4 address (e.g. prod.acme.com or 10.24.12.14)"
              aria-label="Test URL or IP against scope rules"
              className="w-full px-3 py-2 font-mono text-xs rounded-md bg-slate-50 dark:bg-[#0B0F17] border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-600"
            />
            <p className="text-xs text-slate-600 dark:text-slate-400">{scopeResult.reason}</p>
          </section>

          {/* Add Scope Rule */}
          <section className="bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-lg overflow-hidden">
            <form
              onSubmit={handleAddScope}
              className="p-5 border-b border-slate-200 dark:border-slate-800 grid grid-cols-1 md:grid-cols-12 gap-3 items-end bg-slate-50/70 dark:bg-slate-900/40"
            >
              <div className="md:col-span-3 space-y-1">
                <label className="text-[11px] font-medium text-slate-600 dark:text-slate-400">
                  Pattern
                </label>
                <input
                  type="text"
                  value={scopePattern}
                  onChange={(e) => setScopePattern(e.target.value)}
                  placeholder="*.staging.acme.test"
                  className="w-full px-3 py-2 font-mono text-xs rounded-md bg-white dark:bg-[#0B0F17] border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-slate-100"
                />
              </div>
              <div className="md:col-span-2 space-y-1">
                <label className="text-[11px] font-medium text-slate-600 dark:text-slate-400">
                  Type
                </label>
                <select
                  value={scopeTargetType}
                  onChange={(e) => setScopeTargetType(e.target.value as ScopeRule['targetType'])}
                  className="w-full px-3 py-2 text-xs rounded-md bg-white dark:bg-[#0B0F17] border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-slate-100"
                >
                  <option value="domain">Domain</option>
                  <option value="cidr">CIDR / IP</option>
                  <option value="path">Path prefix</option>
                </select>
              </div>
              <div className="md:col-span-2 space-y-1">
                <label className="text-[11px] font-medium text-slate-600 dark:text-slate-400">
                  Effect
                </label>
                <select
                  value={scopeKind}
                  onChange={(e) => setScopeKind(e.target.value as 'allow' | 'deny')}
                  className="w-full px-3 py-2 text-xs rounded-md bg-white dark:bg-[#0B0F17] border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-slate-100"
                >
                  <option value="allow">Allow</option>
                  <option value="deny">Deny (priority)</option>
                </select>
              </div>
              <div className="md:col-span-3 space-y-1">
                <label className="text-[11px] font-medium text-slate-600 dark:text-slate-400">
                  Reason
                </label>
                <input
                  type="text"
                  value={scopeReason}
                  onChange={(e) => setScopeReason(e.target.value)}
                  placeholder="Optional justification"
                  className="w-full px-3 py-2 text-xs rounded-md bg-white dark:bg-[#0B0F17] border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-slate-100"
                />
              </div>
              <div className="md:col-span-2">
                <button
                  type="submit"
                  className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-medium text-white bg-blue-700 hover:bg-blue-800 rounded-md transition-colors cursor-pointer"
                >
                  <Plus className="h-3.5 w-3.5" />
                  Add Rule
                </button>
              </div>
            </form>

            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-500 dark:text-slate-400 font-medium">
                    <th className="py-3 px-5">Active</th>
                    <th className="py-3 px-4">Effect</th>
                    <th className="py-3 px-4">Pattern</th>
                    <th className="py-3 px-4">Type</th>
                    <th className="py-3 px-4">Reason</th>
                    <th className="py-3 px-5 text-right">Remove</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                  {policy.scopeRules.map((rule) => (
                    <tr key={rule.id} className={rule.enabled ? '' : 'opacity-50'}>
                      <td className="py-3 px-5">
                        <input
                          type="checkbox"
                          checked={rule.enabled}
                          aria-label={`Toggle ${rule.pattern}`}
                          onChange={() =>
                            onUpdatePolicy({
                              ...policy,
                              scopeRules: policy.scopeRules.map((r) =>
                                r.id === rule.id ? { ...r, enabled: !r.enabled } : r,
                              ),
                            })
                          }
                          className="h-4 w-4 accent-blue-700 cursor-pointer"
                        />
                      </td>
                      <td className="py-3 px-4 whitespace-nowrap">
                        <span
                          className={`font-semibold capitalize ${
                            rule.kind === 'allow'
                              ? 'text-emerald-700 dark:text-emerald-400'
                              : 'text-red-700 dark:text-red-400'
                          }`}
                        >
                          {rule.kind}
                        </span>
                      </td>
                      <td className="py-3 px-4 font-mono text-slate-900 dark:text-slate-100 whitespace-nowrap">
                        {rule.pattern}
                      </td>
                      <td className="py-3 px-4 text-slate-500 dark:text-slate-400 capitalize whitespace-nowrap">
                        {rule.targetType}
                      </td>
                      <td className="py-3 px-4 text-slate-600 dark:text-slate-300">
                        {rule.reason}
                      </td>
                      <td className="py-3 px-5 text-right">
                        <button
                          type="button"
                          onClick={() =>
                            onUpdatePolicy({
                              ...policy,
                              scopeRules: policy.scopeRules.filter((r) => r.id !== rule.id),
                            })
                          }
                          aria-label={`Delete ${rule.pattern}`}
                          className="p-1.5 text-slate-400 hover:text-red-600 dark:hover:text-red-400 cursor-pointer"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        </div>
      )}

      {/* Tab 2: argv-Prefix Grammar */}
      {tab === 'argv' && (
        <div className="space-y-6">
          <section className="bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-lg p-5 space-y-3">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <h3 className="font-display text-sm font-semibold text-slate-900 dark:text-slate-100">
                Live Command Grammar Tester
              </h3>
              <span
                className={`text-xs font-semibold ${
                  argvResult.decision === 'allow'
                    ? 'text-emerald-700 dark:text-emerald-400'
                    : argvResult.decision === 'require_approval'
                      ? 'text-amber-700 dark:text-amber-400'
                      : 'text-red-700 dark:text-red-400'
                }`}
              >
                {argvResult.decision === 'allow'
                  ? `Auto-allow · Risk ${argvResult.estimatedRisk}`
                  : argvResult.decision === 'require_approval'
                    ? `Require approval · Risk ${argvResult.estimatedRisk}`
                    : `Hard deny · Risk ${argvResult.estimatedRisk}`}
              </span>
            </div>
            <input
              type="text"
              value={argvTestInput}
              onChange={(e) => setArgvTestInput(e.target.value)}
              placeholder="Type a sandbox command to test prefix grammar matching..."
              aria-label="Test command against argv-prefix grammar rules"
              className="w-full px-3 py-2 font-mono text-xs rounded-md bg-slate-50 dark:bg-[#0B0F17] border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-600"
            />
            <p className="text-xs text-slate-600 dark:text-slate-400">{argvResult.reason}</p>
          </section>

          <section className="bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-lg overflow-hidden">
            <form
              onSubmit={handleAddArgv}
              className="p-5 border-b border-slate-200 dark:border-slate-800 grid grid-cols-1 md:grid-cols-12 gap-3 items-end bg-slate-50/70 dark:bg-slate-900/40"
            >
              <div className="md:col-span-3 space-y-1">
                <label className="text-[11px] font-medium text-slate-600 dark:text-slate-400">
                  argv prefix
                </label>
                <input
                  type="text"
                  value={argvPrefix}
                  onChange={(e) => setArgvPrefix(e.target.value)}
                  placeholder="ffuf -u"
                  className="w-full px-3 py-2 font-mono text-xs rounded-md bg-white dark:bg-[#0B0F17] border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-slate-100"
                />
              </div>
              <div className="md:col-span-2 space-y-1">
                <label className="text-[11px] font-medium text-slate-600 dark:text-slate-400">
                  Action
                </label>
                <select
                  value={argvAction}
                  onChange={(e) => setArgvAction(e.target.value as RuleAction)}
                  className="w-full px-3 py-2 text-xs rounded-md bg-white dark:bg-[#0B0F17] border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-slate-100"
                >
                  <option value="allow">Allow</option>
                  <option value="require_approval">Require approval</option>
                  <option value="deny">Deny</option>
                </select>
              </div>
              <div className="md:col-span-1 space-y-1">
                <label className="text-[11px] font-medium text-slate-600 dark:text-slate-400">
                  Risk
                </label>
                <input
                  type="number"
                  min={0}
                  max={100}
                  value={argvMaxRisk}
                  onChange={(e) => setArgvMaxRisk(Number(e.target.value))}
                  className="w-full px-2.5 py-2 font-mono text-xs rounded-md bg-white dark:bg-[#0B0F17] border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-slate-100 tabular-nums"
                />
              </div>
              <div className="md:col-span-4 space-y-1">
                <label className="text-[11px] font-medium text-slate-600 dark:text-slate-400">
                  Description
                </label>
                <input
                  type="text"
                  value={argvDescription}
                  onChange={(e) => setArgvDescription(e.target.value)}
                  placeholder="Describe why this prefix is governed"
                  className="w-full px-3 py-2 text-xs rounded-md bg-white dark:bg-[#0B0F17] border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-slate-100"
                />
              </div>
              <div className="md:col-span-2">
                <button
                  type="submit"
                  className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-medium text-white bg-blue-700 hover:bg-blue-800 rounded-md transition-colors cursor-pointer"
                >
                  <Plus className="h-3.5 w-3.5" />
                  Add Prefix
                </button>
              </div>
            </form>

            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-500 dark:text-slate-400 font-medium">
                    <th className="py-3 px-5">Active</th>
                    <th className="py-3 px-4">Prefix</th>
                    <th className="py-3 px-4">Policy Action</th>
                    <th className="py-3 px-4 text-right">Max Risk</th>
                    <th className="py-3 px-4">Description</th>
                    <th className="py-3 px-5 text-right">Remove</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                  {policy.argvRules.map((rule) => (
                    <tr key={rule.id} className={rule.enabled ? '' : 'opacity-50'}>
                      <td className="py-3 px-5">
                        <input
                          type="checkbox"
                          checked={rule.enabled}
                          aria-label={`Toggle ${rule.prefix}`}
                          onChange={() =>
                            onUpdatePolicy({
                              ...policy,
                              argvRules: policy.argvRules.map((r) =>
                                r.id === rule.id ? { ...r, enabled: !r.enabled } : r,
                              ),
                            })
                          }
                          className="h-4 w-4 accent-blue-700 cursor-pointer"
                        />
                      </td>
                      <td className="py-3 px-4 font-mono text-slate-900 dark:text-slate-100 whitespace-nowrap">
                        {rule.prefix}
                      </td>
                      <td className="py-3 px-4 whitespace-nowrap">
                        <select
                          value={rule.action}
                          onChange={(e) =>
                            onUpdatePolicy({
                              ...policy,
                              argvRules: policy.argvRules.map((r) =>
                                r.id === rule.id
                                  ? { ...r, action: e.target.value as RuleAction }
                                  : r,
                              ),
                            })
                          }
                          aria-label={`Action for ${rule.prefix}`}
                          className={`bg-transparent font-medium cursor-pointer focus:outline-none ${
                            rule.action === 'allow'
                              ? 'text-emerald-700 dark:text-emerald-400'
                              : rule.action === 'require_approval'
                                ? 'text-amber-700 dark:text-amber-400'
                                : 'text-red-700 dark:text-red-400'
                          }`}
                        >
                          <option value="allow">Allow</option>
                          <option value="require_approval">Require approval</option>
                          <option value="deny">Deny</option>
                        </select>
                      </td>
                      <td className="py-3 px-4 font-mono text-right tabular-nums text-slate-700 dark:text-slate-300">
                        {rule.maxRisk}
                      </td>
                      <td className="py-3 px-4 text-slate-600 dark:text-slate-300">
                        {rule.description}
                      </td>
                      <td className="py-3 px-5 text-right">
                        <button
                          type="button"
                          onClick={() =>
                            onUpdatePolicy({
                              ...policy,
                              argvRules: policy.argvRules.filter((r) => r.id !== rule.id),
                            })
                          }
                          aria-label={`Delete ${rule.prefix}`}
                          className="p-1.5 text-slate-400 hover:text-red-600 dark:hover:text-red-400 cursor-pointer"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        </div>
      )}

      {/* Tab 3: Risk & Approval Gates */}
      {tab === 'gates' && (
        <section className="bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-lg divide-y divide-slate-200 dark:divide-slate-800">
          <div className="p-6 grid grid-cols-1 md:grid-cols-3 gap-6">
            <SliderField
              label="Auto-approve ceiling"
              hint="Commands scored at or below this run without interruption."
              value={policy.riskGates.autoApproveMaxRisk}
              min={0}
              max={60}
              onChange={(val) =>
                onUpdatePolicy({
                  ...policy,
                  riskGates: { ...policy.riskGates, autoApproveMaxRisk: val },
                })
              }
            />
            <SliderField
              label="Approval gate threshold"
              hint="Commands at or above this score pause for human approval."
              value={policy.riskGates.requireApprovalMinRisk}
              min={30}
              max={85}
              onChange={(val) =>
                onUpdatePolicy({
                  ...policy,
                  riskGates: { ...policy.riskGates, requireApprovalMinRisk: val },
                })
              }
            />
            <SliderField
              label="Hard-block threshold"
              hint="Commands at or above this score are rejected automatically."
              value={policy.riskGates.hardBlockMinRisk}
              min={70}
              max={100}
              onChange={(val) =>
                onUpdatePolicy({
                  ...policy,
                  riskGates: { ...policy.riskGates, hardBlockMinRisk: val },
                })
              }
            />
          </div>

          <div className="p-6 space-y-4">
            <ToggleRow
              title="Gate mutating HTTP verbs (POST, PUT, PATCH, DELETE)"
              description="Require explicit operator approval whenever an unallowlisted command changes server state."
              checked={policy.riskGates.gateMutatingHttp}
              onChange={(checked) =>
                onUpdatePolicy({
                  ...policy,
                  riskGates: { ...policy.riskGates, gateMutatingHttp: checked },
                })
              }
            />
            <ToggleRow
              title="Intercept cross-origin redirects outside allowlist"
              description="Prevent worker HTTP clients from automatically following 301/302 Location headers to unverified hosts."
              checked={policy.riskGates.gateExternalRedirects}
              onChange={(checked) =>
                onUpdatePolicy({
                  ...policy,
                  riskGates: { ...policy.riskGates, gateExternalRedirects: checked },
                })
              }
            />
          </div>

          <div className="p-6 grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="space-y-1.5">
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                Approval timeout (minutes)
              </label>
              <input
                type="number"
                min={1}
                max={120}
                value={policy.riskGates.approvalTimeoutMinutes}
                onChange={(e) =>
                  onUpdatePolicy({
                    ...policy,
                    riskGates: {
                      ...policy.riskGates,
                      approvalTimeoutMinutes: Math.max(1, Number(e.target.value) || 15),
                    },
                  })
                }
                className="w-40 px-3 py-2 font-mono text-sm rounded-md bg-white dark:bg-[#0B0F17] border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-slate-100 tabular-nums"
              />
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                When approval times out
              </label>
              <select
                value={policy.riskGates.timeoutAction}
                onChange={(e) =>
                  onUpdatePolicy({
                    ...policy,
                    riskGates: {
                      ...policy.riskGates,
                      timeoutAction: e.target.value as 'deny' | 'pause',
                    },
                  })
                }
                className="w-56 px-3 py-2 text-sm rounded-md bg-white dark:bg-[#0B0F17] border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-slate-100"
              >
                <option value="pause">Keep worker paused</option>
                <option value="deny">Deny and instruct planner to replan</option>
              </select>
            </div>
          </div>
        </section>
      )}

      {/* Tab 4: Budgets & Noise Governors */}
      {tab === 'budgets' && (
        <section className="bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-lg divide-y divide-slate-200 dark:divide-slate-800">
          <div className="p-6 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
            <NumberField
              label="Token budget per goal"
              unit="tokens"
              value={policy.budgets.tokenBudgetPerTask}
              min={10000}
              step={10000}
              onChange={(val) =>
                onUpdatePolicy({
                  ...policy,
                  budgets: { ...policy.budgets, tokenBudgetPerTask: val },
                })
              }
            />
            <NumberField
              label="Max planner-worker turns"
              unit="turns"
              value={policy.budgets.maxTurnsPerTask}
              min={5}
              max={100}
              onChange={(val) =>
                onUpdatePolicy({
                  ...policy,
                  budgets: { ...policy.budgets, maxTurnsPerTask: val },
                })
              }
            />
            <NumberField
              label="Target noise cap (per host)"
              unit="req/sec"
              value={policy.budgets.maxRpsPerHost}
              min={1}
              max={100}
              onChange={(val) =>
                onUpdatePolicy({
                  ...policy,
                  budgets: { ...policy.budgets, maxRpsPerHost: val },
                })
              }
            />
            <NumberField
              label="Concurrent worker sandboxes"
              unit="workers"
              value={policy.budgets.maxConcurrentWorkers}
              min={1}
              max={16}
              onChange={(val) =>
                onUpdatePolicy({
                  ...policy,
                  budgets: { ...policy.budgets, maxConcurrentWorkers: val },
                })
              }
            />
          </div>

          <div className="p-6 space-y-4">
            <ToggleRow
              title="Adaptive backoff on HTTP 429 / 503 responses"
              description="Halve worker request rate automatically for 5 minutes when an upstream target signals rate limiting."
              checked={policy.budgets.backoffOnRateLimit}
              onChange={(checked) =>
                onUpdatePolicy({
                  ...policy,
                  budgets: { ...policy.budgets, backoffOnRateLimit: checked },
                })
              }
            />
            <ToggleRow
              title={`Respect maintenance window (${policy.budgets.maintenanceWindow})`}
              description="Pause active scanning during scheduled staging deployments and resume cleanly afterward."
              checked={policy.budgets.respectMaintenanceWindow}
              onChange={(checked) =>
                onUpdatePolicy({
                  ...policy,
                  budgets: { ...policy.budgets, respectMaintenanceWindow: checked },
                })
              }
            />
          </div>
        </section>
      )}
    </div>
  );
}

function SliderField({
  label,
  hint,
  value,
  min,
  max,
  onChange,
}: {
  label: string;
  hint: string;
  value: number;
  min: number;
  max: number;
  onChange: (val: number) => void;
}) {
  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between text-xs">
        <span className="font-medium text-slate-800 dark:text-slate-200">{label}</span>
        <span className="font-mono font-semibold text-slate-900 dark:text-slate-100 tabular-nums">
          {value}
        </span>
      </div>
      <input
        type="range"
        min={min}
        max={max}
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
        className="w-full accent-blue-700 cursor-pointer"
      />
      <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-relaxed">{hint}</p>
    </div>
  );
}

function NumberField({
  label,
  unit,
  value,
  min,
  max,
  step = 1,
  onChange,
}: {
  label: string;
  unit: string;
  value: number;
  min: number;
  max?: number;
  step?: number;
  onChange: (val: number) => void;
}) {
  return (
    <div className="space-y-1.5">
      <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
        {label}
      </label>
      <div className="flex items-center gap-2">
        <input
          type="number"
          min={min}
          max={max}
          step={step}
          value={value}
          onChange={(e) => onChange(Math.max(min, Number(e.target.value) || min))}
          className="w-full px-3 py-2 font-mono text-sm rounded-md bg-white dark:bg-[#0B0F17] border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-slate-100 tabular-nums"
        />
        <span className="text-xs text-slate-500 dark:text-slate-400 shrink-0">{unit}</span>
      </div>
    </div>
  );
}

function ToggleRow({
  title,
  description,
  checked,
  onChange,
}: {
  title: string;
  description: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
}) {
  return (
    <div className="flex items-start justify-between gap-6">
      <div className="space-y-0.5 max-w-2xl">
        <div className="text-sm font-medium text-slate-900 dark:text-slate-100">{title}</div>
        <p className="text-xs text-slate-500 dark:text-slate-400">{description}</p>
      </div>
      <button
        type="button"
        role="switch"
        aria-checked={checked}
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
    </div>
  );
}
