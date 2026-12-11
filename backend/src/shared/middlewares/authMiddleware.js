import { verifyAuthToken } from '../../modules/auth/auth.service.js';
import { sendError } from '../utils/apiResponse.js';

const extractBearerToken = (req) => {
  const authHeader = req.headers?.authorization;
  if (typeof authHeader !== 'string') return '';
  const match = /^Bearer\s+(.+)$/i.exec(authHeader.trim());
  return match ? match[1].trim() : '';
};

export const requireAuth = (req, res, next) => {
  const token = extractBearerToken(req);
  const user = verifyAuthToken(token);
  if (!user) {
    return sendError(res, 'Authentication required', null, 401);
  }
  req.user = user;
  return next();
};

export const requireRegisteredUser = (req, res, next) => {
  return requireAuth(req, res, () => {
    if (req.user?.isGuest) {
      return sendError(res, 'Sign in with Google to use this feature', null, 403);
    }
    return next();
  });
};
