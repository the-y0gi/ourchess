import mongoose from 'mongoose';
import { Game } from './game.model.js';
import { User, formatPublicUser } from '../users/user.model.js';
import { connectDB, isDbConnected } from '../../shared/config/db.js';
import { SOCKET_EVENTS } from '../../shared/constants/events.js';
import { RoomService } from '../rooms/room.service.js';
import { PresenceService } from '../friends/presence.service.js';
import {
  GAME_STATUS,
  RATING_CATEGORIES,
  RATING_FLOOR,
  computeHeadlineElo,
  getCategoryForTimeControl,
  getDefaultRatingForCategory,
  getKFactorForGames,
  normalizeCategoryRatings,
  normalizeRatingCategory,
} from '../../shared/constants/game.js';

const HISTORY_CACHE_TTL_MS = 60 * 1000;
const REPLAY_CACHE_TTL_MS = 120 * 1000;
const MAX_HISTORY_CACHE_ENTRIES = 500;
const MAX_REPLAY_CACHE_ENTRIES = 300;
const MIN_RATED_PLIES = 2;

const CATEGORY_TIME_CONTROL_IDS = Object.freeze({
  bullet: ['bullet_1'],
  blitz: ['blitz_3', 'blitz_5'],
  rapid: ['rapid_10', 'rapid_15'],
});

// Per-user read-through RAM cache for <5ms repeat reads (invalidated immediately on write)
const historyCache = new Map();
const replayCache = new Map();

const setBoundedCache = (cache, key, value, ttlMs, maxEntries) => {
  if (cache.has(key)) {
    cache.delete(key);
  } else if (cache.size >= maxEntries) {
    const oldestKey = cache.keys().next().value;
    if (oldestKey !== undefined) cache.delete(oldestKey);
  }
  cache.set(key, {
    value,
    expiresAt: Date.now() + ttlMs,
  });
};

const getBoundedCache = (cache, key) => {
  const entry = cache.get(key);
  if (!entry) return null;
  if (Date.now() > entry.expiresAt) {
    cache.delete(key);
    return null;
  }
  // Refresh insertion order for lightweight LRU behavior
  cache.delete(key);
  cache.set(key, entry);
  return entry.value;
};

export const invalidateUserHistoryCache = (userId) => {
  if (!userId) return;
  const prefix = `${String(userId)}:`;
  for (const key of historyCache.keys()) {
    if (key.startsWith(prefix)) {
      historyCache.delete(key);
    }
  }
};

export const isRegisteredPlayer = (player) =>
  Boolean(
    player &&
      !player.isGuest &&
      !player.isBot &&
      typeof player.id === 'string' &&
      mongoose.isValidObjectId(player.id)
  );

export const serializeCompactMoves = (moves = [], fallbackTimestamp = new Date()) =>
  (Array.isArray(moves) ? moves : []).map((m) => ({
    from: m.from,
    to: m.to,
    san: m.san,
    piece: m.piece || '',
    color: m.color,
    captured: m.captured || null,
    fen: m.fen || '',
    timestamp: m.timestamp || fallbackTimestamp,
  }));

export const calculateCategoryEloDeltas = ({
  whiteElo = 500,
  blackElo = 500,
  whiteGamesPlayed = 0,
  blackGamesPlayed = 0,
  winner = 'draw',
}) => {
  const expectedWhite = 1 / (1 + 10 ** ((blackElo - whiteElo) / 400));
  const expectedBlack = 1 - expectedWhite;
  const actualWhite = winner === 'w' ? 1 : winner === 'b' ? 0 : 0.5;
  const actualBlack = 1 - actualWhite;
  const kWhite = getKFactorForGames(whiteGamesPlayed);
  const kBlack = getKFactorForGames(blackGamesPlayed);
  return {
    whiteDelta: Math.round(kWhite * (actualWhite - expectedWhite)),
    blackDelta: Math.round(kBlack * (actualBlack - expectedBlack)),
    kWhite,
    kBlack,
  };
};

