const RATE_RULES = {
  lobby: { limit: 15, windowMs: 10_000 },
  gameplay: { limit: 30, windowMs: 5_000 },
  social: { limit: 14, windowMs: 10_000 },
  chat: { limit: 8, windowMs: 5_000 },
  webrtc: { limit: 120, windowMs: 5_000 },
  default: { limit: 35, windowMs: 10_000 },
};

const VIOLATION_DISCONNECT_THRESHOLD = 25;
const VIOLATION_WINDOW_MS = 10_000;
const MAX_TRACKED_SOCKETS = 10_000;

const resolveBucketCategory = (eventName) => {
  if (
    eventName === 'room:create' ||
    eventName === 'room:join' ||
    eventName === 'room:leave' ||
    eventName === 'matchmaking:join' ||
    eventName === 'matchmaking:leave' ||
    eventName === 'spectator:join' ||
    eventName === 'spectator:leave'
  ) {
    return 'lobby';
  }
  if (
    eventName.startsWith('friend:') ||
    eventName.startsWith('game:pause') ||
    eventName.startsWith('game:rematch') ||
    eventName.startsWith('game:draw')
  ) {
    return 'social';
  }
  if (eventName.startsWith('game:') || eventName.startsWith('timer:')) {
    return 'gameplay';
  }
  if (eventName.startsWith('chat:')) {
    return 'chat';
  }
  if (eventName.startsWith('webrtc:') || eventName === 'voice:status') {
    return 'webrtc';
  }
  return 'default';
};

/**
 * Per-socket sliding-window rate limiter with flood-disconnect circuit breaker
 * to protect Socket.IO rooms, matchmaking, chat, friends, and WebRTC signaling.
 */
export const createSocketRateLimiter = () => {
  const socketBuckets = new Map();
  const violationBuckets = new Map();

  const recordViolation = (socketId, now) => {
    let violations = violationBuckets.get(socketId);
    if (!violations) {
      violations = [];
      violationBuckets.set(socketId, violations);
    }
    const cutoff = now - VIOLATION_WINDOW_MS;
    while (violations.length > 0 && violations[0] <= cutoff) {
      violations.shift();
    }
    violations.push(now);
    return violations.length >= VIOLATION_DISCONNECT_THRESHOLD;
  };

  const checkLimit = (socketId, eventName) => {
    const category = resolveBucketCategory(String(eventName || ''));
    const rule = RATE_RULES[category] || RATE_RULES.default;
    const now = Date.now();

    if (socketBuckets.size >= MAX_TRACKED_SOCKETS && !socketBuckets.has(socketId)) {
      const oldestKey = socketBuckets.keys().next().value;
      if (oldestKey !== undefined) {
        socketBuckets.delete(oldestKey);
        violationBuckets.delete(oldestKey);
      }
    }

    let byCategory = socketBuckets.get(socketId);
    if (!byCategory) {
      byCategory = new Map();
      socketBuckets.set(socketId, byCategory);
    }

    let timestamps = byCategory.get(category);
    if (!timestamps) {
      timestamps = [];
      byCategory.set(category, timestamps);
    }

    const cutoff = now - rule.windowMs;
    while (timestamps.length > 0 && timestamps[0] <= cutoff) {
      timestamps.shift();
    }

    if (timestamps.length >= rule.limit) {
      const shouldDisconnect = recordViolation(socketId, now);
      return { allowed: false, category, shouldDisconnect };
    }

    timestamps.push(now);
    return { allowed: true, category, shouldDisconnect: false };
  };

  const cleanupSocket = (socketId) => {
    socketBuckets.delete(socketId);
    violationBuckets.delete(socketId);
  };

  return { checkLimit, cleanupSocket };
};
