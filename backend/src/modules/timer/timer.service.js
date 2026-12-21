import { SOCKET_EVENTS } from '../../shared/constants/events.js';
import { GAME_STATUS } from '../../shared/constants/game.js';
import { notifyLiveRoomsWatchers, publicPlayerView } from '../rooms/room.service.js';
import { GameHistoryService } from '../game/gameHistory.service.js';
import { notifyRoomPlayersPresence } from '../friends/friend.socket.js';

export const CAPTURE_ANIMATION_PAUSE_MS = 2850;

const clearPauseState = (room) => {
  if (room.timers.pauseTimeout) {
    clearTimeout(room.timers.pauseTimeout);
    room.timers.pauseTimeout = null;
  }
  room.timers.pausedUntil = null;
  room.timers.pauseMoveCount = null;
};

const isTimerPaused = (room) =>
  Boolean(room.timers.pausedUntil && Date.now() < room.timers.pausedUntil);

const emitTimerTick = (io, room) => {
  io.to(room.id).emit(SOCKET_EVENTS.TIMER_TICK, {
    whiteTime: room.timers.whiteTime,
    blackTime: room.timers.blackTime,
    activePlayer: room.timers.activePlayer,
    isPaused: isTimerPaused(room),
  });
};

const scheduleInterval = (io, room) => {
  if (room.timers.timerInterval) {
    clearInterval(room.timers.timerInterval);
  }

  room.timers.timerInterval = setInterval(() => {
    if (isTimerPaused(room)) {
      return;
    }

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

    emitTimerTick(io, room);
  }, 1000);
};

export const TimerService = {
  isPaused: isTimerPaused,

  startTimer: (io, room) => {
    clearPauseState(room);
    room.timers.activePlayer = room.chess.turn(); // 'w' or 'b'
    room.timers.lastMoveTime = Date.now();
    scheduleInterval(io, room);
  },

  switchTurn: (io, room, pauseMs = 0) => {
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
    clearPauseState(room);

    if (pauseMs > 0) {
      room.timers.pausedUntil = Date.now() + pauseMs;
      room.timers.pauseMoveCount = room.moves?.length ?? null;
      room.timers.pauseTimeout = setTimeout(() => {
        TimerService.resumeTimer(io, room);
      }, pauseMs);
    }

    // Broadcast immediate tick with updated increment and pause state
    emitTimerTick(io, room);
  },

  resumeTimer: (io, room) => {
    if (!room || (!room.timers.pausedUntil && !room.timers.pauseTimeout)) {
      return false;
    }

    if (room.status && room.status !== GAME_STATUS.IN_PROGRESS) {
      clearPauseState(room);
      return false;
    }

    clearPauseState(room);
    room.timers.lastMoveTime = Date.now();

    // Restart interval cleanly so the active player gets a full second on resume
    if (room.timers.timerInterval) {
      scheduleInterval(io, room);
    }

    emitTimerTick(io, room);
    return true;
  },

  resumeFromAnimation: (io, room, socketId, moveCount) => {
    if (!room || room.status !== GAME_STATUS.IN_PROGRESS) {
      return false;
    }
    if (!isTimerPaused(room)) {
      return false;
    }

    const activeColor = room.timers.activePlayer;
    const activePlayer = activeColor === 'w' ? room.white : room.black;
    if (!activePlayer || activePlayer.socketId !== socketId) {
      return false;
    }

    if (
      typeof moveCount === 'number' &&
      room.timers.pauseMoveCount !== null &&
      moveCount !== room.timers.pauseMoveCount
    ) {
      return false;
    }

    return TimerService.resumeTimer(io, room);
  },

  stopTimer: (room) => {
    if (!room) return;
    clearPauseState(room);
    if (room.pauseOfferTimeout) {
      clearTimeout(room.pauseOfferTimeout);
      room.pauseOfferTimeout = null;
    }
    room.pauseOfferFrom = null;
    if (room.voiceState) {
      room.voiceState = {
        w: { hasVoice: false, isMuted: true },
        b: { hasVoice: false, isMuted: true },
      };
    }
    if (room.timers.timerInterval) {
      clearInterval(room.timers.timerInterval);
      room.timers.timerInterval = null;
    }
    if (room.botMoveTimeout) {
      clearTimeout(room.botMoveTimeout);
      room.botMoveTimeout = null;
    }
    if (room.botActionTimeout) {
      clearTimeout(room.botActionTimeout);
      room.botActionTimeout = null;
    }
  },

  handleTimeout: (io, room, timedOutColor) => {
    TimerService.stopTimer(room);
    room.status = GAME_STATUS.TIMEOUT;

    const winner = timedOutColor === 'w' ? 'b' : 'w';
    const winnerUser = publicPlayerView(winner === 'w' ? room.white : room.black);

    io.to(room.id).emit(SOCKET_EVENTS.TIMER_TIMEOUT, {
      timedOutColor,
      winner,
      winnerUser,
    });

    const gameOverInfo = {
      matchId: room.matchId || null,
      status: GAME_STATUS.TIMEOUT,
      winner,
      winnerUser,
      reason: `${timedOutColor === 'w' ? 'White' : 'Black'} ran out of time!`,
    };

    io.to(room.id).emit(SOCKET_EVENTS.GAME_OVER, gameOverInfo);
    void GameHistoryService.recordFinishedGame(io, room, gameOverInfo);
    notifyLiveRoomsWatchers(io);
    notifyRoomPlayersPresence(io, room);
  },
};
