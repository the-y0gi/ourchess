import http from 'http';
import app from './app.js';
import { ENV } from './shared/config/env.js';
import { connectDB } from './shared/config/db.js';
import { initializeSocketServer } from './shared/sockets/socketServer.js';

const startServer = () => {
  // Create HTTP & Socket.io Servers
  const httpServer = http.createServer(app);
  initializeSocketServer(httpServer);

  httpServer.listen(ENV.PORT, () => {
    console.log(`===============================================`);
    console.log(`🚀 Chess Server running on port ${ENV.PORT}`);
    console.log(`📡 WebSocket & WebRTC Signaling Ready`);
    console.log(`🌐 Allowed Client: ${ENV.CLIENT_URL}`);
    console.log(`===============================================`);

    // Connect DB in background
    connectDB();
  });
};

startServer();
