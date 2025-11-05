// api/shared/database/models/Catalog.ts
// MongoDB persistence layer for catalog data (Layer 2 of 3-tier caching)

import mongoose, { Document, Schema } from "mongoose";

export interface ICatalogData extends Document {
  type: string;
  value?: string;
  data: any[];
  metadata: {
    cachedAt: Date;
    expiresAt: Date;
    itemCount: number;
    cacheVersion: string;
    sourceApi: string;
    lastModified?: Date;
  };
  createdAt: Date;
  updatedAt: Date;
}

const CatalogDataSchema = new Schema<ICatalogData>(
  {
    type: {
      type: String,
      required: true,
      index: true,
    },
    value: {
      type: String,
      index: true,
      sparse: true, // Allow null values but index non-null ones
    },
    data: {
      type: Schema.Types.Mixed,
      required: true,
    },
    metadata: {
      cachedAt: { type: Date, required: true },
      expiresAt: { type: Date, required: true },
      itemCount: { type: Number, required: true },
      cacheVersion: { type: String, default: "1.0" },
      sourceApi: { type: String, required: true },
      lastModified: { type: Date },
    },
  },
  {
    timestamps: true,
    collection: "catalog_cache",
  },
);

// Compound indexes for efficient queries
CatalogDataSchema.index({ type: 1, value: 1 }, { unique: true });
CatalogDataSchema.index({ "metadata.expiresAt": 1 }, { expireAfterSeconds: 0 }); // TTL index
CatalogDataSchema.index({ "metadata.cachedAt": 1 });

export const CatalogDataModel = mongoose.model<ICatalogData>("CatalogData", CatalogDataSchema);
