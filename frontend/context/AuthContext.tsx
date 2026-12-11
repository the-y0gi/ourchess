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
import { SessionProvider, signIn, signOut, useSession } from 'next-auth/react';
import { BACKEND_URL } from '@/lib/socket';
import type { AuthUserProfile } from '@/types/next-auth';

const GUEST_SESSION_STORAGE_KEY = 'ourchess_guest_session_v1';
const USERNAME_LOCAL_KEY = 'chess_username';

interface GuestSessionState {
  token: string;
  user: AuthUserProfile;
}

interface AuthContextValue {
  user: AuthUserProfile | null;
  token: string | null;
  isAuthReady: boolean;
  isAuthenticated: boolean;
  isGuest: boolean;
  isGoogleConfigured: boolean;
  authError: string | null;
  clearAuthError: () => void;
  signInWithGoogle: () => Promise<void>;
  signOutUser: () => Promise<void>;
  updateHandle: (nextHandle: string) => Promise<{ ok: boolean; error?: string }>;
  refreshAuthSession: (forceGuestRefresh?: boolean) => Promise<void>;
}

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

function AuthStateProvider({ children }: { children: React.ReactNode }) {
  const { data: nextAuthSession, status: sessionStatus, update } = useSession();

  const [guestSession, setGuestSession] = useState<GuestSessionState | null>(() =>
    readCachedGuestSession()
  );
  const [isGoogleConfigured, setIsGoogleConfigured] = useState(true);
  const [authError, setAuthError] = useState<string | null>(null);

  const guestMintPromiseRef = useRef<Promise<GuestSessionState | null> | null>(null);
  const syncedProfileTokenRef = useRef<string | null>(null);

  const isAuthenticated = Boolean(
    sessionStatus === 'authenticated' &&
      nextAuthSession?.backendToken &&
      nextAuthSession?.backendUser
  );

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
          headers: { 'Content-Type': 'application/json' },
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

  // Keep Google account profile/stats fresh against MongoDB once per session token
  useEffect(() => {
    if (!isAuthenticated) return;
    const token = sessionBackendToken;
    if (!token || syncedProfileTokenRef.current === token) return;
    syncedProfileTokenRef.current = token;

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
          if (!payload?.data?.user) return;
          const nextUser = payload.data.user;
          const nextToken = payload.data.token || token;
          syncedProfileTokenRef.current = nextToken;
          await update({
            backendToken: nextToken,
            backendUser: nextUser,
          });
        }
      )
      .catch(() => {});
  }, [isAuthenticated, sessionBackendToken, update]);

  const clearAuthError = useCallback(() => {
    setAuthError(null);
  }, []);

  const signInWithGoogle = useCallback(async () => {
    setAuthError(null);
    if (!isGoogleConfigured) {
      setAuthError(
        'Add GOOGLE_CLIENT_ID & GOOGLE_CLIENT_SECRET in frontend/.env and backend/.env to enable Google login.'
      );
      return;
    }
    await signIn('google');
  }, [isGoogleConfigured]);

  const signOutUser = useCallback(async () => {
    setAuthError(null);
    syncedProfileTokenRef.current = null;
    await signOut({ redirect: false });
    await mintGuestSession({ forceFresh: true });
  }, [mintGuestSession]);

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
    ? nextAuthSession?.backendUser || null
    : guestSession?.user || null;

  const isAuthReady = Boolean(
    sessionStatus !== 'loading' && activeToken && activeUser
  );

  const value = useMemo<AuthContextValue>(
    () => ({
      user: activeUser,
      token: activeToken,
      isAuthReady,
      isAuthenticated,
      isGuest: !isAuthenticated,
      isGoogleConfigured,
      authError,
      clearAuthError,
      signInWithGoogle,
      signOutUser,
      updateHandle,
      refreshAuthSession,
    }),
    [
      activeUser,
      activeToken,
      isAuthReady,
      isAuthenticated,
      isGoogleConfigured,
      authError,
      clearAuthError,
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
