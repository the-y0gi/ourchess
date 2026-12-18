import { Chess } from 'chess.js';
import { v4 as uuidv4 } from 'uuid';
import { Worker } from 'node:worker_threads';
import {
  GAME_STATUS,
  RATING_FLOOR,
  getDefaultRatingForCategory,
  normalizeCategoryRatings,
} from '../../shared/constants/game.js';
import { SOCKET_EVENTS } from '../../shared/constants/events.js';
import { RoomService, notifyLiveRoomsWatchers, publicPlayerView } from '../rooms/room.service.js';
import { GameService } from '../game/game.service.js';
import { GameHistoryService } from '../game/gameHistory.service.js';
import { TimerService } from '../timer/timer.service.js';
import { notifyRoomPlayersPresence } from '../friends/friend.socket.js';
import { analyzePosition } from './botEngine.js';

const PLAYER_HANDLES = [
  'Aarav',
  'Rohan',
  'Kabir',
  'Vihaan',
  'Ishaan',
  'Neha',
  'Aditya',
  'Dev',
  'Riya',
  'Aryan',
  'Samir',
  'Zoya',
  'Kunal',
  'Meera',
  'Tanya',
  'Arjun',
  'Nikhil',
  'Pooja',
  'Siddharth',
  'Varun',
  'Ananya',
  'Manav',
  'Priya',
  'Yash',
  'Harsh',
  'Sneha',
  'Vikram',
  'Kavya',
  'Nitin',
  'Diya',
  'Pranav',
  'Shreya',
];

const randInt = (min, max) => Math.floor(Math.random() * (max - min + 1)) + min;

const generateOpponentName = (avoidName = '') => {
  const avoidLower = typeof avoidName === 'string' ? avoidName.trim().toLowerCase() : '';
  for (let attempt = 0; attempt < 12; attempt++) {
    const base = PLAYER_HANDLES[Math.floor(Math.random() * PLAYER_HANDLES.length)];
    const style = randInt(0, 4);
    let candidate = base;
    if (style === 0) candidate = `${base}_${randInt(10, 99)}`;
    else if (style === 1) candidate = `${base}${randInt(2, 99)}`;
    else if (style === 2) candidate = `${base.toLowerCase()}.e4`;
    else if (style === 3) candidate = `${base}Chess`;
    else candidate = `${base}_${['k', 'r', 'x', 'v', 'm'][randInt(0, 4)]}`;

    if (candidate.toLowerCase() !== avoidLower) {
      return candidate;
    }
  }
  return `Karan_${randInt(100, 999)}`;
};

// Lightweight persistent worker pool so multi-hundred-millisecond deep searches never stall Socket.IO/WebRTC
const WORKER_POOL_SIZE = 2;
const WORKER_URL = new URL('./botWorker.js', import.meta.url);
const workerPool = [];
let nextJobId = 1;

const createWorkerSlot = () => {
  const worker = new Worker(WORKER_URL);
  const slot = {
    worker,
    pending: new Map(),
    dead: false,
  };

  worker.unref();

  worker.on('message', ({ id, result, error }) => {
    const job = slot.pending.get(id);
    if (!job) return;
    slot.pending.delete(id);
    clearTimeout(job.timer);
    if (slot.pending.size === 0) {
      worker.unref();
    }
    if (error) {
      job.reject(new Error(error));
    } else {
      job.resolve(result);
    }
  });

  const handleWorkerFailure = (err) => {
    slot.dead = true;
    for (const [id, job] of slot.pending.entries()) {
      clearTimeout(job.timer);
      job.reject(err || new Error('Bot worker terminated unexpectedly'));
      slot.pending.delete(id);
    }
    const idx = workerPool.indexOf(slot);
    if (idx !== -1) workerPool.splice(idx, 1);
  };

  worker.on('error', handleWorkerFailure);
  worker.on('exit', (code) => {
    if (code !== 0 || slot.pending.size > 0) {
      handleWorkerFailure(new Error(`Bot worker exited with code ${code}`));
    }
  });

  return slot;
};

const getLeastBusyWorker = () => {
  while (workerPool.length < WORKER_POOL_SIZE) {
    workerPool.push(createWorkerSlot());
  }
  let chosen = workerPool[0];
  for (let i = 1; i < workerPool.length; i++) {
    if (workerPool[i].pending.size < chosen.pending.size) {
      chosen = workerPool[i];
    }
  }
  return chosen;
};

const MAX_WORKER_QUEUE_PER_SLOT = 20;

