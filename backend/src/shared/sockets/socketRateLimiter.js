const RATE_RULES = {
  lobby: { limit: 15, windowMs: 10_000 },
  gameplay: { limit: 30, windowMs: 5_000 },
  chat: { limit: 8, windowMs: 5_000 },
  webrtc: { limit: 60, windowMs: 5_000 },
  default: { limit: 40, windowMs: 10_000 },
};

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
 * Creates a lightweight per-socket sliding-window rate limiter to protect
 * Socket.IO rooms, matchmaking, chat, and WebRTC signaling from packet floods.
 */
export const createSocketRateLimiter = () => {
  const socketBuckets = new Map();

  const checkLimit = (socketId, eventName) => {
    const category = resolveBucketCategory(String(eventName || ''));
    const rule = RATE_RULES[category] || RATE_RULES.default;
    const now = Date.now();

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
      return { allowed: false, category };
    }

    timestamps.push(now);
    return { allowed: true, category };
  };

  const cleanupSocket = (socketId) => {
    socketBuckets.delete(socketId);
  };

  return { checkLimit, cleanupSocket };
};
