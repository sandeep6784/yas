/** Wire-format types shared between controllers and validators. */

export type CallTypeInput = 'incoming' | 'outgoing' | 'missed';
export type SmsDirectionInput = 'inbound' | 'outbound';

export interface CallPayload {
  callerNumber: string;
  type: CallTypeInput;
  duration: number;
  timestamp: string | Date;
}

export interface SmsPayload {
  senderNumber: string;
  messageBody: string;
  direction: SmsDirectionInput;
  timestamp: string | Date;
}

export interface NotificationPayload {
  app_name: string;
  title: string;
  body: string;
  timestamp: string | Date;
}

export interface SyncPayload {
  calls?: unknown[];
  sms?: unknown[];
  notifications?: unknown[];
}

export interface SyncResult {
  calls: { received: number; inserted: number; updated: number; rejected: number };
  sms: { received: number; inserted: number; updated: number; rejected: number };
  notifications: { received: number; inserted: number; updated: number; rejected: number };
}
