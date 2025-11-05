// api/shared/database/models/Slot.ts
// MongoDB Slot model with signal types

import { Document, model, Schema } from "mongoose";

export interface ISlot extends Document {
  slotId: string;
  slotName: string;
  chassisId: string;
  siteCode: string;
  path: "A" | "B";
  signalType: "VIP" | "SDI" | "ASI" | "UNKNOWN";
  isActive: boolean;
  totalPorts: number;
  lastSyncAt: Date;
  createdAt: Date;
  updatedAt: Date;
  rawData?: any;
}

const SlotSchema = new Schema<ISlot>(
  {
    slotId: { type: String, required: true, unique: true }, // Removed index: true
    slotName: { type: String, required: true },
    chassisId: { type: String, required: true }, // Removed index: true
    siteCode: { type: String, required: true }, // Removed index: true
    path: { type: String, enum: ["A", "B"], required: true },
    signalType: {
      type: String,
      enum: ["VIP", "SDI", "ASI", "UNKNOWN"],
      default: "UNKNOWN",
    },
    isActive: { type: Boolean, default: true },
    totalPorts: { type: Number, default: 0 },
    lastSyncAt: Date,
    rawData: Schema.Types.Mixed,
  },
  { timestamps: true },
);

// Indexes using schema.index() method only
SlotSchema.index({ slotId: 1 }, { unique: true });
SlotSchema.index({ chassisId: 1 });
SlotSchema.index({ siteCode: 1 });
SlotSchema.index({ siteCode: 1, path: 1 });
SlotSchema.index({ isActive: 1 });
SlotSchema.index({ lastSyncAt: 1 });

export const Slot = model<ISlot>("Slot", SlotSchema);
