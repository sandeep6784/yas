import { Response } from 'express';
import { AuthRequest } from '../middleware/auth';
import { CallLog } from '../models/CallLog';
import { validateCall } from '../utils/validators';
import { SyncResult, SyncPayload } from '../types';
import { asyncHandler } from '../middleware/asyncHandler';

/**
 * POST /api/data/sync
 * Body: { calls: [...] }
 *
 * Lenient ingest — every item is normalized with defaults (see validateCall)
 * and upserted via a single unordered bulkWrite. Re-sending the same batch is
 * idempotent thanks to the (device_id, callerNumber, timestamp) dedupe index.
 */
export const syncData = asyncHandler(async (req: AuthRequest, res: Response) => {
  const device = req.device!;
  const body = (req.body || {}) as SyncPayload;

  const callsIn = Array.isArray(body.calls) ? body.calls : [];

  // Hard cap to keep a single request from exhausting memory/DB.
  const MAX_BATCH = 1000;
  const batch = callsIn.slice(0, MAX_BATCH);

  const result: SyncResult = {
    calls: { received: callsIn.length, inserted: 0, updated: 0, rejected: 0 },
  };

  const callOps = batch.map((raw) => {
    const c = validateCall(raw);
    return {
      updateOne: {
        filter: {
          device_id: device._id,
          callerNumber: c.callerNumber,
          timestamp: c.timestamp,
        },
        update: { $set: { type: c.type, duration: c.duration } },
        upsert: true,
      },
    };
  });

  if (callOps.length) {
    const r = await CallLog.bulkWrite(callOps, { ordered: false });
    result.calls.inserted = r.upsertedCount;
    result.calls.updated = r.modifiedCount;
  }
  result.calls.rejected = callsIn.length - batch.length;

  // Update device lastSeen (fire-and-forget safe: awaited but cheap).
  device.lastSeen = new Date();
  await device.save();

  res.json({ success: true, deviceId: device.deviceId, ...result });
});
