import mongoose, { Schema, Document, Model } from "mongoose";

export interface ISchedulerLock extends Document {
  key: string;
  lockedUntil: Date;
  lastRunAt: Date;
  lastSummary?: string;
}

const SchedulerLockSchema = new Schema<ISchedulerLock>({
  key: { type: String, required: true, unique: true },
  lockedUntil: { type: Date, required: true },
  lastRunAt: { type: Date, default: Date.now },
  lastSummary: { type: String, default: "" },
});

export const SchedulerLock: Model<ISchedulerLock> =
  mongoose.models.SchedulerLock ||
  mongoose.model<ISchedulerLock>("SchedulerLock", SchedulerLockSchema);
