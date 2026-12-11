import { Router } from 'express';
import { resolveIceServers } from './iceServers.service.js';
import { sendSuccess } from '../../shared/utils/apiResponse.js';

const router = Router();

router.get('/ice-servers', async (req, res, next) => {
  try {
    const forceRefresh = req.query.refresh === '1';
    const result = await resolveIceServers({ forceRefresh });
    res.setHeader('Cache-Control', 'no-store');
    return sendSuccess(res, 'ICE servers resolved', result);
  } catch (error) {
    return next(error);
  }
});

export default router;
