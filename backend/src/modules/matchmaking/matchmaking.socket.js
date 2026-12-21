import { RoomService, formatRoomData, notifyLiveRoomsWatchers } from '../rooms/room.service.js';
import { buildSocketParticipant } from '../auth/auth.service.js';
import { SOCKET_EVENTS } from '../../shared/constants/events.js';
import {
  TIME_CONTROLS,
  getCategoryForTimeControl,
  getCategoryRatingValue,
} from '../../shared/constants/game.js';
import { safeSocketHandler } from '../../shared/utils/socketHandler.js';
import { TimerService } from '../timer/timer.service.js';
import { BotService } from '../bot/bot.service.js';
import { executeMoveAndBroadcast } from '../game/game.socket.js';
import { notifyRoomPlayersPresence } from '../friends/friend.socket.js';

export const MATCHMAKING_FALLBACK_MS = 15000;
const MAX_QUEUE_SIZE_PER_POOL = 500;

// Queues keyed by timeControlKey: e.g. { RAPID_10: [ { socketId, user, botTimeout } ] }
const queues = new Map();

const clearQueueEntry = (entry) => {
  if (entry?.botTimeout) {
    clearTimeout(entry.botTimeout);
    entry.botTimeout = null;
  }
};

const removeSocketFromQueues = (socketId) => {
  for (const [key, q] of queues.entries()) {
    const remaining = [];
    for (const entry of q) {
      if (entry.socketId === socketId) {
        clearQueueEntry(entry);
      } else {
        remaining.push(entry);
      }
    }
    queues.set(key, remaining);
  }
};

const startMatchedGame = (io, { timeControlKey, player1, socket1, player2, socket2 }) => {
  // Randomly assign White / Black colors (50/50)
  const isPlayer1White = Math.random() < 0.5;
  const whiteUser = isPlayer1White ? player1 : player2;
  const whiteSocket = isPlayer1White ? socket1 : socket2;
  const blackUser = isPlayer1White ? player2 : player1;
  const blackSocket = isPlayer1White ? socket2 : socket1;

  const room = RoomService.createRoom({
    timeControlKey,
    creator: whiteSocket
      ? { ...whiteUser, socketId: whiteSocket.id, awaitingRoomJoin: true }
      : whiteUser,
    matchType: 'quick',
  });

  RoomService.joinRoom(
    room.id,
    blackSocket
      ? { ...blackUser, socketId: blackSocket.id, awaitingRoomJoin: true }
      : blackUser
  );

  if (whiteSocket) whiteSocket.join(room.id);
  if (blackSocket) blackSocket.join(room.id);

  // If the AI opponent got White, trigger opening move once client enters /game/[id] (with safety fallback)
  if (room.white?.isBot) {
    room.awaitingInitialJoin = true;
    room.awaitingJoinTimeout = setTimeout(() => {
      const liveRoom = RoomService.getRoom(room.id);
      if (!liveRoom) return;
      liveRoom.awaitingJoinTimeout = null;
      BotService.handleHumanRoomJoined(io, liveRoom, executeMoveAndBroadcast);
    }, 3500);
  }

  TimerService.startTimer(io, room);

  const formattedRoom = formatRoomData(room);
  if (whiteSocket) {
    whiteSocket.emit(SOCKET_EVENTS.MATCHMAKING_FOUND, {
      roomId: room.id,
      role: 'w',
      room: formattedRoom,
    });
  }
  if (blackSocket) {
    blackSocket.emit(SOCKET_EVENTS.MATCHMAKING_FOUND, {
      roomId: room.id,
      role: 'b',
      room: formattedRoom,
    });
  }

  io.to(room.id).emit(SOCKET_EVENTS.GAME_START, {
    room: formattedRoom,
  });
  notifyLiveRoomsWatchers(io);
  notifyRoomPlayersPresence(io, room);

  console.log(
    `[Matchmaking] Match created: ${room.id} (${room.white?.username || 'Player 1'} vs ${room.black?.username || 'Player 2'})`
  );

  return room;
};

