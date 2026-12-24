import { Router } from 'express';
import { optionalAuth } from '../middleware/auth';
import { syncLimiter } from '../middleware/rateLimiter';
import { syncData } from '../controllers/syncController';

const router = Router();

// Public ingest: anyone can POST data. If valid credentials are supplied the
// records are attributed to that device; otherwise they go to "public-ingest".
// Rate limiting still applies per IP to prevent spam.
router.post('/sync', syncLimiter, optionalAuth, syncData);

export default router;
