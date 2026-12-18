import type { Metadata } from 'next';
import Link from 'next/link';
import { ArrowRight, Eye, MessageSquare, Smile, Swords } from 'lucide-react';
import { SeoPageShell } from '@/components/seo/SeoPageShell';
import { JsonLd } from '@/components/seo/JsonLd';
import { LiveWatchClient } from '@/components/seo/LiveWatchClient';
import { buildBreadcrumbSchema, SITE_URL } from '@/lib/seo/siteConfig';

export const metadata: Metadata = {
  title: 'Watch Live Chess Matches Online — Spectate Games in Real Time',
  description:
    'Watch live Bullet, Blitz, and Rapid chess games in real time on Our Chess. Join any match as a spectator with live clock updates, match chat, and king emotes.',
  alternates: {
    canonical: `${SITE_URL}/watch`,
  },
};

const SPECTATOR_PERKS = [
  {
    Icon: Eye,
    title: 'Real-Time Move & Clock Sync',
    desc: 'Every move, capture, check, and ticking clock updates live with zero manual refreshing.',
  },
  {
    Icon: MessageSquare,
    title: 'Live Spectator Chat',
    desc: 'Join the room side chat without interrupting players on the board.',
  },
  {
    Icon: Smile,
    title: 'King Emotes & Reactions',
    desc: 'Send live king reactions when a player pulls off a brilliant sacrifice or blunder.',
  },
];

export default function WatchLivePage() {
  return (
    <SeoPageShell breadcrumbs={[{ label: 'Watch Live Chess' }]}>
      <JsonLd
        data={buildBreadcrumbSchema([
          { name: 'Home', url: '/' },
          { name: 'Watch Live Chess', url: '/watch' },
        ])}
      />

      <div className="space-y-6 sm:space-y-8">
        <section
          className="rounded-2xl sm:rounded-[2rem] border border-[var(--border)] bg-[var(--surface)] p-5 sm:p-9"
          style={{ boxShadow: 'var(--card-shadow)' }}
        >
          <span className="text-[10px] sm:text-[11px] font-extrabold uppercase tracking-[0.2em] text-[var(--lime-text)] block mb-2">
            Real-Time Spectator Arena
          </span>
          <h1 className="text-[1.85rem] sm:text-5xl font-black tracking-[-0.03em] text-[var(--text)] leading-[1.06]">
            Watch Live{' '}
            <span className="inline-block px-2.5 sm:px-3.5 py-0.5 rounded-xl bg-[#d4ff00] text-zinc-950 border border-[var(--lime-btn-border)]">
              Chess Matches.
            </span>
          </h1>
          <p className="mt-3 text-[13px] sm:text-base text-[var(--text-muted)] font-medium leading-relaxed max-w-3xl">
            Discover active multiplayer games happening right now on Our Chess. Jump into any live
            board as a spectator—track player ELOs, watch 3D capture battles, and react live.
          </p>
          <div className="mt-5 sm:mt-6 flex flex-col sm:flex-row flex-wrap gap-2.5 sm:gap-3">
            <Link
              href="/#play"
              className="inline-flex items-center justify-center gap-2 px-5 py-3 rounded-2xl bg-[#d4ff00] hover:bg-[#c2ea00] border border-[var(--lime-btn-border)] text-zinc-950 font-black text-xs uppercase tracking-wider shadow w-full sm:w-auto"
            >
              <Swords className="w-4 h-4 stroke-[2.5]" />
              <span>Start Playing</span>
            </Link>
            <Link
              href="/?tab=join#play"
              className="inline-flex items-center justify-center gap-2 px-5 py-3 rounded-2xl bg-[var(--bg)] hover:border-[var(--lime-btn-border)] border border-[var(--border)] text-xs font-extrabold text-[var(--text)] w-full sm:w-auto"
            >
              <span>Enter Room Code</span>
              <ArrowRight className="w-3.5 h-3.5 text-[var(--lime-text)]" />
            </Link>
          </div>
        </section>

        <LiveWatchClient />

        <section className="grid grid-cols-1 md:grid-cols-3 gap-3.5 sm:gap-4">
          {SPECTATOR_PERKS.map(({ Icon, title, desc }) => (
            <div
              key={title}
              className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-5 space-y-2.5"
            >
              <span className="w-9 h-9 rounded-xl bg-[var(--lime-dim)] border border-[var(--lime-btn-border)]/45 flex items-center justify-center text-[var(--lime-text)]">
                <Icon className="w-4 h-4" />
              </span>
              <h2 className="text-base font-black text-[var(--text)]">{title}</h2>
              <p className="text-xs sm:text-sm text-[var(--text-muted)] leading-relaxed">{desc}</p>
            </div>
          ))}
        </section>
      </div>
    </SeoPageShell>
  );
}
