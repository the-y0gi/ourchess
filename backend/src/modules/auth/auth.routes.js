import { Router } from 'express';
import { AuthController } from './auth.controller.js';
import { requireAuth, requireRegisteredUser } from '../../shared/middlewares/authMiddleware.js';
import {
  authEndpointLimiter,
  mutationLimiter,
} from '../../shared/middlewares/rateLimiter.js';

const router = Router();

router.post('/google', authEndpointLimiter, AuthController.googleLogin);
router.post('/guest', authEndpointLimiter, AuthController.guestSession);
router.get('/me', requireAuth, AuthController.getMe);
router.patch('/handle', requireRegisteredUser, mutationLimiter, AuthController.updateHandle);
router.post(
  '/puzzle-streak',
  requireRegisteredUser,
  mutationLimiter,
  AuthController.updatePuzzleStreak
);

export default router;