const runSearchInWorker = (fen, options) => {
  let slot;
  try {
    slot = getLeastBusyWorker();
  } catch {
    return Promise.resolve(analyzePosition(fen, options));
  }

  if (slot.pending.size >= MAX_WORKER_QUEUE_PER_SLOT) {
    return Promise.resolve(
      analyzePosition(fen, { ...options, timeBudgetMs: Math.min(180, options?.timeBudgetMs || 180) })
    );
  }

  return new Promise((resolve, reject) => {
    const id = nextJobId++;
    const safetyMs = Math.max(1800, (options?.timeBudgetMs || 800) + 1400);
    const timer = setTimeout(() => {
      slot.pending.delete(id);
      if (slot.pending.size === 0) {
        slot.worker.unref();
      }
      // Terminate stalled worker and replace lazily next request
      slot.worker.terminate().catch(() => {});
      const idx = workerPool.indexOf(slot);
      if (idx !== -1) workerPool.splice(idx, 1);
      resolve(analyzePosition(fen, { ...options, timeBudgetMs: Math.min(250, options?.timeBudgetMs || 250) }));
    }, safetyMs);

    slot.worker.ref();
    slot.pending.set(id, { resolve, reject, timer });
    slot.worker.postMessage({ id, fen, options });
  }).catch(() => analyzePosition(fen, { ...options, timeBudgetMs: Math.min(250, options?.timeBudgetMs || 250) }));
};

const extractHistoryFens = (room) => {
  if (!room?.moves || room.moves.length === 0) return [];
  const startIdx = Math.max(0, room.moves.length - 48);
  const fens = [];
  if (startIdx === 0) {
    fens.push('rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1');
  }
  for (let i = startIdx; i < room.moves.length - 1; i++) {
    if (room.moves[i]?.fen) {
      fens.push(room.moves[i].fen);
    }
  }
  return fens;
};

const matchLegalMove = (chess, candidate) => {
  const legalMoves = chess.moves({ verbose: true });
  if (legalMoves.length === 0) return null;
  if (!candidate) return legalMoves[0];

  const match = legalMoves.find(
    (m) =>
      m.from === candidate.from &&
      m.to === candidate.to &&
      (!m.promotion || m.promotion === (candidate.promotion || 'q'))
  );
  return match || legalMoves[0];
};

const computeSearchBudgetMs = (room, botColor) => {
  const remaining =
    botColor === 'w' ? room?.timers?.whiteTime ?? 600 : room?.timers?.blackTime ?? 600;
  const totalBudget = room?.timeControl?.timeInSeconds || 600;

  if (remaining <= 5) return 100;
  if (remaining <= 12) return 200;
  if (remaining <= 25) return 360;
  if (totalBudget <= 60) return 380;
  if (totalBudget <= 180) return 620;
  if (totalBudget <= 300) return 850;
  return 1000;
};

