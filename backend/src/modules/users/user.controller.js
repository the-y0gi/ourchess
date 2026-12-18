import mongoose from 'mongoose';
import { User, formatPublicProfile } from './user.model.js';
import { issueGuestSession, resolveOwnedGuestPreferredId } from '../auth/auth.service.js';
import { computeHeadlineElo, normalizeCategoryRatings } from '../../shared/constants/game.js';
import { sendSuccess, sendError } from '../../shared/utils/apiResponse.js';

export const UserController = {
  createGuestUser: async (req, res) => {
    try {
      const { preferredId, username } = req.body || {};
      const ownedPreferredId = resolveOwnedGuestPreferredId(
        req.headers?.authorization,
        preferredId
      );
      const { token, user } = issueGuestSession({
        preferredId: ownedPreferredId || undefined,
        allowPreferredId: Boolean(ownedPreferredId),
        username,
      });
      return sendSuccess(res, 'Guest user created', { ...user, token });
    } catch (error) {
      return sendError(res, 'Failed to create guest user', error);
    }
  },

  getUserProfile: async (req, res) => {
    try {
      const { id } = req.params;
      if (id.startsWith('guest_')) {
        const guestRatings = normalizeCategoryRatings(null);
        return sendSuccess(res, 'Guest profile', {
          id,
          username: 'Guest',
          isGuest: true,
          eloRating: computeHeadlineElo(guestRatings),
          ratings: guestRatings,
        });
      }

      if (!mongoose.isValidObjectId(id)) {
        return sendError(res, 'Invalid user ID format', null, 400);
      }

      const user = await User.findById(id).select('-__v -email -googleId');
      if (!user) {
        return sendError(res, 'User not found', null, 404);
      }
      return sendSuccess(res, 'User profile retrieved', formatPublicProfile(user));
    } catch (error) {
      return sendError(res, 'Error fetching profile', error);
    }
  },
};
