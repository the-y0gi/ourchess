import { SOCKET_EVENTS } from '../../shared/constants/events.js';
import { GAME_STATUS } from '../../shared/constants/game.js';

export const TimerService = {
  startTimer: (io, room) => {
    if (room.timers.timerInterval) {
      clearInterval(room.timers.timerInterval);
    }

    room.timers.activePlayer = room.chess.turn(); // 'w' or 'b'
    room.timers.lastMoveTime = Date.now();

    room.timers.timerInterval = setInterval(() => {
      const active = room.timers.activePlayer;

      if (active === 'w') {
        room.timers.whiteTime = Math.max(0, room.timers.whiteTime - 1);
        if (room.timers.whiteTime === 0) {
          TimerService.handleTimeout(io, room, 'w');
        }
      } else {
        room.timers.blackTime = Math.max(0, room.timers.blackTime - 1);
        if (room.timers.blackTime === 0) {
          TimerService.handleTimeout(io, room, 'b');
        }
      }

      // Broadcast tick every second to the room
      io.to(room.id).emit(SOCKET_EVENTS.TIMER_TICK, {
        whiteTime: room.timers.whiteTime,
        blackTime: room.timers.blackTime,
        activePlayer: room.timers.activePlayer,
      });
    }, 1000);
  },

  switchTurn: (io, room) => {
    // Add increment if time control has one
    const increment = room.timeControl?.increment || 0;
    const previousPlayer = room.timers.activePlayer;

    if (previousPlayer === 'w') {
      room.timers.whiteTime += increment;
    } else {
      room.timers.blackTime += increment;
    }

    // Switch active player to new chess turn
    room.timers.activePlayer = room.chess.turn();
    room.timers.lastMoveTime = Date.now();

    // Broadcast immediate tick with updated increment
    io.to(room.id).emit(SOCKET_EVENTS.TIMER_TICK, {
      whiteTime: room.timers.whiteTime,
      blackTime: room.timers.blackTime,
      activePlayer: room.timers.activePlayer,
    });
  },

  stopTimer: (room) => {
    if (room.timers.timerInterval) {
      clearInterval(room.timers.timerInterval);
      room.timers.timerInterval = null;
    }
  },

  handleTimeout: (io, room, timedOutColor) => {
    TimerService.stopTimer(room);
    room.status = GAME_STATUS.TIMEOUT;

    const winner = timedOutColor === 'w' ? 'b' : 'w';
    const winnerUser = winner === 'w' ? room.white : room.black;

    io.to(room.id).emit(SOCKET_EVENTS.TIMER_TIMEOUT, {
      timedOutColor,
      winner,
      winnerUser,
    });

    io.to(room.id).emit(SOCKET_EVENTS.GAME_OVER, {
      status: GAME_STATUS.TIMEOUT,
      winner,
      winnerUser,
      reason: `${timedOutColor === 'w' ? 'White' : 'Black'} ran out of time!`,
    });
  },
};
