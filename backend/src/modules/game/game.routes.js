import { Router } from 'express';
import { GameController } from './game.controller.js';
import { requireRegisteredUser } from '../../shared/middlewares/authMiddleware.js';
import {
  analysisSaveLimiter,
  mutationLimiter,
} from '../../shared/middlewares/rateLimiter.js';

const router = Router();

router.get('/history', requireRegisteredUser, GameController.getHistory);
router.get('/paused', requireRegisteredUser, GameController.getPausedGames);
router.delete('/paused/:matchId', requireRegisteredUser, mutationLimiter, GameController.discardPausedGame);
router.put('/:matchId/analysis', requireRegisteredUser, analysisSaveLimiter, GameController.saveAnalysis);
router.get('/:matchId', requireRegisteredUser, GameController.getReplay);

export default router;
