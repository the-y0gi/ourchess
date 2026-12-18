'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import { ArrowRight, Flame, Puzzle, Trophy } from 'lucide-react';
import type { PuzzleGuideEntry } from '@/lib/seo/contentCatalog';

type FilterKey = 'all' | 'hard2' | 'hard3' | 'hard4';

const FILTER_TABS: { key: FilterKey; label: string }[] = [
  { key: 'all', label: 'All Puzzles' },
  { key: 'hard2', label: 'Mate in 2' },
  { key: 'hard3', label: 'Mate in 3' },
  { key: 'hard4', label: '4–5 Moves' },
];

const CATEGORY_LABEL = {
  hard2: '2-Move Combination',
  hard3: '3-Move Combination',
  hard4: '4–5 Move Deep Tactics',
} as const;

export function PuzzleDirectoryClient({ entries }: { entries: PuzzleGuideEntry[] }) {
  const [filter, setFilter] = useState<FilterKey>('all');

  const filtered = useMemo(
    () => (filter === 'all' ? entries : entries.filter((e) => e.puzzle.category === filter)),
    [entries, filter]
  );

  return (
    <section className="space-y-4 sm:space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <h2 className="text-xl sm:text-3xl font-black tracking-tight text-[var(--text)]">
            Curated Puzzle Library ({filtered.length})
          </h2>
          <p className="text-xs sm:text-sm text-[var(--text-muted)] mt-1">
            Tap any puzzle to open its dedicated board, FEN, and tactical theme.
          </p>
        </div>

        <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-1 sm:pb-0">
          {FILTER_TABS.map((tab) => {
            const active = filter === tab.key;
            return (
              <button
                key={tab.key}
                type="button"
                onClick={() => setFilter(tab.key)}
                className={`px-3.5 py-2 rounded-xl text-xs font-extrabold whitespace-nowrap border transition-colors cursor-pointer shrink-0 ${
                  active
                    ? 'bg-[#d4ff00] border-[var(--lime-btn-border)] text-zinc-950 shadow-xs'
                    : 'bg-[var(--surface)] border-[var(--border)] text-[var(--text-muted)] hover:text-[var(--text)]'
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 sm:gap-4">
        {filtered.map((entry) => {
          const { puzzle } = entry;
          return (
            <Link
              key={entry.slug}
              href={`/puzzles/${entry.slug}`}
              className="group rounded-2xl sm:rounded-3xl border border-[var(--border)] bg-[var(--surface)] hover:border-[#d4ff00]/75 p-4 sm:p-5 transition-all hover:-translate-y-0.5 flex flex-col justify-between gap-4 shadow-sm"
            >
              <div>
                <div className="flex items-center justify-between gap-2 mb-2.5">
                  <span className="inline-flex items-center gap-1 text-[10px] font-extrabold uppercase tracking-wider px-2.5 py-0.5 rounded-full bg-[var(--lime-dim)] border border-[var(--lime-btn-border)]/45 text-[var(--lime-text)]">
                    <Puzzle className="w-3 h-3" />
                    <span>{puzzle.goal}</span>
                  </span>
                  <span className="inline-flex items-center gap-1 text-[11px] font-mono font-bold text-[var(--text)] px-2 py-0.5 rounded-lg bg-[var(--bg)] border border-[var(--border)]">
                    <Trophy className="w-3 h-3 text-amber-400" />
                    <span>{puzzle.rating}</span>
                  </span>
                </div>

                <h3 className="text-base sm:text-lg font-black text-[var(--text)] group-hover:text-[var(--lime-text)] transition-colors">
                  {puzzle.title}
                </h3>
                <p className="mt-1 text-xs font-semibold text-[var(--text-muted)]">
                  {puzzle.theme} · {entry.sideToMove} to move
                </p>
              </div>

              <div className="flex items-center justify-between pt-2.5 border-t border-[var(--border)]/70 text-[11px] font-bold text-[var(--text-muted)]">
                <span className="inline-flex items-center gap-1">
                  <Flame className="w-3 h-3 text-amber-400" />
                  <span>{CATEGORY_LABEL[puzzle.category]}</span>
                </span>
                <span className="inline-flex items-center gap-1 text-[var(--lime-text)] font-extrabold">
                  <span>Solve</span>
                  <ArrowRight className="w-3.5 h-3.5 group-hover:translate-x-0.5 transition-transform" />
                </span>
              </div>
            </Link>
          );
        })}
      </div>
    </section>
  );
}
