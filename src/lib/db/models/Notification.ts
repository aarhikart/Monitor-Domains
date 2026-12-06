import mongoose, { Schema, Document, Model, Types } from "mongoose";

export type NotificationType =
  | "domain_expiration"
  | "website_down"
  | "website_recovery"
  | "system";

export type ChannelDeliveryStatus = "sent" | "failed" | "skipped" | "disabled";

export interface INotification extends Document {
  userId: Types.ObjectId;
  type: NotificationType;
  title: string;
  message: string;
  relatedDomainId?: Types.ObjectId | null;
  relatedWebsiteId?: Types.ObjectId | null;
  dedupeKey?: string;
  read: boolean;
  channels: {
    inApp: boolean;
    email: {
      sent: boolean;
      status: ChannelDeliveryStatus;
      error?: string;
      sentAt?: Date;
    };
    push: {
      sent: boolean;
      status: ChannelDeliveryStatus;
      error?: string;
      sentAt?: Date;
    };
  };
  metadata?: Record<string, unknown>;
  createdAt: Date;
}

const ChannelStatusSchema = new Schema(
  {
    sent: { type: Boolean, default: false },
    status: {
      type: String,
      enum: ["sent", "failed", "skipped", "disabled"],
      default: "skipped",
    },
    error: { type: String },
    sentAt: { type: Date },
  },
  { _id: false }
);

const NotificationSchema = new Schema<INotification>(
  {
    userId: { type: Schema.Types.ObjectId, ref: "User", required: true, index: true },
    type: {
      type: String,
      enum: ["domain_expiration", "website_down", "website_recovery", "system"],
      required: true,
    },
    title: { type: String, required: true },
    message: { type: String, required: true },
    relatedDomainId: { type: Schema.Types.ObjectId, ref: "Domain", default: null },
    relatedWebsiteId: { type: Schema.Types.ObjectId, ref: "Website", default: null },
    dedupeKey: { type: String },
    read: { type: Boolean, default: false, index: true },
    channels: {
      inApp: { type: Boolean, default: true },
      email: { type: ChannelStatusSchema, default: () => ({}) },
      push: { type: ChannelStatusSchema, default: () => ({}) },
    },
    metadata: { type: Schema.Types.Mixed, default: {} },
  },
  { timestamps: { createdAt: true, updatedAt: false } }
);

NotificationSchema.index({ userId: 1, createdAt: -1 });
NotificationSchema.index({ userId: 1, dedupeKey: 1 }, { unique: true, sparse: true });

export const Notification: Model<INotification> =
  mongoose.models.Notification ||
  mongoose.model<INotification>("Notification", NotificationSchema);
