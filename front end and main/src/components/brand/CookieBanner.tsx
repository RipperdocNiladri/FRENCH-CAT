import React, { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { Cookie, SlidersHorizontal, X } from 'lucide-react';
import { getCookieConsent, saveCookieConsent } from '../../lib/storage';

export const CookieBanner: React.FC = () => {
  const [open, setOpen] = useState<boolean>(() => !getCookieConsent()?.decided);
  const [showPrefs, setShowPrefs] = useState(false);
  const [preferences, setPreferences] = useState(true);
  const [telemetry, setTelemetry] = useState(true);

  useEffect(() => {
    const reopen = () => {
      const saved = getCookieConsent();
      if (saved) {
        setPreferences(saved.preferences);
        setTelemetry(saved.telemetry);
      }
      setOpen(true);
      setShowPrefs(true);
    };
    window.addEventListener('fc-open-cookie-banner', reopen);
    return () => window.removeEventListener('fc-open-cookie-banner', reopen);
  }, []);

  const acceptAll = () => {
    saveCookieConsent({ necessary: true, preferences: true, telemetry: true });
    setOpen(false);
  };

  const acceptEssential = () => {
    saveCookieConsent({ necessary: true, preferences: false, telemetry: false });
    setOpen(false);
  };

  const saveCustom = () => {
    saveCookieConsent({ necessary: true, preferences, telemetry });
    setOpen(false);
  };

  return (
    <AnimatePresence>
      {open && (
        <motion.aside
          role="dialog"
          aria-label="Cookie preferences"
          initial={{ opacity: 0, y: 24, scale: 0.97 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: 20, scale: 0.97 }}
          transition={{ duration: 0.3, ease: [0.16, 1, 0.3, 1] }}
          className="fixed bottom-4 right-4 left-4 sm:left-auto sm:w-[420px] z-[60] rounded-2xl fc-glass-strong p-4 sm:p-5 shadow-2xl"
        >
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <div className="h-8 w-8 rounded-xl bg-gradient-to-br from-blue-500/20 to-teal-400/20 border border-blue-500/25 dark:border-sky-400/30 flex items-center justify-center shrink-0">
                <Cookie className="h-4 w-4 text-blue-600 dark:text-sky-300" />
              </div>
              <div>
                <h3 className="font-display text-sm font-semibold text-slate-900 dark:text-white">
                  Cookie & Storage Notice
                </h3>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  Local-first privacy controls
                </p>
              </div>
            </div>
            <button
              type="button"
              aria-label="Dismiss cookie notice with essential storage"
              onClick={acceptEssential}
              className="h-7 w-7 rounded-lg inline-flex items-center justify-center text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white hover:bg-slate-200/50 dark:hover:bg-white/10 transition-colors cursor-pointer"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <p className="mt-2.5 text-xs leading-relaxed text-slate-600 dark:text-slate-300">
            FRENCH CAT uses essential browser storage for session security, Light/Dark theme state, and optional workspace telemetry.
          </p>

          <AnimatePresence initial={false}>
            {showPrefs && (
              <motion.div
                initial={{ opacity: 0, height: 0 }}
                animate={{ opacity: 1, height: 'auto' }}
                exit={{ opacity: 0, height: 0 }}
                className="overflow-hidden"
              >
                <div className="mt-3 space-y-2 border-t border-slate-200/70 dark:border-white/10 pt-3 text-xs">
                  <div className="flex items-center justify-between">
                    <span className="font-medium text-slate-800 dark:text-slate-200">
                      Essential Security Storage
                    </span>
                    <span className="text-[11px] font-medium text-teal-600 dark:text-teal-300">
                      Always Active
                    </span>
                  </div>
                  <label className="flex items-center justify-between cursor-pointer">
                    <span className="text-slate-700 dark:text-slate-300">
                      Theme & Logo Preferences
                    </span>
                    <input
                      type="checkbox"
                      checked={preferences}
                      onChange={(e) => setPreferences(e.target.checked)}
                      className="h-4 w-4 accent-blue-600 dark:accent-sky-400 cursor-pointer"
                    />
                  </label>
                  <label className="flex items-center justify-between cursor-pointer">
                    <span className="text-slate-700 dark:text-slate-300">
                      Anonymous Scan Telemetry
                    </span>
                    <input
                      type="checkbox"
                      checked={telemetry}
                      onChange={(e) => setTelemetry(e.target.checked)}
                      className="h-4 w-4 accent-blue-600 dark:accent-sky-400 cursor-pointer"
                    />
                  </label>
                </div>
              </motion.div>
            )}
          </AnimatePresence>

          <div className="mt-3.5 flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={acceptAll}
              className="flex-1 rounded-xl bg-gradient-to-r from-blue-600 to-teal-500 px-3.5 py-2 text-xs font-semibold text-white shadow-sm hover:opacity-95 transition-opacity whitespace-nowrap cursor-pointer"
            >
              Accept All
            </button>
            <button
              type="button"
              onClick={showPrefs ? saveCustom : acceptEssential}
              className="rounded-xl border border-slate-300/70 dark:border-white/15 bg-white/60 dark:bg-white/5 px-3 py-2 text-xs font-medium text-slate-800 dark:text-slate-200 hover:bg-white dark:hover:bg-white/10 transition-colors whitespace-nowrap cursor-pointer"
            >
              {showPrefs ? 'Save Choices' : 'Essential Only'}
            </button>
            <button
              type="button"
              aria-label="Toggle granular cookie settings"
              onClick={() => setShowPrefs((v) => !v)}
              className="inline-flex items-center gap-1 rounded-xl px-2.5 py-2 text-xs font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-200/50 dark:hover:bg-white/10 transition-colors cursor-pointer"
            >
              <SlidersHorizontal className="h-3.5 w-3.5" />
            </button>
          </div>
        </motion.aside>
      )}
    </AnimatePresence>
  );
};
