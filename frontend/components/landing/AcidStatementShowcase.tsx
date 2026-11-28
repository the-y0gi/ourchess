'use client';

import { motion } from 'framer-motion';
import { SpiralKing, SpiralKnight } from '@/components/board/SpiralChessPieces';

export const AcidStatementShowcase = () => {
  return (
    <section id="showcase" className="w-full max-w-6xl mx-auto px-4 py-16 sm:py-24">
      {/* Sleek Device/Frame Wrapper inspired by Reference Image 3 */}
      <motion.div
        initial={{ opacity: 0, y: 30 }}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={{ once: true, amount: 0.2 }}
        transition={{ duration: 0.6 }}
        className="relative rounded-[2.2rem] sm:rounded-[3rem] border-[6px] sm:border-[10px] border-zinc-900 dark:border-zinc-800 bg-[#d4ff00] text-zinc-950 shadow-2xl shadow-[#d4ff00]/10 overflow-hidden px-6 py-12 sm:px-14 sm:py-16"
      >
        {/* Dynamic Wavy Ribbon Background SVG (Reference Image 3 style) */}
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
          {/* Top Editorial Uppercase Copy */}
          <h2 className="text-xl sm:text-3xl md:text-4xl font-extrabold uppercase tracking-tight leading-[1.15] text-zinc-950">
            OUR CHESS. IS A{' '}
            <span className="underline decoration-zinc-950/80 decoration-2 underline-offset-4">
              LIVE ARENA FOR STRATEGISTS
            </span>
            <br className="hidden sm:inline" /> WHO WANT MORE THAN SILENT
            <br className="hidden sm:inline" /> MOVES AND{' '}
            <span className="underline decoration-zinc-950/80 decoration-2 underline-offset-4">
              FLAT 2D BOARDS
            </span>
          </h2>

          {/* Center Split Circular Arch Visual (Reference Image 3 centerpiece) */}
          <div className="my-10 sm:my-12 relative flex flex-col items-center gap-2.5">
            {/* Top Half-Circle Showcase */}
            <motion.div
              whileHover={{ scale: 1.04, y: -3 }}
              className="w-56 sm:w-72 h-28 sm:h-36 rounded-t-full bg-zinc-950 text-white border-2 border-zinc-900 shadow-xl flex items-end justify-center gap-6 pb-3 px-6 overflow-hidden relative"
            >
              <div className="absolute inset-0 bg-[radial-gradient(circle_at_50%_100%,rgba(212,255,0,0.22),transparent_70%)] pointer-events-none" />
              <div className="w-16 h-16 sm:w-20 sm:h-20 relative z-10 -rotate-6">
                <SpiralKnight color="w" />
              </div>
              <div className="w-20 h-20 sm:w-24 sm:h-24 relative z-10">
                <SpiralKing color="w" />
              </div>
              <div className="w-16 h-16 sm:w-20 sm:h-20 relative z-10 rotate-6">
                <SpiralKnight color="b" />
              </div>
            </motion.div>

            {/* Bottom Half-Circle Showcase */}
            <motion.div
              whileHover={{ scale: 1.04, y: 3 }}
              className="w-56 sm:w-72 h-24 sm:h-28 rounded-b-full bg-white text-zinc-950 border-2 border-zinc-900 shadow-xl flex flex-col items-center justify-center px-6 relative overflow-hidden"
            >
              <span className="text-[10px] sm:text-xs font-black uppercase tracking-[0.2em] text-zinc-500">
                3D IMPACT • P2P VOICE
              </span>
              <span className="text-lg sm:text-2xl font-black tracking-tight text-zinc-950 mt-0.5">
                EVERY CAPTURE COUNTS
              </span>
            </motion.div>
          </div>

          {/* Bottom Editorial Uppercase Copy */}
          <p className="text-lg sm:text-2xl md:text-3xl font-extrabold uppercase tracking-tight leading-[1.2] text-zinc-950">
            TALK IN REAL-TIME,{' '}
            <span className="underline decoration-zinc-950/80 decoration-2 underline-offset-4">
              WATCH PIECES SHATTER IN 3D
            </span>
            <br className="hidden sm:inline" /> AND LET FRIENDS SPECTATE
            <br className="hidden sm:inline" /> EVERY MATCH TOGETHER
          </p>
        </div>
      </motion.div>
    </section>
  );
};
