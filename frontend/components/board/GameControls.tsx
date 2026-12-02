'use client';

import { useState } from 'react';
import { Check, Flag, Handshake, RotateCcw, X } from 'lucide-react';

interface GameControlsProps {
  onResign: () => void;
  onOfferDraw: () => void;
  onRematch?: () => void;
  rematchState?: 'idle' | 'sent' | 'received';
  isGameOver: boolean;
  isSpectator?: boolean;
}

export const GameControls = ({
  onResign,
  onOfferDraw,
  onRematch,
  rematchState = 'idle',
  isGameOver,
  isSpectator = false,
}: GameControlsProps) => {
  const [confirmingResign, setConfirmingResign] = useState(false);

  if (isSpectator) return null;

  return (
    <div
      className="flex items-center justify-center gap-1.5 sm:gap-2 p-1 sm:p-2 min-[900px]:p-0 bg-[var(--surface)] border border-[var(--border)] min-[900px]:border-0 min-[900px]:bg-transparent shadow-xs min-[900px]:shadow-none rounded-xl sm:rounded-2xl min-[900px]:rounded-none w-full flex-1"
    >
      {!isGameOver ? (
        confirmingResign ? (
          <div className="flex items-center justify-center gap-1.5 sm:gap-2 w-full">
            <span className="text-[11px] sm:text-xs font-bold text-[var(--text-muted)] truncate">
              Resign?
            </span>
            <button
              type="button"
              onClick={() => {
                setConfirmingResign(false);
                onResign();
              }}
              className="flex items-center gap-1 px-2.5 sm:px-3 py-1.5 text-[11px] sm:text-xs font-bold rounded-lg sm:rounded-xl bg-rose-600 hover:bg-rose-500 text-white transition-colors cursor-pointer"
            >
              <Check className="w-3.5 h-3.5" />
              Yes
            </button>
            <button
              type="button"
              onClick={() => setConfirmingResign(false)}
              className="flex items-center gap-1 px-2.5 sm:px-3 py-1.5 text-[11px] sm:text-xs font-bold rounded-lg sm:rounded-xl bg-[var(--surface-hover)] hover:bg-[var(--border)] text-[var(--text)] border border-[var(--border)] transition-colors cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
              No
            </button>
          </div>
        ) : (
          <>
            <button
              type="button"
              onClick={() => setConfirmingResign(true)}
              className="flex-1 flex items-center justify-center gap-1.5 px-2.5 sm:px-4 py-1.5 min-[900px]:py-2 text-[11px] sm:text-xs font-bold rounded-lg sm:rounded-xl bg-[var(--surface-hover)] hover:bg-rose-500/15 text-[var(--text)] hover:text-rose-500 border border-[var(--border)] hover:border-rose-500/50 transition-all cursor-pointer whitespace-nowrap"
            >
              <Flag className="w-3.5 h-3.5 text-rose-500 shrink-0" />
              <span>Resign</span>
            </button>

            <button
              type="button"
              onClick={onOfferDraw}
              className="flex-1 flex items-center justify-center gap-1.5 px-2.5 sm:px-4 py-1.5 min-[900px]:py-2 text-[11px] sm:text-xs font-bold rounded-lg sm:rounded-xl bg-[var(--surface-hover)] hover:bg-[var(--lime-dim)] text-[var(--text)] hover:text-[var(--lime-text)] border border-[var(--border)] hover:border-[var(--lime-btn-border)] transition-all cursor-pointer whitespace-nowrap"
            >
              <Handshake className="w-3.5 h-3.5 text-[var(--lime-text)] shrink-0" />
              <span>
                <span className="hidden sm:inline">Offer </span>Draw
              </span>
            </button>
          </>
        )
      ) : (
        <button
          type="button"
          onClick={onRematch}
          disabled={rematchState === 'sent'}
          className={`flex-1 flex items-center justify-center gap-2 px-4 py-2 text-xs font-black uppercase tracking-wider rounded-lg sm:rounded-xl border shadow-sm transition-transform whitespace-nowrap ${
            rematchState === 'sent'
              ? 'bg-[var(--surface-hover)] text-[var(--text-muted)] border-[var(--border)] cursor-default'
              : 'bg-[#d4ff00] hover:bg-[#c5ee00] text-zinc-950 border-[var(--lime-btn-border)] hover:scale-[1.02] active:scale-95 cursor-pointer'
          }`}
        >
          <RotateCcw className="w-4 h-4 stroke-[2.5]" />
          {rematchState === 'received'
            ? 'Accept Rematch'
            : rematchState === 'sent'
            ? 'Rematch Sent...'
            : 'Rematch'}
        </button>
      )}
    </div>
  );
};
