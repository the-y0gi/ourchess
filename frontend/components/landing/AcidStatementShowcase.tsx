'use client';

import { useState, useCallback } from 'react';
import dynamic from 'next/dynamic';
import { motion } from 'framer-motion';
import { ArrowUpRight, Box, Mic, Swords, Users, Zap } from 'lucide-react';
import type {
  ShowcaseJumpStage,
  ShowcasePhaseState,
} from './Showcase3DScene';

const Showcase3DScene = dynamic(
  () => import('./Showcase3DScene').then((mod) => mod.Showcase3DScene),
  {
    ssr: false,
    loading: () => (
      <div className="w-full min-h-[300px] sm:min-h-[430px] rounded-2xl sm:rounded-[1.5rem] border border-[var(--border)] bg-[var(--bg)] flex flex-col items-center justify-center gap-2 p-6 text-center">
        <div className="w-9 h-9 rounded-xl bg-[#d4ff00]/15 border border-[#d4ff00]/40 flex items-center justify-center">
          <Box className="w-4 h-4 text-[var(--lime-text)] animate-pulse" />
        </div>
        <p className="text-xs font-extrabold uppercase tracking-wider text-[var(--text)]">
          Loading 3D Chess Arena...
        </p>
        <p className="text-[11px] text-[var(--text-muted)]">
          Preparing 0.16x Three.js capture showdown
        </p>
      </div>
    ),
  }
);

interface TacticalMoveItem {
  stage: ShowcaseJumpStage;
  ply: string;
  side: 'White' | 'Black';
  san: string;
  note: string;
  isCapture?: boolean;
}

const TACTICAL_MOVES: TacticalMoveItem[] = [
  { stage: 'MOVE_1', ply: '1.', side: 'White', san: 'Bg5', note: 'Pins f6 Knight' },
  { stage: 'MOVE_2', ply: '1...', side: 'Black', san: 'Be6', note: 'Challenges Bc4' },
  { stage: 'MOVE_3', ply: '2.', side: 'White', san: 'Nd5!', note: 'Double pin pressure' },
  { stage: 'MOVE_4', ply: '2...', side: 'Black', san: 'Na5?', note: 'Chases Bishop' },
  {
    stage: 'ATTACK',
    ply: '3.',
    side: 'White',
    san: 'Bxf6!',
    note: '0.16x 3D Shatter',
    isCapture: true,
  },
];

const EXPERIENCE_PERKS = [
  { icon: Mic, title: 'Live Voice Reactions', sub: 'Hear gasps in real time' },
  { icon: Box, title: '0.16x Bullet-Time', sub: 'Sculpted 3D capture VFX' },
  { icon: Users, title: '1-Click Spectators', sub: 'Share link so friends cheer' },
];

