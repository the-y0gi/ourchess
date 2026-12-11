import dotenv from 'dotenv';
dotenv.config();

const normalizeOrigin = (value) =>
  typeof value === 'string' ? value.trim().replace(/\/+$/, '') : '';

export const ENV = {
  PORT: process.env.PORT || 5000,
  CLIENT_URL: normalizeOrigin(process.env.CLIENT_URL) || 'http://localhost:3000',
  MONGODB_URI: process.env.MONGODB_URI || 'mongodb://localhost:27017/chess_app',
  NODE_ENV: process.env.NODE_ENV || 'development',
  JWT_SECRET: process.env.JWT_SECRET || 'chess_dev_secret_2026',
  GOOGLE_CLIENT_ID: normalizeOrigin(process.env.GOOGLE_CLIENT_ID || ''),
};

/**
 * Resolve allowed CORS origins from CLIENT_URL (supports comma-separated list)
 * while automatically stripping trailing slashes and keeping localhost dev access.
 */
export const getAllowedOrigins = () => {
  const configured = ENV.CLIENT_URL.split(',')
    .map(normalizeOrigin)
    .filter(Boolean);

  return Array.from(new Set([...configured, 'http://localhost:3000']));
};
