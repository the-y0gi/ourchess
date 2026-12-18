import {
  authenticateWithGoogle,
  getAuthenticatedProfile,
  issueGuestSession,
  recordRegisteredUserPuzzleOutcome,
  resolveOwnedGuestPreferredId,
  updateRegisteredUserHandle,
} from './auth.service.js';
import { sendError, sendSuccess } from '../../shared/utils/apiResponse.js';

export const AuthController = {
  googleLogin: async (req, res) => {
    try {
      const { idToken } = req.body || {};
      const result = await authenticateWithGoogle(idToken);
      return sendSuccess(res, 'Authenticated with Google', result);
    } catch (error) {
      const status = error?.statusCode || 401;
      return sendError(res, error?.message || 'Google authentication failed', null, status);
    }
  },

  guestSession: (req, res) => {
    try {
      const { preferredId, username } = req.body || {};
      const ownedPreferredId = resolveOwnedGuestPreferredId(
        req.headers?.authorization,
        preferredId
      );
      const result = issueGuestSession({
        preferredId: ownedPreferredId || undefined,
        allowPreferredId: Boolean(ownedPreferredId),
        username,
      });
      return sendSuccess(res, 'Guest session issued', result);
    } catch (error) {
      return sendError(res, 'Failed to issue guest session', error);
    }
  },

  getMe: async (req, res) => {
    try {
      const result = await getAuthenticatedProfile(req.user);
      if (!result) {
        return sendError(res, 'User session not found', null, 404);
      }
      return sendSuccess(res, 'Profile retrieved', result);
    } catch (error) {
      const status = error?.statusCode || 500;
      return sendError(res, error?.message || 'Failed to retrieve profile', null, status);
    }
  },

  updateHandle: async (req, res) => {
    try {
      const { username } = req.body || {};
      const result = await updateRegisteredUserHandle(req.user.id, username);
      return sendSuccess(res, 'Handle updated successfully', result);
    } catch (error) {
      const status = error?.statusCode || 400;
      return sendError(res, error?.message || 'Could not update handle', null, status);
    }
  },

  updatePuzzleStreak: async (req, res) => {
    try {
      const { puzzleId, outcome } = req.body || {};
      const result = await recordRegisteredUserPuzzleOutcome(req.user.id, {
        puzzleId,
        outcome,
      });
      return sendSuccess(res, 'Puzzle streak updated', result);
    } catch (error) {
      const status = error?.statusCode || 400;
      return sendError(res, error?.message || 'Could not update puzzle streak', null, status);
    }
  },
};