export const AcidStatementShowcase = () => {
  const [activePhase, setActivePhase] = useState<ShowcasePhaseState>('INTRO');
  const [stageRequest, setStageRequest] = useState<{
    stage: ShowcaseJumpStage;
    nonce: number;
  } | null>(null);

  const handleSelectMove = useCallback((stage: ShowcaseJumpStage) => {
    setStageRequest((prev) => ({ stage, nonce: (prev?.nonce ?? 0) + 1 }));
  }, []);

  const isCapturePhase =
    activePhase === 'ATTACK' || activePhase === 'SLOWMO' || activePhase === 'SETTLED';

  return (
    <section id="showcase" className="w-full max-w-7xl mx-auto px-4 sm:px-6 py-12 sm:py-24">
      {/* Editorial Section Header */}
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={{ once: true, amount: 0.2 }}
        transition={{ duration: 0.5 }}
        className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 sm:gap-6 mb-7 sm:mb-12"
      >
        <div className="max-w-3xl">
          <span className="text-[11px] sm:text-xs font-extrabold uppercase tracking-[0.2em] text-[var(--lime-text)] block mb-2 sm:mb-3">
            The 3D Arena
          </span>

          <h2 className="text-[1.75rem] sm:text-5xl md:text-[3.35rem] font-black tracking-[-0.03em] leading-[1.1] sm:leading-[1.04] text-[var(--text)]">
            Hear Every Reaction. <br className="hidden sm:inline" />
            See Every{' '}
            <span className="inline-block px-2.5 sm:px-3.5 py-0.5 rounded-xl sm:rounded-2xl bg-[#d4ff00] text-zinc-950 border border-[var(--lime-btn-border)] shadow-sm mt-1 sm:mt-0">
              Capture in 3D.
            </span>
          </h2>
        </div>

        <p className="text-[13px] sm:text-base text-[var(--text-muted)] font-medium leading-relaxed max-w-md">
          Create a room in one click, talk live with your opponent, and experience tactical
          captures explode in slow-motion while friends watch every move.
        </p>
      </motion.div>

      {/* Main Architectural Cinema Bento Stage */}
      <motion.div
        initial={{ opacity: 0, y: 24 }}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={{ once: true, amount: 0.12 }}
        transition={{ duration: 0.55, delay: 0.05 }}
        className="relative"
      >
        <div className="absolute -inset-4 bg-[#d4ff00]/10 blur-3xl rounded-full pointer-events-none" />

        <div className="relative rounded-2xl sm:rounded-[2.25rem] border border-[var(--border)] bg-[var(--surface)] p-2.5 sm:p-5 shadow-2xl">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-3.5 sm:gap-5 items-stretch">
            {/* Left Cinema Column: Interactive 3D Chessboard & Slow-Mo Capture */}
            <div className="lg:col-span-8 flex">
              <Showcase3DScene onPhaseChange={setActivePhase} stageRequest={stageRequest} />
            </div>

            {/* Right Column: Live Synced Tactical Feed + Perks + Play CTA */}
            <div className="lg:col-span-4 flex flex-col justify-between gap-3.5 sm:gap-4">
              {/* Interactive 5-Move Italian Game Breakdown */}
              <div className="rounded-2xl sm:rounded-[1.5rem] border border-[var(--border)] bg-[var(--bg)] p-3.5 sm:p-5 flex-1 flex flex-col justify-between">
                <div>
                  <div className="flex items-center justify-between gap-2 mb-3">
                    <div>
                      <span className="text-[10px] font-extrabold uppercase tracking-[0.16em] text-[var(--lime-text)] block">
                        Italian Game &bull; Pin Trap
                      </span>
                      <h3 className="text-sm sm:text-base font-black tracking-tight text-[var(--text)]">
                        Tactical Sequence
                      </h3>
                    </div>
                    <span className="text-[10px] font-bold px-2 py-0.5 sm:px-2.5 sm:py-1 rounded-full bg-[var(--surface)] border border-[var(--border)] text-[var(--text-muted)] shrink-0">
                      Tap any move
                    </span>
                  </div>

                  <div className="space-y-1.5">
                    {TACTICAL_MOVES.map((item) => {
                      const isActive =
                        item.stage === 'ATTACK' ? isCapturePhase : activePhase === item.stage;

                      return (
                        <button
                          key={item.stage}
                          type="button"
                          onClick={() => handleSelectMove(item.stage)}
                          className={`w-full flex items-center justify-between gap-2 px-2.5 sm:px-3 py-1.5 sm:py-2 rounded-xl border text-left transition-all cursor-pointer ${
                            isActive && item.isCapture
                              ? 'bg-[#d4ff00] border-[var(--lime-btn-border)] text-zinc-950 shadow-md'
                              : isActive
                              ? 'bg-[var(--lime-dim)] border-[#d4ff00] text-[var(--text)] shadow-sm'
                              : 'bg-[var(--surface)] border-[var(--border)] text-[var(--text)] hover:border-[#d4ff00]/60'
                          }`}
                        >
                          <div className="flex items-center gap-1.5 sm:gap-2 min-w-0">
                            <span
                              className={`text-[10px] sm:text-[11px] font-mono font-bold w-6 shrink-0 ${
                                isActive && item.isCapture
                                  ? 'text-zinc-900'
                                  : 'text-[var(--text-muted)]'
                              }`}
                            >
                              {item.ply}
                            </span>
                            <span
                              className={`w-2 h-2 sm:w-2.5 sm:h-2.5 rounded-full shrink-0 border ${
                                item.side === 'White'
                                  ? 'bg-[#e6e8ee] border-zinc-400'
                                  : 'bg-[#2a2d3a] border-zinc-600'
                              }`}
                            />
                            <span className="text-[11px] sm:text-xs font-black tracking-tight">
                              {item.san}
                            </span>
                          </div>

                          <span
                            className={`flex items-center gap-1 text-[10px] sm:text-[11px] font-semibold truncate ${
                              isActive && item.isCapture
                                ? 'text-zinc-950 font-extrabold'
                                : 'text-[var(--text-muted)]'
                            }`}
                          >
                            {item.isCapture && <Zap className="w-3 h-3 shrink-0" />}
                            {item.note}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Live Highlights Strip */}
                <div className="mt-3.5 sm:mt-4 pt-3 sm:pt-3.5 border-t border-[var(--border)] grid grid-cols-1 gap-2">
                  {EXPERIENCE_PERKS.map((perk) => {
                    const Icon = perk.icon;
                    return (
                      <div key={perk.title} className="flex items-center gap-2 sm:gap-2.5">
                        <div className="w-6 h-6 sm:w-7 sm:h-7 rounded-lg bg-[var(--surface)] border border-[var(--border)] flex items-center justify-center shrink-0">
                          <Icon className="w-3 h-3 sm:w-3.5 sm:h-3.5 text-[var(--lime-text)]" />
                        </div>
                        <div className="min-w-0 flex items-baseline gap-1.5 truncate">
                          <span className="text-[11px] sm:text-xs font-extrabold text-[var(--text)]">
                            {perk.title}
                          </span>
                          <span className="text-[10px] sm:text-[11px] font-medium text-[var(--text-muted)] truncate">
                            &mdash; {perk.sub}
                          </span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Primary Arena CTA */}
              <a
                href="#play"
                className="w-full flex items-center justify-center gap-2 px-4 sm:px-5 py-3 sm:py-3.5 rounded-xl sm:rounded-2xl bg-[#d4ff00] hover:bg-[#c2ea00] border border-[var(--lime-btn-border)] text-zinc-950 font-black text-xs sm:text-sm tracking-tight shadow-lg shadow-[#d4ff00]/15 transition-transform hover:scale-[1.01] active:scale-[0.99]"
              >
                <Swords className="w-4 h-4 stroke-[2.5]" />
                <span>Create a Room &amp; Play Live</span>
                <ArrowUpRight className="w-4 h-4 stroke-[2.5]" />
              </a>
            </div>
          </div>
        </div>
      </motion.div>
    </section>
  );
};
