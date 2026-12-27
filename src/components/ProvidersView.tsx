import { ModelProviderProfile, RoleRouting } from '../types/artex';

interface ProvidersViewProps {
  providers: ModelProviderProfile[];
  routing: RoleRouting;
  onUpdateProviders: (providers: ModelProviderProfile[]) => void;
  onUpdateRouting: (routing: RoleRouting) => void;
}

export function ProvidersView({
  providers,
  routing,
  onUpdateProviders,
  onUpdateRouting,
}: ProvidersViewProps) {
  const enabledProviders = providers.filter((p) => p.enabled);

  return (
    <div className="space-y-6">
      <div>
        <h2 className="font-display text-lg font-semibold text-slate-900 dark:text-slate-100">
          Model-Agnostic Provider Routing
        </h2>
        <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
          Assign cloud or self-hosted local models independently to the Planner, Worker agents, and proof verifier.
        </p>
      </div>

      {/* Role Routing Matrix */}
      <section className="bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-lg p-6">
        <h3 className="font-display text-sm font-semibold text-slate-900 dark:text-slate-100 mb-4">
          Agent Role Assignments
        </h3>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-5">
          <RoleSelect
            label="Central Planner"
            hint="Goal decomposition & replanning"
            value={routing.plannerProviderId}
            options={enabledProviders}
            onChange={(val) => onUpdateRouting({ ...routing, plannerProviderId: val })}
          />
          <RoleSelect
            label="Worker Sandboxes"
            hint="Tool selection & output parsing"
            value={routing.workerProviderId}
            options={enabledProviders}
            onChange={(val) => onUpdateRouting({ ...routing, workerProviderId: val })}
          />
          <RoleSelect
            label="Proof Verifier"
            hint="Checks HTTP pairs before prove_goal"
            value={routing.verifierProviderId}
            options={enabledProviders}
            onChange={(val) => onUpdateRouting({ ...routing, verifierProviderId: val })}
          />
          <RoleSelect
            label="Fallback Provider"
            hint="Used on 429 or upstream outage"
            value={routing.fallbackProviderId}
            options={enabledProviders}
            onChange={(val) => onUpdateRouting({ ...routing, fallbackProviderId: val })}
          />
        </div>
      </section>

      {/* Provider Catalog */}
      <section className="bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-lg overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800">
          <h3 className="font-display text-sm font-semibold text-slate-900 dark:text-slate-100">
            Configured Endpoints
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            Credentials are read strictly from server environment variables; no API keys are stored in the browser.
          </p>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-500 dark:text-slate-400 font-medium">
                <th className="py-3 px-6 whitespace-nowrap">Enabled</th>
                <th className="py-3 px-4 whitespace-nowrap">Provider</th>
                <th className="py-3 px-4 whitespace-nowrap">Model &amp; Endpoint</th>
                <th className="py-3 px-4 whitespace-nowrap">Runtime</th>
                <th className="py-3 px-4 whitespace-nowrap">Auth Binding</th>
                <th className="py-3 px-4 whitespace-nowrap">Status</th>
                <th className="py-3 px-6 whitespace-nowrap text-right">Avg Latency / Cost</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
              {providers.map((provider) => (
                <tr
                  key={provider.id}
                  className={provider.enabled ? '' : 'opacity-60'}
                >
                  <td className="py-3.5 px-6">
                    <input
                      type="checkbox"
                      checked={provider.enabled}
                      aria-label={`Enable ${provider.name}`}
                      onChange={() =>
                        onUpdateProviders(
                          providers.map((p) =>
                            p.id === provider.id ? { ...p, enabled: !p.enabled } : p,
                          ),
                        )
                      }
                      className="h-4 w-4 accent-blue-700 cursor-pointer"
                    />
                  </td>
                  <td className="py-3.5 px-4 whitespace-nowrap">
                    <div className="font-medium text-slate-900 dark:text-slate-100">
                      {provider.name}
                    </div>
                    <div className="text-[11px] text-slate-500 dark:text-slate-400">
                      {provider.kind}
                    </div>
                  </td>
                  <td className="py-3.5 px-4">
                    <div className="font-mono font-medium text-slate-800 dark:text-slate-200">
                      {provider.modelName} ({provider.contextWindow})
                    </div>
                    <div className="font-mono text-[11px] text-slate-500 dark:text-slate-400 truncate max-w-xs">
                      {provider.endpoint}
                    </div>
                  </td>
                  <td className="py-3.5 px-4 capitalize text-slate-600 dark:text-slate-300 whitespace-nowrap">
                    {provider.deployment}
                  </td>
                  <td className="py-3.5 px-4 font-mono text-slate-600 dark:text-slate-400 whitespace-nowrap">
                    {provider.keyEnvVar}
                  </td>
                  <td className="py-3.5 px-4 whitespace-nowrap">
                    <span
                      className={`font-medium capitalize ${
                        provider.status === 'reachable'
                          ? 'text-emerald-700 dark:text-emerald-400'
                          : provider.status === 'degraded'
                            ? 'text-amber-700 dark:text-amber-400'
                            : 'text-red-700 dark:text-red-400'
                      }`}
                    >
                      {provider.status}
                    </span>
                  </td>
                  <td className="py-3.5 px-6 font-mono text-right tabular-nums whitespace-nowrap text-slate-700 dark:text-slate-300">
                    {provider.avgLatencyMs}ms · {provider.costPer1kTokens}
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

function RoleSelect({
  label,
  hint,
  value,
  options,
  onChange,
}: {
  label: string;
  hint: string;
  value: string;
  options: ModelProviderProfile[];
  onChange: (value: string) => void;
}) {
  return (
    <div className="space-y-1.5">
      <label className="block text-xs font-medium text-slate-800 dark:text-slate-200">
        {label}
      </label>
      <select
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="w-full px-3 py-2 text-xs rounded-md bg-white dark:bg-[#0B0F17] border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-600"
      >
        {options.map((p) => (
          <option key={p.id} value={p.id}>
            {p.name} — {p.modelName}
          </option>
        ))}
      </select>
      <p className="text-[11px] text-slate-500 dark:text-slate-400">{hint}</p>
    </div>
  );
}
