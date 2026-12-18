'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  ArrowLeft,
  ArrowRight,
  BarChart3,
  Clock,
  Crown,
  Flag,
  Flame,
  Handshake,
  History,
  Hourglass,
  Loader2,
  Play,
  RefreshCw,
  Swords,
  Trophy,
  Zap,
} from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { BACKEND_URL } from '@/lib/socket';
import type { HistoryMatchSummaryRow } from '@/lib/history/types';
import {
  RATING_CATEGORIES,
  RATING_CATEGORY_META,
  type RatingCategory,
  type UserRatingsMap,
  getCategoryForTimeControl,
  normalizeCategoryRatings,
} from '@/lib/constants/ratings';
import { OurChessLogo } from '@/components/ui/OurChessLogo';
import { ThemeToggle } from '@/components/ui/ThemeToggle';
import { GoogleMark } from '@/components/ui/GoogleMark';
import { MatchRoomLoader } from '@/components/ui/MatchRoomLoader';
import { NeoKing } from '@/components/board/NeoChessPieces';
import { FriendActionPill } from '@/components/friends/FriendActionPill';
import { PausedMatchesSection } from '@/components/friends/PausedMatchesSection';

type ResultFilter = 'all' | 'win' | 'loss' | 'draw';
type SpeedFilter = 'all' | RatingCategory;

interface HistorySummaryPayload {
  eloRating: number;
  ratings?: UserRatingsMap;
  stats: {
    wins: number;
    losses: number;
    draws: number;
    totalGames: number;
  };
  streak: {
    currentWin: number;
    bestWin: number;
    currentPuzzle: number;
    bestPuzzle: number;
    puzzlesSolved?: number;
    lastPlayedAt: string | null;
  };
}

interface HistoryApiResponse {
  data?: {
    games?: HistoryMatchSummaryRow[];
    nextCursor?: string | null;
    hasMore?: boolean;
    summary?: HistorySummaryPayload | null;
  };
  message?: string;
}

const FILTER_TABS: { key: ResultFilter; label: string; dotClass?: string }[] = [
  { key: 'all', label: 'All' },
  { key: 'win', label: 'Wins', dotClass: 'bg-emerald-500' },
  { key: 'loss', label: 'Losses', dotClass: 'bg-rose-500' },
  { key: 'draw', label: 'Draws', dotClass: 'bg-zinc-400' },
];

const SPEED_TABS: { key: SpeedFilter; label: string }[] = [
  { key: 'all', label: 'All Speeds' },
  { key: 'bullet', label: 'Bullet' },
  { key: 'blitz', label: 'Blitz' },
  { key: 'rapid', label: 'Rapid' },
];

const formatDuration = (seconds: number): string => {
  if (!seconds || seconds < 1) return '<1m';
  const mins = Math.floor(seconds / 60);
  const secs = seconds % 60;
  if (mins === 0) return `${secs}s`;
  return secs > 0 ? `${mins}m ${secs}s` : `${mins}m`;
};

const formatRelativeDate = (iso: string): string => {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';
  const diffSec = Math.floor((Date.now() - date.getTime()) / 1000);
  if (diffSec < 60) return 'Just now';
  if (diffSec < 3600) return `${Math.floor(diffSec / 60)}m ago`;
  if (diffSec < 86400) return `${Math.floor(diffSec / 3600)}h ago`;
  if (diffSec < 604800) return `${Math.floor(diffSec / 86400)}d ago`;
  return date.toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
};

const getEndStatusMeta = (status: string) => {
  switch (status) {
    case 'CHECKMATE':
      return { label: 'Checkmate', Icon: Crown };
    case 'RESIGNED':
      return { label: 'Resigned', Icon: Flag };
    case 'TIMEOUT':
      return { label: 'Timeout', Icon: Hourglass };
    case 'STALEMATE':
      return { label: 'Stalemate', Icon: Handshake };
    case 'DRAW':
      return { label: 'Draw', Icon: Handshake };
    default:
      return { label: status, Icon: Swords };
  }
};

