import { Router } from 'express';
import { authMiddleware } from '../middleware/auth';
import { getRecent, getStats } from '../controllers/dashboardController';

const router = Router();

router.use(authMiddleware);

router.get('/recent', getRecent);
router.get('/stats', getStats);

export default router;
