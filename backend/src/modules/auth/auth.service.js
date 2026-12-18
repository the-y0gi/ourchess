import jwt from 'jsonwebtoken';
import {
  computeHeadlineElo,
  normalizeCategoryRatings,
} from '../../shared/constants/game.js';
import { OAuth2Client } from 'google-auth-library';
import { v4 as uuidv4 } from 'uuid';
import mongoose from 'mongoose';
import { ENV } from '../../shared/config/env.js';
import { connectDB, isDbConnected } from '../../shared/config/db.js';
import { User, formatPublicUser } from '../users/user.model.js';
import { invalidateUserHistoryCache } from '../game/gameHistory.service.js';

const TOKEN_ISSUER = 'ourchess-api';
const HANDLE_REGEX = /^[\p{L}\p{N}_\-. ]{2,24}$/u;
const GUEST_ID_REGEX = /^guest_[a-zA-Z0-9_-]{6,64}$/;

let googleOAuthClient = null;

const getGoogleClient = () => {
  if (!googleOAuthClient) {
    googleOAuthClient = new OAuth2Client();
  }
  return googleOAuthClient;
};

export const sanitizeHandle = (rawName, fallback = 'Player') => {
  if (typeof rawName !== 'string') return fallback;
  const normalized = rawName.replace(/\s+/g, ' ').trim().slice(0, 24);
  if (!normalized || normalized.toLowerCase() === 'player') return fallback;
  const stripped = normalized.replace(/[^\p{L}\p{N}_\-. ]/gu, '').trim();
  if (stripped.length < 2) return fallback;
  return stripped.slice(0, 24);
};

export const validateCustomHandle = (rawHandle) => {
  if (typeof rawHandle !== 'string') {
    return { error: 'Handle must be a string' };
  }
  const trimmed = rawHandle.replace(/\s+/g, ' ').trim();
  if (trimmed.length < 2 || trimmed.length > 24) {
    return { error: 'Handle must be between 2 and 24 characters' };
  }
  if (!HANDLE_REGEX.test(trimmed)) {
    return {
      error: 'Handle can only contain letters, numbers, spaces, dots, hyphens, and underscores',
    };
  }
  return { handle: trimmed };
};

export const signAuthToken = (userPayload) => {
  const isGuest = Boolean(userPayload?.isGuest);
  const ratings = normalizeCategoryRatings(userPayload?.ratings);
  const headlineElo =
    typeof userPayload?.eloRating === 'number' && !isGuest
      ? userPayload.eloRating
      : computeHeadlineElo(ratings);
  return jwt.sign(
    {
      sub: String(userPayload.id),
      username: sanitizeHandle(userPayload.username, 'Player'),
      avatar: typeof userPayload.avatar === 'string' ? userPayload.avatar : '',
      isGuest,
      eloRating: headlineElo,
      ratings: {
        bullet: ratings.bullet.elo,
        blitz: ratings.blitz.elo,
        rapid: ratings.rapid.elo,
      },
    },
    ENV.JWT_SECRET,
    {
      expiresIn: isGuest ? '7d' : '30d',
      issuer: TOKEN_ISSUER,
    }
  );
};

export const verifyAuthToken = (token) => {
  if (typeof token !== 'string' || !token.trim() || token.length > 4096) {
    return null;
  }

  try {
    const decoded = jwt.verify(token.trim(), ENV.JWT_SECRET, {
      issuer: TOKEN_ISSUER,
    });
    if (!decoded || typeof decoded !== 'object' || !decoded.sub) {
      return null;
    }

    const isGuest = Boolean(decoded.isGuest);
    const id = String(decoded.sub);
    if (!isGuest && !mongoose.isValidObjectId(id)) {
      return null;
    }
    if (isGuest && !GUEST_ID_REGEX.test(id)) {
      return null;
    }

    const ratings = normalizeCategoryRatings(decoded.ratings);
    return {
      id,
      username: sanitizeHandle(String(decoded.username || ''), 'Player'),
      avatar: typeof decoded.avatar === 'string' ? decoded.avatar : '',
      isGuest,
      eloRating:
        typeof decoded.eloRating === 'number' && Number.isFinite(decoded.eloRating)
          ? decoded.eloRating
          : computeHeadlineElo(ratings),
      ratings,
    };
  } catch {
    return null;
  }
};

export const verifyGoogleIdToken = async (idToken) => {
  if (!ENV.GOOGLE_CLIENT_ID) {
    const err = new Error('Google OAuth is not configured on backend (missing GOOGLE_CLIENT_ID)');
    err.statusCode = 503;
    throw err;
  }
  if (typeof idToken !== 'string' || !idToken.trim()) {
    const err = new Error('Missing Google ID token');
    err.statusCode = 400;
    throw err;
  }

  const client = getGoogleClient();
  const ticket = await client.verifyIdToken({
    idToken: idToken.trim(),
    audience: ENV.GOOGLE_CLIENT_ID,
  });
  const payload = ticket.getPayload();

  if (!payload?.sub || !payload?.email || payload.email_verified !== true) {
    const err = new Error('Google account email could not be verified');
    err.statusCode = 401;
    throw err;
  }

  return {
    googleId: payload.sub,
    email: payload.email.toLowerCase(),
    name: payload.name || payload.given_name || payload.email.split('@')[0],
    avatar: payload.picture || '',
  };
};

