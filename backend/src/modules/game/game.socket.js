import { GameService } from './game.service.js';
import { RoomService } from '../rooms/room.service.js';
import { CAPTURE_ANIMATION_PAUSE_MS, TimerService } from '../timer/timer.service.js';
import { SOCKET_EVENTS } from '../../shared/constants/events.js';
import { formatRoomData } from '../rooms/room.socket.js';

export const registerGameHandlers = (io, socket) => {
  // Move execution
  socket.on(SOCKET_EVENTS.GAME_MOVE, ({ roomId, from, to, promotion }) => {
    const result = GameService.makeMove({ roomId, from, to, promotion, socketId: socket.id });

    if (result.error) {
      return socket.emit(SOCKET_EVENTS.ROOM_ERROR, { message: result.error });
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

    // If game ended, stop timers and broadcast Game Over
    if (gameOverInfo) {
      TimerService.stopTimer(room);
      io.to(roomId).emit(SOCKET_EVENTS.GAME_OVER, gameOverInfo);
    }
  });

  // Active turn player can resume the capture pause early (e.g., 3D toggle OFF or Skip clicked)
  socket.on(SOCKET_EVENTS.TIMER_RESUME, ({ roomId, moveCount }) => {
    const room = RoomService.getRoom(roomId);
    if (!room) return;
    TimerService.resumeFromAnimation(io, room, socket.id, moveCount);
  });

  // Resign
  socket.on(SOCKET_EVENTS.RESIGN, ({ roomId }) => {
    const result = GameService.resign({ roomId, socketId: socket.id });
    if (result.error) return;

    TimerService.stopTimer(result.room);
    io.to(roomId).emit(SOCKET_EVENTS.GAME_OVER, result.gameOverInfo);
  });

  // Draw Offer
  socket.on(SOCKET_EVENTS.DRAW_OFFER, ({ roomId }) => {
    const result = GameService.offerDraw({ roomId, socketId: socket.id });
    if (result.error) return;

    // Notify opponent
    socket.to(roomId).emit(SOCKET_EVENTS.DRAW_OFFER, {
      fromColor: result.fromColor,
    });
  });

  // Draw Accept
  socket.on(SOCKET_EVENTS.DRAW_ACCEPT, ({ roomId }) => {
    const result = GameService.acceptDraw({ roomId, socketId: socket.id });
    if (result.error) return;

    TimerService.stopTimer(result.room);
    io.to(roomId).emit(SOCKET_EVENTS.GAME_OVER, result.gameOverInfo);
  });

  // Draw Decline
  socket.on(SOCKET_EVENTS.DRAW_DECLINE, ({ roomId }) => {
    socket.to(roomId).emit(SOCKET_EVENTS.DRAW_DECLINE, {
      bySocketId: socket.id,
    });
  });

  // Rematch Offer
  socket.on(SOCKET_EVENTS.REMATCH_OFFER, ({ roomId }) => {
    socket.to(roomId).emit(SOCKET_EVENTS.REMATCH_OFFER, {
      fromSocketId: socket.id,
    });
  });

  // Rematch Accept
  socket.on(SOCKET_EVENTS.REMATCH_ACCEPT, ({ roomId }) => {
    const room = GameService.resetForRematch({ roomId });
    if (!room) return;

    TimerService.startTimer(io, room);
    io.to(roomId).emit(SOCKET_EVENTS.GAME_START, {
      room: formatRoomData(room),
      message: 'Rematch started with swapped colors!',
    });
  });
};
