'use client';

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { useRouter } from 'next/navigation';
import toast from 'react-hot-toast';
import { useAuth } from '@/context/AuthContext';
import { BACKEND_URL, getSocket } from '@/lib/socket';
import { SOCKET_EVENTS } from '@/lib/constants/events';
import type { RatingCategory, UserRatingsMap } from '@/lib/constants/ratings';
import {
  ChallengeReceivedToast,
  FriendRequestToast,
  ResumeRequestToast,
} from '@/components/friends/FriendToasts';

export type FriendPresence = 'online' | 'in_match' | 'offline';
export type FriendRelationStatus = 'none' | 'friends' | 'pending_incoming' | 'pending_outgoing';

export interface FriendUser {
  id: string;
  username: string;
  displayName: string;
  avatar: string;
  eloRating: number;
  ratings: UserRatingsMap;
  presence: FriendPresence;
}

export interface FriendshipEntry {
  friendshipId: string;
  status: 'pending' | 'accepted';
  user: FriendUser;
  updatedAt: string;
}

export interface PlayerSearchResult extends FriendUser {
  relationStatus: FriendRelationStatus;
  friendshipId: string | null;
}

export interface IncomingChallenge {
  challengeId: string;
  challenger: FriendUser & { categoryElo?: number };
  timeControlKey: string;
  category: string;
  timeLabel: string;
  expiresAt: number;
}

export interface PausedGameSummary {
  matchId: string;
  perspective: 'w' | 'b';
  category: RatingCategory;
  isRated: boolean;
  timeControl: {
    id: string;
    label: string;
    timeInSeconds: number;
    increment: number;
    category?: RatingCategory;
  };
  moveCount: number;
  whiteTime: number;
  blackTime: number;
  activePlayer: 'w' | 'b';
  pausedAt: string;
  isLiveNow: boolean;
  canResumeWithFriend: boolean;
  opponent: {
    userId: string | null;
    username: string;
    avatar: string;
    eloRating: number;
    presence: FriendPresence;
  };
}

export interface IncomingResumeRequest {
  resumeId: string;
  matchId: string;
  challenger: FriendUser;
  category: string;
  timeLabel: string;
  moveCount: number;
  whiteTime: number;
  blackTime: number;
  activePlayer: 'w' | 'b';
  recipientPerspective: 'w' | 'b';
  expiresAt: number;
}

interface FriendsOverviewState {
  friends: FriendshipEntry[];
  incoming: FriendshipEntry[];
  outgoing: FriendshipEntry[];
}

interface FriendsContextValue {
  canUseFriends: boolean;
  friends: FriendshipEntry[];
  incoming: FriendshipEntry[];
  outgoing: FriendshipEntry[];
  pausedGames: PausedGameSummary[];
  pausedLoading: boolean;
  pendingCount: number;
  loading: boolean;
  incomingChallenges: IncomingChallenge[];
  incomingResumes: IncomingResumeRequest[];
  refreshFriends: () => Promise<void>;
  refreshPausedGames: () => Promise<void>;
  searchPlayers: (query: string) => Promise<PlayerSearchResult[]>;
  relationForUser: (targetUserId?: string | null) => {
    status: FriendRelationStatus;
    friendshipId: string | null;
  };
  sendFriendRequest: (targetUserId: string) => Promise<boolean>;
  respondToRequest: (
    friendshipId: string,
    action: 'accept' | 'decline' | 'cancel'
  ) => Promise<boolean>;
  removeFriend: (friendshipId: string) => Promise<boolean>;
  sendChallenge: (targetUserId: string, timeControlKey: string) => boolean;
  respondToChallenge: (challengeId: string, accept: boolean) => void;
  sendResumeRequest: (matchId: string) => boolean;
  respondToResumeRequest: (resumeId: string, accept: boolean) => void;
  discardPausedGame: (matchId: string) => Promise<boolean>;
}

const EMPTY_OVERVIEW: FriendsOverviewState = {
  friends: [],
  incoming: [],
  outgoing: [],
};

