import { User } from './user.model.js';
import { sendSuccess, sendError } from '../../shared/utils/apiResponse.js';
import { v4 as uuidv4 } from 'uuid';

export const UserController = {
  createGuestUser: async (req, res) => {
    try {
      const guestId = uuidv4().substring(0, 6);
      const guestUser = {
        id: `guest_${guestId}`,
        username: `Guest_${guestId}`,
        isGuest: true,
        eloRating: 1200,
        avatar: `https://api.dicebear.com/7.x/bottts/svg?seed=Guest_${guestId}`,
      };

      return sendSuccess(res, 'Guest user created', guestUser);
    } catch (error) {
      return sendError(res, 'Failed to create guest user', error);
    }
  },

  getUserProfile: async (req, res) => {
    try {
      const { id } = req.params;
      if (id.startsWith('guest_')) {
        return sendSuccess(res, 'Guest profile', {
          id,
          username: id,
          isGuest: true,
          eloRating: 1200,
        });
      }

      const user = await User.findById(id);
      if (!user) {
        return sendError(res, 'User not found', null, 404);
      }
      return sendSuccess(res, 'User profile retrieved', user);
    } catch (error) {
      return sendError(res, 'Error fetching profile', error);
    }
  },
};
