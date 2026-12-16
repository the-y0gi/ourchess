'use client';

import { ChevronLeft, ChevronRight, ChevronsLeft, ChevronsRight } from 'lucide-react';

export interface MoveNavToolbarProps {
  totalMoves: number;
  activeMoveIndex: number | null;
  onFirst: () => void;
  onBack: () => void;
  onForward: () => void;
  onLive: () => void;
  variant?: 'mobile' | 'desktop';
  endLabel?: string;
}

export const MoveNavToolbar = ({
  totalMoves,
  activeMoveIndex,
  onFirst,
  onBack,
  onForward,
  onLive,
  variant = 'mobile',
  endLabel = 'Live',
}: MoveNavToolbarProps) => {
  const currentPly =
    totalMoves === 0 ? -1 : activeMoveIndex === null ? totalMoves - 1 : activeMoveIndex;
  const isAtStart = totalMoves === 0 || currentPly <= -1;
  const isAtLive = totalMoves === 0 || activeMoveIndex === null || currentPly >= totalMoves - 1;
  const isReviewing = totalMoves > 0 && !isAtLive;

  const isMobile = variant === 'mobile';
  const btnHeight = isMobile ? 'h-[34px]' : 'h-8';

  const statusText =
    totalMoves === 0
      ? 'Ready'
      : isAtLive
        ? endLabel
        : currentPly === -1
          ? 'Start'
          : `${currentPly + 1}/${totalMoves}`;

  return (
    <div
      className={
        isMobile
          ? 'flex items-center gap-1 p-0.5 sm:p-1 rounded-xl bg-[var(--surface)] border border-[var(--border)] shadow-xs w-full'
          : 'flex items-center gap-1 px-2.5 py-2 border-t border-[var(--border)] bg-[var(--bg)]/55 shrink-0'
      }
      role="group"
      aria-label="Move history navigation"
    >
      {/* Jump to Opening Position (Desktop & Tablet 640px+; mobile uses '0.' chip in top move strip) */}
      <button
        type="button"
        onClick={onFirst}
        disabled={isAtStart}
        title="First position (Home)"
        aria-label="Jump to opening position"
        className={`${btnHeight} w-8 rounded-lg border ${
          isMobile ? 'hidden sm:flex' : 'flex'
        } items-center justify-center transition-all shrink-0 ${
          isAtStart
            ? 'border-transparent text-[var(--text-muted)]/35 cursor-not-allowed'
            : 'bg-[var(--surface-hover)] border-[var(--border)] text-[var(--text)] hover:border-[var(--lime-btn-border)]/70 hover:text-[var(--lime-text)] active:scale-95 cursor-pointer'
        }`}
      >
        <ChevronsLeft className="w-4 h-4" />
      </button>

      {/* Step Back One Move */}
      <button
        type="button"
        onClick={onBack}
        disabled={isAtStart}
        title="Previous move (Left Arrow)"
        aria-label="Step back one move"
        className={`${btnHeight} flex-1 min-w-0 px-1.5 sm:px-2 rounded-lg border text-[11px] sm:text-xs font-extrabold flex items-center justify-center gap-0.5 sm:gap-1 transition-all whitespace-nowrap ${
          isAtStart
            ? 'border-[var(--border)]/50 bg-[var(--surface-hover)]/45 text-[var(--text-muted)]/40 cursor-not-allowed'
            : 'bg-[var(--surface-hover)] border-[var(--border)] text-[var(--text)] hover:border-[var(--lime-btn-border)]/70 hover:bg-[var(--lime-dim)]/40 active:scale-[0.97] cursor-pointer'
        }`}
      >
        <ChevronLeft className="w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0" />
        <span>Back</span>
      </button>

      {/* Center Status / One-Tap Live Return Badge */}
      <button
        type="button"
        onClick={onLive}
        disabled={isAtLive}
        title={isReviewing ? 'Jump back to live game' : 'Synced with live board'}
        className={`${btnHeight} min-w-[44px] sm:min-w-[58px] px-1.5 sm:px-2 rounded-lg text-[10px] sm:text-[11px] font-black tracking-tight flex items-center justify-center gap-1 transition-all shrink-0 ${
          isReviewing
            ? 'bg-[#d4ff00] hover:bg-[#c5ee00] text-zinc-950 border border-[var(--lime-btn-border)] shadow-xs cursor-pointer active:scale-95'
            : 'bg-[var(--bg)]/60 border border-[var(--border)]/70 text-[var(--text-muted)] cursor-default'
        }`}
      >
        {totalMoves > 0 && (
          <span
            className={`w-1.5 h-1.5 rounded-full shrink-0 ${
              isReviewing ? 'bg-zinc-950 animate-pulse' : 'bg-[var(--dot-live)]'
            }`}
          />
        )}
        <span className="font-mono">{statusText}</span>
      </button>

      {/* Step Forward One Move */}
      <button
        type="button"
        onClick={onForward}
        disabled={isAtLive}
        title="Next move (Right Arrow)"
        aria-label="Step forward one move"
        className={`${btnHeight} flex-1 min-w-0 px-1.5 sm:px-2 rounded-lg border text-[11px] sm:text-xs font-extrabold flex items-center justify-center gap-0.5 sm:gap-1 transition-all whitespace-nowrap ${
          isAtLive
            ? 'border-[var(--border)]/50 bg-[var(--surface-hover)]/45 text-[var(--text-muted)]/40 cursor-not-allowed'
            : 'bg-[var(--lime-dim)]/55 border-[var(--lime-btn-border)]/70 text-[var(--text)] hover:bg-[var(--lime-dim)] active:scale-[0.97] cursor-pointer'
        }`}
      >
        <span>Forward</span>
        <ChevronRight className="w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0" />
      </button>

      {/* Jump to Latest Live Move (Desktop & Tablet 640px+; mobile center pill & top strip handle Live jump) */}
      <button
        type="button"
        onClick={onLive}
        disabled={isAtLive}
        title="Jump to live move (End)"
        aria-label="Jump to latest move"
        className={`${btnHeight} w-8 rounded-lg border ${
          isMobile ? 'hidden sm:flex' : 'flex'
        } items-center justify-center transition-all shrink-0 ${
          isAtLive
            ? 'border-transparent text-[var(--text-muted)]/35 cursor-not-allowed'
            : 'bg-[#d4ff00] border-[var(--lime-btn-border)] text-zinc-950 hover:bg-[#c5ee00] active:scale-95 cursor-pointer shadow-xs'
        }`}
      >
        <ChevronsRight className="w-4 h-4" />
      </button>
    </div>
  );
};
