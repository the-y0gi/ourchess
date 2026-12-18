import express from 'express';
import cors from 'cors';
import { ENV, getAllowedOrigins } from './shared/config/env.js';
import { isDbConnected } from './shared/config/db.js';
import { requestLogger } from './shared/middlewares/logger.js';
import { errorHandler } from './shared/middlewares/errorHandler.js';
import {
  globalApiLimiter,
  sanitizeInputMiddleware,
} from './shared/middlewares/rateLimiter.js';
import { sendError } from './shared/utils/apiResponse.js';
import authRoutes from './modules/auth/auth.routes.js';
import userRoutes from './modules/users/user.routes.js';
import roomRoutes from './modules/rooms/room.routes.js';
import gameRoutes from './modules/game/game.routes.js';
import webrtcRoutes from './modules/webrtc/webrtc.routes.js';
import friendRoutes from './modules/friends/friend.routes.js';

const app = express();
app.disable('x-powered-by');
app.set('trust proxy', 1);

const allowedOrigins = getAllowedOrigins();
const defaultJsonParser = express.json({ limit: '16kb', strict: true });
const analysisJsonParser = express.json({ limit: '256kb', strict: true });

// Security Headers
app.use((req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.setHeader('X-DNS-Prefetch-Control', 'off');
  res.setHeader('Permissions-Policy', 'camera=(), geolocation=()');
  res.setHeader('Cross-Origin-Resource-Policy', 'cross-origin');
  if (ENV.NODE_ENV === 'production') {
    res.setHeader('Strict-Transport-Security', 'max-age=31536000; includeSubDomains');
  }
  next();
});

// Strict Origin-Checked CORS
app.use(
  cors({
    origin: (origin, callback) => {
      if (!origin || allowedOrigins.includes(origin)) {
        return callback(null, true);
      }
      const corsErr = new Error('Origin not allowed by CORS');
      corsErr.statusCode = 403;
      return callback(corsErr);
    },
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization'],
  })
);

// Tight 16 KB body cap globally; allow bounded 256 KB solely for verified match analysis upload
app.use((req, res, next) => {
  const isAnalysisUpload =
    req.method === 'PUT' && /^\/api\/games\/[^/]+\/analysis\/?$/.test(req.path);
  return (isAnalysisUpload ? analysisJsonParser : defaultJsonParser)(req, res, next);
});
app.use(express.urlencoded({ extended: false, limit: '16kb' }));
app.use(sanitizeInputMiddleware);
app.use(requestLogger);

// Health Route
app.get('/health', (req, res) => {
  res.json({
    status: 'healthy',
    uptime: Math.floor(process.uptime()),
    timestamp: new Date().toISOString(),
    dbConnected: isDbConnected(),
  });
});

// Global API Flood Protection
app.use('/api', globalApiLimiter);

// Domain Routes
app.use('/api/auth', authRoutes);
app.use('/api/users', userRoutes);
app.use('/api/rooms', roomRoutes);
app.use('/api/games', gameRoutes);
app.use('/api/webrtc', webrtcRoutes);
app.use('/api/friends', friendRoutes);

app.use('/api', (req, res) => {
  return sendError(res, 'API endpoint not found', null, 404);
});

// Centralized Error Handling
app.use(errorHandler);

export default app;
