import React, { useEffect, useState } from 'react';
import { motion } from 'motion/react';
import { ArrowRight, Check, CreditCard, Crown, Gauge, Sparkles } from 'lucide-react';
import StarBorder from '../reactbits/StarBorder';
import SlideCommit from '../reactbits/SlideCommit';
import PeekRating from '../reactbits/PeekRating';
import { AnimatedButton } from '../buttons/AnimatedButton';
import { useTheme } from '../brand/ThemeContext';
import { PLUS_PLAN_FEATURES } from '../../lib/demoData';
import { getStoredRating, setStoredRating } from '../../lib/storage';
import { getSubscription } from '../../lib/backendApi';
import type { RoutePath } from '../../lib/types';

interface PricingSectionProps {
  onNavigate?: (route: RoutePath, hash?: string) => void;
  user?: { id: string } | null;
}

export const PricingSection: React.FC<PricingSectionProps> = ({ onNavigate, user }) => {
  const { isDark } = useTheme();
  const [plan, setPlan] = useState<'free' | 'plus'>('free');
  const [subscriptionError, setSubscriptionError] = useState('');
  const [rating, setRating] = useState(() => getStoredRating());

  useEffect(() => {
    let active = true;
    if (!user) {
      setPlan('free');
      setSubscriptionError('');
      return () => {
        active = false;
      };
    }

    getSubscription()
      .then((subscription) => {
        if (active) setPlan(subscription.plan);
      })
      .catch((error) => {
        if (active) {
          setSubscriptionError(
            error instanceof Error ? error.message : 'Verified subscription status is unavailable.'
          );
        }
      });
    return () => {
      active = false;
    };
  }, [user?.id]);

  const handleOpenCheckout = () => onNavigate?.('/payments');

  const freePlan = PLUS_PLAN_FEATURES.free;
  const plusPlan = PLUS_PLAN_FEATURES.plus;

  return (
    <section id="pricing" className="py-20 sm:py-24 px-4 sm:px-6 overflow-x-clip">
      <div className="mx-auto max-w-7xl space-y-12">
        <motion.div
          initial={{ opacity: 0, y: 16 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 0.2 }}
          className="text-center max-w-2xl mx-auto space-y-2.5"
        >
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-blue-600 dark:text-indigo-300">
            1M Free Tokens & Buy Plus
          </p>
          <h2 className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-slate-900 dark:text-white">
            Start with 1,000,000 free tokens. Go unlimited anytime.
          </h2>
          <p className="text-sm sm:text-base text-slate-600 dark:text-slate-300">
            Every API and AI firewall feature runs under the 1M Free Token tier. Continue to Payments to explore Plus Unlimited.
          </p>
        </motion.div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-stretch max-w-5xl mx-auto">
          {/* Free Tier Card */}
          <div className="fc-glass rounded-3xl p-7 flex flex-col justify-between gap-6">
            <div className="space-y-5">
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="font-display text-xl font-bold text-slate-900 dark:text-white">
                    {freePlan.name}
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    {freePlan.rpm}
                  </p>
                </div>
                <Gauge className="h-5 w-5 text-slate-500 dark:text-slate-400" />
              </div>

              <div className="flex items-baseline gap-1.5">
                <span className="font-display text-4xl font-bold text-slate-900 dark:text-white">
                  {freePlan.price}
                </span>
                <span className="text-sm text-slate-500 dark:text-slate-400">
                  {freePlan.cadence}
                </span>
              </div>

              <div className="rounded-2xl bg-slate-900/[0.04] dark:bg-white/[0.04] border border-slate-300/60 dark:border-white/10 px-4 py-3 text-xs font-mono text-slate-700 dark:text-slate-200">
                Free Allowance: {freePlan.rateLimit}
              </div>

              <ul className="space-y-2.5 text-sm text-slate-700 dark:text-slate-200">
                {freePlan.highlights.map((item) => (
                  <li key={item} className="flex items-start gap-2.5">
                    <Check className="h-4 w-4 text-blue-600 dark:text-indigo-400 mt-0.5 shrink-0" />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="pt-4 border-t border-slate-300/60 dark:border-white/10 flex items-center justify-between text-xs">
              <span className="font-medium text-slate-600 dark:text-slate-300">
                {plan === 'free' ? 'Currently active · 1M tokens ready' : 'Included baseline tier'}
              </span>
            </div>
            {subscriptionError && (
              <p role="alert" className="text-xs text-rose-700 dark:text-rose-200">
                {subscriptionError}
              </p>
            )}
          </div>

          {/* Buy Plus Card wrapped in React Bits StarBorder */}
          <StarBorder
            as="div"
            theme={isDark ? 'dark' : 'light'}
            color={isDark ? '#818cf8' : '#2563eb'}
            trailColor="#2dd4bf"
            backgroundColor={isDark ? '#101122' : '#ffffff'}
            textColor={isDark ? '#f8fafc' : '#0f172a'}
            borderColor={isDark ? 'rgba(129,140,248,0.35)' : 'rgba(37,99,235,0.28)'}
            radius={24}
            thickness={2.5}
            stars={18}
            hover="brighten"
            className="w-full h-full p-7 shadow-xl"
          >
            <div className="flex flex-col justify-between gap-6 h-full w-full text-left">
              <div className="space-y-5">
                <div className="flex items-center justify-between">
                  <div>
                    <div className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-blue-600 dark:text-indigo-300">
                      <Sparkles className="h-3.5 w-3.5" />
                      <span>Unlimited API & Tokens</span>
                    </div>
                    <h3 className="font-display text-2xl font-bold text-slate-900 dark:text-white mt-0.5">
                      {plusPlan.name}
                    </h3>
                  </div>
                  <div className="h-10 w-10 rounded-2xl bg-gradient-to-br from-indigo-600 to-teal-500 text-white flex items-center justify-center shadow">
                    <Crown className="h-5 w-5" />
                  </div>
                </div>

                <div className="flex items-baseline gap-1.5">
                  <span className="font-display text-4xl font-bold text-slate-900 dark:text-white">
                    {plusPlan.price}
                  </span>
                  <span className="text-sm text-slate-500 dark:text-slate-400">
                    {plusPlan.cadence}
                  </span>
                </div>

                <div className="rounded-2xl bg-gradient-to-r from-indigo-600/12 to-teal-500/12 border border-indigo-500/30 dark:border-indigo-400/35 px-4 py-3 text-xs font-mono font-semibold text-blue-700 dark:text-indigo-200">
                  {plusPlan.rateLimit} · {plusPlan.rpm}
                </div>

                <ul className="space-y-2.5 text-sm text-slate-700 dark:text-slate-100">
                  {plusPlan.highlights.map((item) => (
                    <li key={item} className="flex items-start gap-2.5">
                      <Check className="h-4 w-4 text-teal-600 dark:text-teal-300 mt-0.5 shrink-0" />
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <div className="pt-2 flex flex-col items-center gap-3 min-w-0">
                {plan === 'plus' ? (
                  <div className="w-full rounded-2xl bg-emerald-500/15 border border-emerald-500/35 px-4 py-3 text-center text-sm font-semibold text-emerald-700 dark:text-emerald-300">
                    FRENCH CAT Plus Active · Unlimited API Unlocked
                  </div>
                ) : (
                  <div className="w-full flex justify-center overflow-hidden">
                    <SlideCommit
                      label="Slide to secure checkout"
                      doneLabel="Opening Checkout"
                      onConfirm={handleOpenCheckout}
                      width={310}
                      height={50}
                      radius={16}
                      trackColor={isDark ? '#1c1d33' : '#e2e8f0'}
                      handleColor={isDark ? '#818cf8' : '#2563eb'}
                      successColor="#10b981"
                    />
                  </div>
                )}

                {onNavigate && (
                  <AnimatedButton
                    variant="secondary"
                    size="sm"
                    fullWidth
                    leftIcon={<CreditCard className="h-3.5 w-3.5" />}
                    rightIcon={<ArrowRight className="h-3.5 w-3.5" />}
                    onClick={() => onNavigate('/payments')}
                  >
                    Continue to Payments
                  </AnimatedButton>
                )}
              </div>
            </div>
          </StarBorder>
        </div>

        {/* Community Rating with React Bits PeekRating */}
        <div className="fc-glass rounded-3xl p-6 max-w-2xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-4">
          <div className="space-y-1 text-center sm:text-left">
            <h3 className="font-display text-base font-bold text-slate-900 dark:text-white">
              Rate the FRENCH CAT platform
            </h3>
            <p className="text-xs text-slate-600 dark:text-slate-300">
              {rating > 0
                ? `Your rating: ${rating}/5 saved to your browser preferences.`
                : 'Hover and click to share how the firewall feels.'}
            </p>
          </div>
          <PeekRating
            value={rating}
            onChange={(val) => {
              setRating(val);
              setStoredRating(val);
            }}
            count={5}
            shape="star"
            labels={['Fair', 'Solid', 'Great', 'Awesome', '100x Cool']}
            activeColor={isDark ? '#818cf8' : '#2563eb'}
            idleColor={isDark ? '#475569' : '#94a3b8'}
            tipColor={isDark ? '#f8fafc' : '#0f172a'}
            tipTextColor={isDark ? '#0f172a' : '#f8fafc'}
            size={28}
          />
        </div>
      </div>
    </section>
  );
};
