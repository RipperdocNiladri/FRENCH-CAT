import React, { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { Menu, X, ArrowRight, Sun, Moon } from 'lucide-react';
import { LogoSlot } from '../brand/LogoSlot';
import { useTheme } from '../brand/ThemeContext';
import { AnimatedButton } from '../buttons/AnimatedButton';
import type { AuthUser, RoutePath } from '../../lib/types';

interface AnimatedHeaderProps {
  currentRoute: RoutePath;
  activeSection?: string;
  user: AuthUser | null;
  onNavigate: (route: RoutePath, hash?: string) => void;
}

const NAV_ITEMS: Array<{
  id: string;
  label: string;
  route: RoutePath;
  hash?: string;
}> = [
  { id: 'home', label: 'Home', route: '/', hash: '#top' },
  { id: 'features', label: 'Features', route: '/', hash: '#features' },
  { id: 'playground', label: 'Playground', route: '/', hash: '#playground' },
  { id: 'pricing', label: 'Buy Plus', route: '/', hash: '#pricing' },
  { id: 'news', label: 'NEWS', route: '/news' },
  { id: 'assistant', label: 'Assistant', route: '/assistant' },
];

export const AnimatedHeader: React.FC<AnimatedHeaderProps> = ({
  currentRoute,
  activeSection = 'home',
  user,
  onNavigate,
}) => {
  const [scrolled, setScrolled] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const { isDark, toggleTheme } = useTheme();

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 24);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  const activeNavId =
    currentRoute === '/assistant'
      ? 'assistant'
      : currentRoute === '/news'
        ? 'news'
      : currentRoute === '/'
        ? activeSection || 'home'
        : '';

  const handleLink = (item: (typeof NAV_ITEMS)[number]) => {
    setMobileOpen(false);
    onNavigate(item.route, item.hash);
  };

  return (
    <motion.header
      initial={{ y: -16, opacity: 0 }}
      animate={{ y: 0, opacity: 1 }}
      transition={{ duration: 0.42, ease: [0.16, 1, 0.3, 1] }}
      className="sticky top-0 z-50 w-full px-4 sm:px-6 pt-3 pb-2"
    >
      <div
        className={`mx-auto max-w-7xl flex items-center justify-between gap-4 rounded-2xl px-4 sm:px-5 py-2.5 transition-all duration-300 ${
          scrolled ? 'fc-glass-strong' : 'fc-glass'
        }`}
      >
        {/* Zone 1: Reserved Brand Logo Slot + Brand Wordmark */}
        <div className="flex items-center gap-2.5 whitespace-nowrap shrink-0">
          <LogoSlot size={30} />
          <a
            href="#top"
            onClick={(e) => {
              e.preventDefault();
              onNavigate('/', '#top');
            }}
            className="font-display text-sm sm:text-base font-bold tracking-tight text-slate-900 dark:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500/60 rounded-lg px-1"
          >
            FRENCH CAT
          </a>
        </div>

        {/* Zone 2: 5 concise single-line navigation links */}
        <nav
          aria-label="Primary navigation"
          className="hidden md:flex items-center gap-1 rounded-xl bg-slate-900/[0.04] dark:bg-white/[0.04] p-1 border border-slate-900/[0.06] dark:border-white/[0.08]"
        >
          {NAV_ITEMS.map((item) => {
            const isActive = activeNavId === item.id;
            return (
              <a
                key={item.id}
                href={item.hash ?? item.route}
                onClick={(e) => {
                  e.preventDefault();
                  handleLink(item);
                }}
                className={`relative px-3.5 py-1.5 text-xs font-medium rounded-lg whitespace-nowrap shrink-0 transition-colors duration-200 ${
                  isActive
                    ? 'text-slate-900 dark:text-white'
                    : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                {isActive && (
                  <motion.span
                    layoutId="fc-nav-pill"
                    transition={{ type: 'spring', stiffness: 420, damping: 34 }}
                    className="absolute inset-0 rounded-lg bg-white/90 dark:bg-white/12 border border-blue-500/25 dark:border-indigo-400/35 shadow-sm"
                  />
                )}
                <span className="relative z-10">{item.label}</span>
              </a>
            );
          })}
        </nav>

        {/* Zone 3: Theme Switcher + Single Primary CTA + Mobile Trigger */}
        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={toggleTheme}
            aria-label={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
            title={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
            className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-slate-300/60 dark:border-white/15 bg-white/70 dark:bg-white/5 text-slate-700 dark:text-slate-200 hover:border-blue-500/50 dark:hover:border-sky-400/50 transition-colors cursor-pointer shrink-0"
          >
            {isDark ? <Sun className="h-4 w-4 text-amber-300" /> : <Moon className="h-4 w-4 text-blue-600" />}
          </button>

          <div className="hidden md:block">
            {user ? (
              <AnimatedButton
                variant="primary"
                size="sm"
                magnetic
                rightIcon={<ArrowRight className="h-3.5 w-3.5" />}
                onClick={() => onNavigate('/dashboard')}
              >
                Dashboard
              </AnimatedButton>
            ) : (
              <AnimatedButton
                variant="primary"
                size="sm"
                magnetic
                rightIcon={<ArrowRight className="h-3.5 w-3.5" />}
                onClick={() => onNavigate('/login')}
              >
                Sign In
              </AnimatedButton>
            )}
          </div>

          <button
            type="button"
            aria-label={mobileOpen ? 'Close navigation menu' : 'Open navigation menu'}
            aria-expanded={mobileOpen}
            onClick={() => setMobileOpen((v) => !v)}
            className="md:hidden inline-flex h-9 w-9 items-center justify-center rounded-xl fc-glass text-slate-800 dark:text-white cursor-pointer"
          >
            {mobileOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
          </button>
        </div>
      </div>

      {/* Mobile Drawer */}
      <AnimatePresence>
        {mobileOpen && (
          <motion.div
            initial={{ opacity: 0, y: -12, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -10, scale: 0.98 }}
            transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
            className="md:hidden mx-auto mt-2 max-w-7xl rounded-2xl fc-glass-strong p-4"
          >
            <nav aria-label="Mobile navigation" className="flex flex-col gap-1">
              {NAV_ITEMS.map((item, idx) => (
                <motion.a
                  key={item.id}
                  href={item.hash ?? item.route}
                  initial={{ opacity: 0, x: -10 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ delay: idx * 0.04, duration: 0.2 }}
                  onClick={(e) => {
                    e.preventDefault();
                    handleLink(item);
                  }}
                  className={`flex items-center justify-between rounded-xl px-4 py-3 text-sm font-medium transition-colors ${
                    activeNavId === item.id
                      ? 'bg-blue-500/10 dark:bg-sky-400/15 text-blue-600 dark:text-sky-300'
                      : 'text-slate-700 dark:text-slate-200 hover:bg-slate-200/40 dark:hover:bg-white/5'
                  }`}
                >
                  <span>{item.label}</span>
                  <ArrowRight className="h-3.5 w-3.5 opacity-60" />
                </motion.a>
              ))}
            </nav>

            <div className="mt-3 pt-3 border-t border-slate-200/70 dark:border-white/10 flex flex-col gap-2">
              {user ? (
                <AnimatedButton
                  variant="primary"
                  fullWidth
                  onClick={() => {
                    setMobileOpen(false);
                    onNavigate('/dashboard');
                  }}
                >
                  Open Dashboard
                </AnimatedButton>
              ) : (
                <>
                  <AnimatedButton
                    variant="primary"
                    fullWidth
                    onClick={() => {
                      setMobileOpen(false);
                      onNavigate('/register');
                    }}
                  >
                    Create Account
                  </AnimatedButton>
                  <AnimatedButton
                    variant="secondary"
                    fullWidth
                    onClick={() => {
                      setMobileOpen(false);
                      onNavigate('/login');
                    }}
                  >
                    Sign In
                  </AnimatedButton>
                </>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.header>
  );
};
