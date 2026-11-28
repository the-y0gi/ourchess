'use client';

import { useMemo } from 'react';

interface CapturedPiecesTrayProps {
  captured: Array<{ type: string; color: string }>;
  color: 'w' | 'b'; // tray for White or Black
  opponentCaptured: Array<{ type: string; color: string }>;
}

const PIECE_VALUES: Record<string, number> = {
  p: 1,
  n: 3,
  b: 3,
  r: 5,
  q: 9,
  k: 0,
};

const PIECE_SYMBOLS: Record<string, { w: string; b: string }> = {
  p: { w: '♙', b: '♟' },
  n: { w: '♘', b: '♞' },
  b: { w: '♗', b: '♝' },
  r: { w: '♖', b: '♜' },
  q: { w: '♕', b: '♛' },
};

export const CapturedPiecesTray = ({ captured, color, opponentCaptured }: CapturedPiecesTrayProps) => {
  // Calculate material difference
  const advantage = useMemo(() => {
    const myScore = captured.reduce((acc, curr) => acc + (PIECE_VALUES[curr.type.toLowerCase()] || 0), 0);
    const oppScore = opponentCaptured.reduce((acc, curr) => acc + (PIECE_VALUES[curr.type.toLowerCase()] || 0), 0);
    const diff = myScore - oppScore;
    return diff > 0 ? `+${diff}` : null;
  }, [captured, opponentCaptured]);

  return (
    <div className="flex items-center gap-1.5 min-h-[28px] text-xl select-none flex-wrap">
      {captured.map((p, idx) => {
        const symbol = PIECE_SYMBOLS[p.type.toLowerCase()]?.[p.color as 'w' | 'b'] || p.type;
        return (
          <span
            key={idx}
            className={`transition-transform hover:scale-125 ${
              p.color === 'w' ? 'text-slate-200 drop-shadow' : 'text-slate-900 drop-shadow-[0_1px_1px_rgba(255,255,255,0.4)]'
            }`}
          >
            {symbol}
          </span>
        );
      })}

      {advantage && (
        <span className="text-xs font-bold px-1.5 py-0.5 rounded-md bg-emerald-500/20 text-emerald-400 border border-emerald-500/30 ml-1">
          {advantage}
        </span>
      )}
    </div>
  );
};
