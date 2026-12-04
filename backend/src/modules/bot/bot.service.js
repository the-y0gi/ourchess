import { Chess } from 'chess.js';
import { v4 as uuidv4 } from 'uuid';
import { GAME_STATUS } from '../../shared/constants/game.js';
import { SOCKET_EVENTS } from '../../shared/constants/events.js';
import { RoomService, publicPlayerView } from '../rooms/room.service.js';
import { GameService } from '../game/game.service.js';
import { TimerService } from '../timer/timer.service.js';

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

const PIECE_VALUES = {
  p: 100,
  n: 320,
  b: 335,
  r: 500,
  q: 900,
  k: 20000,
};

// Positional piece-square bonuses from White's perspective (rank 8 at row 0 -> rank 1 at row 7)
const PST = {
  p: [
    [0, 0, 0, 0, 0, 0, 0, 0],
    [50, 50, 50, 50, 50, 50, 50, 50],
    [10, 10, 20, 32, 32, 20, 10, 10],
    [5, 5, 12, 28, 28, 12, 5, 5],
    [0, 0, 4, 24, 24, 4, 0, 0],
    [5, -5, -8, 0, 0, -8, -5, 5],
    [5, 10, 10, -22, -22, 10, 10, 5],
    [0, 0, 0, 0, 0, 0, 0, 0],
  ],
  n: [
    [-50, -40, -30, -30, -30, -30, -40, -50],
    [-40, -20, 0, 0, 0, 0, -20, -40],
    [-30, 0, 12, 16, 16, 12, 0, -30],
    [-30, 6, 16, 22, 22, 16, 6, -30],
    [-30, 0, 16, 22, 22, 16, 0, -30],
    [-30, 6, 12, 16, 16, 12, 6, -30],
    [-40, -20, 0, 6, 6, 0, -20, -40],
    [-50, -40, -30, -30, -30, -30, -40, -50],
  ],
  b: [
    [-20, -10, -10, -10, -10, -10, -10, -20],
    [-10, 0, 0, 0, 0, 0, 0, -10],
    [-10, 0, 8, 12, 12, 8, 0, -10],
    [-10, 6, 6, 12, 12, 6, 6, -10],
    [-10, 0, 12, 12, 12, 12, 0, -10],
    [-10, 10, 10, 10, 10, 10, 10, -10],
    [-10, 6, 0, 0, 0, 0, 6, -10],
    [-20, -10, -10, -10, -10, -10, -10, -20],
  ],
  r: [
    [0, 0, 0, 0, 0, 0, 0, 0],
    [8, 14, 14, 14, 14, 14, 14, 8],
    [-5, 0, 0, 0, 0, 0, 0, -5],
    [-5, 0, 0, 0, 0, 0, 0, -5],
    [-5, 0, 0, 0, 0, 0, 0, -5],
    [-5, 0, 0, 0, 0, 0, 0, -5],
    [-5, 0, 0, 0, 0, 0, 0, -5],
    [0, 0, 4, 8, 8, 4, 0, 0],
  ],
  q: [
    [-20, -10, -10, -5, -5, -10, -10, -20],
    [-10, 0, 0, 0, 0, 0, 0, -10],
    [-10, 0, 6, 6, 6, 6, 0, -10],
    [-5, 0, 6, 6, 6, 6, 0, -5],
    [0, 0, 6, 6, 6, 6, 0, -5],
    [-10, 6, 6, 6, 6, 6, 0, -10],
    [-10, 0, 6, 0, 0, 0, 0, -10],
    [-20, -10, -10, -5, -5, -10, -10, -20],
  ],
  k: [
    [-30, -40, -40, -50, -50, -40, -40, -30],
    [-30, -40, -40, -50, -50, -40, -40, -30],
    [-30, -40, -40, -50, -50, -40, -40, -30],
    [-30, -40, -40, -50, -50, -40, -40, -30],
    [-20, -30, -30, -40, -40, -30, -30, -20],
    [-10, -20, -20, -20, -20, -20, -20, -10],
    [20, 20, 0, 0, 0, 0, 20, 20],
    [20, 32, 12, 0, 0, 12, 32, 20],
  ],
};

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

const evaluatePosition = (chess, povColor, plyFromRoot = 0) => {
  if (chess.isCheckmate()) {
    return chess.turn() === povColor ? -(95000 - plyFromRoot) : 95000 - plyFromRoot;
  }
  if (chess.isDraw()) {
    return 0;
  }

  const board = chess.board();
  let score = 0;
  for (let row = 0; row < 8; row++) {
    for (let col = 0; col < 8; col++) {
      const piece = board[row][col];
      if (!piece) continue;
      const pstRow = piece.color === 'w' ? row : 7 - row;
      const value = PIECE_VALUES[piece.type] + (PST[piece.type]?.[pstRow]?.[col] || 0);
      score += piece.color === povColor ? value : -value;
    }
  }

  if (chess.inCheck()) {
    score += chess.turn() === povColor ? -35 : 35;
  }

  return score;
};

