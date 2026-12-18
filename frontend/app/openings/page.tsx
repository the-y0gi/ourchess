import type { Metadata } from 'next';
import Link from 'next/link';
import { ArrowRight, Swords } from 'lucide-react';
import { SeoPageShell } from '@/components/seo/SeoPageShell';
import { JsonLd } from '@/components/seo/JsonLd';
import { OpeningsDirectoryClient } from '@/components/seo/OpeningsDirectoryClient';
import { OPENING_CATALOG } from '@/lib/seo/contentCatalog';
import { buildBreadcrumbSchema, SITE_URL } from '@/lib/seo/siteConfig';

export const metadata: Metadata = {
  title: 'Chess Openings Guide (ECO Theory, Moves & Strategy)',
  description:
    'Learn top chess openings step-by-step on Our Chess: Ruy Lopez, Italian Game, Sicilian Defense, French Defense, Caro-Kann, Queen’s Gambit, London System, and King’s Indian Defense.',
  alternates: {
    canonical: `${SITE_URL}/openings`,
  },
};

export default function OpeningsIndexPage() {
  return (
    <SeoPageShell breadcrumbs={[{ label: 'Chess Openings' }]}>
      <JsonLd
        data={buildBreadcrumbSchema([
          { name: 'Home', url: '/' },
          { name: 'Chess Openings', url: '/openings' },
        ])}
      />

      <div className="space-y-6 sm:space-y-8">
        <section
          className="rounded-2xl sm:rounded-[2rem] border border-[var(--border)] bg-[var(--surface)] p-5 sm:p-9"
          style={{ boxShadow: 'var(--card-shadow)' }}
        >
          <span className="text-[10px] sm:text-[11px] font-extrabold uppercase tracking-[0.2em] text-[var(--lime-text)] block mb-2">
            Step-by-Step Chess Openings
          </span>
          <h1 className="text-[1.85rem] sm:text-5xl font-black tracking-[-0.03em] text-[var(--text)] leading-[1.06]">
            Chess Openings{' '}
            <span className="inline-block px-2.5 sm:px-3.5 py-0.5 rounded-xl bg-[#d4ff00] text-zinc-950 border border-[var(--lime-btn-border)]">
              Explained.
            </span>
          </h1>
          <p className="mt-3 text-[13px] sm:text-base text-[var(--text-muted)] font-medium leading-relaxed max-w-3xl">
            Study {OPENING_CATALOG.length} classic chess openings with interactive move-by-move
            boards and practical ideas. Filter by first move or search any opening name below.
          </p>

          <div className="mt-5 sm:mt-6 flex flex-col sm:flex-row flex-wrap gap-2.5 sm:gap-3">
            <Link
              href="/#play"
              className="inline-flex items-center justify-center gap-2 px-5 py-3 rounded-2xl bg-[#d4ff00] hover:bg-[#c2ea00] border border-[var(--lime-btn-border)] text-zinc-950 font-black text-xs uppercase tracking-wider shadow w-full sm:w-auto"
            >
              <Swords className="w-4 h-4 stroke-[2.5]" />
              <span>Practice Live Now</span>
            </Link>
            <Link
              href="/analyze"
              className="inline-flex items-center justify-center gap-2 px-5 py-3 rounded-2xl bg-[var(--bg)] hover:border-[var(--lime-btn-border)] border border-[var(--border)] text-xs font-extrabold text-[var(--text)] w-full sm:w-auto"
            >
              <span>Detect Your Opening</span>
              <ArrowRight className="w-3.5 h-3.5 text-[var(--lime-text)]" />
            </Link>
          </div>
        </section>

        <OpeningsDirectoryClient entries={OPENING_CATALOG} />
      </div>
    </SeoPageShell>
  );
}
