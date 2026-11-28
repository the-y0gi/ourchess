import express from 'express';
import cors from 'cors';
import { ENV } from './shared/config/env.js';
import { requestLogger } from './shared/middlewares/logger.js';
import { errorHandler } from './shared/middlewares/errorHandler.js';
import userRoutes from './modules/users/user.routes.js';

const app = express();

// Global Middlewares
app.use(
  cors({
    origin: [ENV.CLIENT_URL, 'http://localhost:3000'],
    credentials: true,
  })
);
app.use(express.json());
app.use(requestLogger);

// Health Route
app.get('/health', (req, res) => {
  res.json({
    status: 'healthy',
    uptime: process.uptime(),
    timestamp: new Date().toISOString(),
    environment: ENV.NODE_ENV,
  });
});

// Domain Routes
app.use('/api/users', userRoutes);

// Centralized Error Handling
app.use(errorHandler);

export default app;
