import { Server } from 'socket.io';
import { getAllowedOrigins } from '../config/env.js';
import { resolveSocketAuthUser } from '../../modules/auth/auth.service.js';
import { SOCKET_EVENTS } from '../constants/events.js';
import { createSocketRateLimiter } from './socketRateLimiter.js';
import { registerRoomHandlers } from '../../modules/rooms/room.socket.js';
import { registerGameHandlers } from '../../modules/game/game.socket.js';
import { registerWebRTCHandlers } from '../../modules/webrtc/webrtc.socket.js';
import { registerSpectatorHandlers } from '../../modules/spectators/spectator.socket.js';
import { registerMatchmakingHandlers } from '../../modules/matchmaking/matchmaking.socket.js';
import { registerChatHandlers } from '../../modules/chat/chat.socket.js';
import { registerFriendHandlers } from '../../modules/friends/friend.socket.js';
import { PresenceService } from '../../modules/friends/presence.service.js';

const extractSocketToken = (socket) => {
  const authToken = socket.handshake?.auth?.token;
  if (typeof authToken === 'string' && authToken.trim()) {
    return authToken.trim();
  }
  const authHeader = socket.handshake?.headers?.authorization;
  if (typeof authHeader === 'string') {
    const match = /^Bearer\s+(.+)$/i.exec(authHeader.trim());
    if (match) return match[1].trim();
  }
  return '';
};

export const initializeSocketServer = (httpServer) => {
  const rateLimiter = createSocketRateLimiter();

  const io = new Server(httpServer, {
    cors: {
      origin: getAllowedOrigins(),
      methods: ['GET', 'POST'],
      credentials: true,
    },
    maxHttpBufferSize: 1e5, // 100 KB cap per socket packet
    pingInterval: 25000,
    pingTimeout: 20000,
  });

  PresenceService.setIoInstance(io);

  // Authenticate every Socket.IO handshake using verified Google JWT or signed Guest token
  io.use(async (socket, next) => {
    const token = extractSocketToken(socket);
    const verifiedUser = await resolveSocketAuthUser(token);
    if (!verifiedUser) {
      const err = new Error('AUTH_REQUIRED');
      err.data = { code: 'AUTH_REQUIRED', message: 'Valid session token required' };
      return next(err);
    }

    socket.data.user = verifiedUser;
    return next();
  });

  io.on('connection', (socket) => {
    console.log(
      `[Socket Connected]: ${socket.id} (${socket.data.user?.username || 'User'}, ${
        socket.data.user?.isGuest ? 'guest' : 'verified'
      })`
    );

    let lastRateWarningAt = 0;

    // Protect all socket events against flood/spam attacks
    socket.use((packet, next) => {
      const eventName = Array.isArray(packet) ? packet[0] : '';
      if (typeof eventName !== 'string' || !eventName || eventName.length > 64) {
        return next(new Error('Invalid event name'));
      }

      const { allowed, category } = rateLimiter.checkLimit(socket.id, eventName);
      if (!allowed) {
        const now = Date.now();
        if (category !== 'webrtc' && now - lastRateWarningAt > 2000) {
          lastRateWarningAt = now;
          socket.emit(SOCKET_EVENTS.ROOM_ERROR, {
            message: 'Too many requests — slow down a moment.',
          });
        }
        return;
      }

      return next();
    });

    // Register handlers from domain modules (Modular Monolith)
    registerRoomHandlers(io, socket);
    registerGameHandlers(io, socket);
    registerWebRTCHandlers(io, socket);
    registerSpectatorHandlers(io, socket);
    registerMatchmakingHandlers(io, socket);
    registerChatHandlers(io, socket);
    registerFriendHandlers(io, socket);

    socket.on('disconnect', (reason) => {
      rateLimiter.cleanupSocket(socket.id);
      console.log(`[Socket Disconnected]: ${socket.id} (${reason})`);
    });
  });

  return io;
};
