'use client';

import { useState } from 'react';
import { motion } from 'framer-motion';
import {
  Swords,
  Clock,
  ArrowRight,
  Zap,
  Users,
  Bot,
  Search,
  X,
  Sparkles,
} from 'lucide-react';
import { SpiralKing, SpiralQueen } from '@/components/board/SpiralChessPieces';

export const TIME_PRESETS = [
  { key: 'BULLET_1', label: '1 min', sub: 'Bullet', icon: '⚡' },
  { key: 'BLITZ_3', label: '3 min', sub: 'Blitz', icon: '🔥' },
  { key: 'BLITZ_5', label: '5 min', sub: 'Blitz', icon: '⏱️' },
  { key: 'RAPID_10', label: '10 min', sub: 'Rapid', icon: '🏆' },
  { key: 'RAPID_15', label: '15 min', sub: 'Rapid', icon: '⏳' },
];

type PlayTab = 'create' | 'matchmaking' | 'join';

interface HeroSectionProps {
  isConnected: boolean;
  selectedTimeControl: string;
  onSelectTimeControl: (key: string) => void;
  isCreatingRoom: boolean;
  isSearchingMatch: boolean;
  onCreateRoom: () => void;
  onStartMatchmaking: () => void;
  onCancelMatchmaking: () => void;
  onJoinRoom: (roomId: string) => void;
}

