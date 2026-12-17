import { GameService } from './game.service.js';
import { GameHistoryService } from './gameHistory.service.js';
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
};
