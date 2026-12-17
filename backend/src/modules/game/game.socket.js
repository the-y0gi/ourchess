import { GameService } from './game.service.js';
import { GameHistoryService } from './gameHistory.service.js';
import { GamePauseService } from './gamePause.service.js';
import { PresenceService } from '../friends/presence.service.js';
import { RoomService, formatRoomData, notifyLiveRoomsWatchers } from '../rooms/room.service.js';
import { CAPTURE_ANIMATION_PAUSE_MS, TimerService } from '../timer/timer.service.js';
import { BotService } from '../bot/bot.service.js';
import { SOCKET_EVENTS } from '../../shared/constants/events.js';
import { safeSocketHandler } from '../../shared/utils/socketHandler.js';
import { notifyRoomPlayersPresence } from '../friends/friend.socket.js';

export const executeMoveAndBroadcast = (io, { roomId, from, to, promotion, socketId }) => {
  const result = GameService.makeMove({ roomId, from, to, promotion, socketId });
  if (result.error) {
    return result;
  }

  const { room, move, captureInfo, gameOverInfo, fen, turn, isCheck } = result;
  const pauseMs = captureInfo && !gameOverInfo ? CAPTURE_ANIMATION_PAUSE_MS : 0;

  // Switch timer turn on valid move (pausing briefly during live 3D capture animation)
  TimerService.switchTurn(io, room, pauseMs);

  // Broadcast valid move to everyone in room (both players + spectators)
  io.to(roomId).emit(SOCKET_EVENTS.GAME_MOVE_MADE, {
    move,
    fen,
    turn,
    isCheck,
    captureInfo, // Crucial for 3D showdown trigger!
    capturedPieces: room.capturedPieces,
    timers: {
      whiteTime: room.timers.whiteTime,
      blackTime: room.timers.blackTime,
      activePlayer: room.timers.activePlayer,
      isPaused: TimerService.isPaused(room),
      moveCount: room.moves.length,
    },
  });

  if (gameOverInfo) {
    TimerService.stopTimer(room);
    BotService.clearRoomBot(room);
    io.to(roomId).emit(SOCKET_EVENTS.GAME_OVER, gameOverInfo);
    void GameHistoryService.recordFinishedGame(io, room, gameOverInfo);
    notifyRoomPlayersPresence(io, room);
  } else {
    BotService.scheduleMoveIfBotTurn(io, room, executeMoveAndBroadcast, pauseMs);
  }
  notifyLiveRoomsWatchers(io);

  return result;
};

