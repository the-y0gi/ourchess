import type { Metadata } from 'next';
import Link from 'next/link';
import { ArrowRight, BarChart3, Box, Check, Mic, Minus, ShieldCheck, Users } from 'lucide-react';
import { SeoPageShell } from '@/components/seo/SeoPageShell';
import { JsonLd } from '@/components/seo/JsonLd';
import {
  buildBreadcrumbSchema,
  COMPARISON_ROWS,
  SITE_DESCRIPTION,
  SITE_URL,
} from '@/lib/seo/siteConfig';

export const metadata: Metadata = {
  title: 'About Our Chess — Live Voice Chess, 3D Captures & Stockfish 19',
  description:
    'Learn how Our Chess lets you play free online chess in any browser with built-in live voice chat, 0.16x 3D capture showdowns, spectator rooms, and Stockfish 19 game reviews.',
  alternates: {
    canonical: `${SITE_URL}/about`,
  },
};

const PILLARS = [
  {
    num: '01',
    Icon: Mic,
    title: 'Built-In Live Voice Chat',
    body: 'Talk directly with your opponent inside your match room with a 1-click mic button and live speaking indicator—no extra app required.',
    accent: false,
  },
  {
    num: '02',
    Icon: Box,
    title: '0.16x 3D Capture Showdowns',
    body: 'Every capture and checkmate bursts into a sculpted slow-motion 3D piece battle while keeping the main board crystal clear for quick moves.',
    accent: true,
  },
  {
    num: '03',
    Icon: Users,
    title: 'Friends, Spectators & Pause/Resume',
    body: 'Play immediately as a guest or sign in with Google to add friends, send direct challenges, watch live games, and resume paused matches.',
    accent: false,
  },
  {
    num: '04',
    Icon: BarChart3,
    title: 'Free Stockfish 19 Game Coach',
    body: 'Get full move-by-move accuracy scores, opening names, and missed-tactic coaching right inside your browser at zero cost.',
    accent: true,
  },
];

