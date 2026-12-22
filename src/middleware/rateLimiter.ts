import rateLimit from 'express-rate-limit';

/**
 * Global limiter — applies per IP. The /api/data/sync route additionally
 * applies a stricter per-device limiter (see routes/data.ts).
 */
export const globalLimiter = rateLimit({
  windowMs: Number(process.env.RATE_LIMIT_WINDOW_MS || 60000),
  max: Number(process.env.RATE_LIMIT_MAX || 120),
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Too many requests, please slow down' },
});

/** Stricter limiter for the bulk sync endpoint (per IP as a baseline). */
export const syncLimiter = rateLimit({
  windowMs: Number(process.env.RATE_LIMIT_WINDOW_MS || 60000),
  max: 30,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Sync rate limit exceeded' },
});
