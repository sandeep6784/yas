import { CallPayload, SmsPayload, NotificationPayload } from '../types';

/**
 * Lightweight runtime validators. Each returns the sanitized object or null.
 * Designed for high-frequency small payloads — no schema library overhead.
 */

const isNonEmptyString = (v: unknown, max = 500): v is string =>
  typeof v === 'string' && v.trim().length > 0 && v.length <= max;

const toValidDate = (v: unknown): Date | null => {
  if (v instanceof Date) return isNaN(v.getTime()) ? null : v;
  if (typeof v === 'string' || typeof v === 'number') {
    const d = new Date(v);
    return isNaN(d.getTime()) ? null : d;
  }
  return null;
};

export function validateCall(raw: unknown): CallPayload | null {
  if (typeof raw !== 'object' || raw === null) return null;
  const r = raw as Record<string, unknown>;
  const timestamp = toValidDate(r.timestamp);
  if (
    !isNonEmptyString(r.callerNumber, 50) ||
    !['incoming', 'outgoing', 'missed'].includes(r.type as string) ||
    typeof r.duration !== 'number' ||
    r.duration < 0 ||
    !timestamp
  ) {
    return null;
  }
  return {
    callerNumber: (r.callerNumber as string).trim(),
    type: r.type as CallPayload['type'],
    duration: Math.floor(r.duration),
    timestamp,
  };
}

export function validateSms(raw: unknown): SmsPayload | null {
  if (typeof raw !== 'object' || raw === null) return null;
  const r = raw as Record<string, unknown>;
  const timestamp = toValidDate(r.timestamp);
  if (
    !isNonEmptyString(r.senderNumber, 50) ||
    typeof r.messageBody !== 'string' ||
    r.messageBody.length > 4000 ||
    !['inbound', 'outbound'].includes(r.direction as string) ||
    !timestamp
  ) {
    return null;
  }
  return {
    senderNumber: (r.senderNumber as string).trim(),
    messageBody: r.messageBody,
    direction: r.direction as SmsPayload['direction'],
    timestamp,
  };
}

export function validateNotification(raw: unknown): NotificationPayload | null {
  if (typeof raw !== 'object' || raw === null) return null;
  const r = raw as Record<string, unknown>;
  const timestamp = toValidDate(r.timestamp);
  if (
    !isNonEmptyString(r.app_name, 100) ||
    typeof r.title !== 'string' ||
    r.title.length > 200 ||
    typeof r.body !== 'string' ||
    r.body.length > 4000 ||
    !timestamp
  ) {
    return null;
  }
  return {
    app_name: (r.app_name as string).trim(),
    title: r.title,
    body: r.body,
    timestamp,
  };
}
