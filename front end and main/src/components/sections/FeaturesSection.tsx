import React, { useState } from 'react';
import { motion } from 'motion/react';
import { ChevronLeft, ChevronRight, Layers } from 'lucide-react';
import FlexCarousel from '../reactbits/FlexCarousel';
import { FEATURE_CAROUSEL_ITEMS } from '../../lib/demoData';

export const FeaturesSection: React.FC = () => {
  const [selectedIdx, setSelectedIdx] = useState(0);
  const current = FEATURE_CAROUSEL_ITEMS[selectedIdx] ?? FEATURE_CAROUSEL_ITEMS[0];

  return (
    <section id="features" className="py-20 sm:py-24 px-4 sm:px-6 overflow-x-clip">
      <div className="mx-auto max-w-7xl space-y-10">
        <motion.div
          initial={{ opacity: 0, y: 16 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 0.2 }}
          transition={{ duration: 0.45 }}
          className="flex flex-col md:flex-row md:items-end justify-between gap-4"
        >
          <div className="space-y-2 max-w-2xl">
            <p className="text-xs font-semibold uppercase tracking-[0.2em] text-blue-600 dark:text-sky-300">
              Visual Capability Showcase
            </p>
            <h2 className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-slate-900 dark:text-white">
              Security layers built for modern AI stacks
            </h2>
            <p className="text-sm sm:text-base text-slate-600 dark:text-slate-300">
              Drag, scroll, or click any card in the refractive liquid carousel to inspect each firewall capability.
            </p>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              aria-label="Previous feature card"
              onClick={() =>
                setSelectedIdx(
                  (i) => (i - 1 + FEATURE_CAROUSEL_ITEMS.length) % FEATURE_CAROUSEL_ITEMS.length
                )
              }
              className="h-9 w-9 rounded-xl fc-glass inline-flex items-center justify-center text-slate-700 dark:text-slate-200 hover:border-blue-500/50 cursor-pointer"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <button
              type="button"
              aria-label="Next feature card"
              onClick={() =>
                setSelectedIdx((i) => (i + 1) % FEATURE_CAROUSEL_ITEMS.length)
              }
              className="h-9 w-9 rounded-xl fc-glass inline-flex items-center justify-center text-slate-700 dark:text-slate-200 hover:border-blue-500/50 cursor-pointer"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>
        </motion.div>

        {/* React Bits FlexCarousel */}
        <div className="fc-glass-strong rounded-3xl overflow-hidden border border-slate-300/60 dark:border-white/15">
          <div className="h-[380px] sm:h-[440px] w-full relative">
            <FlexCarousel
              items={FEATURE_CAROUSEL_ITEMS}
              activeIndex={selectedIdx}
              preset="liquid"
              intro="bloom"
              cardHeight={0.6}
              gap={18}
              radius={20}
              fit="landscape"
              autoplay
              interval={4.5}
              captions
              captureWheel={false}
              followCursor
              onChange={(idx) => setSelectedIdx(idx)}
              onSelect={(idx) => setSelectedIdx(idx)}
            />
          </div>

          <div className="border-t border-slate-300/60 dark:border-white/10 px-6 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white/55 dark:bg-slate-950/35">
            <div className="flex items-center gap-3 min-w-0">
              <div className="h-9 w-9 rounded-xl bg-gradient-to-br from-blue-600/15 to-teal-500/15 border border-blue-500/25 dark:border-sky-400/25 flex items-center justify-center shrink-0">
                <Layers className="h-4 w-4 text-blue-600 dark:text-sky-300" />
              </div>
              <div className="min-w-0">
                <p className="font-display text-sm font-semibold text-slate-900 dark:text-white truncate">
                  {current.title}
                </p>
                <p className="text-xs text-slate-600 dark:text-slate-300 truncate">
                  {current.subtitle}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-1.5 shrink-0">
              {FEATURE_CAROUSEL_ITEMS.map((item, idx) => (
                <button
                  key={item.title}
                  type="button"
                  onClick={() => setSelectedIdx(idx)}
                  aria-label={`Select ${item.title}`}
                  className={`h-2 rounded-full transition-all cursor-pointer ${
                    idx === selectedIdx
                      ? 'w-6 bg-blue-600 dark:bg-sky-400'
                      : 'w-2 bg-slate-400/50 dark:bg-white/25 hover:bg-blue-400'
                  }`}
                />
              ))}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};
