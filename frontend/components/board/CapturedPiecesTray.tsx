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

  const capturedPieceColor: 'w' | 'b' =
    sortedCaptured[0]?.color === 'b'
      ? 'b'
      : sortedCaptured[0]?.color === 'w'
      ? 'w'
      : color === 'w'
      ? 'b'
      : 'w';

  // Match PlayerCard avatar contrast: White captured pieces on dark slate, Black pieces on light pearl
  const traySurfaceClass =
    capturedPieceColor === 'w'
      ? 'bg-[#23262f] border-zinc-700/80'
      : 'bg-[#e4e8f0] border-zinc-300/90';

  return (
    <div
      aria-label={`Captured pieces for ${color === 'w' ? 'White' : 'Black'}`}
      className={
        inline
          ? 'flex items-center gap-1 select-none min-w-0 max-w-full'
          : 'flex items-center gap-1.5 px-1 py-0.5 select-none flex-wrap'
      }
    >
      {sortedCaptured.length > 0 && (
        <div
          className={`inline-flex items-center rounded-md border shadow-xs min-w-0 overflow-hidden ${traySurfaceClass} ${
            inline ? 'px-1 py-[1px]' : 'px-1.5 py-0.5'
          }`}
        >
          {sortedCaptured.map((p, idx) => {
            const isSameTypeAsPrev = idx > 0 && sortedCaptured[idx - 1].type === p.type;
            return (
              <span
                key={`${p.type}-${p.color}-${idx}`}
                className={`inline-flex items-center justify-center shrink-0 transition-transform hover:scale-110 ${
                  isSameTypeAsPrev ? '-ml-1.5' : idx > 0 ? 'ml-0.5' : ''
                }`}
              >
                {renderMiniPiece(
                  p.type,
                  (p.color === 'b' ? 'b' : 'w') as 'w' | 'b',
                  inline ? 15 : 19
                )}
              </span>
            );
          })}
        </div>
      )}

      {advantage && (
        <span
          className={`font-extrabold rounded bg-[var(--lime-dim)] text-[var(--lime-text)] border border-[var(--lime-btn-border)]/40 tabular-nums shrink-0 ${
            inline ? 'text-[9px] px-1 py-0 leading-tight' : 'text-[10px] px-1.5 py-0.5'
          }`}
        >
          {advantage}
        </span>
      )}
    </div>
  );
};
