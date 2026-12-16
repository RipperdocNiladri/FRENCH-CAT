import React from 'react';
import darkLogo from '../../assets/images/dark_logo.png';
import lightLogo from '../../assets/images/light_logo.png';
import { BRAND_NAME } from '../../lib/brandConfig';
import { useTheme } from './ThemeContext';

interface LogoSlotProps {
  size?: number;
  className?: string;
}

/**
 * Uses the logo variant that has the correct contrast for the active theme.
 */
export const LogoSlot: React.FC<LogoSlotProps> = ({ size = 34, className = '' }) => {
  const { isDark } = useTheme();

  return (
    <div
      style={{ width: size, height: size }}
      className={`relative inline-flex items-center justify-center rounded-xl overflow-hidden shrink-0 border border-slate-300/65 dark:border-white/15 bg-gradient-to-br from-blue-600/15 via-indigo-500/15 to-teal-400/15 dark:from-indigo-500/25 dark:via-violet-500/20 dark:to-teal-400/20 shadow-sm ${className}`}
    >
      <img
        src={isDark ? darkLogo : lightLogo}
        alt={BRAND_NAME}
        className="h-full w-full object-contain p-0.5"
      />
    </div>
  );
};
