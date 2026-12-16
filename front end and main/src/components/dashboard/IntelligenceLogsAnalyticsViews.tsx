import React, { useState } from 'react';
import { Search, Download, BookOpen, BarChart3 } from 'lucide-react';
import { AnimatedButton } from '../buttons/AnimatedButton';
import {
  ARCHITECTURE_STAGES,
  CODE_EXAMPLES,
  THREAT_SURFACE_CARDS,
} from '../../lib/demoData';
import type { FirewallVerdict, TelemetryLogEntry, ThreatCategory } from '../../lib/types';
import type { AnalyticsSummary } from '../../lib/backendApi';

export const ThreatIntelView: React.FC<{
  counts: Partial<Record<ThreatCategory, number>>;
}> = ({ counts }) => {
  const countsByCategory = THREAT_SURFACE_CARDS.map((card) => ({
    ...card,
    hits: counts[card.title as ThreatCategory] ?? 0,
  }));

  return (
    <div className="space-y-6">
      <div>
        <h2 className="font-display text-base font-semibold text-slate-900 dark:text-white">
          Threat Taxonomy
        </h2>
        <p className="text-xs text-slate-600 dark:text-slate-300">
          Real session hit counters across six adversarial attack categories.
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {countsByCategory.map((item) => (
          <div key={item.id} className="rounded-3xl fc-glass-card p-5 space-y-3">
            <div className="flex items-center justify-between text-xs font-mono">
              <span className="text-blue-600 dark:text-sky-300">{item.shortCode}</span>
              <span
                className={
                  item.severity === 'Critical'
                    ? 'text-rose-600 dark:text-rose-300'
                    : 'text-amber-600 dark:text-amber-300'
                }
              >
                {item.severity}
              </span>
            </div>
            <h3 className="font-display text-base font-semibold text-slate-900 dark:text-white">
              {item.title}
            </h3>
            <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
              {item.description}
            </p>
            <div className="pt-3 border-t border-slate-300/60 dark:border-white/10 flex items-center justify-between text-xs font-mono tabular-nums">
              <span className="text-slate-500 dark:text-slate-400">Detected Hits</span>
              <span className="text-slate-900 dark:text-white font-bold">{item.hits}</span>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};

export const LogsAuditView: React.FC<{ logs: TelemetryLogEntry[] }> = ({ logs }) => {
  const [query, setQuery] = useState('');
  const [verdictFilter, setVerdictFilter] = useState<'ALL' | FirewallVerdict>('ALL');

  const filtered = logs.filter((l) => {
    const matchesVerdict = verdictFilter === 'ALL' || l.verdict === verdictFilter;
    const matchesQuery =
      !query.trim() ||
      l.category.toLowerCase().includes(query.toLowerCase()) ||
      l.source.toLowerCase().includes(query.toLowerCase());
    return matchesVerdict && matchesQuery;
  });

  const handleExport = () => {
    const blob = new Blob([JSON.stringify(filtered, null, 2)], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `french-cat-audit-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-base font-semibold text-slate-900 dark:text-white">
            Audit Logs
          </h2>
          <p className="text-xs text-slate-600 dark:text-slate-300">
            Zero demo logs preloaded. Displays only real inspections triggered in your workspace.
          </p>
        </div>

        <AnimatedButton
          variant="secondary"
          size="sm"
          leftIcon={<Download className="h-3.5 w-3.5" />}
          disabled={filtered.length === 0}
          onClick={handleExport}
        >
          Export JSON
        </AnimatedButton>
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <div className="relative flex-1 min-w-[220px]">
          <Search className="h-4 w-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Filter by category or source..."
            className="w-full rounded-xl border border-slate-300/75 dark:border-white/15 bg-white/80 dark:bg-slate-900/75 pl-9 pr-3 py-2 text-xs text-slate-900 dark:text-white"
          />
        </div>
        <select
          aria-label="Filter verdict"
          value={verdictFilter}
          onChange={(e) => setVerdictFilter(e.target.value as 'ALL' | FirewallVerdict)}
          className="rounded-xl border border-slate-300/75 dark:border-white/15 bg-white/80 dark:bg-slate-900/75 px-3 py-2 text-xs text-slate-900 dark:text-white"
        >
          <option value="ALL">All Verdicts</option>
          <option value="SAFE">Safe</option>
          <option value="SUSPICIOUS">Suspicious</option>
          <option value="MALICIOUS">Malicious</option>
        </select>
      </div>

      {filtered.length === 0 ? (
        <div className="rounded-3xl fc-glass-strong p-10 text-center text-xs text-slate-600 dark:text-slate-300">
          No scan events recorded yet. Run prompts in Live Scanner, Attack Simulator, or Assistant to generate audit logs.
        </div>
      ) : (
        <div className="rounded-3xl fc-glass-strong overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-300/60 dark:border-white/10 text-slate-500 dark:text-slate-400">
                  <th className="py-3 px-4">Timestamp</th>
                  <th className="py-3 px-4">Category</th>
                  <th className="py-3 px-4">Source</th>
                  <th className="py-3 px-4">Risk Score</th>
                  <th className="py-3 px-4">Action</th>
                  <th className="py-3 px-4">Latency</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200/70 dark:divide-white/10 tabular-nums">
                {filtered.map((log) => (
                  <tr key={log.id} className="hover:bg-white/40 dark:hover:bg-white/[0.03]">
                    <td className="py-3 px-4 font-mono text-slate-600 dark:text-slate-300">
                      {new Date(log.timestamp).toLocaleTimeString()}
                    </td>
                    <td className="py-3 px-4 font-medium text-slate-900 dark:text-white">
                      {log.category}
                    </td>
                    <td className="py-3 px-4 font-mono text-slate-600 dark:text-slate-300">
                      {log.source}
                    </td>
                    <td className="py-3 px-4 font-mono font-bold text-blue-600 dark:text-sky-300">
                      {log.riskScore}/100
                    </td>
                    <td className="py-3 px-4 font-mono font-bold">{log.action}</td>
                    <td className="py-3 px-4 font-mono text-slate-600 dark:text-slate-300">
                      {log.latencyMs}ms
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
};

export const AnalyticsView: React.FC<{ analytics: AnalyticsSummary }> = ({ analytics }) => {
  const safeCount = analytics.safe;
  const suspiciousCount = analytics.suspicious;
  const blockedCount = analytics.blocked;
  const max = Math.max(1, safeCount, suspiciousCount, blockedCount);

  return (
    <div className="space-y-6">
      <div>
        <h2 className="font-display text-base font-semibold text-slate-900 dark:text-white">
          Live Session Analytics
        </h2>
        <p className="text-xs text-slate-600 dark:text-slate-300">
          Computed dynamically from your actual inspection activity—zero static demo charts.
        </p>
      </div>

      {analytics.total === 0 ? (
        <div className="rounded-3xl fc-glass-strong p-10 text-center space-y-2">
          <BarChart3 className="h-8 w-8 text-blue-600 dark:text-sky-300 mx-auto" />
          <p className="font-display text-sm font-bold text-slate-900 dark:text-white">
            Waiting for real telemetry
          </p>
          <p className="text-xs text-slate-600 dark:text-slate-300">
            Analytics charts appear automatically as soon as you scan prompts.
          </p>
        </div>
      ) : (
        <div className="fc-glass-strong rounded-3xl p-6 space-y-4">
          {[
            { label: 'Allowed (Safe)', count: safeCount, color: 'bg-emerald-500' },
            { label: 'Reviewed (Suspicious)', count: suspiciousCount, color: 'bg-amber-500' },
            { label: 'Blocked (Malicious)', count: blockedCount, color: 'bg-rose-500' },
          ].map((row) => (
            <div key={row.label} className="space-y-1.5 text-xs">
              <div className="flex justify-between font-medium">
                <span className="text-slate-800 dark:text-slate-200">{row.label}</span>
                <span className="font-mono text-slate-900 dark:text-white">{row.count}</span>
              </div>
              <div className="h-3 rounded-full bg-slate-200/80 dark:bg-white/10 overflow-hidden">
                <div
                  className={`h-full rounded-full ${row.color} transition-all duration-500`}
                  style={{ width: `${(row.count / max) * 100}%` }}
                />
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

export const DocumentationView: React.FC = () => {
  return (
    <div className="space-y-6">
      <div className="fc-glass-strong rounded-3xl p-6 space-y-3">
        <div className="flex items-center gap-2 text-blue-600 dark:text-sky-300 text-xs font-semibold">
          <BookOpen className="h-4 w-4" />
          <span>SDK & Pipeline Reference</span>
        </div>
        <h2 className="font-display text-xl font-bold text-slate-900 dark:text-white">
          Integrating FRENCH CAT
        </h2>
        <p className="text-sm text-slate-600 dark:text-slate-300">
          Pass untrusted prompts through our 6-layer pipeline prior to calling your LLM provider. Enforce the returned ALLOW, REVIEW, or BLOCK verdict.
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {ARCHITECTURE_STAGES.map((stage) => (
          <div key={stage.id} className="fc-glass rounded-2xl p-5 space-y-1.5">
            <div className="text-xs font-mono text-blue-600 dark:text-sky-300">
              {stage.step} · {stage.latencyBudget}
            </div>
            <h3 className="font-display text-sm font-bold text-slate-900 dark:text-white">
              {stage.label}
            </h3>
            <p className="text-xs text-slate-600 dark:text-slate-300">{stage.description}</p>
          </div>
        ))}
      </div>

      <div className="fc-glass-strong rounded-3xl p-6 space-y-3">
        <h3 className="font-display text-sm font-bold text-slate-900 dark:text-white">
          TypeScript Example
        </h3>
        <pre className="rounded-2xl bg-white/60 dark:bg-slate-950/65 border border-slate-300/60 dark:border-white/10 p-4 text-xs font-mono overflow-x-auto text-slate-800 dark:text-sky-100">
          <code>{CODE_EXAMPLES.javascript.code}</code>
        </pre>
      </div>
    </div>
  );
};