const scoreMoveOrdering = (move) => {
  let score = 0;
  if (move.captured) {
    score += 10 * (PIECE_VALUES[move.captured] || 100) - (PIECE_VALUES[move.piece] || 100) + 1000;
  }
  if (move.promotion) {
    score += (PIECE_VALUES[move.promotion] || 900) + 800;
  }
  if (move.san.includes('#')) {
    score += 50000;
  } else if (move.san.includes('+')) {
    score += 180;
  }
  if (move.san === 'O-O' || move.san === 'O-O-O') {
    score += 120;
  }
  return score;
};

const getOrderedMoves = (chess) => {
  const moves = chess.moves({ verbose: true });
  moves.sort((a, b) => scoreMoveOrdering(b) - scoreMoveOrdering(a));
  return moves;
};

// Lightweight recapture check only when the previous move captured a piece, avoiding expensive full leaf scans
const recaptureScoreAdjustment = (chess, lastCaptureSquare, povColor, sideJustMovedColor) => {
  if (!lastCaptureSquare) return 0;
  const attackers = chess.moves({ verbose: true }).filter((m) => m.to === lastCaptureSquare);
  if (attackers.length === 0) return 0;

  let bestRecapture = 0;
  for (const atk of attackers) {
    const gain = (PIECE_VALUES[atk.captured] || 0) - Math.floor((PIECE_VALUES[atk.piece] || 0) * 0.45);
    if (gain > bestRecapture) bestRecapture = gain;
  }
  if (bestRecapture <= 0) return 0;
  return sideJustMovedColor === povColor ? -bestRecapture : bestRecapture;
};

const alphaBeta = (
  chess,
  depth,
  alpha,
  beta,
  povColor,
  maximizing,
  ply,
  lastCaptureSquare,
  deadlineMs
) => {
  if (chess.isGameOver()) {
    return evaluatePosition(chess, povColor, ply);
  }
  if (depth <= 0 || Date.now() >= deadlineMs) {
    const base = evaluatePosition(chess, povColor, ply);
    const moverColor = chess.turn() === 'w' ? 'b' : 'w';
    return base + recaptureScoreAdjustment(chess, lastCaptureSquare, povColor, moverColor);
  }

  const moves = getOrderedMoves(chess);
  if (moves.length === 0) {
    return evaluatePosition(chess, povColor, ply);
  }

  if (maximizing) {
    let best = -Infinity;
    for (const mv of moves) {
      chess.move(mv);
      const val = alphaBeta(
        chess,
        depth - 1,
        alpha,
        beta,
        povColor,
        false,
        ply + 1,
        mv.captured ? mv.to : null,
        deadlineMs
      );
      chess.undo();
      if (val > best) best = val;
      if (val > alpha) alpha = val;
      if (beta <= alpha || Date.now() >= deadlineMs) break;
    }
    return best;
  }

  let best = Infinity;
  for (const mv of moves) {
    chess.move(mv);
    const val = alphaBeta(
      chess,
      depth - 1,
      alpha,
      beta,
      povColor,
      true,
      ply + 1,
      mv.captured ? mv.to : null,
      deadlineMs
    );
    chess.undo();
    if (val < best) best = val;
    if (val < beta) beta = val;
    if (beta <= alpha || Date.now() >= deadlineMs) break;
  }
  return best;
};

