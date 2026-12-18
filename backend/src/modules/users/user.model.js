import mongoose from 'mongoose';
import { computeHeadlineElo, normalizeCategoryRatings } from '../../shared/constants/game.js';

const UserSchema = new mongoose.Schema(
  {
    username: { type: String, required: true, trim: true, maxlength: 24 },
    displayName: { type: String, default: '', trim: true, maxlength: 48 },
    email: { type: String, sparse: true, unique: true, lowercase: true, trim: true },
    avatar: { type: String, default: '' },
    googleId: { type: String, sparse: true, unique: true },
    isGuest: { type: Boolean, default: false },
    eloRating: { type: Number, default: 800 },
    ratings: {
      bullet: {
        elo: { type: Number, default: 300 },
        peakElo: { type: Number, default: 300 },
        gamesPlayed: { type: Number, default: 0 },
        wins: { type: Number, default: 0 },
        draws: { type: Number, default: 0 },
        losses: { type: Number, default: 0 },
      },
      blitz: {
        elo: { type: Number, default: 500 },
        peakElo: { type: Number, default: 500 },
        gamesPlayed: { type: Number, default: 0 },
        wins: { type: Number, default: 0 },
        draws: { type: Number, default: 0 },
        losses: { type: Number, default: 0 },
      },
      rapid: {
        elo: { type: Number, default: 800 },
        peakElo: { type: Number, default: 800 },
        gamesPlayed: { type: Number, default: 0 },
        wins: { type: Number, default: 0 },
        draws: { type: Number, default: 0 },
        losses: { type: Number, default: 0 },
      },
    },
    stats: {
      wins: { type: Number, default: 0 },
      losses: { type: Number, default: 0 },
      draws: { type: Number, default: 0 },
      totalGames: { type: Number, default: 0 },
    },
    streak: {
      currentPuzzle: { type: Number, default: 0 },
      bestPuzzle: { type: Number, default: 0 },
      puzzlesSolved: { type: Number, default: 0 },
      lastPuzzleId: { type: String, default: '' },
      currentWin: { type: Number, default: 0 },
      bestWin: { type: Number, default: 0 },
      lastPlayedAt: { type: Date, default: null },
    },
    lastLoginAt: { type: Date, default: Date.now },
  },
  { timestamps: true }
);

export const User = mongoose.models.User || mongoose.model('User', UserSchema);

export const formatPublicProfile = (userDoc) => {
  if (!userDoc) return null;
  const ratings = normalizeCategoryRatings(userDoc.ratings);
  const headlineElo = computeHeadlineElo(ratings);
  return {
    id: String(userDoc._id),
    username: userDoc.username,
    displayName: userDoc.displayName || userDoc.username,
    avatar: userDoc.avatar || '',
    isGuest: Boolean(userDoc.isGuest),
    eloRating: headlineElo,
    ratings,
    stats: {
      wins: userDoc.stats?.wins ?? 0,
      losses: userDoc.stats?.losses ?? 0,
      draws: userDoc.stats?.draws ?? 0,
      totalGames: userDoc.stats?.totalGames ?? 0,
    },
    streak: {
      currentPuzzle: userDoc.streak?.currentPuzzle ?? 0,
      bestPuzzle: userDoc.streak?.bestPuzzle ?? 0,
      puzzlesSolved: userDoc.streak?.puzzlesSolved ?? 0,
      currentWin: userDoc.streak?.currentWin ?? 0,
      bestWin: userDoc.streak?.bestWin ?? 0,
    },
  };
};

export const formatPublicUser = (userDoc) => {
  if (!userDoc) return null;
  const base = formatPublicProfile(userDoc);
  return {
    ...base,
    email: userDoc.email || '',
    streak: {
      ...base.streak,
      lastPlayedAt: userDoc.streak?.lastPlayedAt ?? null,
    },
  };
};
