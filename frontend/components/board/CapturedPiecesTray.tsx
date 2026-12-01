'use client';

import { useMemo } from 'react';
import {
  SpiralBishop,
  SpiralKnight,
  SpiralPawn,
  SpiralQueen,
  SpiralRook,
} from './SpiralChessPieces';

interface CapturedPiecesTrayProps {
  captured: Array<{ type: string; color: string }>;
  color: 'w' | 'b';
  opponentCaptured: Array<{ type: string; color: string }>;
  inline?: boolean;
}

const PIECE_VALUES: Record<string, number> = {
  p: 1,
  n: 3,
  b: 3,
  r: 5,
  q: 9,
  k: 0,
};

const renderMiniPiece = (type: string, color: 'w' | 'b', size: number) => {
  const style = { width: size, height: size };
  switch (type.toLowerCase()) {
    case 'q':
      return <SpiralQueen color={color} svgStyle={style} />;
    case 'r':
      return <SpiralRook color={color} svgStyle={style} />;
    case 'b':
      return <SpiralBishop color={color} svgStyle={style} />;
    case 'n':
      return <SpiralKnight color={color} svgStyle={style} />;
    default:
      return <SpiralPawn color={color} svgStyle={style} />;
  }
};

export const CapturedPiecesTray = ({
  captured,
  color,
  opponentCaptured,
  inline = false,
}: CapturedPiecesTrayProps) => {
  const sortedCaptured = useMemo(
    () =>
      [...captured].sort(
        (a, b) =>
          (PIECE_VALUES[b.type.toLowerCase()] || 0) -
          (PIECE_VALUES[a.type.toLowerCase()] || 0)
      ),
    [captured]
  );

  const advantage = useMemo(() => {
    const myScore = captured.reduce(
      (acc, curr) => acc + (PIECE_VALUES[curr.type.toLowerCase()] || 0),
      0
    );
    const oppScore = opponentCaptured.reduce(
      (acc, curr) => acc + (PIECE_VALUES[curr.type.toLowerCase()] || 0),
      0
    );
    const diff = myScore - oppScore;
    return diff > 0 ? `+${diff}` : null;
  }, [captured, opponentCaptured]);

  if (sortedCaptured.length === 0 && !advantage) {
    return null;
  }

  return (
    <div
      aria-label={`Captured pieces for ${color === 'w' ? 'White' : 'Black'}`}
      className={
        inline
          ? 'flex items-center gap-0 select-none overflow-hidden min-w-0'
          : 'flex items-center gap-0.5 px-1 py-0.5 select-none flex-wrap'
      }
    >
      {sortedCaptured.map((p, idx) => (
        <span
          key={`${p.type}-${p.color}-${idx}`}
          className="inline-flex items-center justify-center shrink-0 transition-transform hover:scale-125"
        >
          {renderMiniPiece(p.type, (p.color === 'b' ? 'b' : 'w') as 'w' | 'b', inline ? 14 : 17)}
        </span>
      ))}

      {advantage && (
        <span
          className={`font-extrabold rounded bg-[var(--lime-dim)] text-[var(--lime-text)] border border-[var(--lime-btn-border)]/40 tabular-nums shrink-0 ${
            inline ? 'text-[9px] px-1 py-0 ml-1 leading-tight' : 'text-[10px] px-1.5 py-0.5 ml-1'
          }`}
        >
          {advantage}
        </span>
      )}
    </div>
  );
};
