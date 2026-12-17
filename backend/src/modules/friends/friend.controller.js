import { FriendService } from './friend.service.js';
import { sendError, sendSuccess } from '../../shared/utils/apiResponse.js';

export const FriendController = {
  getOverview: async (req, res) => {
    try {
      const data = await FriendService.getFriendsOverview(req.user.id);
      res.setHeader('Cache-Control', 'private, no-store');
      return sendSuccess(res, 'Friends retrieved', data);
    } catch (error) {
      return sendError(
        res,
        error?.message || 'Could not load friends',
        null,
        error?.statusCode || 500
      );
    }
  },

  searchPlayers: async (req, res) => {
    try {
      const q = typeof req.query?.q === 'string' ? req.query.q : '';
      const users = await FriendService.searchVerifiedPlayers(req.user.id, q);
      res.setHeader('Cache-Control', 'private, no-store');
      return sendSuccess(res, 'Players searched', { users });
    } catch (error) {
      return sendError(
        res,
        error?.message || 'Failed to search players',
        null,
        error?.statusCode || 500
      );
    }
  },

  sendRequest: async (req, res) => {
    try {
      const { targetUserId } = req.body || {};
      const result = await FriendService.sendFriendRequest(req.user.id, targetUserId);
      return sendSuccess(res, 'Friend request processed', result);
    } catch (error) {
      return sendError(
        res,
        error?.message || 'Could not send friend request',
        null,
        error?.statusCode || 400
      );
    }
  },

  respond: async (req, res) => {
    try {
      const { friendshipId } = req.params;
      const { action } = req.body || {};
      const result = await FriendService.respondToFriendRequest(req.user.id, friendshipId, action);
      return sendSuccess(res, 'Friend request updated', result);
    } catch (error) {
      return sendError(
        res,
        error?.message || 'Could not update friend request',
        null,
        error?.statusCode || 400
      );
    }
  },

  remove: async (req, res) => {
    try {
      const { friendshipId } = req.params;
      const result = await FriendService.removeFriend(req.user.id, friendshipId);
      return sendSuccess(res, 'Friend removed', result);
    } catch (error) {
      return sendError(
        res,
        error?.message || 'Could not remove friend',
        null,
        error?.statusCode || 400
      );
    }
  },
};
