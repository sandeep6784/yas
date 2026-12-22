import mongoose, { Document, Schema } from 'mongoose';

export type SmsDirection = 'inbound' | 'outbound';

export interface ISms extends Document {
  senderNumber: string;
  messageBody: string;
  direction: SmsDirection;
  timestamp: Date;
  device_id: mongoose.Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
}

const smsSchema = new Schema<ISms>(
  {
    senderNumber: { type: String, required: true, trim: true, maxlength: 50 },
    messageBody: { type: String, required: true, default: '', maxlength: 4000 },
    direction: { type: String, enum: ['inbound', 'outbound'], required: true },
    timestamp: { type: Date, required: true },
    device_id: { type: Schema.Types.ObjectId, ref: 'Device', required: true, index: true },
  },
  { timestamps: true }
);

smsSchema.index({ device_id: 1, timestamp: -1 });
smsSchema.index({ timestamp: -1 });
// Dedupe key: same sender + same timestamp on the same device.
smsSchema.index(
  { device_id: 1, senderNumber: 1, timestamp: 1 },
  { unique: true, name: 'sms_dedupe' }
);

export const Sms = mongoose.model<ISms>('Sms', smsSchema);
