'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import {
  ArrowLeft,
  Check,
  Clock,
  History,
  Loader2,
  RefreshCw,
  Search,
  Send,
  Swords,
  Trash2,
  UserCheck,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import {
  type FriendPresence,
  type PlayerSearchResult,
  useFriends,
} from '@/context/FriendsContext';
import { OurChessLogo } from '@/components/ui/OurChessLogo';
import { ThemeToggle } from '@/components/ui/ThemeToggle';
import { GoogleMark } from '@/components/ui/GoogleMark';
import { KnightBoardLoader } from '@/components/ui/MatchRoomLoader';
import { PausedMatchesSection } from '@/components/friends/PausedMatchesSection';

const CHALLENGE_CONTROLS = [
  { key: 'BULLET_1', label: '1 min', speed: 'Bullet' },
  { key: 'BLITZ_3', label: '3 min', speed: 'Blitz' },
  { key: 'BLITZ_5', label: '5 min', speed: 'Blitz' },
  { key: 'RAPID_10', label: '10 min', speed: 'Rapid' },
  { key: 'RAPID_15', label: '15m | 10s', speed: 'Rapid' },
] as const;

type FriendsTab = 'friends' | 'incoming' | 'outgoing';

const PRESENCE_META: Record<
  FriendPresence,
  { label: string; dotClass: string; badgeClass: string }
> = {
  online: {
    label: 'Online',
    dotClass: 'bg-emerald-500 animate-pulse',
    badgeClass: 'bg-emerald-500/12 border-emerald-500/35 text-emerald-500',
  },
  in_match: {
    label: 'In Match',
    dotClass: 'bg-amber-400',
    badgeClass: 'bg-amber-500/12 border-amber-500/35 text-amber-500',
  },
  offline: {
    label: 'Offline',
    dotClass: 'bg-zinc-500',
    badgeClass: 'bg-[var(--surface)] border-[var(--border)] text-[var(--text-muted)]',
  },
};

function PlayerAvatar({
  username,
  avatar,
  presence,
}: {
  username: string;
  avatar?: string;
  presence?: FriendPresence;
}) {
  const [broken, setBroken] = useState(false);
  const initial = (username || 'P').charAt(0).toUpperCase();

  return (
    <div className="relative shrink-0">
      {avatar && !broken ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={avatar}
          alt={username}
          referrerPolicy="no-referrer"
          onError={() => setBroken(true)}
          className="h-10 w-10 rounded-xl border border-[var(--border)] object-cover"
        />
      ) : (
        <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-[var(--lime-btn-border)]/45 bg-[var(--lime-dim)] text-sm font-black text-[var(--lime-text)]">
          {initial}
        </div>
      )}
      {presence && (
        <span
          title={PRESENCE_META[presence].label}
          className={`absolute -right-0.5 -bottom-0.5 h-3 w-3 rounded-full border-2 border-[var(--surface)] ${PRESENCE_META[presence].dotClass}`}
        />
      )}
    </div>
  );
}

