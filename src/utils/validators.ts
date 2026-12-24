import { CallPayload } from '../types';

/**
 * Lenient call-log validator. NEVER rejects — missing or invalid fields fall
 * back to safe defaults so every record gets stored:
 *   callerNumber -> 'unknown'   type -> 'incoming'   duration -> 0   timestamp -> now
 * A bare string/number is treated as the callerNumber.
 */
export function validateCall(raw: unknown): CallPayload {
  const r = (typeof raw === 'object' && raw !== null ? raw : { callerNumber: raw }) as Record<
    string,
    unknown
  >;

  const num = r.callerNumber ?? r.number ?? r.phone ?? r.phoneNumber;
  const callerNumber =
    typeof num === 'string' || typeof num === 'number'
      ? String(num).trim().slice(0, 50) || 'unknown'
      : 'unknown';

  const type = ['incoming', 'outgoing', 'missed'].includes(r.type as string)
    ? (r.type as CallPayload['type'])
    : 'incoming';

  const d = r.duration;
  const duration =
    typeof d === 'number' && isFinite(d) && d >= 0 ? Math.floor(d) : 0;

  const t = r.timestamp ?? r.date ?? r.time ?? r.ts;
  const parsed = t instanceof Date ? t : new Date(t as string | number);
  const timestamp = isNaN(parsed.getTime()) ? new Date() : parsed;

  return { callerNumber, type, duration, timestamp };
}
