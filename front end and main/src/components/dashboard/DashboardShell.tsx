import React, { useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  LayoutDashboard,
  FolderKanban,
  ScanLine,
  Swords,
  Radar,
  SlidersHorizontal,
  ScrollText,
  BarChart3,
  KeyRound,
  BookOpen,
  Settings,
  Mic,
  LogOut,
  Menu,
  X,
  ChevronLeft,
  ChevronRight,
  Sun,
  Moon,
} from 'lucide-react';
import { LogoSlot } from '../brand/LogoSlot';
import { useTheme } from '../brand/ThemeContext';
import type {
  AuthUser,
  DashboardTab,
  ProjectItem,
  RoutePath,
  TelemetryLogEntry,
} from '../../lib/types';

interface DashboardShellProps {
  user: AuthUser;
  activeTab: DashboardTab;
  onSelectTab: (tab: DashboardTab) => void;
  projects: ProjectItem[];
  selectedProjectId: string;
  onSelectProject: (id: string) => void;
  environment: 'production' | 'staging' | 'development';
  onSelectEnvironment: (env: 'production' | 'staging' | 'development') => void;
  logs: TelemetryLogEntry[];
  onNavigate: (route: RoutePath) => void;
  onLogout: () => void;
  children: React.ReactNode;
}

const SIDEBAR_ITEMS: Array<{
  id: DashboardTab;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  { id: 'overview', label: 'Overview', icon: LayoutDashboard },
  { id: 'projects', label: 'Projects', icon: FolderKanban },
  { id: 'scanner', label: 'Live Scanner', icon: ScanLine },
  { id: 'simulator', label: 'Attack Simulator', icon: Swords },
  { id: 'threats', label: 'Threat Intelligence', icon: Radar },
  { id: 'policies', label: 'Firewall Policies', icon: SlidersHorizontal },
  { id: 'logs', label: 'Logs & Audit', icon: ScrollText },
  { id: 'analytics', label: 'Analytics', icon: BarChart3 },
  { id: 'api-keys', label: 'API Keys', icon: KeyRound },
  { id: 'docs', label: 'Documentation', icon: BookOpen },
  { id: 'settings', label: 'Profile Settings', icon: Settings },
];

