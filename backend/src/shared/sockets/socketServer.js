import { Server } from 'socket.io';
import { ENV } from '../config/env.js';
import { registerRoomHandlers } from '../../modules/rooms/room.socket.js';
import { registerGameHandlers } from '../../modules/game/game.socket.js';
import { registerWebRTCHandlers } from '../../modules/webrtc/webrtc.socket.js';
import { registerSpectatorHandlers } from '../../modules/spectators/spectator.socket.js';
import { registerMatchmakingHandlers } from '../../modules/matchmaking/matchmaking.socket.js';
import { registerChatHandlers } from '../../modules/chat/chat.socket.js';

export const initializeSocketServer = (httpServer) => {
  const io = new Server(httpServer, {
    cors: {
      origin: [ENV.CLIENT_URL, 'http://localhost:3000'],
      methods: ['GET', 'POST'],
      credentials: true,
    },
    pingInterval: 25000,
    pingTimeout: 20000,
  });

  io.on('connection', (socket) => {
    console.log(`[Socket Connected]: ${socket.id}`);

    // Register handlers from domain modules (Modular Monolith)
    registerRoomHandlers(io, socket);
    registerGameHandlers(io, socket);
    registerWebRTCHandlers(io, socket);
    registerSpectatorHandlers(io, socket);
    registerMatchmakingHandlers(io, socket);
    registerChatHandlers(io, socket);

    socket.on('disconnect', (reason) => {
      console.log(`[Socket Disconnected]: ${socket.id} (${reason})`);
    });
  });

  return io;
};