export const evaluateMatchRatingEligibility = ({
  matchType = 'quick',
  whiteSeat = null,
  blackSeat = null,
  moveCount = 0,
}) => {
  const normalizedMatchType = matchType === 'quick' ? 'quick' : 'private';
  const whiteIsHumanGuest = Boolean(whiteSeat && whiteSeat.isGuest && !whiteSeat.isBot);
  const blackIsHumanGuest = Boolean(blackSeat && blackSeat.isGuest && !blackSeat.isBot);
  const isPrivateVsGuest =
    normalizedMatchType === 'private' && (whiteIsHumanGuest || blackIsHumanGuest);

  if (moveCount < MIN_RATED_PLIES) {
    return { isRated: false, casualReason: 'Too Short', matchType: normalizedMatchType };
  }
  if (isPrivateVsGuest) {
    return { isRated: false, casualReason: 'vs Guest', matchType: normalizedMatchType };
  }
  return { isRated: true, casualReason: '', matchType: normalizedMatchType };
};

const normalizeWinnerKey = (gameOverInfo) => {
  if (gameOverInfo?.winner === 'w') return 'w';
  if (gameOverInfo?.winner === 'b') return 'b';
  return 'draw';
};

const applyMatchOutcomeToUserDoc = (userDoc, { category, outcome, eloDelta, endedAt }) => {
  const safeCat = normalizeRatingCategory(category, 'blitz');
  const ratings = normalizeCategoryRatings(userDoc.ratings);
  const catBucket = ratings[safeCat];

  const currentElo = catBucket.elo;
  const nextElo = Math.max(RATING_FLOOR, currentElo + eloDelta);
  catBucket.elo = nextElo;
  catBucket.peakElo = Math.max(catBucket.peakElo, nextElo);
  catBucket.gamesPlayed += 1;

  userDoc.stats = userDoc.stats || {};
  userDoc.stats.totalGames = (userDoc.stats.totalGames ?? 0) + 1;

  userDoc.streak = userDoc.streak || {};
  const prevWinStreak = userDoc.streak.currentWin ?? 0;
  const prevBestWin = userDoc.streak.bestWin ?? 0;

  if (outcome === 'win') {
    catBucket.wins += 1;
    userDoc.stats.wins = (userDoc.stats.wins ?? 0) + 1;
    const nextWin = prevWinStreak + 1;
    userDoc.streak.currentWin = nextWin;
    userDoc.streak.bestWin = Math.max(prevBestWin, nextWin);
  } else if (outcome === 'loss') {
    catBucket.losses += 1;
    userDoc.stats.losses = (userDoc.stats.losses ?? 0) + 1;
    userDoc.streak.currentWin = 0;
  } else {
    catBucket.draws += 1;
    userDoc.stats.draws = (userDoc.stats.draws ?? 0) + 1;
  }

  userDoc.ratings = ratings;
  userDoc.eloRating = computeHeadlineElo(ratings);
  if (typeof userDoc.markModified === 'function') {
    userDoc.markModified('ratings');
  }
  userDoc.streak.lastPlayedAt = endedAt;
  return { eloBefore: currentElo, eloAfter: nextElo, eloDelta: nextElo - currentElo };
};

export const buildPlayerSnapshot = (playerSeat, { eloBefore, eloAfter, eloDelta }) => ({
  userId: isRegisteredPlayer(playerSeat) ? new mongoose.Types.ObjectId(playerSeat.id) : null,
  participantKey: playerSeat?.id ? String(playerSeat.id) : '',
  username: playerSeat?.username || 'Player',
  avatar: typeof playerSeat?.avatar === 'string' ? playerSeat.avatar : '',
  eloRating: eloBefore,
  eloAfter,
  eloDelta,
  isGuest: Boolean(playerSeat?.isGuest),
  isBot: Boolean(playerSeat?.isBot),
});

const parseCursor = (rawCursor) => {
  if (typeof rawCursor !== 'string' || !rawCursor.includes('_')) return null;
  const [tsRaw, idRaw] = rawCursor.split('_');
  const ts = Number(tsRaw);
  if (!Number.isFinite(ts) || !mongoose.isValidObjectId(idRaw)) return null;
  return {
    createdAt: new Date(ts),
    id: new mongoose.Types.ObjectId(idRaw),
  };
};

const formatSummaryFromUser = (userDoc) => {
  const ratings = normalizeCategoryRatings(userDoc?.ratings);
  return {
    eloRating: computeHeadlineElo(ratings),
    ratings,
    stats: {
      wins: userDoc?.stats?.wins ?? 0,
      losses: userDoc?.stats?.losses ?? 0,
      draws: userDoc?.stats?.draws ?? 0,
      totalGames: userDoc?.stats?.totalGames ?? 0,
    },
    streak: {
      currentWin: userDoc?.streak?.currentWin ?? 0,
      bestWin: userDoc?.streak?.bestWin ?? 0,
      currentPuzzle: userDoc?.streak?.currentPuzzle ?? 0,
      bestPuzzle: userDoc?.streak?.bestPuzzle ?? 0,
      puzzlesSolved: userDoc?.streak?.puzzlesSolved ?? 0,
      lastPlayedAt: userDoc?.streak?.lastPlayedAt ?? null,
    },
  };
};

