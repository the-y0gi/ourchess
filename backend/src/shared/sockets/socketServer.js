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

const MAX_CONNECTIONS_PER_IP = 18;
const MAX_TOTAL_CONNECTIONS = 5000;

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

const extractClientIp = (socket) => {
  const forwarded = socket.handshake?.headers?.['x-forwarded-for'];
  if (typeof forwarded === 'string' && forwarded.trim()) {
    return forwarded.split(',')[0].trim();
  }
  return socket.handshake?.address || 'unknown';
};

export const initializeSocketServer = (httpServer) => {
  const rateLimiter = createSocketRateLimiter();
  const activeSocketsByIp = new Map();

  const io = new Server(httpServer, {
    cors: {
      origin: getAllowedOrigins(),
      methods: ['GET', 'POST'],
      credentials: true,
    },
    maxHttpBufferSize: 1e5, // 100 KB cap per socket packet
    pingInterval: 25000,
    pingTimeout: 20000,
    connectTimeout: 15000,
  });

  PresenceService.setIoInstance(io);

  // Authenticate every Socket.IO handshake & enforce per-IP + global connection ceilings
  io.use(async (socket, next) => {
    if (io.engine.clientsCount >= MAX_TOTAL_CONNECTIONS) {
      const err = new Error('SERVER_BUSY');
      err.data = { code: 'SERVER_BUSY', message: 'Server is at capacity — try again shortly' };
      return next(err);
    }

    const clientIp = extractClientIp(socket);
    const currentIpCount = activeSocketsByIp.get(clientIp) || 0;
    if (currentIpCount >= MAX_CONNECTIONS_PER_IP) {
      const err = new Error('TOO_MANY_CONNECTIONS');
      err.data = {
        code: 'TOO_MANY_CONNECTIONS',
        message: 'Too many simultaneous connections from your network',
      };
      return next(err);
    }

    const token = extractSocketToken(socket);
    const verifiedUser = await resolveSocketAuthUser(token);
    if (!verifiedUser) {
      const err = new Error('AUTH_REQUIRED');
      err.data = { code: 'AUTH_REQUIRED', message: 'Valid session token required' };
      return next(err);
    }

    socket.data.user = verifiedUser;
    socket.data.clientIp = clientIp;
    return next();
  });

  io.on('connection', (socket) => {
    const clientIp = socket.data.clientIp || 'unknown';
    activeSocketsByIp.set(clientIp, (activeSocketsByIp.get(clientIp) || 0) + 1);
    let ipReleased = false;
    const releaseIpSlot = () => {
      if (ipReleased) return;
      ipReleased = true;
      const nextCount = (activeSocketsByIp.get(clientIp) || 1) - 1;
      if (nextCount <= 0) {
        activeSocketsByIp.delete(clientIp);
      } else {
        activeSocketsByIp.set(clientIp, nextCount);
      }
    };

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

      const { allowed, category, shouldDisconnect } = rateLimiter.checkLimit(socket.id, eventName);
      if (!allowed) {
        if (shouldDisconnect) {
          console.warn(`[Socket Security] Disconnecting abusive flood socket: ${socket.id}`);
          socket.emit(SOCKET_EVENTS.ROOM_ERROR, {
            message: 'Connection closed due to excessive event flooding.',
          });
          socket.disconnect(true);
          return;
        }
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
      releaseIpSlot();
      rateLimiter.cleanupSocket(socket.id);
      console.log(`[Socket Disconnected]: ${socket.id} (${reason})`);
    });
  });

  return io;
};
