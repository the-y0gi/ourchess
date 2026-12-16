'use client';

import { useEffect, useMemo, useRef } from 'react';
import { FastForward, Swords } from 'lucide-react';

interface MobileMoveStripProps {
  moves: string[];
  activeMoveIndex: number | null;
  onSelectMove: (index: number) => void;
  onJumpToLive: () => void;
  endLabel?: string;
}

/**
 * Compact single-row horizontal move ribbon rendered cleanly above the mobile board,
 * mirroring Chess.com mobile notation scrolling with instant tap-to-inspect support.
 */
export const MobileMoveStrip = ({
  moves,
  activeMoveIndex,
  onSelectMove,
  onJumpToLive,
  endLabel = 'Live',
}: MobileMoveStripProps) => {
  const scrollContainerRef = useRef<HTMLDivElement | null>(null);
  const activeItemRef = useRef<HTMLButtonElement | null>(null);

  const highlightedIndex =
    moves.length === 0 ? -1 : activeMoveIndex === null ? moves.length - 1 : activeMoveIndex;
  const isReviewing = moves.length > 0 && activeMoveIndex !== null && activeMoveIndex < moves.length - 1;

  const movePairs = useMemo(() => {
    const pairs: Array<{
      num: number;
      white: string;
      black?: string;
      whiteIdx: number;
      blackIdx?: number;
    }> = [];
    for (let i = 0; i < moves.length; i += 2) {
      pairs.push({
        num: i / 2 + 1,
        white: moves[i],
        black: moves[i + 1],
        whiteIdx: i,
        blackIdx: moves[i + 1] !== undefined ? i + 1 : undefined,
      });
    }
    return pairs;
  }, [moves]);

  useEffect(() => {
    if (activeItemRef.current && scrollContainerRef.current) {
      activeItemRef.current.scrollIntoView({
        behavior: 'smooth',
        inline: 'center',
        block: 'nearest',
      });
    }
  }, [highlightedIndex, moves.length]);

  return (
    <div className="min-[900px]:hidden order-first w-full border-b border-[var(--border)] bg-[var(--surface)]/85 backdrop-blur-sm shrink-0">
      <div className="chess-hud-match-width mx-auto px-2 h-8 flex items-center gap-1.5">
        <div
          ref={scrollContainerRef}
          className="flex-1 min-w-0 flex items-center gap-1 overflow-x-auto no-scrollbar py-0.5"
        >
          {moves.length === 0 ? (
            <div className="flex items-center gap-1.5 text-[11px] font-semibold text-[var(--text-muted)] px-1">
              <Swords className="w-3 h-3 text-[var(--lime-text)] shrink-0" />
              <span>Moves appear here once play starts</span>
            </div>
          ) : (
            <>
              <button
                ref={highlightedIndex === -1 ? activeItemRef : undefined}
                type="button"
                onClick={() => onSelectMove(-1)}
                className={`px-1.5 py-0.5 rounded-md font-mono text-[10px] font-bold shrink-0 transition-colors cursor-pointer ${
                  highlightedIndex === -1
                    ? 'bg-[#d4ff00] text-zinc-950 font-black'
                    : 'text-[var(--text-muted)] hover:text-[var(--text)] hover:bg-[var(--surface-hover)]'
                }`}
              >
                0.
              </button>

              {movePairs.map((pair) => {
                const isWhiteActive = highlightedIndex === pair.whiteIdx;
                const isBlackActive = pair.blackIdx !== undefined && highlightedIndex === pair.blackIdx;

                return (
                  <div key={pair.num} className="inline-flex items-center gap-0.5 shrink-0 font-mono text-[11px]">
                    <span className="text-[var(--text-muted)]/80 font-semibold pl-1 pr-0.5 select-none">
                      {pair.num}.
                    </span>
                    <button
                      ref={isWhiteActive ? activeItemRef : undefined}
                      type="button"
                      onClick={() => onSelectMove(pair.whiteIdx)}
                      className={`px-1.5 py-0.5 rounded-md font-bold transition-colors cursor-pointer ${
                        isWhiteActive
                          ? 'bg-[#d4ff00] text-zinc-950 font-black shadow-xs'
                          : 'text-[var(--text)] hover:bg-[var(--surface-hover)]'
                      }`}
                    >
                      {pair.white}
                    </button>
                    {pair.black && pair.blackIdx !== undefined && (
                      <button
                        ref={isBlackActive ? activeItemRef : undefined}
                        type="button"
                        onClick={() => onSelectMove(pair.blackIdx!)}
                        className={`px-1.5 py-0.5 rounded-md font-bold transition-colors cursor-pointer ${
                          isBlackActive
                            ? 'bg-[#d4ff00] text-zinc-950 font-black shadow-xs'
                            : 'text-[var(--text)] hover:bg-[var(--surface-hover)]'
                        }`}
                      >
                        {pair.black}
                      </button>
                    )}
                  </div>
                );
              })}
            </>
          )}
        </div>

        {isReviewing && (
          <button
            type="button"
            onClick={onJumpToLive}
            className="shrink-0 inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#d4ff00] hover:bg-[#c5ee00] text-zinc-950 border border-[var(--lime-btn-border)] text-[10px] font-black shadow-xs cursor-pointer active:scale-95"
          >
            <FastForward className="w-2.5 h-2.5 fill-current" />
            <span>{endLabel}</span>
          </button>
        )}
      </div>
    </div>
  );
};
