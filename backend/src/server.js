import http from 'http';
import app from './app.js';
import { ENV } from './shared/config/env.js';
import { connectDB } from './shared/config/db.js';
import { initializeSocketServer } from './shared/sockets/socketServer.js';

const startServer = () => {
  // Create HTTP & Socket.io Servers with Slowloris timeout safeguards
  const httpServer = http.createServer(app);
  httpServer.requestTimeout = 30_000;
  httpServer.headersTimeout = 15_000;
  httpServer.keepAliveTimeout = 65_000;
  httpServer.maxHeadersCount = 64;

  const io = initializeSocketServer(httpServer);

  httpServer.listen(ENV.PORT, () => {
    console.log(`===============================================`);
    console.log(`🚀 Chess Server running on port ${ENV.PORT}`);
    console.log(`📡 WebSocket & WebRTC Signaling Ready`);
    console.log(`🌐 Allowed Client: ${ENV.CLIENT_URL}`);
    console.log(`===============================================`);

    // Connect DB in background
    connectDB();
  });

  const gracefulShutdown = (signal) => {
    console.log(`[Server] Received ${signal} — closing connections cleanly...`);
    io.close(() => {
      httpServer.close(() => {
        process.exit(0);
      });
    });
    setTimeout(() => process.exit(0), 5000).unref();
  };

  process.on('SIGTERM', () => gracefulShutdown('SIGTERM'));
  process.on('SIGINT', () => gracefulShutdown('SIGINT'));

  process.on('unhandledRejection', (reason) => {
    console.error('[Process Guard] Unhandled promise rejection:', reason);
  });

  process.on('uncaughtExceptionMonitor', (err, origin) => {
    console.error(`[Process Guard] Uncaught exception (${origin}):`, err);
  });
};

startServer();