export default function HistoryPage() {
  const router = useRouter();
  const {
    user,
    token,
    isAuthenticated,
    isAuthReady,
    isSessionResolved,
    applySyncedProfile,
    signInWithGoogle,
  } = useAuth();

  const [filter, setFilter] = useState<ResultFilter>('all');
  const [speedFilter, setSpeedFilter] = useState<SpeedFilter>('all');
  const [games, setGames] = useState<HistoryMatchSummaryRow[]>([]);
  const [summary, setSummary] = useState<HistorySummaryPayload | null>(null);
  const [nextCursor, setNextCursor] = useState<string | null>(null);
  const [hasMore, setHasMore] = useState(false);
  const [loadingInitial, setLoadingInitial] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [avatarBroken, setAvatarBroken] = useState(false);

  const userRef = useRef(user);
  const applySyncedProfileRef = useRef(applySyncedProfile);
  useEffect(() => {
    userRef.current = user;
    applySyncedProfileRef.current = applySyncedProfile;
  }, [user, applySyncedProfile]);

  const fetchHistoryPage = useCallback(
    async ({
      targetFilter,
      targetSpeed,
      cursor = '',
      append = false,
      includeSummary = true,
      signal,
    }: {
      targetFilter: ResultFilter;
      targetSpeed: SpeedFilter;
      cursor?: string;
      append?: boolean;
      includeSummary?: boolean;
      signal?: AbortSignal;
    }) => {
      if (!token) return;

      const qs = new URLSearchParams({
        result: targetFilter,
        category: targetSpeed,
        limit: '15',
        includeSummary: includeSummary ? 'true' : 'false',
      });
      if (cursor) qs.set('cursor', cursor);

      const res = await fetch(`${BACKEND_URL}/api/games/history?${qs.toString()}`, {
        headers: { Authorization: `Bearer ${token}` },
        cache: 'no-store',
        signal,
      });

      const json = (await res.json()) as HistoryApiResponse;
      if (signal?.aborted) return;

      if (!res.ok || !json?.data) {
        throw new Error(json?.message || 'Could not load match history.');
      }

      const incomingGames = json.data.games ?? [];
      setGames((prev) => (append ? [...prev, ...incomingGames] : incomingGames));
      setNextCursor(json.data.nextCursor ?? null);
      setHasMore(Boolean(json.data.hasMore));
      setErrorMsg(null);

      if (json.data.summary) {
        setSummary(json.data.summary);
        const latestUser = userRef.current;
        if (latestUser) {
          applySyncedProfileRef.current(
            {
              ...latestUser,
              eloRating: json.data.summary.eloRating,
              ratings: json.data.summary.ratings ?? latestUser.ratings,
              stats: json.data.summary.stats,
              streak: json.data.summary.streak,
            },
            { persistCookie: false }
          );
        }
      }
    },
    [token]
  );

  // Fetch on authenticated mount or filter change with AbortController preventing stale tab races
  useEffect(() => {
    if (!isSessionResolved || !isAuthenticated || !isAuthReady || !token) return;

    const controller = new AbortController();
    const load = async () => {
      try {
        await fetchHistoryPage({
          targetFilter: filter,
          targetSpeed: speedFilter,
          includeSummary: true,
          signal: controller.signal,
        });
      } catch (err) {
        if (err instanceof DOMException && err.name === 'AbortError') return;
        if (!controller.signal.aborted) {
          setErrorMsg(err instanceof Error ? err.message : 'Failed to fetch history.');
        }
      } finally {
        if (!controller.signal.aborted) {
          setLoadingInitial(false);
        }
      }
    };

    void load();
    return () => {
      controller.abort();
    };
  }, [isSessionResolved, isAuthenticated, isAuthReady, token, filter, speedFilter, fetchHistoryPage]);

  const handleFilterChange = (nextFilter: ResultFilter) => {
    if (nextFilter === filter) return;
    setLoadingInitial(true);
    setErrorMsg(null);
    setFilter(nextFilter);
  };

  const handleSpeedFilterChange = (nextSpeed: SpeedFilter) => {
    if (nextSpeed === speedFilter) return;
    setLoadingInitial(true);
    setErrorMsg(null);
    setSpeedFilter(nextSpeed);
  };

  const handleManualRefresh = async () => {
    if (!token || loadingInitial) return;
    setLoadingInitial(true);
    setErrorMsg(null);
    try {
      await fetchHistoryPage({
        targetFilter: filter,
        targetSpeed: speedFilter,
        includeSummary: true,
      });
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to refresh.');
    } finally {
      setLoadingInitial(false);
    }
  };

  const handleLoadMore = async () => {
    if (!nextCursor || loadingMore) return;
    setLoadingMore(true);
    try {
      await fetchHistoryPage({
        targetFilter: filter,
        targetSpeed: speedFilter,
        cursor: nextCursor,
        append: true,
        includeSummary: false,
      });
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Could not load more matches.');
    } finally {
      setLoadingMore(false);
    }
  };

  if (!isSessionResolved) {
    return <MatchRoomLoader />;
  }

  if (!isAuthenticated || !user) {
    return (
      <div className="min-h-screen bg-[var(--bg)] bg-chess-grid text-[var(--text)] flex flex-col">
        <header className="sticky top-0 z-40 border-b border-[var(--border)] bg-[var(--surface)]/85 backdrop-blur-xl">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 py-3 flex items-center justify-between">
            <Link href="/" className="shrink-0">
              <OurChessLogo compact />
            </Link>
            <ThemeToggle />
          </div>
        </header>

        <main className="flex-1 flex items-center justify-center p-4">
          <div
            className="max-w-md w-full rounded-3xl bg-[var(--surface)] border border-[var(--border)] p-6 text-center space-y-4"
            style={{ boxShadow: 'var(--card-shadow)' }}
          >
            <div className="w-12 h-12 rounded-2xl bg-[var(--lime-dim)] border border-[var(--lime-btn-border)]/45 text-[var(--lime-text)] flex items-center justify-center mx-auto">
              <History className="w-6 h-6" />
            </div>
            <div>
              <h1 className="text-xl font-black tracking-tight">Match History &amp; Streaks</h1>
              <p className="text-xs font-medium text-[var(--text-muted)] mt-1.5 leading-relaxed">
                Sign in with Google to track your win streaks, puzzle streaks, ELO progress, and full-screen game replays.
              </p>
            </div>
            <div className="flex flex-col gap-2 pt-1">
              <button
                type="button"
                onClick={() => void signInWithGoogle()}
                className="w-full py-3 px-4 rounded-xl bg-[#d4ff00] hover:bg-[#c2ea00] border border-[var(--lime-btn-border)] text-zinc-950 font-black text-xs uppercase tracking-wider flex items-center justify-center gap-2 cursor-pointer transition-colors"
              >
                <GoogleMark className="w-4 h-4" />
                <span>Continue with Google</span>
              </button>
              <Link
                href="/"
                className="w-full py-2.5 px-4 rounded-xl bg-[var(--bg)] hover:bg-[var(--surface-hover)] border border-[var(--border)] text-xs font-bold text-[var(--text)] transition-colors"
              >
                Back to Arena
              </Link>
            </div>
          </div>
        </main>
      </div>
    );
  }

  const stats = summary?.stats ?? user.stats ?? { wins: 0, losses: 0, draws: 0, totalGames: 0 };
  const streak = summary?.streak ??
    user.streak ?? {
      currentWin: 0,
      bestWin: 0,
      currentPuzzle: 0,
      bestPuzzle: 0,
      puzzlesSolved: 0,
      lastPlayedAt: null,
    };
  const ratings = normalizeCategoryRatings(summary?.ratings ?? user.ratings);
  const elo =
    summary?.eloRating ??
    user.eloRating ??
    Math.max(ratings.bullet.elo, ratings.blitz.elo, ratings.rapid.elo);
  const totalGames = stats.totalGames;
  const winRate = totalGames > 0 ? Math.round((stats.wins / totalGames) * 100) : 0;
  const winPct = totalGames > 0 ? (stats.wins / totalGames) * 100 : 0;
  const drawPct = totalGames > 0 ? (stats.draws / totalGames) * 100 : 0;
  const lossPct = totalGames > 0 ? (stats.losses / totalGames) * 100 : 0;

  return (
    <div className="min-h-screen bg-[var(--bg)] bg-chess-grid text-[var(--text)] flex flex-col">
      {/* Sticky Header aligned cleanly to max-w-7xl matching Homepage Navbar */}
      <header className="sticky top-0 z-40 border-b border-[var(--border)] bg-[var(--surface)]/85 backdrop-blur-xl">
        <div className="max-w-7xl mx-auto px-3 sm:px-6 py-2.5 sm:py-3 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
            <Link
              href="/"
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-[var(--bg)] hover:border-[var(--lime-btn-border)] border border-[var(--border)] text-xs font-extrabold text-[var(--text)] transition-colors shrink-0"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Arena</span>
            </Link>
            <OurChessLogo compact />
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl bg-[var(--lime-dim)] border border-[var(--lime-btn-border)]/45 text-[11px] font-mono font-extrabold text-[var(--lime-text)]">
              {elo} ELO
            </span>
            <Link
              href="/#play"
              className="max-sm:hidden inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#d4ff00] hover:bg-[#c2ea00] border border-[var(--lime-btn-border)] text-zinc-950 font-black text-xs uppercase tracking-wider transition-colors"
            >
              <Swords className="w-3.5 h-3.5 stroke-[2.5]" />
              <span>Play</span>
            </Link>
            <ThemeToggle />
          </div>
        </div>
      </header>

      {/* Main Content: Single-column compact on Mobile | Polished 12-Col Studio Dashboard on Laptop */}
      <main className="flex-1 max-w-7xl w-full mx-auto px-3 sm:px-6 py-5 sm:py-7">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 lg:gap-6 items-start">
          {/* LEFT SIDEBAR (4 Cols on Laptop): Career Profile + Stats + Streaks */}
          <aside className="lg:col-span-4 lg:sticky lg:top-20">
            <section
              className="relative overflow-hidden rounded-3xl bg-[var(--surface)] border border-[var(--border)] p-4 sm:p-5 space-y-4"
              style={{ boxShadow: 'var(--card-shadow)' }}
            >
              <div className="pointer-events-none absolute -top-20 -right-14 w-60 h-44 bg-[#d4ff00]/14 blur-[85px] rounded-full" />

              {/* Identity Header */}
              <div className="relative z-10 flex items-center gap-3.5 min-w-0">
                {user.avatar && !avatarBroken ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={user.avatar}
                    alt={user.username || 'Player'}
                    referrerPolicy="no-referrer"
                    onError={() => setAvatarBroken(true)}
                    className="w-12 h-12 sm:w-14 sm:h-14 rounded-2xl object-cover border-2 border-[var(--lime-btn-border)]/55 shadow-sm shrink-0"
                  />
                ) : (
                  <div className="w-12 h-12 sm:w-14 sm:h-14 rounded-2xl bg-[#d4ff00] text-zinc-950 font-black text-lg flex items-center justify-center border border-[var(--lime-btn-border)] shadow-sm shrink-0">
                    {(user.username || 'P').slice(0, 1).toUpperCase()}
                  </div>
                )}

                <div className="min-w-0 flex-1">
                  <h1 className="text-lg sm:text-xl font-black tracking-tight truncate">
                    {user.username}
                  </h1>
                  <div className="flex flex-wrap items-center gap-1.5 mt-1">
                    <span className="px-2 py-0.5 rounded-full bg-[var(--lime-dim)] border border-[var(--lime-btn-border)]/45 text-[10px] font-extrabold uppercase tracking-wider text-[var(--lime-text)]">
                      Rated Career
                    </span>
                    <span className="text-[11px] font-semibold text-[var(--text-muted)]">
                      {streak.lastPlayedAt
                        ? `Active ${formatRelativeDate(streak.lastPlayedAt)}`
                        : '3-Speed Ranked'}
                    </span>
                  </div>
                </div>
              </div>

              {/* Hero Rating + Win Rate */}
              <div className="relative z-10 grid grid-cols-2 gap-2.5">
                <div className="rounded-2xl bg-[var(--lime-dim)]/45 border border-[var(--lime-btn-border)]/35 p-3.5">
                  <p className="text-[10px] font-extrabold uppercase tracking-wider text-[var(--lime-text)]">
                    Best Rating
                  </p>
                  <p className="mt-1 text-2xl font-black font-mono tracking-tight">{elo}</p>
                  <p className="text-[10px] font-bold text-[var(--text-muted)] mt-0.5">
                    Peak Category ELO
                  </p>
                </div>

                <div className="rounded-2xl bg-[var(--bg)] border border-[var(--border)] p-3.5">
                  <p className="text-[10px] font-extrabold uppercase tracking-wider text-[var(--text-muted)]">
                    Win Rate
                  </p>
                  <p className="mt-1 text-2xl font-black tracking-tight">{winRate}%</p>
                  <p className="text-[10px] font-semibold text-[var(--text-muted)] mt-0.5">
                    {totalGames} {totalGames === 1 ? 'game' : 'games'}
                  </p>
                </div>
              </div>

              {/* 3-Category Speed Ratings Showcase (Bullet / Blitz / Rapid) */}
              <div className="relative z-10 grid grid-cols-3 gap-2">
                {RATING_CATEGORIES.map((cat) => {
                  const catStats = ratings[cat];
                  const meta = RATING_CATEGORY_META[cat];
                  const CatIcon = cat === 'bullet' ? Zap : cat === 'blitz' ? Flame : Trophy;
                  return (
                    <div
                      key={cat}
                      className="rounded-2xl bg-[var(--bg)] border border-[var(--border)] px-2.5 py-2.5"
                    >
                      <div className="flex items-center justify-between gap-1">
                        <span className="text-[10px] font-extrabold uppercase tracking-wider text-[var(--text-muted)]">
                          {meta.label}
                        </span>
                        <CatIcon className="w-3 h-3 text-[var(--lime-text)] shrink-0" />
                      </div>
                      <p className="mt-1 text-lg font-black font-mono tracking-tight leading-none">
                        {catStats.elo}
                      </p>
                      <p className="mt-1 text-[9px] font-semibold text-[var(--text-muted)] truncate">
                        Peak {catStats.peakElo} · {catStats.wins}W-{catStats.losses}L
                      </p>
                    </div>
                  );
                })}
              </div>

              {/* Record Breakdown Bar */}
              <div className="relative z-10 rounded-2xl bg-[var(--bg)] border border-[var(--border)] p-3.5 space-y-2.5">
                <div className="flex items-center justify-between text-xs font-extrabold">
                  <span className="inline-flex items-center gap-1.5 text-[10px] uppercase tracking-wider text-[var(--text-muted)]">
                    <Trophy className="w-3.5 h-3.5 text-[var(--lime-text)]" />
                    Match Record
                  </span>
                  <div className="flex items-center gap-1.5 text-[11px]">
                    <span className="px-1.5 py-0.5 rounded bg-emerald-500/12 text-emerald-500">
                      {stats.wins}W
                    </span>
                    <span className="px-1.5 py-0.5 rounded bg-[var(--surface-hover)] text-[var(--text-muted)]">
                      {stats.draws}D
                    </span>
                    <span className="px-1.5 py-0.5 rounded bg-rose-500/12 text-rose-500">
                      {stats.losses}L
                    </span>
                  </div>
                </div>

                <div className="h-2 w-full rounded-full bg-[var(--surface-hover)] overflow-hidden flex">
                  {totalGames > 0 && (
                    <>
                      {winPct > 0 && (
                        <div className="h-full bg-emerald-500" style={{ width: `${winPct}%` }} />
                      )}
                      {drawPct > 0 && (
                        <div className="h-full bg-zinc-400" style={{ width: `${drawPct}%` }} />
                      )}
                      {lossPct > 0 && (
                        <div className="h-full bg-rose-500" style={{ width: `${lossPct}%` }} />
                      )}
                    </>
                  )}
                </div>
              </div>

              {/* Streaks Grid: Win Streak + Puzzle Streak */}
              <div className="relative z-10 grid grid-cols-2 gap-2.5">
                <div className="rounded-2xl bg-[var(--bg)] border border-[var(--border)] p-3.5 space-y-1">
                  <div className="flex items-center justify-between text-[10px] font-extrabold uppercase tracking-wider text-[var(--text-muted)]">
                    <span>Win Streak</span>
                    <span className="w-6 h-6 rounded-lg bg-amber-500/12 border border-amber-500/30 text-amber-500 flex items-center justify-center">
                      <Flame className="w-3.5 h-3.5" />
                    </span>
                  </div>
                  <p className="text-2xl font-black tracking-tight">{streak.currentWin}</p>
                  <p className="text-[10px] font-semibold text-[var(--text-muted)]">
                    Best: <span className="font-extrabold text-[var(--text)]">{streak.bestWin}</span>
                  </p>
                </div>

                <div className="rounded-2xl bg-[var(--bg)] border border-[var(--border)] p-3.5 space-y-1">
                  <div className="flex items-center justify-between text-[10px] font-extrabold uppercase tracking-wider text-[var(--text-muted)]">
                    <span>Puzzles</span>
                    <span className="w-6 h-6 rounded-lg bg-[var(--lime-dim)] border border-[var(--lime-btn-border)]/40 text-[var(--lime-text)] flex items-center justify-center">
                      <Zap className="w-3.5 h-3.5" />
                    </span>
                  </div>
                  <p className="text-2xl font-black tracking-tight">{streak.currentPuzzle}</p>
                  <p className="text-[10px] font-semibold text-[var(--text-muted)]">
                    Best: <span className="font-extrabold text-[var(--text)]">{streak.bestPuzzle}</span> ·{' '}
                    {streak.puzzlesSolved ?? 0} solved
                  </p>
                </div>
              </div>

              {/* Primary Arena CTA */}
              <Link
                href="/#play"
                className="relative z-10 w-full flex items-center justify-center gap-2 py-3 px-4 rounded-2xl bg-[#d4ff00] hover:bg-[#c2ea00] border border-[var(--lime-btn-border)] text-zinc-950 font-black text-xs uppercase tracking-wider shadow-md shadow-[#d4ff00]/15 transition-all hover:scale-[1.01]"
              >
                <Swords className="w-4 h-4 stroke-[2.5]" />
                <span>Play New Match</span>
                <ArrowRight className="w-4 h-4 stroke-[2.5]" />
              </Link>
            </section>
          </aside>

          {/* RIGHT ARCHIVE PANEL (8 Cols on Laptop): Paused Matches + Filter Bar + Crisp Horizontal Table Rows */}
          <div className="lg:col-span-8 space-y-4">
            <PausedMatchesSection hideWhenEmpty />

            <section
              className="rounded-3xl bg-[var(--surface)] border border-[var(--border)] p-4 sm:p-6 space-y-4"
              style={{ boxShadow: 'var(--card-shadow)' }}
            >
            {/* Header & Filter Controls */}
            <div className="flex flex-wrap items-center justify-between gap-3 pb-3.5 border-b border-[var(--border)]">
              <div className="flex flex-wrap items-center gap-3">
                <div className="flex items-center gap-2">
                  <span className="w-8 h-8 rounded-xl bg-[var(--lime-dim)] border border-[var(--lime-btn-border)]/40 text-[var(--lime-text)] flex items-center justify-center">
                    <History className="w-4 h-4" />
                  </span>
                  <div>
                    <h2 className="text-base sm:text-lg font-black tracking-tight leading-tight">
                      Match Archive
                    </h2>
                    <p className="text-[11px] font-semibold text-[var(--text-muted)]">
                      {loadingInitial
                        ? 'Syncing games...'
                        : `${games.length}${hasMore ? '+' : ''} ${
                            games.length === 1 ? 'match' : 'matches'
                          } listed`}
                    </p>
                  </div>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <div className="flex items-center gap-1 p-1 rounded-2xl bg-[var(--bg)] border border-[var(--border)] overflow-x-auto">
                  {SPEED_TABS.map((tab) => {
                    const active = speedFilter === tab.key;
                    return (
                      <button
                        key={tab.key}
                        type="button"
                        onClick={() => handleSpeedFilterChange(tab.key)}
                        className={`px-2.5 py-1.5 rounded-xl text-xs font-extrabold whitespace-nowrap transition-colors cursor-pointer ${
                          active
                            ? 'bg-[var(--lime-dim)] text-[var(--lime-text)] border border-[var(--lime-btn-border)]/50'
                            : 'text-[var(--text-muted)] hover:text-[var(--text)]'
                        }`}
                      >
                        {tab.label}
                      </button>
                    );
                  })}
                </div>

                <div className="flex items-center gap-1 p-1 rounded-2xl bg-[var(--bg)] border border-[var(--border)] overflow-x-auto">
                  {FILTER_TABS.map((tab) => {
                    const active = filter === tab.key;
                    return (
                      <button
                        key={tab.key}
                        type="button"
                        onClick={() => handleFilterChange(tab.key)}
                        className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-extrabold whitespace-nowrap transition-colors cursor-pointer ${
                          active
                            ? 'bg-[#d4ff00] text-zinc-950 border border-[var(--lime-btn-border)]'
                            : 'text-[var(--text-muted)] hover:text-[var(--text)]'
                        }`}
                      >
                        {tab.dotClass && (
                          <span className={`w-1.5 h-1.5 rounded-full ${tab.dotClass}`} />
                        )}
                        <span>{tab.label}</span>
                      </button>
                    );
                  })}
                </div>

                <button
                  type="button"
                  onClick={() => void handleManualRefresh()}
                  disabled={loadingInitial}
                  title="Refresh history"
                  aria-label="Refresh history"
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-[var(--bg)] hover:border-[var(--lime-btn-border)] border border-[var(--border)] text-xs font-bold text-[var(--text)] transition-colors cursor-pointer disabled:opacity-50"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${loadingInitial ? 'animate-spin' : ''}`} />
                  <span className="max-sm:hidden">Refresh</span>
                </button>
              </div>
            </div>

            {/* Aligned Desktop Column Header (`grid` always active, hidden below md cleanly) */}
            {!loadingInitial && games.length > 0 && (
              <div className="max-md:hidden grid grid-cols-12 gap-3 px-4 text-[10px] font-extrabold uppercase tracking-wider text-[var(--text-muted)]">
                <span className="col-span-4">Matchup &amp; Finish</span>
                <span className="col-span-2">Result</span>
                <span className="col-span-3">Details</span>
                <span className="col-span-3 text-right">Analysis &amp; Replay</span>
              </div>
            )}

            {errorMsg && (
              <div className="px-3.5 py-2.5 rounded-xl bg-rose-500/15 border border-rose-500/40 text-rose-500 text-xs font-bold">
                {errorMsg}
              </div>
            )}

            {loadingInitial ? (
              <div className="space-y-2.5">
                {Array.from({ length: 5 }).map((_, idx) => (
                  <div
                    key={idx}
                    className="h-18 rounded-2xl bg-[var(--bg)] border border-[var(--border)] animate-pulse"
                  />
                ))}
              </div>
            ) : games.length === 0 ? (
              <div className="rounded-2xl bg-[var(--bg)] border border-[var(--border)] px-5 py-14 text-center space-y-3">
                <History className="w-9 h-9 text-[var(--text-muted)] mx-auto opacity-70" />
                <div>
                  <p className="text-sm font-extrabold">No matches found</p>
                  <p className="text-xs font-medium text-[var(--text-muted)] mt-1">
                    {filter === 'all' && speedFilter === 'all'
                      ? 'Complete your first match to see your history, streaks, and studio replays here.'
                      : 'No matching games found for the selected speed and outcome filter.'}
                  </p>
                </div>
                <Link
                  href="/#play"
                  className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#d4ff00] hover:bg-[#c2ea00] border border-[var(--lime-btn-border)] text-zinc-950 font-black text-xs uppercase tracking-wider transition-colors"
                >
                  <span>Start a Match</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </Link>
              </div>
            ) : (
              <div className="space-y-2.5">
                {games.map((match) => {
                  const outcomeStyles =
                    match.userOutcome === 'win'
                      ? {
                          label: 'WIN',
                          stripe: 'bg-emerald-500',
                          pill: 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border-emerald-500/35',
                          deltaCls:
                            'bg-emerald-500/12 text-emerald-600 dark:text-emerald-400 border-emerald-500/30',
                          delta:
                            match.eloDelta >= 0 ? `+${match.eloDelta}` : String(match.eloDelta),
                        }
                      : match.userOutcome === 'loss'
                      ? {
                          label: 'LOSS',
                          stripe: 'bg-rose-500',
                          pill: 'bg-rose-500/15 text-rose-600 dark:text-rose-400 border-rose-500/35',
                          deltaCls:
                            'bg-rose-500/12 text-rose-600 dark:text-rose-400 border-rose-500/30',
                          delta: String(match.eloDelta),
                        }
                      : {
                          label: 'DRAW',
                          stripe: 'bg-zinc-500',
                          pill: 'bg-[var(--surface-hover)] text-[var(--text-muted)] border-[var(--border)]',
                          deltaCls:
                            'bg-[var(--surface-hover)] text-[var(--text-muted)] border-[var(--border)]',
                          delta:
                            match.eloDelta > 0
                              ? `+${match.eloDelta}`
                              : String(match.eloDelta),
                        };

                  const moveText =
                    match.moveCount === 1 ? '1 move' : `${match.moveCount} moves`;
                  const { label: endLabel, Icon: EndIcon } = getEndStatusMeta(match.status);

                  return (
                    <Link
                      key={match.matchId}
                      href={`/history/${encodeURIComponent(match.matchId)}`}
                      className="group relative overflow-hidden rounded-2xl bg-[var(--bg)] border border-[var(--border)] hover:border-[var(--lime-btn-border)] hover:bg-[var(--surface-hover)]/45 py-3 px-3.5 sm:px-4 pl-4 sm:pl-5 grid grid-cols-1 md:grid-cols-12 md:items-center gap-2.5 md:gap-3 transition-all"
                    >
                      {/* Left Result Color Accent Bar */}
                      <span
                        aria-hidden="true"
                        className={`absolute left-0 top-0 bottom-0 w-1 ${outcomeStyles.stripe}`}
                      />

                      {/* Col 1 (4 cols): Piece Color + Opponent + End Reason & Timestamp */}
                      <div className="md:col-span-4 flex items-center gap-3 min-w-0">
                        <div
                          title={`Played as ${match.perspective === 'w' ? 'White' : 'Black'}`}
                          className={`relative w-10 h-10 rounded-xl border flex items-center justify-center shrink-0 ${
                            match.perspective === 'w'
                              ? 'bg-[#23262f] border-zinc-700'
                              : 'bg-[#e4e8f0] border-zinc-300'
                          }`}
                        >
                          <NeoKing color={match.perspective} svgStyle={{ width: 22, height: 22 }} />
                          <span
                            className={`absolute -bottom-1 -right-1 w-4 h-4 rounded border border-[var(--surface)] flex items-center justify-center text-[8px] font-black ${
                              match.perspective === 'w'
                                ? 'bg-white text-zinc-900'
                                : 'bg-zinc-900 text-white'
                            }`}
                          >
                            {match.perspective === 'w' ? 'W' : 'B'}
                          </span>
                        </div>

                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-1.5 min-w-0">
                            <span className="text-sm font-extrabold truncate">
                              vs {match.opponent.username}
                            </span>
                            <span className="text-[10px] font-mono font-bold px-1.5 py-0.5 rounded-md bg-[var(--surface)] border border-[var(--border)] text-[var(--text-muted)] shrink-0">
                              {match.opponent.eloRating}
                            </span>
                            <FriendActionPill
                              targetUserId={match.opponent.userId}
                              targetUsername={match.opponent.username}
                              canFriend={match.opponent.canFriend}
                              compact
                              stopLinkNavigation
                            />
                          </div>
                          <div className="mt-0.5 flex flex-wrap items-center gap-x-1.5 text-[11px] font-semibold text-[var(--text-muted)]">
                            <span className="inline-flex items-center gap-1 text-[var(--text)] font-bold">
                              <EndIcon className="w-3 h-3 opacity-75" />
                              {endLabel}
                            </span>
                            <span>·</span>
                            <span>{formatRelativeDate(match.createdAt)}</span>
                            <span className="md:hidden">· {match.timeControl.label}</span>
                            <span className="md:hidden">· {moveText}</span>
                          </div>
                        </div>
                      </div>

                      {/* Col 2 (2 cols): Outcome + ELO Delta */}
                      <div className="md:col-span-2 flex flex-wrap items-center gap-1.5">
                        <span
                          className={`px-2 py-0.5 rounded-full border text-[10px] font-black uppercase tracking-wider shrink-0 ${outcomeStyles.pill}`}
                        >
                          {outcomeStyles.label}
                        </span>
                        {match.isRated ? (
                          <span
                            className={`px-1.5 py-0.5 rounded-md border font-mono text-[10px] font-extrabold shrink-0 ${outcomeStyles.deltaCls}`}
                          >
                            {outcomeStyles.delta} ELO
                          </span>
                        ) : (
                          <span className="px-1.5 py-0.5 rounded-md border border-[var(--border)] bg-[var(--surface)] text-[10px] font-semibold text-[var(--text-muted)] shrink-0">
                            {match.casualReason === 'vs Guest' ? 'Casual · Guest' : 'Unrated'}
                          </span>
                        )}
                      </div>

                      {/* Col 3 (3 cols): Speed Category, Time Control, Moves & Duration */}
                      <div className="max-md:hidden md:col-span-3 flex flex-col text-[11px] font-semibold text-[var(--text-muted)] leading-snug">
                        <span className="inline-flex items-center gap-1 text-[var(--text)] font-bold">
                          <Clock className="w-3 h-3 text-[var(--lime-text)]" />
                          {
                            RATING_CATEGORY_META[
                              match.category || getCategoryForTimeControl(match.timeControl)
                            ].label
                          }{' '}
                          · {match.timeControl.label}
                        </span>
                        <span>
                          {moveText} · {formatDuration(match.durationSeconds)}
                        </span>
                      </div>

                      {/* Col 4 (3 cols): Analyze & Replay CTAs */}
                      <div className="md:col-span-3 flex items-center gap-1.5 md:justify-end">
                        {match.moveCount > 0 && (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.preventDefault();
                              e.stopPropagation();
                              router.push(`/history/${encodeURIComponent(match.matchId)}?analyze=1`);
                            }}
                            title={match.hasAnalysis ? 'Open saved Stockfish review' : 'Run deep Stockfish analysis'}
                            className={`inline-flex items-center justify-center gap-1.5 px-2.5 py-1.5 rounded-xl border text-xs font-extrabold transition-colors cursor-pointer shrink-0 ${
                              match.hasAnalysis
                                ? 'bg-[var(--lime-dim)] border-[var(--lime-btn-border)]/50 text-[var(--lime-text)] hover:bg-[#d4ff00] hover:text-zinc-950'
                                : 'bg-[var(--surface)] border-[var(--border)] text-[var(--text-muted)] hover:border-[var(--lime-btn-border)] hover:text-[var(--text)]'
                            }`}
                          >
                            <BarChart3 className="w-3.5 h-3.5 shrink-0" />
                            <span>{match.hasAnalysis ? 'Reviewed' : 'Analyze'}</span>
                          </button>
                        )}
                        <div className="inline-flex flex-1 md:flex-initial items-center justify-center gap-2 px-3 py-1.5 rounded-xl bg-[var(--surface)] group-hover:bg-[#d4ff00] group-hover:text-zinc-950 border border-[var(--border)] group-hover:border-[var(--lime-btn-border)] text-xs font-extrabold text-[var(--text)] shadow-xs transition-all shrink-0">
                          <span className="w-5 h-5 rounded-md bg-[#d4ff00] text-zinc-950 flex items-center justify-center shrink-0">
                            <Play className="w-2.5 h-2.5 fill-current" />
                          </span>
                          <span>Replay</span>
                          <ArrowRight className="w-3.5 h-3.5 opacity-60 group-hover:translate-x-0.5 transition-transform" />
                        </div>
                      </div>
                    </Link>
                  );
                })}

                {hasMore && (
                  <div className="pt-2 flex justify-center">
                    <button
                      type="button"
                      onClick={() => void handleLoadMore()}
                      disabled={loadingMore}
                      className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[var(--bg)] hover:border-[var(--lime-btn-border)] border border-[var(--border)] text-xs font-extrabold text-[var(--text)] transition-colors cursor-pointer disabled:opacity-50"
                    >
                      {loadingMore ? (
                        <>
                          <Loader2 className="w-3.5 h-3.5 animate-spin" />
                          <span>Loading...</span>
                        </>
                      ) : (
                        <span>Load Older Matches</span>
                      )}
                    </button>
                  </div>
                )}
              </div>
            )}
          </section>
          </div>
        </div>
      </main>
    </div>
  );
}
