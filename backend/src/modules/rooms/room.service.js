import { v4 as uuidv4 } from 'uuid';
import { Chess } from 'chess.js';
import { SOCKET_EVENTS } from '../../shared/constants/events.js';
import {
  GAME_STATUS,
  TIME_CONTROLS,
  getCategoryForTimeControl,
  getCategoryRatingValue,
  getDefaultRatingForCategory,
  normalizeCategoryRatings,
} from '../../shared/constants/game.js';

/**
 * In-Memory Room Store
 * Map<roomId, RoomState>
 */
const rooms = new Map();

/**
 * Quick lookup: socketId -> roomId
 */
const playerSocketMap = new Map();

/**
 * Tracks matchIds currently active in a resumed in-memory room to prevent double-resume races.
 * Map<matchId, roomId>
 */
const activeResumedMatches = new Map();

const ROOM_EMPTY_GRACE_MS = 20000;
const RESUMED_JOIN_GRACE_MS = 25000;
const MAX_ACTIVE_ROOMS = 2500;
const MAX_SPECTATORS_PER_ROOM = 100;
const ROOM_ID_REGEX = /^[a-zA-Z0-9_-]{4,32}$/;

export const isValidRoomId = (roomId) =>
  typeof roomId === 'string' && ROOM_ID_REGEX.test(roomId);

const sanitizeUsername = (name, fallback) => {
  const trimmed = typeof name === 'string' ? name.trim().slice(0, 24) : '';
  return trimmed && trimmed !== 'Player' ? trimmed : fallback;
};

const resolvePlayerCategoryElo = (player, category) => {
  if (player?.isBot && typeof player.eloRating === 'number' && Number.isFinite(player.eloRating)) {
    return Math.round(player.eloRating);
  }
  if (player?.ratings && !player?.isGuest) {
    return getCategoryRatingValue(player, category);
  }
  if (player?.isGuest && player?.ratings?.[category]) {
    return getCategoryRatingValue(player, category);
  }
  return getDefaultRatingForCategory(category);
};

const computeRoomRatingState = (room) => {
  const category = room?.category || getCategoryForTimeControl(room?.timeControl);
  const matchType = room?.matchType === 'quick' ? 'quick' : 'private';
  if (matchType === 'quick') {
    return { category, matchType, isRated: true, casualReason: null };
  }
  const whiteIsHumanGuest = Boolean(room?.white && room.white.isGuest && !room.white.isBot);
  const blackIsHumanGuest = Boolean(room?.black && room.black.isGuest && !room.black.isBot);
  if (whiteIsHumanGuest || blackIsHumanGuest) {
    return { category, matchType, isRated: false, casualReason: 'vs Guest' };
  }
  return { category, matchType, isRated: true, casualReason: null };
};

const buildSeatedPlayer = (player, fallbackName, category) => ({
  id: player.id || uuidv4(),
  username: sanitizeUsername(player.username, fallbackName),
  avatar: typeof player.avatar === 'string' ? player.avatar : '',
  eloRating: resolvePlayerCategoryElo(player, category),
  ratings: normalizeCategoryRatings(player.ratings),
  socketId: player.socketId,
  isGuest: !!player.isGuest,
  isBot: Boolean(player.isBot),
  awaitingRoomJoin: Boolean(player.awaitingRoomJoin),
  connected: true,
});

export const publicPlayerView = (player, category = 'blitz') => {
  if (!player) return null;
  const fallbackElo = getDefaultRatingForCategory(category);
  return {
    id: player.id,
    username: player.username,
    avatar: player.avatar || '',
    eloRating: typeof player.eloRating === 'number' ? player.eloRating : fallbackElo,
    socketId: player.socketId,
    isGuest: Boolean(player.isGuest),
    canFriend: Boolean(!player.isGuest && !player.isBot),
    connected: Boolean(player.connected),
  };
};

