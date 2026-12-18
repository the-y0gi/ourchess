'use client';

import { useEffect, useMemo, useRef } from 'react';
import { Swords } from 'lucide-react';
import { MoveNavToolbar } from './MoveReviewControls';
import { ClassificationIcon } from '@/components/analysis/ClassificationIcon';
import type { MoveClassification } from '@/lib/analysis/types';

interface MoveHistoryPanelProps {
  moves: string[];
  gameStatus: string;
  activePlayerColor: 'w' | 'b';
  userRole: 'w' | 'b' | 'spectator';
  activeMoveIndex: number | null;
  onSelectMove: (index: number) => void;
  onFirst: () => void;
  onBack: () => void;
  onForward: () => void;
  onLive: () => void;
  endLabel?: string;
  customStatusText?: string;
  moveBadges?: Record<number, { classification: MoveClassification; textClass: string }>;
}

interface PairedMoveRow {
  moveNumber: number;
  white?: string;
  black?: string;
  whiteIdx: number;
  blackIdx?: number;
}

export const MoveHistoryPanel = ({
  moves,
  gameStatus,
  activePlayerColor,
  userRole,
  activeMoveIndex,
  onSelectMove,
  onFirst,
  onBack,
  onForward,
  onLive,
  endLabel = 'Live',
  customStatusText,
  moveBadges,
}: MoveHistoryPanelProps) => {
  const scrollRef = useRef<HTMLDivElement | null>(null);
  const activeMoveBtnRef = useRef<HTMLButtonElement | null>(null);

  const highlightedIndex =
    moves.length === 0 ? -1 : activeMoveIndex === null ? moves.length - 1 : activeMoveIndex;

  const pairedMoves = useMemo<PairedMoveRow[]>(() => {
    const rows: PairedMoveRow[] = [];
    for (let i = 0; i < moves.length; i += 2) {
      rows.push({
        moveNumber: i / 2 + 1,
        white: moves[i],
        black: moves[i + 1],
        whiteIdx: i,
        blackIdx: moves[i + 1] !== undefined ? i + 1 : undefined,
      });
    }
    return rows;
  }, [moves]);

  useEffect(() => {
    if (activeMoveIndex === null && scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    } else if (activeMoveBtnRef.current) {
      activeMoveBtnRef.current.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
    }
  }, [moves.length, activeMoveIndex]);

  const statusText =
    customStatusText ??
    (gameStatus === 'WAITING'
      ? 'Waiting for opponent'
      : gameStatus !== 'IN_PROGRESS'
      ? gameStatus
      : userRole === 'spectator'
      ? `${activePlayerColor === 'w' ? 'White' : 'Black'} to move`
      : activePlayerColor === userRole
      ? 'Your Turn'
      : "Opponent's Turn");

  return (
    <div className="flex flex-col flex-1 min-h-0">
      {/* Studio Panel Subheader: Move Log + Turn Status */}
      <div className="px-3.5 py-2 border-b border-[var(--border)] bg-[var(--bg)]/45 flex items-center justify-between gap-2 shrink-0">
        <div className="flex items-center gap-1.5 text-[11px] font-extrabold uppercase tracking-wider text-[var(--text-muted)]">
          <Swords className="w-3.5 h-3.5 text-[var(--lime-text)]" />
          <span>Moves</span>
          {moves.length > 0 && (
            <span className="font-mono text-[10px] px-1.5 py-0.5 rounded bg-[var(--surface-hover)] text-[var(--text)]">
              {moves.length}
            </span>
          )}
        </div>

        <span className="inline-flex items-center gap-1.5 text-[11px] font-bold text-[var(--text)]">
          <span
            className={`w-2 h-2 rounded-full shrink-0 ${
              gameStatus === 'IN_PROGRESS'
                ? 'bg-[var(--dot-live)] animate-pulse'
                : 'bg-[var(--text-muted)] opacity-50'
            }`}
          />
          {statusText}
        </span>
      </div>

      {/* Scrollable Clickable Algebraic Move Notation Sheet */}
      <div ref={scrollRef} className="flex-1 min-h-0 overflow-y-auto px-2.5 py-2">
        {pairedMoves.length === 0 ? (
          <div className="h-full flex flex-col items-center justify-center text-center px-4 py-6">
            <p className="text-xs font-bold text-[var(--text)]">
              {gameStatus === 'WAITING'
                ? 'Invite an opponent to start'
                : 'Ready on the opening board'}
            </p>
            <p className="text-[11px] text-[var(--text-muted)] mt-1">
              {gameStatus === 'WAITING'
                ? 'Share the room invite link above — clocks begin once both players join.'
                : 'White moves first. Captures trigger live 3D slow-motion shatter!'}
            </p>
          </div>
        ) : (
          <div className="space-y-0.5 font-mono text-xs">
            {pairedMoves.map((row) => {
              const isSelectedWhite = highlightedIndex === row.whiteIdx;
              const isSelectedBlack =
                row.blackIdx !== undefined && highlightedIndex === row.blackIdx;
              return (
                <div
                  key={row.moveNumber}
                  className="grid grid-cols-[36px_1fr_1fr] items-center rounded-lg px-2 py-0.5 odd:bg-[var(--bg)]/40"
                >
                  <span className="text-[var(--text-muted)] font-semibold select-none">
                    {row.moveNumber}.
                  </span>
                  <button
                    ref={isSelectedWhite ? activeMoveBtnRef : undefined}
                    type="button"
                    onClick={() => onSelectMove(row.whiteIdx)}
                    className={`inline-flex items-center gap-1 px-2 py-0.5 rounded font-bold w-fit text-left transition-colors cursor-pointer ${
                      isSelectedWhite
                        ? 'bg-[#d4ff00] text-zinc-950 font-black shadow-xs'
                        : 'text-[var(--text)] hover:bg-[var(--surface-hover)]'
                    }`}
                  >
                    <span>{row.white}</span>
                    {moveBadges?.[row.whiteIdx] && (
                      <span
                        className={`inline-flex items-center ${
                          isSelectedWhite ? 'text-zinc-900' : moveBadges[row.whiteIdx].textClass
                        }`}
                      >
                        <ClassificationIcon
                          classification={moveBadges[row.whiteIdx].classification}
                          className="w-3 h-3 shrink-0"
                        />
                      </span>
                    )}
                  </button>
                  {row.black && row.blackIdx !== undefined ? (
                    <button
                      ref={isSelectedBlack ? activeMoveBtnRef : undefined}
                      type="button"
                      onClick={() => onSelectMove(row.blackIdx!)}
                      className={`inline-flex items-center gap-1 px-2 py-0.5 rounded font-bold w-fit text-left transition-colors cursor-pointer ${
                        isSelectedBlack
                          ? 'bg-[#d4ff00] text-zinc-950 font-black shadow-xs'
                          : 'text-[var(--text)] hover:bg-[var(--surface-hover)]'
                      }`}
                    >
                      <span>{row.black}</span>
                      {moveBadges?.[row.blackIdx] && (
                        <span
                          className={`inline-flex items-center ${
                            isSelectedBlack ? 'text-zinc-900' : moveBadges[row.blackIdx].textClass
                          }`}
                        >
                          <ClassificationIcon
                            classification={moveBadges[row.blackIdx].classification}
                            className="w-3 h-3 shrink-0"
                          />
                        </span>
                      )}
                    </button>
                  ) : (
                    <span />
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Desktop Move Scrubber Controls (|<, Back, Live/Index, Forward, >|) */}
      <MoveNavToolbar
        totalMoves={moves.length}
        activeMoveIndex={activeMoveIndex}
        onFirst={onFirst}
        onBack={onBack}
        onForward={onForward}
        onLive={onLive}
        variant="desktop"
        endLabel={endLabel}
      />
    </div>
  );
};
