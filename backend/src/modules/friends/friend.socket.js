import { v4 as uuidv4 } from 'uuid';
import mongoose from 'mongoose';
import { User } from '../users/user.model.js';
import { Game } from '../game/game.model.js';
import { RoomService } from '../rooms/room.service.js';
import { FriendService, formatFriendUser } from './friend.service.js';
import { PresenceService } from './presence.service.js';
import { SOCKET_EVENTS } from '../../shared/constants/events.js';
import {
  GAME_STATUS,
  TIME_CONTROLS,
  getCategoryForTimeControl,
  getCategoryRatingValue,
} from '../../shared/constants/game.js';
import { safeSocketHandler } from '../../shared/utils/socketHandler.js';

const CHALLENGE_TTL_MS = 35_000;
const RESUME_TTL_MS = 40_000;
const MAX_PENDING_PER_USER = 5;
const MAX_GLOBAL_PENDING_INVITES = 2000;
const activeChallenges = new Map();
const activeResumes = new Map();

const countPendingForChallenger = (store, challengerId) => {
  let count = 0;
  for (const item of store.values()) {
    if (item.challengerId === challengerId) count += 1;
  }
  return count;
};

const clearPendingInvite = (store, id) => {
  const entry = store.get(id);
  if (!entry) return null;
  if (entry.timeout) {
    clearTimeout(entry.timeout);
    entry.timeout = null;
  }
  store.delete(id);
  return entry;
};

export const notifyAcceptedFriendsPresence = async (io, userId) => {
  if (!userId || !mongoose.isValidObjectId(String(userId))) return;
  try {
    const friendIds = await FriendService.getAcceptedFriendIds(userId);
    if (friendIds.length === 0) return;
    const presence = PresenceService.getUserPresence(userId);
    for (const fid of friendIds) {
      PresenceService.emitToUser(io, fid, SOCKET_EVENTS.FRIEND_PRESENCE, {
        userId: String(userId),
        presence,
      });
    }
  } catch {
    // Non-critical real-time presence broadcast
  }
};

export const notifyRoomPlayersPresence = (io, room, extraUserId = null) => {
  if (!io) return;
  const ids = new Set();
  if (extraUserId) ids.add(String(extraUserId));
  if (room?.white?.id && !room.white.isGuest && !room.white.isBot) {
    ids.add(String(room.white.id));
  }
  if (room?.black?.id && !room.black.isGuest && !room.black.isBot) {
    ids.add(String(room.black.id));
  }
  for (const uid of ids) {
    void notifyAcceptedFriendsPresence(io, uid);
  }
};

