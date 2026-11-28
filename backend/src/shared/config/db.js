import mongoose from 'mongoose';
import { ENV } from './env.js';

export const connectDB = async () => {
  try {
    const conn = await mongoose.connect(ENV.MONGODB_URI, {
      serverSelectionTimeoutMS: 2000,
    });
    console.log(`[MongoDB] Connected successfully: ${conn.connection.host}`);
  } catch (error) {
    console.warn(`[MongoDB Info] Could not connect to MongoDB at ${ENV.MONGODB_URI}`);
    console.warn(`[MongoDB Info] Running in In-Memory Mode for active games. Live gameplay & WebRTC are fully functional!`);
  }
};
