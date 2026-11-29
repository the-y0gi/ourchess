'use client';

import { motion } from 'framer-motion';
import { SpiralKing, SpiralKnight, SpiralQueen } from '@/components/board/SpiralChessPieces';

export const AcidStatementShowcase = () => {
  return (
    <section id="showcase" className="w-full max-w-6xl mx-auto px-4 py-14 sm:py-20">
      {/* Sleek Device/Frame Wrapper inspired by Reference Image 3 */}
      <motion.div
        initial={{ opacity: 0, y: 28 }}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={{ once: true, amount: 0.2 }}
        transition={{ duration: 0.55 }}
        className="relative rounded-[2rem] sm:rounded-[2.75rem] border-[4px] border-[var(--showcase-frame)] bg-[#d4ff00] text-zinc-950 shadow-2xl overflow-hidden px-5 py-10 sm:px-12 sm:py-14"
      >
        {/* Dynamic Wavy Ribbon Background SVG */}
        <svg
          className="absolute inset-0 w-full h-full pointer-events-none opacity-45"
          viewBox="0 0 1200 600"
          preserveAspectRatio="none"
          fill="none"
        >
          <path
            d="M-60 390 C 120 260, 260 470, 460 320 C 640 180, 780 430, 960 280 C 1080 180, 1180 260, 1280 210"
            stroke="#b6e200"
            strokeWidth="44"
            strokeLinecap="round"
          />
        </svg>

        <div className="relative z-10 flex flex-col items-center text-center max-w-4xl mx-auto">
          {/* Top Editorial Uppercase Copy with Sharp Highlight Capsules */}
          <h2 className="text-xl sm:text-3xl md:text-[2.15rem] font-extrabold uppercase tracking-tight leading-[1.28] text-zinc-950">
            OUR CHESS. IS A{' '}
            <span className="inline-block px-3 py-0.5 rounded-xl bg-zinc-950 text-[#d4ff00] mx-0.5 shadow-sm">
              LIVE ARENA
            </span>{' '}
            FOR STRATEGISTS
            <br className="hidden sm:inline" /> WHO WANT MORE THAN SILENT MOVES AND{' '}
            <span className="inline-block px-3 py-0.5 rounded-xl bg-zinc-950 text-[#d4ff00] mx-0.5 shadow-sm">
              FLAT BOARDS
            </span>
          </h2>

          {/* Mathematically Perfect Split-Circle Centerpiece */}
          <motion.div
            whileHover={{ scale: 1.03 }}
            transition={{ type: 'spring', stiffness: 260, damping: 20 }}
            className="my-9 sm:my-11 relative w-64 h-64 sm:w-72 sm:h-72 rounded-full overflow-hidden border-[3px] border-zinc-950 shadow-2xl grid grid-rows-2 bg-zinc-950"
          >
            {/* Top Hemisphere: Obsidian Stage with High-Contrast White Ceramic Pieces */}
            <div className="relative bg-zinc-950 flex items-end justify-center gap-3 pb-3 px-6 overflow-hidden">
              <div className="absolute inset-0 bg-[radial-gradient(circle_at_50%_100%,rgba(212,255,0,0.28),transparent_70%)] pointer-events-none" />
              <div className="w-14 h-14 sm:w-16 sm:h-16 relative z-10 -rotate-6">
                <SpiralKnight color="w" />
              </div>
              <div className="w-20 h-20 sm:w-22 sm:h-22 relative z-10">
                <SpiralKing color="w" />
              </div>
              <div className="w-14 h-14 sm:w-16 sm:h-16 relative z-10 rotate-6">
                <SpiralQueen color="w" />
              </div>
            </div>

            {/* Bottom Hemisphere: Pure Ceramic White with Crisp Callout */}
            <div className="relative bg-white text-zinc-950 flex flex-col items-center justify-center px-6 pt-2 border-t-[3px] border-[#d4ff00]">
              <span className="text-[10px] font-black uppercase tracking-[0.22em] text-zinc-500">
                3D IMPACT • P2P VOICE
              </span>
              <span className="text-lg sm:text-xl font-black tracking-tight text-zinc-950 leading-tight mt-1">
                EVERY CAPTURE COUNTS
              </span>
            </div>

            {/* Center Split Floating VS Pill */}
            <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 z-20 px-2.5 py-0.5 rounded-full bg-[#d4ff00] border-2 border-zinc-950 text-[10px] font-black uppercase tracking-widest text-zinc-950 shadow">
              3D
            </div>
          </motion.div>

          {/* Bottom Editorial Uppercase Copy */}
          <p className="text-lg sm:text-2xl md:text-[1.75rem] font-extrabold uppercase tracking-tight leading-[1.3] text-zinc-950">
            TALK IN REAL-TIME,{' '}
            <span className="inline-block px-3 py-0.5 rounded-xl bg-zinc-950 text-[#d4ff00] mx-0.5 shadow-sm">
              WATCH PIECES SHATTER IN 3D
            </span>
            <br className="hidden sm:inline" /> AND LET FRIENDS SPECTATE EVERY MATCH TOGETHER
          </p>
        </div>
      </motion.div>
    </section>
  );
};