const PRESENCE_SORT_ORDER: Record<FriendPresence, number> = {
  online: 0,
  in_match: 1,
  offline: 2,
};

const sortFriendsList = (entries: FriendshipEntry[]) =>
  [...entries].sort((a, b) => {
    const pDiff =
      (PRESENCE_SORT_ORDER[a.user.presence] ?? 2) - (PRESENCE_SORT_ORDER[b.user.presence] ?? 2);
    if (pDiff !== 0) return pDiff;
    return a.user.username.localeCompare(b.user.username);
  });

const FriendsContext = createContext<FriendsContextValue | null>(null);

export function FriendsProvider({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const { user, token, isAuthReady, isAuthenticated } = useAuth();

  const canUseFriends = Boolean(
    isAuthReady && isAuthenticated && user && !user.isGuest && token
  );

  const [overview, setOverview] = useState<FriendsOverviewState>(EMPTY_OVERVIEW);
  const [pausedGames, setPausedGames] = useState<PausedGameSummary[]>([]);
  const [loading, setLoading] = useState(false);
  const [pausedLoading, setPausedLoading] = useState(false);
  const [incomingChallenges, setIncomingChallenges] = useState<IncomingChallenge[]>([]);
  const [incomingResumes, setIncomingResumes] = useState<IncomingResumeRequest[]>([]);

  const overviewAbortRef = useRef<AbortController | null>(null);
  const pausedAbortRef = useRef<AbortController | null>(null);

  const refreshFriends = useCallback(async () => {
    if (!canUseFriends || !token) return;
    overviewAbortRef.current?.abort();
    const controller = new AbortController();
    overviewAbortRef.current = controller;

    setLoading(true);
    try {
      const res = await fetch(`${BACKEND_URL}/api/friends`, {
        headers: { Authorization: `Bearer ${token}` },
        cache: 'no-store',
        signal: controller.signal,
      });
      const json = await res.json();
      if (res.ok && json?.data) {
        setOverview({
          friends: Array.isArray(json.data.friends) ? json.data.friends : [],
          incoming: Array.isArray(json.data.incoming) ? json.data.incoming : [],
          outgoing: Array.isArray(json.data.outgoing) ? json.data.outgoing : [],
        });
      }
    } catch (err) {
      if ((err as Error)?.name !== 'AbortError') {
        // Non-fatal network error; next event recovers
      }
    } finally {
      if (!controller.signal.aborted) {
        setLoading(false);
      }
    }
  }, [canUseFriends, token]);

  const refreshPausedGames = useCallback(async () => {
    if (!canUseFriends || !token) return;
    pausedAbortRef.current?.abort();
    const controller = new AbortController();
    pausedAbortRef.current = controller;

    setPausedLoading(true);
    try {
      const res = await fetch(`${BACKEND_URL}/api/games/paused`, {
        headers: { Authorization: `Bearer ${token}` },
        cache: 'no-store',
        signal: controller.signal,
      });
      const json = await res.json();
      if (res.ok && Array.isArray(json?.data?.pausedGames)) {
        setPausedGames(json.data.pausedGames);
      }
    } catch (err) {
      if ((err as Error)?.name !== 'AbortError') {
        // Non-fatal fetch retry
      }
    } finally {
      if (!controller.signal.aborted) {
        setPausedLoading(false);
      }
    }
  }, [canUseFriends, token]);

  const searchPlayers = useCallback(
    async (query: string): Promise<PlayerSearchResult[]> => {
      if (!canUseFriends || !token) return [];
      const clean = query.trim();
      if (clean.length < 2) return [];
      try {
        const res = await fetch(
          `${BACKEND_URL}/api/friends/search?q=${encodeURIComponent(clean)}`,
          {
            headers: { Authorization: `Bearer ${token}` },
            cache: 'no-store',
          }
        );
        const json = await res.json();
        return res.ok && Array.isArray(json?.data?.users) ? json.data.users : [];
      } catch {
        return [];
      }
    },
    [canUseFriends, token]
  );

  const sendFriendRequest = useCallback(
    async (targetUserId: string): Promise<boolean> => {
      if (!canUseFriends || !token) {
        toast.error('Sign in with Google to add friends.');
        return false;
      }
      try {
        const res = await fetch(`${BACKEND_URL}/api/friends/request`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({ targetUserId }),
        });
        const json = await res.json();
        if (!res.ok) {
          toast.error(json?.message || 'Could not send friend request');
          return false;
        }
        const outcome = json?.data?.outcome;
        if (outcome === 'accepted') {
          toast.success('Mutual request accepted — you are now friends!');
        } else if (outcome === 'already_friends') {
          toast('You are already friends with this player.');
        } else if (outcome === 'already_sent') {
          toast('Friend request already pending.');
        } else {
          toast.success('Friend request sent!');
        }
        void refreshFriends();
        return true;
      } catch {
        toast.error('Network error while sending friend request');
        return false;
      }
    },
    [canUseFriends, refreshFriends, token]
  );

  const respondToRequest = useCallback(
    async (friendshipId: string, action: 'accept' | 'decline' | 'cancel'): Promise<boolean> => {
      if (!canUseFriends || !token) return false;
      try {
        const res = await fetch(`${BACKEND_URL}/api/friends/${friendshipId}/respond`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({ action }),
        });
        const json = await res.json();
        if (!res.ok) {
          toast.error(json?.message || 'Could not update request');
          return false;
        }
        if (action === 'accept') {
          toast.success('Friend request accepted!');
        } else if (action === 'decline') {
          toast('Friend request declined');
        } else {
          toast('Friend request cancelled');
        }
        void refreshFriends();
        return true;
      } catch {
        toast.error('Network error while updating friend request');
        return false;
      }
    },
    [canUseFriends, refreshFriends, token]
  );

  const removeFriend = useCallback(
    async (friendshipId: string): Promise<boolean> => {
      if (!canUseFriends || !token) return false;
      try {
        const res = await fetch(`${BACKEND_URL}/api/friends/${friendshipId}`, {
          method: 'DELETE',
          headers: { Authorization: `Bearer ${token}` },
        });
        const json = await res.json();
        if (!res.ok) {
          toast.error(json?.message || 'Could not remove friend');
          return false;
        }
        toast('Removed from friends list');
        void refreshFriends();
        void refreshPausedGames();
        return true;
      } catch {
        toast.error('Network error while removing friend');
        return false;
      }
    },
    [canUseFriends, refreshFriends, refreshPausedGames, token]
  );

  const respondToChallenge = useCallback(
    (challengeId: string, accept: boolean) => {
      toast.dismiss(`challenge-${challengeId}`);
      setIncomingChallenges((prev) => prev.filter((c) => c.challengeId !== challengeId));
      if (!canUseFriends) return;
      const socket = getSocket();
      socket.emit(SOCKET_EVENTS.FRIEND_CHALLENGE_RESPOND, { challengeId, accept });
    },
    [canUseFriends]
  );

  const sendChallenge = useCallback(
    (targetUserId: string, timeControlKey: string): boolean => {
      if (!canUseFriends) {
        toast.error('Sign in with Google to challenge friends.');
        return false;
      }
      const socket = getSocket();
      if (!socket.connected) {
        toast.error('Connecting to match server, please try again in a moment.');
        return false;
      }
      socket.emit(SOCKET_EVENTS.FRIEND_CHALLENGE_SEND, { targetUserId, timeControlKey });
      toast.success('Challenge sent! Waiting for response...');
      return true;
    },
    [canUseFriends]
  );

  const respondToResumeRequest = useCallback(
    (resumeId: string, accept: boolean) => {
      toast.dismiss(`resume-${resumeId}`);
      setIncomingResumes((prev) => prev.filter((r) => r.resumeId !== resumeId));
      if (!canUseFriends) return;
      const socket = getSocket();
      socket.emit(SOCKET_EVENTS.FRIEND_RESUME_RESPOND, { resumeId, accept });
    },
    [canUseFriends]
  );

  const sendResumeRequest = useCallback(
    (matchId: string): boolean => {
      if (!canUseFriends) {
        toast.error('Sign in with Google to resume saved games.');
        return false;
      }
      const matchSummary = pausedGames.find((g) => g.matchId === matchId);
      if (matchSummary?.opponent?.presence === 'offline') {
        toast.error('Friend is offline — try when online');
        return false;
      }
      if (matchSummary?.opponent?.presence === 'in_match') {
        toast.error('Your friend is currently inside another match.');
        return false;
      }
      const socket = getSocket();
      if (!socket.connected) {
        toast.error('Connecting to match server, please try again in a moment.');
        return false;
      }
      socket.emit(SOCKET_EVENTS.FRIEND_RESUME_SEND, { matchId });
      toast.success('Resume request sent! Waiting for your friend...');
      return true;
    },
    [canUseFriends, pausedGames]
  );

  const discardPausedGame = useCallback(
    async (matchId: string): Promise<boolean> => {
      if (!canUseFriends || !token) return false;
      try {
        const res = await fetch(
          `${BACKEND_URL}/api/games/paused/${encodeURIComponent(matchId)}`,
          {
            method: 'DELETE',
            headers: { Authorization: `Bearer ${token}` },
          }
        );
        const json = await res.json();
        if (!res.ok) {
          toast.error(json?.message || 'Could not discard paused game');
          return false;
        }
        toast('Paused game discarded');
        void refreshPausedGames();
        return true;
      } catch {
        toast.error('Network error while discarding paused game');
        return false;
      }
    },
    [canUseFriends, refreshPausedGames, token]
  );

  const respondToRequestRef = useRef(respondToRequest);
  const respondToChallengeRef = useRef(respondToChallenge);
  const respondToResumeRef = useRef(respondToResumeRequest);
  const refreshFriendsRef = useRef(refreshFriends);
  const refreshPausedRef = useRef(refreshPausedGames);

  useEffect(() => {
    respondToRequestRef.current = respondToRequest;
    respondToChallengeRef.current = respondToChallenge;
    respondToResumeRef.current = respondToResumeRequest;
    refreshFriendsRef.current = refreshFriends;
    refreshPausedRef.current = refreshPausedGames;
  }, [
    respondToRequest,
    respondToChallenge,
    respondToResumeRequest,
    refreshFriends,
    refreshPausedGames,
  ]);

  // Fetch initial friends & paused matches asynchronously when verified user signs in
  useEffect(() => {
    if (!canUseFriends) {
      overviewAbortRef.current?.abort();
      pausedAbortRef.current?.abort();
      return;
    }
    const timer = setTimeout(() => {
      void refreshFriendsRef.current();
      void refreshPausedRef.current();
    }, 0);
    return () => {
      clearTimeout(timer);
      overviewAbortRef.current?.abort();
      pausedAbortRef.current?.abort();
    };
  }, [canUseFriends]);

  // Real-time Friend, Challenge, Pause & Resume Socket listeners
  useEffect(() => {
    if (!canUseFriends) return;

    const socket = getSocket();

    const onRequestReceived = (payload: { friendshipId: string; from: FriendUser }) => {
      if (!payload?.friendshipId || !payload?.from) return;
      void refreshFriendsRef.current();

      const toastId = `friend-req-${payload.friendshipId}`;
      toast.custom(
        (t) => (
          <FriendRequestToast
            t={t}
            from={payload.from}
            onAccept={() => {
              toast.dismiss(toastId);
              void respondToRequestRef.current(payload.friendshipId, 'accept');
            }}
            onDecline={() => {
              toast.dismiss(toastId);
              void respondToRequestRef.current(payload.friendshipId, 'decline');
            }}
            onDismiss={() => toast.dismiss(toastId)}
          />
        ),
        { id: toastId, duration: 14000 }
      );
    };

    const onRequestAccepted = (payload: { friendshipId: string; user: FriendUser }) => {
      if (payload?.user?.username) {
        toast.success(`${payload.user.username} accepted your friend request!`);
      }
      void refreshFriendsRef.current();
    };

    const onListUpdated = () => {
      void refreshFriendsRef.current();
      void refreshPausedRef.current();
    };

    const onPausedGamesUpdated = () => {
      void refreshPausedRef.current();
    };

    const onPresence = (payload: { userId: string; presence: FriendPresence }) => {
      if (!payload?.userId || !payload?.presence) return;
      setOverview((prev) => ({
        ...prev,
        friends: sortFriendsList(
          prev.friends.map((entry) =>
            entry.user.id === payload.userId
              ? { ...entry, user: { ...entry.user, presence: payload.presence } }
              : entry
          )
        ),
      }));
      setPausedGames((prev) =>
        prev.map((game) =>
          game.opponent.userId === payload.userId
            ? {
                ...game,
                opponent: { ...game.opponent, presence: payload.presence },
              }
            : game
        )
      );
    };

    const onChallengeReceived = (payload: IncomingChallenge) => {
      if (!payload?.challengeId || !payload?.challenger) return;

      setIncomingChallenges((prev) => [
        payload,
        ...prev.filter((c) => c.challengeId !== payload.challengeId),
      ]);

      const toastId = `challenge-${payload.challengeId}`;
      toast.custom(
        (t) => (
          <ChallengeReceivedToast
            t={t}
            challenger={payload.challenger}
            timeLabel={payload.timeLabel}
            category={payload.category}
            onAccept={() => respondToChallengeRef.current(payload.challengeId, true)}
            onDecline={() => respondToChallengeRef.current(payload.challengeId, false)}
          />
        ),
        { id: toastId, duration: 35000 }
      );
    };

    const onChallengeAccepted = (payload: {
      challengeId: string;
      roomId: string;
      timeLabel?: string;
    }) => {
      if (payload?.challengeId) {
        toast.dismiss(`challenge-${payload.challengeId}`);
        setIncomingChallenges((prev) =>
          prev.filter((c) => c.challengeId !== payload.challengeId)
        );
      }
      if (payload?.roomId) {
        toast.success(`Match ready (${payload.timeLabel || 'Rated'}) — entering board!`);
        router.push(`/game/${payload.roomId}`);
      }
    };

    const onChallengeDeclined = (payload: { challengeId?: string; reason?: string }) => {
      if (payload?.challengeId) {
        toast.dismiss(`challenge-${payload.challengeId}`);
        setIncomingChallenges((prev) =>
          prev.filter((c) => c.challengeId !== payload.challengeId)
        );
      }
      toast.error(payload?.reason || 'Challenge was declined.');
    };

    const onResumeReceived = (payload: IncomingResumeRequest) => {
      if (!payload?.resumeId || !payload?.challenger) return;

      setIncomingResumes((prev) => [
        payload,
        ...prev.filter((r) => r.resumeId !== payload.resumeId),
      ]);

      const toastId = `resume-${payload.resumeId}`;
      toast.custom(
        (t) => (
          <ResumeRequestToast
            t={t}
            challenger={payload.challenger}
            timeLabel={payload.timeLabel}
            category={payload.category}
            moveCount={payload.moveCount}
            whiteTime={payload.whiteTime}
            blackTime={payload.blackTime}
            onAccept={() => respondToResumeRef.current(payload.resumeId, true)}
            onDecline={() => respondToResumeRef.current(payload.resumeId, false)}
          />
        ),
        { id: toastId, duration: 40000 }
      );
    };

    const onResumeAccepted = (payload: {
      resumeId?: string;
      roomId: string;
      timeLabel?: string;
    }) => {
      if (payload?.resumeId) {
        toast.dismiss(`resume-${payload.resumeId}`);
        setIncomingResumes((prev) => prev.filter((r) => r.resumeId !== payload.resumeId));
      }
      if (payload?.roomId) {
        toast.success(`Resuming saved match (${payload.timeLabel || 'Rated'})!`);
        void refreshPausedRef.current();
        router.push(`/game/${payload.roomId}`);
      }
    };

    const onResumeDeclined = (payload: { resumeId?: string; reason?: string }) => {
      if (payload?.resumeId) {
        toast.dismiss(`resume-${payload.resumeId}`);
        setIncomingResumes((prev) => prev.filter((r) => r.resumeId !== payload.resumeId));
      }
      toast.error(payload?.reason || 'Could not resume game right now.');
    };

    const onPauseOfferOutsideRoom = (payload: {
      roomId?: string;
      fromUsername?: string;
    }) => {
      if (!payload?.roomId || typeof window === 'undefined') return;
      if (window.location.pathname === `/game/${payload.roomId}`) return;
      toast(
        `${payload.fromUsername || 'Your friend'} requested to pause match #${payload.roomId}. Open your game tab to respond.`
      );
    };

    socket.on(SOCKET_EVENTS.FRIEND_REQUEST_RECEIVED, onRequestReceived);
    socket.on(SOCKET_EVENTS.FRIEND_REQUEST_ACCEPTED, onRequestAccepted);
    socket.on(SOCKET_EVENTS.FRIEND_LIST_UPDATED, onListUpdated);
    socket.on(SOCKET_EVENTS.PAUSED_GAMES_UPDATED, onPausedGamesUpdated);
    socket.on(SOCKET_EVENTS.FRIEND_PRESENCE, onPresence);
    socket.on(SOCKET_EVENTS.FRIEND_CHALLENGE_RECEIVED, onChallengeReceived);
    socket.on(SOCKET_EVENTS.FRIEND_CHALLENGE_ACCEPTED, onChallengeAccepted);
    socket.on(SOCKET_EVENTS.FRIEND_CHALLENGE_DECLINED, onChallengeDeclined);
    socket.on(SOCKET_EVENTS.FRIEND_RESUME_RECEIVED, onResumeReceived);
    socket.on(SOCKET_EVENTS.FRIEND_RESUME_ACCEPTED, onResumeAccepted);
    socket.on(SOCKET_EVENTS.FRIEND_RESUME_DECLINED, onResumeDeclined);
    socket.on(SOCKET_EVENTS.PAUSE_OFFER, onPauseOfferOutsideRoom);

    return () => {
      socket.off(SOCKET_EVENTS.FRIEND_REQUEST_RECEIVED, onRequestReceived);
      socket.off(SOCKET_EVENTS.FRIEND_REQUEST_ACCEPTED, onRequestAccepted);
      socket.off(SOCKET_EVENTS.FRIEND_LIST_UPDATED, onListUpdated);
      socket.off(SOCKET_EVENTS.PAUSED_GAMES_UPDATED, onPausedGamesUpdated);
      socket.off(SOCKET_EVENTS.FRIEND_PRESENCE, onPresence);
      socket.off(SOCKET_EVENTS.FRIEND_CHALLENGE_RECEIVED, onChallengeReceived);
      socket.off(SOCKET_EVENTS.FRIEND_CHALLENGE_ACCEPTED, onChallengeAccepted);
      socket.off(SOCKET_EVENTS.FRIEND_CHALLENGE_DECLINED, onChallengeDeclined);
      socket.off(SOCKET_EVENTS.FRIEND_RESUME_RECEIVED, onResumeReceived);
      socket.off(SOCKET_EVENTS.FRIEND_RESUME_ACCEPTED, onResumeAccepted);
      socket.off(SOCKET_EVENTS.FRIEND_RESUME_DECLINED, onResumeDeclined);
      socket.off(SOCKET_EVENTS.PAUSE_OFFER, onPauseOfferOutsideRoom);
    };
  }, [canUseFriends, router]);

  // Periodically prune expired challenges & resume invites
  useEffect(() => {
    if (!canUseFriends || (incomingChallenges.length === 0 && incomingResumes.length === 0)) {
      return;
    }
    const interval = setInterval(() => {
      const now = Date.now();
      setIncomingChallenges((prev) => prev.filter((c) => c.expiresAt > now));
      setIncomingResumes((prev) => prev.filter((r) => r.expiresAt > now));
    }, 3000);
    return () => clearInterval(interval);
  }, [canUseFriends, incomingChallenges.length, incomingResumes.length]);

  const effectiveFriends = useMemo(
    () => (canUseFriends ? overview.friends : []),
    [canUseFriends, overview.friends]
  );
  const effectiveIncoming = useMemo(
    () => (canUseFriends ? overview.incoming : []),
    [canUseFriends, overview.incoming]
  );
  const effectiveOutgoing = useMemo(
    () => (canUseFriends ? overview.outgoing : []),
    [canUseFriends, overview.outgoing]
  );
  const effectivePausedGames = useMemo(
    () => (canUseFriends ? pausedGames : []),
    [canUseFriends, pausedGames]
  );
  const effectiveChallenges = useMemo(
    () => (canUseFriends ? incomingChallenges : []),
    [canUseFriends, incomingChallenges]
  );
  const effectiveResumes = useMemo(
    () => (canUseFriends ? incomingResumes : []),
    [canUseFriends, incomingResumes]
  );

  const relationForUser = useCallback(
    (targetUserId?: string | null) => {
      if (!canUseFriends || !targetUserId) {
        return { status: 'none' as FriendRelationStatus, friendshipId: null };
      }
      const friendMatch = effectiveFriends.find((e) => e.user.id === targetUserId);
      if (friendMatch) {
        return { status: 'friends' as FriendRelationStatus, friendshipId: friendMatch.friendshipId };
      }
      const incomingMatch = effectiveIncoming.find((e) => e.user.id === targetUserId);
      if (incomingMatch) {
        return {
          status: 'pending_incoming' as FriendRelationStatus,
          friendshipId: incomingMatch.friendshipId,
        };
      }
      const outgoingMatch = effectiveOutgoing.find((e) => e.user.id === targetUserId);
      if (outgoingMatch) {
        return {
          status: 'pending_outgoing' as FriendRelationStatus,
          friendshipId: outgoingMatch.friendshipId,
        };
      }
      return { status: 'none' as FriendRelationStatus, friendshipId: null };
    },
    [canUseFriends, effectiveFriends, effectiveIncoming, effectiveOutgoing]
  );

  const value = useMemo<FriendsContextValue>(
    () => ({
      canUseFriends,
      friends: effectiveFriends,
      incoming: effectiveIncoming,
      outgoing: effectiveOutgoing,
      pausedGames: effectivePausedGames,
      pausedLoading: canUseFriends ? pausedLoading : false,
      pendingCount:
        effectiveIncoming.length + effectiveChallenges.length + effectiveResumes.length,
      loading: canUseFriends ? loading : false,
      incomingChallenges: effectiveChallenges,
      incomingResumes: effectiveResumes,
      refreshFriends,
      refreshPausedGames,
      searchPlayers,
      relationForUser,
      sendFriendRequest,
      respondToRequest,
      removeFriend,
      sendChallenge,
      respondToChallenge,
      sendResumeRequest,
      respondToResumeRequest,
      discardPausedGame,
    }),
    [
      canUseFriends,
      discardPausedGame,
      effectiveChallenges,
      effectiveFriends,
      effectiveIncoming,
      effectiveOutgoing,
      effectivePausedGames,
      effectiveResumes,
      loading,
      pausedLoading,
      refreshFriends,
      refreshPausedGames,
      relationForUser,
      removeFriend,
      respondToChallenge,
      respondToRequest,
      respondToResumeRequest,
      searchPlayers,
      sendChallenge,
      sendFriendRequest,
      sendResumeRequest,
    ]
  );

  return <FriendsContext.Provider value={value}>{children}</FriendsContext.Provider>;
}

export function useFriends() {
  const ctx = useContext(FriendsContext);
  if (!ctx) {
    throw new Error('useFriends must be used within FriendsProvider');
  }
  return ctx;
}
