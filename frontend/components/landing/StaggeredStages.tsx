'use client';

import { motion } from 'framer-motion';

interface StageCard {
  num: string;
  tag: string;
  title: string;
  description: string;
  pills: string[];
  variant: 'dark' | 'lime';
  staggered?: boolean;
}

const STAGES: StageCard[] = [
  {
    num: '01',
    tag: 'VOICE',
    title: 'WebRTC Live Talk',
    description:
      'Connect mic-to-mic directly between players with peer-to-peer WebRTC audio. Zero server bandwidth load and instant reactions.',
    pills: ['P2P Audio', 'Mic Mute', 'Wave Status', 'Free STUN'],
    variant: 'dark',
    staggered: false,
  },
  {
    num: '02',
    tag: '3D FX',
    title: 'Capture Showdown',
    description:
      'Lightning-fast 2D precision for every move — and the moment a piece is taken, Three.js triggers a 3D battle burst with particles.',
    pills: ['Three.js FX', 'Spiral Pieces', 'Zero Lag 2D', 'Material Tray'],
    variant: 'lime',
    staggered: true,
  },
  {
    num: '03',
    tag: 'ARENA',
    title: 'Spectators & Emotes',
    description:
      'Share your match URL with friends. Viewers join live as spectators to watch clocks tick, chat, and throw animated King emotes.',
    pills: ['Live Spectate', 'Viewer Count', 'King Emotes', 'Room Chat'],
    variant: 'dark',
    staggered: false,
  },
  {
    num: '04',
    tag: 'ENGINE',
    title: 'Bots & Review',
    description:
      'Sharpen tactics against Stockfish AI levels, play 5/10/15 min clocks, and review matches with accuracy % and blunder alerts.',
    pills: ['Stockfish Bot', 'Accuracy %', 'Premoves', '5m / 10m / 15m'],
    variant: 'lime',
    staggered: true,
  },
];

export const StaggeredStages = () => {
  return (
    <section id="features" className="w-full max-w-7xl mx-auto px-4 sm:px-6 py-20 sm:py-28">
      {/* Editorial Header (Left-aligned bold Urbanist style from Reference Image 1) */}
      <div className="max-w-3xl mb-14 sm:mb-16">
        <motion.h2
          initial={{ opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          className="text-4xl sm:text-5xl md:text-6xl font-black tracking-[-0.03em] leading-[1.03] text-[var(--text)]"
        >
          From Opening Move <br />
          to Final Checkmate.
        </motion.h2>
        <motion.p
          initial={{ opacity: 0, y: 15 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          transition={{ delay: 0.1 }}
          className="mt-5 text-base sm:text-lg text-[var(--text-muted)] font-medium leading-relaxed max-w-xl"
        >
          Four core pillars built into Our Chess. — blending fast authoritative chess mechanics with live voice, 3D captures, and spectator energy.
        </motion.p>
      </div>

      {/* 4 Staggered Cards Grid (Reference Image 1 exact aesthetic) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5 lg:pb-10">
        {STAGES.map((stage, idx) => {
          const isLime = stage.variant === 'lime';

          return (
            <motion.div
              key={stage.num}
              initial={{ opacity: 0, y: 24 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ delay: idx * 0.08 }}
              className={`rounded-[1.75rem] p-6 sm:p-7 flex flex-col justify-between min-h-[380px] transition-transform duration-300 hover:-translate-y-1.5 ${
                stage.staggered ? 'lg:translate-y-10' : ''
              } ${
                isLime
                  ? 'bg-[#d4ff00] text-zinc-950 border border-[#d4ff00] shadow-2xl shadow-[#d4ff00]/15'
                  : 'bg-[var(--surface)] text-[var(--text)] border border-[var(--border)] shadow-xl'
              }`}
            >
              <div>
                {/* Top Number & Tag */}
                <div className="flex items-start justify-between mb-6">
                  <span
                    className={`text-4xl font-light tracking-tight font-sans ${
                      isLime ? 'text-zinc-950' : 'text-[var(--lime-text)]'
                    }`}
                  >
                    {stage.num}
                  </span>
                  <span
                    className={`text-[10px] font-bold uppercase tracking-[0.18em] mt-1.5 ${
                      isLime ? 'text-zinc-900/75' : 'text-[var(--text-muted)]'
                    }`}
                  >
                    {stage.tag}
                  </span>
                </div>

                {/* Card Title */}
                <h3 className="text-2xl font-extrabold tracking-tight leading-tight mb-4">
                  {stage.title}
                </h3>

                {/* Subtle Horizontal Divider */}
                <div
                  className={`w-full h-px mb-4 ${
                    isLime ? 'bg-zinc-950/15' : 'bg-[var(--border)]'
                  }`}
                />

                {/* Description */}
                <p
                  className={`text-sm leading-relaxed font-medium ${
                    isLime ? 'text-zinc-900/90' : 'text-[var(--text-muted)]'
                  }`}
                >
                  {stage.description}
                </p>
              </div>

              {/* Bottom Pill Tags */}
              <div className="mt-8 flex flex-wrap gap-2">
                {stage.pills.map((pill) => (
                  <span
                    key={pill}
                    className={`text-[11px] font-semibold px-3 py-1 rounded-full border ${
                      isLime
                        ? 'border-zinc-950/25 text-zinc-950 bg-zinc-950/5'
                        : 'border-[var(--border)] text-[var(--text-muted)] bg-[var(--surface-hover)]/60'
                    }`}
                  >
                    {pill}
                  </span>
                ))}
              </div>
            </motion.div>
          );
        })}
      </div>
    </section>
  );
};
