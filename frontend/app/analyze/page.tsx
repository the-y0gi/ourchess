import type { Metadata } from 'next';
import Link from 'next/link';
import { Swords } from 'lucide-react';
import { SeoPageShell } from '@/components/seo/SeoPageShell';
import { JsonLd } from '@/components/seo/JsonLd';
import { PublicAnalyzerClient } from '@/components/seo/PublicAnalyzerClient';
import { buildBreadcrumbSchema, buildFaqSchema, SITE_URL } from '@/lib/seo/siteConfig';

export const metadata: Metadata = {
  title: 'Free Stockfish 19 Chess Analyzer (PGN & FEN) — No Sign-Up',
  description:
    'Analyze any chess game or board position free in your browser with Stockfish 19. See top engine lines, move accuracy, blunders, and opening names with zero login required.',
  alternates: {
    canonical: `${SITE_URL}/analyze`,
  },
};

const ANALYZER_FAQS = [
  {
    question: 'Is the Stockfish 19 chess analyzer completely free?',
    answer:
      'Yes. Our Chess runs Stockfish 19 directly in your browser, so you get unlimited best-move engine lines and full game accuracy reviews with zero paywalls or login walls.',
  },
  {
    question: 'How do I analyze my chess game or position?',
    answer:
      'Paste your game moves (PGN) to get a full accuracy report and opening name, paste a board code (FEN) to inspect any single position, or drag pieces directly on the board.',
  },
];

export default function AnalyzePage() {
  return (
    <SeoPageShell breadcrumbs={[{ label: 'Stockfish 19 Analyzer' }]}>
      <JsonLd
        data={buildBreadcrumbSchema([
          { name: 'Home', url: '/' },
          { name: 'Stockfish 19 Analyzer', url: '/analyze' },
        ])}
      />
      <JsonLd data={buildFaqSchema(ANALYZER_FAQS)} />

      <div className="space-y-6 sm:space-y-8">
        <section
          className="rounded-2xl sm:rounded-[2rem] border border-[var(--border)] bg-[var(--surface)] p-5 sm:p-8 flex flex-col md:flex-row md:items-center justify-between gap-4"
          style={{ boxShadow: 'var(--card-shadow)' }}
        >
          <div className="max-w-3xl">
            <span className="text-[10px] sm:text-[11px] font-extrabold uppercase tracking-[0.2em] text-[var(--lime-text)] block mb-1.5">
              Free In-Browser Chess Coach
            </span>
            <h1 className="text-[1.6rem] sm:text-4xl font-black tracking-[-0.03em] text-[var(--text)] leading-[1.08]">
              Free{' '}
              <span className="inline-block px-2.5 py-0.5 rounded-xl bg-[#d4ff00] text-zinc-950 border border-[var(--lime-btn-border)]">
                Stockfish 19
              </span>{' '}
              Game &amp; Position Analyzer
            </h1>
            <p className="mt-2.5 text-xs sm:text-sm text-[var(--text-muted)] font-medium leading-relaxed">
              Paste your game moves (PGN) or a board position (FEN), tap a sample game, or drag
              pieces directly on the board to see top engine lines, openings, and move accuracy.
            </p>
          </div>
          <Link
            href="/#play"
            className="inline-flex items-center justify-center gap-2 px-4 py-3 rounded-xl bg-[#d4ff00] hover:bg-[#c2ea00] border border-[var(--lime-btn-border)] text-zinc-950 font-black text-xs uppercase tracking-wider shadow shrink-0 w-full md:w-auto"
          >
            <Swords className="w-3.5 h-3.5 stroke-[2.5]" />
            <span>Play Live Chess</span>
          </Link>
        </section>

        <PublicAnalyzerClient />

        <section className="grid grid-cols-1 md:grid-cols-2 gap-3.5 sm:gap-4">
          {ANALYZER_FAQS.map((faq) => (
            <div
              key={faq.question}
              className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4 sm:p-5"
            >
              <h2 className="text-sm sm:text-base font-extrabold text-[var(--text)]">
                {faq.question}
              </h2>
              <p className="mt-1.5 text-xs sm:text-sm text-[var(--text-muted)] leading-relaxed">
                {faq.answer}
              </p>
            </div>
          ))}
        </section>
      </div>
    </SeoPageShell>
  );
}
