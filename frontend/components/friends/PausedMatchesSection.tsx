'use client';

import { useState } from 'react';
import { Clock, PauseCircle, Play, Trash2 } from 'lucide-react';
import { type FriendPresence, useFriends } from '@/context/FriendsContext';
import { RATING_CATEGORY_META } from '@/lib/constants/ratings';

const PRESENCE_DOT: Record<FriendPresence, { dot: string; label: string }> = {
  online: { dot: 'bg-emerald-500 animate-pulse', label: 'Online' },
  in_match: { dot: 'bg-amber-400', label: 'In Match' },
  offline: { dot: 'bg-zinc-500', label: 'Offline' },
};

const formatClock = (secs: number): string => {
  const safe = Math.max(0, Math.round(secs));
  const mins = Math.floor(safe / 60);
  const rem = safe % 60;
  return `${mins}:${rem.toString().padStart(2, '0')}`;
};

interface PausedMatchesSectionProps {
  hideWhenEmpty?: boolean;
}

export function PausedMatchesSection({
  hideWhenEmpty = false,
}: PausedMatchesSectionProps) {
  const {
    canUseFriends,
    pausedGames,
    incomingResumes,
    sendResumeRequest,
    respondToResumeRequest,
    discardPausedGame,
  } = useFriends();

  const [confirmDiscardId, setConfirmDiscardId] = useState<string | null>(null);
  const [discardingId, setDiscardingId] = useState<string | null>(null);

  if (!canUseFriends) return null;
  if (hideWhenEmpty && pausedGames.length === 0 && incomingResumes.length === 0) {
    return null;
  }

  const handleConfirmDiscard = async (matchId: string) => {
    setDiscardingId(matchId);
    await discardPausedGame(matchId);
    setConfirmDiscardId(null);
    setDiscardingId(null);
  };

  return (
    <div className="space-y-3">
      {/* Live Incoming Resume Requests Banner */}
      {incomingResumes.length > 0 && (
        <div className="space-y-2.5 rounded-3xl border border-[var(--lime-btn-border)]/70 bg-[var(--surface)] p-4 shadow-xl sm:p-5">
          <div className="flex items-center gap-2 text-xs font-black uppercase tracking-wider text-[var(--lime-text)]">
            <Play className="h-4 w-4 fill-current animate-pulse" />
            <span>Incoming Resume Invites ({incomingResumes.length})</span>
          </div>
          <div className="space-y-2">
            {incomingResumes.map((req) => (
              <div
                key={req.resumeId}
                className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[var(--border)] bg-[var(--bg)] px-3.5 py-3"
              >
                <div className="min-w-0">
                  <p className="truncate text-sm font-black">
                    {req.challenger.username} wants to resume
                  </p>
                  <p className="text-[11px] font-bold text-[var(--lime-text)]">
                    {req.timeLabel} ({req.category.toUpperCase()}) · Move {req.moveCount} · W{' '}
                    {formatClock(req.whiteTime)} / B {formatClock(req.blackTime)}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => respondToResumeRequest(req.resumeId, true)}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--lime-btn-border)] bg-[#d4ff00] px-3.5 py-2 text-xs font-black text-zinc-950 transition-colors hover:bg-[#c5ee00] cursor-pointer"
                  >
                    <Play className="h-3.5 w-3.5 fill-current" />
                    Resume Now
                  </button>
                  <button
                    type="button"
                    onClick={() => respondToResumeRequest(req.resumeId, false)}
                    className="rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 py-2 text-xs font-bold text-[var(--text-muted)] transition-colors hover:text-[var(--text)] cursor-pointer"
                  >
                    Later
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Saved Paused Matches List */}
      {pausedGames.length > 0 && (
        <div className="overflow-hidden rounded-3xl border border-[var(--border)] bg-[var(--surface)] shadow-xl">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border)] px-4 py-3.5 sm:px-5">
            <div className="flex items-center gap-2">
              <span className="flex h-8 w-8 items-center justify-center rounded-xl border border-[var(--lime-btn-border)]/45 bg-[var(--lime-dim)] text-[var(--lime-text)]">
                <PauseCircle className="h-4 w-4" />
              </span>
              <div>
                <h2 className="text-sm font-black tracking-tight sm:text-base">
                  Paused Matches ({pausedGames.length}/5)
                </h2>
                <p className="text-[11px] font-medium text-[var(--text-muted)]">
                  Saved board state &amp; exact frozen clocks
                </p>
              </div>
            </div>
          </div>

          <div className="space-y-2.5 p-4 sm:p-5">
            {pausedGames.map((game) => {
              const pMeta = PRESENCE_DOT[game.opponent.presence];
              const isOnline = game.opponent.presence === 'online';
              const categoryMeta =
                RATING_CATEGORY_META[game.category] || RATING_CATEGORY_META.rapid;
              const confirmingDiscard = confirmDiscardId === game.matchId;

              return (
                <div
                  key={game.matchId}
                  className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[var(--border)] bg-[var(--bg)] px-3.5 py-3 transition-colors hover:border-[var(--lime-btn-border)]/60"
                >
                  <div className="flex min-w-0 items-center gap-3">
                    <div className="relative shrink-0">
                      {game.opponent.avatar ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={game.opponent.avatar}
                          alt={game.opponent.username}
                          referrerPolicy="no-referrer"
                          className="h-10 w-10 rounded-xl border border-[var(--border)] object-cover"
                        />
                      ) : (
                        <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-[var(--lime-btn-border)]/45 bg-[var(--lime-dim)] text-sm font-black text-[var(--lime-text)]">
                          {(game.opponent.username || 'F').charAt(0).toUpperCase()}
                        </div>
                      )}
                      <span
                        title={pMeta.label}
                        className={`absolute -right-0.5 -bottom-0.5 h-3 w-3 rounded-full border-2 border-[var(--bg)] ${pMeta.dot}`}
                      />
                    </div>

                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <p className="truncate text-sm font-black">
                          vs {game.opponent.username}
                        </p>
                        <span className="rounded-md border border-[var(--border)] bg-[var(--surface)] px-1.5 py-0.5 text-[10px] font-bold text-[var(--text-muted)]">
                          {game.perspective === 'w' ? 'White' : 'Black'}
                        </span>
                        <span className="rounded-md border border-[var(--border)] bg-[var(--surface)] px-1.5 py-0.5 text-[10px] font-bold text-[var(--text-muted)]">
                          {pMeta.label}
                        </span>
                      </div>

                      <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] font-semibold text-[var(--text-muted)]">
                        <span className="inline-flex items-center gap-1 text-[var(--text)] font-bold">
                          <Clock className="h-3 w-3 text-[var(--lime-text)]" />
                          {categoryMeta.label} · {game.timeControl.label}
                        </span>
                        <span>·</span>
                        <span>
                          {game.moveCount} {game.moveCount === 1 ? 'move' : 'moves'}
                        </span>
                        <span>·</span>
                        <span className="font-mono text-[var(--text)]">
                          W {formatClock(game.whiteTime)} / B {formatClock(game.blackTime)}
                        </span>
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-2">
                    {game.isLiveNow ? (
                      <span className="rounded-xl border border-amber-500/35 bg-amber-500/12 px-3 py-1.5 text-[11px] font-extrabold text-amber-500">
                        Active Room
                      </span>
                    ) : !game.canResumeWithFriend ? (
                      <span className="rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 py-1.5 text-[11px] font-bold text-[var(--text-muted)]">
                        Friends Only
                      </span>
                    ) : (
                      <button
                        type="button"
                        onClick={() => sendResumeRequest(game.matchId)}
                        className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-black transition-colors cursor-pointer ${
                          isOnline
                            ? 'border-[var(--lime-btn-border)] bg-[#d4ff00] text-zinc-950 hover:bg-[#c5ee00]'
                            : 'border-[var(--border)] bg-[var(--surface)] text-[var(--text-muted)] hover:border-[var(--lime-btn-border)] hover:text-[var(--text)]'
                        }`}
                      >
                        <Play className="h-3.5 w-3.5 fill-current" />
                        <span>Resume</span>
                      </button>
                    )}

                    {!game.isLiveNow &&
                      (confirmingDiscard ? (
                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            disabled={discardingId === game.matchId}
                            onClick={() => void handleConfirmDiscard(game.matchId)}
                            className="rounded-xl border border-rose-500/40 bg-rose-500/15 px-2.5 py-1.5 text-[11px] font-extrabold text-rose-500 transition-colors hover:bg-rose-500 hover:text-white disabled:opacity-50 cursor-pointer"
                          >
                            Discard
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDiscardId(null)}
                            className="rounded-xl border border-[var(--border)] bg-[var(--surface)] px-2 py-1.5 text-[11px] font-bold text-[var(--text-muted)] cursor-pointer"
                          >
                            Keep
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setConfirmDiscardId(game.matchId)}
                          title="Discard Paused Match"
                          aria-label={`Discard paused match vs ${game.opponent.username}`}
                          className="rounded-xl border border-[var(--border)] bg-[var(--surface)] p-2 text-[var(--text-muted)] transition-colors hover:border-rose-500/40 hover:text-rose-500 cursor-pointer"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      ))}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
