'use client';

import { Flag, Handshake, RotateCcw } from 'lucide-react';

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
  if (isSpectator) return null;

  return (
    <div className="flex items-center justify-center gap-2 p-2 bg-surface border border-border rounded-2xl w-full">
      {!isGameOver ? (
        <>
          <button
            onClick={() => {
              if (confirm('Are you sure you want to resign this game?')) {
                onResign();
              }
            }}
            className="flex items-center gap-2 px-4 py-2 text-xs font-bold rounded-xl bg-surface-hover hover:bg-rose-500/20 text-text-muted hover:text-rose-400 border border-border hover:border-rose-500/50 transition-all"
          >
            <Flag className="w-3.5 h-3.5 text-rose-500" />
            Resign
          </button>

          <button
            onClick={onOfferDraw}
            className="flex items-center gap-2 px-4 py-2 text-xs font-bold rounded-xl bg-surface-hover hover:bg-[#d4ff00]/20 text-text-muted hover:text-[#d4ff00] border border-border hover:border-[#d4ff00]/50 transition-all"
          >
            <Handshake className="w-3.5 h-3.5 text-[#d4ff00]" />
            Offer Draw
          </button>
        </>
      ) : (
        <button
          onClick={onRematch}
          className="flex items-center gap-2 px-6 py-2.5 text-xs font-black uppercase tracking-wider rounded-xl bg-[#d4ff00] hover:bg-[#c2ea00] text-slate-950 shadow-lg shadow-[#d4ff00]/25 transition-all hover:scale-105 active:scale-95"
        >
          <RotateCcw className="w-4 h-4 stroke-[2.5]" />
          Request Rematch
        </button>
      )}
    </div>
  );
};
