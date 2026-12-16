import React, { useState } from 'react';
import { motion } from 'motion/react';
import FolderFloat from '../reactbits/FolderFloat';
import { useTheme } from '../brand/ThemeContext';
import { ARCHITECTURE_STAGES } from '../../lib/demoData';

export const HowItWorksSection: React.FC = () => {
  const { isDark } = useTheme();
  const [activeStageIdx, setActiveStageIdx] = useState(0);
  const activeStage = ARCHITECTURE_STAGES[activeStageIdx] ?? ARCHITECTURE_STAGES[0];

  const folderItems = ARCHITECTURE_STAGES.map((stage, idx) => ({
    label: `0${idx + 1} · ${stage.label.replace(' Escalation', '')}`,
    value: stage.id,
  }));

  return (
    <section id="how-it-works" className="py-20 sm:py-24 px-4 sm:px-6 overflow-x-clip">
      <div className="mx-auto max-w-7xl space-y-12">
        <motion.div
          initial={{ opacity: 0, y: 16 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 0.2 }}
          className="max-w-2xl space-y-2"
        >
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-blue-600 dark:text-indigo-300">
            Defense-In-Depth Architecture
          </p>
          <h2 className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-slate-900 dark:text-white">
            Interactive 6-layer inspection vault
          </h2>
          <p className="text-sm sm:text-base text-slate-600 dark:text-slate-300">
            Click the floating security folder to fan out each defense layer and inspect how prompts are evaluated before hitting your foundation model.
          </p>
        </motion.div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
          {/* React Bits FolderFloat Showcase */}
          <div className="lg:col-span-5 fc-glass rounded-3xl px-6 pt-48 pb-10 flex flex-col items-center justify-end min-h-[420px] overflow-hidden">
            <FolderFloat
              items={folderItems}
              label="Security Vault"
              sublabel="Click to toggle 6 layers"
              trigger="click"
              defaultOpen
              closeOnSelect={false}
              physics
              drift={0.55}
              width={216}
              height={158}
              spread={195}
              lift={18}
              folderColor={isDark ? '#4f46e5' : '#2563eb'}
              frontColor={isDark ? '#818cf8' : '#60a5fa'}
              paperColor={isDark ? '#1b1d36' : '#ffffff'}
              itemColor={isDark ? '#141529' : '#f8fafc'}
              itemTextColor={isDark ? '#f1f5f9' : '#0f172a'}
              labelColor={isDark ? '#f8fafc' : '#0f172a'}
              onSelect={(_val, idx) => setActiveStageIdx(idx)}
            />
          </div>

          {/* Stage Selector + Active Stage Detail */}
          <div className="lg:col-span-7 space-y-4 min-w-0">
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
              {ARCHITECTURE_STAGES.map((stage, idx) => {
                const selected = idx === activeStageIdx;
                return (
                  <button
                    key={stage.id}
                    type="button"
                    onClick={() => setActiveStageIdx(idx)}
                    className={`rounded-2xl p-3.5 text-left transition-all cursor-pointer border ${
                      selected
                        ? 'fc-glass-strong border-blue-500/60 dark:border-sky-400/60 shadow-md'
                        : 'fc-glass border-slate-300/50 dark:border-white/10 hover:border-blue-400/40'
                    }`}
                  >
                    <div className="flex items-center justify-between text-[11px] font-mono text-blue-600 dark:text-sky-300">
                      <span>{stage.step}</span>
                      <span>{stage.latencyBudget}</span>
                    </div>
                    <p className="mt-1 font-display text-sm font-semibold text-slate-900 dark:text-white truncate">
                      {stage.label}
                    </p>
                  </button>
                );
              })}
            </div>

            <div className="fc-glass-strong rounded-3xl p-6 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <p className="text-xs font-mono font-semibold text-blue-600 dark:text-sky-300">
                    {activeStage.step} · {activeStage.role}
                  </p>
                  <h3 className="font-display text-xl font-bold text-slate-900 dark:text-white">
                    {activeStage.label}
                  </h3>
                </div>
                <span className="font-mono text-xs font-semibold text-teal-600 dark:text-teal-300 bg-teal-500/10 px-3 py-1 rounded-lg">
                  Budget {activeStage.latencyBudget}
                </span>
              </div>

              <p className="text-sm leading-relaxed text-slate-700 dark:text-slate-200">
                {activeStage.description}
              </p>

              <p className="text-xs text-slate-500 dark:text-slate-400 border-t border-slate-300/60 dark:border-white/10 pt-3">
                Engineering note: {activeStage.caveat}
              </p>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};
