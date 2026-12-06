import mongoose, { Schema, Document, Model, Types } from "mongoose";

export type CheckOutcome = "online" | "slow" | "http_error" | "timeout" | "unreachable";

export interface IWebsiteMonitoringHistory extends Document {
  userId: Types.ObjectId;
  websiteId: Types.ObjectId;
  checkedAt: Date;
  status: CheckOutcome;
  responseTimeMs?: number | null;
  httpStatus?: number | null;
  errorMessage?: string | null;
  confirmed: boolean;
}

const WebsiteMonitoringHistorySchema = new Schema<IWebsiteMonitoringHistory>({
  userId: { type: Schema.Types.ObjectId, ref: "User", required: true, index: true },
  websiteId: { type: Schema.Types.ObjectId, ref: "Website", required: true, index: true },
  checkedAt: { type: Date, default: Date.now },
  status: {
    type: String,
    enum: ["online", "slow", "http_error", "timeout", "unreachable"],
    required: true,
  },
  responseTimeMs: { type: Number, default: null },
  httpStatus: { type: Number, default: null },
  errorMessage: { type: String, default: null },
  confirmed: { type: Boolean, default: true },
});

WebsiteMonitoringHistorySchema.index({ websiteId: 1, checkedAt: -1 });
// Prune raw ping history automatically after 60 days without affecting Website status or Outages
WebsiteMonitoringHistorySchema.index({ checkedAt: 1 }, { expireAfterSeconds: 60 * 60 * 24 * 60 });

export const WebsiteMonitoringHistory: Model<IWebsiteMonitoringHistory> =
  mongoose.models.WebsiteMonitoringHistory ||
  mongoose.model<IWebsiteMonitoringHistory>(
    "WebsiteMonitoringHistory",
    WebsiteMonitoringHistorySchema
  );
