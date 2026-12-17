import mongoose from 'mongoose';
import { Game } from './game.model.js';
import { FriendService } from '../friends/friend.service.js';
import { PresenceService } from '../friends/presence.service.js';
import { notifyRoomPlayersPresence } from '../friends/friend.socket.js';
import { RoomService, notifyLiveRoomsWatchers } from '../rooms/room.service.js';
import { TimerService } from '../timer/timer.service.js';
import {
  buildPlayerSnapshot,
  evaluateMatchRatingEligibility,
  invalidateUserHistoryCache,
  isRegisteredPlayer,
  serializeCompactMoves,
} from './gameHistory.service.js';
import { connectDB, isDbConnected } from '../../shared/config/db.js';
import { SOCKET_EVENTS } from '../../shared/constants/events.js';
import {
  GAME_STATUS,
  getCategoryForTimeControl,
  getDefaultRatingForCategory,
  normalizeRatingCategory,
} from '../../shared/constants/game.js';

export const MAX_PAUSED_GAMES_PER_PLAYER = 5;

const ensureDbReady = async () => {
  if (!isDbConnected()) {
    const ok = await connectDB();
    if (!ok) {
      const err = new Error('Database connection unavailable');
      err.statusCode = 503;
      throw err;
    }
  }
};

export const GamePauseService = {
  /**
   * Authoritatively verifies whether an in-progress room can currently be paused.
   */
  assertCanPauseRoom: async (room) => {
    if (!room || room.status !== GAME_STATUS.IN_PROGRESS) {
      return { ok: false, error: 'Only an active match can be paused.' };
    }
    if (!isRegisteredPlayer(room.white) || !isRegisteredPlayer(room.black)) {
      return { ok: false, error: 'Only signed-in Google friends can pause a match.' };
    }
    if (String(room.white.id) === String(room.black.id)) {
      return { ok: false, error: 'Invalid match participants.' };
    }

    const areFriends = await FriendService.areAcceptedFriends(room.white.id, room.black.id);
    if (!areFriends) {
      return {
        ok: false,
        error: 'Become friends first — only accepted friends can pause and resume matches.',
      };
    }

    await ensureDbReady();
    const whiteOid = new mongoose.Types.ObjectId(room.white.id);
    const blackOid = new mongoose.Types.ObjectId(room.black.id);
    const [whitePausedCount, blackPausedCount] = await Promise.all([
      Game.countDocuments({
        participantIds: whiteOid,
        status: GAME_STATUS.PAUSED,
        matchId: { $ne: room.matchId },
      }),
      Game.countDocuments({
        participantIds: blackOid,
        status: GAME_STATUS.PAUSED,
        matchId: { $ne: room.matchId },
      }),
    ]);

    if (whitePausedCount >= MAX_PAUSED_GAMES_PER_PLAYER) {
      return {
        ok: false,
        error: `${room.white.username || 'White'} reached the limit of ${MAX_PAUSED_GAMES_PER_PLAYER} paused games. Resume or discard one first.`,
      };
    }
    if (blackPausedCount >= MAX_PAUSED_GAMES_PER_PLAYER) {
      return {
        ok: false,
        error: `${room.black.username || 'Black'} reached the limit of ${MAX_PAUSED_GAMES_PER_PLAYER} paused games. Resume or discard one first.`,
      };
    }

    return { ok: true };
  },

  /**
   * Freezes active match clocks, persists the PAUSED snapshot in MongoDB, and clears live watchers.
   */
  savePausedGame: async (io, room, pausedByUserId = null) => {
    const eligibility = await GamePauseService.assertCanPauseRoom(room);
    if (!eligibility.ok) {
      return { error: eligibility.error };
    }

    // Freeze clocks before reading exact snapshots
    TimerService.stopTimer(room);
    const now = new Date();
    room.status = GAME_STATUS.PAUSED;
    room.pauseOfferFrom = null;
    room.drawOfferFrom = null;
    room.lastPausedAt = now;

    const category = normalizeRatingCategory(
      room.category,
      getCategoryForTimeControl(room.timeControl)
    );
    const defaultElo = getDefaultRatingForCategory(category);
    const moveCount = Array.isArray(room.moves) ? room.moves.length : 0;

    // Rate eligibility at pause time keeps private/quick friend distinction intact (vs Guest = false)
    const { isRated, casualReason, matchType } = evaluateMatchRatingEligibility({
      matchType: room.matchType,
      whiteSeat: room.white,
      blackSeat: room.black,
      moveCount: Math.max(2, moveCount),
    });

    const elapsedNow = room.startedAt
      ? Math.max(0, Math.round((now.getTime() - new Date(room.startedAt).getTime()) / 1000))
      : 0;
    const durationSoFar = Math.max(0, Number(room.durationBeforePause) || 0) + elapsedNow;

    const whiteElo =
      typeof room.white.eloRating === 'number' ? room.white.eloRating : defaultElo;
    const blackElo =
      typeof room.black.eloRating === 'number' ? room.black.eloRating : defaultElo;

    const whiteOid = new mongoose.Types.ObjectId(room.white.id);
    const blackOid = new mongoose.Types.ObjectId(room.black.id);
    const pausedByOid =
      pausedByUserId && mongoose.isValidObjectId(String(pausedByUserId))
        ? new mongoose.Types.ObjectId(String(pausedByUserId))
        : null;

    const capturedPieces = {
      w: (room.capturedPieces?.w || []).map((c) => ({
        type: c.type,
        color: c.color,
        san: c.san || '',
      })),
      b: (room.capturedPieces?.b || []).map((c) => ({
        type: c.type,
        color: c.color,
        san: c.san || '',
      })),
    };

    const pausedPayload = {
      matchId: room.matchId,
      roomId: room.id,
      participantIds: [whiteOid, blackOid],
      whitePlayer: buildPlayerSnapshot(room.white, {
        eloBefore: whiteElo,
        eloAfter: whiteElo,
        eloDelta: 0,
      }),
      blackPlayer: buildPlayerSnapshot(room.black, {
        eloBefore: blackElo,
        eloAfter: blackElo,
        eloDelta: 0,
      }),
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
      status: GAME_STATUS.PAUSED,
      winner: null,
      reason: 'Paused mutually by agreement',
      isRated,
      moveCount,
      durationSeconds: durationSoFar,
      endedAt: now,
      pgn: room.chess?.pgn ? room.chess.pgn() : '',
      fen: room.chess?.fen ? room.chess.fen() : '',
      pauseState: {
        whiteTime: Math.max(1, Math.round(room.timers?.whiteTime ?? 600)),
        blackTime: Math.max(1, Math.round(room.timers?.blackTime ?? 600)),
        activePlayer: room.timers?.activePlayer === 'b' ? 'b' : 'w',
        pausedAt: now,
        pausedBy: pausedByOid,
        durationSoFar,
        capturedPieces,
      },
      moves: serializeCompactMoves(room.moves, now),
    };

    await Game.findOneAndUpdate(
      { matchId: room.matchId },
      { $set: pausedPayload },
      { upsert: true, new: true }
    );

    RoomService.releaseResumedMatch(room.matchId);
    invalidateUserHistoryCache(room.white.id);
    invalidateUserHistoryCache(room.black.id);

    io.to(room.id).emit(SOCKET_EVENTS.GAME_PAUSED, {
      matchId: room.matchId,
      pausedAt: now.toISOString(),
      whiteTime: pausedPayload.pauseState.whiteTime,
      blackTime: pausedPayload.pauseState.blackTime,
      activePlayer: pausedPayload.pauseState.activePlayer,
      moveCount,
      message: 'Match paused by mutual agreement! Resume anytime from Friends or History.',
    });

    notifyLiveRoomsWatchers(io);
    notifyRoomPlayersPresence(io, room);
    PresenceService.emitToUser(io, room.white.id, SOCKET_EVENTS.PAUSED_GAMES_UPDATED, {});
    PresenceService.emitToUser(io, room.black.id, SOCKET_EVENTS.PAUSED_GAMES_UPDATED, {});

    return {
      success: true,
      matchId: room.matchId,
      pausedPayload,
    };
  },

  /**
   * Returns all saved PAUSED matches for a signed-in user enriched with friend presence.
   */
  getPausedGamesForUser: async (userId) => {
    if (!mongoose.isValidObjectId(String(userId || ''))) {
      const err = new Error('Invalid user ID');
      err.statusCode = 400;
      throw err;
    }

    await ensureDbReady();
    const uidStr = String(userId);
    const uidOid = new mongoose.Types.ObjectId(uidStr);

    const [docs, acceptedFriendIds] = await Promise.all([
      Game.find({ participantIds: uidOid, status: GAME_STATUS.PAUSED })
        .select('-moves -pgn -fen -participantIds')
        .sort({ updatedAt: -1 })
        .limit(MAX_PAUSED_GAMES_PER_PLAYER + 2)
        .lean(),
      FriendService.getAcceptedFriendIds(uidStr),
    ]);

    const friendSet = new Set(acceptedFriendIds);

    return docs.map((doc) => {
      const isWhite = String(doc.whitePlayer?.userId || '') === uidStr;
      const oppSide = isWhite ? doc.blackPlayer : doc.whitePlayer;
      const oppId = oppSide?.userId ? String(oppSide.userId) : null;
      const category = normalizeRatingCategory(
        doc.category,
        getCategoryForTimeControl(doc.timeControl)
      );
      const defaultElo = getDefaultRatingForCategory(category);
      const whiteTime =
        doc.pauseState?.whiteTime ?? doc.timeControl?.timeInSeconds ?? 600;
      const blackTime =
        doc.pauseState?.blackTime ?? doc.timeControl?.timeInSeconds ?? 600;

      return {
        matchId: doc.matchId,
        perspective: isWhite ? 'w' : 'b',
        category,
        isRated: Boolean(doc.isRated),
        timeControl: {
          id: doc.timeControl?.id || 'rapid_10',
          label: doc.timeControl?.label || '10 min',
          timeInSeconds: doc.timeControl?.timeInSeconds ?? 600,
          increment: doc.timeControl?.increment ?? 0,
          category,
        },
        moveCount: doc.moveCount ?? 0,
        whiteTime,
        blackTime,
        activePlayer: doc.pauseState?.activePlayer === 'b' ? 'b' : 'w',
        pausedAt: doc.pauseState?.pausedAt || doc.updatedAt || doc.createdAt,
        isLiveNow: RoomService.isMatchCurrentlyResumed(doc.matchId),
        canResumeWithFriend: Boolean(oppId && friendSet.has(oppId)),
        opponent: {
          userId: oppId,
          username: oppSide?.username || 'Friend',
          avatar: oppSide?.avatar || '',
          eloRating: oppSide?.eloRating ?? defaultElo,
          presence: oppId ? PresenceService.getUserPresence(oppId) : 'offline',
        },
      };
    });
  },

  /**
   * Discards an incomplete PAUSED match cleanly without recording false W/L/D stats or ELO loss.
   */
  discardPausedGame: async (userId, matchId) => {
    if (!mongoose.isValidObjectId(String(userId || '')) || typeof matchId !== 'string' || !matchId.trim()) {
      const err = new Error('Invalid paused game request');
      err.statusCode = 400;
      throw err;
    }

    const cleanMatchId = matchId.trim();
    if (RoomService.isMatchCurrentlyResumed(cleanMatchId)) {
      const err = new Error('This match is currently active in a live room.');
      err.statusCode = 409;
      throw err;
    }

    await ensureDbReady();
    const uidOid = new mongoose.Types.ObjectId(String(userId));
    const deleted = await Game.findOneAndDelete({
      matchId: cleanMatchId,
      participantIds: uidOid,
      status: GAME_STATUS.PAUSED,
    }).lean();

    if (!deleted) {
      const err = new Error('Paused game not found');
      err.statusCode = 404;
      throw err;
    }

    const io = PresenceService.getIoInstance();
    for (const pid of deleted.participantIds || []) {
      const pidStr = String(pid);
      invalidateUserHistoryCache(pidStr);
      PresenceService.emitToUser(io, pidStr, SOCKET_EVENTS.PAUSED_GAMES_UPDATED, {});
    }

    return { outcome: 'discarded', matchId: cleanMatchId };
  },
};
