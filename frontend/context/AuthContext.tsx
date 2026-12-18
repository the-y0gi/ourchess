'use client';

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
} from 'react';
import { SessionProvider, signIn, signOut, useSession } from 'next-auth/react';
import { BACKEND_URL, getSocket } from '@/lib/socket';
import { SOCKET_EVENTS } from '@/lib/constants/events';
import type { AuthUserProfile } from '@/types/next-auth';
import { RATING_CATEGORIES, normalizeCategoryRatings } from '@/lib/constants/ratings';

const GUEST_SESSION_STORAGE_KEY = 'ourchess_guest_session_v1';
const GUEST_CONFIRMED_STORAGE_KEY = 'ourchess_guest_confirmed_v1';
const GUEST_CONFIRMED_EVENT = 'ourchess-guest-confirmed-change';
const USERNAME_LOCAL_KEY = 'chess_username';

export type PuzzleOutcome = 'solved_clean' | 'solved_assisted' | 'failed';

interface GuestSessionState {
  token: string;
  user: AuthUserProfile;
}

interface AuthContextValue {
  user: AuthUserProfile | null;
  token: string | null;
  isAuthReady: boolean;
  isSessionResolved: boolean;
  isAuthenticated: boolean;
  isGuest: boolean;
  hasConfirmedGuest: boolean;
  isGoogleConfigured: boolean;
  authError: string | null;
  clearAuthError: () => void;
  confirmGuestAccess: (preferredHandle?: string) => Promise<boolean>;
  recordPuzzleOutcome: (puzzleId: string, outcome: PuzzleOutcome) => Promise<void>;
  applySyncedProfile: (nextUser: AuthUserProfile, options?: { persistCookie?: boolean }) => void;
  signInWithGoogle: (callbackUrl?: string) => Promise<void>;
  signOutUser: () => Promise<void>;
  updateHandle: (nextHandle: string) => Promise<{ ok: boolean; error?: string }>;
  refreshAuthSession: (forceGuestRefresh?: boolean) => Promise<void>;
}

const subscribeGuestConfirmed = (callback: () => void) => {
  window.addEventListener('storage', callback);
  window.addEventListener(GUEST_CONFIRMED_EVENT, callback);
  return () => {
    window.removeEventListener('storage', callback);
    window.removeEventListener(GUEST_CONFIRMED_EVENT, callback);
  };
};

const getGuestConfirmedSnapshot = (): boolean => {
  try {
    return window.sessionStorage.getItem(GUEST_CONFIRMED_STORAGE_KEY) === '1';
  } catch {
    return false;
  }
};

const getGuestConfirmedServerSnapshot = () => false;

const writeGuestConfirmed = (confirmed: boolean) => {
  if (typeof window === 'undefined') return;
  try {
    if (confirmed) {
      window.sessionStorage.setItem(GUEST_CONFIRMED_STORAGE_KEY, '1');
    } else {
      window.sessionStorage.removeItem(GUEST_CONFIRMED_STORAGE_KEY);
    }
    window.dispatchEvent(new Event(GUEST_CONFIRMED_EVENT));
  } catch {
    // Ignore storage quota errors
  }
};

const AuthContext = createContext<AuthContextValue | null>(null);

const readCachedGuestSession = (): GuestSessionState | null => {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.sessionStorage.getItem(GUEST_SESSION_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as GuestSessionState;
    if (parsed?.token && parsed?.user?.id?.startsWith('guest_')) {
      return parsed;
    }
  } catch {
    // Ignore corrupted storage
  }
  return null;
};

const writeCachedGuestSession = (session: GuestSessionState | null) => {
  if (typeof window === 'undefined') return;
  try {
    if (!session) {
      window.sessionStorage.removeItem(GUEST_SESSION_STORAGE_KEY);
    } else {
      window.sessionStorage.setItem(GUEST_SESSION_STORAGE_KEY, JSON.stringify(session));
    }
  } catch {
    // Ignore storage quota issues
  }
};

