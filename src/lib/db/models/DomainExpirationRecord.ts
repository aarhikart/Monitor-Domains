import mongoose, { Schema, Document, Model, Types } from "mongoose";

export interface IDomainExpirationRecord extends Document {
  userId: Types.ObjectId;
  domainId: Types.ObjectId;
  domainName: string;
  detectedExpirationDate?: Date | null;
  registrationDate?: Date | null;
  registrar?: string;
  source: "rdap" | "whois" | "manual";
  status: "detected" | "manual_required" | "error" | "manual_updated";
  message: string;
  checkedAt: Date;
}

const DomainExpirationRecordSchema = new Schema<IDomainExpirationRecord>({
  userId: { type: Schema.Types.ObjectId, ref: "User", required: true, index: true },
  domainId: { type: Schema.Types.ObjectId, ref: "Domain", required: true, index: true },
  domainName: { type: String, required: true, lowercase: true, trim: true },
  detectedExpirationDate: { type: Date, default: null },
  registrationDate: { type: Date, default: null },
  registrar: { type: String, default: "" },
  source: { type: String, enum: ["rdap", "whois", "manual"], required: true },
  status: {
    type: String,
    enum: ["detected", "manual_required", "error", "manual_updated"],
    required: true,
  },
  message: { type: String, default: "" },
  checkedAt: { type: Date, default: Date.now },
});

DomainExpirationRecordSchema.index({ domainId: 1, checkedAt: -1 });

export const DomainExpirationRecord: Model<IDomainExpirationRecord> =
  mongoose.models.DomainExpirationRecord ||
  mongoose.model<IDomainExpirationRecord>("DomainExpirationRecord", DomainExpirationRecordSchema);