export const registerGameHandlers = (io, socket) => {
  // Move execution
  socket.on(
    SOCKET_EVENTS.GAME_MOVE,
    safeSocketHandler(({ roomId, from, to, promotion }) => {
      const result = executeMoveAndBroadcast(io, {
        roomId,
        from,
        to,
        promotion,
        socketId: socket.id,
      });

      if (result.error) {
        return socket.emit(SOCKET_EVENTS.ROOM_ERROR, { message: result.error });
      }
    })
  );

  // Active turn player can resume the capture pause early (e.g., 3D toggle OFF or Skip clicked)
  socket.on(
    SOCKET_EVENTS.TIMER_RESUME,
    safeSocketHandler(({ roomId, moveCount }) => {
      if (typeof roomId !== 'string') return;
      const room = RoomService.getRoom(roomId);
      if (!room) return;
      const resumed = TimerService.resumeFromAnimation(io, room, socket.id, moveCount);
      if (resumed) {
        BotService.scheduleMoveIfBotTurn(io, room, executeMoveAndBroadcast, 0);
      }
    })
  );

  // Resign
  socket.on(
    SOCKET_EVENTS.RESIGN,
    safeSocketHandler(({ roomId }) => {
      if (typeof roomId !== 'string') return;
      const result = GameService.resign({ roomId, socketId: socket.id });
      if (result.error) return;

      TimerService.stopTimer(result.room);
      BotService.clearRoomBot(result.room);
      io.to(roomId).emit(SOCKET_EVENTS.GAME_OVER, result.gameOverInfo);
      void GameHistoryService.recordFinishedGame(io, result.room, result.gameOverInfo);
      notifyLiveRoomsWatchers(io);
      notifyRoomPlayersPresence(io, result.room);
    })
  );

  // Draw Offer (sent strictly to opponent player, or handled by bot opponent)
  socket.on(
    SOCKET_EVENTS.DRAW_OFFER,
    safeSocketHandler(({ roomId }) => {
      if (typeof roomId !== 'string') return;
      const result = GameService.offerDraw({ roomId, socketId: socket.id });
      if (result.error) return;

      const opponent = GameService.getOpponentSeat(result.room, result.fromColor);
      if (opponent?.isBot) {
        BotService.handleDrawOffer(io, result.room);
        return;
      }

      if (result.targetSocketId) {
        io.to(result.targetSocketId).emit(SOCKET_EVENTS.DRAW_OFFER, {
          fromColor: result.fromColor,
        });
      }
    })
  );

  // Draw Accept
  socket.on(
    SOCKET_EVENTS.DRAW_ACCEPT,
    safeSocketHandler(({ roomId }) => {
      if (typeof roomId !== 'string') return;
      const result = GameService.acceptDraw({ roomId, socketId: socket.id });
      if (result.error) return;

      TimerService.stopTimer(result.room);
      BotService.clearRoomBot(result.room);
      io.to(roomId).emit(SOCKET_EVENTS.GAME_OVER, result.gameOverInfo);
      void GameHistoryService.recordFinishedGame(io, result.room, result.gameOverInfo);
      notifyLiveRoomsWatchers(io);
      notifyRoomPlayersPresence(io, result.room);
    })
  );

  // Draw Decline
  socket.on(
    SOCKET_EVENTS.DRAW_DECLINE,
    safeSocketHandler(({ roomId }) => {
      if (typeof roomId !== 'string') return;
      const result = GameService.declineDraw({ roomId, socketId: socket.id });
      if (result.error || !result.targetSocketId) return;

      io.to(result.targetSocketId).emit(SOCKET_EVENTS.DRAW_DECLINE, {
        bySocketId: socket.id,
      });
    })
  );

  // Rematch Offer
  socket.on(
    SOCKET_EVENTS.REMATCH_OFFER,
    safeSocketHandler(({ roomId }) => {
      if (typeof roomId !== 'string') return;
      const result = GameService.offerRematch({ roomId, socketId: socket.id });
      if (result.error) return;

      const room = RoomService.getRoom(roomId);
      const opponent = GameService.getOpponentSeat(room, result.fromColor);
      if (opponent?.isBot) {
        BotService.handleRematchOffer(io, room, formatRoomData, executeMoveAndBroadcast);
        return;
      }

      if (result.targetSocketId) {
        io.to(result.targetSocketId).emit(SOCKET_EVENTS.REMATCH_OFFER, {
          fromSocketId: socket.id,
          fromColor: result.fromColor,
        });
      }
    })
  );

  // Rematch Accept
  socket.on(
    SOCKET_EVENTS.REMATCH_ACCEPT,
    safeSocketHandler(({ roomId }) => {
      if (typeof roomId !== 'string') return;
      const room = GameService.resetForRematch({ roomId, socketId: socket.id });
      if (!room) return;

      TimerService.startTimer(io, room);
      io.to(roomId).emit(SOCKET_EVENTS.GAME_START, {
        room: formatRoomData(room),
        message: 'Rematch started with swapped colors!',
      });
      notifyLiveRoomsWatchers(io);
      notifyRoomPlayersPresence(io, room);
    })
  );

  // Mutual Friend Pause Offer (verified accepted friends only)
  socket.on(
    SOCKET_EVENTS.PAUSE_OFFER,
    safeSocketHandler(async ({ roomId } = {}, ack) => {
      const reply = (res) => {
        if (typeof ack === 'function') ack(res);
      };

      if (typeof roomId !== 'string') {
        return reply({ ok: false, error: 'Invalid room ID.' });
      }
      const room = RoomService.getRoom(roomId);
      if (!room) {
        return reply({ ok: false, error: 'Room not found.' });
      }

      const fromColor = GameService.getPlayerColor(room, socket.id);
      if (!fromColor) {
        return reply({ ok: false, error: 'Only seated players can request pause.' });
      }

      const eligibility = await GamePauseService.assertCanPauseRoom(room);
      if (!eligibility.ok) {
        socket.emit(SOCKET_EVENTS.ROOM_ERROR, { message: eligibility.error });
        return reply({ ok: false, error: eligibility.error });
      }

      if (room.pauseOfferFrom) {
        const msg = 'A pause request is already waiting for a response.';
        socket.emit(SOCKET_EVENTS.ROOM_ERROR, { message: msg });
        return reply({ ok: false, error: msg });
      }

      room.pauseOfferFrom = fromColor;
      if (room.pauseOfferTimeout) {
        clearTimeout(room.pauseOfferTimeout);
      }

      const senderSeat = fromColor === 'w' ? room.white : room.black;
      const opponentSeat = GameService.getOpponentSeat(room, fromColor);
      const targetSocketId = GameService.getOpponentSocketId(room, fromColor);
      const recipientSockets = new Set();
      if (targetSocketId && targetSocketId !== socket.id) {
        recipientSockets.add(targetSocketId);
      }
      for (const sid of PresenceService.getUserSocketIds(opponentSeat?.id)) {
        if (sid !== socket.id) {
          recipientSockets.add(sid);
        }
      }

      if (recipientSockets.size === 0) {
        room.pauseOfferFrom = null;
        const msg = 'Your friend is currently disconnected from the room.';
        socket.emit(SOCKET_EVENTS.ROOM_ERROR, { message: msg });
        return reply({ ok: false, error: msg });
      }

      room.pauseOfferTimeout = setTimeout(() => {
        const liveRoom = RoomService.getRoom(roomId);
        if (!liveRoom || liveRoom.pauseOfferFrom !== fromColor) return;
        liveRoom.pauseOfferFrom = null;
        liveRoom.pauseOfferTimeout = null;
        const initiatorSeat = fromColor === 'w' ? liveRoom.white : liveRoom.black;
        const timeoutPayload = { roomId, reason: 'Pause request timed out.' };
        if (initiatorSeat?.socketId) {
          io.to(initiatorSeat.socketId).emit(SOCKET_EVENTS.PAUSE_DECLINE, timeoutPayload);
        }
        if (initiatorSeat?.id) {
          PresenceService.emitToUser(io, initiatorSeat.id, SOCKET_EVENTS.PAUSE_DECLINE, timeoutPayload);
        }
      }, 30_000);

      const offerPayload = {
        roomId,
        fromColor,
        fromUsername: senderSeat?.username || 'Your friend',
      };
      for (const sid of recipientSockets) {
        io.to(sid).emit(SOCKET_EVENTS.PAUSE_OFFER, offerPayload);
      }
      return reply({ ok: true });
    })
  );

  // Mutual Friend Pause Accept -> freezes clocks, saves PAUSED snapshot to MongoDB
  socket.on(
    SOCKET_EVENTS.PAUSE_ACCEPT,
    safeSocketHandler(async ({ roomId } = {}) => {
      if (typeof roomId !== 'string') return;
      const room = RoomService.getRoom(roomId);
      if (!room || !room.pauseOfferFrom) return;

      const accepterColor = GameService.getPlayerColor(room, socket.id);
      if (!accepterColor || accepterColor === room.pauseOfferFrom) return;

      if (room.pauseOfferTimeout) {
        clearTimeout(room.pauseOfferTimeout);
        room.pauseOfferTimeout = null;
      }

      const saved = await GamePauseService.savePausedGame(io, room, socket.data?.user?.id);
      if (saved?.error) {
        room.pauseOfferFrom = null;
        return io.to(roomId).emit(SOCKET_EVENTS.ROOM_ERROR, { message: saved.error });
      }

      if (room.cleanupTimeout) {
        clearTimeout(room.cleanupTimeout);
      }
      room.cleanupTimeout = setTimeout(() => {
        const live = RoomService.getRoom(roomId);
        if (live && live.status === 'PAUSED') {
          RoomService.deleteRoom(roomId);
        }
      }, 15_000);
    })
  );

  // Mutual Friend Pause Decline
  socket.on(
    SOCKET_EVENTS.PAUSE_DECLINE,
    safeSocketHandler(({ roomId } = {}) => {
      if (typeof roomId !== 'string') return;
      const room = RoomService.getRoom(roomId);
      if (!room || !room.pauseOfferFrom) return;

      const declinerColor = GameService.getPlayerColor(room, socket.id);
      if (!declinerColor || declinerColor === room.pauseOfferFrom) return;

      if (room.pauseOfferTimeout) {
        clearTimeout(room.pauseOfferTimeout);
        room.pauseOfferTimeout = null;
      }
      room.pauseOfferFrom = null;

      const opponentSeat = GameService.getOpponentSeat(room, declinerColor);
      const targetSocketId = GameService.getOpponentSocketId(room, declinerColor);
      const sentSockets = new Set();
      const declinePayload = {
        roomId,
        bySocketId: socket.id,
        reason: 'Pause request declined.',
      };
      if (targetSocketId && targetSocketId !== socket.id) {
        sentSockets.add(targetSocketId);
      }
      for (const sid of PresenceService.getUserSocketIds(opponentSeat?.id)) {
        if (sid !== socket.id) {
          sentSockets.add(sid);
        }
      }
      for (const sid of sentSockets) {
        io.to(sid).emit(SOCKET_EVENTS.PAUSE_DECLINE, declinePayload);
      }
    })
  );
};
