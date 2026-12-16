import React from 'react';
import { motion } from 'motion/react';
import { Cookie, ShieldCheck, Terminal } from 'lucide-react';
import { LogoSlot } from '../brand/LogoSlot';
import type { RoutePath } from '../../lib/types';

interface AnimatedFooterProps {
  onNavigate: (route: RoutePath, hash?: string) => void;
}

export const AnimatedFooter: React.FC<AnimatedFooterProps> = ({ onNavigate }) => {
  const columns = [
    {
      title: 'Platform',
      links: [
        { label: 'Overview', route: '/' as RoutePath, hash: '#top' },
        { label: 'Feature Carousel', route: '/' as RoutePath, hash: '#features' },
        { label: 'Security Playground', route: '/' as RoutePath, hash: '#playground' },
        { label: 'AI Assistant', route: '/assistant' as RoutePath },
        { label: 'Cyber Intelligence News', route: '/news' as RoutePath },
      ],
    },
    {
      title: 'Developers',
      links: [
        { label: 'Architecture Layers', route: '/' as RoutePath, hash: '#how-it-works' },
        { label: 'API Integration', route: '/' as RoutePath, hash: '#developers' },
        { label: 'Live Console', route: '/dashboard' as RoutePath },
      ],
    },
    {
      title: 'Plans & Access',
      links: [
        { label: 'Continue to Payments', route: '/payments' as RoutePath },
        { label: 'Contact Security', route: '/' as RoutePath, hash: '#contact' },
        { label: 'FAQ', route: '/' as RoutePath, hash: '#faq' },
        { label: 'Sign In', route: '/login' as RoutePath },
      ],
    },
  ];

  return (
    <footer className="relative mt-24 pt-1 pb-12">
      <div className="h-px w-full fc-gradient-hairline" aria-hidden="true" />

      <div className="mx-auto max-w-7xl px-6 pt-14">
        <motion.div
          initial={{ opacity: 0, y: 16 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 0.15 }}
          transition={{ duration: 0.5, ease: [0.16, 1, 0.3, 1] }}
          className="grid grid-cols-1 gap-10 lg:grid-cols-12"
        >
          <div className="lg:col-span-5 space-y-4">
            <div className="inline-flex items-center gap-3">
              <LogoSlot size={34} />
              <a
                href="#top"
                onClick={(e) => {
                  e.preventDefault();
                  onNavigate('/', '#top');
                }}
                className="font-display text-lg font-bold tracking-tight text-slate-900 dark:text-white"
              >
                FRENCH CAT
              </a>
            </div>
            <p className="text-sm font-medium text-blue-600 dark:text-sky-300">
              Detect. Test. Protect. Monitor.
            </p>
            <p className="max-w-sm text-sm leading-relaxed text-slate-600 dark:text-slate-300">
              Glassmorphic AI security firewall engineered to inspect prompts, enforce adaptive policies, and safeguard autonomous LLM tools.
            </p>
          </div>

          <div className="lg:col-span-7 grid grid-cols-2 sm:grid-cols-3 gap-8">
            {columns.map((col, idx) => (
              <motion.div
                key={col.title}
                initial={{ opacity: 0, y: 12 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, amount: 0.15 }}
                transition={{ delay: 0.05 * idx, duration: 0.42 }}
                className="space-y-3"
              >
                <h3 className="text-xs font-semibold tracking-wider uppercase text-slate-900 dark:text-slate-100">
                  {col.title}
                </h3>
                <ul className="space-y-2.5">
                  {col.links.map((link) => (
                    <li key={link.label}>
                      <a
                        href={link.hash ?? link.route}
                        onClick={(e) => {
                          e.preventDefault();
                          onNavigate(link.route, link.hash);
                        }}
                        className="text-sm text-slate-600 dark:text-slate-300 hover:text-blue-600 dark:hover:text-sky-300 transition-colors duration-150 inline-block"
                      >
                        {link.label}
                      </a>
                    </li>
                  ))}
                </ul>
              </motion.div>
            ))}
          </div>
        </motion.div>

        <div className="mt-12 pt-7 border-t border-slate-300/60 dark:border-white/10 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 text-xs text-slate-600 dark:text-slate-400">
          <div className="flex flex-wrap items-center gap-3">
            <span>© 2026 FRENCH CAT</span>
            <span aria-hidden="true">·</span>
            <span className="text-slate-900 dark:text-slate-200 font-medium">Made by Souhardya</span>
          </div>

          <div className="flex flex-wrap items-center gap-4">
            <button
              type="button"
              onClick={() => window.dispatchEvent(new CustomEvent('fc-open-cookie-banner'))}
              className="inline-flex items-center gap-1.5 text-slate-600 dark:text-slate-300 hover:text-blue-600 dark:hover:text-sky-300 transition-colors cursor-pointer"
            >
              <Cookie className="h-3.5 w-3.5" />
              <span>Cookie Preferences</span>
            </button>
            <a
              href="#playground"
              onClick={(e) => {
                e.preventDefault();
                onNavigate('/', '#playground');
              }}
              className="inline-flex items-center gap-1.5 text-slate-600 dark:text-slate-300 hover:text-blue-600 dark:hover:text-sky-300 transition-colors"
            >
              <Terminal className="h-3.5 w-3.5" />
              <span>Playground</span>
            </a>
            <a
              href="#how-it-works"
              onClick={(e) => {
                e.preventDefault();
                onNavigate('/', '#how-it-works');
              }}
              className="inline-flex items-center gap-1.5 text-slate-600 dark:text-slate-300 hover:text-blue-600 dark:hover:text-sky-300 transition-colors"
            >
              <ShieldCheck className="h-3.5 w-3.5" />
              <span>6-Layer Defense</span>
            </a>
          </div>
        </div>
      </div>
    </footer>
  );
};
