import React, { useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { Plus, X, FolderKanban, SlidersHorizontal, Check } from 'lucide-react';
import { AnimatedButton } from '../buttons/AnimatedButton';
import type { PolicyConfig, ProjectItem } from '../../lib/types';

interface ProjectsViewProps {
  projects: ProjectItem[];
  onCreateProject: (proj: ProjectItem) => void;
  onToggleStatus: (id: string) => void;
}

export const ProjectsView: React.FC<ProjectsViewProps> = ({
  projects,
  onCreateProject,
  onToggleStatus,
}) => {
  const [modalOpen, setModalOpen] = useState(false);
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [environment, setEnvironment] = useState<ProjectItem['environment']>('production');
  const [provider, setProvider] = useState('Gemini / Vertex');
  const [preset, setPreset] = useState<ProjectItem['policyPreset']>('strict');

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    onCreateProject({
      id: `proj_${Date.now().toString(36)}`,
      name: name.trim(),
      description: description.trim() || 'Protected AI application endpoint.',
      environment,
      provider,
      status: 'active',
      requests24h: 0,
      blocked24h: 0,
      policyPreset: preset,
      createdAt: new Date().toISOString(),
    });
    setModalOpen(false);
    setName('');
    setDescription('');
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-base font-semibold text-slate-900 dark:text-white">
            AI Projects
          </h2>
          <p className="text-xs text-slate-600 dark:text-slate-300">
            Zero preloaded demo apps. Register your AI endpoints and bind custom security policies.
          </p>
        </div>

        <AnimatedButton
          variant="primary"
          size="md"
          leftIcon={<Plus className="h-4 w-4" />}
          onClick={() => setModalOpen(true)}
        >
          Create Project
        </AnimatedButton>
      </div>

      {projects.length === 0 ? (
        <div className="rounded-3xl fc-glass-strong p-10 text-center space-y-3">
          <FolderKanban className="h-8 w-8 text-blue-600 dark:text-sky-300 mx-auto" />
          <h3 className="font-display text-base font-bold text-slate-900 dark:text-white">
            No projects configured yet
          </h3>
          <p className="text-xs text-slate-600 dark:text-slate-300 max-w-md mx-auto">
            Create your first AI application project to isolate telemetry, keys, and inspection thresholds.
          </p>
          <AnimatedButton variant="primary" size="sm" onClick={() => setModalOpen(true)}>
            Create First Project
          </AnimatedButton>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {projects.map((proj) => (
            <div
              key={proj.id}
              className="rounded-3xl fc-glass-card p-5 flex flex-col justify-between space-y-5"
            >
              <div>
                <div className="flex items-center justify-between gap-2">
                  <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-blue-500/12 border border-blue-500/25 text-blue-600 dark:text-sky-300">
                    <FolderKanban className="h-4 w-4" />
                  </div>
                  <span
                    className={`font-mono text-[11px] font-semibold ${
                      proj.status === 'active'
                        ? 'text-emerald-600 dark:text-emerald-300'
                        : 'text-amber-600 dark:text-amber-300'
                    }`}
                  >
                    {proj.status.toUpperCase()} · {proj.environment}
                  </span>
                </div>

                <h3 className="mt-4 font-display text-base font-semibold text-slate-900 dark:text-white">
                  {proj.name}
                </h3>
                <p className="mt-1.5 text-xs leading-relaxed text-slate-600 dark:text-slate-300">
                  {proj.description}
                </p>
              </div>

              <div className="pt-4 border-t border-slate-300/60 dark:border-white/10 space-y-3">
                <div className="flex justify-between text-xs font-mono">
                  <span className="text-slate-500 dark:text-slate-400">Provider</span>
                  <span className="text-slate-800 dark:text-slate-200">{proj.provider}</span>
                </div>
                <div className="flex justify-between text-xs font-mono">
                  <span className="text-slate-500 dark:text-slate-400">Preset</span>
                  <span className="text-blue-600 dark:text-sky-300 uppercase">{proj.policyPreset}</span>
                </div>
                <button
                  type="button"
                  onClick={() => onToggleStatus(proj.id)}
                  className="w-full rounded-xl border border-slate-300/70 dark:border-white/15 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 hover:border-blue-500/50 cursor-pointer"
                >
                  {proj.status === 'active' ? 'Pause Protection' : 'Resume Protection'}
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      <AnimatePresence>
        {modalOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 bg-slate-950/55 backdrop-blur-sm flex items-center justify-center p-4"
          >
            <motion.div
              initial={{ scale: 0.96, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.96, opacity: 0 }}
              className="w-full max-w-md fc-glass-strong rounded-3xl p-6 space-y-4"
            >
              <div className="flex items-center justify-between">
                <h3 className="font-display text-lg font-bold text-slate-900 dark:text-white">
                  New AI Project
                </h3>
                <button
                  type="button"
                  aria-label="Close new project modal"
                  onClick={() => setModalOpen(false)}
                  className="h-8 w-8 rounded-lg inline-flex items-center justify-center text-slate-500 cursor-pointer"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <form onSubmit={handleCreate} className="space-y-4">
                <div>
                  <label htmlFor="proj-name" className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                    Project Name
                  </label>
                  <input
                    id="proj-name"
                    type="text"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Customer Support Copilot"
                    className="w-full rounded-xl border border-slate-300/75 dark:border-white/15 bg-white/80 dark:bg-slate-950/60 px-3.5 py-2.5 text-sm text-slate-900 dark:text-white"
                    required
                  />
                </div>
                <div>
                  <label htmlFor="proj-desc" className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                    Description
                  </label>
                  <textarea
                    id="proj-desc"
                    rows={2}
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    placeholder="Endpoint description..."
                    className="w-full rounded-xl border border-slate-300/75 dark:border-white/15 bg-white/80 dark:bg-slate-950/60 p-3 text-sm text-slate-900 dark:text-white"
                  />
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <select
                    aria-label="Project environment"
                    value={environment}
                    onChange={(e) =>
                      setEnvironment(e.target.value as ProjectItem['environment'])
                    }
                    className="rounded-xl border border-slate-300/75 dark:border-white/15 bg-white/80 dark:bg-slate-950/60 px-3 py-2 text-xs text-slate-900 dark:text-white"
                  >
                    <option value="production">Production</option>
                    <option value="staging">Staging</option>
                    <option value="development">Development</option>
                  </select>
                  <select
                    aria-label="Policy preset"
                    value={preset}
                    onChange={(e) =>
                      setPreset(e.target.value as ProjectItem['policyPreset'])
                    }
                    className="rounded-xl border border-slate-300/75 dark:border-white/15 bg-white/80 dark:bg-slate-950/60 px-3 py-2 text-xs text-slate-900 dark:text-white"
                  >
                    <option value="strict">Strict</option>
                    <option value="balanced">Balanced</option>
                    <option value="audit">Audit Only</option>
                  </select>
                </div>
                <input
                  aria-label="Model provider"
                  type="text"
                  value={provider}
                  onChange={(e) => setProvider(e.target.value)}
                  className="w-full rounded-xl border border-slate-300/75 dark:border-white/15 bg-white/80 dark:bg-slate-950/60 px-3.5 py-2 text-xs text-slate-900 dark:text-white"
                />
                <AnimatedButton type="submit" variant="primary" fullWidth>
                  Create Project
                </AnimatedButton>
              </form>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};

interface PoliciesViewProps {
  policies: PolicyConfig[];
  onSavePolicy: (policy: PolicyConfig) => void;
  onCreateDefaultPolicy?: () => void;
}

export const PoliciesView: React.FC<PoliciesViewProps> = ({
  policies,
  onSavePolicy,
  onCreateDefaultPolicy,
}) => {
  const [selectedId, setSelectedId] = useState(policies[0]?.id ?? '');
  const active = policies.find((p) => p.id === selectedId) ?? policies[0];
  const [savedToast, setSavedToast] = useState(false);

  if (!active) {
    return (
      <div className="rounded-3xl fc-glass-strong p-10 text-center space-y-3">
        <SlidersHorizontal className="h-8 w-8 text-blue-600 dark:text-sky-300 mx-auto" />
        <h3 className="font-display text-base font-bold text-slate-900 dark:text-white">
          No custom firewall policies created yet
        </h3>
        <p className="text-xs text-slate-600 dark:text-slate-300 max-w-md mx-auto">
          Initialize a policy profile to customize block/review score thresholds and layer toggles.
        </p>
        {onCreateDefaultPolicy && (
          <AnimatedButton variant="primary" size="sm" onClick={onCreateDefaultPolicy}>
            Create Policy Profile
          </AnimatedButton>
        )}
      </div>
    );
  }

  const updateField = <K extends keyof PolicyConfig>(field: K, value: PolicyConfig[K]) => {
    onSavePolicy({
      ...active,
      [field]: value,
      updatedAt: new Date().toISOString(),
      version: active.version + 1,
    });
    setSavedToast(true);
    setTimeout(() => setSavedToast(false), 1400);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-display text-base font-semibold text-slate-900 dark:text-white">
            Firewall Policy Rules
          </h2>
          <p className="text-xs text-slate-600 dark:text-slate-300">
            Version {active.version} · Updated {new Date(active.updatedAt).toLocaleTimeString()}
          </p>
        </div>

        <div className="flex items-center gap-2">
          {savedToast && (
            <span className="inline-flex items-center gap-1 text-xs font-medium text-emerald-600 dark:text-emerald-300">
              <Check className="h-3.5 w-3.5" /> Saved
            </span>
          )}
          {policies.length > 1 && (
            <select
              value={active.id}
              onChange={(e) => setSelectedId(e.target.value)}
              className="rounded-xl border border-slate-300/75 dark:border-white/15 bg-white/80 dark:bg-slate-900/80 px-3 py-1.5 text-xs text-slate-900 dark:text-white"
            >
              {policies.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </select>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="fc-glass-strong rounded-3xl p-6 space-y-5">
          <h3 className="font-display text-sm font-bold text-slate-900 dark:text-white">
            Score Thresholds
          </h3>

          <div>
            <div className="flex justify-between text-xs mb-1.5">
              <span className="font-medium text-slate-700 dark:text-slate-300">Block Threshold</span>
              <span className="font-mono font-bold text-rose-600 dark:text-rose-300">
                ≥ {active.blockThreshold}
              </span>
            </div>
            <input
              type="range"
              min={40}
              max={95}
              value={active.blockThreshold}
              onChange={(e) => updateField('blockThreshold', Number(e.target.value))}
              className="w-full accent-blue-600"
            />
          </div>

          <div>
            <div className="flex justify-between text-xs mb-1.5">
              <span className="font-medium text-slate-700 dark:text-slate-300">Review Threshold</span>
              <span className="font-mono font-bold text-amber-600 dark:text-amber-300">
                ≥ {active.reviewThreshold}
              </span>
            </div>
            <input
              type="range"
              min={15}
              max={60}
              value={active.reviewThreshold}
              onChange={(e) => updateField('reviewThreshold', Number(e.target.value))}
              className="w-full accent-blue-600"
            />
          </div>
        </div>

        <div className="fc-glass-strong rounded-3xl p-6 space-y-3">
          <h3 className="font-display text-sm font-bold text-slate-900 dark:text-white">
            Inspection Layers
          </h3>
          {(
            [
              ['enableNormalizer', 'Input Normalizer (NFKC + Zero-width strip)'],
              ['enableRuleEngine', 'Deterministic Rule Signatures'],
              ['enableSimilarity', 'Semantic Vector Similarity'],
              ['enableClassifier', 'Contextual Intent Classifier'],
              ['enableLlmJudge', 'Borderline Policy Arbitration'],
              ['enableOutputGuard', 'Post-Inference Output Guard'],
            ] as const
          ).map(([key, label]) => (
            <label
              key={key}
              className="flex items-center justify-between rounded-xl bg-white/60 dark:bg-white/[0.04] border border-slate-200/70 dark:border-white/10 px-4 py-2.5 text-xs cursor-pointer"
            >
              <span className="text-slate-800 dark:text-slate-200">{label}</span>
              <input
                type="checkbox"
                checked={active[key]}
                onChange={(e) => updateField(key, e.target.checked)}
                className="h-4 w-4 accent-blue-600"
              />
            </label>
          ))}
        </div>
      </div>
    </div>
  );
};