const clearRoomInternalTimers = (room) => {
  if (!room) return;
  if (room.cleanupTimeout) {
    clearTimeout(room.cleanupTimeout);
    room.cleanupTimeout = null;
  }
  if (room.timers?.timerInterval) {
    clearInterval(room.timers.timerInterval);
    room.timers.timerInterval = null;
  }
  if (room.timers?.pauseTimeout) {
    clearTimeout(room.timers.pauseTimeout);
    room.timers.pauseTimeout = null;
  }
  if (room.botMoveTimeout) {
    clearTimeout(room.botMoveTimeout);
    room.botMoveTimeout = null;
  }
  if (room.botActionTimeout) {
    clearTimeout(room.botActionTimeout);
    room.botActionTimeout = null;
  }
  if (room.awaitingJoinTimeout) {
    clearTimeout(room.awaitingJoinTimeout);
    room.awaitingJoinTimeout = null;
  }
  if (room.pauseOfferTimeout) {
    clearTimeout(room.pauseOfferTimeout);
    room.pauseOfferTimeout = null;
  }
};

export const publicSpectatorsView = (room) => {
  if (!room?.spectators?.length) return [];
  return room.spectators.map((s) => ({
    id: s.id,
    username: s.username || 'Spectator',
    avatar: s.avatar || '',
    isGuest: Boolean(s.isGuest),
  }));
};

export const formatRoomData = (room, { includeVoice = true } = {}) => {
  const isPaused = Boolean(room.timers?.pausedUntil && Date.now() < room.timers.pausedUntil);
  const { category, matchType, isRated, casualReason } = computeRoomRatingState(room);
  return {
    id: room.id,
    matchId: room.matchId,
    status: room.status,
    timeControl: room.timeControl,
    category,
    matchType,
    isRated,
    casualReason,
    fen: room.chess.fen(),
    pgn: room.chess.pgn(),
    turn: room.chess.turn(),
    isCheck: room.chess.isCheck(),
    resumedFromPaused: Boolean(room.resumedFromPaused),
    pauseOfferFrom: room.pauseOfferFrom || null,
    white: publicPlayerView(room.white, category),
    black: publicPlayerView(room.black, category),
    spectatorCount: room.spectators.length,
    spectators: publicSpectatorsView(room),
    timers: {
      whiteTime: room.timers.whiteTime,
      blackTime: room.timers.blackTime,
      activePlayer: room.timers.activePlayer,
      isPaused,
      moveCount: room.moves.length,
    },
    capturedPieces: room.capturedPieces,
    voiceState: includeVoice
      ? room.voiceState || {
          w: { hasVoice: false, isMuted: true },
          b: { hasVoice: false, isMuted: true },
        }
      : {
          w: { hasVoice: false, isMuted: true },
          b: { hasVoice: false, isMuted: true },
        },
    moves: room.moves,
  };
};

