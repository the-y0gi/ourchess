'use client';

import {
  useState,
  useEffect,
  useRef,
  useCallback,
  useSyncExternalStore,
  type ReactNode,
} from 'react';
import { useRouter } from 'next/navigation';
import { useSocket } from '@/hooks/useSocket';
import { useAuth } from '@/context/AuthContext';
import { SOCKET_EVENTS } from '@/lib/constants/events';
import { Navbar } from '@/components/landing/Navbar';
import { HeroSection, TIME_PRESETS } from '@/components/landing/HeroSection';
import { AcidStatementShowcase } from '@/components/landing/AcidStatementShowcase';
import { StaggeredStages } from '@/components/landing/StaggeredStages';
import { SpiralPieceGallery } from '@/components/landing/SpiralPieceGallery';
import { Footer } from '@/components/landing/Footer';
import { PwaInstallBanner } from '@/components/pwa/PwaSupport';
import { PlayAccessModal } from '@/components/auth/PlayAccessModal';

const USERNAME_STORAGE_KEY = 'chess_username';
const USERNAME_EVENT = 'chess-username-change';
const PENDING_OAUTH_PLAY_KEY = 'ourchess_pending_oauth_play_v1';
const PENDING_OAUTH_TTL_MS = 3 * 60 * 1000;

type PlayTab = 'create' | 'matchmaking' | 'join';

type PendingPlayIntent =
  | { type: 'matchmaking'; timeControlKey: string }
  | { type: 'create'; timeControlKey: string }
  | { type: 'join'; roomId: string; watchOnly?: boolean };

