import express from 'express';
import cors from 'cors';
import { ENV, getAllowedOrigins } from './shared/config/env.js';
import { isDbConnected } from './shared/config/db.js';
import { requestLogger } from './shared/middlewares/logger.js';
import { errorHandler } from './shared/middlewares/errorHandler.js';
import authRoutes from './modules/auth/auth.routes.js';
import userRoutes from './modules/users/user.routes.js';
import roomRoutes from './modules/rooms/room.routes.js';
import gameRoutes from './modules/game/game.routes.js';
import webrtcRoutes from './modules/webrtc/webrtc.routes.js';
import friendRoutes from './modules/friends/friend.routes.js';

const app = express();
app.disable('x-powered-by');

// Security Headers
app.use((req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  next();
});

// Global Middlewares
app.use(
  cors({
    origin: getAllowedOrigins(),
    credentials: true,
  })
);
app.use(express.json({ limit: '16kb' }));
app.use(requestLogger);

// Health Route
app.get('/health', (req, res) => {
  res.json({
    status: 'healthy',
    uptime: process.uptime(),
    timestamp: new Date().toISOString(),
    environment: ENV.NODE_ENV,
    dbConnected: isDbConnected(),
  });
});

// Domain Routes
app.use('/api/auth', authRoutes);
app.use('/api/users', userRoutes);
app.use('/api/rooms', roomRoutes);
app.use('/api/games', gameRoutes);
app.use('/api/webrtc', webrtcRoutes);
app.use('/api/friends', friendRoutes);

// Centralized Error Handling
app.use(errorHandler);

export default app;
