'use client';

import { Flag, Handshake, RotateCcw, Volume2, VolumeX } from 'lucide-react';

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
    <div className="flex items-center justify-center gap-2 p-2 bg-slate-900/80 border border-slate-800 rounded-2xl">
      {!isGameOver ? (
        <>
          <button
            onClick={() => {
              if (confirm('Are you sure you want to resign this game?')) {
                onResign();
              }
            }}
            className="flex items-center gap-2 px-3.5 py-2 text-xs font-semibold rounded-xl bg-slate-800 hover:bg-rose-500/20 text-slate-300 hover:text-rose-300 border border-slate-700/80 hover:border-rose-500/40 transition-colors"
          >
            <Flag className="w-3.5 h-3.5 text-rose-400" />
            Resign
          </button>

          <button
            onClick={onOfferDraw}
            className="flex items-center gap-2 px-3.5 py-2 text-xs font-semibold rounded-xl bg-slate-800 hover:bg-amber-500/20 text-slate-300 hover:text-amber-300 border border-slate-700/80 hover:border-amber-500/40 transition-colors"
          >
            <Handshake className="w-3.5 h-3.5 text-amber-400" />
            Offer Draw
          </button>
        </>
      ) : (
        <button
          onClick={onRematch}
          className="flex items-center gap-2 px-5 py-2 text-sm font-bold rounded-xl bg-gradient-to-r from-amber-500 to-amber-600 hover:from-amber-400 hover:to-amber-500 text-slate-950 shadow-lg shadow-amber-500/20 transition-all hover:scale-105"
        >
          <RotateCcw className="w-4 h-4" />
          Request Rematch
        </button>
      )}
    </div>
  );
};
