import mongoose, { Document, Schema } from 'mongoose';

export interface INotification extends Document {
  app_name: string;
  title: string;
  body: string;
  // SHA-256 of app_name|title|body — used as a fixed-size dedupe key so the
  // unique index never exceeds MongoDB's index key size limit.
  contentHash: string;
  timestamp: Date;
  device_id: mongoose.Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
}

const notificationSchema = new Schema<INotification>(
  {
    app_name: { type: String, required: true, trim: true, maxlength: 100 },
    title: { type: String, required: true, default: '', maxlength: 200 },
    body: { type: String, required: true, default: '', maxlength: 4000 },
    contentHash: { type: String, required: true },
    timestamp: { type: Date, required: true },
    device_id: { type: Schema.Types.ObjectId, ref: 'Device', required: true, index: true },
  },
  { timestamps: true }
);

notificationSchema.index({ device_id: 1, timestamp: -1 });
notificationSchema.index({ timestamp: -1 });
// Dedupe key: same content hash at the same timestamp on the same device.
notificationSchema.index(
  { device_id: 1, contentHash: 1, timestamp: 1 },
  { unique: true, name: 'notif_dedupe' }
);

export const Notification = mongoose.model<INotification>(
  'Notification',
  notificationSchema
);
