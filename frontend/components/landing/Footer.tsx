'use client';

import Link from 'next/link';
import { OurChessLogo } from '@/components/ui/OurChessLogo';

const FOOTER_GROUPS = [
  {
    heading: 'Play Arena',
    links: [
      { href: '/play', label: 'All Game Modes' },
      { href: '/play/friends', label: 'Play with Friends' },
      { href: '/play/voice', label: 'Voice Chat Chess' },
      { href: '/play/3d', label: '3D Capture Chess' },
      { href: '/watch', label: 'Watch Live' },
    ],
  },
  {
    heading: 'Train & Analyze',
    links: [
      { href: '/puzzles', label: 'Hard Puzzles' },
      { href: '/openings', label: 'Chess Openings' },
      { href: '/analyze', label: 'Game Analyzer' },
      { href: '/play/bullet', label: '1m Bullet' },
      { href: '/play/rapid', label: '10m & 15|10 Rapid' },
    ],
  },
  {
    heading: 'Platform & Legal',
    links: [
      { href: '/about', label: 'About Our Chess' },
      { href: '/privacy', label: 'Privacy Policy' },
      { href: '/terms', label: 'Terms & Conditions' },
    ],
  },
];

export const Footer = () => {
  return (
    <footer className="w-full border-t border-[var(--border)] bg-[var(--surface)]/70">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8 sm:py-12">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-7 sm:gap-8">
          <div className="md:col-span-5 flex flex-col items-start gap-2.5">
            <Link href="/" aria-label="Our Chess home">
              <OurChessLogo compact />
            </Link>
            <p className="text-xs sm:text-sm text-[var(--text-muted)] leading-relaxed max-w-sm">
              Play free online chess with friends, talk live while you play, witness 0.16x 3D
              capture showdowns, and review games with Stockfish 19.
            </p>
            <div className="flex flex-wrap gap-1.5 pt-1">
              {['Bullet', 'Blitz', 'Rapid', 'Live Voice Chat', '3D Captures'].map((tag) => (
                <span
                  key={tag}
                  className="text-[10px] font-bold px-2.5 py-0.5 rounded-full bg-[var(--bg)] border border-[var(--border)] text-[var(--text-muted)]"
                >
                  {tag}
                </span>
              ))}
            </div>
          </div>

          <div className="md:col-span-7 grid grid-cols-2 sm:grid-cols-3 gap-6 sm:gap-8">
            {FOOTER_GROUPS.map((group) => (
              <div key={group.heading} className="space-y-3">
                <p className="text-[10px] sm:text-[11px] font-extrabold uppercase tracking-[0.18em] text-[var(--lime-text)]">
                  {group.heading}
                </p>
                <ul className="space-y-2">
                  {group.links.map((item) => (
                    <li key={item.href}>
                      <Link
                        href={item.href}
                        className="text-xs sm:text-sm font-bold text-[var(--text-muted)] hover:text-[var(--text)] transition-colors inline-block py-0.5"
                      >
                        {item.label}
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </div>

        <div className="mt-8 pt-5 border-t border-[var(--border)]/70 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2.5 text-[11px] text-[var(--text-muted)]/80">
          <span>Play in Any Browser · No Download · Guest or Google Sign-In</span>
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
            <Link href="/privacy" className="font-semibold hover:text-[var(--text)] transition-colors">
              Privacy Policy
            </Link>
            <span aria-hidden="true">·</span>
            <Link href="/terms" className="font-semibold hover:text-[var(--text)] transition-colors">
              Terms &amp; Conditions
            </Link>
            <span aria-hidden="true">·</span>
            <span className="font-semibold">© 2026 Our Chess. Play Fair.</span>
          </div>
        </div>
      </div>
    </footer>
  );
};
