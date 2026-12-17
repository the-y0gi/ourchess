import mongoose from 'mongoose';
import { RoomService } from '../rooms/room.service.js';
import { GAME_STATUS } from '../../shared/constants/game.js';

const onlineSocketsByUser = new Map();
const socketToUser = new Map();
let ioInstance = null;

export const PresenceService = {
  setIoInstance: (io) => {
    ioInstance = io;
  },

  getIoInstance: () => ioInstance,

  registerSocket: (user, socketId) => {
    if (!user || user.isGuest || !mongoose.isValidObjectId(user.id) || !socketId) {
      return null;
    }
    const uid = String(user.id);
    let set = onlineSocketsByUser.get(uid);
    const wasOffline = !set || set.size === 0;
    if (!set) {
      set = new Set();
      onlineSocketsByUser.set(uid, set);
    }
    set.add(socketId);
    socketToUser.set(socketId, uid);
    return { userId: uid, wentOnline: wasOffline };
  },

  unregisterSocket: (socketId) => {
    const uid = socketToUser.get(socketId);
    if (!uid) return null;
    socketToUser.delete(socketId);

    const set = onlineSocketsByUser.get(uid);
    if (!set) return { userId: uid, wentOffline: true };
    set.delete(socketId);
    if (set.size === 0) {
      onlineSocketsByUser.delete(uid);
      return { userId: uid, wentOffline: true };
    }
    return { userId: uid, wentOffline: false };
  },

  getUserIdBySocketId: (socketId) => socketToUser.get(socketId) || null,

  getUserSocketIds: (userId) => Array.from(onlineSocketsByUser.get(String(userId || '')) || []),

  getUserPresence: (userId) => {
    const uid = String(userId || '');
    const set = onlineSocketsByUser.get(uid);
    if (!set || set.size === 0) return 'offline';

    for (const sid of set) {
      const room = RoomService.getRoomBySocketId(sid);
      if (room && (room.status === GAME_STATUS.IN_PROGRESS || room.status === GAME_STATUS.WAITING)) {
        const role = RoomService.getParticipantRole(room, sid);
        if (role === 'w' || role === 'b') {
          return 'in_match';
        }
      }
    }
    return 'online';
  },

  emitToUser: (io, userId, event, payload) => {
    const targetIo = io || ioInstance;
    if (!targetIo || !userId || !event) return false;
    const set = onlineSocketsByUser.get(String(userId));
    if (!set || set.size === 0) return false;
    for (const sid of set) {
      targetIo.to(sid).emit(event, payload);
    }
    return true;
  },
};
