'use client';

import { motion } from 'framer-motion';
import { Showcase3DScene } from './Showcase3DScene';

export const AcidStatementShowcase = () => {
  return (
    <section id="showcase" className="w-full max-w-6xl mx-auto px-4 py-14 sm:py-20">
      <motion.div
        initial={{ opacity: 0, y: 28 }}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={{ once: true, amount: 0.15 }}
        transition={{ duration: 0.55 }}
        className="relative rounded-[2rem] sm:rounded-[2.75rem] border-[4px] border-[var(--showcase-frame)] bg-[#d4ff00] text-zinc-950 shadow-2xl overflow-hidden px-5 py-10 sm:px-12 sm:py-12"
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
          {/* Top Player-First Editorial Copy */}
          <h2 className="text-xl sm:text-3xl md:text-[2.15rem] font-extrabold uppercase tracking-tight leading-[1.28] text-zinc-950">
            CHESS IS BETTER WHEN YOU{' '}
            <span className="inline-block px-3 py-0.5 rounded-xl bg-zinc-950 text-[#d4ff00] mx-0.5 shadow-sm">
              HEAR THE REACTION
            </span>
            <br className="hidden sm:inline" /> AND SEE EVERY{' '}
            <span className="inline-block px-3 py-0.5 rounded-xl bg-zinc-950 text-[#d4ff00] mx-0.5 shadow-sm">
              CAPTURE IN 3D
            </span>
          </h2>

          {/* Real-Time Three.js 3D Capture Battle Animation Stage */}
          <Showcase3DScene />

          {/* Bottom Player-First Editorial Copy */}
          <p className="text-lg sm:text-2xl md:text-[1.75rem] font-extrabold uppercase tracking-tight leading-[1.3] text-zinc-950">
            CREATE A ROOM IN ONE CLICK,{' '}
            <span className="inline-block px-3 py-0.5 rounded-xl bg-zinc-950 text-[#d4ff00] mx-0.5 shadow-sm">
              TALK LIVE DURING THE GAME
            </span>
            <br className="hidden sm:inline" /> AND LET FRIENDS WATCH EVERY MOVE
          </p>
        </div>
      </motion.div>
    </section>
  );
};
