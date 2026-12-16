import mongoose from 'mongoose';
import { ENV } from './env.js';

let listenersAttached = false;

export const isDbConnected = () => mongoose.connection.readyState === 1;

export const connectDB = async () => {
  if (!listenersAttached) {
    listenersAttached = true;
    mongoose.connection.on('error', (err) => {
      console.warn('[MongoDB Warning] Connection error:', err.message);
    });
    mongoose.connection.on('disconnected', () => {
      console.warn('[MongoDB Info] Disconnected from database');
    });
  }

  if (isDbConnected()) return true;

  try {
    const conn = await mongoose.connect(ENV.MONGODB_URI, {
      minPoolSize: 2,
      maxPoolSize: 12,
      maxIdleTimeMS: 60000,
      serverSelectionTimeoutMS: 5000,
      connectTimeoutMS: 8000,
      socketTimeoutMS: 30000,
    });
    console.log(`[MongoDB] Connected successfully: ${conn.connection.host}`);
    return true;
  } catch (error) {
    console.warn(`[MongoDB Info] Could not connect to MongoDB (${error.message})`);
    console.warn(
      `[MongoDB Info] Running in In-Memory Mode for active games. Live gameplay & WebRTC remain functional; persistent accounts require MongoDB.`
    );
    return false;
  }
};