export const BotService = {
  createBotPlayer: (avoidUsername = '', targetElo = null, category = 'blitz') => {
    const fallbackElo = getDefaultRatingForCategory(category);
    const baseElo =
      typeof targetElo === 'number' && Number.isFinite(targetElo) ? targetElo : fallbackElo;
    const spread = Math.floor(Math.random() * 131) - 65;
    const eloRating = Math.max(RATING_FLOOR, Math.round(baseElo + spread));
    const ratings = normalizeCategoryRatings({
      bullet: category === 'bullet' ? eloRating : getDefaultRatingForCategory('bullet'),
      blitz: category === 'blitz' ? eloRating : getDefaultRatingForCategory('blitz'),
      rapid: category === 'rapid' ? eloRating : getDefaultRatingForCategory('rapid'),
    });
    return {
      id: `p_${uuidv4().slice(0, 12)}`,
      username: generateOpponentName(avoidUsername),
      socketId: `s_${uuidv4().slice(0, 16)}`,
      eloRating,
      ratings,
      isGuest: true,
      isBot: true,
      connected: true,
    };
  },

  getBotSeat: (room) => {
    if (!room) return null;
    if (room.white?.isBot) return { color: 'w', player: room.white };
    if (room.black?.isBot) return { color: 'b', player: room.black };
    return null;
  },

  isHumanParticipantConnected: (room) => {
    if (!room) return false;
    const whiteHuman = Boolean(room.white?.connected && !room.white?.isBot);
    const blackHuman = Boolean(room.black?.connected && !room.black?.isBot);
    return whiteHuman || blackHuman || (room.spectators?.length || 0) > 0;
  },

  clearRoomBot: (room) => {
    if (!room) return;
    room.botTurnToken = (room.botTurnToken || 0) + 1;
    room.botSearchCache = null;
    if (room.botMoveTimeout) {
      clearTimeout(room.botMoveTimeout);
      room.botMoveTimeout = null;
    }
    if (room.botActionTimeout) {
      clearTimeout(room.botActionTimeout);
      room.botActionTimeout = null;
    }
  },

  shutdownWorkers: async () => {
    const slots = workerPool.splice(0, workerPool.length);
    await Promise.all(
      slots.map(async (slot) => {
        for (const [, job] of slot.pending.entries()) {
          clearTimeout(job.timer);
        }
        slot.pending.clear();
        await slot.worker.terminate();
      })
    );
  },

  chooseBestMove: (fenOrChess, options = {}) => {
    const chess =
      typeof fenOrChess === 'string' ? new Chess(fenOrChess) : new Chess(fenOrChess.fen());
    const legalMoves = chess.moves({ verbose: true });
    if (legalMoves.length === 0) return null;
    if (legalMoves.length === 1) return legalMoves[0];

    const result = analyzePosition(chess.fen(), {
      timeBudgetMs: 850,
      useOpeningBook: true,
      ...options,
    });
    const matched = matchLegalMove(chess, result);
    if (!matched) return null;
    return {
      ...matched,
      score: result?.score ?? 0,
      depth: result?.depth ?? 0,
      fromBook: Boolean(result?.fromBook),
    };
  },

  chooseBestMoveAsync: async (fenOrChess, options = {}) => {
    const chess =
      typeof fenOrChess === 'string' ? new Chess(fenOrChess) : new Chess(fenOrChess.fen());
    const legalMoves = chess.moves({ verbose: true });
    if (legalMoves.length === 0) return null;
    if (legalMoves.length === 1) {
      return {
        ...legalMoves[0],
        score: 0,
        depth: 1,
        fromBook: false,
      };
    }

    const result = await runSearchInWorker(chess.fen(), {
      timeBudgetMs: 900,
      useOpeningBook: true,
      ...options,
    });
    const matched = matchLegalMove(chess, result);
    if (!matched) return null;
    return {
      ...matched,
      score: result?.score ?? 0,
      depth: result?.depth ?? 0,
      fromBook: Boolean(result?.fromBook),
    };
  },

  computeThinkDelayMs: (room, botColor, extraPauseMs = 0, context = {}) => {
    const remaining =
      botColor === 'w' ? room?.timers?.whiteTime ?? 600 : room?.timers?.blackTime ?? 600;
    const totalBudget = room?.timeControl?.timeInSeconds || 600;
    const moveCount = room?.moves?.length || 0;
    const legalMoveCount = context.legalMoveCount ?? 20;
    const isOnlyMove = legalMoveCount <= 1;
    const isObviousRecapture = Boolean(context.isObviousRecapture);
    const isFromBook = Boolean(context.isFromBook);

    let baseMs;
    if (remaining <= 5) {
      baseMs = randInt(240, 480);
    } else if (remaining <= 12) {
      baseMs = randInt(480, 950);
    } else if (remaining <= 25) {
      baseMs = randInt(850, Math.min(1800, Math.max(950, remaining * 58)));
    } else if (isOnlyMove) {
      baseMs = totalBudget <= 120 ? randInt(480, 880) : randInt(900, 1700);
    } else if (isObviousRecapture) {
      if (totalBudget <= 60) baseMs = randInt(650, 1250);
      else if (totalBudget <= 180) baseMs = randInt(950, 1850);
      else if (totalBudget <= 300) baseMs = randInt(1250, 2350);
      else baseMs = randInt(1600, 2950);
    } else if (totalBudget <= 60) {
      baseMs = moveCount < 6 ? randInt(750, 1450) : randInt(1100, 2250);
    } else if (totalBudget <= 180) {
      if (moveCount < 6) baseMs = randInt(1400, 2600);
      else if (moveCount < 14) baseMs = randInt(1850, 3550);
      else if (remaining > 60 && Math.random() < 0.16) baseMs = randInt(4400, 6200);
      else baseMs = randInt(2200, 4400);
    } else if (totalBudget <= 300) {
      if (moveCount < 6) baseMs = randInt(1900, 3500);
      else if (moveCount < 14) baseMs = randInt(2500, 4700);
      else if (remaining > 95 && Math.random() < 0.18) baseMs = randInt(6000, 8600);
      else baseMs = randInt(3050, 6000);
    } else {
      if (moveCount < 2) {
        baseMs = randInt(2400, 4200);
      } else if (isFromBook || moveCount < 10) {
        baseMs = randInt(2800, 5200);
      } else if (moveCount >= 44 && legalMoveCount < 18) {
        baseMs = randInt(3050, 6200);
      } else if (remaining > 150 && Math.random() < 0.2) {
        baseMs = randInt(7800, 11800);
      } else {
        baseMs = randInt(3800, 7800);
      }
    }

    if (remaining > 12) {
      baseMs = Math.min(baseMs, Math.max(850, remaining * 135));
    }

    return baseMs + extraPauseMs;
  },

  scheduleMoveIfBotTurn: (io, room, executeMoveFn, extraPauseMs = 0) => {
    if (!room) return;
    const seat = BotService.getBotSeat(room);
    if (!seat) return;

    if (room.botMoveTimeout) {
      clearTimeout(room.botMoveTimeout);
      room.botMoveTimeout = null;
    }

    if (room.status !== GAME_STATUS.IN_PROGRESS) return;
    if (room.chess.turn() !== seat.color) return;

    const legalMoves = room.chess.moves({ verbose: true });
    if (legalMoves.length === 0) return;

    const expectedFen = room.chess.fen();
    const targetRoomId = room.id;
    const turnToken = (room.botTurnToken = (room.botTurnToken || 0) + 1);
    const lastMove = room.moves?.[room.moves.length - 1] || null;
    const pauseWait = TimerService.isPaused(room)
      ? Math.max(0, room.timers.pausedUntil - Date.now())
      : 0;
    const minExtraMs = Math.max(extraPauseMs, pauseWait);

    // Start background worker calculation immediately (or reuse cached search if same FEN from TIMER_RESUME)
    let searchCache = room.botSearchCache;
    if (!searchCache || searchCache.fen !== expectedFen) {
      const searchPromise = BotService.chooseBestMoveAsync(room.chess, {
        historyFens: extractHistoryFens(room),
        timeBudgetMs: computeSearchBudgetMs(room, seat.color),
        useOpeningBook: true,
      });
      searchCache = {
        fen: expectedFen,
        startedAt: Date.now(),
        promise: searchPromise,
      };
      room.botSearchCache = searchCache;
    }

    const effectiveStartedAt =
      extraPauseMs === 0 && pauseWait === 0 ? searchCache.startedAt : Date.now();

    searchCache.promise
      .then((chosenMove) => {
        const liveRoom = RoomService.getRoom(targetRoomId);
        if (!liveRoom || liveRoom.botTurnToken !== turnToken) return;
        if (liveRoom.status !== GAME_STATUS.IN_PROGRESS) return;
        if (liveRoom.chess.fen() !== expectedFen) return;

        const liveSeat = BotService.getBotSeat(liveRoom);
        if (!liveSeat || liveRoom.chess.turn() !== liveSeat.color) return;

        const verifiedMove = matchLegalMove(liveRoom.chess, chosenMove);
        if (!verifiedMove) return;

        const isObviousRecapture = Boolean(lastMove?.captured && verifiedMove.to === lastMove.to);
        const thinkMs = BotService.computeThinkDelayMs(liveRoom, liveSeat.color, 0, {
          legalMoveCount: legalMoves.length,
          isObviousRecapture,
          isFromBook: Boolean(chosenMove?.fromBook),
        });

        const pauseNow = TimerService.isPaused(liveRoom)
          ? Math.max(0, liveRoom.timers.pausedUntil - Date.now() + 250)
          : 0;
        const targetWaitMs = Math.max(minExtraMs, thinkMs);
        const elapsedMs = Date.now() - effectiveStartedAt;
        const remainingDelayMs = Math.max(pauseNow, targetWaitMs - elapsedMs, 0);

        liveRoom.botMoveTimeout = setTimeout(() => {
          const finalRoom = RoomService.getRoom(targetRoomId);
          if (!finalRoom || finalRoom.botTurnToken !== turnToken) return;
          finalRoom.botMoveTimeout = null;

          if (finalRoom.status !== GAME_STATUS.IN_PROGRESS) return;
          if (!BotService.isHumanParticipantConnected(finalRoom)) return;
          if (finalRoom.chess.fen() !== expectedFen) return;

          const latestSeat = BotService.getBotSeat(finalRoom);
          if (!latestSeat || finalRoom.chess.turn() !== latestSeat.color) return;

          if (TimerService.isPaused(finalRoom)) {
            const remainingPause = Math.max(250, finalRoom.timers.pausedUntil - Date.now() + 250);
            BotService.scheduleMoveIfBotTurn(io, finalRoom, executeMoveFn, remainingPause);
            return;
          }

          finalRoom.botSearchCache = null;
          executeMoveFn(io, {
            roomId: finalRoom.id,
            from: verifiedMove.from,
            to: verifiedMove.to,
            promotion: verifiedMove.promotion || 'q',
            socketId: latestSeat.player.socketId,
          });
        }, remainingDelayMs);
      })
      .catch((err) => {
        console.error('[BotService] Failed to schedule bot move:', err);
      });
  },

  handleHumanRoomJoined: (io, room, executeMoveFn) => {
    if (!room || !room.awaitingInitialJoin) return;
    room.awaitingInitialJoin = false;
    BotService.scheduleMoveIfBotTurn(io, room, executeMoveFn, 0);
  },

  handleDrawOffer: (io, room) => {
    const seat = BotService.getBotSeat(room);
    if (!seat) return;

    if (room.botActionTimeout) {
      clearTimeout(room.botActionTimeout);
      room.botActionTimeout = null;
    }

    const targetRoomId = room.id;
    room.botActionTimeout = setTimeout(async () => {
      const liveRoom = RoomService.getRoom(targetRoomId);
      if (!liveRoom || liveRoom.status !== GAME_STATUS.IN_PROGRESS || !liveRoom.drawOfferFrom) {
        return;
      }
      liveRoom.botActionTimeout = null;

      const liveSeat = BotService.getBotSeat(liveRoom);
      if (!liveSeat || liveRoom.drawOfferFrom === liveSeat.color) return;

      let evalScore = 0;
      try {
        const analysis = await BotService.chooseBestMoveAsync(liveRoom.chess, {
          historyFens: extractHistoryFens(liveRoom),
          timeBudgetMs: 240,
          useOpeningBook: false,
        });
        evalScore = analysis?.score ?? 0;
      } catch {
        evalScore = 0;
      }

      // Refresh room state after async eval check
      const afterRoom = RoomService.getRoom(targetRoomId);
      if (!afterRoom || afterRoom.status !== GAME_STATUS.IN_PROGRESS || !afterRoom.drawOfferFrom) {
        return;
      }
      const afterSeat = BotService.getBotSeat(afterRoom);
      if (!afterSeat || afterRoom.drawOfferFrom === afterSeat.color) return;

      const movesPlayed = afterRoom.moves?.length || 0;
      const shouldAccept =
        (movesPlayed >= 36 && evalScore <= -140) || (movesPlayed >= 74 && evalScore <= 10);

      if (shouldAccept) {
        const result = GameService.acceptDraw({
          roomId: afterRoom.id,
          socketId: afterSeat.player.socketId,
        });
        if (!result.error) {
          TimerService.stopTimer(result.room);
          BotService.clearRoomBot(result.room);
          io.to(afterRoom.id).emit(SOCKET_EVENTS.GAME_OVER, result.gameOverInfo);
          void GameHistoryService.recordFinishedGame(io, result.room, result.gameOverInfo);
          notifyRoomPlayersPresence(io, result.room);
        }
      } else {
        const result = GameService.declineDraw({
          roomId: afterRoom.id,
          socketId: afterSeat.player.socketId,
        });
        if (!result.error && result.targetSocketId) {
          io.to(result.targetSocketId).emit(SOCKET_EVENTS.DRAW_DECLINE, {
            bySocketId: afterSeat.player.socketId,
          });
        }
      }
    }, randInt(1250, 2250));
  },

  handleRematchOffer: (io, room, formatRoomFn, executeMoveFn) => {
    const seat = BotService.getBotSeat(room);
    if (!seat) return;

    if (room.botActionTimeout) {
      clearTimeout(room.botActionTimeout);
      room.botActionTimeout = null;
    }

    const targetRoomId = room.id;
    room.botActionTimeout = setTimeout(() => {
      const liveRoom = RoomService.getRoom(targetRoomId);
      if (!liveRoom) return;
      liveRoom.botActionTimeout = null;

      if (!BotService.isHumanParticipantConnected(liveRoom)) return;
      const liveSeat = BotService.getBotSeat(liveRoom);
      if (!liveSeat) return;

      const resetRoom = GameService.resetForRematch({
        roomId: liveRoom.id,
        socketId: liveSeat.player.socketId,
      });
      if (!resetRoom) return;

      TimerService.startTimer(io, resetRoom);
      io.to(liveRoom.id).emit(SOCKET_EVENTS.GAME_START, {
        room: formatRoomFn(resetRoom),
        message: 'Rematch started with swapped colors!',
      });
      notifyLiveRoomsWatchers(io);
      notifyRoomPlayersPresence(io, resetRoom);

      // If opponent got White after color swap, trigger opening move naturally
      BotService.scheduleMoveIfBotTurn(io, resetRoom, executeMoveFn, 350);
    }, randInt(1150, 2100));
  },
};

export { publicPlayerView };
