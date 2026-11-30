'use client';

import { useState, useEffect } from 'react';
import { ThemeToggle } from '@/components/ui/ThemeToggle';
import { SoundToggle } from '@/components/ui/SoundToggle';
import { SpiralKing } from '@/components/board/SpiralChessPieces';
import { User } from 'lucide-react';

interface NavbarProps {
  isConnected: boolean;
  username: string;
  onUsernameChange: (name: string) => void;
}

export const Navbar = ({ isConnected, username, onUsernameChange }: NavbarProps) => {
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 20);
    window.addEventListener('scroll', onScroll);
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  return (
    <header
      className={`sticky top-0 z-50 w-full transition-all duration-300 ${
        scrolled
          ? 'border-b border-[var(--border)] bg-[var(--surface)]/85 backdrop-blur-xl py-2.5 sm:py-3 shadow-lg shadow-black/5'
          : 'border-b border-transparent bg-transparent py-2.5 sm:py-3.5'
      }`}
    >
      <div className="max-w-7xl mx-auto px-3 sm:px-6 flex items-center justify-between gap-2 sm:gap-4">
        {/* Brand Lockup */}
        <a href="#" className="flex items-center gap-2 sm:gap-2.5 group shrink-0">
          <div className="w-8 h-8 sm:w-10 sm:h-10 rounded-xl sm:rounded-2xl bg-[#d4ff00] border border-[var(--lime-btn-border)] flex items-center justify-center shadow-md shadow-[#d4ff00]/20 transition-transform group-hover:scale-105">
            <div className="w-5 h-5 sm:w-7 sm:h-7">
              <SpiralKing color="b" />
            </div>
          </div>
          <div className="flex items-baseline">
            <span className="font-black text-lg sm:text-2xl tracking-tight text-[var(--text)] whitespace-nowrap">
              Our Chess
              <span
                className="inline-block w-2 h-2 rounded-full bg-[#d4ff00] ml-0.5"
                style={{ border: '1px solid var(--dot-accent-border)' }}
              />
            </span>
          </div>
        </a>

        {/* Navigation Links (Desktop) */}
        <nav className="hidden md:flex items-center gap-1 px-2 py-1 rounded-full bg-[var(--surface)]/95 border border-[var(--border)] backdrop-blur-md shadow-sm">
          <a
            href="#play"
            className="px-4 py-1.5 rounded-full text-xs font-bold text-[var(--text-muted)] hover:text-[var(--text)] hover:bg-[var(--surface-hover)] transition-colors"
          >
            Play
          </a>
          <a
            href="#showcase"
            className="px-4 py-1.5 rounded-full text-xs font-bold text-[var(--text-muted)] hover:text-[var(--text)] hover:bg-[var(--surface-hover)] transition-colors"
          >
            Experience
          </a>
          <a
            href="#features"
            className="px-4 py-1.5 rounded-full text-xs font-bold text-[var(--text-muted)] hover:text-[var(--text)] hover:bg-[var(--surface-hover)] transition-colors"
          >
            Features
          </a>
          <a
            href="#pieces"
            className="px-4 py-1.5 rounded-full text-xs font-bold text-[var(--text-muted)] hover:text-[var(--text)] hover:bg-[var(--surface-hover)] transition-colors"
          >
            Pieces
          </a>
        </nav>

        {/* Right Controls */}
        <div className="flex items-center gap-1.5 sm:gap-2.5">
          {/* Server Live Status Pill */}
          <div className="hidden sm:flex items-center gap-2 text-xs font-bold px-3 py-1.5 rounded-full bg-[var(--surface)] border border-[var(--border)] shadow-sm">
            <span
              className={`w-2 h-2 rounded-full ${isConnected ? 'animate-pulse' : 'bg-rose-500'}`}
              style={isConnected ? { backgroundColor: 'var(--dot-live)' } : undefined}
            />
            <span className="text-[var(--text-muted)] text-[11px]">
              {isConnected ? 'Arena Open' : 'Connecting...'}
            </span>
          </div>

          {/* Player Handle Input */}
          <div className="relative flex items-center">
            <User className="w-3 h-3 sm:w-3.5 sm:h-3.5 text-[var(--text-muted)] absolute left-2.5 sm:left-3 pointer-events-none" />
            <input
              type="text"
              value={username}
              onChange={(e) => onUsernameChange(e.target.value)}
              placeholder="Handle"
              maxLength={18}
              className="w-24 sm:w-36 pl-7 sm:pl-8 pr-2 sm:pr-3 py-1.5 text-[11px] sm:text-xs font-semibold bg-[var(--surface)] border border-[var(--border)] rounded-xl focus:border-[#d4ff00] focus:outline-none text-[var(--text)] shadow-sm transition-colors"
            />
          </div>

          <SoundToggle />
          <ThemeToggle />
        </div>
      </div>
    </header>
  );
};
