import express from 'express';
import cors from 'cors';
import morgan from 'morgan';
import authRoutes from './routes/auth';
import dataRoutes from './routes/data';
import dashboardRoutes from './routes/dashboard';
import { globalLimiter } from './middleware/rateLimiter';
import { errorHandler } from './middleware/errorHandler';

export function createApp() {
  const app = express();

  // Render sits behind a proxy — trust the first hop so express-rate-limit
  // sees the real client IP from X-Forwarded-For.
  app.set('trust proxy', 1);

  app.use(cors());
  app.use(express.json({ limit: '5mb' })); // batches of small payloads
  app.use(morgan('dev'));
  app.use(globalLimiter);

  app.get('/health', (_req, res) => res.json({ status: 'ok' }));

  app.use('/api/auth', authRoutes);
  app.use('/api/data', dataRoutes);
  app.use('/api/dashboard', dashboardRoutes);

  // 404 fallback
  app.use((_req, res) => res.status(404).json({ error: 'Not found' }));

  app.use(errorHandler);

  return app;
}
