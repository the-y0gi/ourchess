import crypto from 'node:crypto';

const DEFAULT_STUN_SERVERS = [
  { urls: 'stun:stun.l.google.com:19302' },
  { urls: 'stun:stun1.l.google.com:19302' },
  { urls: 'stun:stun2.l.google.com:19302' },
  { urls: 'stun:stun3.l.google.com:19302' },
  { urls: 'stun:stun.cloudflare.com:3478' },
];

const CACHE_FALLBACK_TTL_MS = 10 * 60 * 1000;
const FORCE_REFRESH_COOLDOWN_MS = 30 * 1000;

let cachedResolution = null;
let cacheExpiresAt = 0;
let lastForceRefreshAt = 0;
let inFlightPromise = null;

const hasTurnProtocol = (servers) =>
  Array.isArray(servers) &&
  servers.some((entry) => {
    const urls = Array.isArray(entry?.urls) ? entry.urls : [entry?.urls];
    return urls.some(
      (u) => typeof u === 'string' && /^(?:turns?|turn):/i.test(u.trim())
    );
  });

const parseUrlList = (raw) =>
  typeof raw === 'string'
    ? raw
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean)
    : [];

const normalizeMeteredDomain = (rawDomain) => {
  const cleaned = String(rawDomain || '')
    .trim()
    .replace(/^https?:\/\//i, '')
    .replace(/\/+$/, '');
  if (!cleaned) return '';
  return cleaned.includes('.') ? cleaned : `${cleaned}.metered.live`;
};

const fetchWithTimeout = async (url, options = {}, timeoutMs = 4000) => {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, { ...options, signal: controller.signal });
  } finally {
    clearTimeout(timer);
  }
};

const fetchCloudflareTurnServers = async () => {
  const keyId = process.env.CLOUDFLARE_TURN_KEY_ID?.trim();
  const apiToken = process.env.CLOUDFLARE_TURN_API_TOKEN?.trim();
  if (!keyId || !apiToken) return null;

  const ttlSeconds = Math.max(
    300,
    Math.min(86400, Number(process.env.CLOUDFLARE_TURN_TTL_SECONDS) || 14400)
  );

  const response = await fetchWithTimeout(
    `https://rtc.live.cloudflare.com/v1/turn/keys/${encodeURIComponent(keyId)}/credentials/generate-ice-servers`,
    {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${apiToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ ttl: ttlSeconds }),
    }
  );

  if (!response.ok) {
    throw new Error(`Cloudflare TURN HTTP ${response.status}`);
  }

  const data = await response.json();
  const iceServers = Array.isArray(data?.iceServers)
    ? data.iceServers
    : data?.iceServers
    ? [data.iceServers]
    : [];

  if (iceServers.length === 0) return null;
  return {
    iceServers,
    ttlMs: Math.max(60_000, Math.min(ttlSeconds * 500, 30 * 60_000)),
    source: 'cloudflare',
  };
};

const fetchMeteredTurnServers = async () => {
  const domain = normalizeMeteredDomain(process.env.METERED_DOMAIN);
  const apiKey = process.env.METERED_API_KEY?.trim();
  if (!domain || !apiKey) return null;

  const response = await fetchWithTimeout(
    `https://${domain}/api/v1/turn/credentials?apiKey=${encodeURIComponent(apiKey)}`
  );
  if (!response.ok) {
    throw new Error(`Metered TURN HTTP ${response.status}`);
  }

  const data = await response.json();
  const iceServers = Array.isArray(data) ? data : [];
  if (iceServers.length === 0) return null;

  return {
    iceServers,
    ttlMs: CACHE_FALLBACK_TTL_MS,
    source: 'metered',
  };
};