export const RoomService = {
  getParticipantRole: (room, socketId) => {
    if (!room || !socketId) return null;
    if (room.white?.socketId === socketId) return 'w';
    if (room.black?.socketId === socketId) return 'b';
    if (room.spectators?.some((s) => s.socketId === socketId)) return 'spectator';
    return null;
  },
  createRoom: ({
    timeControlKey = 'RAPID_10',
    creator,
    customRoomId = null,
    matchType = 'private',
  }) => {
    if (rooms.size >= MAX_ACTIVE_ROOMS) {
      throw new Error('Arena is currently at capacity — please try again in a moment.');
    }
    const roomId = customRoomId || uuidv4().substring(0, 8);
    const resolvedKey =
      typeof timeControlKey === 'string' && Object.hasOwn(TIME_CONTROLS, timeControlKey)
        ? timeControlKey
        : 'RAPID_10';
    const timeControl = TIME_CONTROLS[resolvedKey] || TIME_CONTROLS.RAPID_10;
    const category = getCategoryForTimeControl(timeControl);

    const newRoom = {
      id: roomId,
      matchId: uuidv4(),
      startedAt: null,
      resultPersisted: false,
      matchType: matchType === 'quick' ? 'quick' : 'private',
      category,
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
        pausedUntil: null,
        pauseTimeout: null,
        pauseMoveCount: null,
      },
      cleanupTimeout: null,
      botMoveTimeout: null,
      botActionTimeout: null,
      awaitingInitialJoin: false,
      resumedFromPaused: false,
      durationBeforePause: 0,
      drawOfferFrom: null,
      pauseOfferFrom: null,
      pauseOfferTimeout: null,
      lastPausedAt: null,
      rematchOfferFrom: null,
      capturedPieces: {
        w: [], // Pieces captured by White (Black pieces taken)
        b: [], // Pieces captured by Black (White pieces taken)
      },
      voiceState: {
        w: { hasVoice: false, isMuted: true },
        b: { hasVoice: false, isMuted: true },
      },
      createdAt: new Date(),
    };

    if (creator) {
      newRoom.white = buildSeatedPlayer(creator, 'Player 1', category);
      if (creator.socketId && !creator.isBot) {
        playerSocketMap.set(creator.socketId, roomId);
      }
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

    if (room.cleanupTimeout) {
      clearTimeout(room.cleanupTimeout);
      room.cleanupTimeout = null;
    }

    // 1. Same socket already seated as White or Black
    if (room.white?.socketId === player.socketId) {
      const needsJoinAnnouncement = !room.white.connected || Boolean(room.white.awaitingRoomJoin);
      room.white.connected = true;
      room.white.awaitingRoomJoin = false;
      return { room, role: 'w', alreadyInSeat: !needsJoinAnnouncement };
    }
    if (room.black?.socketId === player.socketId) {
      const needsJoinAnnouncement = !room.black.connected || Boolean(room.black.awaitingRoomJoin);
      room.black.connected = true;
      room.black.awaitingRoomJoin = false;
      return { room, role: 'b', alreadyInSeat: !needsJoinAnnouncement };
    }

    const roomCategory = room.category || getCategoryForTimeControl(room.timeControl);

    // 2. Reclaim seat by persistent player ID after page reload or reconnect
    if (player.id && room.white?.id === player.id) {
      if (room.white.socketId) playerSocketMap.delete(room.white.socketId);
      room.white.socketId = player.socketId;
      room.white.connected = true;
      room.white.awaitingRoomJoin = false;
      room.white.username = sanitizeUsername(player.username, room.white.username);
      if (typeof player.avatar === 'string') room.white.avatar = player.avatar;
      room.white.eloRating = resolvePlayerCategoryElo(player, roomCategory);
      if (player.ratings) room.white.ratings = normalizeCategoryRatings(player.ratings);
      room.white.isGuest = Boolean(player.isGuest);
      playerSocketMap.set(player.socketId, roomId);
      if (room.status === GAME_STATUS.WAITING && room.white?.connected && room.black?.connected) {
        room.status = GAME_STATUS.IN_PROGRESS;
        room.startedAt = room.startedAt || new Date();
      }
      return { room, role: 'w', alreadyInSeat: false };
    }
    if (player.id && room.black?.id === player.id) {
      if (room.black.socketId) playerSocketMap.delete(room.black.socketId);
      room.black.socketId = player.socketId;
      room.black.connected = true;
      room.black.awaitingRoomJoin = false;
      room.black.username = sanitizeUsername(player.username, room.black.username);
      if (typeof player.avatar === 'string') room.black.avatar = player.avatar;
      room.black.eloRating = resolvePlayerCategoryElo(player, roomCategory);
      if (player.ratings) room.black.ratings = normalizeCategoryRatings(player.ratings);
      room.black.isGuest = Boolean(player.isGuest);
      playerSocketMap.set(player.socketId, roomId);
      if (room.status === GAME_STATUS.WAITING && room.white?.connected && room.black?.connected) {
        room.status = GAME_STATUS.IN_PROGRESS;
        room.startedAt = room.startedAt || new Date();
      }
      return { room, role: 'b', alreadyInSeat: false };
    }

    // 3. Assign open White or Black seat
    if (!room.white) {
      room.white = buildSeatedPlayer(player, 'Player 1', roomCategory);
      if (player.socketId && !player.isBot) {
        playerSocketMap.set(player.socketId, roomId);
      }
      return { room, role: 'w', alreadyInSeat: false };
    }

    if (!room.black) {
      room.black = buildSeatedPlayer(player, 'Player 2', roomCategory);
      if (player.socketId && !player.isBot) {
        playerSocketMap.set(player.socketId, roomId);
      }
      if (room.status === GAME_STATUS.WAITING) {
        room.status = GAME_STATUS.IN_PROGRESS;
        room.startedAt = room.startedAt || new Date();
      }
      return { room, role: 'b', alreadyInSeat: false };
    }

    // 4. Room has both players -> join as Spectator
    return RoomService.joinAsSpectator(roomId, player);
  },

  joinAsSpectator: (roomId, player) => {
    const room = rooms.get(roomId);
    if (!room) return { error: 'Room not found' };

    if (room.cleanupTimeout) {
      clearTimeout(room.cleanupTimeout);
      room.cleanupTimeout = null;
    }

    // If this socket is already seated as a player, do not downgrade to spectator
    if (room.white?.socketId === player.socketId) {
      room.white.connected = true;
      return { room, role: 'w', alreadyInSeat: true };
    }
    if (room.black?.socketId === player.socketId) {
      room.black.connected = true;
      return { room, role: 'b', alreadyInSeat: true };
    }

    const safeName = sanitizeUsername(
      player?.username,
      `Spectator_${room.spectators.length + 1}`
    );

    const existingSpectator = room.spectators.find(
      (s) => s.socketId === player.socketId || (player.id && s.id === player.id)
    );
    if (existingSpectator) {
      if (existingSpectator.socketId && existingSpectator.socketId !== player.socketId) {
        playerSocketMap.delete(existingSpectator.socketId);
      }
      existingSpectator.socketId = player.socketId;
      existingSpectator.username = safeName;
      existingSpectator.avatar = typeof player?.avatar === 'string' ? player.avatar : '';
      existingSpectator.isGuest = Boolean(player?.isGuest);
      playerSocketMap.set(player.socketId, roomId);
      return { room, role: 'spectator', alreadyInSeat: true };
    }

    if (room.spectators.length >= MAX_SPECTATORS_PER_ROOM) {
      return { error: 'This match has reached the spectator capacity limit.' };
    }

    room.spectators.push({
      id: player.id || uuidv4(),
      username: safeName,
      avatar: typeof player?.avatar === 'string' ? player.avatar : '',
      isGuest: Boolean(player?.isGuest),
      socketId: player.socketId,
    });
    playerSocketMap.set(player.socketId, roomId);

    return { room, role: 'spectator', alreadyInSeat: false };
  },

  leaveRoom: (socketId) => {
    const roomId = playerSocketMap.get(socketId);
    if (!roomId) return null;

    const room = rooms.get(roomId);
    playerSocketMap.delete(socketId);

    if (!room) return null;

    let leftRole = null;
    if (room.white?.socketId === socketId) {
      room.white.connected = false;
      if (room.voiceState) {
        room.voiceState.w = { hasVoice: false, isMuted: true };
      }
      leftRole = 'w';
    } else if (room.black?.socketId === socketId) {
      room.black.connected = false;
      if (room.voiceState) {
        room.voiceState.b = { hasVoice: false, isMuted: true };
      }
      leftRole = 'b';
    } else {
      room.spectators = room.spectators.filter((s) => s.socketId !== socketId);
      leftRole = 'spectator';
    }

    // Grace period lets human players reload/reconnect without immediately destroying the room
    const hasConnectedHuman =
      Boolean(room.white?.connected && !room.white?.isBot) ||
      Boolean(room.black?.connected && !room.black?.isBot) ||
      room.spectators.length > 0;

    if (!hasConnectedHuman && !room.cleanupTimeout) {
      room.cleanupTimeout = setTimeout(() => {
        const latest = rooms.get(roomId);
        if (!latest) return;
        const stillEmpty =
          !(latest.white?.connected && !latest.white?.isBot) &&
          !(latest.black?.connected && !latest.black?.isBot) &&
          latest.spectators.length === 0;
        if (stillEmpty) {
          clearRoomInternalTimers(latest);
          if (latest.matchId && activeResumedMatches.get(latest.matchId) === roomId) {
            activeResumedMatches.delete(latest.matchId);
          }
          rooms.delete(roomId);
        }
      }, ROOM_EMPTY_GRACE_MS);
    }

    return { room, leftRole, roomId };
  },

  deleteRoom: (roomId) => {
    const room = rooms.get(roomId);
    if (room?.white?.socketId) playerSocketMap.delete(room.white.socketId);
    if (room?.black?.socketId) playerSocketMap.delete(room.black.socketId);
    for (const s of room?.spectators || []) {
      if (s?.socketId) playerSocketMap.delete(s.socketId);
    }
    clearRoomInternalTimers(room);
    if (room?.matchId && activeResumedMatches.get(room.matchId) === roomId) {
      activeResumedMatches.delete(room.matchId);
    }
    rooms.delete(roomId);
  },

  claimResumedMatch: (matchId, roomId) => {
    if (!matchId || activeResumedMatches.has(matchId)) return false;
    activeResumedMatches.set(matchId, roomId);
    return true;
  },

  releaseResumedMatch: (matchId) => {
    if (!matchId) return;
    activeResumedMatches.delete(matchId);
  },

  isMatchCurrentlyResumed: (matchId) => Boolean(matchId && activeResumedMatches.has(matchId)),

  createResumedRoom: (gameDoc, { whiteUserDoc = null, blackUserDoc = null } = {}) => {
    const roomId = uuidv4().substring(0, 8);
    const tcKey = Object.keys(TIME_CONTROLS).find(
      (k) => TIME_CONTROLS[k].id === gameDoc?.timeControl?.id
    );
    const timeControl =
      (tcKey && TIME_CONTROLS[tcKey]) ||
      gameDoc?.timeControl ||
      TIME_CONTROLS.RAPID_10;
    const category = getCategoryForTimeControl(gameDoc?.category || timeControl);

    const chess = new Chess();
    let replayedAllMoves = true;
    const savedMoves = Array.isArray(gameDoc?.moves) ? gameDoc.moves : [];
    for (const m of savedMoves) {
      try {
        const applied =
          chess.move({ from: m.from, to: m.to, promotion: m.promotion || 'q' }) ||
          (m.san ? chess.move(m.san) : null);
        if (!applied) {
          replayedAllMoves = false;
          break;
        }
      } catch {
        replayedAllMoves = false;
        break;
      }
    }
    if (!replayedAllMoves && gameDoc?.fen) {
      try {
        chess.load(gameDoc.fen);
      } catch {
        chess.reset();
      }
    }

    const whiteId = String(gameDoc?.whitePlayer?.userId || gameDoc?.whitePlayer?.participantKey || '');
    const blackId = String(gameDoc?.blackPlayer?.userId || gameDoc?.blackPlayer?.participantKey || '');
    const whiteRatings = normalizeCategoryRatings(whiteUserDoc?.ratings);
    const blackRatings = normalizeCategoryRatings(blackUserDoc?.ratings);

    const whiteSeat = {
      id: whiteId,
      username: sanitizeUsername(whiteUserDoc?.username || gameDoc?.whitePlayer?.username, 'White'),
      avatar: typeof (whiteUserDoc?.avatar ?? gameDoc?.whitePlayer?.avatar) === 'string'
        ? (whiteUserDoc?.avatar ?? gameDoc?.whitePlayer?.avatar)
        : '',
      eloRating: whiteUserDoc
        ? getCategoryRatingValue(whiteUserDoc, category)
        : (gameDoc?.whitePlayer?.eloRating ?? getDefaultRatingForCategory(category)),
      ratings: whiteRatings,
      socketId: null,
      isGuest: false,
      isBot: false,
      connected: false,
    };

    const blackSeat = {
      id: blackId,
      username: sanitizeUsername(blackUserDoc?.username || gameDoc?.blackPlayer?.username, 'Black'),
      avatar: typeof (blackUserDoc?.avatar ?? gameDoc?.blackPlayer?.avatar) === 'string'
        ? (blackUserDoc?.avatar ?? gameDoc?.blackPlayer?.avatar)
        : '',
      eloRating: blackUserDoc
        ? getCategoryRatingValue(blackUserDoc, category)
        : (gameDoc?.blackPlayer?.eloRating ?? getDefaultRatingForCategory(category)),
      ratings: blackRatings,
      socketId: null,
      isGuest: false,
      isBot: false,
      connected: false,
    };

    const savedPause = gameDoc?.pauseState || {};
    const whiteTime =
      typeof savedPause.whiteTime === 'number' && Number.isFinite(savedPause.whiteTime)
        ? Math.max(1, Math.round(savedPause.whiteTime))
        : timeControl.timeInSeconds;
    const blackTime =
      typeof savedPause.blackTime === 'number' && Number.isFinite(savedPause.blackTime)
        ? Math.max(1, Math.round(savedPause.blackTime))
        : timeControl.timeInSeconds;

    const restoredMoves = savedMoves.map((m) => ({
      from: m.from,
      to: m.to,
      san: m.san,
      color: m.color,
      piece: m.piece || '',
      captured: m.captured || null,
      fen: m.fen || '',
      timestamp: m.timestamp || new Date(),
    }));

    const restoredCaptured = {
      w: Array.isArray(savedPause.capturedPieces?.w)
        ? savedPause.capturedPieces.w.map((c) => ({ ...c }))
        : [],
      b: Array.isArray(savedPause.capturedPieces?.b)
        ? savedPause.capturedPieces.b.map((c) => ({ ...c }))
        : [],
    };

    const resumedRoom = {
      id: roomId,
      matchId: gameDoc.matchId,
      startedAt: null,
      resultPersisted: false,
      resumedFromPaused: true,
      durationBeforePause: Math.max(0, Number(savedPause.durationSoFar) || 0),
      matchType: gameDoc.matchType === 'quick' ? 'quick' : 'private',
      category,
      timeControl: {
        id: timeControl.id || 'rapid_10',
        label: timeControl.label || '10 min',
        timeInSeconds: timeControl.timeInSeconds ?? 600,
        increment: timeControl.increment ?? 0,
        category,
      },
      chess,
      status: GAME_STATUS.WAITING,
      white: whiteSeat,
      black: blackSeat,
      spectators: [],
      moves: restoredMoves,
      timers: {
        whiteTime,
        blackTime,
        activePlayer: chess.turn(),
        lastMoveTime: null,
        timerInterval: null,
        pausedUntil: null,
        pauseTimeout: null,
        pauseMoveCount: null,
      },
      cleanupTimeout: null,
      botMoveTimeout: null,
      botActionTimeout: null,
      awaitingInitialJoin: false,
      drawOfferFrom: null,
      pauseOfferFrom: null,
      pauseOfferTimeout: null,
      lastPausedAt: null,
      rematchOfferFrom: null,
      capturedPieces: restoredCaptured,
      voiceState: {
        w: { hasVoice: false, isMuted: true },
        b: { hasVoice: false, isMuted: true },
      },
      createdAt: new Date(),
    };

    resumedRoom.cleanupTimeout = setTimeout(() => {
      const latest = rooms.get(roomId);
      if (!latest) return;
      const nobodyJoined = !latest.white?.connected && !latest.black?.connected;
      if (nobodyJoined) {
        RoomService.deleteRoom(roomId);
      }
    }, RESUMED_JOIN_GRACE_MS);

    activeResumedMatches.set(gameDoc.matchId, roomId);
    rooms.set(roomId, resumedRoom);
    return resumedRoom;
  },

  getAllRooms: () => {
    return Array.from(rooms.values())
      .filter((r) => r.status === GAME_STATUS.IN_PROGRESS && r.white && r.black)
      .sort((a, b) => {
        if (b.spectators.length !== a.spectators.length) {
          return b.spectators.length - a.spectators.length;
        }
        return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
      })
      .slice(0, 24)
      .map((r) => ({
        id: r.id,
        category: r.category || getCategoryForTimeControl(r.timeControl),
        label: r.timeControl?.label || '10 min',
        moveCount: Array.isArray(r.moves) ? r.moves.length : 0,
        spectatorCount: r.spectators.length,
        white: r.white
          ? { username: r.white.username, eloRating: r.white.eloRating }
          : null,
        black: r.black
          ? { username: r.black.username, eloRating: r.black.eloRating }
          : null,
      }));
  },
};

export const LIVE_ROOMS_LOBBY = 'lobby:live_rooms';
let liveLobbyBroadcastTimer = null;

export const notifyLiveRoomsWatchers = (io) => {
  const watcherCount = io?.sockets?.adapter?.rooms?.get(LIVE_ROOMS_LOBBY)?.size || 0;
  if (!watcherCount || liveLobbyBroadcastTimer) return;

  liveLobbyBroadcastTimer = setTimeout(() => {
    liveLobbyBroadcastTimer = null;
    const activeWatchers = io?.sockets?.adapter?.rooms?.get(LIVE_ROOMS_LOBBY)?.size || 0;
    if (!activeWatchers) return;
    io.to(LIVE_ROOMS_LOBBY).emit(SOCKET_EVENTS.LIVE_ROOMS_UPDATE, {
      rooms: RoomService.getAllRooms(),
    });
  }, 250);
};
