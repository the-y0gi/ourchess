import { v4 as uuidv4 } from 'uuid';
import mongoose from 'mongoose';
import { User } from '../users/user.model.js';
import { RoomService } from '../rooms/room.service.js';
import { FriendService, formatFriendUser } from './friend.service.js';
import { PresenceService } from './presence.service.js';
import { SOCKET_EVENTS } from '../../shared/constants/events.js';
import {
  TIME_CONTROLS,
  getCategoryForTimeControl,
  getCategoryRatingValue,
} from '../../shared/constants/game.js';
import { safeSocketHandler } from '../../shared/utils/socketHandler.js';

const CHALLENGE_TTL_MS = 35_000;
const activeChallenges = new Map();

const clearChallengeEntry = (challengeId) => {
  const entry = activeChallenges.get(challengeId);
  if (!entry) return null;
  if (entry.timeout) {
    clearTimeout(entry.timeout);
    entry.timeout = null;
  }
  activeChallenges.delete(challengeId);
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
        const expired = clearChallengeEntry(challengeId);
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

      clearChallengeEntry(challengeId);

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

  socket.on('disconnect', () => {
    const unreg = PresenceService.unregisterSocket(socket.id);
    if (unreg?.wentOffline) {
      void notifyAcceptedFriendsPresence(io, unreg.userId);
    }
  });
};
