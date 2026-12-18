import { sendError } from '../utils/apiResponse.js';

const MAX_TRACKED_KEYS = 12_000;
const SWEEP_INTERVAL_MS = 60_000;

const BLOCKED_KEYS = new Set(['__proto__', 'constructor', 'prototype']);

const sanitizeValueInPlace = (value, depth = 0) => {
  if (!value || typeof value !== 'object' || depth > 10) return;

  if (Array.isArray(value)) {
    for (let i = 0; i < value.length; i += 1) {
      sanitizeValueInPlace(value[i], depth + 1);
    }
    return;
  }

  for (const key of Object.keys(value)) {
    if (BLOCKED_KEYS.has(key) || key.startsWith('$')) {
      delete value[key];
      continue;
    }
    sanitizeValueInPlace(value[key], depth + 1);
  }
};

/**
 * Strips prototype-pollution and MongoDB operator keys ($ne, $gt, __proto__, etc.)
 * from req.body and req.query in-place (Express 5 safe: never reassigns req.query getter).
 */
export const sanitizeInputMiddleware = (req, res, next) => {
  if (req.body && typeof req.body === 'object') {
    sanitizeValueInPlace(req.body);
  }
  if (req.query && typeof req.query === 'object') {
    sanitizeValueInPlace(req.query);
  }
  return next();
};

const resolveClientKey = (req, { keyPrefix = 'global', preferUser = false } = {}) => {
  if (preferUser && req.user?.id) {
    return `${keyPrefix}:u:${String(req.user.id)}`;
  }
  const ip =
    req.ip ||
    req.socket?.remoteAddress ||
    'unknown';
  return `${keyPrefix}:ip:${ip}`;
};

/**
 * Bounded-memory sliding-window HTTP rate limiter to mitigate flood/DoS and brute-force attacks.
 */
export const createHttpRateLimiter = ({
  windowMs = 60_000,
  max = 120,
  keyPrefix = 'api',
  preferUser = false,
  message = 'Too many requests — please wait a moment and try again.',
} = {}) => {
  const buckets = new Map();
  let lastSweepAt = Date.now();

  const sweepExpired = (now) => {
    lastSweepAt = now;
    for (const [key, timestamps] of buckets.entries()) {
      const cutoff = now - windowMs;
      while (timestamps.length > 0 && timestamps[0] <= cutoff) {
        timestamps.shift();
      }
      if (timestamps.length === 0) {
        buckets.delete(key);
      }
    }
  };

  return (req, res, next) => {
    if (req.method === 'OPTIONS') return next();

    const now = Date.now();
    if (now - lastSweepAt >= SWEEP_INTERVAL_MS || buckets.size >= MAX_TRACKED_KEYS) {
      sweepExpired(now);
      if (buckets.size >= MAX_TRACKED_KEYS) {
        const overflow = buckets.size - MAX_TRACKED_KEYS + 1;
        let removed = 0;
        for (const oldestKey of buckets.keys()) {
          buckets.delete(oldestKey);
          removed += 1;
          if (removed >= overflow) break;
        }
      }
    }

    const key = resolveClientKey(req, { keyPrefix, preferUser });
    let timestamps = buckets.get(key);
    if (!timestamps) {
      timestamps = [];
    }

    const cutoff = now - windowMs;
    while (timestamps.length > 0 && timestamps[0] <= cutoff) {
      timestamps.shift();
    }

    if (timestamps.length >= max) {
      const oldest = timestamps[0] || now;
      const retryAfterSec = Math.max(1, Math.ceil((oldest + windowMs - now) / 1000));
      res.setHeader('Retry-After', String(retryAfterSec));
      return sendError(res, message, null, 429);
    }

    timestamps.push(now);
    buckets.delete(key);
    buckets.set(key, timestamps);
    return next();
  };
};

export const globalApiLimiter = createHttpRateLimiter({
  windowMs: 60_000,
  max: 180,
  keyPrefix: 'global',
});

export const authEndpointLimiter = createHttpRateLimiter({
  windowMs: 60_000,
  max: 25,
  keyPrefix: 'auth',
  message: 'Too many authentication attempts — please try again shortly.',
});

export const mutationLimiter = createHttpRateLimiter({
  windowMs: 60_000,
  max: 45,
  keyPrefix: 'mutate',
  preferUser: true,
});

export const analysisSaveLimiter = createHttpRateLimiter({
  windowMs: 60_000,
  max: 15,
  keyPrefix: 'analysis',
  preferUser: true,
  message: 'Too many analysis save requests — please wait a few seconds.',
});

export const iceServersLimiter = createHttpRateLimiter({
  windowMs: 60_000,
  max: 24,
  keyPrefix: 'ice',
  preferUser: true,
});
