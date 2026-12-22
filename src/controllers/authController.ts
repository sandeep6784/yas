import { Request, Response } from 'express';
import crypto from 'crypto';
import { Device } from '../models/Device';
import { signToken, hashApiKey } from '../middleware/auth';
import { asyncHandler } from '../middleware/asyncHandler';

/**
 * POST /api/auth/register
 * Body: { "name": "optional device label" }
 * Returns: { deviceId, apiKey, token }
 * The raw apiKey is returned ONLY once — store it on the device.
 */
export const registerDevice = asyncHandler(async (req: Request, res: Response) => {
  const name = typeof req.body?.name === 'string' ? req.body.name.slice(0, 100) : '';

  const deviceId = `dev_${crypto.randomBytes(8).toString('hex')}`;
  const rawApiKey = `${process.env.API_KEY_PREFIX || 'apk_'}${crypto
    .randomBytes(24)
    .toString('hex')}`;

  const device = await Device.create({
    deviceId,
    name,
    apiKey: hashApiKey(rawApiKey),
    isActive: true,
    lastSeen: new Date(),
  });

  const token = signToken(device.deviceId);

  res.status(201).json({
    deviceId: device.deviceId,
    apiKey: rawApiKey,
    token,
    message: 'Store the apiKey securely — it cannot be retrieved later.',
  });
});
