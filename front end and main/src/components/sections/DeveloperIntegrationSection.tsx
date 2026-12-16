import React, { useState } from 'react';
import { motion } from 'motion/react';
import { Check, Copy, Code2 } from 'lucide-react';
import { CODE_EXAMPLES } from '../../lib/demoData';

type LangKey = keyof typeof CODE_EXAMPLES;

export const DeveloperIntegrationSection: React.FC = () => {
  const [lang, setLang] = useState<LangKey>('javascript');
  const [copied, setCopied] = useState(false);

  const active = CODE_EXAMPLES[lang];

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(active.code);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // Clipboard blocked in restricted contexts
    }
  };

  return (
    <section id="developers" className="py-20 sm:py-24 px-4 sm:px-6 overflow-x-clip">
      <div className="mx-auto max-w-7xl grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
        <motion.div
          initial={{ opacity: 0, y: 16 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 0.2 }}
          className="lg:col-span-5 space-y-4"
        >
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-blue-600 dark:text-sky-300">
            API-First Middleware
          </p>
          <h2 className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-slate-900 dark:text-white">
            One endpoint ahead of any LLM
          </h2>
          <p className="text-sm sm:text-base leading-relaxed text-slate-600 dark:text-slate-300">
            Generate your project API key inside your Dashboard and route untrusted prompts through FRENCH CAT before invoking Gemini, OpenAI, Anthropic, or custom weights.
          </p>

          <div className="flex flex-wrap gap-2 pt-2">
            {(Object.keys(CODE_EXAMPLES) as LangKey[]).map((key) => (
              <button
                key={key}
                type="button"
                onClick={() => setLang(key)}
                className={`rounded-xl px-4 py-2 text-xs font-semibold transition-all cursor-pointer border ${
                  lang === key
                    ? 'bg-gradient-to-r from-blue-600 to-teal-500 text-white border-transparent shadow-sm'
                    : 'fc-glass text-slate-700 dark:text-slate-200 border-slate-300/60 dark:border-white/15 hover:border-blue-500/40'
                }`}
              >
                {CODE_EXAMPLES[key].label}
              </button>
            ))}
          </div>
        </motion.div>

        <div className="lg:col-span-7 min-w-0">
          <div className="fc-glass-strong rounded-3xl overflow-hidden border border-slate-300/60 dark:border-white/15">
            <div className="flex items-center justify-between gap-3 px-5 py-3.5 border-b border-slate-300/60 dark:border-white/10 bg-white/50 dark:bg-slate-950/50">
              <div className="flex items-center gap-2 text-xs font-mono text-slate-700 dark:text-slate-300 truncate">
                <Code2 className="h-4 w-4 text-blue-600 dark:text-sky-300 shrink-0" />
                <span className="truncate">{active.filename}</span>
              </div>
              <button
                type="button"
                onClick={handleCopy}
                aria-label="Copy code snippet"
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300/60 dark:border-white/15 bg-white/70 dark:bg-white/5 px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 hover:border-blue-500/50 cursor-pointer shrink-0"
              >
                {copied ? <Check className="h-3.5 w-3.5 text-emerald-500" /> : <Copy className="h-3.5 w-3.5" />}
                <span>{copied ? 'Copied' : 'Copy'}</span>
              </button>
            </div>

            <pre className="p-5 text-xs sm:text-sm font-mono leading-relaxed text-slate-800 dark:text-sky-100 overflow-x-auto bg-white/40 dark:bg-slate-950/65">
              <code>{active.code}</code>
            </pre>
          </div>
        </div>
      </div>
    </section>
  );
};
