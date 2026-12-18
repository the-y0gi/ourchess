'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  ArrowRight,
  BarChart3,
  BookOpen,
  Eye,
  Info,
  Menu,
  Moon,
  Puzzle,
  Sun,
  Swords,
  X,
} from 'lucide-react';
import { OurChessLogo } from '@/components/ui/OurChessLogo';
import { ThemeToggle } from '@/components/ui/ThemeToggle';
import { useTheme } from '@/context/ThemeContext';

const NAV_ITEMS = [
  { href: '/play', label: 'Play Modes', sub: 'Bullet, Blitz, Voice & 3D', Icon: Swords },
  { href: '/puzzles', label: 'Puzzles', sub: 'Mate in 2, 3 & 4+ tactics', Icon: Puzzle },
  { href: '/openings', label: 'Openings', sub: 'ECO lines & ideas', Icon: BookOpen },
  { href: '/analyze', label: 'Analyzer', sub: 'Free Stockfish 19 coach', Icon: BarChart3 },
  { href: '/watch', label: 'Watch Live', sub: 'Spectate active games', Icon: Eye },
  { href: '/about', label: 'About', sub: 'How Our Chess works', Icon: Info },
];

export function SeoHeaderNav() {
  const pathname = usePathname();
  const { theme, toggleTheme } = useTheme();
  const [mobileOpen, setMobileOpen] = useState(false);
  const headerRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    if (!mobileOpen) return;
    const onPointerDown = (e: PointerEvent) => {
      if (headerRef.current && !headerRef.current.contains(e.target as Node)) {
        setMobileOpen(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMobileOpen(false);
    };
    document.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [mobileOpen]);

  const isActivePath = (href: string) =>
    pathname === href || (href !== '/' && pathname?.startsWith(`${href}/`));

  return (
    <>
      {mobileOpen && (
        <div
          aria-hidden="true"
          onClick={() => setMobileOpen(false)}
          className={`md:hidden fixed inset-0 z-40 backdrop-blur-sm ${
            theme === 'dark' ? 'bg-black/70' : 'bg-zinc-950/35'
          }`}
        />
      )}

      <header
        ref={headerRef}
        className="sticky top-0 z-50 border-b border-[var(--border)] bg-[var(--surface)]/92 backdrop-blur-xl"
      >
        <div className="max-w-7xl mx-auto px-3.5 sm:px-6 py-2.5 sm:py-3 flex items-center justify-between gap-2 relative z-50">
          <Link href="/" aria-label="Our Chess home" className="shrink-0">
            <OurChessLogo compact />
          </Link>

          <nav
            aria-label="Primary navigation"
            className="hidden md:flex items-center gap-1 px-1.5 py-1 rounded-full bg-[var(--bg)] border border-[var(--border)]"
          >
            {NAV_ITEMS.slice(0, 5).map((item) => {
              const active = isActivePath(item.href);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={`px-3.5 py-1.5 rounded-full text-xs font-extrabold transition-colors whitespace-nowrap ${
                    active
                      ? 'bg-[#d4ff00] text-zinc-950 border border-[var(--lime-btn-border)] shadow-xs'
                      : 'text-[var(--text-muted)] hover:text-[var(--text)] hover:bg-[var(--surface-hover)]'
                  }`}
                >
                  {item.label}
                </Link>
              );
            })}
          </nav>

          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            <div className="hidden sm:block">
              <ThemeToggle />
            </div>

            <Link
              href="/#play"
              className="inline-flex items-center gap-1.5 px-3 sm:px-3.5 py-2 rounded-xl bg-[#d4ff00] hover:bg-[#c2ea00] border border-[var(--lime-btn-border)] text-zinc-950 text-[11px] sm:text-xs font-black uppercase tracking-wider shadow-sm transition-transform active:scale-[0.98] whitespace-nowrap"
            >
              <Swords className="w-3.5 h-3.5 stroke-[2.5]" />
              <span>Play Live</span>
            </Link>

            <button
              type="button"
              onClick={() => setMobileOpen((v) => !v)}
              aria-expanded={mobileOpen}
              aria-label={mobileOpen ? 'Close navigation menu' : 'Open navigation menu'}
              className="md:hidden flex items-center justify-center p-2 rounded-xl bg-[var(--bg)] border border-[var(--border)] text-[var(--text)] hover:border-[var(--lime-btn-border)] cursor-pointer transition-colors"
            >
              {mobileOpen ? <X className="w-4 h-4 stroke-[2.2]" /> : <Menu className="w-4 h-4" />}
            </button>
          </div>
        </div>

        {/* Mobile Sheet Drawer */}
        {mobileOpen && (
          <div
            role="dialog"
            aria-label="Mobile navigation menu"
            className="md:hidden absolute inset-x-0 top-full z-50 max-h-[calc(100dvh-4rem)] overflow-y-auto bg-[var(--surface)] border-b border-[var(--border)] rounded-b-3xl px-4 pt-3 pb-4 space-y-3 shadow-2xl"
          >
            <nav className="grid grid-cols-2 gap-2">
              {NAV_ITEMS.map(({ href, label, sub, Icon }) => {
                const active = isActivePath(href);
                return (
                  <Link
                    key={href}
                    href={href}
                    onClick={() => setMobileOpen(false)}
                    className={`flex items-center gap-2.5 p-2.5 rounded-2xl border transition-colors ${
                      active
                        ? 'bg-[var(--lime-dim)] border-[#d4ff00]'
                        : 'bg-[var(--bg)] border-[var(--border)] hover:border-[var(--lime-btn-border)]'
                    }`}
                  >
                    <span
                      className={`w-8 h-8 rounded-xl flex items-center justify-center shrink-0 ${
                        active
                          ? 'bg-[#d4ff00] text-zinc-950'
                          : 'bg-[var(--surface)] border border-[var(--border)] text-[var(--lime-text)]'
                      }`}
                    >
                      <Icon className="w-4 h-4" />
                    </span>
                    <div className="min-w-0">
                      <p className="text-xs font-extrabold text-[var(--text)] leading-tight truncate">
                        {label}
                      </p>
                      <p className="text-[10px] font-medium text-[var(--text-muted)] leading-tight mt-0.5 truncate">
                        {sub}
                      </p>
                    </div>
                  </Link>
                );
              })}
            </nav>

            <div className="grid grid-cols-2 gap-2 pt-2 border-t border-[var(--border)]">
              <button
                type="button"
                onClick={toggleTheme}
                className="flex items-center gap-2.5 px-3 py-2.5 rounded-2xl bg-[var(--bg)] border border-[var(--border)] hover:border-[var(--lime-btn-border)] transition-colors cursor-pointer text-left"
              >
                {theme === 'dark' ? (
                  <Moon className="w-4 h-4 text-[var(--lime-text)] shrink-0" />
                ) : (
                  <Sun className="w-4 h-4 text-amber-500 shrink-0" />
                )}
                <div className="min-w-0">
                  <p className="text-xs font-extrabold text-[var(--text)] leading-tight">Theme</p>
                  <p className="text-[10px] font-medium text-[var(--text-muted)] leading-tight mt-0.5">
                    {theme === 'dark' ? 'Dark Mode' : 'Light Mode'}
                  </p>
                </div>
              </button>

              <Link
                href="/#play"
                onClick={() => setMobileOpen(false)}
                className="flex items-center justify-between gap-2 px-3 py-2.5 rounded-2xl bg-[#d4ff00] border border-[var(--lime-btn-border)] text-zinc-950 font-black text-xs uppercase tracking-wider"
              >
                <span>Play Arena</span>
                <ArrowRight className="w-4 h-4 stroke-[2.5] shrink-0" />
              </Link>
            </div>
          </div>
        )}
      </header>
    </>
  );
}
