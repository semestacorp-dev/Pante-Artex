import { FormEvent, useState } from 'react';
import { X } from 'lucide-react';
import { SafetyPolicy, TestingGoal } from '../types/artex';
import { evaluateScopeTarget } from '../utils/policyEngine';

interface NewEngagementModalProps {
  open: boolean;
  onClose: () => void;
  policy: SafetyPolicy;
  onCreateGoal: (goal: TestingGoal) => void;
}

export function NewEngagementModal({
  open,
  onClose,
  policy,
  onCreateGoal,
}: NewEngagementModalProps) {
  const [title, setTitle] = useState('');
  const [target, setTarget] = useState('api.staging.acme.test');
  const [objective, setObjective] = useState('');

  if (!open) return null;

  const scopeCheck = evaluateScopeTarget(target, policy);

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !target.trim() || scopeCheck.decision === 'deny') return;

    const now = new Date();
    const hh = String(now.getHours()).padStart(2, '0');
    const mm = String(now.getMinutes()).padStart(2, '0');

    onCreateGoal({
      id: `goal-0${Math.floor(5 + Math.random() * 90)}`,
      title: title.trim(),
      target: target.trim(),
      objective:
        objective.trim() ||
        'Decompose high-level objective into scoped read-only worker intents with proof verification.',
      status: 'active',
      intentsCompleted: 0,
      intentsTotal: 4,
      tokensUsed: 0,
      turnsUsed: 1,
      createdAt: `2026-12-26 ${hh}:${mm}`,
    });

    setTitle('');
    setObjective('');
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/45"
      role="dialog"
      aria-modal="true"
      aria-labelledby="new-goal-title"
    >
      <div className="w-full max-w-lg rounded-lg bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 shadow-xl">
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200 dark:border-slate-800">
          <h2
            id="new-goal-title"
            className="font-display text-base font-semibold text-slate-900 dark:text-slate-100"
          >
            Queue Testing Objective
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="p-1.5 rounded-md text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-5">
          <div className="space-y-1.5">
            <label
              htmlFor="goal-title"
              className="block text-xs font-medium text-slate-700 dark:text-slate-300"
            >
              Objective title
            </label>
            <input
              id="goal-title"
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Check GraphQL batching & rate limit controls"
              className="w-full px-3 py-2 text-sm rounded-md bg-white dark:bg-[#0B0F17] border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-600"
            />
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="goal-target"
              className="block text-xs font-medium text-slate-700 dark:text-slate-300"
            >
              Authorized target host or CIDR
            </label>
            <input
              id="goal-target"
              type="text"
              required
              value={target}
              onChange={(e) => setTarget(e.target.value)}
              placeholder="api.staging.acme.test"
              className="w-full px-3 py-2 font-mono text-sm rounded-md bg-white dark:bg-[#0B0F17] border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-600"
            />
            <p
              className={`text-xs ${
                scopeCheck.decision === 'allow'
                  ? 'text-emerald-700 dark:text-emerald-400'
                  : 'text-red-700 dark:text-red-400'
              }`}
            >
              {scopeCheck.decision === 'allow' ? 'In scope · ' : 'Out of scope · '}
              {scopeCheck.reason}
            </p>
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="goal-objective"
              className="block text-xs font-medium text-slate-700 dark:text-slate-300"
            >
              Planner brief
            </label>
            <textarea
              id="goal-objective"
              rows={3}
              value={objective}
              onChange={(e) => setObjective(e.target.value)}
              placeholder="Describe the boundary or control the planner should decompose into worker intents."
              className="w-full px-3 py-2 text-sm rounded-md bg-white dark:bg-[#0B0F17] border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-600 resize-none"
            />
          </div>

          <div className="flex items-center justify-end gap-2.5 pt-2 border-t border-slate-200 dark:border-slate-800">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-sm font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-md transition-colors cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={!title.trim() || scopeCheck.decision === 'deny'}
              className="px-4 py-2 text-sm font-medium text-white bg-blue-700 hover:bg-blue-800 disabled:opacity-45 disabled:cursor-not-allowed rounded-md transition-colors cursor-pointer"
            >
              Queue Objective
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