export default function FriendsPage() {
  const { isAuthReady, signInWithGoogle } = useAuth();
  const {
    canUseFriends,
    friends,
    incoming,
    outgoing,
    loading,
    incomingChallenges,
    refreshFriends,
    refreshPausedGames,
    searchPlayers,
    sendFriendRequest,
    respondToRequest,
    removeFriend,
    sendChallenge,
    respondToChallenge,
  } = useFriends();

  const [activeTab, setActiveTab] = useState<FriendsTab>('friends');
  const [selectedTcKey, setSelectedTcKey] = useState<string>('RAPID_10');
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState<PlayerSearchResult[]>([]);
  const [isSearching, setIsSearching] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [confirmRemoveId, setConfirmRemoveId] = useState<string | null>(null);

  const trimmedQuery = searchQuery.trim();
  const visibleSearchResults = trimmedQuery.length >= 2 ? searchResults : [];

  // Debounced search against verified players endpoint
  useEffect(() => {
    if (!canUseFriends || trimmedQuery.length < 2) return;

    let cancelled = false;
    const timer = setTimeout(async () => {
      setIsSearching(true);
      const rows = await searchPlayers(trimmedQuery);
      if (!cancelled) {
        setSearchResults(rows);
        setIsSearching(false);
      }
    }, 260);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [canUseFriends, searchPlayers, trimmedQuery]);

  const handleSendSearchRequest = async (targetUserId: string) => {
    setBusyId(targetUserId);
    const ok = await sendFriendRequest(targetUserId);
    if (ok) {
      setSearchResults((prev) =>
        prev.map((row) =>
          row.id === targetUserId ? { ...row, relationStatus: 'pending_outgoing' } : row
        )
      );
    }
    setBusyId(null);
  };

  const handleRespond = async (
    friendshipId: string,
    action: 'accept' | 'decline' | 'cancel'
  ) => {
    setBusyId(friendshipId);
    await respondToRequest(friendshipId, action);
    setBusyId(null);
  };

  const handleRemoveFriend = async (friendshipId: string) => {
    setBusyId(friendshipId);
    await removeFriend(friendshipId);
    setConfirmRemoveId(null);
    setBusyId(null);
  };

  const onlineCount = friends.filter((f) => f.user.presence !== 'offline').length;
  const activeChallengeMeta =
    CHALLENGE_CONTROLS.find((tc) => tc.key === selectedTcKey) || CHALLENGE_CONTROLS[3];

  return (
    <div className="min-h-screen bg-[var(--bg)] text-[var(--text)] chess-grid-bg">
      {/* Studio Top Bar */}
      <header className="sticky top-0 z-30 border-b border-[var(--border)] bg-[var(--surface)]/92 backdrop-blur-md">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 py-3 sm:px-6">
          <div className="flex min-w-0 items-center gap-2.5 sm:gap-3">
            <Link
              href="/"
              className="inline-flex shrink-0 items-center gap-1.5 rounded-xl border border-[var(--border)] bg-[var(--bg)] px-2.5 py-1.5 text-xs font-extrabold transition-colors hover:border-[var(--lime-btn-border)]"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              <span className="max-sm:hidden">Home</span>
            </Link>
            <OurChessLogo compact />
            <span className="max-sm:hidden h-4 w-px bg-[var(--border)]" />
            <div className="flex min-w-0 items-center gap-1.5">
              <Users className="h-4 w-4 shrink-0 text-[var(--lime-text)]" />
              <h1 className="truncate text-sm font-black tracking-tight sm:text-base">
                Friends
              </h1>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {canUseFriends && (
              <>
                <Link
                  href="/history"
                  className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--border)] bg-[var(--bg)] px-2.5 py-1.5 text-xs font-extrabold transition-colors hover:border-[var(--lime-btn-border)]"
                >
                  <History className="h-3.5 w-3.5 text-[var(--lime-text)]" />
                  <span className="max-sm:hidden">History</span>
                </Link>
                <button
                  type="button"
                  onClick={() => {
                    void refreshFriends();
                    void refreshPausedGames();
                  }}
                  disabled={loading}
                  title="Refresh Friends & Status"
                  className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--border)] bg-[var(--bg)] px-2.5 py-1.5 text-xs font-bold text-[var(--text-muted)] transition-colors hover:border-[var(--lime-btn-border)] hover:text-[var(--text)] disabled:opacity-50 cursor-pointer"
                >
                  <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
                  <span className="max-sm:hidden">Refresh</span>
                </button>
              </>
            )}
            <ThemeToggle />
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-4 py-6 sm:px-6 sm:py-8">
        {!isAuthReady ? (
          <div className="flex flex-col items-center justify-center gap-3 rounded-3xl border border-[var(--border)] bg-[var(--surface)] p-12 shadow-xl">
            <KnightBoardLoader />
            <p className="text-xs font-bold text-[var(--text-muted)]">
              Checking session &amp; live connections...
            </p>
          </div>
        ) : !canUseFriends ? (
          <div className="mx-auto max-w-lg space-y-5 rounded-3xl border border-[var(--border)] bg-[var(--surface)] p-7 text-center shadow-2xl sm:p-9">
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl border border-[var(--lime-btn-border)]/45 bg-[var(--lime-dim)] text-[var(--lime-text)]">
              <Users className="h-7 w-7" />
            </div>
            <div className="space-y-1.5">
              <h2 className="text-xl font-black tracking-tight sm:text-2xl">
                Verified Chess Friends
              </h2>
              <p className="text-sm font-medium leading-relaxed text-[var(--text-muted)]">
                Only signed-in Google players can add friends, see live online status,
                and launch instant direct rated match challenges.
              </p>
            </div>
            <div className="flex flex-col justify-center gap-2.5 pt-1 sm:flex-row">
              <button
                type="button"
                onClick={() => void signInWithGoogle('/friends')}
                className="inline-flex items-center justify-center gap-2 rounded-xl border border-[var(--lime-btn-border)] bg-[#d4ff00] px-5 py-2.5 text-sm font-black text-zinc-950 shadow-sm transition-colors hover:bg-[#c5ee00] cursor-pointer"
              >
                <GoogleMark className="h-4 w-4 shrink-0" />
                <span>Sign in with Google</span>
              </button>
              <Link
                href="/"
                className="inline-flex items-center justify-center rounded-xl border border-[var(--border)] bg-[var(--bg)] px-5 py-2.5 text-sm font-bold transition-colors hover:border-[var(--lime-btn-border)]"
              >
                Back to Home
              </Link>
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-1 items-start gap-5 sm:gap-6 lg:grid-cols-12">
            {/* LEFT STICKY COLUMN: Search Verified Players + Direct Challenge Clock */}
            <aside className="space-y-4 lg:col-span-4 lg:sticky lg:top-[84px]">
              {/* Player Search Card */}
              <div className="space-y-3.5 rounded-3xl border border-[var(--border)] bg-[var(--surface)] p-5 shadow-xl">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <span className="flex h-8 w-8 items-center justify-center rounded-xl border border-[var(--lime-btn-border)]/45 bg-[var(--lime-dim)] text-[var(--lime-text)]">
                      <UserPlus className="h-4 w-4" />
                    </span>
                    <div>
                      <h2 className="text-sm font-black tracking-tight">Find Players</h2>
                      <p className="text-[11px] font-medium text-[var(--text-muted)]">
                        Verified Google accounts only
                      </p>
                    </div>
                  </div>
                </div>

                <div className="relative flex items-center">
                  <Search className="pointer-events-none absolute left-3 h-4 w-4 text-[var(--text-muted)]" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Search chess handle or name..."
                    maxLength={32}
                    className="w-full rounded-xl border border-[var(--border)] bg-[var(--bg)] py-2.5 pr-9 pl-9 text-xs font-semibold text-[var(--text)] placeholder:text-[var(--text-muted)] focus:border-[var(--lime-btn-border)] focus:outline-none"
                  />
                  {searchQuery && (
                    <button
                      type="button"
                      onClick={() => setSearchQuery('')}
                      aria-label="Clear search"
                      className="absolute right-2.5 rounded-md p-1 text-[var(--text-muted)] hover:text-[var(--text)] cursor-pointer"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>

                {trimmedQuery.length === 1 && (
                  <p className="text-[11px] font-medium text-[var(--text-muted)]">
                    Type at least 2 characters to search verified players.
                  </p>
                )}

                {trimmedQuery.length >= 2 && (
                  <div className="max-h-72 space-y-2 overflow-y-auto pr-0.5">
                    {isSearching ? (
                      <div className="flex items-center justify-center gap-2 py-5 text-xs font-semibold text-[var(--text-muted)]">
                        <Loader2 className="h-4 w-4 animate-spin text-[var(--lime-text)]" />
                        Searching players...
                      </div>
                    ) : visibleSearchResults.length === 0 ? (
                      <p className="rounded-2xl border border-[var(--border)] bg-[var(--bg)] py-4 text-center text-xs font-semibold text-[var(--text-muted)]">
                        No verified player matched &ldquo;{trimmedQuery}&rdquo;
                      </p>
                    ) : (
                      visibleSearchResults.map((player) => (
                        <div
                          key={player.id}
                          className="flex items-center justify-between gap-2.5 rounded-2xl border border-[var(--border)] bg-[var(--bg)] px-3 py-2.5"
                        >
                          <div className="flex min-w-0 items-center gap-2.5">
                            <PlayerAvatar
                              username={player.username}
                              avatar={player.avatar}
                              presence={player.presence}
                            />
                            <div className="min-w-0">
                              <p className="truncate text-xs font-extrabold">{player.username}</p>
                              <p className="truncate text-[10px] font-semibold text-[var(--text-muted)]">
                                {player.eloRating} ELO · {PRESENCE_META[player.presence].label}
                              </p>
                            </div>
                          </div>

                          {player.relationStatus === 'friends' ? (
                            <span className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-emerald-500/35 bg-emerald-500/12 px-2 py-1 text-[10px] font-extrabold text-emerald-500">
                              <UserCheck className="h-3 w-3" />
                              Friends
                            </span>
                          ) : player.relationStatus === 'pending_outgoing' ? (
                            <span className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-[var(--border)] bg-[var(--surface)] px-2 py-1 text-[10px] font-bold text-[var(--text-muted)]">
                              <Clock className="h-3 w-3" />
                              Sent
                            </span>
                          ) : player.relationStatus === 'pending_incoming' &&
                            player.friendshipId ? (
                            <button
                              type="button"
                              disabled={busyId === player.friendshipId}
                              onClick={() => void handleRespond(player.friendshipId!, 'accept')}
                              className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-[var(--lime-btn-border)] bg-[#d4ff00] px-2.5 py-1 text-[10px] font-black text-zinc-950 hover:bg-[#c5ee00] disabled:opacity-50 cursor-pointer"
                            >
                              <Check className="h-3 w-3" />
                              Accept
                            </button>
                          ) : (
                            <button
                              type="button"
                              disabled={busyId === player.id}
                              onClick={() => void handleSendSearchRequest(player.id)}
                              className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-[var(--lime-btn-border)] bg-[#d4ff00] px-2.5 py-1 text-[10px] font-black text-zinc-950 transition-colors hover:bg-[#c5ee00] disabled:opacity-50 cursor-pointer"
                            >
                              <UserPlus className="h-3 w-3" />
                              Add
                            </button>
                          )}
                        </div>
                      ))
                    )}
                  </div>
                )}
              </div>

              {/* Challenge Time Control Selector Card */}
              <div className="space-y-3 rounded-3xl border border-[var(--border)] bg-[var(--surface)] p-5 shadow-xl">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <span className="flex h-8 w-8 items-center justify-center rounded-xl border border-[var(--lime-btn-border)]/45 bg-[var(--lime-dim)] text-[var(--lime-text)]">
                      <Swords className="h-4 w-4" />
                    </span>
                    <div>
                      <h2 className="text-sm font-black tracking-tight">Direct Challenge Clock</h2>
                      <p className="text-[11px] font-medium text-[var(--text-muted)]">
                        Rated private match invite speed
                      </p>
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-5 gap-1.5">
                  {CHALLENGE_CONTROLS.map((tc) => {
                    const selected = tc.key === selectedTcKey;
                    return (
                      <button
                        key={tc.key}
                        type="button"
                        onClick={() => setSelectedTcKey(tc.key)}
                        className={`flex flex-col items-center justify-center rounded-xl border px-1.5 py-2 text-center transition-colors cursor-pointer ${
                          selected
                            ? 'border-[var(--lime-btn-border)] bg-[#d4ff00] text-zinc-950 shadow-xs'
                            : 'border-[var(--border)] bg-[var(--bg)] text-[var(--text)] hover:border-[var(--lime-btn-border)]'
                        }`}
                      >
                        <span className="text-[11px] font-black leading-tight">{tc.label}</span>
                        <span
                          className={`mt-0.5 text-[9px] font-bold uppercase ${
                            selected ? 'text-zinc-800' : 'text-[var(--text-muted)]'
                          }`}
                        >
                          {tc.speed}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            </aside>

            {/* RIGHT MAIN COLUMN: Live Challenges + Paused Matches + Friends / Requests / Sent */}
            <section className="space-y-4 lg:col-span-8">
              <PausedMatchesSection hideWhenEmpty />

              {/* Live Incoming Direct Match Challenges */}
              {incomingChallenges.length > 0 && (
                <div className="space-y-2.5 rounded-3xl border border-[var(--lime-btn-border)]/65 bg-[var(--surface)] p-4 shadow-xl sm:p-5">
                  <div className="flex items-center gap-2 text-xs font-black uppercase tracking-wider text-[var(--lime-text)]">
                    <Swords className="h-4 w-4 animate-pulse" />
                    <span>Live Match Challenges ({incomingChallenges.length})</span>
                  </div>
                  <div className="space-y-2">
                    {incomingChallenges.map((challenge) => (
                      <div
                        key={challenge.challengeId}
                        className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[var(--border)] bg-[var(--bg)] px-3.5 py-3"
                      >
                        <div className="flex min-w-0 items-center gap-3">
                          <PlayerAvatar
                            username={challenge.challenger.username}
                            avatar={challenge.challenger.avatar}
                            presence="online"
                          />
                          <div className="min-w-0">
                            <p className="truncate text-sm font-black">
                              {challenge.challenger.username}
                            </p>
                            <p className="text-[11px] font-bold text-[var(--lime-text)]">
                              {challenge.timeLabel} · {challenge.category.toUpperCase()} (
                              {challenge.challenger.categoryElo ?? challenge.challenger.eloRating}{' '}
                              ELO)
                            </p>
                          </div>
                        </div>

                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => respondToChallenge(challenge.challengeId, true)}
                            className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--lime-btn-border)] bg-[#d4ff00] px-3.5 py-2 text-xs font-black text-zinc-950 transition-colors hover:bg-[#c5ee00] cursor-pointer"
                          >
                            <Swords className="h-3.5 w-3.5" />
                            Accept &amp; Play
                          </button>
                          <button
                            type="button"
                            onClick={() => respondToChallenge(challenge.challengeId, false)}
                            className="inline-flex items-center gap-1 rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 py-2 text-xs font-bold text-[var(--text-muted)] transition-colors hover:text-[var(--text)] cursor-pointer"
                          >
                            Decline
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Friends & Requests Container Card */}
              <div className="overflow-hidden rounded-3xl border border-[var(--border)] bg-[var(--surface)] shadow-xl">
                {/* Tabs Header */}
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--border)] px-4 py-3.5 sm:px-5">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => setActiveTab('friends')}
                      className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-extrabold transition-colors cursor-pointer ${
                        activeTab === 'friends'
                          ? 'border-[var(--lime-btn-border)] bg-[#d4ff00] text-zinc-950 shadow-xs'
                          : 'border-[var(--border)] bg-[var(--bg)] text-[var(--text-muted)] hover:text-[var(--text)]'
                      }`}
                    >
                      <Users className="h-3.5 w-3.5" />
                      <span>Friends</span>
                      <span className="rounded-md bg-black/10 px-1.5 py-0.5 text-[10px] font-black">
                        {friends.length}
                      </span>
                    </button>

                    <button
                      type="button"
                      onClick={() => setActiveTab('incoming')}
                      className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-extrabold transition-colors cursor-pointer ${
                        activeTab === 'incoming'
                          ? 'border-[var(--lime-btn-border)] bg-[#d4ff00] text-zinc-950 shadow-xs'
                          : 'border-[var(--border)] bg-[var(--bg)] text-[var(--text-muted)] hover:text-[var(--text)]'
                      }`}
                    >
                      <UserPlus className="h-3.5 w-3.5" />
                      <span>Requests</span>
                      {incoming.length > 0 && (
                        <span
                          className={`rounded-md px-1.5 py-0.5 text-[10px] font-black ${
                            activeTab === 'incoming'
                              ? 'bg-zinc-950 text-[#d4ff00]'
                              : 'bg-[#d4ff00] text-zinc-950'
                          }`}
                        >
                          {incoming.length}
                        </span>
                      )}
                    </button>

                    <button
                      type="button"
                      onClick={() => setActiveTab('outgoing')}
                      className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-extrabold transition-colors cursor-pointer ${
                        activeTab === 'outgoing'
                          ? 'border-[var(--lime-btn-border)] bg-[#d4ff00] text-zinc-950 shadow-xs'
                          : 'border-[var(--border)] bg-[var(--bg)] text-[var(--text-muted)] hover:text-[var(--text)]'
                      }`}
                    >
                      <Send className="h-3.5 w-3.5" />
                      <span>Sent</span>
                      {outgoing.length > 0 && (
                        <span className="rounded-md bg-black/10 px-1.5 py-0.5 text-[10px] font-black">
                          {outgoing.length}
                        </span>
                      )}
                    </button>
                  </div>

                  {activeTab === 'friends' && (
                    <span className="inline-flex items-center gap-1.5 text-[11px] font-bold text-[var(--text-muted)]">
                      <span className="h-2 w-2 rounded-full bg-emerald-500" />
                      {onlineCount} active now
                    </span>
                  )}
                </div>

                {/* Tab Body */}
                <div className="p-4 sm:p-5">
                  {loading && friends.length === 0 && incoming.length === 0 ? (
                    <div className="py-10 text-center text-xs font-semibold text-[var(--text-muted)]">
                      <Loader2 className="mx-auto mb-2 h-5 w-5 animate-spin text-[var(--lime-text)]" />
                      Syncing your friends list...
                    </div>
                  ) : activeTab === 'friends' ? (
                    friends.length === 0 ? (
                      <div className="space-y-2 rounded-2xl border border-dashed border-[var(--border)] bg-[var(--bg)] px-6 py-12 text-center">
                        <Users className="mx-auto h-7 w-7 text-[var(--text-muted)]" />
                        <p className="text-sm font-black">No friends added yet</p>
                        <p className="mx-auto max-w-sm text-xs font-medium text-[var(--text-muted)]">
                          Search verified players on the left, or click Add Friend against any
                          verified human opponent inside a game or match history.
                        </p>
                      </div>
                    ) : (
                      <div className="space-y-2.5">
                        {friends.map((entry) => {
                          const pMeta = PRESENCE_META[entry.user.presence];
                          const canChallenge = entry.user.presence === 'online';
                          const confirmingDelete = confirmRemoveId === entry.friendshipId;

                          return (
                            <div
                              key={entry.friendshipId}
                              className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[var(--border)] bg-[var(--bg)] px-3.5 py-3 transition-colors hover:border-[var(--lime-btn-border)]/60"
                            >
                              <div className="flex min-w-0 items-center gap-3">
                                <PlayerAvatar
                                  username={entry.user.username}
                                  avatar={entry.user.avatar}
                                  presence={entry.user.presence}
                                />
                                <div className="min-w-0">
                                  <div className="flex items-center gap-2">
                                    <p className="truncate text-sm font-black">
                                      {entry.user.username}
                                    </p>
                                    <span
                                      className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-extrabold ${pMeta.badgeClass}`}
                                    >
                                      {pMeta.label}
                                    </span>
                                  </div>
                                  <p className="mt-0.5 text-[11px] font-semibold text-[var(--text-muted)]">
                                    Bullet {entry.user.ratings?.bullet?.elo ?? 300} · Blitz{' '}
                                    {entry.user.ratings?.blitz?.elo ?? 500} · Rapid{' '}
                                    {entry.user.ratings?.rapid?.elo ?? 800}
                                  </p>
                                </div>
                              </div>

                              <div className="flex items-center gap-2">
                                {canChallenge ? (
                                  <button
                                    type="button"
                                    onClick={() =>
                                      sendChallenge(entry.user.id, selectedTcKey)
                                    }
                                    className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--lime-btn-border)] bg-[#d4ff00] px-3 py-1.5 text-xs font-black text-zinc-950 transition-colors hover:bg-[#c5ee00] cursor-pointer"
                                  >
                                    <Swords className="h-3.5 w-3.5" />
                                    <span>Challenge · {activeChallengeMeta.label}</span>
                                  </button>
                                ) : (
                                  <span className="rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 py-1.5 text-[11px] font-bold text-[var(--text-muted)]">
                                    {pMeta.label}
                                  </span>
                                )}

                                {confirmingDelete ? (
                                  <div className="flex items-center gap-1">
                                    <button
                                      type="button"
                                      disabled={busyId === entry.friendshipId}
                                      onClick={() =>
                                        void handleRemoveFriend(entry.friendshipId)
                                      }
                                      className="rounded-xl border border-rose-500/40 bg-rose-500/15 px-2.5 py-1.5 text-[11px] font-extrabold text-rose-500 transition-colors hover:bg-rose-500 hover:text-white disabled:opacity-50 cursor-pointer"
                                    >
                                      Remove
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => setConfirmRemoveId(null)}
                                      className="rounded-xl border border-[var(--border)] bg-[var(--surface)] px-2 py-1.5 text-[11px] font-bold text-[var(--text-muted)] cursor-pointer"
                                    >
                                      Keep
                                    </button>
                                  </div>
                                ) : (
                                  <button
                                    type="button"
                                    onClick={() => setConfirmRemoveId(entry.friendshipId)}
                                    title="Remove Friend"
                                    aria-label={`Remove ${entry.user.username}`}
                                    className="rounded-xl border border-[var(--border)] bg-[var(--surface)] p-2 text-[var(--text-muted)] transition-colors hover:border-rose-500/40 hover:text-rose-500 cursor-pointer"
                                  >
                                    <Trash2 className="h-3.5 w-3.5" />
                                  </button>
                                )}
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    )
                  ) : activeTab === 'incoming' ? (
                    incoming.length === 0 ? (
                      <div className="space-y-1.5 rounded-2xl border border-dashed border-[var(--border)] bg-[var(--bg)] px-6 py-10 text-center">
                        <UserPlus className="mx-auto h-6 w-6 text-[var(--text-muted)]" />
                        <p className="text-sm font-black">No incoming requests</p>
                        <p className="text-xs font-medium text-[var(--text-muted)]">
                          Requests from other signed-in players will appear here and pop up
                          live.
                        </p>
                      </div>
                    ) : (
                      <div className="space-y-2.5">
                        {incoming.map((entry) => (
                          <div
                            key={entry.friendshipId}
                            className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[var(--border)] bg-[var(--bg)] px-3.5 py-3"
                          >
                            <div className="flex min-w-0 items-center gap-3">
                              <PlayerAvatar
                                username={entry.user.username}
                                avatar={entry.user.avatar}
                                presence={entry.user.presence}
                              />
                              <div className="min-w-0">
                                <p className="truncate text-sm font-black">
                                  {entry.user.username}
                                </p>
                                <p className="text-[11px] font-semibold text-[var(--text-muted)]">
                                  {entry.user.eloRating} ELO · Wants to connect
                                </p>
                              </div>
                            </div>

                            <div className="flex items-center gap-2">
                              <button
                                type="button"
                                disabled={busyId === entry.friendshipId}
                                onClick={() =>
                                  void handleRespond(entry.friendshipId, 'accept')
                                }
                                className="inline-flex items-center gap-1 rounded-xl border border-[var(--lime-btn-border)] bg-[#d4ff00] px-3 py-1.5 text-xs font-black text-zinc-950 transition-colors hover:bg-[#c5ee00] disabled:opacity-50 cursor-pointer"
                              >
                                <Check className="h-3.5 w-3.5" />
                                Accept
                              </button>
                              <button
                                type="button"
                                disabled={busyId === entry.friendshipId}
                                onClick={() =>
                                  void handleRespond(entry.friendshipId, 'decline')
                                }
                                className="rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 py-1.5 text-xs font-bold text-[var(--text-muted)] transition-colors hover:text-[var(--text)] disabled:opacity-50 cursor-pointer"
                              >
                                Decline
                              </button>
                            </div>
                          </div>
                        ))}
                      </div>
                    )
                  ) : outgoing.length === 0 ? (
                    <div className="space-y-1.5 rounded-2xl border border-dashed border-[var(--border)] bg-[var(--bg)] px-6 py-10 text-center">
                      <Send className="mx-auto h-6 w-6 text-[var(--text-muted)]" />
                      <p className="text-sm font-black">No outgoing requests</p>
                      <p className="text-xs font-medium text-[var(--text-muted)]">
                        Friend requests you send will stay here until accepted or cancelled.
                      </p>
                    </div>
                  ) : (
                    <div className="space-y-2.5">
                      {outgoing.map((entry) => (
                        <div
                          key={entry.friendshipId}
                          className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[var(--border)] bg-[var(--bg)] px-3.5 py-3"
                        >
                          <div className="flex min-w-0 items-center gap-3">
                            <PlayerAvatar
                              username={entry.user.username}
                              avatar={entry.user.avatar}
                              presence={entry.user.presence}
                            />
                            <div className="min-w-0">
                              <p className="truncate text-sm font-black">
                                {entry.user.username}
                              </p>
                              <p className="text-[11px] font-semibold text-[var(--text-muted)]">
                                {entry.user.eloRating} ELO · Pending acceptance
                              </p>
                            </div>
                          </div>

                          <button
                            type="button"
                            disabled={busyId === entry.friendshipId}
                            onClick={() => void handleRespond(entry.friendshipId, 'cancel')}
                            className="inline-flex items-center gap-1 rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 py-1.5 text-xs font-bold text-[var(--text-muted)] transition-colors hover:border-rose-500/40 hover:text-rose-500 disabled:opacity-50 cursor-pointer"
                          >
                            <X className="h-3.5 w-3.5" />
                            Cancel Request
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </section>
          </div>
        )}
      </main>
    </div>
  );
}