export const registerMatchmakingHandlers = (io, socket) => {
  socket.on(
    SOCKET_EVENTS.MATCHMAKING_JOIN,
    safeSocketHandler(({ timeControlKey = 'RAPID_10' }) => {
      const validKey =
        typeof timeControlKey === 'string' && Object.hasOwn(TIME_CONTROLS, timeControlKey)
          ? timeControlKey
          : 'RAPID_10';
      const safeUser = buildSocketParticipant(socket);
      if (!safeUser) return;

      // Reject queueing if already seated inside an active in-progress match
      const activeRoom = RoomService.getRoomBySocketId(socket.id);
      if (activeRoom && activeRoom.status === 'IN_PROGRESS') {
        const seatRole = RoomService.getParticipantRole(activeRoom, socket.id);
        if (seatRole === 'w' || seatRole === 'b') {
          return socket.emit(SOCKET_EVENTS.ROOM_ERROR, {
            message: 'Finish or leave your current match before queueing.',
          });
        }
      }

      // Clean any prior queue entries for this socket across all time controls
      removeSocketFromQueues(socket.id);

      if (!queues.has(validKey)) {
        queues.set(validKey, []);
      }

      const queue = queues.get(validKey);
      if (queue.length >= MAX_QUEUE_SIZE_PER_POOL) {
        return socket.emit(SOCKET_EVENTS.ROOM_ERROR, {
          message: 'Matchmaking queue is currently full — try again in a few seconds.',
        });
      }

      // Try pairing with a connected human waiting in this queue
      while (queue.length > 0) {
        const opponent = queue.shift();
        clearQueueEntry(opponent);
        const opponentSocket = io.sockets.sockets.get(opponent.socketId);
        if (opponentSocket && opponentSocket.connected) {
          try {
            startMatchedGame(io, {
              timeControlKey: validKey,
              player1: opponent.user,
              socket1: opponentSocket,
              player2: safeUser,
              socket2: socket,
            });
          } catch (err) {
            socket.emit(SOCKET_EVENTS.ROOM_ERROR, { message: err?.message || 'Match start failed' });
          }
          return;
        }
      }

      // Queue empty: wait up to 15s for a live player before seamless opponent pairing
      const entry = { socketId: socket.id, user: safeUser, botTimeout: null };
      entry.botTimeout = setTimeout(() => {
        entry.botTimeout = null;
        const currentQueue = queues.get(validKey) || [];
        queues.set(
          validKey,
          currentQueue.filter((p) => p !== entry)
        );

        const activeSocket = io.sockets.sockets.get(socket.id);
        if (!activeSocket || !activeSocket.connected) return;
        if (RoomService.getRoomBySocketId(socket.id)) return;

        const category = getCategoryForTimeControl(validKey);
        const targetElo = getCategoryRatingValue(safeUser, category);
        const botOpponent = BotService.createBotPlayer(safeUser?.username, targetElo, category);
        try {
          startMatchedGame(io, {
            timeControlKey: validKey,
            player1: safeUser,
            socket1: activeSocket,
            player2: botOpponent,
            socket2: null,
          });
        } catch (err) {
          activeSocket.emit(SOCKET_EVENTS.ROOM_ERROR, {
            message: err?.message || 'Could not start match',
          });
        }
      }, MATCHMAKING_FALLBACK_MS);

      queue.push(entry);
      console.log(`[Matchmaking] ${safeUser?.username || 'Player'} queued for ${validKey}`);
    })
  );

  socket.on(
    SOCKET_EVENTS.MATCHMAKING_LEAVE,
    safeSocketHandler(() => {
      removeSocketFromQueues(socket.id);
    })
  );

  socket.on('disconnect', () => {
    removeSocketFromQueues(socket.id);
  });
};
