import React, { useRef, useState } from 'react';
import { motion } from 'motion/react';
import { Check, AlertCircle, Loader2 } from 'lucide-react';

export type ButtonVariant = 'primary' | 'secondary' | 'ghost' | 'danger';
export type ButtonStatus = 'idle' | 'loading' | 'success' | 'error';

interface AnimatedButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  status?: ButtonStatus;
  size?: 'sm' | 'md' | 'lg';
  leftIcon?: React.ReactNode;
  rightIcon?: React.ReactNode;
  magnetic?: boolean;
  fullWidth?: boolean;
  children: React.ReactNode;
}

export const AnimatedButton: React.FC<AnimatedButtonProps> = ({
  variant = 'primary',
  status = 'idle',
  size = 'md',
  leftIcon,
  rightIcon,
  magnetic = false,
  fullWidth = false,
  disabled,
  className = '',
  children,
  onClick,
  type = 'button',
  ...rest
}) => {
  const ref = useRef<HTMLButtonElement>(null);
  const [offset, setOffset] = useState({ x: 0, y: 0 });
  const isBlocked = Boolean(disabled) || status === 'loading';

  const handleMouseMove = (e: React.MouseEvent<HTMLButtonElement>) => {
    if (!magnetic || isBlocked || !ref.current) return;
    const rect = ref.current.getBoundingClientRect();
    const dx = (e.clientX - (rect.left + rect.width / 2)) * 0.14;
    const dy = (e.clientY - (rect.top + rect.height / 2)) * 0.14;
    setOffset({ x: Math.max(-5, Math.min(5, dx)), y: Math.max(-4, Math.min(4, dy)) });
  };

  const handleMouseLeave = () => {
    if (magnetic) setOffset({ x: 0, y: 0 });
  };

  const sizeClasses = {
    sm: 'px-3.5 py-2 text-xs gap-1.5',
    md: 'px-5 py-2.5 text-sm gap-2',
    lg: 'px-6 py-3 text-sm gap-2.5',
  }[size];

  const variantClasses = {
    primary:
      'bg-gradient-to-r from-blue-600 via-indigo-600 to-teal-500 dark:from-indigo-500 dark:via-violet-500 dark:to-teal-500 text-white font-semibold shadow-[0_10px_26px_-10px_rgba(79,70,229,0.55)] border border-white/25 hover:brightness-105',
    secondary:
      'fc-glass text-slate-900 dark:text-slate-100 font-medium hover:border-blue-500/40 dark:hover:border-indigo-400/50',
    ghost:
      'bg-transparent text-slate-600 dark:text-slate-300 font-medium hover:text-slate-900 dark:hover:text-white hover:bg-slate-200/50 dark:hover:bg-white/10 border border-transparent',
    danger:
      'bg-rose-500/12 text-rose-700 dark:text-rose-300 font-medium border border-rose-500/30 hover:bg-rose-500/20',
  }[variant];

  const statusOverride =
    status === 'success'
      ? '!bg-emerald-500 !text-white !border-emerald-400'
      : status === 'error'
        ? '!bg-rose-500/20 !text-rose-700 dark:!text-rose-200 !border-rose-500/40'
        : '';

  return (
    <motion.button
      ref={ref}
      type={type}
      disabled={isBlocked}
      onClick={onClick}
      onMouseMove={handleMouseMove}
      onMouseLeave={handleMouseLeave}
      animate={{ x: offset.x, y: offset.y }}
      whileHover={isBlocked ? undefined : { y: -1.5 }}
      whileTap={isBlocked ? undefined : { scale: 0.975 }}
      transition={{ type: 'spring', stiffness: 460, damping: 30, mass: 0.6 }}
      className={`group relative inline-flex items-center justify-center rounded-xl whitespace-nowrap shrink-0 overflow-hidden transition-colors duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500/60 dark:focus-visible:ring-sky-400/70 disabled:opacity-45 disabled:cursor-not-allowed cursor-pointer ${sizeClasses} ${variantClasses} ${statusOverride} ${fullWidth ? 'w-full' : ''} ${className}`}
      {...(rest as Record<string, unknown>)}
    >
      {(variant === 'primary' || variant === 'secondary') && !isBlocked && (
        <span
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 -translate-x-full bg-gradient-to-r from-transparent via-white/25 to-transparent transition-transform duration-500 group-hover:translate-x-full"
        />
      )}

      <span className="relative z-10 inline-flex items-center gap-2">
        {status === 'loading' ? (
          <Loader2 className="h-4 w-4 animate-spin shrink-0" aria-hidden="true" />
        ) : status === 'success' ? (
          <Check className="h-4 w-4 shrink-0" aria-hidden="true" />
        ) : status === 'error' ? (
          <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
        ) : (
          leftIcon && <span className="shrink-0">{leftIcon}</span>
        )}
        <span>{children}</span>
        {status === 'idle' && rightIcon && (
          <span className="shrink-0 transition-transform duration-200 group-hover:translate-x-0.5">
            {rightIcon}
          </span>
        )}
      </span>
    </motion.button>
  );
};
