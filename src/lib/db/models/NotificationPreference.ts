import mongoose, { Schema, Document, Model, Types } from "mongoose";

export interface IPushSubscriptionRecord {
  endpoint: string;
  keys: {
    p256dh: string;
    auth: string;
  };
  userAgent?: string;
  createdAt: Date;
}

export interface INotificationPreference extends Document {
  userId: Types.ObjectId;
  emailEnabled: boolean;
  alertEmail?: string;
  pushEnabled: boolean;
  inAppEnabled: boolean;
  domainExpirationAlerts: boolean;
  websiteDownAlerts: boolean;
  websiteRecoveryAlerts: boolean;
  pushSubscriptions: IPushSubscriptionRecord[];
  updatedAt: Date;
}

const PushSubscriptionSchema = new Schema<IPushSubscriptionRecord>(
  {
    endpoint: { type: String, required: true },
    keys: {
      p256dh: { type: String, required: true },
      auth: { type: String, required: true },
    },
    userAgent: { type: String },
    createdAt: { type: Date, default: Date.now },
  },
  { _id: false }
);

const NotificationPreferenceSchema = new Schema<INotificationPreference>(
  {
    userId: { type: Schema.Types.ObjectId, ref: "User", required: true, unique: true },
    emailEnabled: { type: Boolean, default: true },
    alertEmail: { type: String, trim: true, lowercase: true, default: "" },
    pushEnabled: { type: Boolean, default: false },
    inAppEnabled: { type: Boolean, default: true },
    domainExpirationAlerts: { type: Boolean, default: true },
    websiteDownAlerts: { type: Boolean, default: true },
    websiteRecoveryAlerts: { type: Boolean, default: true },
    pushSubscriptions: { type: [PushSubscriptionSchema], default: [] },
  },
  { timestamps: { createdAt: false, updatedAt: true } }
);

export const NotificationPreference: Model<INotificationPreference> =
  mongoose.models.NotificationPreference ||
  mongoose.model<INotificationPreference>(
    "NotificationPreference",
    NotificationPreferenceSchema
  );
