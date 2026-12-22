import { Response } from 'express';
import { AuthRequest } from '../middleware/auth';
import { Device } from '../models/Device';
import { CallLog } from '../models/CallLog';
import { Sms } from '../models/Sms';
import { Notification } from '../models/Notification';
import { asyncHandler } from '../middleware/asyncHandler';

const startOfToday = () => {
  const d = new Date();
  d.setHours(0, 0, 0, 0);
  return d;
};

/**
 * GET /api/dashboard/recent
 * Latest 50 records across calls, SMS and notifications, newest first.
 * Optional query: ?deviceId=dev_xxx to scope to one device.
 */
export const getRecent = asyncHandler(async (req: AuthRequest, res: Response) => {
  const deviceFilter = req.query.deviceId
    ? { device_id: req.query.deviceId }
    : {};

  // Resolve device_id ObjectIds if a deviceId string filter is given.
  let match: Record<string, unknown> = deviceFilter;
  if (req.query.deviceId) {
    const dev = await Device.findOne({ deviceId: req.query.deviceId }).select('_id');
    match = dev ? { device_id: dev._id } : { device_id: null };
  }

  const [calls, sms, notifications] = await Promise.all([
    CallLog.find(match).sort({ timestamp: -1 }).limit(50).lean(),
    Sms.find(match).sort({ timestamp: -1 }).limit(50).lean(),
    Notification.find(match).sort({ timestamp: -1 }).limit(50).lean(),
  ]);

  const merged = [
    ...calls.map((c) => ({ type: 'call', timestamp: c.timestamp, data: c })),
    ...sms.map((s) => ({ type: 'sms', timestamp: s.timestamp, data: s })),
    ...notifications.map((n) => ({ type: 'notification', timestamp: n.timestamp, data: n })),
  ]
    .sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime())
    .slice(0, 50);

  res.json({ count: merged.length, records: merged });
});

/**
 * GET /api/dashboard/stats
 * Summary counters for the dashboard.
 */
export const getStats = asyncHandler(async (_req: AuthRequest, res: Response) => {
  const today = startOfToday();

  const [callsToday, smsToday, activeDevices, totalCalls, totalSms, totalNotifs] =
    await Promise.all([
      CallLog.countDocuments({ timestamp: { $gte: today } }),
      Sms.countDocuments({ timestamp: { $gte: today } }),
      Device.countDocuments({ isActive: true, lastSeen: { $gte: today } }),
      CallLog.estimatedDocumentCount(),
      Sms.estimatedDocumentCount(),
      Notification.estimatedDocumentCount(),
    ]);

  res.json({
    today: {
      calls: callsToday,
      sms: smsToday,
      startOfDay: today.toISOString(),
    },
    totals: {
      calls: totalCalls,
      sms: totalSms,
      notifications: totalNotifs,
    },
    activeDevices,
  });
});
