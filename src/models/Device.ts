import mongoose, { Document, Schema } from 'mongoose';

export interface IDevice extends Document {
  deviceId: string;
  name?: string;
  apiKey: string;
  lastSeen?: Date;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
}

const deviceSchema = new Schema<IDevice>(
  {
    deviceId: { type: String, required: true, unique: true, index: true },
    name: { type: String, default: '' },
    // Hashed API key is stored; the raw key is only returned once at registration.
    apiKey: { type: String, required: true },
    lastSeen: { type: Date, default: null },
    isActive: { type: Boolean, default: true },
  },
  { timestamps: true }
);

// Compound index for the auth lookup path.
deviceSchema.index({ deviceId: 1, isActive: 1 });

export const Device = mongoose.model<IDevice>('Device', deviceSchema);
