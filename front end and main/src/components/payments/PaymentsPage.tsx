import React, { useEffect, useState } from 'react';
import { motion } from 'motion/react';
import { ArrowLeft, CheckCircle2, CreditCard, Lock, ShieldCheck } from 'lucide-react';
import { AnimatedButton } from '../buttons/AnimatedButton';
import { useTheme } from '../brand/ThemeContext';
import { getCurrentUserApi, getSubscription, startCheckout } from '../../lib/backendApi';
import type { RoutePath } from '../../lib/types';

interface PaymentsPageProps {
  onNavigate: (route: RoutePath, hash?: string) => void;
}

type PlanChoice = 'plus_monthly' | 'plus_annual';

export const PaymentsPage: React.FC<PaymentsPageProps> = ({ onNavigate }) => {
  const { isDark } = useTheme();
  const [plan, setPlan] = useState<'free' | 'plus'>('free');
  const [signedIn, setSignedIn] = useState(false);
  const [loading, setLoading] = useState(true);
  const [checkoutPlan, setCheckoutPlan] = useState<PlanChoice>('plus_monthly');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [payments, setPayments] = useState<Array<{
    id: string;
    plan: string;
    amount_minor: number;
    currency: string;
    status: string;
    created_at: string;
  }>>([]);

  useEffect(() => {
    let active = true;
    getCurrentUserApi()
      .then(async (user) => {
        if (!active) return;
        setSignedIn(Boolean(user));
        if (!user) return;
        const subscription = await getSubscription();
        if (!active) return;
        setPlan(subscription.plan);
        setPayments(subscription.payments ?? []);
        if (new URLSearchParams(window.location.search).has('checkout')) {
          setNotice('Payment confirmation is being checked by the server. Your plan changes only after the provider webhook is verified.');
        }
      })
      .catch((cause) => {
        if (!active) return;
        const detail = cause instanceof Error ? cause.message : 'Billing status could not be loaded.';
        setError(detail);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const beginCheckout = async () => {
    setError('');
    setNotice('');
    if (!signedIn) {
      onNavigate('/login');
      return;
    }
    setBusy(true);
    try {
      const checkoutUrl = await startCheckout(checkoutPlan);
      window.location.assign(checkoutUrl);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Secure checkout could not be started.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="relative py-12 sm:py-16 px-4 sm:px-6 overflow-x-clip">
      <div className="mx-auto max-w-5xl space-y-8">
        <button
          type="button"
          onClick={() => onNavigate('/', '#pricing')}
          className="inline-flex items-center gap-2 rounded-xl fc-glass px-3.5 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:border-indigo-400/50 cursor-pointer"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          <span>Back to Pricing</span>
        </button>

        <motion.div
          initial={{ opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          className="space-y-2 max-w-2xl"
        >
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-blue-600 dark:text-indigo-300">
            Secure billing · Provider-hosted checkout
          </p>
          <h1 className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-slate-900 dark:text-white">
            FRENCH CAT Plus
          </h1>
          <p className="text-sm sm:text-base text-slate-600 dark:text-slate-300">
            Payment details are entered only on the payment provider’s hosted page. FRENCH CAT never receives or stores your card number or security code.
          </p>
        </motion.div>

        {loading ? (
          <div className="fc-glass-strong rounded-3xl p-8 text-sm text-slate-600 dark:text-slate-300">
            Loading verified billing status…
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-5 gap-6 items-start">
            <section className="lg:col-span-3 fc-glass-strong rounded-3xl p-6 sm:p-8 space-y-6">
              <div className="flex items-center gap-3">
                <ShieldCheck className="h-5 w-5 text-emerald-500" />
                <div>
                  <h2 className="font-display text-base font-bold text-slate-900 dark:text-white">
                    Verified account status
                  </h2>
                  <p className="text-xs text-slate-600 dark:text-slate-300">
                    {plan === 'plus' ? 'Plus is active according to the provider confirmation.' : 'Free plan active. No payment has been made.'}
                  </p>
                </div>
              </div>

              {plan === 'free' && (
                <>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <button
                      type="button"
                      onClick={() => setCheckoutPlan('plus_monthly')}
                      className={`rounded-2xl p-4 text-left border transition-all cursor-pointer ${
                        checkoutPlan === 'plus_monthly'
                          ? 'border-blue-500 dark:border-indigo-400 bg-blue-500/10 dark:bg-indigo-500/15'
                          : 'border-slate-300/65 dark:border-white/15 bg-white/40 dark:bg-white/[0.03]'
                      }`}
                    >
                      <span className="block font-display text-sm font-bold text-slate-900 dark:text-white">Monthly Plus</span>
                      <span className="mt-1 block font-mono text-sm text-blue-600 dark:text-indigo-300">$29 / month</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setCheckoutPlan('plus_annual')}
                      className={`rounded-2xl p-4 text-left border transition-all cursor-pointer ${
                        checkoutPlan === 'plus_annual'
                          ? 'border-blue-500 dark:border-indigo-400 bg-blue-500/10 dark:bg-indigo-500/15'
                          : 'border-slate-300/65 dark:border-white/15 bg-white/40 dark:bg-white/[0.03]'
                      }`}
                    >
                      <span className="block font-display text-sm font-bold text-slate-900 dark:text-white">Annual Plus</span>
                      <span className="mt-1 block font-mono text-sm text-teal-600 dark:text-teal-300">$288 / year</span>
                    </button>
                  </div>
                  {!signedIn && (
                    <p className="rounded-xl border border-amber-500/40 bg-amber-500/10 px-4 py-3 text-xs text-amber-800 dark:text-amber-200">
                      Sign in before opening secure checkout. A payment cannot activate Plus without a verified provider webhook.
                    </p>
                  )}
                  {error && (
                    <p role="alert" className="rounded-xl border border-rose-500/40 bg-rose-500/10 px-4 py-3 text-xs text-rose-700 dark:text-rose-200">
                      {error}
                    </p>
                  )}
                  {notice && (
                    <p role="status" className="rounded-xl border border-blue-500/35 bg-blue-500/10 px-4 py-3 text-xs text-blue-800 dark:text-sky-200">
                      {notice}
                    </p>
                  )}
                  <AnimatedButton
                    variant="primary"
                    fullWidth
                    status={busy ? 'loading' : 'idle'}
                    leftIcon={<CreditCard className="h-4 w-4" />}
                    onClick={beginCheckout}
                  >
                    {signedIn ? 'Continue to secure checkout' : 'Sign in to continue'}
                  </AnimatedButton>
                  <div className="flex items-center justify-center gap-2 text-[11px] text-slate-500 dark:text-slate-400">
                    <Lock className="h-3.5 w-3.5" />
                    <span>Checkout is unavailable until payment provider settings are configured.</span>
                  </div>
                </>
              )}

              {plan === 'plus' && (
                <div className="rounded-2xl border border-emerald-500/35 bg-emerald-500/10 p-5 text-sm text-emerald-800 dark:text-emerald-200 flex items-center gap-3">
                  <CheckCircle2 className="h-5 w-5 shrink-0" />
                  Your Plus entitlement was activated by a verified payment-provider event.
                </div>
              )}
            </section>

            <section className="lg:col-span-2 rounded-3xl p-6 space-y-4 border border-indigo-500/30 shadow-xl"
              style={{ backgroundColor: isDark ? '#101122' : '#ffffff' }}>
              <h2 className="font-display text-sm font-bold text-slate-900 dark:text-white">Payment history</h2>
              {payments.length === 0 ? (
                <p className="text-xs text-slate-600 dark:text-slate-300">No verified payments yet.</p>
              ) : payments.map((payment) => (
                <div key={payment.id} className="border-t border-slate-300/50 dark:border-white/10 pt-3 text-xs">
                  <div className="flex justify-between gap-3">
                    <span className="font-semibold text-slate-900 dark:text-white">{payment.plan.replace('_', ' ')}</span>
                    <span className="font-mono text-emerald-600 dark:text-emerald-300">{payment.status}</span>
                  </div>
                  <p className="mt-1 text-slate-500 dark:text-slate-400">
                    {(payment.amount_minor / 100).toFixed(2)} {payment.currency} · {new Date(payment.created_at).toLocaleDateString()}
                  </p>
                </div>
              ))}
            </section>
          </div>
        )}
      </div>
    </div>
  );
};
