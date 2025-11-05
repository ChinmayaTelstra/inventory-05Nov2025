// api/shared/database/models/Port.ts
// MongoDB Port model

import { Document, model, Schema } from "mongoose";

export interface IPort extends Document {
  portId: string;
  portName: string;
  slotId: string;
  chassisId: string;
  siteCode: string;
  path: "A" | "B";
  direction: "primaryIngress" | "primaryEgress" | "secondaryIngress" | "secondaryEgress";
  signalType: "VIP" | "SDI" | "ASI" | "UNKNOWN";
  hitlessCapability: "Hitless" | "Non-Hitless";
  isActive: boolean;
  lastSyncAt: Date;
  createdAt: Date;
  updatedAt: Date;
  rawData?: any;
}

const PortSchema = new Schema<IPort>(
  {
    portId: { type: String, required: true, unique: true }, // Removed index: true
    portName: { type: String, required: true },
    slotId: { type: String, required: true }, // Removed index: true
    chassisId: { type: String, required: true }, // Removed index: true
    siteCode: { type: String, required: true }, // Removed index: true
    path: { type: String, enum: ["A", "B"], required: true },
    direction: {
      type: String,
      enum: ["primaryIngress", "primaryEgress", "secondaryIngress", "secondaryEgress"],
      required: true,
    },
    signalType: {
      type: String,
      enum: ["VIP", "SDI", "ASI", "UNKNOWN"],
      default: "UNKNOWN",
    },
    hitlessCapability: {
      type: String,
      enum: ["Hitless", "Non-Hitless"],
      required: true,
    },
    isActive: { type: Boolean, default: true },
    lastSyncAt: Date,
    rawData: Schema.Types.Mixed,
  },
  { timestamps: true },
);

// Indexes using schema.index() method only
PortSchema.index({ portId: 1 }, { unique: true });
PortSchema.index({ slotId: 1 });
PortSchema.index({ chassisId: 1 });
PortSchema.index({ siteCode: 1 });
PortSchema.index({ siteCode: 1, path: 1, direction: 1 });
PortSchema.index({ siteCode: 1, path: 1, direction: 1, signalType: 1 });
PortSchema.index({ siteCode: 1, path: 1, direction: 1, hitlessCapability: 1 });
PortSchema.index({ isActive: 1 });
PortSchema.index({ lastSyncAt: 1 });

export const Port = model<IPort>("Port", PortSchema);
