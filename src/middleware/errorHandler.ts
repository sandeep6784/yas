import { Request, Response, NextFunction } from 'express';

/** Central error handler — must be registered last in app.ts. */
export function errorHandler(
  err: Error,
  _req: Request,
  res: Response,
  _next: NextFunction
): void {
  console.error('[error]', err);

  // Mongoose validation error
  if (err.name === 'ValidationError') {
    res.status(400).json({ error: 'Validation failed', details: err.message });
    return;
  }
  // MongoDB duplicate key
  if ((err as { code?: number }).code === 11000) {
    res.status(409).json({ error: 'Duplicate record' });
    return;
  }
  // JWT errors surface as 401
  if (err.name === 'JsonWebTokenError' || err.name === 'TokenExpiredError') {
    res.status(401).json({ error: 'Invalid or expired token' });
    return;
  }
  res.status(500).json({ error: 'Internal server error' });
}
