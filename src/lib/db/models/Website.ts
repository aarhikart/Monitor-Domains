import mongoose, { Schema, Document, Model, Types } from "mongoose";

export type WebsiteStatus = "online" | "down" | "slow" | "error" | "paused" | "pending";

export interface IWebsiteSchedule {
  timeWindowEnabled: boolean;
  windowStart: string;
  windowEnd: string;
  dailyChecksEnabled: boolean;
  checksPerDay: number;
  preferredTimes: string[];
  timezone: string;
}

export interface IWebsite extends Document {
  userId: Types.ObjectId;
  name: string;
  url: string;
  monitoringEnabled: boolean;
  intervalMinutes: number;
  slowThresholdMs: number;
  schedule: IWebsiteSchedule;
  status: WebsiteStatus;
  consecutiveFailures: number;
  lastCheckedAt?: Date | null;
  nextCheckAt: Date;
  lastSuccessfulCheckAt?: Date | null;
  lastFailedCheckAt?: Date | null;
  lastResponseTimeMs?: number | null;
  lastHttpStatus?: number | null;
  lastError?: string | null;
  currentOutageId?: Types.ObjectId | null;
  createdAt: Date;
  updatedAt: Date;
}

const WebsiteScheduleSchema = new Schema<IWebsiteSchedule>(
  {
    timeWindowEnabled: { type: Boolean, default: false },
    windowStart: { type: String, default: "09:00" },
    windowEnd: { type: String, default: "21:00" },
    dailyChecksEnabled: { type: Boolean, default: false },
    checksPerDay: { type: Number, default: 1, min: 1, max: 24 },
    preferredTimes: { type: [String], default: [] },
    timezone: { type: String, default: "UTC" },
  },
  { _id: false }
);

const WebsiteSchema = new Schema<IWebsite>(
  {
    userId: { type: Schema.Types.ObjectId, ref: "User", required: true, index: true },
    name: { type: String, required: true, trim: true, maxlength: 100 },
    url: { type: String, required: true, trim: true },
    monitoringEnabled: { type: Boolean, default: true, index: true },
    intervalMinutes: { type: Number, default: 5, min: 1, max: 10080 },
    slowThresholdMs: { type: Number, default: 3000, min: 500, max: 30000 },
    schedule: { type: WebsiteScheduleSchema, default: () => ({}) },
    status: {
      type: String,
      enum: ["online", "down", "slow", "error", "paused", "pending"],
      default: "pending",
    },
    consecutiveFailures: { type: Number, default: 0 },
    lastCheckedAt: { type: Date, default: null },
    nextCheckAt: { type: Date, default: Date.now, index: true },
    lastSuccessfulCheckAt: { type: Date, default: null },
    lastFailedCheckAt: { type: Date, default: null },
    lastResponseTimeMs: { type: Number, default: null },
    lastHttpStatus: { type: Number, default: null },
    lastError: { type: String, default: null },
    currentOutageId: { type: Schema.Types.ObjectId, ref: "WebsiteOutage", default: null },
  },
  { timestamps: true }
);

WebsiteSchema.index({ userId: 1, url: 1 }, { unique: true });
WebsiteSchema.index({ monitoringEnabled: 1, nextCheckAt: 1 });

export const Website: Model<IWebsite> =
  mongoose.models.Website || mongoose.model<IWebsite>("Website", WebsiteSchema);
