import { Response } from 'express';
import crypto from 'crypto';
import { AuthRequest } from '../middleware/auth';
import { CallLog } from '../models/CallLog';
import { Sms } from '../models/Sms';
import { Notification } from '../models/Notification';
import { validateCall, validateSms, validateNotification } from '../utils/validators';
import { SyncResult, SyncPayload } from '../types';
import { asyncHandler } from '../middleware/asyncHandler';

const notifHash = (app: string, title: string, body: string) =>
  crypto.createHash('sha256').update(`${app}|${title}|${body}`).digest('hex');

/**
 * POST /api/data/sync
 * Body: { calls: [...], sms: [...], notifications: [...] }
 *
 * Each item is validated, then upserted via a single unordered bulkWrite so
 * large batches are one round-trip per collection and duplicates are ignored.
 * Records are deduplicated on (device_id + natural key + timestamp).
 */
export const syncData = asyncHandler(async (req: AuthRequest, res: Response) => {
  const device = req.device!;
  const body = (req.body || {}) as SyncPayload;

  const callsIn = Array.isArray(body.calls) ? body.calls : [];
  const smsIn = Array.isArray(body.sms) ? body.sms : [];
  const notifsIn = Array.isArray(body.notifications) ? body.notifications : [];

  // Hard cap to keep a single request from exhausting memory/DB.
  const MAX_BATCH = 1000;
  const truncate = <T>(arr: T[]) => arr.slice(0, MAX_BATCH);

  const result: SyncResult = {
    calls: { received: callsIn.length, inserted: 0, updated: 0, rejected: 0 },
    sms: { received: smsIn.length, inserted: 0, updated: 0, rejected: 0 },
    notifications: { received: notifsIn.length, inserted: 0, updated: 0, rejected: 0 },
  };

  // --- Calls ---------------------------------------------------------------
  const callOps = truncate(callsIn)
    .map(validateCall)
    .filter((c): c is NonNullable<typeof c> => c !== null)
    .map((c) => ({
      updateOne: {
        filter: {
          device_id: device._id,
          callerNumber: c.callerNumber,
          timestamp: c.timestamp,
        },
        update: { $set: { type: c.type, duration: c.duration } },
        upsert: true,
      },
    }));
  result.calls.rejected = truncate(callsIn).length - callOps.length;
  if (callOps.length) {
    const r = await CallLog.bulkWrite(callOps, { ordered: false });
    result.calls.inserted = r.upsertedCount;
    result.calls.updated = r.modifiedCount;
  }

  // --- SMS -----------------------------------------------------------------
  const smsOps = truncate(smsIn)
    .map(validateSms)
    .filter((s): s is NonNullable<typeof s> => s !== null)
    .map((s) => ({
      updateOne: {
        filter: {
          device_id: device._id,
          senderNumber: s.senderNumber,
          timestamp: s.timestamp,
        },
        update: { $set: { messageBody: s.messageBody, direction: s.direction } },
        upsert: true,
      },
    }));
  result.sms.rejected = truncate(smsIn).length - smsOps.length;
  if (smsOps.length) {
    const r = await Sms.bulkWrite(smsOps, { ordered: false });
    result.sms.inserted = r.upsertedCount;
    result.sms.updated = r.modifiedCount;
  }

  // --- Notifications -------------------------------------------------------
  const notifOps = truncate(notifsIn)
    .map(validateNotification)
    .filter((n): n is NonNullable<typeof n> => n !== null)
    .map((n) => ({
      updateOne: {
        filter: {
          device_id: device._id,
          contentHash: notifHash(n.app_name, n.title, n.body),
          timestamp: n.timestamp,
        },
        update: { $set: { app_name: n.app_name, title: n.title, body: n.body } },
        upsert: true,
      },
    }));
  result.notifications.rejected = truncate(notifsIn).length - notifOps.length;
  if (notifOps.length) {
    const r = await Notification.bulkWrite(notifOps, { ordered: false });
    result.notifications.inserted = r.upsertedCount;
    result.notifications.updated = r.modifiedCount;
  }

  // Update device lastSeen (fire-and-forget safe: awaited but cheap).
  device.lastSeen = new Date();
  await device.save();

  res.json({ success: true, deviceId: device.deviceId, ...result });
});