const normalizeRoomCode = (raw: string): string => {
  const trimmed = raw.trim();
  const match = /\/game\/([^/?#]+)/i.exec(trimmed);
  if (match?.[1]) return match[1].trim();
  return trimmed.replace(/^#/, '');
};

const savePendingOAuthIntent = (intent: PendingPlayIntent) => {
  if (typeof window === 'undefined') return;
  try {
    window.sessionStorage.setItem(
      PENDING_OAUTH_PLAY_KEY,
      JSON.stringify({ intent, expiresAt: Date.now() + PENDING_OAUTH_TTL_MS })
    );
  } catch {
    // Ignore storage issues
  }
};

const consumePendingOAuthIntent = (): PendingPlayIntent | null => {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.sessionStorage.getItem(PENDING_OAUTH_PLAY_KEY);
    if (!raw) return null;
    window.sessionStorage.removeItem(PENDING_OAUTH_PLAY_KEY);
    const parsed = JSON.parse(raw) as { intent?: PendingPlayIntent; expiresAt?: number };
    if (!parsed?.intent || !parsed?.expiresAt || Date.now() > parsed.expiresAt) {
      return null;
    }
    return parsed.intent;
  } catch {
    return null;
  }
};

const subscribeUsername = (callback: () => void) => {
  window.addEventListener('storage', callback);
  window.addEventListener(USERNAME_EVENT, callback);
  return () => {
    window.removeEventListener('storage', callback);
    window.removeEventListener(USERNAME_EVENT, callback);
  };
};

const getUsernameSnapshot = () => localStorage.getItem(USERNAME_STORAGE_KEY) ?? 'Player';
const getUsernameServerSnapshot = () => 'Player';

const VALID_TIME_KEYS = new Set(TIME_PRESETS.map((p) => p.key));

export function HomeClient({ seoSection }: { seoSection?: ReactNode }) {
  const router = useRouter();
  const {
    user,
    token,
    isAuthenticated,
    hasConfirmedGuest,
    authError,
    clearAuthError,
    confirmGuestAccess,
    signInWithGoogle,
    updateHandle,
  } = useAuth();
  const { socket, isConnected } = useSocket();
  const [selectedTimeControl, setSelectedTimeControl] = useState('RAPID_10');
  const [activeTab, setActiveTab] = useState<PlayTab>('matchmaking');
  const [isCreatingRoom, setIsCreatingRoom] = useState(false);
  const [isSearchingMatch, setIsSearchingMatch] = useState(false);
  const [gateIntent, setGateIntent] = useState<PendingPlayIntent | null>(null);
  const [queuedPlay, setQueuedPlay] = useState<{
    intent: PendingPlayIntent;
    expectedUsername?: string;
  } | null>(null);
  const isSearchingRef = useRef(false);
  const handleSyncTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const oauthConsumedRef = useRef(false);

  // Sync optional ?mode=BULLET_1&tab=create deep links from /play/* landing pages
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const params = new URLSearchParams(window.location.search);
    const modeParam = params.get('mode')?.toUpperCase();
    const tabParam = params.get('tab')?.toLowerCase();
    const timer = setTimeout(() => {
      if (modeParam && VALID_TIME_KEYS.has(modeParam)) {
        setSelectedTimeControl(modeParam);
      }
      if (tabParam === 'create' || tabParam === 'join' || tabParam === 'matchmaking') {
        setActiveTab(tabParam);
      }
    }, 0);
    return () => clearTimeout(timer);
  }, []);

  const localUsername = useSyncExternalStore(
    subscribeUsername,
    getUsernameSnapshot,
    getUsernameServerSnapshot
  );

  const username = isAuthenticated && user?.username ? user.username : localUsername;

  const handleUsernameChange = (newName: string) => {
    localStorage.setItem(USERNAME_STORAGE_KEY, newName);
    window.dispatchEvent(new Event(USERNAME_EVENT));

    if (handleSyncTimerRef.current) {
      clearTimeout(handleSyncTimerRef.current);
    }
    if (!isAuthenticated && newName.trim().length >= 2) {
      handleSyncTimerRef.current = setTimeout(() => {
        void updateHandle(newName);
      }, 450);
    }
  };

  useEffect(() => {
    return () => {
      if (handleSyncTimerRef.current) clearTimeout(handleSyncTimerRef.current);
    };
  }, []);

  // Handle Matchmaking Found Listener & clean leave if user unmounts while searching
  useEffect(() => {
    if (!socket) return;

    const handleMatchFound = ({ roomId }: { roomId: string }) => {
      isSearchingRef.current = false;
      setIsSearchingMatch(false);
      router.push(`/game/${roomId}`);
    };

    socket.on(SOCKET_EVENTS.MATCHMAKING_FOUND, handleMatchFound);
    return () => {
      socket.off(SOCKET_EVENTS.MATCHMAKING_FOUND, handleMatchFound);
      if (isSearchingRef.current) {
        isSearchingRef.current = false;
        socket.emit(SOCKET_EVENTS.MATCHMAKING_LEAVE, {});
      }
    };
  }, [socket, router]);

  const executeIntent = useCallback(
    (intent: PendingPlayIntent) => {
      if (intent.type === 'join') {
        const suffix = intent.watchOnly ? '?watch=1' : '';
        router.push(`/game/${encodeURIComponent(intent.roomId)}${suffix}`);
        return;
      }

      if (!socket || !socket.connected) return;

      if (intent.type === 'create') {
        setIsCreatingRoom(true);
        const onJoined = ({ roomId }: { roomId: string }) => {
          socket.off(SOCKET_EVENTS.ROOM_ERROR, onError);
          setIsCreatingRoom(false);
          router.push(`/game/${roomId}`);
        };
        const onError = () => {
          socket.off(SOCKET_EVENTS.ROOM_JOINED, onJoined);
          setIsCreatingRoom(false);
        };
        socket.once(SOCKET_EVENTS.ROOM_JOINED, onJoined);
        socket.once(SOCKET_EVENTS.ROOM_ERROR, onError);
        socket.emit(SOCKET_EVENTS.ROOM_CREATE, {
          timeControlKey: intent.timeControlKey,
        });
        return;
      }

      if (intent.type === 'matchmaking') {
        isSearchingRef.current = true;
        setIsSearchingMatch(true);
        socket.emit(SOCKET_EVENTS.MATCHMAKING_JOIN, {
          timeControlKey: intent.timeControlKey,
        });
      }
    },
    [socket, router]
  );

  // Resume a pending play action once socket finishes authenticating/reconnecting
  useEffect(() => {
    if (!queuedPlay || !socket || !isConnected) return;
    if (
      queuedPlay.expectedUsername &&
      user?.username !== queuedPlay.expectedUsername
    ) {
      return;
    }

    const timer = setTimeout(() => {
      if (!socket.connected) return;
      const nextIntent = queuedPlay.intent;
      setQueuedPlay(null);
      executeIntent(nextIntent);
    }, 0);

    return () => clearTimeout(timer);
  }, [queuedPlay, socket, isConnected, user?.username, executeIntent]);

  // Complete a Play action initiated right before Google OAuth sign-in redirect
  useEffect(() => {
    if (!isAuthenticated || !isConnected || !socket || oauthConsumedRef.current) return;
    if (!socket.connected) return;
    const saved = consumePendingOAuthIntent();
    if (!saved) return;
    oauthConsumedRef.current = true;

    const timer = setTimeout(() => {
      if (saved.type !== 'join') {
        setSelectedTimeControl(saved.timeControlKey);
      }
      executeIntent(saved);
    }, 0);

    return () => clearTimeout(timer);
  }, [isAuthenticated, isConnected, socket, executeIntent]);

  // Create Private Room
  const handleCreateRoom = () => {
    if (!isAuthenticated && !hasConfirmedGuest) {
      setGateIntent({ type: 'create', timeControlKey: selectedTimeControl });
      return;
    }
    if (!socket || !isConnected) return;
    executeIntent({ type: 'create', timeControlKey: selectedTimeControl });
  };

  // Start Quick Matchmaking
  const handleStartMatchmaking = () => {
    if (!isAuthenticated && !hasConfirmedGuest) {
      setGateIntent({ type: 'matchmaking', timeControlKey: selectedTimeControl });
      return;
    }
    if (!socket || !isConnected) return;
    executeIntent({ type: 'matchmaking', timeControlKey: selectedTimeControl });
  };

  // Cancel Quick Matchmaking
  const handleCancelMatchmaking = () => {
    if (!socket) return;
    isSearchingRef.current = false;
    socket.emit(SOCKET_EVENTS.MATCHMAKING_LEAVE, {
      timeControlKey: selectedTimeControl,
    });
    setIsSearchingMatch(false);
  };

  // Join Existing Room / Spectate
  const handleJoinRoom = (rawRoomId: string) => {
    const cleanRoomId = normalizeRoomCode(rawRoomId);
    if (!cleanRoomId) return;

    if (!isAuthenticated && !hasConfirmedGuest) {
      setGateIntent({ type: 'join', roomId: cleanRoomId, watchOnly: false });
      return;
    }
    executeIntent({ type: 'join', roomId: cleanRoomId, watchOnly: false });
  };

  const handleWatchRoom = (rawRoomId: string) => {
    const cleanRoomId = normalizeRoomCode(rawRoomId);
    if (!cleanRoomId) return;

    if (!isAuthenticated && !hasConfirmedGuest) {
      setGateIntent({ type: 'join', roomId: cleanRoomId, watchOnly: true });
      return;
    }
    executeIntent({ type: 'join', roomId: cleanRoomId, watchOnly: true });
  };

  const handleModalChooseGoogle = async () => {
    if (gateIntent) {
      savePendingOAuthIntent(gateIntent);
    }
    await signInWithGoogle();
  };

  const handleModalChooseGuest = async (guestHandle: string): Promise<boolean> => {
    const intent = gateIntent;
    const normalized = guestHandle.replace(/\s+/g, ' ').trim();
    const changedHandle =
      normalized.length >= 2 &&
      normalized.toLowerCase() !== 'player' &&
      normalized !== user?.username;

    const ok = await confirmGuestAccess(normalized);
    if (!ok) return false;

    setGateIntent(null);
    if (!intent) return true;

    if (intent.type === 'join') {
      executeIntent(intent);
      return true;
    }

    if (!changedHandle && token && socket?.connected && isConnected) {
      executeIntent(intent);
      return true;
    }

    setQueuedPlay({
      intent,
      expectedUsername: changedHandle ? normalized : undefined,
    });
    return true;
  };

  const gateActionLabel =
    gateIntent?.type === 'matchmaking'
      ? 'Quick Match'
      : gateIntent?.type === 'create'
      ? 'Create Private Room'
      : gateIntent?.type === 'join'
      ? gateIntent.watchOnly
        ? `Watch Room #${gateIntent.roomId}`
        : `Room #${gateIntent.roomId}`
      : undefined;

  return (
    <div className="min-h-screen bg-[var(--bg)] text-[var(--text)] flex flex-col selection:bg-[#d4ff00] selection:text-zinc-950 font-sans transition-colors duration-200">
      <Navbar
        isConnected={isConnected}
        username={username}
        onUsernameChange={handleUsernameChange}
      />

      <main className="flex-1 flex flex-col w-full">
        <HeroSection
          username={username}
          isConnected={isConnected}
          selectedTimeControl={selectedTimeControl}
          onSelectTimeControl={setSelectedTimeControl}
          requestedTab={activeTab}
          onTabChange={setActiveTab}
          isCreatingRoom={isCreatingRoom}
          isSearchingMatch={isSearchingMatch}
          onCreateRoom={handleCreateRoom}
          onStartMatchmaking={handleStartMatchmaking}
          onCancelMatchmaking={handleCancelMatchmaking}
          onJoinRoom={handleJoinRoom}
          onWatchRoom={handleWatchRoom}
        />

        <AcidStatementShowcase />

        <StaggeredStages />

        <SpiralPieceGallery />

        {seoSection}
      </main>

      <Footer />
      <PwaInstallBanner />

      {gateIntent && (
        <PlayAccessModal
          mode="home"
          actionLabel={gateActionLabel}
          initialHandle={username}
          authError={authError}
          onClearAuthError={clearAuthError}
          onChooseGoogle={handleModalChooseGoogle}
          onChooseGuest={handleModalChooseGuest}
          onDismiss={() => setGateIntent(null)}
        />
      )}
    </div>
  );
}