const buildStaticOrHmacTurnServers = () => {
  const servers = [];

  const jsonRaw = process.env.ICE_SERVERS_JSON?.trim();
  if (jsonRaw) {
    try {
      const parsed = JSON.parse(jsonRaw);
      if (Array.isArray(parsed)) {
        servers.push(...parsed);
      }
    } catch (err) {
      console.warn('[WebRTC ICE] Invalid ICE_SERVERS_JSON env:', err.message);
    }
  }

  const turnUrls = parseUrlList(process.env.TURN_URLS || process.env.TURN_URL);
  const sharedSecret = process.env.TURN_SHARED_SECRET?.trim();

  if (turnUrls.length > 0) {
    if (sharedSecret) {
      // Standard CoTURN time-limited HMAC-SHA1 REST credentials
      const ttlSeconds = 14400;
      const unixExpiry = Math.floor(Date.now() / 1000) + ttlSeconds;
      const username = `${unixExpiry}:ourchess`;
      const credential = crypto
        .createHmac('sha1', sharedSecret)
        .update(username)
        .digest('base64');
      servers.push({
        urls: turnUrls,
        username,
        credential,
      });
    } else {
      const username = process.env.TURN_USERNAME?.trim() || undefined;
      const credential = process.env.TURN_CREDENTIAL?.trim() || undefined;
      servers.push({
        urls: turnUrls,
        username,
        credential,
      });
    }
  }

  return servers;
};

const mergeIceServerLists = (primary, secondary) => {
  const seen = new Set();
  const merged = [];

  for (const entry of [...primary, ...secondary]) {
    if (!entry || !entry.urls) continue;
    const urlsKey = Array.isArray(entry.urls) ? entry.urls.join('|') : String(entry.urls);
    const key = `${urlsKey}::${entry.username || ''}`;
    if (seen.has(key)) continue;
    seen.add(key);
    merged.push(entry);
  }

  return merged;
};

export const resetIceServersCache = () => {
  cachedResolution = null;
  cacheExpiresAt = 0;
  lastForceRefreshAt = 0;
};

/**
 * Resolve STUN + TURN ICE servers dynamically on the backend so NAT traversal credentials
 * stay private on the server and rotate cleanly without rebuilding the frontend.
 */
export const resolveIceServers = async ({ forceRefresh = false } = {}) => {
  const now = Date.now();
  const effectiveRefresh =
    Boolean(forceRefresh) && now - lastForceRefreshAt >= FORCE_REFRESH_COOLDOWN_MS;

  if (!effectiveRefresh && cachedResolution && now < cacheExpiresAt) {
    return cachedResolution;
  }

  if (!effectiveRefresh && inFlightPromise) {
    return inFlightPromise;
  }

  if (effectiveRefresh) {
    lastForceRefreshAt = now;
  }

  inFlightPromise = (async () => {
    const customStatic = buildStaticOrHmacTurnServers();
    let dynamicServers = [];
    let ttlMs = CACHE_FALLBACK_TTL_MS;
    let source = customStatic.length > 0 ? 'env' : 'stun-only';

    try {
      const cf = await fetchCloudflareTurnServers();
      if (cf) {
        dynamicServers = cf.iceServers;
        ttlMs = cf.ttlMs;
        source = cf.source;
      } else {
        const metered = await fetchMeteredTurnServers();
        if (metered) {
          dynamicServers = metered.iceServers;
          ttlMs = metered.ttlMs;
          source = metered.source;
        }
      }
    } catch (err) {
      console.warn('[WebRTC ICE] Dynamic TURN fetch failed, falling back:', err.message);
    }

    const iceServers = mergeIceServerLists(
      [...dynamicServers, ...customStatic],
      DEFAULT_STUN_SERVERS
    );
    const result = {
      iceServers,
      hasTurnServer: hasTurnProtocol(iceServers),
      source,
    };

    cachedResolution = result;
    cacheExpiresAt = Date.now() + (result.hasTurnServer ? ttlMs : 60_000);
    return result;
  })();

  try {
    return await inFlightPromise;
  } finally {
    inFlightPromise = null;
  }
};
