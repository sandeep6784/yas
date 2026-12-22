import { Router } from 'express';
import { registerDevice } from '../controllers/authController';

const router = Router();

// POST /api/auth/register — no auth required (bootstrap endpoint).
router.post('/register', registerDevice);

export default router;
