import React from 'react';
import { TRUST_STRIP_ITEMS } from '../../lib/demoData';

export const TrustStripSection: React.FC = () => {
  const repeated = [...TRUST_STRIP_ITEMS, ...TRUST_STRIP_ITEMS];

  return (
    <section
      aria-label="Platform capabilities"
      className="relative py-4 border-y border-slate-300/50 dark:border-white/10 bg-white/45 dark:bg-white/[0.02] backdrop-blur-md overflow-hidden"
    >
      <div className="fc-marquee-track flex items-center gap-10">
        {repeated.map((item, idx) => (
          <div
            key={`${item}-${idx}`}
            className="flex items-center gap-3 text-xs font-medium tracking-wide text-slate-700 dark:text-slate-300 whitespace-nowrap"
          >
            <span className="h-1.5 w-1.5 rounded-full bg-gradient-to-r from-blue-600 to-teal-400 dark:from-sky-400 dark:to-teal-300" />
            <span>{item}</span>
          </div>
        ))}
      </div>
    </section>
  );
};
