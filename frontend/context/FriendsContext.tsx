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
import type { UserRatingsMap } from '@/lib/constants/ratings';
import { ChallengeReceivedToast, FriendRequestToast } from '@/components/friends/FriendToasts';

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
  pendingCount: number;
  loading: boolean;
  incomingChallenges: IncomingChallenge[];
  refreshFriends: () => Promise<void>;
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
  const [loading, setLoading] = useState(false);
  const [incomingChallenges, setIncomingChallenges] = useState<IncomingChallenge[]>([]);

  const overviewAbortRef = useRef<AbortController | null>(null);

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
        // Silent background fetch failure; next event or manual retry recovers cleanly
      }
    } finally {
      if (!controller.signal.aborted) {
        setLoading(false);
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
        return true;
      } catch {
        toast.error('Network error while removing friend');
        return false;
      }
    },
    [canUseFriends, refreshFriends, token]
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

  const respondToRequestRef = useRef(respondToRequest);
  const respondToChallengeRef = useRef(respondToChallenge);
  const refreshFriendsRef = useRef(refreshFriends);

  useEffect(() => {
    respondToRequestRef.current = respondToRequest;
    respondToChallengeRef.current = respondToChallenge;
    refreshFriendsRef.current = refreshFriends;
  }, [respondToRequest, respondToChallenge, refreshFriends]);

  // Fetch initial overview asynchronously when verified user signs in
  useEffect(() => {
    if (!canUseFriends) {
      overviewAbortRef.current?.abort();
      return;
    }
    const timer = setTimeout(() => {
      void refreshFriendsRef.current();
    }, 0);
    return () => {
      clearTimeout(timer);
      overviewAbortRef.current?.abort();
    };
  }, [canUseFriends]);

  // Real-time Friend & Challenge Socket listeners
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

    socket.on(SOCKET_EVENTS.FRIEND_REQUEST_RECEIVED, onRequestReceived);
    socket.on(SOCKET_EVENTS.FRIEND_REQUEST_ACCEPTED, onRequestAccepted);
    socket.on(SOCKET_EVENTS.FRIEND_LIST_UPDATED, onListUpdated);
    socket.on(SOCKET_EVENTS.FRIEND_PRESENCE, onPresence);
    socket.on(SOCKET_EVENTS.FRIEND_CHALLENGE_RECEIVED, onChallengeReceived);
    socket.on(SOCKET_EVENTS.FRIEND_CHALLENGE_ACCEPTED, onChallengeAccepted);
    socket.on(SOCKET_EVENTS.FRIEND_CHALLENGE_DECLINED, onChallengeDeclined);

    return () => {
      socket.off(SOCKET_EVENTS.FRIEND_REQUEST_RECEIVED, onRequestReceived);
      socket.off(SOCKET_EVENTS.FRIEND_REQUEST_ACCEPTED, onRequestAccepted);
      socket.off(SOCKET_EVENTS.FRIEND_LIST_UPDATED, onListUpdated);
      socket.off(SOCKET_EVENTS.FRIEND_PRESENCE, onPresence);
      socket.off(SOCKET_EVENTS.FRIEND_CHALLENGE_RECEIVED, onChallengeReceived);
      socket.off(SOCKET_EVENTS.FRIEND_CHALLENGE_ACCEPTED, onChallengeAccepted);
      socket.off(SOCKET_EVENTS.FRIEND_CHALLENGE_DECLINED, onChallengeDeclined);
    };
  }, [canUseFriends, router]);

  // Periodically prune expired challenges in memory without touching synchronous effects
  useEffect(() => {
    if (!canUseFriends || incomingChallenges.length === 0) return;
    const interval = setInterval(() => {
      const now = Date.now();
      setIncomingChallenges((prev) => prev.filter((c) => c.expiresAt > now));
    }, 3000);
    return () => clearInterval(interval);
  }, [canUseFriends, incomingChallenges.length]);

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
  const effectiveChallenges = useMemo(
    () => (canUseFriends ? incomingChallenges : []),
    [canUseFriends, incomingChallenges]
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
      pendingCount: effectiveIncoming.length + effectiveChallenges.length,
      loading: canUseFriends ? loading : false,
      incomingChallenges: effectiveChallenges,
      refreshFriends,
      searchPlayers,
      relationForUser,
      sendFriendRequest,
      respondToRequest,
      removeFriend,
      sendChallenge,
      respondToChallenge,
    }),
    [
      canUseFriends,
      effectiveChallenges,
      effectiveFriends,
      effectiveIncoming,
      effectiveOutgoing,
      loading,
      refreshFriends,
      relationForUser,
      removeFriend,
      respondToChallenge,
      respondToRequest,
      searchPlayers,
      sendChallenge,
      sendFriendRequest,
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
