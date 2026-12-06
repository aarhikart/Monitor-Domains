import mongoose, { Schema, Document, Model, Types } from "mongoose";

export type DomainStatus = "active" | "expiring_soon" | "expired" | "manual_required";
export type ExpirationSource = "rdap" | "whois" | "manual";

export interface IDomain extends Document {
  userId: Types.ObjectId;
  domainName: string;
  registrar?: string;
  registrationDate?: Date | null;
  expirationDate?: Date | null;
  expirationSource: ExpirationSource;
  needsManualExpiration: boolean;
  status: DomainStatus;
  notes: string;
  labels: string[];
  lastCheckedAt?: Date | null;
  lastCheckError?: string | null;
  reminderSentForExpiryDate?: string | null;
  nextReminderAt?: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

const DomainSchema = new Schema<IDomain>(
  {
    userId: { type: Schema.Types.ObjectId, ref: "User", required: true, index: true },
    domainName: { type: String, required: true, lowercase: true, trim: true },
    registrar: { type: String, trim: true, default: "" },
    registrationDate: { type: Date, default: null },
    expirationDate: { type: Date, default: null },
    expirationSource: {
      type: String,
      enum: ["rdap", "whois", "manual"],
      default: "rdap",
    },
    needsManualExpiration: { type: Boolean, default: false },
    status: {
      type: String,
      enum: ["active", "expiring_soon", "expired", "manual_required"],
      default: "manual_required",
    },
    notes: { type: String, default: "", maxlength: 1000 },
    labels: { type: [String], default: [] },
    lastCheckedAt: { type: Date, default: null },
    lastCheckError: { type: String, default: null },
    reminderSentForExpiryDate: { type: String, default: null },
    nextReminderAt: { type: Date, default: null },
  },
  { timestamps: true }
);

DomainSchema.index({ userId: 1, domainName: 1 }, { unique: true });
DomainSchema.index({ expirationDate: 1, reminderSentForExpiryDate: 1 });

export const Domain: Model<IDomain> =
  mongoose.models.Domain || mongoose.model<IDomain>("Domain", DomainSchema);
