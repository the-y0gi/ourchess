'use client';

import { useState } from 'react';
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
  Search,
  X,
  Sparkles,
  Eye,
  Mic,
} from 'lucide-react';
import { LiveHeroShowcase } from './LiveHeroShowcase';

export const TIME_PRESETS = [
  { key: 'BULLET_1', label: '1 min', sub: 'Bullet', Icon: Zap },
  { key: 'BLITZ_3', label: '3 min', sub: 'Blitz', Icon: Flame },
  { key: 'BLITZ_5', label: '5 min', sub: 'Blitz', Icon: Timer },
  { key: 'RAPID_10', label: '10 min', sub: 'Rapid', Icon: Trophy },
  { key: 'RAPID_15', label: '15 min', sub: 'Rapid', Icon: Hourglass },
];

export interface LiveRoomSummary {
  id: string;
  status: string;
  timeControl?: { label?: string };
  players?: { white?: string; black?: string };
  spectatorCount: number;
}

type PlayTab = 'create' | 'matchmaking' | 'join';

interface HeroSectionProps {
  username: string;
  isConnected: boolean;
  selectedTimeControl: string;
  onSelectTimeControl: (key: string) => void;
  isCreatingRoom: boolean;
  isSearchingMatch: boolean;
  liveRooms: LiveRoomSummary[];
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
  liveRooms,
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
    <section className="relative w-full overflow-hidden bg-chess-grid pt-4 pb-12 sm:pt-6 sm:pb-16 border-b border-[var(--border)]">
      {/* Subtle Ambient Acid-Lime Glow & Vignette */}
      <div className="absolute -top-24 left-1/4 w-[620px] h-[360px] bg-[#d4ff00]/10 blur-[140px] rounded-full pointer-events-none" />
      <div className="absolute inset-0 bg-gradient-to-b from-transparent via-transparent to-[var(--bg)] pointer-events-none" />

      <div className="relative z-10 max-w-7xl mx-auto px-4 sm:px-6 grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-center">
        {/* LEFT COLUMN: Wordmark + Play Console */}
        <div className="lg:col-span-6 flex flex-col items-center lg:items-start text-center lg:text-left">
          {/* High-Contrast Pill Badge */}
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full text-[11px] font-extrabold uppercase tracking-[0.18em] shadow-sm mb-4"
            style={{
              backgroundColor: 'var(--pill-bg)',
              borderColor: 'var(--pill-border)',
              borderWidth: '1px',
              color: 'var(--pill-text)',
            }}
          >
            <Sparkles className="w-3.5 h-3.5" />
            <span>Play Chess • Live Voice • 3D Captures</span>
          </motion.div>

