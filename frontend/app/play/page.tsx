import type { Metadata } from 'next';
import Link from 'next/link';
import { ArrowRight, ArrowUpRight, Box, Clock, Mic, Swords, Users, Zap } from 'lucide-react';
import { SeoPageShell } from '@/components/seo/SeoPageShell';
import { JsonLd } from '@/components/seo/JsonLd';
import {
  buildBreadcrumbSchema,
  PLAY_MODE_GUIDES,
  SITE_URL,
} from '@/lib/seo/siteConfig';

export const metadata: Metadata = {
  title: 'Play Online Chess Modes — Bullet, Blitz, Rapid, Friends & Voice Chat',
  description:
    'Explore all multiplayer chess modes on Our Chess: 1-min Bullet, 3-min & 5-min Blitz, 10-min & 15+10 Rapid, 1-click private friend rooms, built-in live voice chat, and 3D capture battles.',
  alternates: {
    canonical: `${SITE_URL}/play`,
  },
};

const ICON_BY_SLUG = {
  bullet: Zap,
  blitz: Clock,
  rapid: Swords,
  friends: Users,
  voice: Mic,
  '3d': Box,
} as const;

export default function PlayModesIndexPage() {
  const breadcrumbs = [{ label: 'Play Modes' }];

  return (
    <SeoPageShell breadcrumbs={breadcrumbs}>
      <JsonLd
        data={buildBreadcrumbSchema([
          { name: 'Home', url: '/' },
          { name: 'Play Modes', url: '/play' },
        ])}
      />

      <section className="space-y-8 sm:space-y-10">
        <div
          className="rounded-2xl sm:rounded-[2rem] border border-[var(--border)] bg-[var(--surface)] p-5 sm:p-9"
          style={{ boxShadow: 'var(--card-shadow)' }}
        >
          <span className="text-[10px] sm:text-[11px] font-extrabold uppercase tracking-[0.2em] text-[var(--lime-text)] block mb-2">
            Every Pace &amp; Playstyle
          </span>
          <h1 className="text-[1.85rem] sm:text-5xl font-black tracking-[-0.03em] text-[var(--text)] leading-[1.06]">
            Play Online Chess{' '}
            <span className="inline-block px-2.5 sm:px-3.5 py-0.5 rounded-xl bg-[#d4ff00] text-zinc-950 border border-[var(--lime-btn-border)]">
              Your Way.
            </span>
          </h1>
          <p className="mt-3 sm:mt-4 text-[13px] sm:text-base text-[var(--text-muted)] font-medium leading-relaxed max-w-3xl">
            Pick your exact clock speed or social mode. Jump into instant 1v1 matchmaking, create a
            1-click invite link for friends, turn on built-in live voice chat, or play with 0.16x
            slow-motion 3D captures.
          </p>

          <div className="mt-5 sm:mt-6 flex flex-col sm:flex-row flex-wrap gap-2.5 sm:gap-3">
            <Link
              href="/#play"
              className="inline-flex items-center justify-center gap-2 px-5 py-3 rounded-2xl bg-[#d4ff00] hover:bg-[#c2ea00] border border-[var(--lime-btn-border)] text-zinc-950 font-black text-xs uppercase tracking-wider shadow-lg shadow-[#d4ff00]/15 w-full sm:w-auto"
            >
              <Zap className="w-4 h-4 stroke-[2.5]" />
              <span>Launch Play Console</span>
            </Link>
            <Link
              href="/watch"
              className="inline-flex items-center justify-center gap-2 px-5 py-3 rounded-2xl bg-[var(--bg)] hover:border-[var(--lime-btn-border)] border border-[var(--border)] text-xs font-extrabold text-[var(--text)] w-full sm:w-auto"
            >
              <span>Watch Live Games</span>
              <ArrowRight className="w-3.5 h-3.5 text-[var(--lime-text)]" />
            </Link>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5 sm:gap-5">
          {PLAY_MODE_GUIDES.map((guide, idx) => {
            const Icon = ICON_BY_SLUG[guide.slug];
            const isLime = idx % 2 === 1;
            return (
              <Link
                key={guide.slug}
                href={`/play/${guide.slug}`}
                className={`group rounded-2xl sm:rounded-[1.75rem] p-5 sm:p-6 transition-all hover:-translate-y-1 flex flex-col justify-between gap-5 border ${
                  isLime
                    ? 'bg-[#d4ff00] text-zinc-950 border-[#d4ff00] shadow-xl shadow-[#d4ff00]/15'
                    : 'bg-[var(--surface)] text-[var(--text)] border-[var(--border)] hover:border-[#d4ff00]/75 shadow-lg'
                }`}
              >
                <div>
                  <div className="flex items-center justify-between gap-2 mb-4">
                    <span
                      className={`w-10 h-10 rounded-xl flex items-center justify-center ${
                        isLime
                          ? 'bg-zinc-950 text-[#d4ff00]'
                          : 'bg-[var(--lime-dim)] border border-[var(--lime-btn-border)]/45 text-[var(--lime-text)]'
                      }`}
                    >
                      <Icon className="w-5 h-5" />
                    </span>
                    <span
                      className={`text-[10px] font-extrabold uppercase tracking-[0.14em] px-2.5 py-1 rounded-full border ${
                        isLime
                          ? 'border-zinc-950/25 bg-zinc-950/8 text-zinc-950'
                          : 'border-[var(--border)] bg-[var(--bg)] text-[var(--text-muted)]'
                      }`}
                    >
                      {guide.badge}
                    </span>
                  </div>
                  <h2 className="text-lg sm:text-xl font-black tracking-tight">{guide.title}</h2>
                  <p
                    className={`mt-2 text-xs sm:text-sm leading-relaxed font-medium ${
                      isLime ? 'text-zinc-900/90' : 'text-[var(--text-muted)]'
                    }`}
                  >
                    {guide.summary}
                  </p>
                </div>

                <span
                  className={`inline-flex items-center justify-between gap-2 pt-3 border-t text-xs font-black uppercase tracking-wider ${
                    isLime ? 'border-zinc-950/15 text-zinc-950' : 'border-[var(--border)] text-[var(--lime-text)]'
                  }`}
                >
                  <span>Explore {guide.clockLabel}</span>
                  <ArrowUpRight className="w-4 h-4 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 transition-transform" />
                </span>
              </Link>
            );
          })}
        </div>
      </section>
    </SeoPageShell>
  );
}
