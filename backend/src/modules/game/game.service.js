import { v4 as uuidv4 } from 'uuid';
import { RoomService, publicPlayerView } from '../rooms/room.service.js';
import { GAME_STATUS } from '../../shared/constants/game.js';

const SQUARE_REGEX = /^[a-h][1-8]$/;
const VALID_PROMOTIONS = new Set(['q', 'r', 'b', 'n']);
const MAX_GAME_PLIES = 600;

export const GameService = {
  getPlayerColor: (room, socketId) => {
    if (!room || !socketId) return null;
    if (room.white?.socketId === socketId) return 'w';
    if (room.black?.socketId === socketId) return 'b';
    return null;
  },

  getOpponentSeat: (room, playerColor) => {
    if (!room) return null;
    return playerColor === 'w' ? room.black : room.white;
  },

  getOpponentSocketId: (room, playerColor) => {
    const opponent = GameService.getOpponentSeat(room, playerColor);
    return opponent?.connected && opponent?.socketId ? opponent.socketId : null;
  },

  makeMove: ({ roomId, from, to, promotion = 'q', socketId }) => {
    if (
      typeof roomId !== 'string' ||
      typeof from !== 'string' ||
      typeof to !== 'string' ||
      !SQUARE_REGEX.test(from) ||
      !SQUARE_REGEX.test(to)
    ) {
      return { error: 'Invalid move payload' };
    }
    const safePromotion =
      typeof promotion === 'string' && VALID_PROMOTIONS.has(promotion) ? promotion : 'q';
    const room = RoomService.getRoom(roomId);
    if (!room) return { error: 'Room not found' };

    if (room.status !== GAME_STATUS.IN_PROGRESS) {
      return { error: 'Game has not started yet' };
    }

    if (Array.isArray(room.moves) && room.moves.length >= MAX_GAME_PLIES) {
      room.status = GAME_STATUS.DRAW;
      return {
        success: true,
        room,
        move: null,
        captureInfo: null,
        gameOverInfo: {
          matchId: room.matchId || null,
          status: GAME_STATUS.DRAW,
          winner: null,
          reason: 'Draw — maximum move limit reached.',
        },
        fen: room.chess.fen(),
        turn: room.chess.turn(),
        isCheck: room.chess.isCheck(),
      };
    }

    const currentTurn = room.chess.turn(); // 'w' or 'b'
    const playerRole = room.white?.socketId === socketId ? 'w' : room.black?.socketId === socketId ? 'b' : null;

    if (!playerRole) {
      return { error: 'You are not a player in this game' };
    }

    if (playerRole !== currentTurn) {
      return { error: `It is not your turn. Current turn: ${currentTurn}` };
    }

    // Try executing move on authoritative server chess instance
    try {
      const move = room.chess.move({ from, to, promotion: safePromotion });
      if (!move) {
        return { error: 'Illegal move' };
      }

      // Track captured piece for 3D capture showdown trigger
      let captureInfo = null;
      if (move.captured) {
        captureInfo = {
          piece: move.captured, // 'p', 'n', 'b', 'r', 'q', 'k'
          attackerPiece: move.piece, // attacking piece type
          san: move.san,
          color: move.color === 'w' ? 'b' : 'w', // color of the piece captured
          capturedBy: move.color,
          from: move.from,
          to: move.to,
        };

        // Add to room's captured list
        room.capturedPieces[move.color].push({
          type: move.captured,
          color: captureInfo.color,
          san: move.san,
        });
      }

      // Append to moves array
      room.moves.push({
        from: move.from,
        to: move.to,
        san: move.san,
        color: move.color,
        piece: move.piece,
        captured: move.captured || null,
        fen: room.chess.fen(),
        timestamp: new Date(),
      });

      // Check game-ending conditions
      let gameOverInfo = null;
      if (room.chess.isCheckmate()) {
        room.status = GAME_STATUS.CHECKMATE;
        gameOverInfo = {
          matchId: room.matchId || null,
          status: GAME_STATUS.CHECKMATE,
          winner: playerRole,
          winnerUser: publicPlayerView(playerRole === 'w' ? room.white : room.black),
          reason: `Checkmate! ${playerRole === 'w' ? 'White' : 'Black'} wins!`,
        };
      } else if (room.chess.isDraw()) {
        room.status = GAME_STATUS.DRAW;
        let reason = 'Draw';
        if (room.chess.isStalemate()) reason = 'Stalemate';
        else if (room.chess.isThreefoldRepetition()) reason = 'Threefold Repetition';
        else if (room.chess.isInsufficientMaterial()) reason = 'Insufficient Material';

        gameOverInfo = {
          matchId: room.matchId || null,
          status: GAME_STATUS.DRAW,
          winner: null,
          reason,
        };
      }

      return {
        success: true,
        room,
        move,
        captureInfo,
        gameOverInfo,
        fen: room.chess.fen(),
        turn: room.chess.turn(),
        isCheck: room.chess.isCheck(),
      };
    } catch (err) {
      return { error: err.message || 'Invalid move' };
    }
  },

  resign: ({ roomId, socketId }) => {
    const room = RoomService.getRoom(roomId);
    if (!room) return { error: 'Room not found' };
    if (room.status !== GAME_STATUS.IN_PROGRESS) return { error: 'Game is not active' };

    const resignedColor = GameService.getPlayerColor(room, socketId);
    if (!resignedColor) return { error: 'You are not playing in this game' };

    room.status = GAME_STATUS.RESIGNED;
    const winner = resignedColor === 'w' ? 'b' : 'w';
    const winnerUser = publicPlayerView(winner === 'w' ? room.white : room.black);

    return {
      success: true,
      room,
      gameOverInfo: {
        matchId: room.matchId || null,
        status: GAME_STATUS.RESIGNED,
        resignedColor,
        winner,
        winnerUser,
        reason: `${resignedColor === 'w' ? 'White' : 'Black'} resigned.`,
      },
    };
  },

  offerDraw: ({ roomId, socketId }) => {
    const room = RoomService.getRoom(roomId);
    if (!room) return { error: 'Room not found' };
    if (room.status !== GAME_STATUS.IN_PROGRESS) return { error: 'Game is not active' };

    const fromColor = GameService.getPlayerColor(room, socketId);
    if (!fromColor) return { error: 'Player not found' };

    room.drawOfferFrom = fromColor;
    return {
      success: true,
      room,
      fromColor,
      targetSocketId: GameService.getOpponentSocketId(room, fromColor),
    };
  },

  acceptDraw: ({ roomId, socketId }) => {
    const room = RoomService.getRoom(roomId);
    if (!room) return { error: 'Room not found' };
    if (room.status !== GAME_STATUS.IN_PROGRESS) return { error: 'Game is not active' };
    if (!room.drawOfferFrom) return { error: 'No draw offer to accept' };

    const accepterColor = GameService.getPlayerColor(room, socketId);
    if (!accepterColor) return { error: 'Player not found' };
    if (accepterColor === room.drawOfferFrom) {
      return { error: 'Cannot accept your own draw offer' };
    }

    room.status = GAME_STATUS.DRAW;
    room.drawOfferFrom = null;

    return {
      success: true,
      room,
      gameOverInfo: {
        matchId: room.matchId || null,
        status: GAME_STATUS.DRAW,
        winner: null,
        reason: 'Draw agreed by mutual agreement.',
      },
    };
  },

  declineDraw: ({ roomId, socketId }) => {
    const room = RoomService.getRoom(roomId);
    if (!room || !room.drawOfferFrom) return { error: 'No draw offer to decline' };

    const declinerColor = GameService.getPlayerColor(room, socketId);
    if (!declinerColor || declinerColor === room.drawOfferFrom) {
      return { error: 'Not authorized to decline this draw offer' };
    }

    room.drawOfferFrom = null;
    return {
      success: true,
      targetSocketId: GameService.getOpponentSocketId(room, declinerColor),
    };
  },

  offerRematch: ({ roomId, socketId }) => {
    const room = RoomService.getRoom(roomId);
    if (!room) return { error: 'Room not found' };
    if (room.status === GAME_STATUS.IN_PROGRESS || room.status === GAME_STATUS.WAITING) {
      return { error: 'Match has not finished yet' };
    }

    const fromColor = GameService.getPlayerColor(room, socketId);
    if (!fromColor) return { error: 'Only seated players can offer a rematch' };

    room.rematchOfferFrom = fromColor;
    return {
      success: true,
      fromColor,
      targetSocketId: GameService.getOpponentSocketId(room, fromColor),
    };
  },

  resetForRematch: ({ roomId, socketId }) => {
    const room = RoomService.getRoom(roomId);
    if (!room) return null;
    if (room.status === GAME_STATUS.IN_PROGRESS || room.status === GAME_STATUS.WAITING) {
      return null;
    }

    const accepterColor = GameService.getPlayerColor(room, socketId);
    if (!accepterColor) return null;
    if (room.rematchOfferFrom && accepterColor === room.rematchOfferFrom) {
      return null;
    }

    // Swap colors for rematch and refresh each player's active category rating
    const temp = room.white;
    room.white = room.black;
    room.black = temp;
    if (room.voiceState) {
      const prevWhiteVoice = room.voiceState.w || { hasVoice: false, isMuted: true };
      const prevBlackVoice = room.voiceState.b || { hasVoice: false, isMuted: true };
      room.voiceState = {
        w: { ...prevBlackVoice },
        b: { ...prevWhiteVoice },
      };
    }
    const category = room.category || (room.timeControl?.category ?? 'blitz');
    if (room.white?.ratings?.[category]?.elo && !room.white?.isBot) {
      room.white.eloRating = room.white.ratings[category].elo;
    }
    if (room.black?.ratings?.[category]?.elo && !room.black?.isBot) {
      room.black.eloRating = room.black.ratings[category].elo;
    }

    // Reset chess board, match identity & timers
    room.matchId = uuidv4();
    room.startedAt = new Date();
    room.resultPersisted = false;
    room.chess.reset();
    room.status = GAME_STATUS.IN_PROGRESS;
    room.moves = [];
    room.capturedPieces = { w: [], b: [] };
    room.timers.whiteTime = room.timeControl.timeInSeconds;
    room.timers.blackTime = room.timeControl.timeInSeconds;
    room.timers.activePlayer = 'w';
    room.drawOfferFrom = null;
    room.rematchOfferFrom = null;

    return room;
  },
};
