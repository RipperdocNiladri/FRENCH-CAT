import React, { useEffect, useState } from 'react';
import { motion } from 'motion/react';
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Eye,
  EyeOff,
  KeyRound,
  MessageCircle,
} from 'lucide-react';
import CodeSlots, { type CodeSlotsStatus } from '../reactbits/CodeSlots';
import { LogoSlot } from '../brand/LogoSlot';
import { useTheme } from '../brand/ThemeContext';
import { AnimatedButton } from '../buttons/AnimatedButton';
import { evaluatePasswordStrength, isValidSixDigitCode } from '../../lib/firewallEngine';
import {
  beginOAuth,
  getOAuthProviders,
  login,
  register,
  requestPasswordReset,
  resendVerification,
  resetPassword,
  verifyEmail,
} from '../../lib/backendApi';
import type { AuthUser, RoutePath } from '../../lib/types';

interface AuthPageProps {
  mode: 'login' | 'register';
  onAuthSuccess: (user: AuthUser) => void;
  onNavigate: (route: RoutePath) => void;
}

type SubFlow = 'form' | 'register-otp' | 'forgot-email' | 'forgot-otp';

export const AuthPage: React.FC<AuthPageProps> = ({
  mode,
  onAuthSuccess,
  onNavigate,
}) => {
  const { isDark } = useTheme();
  const isLogin = mode === 'login';

  const [subFlow, setSubFlow] = useState<SubFlow>('form');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [organization, setOrganization] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [acceptTerms, setAcceptTerms] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [infoMsg, setInfoMsg] = useState<string | null>(null);
  const [oauthProviders, setOauthProviders] = useState({ google: false, discord: false });
  const [oauthConfigError, setOauthConfigError] = useState('');

  const [otpCode, setOtpCode] = useState('');
  const [otpStatus, setOtpStatus] = useState<CodeSlotsStatus>('idle');

  const strength = evaluatePasswordStrength(subFlow === 'forgot-otp' ? newPassword : password);

  useEffect(() => {
    const oauthError = new URLSearchParams(window.location.search).get('oauth_error');
    if (oauthError) {
      const messages: Record<string, string> = {
        cancelled: 'Social sign-in was cancelled or the request could not be verified.',
        provider_error: 'The social identity provider could not complete sign-in.',
        unverified_account: 'The provider did not return a verified email address.',
        account_not_verified: 'Verify this email with your existing account before using social sign-in.',
        account_error: 'The social account could not be linked. Try signing in another way.',
      };
      setError(messages[oauthError] ?? 'Social sign-in failed. Please try again.');
    }

    let active = true;
    getOAuthProviders()
      .then((providers) => {
        if (active) setOauthProviders(providers);
      })
      .catch((oauthError) => {
        if (active) {
          setOauthConfigError(
            oauthError instanceof Error ? oauthError.message : 'Social sign-in status is unavailable.'
          );
        }
      });
    return () => {
      active = false;
    };
  }, []);

  const handleFormSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setInfoMsg(null);

    if (!email.trim() || !email.includes('@')) {
      setError('Enter a valid email address.');
      return;
    }
    if (password.length < 12) {
      setError('Password must be at least 12 characters.');
      return;
    }

    if (isLogin) {
      setSubmitting(true);
      try {
        const user = await login({ email, password });
        await onAuthSuccess(user);
      } catch (error) {
        setError(error instanceof Error ? error.message : 'Sign in failed.');
      } finally {
        setSubmitting(false);
      }
      return;
    }

    if (!name.trim()) {
      setError('Full name is required.');
      return;
    }
    if (password !== confirmPassword) {
      setError('Passwords do not match.');
      return;
    }
    if (!acceptTerms) {
      setError('Please accept the terms of service to continue.');
      return;
    }

    setSubmitting(true);
    try {
      await register({ name, email, password, organization: organization.trim() || undefined });
      setOtpCode('');
      setOtpStatus('idle');
      setSubFlow('register-otp');
    } catch (error) {
      setError(error instanceof Error ? error.message : 'Account registration failed.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleCompleteRegisterOtp = async (attempt = otpCode) => {
    setError(null);
    if (!isValidSixDigitCode(attempt)) {
      setOtpStatus('error');
      setError('Enter the 6-digit verification code sent to your email.');
      return;
    }
    setOtpStatus('success');
    setSubmitting(true);
    try {
      const user = await verifyEmail(email, attempt);
      await onAuthSuccess(user);
    } catch (error) {
      setOtpStatus('error');
      setError(error instanceof Error ? error.message : 'Email verification failed.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleSendForgotOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!email.trim() || !email.includes('@')) {
      setError('Enter the email address for your account.');
      return;
    }
    setSubmitting(true);
    try {
      await requestPasswordReset(email);
      setOtpCode('');
      setOtpStatus('idle');
      setSubFlow('forgot-otp');
      setInfoMsg('If an account exists, password recovery instructions were sent.');
    } catch (error) {
      setError(error instanceof Error ? error.message : 'Password recovery could not be started.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleResetPasswordSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!isValidSixDigitCode(otpCode)) {
      setOtpStatus('error');
      setError('Invalid 6-digit verification code.');
      return;
    }
    if (newPassword.length < 12) {
      setError('New password must be at least 12 characters.');
      return;
    }
    setOtpStatus('success');
    setSubmitting(true);
    try {
      await resetPassword(email, otpCode, newPassword);
      setInfoMsg('Password updated. You can sign in with your new password now.');
      setSubFlow('form');
      setPassword('');
    } catch (error) {
      setOtpStatus('error');
      setError(error instanceof Error ? error.message : 'Password reset failed.');
    } finally {
      setSubmitting(false);
    }
  };

  const switchMode = (target: 'login' | 'register') => {
    setSubFlow('form');
    setError(null);
    setInfoMsg(null);
    setOtpStatus('idle');
    onNavigate(target === 'login' ? '/login' : '/register');
  };

  return (
    <div className="relative min-h-[calc(100vh-84px)] flex items-center justify-center px-4 py-12 overflow-x-clip">
      <motion.div
        initial={{ opacity: 0, y: 18, scale: 0.985 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={{ duration: 0.42, ease: [0.16, 1, 0.3, 1] }}
        className="relative z-10 w-full max-w-md fc-glass-strong rounded-3xl p-6 sm:p-8 space-y-6"
      >
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <LogoSlot size={32} />
            <span className="font-display text-base font-bold tracking-tight text-slate-900 dark:text-white">
              FRENCH CAT
            </span>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('/')}
            className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600 dark:text-slate-300 hover:text-blue-600 dark:hover:text-sky-300 cursor-pointer"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>Home</span>
          </button>
        </div>

        {/* OTP Sub-Flows using React Bits CodeSlots */}
        {(subFlow === 'register-otp' || subFlow === 'forgot-otp') && (
          <div className="space-y-5">
            <div className="space-y-1.5">
              <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-blue-600 dark:text-sky-300">
                <KeyRound className="h-3.5 w-3.5" />
                <span>
                  {subFlow === 'register-otp' ? 'Account Verification' : 'Password Recovery'}
                </span>
              </div>
              <h1 className="font-display text-2xl font-bold text-slate-900 dark:text-white">
                Enter 6-digit code
              </h1>
              <p className="text-xs text-slate-600 dark:text-slate-300">
                Enter the verification code issued for <span className="font-medium">{email}</span>.
              </p>
            </div>

            <p className="rounded-2xl border border-blue-500/35 bg-blue-500/10 dark:bg-sky-400/10 px-4 py-3 text-xs text-blue-800 dark:text-sky-200">
              A code was sent to your email. During local development, check the backend terminal output.
            </p>

            <div className="flex justify-center overflow-x-auto py-1">
              <CodeSlots
                length={6}
                value={otpCode}
                onChange={(val) => {
                  setOtpCode(val);
                  if (otpStatus !== 'idle') setOtpStatus('idle');
                }}
                onComplete={(val) => {
                  setOtpCode(val);
                  if (subFlow === 'register-otp') {
                    handleCompleteRegisterOtp(val);
                  }
                }}
                status={otpStatus}
                autoFocus
                accentColor={isDark ? '#818cf8' : '#2563eb'}
                inkColor={isDark ? '#f8fafc' : '#0f172a'}
                slotColor={isDark ? '#17182c' : '#ffffff'}
                digitColor={isDark ? '#f8fafc' : '#0f172a'}
                slotSize={46}
                gap={8}
                radius={12}
              />
            </div>

            {subFlow === 'forgot-otp' && (
              <form onSubmit={handleResetPasswordSubmit} className="space-y-4">
                <div>
                  <label htmlFor="reset-new-pw" className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                    New Password
                  </label>
                  <input
                    id="reset-new-pw"
                    type="password"
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    placeholder="At least 12 characters"
                    className="w-full rounded-xl border border-slate-300/75 dark:border-white/15 bg-white/80 dark:bg-slate-950/60 px-3.5 py-2.5 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500/50"
                  />
                </div>
                <AnimatedButton
                  type="submit"
                  variant="primary"
                  fullWidth
                  status={submitting ? 'loading' : 'idle'}
                >
                  Verify & Reset Password
                </AnimatedButton>
              </form>
            )}

            {subFlow === 'register-otp' && (
              <AnimatedButton
                variant="primary"
                fullWidth
                status={submitting ? 'loading' : 'idle'}
                onClick={() => handleCompleteRegisterOtp(otpCode)}
              >
                Verify & Create Workspace
              </AnimatedButton>
            )}

            {error && (
              <p className="flex items-center gap-1.5 text-xs text-rose-600 dark:text-rose-300">
                <AlertCircle className="h-3.5 w-3.5 shrink-0" />
                <span>{error}</span>
              </p>
            )}

            <div className="flex items-center justify-between text-xs pt-1">
              <button
                type="button"
                onClick={async () => {
                  setError(null);
                  setSubmitting(true);
                  try {
                    await resendVerification(email);
                  } catch (error) {
                    setError(error instanceof Error ? error.message : 'Could not resend verification code.');
                  } finally {
                    setSubmitting(false);
                  }
                  setOtpCode('');
                  setOtpStatus('idle');
                }}
                className="text-blue-600 dark:text-sky-300 font-medium hover:underline cursor-pointer"
              >
                Resend code
              </button>
              <button
                type="button"
                onClick={() => {
                  setSubFlow('form');
                  setError(null);
                }}
                className="text-slate-600 dark:text-slate-300 hover:underline cursor-pointer"
              >
                Back
              </button>
            </div>
          </div>
        )}

        {/* Forgot Password Email Prompt */}
        {subFlow === 'forgot-email' && (
          <form onSubmit={handleSendForgotOtp} className="space-y-4">
            <div className="space-y-1">
              <h1 className="font-display text-2xl font-bold text-slate-900 dark:text-white">
                Reset your password
              </h1>
              <p className="text-xs text-slate-600 dark:text-slate-300">
                Enter your account email and we will issue a 6-digit recovery code.
              </p>
            </div>

            <div>
              <label htmlFor="forgot-email-input" className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                Account Email
              </label>
              <input
                id="forgot-email-input"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@organization.com"
                className="w-full rounded-xl border border-slate-300/75 dark:border-white/15 bg-white/80 dark:bg-slate-950/60 px-3.5 py-2.5 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500/50"
              />
            </div>

            {error && (
              <p className="text-xs text-rose-600 dark:text-rose-300">{error}</p>
            )}

            <AnimatedButton type="submit" variant="primary" fullWidth status={submitting ? 'loading' : 'idle'}>
              Send 6-Digit Code
            </AnimatedButton>

            <button
              type="button"
              onClick={() => {
                setSubFlow('form');
                setError(null);
              }}
              className="w-full text-center text-xs text-slate-600 dark:text-slate-300 hover:underline cursor-pointer"
            >
              Return to Sign In
            </button>
          </form>
        )}

        {/* Main Sign In / Register Form */}
        {subFlow === 'form' && (
          <>
            <div className="space-y-1">
              <h1 className="font-display text-2xl font-bold text-slate-900 dark:text-white">
                {isLogin ? 'Sign in to your firewall' : 'Create your workspace'}
              </h1>
              <p className="text-xs text-slate-600 dark:text-slate-300">
                {isLogin
                  ? 'Access your projects, API keys, policies, and live audit logs.'
                  : 'Starts clean with zero demo records—configure only your real AI projects.'}
              </p>
            </div>

            {infoMsg && (
              <div className="rounded-xl border border-emerald-500/40 bg-emerald-500/12 p-3 text-xs text-emerald-700 dark:text-emerald-300 flex items-center gap-2">
                <CheckCircle2 className="h-4 w-4 shrink-0" />
                <span>{infoMsg}</span>
              </div>
            )}

            {error && (
              <div className="rounded-xl border border-rose-500/40 bg-rose-500/12 p-3 text-xs text-rose-700 dark:text-rose-300 flex items-center gap-2">
                <AlertCircle className="h-4 w-4 shrink-0" />
                <span>{error}</span>
              </div>
            )}

            <form onSubmit={handleFormSubmit} className="space-y-4">
              {!isLogin && (
                <>
                  <div>
                    <label htmlFor="auth-name" className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                      Full Name
                    </label>
                    <input
                      id="auth-name"
                      type="text"
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      placeholder="Alex Rivera"
                      className="w-full rounded-xl border border-slate-300/75 dark:border-white/15 bg-white/80 dark:bg-slate-950/60 px-3.5 py-2.5 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500/50"
                    />
                  </div>
                  <div>
                    <label htmlFor="auth-org" className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                      Workspace / Organization (Optional)
                    </label>
                    <input
                      id="auth-org"
                      type="text"
                      value={organization}
                      onChange={(e) => setOrganization(e.target.value)}
                      placeholder="Acme Security Lab"
                      className="w-full rounded-xl border border-slate-300/75 dark:border-white/15 bg-white/80 dark:bg-slate-950/60 px-3.5 py-2.5 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500/50"
                    />
                  </div>
                </>
              )}

              <div>
                <label htmlFor="auth-email" className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                  Email Address
                </label>
                <input
                  id="auth-email"
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@company.com"
                  className="w-full rounded-xl border border-slate-300/75 dark:border-white/15 bg-white/80 dark:bg-slate-950/60 px-3.5 py-2.5 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500/50"
                />
              </div>

              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label htmlFor="auth-password" className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                    Password
                  </label>
                  {isLogin && (
                    <button
                      type="button"
                      onClick={() => {
                        setError(null);
                        setSubFlow('forgot-email');
                      }}
                      className="text-xs font-medium text-blue-600 dark:text-sky-300 hover:underline cursor-pointer"
                    >
                      Forgot password?
                    </button>
                  )}
                </div>
                <div className="relative">
                  <input
                    id="auth-password"
                    type={showPassword ? 'text' : 'password'}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="••••••••"
                    className="w-full rounded-xl border border-slate-300/75 dark:border-white/15 bg-white/80 dark:bg-slate-950/60 pl-3.5 pr-10 py-2.5 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500/50"
                  />
                  <button
                    type="button"
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                    onClick={() => setShowPassword((v) => !v)}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-500 hover:text-slate-800 dark:hover:text-white cursor-pointer"
                  >
                    {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>

                {!isLogin && password.length > 0 && (
                  <div className="mt-2 flex items-center justify-between text-[11px]">
                    <div className="flex-1 h-1.5 rounded-full bg-slate-200 dark:bg-white/10 overflow-hidden mr-2">
                      <div
                        className="h-full bg-gradient-to-r from-blue-500 to-teal-400 transition-all"
                        style={{ width: `${(strength.score / 4) * 100}%` }}
                      />
                    </div>
                    <span className="font-mono text-slate-600 dark:text-slate-300">
                      {strength.label}
                    </span>
                  </div>
                )}
              </div>

              {!isLogin && (
                <>
                  <div>
                    <label htmlFor="auth-confirm" className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                      Confirm Password
                    </label>
                    <input
                      id="auth-confirm"
                      type="password"
                      value={confirmPassword}
                      onChange={(e) => setConfirmPassword(e.target.value)}
                      placeholder="Repeat password"
                      className="w-full rounded-xl border border-slate-300/75 dark:border-white/15 bg-white/80 dark:bg-slate-950/60 px-3.5 py-2.5 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500/50"
                    />
                  </div>

                  <label className="flex items-start gap-2.5 text-xs text-slate-600 dark:text-slate-300 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={acceptTerms}
                      onChange={(e) => setAcceptTerms(e.target.checked)}
                      className="mt-0.5 h-4 w-4 accent-blue-600 cursor-pointer"
                    />
                    <span>
                      I agree to the service terms and understand account data is stored securely on the server.
                    </span>
                  </label>
                </>
              )}

              <AnimatedButton
                type="submit"
                variant="primary"
                fullWidth
                status={submitting ? 'loading' : 'idle'}
                rightIcon={<ArrowRight className="h-4 w-4" />}
              >
                {isLogin ? 'Sign In' : 'Continue to Verification'}
              </AnimatedButton>
            </form>

            <div className="space-y-3">
              <div className="relative flex items-center">
                <div className="flex-1 border-t border-slate-300/60 dark:border-white/10" />
                <span className="px-3 text-[11px] text-slate-500 dark:text-slate-400">
                  or continue with
                </span>
                <div className="flex-1 border-t border-slate-300/60 dark:border-white/10" />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <button
                  type="button"
                  disabled={!oauthProviders.google}
                  onClick={() => beginOAuth('google')}
                  title={oauthProviders.google ? 'Continue with Google' : 'Google sign-in is not configured'}
                  aria-describedby="oauth-config-note"
                  className="inline-flex items-center justify-center gap-2 rounded-xl border border-slate-300/75 dark:border-white/15 bg-white/70 dark:bg-white/5 px-3 py-2.5 text-xs font-semibold text-slate-700 dark:text-slate-200 enabled:hover:border-blue-500/50 disabled:opacity-70 disabled:cursor-not-allowed"
                >
                  <span aria-hidden="true" className="font-bold text-sm">G</span>
                  Google
                </button>
                <button
                  type="button"
                  disabled={!oauthProviders.discord}
                  onClick={() => beginOAuth('discord')}
                  title={oauthProviders.discord ? 'Continue with Discord' : 'Discord sign-in is not configured'}
                  aria-describedby="oauth-config-note"
                  className="inline-flex items-center justify-center gap-2 rounded-xl border border-slate-300/75 dark:border-white/15 bg-white/70 dark:bg-white/5 px-3 py-2.5 text-xs font-semibold text-slate-700 dark:text-slate-200 enabled:hover:border-blue-500/50 disabled:opacity-70 disabled:cursor-not-allowed"
                >
                  <MessageCircle className="h-4 w-4" aria-hidden="true" />
                  Discord
                </button>
              </div>
              <p
                id="oauth-config-note"
                className="text-center text-[11px] text-slate-500 dark:text-slate-400"
              >
                {oauthConfigError ||
                  (oauthProviders.google || oauthProviders.discord
                    ? 'Only providers configured on the backend are available.'
                    : 'Google and Discord sign-in are unavailable until their OAuth credentials are configured on the backend.')}
              </p>
            </div>

            <p className="text-center text-xs text-slate-600 dark:text-slate-300 pt-2 border-t border-slate-300/60 dark:border-white/10">
              {isLogin ? "Don't have an account? " : 'Already have an account? '}
              <button
                type="button"
                onClick={() => switchMode(isLogin ? 'register' : 'login')}
                className="font-semibold text-blue-600 dark:text-sky-300 hover:underline cursor-pointer"
              >
                {isLogin ? 'Create Account' : 'Sign In'}
              </button>
            </p>
          </>
        )}
      </motion.div>
    </div>
  );
};
