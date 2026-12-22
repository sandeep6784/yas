import { Request, Response, NextFunction } from 'express';
import jwt from 'jsonwebtoken';
import crypto from 'crypto';
import { Device } from '../models/Device';

export interface AuthRequest extends Request {
  device?: InstanceType<typeof Device>;
  /** Set when the caller authenticated via API key instead of JWT. */
  viaApiKey?: boolean;
}

const JWT_SECRET = process.env.JWT_SECRET || 'dev_secret_change_me';

/**
 * Accepts either:
 *   Authorization: Bearer <jwt>
 *   X-API-Key: <deviceId>:<apiKey>
 * The API key is compared against a SHA-256 hash stored on the device.
 */
export async function authMiddleware(
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const authHeader = req.headers.authorization;
    const apiKeyHeader = req.headers['x-api-key'] as string | undefined;

    if (authHeader?.startsWith('Bearer ')) {
      const token = authHeader.slice(7);
      const payload = jwt.verify(token, JWT_SECRET) as { deviceId: string };
      const device = await Device.findOne({ deviceId: payload.deviceId, isActive: true });
      if (!device) {
        res.status(401).json({ error: 'Device not found or inactive' });
        return;
      }
      req.device = device;
      next();
      return;
    }

    if (apiKeyHeader) {
      // Expected format: "<deviceId>:<rawApiKey>"
      const sep = apiKeyHeader.indexOf(':');
      if (sep === -1) {
        res.status(401).json({ error: 'Malformed X-API-Key header' });
        return;
      }
      const deviceId = apiKeyHeader.slice(0, sep);
      const rawKey = apiKeyHeader.slice(sep + 1);
      const keyHash = crypto.createHash('sha256').update(rawKey).digest('hex');

      const device = await Device.findOne({ deviceId, isActive: true });
      if (!device || device.apiKey !== keyHash) {
        res.status(401).json({ error: 'Invalid API key' });
        return;
      }
      req.device = device;
      req.viaApiKey = true;
      next();
      return;
    }

    res.status(401).json({ error: 'Missing credentials' });
  } catch (err) {
    res.status(401).json({ error: 'Invalid token' });
  }
}

/** Sign a JWT for a device. */
export function signToken(deviceId: string): string {
  return jwt.sign({ deviceId }, JWT_SECRET, {
    expiresIn: (process.env.JWT_EXPIRES_IN || '7d') as jwt.SignOptions['expiresIn'],
  });
}

/** Hash a raw API key for storage. */
export function hashApiKey(rawKey: string): string {
  return crypto.createHash('sha256').update(rawKey).digest('hex');
}
