import React, { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  KeyRound,
  Plus,
  RotateCw,
  Trash2,
  X,
  UserCheck,
  Sun,
  Moon,
  Crown,
} from 'lucide-react';
import KeyReveal from '../reactbits/KeyReveal';
import SlideCommit from '../reactbits/SlideCommit';
import { LogoSlot } from '../brand/LogoSlot';
import { useTheme } from '../brand/ThemeContext';
import { AnimatedButton } from '../buttons/AnimatedButton';
import type { ApiKeyRecord, AuthUser, CreditUsageState, ProjectItem, RoutePath } from '../../lib/types';

interface ApiKeyCreateInput {
  name: string;
  projectId: string;
  environment: ApiKeyRecord['environment'];
  permissions: ApiKeyRecord['permissions'];
  expiryDays: number;
}

interface ApiKeysViewProps {
  apiKeys: ApiKeyRecord[];
  projects: ProjectItem[];
  onCreateKey: (input: ApiKeyCreateInput) => Promise<{ record: ApiKeyRecord; secret: string }>;
  onRotateKey: (id: string) => Promise<string>;
  onRevokeKey: (id: string) => Promise<void>;
}

export const ApiKeysView: React.FC<ApiKeysViewProps> = ({
  apiKeys,
  projects,
  onCreateKey,
  onRotateKey,
  onRevokeKey,
}) => {
  const { isDark } = useTheme();
  const [modalOpen, setModalOpen] = useState(false);
  const [name, setName] = useState('');
  const [projectId, setProjectId] = useState(projects[0]?.id ?? 'default_workspace');
  const [env, setEnv] = useState<'production' | 'staging' | 'development'>('production');
  const [permissions, setPermissions] = useState<ApiKeyRecord['permissions']>([
    'scan',
    'output_guard',
  ]);
  const [expiryDays, setExpiryDays] = useState('180');
  const [creating, setCreating] = useState(false);
  const [revealedSecret, setRevealedSecret] = useState<string | null>(null);
  const [keyError, setKeyError] = useState('');

  useEffect(() => {
    if (!projects.some((project) => project.id === projectId)) {
      setProjectId(projects[0]?.id ?? '');
    }
  }, [projects, projectId]);

  const togglePerm = (perm: ApiKeyRecord['permissions'][number]) => {
    setPermissions((prev) =>
      prev.includes(perm) ? prev.filter((p) => p !== perm) : [...prev, perm]
    );
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || permissions.length === 0 || !projectId) return;

    setCreating(true);
    setKeyError('');
    try {
      const { secret } = await onCreateKey({
        name: name.trim(),
        projectId,
        environment: env,
        permissions,
        expiryDays: Number(expiryDays),
      });
      setRevealedSecret(secret);
      setName('');
    } catch (error) {
      setKeyError(error instanceof Error ? error.message : 'The API key could not be created.');
    } finally {
      setCreating(false);
    }
  };

  const closeModal = () => {
    setModalOpen(false);
    setRevealedSecret(null);
    setKeyError('');
    setName('');
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-base font-semibold text-slate-900 dark:text-white">
            API Credentials
          </h2>
          <p className="text-xs text-slate-600 dark:text-slate-300">
            Zero preloaded demo keys. Create your own scoped project credentials and reveal them securely on creation.
          </p>
        </div>

        <AnimatedButton
          variant="primary"
          size="md"
          magnetic
          leftIcon={<Plus className="h-4 w-4" />}
          onClick={() => setModalOpen(true)}
          disabled={projects.length === 0}
        >
          Create API Key
        </AnimatedButton>
      </div>

      {apiKeys.length === 0 ? (
        <div className="rounded-3xl fc-glass-strong p-10 text-center space-y-3">
          <KeyRound className="h-8 w-8 text-blue-600 dark:text-sky-300 mx-auto" />
          <h3 className="font-display text-base font-bold text-slate-900 dark:text-white">
            No API keys created yet
          </h3>
          <p className="text-xs text-slate-600 dark:text-slate-300 max-w-md mx-auto">
            Create a project first, then issue a backend-generated key scoped to that project.
          </p>
          <AnimatedButton variant="primary" size="sm" disabled={projects.length === 0} onClick={() => setModalOpen(true)}>
            Create First API Key
          </AnimatedButton>
        </div>
      ) : (
        <div className="rounded-3xl fc-glass-strong overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-300/60 dark:border-white/10 text-slate-500 dark:text-slate-400 bg-white/40 dark:bg-white/[0.02]">
                  <th className="py-3 px-4 font-medium">Key Name</th>
                  <th className="py-3 px-4 font-medium">Project</th>
                  <th className="py-3 px-4 font-medium">Masked Secret</th>
                  <th className="py-3 px-4 font-medium">Permissions</th>
                  <th className="py-3 px-4 font-medium">Status</th>
                  <th className="py-3 px-4 font-medium text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200/70 dark:divide-white/10 tabular-nums">
                {apiKeys.map((key) => (
                  <tr key={key.id} className="hover:bg-white/40 dark:hover:bg-white/[0.03]">
                    <td className="py-3.5 px-4 font-medium text-slate-900 dark:text-white">
                      <div>{key.name}</div>
                      <div className="text-[11px] font-mono text-slate-500 dark:text-slate-400">
                        {key.environment}
                      </div>
                    </td>
                    <td className="py-3.5 px-4 text-slate-700 dark:text-slate-300">
                      {key.projectName}
                    </td>
                    <td className="py-3.5 px-4 font-mono text-blue-600 dark:text-sky-300">
                      {key.maskedKey}
                    </td>
                    <td className="py-3.5 px-4 font-mono text-slate-600 dark:text-slate-400">
                      {key.permissions.join(', ')}
                    </td>
                    <td className="py-3.5 px-4 font-mono">
                      <span
                        className={
                          key.status === 'active'
                            ? 'text-emerald-600 dark:text-emerald-300'
                            : 'text-rose-600 dark:text-rose-300'
                        }
                      >
                        {key.status.toUpperCase()}
                      </span>
                    </td>
                    <td className="py-3.5 px-4 text-right">
                      <div className="inline-flex items-center gap-1.5">
                        {key.status === 'active' && (
                          <button
                            type="button"
                            onClick={async () => {
                              setKeyError('');
                              try {
                                setRevealedSecret(await onRotateKey(key.id));
                                setModalOpen(true);
                              } catch (error) {
                                setKeyError(error instanceof Error ? error.message : 'The API key could not be rotated.');
                              }
                            }}
                            aria-label={`Rotate ${key.name}`}
                            className="h-8 w-8 rounded-lg border border-slate-300/60 dark:border-white/15 inline-flex items-center justify-center text-slate-600 dark:text-slate-300 hover:text-blue-600 cursor-pointer"
                          >
                            <RotateCw className="h-3.5 w-3.5" />
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={async () => {
                            setKeyError('');
                            try {
                              await onRevokeKey(key.id);
                            } catch (error) {
                              setKeyError(error instanceof Error ? error.message : 'The API key could not be revoked.');
                            }
                          }}
                          aria-label={`Revoke ${key.name}`}
                          className="h-8 w-8 rounded-lg border border-slate-300/60 dark:border-white/15 inline-flex items-center justify-center text-slate-600 dark:text-slate-300 hover:text-rose-600 cursor-pointer"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Create Key Modal with React Bits KeyReveal */}
      {keyError && (
        <p role="alert" className="text-xs text-rose-600 dark:text-rose-300">{keyError}</p>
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
              className="w-full max-w-md fc-glass-strong rounded-3xl p-6 space-y-5"
            >
              <div className="flex items-center justify-between">
                <h3 className="font-display text-lg font-bold text-slate-900 dark:text-white">
                  {revealedSecret ? 'Secret Issued Once' : 'Create Scoped API Key'}
                </h3>
                <button
                  type="button"
                  aria-label="Close API key modal"
                  onClick={closeModal}
                  className="h-8 w-8 rounded-lg inline-flex items-center justify-center text-slate-500 hover:text-slate-900 dark:hover:text-white cursor-pointer"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              {revealedSecret ? (
                <div className="space-y-4">
                  <p className="text-xs text-slate-600 dark:text-slate-300">
                    Hold or toggle below to inspect and copy your secret. Once closed, only the masked suffix remains in your key table.
                  </p>
                  <div className="flex justify-center overflow-x-auto">
                    <KeyReveal
                      value={revealedSecret}
                      label="Secret API Key"
                      mode="toggle"
                      prefix={8}
                      suffix={4}
                      copyable
                      width={340}
                      background={isDark ? '#111224' : '#f8fafc'}
                      color={isDark ? '#f8fafc' : '#0f172a'}
                      accent={isDark ? '#818cf8' : '#2563eb'}
                    />
                  </div>
                  <AnimatedButton variant="primary" fullWidth onClick={closeModal}>
                    Done
                  </AnimatedButton>
                </div>
              ) : (
                <form onSubmit={handleSubmit} className="space-y-4">
                  <div>
                    <label htmlFor="key-name-input" className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                      Key Label
                    </label>
                    <input
                      id="key-name-input"
                      type="text"
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      placeholder="Production LLM Gateway"
                      className="w-full rounded-xl border border-slate-300/75 dark:border-white/15 bg-white/80 dark:bg-slate-950/60 px-3.5 py-2.5 text-sm text-slate-900 dark:text-white"
                      required
                    />
                  </div>

                  <div>
                    <label htmlFor="key-project-select" className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                      Project
                    </label>
                    <select
                      id="key-project-select"
                      value={projectId}
                      onChange={(e) => setProjectId(e.target.value)}
                      required
                      className="w-full rounded-xl border border-slate-300/75 dark:border-white/15 bg-white/80 dark:bg-slate-950/60 px-3 py-2.5 text-sm text-slate-900 dark:text-white"
                    >
                      {projects.map((project) => (
                        <option key={project.id} value={project.id}>{project.name}</option>
                      ))}
                    </select>
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label htmlFor="key-env-select" className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                        Environment
                      </label>
                      <select
                        id="key-env-select"
                        value={env}
                        onChange={(e) =>
                          setEnv(e.target.value as 'production' | 'staging' | 'development')
                        }
                        className="w-full rounded-xl border border-slate-300/75 dark:border-white/15 bg-white/80 dark:bg-slate-950/60 px-3 py-2 text-xs text-slate-900 dark:text-white"
                      >
                        <option value="production">Production</option>
                        <option value="staging">Staging</option>
                        <option value="development">Development</option>
                      </select>
                    </div>
                    <div>
                      <label htmlFor="key-exp-select" className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                        Expiration
                      </label>
                      <select
                        id="key-exp-select"
                        value={expiryDays}
                        onChange={(e) => setExpiryDays(e.target.value)}
                        className="w-full rounded-xl border border-slate-300/75 dark:border-white/15 bg-white/80 dark:bg-slate-950/60 px-3 py-2 text-xs text-slate-900 dark:text-white"
                      >
                        <option value="90">90 days</option>
                        <option value="180">180 days</option>
                        <option value="365">365 days</option>
                      </select>
                    </div>
                  </div>

                  <div>
                    <span className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                      Permissions
                    </span>
                    <div className="grid grid-cols-2 gap-2 text-xs">
                      {(['scan', 'chat', 'output_guard', 'admin'] as const).map((perm) => (
                        <label
                          key={perm}
                          className="flex items-center gap-2 rounded-xl border border-slate-300/60 dark:border-white/15 px-3 py-2 cursor-pointer text-slate-700 dark:text-slate-200"
                        >
                          <input
                            type="checkbox"
                            checked={permissions.includes(perm)}
                            onChange={() => togglePerm(perm)}
                            className="accent-blue-600"
                          />
                          <span className="font-mono">{perm}</span>
                        </label>
                      ))}
                    </div>
                  </div>

                  <AnimatedButton
                    type="submit"
                    variant="primary"
                    fullWidth
                    status={creating ? 'loading' : 'idle'}
                  >
                    Generate Secret Key
                  </AnimatedButton>
                </form>
              )}
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};

interface SettingsViewProps {
  user: AuthUser;
  usage: CreditUsageState;
  plan: 'free' | 'plus';
  onUpdateProfile: (updates: Partial<Pick<AuthUser, 'name' | 'organization' | 'role' | 'avatarNote'>>) => void;
  onResetWorkspace?: () => Promise<void>;
  onNavigate?: (route: RoutePath, hash?: string) => void;
}

export const SettingsView: React.FC<SettingsViewProps> = ({
  user,
  usage,
  plan,
  onUpdateProfile,
  onResetWorkspace,
  onNavigate,
}) => {
  const { isDark, setTheme } = useTheme();
  const [name, setName] = useState(user.name);
  const [organization, setOrganization] = useState(user.organization);
  const [role, setRole] = useState(user.role);
  const [savedNotice, setSavedNotice] = useState(false);
  const [settingsError, setSettingsError] = useState('');

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSettingsError('');
    try {
      await onUpdateProfile({
        name: name.trim() || user.name,
        organization: organization.trim() || user.organization,
        role: role.trim() || user.role,
      });
      setSavedNotice(true);
      setTimeout(() => setSavedNotice(false), 2000);
    } catch (error) {
      setSettingsError(error instanceof Error ? error.message : 'Profile update failed.');
    }
  };

  return (
    <div className="space-y-6 max-w-4xl">
      {/* Profile Card */}
      <form onSubmit={handleSave} className="fc-glass-strong rounded-3xl p-6 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-300/60 dark:border-white/10 pb-4">
          <div className="flex items-center gap-3">
            <div className="h-10 w-10 rounded-xl bg-gradient-to-br from-indigo-600/20 to-teal-500/20 border border-indigo-500/30 flex items-center justify-center text-blue-600 dark:text-indigo-300">
              <UserCheck className="h-5 w-5" />
            </div>
            <div>
              <h2 className="font-display text-base font-bold text-slate-900 dark:text-white">
                Profile Settings
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {user.email}
              </p>
            </div>
          </div>

          <div className="inline-flex items-center gap-1.5 text-xs font-mono px-3 py-1.5 rounded-xl bg-indigo-500/12 text-blue-700 dark:text-indigo-200">
            <Crown className="h-3.5 w-3.5" />
            <span>
              {plan === 'plus'
                ? 'Plus Unlimited'
                : `Core Free (${Math.max(0, usage.dailyLimit - usage.usedToday).toLocaleString()} tokens left)`}
            </span>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label htmlFor="prof-name" className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
              Display Name
            </label>
            <input
              id="prof-name"
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full rounded-xl border border-slate-300/75 dark:border-white/15 bg-white/80 dark:bg-slate-950/60 px-3.5 py-2.5 text-sm text-slate-900 dark:text-white"
            />
          </div>

          <div>
            <label htmlFor="prof-org" className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
              Organization / Workspace
            </label>
            <input
              id="prof-org"
              type="text"
              value={organization}
              onChange={(e) => setOrganization(e.target.value)}
              className="w-full rounded-xl border border-slate-300/75 dark:border-white/15 bg-white/80 dark:bg-slate-950/60 px-3.5 py-2.5 text-sm text-slate-900 dark:text-white"
            />
          </div>

          <div>
            <label htmlFor="prof-role" className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
              Security Role
            </label>
            <input
              id="prof-role"
              type="text"
              value={role}
              onChange={(e) => setRole(e.target.value)}
              className="w-full rounded-xl border border-slate-300/75 dark:border-white/15 bg-white/80 dark:bg-slate-950/60 px-3.5 py-2.5 text-sm text-slate-900 dark:text-white"
            />
          </div>

          <div>
            <span className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
              Appearance Theme
            </span>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setTheme('light')}
                className={`flex items-center justify-center gap-2 rounded-xl py-2.5 text-xs font-semibold border cursor-pointer ${
                  !isDark
                    ? 'bg-blue-600 text-white border-transparent shadow-sm'
                    : 'fc-glass text-slate-300 border-white/15'
                }`}
              >
                <Sun className="h-3.5 w-3.5" />
                <span>Light</span>
              </button>
              <button
                type="button"
                onClick={() => setTheme('dark')}
                className={`flex items-center justify-center gap-2 rounded-xl py-2.5 text-xs font-semibold border cursor-pointer ${
                  isDark
                    ? 'bg-sky-500 text-slate-950 border-transparent shadow-sm'
                    : 'fc-glass text-slate-700 border-slate-300/60'
                }`}
              >
                <Moon className="h-3.5 w-3.5" />
                <span>Dark</span>
              </button>
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
          <span className="text-xs text-emerald-600 dark:text-emerald-300 font-medium">
            {savedNotice ? 'Profile saved!' : ''}
          </span>
          <AnimatedButton type="submit" variant="primary" size="sm">
            Save Profile
          </AnimatedButton>
        </div>
      </form>

      {/* Plan & Billing Navigation */}
      <div className="fc-glass-strong rounded-3xl p-6 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          <LogoSlot size={48} />
          <div>
            <h3 className="font-display text-sm font-bold text-slate-900 dark:text-white">
              Plan & Token Allocation
            </h3>
            <p className="text-xs text-slate-600 dark:text-slate-300">
              {plan === 'plus'
                ? 'FRENCH CAT Plus Unlimited is active. Manage your billing from Payments.'
                : 'Core Free plan includes 1,000,000 tokens with all APIs working. Continue to Payments to upgrade.'}
            </p>
          </div>
        </div>
        {onNavigate && (
          <AnimatedButton
            variant="primary"
            size="sm"
            onClick={() => onNavigate('/payments')}
          >
            Continue to Payments
          </AnimatedButton>
        )}
      </div>

      {/* Reset server-side workspace with confirmation */}
      <div className="fc-glass rounded-3xl p-6 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div>
          <h3 className="font-display text-sm font-bold text-slate-900 dark:text-white">
            Reset Workspace Data
          </h3>
          <p className="text-xs text-slate-600 dark:text-slate-300">
            Permanently removes your projects, API keys, policies, logs, and saved conversations from the server.
          </p>
        </div>
        <div className="shrink-0">
          <SlideCommit
            label="Slide to wipe data"
            doneLabel="Workspace cleared"
            onConfirm={async () => {
              setSettingsError('');
              try {
                await onResetWorkspace?.();
              } catch (error) {
                setSettingsError(error instanceof Error ? error.message : 'Workspace reset failed.');
                throw error;
              }
            }}
            width={250}
            height={44}
            radius={14}
            trackColor={isDark ? '#1c1d33' : '#e2e8f0'}
            handleColor="#ef4444"
            successColor="#10b981"
          />
        </div>
      </div>
      {settingsError && (
        <p role="alert" className="text-xs text-rose-600 dark:text-rose-300">{settingsError}</p>
      )}
    </div>
  );
};