const areUserStatsEqual = (a?: AuthUserProfile | null, b?: AuthUserProfile | null): boolean => {
  if (!a || !b) return false;
  const aRatings = normalizeCategoryRatings(a.ratings);
  const bRatings = normalizeCategoryRatings(b.ratings);
  const ratingsMatch =
    Boolean(a.ratings) === Boolean(b.ratings) &&
    RATING_CATEGORIES.every(
      (cat) =>
        aRatings[cat].elo === bRatings[cat].elo &&
        aRatings[cat].peakElo === bRatings[cat].peakElo &&
        aRatings[cat].gamesPlayed === bRatings[cat].gamesPlayed &&
        aRatings[cat].wins === bRatings[cat].wins &&
        aRatings[cat].draws === bRatings[cat].draws &&
        aRatings[cat].losses === bRatings[cat].losses
    );

  return (
    a.username === b.username &&
    a.eloRating === b.eloRating &&
    ratingsMatch &&
    (a.stats?.wins ?? 0) === (b.stats?.wins ?? 0) &&
    (a.stats?.losses ?? 0) === (b.stats?.losses ?? 0) &&
    (a.stats?.draws ?? 0) === (b.stats?.draws ?? 0) &&
    (a.stats?.totalGames ?? 0) === (b.stats?.totalGames ?? 0) &&
    (a.streak?.currentWin ?? 0) === (b.streak?.currentWin ?? 0) &&
    (a.streak?.bestWin ?? 0) === (b.streak?.bestWin ?? 0) &&
    (a.streak?.currentPuzzle ?? 0) === (b.streak?.currentPuzzle ?? 0) &&
    (a.streak?.bestPuzzle ?? 0) === (b.streak?.bestPuzzle ?? 0) &&
    (a.streak?.puzzlesSolved ?? 0) === (b.streak?.puzzlesSolved ?? 0)
  );
};

