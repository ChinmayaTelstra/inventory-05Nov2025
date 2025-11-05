// api/shared/database/models/Chassis.ts
// MongoDB Chassis model with relationships

import { Document, model, Schema } from "mongoose";

export interface IChassis extends Document {
  chassisId: string;
  chassisName: string;
  siteCode: string;
  chassisType?: string;
  path: "A" | "B";
  isActive: boolean;
  totalSlots: number;
  totalPorts: number;
  lastSyncAt: Date;
  rawData?: any;
  createdAt: Date;
  updatedAt: Date;
}

const ChassisSchema = new Schema<IChassis>(
  {
    chassisId: { type: String, required: true, unique: true }, // Removed index: true to avoid duplicate
    chassisName: { type: String, required: true },
    siteCode: { type: String, required: true },
    chassisType: String,
    path: { type: String, enum: ["A", "B"], required: true },
    isActive: { type: Boolean, default: true },
    totalSlots: { type: Number, default: 0 },
    totalPorts: { type: Number, default: 0 },
    lastSyncAt: Date,
    rawData: Schema.Types.Mixed,
  },
  { timestamps: true },
);

// Create indexes using schema.index() method instead of field-level indexing to avoid duplicates
ChassisSchema.index({ chassisId: 1 }, { unique: true });
ChassisSchema.index({ siteCode: 1, path: 1 });
ChassisSchema.index({ isActive: 1 });
ChassisSchema.index({ lastSyncAt: 1 });

export const Chassis = model<IChassis>("Chassis", ChassisSchema);
