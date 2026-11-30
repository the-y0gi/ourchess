import { Router } from 'express';
import { RoomController } from './room.controller.js';

const router = Router();

router.get('/live', RoomController.getLiveRooms);

export default router;
