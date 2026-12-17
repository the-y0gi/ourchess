import mongoose from 'mongoose';
import { User } from '../users/user.model.js';
import { Friendship, buildFriendshipPairKey } from './friendship.model.js';
import { PresenceService } from './presence.service.js';
import { connectDB, isDbConnected } from '../../shared/config/db.js';
import { computeHeadlineElo, normalizeCategoryRatings } from '../../shared/constants/game.js';
import { SOCKET_EVENTS } from '../../shared/constants/events.js';

const PRESENCE_SORT_ORDER = {
  online: 0,
  in_match: 1,
  offline: 2,
};

const escapeRegex = (raw) => raw.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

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

const assertObjectId = (id, message = 'Invalid user ID') => {
  if (!id || !mongoose.isValidObjectId(String(id))) {
    const err = new Error(message);
    err.statusCode = 400;
    throw err;
  }
  return new mongoose.Types.ObjectId(String(id));
};

export const formatFriendUser = (userDoc) => {
  if (!userDoc) return null;
  const id = String(userDoc._id);
  const ratings = normalizeCategoryRatings(userDoc.ratings);
  return {
    id,
    username: userDoc.username || 'Player',
    displayName: userDoc.displayName || userDoc.username || 'Player',
    avatar: userDoc.avatar || '',
    eloRating: computeHeadlineElo(ratings),
    ratings,
    presence: PresenceService.getUserPresence(id),
  };
};