export default function AboutPage() {
  return (
    <SeoPageShell breadcrumbs={[{ label: 'About Our Chess' }]}>
      <JsonLd
        data={buildBreadcrumbSchema([
          { name: 'Home', url: '/' },
          { name: 'About', url: '/about' },
        ])}
      />

      <article className="space-y-8">
        <div
          className="rounded-2xl sm:rounded-[2rem] border border-[var(--border)] bg-[var(--surface)] p-5 sm:p-9"
          style={{ boxShadow: 'var(--card-shadow)' }}
        >
          <span className="text-[10px] sm:text-[11px] font-extrabold uppercase tracking-[0.2em] text-[var(--lime-text)] block mb-2">
            Platform Overview
          </span>
          <h1 className="text-[1.85rem] sm:text-5xl font-black tracking-[-0.03em] text-[var(--text)] leading-[1.06]">
            About{' '}
            <span className="inline-block px-2.5 sm:px-3.5 py-0.5 rounded-xl bg-[#d4ff00] text-zinc-950 border border-[var(--lime-btn-border)]">
              Our Chess.
            </span>
          </h1>
          <p className="mt-3 sm:mt-4 text-[13px] sm:text-base text-[var(--text-muted)] font-medium leading-relaxed max-w-3xl">
            {SITE_DESCRIPTION}
          </p>
          <div className="mt-5 sm:mt-6 flex flex-col sm:flex-row flex-wrap gap-2.5 sm:gap-3">
            <Link
              href="/#play"
              className="inline-flex items-center justify-center gap-2 px-5 py-3 rounded-2xl bg-[#d4ff00] hover:bg-[#c2ea00] border border-[var(--lime-btn-border)] text-zinc-950 font-black text-xs uppercase tracking-wider shadow w-full sm:w-auto"
            >
              <span>Start Playing Free</span>
              <ArrowRight className="w-4 h-4 stroke-[2.5]" />
            </Link>
            <Link
              href="/analyze"
              className="inline-flex items-center justify-center gap-2 px-5 py-3 rounded-2xl bg-[var(--bg)] hover:border-[var(--lime-btn-border)] border border-[var(--border)] text-xs font-extrabold text-[var(--text)] w-full sm:w-auto"
            >
              <span>Try Stockfish 19 Analyzer</span>
            </Link>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5 sm:gap-4">
          {PILLARS.map(({ num, Icon, title, body, accent }) => (
            <section
              key={title}
              className={`rounded-2xl sm:rounded-[1.75rem] p-5 flex flex-col justify-between gap-4 border ${
                accent
                  ? 'bg-[#d4ff00] text-zinc-950 border-[#d4ff00] shadow-xl shadow-[#d4ff00]/15'
                  : 'bg-[var(--surface)] text-[var(--text)] border-[var(--border)] shadow-lg'
              }`}
            >
              <div>
                <div className="flex items-center justify-between gap-2 mb-4">
                  <span
                    className={`w-9 h-9 rounded-xl flex items-center justify-center ${
                      accent
                        ? 'bg-zinc-950 text-[#d4ff00]'
                        : 'bg-[var(--lime-dim)] border border-[var(--lime-btn-border)]/45 text-[var(--lime-text)]'
                    }`}
                  >
                    <Icon className="w-4 h-4" />
                  </span>
                  <span
                    className={`text-xs font-mono font-black ${
                      accent ? 'text-zinc-950/70' : 'text-[var(--lime-text)]'
                    }`}
                  >
                    {num}
                  </span>
                </div>
                <h2 className="text-base sm:text-lg font-black leading-snug">{title}</h2>
                <p
                  className={`mt-2 text-xs sm:text-[13px] leading-relaxed font-medium ${
                    accent ? 'text-zinc-900/90' : 'text-[var(--text-muted)]'
                  }`}
                >
                  {body}
                </p>
              </div>
            </section>
          ))}
        </div>

        <section className="space-y-4">
          <h2 className="text-xl sm:text-2xl font-black tracking-tight text-[var(--text)]">
            How Our Chess Compares
          </h2>

          <div className="grid grid-cols-1 gap-2.5 md:hidden">
            {COMPARISON_ROWS.map((row) => (
              <div
                key={row.feature}
                className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4 space-y-2.5"
              >
                <p className="text-xs font-black uppercase tracking-wide text-[var(--text)]">
                  {row.feature}
                </p>
                <div className="rounded-xl bg-[var(--lime-dim)] border border-[var(--lime-btn-border)]/45 px-3 py-2 flex items-start gap-2">
                  <Check className="w-3.5 h-3.5 text-[var(--lime-text)] shrink-0 mt-0.5 stroke-[2.75]" />
                  <div className="min-w-0">
                    <span className="text-[10px] font-black uppercase tracking-wider text-[var(--lime-text)] block">
                      Our Chess
                    </span>
                    <span className="text-xs font-bold text-[var(--text)]">{row.ourChess}</span>
                  </div>
                </div>
                <div className="rounded-xl bg-[var(--bg)] border border-[var(--border)] px-3 py-2 flex items-start gap-2">
                  <Minus className="w-3.5 h-3.5 text-[var(--text-muted)] shrink-0 mt-0.5" />
                  <div className="min-w-0">
                    <span className="text-[10px] font-bold uppercase tracking-wider text-[var(--text-muted)] block">
                      Traditional Sites
                    </span>
                    <span className="text-xs text-[var(--text-muted)]">{row.traditional}</span>
                  </div>
                </div>
              </div>
            ))}
          </div>

          <div className="hidden md:block overflow-hidden rounded-3xl border border-[var(--border)] bg-[var(--surface)]">
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="border-b border-[var(--border)] bg-[var(--bg)]">
                  <th className="py-4 px-6 font-extrabold text-[var(--text)]">Capability</th>
                  <th className="py-4 px-6 font-black text-[var(--lime-text)] bg-[var(--lime-dim)]/55">
                    Our Chess
                  </th>
                  <th className="py-4 px-6 font-bold text-[var(--text-muted)]">
                    Traditional Chess Sites
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border)]">
                {COMPARISON_ROWS.map((row) => (
                  <tr key={row.feature}>
                    <td className="py-3.5 px-6 font-bold text-[var(--text)]">{row.feature}</td>
                    <td className="py-3.5 px-6 font-semibold text-[var(--text)] bg-[var(--lime-dim)]/25">
                      {row.ourChess}
                    </td>
                    <td className="py-3.5 px-6 text-[var(--text-muted)]">{row.traditional}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        <section className="rounded-2xl sm:rounded-3xl border border-[var(--border)] bg-[var(--surface)] p-5 sm:p-6 flex items-start gap-3.5">
          <span className="w-9 h-9 rounded-xl bg-[var(--lime-dim)] border border-[var(--lime-btn-border)]/45 flex items-center justify-center text-[var(--lime-text)] shrink-0">
            <ShieldCheck className="w-5 h-5" />
          </span>
          <div>
            <h2 className="text-base font-black text-[var(--text)]">Fair Play &amp; Privacy</h2>
            <p className="mt-1 text-xs sm:text-sm text-[var(--text-muted)] leading-relaxed">
              Every match uses official chess rules and synced game clocks to keep games fair. Voice
              chat only turns on when you tap the mic button, and Stockfish 19 analysis runs
              privately right inside your browser. Read our full{' '}
              <Link href="/privacy" className="font-bold text-[var(--lime-text)] hover:underline">
                Privacy Policy
              </Link>{' '}
              and{' '}
              <Link href="/terms" className="font-bold text-[var(--lime-text)] hover:underline">
                Terms &amp; Conditions
              </Link>
              .
            </p>
          </div>
        </section>
      </article>
    </SeoPageShell>
  );
}
