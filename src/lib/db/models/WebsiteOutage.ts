import mongoose, { Schema, Document, Model, Types } from "mongoose";

export interface IWebsiteOutage extends Document {
  userId: Types.ObjectId;
  websiteId: Types.ObjectId;
  websiteName: string;
  websiteUrl: string;
  startedAt: Date;
  endedAt?: Date | null;
  durationSeconds?: number | null;
  isOngoing: boolean;
  reason: string;
  downAlertSent: boolean;
  recoveryAlertSent: boolean;
}

const WebsiteOutageSchema = new Schema<IWebsiteOutage>({
  userId: { type: Schema.Types.ObjectId, ref: "User", required: true, index: true },
  websiteId: { type: Schema.Types.ObjectId, ref: "Website", required: true, index: true },
  websiteName: { type: String, required: true },
  websiteUrl: { type: String, required: true },
  startedAt: { type: Date, required: true, default: Date.now },
  endedAt: { type: Date, default: null },
  durationSeconds: { type: Number, default: null },
  isOngoing: { type: Boolean, default: true, index: true },
  reason: { type: String, required: true },
  downAlertSent: { type: Boolean, default: false },
  recoveryAlertSent: { type: Boolean, default: false },
});

WebsiteOutageSchema.index({ websiteId: 1, startedAt: -1 });

export const WebsiteOutage: Model<IWebsiteOutage> =
  mongoose.models.WebsiteOutage ||
  mongoose.model<IWebsiteOutage>("WebsiteOutage", WebsiteOutageSchema);
