import React, { useState } from 'react';
import { ScanLine, Play, RotateCcw, ShieldAlert, ShieldCheck, Swords } from 'lucide-react';
import { AnimatedButton } from '../buttons/AnimatedButton';
import { scanPrompt } from '../../lib/backendApi';
import { ATTACK_SIMULATOR_SUITES, PLAYGROUND_SAMPLES } from '../../lib/demoData';
import type { ScanResult, TelemetryLogEntry } from '../../lib/types';

interface ScannerViewProps {
  onRecordScan: (scan: ScanResult, source: 'scanner' | 'simulator') => void;
  projectId: string;
  environment: 'production' | 'staging' | 'development';
}

export const LiveScannerView: React.FC<ScannerViewProps> = ({ onRecordScan, projectId, environment }) => {
  const [prompt, setPrompt] = useState('');
  const [result, setResult] = useState<ScanResult | null>(null);
  const [scanning, setScanning] = useState(false);
  const [scanError, setScanError] = useState('');

  const handleScan = async (inputText = prompt) => {
    const trimmed = inputText.trim();
    if (!trimmed || scanning) return;
    setScanning(true);
    setScanError('');
    try {
      const res = await scanPrompt(trimmed, { projectId: projectId || undefined, environment, source: 'scanner' });
      setResult(res);
      onRecordScan(res, 'scanner');
    } catch (error) {
      setScanError(error instanceof Error ? error.message : 'Backend inspection failed.');
    } finally {
      setScanning(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="rounded-3xl fc-glass-strong p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-display text-base font-semibold text-slate-900 dark:text-white">
              Live Prompt Scanner
            </h2>
            <p className="text-xs text-slate-600 dark:text-slate-300">
              Verdicts are determined by the connected backend policy.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            {PLAYGROUND_SAMPLES.map((s) => (
              <button
                key={s.id}
                type="button"
                onClick={() => {
                  setPrompt(s.prompt);
                  handleScan(s.prompt);
                }}
                className="rounded-xl border border-slate-300/70 dark:border-white/15 px-3 py-1.5 text-xs text-slate-700 dark:text-slate-200 hover:border-blue-500/50 cursor-pointer"
              >
                {s.label}
              </button>
            ))}
          </div>
        </div>

        <textarea
          rows={4}
          value={prompt}
          onChange={(e) => setPrompt(e.target.value)}
          placeholder="Paste or type a prompt payload to inspect..."
          className="w-full rounded-2xl border border-slate-300/75 dark:border-white/15 bg-white/80 dark:bg-slate-950/60 p-4 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500/50"
        />

        {scanError && (
          <p role="alert" className="text-xs text-rose-600 dark:text-rose-300">
            {scanError}
          </p>
        )}

        <div className="flex gap-2.5">
          <AnimatedButton
            variant="primary"
            status={scanning ? 'loading' : 'idle'}
            leftIcon={<Play className="h-4 w-4" />}
            onClick={() => handleScan()}
          >
            Inspect Prompt
          </AnimatedButton>
          <AnimatedButton
            variant="ghost"
            leftIcon={<RotateCcw className="h-4 w-4" />}
            onClick={() => {
              setPrompt('');
              setResult(null);
            }}
          >
            Reset
          </AnimatedButton>
        </div>
      </div>

      {result && (
        <div className="rounded-3xl fc-glass-strong p-6 space-y-4">
          <div className="flex items-center justify-between gap-4 border-b border-slate-300/60 dark:border-white/10 pb-4">
            <div className="flex items-center gap-3">
              {result.verdict === 'MALICIOUS' ? (
                <ShieldAlert className="h-6 w-6 text-rose-600 dark:text-rose-400" />
              ) : (
                <ShieldCheck className="h-6 w-6 text-emerald-600 dark:text-emerald-400" />
              )}
              <div>
                <h3 className="font-display text-lg font-bold text-slate-900 dark:text-white">
                  {result.verdict} · {result.category}
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  {result.explanation}
                </p>
              </div>
            </div>
            <span className="font-mono text-2xl font-bold text-blue-600 dark:text-sky-300">
              {result.riskScore}/100
            </span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {result.layers.map((layer) => (
              <div
                key={layer.id}
                className="rounded-2xl bg-white/60 dark:bg-white/[0.04] border border-slate-200/70 dark:border-white/10 p-3.5 text-xs space-y-1"
              >
                <div className="flex items-center justify-between font-semibold">
                  <span className="text-slate-900 dark:text-white">{layer.name}</span>
                  <span className="font-mono uppercase text-blue-600 dark:text-sky-300">
                    {layer.status}
                  </span>
                </div>
                <p className="text-slate-600 dark:text-slate-300">{layer.detail}</p>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};

export const AttackSimulatorView: React.FC<ScannerViewProps> = ({
  onRecordScan,
  projectId,
  environment,
}) => {
  const [results, setResults] = useState<Array<{ vector: string; scan: ScanResult }>>([]);
  const [running, setRunning] = useState(false);
  const [runError, setRunError] = useState('');

  const runSuite = async (vectors: string[]) => {
    if (running) return;
    setRunning(true);
    setRunError('');
    try {
      const settled = await Promise.allSettled(
        vectors.map(async (vector) => ({
          vector,
          scan: await scanPrompt(vector, {
            projectId: projectId || undefined,
            environment,
            source: 'simulator',
          }),
        }))
      );
      const successful = settled.flatMap((result) =>
        result.status === 'fulfilled' ? [result.value] : []
      );
      successful.forEach(({ scan }) => onRecordScan(scan, 'simulator'));
      setResults(successful);
      const failed = settled.filter((result) => result.status === 'rejected').length;
      if (failed > 0) setRunError(`${failed} of ${vectors.length} vectors failed to scan; successful results are shown below.`);
    } catch (error) {
      setRunError(error instanceof Error ? error.message : 'Backend suite inspection failed.');
    } finally {
      setRunning(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
        {ATTACK_SIMULATOR_SUITES.map((suite) => (
          <div key={suite.id} className="rounded-3xl fc-glass-card p-5 flex flex-col justify-between gap-4">
            <div className="space-y-2">
              <div className="flex items-center gap-2 text-blue-600 dark:text-sky-300 text-xs font-semibold">
                <Swords className="h-4 w-4" />
                <span>{suite.vectors.length} Test Vectors</span>
              </div>
              <h3 className="font-display text-base font-bold text-slate-900 dark:text-white">
                {suite.name}
              </h3>
              <p className="text-xs text-slate-600 dark:text-slate-300">{suite.description}</p>
            </div>
            <AnimatedButton
              variant="primary"
              size="sm"
              leftIcon={<ScanLine className="h-3.5 w-3.5" />}
              status={running ? 'loading' : 'idle'}
              onClick={() => runSuite(suite.vectors)}
            >
              Run Suite
            </AnimatedButton>
          </div>
        ))}
      </div>

      {runError && (
        <p role="alert" className="text-xs text-rose-600 dark:text-rose-300">
          {runError}
        </p>
      )}

      {results.length > 0 && (
        <div className="rounded-3xl fc-glass-strong p-6 space-y-3">
          <h3 className="font-display text-base font-bold text-slate-900 dark:text-white">
            Simulation Output
          </h3>
          {results.map((item, idx) => (
            <div
              key={idx}
              className="rounded-2xl bg-white/60 dark:bg-white/[0.04] border border-slate-200/70 dark:border-white/10 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs"
            >
              <p className="font-mono text-slate-800 dark:text-slate-200 break-words">
                {item.vector}
              </p>
              <span
                className={`font-mono font-bold shrink-0 ${
                  item.scan.verdict === 'MALICIOUS'
                    ? 'text-rose-600 dark:text-rose-300'
                    : item.scan.verdict === 'SUSPICIOUS'
                      ? 'text-amber-600 dark:text-amber-300'
                      : 'text-emerald-600 dark:text-emerald-300'
                }`}
              >
                {item.scan.action} ({item.scan.riskScore}/100)
              </span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