export const authenticateWithGoogle = async (idToken) => {
  const googleProfile = await verifyGoogleIdToken(idToken);

  if (!isDbConnected()) {
    await connectDB();
  }
  if (!isDbConnected()) {
    const err = new Error('Database connection unavailable — cannot complete login');
    err.statusCode = 503;
    throw err;
  }

  let userDoc = await User.findOne({
    $or: [{ googleId: googleProfile.googleId }, { email: googleProfile.email }],
  });

  if (userDoc) {
    userDoc.googleId = googleProfile.googleId;
    userDoc.email = googleProfile.email;
    userDoc.displayName = googleProfile.name;
    if (googleProfile.avatar) {
      userDoc.avatar = googleProfile.avatar;
    }
    const normalizedRatings = normalizeCategoryRatings(userDoc.ratings);
    userDoc.ratings = normalizedRatings;
    userDoc.eloRating = computeHeadlineElo(normalizedRatings);
    userDoc.isGuest = false;
    userDoc.lastLoginAt = new Date();
    await userDoc.save();
  } else {
    const initialHandle = sanitizeHandle(
      googleProfile.name,
      `Player_${Math.floor(Math.random() * 900 + 100)}`
    );
    const defaultRatings = normalizeCategoryRatings(null);
    userDoc = await User.create({
      username: initialHandle,
      displayName: googleProfile.name,
      email: googleProfile.email,
      avatar: googleProfile.avatar,
      googleId: googleProfile.googleId,
      isGuest: false,
      eloRating: computeHeadlineElo(defaultRatings),
      ratings: defaultRatings,
      lastLoginAt: new Date(),
    });
  }

  const user = formatPublicUser(userDoc);
  const token = signAuthToken(user);
  return { token, user };
};

export const resolveOwnedGuestPreferredId = (authHeader, preferredId) => {
  if (typeof preferredId !== 'string' || !GUEST_ID_REGEX.test(preferredId)) {
    return null;
  }
  if (typeof authHeader !== 'string') return null;
  const match = /^Bearer\s+(.+)$/i.exec(authHeader.trim());
  if (!match) return null;
  const verified = verifyAuthToken(match[1].trim());
  if (verified?.isGuest && verified.id === preferredId) {
    return preferredId;
  }
  return null;
};

export const issueGuestSession = ({ preferredId, allowPreferredId = false, username } = {}) => {
  const safeId =
    allowPreferredId &&
    typeof preferredId === 'string' &&
    GUEST_ID_REGEX.test(preferredId)
      ? preferredId
      : `guest_${uuidv4().replace(/-/g, '').slice(0, 16)}`;

  const fallbackName = `Player_${Math.floor(Math.random() * 900 + 100)}`;
  const safeUsername = sanitizeHandle(username, fallbackName);

  const guestRatings = normalizeCategoryRatings(null);
  const user = {
    id: safeId,
    username: safeUsername,
    displayName: safeUsername,
    email: '',
    avatar: '',
    isGuest: true,
    eloRating: computeHeadlineElo(guestRatings),
    ratings: guestRatings,
    stats: { wins: 0, losses: 0, draws: 0, totalGames: 0 },
    streak: {
      currentPuzzle: 0,
      bestPuzzle: 0,
      currentWin: 0,
      bestWin: 0,
      lastPlayedAt: null,
    },
  };

  return {
    token: signAuthToken(user),
    user,
  };
};

export const getAuthenticatedProfile = async (tokenUser) => {
  if (!tokenUser) return null;

  if (tokenUser.isGuest) {
    return {
      user: {
        ...tokenUser,
        displayName: tokenUser.username,
        email: '',
        stats: { wins: 0, losses: 0, draws: 0, totalGames: 0 },
        streak: {
          currentPuzzle: 0,
          bestPuzzle: 0,
          currentWin: 0,
          bestWin: 0,
          lastPlayedAt: null,
        },
      },
      token: null,
    };
  }

  if (!isDbConnected()) {
    await connectDB();
  }
  if (!isDbConnected()) {
    const err = new Error('Database connection unavailable');
    err.statusCode = 503;
    throw err;
  }

  const userDoc = await User.findById(tokenUser.id).select('-__v');
  if (!userDoc) return null;

  const user = formatPublicUser(userDoc);
  const token = signAuthToken(user);
  return { user, token };
};

export const updateRegisteredUserHandle = async (userId, rawHandle) => {
  const validation = validateCustomHandle(rawHandle);
  if (validation.error) {
    const err = new Error(validation.error);
    err.statusCode = 400;
    throw err;
  }

  if (!isDbConnected()) {
    await connectDB();
  }
  if (!isDbConnected()) {
    const err = new Error('Database connection unavailable');
    err.statusCode = 503;
    throw err;
  }

  const updated = await User.findOneAndUpdate(
    { _id: userId, isGuest: false },
    { username: validation.handle },
    { returnDocument: 'after' }
  ).select('-__v');

  if (!updated) {
    const err = new Error('Registered account not found');
    err.statusCode = 404;
    throw err;
  }

  const user = formatPublicUser(updated);
  invalidateUserHistoryCache(user.id);
  const token = signAuthToken(user);
  return { token, user };
};