export const HeroSection = ({
  isConnected,
  selectedTimeControl,
  onSelectTimeControl,
  isCreatingRoom,
  isSearchingMatch,
  onCreateRoom,
  onStartMatchmaking,
  onCancelMatchmaking,
  onJoinRoom,
}: HeroSectionProps) => {
  const [activeTab, setActiveTab] = useState<PlayTab>('create');
  const [roomCode, setRoomCode] = useState('');

  const handleJoinSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!roomCode.trim()) return;
    onJoinRoom(roomCode.trim());
  };

  return (
    <section className="relative w-full overflow-hidden bg-chess-grid pt-8 pb-20 sm:pt-14 sm:pb-28 border-b border-[var(--border)]">
      {/* Ambient Radial Acid-Lime & Fog Vignette */}
      <div className="absolute top-0 left-1/2 -translate-x-1/2 w-[780px] h-[420px] bg-[#d4ff00]/10 blur-[130px] rounded-full pointer-events-none" />
      <div className="absolute inset-0 bg-gradient-to-b from-transparent via-transparent to-[var(--bg)] pointer-events-none" />

      {/* Floating Sculpted Spiral Pieces (Subtle Atmospheric Backdrop on Desktop) */}
      <motion.div
        initial={{ opacity: 0, x: -30 }}
        animate={{ opacity: 0.18, x: 0 }}
        transition={{ duration: 0.8 }}
        className="hidden lg:block absolute left-8 top-24 w-44 h-44 pointer-events-none select-none -rotate-12"
      >
        <SpiralKing color="w" />
      </motion.div>

      <motion.div
        initial={{ opacity: 0, x: 30 }}
        animate={{ opacity: 0.22, x: 0 }}
        transition={{ duration: 0.8 }}
        className="hidden lg:block absolute right-8 top-28 w-44 h-44 pointer-events-none select-none rotate-12"
      >
        <SpiralQueen color="b" />
      </motion.div>

      <div className="relative z-10 max-w-7xl mx-auto px-4 sm:px-6 flex flex-col items-center">
        {/* Micro-Badge */}
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-[var(--surface)] border border-[var(--border)] text-[var(--lime-text)] text-[11px] sm:text-xs font-extrabold uppercase tracking-[0.18em] shadow-sm mb-6"
        >
          <Sparkles className="w-3.5 h-3.5 text-[#d4ff00]" />
          <span>Voice Chess • 3D Showdowns • Live Spectators</span>
        </motion.div>

        {/* Monumental Editorial Wordmark (Inspired by Reference Image 2) */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.08 }}
          className="w-full text-center select-none"
        >
          <h1 className="text-[clamp(3.6rem,13vw,10rem)] font-black tracking-[-0.045em] leading-[0.88] text-[var(--text)]">
            Our Chess<span className="text-[#d4ff00]">.</span>
          </h1>
        </motion.div>

        {/* Split Sub-Tagline with Star Emblem (Exact Image 2 Typography Lockup) */}
        <motion.div
          initial={{ opacity: 0, y: 15 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.16 }}
          className="mt-6 flex flex-col items-center text-center"
        >
          <p className="text-base sm:text-xl md:text-2xl font-extrabold uppercase tracking-[0.14em] text-[var(--text)]">
            A Real-Time Arena For <br className="sm:hidden" /> Strategic Minds
          </p>

          <div className="mt-3 flex items-center justify-center gap-4 text-[10px] sm:text-xs font-bold uppercase tracking-[0.22em] text-[var(--text-muted)]">
            <span>WebRTC Voice</span>
            {/* 8-Point Star / Asterisk Emblem from Image 2 */}
            <svg width="22" height="22" viewBox="0 0 24 24" className="text-[#d4ff00] fill-current shrink-0">
              <path d="M12 0L14.6 8.4L23 5.8L16.8 12L23 18.2L14.6 15.6L12 24L9.4 15.6L1 18.2L7.2 12L1 5.8L9.4 8.4L12 0Z" />
            </svg>
            <span>3D Captures</span>
          </div>
        </motion.div>

        {/* Sleek Interactive Play Command Dock */}
        <motion.div
          id="play"
          initial={{ opacity: 0, y: 24 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.24 }}
          className="mt-10 sm:mt-12 w-full max-w-2xl rounded-[2rem] bg-[var(--surface)]/95 backdrop-blur-xl border-2 border-[var(--border)] shadow-2xl p-5 sm:p-7"
        >
          {/* Mode Tabs */}
          <div className="grid grid-cols-3 gap-2 p-1.5 rounded-2xl bg-[var(--bg)] border border-[var(--border)] mb-6">
            <button
              onClick={() => setActiveTab('create')}
              className={`flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-xl text-xs font-extrabold transition-all ${
                activeTab === 'create'
                  ? 'bg-[#d4ff00] text-zinc-950 shadow-md'
                  : 'text-[var(--text-muted)] hover:text-[var(--text)]'
              }`}
            >
              <Swords className="w-3.5 h-3.5" />
              <span>Private Room</span>
            </button>

            <button
              onClick={() => setActiveTab('matchmaking')}
              className={`flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-xl text-xs font-extrabold transition-all ${
                activeTab === 'matchmaking'
                  ? 'bg-[#d4ff00] text-zinc-950 shadow-md'
                  : 'text-[var(--text-muted)] hover:text-[var(--text)]'
              }`}
            >
              <Zap className="w-3.5 h-3.5" />
              <span>Quick Match</span>
            </button>

            <button
              onClick={() => setActiveTab('join')}
              className={`flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-xl text-xs font-extrabold transition-all ${
                activeTab === 'join'
                  ? 'bg-[#d4ff00] text-zinc-950 shadow-md'
                  : 'text-[var(--text-muted)] hover:text-[var(--text)]'
              }`}
            >
              <Users className="w-3.5 h-3.5" />
              <span>Join Code</span>
            </button>
          </div>

          {activeTab !== 'join' ? (
            <>
              {/* Clock Selector */}
              <div className="flex items-center justify-between mb-3">
                <span className="text-[11px] font-extrabold uppercase tracking-wider text-[var(--text-muted)] flex items-center gap-1.5">
                  <Clock className="w-3.5 h-3.5 text-[var(--lime-text)]" /> Select Game Clock
                </span>
                <span className="text-[11px] font-bold text-[var(--lime-text)]">
                  Server-Synced Timer
                </span>
              </div>

              <div className="grid grid-cols-5 gap-2 mb-6">
                {TIME_PRESETS.map((t) => {
                  const active = selectedTimeControl === t.key;
                  return (
                    <button
                      key={t.key}
                      onClick={() => onSelectTimeControl(t.key)}
                      disabled={isSearchingMatch}
                      className={`flex flex-col items-center justify-center py-3 px-1.5 rounded-2xl border transition-all ${
                        active
                          ? 'bg-[#d4ff00] border-[#d4ff00] text-zinc-950 font-black shadow-lg shadow-[#d4ff00]/20 scale-[1.03]'
                          : 'bg-[var(--surface-hover)] border-[var(--border)] text-[var(--text-muted)] hover:border-[#d4ff00]/50 hover:text-[var(--text)]'
                      } disabled:opacity-60`}
                    >
                      <span className="text-lg sm:text-xl mb-0.5">{t.icon}</span>
                      <span className="text-xs font-extrabold">{t.label}</span>
                      <span className={`text-[10px] ${active ? 'text-zinc-900 font-bold' : 'opacity-60'}`}>
                        {t.sub}
                      </span>
                    </button>
                  );
                })}
              </div>

              {/* Action CTA */}
              {activeTab === 'create' ? (
                <button
                  onClick={onCreateRoom}
                  disabled={isCreatingRoom || !isConnected}
                  className="w-full flex items-center justify-center gap-2.5 py-4 px-6 rounded-2xl bg-[#d4ff00] hover:bg-[#c2ea00] text-zinc-950 font-black text-sm uppercase tracking-wider shadow-xl shadow-[#d4ff00]/20 transition-all hover:scale-[1.015] active:scale-[0.98] disabled:opacity-50"
                >
                  <Swords className="w-4 h-4 stroke-[2.5]" />
                  {isCreatingRoom ? 'Creating Match Room...' : 'Create Room & Invite Friend'}
                  <ArrowRight className="w-4 h-4 stroke-[2.5]" />
                </button>
              ) : isSearchingMatch ? (
                <div className="flex items-center justify-between gap-3 py-3.5 px-5 rounded-2xl bg-[#d4ff00]/15 border border-[#d4ff00]/50">
                  <div className="flex items-center gap-3">
                    <Search className="w-4 h-4 text-[#d4ff00] animate-spin" />
                    <span className="text-xs sm:text-sm font-bold text-[var(--text)]">
                      Searching live opponent...
                    </span>
                  </div>
                  <button
                    onClick={onCancelMatchmaking}
                    className="flex items-center gap-1 px-3 py-1.5 rounded-xl bg-rose-500/20 hover:bg-rose-500/30 text-rose-400 text-xs font-bold border border-rose-500/40 transition-colors"
                  >
                    <X className="w-3.5 h-3.5" /> Cancel
                  </button>
                </div>
              ) : (
                <button
                  onClick={onStartMatchmaking}
                  disabled={!isConnected}
                  className="w-full flex items-center justify-center gap-2.5 py-4 px-6 rounded-2xl bg-[#d4ff00] hover:bg-[#c2ea00] text-zinc-950 font-black text-sm uppercase tracking-wider shadow-xl shadow-[#d4ff00]/20 transition-all hover:scale-[1.015] active:scale-[0.98] disabled:opacity-50"
                >
                  <Zap className="w-4 h-4 stroke-[2.5]" />
                  Find Live Opponent Now
                  <ArrowRight className="w-4 h-4 stroke-[2.5]" />
                </button>
              )}
            </>
          ) : (
            <form onSubmit={handleJoinSubmit} className="space-y-4">
              <div className="text-left">
                <label className="text-[11px] font-extrabold uppercase tracking-wider text-[var(--text-muted)] block mb-2">
                  Enter Room ID or Spectate Code
                </label>
                <input
                  type="text"
                  value={roomCode}
                  onChange={(e) => setRoomCode(e.target.value)}
                  placeholder="e.g. 9f2a4c1b"
                  className="w-full px-4 py-3.5 text-sm font-bold bg-[var(--surface-hover)] border border-[var(--border)] rounded-2xl focus:border-[#d4ff00] focus:outline-none text-[var(--text)] placeholder-[var(--text-muted)]"
                />
              </div>

              <button
                type="submit"
                disabled={!roomCode.trim()}
                className="w-full flex items-center justify-center gap-2.5 py-4 px-6 rounded-2xl bg-[#d4ff00] hover:bg-[#c2ea00] text-zinc-950 font-black text-sm uppercase tracking-wider shadow-xl shadow-[#d4ff00]/20 transition-all hover:scale-[1.015] active:scale-[0.98] disabled:opacity-50"
              >
                <Users className="w-4 h-4 stroke-[2.5]" />
                Enter Room / Spectate
                <ArrowRight className="w-4 h-4 stroke-[2.5]" />
              </button>
            </form>
          )}

          {/* Subtle Mode Pills Strip */}
          <div className="mt-5 pt-4 border-t border-[var(--border)] flex flex-wrap items-center justify-between gap-2 text-[11px] text-[var(--text-muted)] font-semibold">
            <span className="flex items-center gap-1.5">
              <span className="w-1.5 h-1.5 rounded-full bg-[#d4ff00]" />
              Guest Play Active • Google Auth Ready Next
            </span>
            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[var(--surface-hover)] border border-[var(--border)]">
              <Bot className="w-3 h-3 text-[var(--lime-text)]" /> Stockfish Bots & Review (Phase 2)
            </span>
          </div>
        </motion.div>
      </div>
    </section>
  );
};