export const registerFriendHandlers = (io, socket) => {
  const verifiedUser = socket.data?.user;

  if (verifiedUser && !verifiedUser.isGuest && mongoose.isValidObjectId(verifiedUser.id)) {
    const reg = PresenceService.registerSocket(verifiedUser, socket.id);
    if (reg?.wentOnline) {
      void notifyAcceptedFriendsPresence(io, reg.userId);
    }
  }

  // Send Direct Match Challenge to an Online Friend
  socket.on(
    SOCKET_EVENTS.FRIEND_CHALLENGE_SEND,
    safeSocketHandler(async ({ targetUserId, timeControlKey = 'RAPID_10' } = {}) => {
      const sender = socket.data?.user;
      if (!sender || sender.isGuest || !mongoose.isValidObjectId(String(sender.id || ''))) {
        return socket.emit(SOCKET_EVENTS.FRIEND_CHALLENGE_DECLINED, {
          reason: 'Sign in with Google to challenge friends.',
        });
      }
      if (!targetUserId || !mongoose.isValidObjectId(String(targetUserId))) {
        return socket.emit(SOCKET_EVENTS.FRIEND_CHALLENGE_DECLINED, {
          reason: 'Invalid friend selected.',
        });
      }
      if (String(sender.id) === String(targetUserId)) return;

      if (
        activeChallenges.size >= MAX_GLOBAL_PENDING_INVITES ||
        countPendingForChallenger(activeChallenges, String(sender.id)) >= MAX_PENDING_PER_USER
      ) {
        return socket.emit(SOCKET_EVENTS.FRIEND_CHALLENGE_DECLINED, {
          reason: 'Too many active challenges waiting — please wait a moment.',
        });
      }

      const isFriend = await FriendService.areAcceptedFriends(sender.id, targetUserId);
      if (!isFriend) {
        return socket.emit(SOCKET_EVENTS.FRIEND_CHALLENGE_DECLINED, {
          reason: 'You can only send direct challenges to accepted friends.',
        });
      }

      const targetPresence = PresenceService.getUserPresence(targetUserId);
      if (targetPresence === 'offline') {
        return socket.emit(SOCKET_EVENTS.FRIEND_CHALLENGE_DECLINED, {
          reason: 'Your friend just went offline.',
        });
      }
      if (targetPresence === 'in_match') {
        return socket.emit(SOCKET_EVENTS.FRIEND_CHALLENGE_DECLINED, {
          reason: 'Your friend is currently inside an active match.',
        });
      }

      const validKey = TIME_CONTROLS[timeControlKey] ? timeControlKey : 'RAPID_10';
      const tc = TIME_CONTROLS[validKey];
      const category = getCategoryForTimeControl(validKey);

      const challengerDoc = await User.findOne({ _id: sender.id, isGuest: false })
        .select('username displayName avatar ratings eloRating')
        .lean();
      if (!challengerDoc) return;

      const challengeId = uuidv4().slice(0, 12);
      const challengerView = formatFriendUser(challengerDoc);
      const categoryElo = getCategoryRatingValue(challengerDoc, category);
      const expiresAt = Date.now() + CHALLENGE_TTL_MS;

      const timeout = setTimeout(() => {
        const expired = clearPendingInvite(activeChallenges, challengeId);
        if (expired) {
          PresenceService.emitToUser(io, expired.challengerId, SOCKET_EVENTS.FRIEND_CHALLENGE_DECLINED, {
            challengeId,
            reason: 'Challenge timed out without a response.',
          });
        }
      }, CHALLENGE_TTL_MS);

      activeChallenges.set(challengeId, {
        id: challengeId,
        challengerId: String(sender.id),
        targetUserId: String(targetUserId),
        timeControlKey: validKey,
        category,
        timeLabel: tc.label,
        challengerName: challengerView.username,
        timeout,
      });

      PresenceService.emitToUser(io, String(targetUserId), SOCKET_EVENTS.FRIEND_CHALLENGE_RECEIVED, {
        challengeId,
        challenger: {
          ...challengerView,
          categoryElo,
        },
        timeControlKey: validKey,
        category,
        timeLabel: tc.label,
        expiresAt,
      });
    })
  );

  // Respond to Direct Match Challenge (Accept -> spin up Rated Private Match Room for both!)
  socket.on(
    SOCKET_EVENTS.FRIEND_CHALLENGE_RESPOND,
    safeSocketHandler(async ({ challengeId, accept } = {}) => {
      const responder = socket.data?.user;
      if (!responder || responder.isGuest || typeof challengeId !== 'string') return;

      const challenge = activeChallenges.get(challengeId);
      if (!challenge || challenge.targetUserId !== String(responder.id)) return;

      clearPendingInvite(activeChallenges, challengeId);

      if (!accept) {
        PresenceService.emitToUser(io, challenge.challengerId, SOCKET_EVENTS.FRIEND_CHALLENGE_DECLINED, {
          challengeId,
          reason: `${responder.username || 'Friend'} declined your challenge.`,
        });
        return;
      }

      const [challengerDoc, responderDoc] = await Promise.all([
        User.findOne({ _id: challenge.challengerId, isGuest: false })
          .select('username avatar ratings eloRating isGuest')
          .lean(),
        User.findOne({ _id: challenge.targetUserId, isGuest: false })
          .select('username avatar ratings eloRating isGuest')
          .lean(),
      ]);

      if (!challengerDoc || !responderDoc) {
        PresenceService.emitToUser(io, challenge.challengerId, SOCKET_EVENTS.FRIEND_CHALLENGE_DECLINED, {
          challengeId,
          reason: 'Could not start match right now.',
        });
        return;
      }

      // Create empty rated private room with 25s join window; both navigate cleanly & claim seats
      const room = RoomService.createRoom({
        timeControlKey: challenge.timeControlKey,
        creator: null,
        matchType: 'private',
      });

      const payload = {
        challengeId,
        roomId: room.id,
        timeControlKey: challenge.timeControlKey,
        category: challenge.category,
        timeLabel: challenge.timeLabel,
      };

      PresenceService.emitToUser(io, challenge.challengerId, SOCKET_EVENTS.FRIEND_CHALLENGE_ACCEPTED, payload);
      PresenceService.emitToUser(io, challenge.targetUserId, SOCKET_EVENTS.FRIEND_CHALLENGE_ACCEPTED, payload);
    })
  );

  // Send Live Resume Request for a Saved Paused Game
  socket.on(
    SOCKET_EVENTS.FRIEND_RESUME_SEND,
    safeSocketHandler(async ({ matchId } = {}) => {
      const sender = socket.data?.user;
      if (!sender || sender.isGuest || !mongoose.isValidObjectId(String(sender.id || ''))) {
        return socket.emit(SOCKET_EVENTS.FRIEND_RESUME_DECLINED, {
          reason: 'Sign in with Google to resume saved games.',
        });
      }
      if (typeof matchId !== 'string' || !matchId.trim()) {
        return socket.emit(SOCKET_EVENTS.FRIEND_RESUME_DECLINED, {
          reason: 'Invalid paused match selected.',
        });
      }

      const cleanMatchId = matchId.trim();
      if (
        activeResumes.size >= MAX_GLOBAL_PENDING_INVITES ||
        countPendingForChallenger(activeResumes, String(sender.id)) >= MAX_PENDING_PER_USER
      ) {
        return socket.emit(SOCKET_EVENTS.FRIEND_RESUME_DECLINED, {
          matchId: cleanMatchId,
          reason: 'Too many active resume requests — please wait a moment.',
        });
      }
      if (RoomService.getRoomBySocketId(socket.id)) {
        return socket.emit(SOCKET_EVENTS.FRIEND_RESUME_DECLINED, {
          matchId: cleanMatchId,
          reason: 'Finish or leave your current match first.',
        });
      }
      if (RoomService.isMatchCurrentlyResumed(cleanMatchId)) {
        return socket.emit(SOCKET_EVENTS.FRIEND_RESUME_DECLINED, {
          matchId: cleanMatchId,
          reason: 'This game is already running in a live room.',
        });
      }

      for (const pending of activeResumes.values()) {
        if (pending.matchId === cleanMatchId) {
          return socket.emit(SOCKET_EVENTS.FRIEND_RESUME_DECLINED, {
            matchId: cleanMatchId,
            reason: 'A resume request for this match is already pending.',
          });
        }
      }

      const uidOid = new mongoose.Types.ObjectId(String(sender.id));
      const gameDoc = await Game.findOne({
        matchId: cleanMatchId,
        participantIds: uidOid,
        status: GAME_STATUS.PAUSED,
      })
        .select('-moves -pgn -fen')
        .lean();

      if (!gameDoc) {
        return socket.emit(SOCKET_EVENTS.FRIEND_RESUME_DECLINED, {
          matchId: cleanMatchId,
          reason: 'Paused match is no longer available.',
        });
      }

      const whiteId = String(gameDoc.whitePlayer?.userId || '');
      const blackId = String(gameDoc.blackPlayer?.userId || '');
      const opponentId = String(sender.id) === whiteId ? blackId : whiteId;

      if (!opponentId || !mongoose.isValidObjectId(opponentId)) {
        return socket.emit(SOCKET_EVENTS.FRIEND_RESUME_DECLINED, {
          matchId: cleanMatchId,
          reason: 'Opponent account could not be resolved.',
        });
      }

      const areFriends = await FriendService.areAcceptedFriends(sender.id, opponentId);
      if (!areFriends) {
        return socket.emit(SOCKET_EVENTS.FRIEND_RESUME_DECLINED, {
          matchId: cleanMatchId,
          reason: 'You must be accepted friends to resume this match.',
        });
      }

      const opponentPresence = PresenceService.getUserPresence(opponentId);
      if (opponentPresence === 'offline') {
        return socket.emit(SOCKET_EVENTS.FRIEND_RESUME_DECLINED, {
          matchId: cleanMatchId,
          reason: 'Friend is offline — try when online',
        });
      }
      if (opponentPresence === 'in_match') {
        return socket.emit(SOCKET_EVENTS.FRIEND_RESUME_DECLINED, {
          matchId: cleanMatchId,
          reason: 'Your friend is currently inside another match.',
        });
      }

      const challengerDoc = await User.findOne({ _id: sender.id, isGuest: false })
        .select('username displayName avatar ratings eloRating')
        .lean();
      if (!challengerDoc) return;

      const resumeId = uuidv4().slice(0, 12);
      const expiresAt = Date.now() + RESUME_TTL_MS;
      const category = gameDoc.category || getCategoryForTimeControl(gameDoc.timeControl);
      const timeLabel = gameDoc.timeControl?.label || '10 min';
      const challengerView = formatFriendUser(challengerDoc);

      const timeout = setTimeout(() => {
        const expired = clearPendingInvite(activeResumes, resumeId);
        if (expired) {
          PresenceService.emitToUser(io, expired.challengerId, SOCKET_EVENTS.FRIEND_RESUME_DECLINED, {
            resumeId,
            matchId: expired.matchId,
            reason: 'Resume request timed out without a response.',
          });
        }
      }, RESUME_TTL_MS);

      activeResumes.set(resumeId, {
        id: resumeId,
        matchId: cleanMatchId,
        challengerId: String(sender.id),
        targetUserId: opponentId,
        category,
        timeLabel,
        timeout,
      });

      PresenceService.emitToUser(io, opponentId, SOCKET_EVENTS.FRIEND_RESUME_RECEIVED, {
        resumeId,
        matchId: cleanMatchId,
        challenger: challengerView,
        category,
        timeLabel,
        moveCount: gameDoc.moveCount ?? 0,
        whiteTime: gameDoc.pauseState?.whiteTime ?? gameDoc.timeControl?.timeInSeconds ?? 600,
        blackTime: gameDoc.pauseState?.blackTime ?? gameDoc.timeControl?.timeInSeconds ?? 600,
        activePlayer: gameDoc.pauseState?.activePlayer === 'b' ? 'b' : 'w',
        recipientPerspective: opponentId === whiteId ? 'w' : 'b',
        expiresAt,
      });
    })
  );

  // Respond to Live Resume Request (Accept -> restore exact board, moves, colors & frozen clocks!)
  socket.on(
    SOCKET_EVENTS.FRIEND_RESUME_RESPOND,
    safeSocketHandler(async ({ resumeId, accept } = {}) => {
      const responder = socket.data?.user;
      if (!responder || responder.isGuest || typeof resumeId !== 'string') return;

      const reqEntry = activeResumes.get(resumeId);
      if (!reqEntry || reqEntry.targetUserId !== String(responder.id)) return;

      clearPendingInvite(activeResumes, resumeId);

      if (!accept) {
        PresenceService.emitToUser(io, reqEntry.challengerId, SOCKET_EVENTS.FRIEND_RESUME_DECLINED, {
          resumeId,
          matchId: reqEntry.matchId,
          reason: `${responder.username || 'Friend'} declined to resume right now.`,
        });
        return;
      }

      const challengerPresence = PresenceService.getUserPresence(reqEntry.challengerId);
      if (challengerPresence !== 'online') {
        PresenceService.emitToUser(io, reqEntry.challengerId, SOCKET_EVENTS.FRIEND_RESUME_DECLINED, {
          resumeId,
          matchId: reqEntry.matchId,
          reason:
            challengerPresence === 'in_match'
              ? 'One player entered another match before resume completed.'
              : 'Friend went offline before resume completed.',
        });
        socket.emit(SOCKET_EVENTS.FRIEND_RESUME_DECLINED, {
          resumeId,
          matchId: reqEntry.matchId,
          reason: 'Your friend is no longer available to resume.',
        });
        return;
      }

      if (PresenceService.getUserPresence(reqEntry.targetUserId) === 'in_match') {
        socket.emit(SOCKET_EVENTS.FRIEND_RESUME_DECLINED, {
          resumeId,
          matchId: reqEntry.matchId,
          reason: 'Finish or leave your current match first.',
        });
        return;
      }

      const gameDoc = await Game.findOne({
        matchId: reqEntry.matchId,
        status: GAME_STATUS.PAUSED,
      }).lean();

      if (!gameDoc || RoomService.isMatchCurrentlyResumed(reqEntry.matchId)) {
        const msg = 'This paused game could not be resumed (already active or finished).';
        PresenceService.emitToUser(io, reqEntry.challengerId, SOCKET_EVENTS.FRIEND_RESUME_DECLINED, {
          resumeId,
          matchId: reqEntry.matchId,
          reason: msg,
        });
        socket.emit(SOCKET_EVENTS.FRIEND_RESUME_DECLINED, {
          resumeId,
          matchId: reqEntry.matchId,
          reason: msg,
        });
        return;
      }

      const whiteId = String(gameDoc.whitePlayer?.userId || '');
      const blackId = String(gameDoc.blackPlayer?.userId || '');
      const [whiteUserDoc, blackUserDoc] = await Promise.all([
        mongoose.isValidObjectId(whiteId)
          ? User.findOne({ _id: whiteId, isGuest: false }).select('username avatar ratings eloRating').lean()
          : null,
        mongoose.isValidObjectId(blackId)
          ? User.findOne({ _id: blackId, isGuest: false }).select('username avatar ratings eloRating').lean()
          : null,
      ]);

      // Atomic synchronous check prevents concurrent room creation race
      if (RoomService.isMatchCurrentlyResumed(gameDoc.matchId)) return;

      const resumedRoom = RoomService.createResumedRoom(gameDoc, {
        whiteUserDoc,
        blackUserDoc,
      });

      const payload = {
        resumeId,
        matchId: gameDoc.matchId,
        roomId: resumedRoom.id,
        category: reqEntry.category,
        timeLabel: reqEntry.timeLabel,
      };

      PresenceService.emitToUser(io, reqEntry.challengerId, SOCKET_EVENTS.FRIEND_RESUME_ACCEPTED, payload);
      PresenceService.emitToUser(io, reqEntry.targetUserId, SOCKET_EVENTS.FRIEND_RESUME_ACCEPTED, payload);
      PresenceService.emitToUser(io, reqEntry.challengerId, SOCKET_EVENTS.PAUSED_GAMES_UPDATED, {});
      PresenceService.emitToUser(io, reqEntry.targetUserId, SOCKET_EVENTS.PAUSED_GAMES_UPDATED, {});
    })
  );

  socket.on('disconnect', () => {
    const unreg = PresenceService.unregisterSocket(socket.id);
    if (unreg?.wentOffline) {
      void notifyAcceptedFriendsPresence(io, unreg.userId);
    }
  });
};
