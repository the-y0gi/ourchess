'use client';

import { useState } from 'react';
import Link from 'next/link';
import { motion } from 'framer-motion';
import {
  Swords,
  Clock,
  ArrowRight,
  Zap,
  Flame,
  Timer,
  Trophy,
  Hourglass,
  Users,
  X,
  Mic,
} from 'lucide-react';
import { LiveHeroShowcase } from './LiveHeroShowcase';
import { KnightBoardLoader } from '@/components/ui/MatchRoomLoader';
import { useAuth } from '@/context/AuthContext';
import {
  RATING_CATEGORY_META,
  getCategoryForTimeControl,
  getCategoryRatingValue,
} from '@/lib/constants/ratings';

export const TIME_PRESETS = [
  { key: 'BULLET_1', label: '1 min', sub: 'Bullet', Icon: Zap },
  { key: 'BLITZ_3', label: '3 min', sub: 'Blitz', Icon: Flame },
  { key: 'BLITZ_5', label: '5 min', sub: 'Blitz', Icon: Timer },
  { key: 'RAPID_10', label: '10 min', sub: 'Rapid', Icon: Trophy },
  { key: 'RAPID_15', label: '15 min', sub: 'Rapid', Icon: Hourglass },
];

type PlayTab = 'create' | 'matchmaking' | 'join';

interface HeroSectionProps {
  username: string;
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
  username,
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
  const [activeTab, setActiveTab] = useState<PlayTab>('matchmaking');
  const [roomCode, setRoomCode] = useState('');
  const { isAuthenticated, hasConfirmedGuest, user } = useAuth();
  const needsPlayGate = !isAuthenticated && !hasConfirmedGuest;

  const activePreset =
    TIME_PRESETS.find((preset) => preset.key === selectedTimeControl) || TIME_PRESETS[3];
  const activeCategory = getCategoryForTimeControl(selectedTimeControl);
  const activeCategoryMeta = RATING_CATEGORY_META[activeCategory];
  const activeCategoryElo = getCategoryRatingValue(user, activeCategory);

  const handleTabSwitch = (nextTab: PlayTab) => {
    if (nextTab !== 'matchmaking' && isSearchingMatch) {
      onCancelMatchmaking();
    }
    setActiveTab(nextTab);
  };