export const DashboardShell: React.FC<DashboardShellProps> = ({
  user,
  activeTab,
  onSelectTab,
  projects,
  selectedProjectId,
  onSelectProject,
  environment,
  onSelectEnvironment,
  logs,
  onNavigate,
  onLogout,
  children,
}) => {
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const { isDark, toggleTheme } = useTheme();

  const currentTabMeta =
    SIDEBAR_ITEMS.find((i) => i.id === activeTab) ?? SIDEBAR_ITEMS[0];

  const renderNavLinks = (isMobile = false) => (
    <div className="space-y-1">
      {SIDEBAR_ITEMS.map((item) => {
        const Icon = item.icon;
        const active = item.id === activeTab;
        return (
          <button
            key={item.id}
            type="button"
            onClick={() => {
              onSelectTab(item.id);
              if (isMobile) setMobileOpen(false);
            }}
            className={`relative w-full flex items-center gap-3 rounded-xl px-3 py-2.5 text-xs font-medium transition-colors cursor-pointer ${
              active
                ? 'text-slate-900 dark:text-white'
                : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white hover:bg-slate-200/50 dark:hover:bg-white/5'
            }`}
          >
            {active && (
              <motion.span
                layoutId={isMobile ? 'fc-dash-mobile-pill' : 'fc-dash-pill'}
                transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                className="absolute inset-0 rounded-xl bg-blue-500/12 dark:bg-indigo-500/18 border border-blue-500/30 dark:border-indigo-400/40"
              />
            )}
            <Icon
              className={`relative z-10 h-4 w-4 shrink-0 ${
                active ? 'text-blue-600 dark:text-indigo-300' : ''
              }`}
            />
            {(!collapsed || isMobile) && (
              <span className="relative z-10 truncate">{item.label}</span>
            )}
          </button>
        );
      })}
    </div>
  );

  return (
    <div className="min-h-screen flex overflow-x-clip">
      {/* Desktop Sidebar */}
      <aside
        className={`hidden lg:flex flex-col shrink-0 border-r border-slate-300/60 dark:border-white/10 fc-glass-strong transition-all duration-300 ${
          collapsed ? 'w-[76px]' : 'w-64'
        }`}
      >
        <div className="flex items-center justify-between gap-2 px-4 py-4 border-b border-slate-300/60 dark:border-white/10">
          <div className="flex items-center gap-2.5 min-w-0">
            <LogoSlot size={30} />
            {!collapsed && (
              <a
                href="#top"
                onClick={(e) => {
                  e.preventDefault();
                  onNavigate('/');
                }}
                className="font-display text-sm font-bold tracking-tight text-slate-900 dark:text-white truncate"
              >
                FRENCH CAT
              </a>
            )}
          </div>
          <button
            type="button"
            aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            onClick={() => setCollapsed((v) => !v)}
            className="h-7 w-7 rounded-lg inline-flex items-center justify-center text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-200/60 dark:hover:bg-white/10 cursor-pointer shrink-0"
          >
            {collapsed ? <ChevronRight className="h-4 w-4" /> : <ChevronLeft className="h-4 w-4" />}
          </button>
        </div>

        <nav aria-label="Dashboard sections" className="flex-1 overflow-y-auto px-3 py-4">
          {renderNavLinks(false)}
        </nav>

        <div className="p-3 border-t border-slate-300/60 dark:border-white/10 space-y-2">
          <button
            type="button"
            onClick={() => onNavigate('/assistant')}
            className="w-full flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-blue-600/15 to-teal-500/15 border border-blue-500/30 dark:border-sky-400/30 px-3 py-2 text-xs font-semibold text-blue-700 dark:text-sky-200 hover:brightness-105 cursor-pointer"
          >
            <Mic className="h-3.5 w-3.5 shrink-0" />
            {!collapsed && <span>AI Assistant</span>}
          </button>

          <button
            type="button"
            onClick={onLogout}
            className="w-full flex items-center justify-center gap-2 rounded-xl px-3 py-2 text-xs font-medium text-slate-600 dark:text-slate-300 hover:bg-rose-500/10 hover:text-rose-600 dark:hover:text-rose-300 transition-colors cursor-pointer"
          >
            <LogOut className="h-3.5 w-3.5 shrink-0" />
            {!collapsed && <span>Sign Out</span>}
          </button>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0">
        <header className="sticky top-0 z-30 border-b border-slate-300/60 dark:border-white/10 fc-glass-strong px-4 sm:px-6 py-3 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              aria-label="Open dashboard menu"
              onClick={() => setMobileOpen(true)}
              className="lg:hidden h-9 w-9 rounded-xl fc-glass inline-flex items-center justify-center text-slate-700 dark:text-slate-200 cursor-pointer shrink-0"
            >
              <Menu className="h-4 w-4" />
            </button>
            <div className="min-w-0">
              <h1 className="font-display text-base sm:text-lg font-bold text-slate-900 dark:text-white truncate">
                {currentTabMeta.label}
              </h1>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                {user.organization} · {logs.length} scan event{logs.length === 1 ? '' : 's'}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {projects.length > 0 && (
              <select
                aria-label="Active project filter"
                value={selectedProjectId}
                onChange={(e) => onSelectProject(e.target.value)}
                className="hidden sm:block rounded-xl border border-slate-300/70 dark:border-white/15 bg-white/75 dark:bg-slate-900/75 px-3 py-1.5 text-xs text-slate-800 dark:text-slate-200"
              >
                {projects.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
              </select>
            )}

            <select
              aria-label="Target environment"
              value={environment}
              onChange={(e) =>
                onSelectEnvironment(e.target.value as 'production' | 'staging' | 'development')
              }
              className="hidden md:block rounded-xl border border-slate-300/70 dark:border-white/15 bg-white/75 dark:bg-slate-900/75 px-3 py-1.5 text-xs text-slate-800 dark:text-slate-200"
            >
              <option value="production">Production</option>
              <option value="staging">Staging</option>
              <option value="development">Development</option>
            </select>

            <button
              type="button"
              onClick={toggleTheme}
              aria-label={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
              className="h-9 w-9 rounded-xl border border-slate-300/70 dark:border-white/15 bg-white/70 dark:bg-white/5 inline-flex items-center justify-center text-slate-700 dark:text-slate-200 cursor-pointer"
            >
              {isDark ? <Sun className="h-4 w-4 text-amber-300" /> : <Moon className="h-4 w-4 text-blue-600" />}
            </button>

            <button
              type="button"
              onClick={() => onSelectTab('settings')}
              className="inline-flex items-center gap-2 rounded-xl border border-slate-300/70 dark:border-white/15 bg-white/70 dark:bg-white/5 px-2.5 py-1.5 text-xs font-medium text-slate-800 dark:text-slate-100 cursor-pointer"
            >
              <span className="h-6 w-6 rounded-lg bg-gradient-to-br from-blue-600 to-teal-500 text-white font-bold flex items-center justify-center text-[11px]">
                {user.name.slice(0, 1).toUpperCase()}
              </span>
              <span className="hidden sm:inline max-w-[100px] truncate">{user.name}</span>
            </button>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 max-w-7xl w-full mx-auto min-w-0">
          {children}
        </main>
      </div>

      {/* Mobile Drawer */}
      <AnimatePresence>
        {mobileOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 lg:hidden bg-slate-950/50 backdrop-blur-sm flex"
          >
            <motion.div
              initial={{ x: -260 }}
              animate={{ x: 0 }}
              exit={{ x: -260 }}
              transition={{ type: 'spring', stiffness: 360, damping: 32 }}
              className="w-72 h-full fc-glass-strong p-4 flex flex-col justify-between"
            >
              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2.5">
                    <LogoSlot size={28} />
                    <span className="font-display text-sm font-bold text-slate-900 dark:text-white">
                      FRENCH CAT
                    </span>
                  </div>
                  <button
                    type="button"
                    aria-label="Close dashboard menu"
                    onClick={() => setMobileOpen(false)}
                    className="h-8 w-8 rounded-lg inline-flex items-center justify-center text-slate-600 dark:text-slate-300 cursor-pointer"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>
                {renderNavLinks(true)}
              </div>

              <div className="pt-3 border-t border-slate-300/60 dark:border-white/10 space-y-2">
                <button
                  type="button"
                  onClick={() => {
                    setMobileOpen(false);
                    onNavigate('/assistant');
                  }}
                  className="w-full rounded-xl bg-gradient-to-r from-blue-600 to-teal-500 py-2.5 text-xs font-semibold text-white cursor-pointer"
                >
                  Open AI Assistant
                </button>
                <button
                  type="button"
                  onClick={onLogout}
                  className="w-full rounded-xl py-2 text-xs font-medium text-rose-600 dark:text-rose-300 cursor-pointer"
                >
                  Sign Out
                </button>
              </div>
            </motion.div>
            <div className="flex-1" onClick={() => setMobileOpen(false)} />
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};
