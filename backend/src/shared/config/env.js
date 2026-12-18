import dotenv from 'dotenv';
dotenv.config();

const DEV_DEFAULT_JWT_SECRET = 'chess_dev_secret_2026';

const normalizeOrigin = (value) =>
  typeof value === 'string' ? value.trim().replace(/\/+$/, '') : '';

const resolvedNodeEnv = process.env.NODE_ENV || 'development';
const rawJwtSecret = typeof process.env.JWT_SECRET === 'string' ? process.env.JWT_SECRET.trim() : '';

if (resolvedNodeEnv === 'production') {
  if (
    !rawJwtSecret ||
    rawJwtSecret === DEV_DEFAULT_JWT_SECRET ||
    rawJwtSecret.length < 24
  ) {
    throw new Error(
      '[Security Error] JWT_SECRET must be set to a strong random secret (>= 24 chars) in production.'
    );
  }
}

export const ENV = {
  PORT: process.env.PORT || 5000,
  CLIENT_URL: normalizeOrigin(process.env.CLIENT_URL) || 'http://localhost:3000',
  MONGODB_URI: process.env.MONGODB_URI || 'mongodb://localhost:27017/chess_app',
  NODE_ENV: resolvedNodeEnv,
  JWT_SECRET: rawJwtSecret || DEV_DEFAULT_JWT_SECRET,
  GOOGLE_CLIENT_ID: normalizeOrigin(process.env.GOOGLE_CLIENT_ID || ''),
};

/**
 * Resolve allowed CORS origins from CLIENT_URL (supports comma-separated list)
 * while restricting automatic localhost access to non-production environments.
 */
export const getAllowedOrigins = () => {
  const configured = ENV.CLIENT_URL.split(',')
    .map(normalizeOrigin)
    .filter((origin) => /^https?:\/\//i.test(origin));

  if (ENV.NODE_ENV !== 'production') {
    configured.push('http://localhost:3000');
  }

  return Array.from(new Set(configured));
};