export const FriendService = {
  getAcceptedFriendIds: async (userId) => {
    if (!userId || !mongoose.isValidObjectId(String(userId))) return [];
    await ensureDbReady();
    const uid = new mongoose.Types.ObjectId(String(userId));
    const uidStr = String(uid);

    const rows = await Friendship.find({
      status: 'accepted',
      $or: [{ requester: uid }, { recipient: uid }],
    })
      .select('requester recipient')
      .lean();

    return rows.map((row) =>
      String(row.requester) === uidStr ? String(row.recipient) : String(row.requester)
    );
  },

  areAcceptedFriends: async (userIdA, userIdB) => {
    if (
      !mongoose.isValidObjectId(String(userIdA || '')) ||
      !mongoose.isValidObjectId(String(userIdB || ''))
    ) {
      return false;
    }
    await ensureDbReady();
    const pairKey = buildFriendshipPairKey(userIdA, userIdB);
    const existing = await Friendship.findOne({ pairKey, status: 'accepted' })
      .select('_id')
      .lean();
    return Boolean(existing);
  },

  getFriendsOverview: async (userId) => {
    const uid = assertObjectId(userId);
    const uidStr = String(uid);
    await ensureDbReady();

    const rows = await Friendship.find({
      $or: [{ requester: uid }, { recipient: uid }],
    })
      .populate('requester', 'username displayName avatar ratings eloRating isGuest')
      .populate('recipient', 'username displayName avatar ratings eloRating isGuest')
      .sort({ updatedAt: -1 })
      .lean();

    const friends = [];
    const incoming = [];
    const outgoing = [];

    for (const row of rows) {
      const isRequester = String(row.requester?._id || '') === uidStr;
      const other = isRequester ? row.recipient : row.requester;
      if (!other || other.isGuest) continue;

      const entry = {
        friendshipId: String(row._id),
        status: row.status,
        user: formatFriendUser(other),
        updatedAt: row.updatedAt,
      };

      if (row.status === 'accepted') {
        friends.push(entry);
      } else if (isRequester) {
        outgoing.push(entry);
      } else {
        incoming.push(entry);
      }
    }

    friends.sort((a, b) => {
      const pDiff =
        (PRESENCE_SORT_ORDER[a.user.presence] ?? 2) -
        (PRESENCE_SORT_ORDER[b.user.presence] ?? 2);
      if (pDiff !== 0) return pDiff;
      return a.user.username.localeCompare(b.user.username);
    });

    return { friends, incoming, outgoing };
  },

  searchVerifiedPlayers: async (userId, rawQuery = '') => {
    const uid = assertObjectId(userId);
    const uidStr = String(uid);
    const clean = typeof rawQuery === 'string' ? rawQuery.trim().slice(0, 32) : '';
    if (clean.length < 2) return [];

    await ensureDbReady();
    const regex = new RegExp(escapeRegex(clean), 'i');

    const users = await User.find({
      _id: { $ne: uid },
      isGuest: false,
      $or: [{ username: regex }, { displayName: regex }],
    })
      .select('username displayName avatar ratings eloRating')
      .limit(12)
      .lean();

    if (users.length === 0) return [];

    const pairKeys = users.map((u) => buildFriendshipPairKey(uidStr, String(u._id)));
    const relations = await Friendship.find({ pairKey: { $in: pairKeys } }).lean();
    const relationByPair = new Map(relations.map((r) => [r.pairKey, r]));

    return users.map((u) => {
      const targetId = String(u._id);
      const rel = relationByPair.get(buildFriendshipPairKey(uidStr, targetId));
      let relationStatus = 'none';
      if (rel?.status === 'accepted') {
        relationStatus = 'friends';
      } else if (rel?.status === 'pending') {
        relationStatus =
          String(rel.requester) === uidStr ? 'pending_outgoing' : 'pending_incoming';
      }

      return {
        ...formatFriendUser(u),
        relationStatus,
        friendshipId: rel ? String(rel._id) : null,
      };
    });
  },

  sendFriendRequest: async (requesterId, targetUserId) => {
    const reqOid = assertObjectId(requesterId);
    const targetOid = assertObjectId(targetUserId, 'This player cannot be added as a friend');

    if (String(reqOid) === String(targetOid)) {
      const err = new Error('You cannot send a friend request to yourself');
      err.statusCode = 400;
      throw err;
    }

    await ensureDbReady();

    const [requesterDoc, targetDoc] = await Promise.all([
      User.findOne({ _id: reqOid, isGuest: false })
        .select('username displayName avatar ratings eloRating isGuest')
        .lean(),
      User.findOne({ _id: targetOid, isGuest: false })
        .select('username displayName avatar ratings eloRating isGuest')
        .lean(),
    ]);

    if (!requesterDoc) {
      const err = new Error('Sign in with Google to send friend requests');
      err.statusCode = 403;
      throw err;
    }
    if (!targetDoc) {
      const err = new Error('Only signed-in Google players can be added as friends');
      err.statusCode = 404;
      throw err;
    }

    const pairKey = buildFriendshipPairKey(reqOid, targetOid);
    const existing = await Friendship.findOne({ pairKey });
    const io = PresenceService.getIoInstance();

    if (existing) {
      if (existing.status === 'accepted') {
        return { outcome: 'already_friends', friendshipId: String(existing._id) };
      }

      if (String(existing.requester) === String(reqOid)) {
        return { outcome: 'already_sent', friendshipId: String(existing._id) };
      }

      // Target had already sent a pending request -> mutually accept immediately!
      existing.status = 'accepted';
      await existing.save();

      PresenceService.emitToUser(io, String(targetOid), SOCKET_EVENTS.FRIEND_REQUEST_ACCEPTED, {
        friendshipId: String(existing._id),
        user: formatFriendUser(requesterDoc),
      });
      PresenceService.emitToUser(io, String(reqOid), SOCKET_EVENTS.FRIEND_LIST_UPDATED, {});
      PresenceService.emitToUser(io, String(targetOid), SOCKET_EVENTS.FRIEND_LIST_UPDATED, {});

      return { outcome: 'accepted', friendshipId: String(existing._id) };
    }

    let created;
    try {
      created = await Friendship.create({
        pairKey,
        requester: reqOid,
        recipient: targetOid,
        status: 'pending',
      });
    } catch (err) {
      if (err?.code === 11000) {
        const dupe = await Friendship.findOne({ pairKey });
        return {
          outcome: dupe?.status === 'accepted' ? 'already_friends' : 'already_sent',
          friendshipId: dupe ? String(dupe._id) : null,
        };
      }
      throw err;
    }

    PresenceService.emitToUser(io, String(targetOid), SOCKET_EVENTS.FRIEND_REQUEST_RECEIVED, {
      friendshipId: String(created._id),
      from: formatFriendUser(requesterDoc),
    });
    PresenceService.emitToUser(io, String(reqOid), SOCKET_EVENTS.FRIEND_LIST_UPDATED, {});

    return {
      outcome: 'sent',
      friendshipId: String(created._id),
      target: formatFriendUser(targetDoc),
    };
  },

  respondToFriendRequest: async (userId, friendshipId, action) => {
    const uid = assertObjectId(userId);
    const uidStr = String(uid);
    const relOid = assertObjectId(friendshipId, 'Invalid request ID');

    if (!['accept', 'decline', 'cancel'].includes(action)) {
      const err = new Error('Invalid friend request action');
      err.statusCode = 400;
      throw err;
    }

    await ensureDbReady();
    const doc = await Friendship.findById(relOid);
    if (!doc) {
      const err = new Error('Friend request no longer exists');
      err.statusCode = 404;
      throw err;
    }

    const reqStr = String(doc.requester);
    const recStr = String(doc.recipient);
    if (reqStr !== uidStr && recStr !== uidStr) {
      const err = new Error('Not authorized to manage this request');
      err.statusCode = 403;
      throw err;
    }

    const io = PresenceService.getIoInstance();

    if (action === 'accept') {
      if (recStr !== uidStr || doc.status !== 'pending') {
        const err = new Error('Only the recipient can accept a pending request');
        err.statusCode = 400;
        throw err;
      }
      doc.status = 'accepted';
      await doc.save();

      const accepterDoc = await User.findById(uid)
        .select('username displayName avatar ratings eloRating')
        .lean();
      PresenceService.emitToUser(io, reqStr, SOCKET_EVENTS.FRIEND_REQUEST_ACCEPTED, {
        friendshipId: String(doc._id),
        user: formatFriendUser(accepterDoc),
      });
      PresenceService.emitToUser(io, reqStr, SOCKET_EVENTS.FRIEND_LIST_UPDATED, {});
      PresenceService.emitToUser(io, recStr, SOCKET_EVENTS.FRIEND_LIST_UPDATED, {});
      return { outcome: 'accepted' };
    }

    if (action === 'decline' && recStr !== uidStr) {
      const err = new Error('Only the recipient can decline a request');
      err.statusCode = 403;
      throw err;
    }

    if (action === 'cancel' && reqStr !== uidStr) {
      const err = new Error('Only the sender can cancel a sent request');
      err.statusCode = 403;
      throw err;
    }

    await Friendship.deleteOne({ _id: doc._id });
    PresenceService.emitToUser(io, reqStr, SOCKET_EVENTS.FRIEND_LIST_UPDATED, {});
    PresenceService.emitToUser(io, recStr, SOCKET_EVENTS.FRIEND_LIST_UPDATED, {});
    return { outcome: action };
  },

  removeFriend: async (userId, friendshipId) => {
    const uid = assertObjectId(userId);
    const uidStr = String(uid);
    const relOid = assertObjectId(friendshipId, 'Invalid friendship ID');

    await ensureDbReady();
    const doc = await Friendship.findById(relOid);
    if (!doc) {
      return { outcome: 'removed' };
    }

    const reqStr = String(doc.requester);
    const recStr = String(doc.recipient);
    if (reqStr !== uidStr && recStr !== uidStr) {
      const err = new Error('Not authorized to remove this friend');
      err.statusCode = 403;
      throw err;
    }

    await Friendship.deleteOne({ _id: doc._id });
    const io = PresenceService.getIoInstance();
    PresenceService.emitToUser(io, reqStr, SOCKET_EVENTS.FRIEND_LIST_UPDATED, {});
    PresenceService.emitToUser(io, recStr, SOCKET_EVENTS.FRIEND_LIST_UPDATED, {});
    return { outcome: 'removed' };
  },
};
