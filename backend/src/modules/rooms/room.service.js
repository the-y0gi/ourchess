import { v4 as uuidv4 } from 'uuid';
import { Chess } from 'chess.js';
import { GAME_STATUS, TIME_CONTROLS } from '../../shared/constants/game.js';

/**
 * In-Memory Room Store
 * Map<roomId, RoomState>
 */
const rooms = new Map();

/**
 * Quick lookup: socketId -> roomId
 */
const playerSocketMap = new Map();

const ROOM_EMPTY_GRACE_MS = 20000;

const sanitizeUsername = (name, fallback) => {
  const trimmed = typeof name === 'string' ? name.trim().slice(0, 24) : '';
  return trimmed && trimmed !== 'Player' ? trimmed : fallback;
};

export const RoomService = {
  getParticipantRole: (room, socketId) => {
    if (!room || !socketId) return null;
    if (room.white?.socketId === socketId) return 'w';
    if (room.black?.socketId === socketId) return 'b';
    if (room.spectators?.some((s) => s.socketId === socketId)) return 'spectator';
    return null;
  },
  createRoom: ({ timeControlKey = 'RAPID_10', creator, customRoomId = null }) => {
    const roomId = customRoomId || uuidv4().substring(0, 8);
    const timeControl = TIME_CONTROLS[timeControlKey] || TIME_CONTROLS.RAPID_10;

    const newRoom = {
      id: roomId,
      timeControl,
      chess: new Chess(),
      status: GAME_STATUS.WAITING,
      white: null,
      black: null,
      spectators: [],
      moves: [],
      timers: {
        whiteTime: timeControl.timeInSeconds,
        blackTime: timeControl.timeInSeconds,
        activePlayer: 'w',
        lastMoveTime: null,
        timerInterval: null,
        pausedUntil: null,
        pauseTimeout: null,
        pauseMoveCount: null,
      },
      cleanupTimeout: null,
      drawOfferFrom: null,
      rematchOfferFrom: null,
      capturedPieces: {
        w: [], // Pieces captured by White (Black pieces taken)
        b: [], // Pieces captured by Black (White pieces taken)
      },
      createdAt: new Date(),
    };

    if (creator) {
      newRoom.white = {
        id: creator.id || uuidv4(),
        username: sanitizeUsername(creator.username, 'Player 1'),
        socketId: creator.socketId,
        isGuest: !!creator.isGuest,
        connected: true,
      };
      playerSocketMap.set(creator.socketId, roomId);
    }

    rooms.set(roomId, newRoom);
    return newRoom;
  },

  getRoom: (roomId) => {
    return rooms.get(roomId);
  },

  getRoomBySocketId: (socketId) => {
    const roomId = playerSocketMap.get(socketId);
    if (!roomId) return null;
    return rooms.get(roomId);
  },

  joinRoom: (roomId, player) => {
    const room = rooms.get(roomId);
    if (!room) return { error: 'Room not found' };

    if (room.cleanupTimeout) {
      clearTimeout(room.cleanupTimeout);
      room.cleanupTimeout = null;
    }

    // 1. Same socket already seated as White or Black
    if (room.white?.socketId === player.socketId) {
      room.white.connected = true;
      return { room, role: 'w', alreadyInSeat: true };
    }
    if (room.black?.socketId === player.socketId) {
      room.black.connected = true;
      return { room, role: 'b', alreadyInSeat: true };
    }

    // 2. Reclaim seat by persistent player ID after page reload or reconnect
    if (player.id && room.white?.id === player.id) {
      if (room.white.socketId) playerSocketMap.delete(room.white.socketId);
      room.white.socketId = player.socketId;
      room.white.connected = true;
      playerSocketMap.set(player.socketId, roomId);
      return { room, role: 'w', alreadyInSeat: false };
    }
    if (player.id && room.black?.id === player.id) {
      if (room.black.socketId) playerSocketMap.delete(room.black.socketId);
      room.black.socketId = player.socketId;
      room.black.connected = true;
      playerSocketMap.set(player.socketId, roomId);
      return { room, role: 'b', alreadyInSeat: false };
    }

    // 3. Assign open White or Black seat
    if (!room.white) {
      room.white = {
        id: player.id || uuidv4(),
        username: sanitizeUsername(player.username, 'Player 1'),
        socketId: player.socketId,
        isGuest: !!player.isGuest,
        connected: true,
      };
      playerSocketMap.set(player.socketId, roomId);
      return { room, role: 'w', alreadyInSeat: false };
    }

    if (!room.black) {
      room.black = {
        id: player.id || uuidv4(),
        username: sanitizeUsername(player.username, 'Player 2'),
        socketId: player.socketId,
        isGuest: !!player.isGuest,
        connected: true,
      };
      playerSocketMap.set(player.socketId, roomId);
      if (room.status === GAME_STATUS.WAITING) {
        room.status = GAME_STATUS.IN_PROGRESS;
      }
      return { room, role: 'b', alreadyInSeat: false };
    }

    // 4. Room has both players -> join as Spectator
    const existingSpectator = room.spectators.find(
      (s) => s.socketId === player.socketId || (player.id && s.id === player.id)
    );
    if (existingSpectator) {
      existingSpectator.socketId = player.socketId;
      playerSocketMap.set(player.socketId, roomId);
      return { room, role: 'spectator', alreadyInSeat: true };
    }

    room.spectators.push({
      id: player.id || uuidv4(),
      username: sanitizeUsername(player.username, `Spectator_${room.spectators.length + 1}`),
      socketId: player.socketId,
    });
    playerSocketMap.set(player.socketId, roomId);

    return { room, role: 'spectator', alreadyInSeat: false };
  },

  leaveRoom: (socketId) => {
    const roomId = playerSocketMap.get(socketId);
    if (!roomId) return null;

    const room = rooms.get(roomId);
    playerSocketMap.delete(socketId);

    if (!room) return null;

    let leftRole = null;
    if (room.white?.socketId === socketId) {
      room.white.connected = false;
      leftRole = 'w';
    } else if (room.black?.socketId === socketId) {
      room.black.connected = false;
      leftRole = 'b';
    } else {
      room.spectators = room.spectators.filter((s) => s.socketId !== socketId);
      leftRole = 'spectator';
    }

    // Grace period lets players reload/reconnect without immediately destroying the room
    const hasConnectedParticipant =
      Boolean(room.white?.connected) ||
      Boolean(room.black?.connected) ||
      room.spectators.length > 0;

    if (!hasConnectedParticipant && !room.cleanupTimeout) {
      room.cleanupTimeout = setTimeout(() => {
        const latest = rooms.get(roomId);
        if (!latest) return;
        const stillEmpty =
          !latest.white?.connected &&
          !latest.black?.connected &&
          latest.spectators.length === 0;
        if (stillEmpty) {
          if (latest.timers.timerInterval) clearInterval(latest.timers.timerInterval);
          if (latest.timers.pauseTimeout) clearTimeout(latest.timers.pauseTimeout);
          rooms.delete(roomId);
        }
      }, ROOM_EMPTY_GRACE_MS);
    }

    return { room, leftRole, roomId };
  },

  deleteRoom: (roomId) => {
    const room = rooms.get(roomId);
    if (room?.cleanupTimeout) clearTimeout(room.cleanupTimeout);
    if (room?.timers.timerInterval) {
      clearInterval(room.timers.timerInterval);
    }
    if (room?.timers.pauseTimeout) {
      clearTimeout(room.timers.pauseTimeout);
    }
    rooms.delete(roomId);
  },

  getAllRooms: () => {
    return Array.from(rooms.values()).map((r) => ({
      id: r.id,
      status: r.status,
      timeControl: r.timeControl,
      players: {
        white: r.white?.username,
        black: r.black?.username,
      },
      spectatorCount: r.spectators.length,
      createdAt: r.createdAt,
    }));
  },
};
