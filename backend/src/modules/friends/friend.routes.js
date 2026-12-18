import { Router } from 'express';
import { FriendController } from './friend.controller.js';
import { requireRegisteredUser } from '../../shared/middlewares/authMiddleware.js';
import { mutationLimiter } from '../../shared/middlewares/rateLimiter.js';

const router = Router();

// Strict verified-only access: Guest sessions receive 403 on all friend operations
router.use(requireRegisteredUser);

router.get('/', FriendController.getOverview);
router.get('/search', FriendController.searchPlayers);
router.post('/request', mutationLimiter, FriendController.sendRequest);
router.post('/:friendshipId/respond', mutationLimiter, FriendController.respond);
router.delete('/:friendshipId', mutationLimiter, FriendController.remove);

export default router;
