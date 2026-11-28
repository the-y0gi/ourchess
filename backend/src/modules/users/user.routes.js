import { Router } from 'express';
import { UserController } from './user.controller.js';

const router = Router();

router.post('/guest', UserController.createGuestUser);
router.get('/:id', UserController.getUserProfile);

export default router;
