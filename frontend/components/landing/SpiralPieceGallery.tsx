'use client';

import { useState } from 'react';
import { motion } from 'framer-motion';
import {
  SpiralKing,
  SpiralQueen,
  SpiralRook,
  SpiralBishop,
  SpiralKnight,
  SpiralPawn,
} from '@/components/board/SpiralChessPieces';

const PIECE_LIST = [
  { name: 'King', role: 'Protect at All Costs', value: 'Royal', Component: SpiralKing },
  { name: 'Queen', role: 'Strongest Attacker', value: '9 pts', Component: SpiralQueen },
  { name: 'Rook', role: 'Open File Control', value: '5 pts', Component: SpiralRook },
  { name: 'Bishop', role: 'Long-Range Diagonal', value: '3 pts', Component: SpiralBishop },
  { name: 'Knight', role: 'Master of Forks', value: '3 pts', Component: SpiralKnight },
  { name: 'Pawn', role: 'Front Vanguard', value: '1 pt', Component: SpiralPawn },
];

export const SpiralPieceGallery = () => {
  const [previewColor, setPreviewColor] = useState<'b' | 'w'>('b');

  return (
    <section
      id="pieces"
      className="w-full max-w-7xl mx-auto px-4 sm:px-6 py-12 sm:py-24 border-t border-[var(--border)]"
    >
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-5 sm:gap-6 mb-8 sm:mb-12">
        <div>
          <span className="text-[11px] sm:text-xs font-extrabold uppercase tracking-[0.2em] text-[var(--lime-text)]">
            The Pieces
          </span>
          <h2 className="text-[1.75rem] sm:text-5xl font-black tracking-tight mt-1.5 sm:mt-2 text-[var(--text)] leading-tight">
            Sculpted for Instant Clarity.
          </h2>
          <p className="text-[13px] sm:text-base text-[var(--text-muted)] mt-2 max-w-xl font-medium">
            Every piece is crafted for fast recognition under time pressure — whether you are dragging moves on desktop or tapping on mobile.
          </p>
        </div>

        {/* Toggle Black / White Piece Preview */}
        <div className="inline-flex p-1 rounded-2xl bg-[var(--surface)] border border-[var(--border)] self-start">
          <button
            onClick={() => setPreviewColor('b')}
            className={`px-3.5 sm:px-4 py-1.5 sm:py-2 rounded-xl text-[11px] sm:text-xs font-extrabold transition-all ${
              previewColor === 'b'
                ? 'bg-[#d4ff00] text-zinc-950 shadow'
                : 'text-[var(--text-muted)] hover:text-[var(--text)]'
            }`}
          >
            Black Set
          </button>
          <button
            onClick={() => setPreviewColor('w')}
            className={`px-3.5 sm:px-4 py-1.5 sm:py-2 rounded-xl text-[11px] sm:text-xs font-extrabold transition-all ${
              previewColor === 'w'
                ? 'bg-[#d4ff00] text-zinc-950 shadow'
                : 'text-[var(--text-muted)] hover:text-[var(--text)]'
            }`}
          >
            White Set
          </button>
        </div>
      </div>

      {/* 6-Piece Showcase Grid */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3 sm:gap-4">
        {PIECE_LIST.map(({ name, role, value, Component }, idx) => (
          <motion.div
            key={name}
            initial={{ opacity: 0, y: 15 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            transition={{ delay: idx * 0.05 }}
            whileHover={{ y: -6 }}
            className="group relative rounded-2xl sm:rounded-3xl bg-[var(--surface)] border border-[var(--border)] hover:border-[#d4ff00]/70 p-3 sm:p-4 flex flex-col items-center justify-between transition-all shadow-sm hover:shadow-2xl hover:shadow-[#d4ff00]/10 overflow-hidden"
          >
            <div className="w-full flex items-center justify-between gap-1 text-[9px] sm:text-[10px] font-mono text-[var(--text-muted)] z-10">
              <span className="truncate">{role}</span>
              <span className="font-bold text-[var(--lime-text)] shrink-0">{value}</span>
            </div>

            <div className="relative w-full aspect-square my-1.5 sm:my-2 rounded-xl sm:rounded-2xl bg-[var(--surface-hover)]/70 border border-[var(--border)]/50 flex items-center justify-center overflow-hidden">
              <div
                className="absolute inset-x-0 bottom-0 h-1/3 opacity-35"
                style={{
                  backgroundImage:
                    'linear-gradient(45deg, var(--border) 25%, transparent 25%), linear-gradient(-45deg, var(--border) 25%, transparent 25%), linear-gradient(45deg, transparent 75%, var(--border) 75%), linear-gradient(-45deg, transparent 75%, var(--border) 75%)',
                  backgroundSize: '20px 20px',
                  backgroundPosition: '0 0, 0 10px, 10px -10px, -10px 0px',
                }}
              />
              <div className="absolute inset-0 bg-[radial-gradient(circle_at_50%_45%,rgba(212,255,0,0.18),transparent_68%)] opacity-0 group-hover:opacity-100 transition-opacity duration-300" />

              <div className="w-24 h-24 sm:w-32 sm:h-32 md:w-36 md:h-36 relative z-10 transition-transform duration-300 group-hover:scale-110">
                <Component color={previewColor} />
              </div>
            </div>

            <div className="w-full text-center pt-1 sm:pt-2">
              <span className="font-extrabold text-xs sm:text-sm tracking-tight">{name}</span>
            </div>
          </motion.div>
        ))}
      </div>
    </section>
  );
};
