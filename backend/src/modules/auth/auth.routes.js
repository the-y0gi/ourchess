import { Router } from 'express';
import { AuthController } from './auth.controller.js';
import { requireAuth, requireRegisteredUser } from '../../shared/middlewares/authMiddleware.js';

const router = Router();

router.post('/google', AuthController.googleLogin);
router.post('/guest', AuthController.guestSession);
router.get('/me', requireAuth, AuthController.getMe);
router.patch('/handle', requireRegisteredUser, AuthController.updateHandle);
router.post('/puzzle-streak', requireRegisteredUser, AuthController.updatePuzzleStreak);

export default router;
