import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ArrowLeft, ArrowRight, ChevronDown, Puzzle, Swords, Trophy } from 'lucide-react';
import { SeoPageShell } from '@/components/seo/SeoPageShell';
import { JsonLd } from '@/components/seo/JsonLd';
import { LiveHeroShowcase } from '@/components/landing/LiveHeroShowcase';
import { getPuzzleBySlug, PUZZLE_CATALOG } from '@/lib/seo/contentCatalog';
import { buildBreadcrumbSchema, SITE_URL } from '@/lib/seo/siteConfig';

export function generateStaticParams() {
  return PUZZLE_CATALOG.map((entry) => ({ slug: entry.slug }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const entry = getPuzzleBySlug(slug);
  if (!entry) return { title: 'Chess Puzzle Not Found' };

  const title = `${entry.puzzle.title} — ${entry.puzzle.goal} Chess Puzzle (${entry.puzzle.theme})`;
  return {
    title,
    description: entry.description,
    alternates: {
      canonical: `${SITE_URL}/puzzles/${entry.slug}`,
    },
    openGraph: {
      title: `${title} | Our Chess`,
      description: entry.description,
      url: `${SITE_URL}/puzzles/${entry.slug}`,
      images: ['/opengraph-image'],
    },
  };
}

export default async function PuzzleDetailPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const index = PUZZLE_CATALOG.findIndex((p) => p.slug === slug);
  if (index === -1) notFound();

  const entry = PUZZLE_CATALOG[index];
  const prevEntry = index > 0 ? PUZZLE_CATALOG[index - 1] : null;
  const nextEntry = index < PUZZLE_CATALOG.length - 1 ? PUZZLE_CATALOG[index + 1] : null;

  return (
    <SeoPageShell
      breadcrumbs={[
        { label: 'Chess Puzzles', href: '/puzzles' },
        { label: entry.puzzle.title },
      ]}
    >
      <JsonLd
        data={buildBreadcrumbSchema([
          { name: 'Home', url: '/' },
          { name: 'Chess Puzzles', url: '/puzzles' },
          { name: entry.puzzle.title, url: `/puzzles/${entry.slug}` },
        ])}
      />

      <article className="space-y-6">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8 items-start">
          {/* Interactive Board first on mobile for immediate tactile play */}
          <div className="order-1 lg:order-2 lg:col-span-6">
            <LiveHeroShowcase initialPuzzle={entry.puzzle} />
          </div>

          <div className="order-2 lg:order-1 lg:col-span-6 space-y-4 sm:space-y-5">
            <div
              className="rounded-2xl sm:rounded-3xl border border-[var(--border)] bg-[var(--surface)] p-5 sm:p-8 space-y-4"
              style={{ boxShadow: 'var(--card-shadow)' }}
            >
              <div className="flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center gap-1.5 text-[10px] font-extrabold uppercase tracking-[0.16em] px-3 py-1 rounded-full bg-[var(--lime-dim)] border border-[var(--lime-btn-border)]/45 text-[var(--lime-text)]">
                  <Puzzle className="w-3.5 h-3.5" />
                  <span>{entry.puzzle.goal}</span>
                </span>
                <span className="inline-flex items-center gap-1 text-[11px] font-mono font-bold px-2.5 py-1 rounded-full bg-[var(--bg)] border border-[var(--border)] text-[var(--text)]">
                  <Trophy className="w-3 h-3 text-amber-400" />
                  <span>Rating {entry.puzzle.rating}</span>
                </span>
                <span className="text-[11px] font-bold px-2.5 py-1 rounded-full bg-[var(--bg)] border border-[var(--border)] text-[var(--text-muted)]">
                  {entry.sideToMove} to move
                </span>
              </div>

              <h1 className="text-2xl sm:text-4xl font-black tracking-[-0.03em] text-[var(--text)] leading-tight">
                {entry.puzzle.title}
              </h1>

              <p className="text-xs sm:text-sm text-[var(--text-muted)] leading-relaxed">
                {entry.description} Tactical motif:{' '}
                <strong className="text-[var(--text)]">{entry.puzzle.theme}</strong>. Find all{' '}
                {entry.puzzle.movesToSolve} forcing player moves directly on the board.
              </p>

              <div className="rounded-2xl border border-[var(--border)] bg-[var(--bg)] p-3.5 sm:p-4">
                <p className="text-[10px] font-extrabold uppercase tracking-wider text-[var(--text-muted)]">
                  Position FEN
                </p>
                <p className="mt-1 font-mono text-[11px] text-[var(--text)] break-all select-all">
                  {entry.puzzle.fen}
                </p>
              </div>

              <details className="group rounded-2xl border border-[var(--border)] open:border-[#d4ff00]/65 bg-[var(--bg)] p-3.5 sm:p-4">
                <summary className="list-none cursor-pointer flex items-center justify-between text-xs font-extrabold uppercase tracking-wider text-[var(--lime-text)]">
                  <span>Reveal Solution ({entry.puzzle.movesToSolve} moves)</span>
                  <ChevronDown className="w-4 h-4 transition-transform group-open:rotate-180" />
                </summary>
                <div className="mt-3 pt-3 border-t border-[var(--border)] font-mono text-xs sm:text-sm font-bold text-[var(--text)]">
                  {entry.solutionSan.join(' → ')}
                </div>
              </details>

              <div className="pt-1 flex flex-col sm:flex-row flex-wrap gap-2.5">
                <Link
                  href="/#play"
                  className="inline-flex items-center justify-center gap-2 px-4 py-3 rounded-xl bg-[#d4ff00] hover:bg-[#c2ea00] border border-[var(--lime-btn-border)] text-zinc-950 font-black text-xs uppercase tracking-wider shadow w-full sm:w-auto"
                >
                  <Swords className="w-3.5 h-3.5 stroke-[2.5]" />
                  <span>Play Live Match</span>
                </Link>
                <Link
                  href="/analyze"
                  className="inline-flex items-center justify-center gap-2 px-4 py-3 rounded-xl bg-[var(--bg)] hover:border-[var(--lime-btn-border)] border border-[var(--border)] text-xs font-extrabold text-[var(--text)] w-full sm:w-auto"
                >
                  <span>Check in Stockfish 19</span>
                </Link>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2.5 sm:flex sm:items-center sm:justify-between">
              {prevEntry ? (
                <Link
                  href={`/puzzles/${prevEntry.slug}`}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-[var(--surface)] hover:border-[#d4ff00]/70 border border-[var(--border)] text-xs font-extrabold text-[var(--text)] min-w-0"
                >
                  <ArrowLeft className="w-3.5 h-3.5 text-[var(--lime-text)] shrink-0" />
                  <span className="truncate">{prevEntry.puzzle.title}</span>
                </Link>
              ) : (
                <span />
              )}

              {nextEntry && (
                <Link
                  href={`/puzzles/${nextEntry.slug}`}
                  className="inline-flex items-center justify-end gap-1.5 px-3.5 py-2.5 rounded-xl bg-[var(--surface)] hover:border-[#d4ff00]/70 border border-[var(--border)] text-xs font-extrabold text-[var(--text)] min-w-0"
                >
                  <span className="truncate">{nextEntry.puzzle.title}</span>
                  <ArrowRight className="w-3.5 h-3.5 text-[var(--lime-text)] shrink-0" />
                </Link>
              )}
            </div>
          </div>
        </div>
      </article>
    </SeoPageShell>
  );
}