export const BotService = {
  createBotPlayer: (avoidUsername = '') => ({
    id: `p_${uuidv4().slice(0, 12)}`,
    username: generateOpponentName(avoidUsername),
    socketId: `s_${uuidv4().slice(0, 16)}`,
    isGuest: true,
    isBot: true,
    connected: true,
  }),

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
    if (room.botMoveTimeout) {
      clearTimeout(room.botMoveTimeout);
      room.botMoveTimeout = null;
    }
    if (room.botActionTimeout) {
      clearTimeout(room.botActionTimeout);
      room.botActionTimeout = null;
    }
  },

  chooseBestMove: (fenOrChess) => {
    const chess =
      typeof fenOrChess === 'string' ? new Chess(fenOrChess) : new Chess(fenOrChess.fen());
    const legalMoves = getOrderedMoves(chess);
    if (legalMoves.length === 0) return null;
    if (legalMoves.length === 1) return legalMoves[0];

    const povColor = chess.turn();
    const isOpening = chess.moveNumber() <= 3;
    const childDepth = legalMoves.length <= 16 ? 2 : 1;
    const deadlineMs = Date.now() + 75;

    const scoredMoves = [];
    for (const mv of legalMoves) {
      chess.move(mv);
      if (chess.isCheckmate()) {
        chess.undo();
        return mv;
      }
      const baseScore = alphaBeta(
        chess,
        childDepth,
        -Infinity,
        Infinity,
        povColor,
        false,
        1,
        mv.captured ? mv.to : null,
        deadlineMs
      );
      chess.undo();

      const noise = isOpening ? (Math.random() - 0.5) * 26 : (Math.random() - 0.5) * 10;
      scoredMoves.push({ mv, score: baseScore, noisyScore: baseScore + noise });
    }

    scoredMoves.sort((a, b) => b.noisyScore - a.noisyScore);
    const best = scoredMoves[0];
    scoredMoves.sort((a, b) => b.score - a.score);
    const objectiveBest = scoredMoves[0];
    if (objectiveBest.score - best.score > 45) {
      return objectiveBest.mv;
    }
    return best.mv;
  },

  computeThinkDelayMs: (room, botColor, extraPauseMs = 0) => {
    const remaining = botColor === 'w' ? room.timers.whiteTime : room.timers.blackTime;
    const totalBudget = room.timeControl?.timeInSeconds || 600;
    const moveCount = room.moves?.length || 0;

    let baseMs;
    if (remaining <= 10) {
      baseMs = randInt(280, 620);
    } else if (totalBudget <= 60) {
      baseMs = randInt(480, 1050);
    } else if (totalBudget <= 180) {
      baseMs = moveCount < 4 ? randInt(550, 1000) : randInt(720, 1550);
    } else {
      baseMs = moveCount < 4 ? randInt(800, 1450) : randInt(1050, 2250);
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

    const pauseWait = TimerService.isPaused(room)
      ? Math.max(0, room.timers.pausedUntil - Date.now())
      : 0;
    const delayMs = BotService.computeThinkDelayMs(
      room,
      seat.color,
      Math.max(extraPauseMs, pauseWait)
    );

    const targetRoomId = room.id;
    room.botMoveTimeout = setTimeout(() => {
      const liveRoom = RoomService.getRoom(targetRoomId);
      if (!liveRoom) return;
      liveRoom.botMoveTimeout = null;

      if (liveRoom.status !== GAME_STATUS.IN_PROGRESS) return;
      if (!BotService.isHumanParticipantConnected(liveRoom)) return;

      const latestSeat = BotService.getBotSeat(liveRoom);
      if (!latestSeat || liveRoom.chess.turn() !== latestSeat.color) return;

      if (TimerService.isPaused(liveRoom)) {
        const remainingPause = Math.max(300, liveRoom.timers.pausedUntil - Date.now() + 300);
        BotService.scheduleMoveIfBotTurn(io, liveRoom, executeMoveFn, remainingPause);
        return;
      }

      const chosenMove = BotService.chooseBestMove(liveRoom.chess);
      if (!chosenMove) return;

      executeMoveFn(io, {
        roomId: liveRoom.id,
        from: chosenMove.from,
        to: chosenMove.to,
        promotion: chosenMove.promotion || 'q',
        socketId: latestSeat.player.socketId,
      });
    }, delayMs);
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
    room.botActionTimeout = setTimeout(() => {
      const liveRoom = RoomService.getRoom(targetRoomId);
      if (!liveRoom || liveRoom.status !== GAME_STATUS.IN_PROGRESS || !liveRoom.drawOfferFrom) {
        return;
      }
      liveRoom.botActionTimeout = null;

      const liveSeat = BotService.getBotSeat(liveRoom);
      if (!liveSeat || liveRoom.drawOfferFrom === liveSeat.color) return;

      const evalScore = evaluatePosition(new Chess(liveRoom.chess.fen()), liveSeat.color, 0);
      const shouldAccept = liveRoom.moves.length >= 16 && evalScore <= 65;

      if (shouldAccept) {
        const result = GameService.acceptDraw({
          roomId: liveRoom.id,
          socketId: liveSeat.player.socketId,
        });
        if (!result.error) {
          TimerService.stopTimer(result.room);
          BotService.clearRoomBot(result.room);
          io.to(liveRoom.id).emit(SOCKET_EVENTS.GAME_OVER, result.gameOverInfo);
        }
      } else {
        const result = GameService.declineDraw({
          roomId: liveRoom.id,
          socketId: liveSeat.player.socketId,
        });
        if (!result.error && result.targetSocketId) {
          io.to(result.targetSocketId).emit(SOCKET_EVENTS.DRAW_DECLINE, {
            bySocketId: liveSeat.player.socketId,
          });
        }
      }
    }, randInt(900, 1500));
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

      // If opponent got White after color swap, trigger opening move naturally
      BotService.scheduleMoveIfBotTurn(io, resetRoom, executeMoveFn, 250);
    }, randInt(850, 1450));
  },
};

export { publicPlayerView };
