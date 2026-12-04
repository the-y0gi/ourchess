'use client';

import { SpiralKnight } from '@/components/board/SpiralChessPieces';

const MINI_BOARD_SQUARES = Array.from({ length: 9 }, (_, idx) => ({
  idx,
  isLight: idx % 2 === 0,
}));

interface KnightBoardLoaderProps {
  sizeClass?: string;
}

export function KnightBoardLoader({ sizeClass = 'w-[72px] h-[72px]' }: KnightBoardLoaderProps) {
  return (
    <div className="p-1 rounded-xl bg-[var(--surface)] border border-[var(--border)] shadow-md shrink-0">
      <div className={`relative ${sizeClass} rounded-lg overflow-hidden grid grid-cols-3 grid-rows-3`}>
        {MINI_BOARD_SQUARES.map((sq) => (
          <div
            key={sq.idx}
            style={{
              backgroundColor: sq.isLight ? 'var(--loader-sq-light)' : 'var(--loader-sq-dark)',
            }}
            className="w-full h-full"
          />
        ))}

        {/* Subtle Landing Square Glow */}
        <div
          aria-hidden="true"
          className="animate-knight-square pointer-events-none absolute top-0 left-0 w-1/3 h-1/3 bg-[#d4ff00]/22"
        />

        {/* Gliding Sculpted Spiral Knight */}
        <div
          aria-hidden="true"
          className="animate-knight-tour pointer-events-none absolute top-0 left-0 w-1/3 h-1/3 p-[2px] flex items-center justify-center"
        >
          <SpiralKnight color="w" svgStyle={{ width: '100%', height: '100%' }} />
        </div>
      </div>
    </div>
  );
}

export function MatchRoomLoader() {
  return (
    <div
      role="status"
      aria-live="polite"
      aria-label="Loading match room"
      className="min-h-[100dvh] bg-[var(--bg)] bg-chess-grid text-[var(--text)] flex flex-col items-center justify-center p-4 font-sans select-none"
    >
      {/* Minimal 3x3 Checkered Board with 8-Move Knight's Tour */}
      <KnightBoardLoader />
    </div>
  );
}