  const handleJoinSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!roomCode.trim()) return;
    onJoinRoom(roomCode.trim());
  };

  return (
    <section className="relative w-full overflow-hidden bg-chess-grid pt-5 pb-10 sm:pt-6 sm:pb-12 border-b border-[var(--border)]">
      {/* Subtle Ambient Acid-Lime Glow & Vignette */}
      <div className="absolute -top-24 left-1/4 w-[620px] h-[360px] bg-[#d4ff00]/10 blur-[140px] rounded-full pointer-events-none" />
      <div className="absolute inset-0 bg-gradient-to-b from-transparent via-transparent to-[var(--bg)] pointer-events-none" />

      <div className="relative z-10 max-w-7xl mx-auto px-4 sm:px-6 grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-center">
        {/* LEFT COLUMN: Wordmark + Play Console */}
        <div className="lg:col-span-6 flex flex-col items-center lg:items-start text-center lg:text-left">
          {/* Monumental Wordmark ("Our Chess.") */}
          <motion.h1
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.05 }}
            className="text-[clamp(2.5rem,11vw,5.25rem)] font-black tracking-[-0.045em] leading-[0.9] text-[var(--text)] select-none"
          >
            Our Chess
            <span
              className="inline-block w-3 h-3 sm:w-4 sm:h-4 rounded-full bg-[#d4ff00] ml-1.5 align-baseline"
              style={{ border: '1px solid var(--dot-accent-border)' }}
            />
          </motion.h1>

          {/* Player-Focused Tagline */}
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.1 }}
            className="mt-2.5 sm:mt-3.5 flex flex-col items-center lg:items-start"
          >
            <p className="text-[11px] sm:text-base font-extrabold uppercase tracking-[0.08em] sm:tracking-[0.14em] text-[var(--text)]">
              Challenge Friends. Talk Live. Play Bold.
            </p>
            <div className="mt-2 flex flex-wrap justify-center lg:justify-start items-center gap-2 sm:gap-3 text-[10px] sm:text-[11px] font-bold uppercase tracking-[0.12em] sm:tracking-[0.2em] text-[var(--text-muted)]">
              <span>Live Voice Chat</span>
              <span
                className="w-4 h-4 sm:w-5 sm:h-5 rounded-md flex items-center justify-center shadow-sm"
                style={{ backgroundColor: 'var(--star-bg)' }}
              >
                <svg width="10" height="10" viewBox="0 0 24 24" className="text-[#d4ff00] fill-current">
                  <path d="M12 0L14.6 8.4L23 5.8L16.8 12L23 18.2L14.6 15.6L12 24L9.4 15.6L1 18.2L7.2 12L1 5.8L9.4 8.4L12 0Z" />
                </svg>
              </span>
              <span>3D Capture Battles</span>
            </div>
          </motion.div>

          {/* Play Command Console */}
          <motion.div
            id="play"
            initial={{ opacity: 0, y: 18 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.15 }}
            className="mt-5 sm:mt-6 w-full max-w-xl rounded-2xl sm:rounded-[1.85rem] bg-[var(--surface)]/95 backdrop-blur-xl border-2 border-[var(--border)] p-3 sm:p-5 text-left"
            style={{ boxShadow: 'var(--card-shadow)' }}
          >
            {/* Mode Switch Tabs: Quick Match first -> Create Room -> Join / Watch */}
            <div className="grid grid-cols-3 gap-1 sm:gap-1.5 p-1 rounded-2xl bg-[var(--bg)] border border-[var(--border)] mb-3.5 sm:mb-4">
              <button
                onClick={() => handleTabSwitch('matchmaking')}
                className={`flex items-center justify-center gap-1 sm:gap-1.5 py-2 px-1.5 sm:px-2.5 rounded-xl text-[11px] sm:text-xs font-extrabold whitespace-nowrap transition-all ${
                  activeTab === 'matchmaking'
                    ? 'bg-[#d4ff00] text-zinc-950 shadow-sm border border-[var(--lime-btn-border)]'
                    : 'text-[var(--text-muted)] hover:text-[var(--text)]'
                }`}
              >
                <Zap className="w-3 h-3 sm:w-3.5 sm:h-3.5 shrink-0" />
                <span>Quick Match</span>
              </button>

              <button
                onClick={() => handleTabSwitch('create')}
                className={`flex items-center justify-center gap-1 sm:gap-1.5 py-2 px-1.5 sm:px-2.5 rounded-xl text-[11px] sm:text-xs font-extrabold whitespace-nowrap transition-all ${
                  activeTab === 'create'
                    ? 'bg-[#d4ff00] text-zinc-950 shadow-sm border border-[var(--lime-btn-border)]'
                    : 'text-[var(--text-muted)] hover:text-[var(--text)]'
                }`}
              >
                <Swords className="w-3 h-3 sm:w-3.5 sm:h-3.5 shrink-0" />
                <span>Create Room</span>
              </button>

              <button
                onClick={() => handleTabSwitch('join')}
                className={`flex items-center justify-center gap-1 sm:gap-1.5 py-2 px-1.5 sm:px-2.5 rounded-xl text-[11px] sm:text-xs font-extrabold whitespace-nowrap transition-all ${
                  activeTab === 'join'
                    ? 'bg-[#d4ff00] text-zinc-950 shadow-sm border border-[var(--lime-btn-border)]'
                    : 'text-[var(--text-muted)] hover:text-[var(--text)]'
                }`}
              >
                <Users className="w-3 h-3 sm:w-3.5 sm:h-3.5 shrink-0" />
                <span>Join / Watch</span>
              </button>
            </div>

            {activeTab !== 'join' ? (
              <>
                {/* Clock Header */}
                <div className="flex items-center justify-between mb-2 sm:mb-2.5">
                  <span className="text-[10px] sm:text-[11px] font-extrabold uppercase tracking-wider text-[var(--text-muted)] flex items-center gap-1.5">
                    <Clock className="w-3 h-3 sm:w-3.5 sm:h-3.5 text-[var(--lime-text)]" /> Choose Time Control
                  </span>
                  <span className="text-[10px] sm:text-[11px] font-bold text-[var(--lime-text)]">
                    {isAuthenticated && user
                      ? `${activeCategoryMeta.label} · ${activeCategoryElo} ELO`
                      : '1v1 & Spectate Ready'}
                  </span>
                </div>

                {/* Time Control Grid */}
                <div className="grid grid-cols-5 gap-1 sm:gap-2 mb-3.5 sm:mb-4">
                  {TIME_PRESETS.map(({ key, label, sub, Icon }) => {
                    const active = selectedTimeControl === key;
                    return (
                      <button
                        key={key}
                        onClick={() => onSelectTimeControl(key)}
                        disabled={isSearchingMatch}
                        className={`flex flex-col items-center justify-center py-2 sm:py-2.5 px-0.5 sm:px-1 rounded-xl sm:rounded-2xl border transition-all ${
                          active
                            ? 'bg-[#d4ff00] border-[var(--lime-btn-border)] text-zinc-950 font-black shadow-md shadow-[#d4ff00]/20 scale-[1.03]'
                            : 'bg-[var(--surface-hover)] border-[var(--border)] text-[var(--text-muted)] hover:border-[var(--text-muted)]/50 hover:text-[var(--text)]'
                        } disabled:opacity-60`}
                      >
                        <Icon
                          className={`w-3.5 h-3.5 sm:w-4 sm:h-4 mb-0.5 sm:mb-1 ${
                            active ? 'text-zinc-950 stroke-[2.5]' : 'text-[var(--lime-text)]'
                          }`}
                        />
                        <span className="text-[11px] sm:text-xs font-extrabold leading-tight whitespace-nowrap">
                          {label}
                        </span>
                        <span
                          className={`text-[9px] sm:text-[10px] whitespace-nowrap mt-0.5 ${
                            active ? 'text-zinc-900 font-bold' : 'opacity-65'
                          }`}
                        >
                          {sub}
                        </span>
                      </button>
                    );
                  })}
                </div>

                {/* Primary Action CTA */}
                {activeTab === 'create' ? (
                  <button
                    onClick={onCreateRoom}
                    disabled={isCreatingRoom || (!needsPlayGate && !isConnected)}
                    className="w-full flex items-center justify-center gap-2.5 py-3.5 px-6 rounded-2xl bg-[#d4ff00] hover:bg-[#c2ea00] border border-[var(--lime-btn-border)] text-zinc-950 font-black text-xs sm:text-sm uppercase tracking-wider shadow-lg shadow-[#d4ff00]/20 transition-all hover:scale-[1.01] active:scale-[0.99] disabled:opacity-50"
                  >
                    <Swords className="w-4 h-4 stroke-[2.5]" />
                    {isCreatingRoom ? 'Opening Match Room...' : 'Start Private Match'}
                    <ArrowRight className="w-4 h-4 stroke-[2.5]" />
                  </button>
                ) : isSearchingMatch ? (
                  <div
                    role="status"
                    aria-live="polite"
                    className="flex items-center justify-between gap-3 py-2.5 px-3 sm:px-3.5 rounded-2xl bg-[var(--surface-hover)] border border-[#d4ff00]/55 shadow-lg shadow-[#d4ff00]/10"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <KnightBoardLoader sizeClass="w-11 h-11 sm:w-12 sm:h-12" />
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5">
                          <span className="w-2 h-2 rounded-full bg-[#d4ff00] animate-pulse shrink-0" />
                          <span className="text-xs sm:text-sm font-extrabold text-[var(--text)] truncate">
                            Finding an opponent...
                          </span>
                        </div>
                        <p className="text-[10px] sm:text-[11px] font-semibold text-[var(--text-muted)] truncate mt-0.5">
                          {activePreset.label} · {activePreset.sub} · Pairing live player
                        </p>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={onCancelMatchmaking}
                      className="flex items-center gap-1 px-3 py-1.5 rounded-xl bg-rose-500/15 hover:bg-rose-500/25 text-rose-500 text-xs font-extrabold border border-rose-500/40 transition-colors cursor-pointer shrink-0"
                    >
                      <X className="w-3.5 h-3.5" /> Cancel
                    </button>
                  </div>
                ) : (
                  <button
                    onClick={onStartMatchmaking}
                    disabled={!needsPlayGate && !isConnected}
                    className="w-full flex items-center justify-center gap-2.5 py-3.5 px-6 rounded-2xl bg-[#d4ff00] hover:bg-[#c2ea00] border border-[var(--lime-btn-border)] text-zinc-950 font-black text-xs sm:text-sm uppercase tracking-wider shadow-lg shadow-[#d4ff00]/20 transition-all hover:scale-[1.01] active:scale-[0.99] disabled:opacity-50"
                  >
                    <Zap className="w-4 h-4 stroke-[2.5]" />
                    Find Live Opponent
                    <ArrowRight className="w-4 h-4 stroke-[2.5]" />
                  </button>
                )}
              </>
            ) : (
              <div className="space-y-3.5">
                <form onSubmit={handleJoinSubmit} className="space-y-3">
                  <div>
                    <label className="text-[11px] font-extrabold uppercase tracking-wider text-[var(--text-muted)] block mb-1.5">
                      Enter Match Code to Play or Watch Live
                    </label>
                    <div className="flex gap-2">
                      <input
                        type="text"
                        value={roomCode}
                        onChange={(e) => setRoomCode(e.target.value)}
                        placeholder="Paste room code (e.g. a8f41c)"
                        className="flex-1 min-w-0 px-3 sm:px-4 py-2.5 text-xs sm:text-sm font-bold bg-[var(--surface-hover)] border border-[var(--border)] rounded-2xl focus:border-[#d4ff00] focus:outline-none text-[var(--text)] placeholder-[var(--text-muted)]"
                      />
                      <button
                        type="submit"
                        disabled={!roomCode.trim()}
                        className="px-4 sm:px-5 py-2.5 rounded-2xl bg-[#d4ff00] hover:bg-[#c2ea00] border border-[var(--lime-btn-border)] text-zinc-950 font-black text-xs uppercase tracking-wider shadow transition-all disabled:opacity-50 shrink-0"
                      >
                        Enter
                      </button>
                    </div>
                  </div>
                </form>

                <p className="text-[11px] sm:text-xs text-[var(--text-muted)]">
                  Ask your friend for their room link or code to join as player or spectator.
                </p>
              </div>
            )}

            {/* Honest Player Status Strip */}
            <div className="mt-3.5 sm:mt-4 pt-3 border-t border-[var(--border)] flex items-center justify-between gap-2 text-[10px] sm:text-[11px] text-[var(--text-muted)] font-semibold">
              <span className="flex items-center gap-1.5 min-w-0">
                <span
                  className="w-2 h-2 rounded-full shrink-0"
                  style={{ backgroundColor: 'var(--dot-live)' }}
                />
                {isAuthenticated ? (
                  <>
                    <span className="sm:hidden truncate max-w-[84px]">
                      {username.split(/\s+/)[0] || 'Signed in'}
                    </span>
                    <span className="hidden sm:inline truncate">Signed in as {username}</span>
                    <Link
                      href="/history"
                      className="ml-0.5 sm:ml-1 inline-flex items-center gap-0.5 font-extrabold text-[var(--lime-text)] hover:underline shrink-0 whitespace-nowrap"
                    >
                      History
                      <ArrowRight className="w-2.5 h-2.5" />
                    </Link>
                  </>
                ) : hasConfirmedGuest ? (
                  <span className="truncate">
                    <span className="sm:hidden">Guest Mode</span>
                    <span className="hidden sm:inline">Playing as Guest · Session only</span>
                  </span>
                ) : (
                  <span className="truncate">
                    <span className="sm:hidden">Google or Guest</span>
                    <span className="hidden sm:inline">Google Sign-in or Instant Guest</span>
                  </span>
                )}
              </span>
              <span className="inline-flex items-center gap-1 px-2 sm:px-2.5 py-1 rounded-full bg-[var(--surface-hover)] border border-[var(--border)] shrink-0 whitespace-nowrap">
                <Mic className="w-3 h-3 text-[var(--lime-text)] shrink-0" />
                <span>
                  Live Voice &amp; Spectators
                  <span className="hidden sm:inline"> Included</span>
                </span>
              </span>
            </div>
          </motion.div>
        </div>

        {/* RIGHT COLUMN: Playable Interactive Random Chessboard */}
        <div className="lg:col-span-6">
          <LiveHeroShowcase username={username} />
        </div>
      </div>
    </section>
  );
};
