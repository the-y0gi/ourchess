import type { Socket } from 'socket.io-client';
import { SOCKET_EVENTS } from '@/lib/constants/events';
import { BACKEND_URL } from '@/lib/socket';

const DEFAULT_STUN_SERVERS: RTCIceServer[] = [
  { urls: 'stun:stun.l.google.com:19302' },
  { urls: 'stun:stun1.l.google.com:19302' },
  { urls: 'stun:stun2.l.google.com:19302' },
  { urls: 'stun:stun3.l.google.com:19302' },
  { urls: 'stun:stun.cloudflare.com:3478' },
];

export const hasTurnServerConfig = (servers: RTCIceServer[] = []): boolean =>
  servers.some((entry) => {
    const urls = Array.isArray(entry?.urls) ? entry.urls : [entry?.urls];
    return urls.some(
      (u) => typeof u === 'string' && /^(?:turns?|turn):/i.test(u.trim())
    );
  });

const parseConfiguredIceServers = (): RTCIceServer[] => {
  const servers: RTCIceServer[] = [...DEFAULT_STUN_SERVERS];

  const jsonConfig = process.env.NEXT_PUBLIC_ICE_SERVERS;
  if (jsonConfig) {
    try {
      const parsed = JSON.parse(jsonConfig) as RTCIceServer[];
      if (Array.isArray(parsed) && parsed.length > 0) {
        return [...parsed, ...servers];
      }
    } catch {
      // Fallback to individual TURN env variables or default STUN list
    }
  }

  const turnUrl = process.env.NEXT_PUBLIC_TURN_URL;
  if (turnUrl) {
    const urls = turnUrl
      .split(',')
      .map((u) => u.trim())
      .filter(Boolean);
    servers.unshift({
      urls: urls.length > 1 ? urls : turnUrl,
      username: process.env.NEXT_PUBLIC_TURN_USERNAME || undefined,
      credential: process.env.NEXT_PUBLIC_TURN_CREDENTIAL || undefined,
    });
  }

  return servers;
};

const mergeIceServers = (
  primary: RTCIceServer[],
  fallback: RTCIceServer[]
): RTCIceServer[] => {
  const seen = new Set<string>();
  const merged: RTCIceServer[] = [];

  for (const entry of [...primary, ...fallback]) {
    if (!entry || !entry.urls) continue;
    const urlsKey = Array.isArray(entry.urls)
      ? entry.urls.join('|')
      : String(entry.urls);
    const key = `${urlsKey}::${entry.username || ''}`;
    if (seen.has(key)) continue;
    seen.add(key);
    merged.push(entry);
  }

  return merged;
};

export const RTC_CONFIG: RTCConfiguration = {
  iceServers: parseConfiguredIceServers(),
  iceCandidatePoolSize: 6,
  bundlePolicy: 'max-bundle',
  rtcpMuxPolicy: 'require',
};

let cachedIceServers: RTCIceServer[] | null = null;
let cachedHasTurn = hasTurnServerConfig(RTC_CONFIG.iceServers);
let cacheExpiresAt = 0;
let inFlightResolution: Promise<{
  config: RTCConfiguration;
  hasTurnServer: boolean;
}> | null = null;

const fetchIceViaSocket = (
  socket: Socket,
  forceRefresh: boolean
): Promise<RTCIceServer[] | null> =>
  new Promise((resolve) => {
    if (!socket.connected) {
      resolve(null);
      return;
    }

    let settled = false;
    const timeoutId = setTimeout(() => {
      if (!settled) {
        settled = true;
        resolve(null);
      }
    }, 2800);

    try {
      socket.emit(
        SOCKET_EVENTS.WEBRTC_ICE_SERVERS,
        { refresh: forceRefresh },
        (res?: { ok?: boolean; iceServers?: RTCIceServer[] }) => {
          if (settled) return;
          settled = true;
          clearTimeout(timeoutId);
          if (res?.ok && Array.isArray(res.iceServers) && res.iceServers.length > 0) {
            resolve(res.iceServers);
          } else {
            resolve(null);
          }
        }
      );
    } catch {
      if (!settled) {
        settled = true;
        clearTimeout(timeoutId);
        resolve(null);
      }
    }
  });

const fetchIceViaHttp = async (
  forceRefresh: boolean,
  authToken?: string | null
): Promise<RTCIceServer[] | null> => {
  if (!authToken) return null;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 3500);
  try {
    const res = await fetch(
      `${BACKEND_URL}/api/webrtc/ice-servers${forceRefresh ? '?refresh=1' : ''}`,
      {
        headers: { Authorization: `Bearer ${authToken}` },
        cache: 'no-store',
        signal: controller.signal,
      }
    );
    if (!res.ok) return null;
    const json = (await res.json()) as {
      data?: { iceServers?: RTCIceServer[] };
      iceServers?: RTCIceServer[];
    };
    const list = json?.data?.iceServers ?? json?.iceServers;
    return Array.isArray(list) && list.length > 0 ? list : null;
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
};

/**
 * Resolve runtime STUN + TURN ICE configuration from backend (over active Socket.IO or REST)
 * merged with any build-time NEXT_PUBLIC_TURN_* configuration.
 */
export const resolveRtcConfiguration = async (
  socket?: Socket | null,
  forceRefresh = false
): Promise<{ config: RTCConfiguration; hasTurnServer: boolean }> => {
  const now = Date.now();
  if (!forceRefresh && cachedIceServers && now < cacheExpiresAt) {
    return {
      config: {
        ...RTC_CONFIG,
        iceServers: cachedIceServers,
      },
      hasTurnServer: cachedHasTurn,
    };
  }

  if (!forceRefresh && inFlightResolution) {
    return inFlightResolution;
  }

  inFlightResolution = (async () => {
    const envFallback = parseConfiguredIceServers();
    let backendServers: RTCIceServer[] | null = null;

    if (socket?.connected) {
      backendServers = await fetchIceViaSocket(socket, forceRefresh);
    }
    if (!backendServers) {
      const authToken =
        socket && typeof socket.auth === 'object' && socket.auth !== null
          ? (socket.auth as { token?: string }).token || null
          : null;
      backendServers = await fetchIceViaHttp(forceRefresh, authToken);
    }

    const merged = mergeIceServers(backendServers || [], envFallback);
    const hasTurnServer = hasTurnServerConfig(merged);

    cachedIceServers = merged;
    cachedHasTurn = hasTurnServer;
    cacheExpiresAt = Date.now() + (hasTurnServer ? 5 * 60_000 : 30_000);

    return {
      config: {
        ...RTC_CONFIG,
        iceServers: merged,
      },
      hasTurnServer,
    };
  })();

  try {
    return await inFlightResolution;
  } finally {
    inFlightResolution = null;
  }
};

export const warmupRtcConfiguration = (socket?: Socket | null): void => {
  if (typeof window === 'undefined') return;
  resolveRtcConfiguration(socket).catch(() => {});
};
