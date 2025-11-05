// api/shared/database/models/Flow.ts
import { Document, model, Schema } from "mongoose";

export interface IFlow extends Document {
  flowId: string;
  flowName: string;
  flowType: string;
  parentPortId: string;
  parentPortName: string;
  chassisId: string;
  chassisName: string;
  slotId: string;
  slotName: string;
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

const FlowSchema = new Schema<IFlow>(
  {
    flowId: { type: String, required: true, unique: true }, // Removed index: true
    flowName: { type: String, required: true },
    flowType: { type: String, default: "VIP Flow" },
    parentPortId: { type: String, required: true }, // Removed index: true
    parentPortName: { type: String, required: true },
    chassisId: { type: String, required: true }, // Removed index: true
    chassisName: { type: String, required: true },
    slotId: { type: String, required: true }, // Removed index: true
    slotName: { type: String, required: true },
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
FlowSchema.index({ flowId: 1 }, { unique: true });
FlowSchema.index({ parentPortId: 1 });
FlowSchema.index({ chassisId: 1 });
FlowSchema.index({ slotId: 1 });
FlowSchema.index({ siteCode: 1 });
FlowSchema.index({ siteCode: 1, path: 1, direction: 1 });
FlowSchema.index({ siteCode: 1, path: 1, direction: 1, signalType: 1 });
FlowSchema.index({ isActive: 1 });
FlowSchema.index({ lastSyncAt: 1 });

export const Flow = model<IFlow>("Flow", FlowSchema);
