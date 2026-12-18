import type { Metadata } from 'next';
import Link from 'next/link';
import { ArrowRight, Swords } from 'lucide-react';
import { SeoPageShell } from '@/components/seo/SeoPageShell';
import { JsonLd } from '@/components/seo/JsonLd';
import { LiveHeroShowcase } from '@/components/landing/LiveHeroShowcase';
import { PuzzleDirectoryClient } from '@/components/seo/PuzzleDirectoryClient';
import { PUZZLE_CATALOG } from '@/lib/seo/contentCatalog';
import { buildBreadcrumbSchema, SITE_URL } from '@/lib/seo/siteConfig';

export const metadata: Metadata = {
  title: 'Hard Chess Puzzles Online Free — Mate in 2, 3 & 4+ Tactics',
  description:
    'Solve curated multi-move Mate-in-2, Mate-in-3, and Mate-in-4+ tactical chess puzzles online for free on Our Chess. Practice sacrifices, pins, deflections, and smothered mates.',
  alternates: {
    canonical: `${SITE_URL}/puzzles`,
  },
};

export default function PuzzlesIndexPage() {
  return (
    <SeoPageShell breadcrumbs={[{ label: 'Chess Puzzles' }]}>
      <JsonLd
        data={buildBreadcrumbSchema([
          { name: 'Home', url: '/' },
          { name: 'Chess Puzzles', url: '/puzzles' },
        ])}
      />

      <div className="space-y-8 sm:space-y-12">
        <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8 items-center">
          <div className="lg:col-span-6 space-y-4 sm:space-y-5">
            <span className="text-[10px] sm:text-[11px] font-extrabold uppercase tracking-[0.2em] text-[var(--lime-text)] block">
              Engine-Verified Tactics
            </span>
            <h1 className="text-[1.85rem] sm:text-5xl font-black tracking-[-0.03em] text-[var(--text)] leading-[1.06]">
              Hard Multi-Move{' '}
              <span className="inline-block px-2.5 sm:px-3.5 py-0.5 rounded-xl bg-[#d4ff00] text-zinc-950 border border-[var(--lime-btn-border)]">
                Chess Puzzles.
              </span>
            </h1>
            <p className="text-[13px] sm:text-base text-[var(--text-muted)] font-medium leading-relaxed">
              Train real calculation with {PUZZLE_CATALOG.length} curated combinations—Queen
              Sacrifices, Smothered Mates, Deflections, and 4-move forcing lines. Zero trivial
              1-movers.
            </p>

            <div className="flex flex-col sm:flex-row flex-wrap gap-2.5 sm:gap-3 pt-1">
              <Link
                href="/#play"
                className="inline-flex items-center justify-center gap-2 px-5 py-3 rounded-2xl bg-[#d4ff00] hover:bg-[#c2ea00] border border-[var(--lime-btn-border)] text-zinc-950 font-black text-xs uppercase tracking-wider shadow-lg shadow-[#d4ff00]/15 w-full sm:w-auto"
              >
                <Swords className="w-4 h-4 stroke-[2.5]" />
                <span>Play Live Match</span>
              </Link>
              <Link
                href="/analyze"
                className="inline-flex items-center justify-center gap-2 px-5 py-3 rounded-2xl bg-[var(--surface)] hover:border-[var(--lime-btn-border)] border border-[var(--border)] text-xs font-extrabold text-[var(--text)] w-full sm:w-auto"
              >
                <span>Analyze Position</span>
                <ArrowRight className="w-3.5 h-3.5 text-[var(--lime-text)]" />
              </Link>
            </div>
          </div>

          <div className="lg:col-span-6">
            <LiveHeroShowcase />
          </div>
        </section>

        <PuzzleDirectoryClient entries={PUZZLE_CATALOG} />
      </div>
    </SeoPageShell>
  );
}
