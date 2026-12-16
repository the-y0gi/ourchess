export type RatingCategory = 'bullet' | 'blitz' | 'rapid';

export interface CategoryRatingStats {
  elo: number;
  peakElo: number;
  gamesPlayed: number;
  wins: number;
  draws: number;
  losses: number;
}

export interface UserRatingsMap {
  bullet: CategoryRatingStats;
  blitz: CategoryRatingStats;
  rapid: CategoryRatingStats;
}

export const RATING_CATEGORIES: readonly RatingCategory[] = ['bullet', 'blitz', 'rapid'] as const;

export const RATING_DEFAULTS: Record<RatingCategory, number> = {
  bullet: 300,
  blitz: 500,
  rapid: 800,
};

export const RATING_FLOOR = 100;

export const RATING_CATEGORY_META: Record<
  RatingCategory,
  { key: RatingCategory; label: string; shortDesc: string; defaultElo: number }
> = {
  bullet: {
    key: 'bullet',
    label: 'Bullet',
    shortDesc: '1 min',
    defaultElo: 300,
  },
  blitz: {
    key: 'blitz',
    label: 'Blitz',
    shortDesc: '3m & 5m',
    defaultElo: 500,
  },
  rapid: {
    key: 'rapid',
    label: 'Rapid',
    shortDesc: '10m & 15m',
    defaultElo: 800,
  },
};

export const TIME_CONTROL_CATEGORY_BY_KEY: Record<string, RatingCategory> = {
  BULLET_1: 'bullet',
  BLITZ_3: 'blitz',
  BLITZ_5: 'blitz',
  RAPID_10: 'rapid',
  RAPID_15: 'rapid',
};

const TIME_CONTROL_CATEGORY_BY_ID: Record<string, RatingCategory> = {
  bullet_1: 'bullet',
  blitz_3: 'blitz',
  blitz_5: 'blitz',
  rapid_10: 'rapid',
  rapid_15: 'rapid',
};

export const normalizeRatingCategory = (
  value?: string | null,
  fallback: RatingCategory = 'blitz'
): RatingCategory => {
  if (typeof value === 'string') {
    const clean = value.trim().toLowerCase();
    if (clean === 'bullet' || clean === 'blitz' || clean === 'rapid') {
      return clean;
    }
  }
  return fallback;
};

export const getCategoryForTimeControl = (
  timeControlOrKey?:
    | string
    | { id?: string; category?: string; label?: string; timeInSeconds?: number }
    | null
): RatingCategory => {
  if (!timeControlOrKey) return 'blitz';
  if (typeof timeControlOrKey === 'string') {
    const upper = timeControlOrKey.trim().toUpperCase();
    if (TIME_CONTROL_CATEGORY_BY_KEY[upper]) return TIME_CONTROL_CATEGORY_BY_KEY[upper];
    const lower = timeControlOrKey.trim().toLowerCase();
    if (lower === 'bullet' || lower === 'blitz' || lower === 'rapid') return lower;
    if (TIME_CONTROL_CATEGORY_BY_ID[lower]) return TIME_CONTROL_CATEGORY_BY_ID[lower];
    if (lower.startsWith('bullet')) return 'bullet';
    if (lower.startsWith('blitz')) return 'blitz';
    if (lower.startsWith('rapid')) return 'rapid';
    return 'blitz';
  }
  if (timeControlOrKey.category) {
    return normalizeRatingCategory(timeControlOrKey.category, 'blitz');
  }
  if (timeControlOrKey.id && TIME_CONTROL_CATEGORY_BY_ID[timeControlOrKey.id]) {
    return TIME_CONTROL_CATEGORY_BY_ID[timeControlOrKey.id];
  }
  if (typeof timeControlOrKey.timeInSeconds === 'number') {
    if (timeControlOrKey.timeInSeconds < 180) return 'bullet';
    if (timeControlOrKey.timeInSeconds < 600) return 'blitz';
    return 'rapid';
  }
  return 'blitz';
};

const toSafeCount = (val: unknown): number => {
  const num = Number(val);
  return Number.isFinite(num) && num >= 0 ? Math.floor(num) : 0;
};

const normalizeSingleCategoryRating = (
  raw: Partial<CategoryRatingStats> | number | undefined,
  category: RatingCategory
): CategoryRatingStats => {
  const defaultElo = RATING_DEFAULTS[category];
  if (typeof raw === 'number') {
    const elo = Number.isFinite(raw) ? Math.max(RATING_FLOOR, Math.round(raw)) : defaultElo;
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

export const normalizeCategoryRatings = (
  raw?: Partial<Record<RatingCategory, Partial<CategoryRatingStats> | number>> | null
): UserRatingsMap => ({
  bullet: normalizeSingleCategoryRating(raw?.bullet, 'bullet'),
  blitz: normalizeSingleCategoryRating(raw?.blitz, 'blitz'),
  rapid: normalizeSingleCategoryRating(raw?.rapid, 'rapid'),
});

export const getCategoryRatingValue = (
  userOrRatings: { ratings?: Partial<Record<RatingCategory, Partial<CategoryRatingStats> | number>> } | null | undefined,
  category: RatingCategory
): number => {
  const entry = userOrRatings?.ratings?.[category];
  if (typeof entry === 'number') {
    return Number.isFinite(entry) ? Math.max(RATING_FLOOR, Math.round(entry)) : RATING_DEFAULTS[category];
  }
  if (typeof entry?.elo === 'number' && Number.isFinite(entry.elo)) {
    return Math.max(RATING_FLOOR, Math.round(entry.elo));
  }
  return RATING_DEFAULTS[category];
};
