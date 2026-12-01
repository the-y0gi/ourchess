'use client';

const USERNAME_LOCAL_KEY = 'chess_username';
const TAB_PLAYER_ID_KEY = 'chess_tab_player_id';
const TAB_GUEST_NAME_KEY = 'chess_tab_guest_name';

export interface ClientPlayerIdentity {
  id: string;
  username: string;
  isGuest: boolean;
}

const generateId = (): string => {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `guest_${Math.random().toString(36).slice(2, 11)}_${Date.now()}`;
};

/**
 * Returns a stable per-tab player ID and consistent username across renders,
 * socket reconnects, and page refreshes so opponent cards never flicker.
 */
export const getClientPlayerIdentity = (preferredUsername?: string): ClientPlayerIdentity => {
  if (typeof window === 'undefined') {
    return { id: 'ssr_guest', username: 'Player', isGuest: true };
  }

  let playerId = window.sessionStorage.getItem(TAB_PLAYER_ID_KEY);
  if (!playerId) {
    playerId = generateId();
    window.sessionStorage.setItem(TAB_PLAYER_ID_KEY, playerId);
  }

  const trimmedPreferred = preferredUsername?.trim();
  const storedLocalName = window.localStorage.getItem(USERNAME_LOCAL_KEY)?.trim();
  const resolvedLocal =
    trimmedPreferred ||
    (storedLocalName && storedLocalName !== 'Player' ? storedLocalName : '');

  if (resolvedLocal) {
    return { id: playerId, username: resolvedLocal, isGuest: true };
  }

  let guestName = window.sessionStorage.getItem(TAB_GUEST_NAME_KEY);
  if (!guestName) {
    guestName = `Player_${Math.floor(Math.random() * 900 + 100)}`;
    window.sessionStorage.setItem(TAB_GUEST_NAME_KEY, guestName);
  }

  return { id: playerId, username: guestName, isGuest: true };
};
