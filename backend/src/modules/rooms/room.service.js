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

export const RoomService = {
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
      },
      drawOfferFrom: null,
      rematchOfferFrom: null,
      capturedPieces: {
        w: [], // Pieces captured by White (Black pieces taken)
        b: [], // Pieces captured by Black (White pieces taken)
      },
      createdAt: new Date(),
    };

    if (creator) {
      // Randomly assign white or black to creator, or default white
      newRoom.white = {
        id: creator.id || uuidv4(),
        username: creator.username || 'Player 1',
        socketId: creator.socketId,
        isGuest: !!creator.isGuest,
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

    // If player is already White
    if (room.white?.socketId === player.socketId) {
      return { room, role: 'w' };
    }
    // If player is already Black
    if (room.black?.socketId === player.socketId) {
      return { room, role: 'b' };
    }

    // Assign White if empty
    if (!room.white) {
      room.white = {
        id: player.id || uuidv4(),
        username: player.username || 'Player 1',
        socketId: player.socketId,
        isGuest: !!player.isGuest,
      };
      playerSocketMap.set(player.socketId, roomId);
      return { room, role: 'w' };
    }

    // Assign Black if empty
    if (!room.black) {
      room.black = {
        id: player.id || uuidv4(),
        username: player.username || 'Player 2',
        socketId: player.socketId,
        isGuest: !!player.isGuest,
      };
      playerSocketMap.set(player.socketId, roomId);
      room.status = GAME_STATUS.IN_PROGRESS;
      return { room, role: 'b' };
    }

    // Room is full for players -> join as Spectator
    const existingSpectator = room.spectators.find((s) => s.socketId === player.socketId);
    if (!existingSpectator) {
      room.spectators.push({
        id: player.id || uuidv4(),
        username: player.username || `Spectator_${room.spectators.length + 1}`,
        socketId: player.socketId,
      });
      playerSocketMap.set(player.socketId, roomId);
    }

    return { room, role: 'spectator' };
  },

  leaveRoom: (socketId) => {
    const roomId = playerSocketMap.get(socketId);
    if (!roomId) return null;

    const room = rooms.get(roomId);
    playerSocketMap.delete(socketId);

    if (!room) return null;

    let leftRole = null;
    if (room.white?.socketId === socketId) {
      leftRole = 'w';
    } else if (room.black?.socketId === socketId) {
      leftRole = 'b';
    } else {
      room.spectators = room.spectators.filter((s) => s.socketId !== socketId);
      leftRole = 'spectator';
    }

    // If both players left, clean up after 5 minutes or immediately if empty
    if (!room.white?.socketId && !room.black?.socketId && room.spectators.length === 0) {
      if (room.timers.timerInterval) clearInterval(room.timers.timerInterval);
      rooms.delete(roomId);
    }

    return { room, leftRole, roomId };
  },

  deleteRoom: (roomId) => {
    const room = rooms.get(roomId);
    if (room && room.timers.timerInterval) {
      clearInterval(room.timers.timerInterval);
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
