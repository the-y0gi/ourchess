'use client';

import { useState } from 'react';
import { motion } from 'framer-motion';
import { Eye, Mic, Swords, Clock, MousePointerClick } from 'lucide-react';
import {
  SpiralKing,
  SpiralQueen,
  SpiralRook,
  SpiralBishop,
  SpiralKnight,
  SpiralPawn,
} from '@/components/board/SpiralChessPieces';

interface LiveHeroShowcaseProps {
  username: string;
}

type SquarePiece = {
  type: 'k' | 'q' | 'r' | 'b' | 'n' | 'p';
  color: 'w' | 'b';
};

// Curated mid-game tactical position showcasing all Spiral pieces
const PREVIEW_POSITION: Record<string, SquarePiece> = {
  g8: { type: 'k', color: 'b' },
  f8: { type: 'r', color: 'b' },
  d8: { type: 'q', color: 'b' },
  a8: { type: 'r', color: 'b' },
  f7: { type: 'p', color: 'b' },
  g7: { type: 'p', color: 'b' },
  h7: { type: 'p', color: 'b' },
  c6: { type: 'n', color: 'b' },
  e5: { type: 'b', color: 'b' },
  d5: { type: 'p', color: 'b' },

  f5: { type: 'n', color: 'w' },
  h5: { type: 'q', color: 'w' },
  c4: { type: 'b', color: 'w' },
  e4: { type: 'p', color: 'w' },
  d3: { type: 'p', color: 'w' },
  f2: { type: 'p', color: 'w' },
  g2: { type: 'p', color: 'w' },
  h2: { type: 'p', color: 'w' },
  e1: { type: 'r', color: 'w' },
  g1: { type: 'k', color: 'w' },
};

const TACTIC_HINTS: Record<string, { moves: string[]; captureSquares: string[] }> = {
  f5: {
    moves: ['e7', 'g7', 'h6', 'd6', 'd4'],
    captureSquares: ['g7'],
  },
  h5: {
    moves: ['h7', 'h6', 'g6', 'f7', 'g5', 'e2'],
    captureSquares: ['h7', 'f7'],
  },
  c4: {
    moves: ['f7', 'e6', 'd5', 'b5', 'b3'],
    captureSquares: ['f7', 'd5'],
  },
};

const FILES = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'];
const RANKS = ['8', '7', '6', '5', '4', '3', '2', '1'];

const renderPiece = (piece: SquarePiece) => {
  switch (piece.type) {
    case 'k':
      return <SpiralKing color={piece.color} />;
    case 'q':
      return <SpiralQueen color={piece.color} />;
    case 'r':
      return <SpiralRook color={piece.color} />;
    case 'b':
      return <SpiralBishop color={piece.color} />;
    case 'n':
      return <SpiralKnight color={piece.color} />;
    case 'p':
      return <SpiralPawn color={piece.color} />;
  }
};

