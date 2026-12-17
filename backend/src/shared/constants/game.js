export const RATING_CATEGORIES = Object.freeze(['bullet', 'blitz', 'rapid']);

export const RATING_DEFAULTS = Object.freeze({
  bullet: 300,
  blitz: 500,
  rapid: 800,
});

export const RATING_FLOOR = 100;

export const RATING_CATEGORY_META = Object.freeze({
  bullet: { key: 'bullet', label: 'Bullet', defaultElo: 300 },
  blitz: { key: 'blitz', label: 'Blitz', defaultElo: 500 },
  rapid: { key: 'rapid', label: 'Rapid', defaultElo: 800 },
});

export const TIME_CONTROLS = {
  BULLET_1: { id: 'bullet_1', label: '1 min', timeInSeconds: 60, increment: 0, category: 'bullet' },
  BLITZ_3: { id: 'blitz_3', label: '3 min', timeInSeconds: 180, increment: 0, category: 'blitz' },
  BLITZ_5: { id: 'blitz_5', label: '5 min', timeInSeconds: 300, increment: 0, category: 'blitz' },
  RAPID_10: { id: 'rapid_10', label: '10 min', timeInSeconds: 600, increment: 0, category: 'rapid' },
  RAPID_15: { id: 'rapid_15', label: '15 min | 10s', timeInSeconds: 900, increment: 10, category: 'rapid' },
};

const TIME_CONTROL_CATEGORY_BY_ID = Object.values(TIME_CONTROLS).reduce((acc, tc) => {
  acc[tc.id] = tc.category;
  acc[tc.label.toLowerCase()] = tc.category;
  return acc;
}, {});

export const normalizeRatingCategory = (value, fallback = 'blitz') => {
  if (typeof value === 'string') {
    const clean = value.trim().toLowerCase();
    if (RATING_CATEGORIES.includes(clean)) {
      return clean;
    }
  }
  return fallback;
};

export const getDefaultRatingForCategory = (category) => {
  const safeCategory = normalizeRatingCategory(category, 'blitz');
  return RATING_DEFAULTS[safeCategory];
};

export const getCategoryForTimeControl = (timeControlOrKey) => {
  if (!timeControlOrKey) return 'blitz';
  if (typeof timeControlOrKey === 'string') {
    const upper = timeControlOrKey.trim().toUpperCase();
    if (TIME_CONTROLS[upper]?.category) return TIME_CONTROLS[upper].category;
    const lower = timeControlOrKey.trim().toLowerCase();
    if (RATING_CATEGORIES.includes(lower)) return lower;
    if (TIME_CONTROL_CATEGORY_BY_ID[lower]) return TIME_CONTROL_CATEGORY_BY_ID[lower];
    if (lower.startsWith('bullet')) return 'bullet';
    if (lower.startsWith('blitz')) return 'blitz';
    if (lower.startsWith('rapid')) return 'rapid';
    return 'blitz';
  }
  if (typeof timeControlOrKey === 'object') {
    if (timeControlOrKey.category) {
      return normalizeRatingCategory(timeControlOrKey.category, 'blitz');
    }
    if (timeControlOrKey.id && TIME_CONTROL_CATEGORY_BY_ID[timeControlOrKey.id]) {
      return TIME_CONTROL_CATEGORY_BY_ID[timeControlOrKey.id];
    }
    const sec = Number(timeControlOrKey.timeInSeconds);
    if (Number.isFinite(sec)) {
      if (sec < 180) return 'bullet';
      if (sec < 600) return 'blitz';
      return 'rapid';
    }
  }
  return 'blitz';
};

export const getKFactorForGames = (gamesPlayed = 0) => {
  const count = Number.isFinite(Number(gamesPlayed)) ? Math.max(0, Number(gamesPlayed)) : 0;
  if (count <= 9) return 40;
  if (count <= 29) return 28;
  return 20;
};

const toSafeCount = (value) => {
  const num = Number(value);
  return Number.isFinite(num) && num >= 0 ? Math.floor(num) : 0;
};

const normalizeSingleCategoryRating = (raw, category) => {
  const defaultElo = getDefaultRatingForCategory(category);
  if (typeof raw === 'number' && Number.isFinite(raw)) {
    const elo = Math.max(RATING_FLOOR, Math.round(raw));
    return {
      elo,
      peakElo: Math.max(defaultElo, elo),
      gamesPlayed: 0,
      wins: 0,
      draws: 0,
      losses: 0,
    };
  }
  const elo =
    typeof raw?.elo === 'number' && Number.isFinite(raw.elo)
      ? Math.max(RATING_FLOOR, Math.round(raw.elo))
      : defaultElo;
  const peakCandidate =
    typeof raw?.peakElo === 'number' && Number.isFinite(raw.peakElo)
      ? Math.max(RATING_FLOOR, Math.round(raw.peakElo))
      : elo;
  return {
    elo,
    peakElo: Math.max(elo, peakCandidate),
    gamesPlayed: toSafeCount(raw?.gamesPlayed),
    wins: toSafeCount(raw?.wins),
    draws: toSafeCount(raw?.draws),
    losses: toSafeCount(raw?.losses),
  };
};

export const normalizeCategoryRatings = (rawRatings) => ({
  bullet: normalizeSingleCategoryRating(rawRatings?.bullet, 'bullet'),
  blitz: normalizeSingleCategoryRating(rawRatings?.blitz, 'blitz'),
  rapid: normalizeSingleCategoryRating(rawRatings?.rapid, 'rapid'),
});

export const computeHeadlineElo = (rawRatings) => {
  const normalized = normalizeCategoryRatings(rawRatings);
  return Math.max(normalized.bullet.elo, normalized.blitz.elo, normalized.rapid.elo);
};

export const getCategoryRatingValue = (playerOrRatings, category) => {
  const safeCat = normalizeRatingCategory(category, 'blitz');
  const ratingsObj = playerOrRatings?.ratings ?? playerOrRatings;
  const entry = ratingsObj?.[safeCat];
  if (typeof entry === 'number' && Number.isFinite(entry)) {
    return Math.max(RATING_FLOOR, Math.round(entry));
  }
  if (typeof entry?.elo === 'number' && Number.isFinite(entry.elo)) {
    return Math.max(RATING_FLOOR, Math.round(entry.elo));
  }
  return RATING_DEFAULTS[safeCat];
};

export const GAME_STATUS = {
  WAITING: 'WAITING',
  IN_PROGRESS: 'IN_PROGRESS',
  PAUSED: 'PAUSED',
  CHECKMATE: 'CHECKMATE',
  DRAW: 'DRAW',
  STALEMATE: 'STALEMATE',
  RESIGNED: 'RESIGNED',
  TIMEOUT: 'TIMEOUT',
  ABANDONED: 'ABANDONED',
};

export const PLAYER_COLORS = {
  WHITE: 'w',
  BLACK: 'b',
};
