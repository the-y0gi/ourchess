'use client';

import { useState } from 'react';
import { Check, Flag, Handshake, RotateCcw, X } from 'lucide-react';

interface GameControlsProps {
  onResign: () => void;
  onOfferDraw: () => void;
  onRematch?: () => void;
  isGameOver: boolean;
  isSpectator?: boolean;
}

export const GameControls = ({
  onResign,
  onOfferDraw,
  onRematch,
  isGameOver,
  isSpectator = false,
}: GameControlsProps) => {
  const [confirmingResign, setConfirmingResign] = useState(false);

  if (isSpectator) return null;

  return (
    <div
      className="flex items-center justify-center gap-2 p-2 bg-[var(--surface)] border border-[var(--border)] rounded-2xl w-full"
      style={{ boxShadow: 'var(--card-shadow)' }}
    >
      {!isGameOver ? (
        confirmingResign ? (
          <div className="flex items-center justify-center gap-2 w-full">
            <span className="text-xs font-bold text-[var(--text-muted)] mr-1">
              Resign match?
            </span>
            <button
              type="button"
              onClick={() => {
                setConfirmingResign(false);
                onResign();
              }}
              className="flex items-center gap-1 px-3 py-1.5 text-xs font-bold rounded-xl bg-rose-600 hover:bg-rose-500 text-white transition-colors cursor-pointer"
            >
              <Check className="w-3.5 h-3.5" />
              Yes, Resign
            </button>
            <button
              type="button"
              onClick={() => setConfirmingResign(false)}
              className="flex items-center gap-1 px-3 py-1.5 text-xs font-bold rounded-xl bg-[var(--surface-hover)] hover:bg-[var(--border)] text-[var(--text)] border border-[var(--border)] transition-colors cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
              Cancel
            </button>
          </div>
        ) : (
          <>
            <button
              type="button"
              onClick={() => setConfirmingResign(true)}
              className="flex-1 sm:flex-none flex items-center justify-center gap-1.5 px-4 py-2 text-xs font-bold rounded-xl bg-[var(--surface-hover)] hover:bg-rose-500/15 text-[var(--text)] hover:text-rose-500 border border-[var(--border)] hover:border-rose-500/50 transition-all cursor-pointer"
            >
              <Flag className="w-3.5 h-3.5 text-rose-500" />
              Resign
            </button>

            <button
              type="button"
              onClick={onOfferDraw}
              className="flex-1 sm:flex-none flex items-center justify-center gap-1.5 px-4 py-2 text-xs font-bold rounded-xl bg-[var(--surface-hover)] hover:bg-[var(--lime-dim)] text-[var(--text)] hover:text-[var(--lime-text)] border border-[var(--border)] hover:border-[var(--lime-btn-border)] transition-all cursor-pointer"
            >
              <Handshake className="w-3.5 h-3.5 text-[var(--lime-text)]" />
              Offer Draw
            </button>
          </>
        )
      ) : (
        <button
          type="button"
          onClick={onRematch}
          className="flex items-center gap-2 px-5 py-2 text-xs font-black uppercase tracking-wider rounded-xl bg-[#d4ff00] hover:bg-[#c5ee00] text-zinc-950 border border-[var(--lime-btn-border)] shadow-sm transition-transform hover:scale-[1.02] active:scale-95 cursor-pointer"
        >
          <RotateCcw className="w-4 h-4 stroke-[2.5]" />
          Request Rematch
        </button>
      )}
    </div>
  );
};