const mapGameRowForUser = (gameDoc, userIdStr) => {
  const isWhite = String(gameDoc.whitePlayer?.userId || '') === userIdStr;
  const perspective = isWhite ? 'w' : 'b';
  const mySide = isWhite ? gameDoc.whitePlayer : gameDoc.blackPlayer;
  const oppSide = isWhite ? gameDoc.blackPlayer : gameDoc.whitePlayer;
  const category = normalizeRatingCategory(
    gameDoc.category,
    getCategoryForTimeControl(gameDoc.timeControl)
  );
  const defaultElo = getDefaultRatingForCategory(category);

  const userOutcome =
    gameDoc.winner === 'draw' ? 'draw' : gameDoc.winner === perspective ? 'win' : 'loss';

  return {
    matchId: gameDoc.matchId,
    roomId: gameDoc.roomId,
    perspective,
    userOutcome,
    status: gameDoc.status,
    reason: gameDoc.reason || '',
    isRated: Boolean(gameDoc.isRated),
    category,
    matchType: gameDoc.matchType === 'private' ? 'private' : 'quick',
    casualReason: gameDoc.casualReason || '',
    moveCount: gameDoc.moveCount ?? 0,
    durationSeconds: gameDoc.durationSeconds ?? 0,
    eloAfter: mySide?.eloAfter ?? mySide?.eloRating ?? defaultElo,
    eloDelta: mySide?.eloDelta ?? 0,
    timeControl: {
      id: gameDoc.timeControl?.id || 'rapid_10',
      label: gameDoc.timeControl?.label || '10 min',
      timeInSeconds: gameDoc.timeControl?.timeInSeconds ?? 600,
      increment: gameDoc.timeControl?.increment ?? 0,
      category,
    },
    opponent: {
      userId: oppSide?.userId ? String(oppSide.userId) : null,
      username: oppSide?.username || 'Opponent',
      avatar: oppSide?.avatar || '',
      eloRating: oppSide?.eloRating ?? defaultElo,
      isGuest: Boolean(oppSide?.isGuest),
      isBot: Boolean(oppSide?.isBot),
      canFriend: Boolean(oppSide?.userId && !oppSide?.isGuest && !oppSide?.isBot),
    },
    hasAnalysis: Boolean(gameDoc.hasAnalysis),
    createdAt: gameDoc.createdAt,
    endedAt: gameDoc.endedAt || gameDoc.createdAt,
  };
};

