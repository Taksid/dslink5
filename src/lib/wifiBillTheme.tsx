import React, { useEffect, useState } from 'react';
import { Moon, Sun, Wifi } from 'lucide-react';

export type WifiBillTheme = 'dark' | 'light';

export function useWifiBillTheme() {
  const [theme, setTheme] = useState<WifiBillTheme>(() => {
    if (typeof window === 'undefined') return 'dark';
    const saved = window.localStorage.getItem('dslink_wifibill_theme');
    return saved === 'light' ? 'light' : 'dark';
  });

  useEffect(() => {
    if (typeof document === 'undefined') return;
    const root = document.documentElement;
    if (theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    try {
      window.localStorage.setItem('dslink_wifibill_theme', theme);
    } catch {
      // ignore storage errors
    }
    return () => {
      // Restore dark mode when leaving /wifibill routes so existing DSLink storefront preserves dark appearance
      root.classList.add('dark');
    };
  }, [theme]);

  const toggleTheme = () => setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'));
  return { theme, setTheme, toggleTheme };
}

export const WifiBillBrandLogo: React.FC<{ compact?: boolean }> = ({ compact }) => (
  <span className="inline-flex items-center gap-2.5 whitespace-nowrap shrink-0">
    <span className="w-8 h-8 rounded-lg bg-gradient-to-br from-sky-500 to-blue-700 text-white inline-flex items-center justify-center shadow-sm shadow-blue-600/30">
      <Wifi className="w-4 h-4" aria-hidden="true" />
    </span>
    <span className="font-bold tracking-tight text-slate-900 dark:text-white text-base sm:text-lg whitespace-nowrap">
      {compact ? 'DSLink WiFi' : 'DSLink WiFi Billing'}
    </span>
  </span>
);

export const WifiBillThemeToggleButton: React.FC<{
  theme: WifiBillTheme;
  onToggle: () => void;
}> = ({ theme, onToggle }) => (
  <button
    type="button"
    onClick={onToggle}
    aria-label={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
    className="min-h-[40px] min-w-[40px] px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700/80 bg-white/80 dark:bg-slate-900/80 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 inline-flex items-center gap-2 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
  >
    {theme === 'dark' ? <Sun className="w-4 h-4 text-amber-400" /> : <Moon className="w-4 h-4 text-blue-600" />}
    <span className="hidden sm:inline">{theme === 'dark' ? 'Light Mode' : 'Dark Navy'}</span>
  </button>
);
