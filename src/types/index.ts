/** Wire-format types shared between controllers and validators. */

export type CallTypeInput = 'incoming' | 'outgoing' | 'missed';

export interface CallPayload {
  callerNumber: string;
  type: CallTypeInput;
  duration: number;
  timestamp: string | Date;
}

export interface SyncPayload {
  calls?: unknown[];
}

export interface SyncResult {
  calls: { received: number; inserted: number; updated: number; rejected: number };
}
