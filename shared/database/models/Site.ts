// api/shared/database/models/Site.ts
// MongoDB Site model with indexes

import { Document, model, Schema } from "mongoose";

export interface ISite extends Document {
  siteCode: string;
  name?: string;
  location?: string;
  isActive: boolean;
  lastSyncAt: Date;
  totalChassis: number;
  totalPorts: number;
  totalFlows: number;
  createdAt: Date;
  updatedAt: Date;
}

const SiteSchema = new Schema<ISite>(
  {
    siteCode: { type: String, required: true, unique: true }, // Removed index: true
    name: String,
    location: String,
    isActive: { type: Boolean, default: true },
    lastSyncAt: Date,
    totalChassis: { type: Number, default: 0 },
    totalPorts: { type: Number, default: 0 },
    totalFlows: { type: Number, default: 0 },
  },
  { timestamps: true },
);

// Indexes using schema.index() method only
SiteSchema.index({ siteCode: 1 }, { unique: true });
SiteSchema.index({ isActive: 1 });
SiteSchema.index({ lastSyncAt: 1 });

export const Site = model<ISite>("Site", SiteSchema);