export const GameHistoryService = {
  /**
   * Atomically persists finished match + stats/win-streak/ELO updates for registered players.
   * Synchronously claims room.resultPersisted so duplicate calls are no-ops, while running DB writes async.
   */
  recordFinishedGame: async (io, room, gameOverInfo) => {
    if (!room || room.resultPersisted) return null;
    room.resultPersisted = true;

    const whiteSeat = room.white;
    const blackSeat = room.black;
    const whiteRegistered = isRegisteredPlayer(whiteSeat);
    const blackRegistered = isRegisteredPlayer(blackSeat);

    if (!whiteRegistered && !blackRegistered) {
      return null;
    }

    if (!isDbConnected()) {
      const ok = await connectDB();
      if (!ok) return null;
    }

    const endedAt = new Date();
    const winner = normalizeWinnerKey(gameOverInfo);
    const moveCount = Array.isArray(room.moves) ? room.moves.length : 0;
    if (moveCount === 0 && !room.resumedFromPaused) {
      RoomService.releaseResumedMatch(room.matchId);
      return null;
    }

    const category = normalizeRatingCategory(
      room.category,
      getCategoryForTimeControl(room.timeControl)
    );
    const { isRated, casualReason, matchType } = evaluateMatchRatingEligibility({
      matchType: room.matchType,
      whiteSeat,
      blackSeat,
      moveCount,
    });
    const defaultCategoryElo = getDefaultRatingForCategory(category);

    const [whiteUserDoc, blackUserDoc] = await Promise.all([
      whiteRegistered ? User.findOne({ _id: whiteSeat.id, isGuest: false }) : Promise.resolve(null),
      blackRegistered ? User.findOne({ _id: blackSeat.id, isGuest: false }) : Promise.resolve(null),
    ]);

    const whiteRatings = whiteUserDoc ? normalizeCategoryRatings(whiteUserDoc.ratings) : null;
    const blackRatings = blackUserDoc ? normalizeCategoryRatings(blackUserDoc.ratings) : null;

    const whiteStartElo = whiteRatings
      ? whiteRatings[category].elo
      : typeof whiteSeat?.eloRating === 'number'
        ? whiteSeat.eloRating
        : defaultCategoryElo;
    const blackStartElo = blackRatings
      ? blackRatings[category].elo
      : typeof blackSeat?.eloRating === 'number'
        ? blackSeat.eloRating
        : defaultCategoryElo;

    const whiteGamesPlayed = whiteRatings ? whiteRatings[category].gamesPlayed : 0;
    const blackGamesPlayed = blackRatings ? blackRatings[category].gamesPlayed : 0;

    const { whiteDelta, blackDelta } = isRated
      ? calculateCategoryEloDeltas({
          whiteElo: whiteStartElo,
          blackElo: blackStartElo,
          whiteGamesPlayed,
          blackGamesPlayed,
          winner,
        })
      : { whiteDelta: 0, blackDelta: 0 };

    let whiteMetrics = { eloBefore: whiteStartElo, eloAfter: whiteStartElo, eloDelta: 0 };
    let blackMetrics = { eloBefore: blackStartElo, eloAfter: blackStartElo, eloDelta: 0 };

    const updatePromises = [];
    const updatedUsersToEmit = [];

    if (whiteUserDoc) {
      if (isRated) {
        const outcome = winner === 'w' ? 'win' : winner === 'b' ? 'loss' : 'draw';
        whiteMetrics = applyMatchOutcomeToUserDoc(whiteUserDoc, {
          category,
          outcome,
          eloDelta: whiteDelta,
          endedAt,
        });
        whiteSeat.eloRating = whiteMetrics.eloAfter;
        whiteSeat.ratings = normalizeCategoryRatings(whiteUserDoc.ratings);
        updatePromises.push(whiteUserDoc.save());
        updatedUsersToEmit.push({ seat: whiteSeat, doc: whiteUserDoc });
      }
    }

    if (blackUserDoc && String(blackUserDoc._id) !== String(whiteUserDoc?._id || '')) {
      if (isRated) {
        const outcome = winner === 'b' ? 'win' : winner === 'w' ? 'loss' : 'draw';
        blackMetrics = applyMatchOutcomeToUserDoc(blackUserDoc, {
          category,
          outcome,
          eloDelta: blackDelta,
          endedAt,
        });
        blackSeat.eloRating = blackMetrics.eloAfter;
        blackSeat.ratings = normalizeCategoryRatings(blackUserDoc.ratings);
        updatePromises.push(blackUserDoc.save());
        updatedUsersToEmit.push({ seat: blackSeat, doc: blackUserDoc });
      }
    }

    const participantIds = [];
    if (whiteUserDoc) participantIds.push(whiteUserDoc._id);
    if (blackUserDoc && String(blackUserDoc._id) !== String(whiteUserDoc?._id || '')) {
      participantIds.push(blackUserDoc._id);
    }

    if (participantIds.length === 0) {
      return null;
    }

    const elapsedSinceStart = room.startedAt
      ? Math.max(0, Math.round((endedAt.getTime() - new Date(room.startedAt).getTime()) / 1000))
      : 0;
    const durationSeconds = Math.max(0, Number(room.durationBeforePause) || 0) + elapsedSinceStart;

    const compactMoves = serializeCompactMoves(room.moves, endedAt);

    const gamePayload = {
      matchId: room.matchId || `${room.id}_${endedAt.getTime()}`,
      roomId: room.id,
      participantIds,
      whitePlayer: buildPlayerSnapshot(whiteSeat, whiteMetrics),
      blackPlayer: buildPlayerSnapshot(blackSeat, blackMetrics),
      timeControl: {
        id: room.timeControl?.id || 'rapid_10',
        label: room.timeControl?.label || '10 min',
        timeInSeconds: room.timeControl?.timeInSeconds ?? 600,
        increment: room.timeControl?.increment ?? 0,
        category,
      },
      category,
      matchType,
      casualReason,
      status: gameOverInfo?.status || room.status || 'DRAW',
      winner,
      reason: gameOverInfo?.reason || '',
      isRated,
      moveCount,
      durationSeconds,
      endedAt,
      pgn: room.chess?.pgn ? room.chess.pgn() : '',
      fen: room.chess?.fen ? room.chess.fen() : '',
      pauseState: null,
      moves: compactMoves,
    };

    try {
      const saveGamePromise = (async () => {
        const existing = await Game.findOne({ matchId: gamePayload.matchId })
          .select('_id status')
          .lean();
        if (existing && existing.status !== GAME_STATUS.PAUSED) {
          return existing;
        }
        return Game.findOneAndUpdate(
          { matchId: gamePayload.matchId },
          { $set: gamePayload },
          { upsert: true, new: true }
        );
      })();

      await Promise.all([saveGamePromise, ...updatePromises]);

      RoomService.releaseResumedMatch(gamePayload.matchId);
      for (const pid of participantIds) {
        invalidateUserHistoryCache(pid);
        if (room.resumedFromPaused) {
          PresenceService.emitToUser(io, String(pid), SOCKET_EVENTS.PAUSED_GAMES_UPDATED, {});
        }
      }

      if (io) {
        for (const { seat, doc } of updatedUsersToEmit) {
          if (seat?.socketId) {
            // Update active socket participant snapshot so Match #2 reads latest ELO without reconnect
            const liveSocket = io.sockets?.sockets?.get(seat.socketId);
            if (liveSocket?.data?.user) {
              const latestRatings = normalizeCategoryRatings(doc.ratings);
              liveSocket.data.user.ratings = latestRatings;
              liveSocket.data.user.eloRating = computeHeadlineElo(latestRatings);
              if (doc.username) {
                liveSocket.data.user.username = doc.username;
              }
            }
            if (seat.connected !== false) {
              io.to(seat.socketId).emit(SOCKET_EVENTS.USER_STATS_UPDATED, {
                user: formatPublicUser(doc),
              });
            }
          }
        }
      }

      return { matchId: gamePayload.matchId };
    } catch (error) {
      console.error('[GameHistoryService] Failed to persist match result:', error.message);
      return null;
    }
  },

  /**
   * Ultra-fast indexed match history + optional user stats summary (<50ms cold, <5ms warm RAM cache).
   */
  getUserMatchHistory: async (
    userId,
    { result = 'all', category = 'all', cursor = '', limit = 15, includeSummary = true } = {}
  ) => {
    if (!mongoose.isValidObjectId(userId)) {
      const err = new Error('Invalid user ID');
      err.statusCode = 400;
      throw err;
    }

    const normalizedResult =
      result === 'win' || result === 'loss' || result === 'draw' ? result : 'all';
    const normalizedCategory =
      typeof category === 'string' && RATING_CATEGORIES.includes(category.trim().toLowerCase())
        ? category.trim().toLowerCase()
        : 'all';
    const clampedLimit = Math.max(1, Math.min(30, Number(limit) || 15));
    const uidStr = String(userId);
    const cacheKey = `${uidStr}:${normalizedResult}:${normalizedCategory}:${cursor || 'first'}:${clampedLimit}:${
      includeSummary ? '1' : '0'
    }`;

    const cached = getBoundedCache(historyCache, cacheKey);
    if (cached) {
      return cached;
    }

    if (!isDbConnected()) {
      const connected = await connectDB();
      if (!connected) {
        const err = new Error('Database connection unavailable');
        err.statusCode = 503;
        throw err;
      }
    }

    const userObjectId = new mongoose.Types.ObjectId(uidStr);
    const andClauses = [
      { participantIds: userObjectId },
      { status: { $ne: GAME_STATUS.PAUSED } },
    ];

    if (normalizedResult === 'win') {
      andClauses.push({
        $or: [
          { 'whitePlayer.userId': userObjectId, winner: 'w' },
          { 'blackPlayer.userId': userObjectId, winner: 'b' },
        ],
      });
    } else if (normalizedResult === 'loss') {
      andClauses.push({
        $or: [
          { 'whitePlayer.userId': userObjectId, winner: 'b' },
          { 'blackPlayer.userId': userObjectId, winner: 'w' },
        ],
      });
    } else if (normalizedResult === 'draw') {
      andClauses.push({ winner: 'draw' });
    }

    if (normalizedCategory !== 'all') {
      andClauses.push({
        $or: [
          { category: normalizedCategory },
          {
            category: { $exists: false },
            'timeControl.id': { $in: CATEGORY_TIME_CONTROL_IDS[normalizedCategory] },
          },
        ],
      });
    }

    const parsedCursor = parseCursor(cursor);
    if (parsedCursor) {
      andClauses.push({
        $or: [
          { createdAt: { $lt: parsedCursor.createdAt } },
          { createdAt: parsedCursor.createdAt, _id: { $lt: parsedCursor.id } },
        ],
      });
    }

    const queryFilter = andClauses.length === 1 ? andClauses[0] : { $and: andClauses };

    const [docs, userDoc] = await Promise.all([
      Game.find(queryFilter)
        .select('-moves -pgn -fen -participantIds -analysis -pauseState')
        .sort({ createdAt: -1, _id: -1 })
        .limit(clampedLimit + 1)
        .lean(),
      includeSummary
        ? User.findById(userObjectId)
            .select('username displayName avatar eloRating ratings stats streak')
            .lean()
        : Promise.resolve(null),
    ]);

    const hasMore = docs.length > clampedLimit;
    const slicedDocs = hasMore ? docs.slice(0, clampedLimit) : docs;
    const lastDoc = slicedDocs[slicedDocs.length - 1];
    const nextCursor =
      hasMore && lastDoc
        ? `${new Date(lastDoc.createdAt).getTime()}_${String(lastDoc._id)}`
        : null;

    const payload = {
      games: slicedDocs.map((doc) => mapGameRowForUser(doc, uidStr)),
      nextCursor,
      hasMore,
      summary: includeSummary && userDoc ? formatSummaryFromUser(userDoc) : null,
    };

    setBoundedCache(historyCache, cacheKey, payload, HISTORY_CACHE_TTL_MS, MAX_HISTORY_CACHE_ENTRIES);
    return payload;
  },

  /**
   * Fetches full moves & PGN for a single finished match on demand (cached in RAM).
   */
  getMatchReplay: async (userId, matchId) => {
    if (!mongoose.isValidObjectId(userId) || typeof matchId !== 'string' || !matchId.trim()) {
      const err = new Error('Invalid match replay request');
      err.statusCode = 400;
      throw err;
    }

    const uidStr = String(userId);
    const cleanMatchId = matchId.trim();
    const cacheKey = `${uidStr}:${cleanMatchId}`;
    const cached = getBoundedCache(replayCache, cacheKey);
    if (cached) {
      return cached;
    }

    if (!isDbConnected()) {
      const connected = await connectDB();
      if (!connected) {
        const err = new Error('Database connection unavailable');
        err.statusCode = 503;
        throw err;
      }
    }

    const doc = await Game.findOne({
      matchId: cleanMatchId,
      participantIds: new mongoose.Types.ObjectId(uidStr),
      status: { $ne: GAME_STATUS.PAUSED },
    }).lean();

    if (!doc) {
      const err = new Error('Match not found in your history');
      err.statusCode = 404;
      throw err;
    }

    const baseRow = mapGameRowForUser(doc, uidStr);
    const detail = {
      ...baseRow,
      pgn: doc.pgn || '',
      fen: doc.fen || '',
      whitePlayer: {
        username: doc.whitePlayer?.username || 'White',
        eloRating: doc.whitePlayer?.eloRating ?? getDefaultRatingForCategory(baseRow.category),
        eloAfter:
          doc.whitePlayer?.eloAfter ??
          doc.whitePlayer?.eloRating ??
          getDefaultRatingForCategory(baseRow.category),
        eloDelta: doc.whitePlayer?.eloDelta ?? 0,
      },
      blackPlayer: {
        username: doc.blackPlayer?.username || 'Black',
        eloRating: doc.blackPlayer?.eloRating ?? getDefaultRatingForCategory(baseRow.category),
        eloAfter:
          doc.blackPlayer?.eloAfter ??
          doc.blackPlayer?.eloRating ??
          getDefaultRatingForCategory(baseRow.category),
        eloDelta: doc.blackPlayer?.eloDelta ?? 0,
      },
      moves: (doc.moves || []).map((m) => ({
        from: m.from,
        to: m.to,
        san: m.san,
        fen: m.fen || '',
      })),
      analysis: doc.analysis || null,
    };

    setBoundedCache(replayCache, cacheKey, detail, REPLAY_CACHE_TTL_MS, MAX_REPLAY_CACHE_ENTRIES);
    return detail;
  },

  /**
   * Validates and persists client-computed deep Stockfish post-game analysis report for instant reloads.
   */
  saveMatchAnalysis: async (userId, matchId, rawAnalysis) => {
    if (!mongoose.isValidObjectId(userId) || typeof matchId !== 'string' || !matchId.trim()) {
      const err = new Error('Invalid match analysis request');
      err.statusCode = 400;
      throw err;
    }
    if (
      !rawAnalysis ||
      typeof rawAnalysis !== 'object' ||
      !Array.isArray(rawAnalysis.moves) ||
      rawAnalysis.moves.length === 0 ||
      rawAnalysis.moves.length > 450 ||
      !rawAnalysis.white ||
      !rawAnalysis.black
    ) {
      const err = new Error('Invalid analysis report payload');
      err.statusCode = 400;
      throw err;
    }

    if (!isDbConnected()) {
      const connected = await connectDB();
      if (!connected) {
        const err = new Error('Database connection unavailable');
        err.statusCode = 503;
        throw err;
      }
    }

    const cleanMatchId = matchId.trim();
    const uidOid = new mongoose.Types.ObjectId(String(userId));
    const CLASSIFICATION_KEYS = [
      'brilliant',
      'great',
      'best',
      'excellent',
      'good',
      'book',
      'inaccuracy',
      'mistake',
      'miss',
      'blunder',
    ];
    const ALLOWED_CLASSIFICATIONS = new Set(CLASSIFICATION_KEYS);

    const sanitizePhaseStats = (side) => {
      const counts = {};
      for (const key of CLASSIFICATION_KEYS) {
        const rawVal = Number(side?.counts?.[key]);
        counts[key] = Number.isFinite(rawVal) && rawVal >= 0 ? Math.min(450, Math.round(rawVal)) : 0;
      }
      const clampPct = (v) => {
        if (v === null || v === undefined) return null;
        const n = Number(v);
        return Number.isFinite(n) ? Math.max(0, Math.min(100, Math.round(n * 10) / 10)) : null;
      };
      const elo = Number(side?.estimatedElo);
      return {
        overall: clampPct(side?.overall) ?? 0,
        opening: clampPct(side?.opening),
        middlegame: clampPct(side?.middlegame),
        endgame: clampPct(side?.endgame),
        estimatedElo: Number.isFinite(elo) ? Math.max(100, Math.min(3500, Math.round(elo))) : 800,
        counts,
      };
    };

    const VALID_AREAS = new Set(['opening', 'tactics', 'defense', 'endgame', 'calculation']);
    const VALID_SEVERITIES = new Set(['high', 'medium', 'positive']);
    const sanitizeImprovements = (items) =>
      Array.isArray(items)
        ? items.slice(0, 10).map((item) => ({
            area: VALID_AREAS.has(item?.area) ? item.area : 'tactics',
            severity: VALID_SEVERITIES.has(item?.severity) ? item.severity : 'medium',
            title: String(item?.title || '').slice(0, 96),
            detail: String(item?.detail || '').slice(0, 300),
            ...(typeof item?.targetPly === 'number' && Number.isFinite(item.targetPly)
              ? { targetPly: Math.max(0, Math.min(450, Math.round(item.targetPly))) }
              : {}),
          }))
        : [];

    const sanitizedMoves = rawAnalysis.moves.map((m, idx) => ({
      ply: typeof m.ply === 'number' && Number.isFinite(m.ply) ? Math.max(0, Math.min(450, Math.round(m.ply))) : idx,
      moveNumber:
        typeof m.moveNumber === 'number' && Number.isFinite(m.moveNumber)
          ? Math.max(1, Math.min(250, Math.round(m.moveNumber)))
          : Math.floor(idx / 2) + 1,
      color: m.color === 'b' ? 'b' : 'w',
      san: String(m.san || '').slice(0, 16),
      from: String(m.from || '').slice(0, 4),
      to: String(m.to || '').slice(0, 4),
      promotion: m.promotion ? String(m.promotion).slice(0, 2) : undefined,
      fenBefore: String(m.fenBefore || '').slice(0, 120),
      fenAfter: String(m.fenAfter || '').slice(0, 120),
      phase: m.phase === 'opening' || m.phase === 'endgame' ? m.phase : 'middlegame',
      openingName: m.openingName ? String(m.openingName).slice(0, 80) : undefined,
      evalBeforeCp: Number.isFinite(Number(m.evalBeforeCp)) ? Math.max(-100000, Math.min(100000, Math.round(Number(m.evalBeforeCp)))) : 0,
      evalAfterCp: Number.isFinite(Number(m.evalAfterCp)) ? Math.max(-100000, Math.min(100000, Math.round(Number(m.evalAfterCp)))) : 0,
      mateBefore: typeof m.mateBefore === 'number' && Number.isFinite(m.mateBefore) ? Math.round(m.mateBefore) : null,
      mateAfter: typeof m.mateAfter === 'number' && Number.isFinite(m.mateAfter) ? Math.round(m.mateAfter) : null,
      winPctBefore: Number.isFinite(Number(m.winPctBefore)) ? Math.max(0, Math.min(100, Number(m.winPctBefore))) : 50,
      winPctAfter: Number.isFinite(Number(m.winPctAfter)) ? Math.max(0, Math.min(100, Number(m.winPctAfter))) : 50,
      winLoss: Math.max(0, Math.min(100, Number(m.winLoss) || 0)),
      accuracyScore: Math.max(0, Math.min(100, Number(m.accuracyScore) || 0)),
      classification: ALLOWED_CLASSIFICATIONS.has(String(m.classification))
        ? String(m.classification)
        : 'good',
      bestMoveUci: String(m.bestMoveUci || '').slice(0, 8),
      bestMoveSan: String(m.bestMoveSan || '').slice(0, 16),
      secondBestGapWinPct: Math.max(0, Math.min(100, Number(m.secondBestGapWinPct) || 0)),
      topLines: Array.isArray(m.topLines)
        ? m.topLines.slice(0, 3).map((l) => ({
            multipv: Math.max(1, Math.min(5, Number(l.multipv) || 1)),
            depth: Math.max(1, Math.min(30, Number(l.depth) || 10)),
            cp: typeof l.cp === 'number' && Number.isFinite(l.cp) ? Math.round(l.cp) : null,
            mate: typeof l.mate === 'number' && Number.isFinite(l.mate) ? Math.round(l.mate) : null,
            pvUci: Array.isArray(l.pvUci) ? l.pvUci.slice(0, 6).map((x) => String(x).slice(0, 8)) : [],
            pvSan: Array.isArray(l.pvSan) ? l.pvSan.slice(0, 6).map((x) => String(x).slice(0, 16)) : [],
            firstMoveUci: String(l.firstMoveUci || '').slice(0, 8),
            firstMoveSan: String(l.firstMoveSan || '').slice(0, 16),
          }))
        : [],
      motifs: Array.isArray(m.motifs) ? m.motifs.slice(0, 6).map((x) => String(x).slice(0, 32)) : [],
      coachTitle: String(m.coachTitle || '').slice(0, 80),
      coachExplanation: String(m.coachExplanation || '').slice(0, 260),
    }));

    const sanitizedReport = {
      version: Number(rawAnalysis.version) || 1,
      depth: Math.max(6, Math.min(22, Number(rawAnalysis.depth) || 12)),
      openingName: String(rawAnalysis.openingName || 'Custom Opening').slice(0, 96),
      ecoCode: String(rawAnalysis.ecoCode || 'A00').slice(0, 8),
      analyzedAt: new Date().toISOString(),
      white: sanitizePhaseStats(rawAnalysis.white),
      black: sanitizePhaseStats(rawAnalysis.black),
      moves: sanitizedMoves,
      turningPoints: Array.isArray(rawAnalysis.turningPoints)
        ? rawAnalysis.turningPoints
            .slice(0, 6)
            .map(Number)
            .filter((n) => Number.isFinite(n) && n >= 0 && n <= 450)
        : [],
      improvements: {
        w: sanitizeImprovements(rawAnalysis.improvements?.w),
        b: sanitizeImprovements(rawAnalysis.improvements?.b),
      },
    };

    const updated = await Game.findOneAndUpdate(
      {
        matchId: cleanMatchId,
        participantIds: uidOid,
        status: { $ne: GAME_STATUS.PAUSED },
      },
      {
        $set: {
          analysis: sanitizedReport,
          hasAnalysis: true,
        },
      },
      { new: true }
    )
      .select('participantIds hasAnalysis')
      .lean();

    if (!updated) {
      const err = new Error('Completed match not found in your account');
      err.statusCode = 404;
      throw err;
    }

    for (const pid of updated.participantIds || []) {
      const pidStr = String(pid);
      invalidateUserHistoryCache(pidStr);
      replayCache.delete(`${pidStr}:${cleanMatchId}`);
    }

    return { matchId: cleanMatchId, hasAnalysis: true, analysis: sanitizedReport };
  },
};
