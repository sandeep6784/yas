import { Response } from 'express';
import { AuthRequest } from '../middleware/auth';
import { Device } from '../models/Device';
import { CallLog } from '../models/CallLog';
import { asyncHandler } from '../middleware/asyncHandler';

const startOfToday = () => {
  const d = new Date();
  d.setHours(0, 0, 0, 0);
  return d;
};

/**
 * GET /api/dashboard/recent
 * Latest 50 call logs, newest first.
 * Optional query: ?deviceId=dev_xxx to scope to one device.
 */
export const getRecent = asyncHandler(async (req: AuthRequest, res: Response) => {
  let match: Record<string, unknown> = {};
  if (req.query.deviceId) {
    const dev = await Device.findOne({ deviceId: req.query.deviceId }).select('_id');
    match = dev ? { device_id: dev._id } : { device_id: null };
  }

  const calls = await CallLog.find(match).sort({ timestamp: -1 }).limit(50).lean();

  res.json({
    count: calls.length,
    records: calls.map((c) => ({ type: 'call', timestamp: c.timestamp, data: c })),
  });
});

/**
 * GET /api/dashboard/stats
 * Summary counters for the dashboard.
 */
export const getStats = asyncHandler(async (_req: AuthRequest, res: Response) => {
  const today = startOfToday();

  const [callsToday, activeDevices, totalCalls] = await Promise.all([
    CallLog.countDocuments({ timestamp: { $gte: today } }),
    Device.countDocuments({ isActive: true, lastSeen: { $gte: today } }),
    CallLog.estimatedDocumentCount(),
  ]);

  res.json({
    today: {
      calls: callsToday,
      startOfDay: today.toISOString(),
    },
    totals: {
      calls: totalCalls,
    },
    activeDevices,
  });
});