          {/* Monumental Wordmark ("Our Chess.") */}
          <motion.h1
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.05 }}
            className="text-[clamp(3rem,6vw,5.25rem)] font-black tracking-[-0.045em] leading-[0.9] text-[var(--text)] select-none"
          >
            Our Chess
            <span
              className="inline-block w-3.5 h-3.5 sm:w-4 sm:h-4 rounded-full bg-[#d4ff00] ml-1.5 align-baseline"
              style={{ border: '1px solid var(--dot-accent-border)' }}
            />
          </motion.h1>

          {/* Player-Focused Tagline */}
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.1 }}
            className="mt-3.5 flex flex-col items-center lg:items-start"
          >
            <p className="text-sm sm:text-base font-extrabold uppercase tracking-[0.14em] text-[var(--text)]">
              Challenge Friends. Talk Live. Play Bold.
            </p>
            <div className="mt-2 flex items-center gap-3 text-[11px] font-bold uppercase tracking-[0.2em] text-[var(--text-muted)]">
              <span>Live Voice Chat</span>
              <span
                className="w-5 h-5 rounded-md flex items-center justify-center shadow-sm"
                style={{ backgroundColor: 'var(--star-bg)' }}
              >
                <svg width="11" height="11" viewBox="0 0 24 24" className="text-[#d4ff00] fill-current">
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
            className="mt-6 w-full max-w-xl rounded-[1.85rem] bg-[var(--surface)]/95 backdrop-blur-xl border-2 border-[var(--border)] p-4 sm:p-5 text-left"
            style={{ boxShadow: 'var(--card-shadow)' }}
          >
            {/* Mode Switch Tabs */}
            <div className="grid grid-cols-3 gap-1.5 p-1 rounded-2xl bg-[var(--bg)] border border-[var(--border)] mb-4">
              <button
                onClick={() => setActiveTab('create')}
                className={`flex items-center justify-center gap-1.5 py-2 px-2.5 rounded-xl text-xs font-extrabold transition-all ${
                  activeTab === 'create'
                    ? 'bg-[#d4ff00] text-zinc-950 shadow-sm border border-[var(--lime-btn-border)]'
                    : 'text-[var(--text-muted)] hover:text-[var(--text)]'
                }`}
              >
                <Swords className="w-3.5 h-3.5" />
                <span>Create Room</span>
              </button>

              <button
                onClick={() => setActiveTab('matchmaking')}
                className={`flex items-center justify-center gap-1.5 py-2 px-2.5 rounded-xl text-xs font-extrabold transition-all ${
                  activeTab === 'matchmaking'
                    ? 'bg-[#d4ff00] text-zinc-950 shadow-sm border border-[var(--lime-btn-border)]'
                    : 'text-[var(--text-muted)] hover:text-[var(--text)]'
                }`}
              >
                <Zap className="w-3.5 h-3.5" />
                <span>Quick Match</span>
              </button>

              <button
                onClick={() => setActiveTab('join')}
                className={`flex items-center justify-center gap-1.5 py-2 px-2.5 rounded-xl text-xs font-extrabold transition-all ${
                  activeTab === 'join'
                    ? 'bg-[#d4ff00] text-zinc-950 shadow-sm border border-[var(--lime-btn-border)]'
                    : 'text-[var(--text-muted)] hover:text-[var(--text)]'
                }`}
              >
                <Users className="w-3.5 h-3.5" />
                <span>Join / Watch</span>
              </button>
            </div>

            {activeTab !== 'join' ? (
              <>
                {/* Clock Header */}
                <div className="flex items-center justify-between mb-2.5">
                  <span className="text-[11px] font-extrabold uppercase tracking-wider text-[var(--text-muted)] flex items-center gap-1.5">
                    <Clock className="w-3.5 h-3.5 text-[var(--lime-text)]" /> Choose Time Control
                  </span>
                  <span className="text-[11px] font-bold text-[var(--lime-text)]">
                    1v1 & Spectate Ready
                  </span>
                </div>

                {/* Time Control Grid */}
                <div className="grid grid-cols-5 gap-2 mb-4">
                  {TIME_PRESETS.map(({ key, label, sub, Icon }) => {
                    const active = selectedTimeControl === key;
                    return (
                      <button
                        key={key}
                        onClick={() => onSelectTimeControl(key)}
                        disabled={isSearchingMatch}
                        className={`flex flex-col items-center justify-center py-2.5 px-1 rounded-2xl border transition-all ${
                          active
                            ? 'bg-[#d4ff00] border-[var(--lime-btn-border)] text-zinc-950 font-black shadow-md shadow-[#d4ff00]/20 scale-[1.03]'
                            : 'bg-[var(--surface-hover)] border-[var(--border)] text-[var(--text-muted)] hover:border-[var(--text-muted)]/50 hover:text-[var(--text)]'
                        } disabled:opacity-60`}
                      >
                        <Icon
                          className={`w-4 h-4 mb-1 ${
                            active ? 'text-zinc-950 stroke-[2.5]' : 'text-[var(--lime-text)]'
                          }`}
                        />
                        <span className="text-xs font-extrabold leading-tight whitespace-nowrap">
                          {label}
                        </span>
                        <span
                          className={`text-[10px] whitespace-nowrap mt-0.5 ${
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
                    disabled={isCreatingRoom || !isConnected}
                    className="w-full flex items-center justify-center gap-2.5 py-3.5 px-6 rounded-2xl bg-[#d4ff00] hover:bg-[#c2ea00] border border-[var(--lime-btn-border)] text-zinc-950 font-black text-xs sm:text-sm uppercase tracking-wider shadow-lg shadow-[#d4ff00]/20 transition-all hover:scale-[1.01] active:scale-[0.99] disabled:opacity-50"
                  >
                    <Swords className="w-4 h-4 stroke-[2.5]" />
                    {isCreatingRoom ? 'Opening Match Room...' : 'Start Private Match'}
                    <ArrowRight className="w-4 h-4 stroke-[2.5]" />
                  </button>
                ) : isSearchingMatch ? (
                  <div className="flex items-center justify-between gap-3 py-3 px-4 rounded-2xl bg-[#d4ff00]/15 border border-[#d4ff00]/50">
                    <div className="flex items-center gap-2.5">
                      <Search className="w-4 h-4 text-[var(--lime-text)] animate-spin" />
                      <span className="text-xs sm:text-sm font-bold text-[var(--text)]">
                        Finding an opponent for you...
                      </span>
                    </div>
                    <button
                      onClick={onCancelMatchmaking}
                      className="flex items-center gap-1 px-3 py-1.5 rounded-xl bg-rose-500/20 hover:bg-rose-500/30 text-rose-500 text-xs font-bold border border-rose-500/40 transition-colors"
                    >
                      <X className="w-3.5 h-3.5" /> Cancel
                    </button>
                  </div>
                ) : (
                  <button
                    onClick={onStartMatchmaking}
                    disabled={!isConnected}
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
                        className="flex-1 px-4 py-2.5 text-sm font-bold bg-[var(--surface-hover)] border border-[var(--border)] rounded-2xl focus:border-[#d4ff00] focus:outline-none text-[var(--text)] placeholder-[var(--text-muted)]"
                      />
                      <button
                        type="submit"
                        disabled={!roomCode.trim()}
                        className="px-5 py-2.5 rounded-2xl bg-[#d4ff00] hover:bg-[#c2ea00] border border-[var(--lime-btn-border)] text-zinc-950 font-black text-xs uppercase tracking-wider shadow transition-all disabled:opacity-50"
                      >
                        Enter
                      </button>
                    </div>
                  </div>
                </form>

                {/* Real Active Rooms List */}
                <div className="pt-2 border-t border-[var(--border)]">
                  <span className="text-[10px] font-extrabold uppercase tracking-wider text-[var(--text-muted)] block mb-2">
                    Open & Live Matches ({liveRooms.length})
                  </span>
                  {liveRooms.length === 0 ? (
                    <p className="text-xs text-[var(--text-muted)] py-2">
                      No active matches right now — create a room or start Quick Match!
                    </p>
                  ) : (
                    <div className="space-y-1.5 max-h-36 overflow-y-auto pr-1">
                      {liveRooms.map((r) => {
                        const isWaiting = r.status === 'WAITING';
                        return (
                          <div
                            key={r.id}
                            className="flex items-center justify-between px-3 py-2 rounded-xl bg-[var(--surface-hover)] border border-[var(--border)] text-xs"
                          >
                            <div className="flex items-center gap-2 truncate">
                              <span
                                className="w-2 h-2 rounded-full shrink-0"
                                style={{ backgroundColor: 'var(--dot-live)' }}
                              />
                              <span className="font-bold truncate">
                                {r.players?.white || 'Player 1'} vs {r.players?.black || 'Open Seat'}
                              </span>
                              <span className="text-[10px] text-[var(--text-muted)] font-mono">
                                {r.timeControl?.label || '10 min'}
                              </span>
                            </div>
                            <button
                              type="button"
                              onClick={() => onJoinRoom(r.id)}
                              className="flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#d4ff00] text-zinc-950 font-extrabold text-[11px] shrink-0"
                            >
                              {isWaiting ? (
                                <>
                                  <Swords className="w-3 h-3" /> Play
                                </>
                              ) : (
                                <>
                                  <Eye className="w-3 h-3" /> Watch ({r.spectatorCount})
                                </>
                              )}
                            </button>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* Honest Player Status Strip */}
            <div className="mt-4 pt-3 border-t border-[var(--border)] flex flex-wrap items-center justify-between gap-2 text-[11px] text-[var(--text-muted)] font-semibold">
              <span className="flex items-center gap-1.5">
                <span
                  className="w-2 h-2 rounded-full"
                  style={{ backgroundColor: 'var(--dot-live)' }}
                />
                Play Instantly as Guest
              </span>
              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[var(--surface-hover)] border border-[var(--border)]">
                <Mic className="w-3 h-3 text-[var(--lime-text)]" /> Live Voice & Spectators Included
              </span>
            </div>
          </motion.div>
        </div>

        {/* RIGHT COLUMN: Real Playable Interactive Chessboard */}
        <div className="lg:col-span-6">
          <LiveHeroShowcase
            username={username}
            liveRoomsCount={liveRooms.length}
            onJoinFirstLiveRoom={() => {
              if (liveRooms[0]) onJoinRoom(liveRooms[0].id);
            }}
          />
        </div>
      </div>
    </section>
  );
};
