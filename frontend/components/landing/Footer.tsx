'use client';

import { OurChessLogo } from '@/components/ui/OurChessLogo';

export const Footer = () => {
  return (
    <footer className="w-full border-t border-[var(--border)] bg-[var(--surface)]/50 mt-8 sm:mt-12">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8 sm:py-12 flex flex-col md:flex-row items-center justify-between gap-5 sm:gap-6 text-center md:text-left">
        <div className="flex flex-col items-center md:items-start gap-1.5">
          <a href="#" aria-label="Our Chess home">
            <OurChessLogo compact />
          </a>
          <p className="text-[11px] sm:text-xs text-[var(--text-muted)]">
            Play live chess with friends, voice chat, and spectators.
          </p>
        </div>

        <div className="flex flex-wrap items-center justify-center gap-3.5 sm:gap-5 text-[11px] sm:text-xs font-bold text-[var(--text-muted)]">
          <a href="#play" className="hover:text-[var(--text)] transition-colors">
            Play Now
          </a>
          <a href="#showcase" className="hover:text-[var(--text)] transition-colors">
            Live Experience
          </a>
          <a href="#features" className="hover:text-[var(--text)] transition-colors">
            Features
          </a>
          <a href="#pieces" className="hover:text-[var(--text)] transition-colors">
            Piece Guide
          </a>
          <span className="text-[var(--text-muted)]/60 font-medium">
            © 2026 Our Chess. Play Fair.
          </span>
        </div>
      </div>
    </footer>
  );
};
