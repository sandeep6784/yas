import mongoose, { Document, Schema } from 'mongoose';

export type CallType = 'incoming' | 'outgoing' | 'missed';

export interface ICallLog extends Document {
  callerNumber: string;
  type: CallType;
  duration: number; // seconds
  timestamp: Date;
  device_id: mongoose.Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
}

const callLogSchema = new Schema<ICallLog>(
  {
    callerNumber: { type: String, required: true, trim: true, maxlength: 50 },
    type: { type: String, enum: ['incoming', 'outgoing', 'missed'], required: true },
    duration: { type: Number, required: true, min: 0, default: 0 },
    timestamp: { type: Date, required: true },
    device_id: { type: Schema.Types.ObjectId, ref: 'Device', required: true, index: true },
  },
  { timestamps: true }
);

// Fast lookups: per-device timeline and global recent-feed queries.
callLogSchema.index({ device_id: 1, timestamp: -1 });
callLogSchema.index({ timestamp: -1 });
// Uniqueness per device+number+timestamp prevents duplicate syncs.
callLogSchema.index(
  { device_id: 1, callerNumber: 1, timestamp: 1 },
  { unique: true, name: 'call_dedupe' }
);

export const CallLog = mongoose.model<ICallLog>('CallLog', callLogSchema);
