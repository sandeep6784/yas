import { Router } from 'express';
import { authMiddleware } from '../middleware/auth';
import { syncLimiter } from '../middleware/rateLimiter';
import { syncData } from '../controllers/syncController';

const router = Router();

// All data endpoints require JWT (Bearer) or API key (X-API-Key).
router.use(authMiddleware);

// Stricter per-IP limiter on top of the global one for bulk ingestion.
router.post('/sync', syncLimiter, syncData);

export default router;
