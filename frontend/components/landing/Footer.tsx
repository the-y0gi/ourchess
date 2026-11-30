'use client';

import { Swords } from 'lucide-react';

export const Footer = () => {
  return (
    <footer className="w-full border-t border-[var(--border)] bg-[var(--surface)]/50 mt-12">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-12 flex flex-col md:flex-row items-center justify-between gap-6">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-xl bg-[#d4ff00] border border-[var(--lime-btn-border)] flex items-center justify-center text-zinc-950">
            <Swords className="w-4 h-4 stroke-[2.5]" />
          </div>
          <div>
            <span className="font-black text-xl tracking-tight">
              Our Chess
              <span
                className="inline-block w-2 h-2 rounded-full bg-[#d4ff00] ml-0.5"
                style={{ border: '1px solid var(--dot-accent-border)' }}
              />
            </span>
            <p className="text-xs text-[var(--text-muted)]">
              Play live chess with friends, voice chat, and spectators.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-center gap-5 text-xs font-bold text-[var(--text-muted)]">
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