export const LiveHeroShowcase = ({ username }: LiveHeroShowcaseProps) => {
  const [activeSquare, setActiveSquare] = useState<'f5' | 'h5' | 'c4'>('f5');
  const activeHint = TACTIC_HINTS[activeSquare];
  const displayName = (username || '').trim() || 'Grandmaster';

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5, delay: 0.12 }}
      className="relative w-full max-w-[440px] xl:max-w-[465px] mx-auto"
    >
      {/* Ambient Glow Behind Arena Card */}
      <div className="absolute -inset-6 bg-[#d4ff00]/12 blur-3xl rounded-full pointer-events-none" />

      {/* Floating Spectator Badge (Top Right with Cutout Halo) */}
      <motion.div
        animate={{ y: [0, -3, 0] }}
        transition={{ repeat: Infinity, duration: 3.5, ease: 'easeInOut' }}
        className="hidden sm:flex absolute -top-3.5 right-5 z-20 items-center gap-2 px-3.5 py-1.5 rounded-full bg-zinc-950 text-white border-2 border-[var(--surface)] shadow-xl text-[11px] font-bold tracking-tight"
      >
        <span className="w-2 h-2 rounded-full bg-[#d4ff00] animate-pulse shadow-sm shadow-[#d4ff00]" />
        <Eye className="w-3.5 h-3.5 text-[#d4ff00]" />
        <span>14 Watching Live</span>
      </motion.div>

      {/* Main Preview Card */}
      <div
        className="relative z-10 rounded-[1.85rem] bg-[var(--surface)] border-2 border-[var(--border)] p-3.5 sm:p-4"
        style={{ boxShadow: 'var(--card-shadow)' }}
      >
        {/* Opponent Player Bar */}
        <div className="flex items-center justify-between px-3 py-2 rounded-2xl bg-[var(--surface-hover)] border border-[var(--border)] mb-2.5">
          <div className="flex items-center gap-2.5">
            <div className="w-7 h-7 rounded-lg bg-zinc-900 border border-zinc-700 flex items-center justify-center p-0.5">
              <SpiralKing color="b" />
            </div>
            <div>
              <div className="flex items-center gap-1.5">
                <span className="text-xs font-extrabold tracking-tight">Aarav_GM</span>
                <span className="text-[10px] font-mono px-1.5 py-0.2 rounded bg-[var(--surface)] border border-[var(--border)] text-[var(--text-muted)]">
                  1840
                </span>
              </div>
              <div className="flex items-center gap-1.5">
                <Mic className="w-2.5 h-2.5 text-[var(--lime-text)]" />
                <span className="text-[10px] font-bold text-[var(--lime-text)]">Voice Live</span>
                {/* Deterministic Theme Equalizer Bars */}
                <span className="flex items-end gap-0.5 h-2">
                  <span
                    className="w-0.5 h-1 rounded-full animate-pulse"
                    style={{ backgroundColor: 'var(--dot-live)' }}
                  />
                  <span
                    className="w-0.5 h-2 rounded-full animate-pulse"
                    style={{ backgroundColor: 'var(--dot-live)' }}
                  />
                  <span
                    className="w-0.5 h-1 rounded-full animate-pulse"
                    style={{ backgroundColor: 'var(--dot-live)' }}
                  />
                </span>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-xl bg-[var(--surface)] border border-[var(--border)] font-mono text-xs font-bold text-[var(--text-muted)]">
            <Clock className="w-3 h-3" />
            <span>09:42</span>
          </div>
        </div>

        {/* Interactive 8x8 Tactical Preview Board */}
        <div className="relative rounded-2xl overflow-hidden border border-[var(--border)] aspect-square w-full grid grid-cols-8 grid-rows-8 select-none shadow-inner">
          {RANKS.map((rank, rIdx) =>
            FILES.map((file, fIdx) => {
              const sq = `${file}${rank}`;
              const isDarkSquare = (rIdx + fIdx) % 2 === 1;
              const piece = PREVIEW_POSITION[sq];
              const isSelected = activeSquare === sq;
              const isLegalDot = activeHint.moves.includes(sq);
              const isCaptureTarget = activeHint.captureSquares.includes(sq);
              const isClickable = sq === 'f5' || sq === 'h5' || sq === 'c4';

              return (
                <button
                  key={sq}
                  type="button"
                  onClick={() => {
                    if (isClickable) setActiveSquare(sq as 'f5' | 'h5' | 'c4');
                  }}
                  aria-label={`Square ${sq}`}
                  className={`relative flex items-center justify-center transition-colors ${
                    isClickable ? 'cursor-pointer hover:brightness-110' : 'cursor-default'
                  }`}
                  style={{
                    backgroundColor: isSelected
                      ? 'rgba(212, 255, 0, 0.42)'
                      : isDarkSquare
                      ? 'var(--board-dark)'
                      : 'var(--board-light)',
                  }}
                >
                  {piece && <div className="w-[88%] h-[88%] relative z-10">{renderPiece(piece)}</div>}

                  {/* Legal Move Dot */}
                  {isLegalDot && !isCaptureTarget && (
                    <span className="w-2.5 h-2.5 sm:w-3 sm:h-3 rounded-full bg-[#d4ff00] shadow-md ring-2 ring-zinc-950/35 z-20" />
                  )}

                  {/* Capture Target Ring */}
                  {isCaptureTarget && (
                    <span className="absolute inset-1 rounded-full border-[2.5px] border-[#d4ff00] ring-1 ring-zinc-950/30 animate-pulse z-20" />
                  )}
                </button>
              );
            })
          )}
        </div>

        {/* Clean Interactive Tip Bar Between Board & Bottom Player */}
        <div className="flex items-center justify-between px-2 py-1.5 text-[10px] font-semibold text-[var(--text-muted)]">
          <span className="flex items-center gap-1.5">
            <MousePointerClick className="w-3 h-3 text-[var(--lime-text)]" />
            Click White Knight, Queen, or Bishop to preview
          </span>
          <span className="font-mono text-[var(--lime-text)] font-bold">Spiral Set</span>
        </div>

        {/* User Bottom Player Bar */}
        <div className="flex items-center justify-between px-3 py-2 rounded-2xl bg-[#d4ff00]/15 border border-[#d4ff00]/45">
          <div className="flex items-center gap-2.5">
            <div className="w-7 h-7 rounded-lg bg-white border border-zinc-300 flex items-center justify-center p-0.5">
              <SpiralKing color="w" />
            </div>
            <div>
              <div className="flex items-center gap-1.5">
                <span className="text-xs font-extrabold tracking-tight">{displayName}</span>
                <span className="text-[10px] font-mono px-1.5 py-0.2 rounded bg-[var(--surface)] border border-[var(--border)] text-[var(--text-muted)]">
                  1200
                </span>
              </div>
              <span className="text-[10px] font-bold text-[var(--lime-text)]">Your Turn • Move Ready</span>
            </div>
          </div>

          <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-xl bg-[#d4ff00] border border-[var(--lime-btn-border)] text-zinc-950 font-mono text-xs font-black shadow-sm">
            <Clock className="w-3 h-3 stroke-[2.5]" />
            <span>10:00</span>
          </div>
        </div>
      </div>

      {/* Floating 3D Capture Ready Badge (Bottom Left with Cutout Halo) */}
      <motion.div
        animate={{ y: [0, 3, 0] }}
        transition={{ repeat: Infinity, duration: 4, ease: 'easeInOut' }}
        className="hidden sm:flex absolute -bottom-3.5 left-5 z-20 items-center gap-2 px-3.5 py-1.5 rounded-full bg-zinc-950 text-[#d4ff00] border-2 border-[var(--surface)] shadow-xl text-[11px] font-extrabold tracking-tight"
      >
        <Swords className="w-3.5 h-3.5" />
        <span>3D Capture Showdown Armed</span>
      </motion.div>
    </motion.div>
  );
};
