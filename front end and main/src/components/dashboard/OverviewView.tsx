import React from 'react';
import { motion } from 'motion/react';
import { ShieldCheck, ScanLine, KeyRound, FolderKanban, Swords } from 'lucide-react';
import { CountUp } from '../animations/CountUp';
import { AnimatedButton } from '../buttons/AnimatedButton';
import type { DashboardTab, PolicyConfig, ProjectItem, TelemetryLogEntry } from '../../lib/types';
import type { AnalyticsSummary } from '../../lib/backendApi';

interface OverviewViewProps {
  logs: TelemetryLogEntry[];
  projects: ProjectItem[];
  policies: PolicyConfig[];
  analytics: AnalyticsSummary;
  onNavigateTab: (tab: DashboardTab) => void;
}

export const OverviewView: React.FC<OverviewViewProps> = ({
  logs,
  projects,
  policies,
  analytics,
  onNavigateTab,
}) => {
  const totalScanned = analytics.total;
  const blockedCount = analytics.blocked;
  const threatsDetected = analytics.blocked + analytics.suspicious;
  const avgLatency = Math.round(analytics.average_latency_ms);
  const detectionRate =
    totalScanned > 0 ? Number(((threatsDetected / totalScanned) * 100).toFixed(1)) : 0;

  return (
    <div className="space-y-6">
      {/* Status Banner */}
      <div className="rounded-3xl fc-glass p-5 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3.5">
          <div className="h-10 w-10 rounded-xl bg-emerald-500/15 border border-emerald-500/30 flex items-center justify-center text-emerald-600 dark:text-emerald-300">
            <ShieldCheck className="h-5 w-5" />
          </div>
          <div>
            <div className="text-sm font-semibold text-slate-900 dark:text-white">
              Firewall Workspace Ready
            </div>
            <div className="text-xs text-slate-600 dark:text-slate-300">
              {totalScanned === 0
                ? 'Clean workspace with zero preloaded data. Run a scan or add your first project.'
                : `Tracking ${totalScanned} real inspection event${totalScanned === 1 ? '' : 's'} across ${projects.length} project${projects.length === 1 ? '' : 's'}.`}
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <AnimatedButton
            variant="secondary"
            size="sm"
            leftIcon={<ScanLine className="h-3.5 w-3.5 text-blue-600 dark:text-sky-300" />}
            onClick={() => onNavigateTab('scanner')}
          >
            Live Scanner
          </AnimatedButton>
          <AnimatedButton
            variant="primary"
            size="sm"
            leftIcon={<KeyRound className="h-3.5 w-3.5" />}
            onClick={() => onNavigateTab('api-keys')}
          >
            API Keys
          </AnimatedButton>
        </div>
      </div>

      {/* Live KPI Metrics (Purely Real Data — Zero Fake Seed Numbers) */}
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-4">
        {[
          { label: 'Requests Scanned', value: totalScanned, suffix: '', decimals: 0 },
          { label: 'Threats Detected', value: threatsDetected, suffix: '', decimals: 0 },
          { label: 'Requests Blocked', value: blockedCount, suffix: '', decimals: 0 },
          { label: 'Threat Ratio', value: detectionRate, suffix: '%', decimals: 1 },
          { label: 'Avg Latency', value: avgLatency, suffix: ' ms', decimals: 0 },
        ].map((kpi, idx) => (
          <motion.div
            key={kpi.label}
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: idx * 0.04, duration: 0.3 }}
            className="rounded-2xl fc-glass-card p-4"
          >
            <div className="text-xs text-slate-600 dark:text-slate-400">{kpi.label}</div>
            <div className="mt-2 font-display text-2xl font-bold text-slate-900 dark:text-white tabular-nums">
              <CountUp to={kpi.value} suffix={kpi.suffix} decimals={kpi.decimals} />
            </div>
          </motion.div>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Recent Scan Activity or Empty State */}
        <div className="lg:col-span-7 rounded-3xl fc-glass-strong p-6 space-y-4">
          <div className="flex items-center justify-between gap-3">
            <h2 className="font-display text-base font-semibold text-slate-900 dark:text-white">
              Recent Scan Activity
            </h2>
            {logs.length > 0 && (
              <button
                type="button"
                onClick={() => onNavigateTab('logs')}
                className="text-xs font-medium text-blue-600 dark:text-sky-300 hover:underline cursor-pointer"
              >
                View all logs
              </button>
            )}
          </div>

          {logs.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-slate-300/75 dark:border-white/15 p-8 text-center space-y-3">
              <p className="text-sm font-semibold text-slate-800 dark:text-slate-100">
                No scan activity recorded yet
              </p>
              <p className="text-xs text-slate-500 dark:text-slate-400 max-w-sm mx-auto">
                Test a prompt in the Live Scanner or Attack Simulator to populate real inspection telemetry.
              </p>
              <div className="flex flex-wrap justify-center gap-2 pt-1">
                <AnimatedButton size="sm" variant="primary" onClick={() => onNavigateTab('scanner')}>
                  Run First Scan
                </AnimatedButton>
                <AnimatedButton size="sm" variant="secondary" onClick={() => onNavigateTab('simulator')}>
                  Open Simulator
                </AnimatedButton>
              </div>
            </div>
          ) : (
            <div className="space-y-2.5">
              {logs.slice(0, 6).map((log) => (
                <div
                  key={log.id}
                  className="flex items-center justify-between gap-3 rounded-2xl bg-white/60 dark:bg-white/[0.04] border border-slate-200/70 dark:border-white/10 px-4 py-3 text-xs"
                >
                  <div className="min-w-0">
                    <p className="font-semibold text-slate-900 dark:text-white truncate">
                      {log.category}
                    </p>
                    <p className="text-[11px] font-mono text-slate-500 dark:text-slate-400">
                      {log.source} · {new Date(log.timestamp).toLocaleTimeString()}
                    </p>
                  </div>
                  <div className="flex items-center gap-3 font-mono shrink-0">
                    <span className="text-slate-600 dark:text-slate-300">{log.riskScore}/100</span>
                    <span
                      className={`font-semibold ${
                        log.verdict === 'MALICIOUS'
                          ? 'text-rose-600 dark:text-rose-300'
                          : log.verdict === 'SUSPICIOUS'
                            ? 'text-amber-600 dark:text-amber-300'
                            : 'text-emerald-600 dark:text-emerald-300'
                      }`}
                    >
                      {log.action}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Workspace Checklist */}
        <div className="lg:col-span-5 rounded-3xl fc-glass-strong p-6 space-y-4">
          <h2 className="font-display text-base font-semibold text-slate-900 dark:text-white">
            Workspace Setup
          </h2>
          <div className="space-y-2.5 text-xs">
            <button
              type="button"
              onClick={() => onNavigateTab('projects')}
              className="w-full flex items-center justify-between rounded-2xl bg-white/60 dark:bg-white/[0.04] border border-slate-200/70 dark:border-white/10 px-4 py-3 text-left hover:border-blue-500/45 cursor-pointer"
            >
              <span className="flex items-center gap-2.5 font-medium text-slate-900 dark:text-white">
                <FolderKanban className="h-4 w-4 text-blue-600 dark:text-sky-300" />
                Create an AI Project
              </span>
              <span className="font-mono text-slate-500 dark:text-slate-400">
                {projects.length} created
              </span>
            </button>

            <button
              type="button"
              onClick={() => onNavigateTab('policies')}
              className="w-full flex items-center justify-between rounded-2xl bg-white/60 dark:bg-white/[0.04] border border-slate-200/70 dark:border-white/10 px-4 py-3 text-left hover:border-blue-500/45 cursor-pointer"
            >
              <span className="flex items-center gap-2.5 font-medium text-slate-900 dark:text-white">
                <ShieldCheck className="h-4 w-4 text-teal-600 dark:text-teal-300" />
                Configure Policy Thresholds
              </span>
              <span className="font-mono text-slate-500 dark:text-slate-400">
                {policies.length} active
              </span>
            </button>

            <button
              type="button"
              onClick={() => onNavigateTab('simulator')}
              className="w-full flex items-center justify-between rounded-2xl bg-white/60 dark:bg-white/[0.04] border border-slate-200/70 dark:border-white/10 px-4 py-3 text-left hover:border-blue-500/45 cursor-pointer"
            >
              <span className="flex items-center gap-2.5 font-medium text-slate-900 dark:text-white">
                <Swords className="h-4 w-4 text-indigo-600 dark:text-indigo-300" />
                Run Adversarial Suite
              </span>
              <span className="font-mono text-blue-600 dark:text-sky-300">Launch →</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