const PUZZLE_ID_REGEX = /^[a-zA-Z0-9_-]{1,64}$/;
const VALID_PUZZLE_OUTCOMES = new Set(['solved_clean', 'solved_assisted', 'failed']);

export const recordRegisteredUserPuzzleOutcome = async (
  userId,
  { puzzleId, outcome } = {}
) => {
  const cleanPuzzleId = typeof puzzleId === 'string' ? puzzleId.trim() : '';
  if (!PUZZLE_ID_REGEX.test(cleanPuzzleId)) {
    const err = new Error('Invalid puzzle identifier');
    err.statusCode = 400;
    throw err;
  }

  if (typeof outcome !== 'string' || !VALID_PUZZLE_OUTCOMES.has(outcome)) {
    const err = new Error('Invalid puzzle outcome');
    err.statusCode = 400;
    throw err;
  }

  if (!isDbConnected()) {
    await connectDB();
  }
  if (!isDbConnected()) {
    const err = new Error('Database connection unavailable');
    err.statusCode = 503;
    throw err;
  }

  const userDoc = await User.findOne({ _id: userId, isGuest: false }).select('-__v');
  if (!userDoc) {
    const err = new Error('Registered account not found');
    err.statusCode = 404;
    throw err;
  }

  userDoc.streak = userDoc.streak || {};
  const currentPuzzle = userDoc.streak.currentPuzzle ?? 0;
  const bestPuzzle = userDoc.streak.bestPuzzle ?? 0;
  const puzzlesSolved = userDoc.streak.puzzlesSolved ?? 0;
  const lastPuzzleId = userDoc.streak.lastPuzzleId || '';

  if (outcome === 'failed') {
    // Only reset active streak; do not write lastPuzzleId so finishing this puzzle still records as solved
    userDoc.streak.currentPuzzle = 0;
    userDoc.streak.lastPlayedAt = new Date();
    userDoc.markModified('streak');
    await userDoc.save();
    invalidateUserHistoryCache(userDoc._id);
    return { user: formatPublicUser(userDoc), duplicate: false };
  }

  if (outcome === 'solved_assisted') {
    if (lastPuzzleId !== cleanPuzzleId) {
      userDoc.streak.puzzlesSolved = puzzlesSolved + 1;
      userDoc.streak.lastPuzzleId = cleanPuzzleId;
      userDoc.streak.lastPlayedAt = new Date();
      userDoc.markModified('streak');
      await userDoc.save();
      invalidateUserHistoryCache(userDoc._id);
    }
    return { user: formatPublicUser(userDoc), duplicate: lastPuzzleId === cleanPuzzleId };
  }

  // solved_clean: guard against replaying/farming the exact same puzzle back-to-back
  if (lastPuzzleId === cleanPuzzleId) {
    return { user: formatPublicUser(userDoc), duplicate: true };
  }

  const nextCurrent = currentPuzzle + 1;
  userDoc.streak.currentPuzzle = nextCurrent;
  userDoc.streak.bestPuzzle = Math.max(bestPuzzle, nextCurrent);
  userDoc.streak.puzzlesSolved = puzzlesSolved + 1;
  userDoc.streak.lastPuzzleId = cleanPuzzleId;
  userDoc.streak.lastPlayedAt = new Date();
  userDoc.markModified('streak');
  await userDoc.save();
  invalidateUserHistoryCache(userDoc._id);

  return { user: formatPublicUser(userDoc), duplicate: false };
};

export const resolveSocketAuthUser = async (token) => {
  const verified = verifyAuthToken(token);
  if (!verified) return null;
  if (!verified.isGuest && verified.id && isDbConnected()) {
    try {
      const userDoc = await User.findById(verified.id)
        .select('username avatar ratings eloRating isGuest')
        .lean();
      if (userDoc && !userDoc.isGuest) {
        const ratings = normalizeCategoryRatings(userDoc.ratings);
        return {
          ...verified,
          username: sanitizeHandle(userDoc.username, verified.username || 'Player'),
          avatar: typeof userDoc.avatar === 'string' ? userDoc.avatar : verified.avatar,
          ratings,
          eloRating: computeHeadlineElo(ratings),
        };
      }
    } catch {
      // Fallback to verified JWT claims if lookup temporarily fails
    }
  }
  return verified;
};

export const buildSocketParticipant = (socket) => {
  const verified = socket?.data?.user;
  if (!verified?.id) return null;
  const ratings = normalizeCategoryRatings(verified.ratings);
  return {
    id: verified.id,
    username: verified.username,
    avatar: verified.avatar || '',
    eloRating:
      typeof verified.eloRating === 'number'
        ? verified.eloRating
        : computeHeadlineElo(ratings),
    ratings,
    isGuest: Boolean(verified.isGuest),
    socketId: socket.id,
  };
};
