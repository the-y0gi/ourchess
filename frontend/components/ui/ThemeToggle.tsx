'use client';

import { useTheme } from '@/context/ThemeContext';
import { Sun, Moon } from 'lucide-react';

export const ThemeToggle = () => {
  const { theme, toggleTheme } = useTheme();

  return (
    <button
      onClick={toggleTheme}
      title={theme === 'dark' ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
      className="relative flex items-center justify-center p-2 rounded-xl transition-all duration-200 border bg-surface border-border text-foreground hover:border-lime hover:text-lime shadow-sm"
      aria-label="Toggle theme"
    >
      {theme === 'dark' ? (
        <Sun className="w-4 h-4 text-[#d4ff00] transition-transform hover:rotate-45" />
      ) : (
        <Moon className="w-4 h-4 text-slate-800 transition-transform hover:-rotate-12" />
      )}
    </button>
  );
};