function AuthStateProvider({ children }: { children: React.ReactNode }) {
  const { data: nextAuthSession, status: sessionStatus, update } = useSession();

  const [guestSession, setGuestSession] = useState<GuestSessionState | null>(() =>
    readCachedGuestSession()
  );
  const [syncedAuthedProfile, setSyncedAuthedProfile] = useState<{
    token: string;
    user: AuthUserProfile;
  } | null>(null);
  const hasConfirmedGuest = useSyncExternalStore(
    subscribeGuestConfirmed,
    getGuestConfirmedSnapshot,
    getGuestConfirmedServerSnapshot
  );
  const [isGoogleConfigured, setIsGoogleConfigured] = useState(true);
  const [authError, setAuthError] = useState<string | null>(null);

  const guestMintPromiseRef = useRef<Promise<GuestSessionState | null> | null>(null);
  const syncedProfileTokenRef = useRef<string | null>(null);
  const puzzleSyncSeqRef = useRef(0);
  const puzzleQueueRef = useRef<Promise<void>>(Promise.resolve());

  const isAuthenticated = Boolean(
    sessionStatus !== 'unauthenticated' &&
      nextAuthSession?.backendToken &&
      nextAuthSession?.backendUser
  );
  const isSessionResolved = sessionStatus !== 'loading' || isAuthenticated;

  // Check whether Google OAuth env credentials are configured on Next.js server
  useEffect(() => {
    let active = true;
    fetch('/api/auth/status', { cache: 'no-store' })
      .then((res) => (res.ok ? res.json() : null))
      .then((data: { googleConfigured?: boolean } | null) => {
        if (active && typeof data?.googleConfigured === 'boolean') {
          setIsGoogleConfigured(data.googleConfigured);
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  const mintGuestSession = useCallback(
    async ({
      forceFresh = false,
      preferredUsername,
    }: { forceFresh?: boolean; preferredUsername?: string } = {}): Promise<GuestSessionState | null> => {
      if (guestMintPromiseRef.current && !forceFresh) {
        return guestMintPromiseRef.current;
      }

      const promise = (async () => {
        const cached = !forceFresh ? readCachedGuestSession() : null;
        const storedLocalHandle =
          typeof window !== 'undefined'
            ? window.localStorage.getItem(USERNAME_LOCAL_KEY)?.trim()
            : '';

        const desiredName =
          preferredUsername?.trim() ||
          (storedLocalHandle && storedLocalHandle !== 'Player' ? storedLocalHandle : '') ||
          cached?.user?.username ||
          '';

        if (
          !forceFresh &&
          cached &&
          (!desiredName || desiredName === cached.user.username)
        ) {
          setGuestSession(cached);
          return cached;
        }

        const res = await fetch(`${BACKEND_URL}/api/auth/guest`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            ...(cached?.token ? { Authorization: `Bearer ${cached.token}` } : {}),
          },
          body: JSON.stringify({
            preferredId: cached?.user?.id,
            username: desiredName || undefined,
          }),
        });

        if (!res.ok) {
          throw new Error('Could not initialize guest session');
        }

        const json = (await res.json()) as {
          data?: { token?: string; user?: AuthUserProfile };
        };
        if (!json?.data?.token || !json?.data?.user) {
          throw new Error('Malformed guest session response');
        }

        const nextGuest: GuestSessionState = {
          token: json.data.token,
          user: json.data.user,
        };
        writeCachedGuestSession(nextGuest);
        setGuestSession(nextGuest);
        return nextGuest;
      })();

      guestMintPromiseRef.current = promise;
      try {
        return await promise;
      } catch {
        return null;
      } finally {
        if (guestMintPromiseRef.current === promise) {
          guestMintPromiseRef.current = null;
        }
      }
    },
    []
  );

  // Bootstrap signed guest token automatically whenever user is not logged in with Google
  useEffect(() => {
    if (sessionStatus !== 'unauthenticated') return;

    let cancelled = false;
    let retryTimer: ReturnType<typeof setTimeout> | null = null;
    let attempt = 0;

    const ensureGuest = async () => {
      const issued = await mintGuestSession();
      if (!issued && !cancelled) {
        const delayMs = Math.min(5000, 1200 * (attempt + 1));
        attempt += 1;
        retryTimer = setTimeout(() => {
          void ensureGuest();
        }, delayMs);
      }
    };

    void ensureGuest();

    return () => {
      cancelled = true;
      if (retryTimer) clearTimeout(retryTimer);
    };
  }, [sessionStatus, mintGuestSession]);

  const sessionBackendToken = nextAuthSession?.backendToken ?? null;
  const sessionUserRef = useRef<AuthUserProfile | null>(null);
  const syncedAuthedProfileRef = useRef<{
    token: string;
    user: AuthUserProfile;
  } | null>(null);
  useEffect(() => {
    sessionUserRef.current = nextAuthSession?.backendUser ?? null;
  }, [nextAuthSession?.backendUser]);
  useEffect(() => {
    syncedAuthedProfileRef.current = syncedAuthedProfile;
  }, [syncedAuthedProfile]);

  // Keep Google account profile/stats fresh against MongoDB once per session token
  useEffect(() => {
    if (!isAuthenticated) return;
    const token = sessionBackendToken;
    if (!token || syncedProfileTokenRef.current === token) return;
    syncedProfileTokenRef.current = token;
    const startedPuzzleSeq = puzzleSyncSeqRef.current;

    fetch(`${BACKEND_URL}/api/auth/me`, {
      headers: { Authorization: `Bearer ${token}` },
      cache: 'no-store',
    })
      .then((res) => (res.ok ? res.json() : null))
      .then(
        async (
          payload: {
            data?: { token?: string | null; user?: AuthUserProfile };
          } | null
        ) => {
          if (!payload?.data?.user || puzzleSyncSeqRef.current !== startedPuzzleSeq) return;
          const nextUser = payload.data.user;
          if (!areUserStatsEqual(sessionUserRef.current, nextUser)) {
            // Preserve existing backendToken so active WebSocket/WebRTC rooms never disconnect/rejoin
            setSyncedAuthedProfile({ token, user: nextUser });
            await update({
              backendUser: nextUser,
            });
          }
        }
      )
      .catch(() => {});
  }, [isAuthenticated, sessionBackendToken, update]);

  const clearAuthError = useCallback(() => {
    setAuthError(null);
  }, []);

  const signInWithGoogle = useCallback(
    async (callbackUrl?: string) => {
      setAuthError(null);
      if (!isGoogleConfigured) {
        setAuthError(
          'Add GOOGLE_CLIENT_ID & GOOGLE_CLIENT_SECRET in frontend/.env and backend/.env to enable Google login.'
        );
        return;
      }
      await signIn('google', callbackUrl ? { callbackUrl } : undefined);
    },
    [isGoogleConfigured]
  );

  const confirmGuestAccess = useCallback(
    async (preferredHandle?: string): Promise<boolean> => {
      const trimmed = (preferredHandle ?? '').replace(/\s+/g, ' ').trim();
      const hasCustomHandle = trimmed.length >= 2 && trimmed.toLowerCase() !== 'player';
      const targetName = hasCustomHandle ? trimmed.slice(0, 24) : undefined;

      if (targetName && typeof window !== 'undefined') {
        window.localStorage.setItem(USERNAME_LOCAL_KEY, targetName);
        window.dispatchEvent(new Event('chess-username-change'));
      }

      const existingSession = readCachedGuestSession() || guestSession;
      if (
        existingSession?.token &&
        existingSession?.user &&
        (!targetName || targetName === existingSession.user.username)
      ) {
        setGuestSession(existingSession);
        writeGuestConfirmed(true);
        return true;
      }

      const issued = await mintGuestSession({
        forceFresh: Boolean(existingSession?.token && targetName),
        preferredUsername: targetName,
      });
      if (!issued?.token) {
        return false;
      }

      writeGuestConfirmed(true);
      return true;
    },
    [guestSession, mintGuestSession]
  );

  const applySyncedProfile = useCallback(
    (nextUser: AuthUserProfile, options: { persistCookie?: boolean } = {}) => {
      if (!isAuthenticated || !sessionBackendToken || !nextUser || nextUser.isGuest) return;
      const latestSynced = syncedAuthedProfileRef.current;
      const currentSnapshot =
        latestSynced && latestSynced.token === sessionBackendToken
          ? latestSynced.user
          : sessionUserRef.current;

      if (areUserStatsEqual(currentSnapshot, nextUser)) {
        return;
      }

      puzzleSyncSeqRef.current += 1;
      setSyncedAuthedProfile({
        token: sessionBackendToken,
        user: nextUser,
      });
      if (options.persistCookie !== false) {
        void update({
          backendToken: sessionBackendToken,
          backendUser: nextUser,
        });
      }
    },
    [isAuthenticated, sessionBackendToken, update]
  );

  // Listen once globally on singleton socket so completed matches update stats/streaks in real time
  useEffect(() => {
    if (!isAuthenticated || !sessionBackendToken || typeof window === 'undefined') return;
    const socket = getSocket();

    const onStatsUpdated = (payload: { user?: AuthUserProfile }) => {
      if (payload?.user) {
        applySyncedProfile(payload.user);
      }
    };

    socket.on(SOCKET_EVENTS.USER_STATS_UPDATED, onStatsUpdated);
    return () => {
      socket.off(SOCKET_EVENTS.USER_STATS_UPDATED, onStatsUpdated);
    };
  }, [isAuthenticated, sessionBackendToken, applySyncedProfile]);

  const signOutUser = useCallback(async () => {
    setAuthError(null);
    syncedProfileTokenRef.current = null;
    setSyncedAuthedProfile(null);
    writeGuestConfirmed(false);
    await signOut({ redirect: false });
    await mintGuestSession({ forceFresh: true });
  }, [mintGuestSession]);

  const resolvedAuthedUser = useMemo(() => {
    if (!isAuthenticated) return null;
    if (
      syncedAuthedProfile &&
      syncedAuthedProfile.token === sessionBackendToken
    ) {
      return syncedAuthedProfile.user;
    }
    return nextAuthSession?.backendUser || null;
  }, [isAuthenticated, syncedAuthedProfile, sessionBackendToken, nextAuthSession?.backendUser]);

  const recordPuzzleOutcome = useCallback(
    async (puzzleId: string, outcome: PuzzleOutcome) => {
      if (!isAuthenticated || !sessionBackendToken || !puzzleId) {
        return;
      }

      const seq = ++puzzleSyncSeqRef.current;

      // Immediate UI feedback while MongoDB update runs sequentially
      setSyncedAuthedProfile((prev) => {
        const baseUser =
          prev && prev.token === sessionBackendToken
            ? prev.user
            : nextAuthSession?.backendUser;
        if (!baseUser) return prev;

        const prevStreak = baseUser.streak ?? {
          currentPuzzle: 0,
          bestPuzzle: 0,
          puzzlesSolved: 0,
          currentWin: 0,
          bestWin: 0,
          lastPlayedAt: null,
        };

        const nextCurrent =
          outcome === 'failed'
            ? 0
            : outcome === 'solved_clean'
            ? prevStreak.currentPuzzle + 1
            : prevStreak.currentPuzzle;

        const nextBest = Math.max(prevStreak.bestPuzzle, nextCurrent);
        const nextSolved =
          outcome === 'failed'
            ? prevStreak.puzzlesSolved ?? 0
            : (prevStreak.puzzlesSolved ?? 0) + 1;

        return {
          token: sessionBackendToken,
          user: {
            ...baseUser,
            streak: {
              ...prevStreak,
              currentPuzzle: nextCurrent,
              bestPuzzle: nextBest,
              puzzlesSolved: nextSolved,
              lastPlayedAt: new Date().toISOString(),
            },
          },
        };
      });

      const task = puzzleQueueRef.current.then(async () => {
        try {
          const res = await fetch(`${BACKEND_URL}/api/auth/puzzle-streak`, {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              Authorization: `Bearer ${sessionBackendToken}`,
            },
            body: JSON.stringify({ puzzleId, outcome }),
          });
          if (!res.ok) {
            // Re-sync cleanly from server if backend rejected/errored instead of keeping stale optimistic numbers
            const meRes = await fetch(`${BACKEND_URL}/api/auth/me`, {
              headers: { Authorization: `Bearer ${sessionBackendToken}` },
              cache: 'no-store',
            });
            if (meRes.ok) {
              const meJson = (await meRes.json()) as { data?: { user?: AuthUserProfile } };
              if (meJson?.data?.user && puzzleSyncSeqRef.current === seq) {
                setSyncedAuthedProfile({
                  token: sessionBackendToken,
                  user: meJson.data.user,
                });
              }
            }
            return;
          }

          const json = (await res.json()) as {
            data?: { user?: AuthUserProfile };
          };
          if (!json?.data?.user) return;

          // Only apply latest settled backend profile if newer calls haven't overtaken it
          if (puzzleSyncSeqRef.current === seq) {
            setSyncedAuthedProfile({
              token: sessionBackendToken,
              user: json.data.user,
            });
          }
          await update({
            backendToken: sessionBackendToken,
            backendUser: json.data.user,
          });
        } catch {
          // Ignore transient network errors; next attempt / refresh stays safe
        }
      });

      puzzleQueueRef.current = task.catch(() => {});
      await task;
    },
    [isAuthenticated, sessionBackendToken, nextAuthSession?.backendUser, update]
  );

  const updateHandle = useCallback(
    async (nextHandle: string): Promise<{ ok: boolean; error?: string }> => {
      const trimmed = nextHandle.replace(/\s+/g, ' ').trim();
      if (trimmed.length < 2 || trimmed.length > 24) {
        return { ok: false, error: 'Handle must be between 2 and 24 characters.' };
      }

      if (isAuthenticated && sessionBackendToken) {
        try {
          const res = await fetch(`${BACKEND_URL}/api/auth/handle`, {
            method: 'PATCH',
            headers: {
              'Content-Type': 'application/json',
              Authorization: `Bearer ${sessionBackendToken}`,
            },
            body: JSON.stringify({ username: trimmed }),
          });
          const json = (await res.json()) as {
            message?: string;
            data?: { token?: string; user?: AuthUserProfile };
          };
          if (!res.ok || !json?.data?.user || !json?.data?.token) {
            return { ok: false, error: json?.message || 'Failed to save handle.' };
          }
          syncedProfileTokenRef.current = json.data.token;
          setSyncedAuthedProfile({
            token: json.data.token,
            user: json.data.user,
          });
          await update({
            backendToken: json.data.token,
            backendUser: json.data.user,
          });
          return { ok: true };
        } catch {
          return { ok: false, error: 'Could not reach server to update handle.' };
        }
      }

      if (typeof window !== 'undefined') {
        window.localStorage.setItem(USERNAME_LOCAL_KEY, trimmed);
      }
      const updatedGuest = await mintGuestSession({
        forceFresh: true,
        preferredUsername: trimmed,
      });
      if (!updatedGuest) {
        return { ok: false, error: 'Could not sync guest handle right now.' };
      }
      return { ok: true };
    },
    [isAuthenticated, sessionBackendToken, update, mintGuestSession]
  );

  const refreshAuthSession = useCallback(
    async (forceGuestRefresh = false) => {
      if (isAuthenticated) {
        await update();
        return;
      }
      writeCachedGuestSession(null);
      setGuestSession(null);
      await mintGuestSession({ forceFresh: forceGuestRefresh || true });
    },
    [isAuthenticated, update, mintGuestSession]
  );

  const activeToken = isAuthenticated
    ? nextAuthSession?.backendToken || null
    : guestSession?.token || null;

  const activeUser = isAuthenticated
    ? resolvedAuthedUser
    : guestSession?.user || null;

  const isAuthReady = Boolean(
    isSessionResolved && activeToken && activeUser
  );

  const value = useMemo<AuthContextValue>(
    () => ({
      user: activeUser,
      token: activeToken,
      isAuthReady,
      isSessionResolved,
      isAuthenticated,
      isGuest: !isAuthenticated,
      hasConfirmedGuest,
      isGoogleConfigured,
      authError,
      clearAuthError,
      confirmGuestAccess,
      recordPuzzleOutcome,
      applySyncedProfile,
      signInWithGoogle,
      signOutUser,
      updateHandle,
      refreshAuthSession,
    }),
    [
      activeUser,
      activeToken,
      isAuthReady,
      isSessionResolved,
      isAuthenticated,
      hasConfirmedGuest,
      isGoogleConfigured,
      authError,
      clearAuthError,
      confirmGuestAccess,
      recordPuzzleOutcome,
      applySyncedProfile,
      signInWithGoogle,
      signOutUser,
      updateHandle,
      refreshAuthSession,
    ]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function AppAuthProvider({ children }: { children: React.ReactNode }) {
  return (
    <SessionProvider refetchOnWindowFocus={false}>
      <AuthStateProvider>{children}</AuthStateProvider>
    </SessionProvider>
  );
}

export const useAuth = (): AuthContextValue => {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used inside AppAuthProvider');
  }
  return ctx;
};
