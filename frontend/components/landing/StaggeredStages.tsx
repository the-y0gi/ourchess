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
    title: 'Real-Time Voice Chat',
    description:
      'Talk directly with your opponent while playing. Mute or unmute in one click, react to blunders, and enjoy real banter.',
    pills: ['Built-in Mic', '1-Click Mute', 'Clear Audio', 'Live Reaction'],
    variant: 'dark',
    staggered: false,
  },
  {
    num: '02',
    tag: 'CAPTURES',
    title: '3D Capture Battles',
    description:
      'Move effortlessly on a fast tactical board — and watch every captured piece trigger a dramatic 3D battle scene before hitting the tray.',
    pills: ['3D Showdown', 'Custom Pieces', 'Material Score', 'Sound Effects'],
    variant: 'lime',
    staggered: true,
  },
  {
    num: '03',
    tag: 'SPECTATE',
    title: 'Watch & Cheer Live',
    description:
      'Share your match link anywhere. Friends join instantly as spectators to watch moves unfold, track clocks, and send emotes.',
    pills: ['Watch Live', 'Viewer Count', 'Match Chat', 'King Emotes'],
    variant: 'dark',
    staggered: false,
  },
  {
    num: '04',
    tag: 'MODES',
    title: 'Bullet, Blitz & Rapid',
    description:
      'Pick the pace that fits your mood — from 1-minute Bullet scrambles to 5, 10, and 15-minute matches with instant rematches.',
    pills: ['1m Bullet', '3m & 5m Blitz', '10m & 15m Rapid', 'Quick Rematch'],
    variant: 'lime',
    staggered: true,
  },
];

export const StaggeredStages = () => {
  return (
    <section id="features" className="w-full max-w-7xl mx-auto px-4 sm:px-6 py-12 sm:py-24">
      {/* Player-Focused Editorial Header */}
      <div className="max-w-3xl mb-8 sm:mb-16">
        <motion.h2
          initial={{ opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          className="text-[1.85rem] sm:text-5xl md:text-6xl font-black tracking-[-0.03em] leading-[1.06] sm:leading-[1.03] text-[var(--text)]"
        >
          Every Move Counts. <br />
          Built for Real Play.
        </motion.h2>
        <motion.p
          initial={{ opacity: 0, y: 15 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          transition={{ delay: 0.1 }}
          className="mt-3 sm:mt-5 text-[13px] sm:text-lg text-[var(--text-muted)] font-medium leading-relaxed max-w-xl"
        >
          Whether you are playing a fast 1-minute blitz or a 15-minute match with friends, everything you need lives right on the board.
        </motion.p>
      </div>

      {/* 4 Staggered Cards Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-5 lg:pb-10">
        {STAGES.map((stage, idx) => {
          const isLime = stage.variant === 'lime';

          return (
            <motion.div
              key={stage.num}
              initial={{ opacity: 0, y: 24 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ delay: idx * 0.08 }}
              className={`rounded-2xl sm:rounded-[1.75rem] p-5 sm:p-7 flex flex-col justify-between min-h-0 sm:min-h-[340px] lg:min-h-[380px] transition-transform duration-300 hover:-translate-y-1.5 ${
                stage.staggered ? 'lg:translate-y-10' : ''
              } ${
                isLime
                  ? 'bg-[#d4ff00] text-zinc-950 border border-[#d4ff00] shadow-2xl shadow-[#d4ff00]/15'
                  : 'bg-[var(--surface)] text-[var(--text)] border border-[var(--border)] shadow-xl'
              }`}
            >
              <div>
                {/* Top Number & Tag */}
                <div className="flex items-start justify-between mb-4 sm:mb-6">
                  <span
                    className={`text-3xl sm:text-4xl font-light tracking-tight font-sans ${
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
                <h3 className="text-xl sm:text-2xl font-extrabold tracking-tight leading-tight mb-2.5 sm:mb-4">
                  {stage.title}
                </h3>

                {/* Subtle Horizontal Divider */}
                <div
                  className={`w-full h-px mb-3 sm:mb-4 ${
                    isLime ? 'bg-zinc-950/15' : 'bg-[var(--border)]'
                  }`}
                />

                {/* Description */}
                <p
                  className={`text-[13px] sm:text-sm leading-relaxed font-medium ${
                    isLime ? 'text-zinc-900/90' : 'text-[var(--text-muted)]'
                  }`}
                >
                  {stage.description}
                </p>
              </div>

              {/* Bottom Pill Tags */}
              <div className="mt-5 sm:mt-8 flex flex-wrap gap-1.5 sm:gap-2">
                {stage.pills.map((pill) => (
                  <span
                    key={pill}
                    className={`text-[10px] sm:text-[11px] font-semibold px-2.5 sm:px-3 py-1 rounded-full border ${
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
