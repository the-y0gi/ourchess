'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import { ArrowRight, BookOpen, Search, X } from 'lucide-react';
import type { OpeningGuideEntry } from '@/lib/seo/contentCatalog';

export function OpeningsDirectoryClient({ entries }: { entries: OpeningGuideEntry[] }) {
  const [query, setQuery] = useState('');
  const [activeCategory, setActiveCategory] = useState<string>('All');

  const categories = useMemo(
    () => ['All', ...Array.from(new Set(entries.map((e) => e.category)))],
    [entries]
  );

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return entries.filter((item) => {
      const catMatch = activeCategory === 'All' || item.category === activeCategory;
      if (!catMatch) return false;
      if (!q) return true;
      return (
        item.name.toLowerCase().includes(q) ||
        item.eco.toLowerCase().includes(q) ||
        item.pgnLine.toLowerCase().includes(q)
      );
    });
  }, [entries, activeCategory, query]);

  return (
    <div className="space-y-5">
      {/* Search + Category Filter Bar */}
      <div className="rounded-2xl sm:rounded-3xl border border-[var(--border)] bg-[var(--surface)] p-4 sm:p-5 space-y-3.5">
        <div className="relative flex items-center">
          <Search className="w-4 h-4 text-[var(--text-muted)] absolute left-3.5 pointer-events-none" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search opening name, ECO code, or moves (e.g. Sicilian, C50, Nf3)..."
            aria-label="Search chess openings"
            className="w-full pl-10 pr-9 py-2.5 text-xs sm:text-sm font-semibold rounded-xl bg-[var(--bg)] border border-[var(--border)] focus:border-[#d4ff00] focus:outline-none text-[var(--text)] placeholder-[var(--text-muted)]"
          />
          {query && (
            <button
              type="button"
              onClick={() => setQuery('')}
              aria-label="Clear search"
              className="absolute right-2.5 p-1 rounded-lg text-[var(--text-muted)] hover:text-[var(--text)] cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>

        <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
          {categories.map((cat) => {
            const active = activeCategory === cat;
            return (
              <button
                key={cat}
                type="button"
                onClick={() => setActiveCategory(cat)}
                className={`px-3.5 py-2 rounded-xl text-xs font-extrabold whitespace-nowrap border transition-colors cursor-pointer shrink-0 ${
                  active
                    ? 'bg-[#d4ff00] border-[var(--lime-btn-border)] text-zinc-950 shadow-xs'
                    : 'bg-[var(--bg)] border-[var(--border)] text-[var(--text-muted)] hover:text-[var(--text)]'
                }`}
              >
                {cat}
              </button>
            );
          })}
        </div>
      </div>

      {filtered.length === 0 ? (
        <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-8 text-center">
          <p className="text-sm font-extrabold text-[var(--text)]">
            No openings matched &ldquo;{query}&rdquo;
          </p>
          <button
            type="button"
            onClick={() => {
              setQuery('');
              setActiveCategory('All');
            }}
            className="mt-3 px-4 py-2 rounded-xl bg-[#d4ff00] border border-[var(--lime-btn-border)] text-zinc-950 text-xs font-black cursor-pointer"
          >
            Reset Filters
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 sm:gap-4">
          {filtered.map((opening) => (
            <Link
              key={opening.slug}
              href={`/openings/${opening.slug}`}
              className="group rounded-2xl sm:rounded-3xl border border-[var(--border)] bg-[var(--surface)] hover:border-[#d4ff00]/75 p-4 sm:p-5 transition-all hover:-translate-y-0.5 flex flex-col justify-between gap-3.5 shadow-sm"
            >
              <div>
                <div className="flex items-center justify-between gap-2 mb-2.5">
                  <span className="inline-flex items-center gap-1 text-[10px] font-mono font-extrabold px-2.5 py-0.5 rounded-full bg-[var(--lime-dim)] border border-[var(--lime-btn-border)]/45 text-[var(--lime-text)]">
                    <BookOpen className="w-3 h-3" />
                    <span>ECO {opening.eco}</span>
                  </span>
                  <span className="text-[11px] font-mono font-bold text-[var(--text-muted)]">
                    {opening.moves.length} moves
                  </span>
                </div>

                <h2 className="text-base sm:text-lg font-black text-[var(--text)] group-hover:text-[var(--lime-text)] transition-colors leading-snug">
                  {opening.name}
                </h2>
                <p className="mt-2 font-mono text-[11px] sm:text-xs text-[var(--text-muted)] bg-[var(--bg)] border border-[var(--border)] rounded-xl px-2.5 py-2">
                  {opening.pgnLine}
                </p>
              </div>

              <div className="flex items-center justify-between pt-2 border-t border-[var(--border)]/70 text-xs">
                <span className="text-[11px] font-semibold text-[var(--text-muted)] truncate pr-2">
                  {opening.category}
                </span>
                <span className="inline-flex items-center gap-1 font-extrabold text-[var(--lime-text)] shrink-0">
                  <span>Study</span>
                  <ArrowRight className="w-3.5 h-3.5 group-hover:translate-x-0.5 transition-transform" />
                </span>
              </div>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
