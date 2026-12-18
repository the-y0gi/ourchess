import { Router } from 'express';
import { UserController } from './user.controller.js';
import { requireAuth } from '../../shared/middlewares/authMiddleware.js';
import { authEndpointLimiter } from '../../shared/middlewares/rateLimiter.js';

const router = Router();

router.post('/guest', authEndpointLimiter, UserController.createGuestUser);
router.get('/:id', requireAuth, UserController.getUserProfile);

export default router;
