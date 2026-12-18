import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ArrowLeft, ArrowRight, BookOpen, CheckCircle2, Swords } from 'lucide-react';
import { SeoPageShell } from '@/components/seo/SeoPageShell';
import { JsonLd } from '@/components/seo/JsonLd';
import { OpeningBoardViewer } from '@/components/seo/OpeningBoardViewer';
import { getOpeningBySlug, OPENING_CATALOG } from '@/lib/seo/contentCatalog';
import { buildBreadcrumbSchema, SITE_URL } from '@/lib/seo/siteConfig';

export function generateStaticParams() {
  return OPENING_CATALOG.map((entry) => ({ slug: entry.slug }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const entry = getOpeningBySlug(slug);
  if (!entry) return { title: 'Chess Opening Not Found' };

  const title = `${entry.name} (${entry.eco}) — Moves, Ideas & Interactive Board`;
  return {
    title,
    description: entry.summary,
    alternates: {
      canonical: `${SITE_URL}/openings/${entry.slug}`,
    },
    openGraph: {
      title: `${title} | Our Chess`,
      description: entry.summary,
      url: `${SITE_URL}/openings/${entry.slug}`,
      images: ['/opengraph-image'],
    },
  };
}

export default async function OpeningDetailPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const index = OPENING_CATALOG.findIndex((o) => o.slug === slug);
  if (index === -1) notFound();

  const entry = OPENING_CATALOG[index];
  const prevEntry = index > 0 ? OPENING_CATALOG[index - 1] : null;
  const nextEntry = index < OPENING_CATALOG.length - 1 ? OPENING_CATALOG[index + 1] : null;

  return (
    <SeoPageShell
      breadcrumbs={[
        { label: 'Chess Openings', href: '/openings' },
        { label: entry.name },
      ]}
    >
      <JsonLd
        data={buildBreadcrumbSchema([
          { name: 'Home', url: '/' },
          { name: 'Chess Openings', url: '/openings' },
          { name: entry.name, url: `/openings/${entry.slug}` },
        ])}
      />

      <article className="space-y-6">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8 items-start">
          {/* Interactive Board first on mobile */}
          <div className="order-1 lg:order-2 lg:col-span-6">
            <OpeningBoardViewer steps={entry.stepFens} openingName={entry.name} />
          </div>

          <div className="order-2 lg:order-1 lg:col-span-6 space-y-4 sm:space-y-5">
            <div
              className="rounded-2xl sm:rounded-3xl border border-[var(--border)] bg-[var(--surface)] p-5 sm:p-8 space-y-4"
              style={{ boxShadow: 'var(--card-shadow)' }}
            >
              <div className="flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center gap-1.5 text-[10px] font-mono font-extrabold uppercase tracking-wider px-3 py-1 rounded-full bg-[var(--lime-dim)] border border-[var(--lime-btn-border)]/45 text-[var(--lime-text)]">
                  <BookOpen className="w-3.5 h-3.5" />
                  <span>ECO {entry.eco}</span>
                </span>
                <span className="text-[11px] font-bold px-2.5 py-1 rounded-full bg-[var(--bg)] border border-[var(--border)] text-[var(--text-muted)]">
                  {entry.category}
                </span>
              </div>

              <h1 className="text-2xl sm:text-4xl font-black tracking-[-0.03em] text-[var(--text)] leading-tight">
                {entry.name}
              </h1>

              <p className="text-xs sm:text-sm text-[var(--text-muted)] leading-relaxed">
                {entry.summary}
              </p>

              <div className="rounded-2xl border border-[var(--border)] bg-[var(--bg)] p-3.5 sm:p-4">
                <p className="text-[10px] font-extrabold uppercase tracking-wider text-[var(--text-muted)]">
                  Standard Move Order
                </p>
                <p className="mt-1 font-mono text-xs sm:text-sm font-bold text-[var(--text)]">
                  {entry.pgnLine}
                </p>
              </div>

              {entry.variations.length > 1 && (
                <div className="rounded-2xl border border-[var(--border)] bg-[var(--bg)] p-3.5 sm:p-4 space-y-1.5">
                  <p className="text-[10px] font-extrabold uppercase tracking-wider text-[var(--text-muted)]">
                    Common Transpositions
                  </p>
                  {entry.variations.map((v, i) => (
                    <p key={i} className="font-mono text-xs text-[var(--text)]">
                      {v.eco}: {v.pgnLine}
                    </p>
                  ))}
                </div>
              )}

              <div className="space-y-2.5 pt-1">
                <h2 className="text-base font-black text-[var(--text)]">Key Strategic Ideas</h2>
                <ul className="space-y-2">
                  {entry.keyIdeas.map((idea) => (
                    <li
                      key={idea}
                      className="flex items-start gap-2 text-xs sm:text-sm text-[var(--text-muted)]"
                    >
                      <CheckCircle2 className="w-4 h-4 text-[var(--lime-text)] shrink-0 mt-0.5" />
                      <span>{idea}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <div className="pt-1 flex flex-col sm:flex-row flex-wrap gap-2.5">
                <Link
                  href="/#play"
                  className="inline-flex items-center justify-center gap-2 px-4 py-3 rounded-xl bg-[#d4ff00] hover:bg-[#c2ea00] border border-[var(--lime-btn-border)] text-zinc-950 font-black text-xs uppercase tracking-wider shadow w-full sm:w-auto"
                >
                  <Swords className="w-3.5 h-3.5 stroke-[2.5]" />
                  <span>Play This Opening Live</span>
                </Link>
                <Link
                  href="/analyze"
                  className="inline-flex items-center justify-center gap-2 px-4 py-3 rounded-xl bg-[var(--bg)] hover:border-[var(--lime-btn-border)] border border-[var(--border)] text-xs font-extrabold text-[var(--text)] w-full sm:w-auto"
                >
                  <span>Evaluate in Stockfish 19</span>
                </Link>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2.5 sm:flex sm:items-center sm:justify-between">
              {prevEntry ? (
                <Link
                  href={`/openings/${prevEntry.slug}`}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-[var(--surface)] hover:border-[#d4ff00]/70 border border-[var(--border)] text-xs font-extrabold text-[var(--text)] min-w-0"
                >
                  <ArrowLeft className="w-3.5 h-3.5 text-[var(--lime-text)] shrink-0" />
                  <span className="truncate">{prevEntry.name}</span>
                </Link>
              ) : (
                <span />
              )}

              {nextEntry && (
                <Link
                  href={`/openings/${nextEntry.slug}`}
                  className="inline-flex items-center justify-end gap-1.5 px-3.5 py-2.5 rounded-xl bg-[var(--surface)] hover:border-[#d4ff00]/70 border border-[var(--border)] text-xs font-extrabold text-[var(--text)] min-w-0"
                >
                  <span className="truncate">{nextEntry.name}</span>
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
