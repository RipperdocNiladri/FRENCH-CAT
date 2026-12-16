import React from 'react';
import { motion } from 'motion/react';
import { AlertTriangle, ShieldAlert } from 'lucide-react';
import { THREAT_SURFACE_CARDS } from '../../lib/demoData';

export const ThreatsSection: React.FC = () => {
  return (
    <section id="threats" className="py-20 sm:py-24 px-4 sm:px-6 overflow-x-clip">
      <div className="mx-auto max-w-7xl space-y-10">
        <motion.div
          initial={{ opacity: 0, y: 16 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 0.2 }}
          className="max-w-2xl space-y-2"
        >
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-blue-600 dark:text-sky-300">
            Attack Coverage
          </p>
          <h2 className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-slate-900 dark:text-white">
            Threats intercepted in real time
          </h2>
          <p className="text-sm sm:text-base text-slate-600 dark:text-slate-300">
            Every prompt and agent action is checked across six adversarial threat surfaces before hitting downstream tools or data stores.
          </p>
        </motion.div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {THREAT_SURFACE_CARDS.map((card, idx) => (
            <motion.article
              key={card.id}
              initial={{ opacity: 0, y: 14 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, amount: 0.15 }}
              transition={{ delay: idx * 0.04, duration: 0.35 }}
              className="fc-glass-card rounded-3xl p-6 flex flex-col justify-between gap-4"
            >
              <div className="space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono text-xs font-semibold text-blue-600 dark:text-sky-300">
                    {card.shortCode}
                  </span>
                  <span
                    className={`inline-flex items-center gap-1 text-[11px] font-semibold ${
                      card.severity === 'Critical'
                        ? 'text-rose-600 dark:text-rose-300'
                        : 'text-amber-600 dark:text-amber-300'
                    }`}
                  >
                    {card.severity === 'Critical' ? (
                      <ShieldAlert className="h-3.5 w-3.5" />
                    ) : (
                      <AlertTriangle className="h-3.5 w-3.5" />
                    )}
                    {card.severity}
                  </span>
                </div>

                <h3 className="font-display text-lg font-bold text-slate-900 dark:text-white">
                  {card.title}
                </h3>

                <p className="text-sm leading-relaxed text-slate-600 dark:text-slate-300">
                  {card.description}
                </p>
              </div>

              <div className="rounded-xl bg-slate-900/[0.04] dark:bg-white/[0.04] border border-slate-300/60 dark:border-white/10 p-3">
                <p className="font-mono text-[11px] text-slate-600 dark:text-slate-300 break-words">
                  “{card.exampleVector}”
                </p>
              </div>
            </motion.article>
          ))}
        </div>
      </div>
    </section>
  );
};
