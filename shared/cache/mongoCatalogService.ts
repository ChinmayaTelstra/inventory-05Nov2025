import { Service } from "typedi";
import { Logger } from "@gmnsrv/common";
import { CatalogDataModel } from "@shared/database/models/Catalog";
import { CatalogReferenceItem, StateResourceItem, SiteTypeResourceItem } from "@catalog/models/iCatalog";

/**
 * api/shared/cache/mongoCatalogService.ts - MongoDB caching layer
 * MongoDB service layer for catalog data persistence (Layer 2 of 3-tier caching)
 * MongoDB as Layer 2 cache (7-day TTL)
 * Handles data persistence, freshness checks
 * Cache statistics and cleanup
 */

@Service()
export class MongoCatalogService {
  private readonly DEFAULT_TTL = 7 * 24 * 60 * 60 * 1000; // 7 days in milliseconds

  // ==================== SAVE OPERATIONS ====================

  /**
   * Save catalog reference data to MongoDB
   */
  async saveCatalogReferenceData(
    type: string,
    data: CatalogReferenceItem[],
    value?: string,
    ttl: number = this.DEFAULT_TTL,
  ): Promise<void> {
    const comingFrom = "MongoCatalogService [saveCatalogReferenceData]";

    try {
      const now = new Date();
      const expiresAt = new Date(now.getTime() + ttl);

      const catalogDoc = {
        type,
        value: value || undefined,
        data,
        metadata: {
          cachedAt: now,
          expiresAt,
          itemCount: data.length,
          cacheVersion: "1.0",
          sourceApi: "DNA",
          lastModified: now,
        },
      };

      await CatalogDataModel.findOneAndUpdate({ type, value: value || { $exists: false } }, catalogDoc, {
        upsert: true,
        new: true,
      });

      Logger.info(`${comingFrom} - Saved ${data.length} items for type: ${type}${value ? `, value: ${value}` : ""}`);
    } catch (error: any) {
      Logger.error(`${comingFrom} - Error saving catalog data: ${error.message}`);
      throw error;
    }
  }

  /**
   * Save catalog resource data to MongoDB
   */
  async saveCatalogResourceData(
    resourceType: string,
    data: StateResourceItem[] | SiteTypeResourceItem[] | any[],
    parameter?: string,
    ttl: number = this.DEFAULT_TTL,
  ): Promise<void> {
    const comingFrom = "MongoCatalogService [saveCatalogResourceData]";

    try {
      const now = new Date();
      const expiresAt = new Date(now.getTime() + ttl);

      const catalogDoc = {
        type: `resource:${resourceType}`,
        value: parameter || undefined,
        data,
        metadata: {
          cachedAt: now,
          expiresAt,
          itemCount: data.length,
          cacheVersion: "1.0",
          sourceApi: "DNA",
          lastModified: now,
        },
      };

      await CatalogDataModel.findOneAndUpdate(
        {
          type: `resource:${resourceType}`,
          value: parameter || { $exists: false },
        },
        catalogDoc,
        { upsert: true, new: true },
      );

      Logger.info(
        `${comingFrom} - Saved ${data.length} items for resource: ${resourceType}${
          parameter ? `, parameter: ${parameter}` : ""
        }`,
      );
    } catch (error: any) {
      Logger.error(`${comingFrom} - Error saving catalog resource data: ${error.message}`);
      throw error;
    }
  }

  // ==================== RETRIEVE OPERATIONS ====================

  /**
   * Get catalog reference data from MongoDB
   */
  async getCatalogReferenceData(
    type: string,
    value?: string,
  ): Promise<{ data: CatalogReferenceItem[]; metadata: any } | null> {
    const comingFrom = "MongoCatalogService [getCatalogReferenceData]";

    try {
      const query: any = { type };
      if (value !== undefined) {
        query.value = value;
      }

      const doc = await CatalogDataModel.findOne(query);

      if (!doc) {
        Logger.debug(`${comingFrom} - No cached data found for type: ${type}${value ? `, value: ${value}` : ""}`);
        return null;
      }

      // Check if data is expired
      if (doc.metadata.expiresAt < new Date()) {
        Logger.debug(`${comingFrom} - Cached data expired for type: ${type}`);
        // Clean up expired document
        await CatalogDataModel.deleteOne({ _id: doc._id });
        return null;
      }

      Logger.info(`${comingFrom} - Retrieved ${doc.data.length} items for type: ${type}`);

      return {
        data: doc.data,
        metadata: {
          ...doc.metadata,
          source: "MongoDB",
          retrievedAt: new Date().toISOString(),
        },
      };
    } catch (error: any) {
      Logger.error(`${comingFrom} - Error retrieving catalog data: ${error.message}`);
      return null;
    }
  }

  /**
   * Get catalog resource data from MongoDB
   */
  async getCatalogResourceData(
    resourceType: string,
    parameter?: string,
  ): Promise<{ data: any[]; metadata: any } | null> {
    const comingFrom = "MongoCatalogService [getCatalogResourceData]";

    try {
      const query: any = { type: `resource:${resourceType}` };
      if (parameter !== undefined) {
        query.value = parameter;
      }

      const doc = await CatalogDataModel.findOne(query);

      if (!doc) {
        Logger.debug(
          `${comingFrom} - No cached data found for resource: ${resourceType}${
            parameter ? `, parameter: ${parameter}` : ""
          }`,
        );
        return null;
      }

      // Check if data is expired
      if (doc.metadata.expiresAt < new Date()) {
        Logger.debug(`${comingFrom} - Cached data expired for resource: ${resourceType}`);
        await CatalogDataModel.deleteOne({ _id: doc._id });
        return null;
      }

      Logger.info(`${comingFrom} - Retrieved ${doc.data.length} items for resource: ${resourceType}`);

      return {
        data: doc.data,
        metadata: {
          ...doc.metadata,
          source: "MongoDB",
          retrievedAt: new Date().toISOString(),
        },
      };
    } catch (error: any) {
      Logger.error(`${comingFrom} - Error retrieving catalog resource data: ${error.message}`);
      return null;
    }
  }

  // ==================== FRESHNESS CHECKING ====================

  /**
   * Check data freshness in MongoDB
   */
  async checkDataFreshness(
    type: string,
    value?: string,
    maxAgeHours: number = 168,
  ): Promise<{ isFresh: boolean; age: number; metadata: any }> {
    const comingFrom = "MongoCatalogService [checkDataFreshness]";

    try {
      const query: any = { type };
      if (value !== undefined) {
        query.value = value;
      }

      const doc = await CatalogDataModel.findOne(query);

      if (!doc) {
        return { isFresh: false, age: Infinity, metadata: null };
      }

      const ageMs = Date.now() - doc.metadata.cachedAt.getTime();
      const ageHours = ageMs / (1000 * 60 * 60);
      const isFresh = ageHours <= maxAgeHours && doc.metadata.expiresAt > new Date();

      Logger.debug(`${comingFrom} - Data age for ${type}: ${ageHours.toFixed(1)}h, Fresh: ${isFresh}`);

      return {
        isFresh,
        age: ageHours,
        metadata: {
          ...doc.metadata,
          documentId: doc._id,
          source: "MongoDB",
        },
      };
    } catch (error: any) {
      Logger.error(`${comingFrom} - Error checking data freshness: ${error.message}`);
      return { isFresh: false, age: Infinity, metadata: null };
    }
  }

  // ==================== CACHE MANAGEMENT ====================

  /**
   * Invalidate specific cache entry
   */
  async invalidateCache(type: string, value?: string): Promise<void> {
    const comingFrom = "MongoCatalogService [invalidateCache]";

    try {
      const result = await CatalogDataModel.deleteOne({
        type,
        value: value || { $exists: false },
      });

      Logger.info(
        `${comingFrom} - Invalidated ${result.deletedCount} documents for type: ${type}${
          value ? `, value: ${value}` : ""
        }`,
      );
    } catch (error: any) {
      Logger.error(`${comingFrom} - Error invalidating cache: ${error.message}`);
      throw error;
    }
  }

  /**
   * Clean up expired entries
   */
  async cleanupExpiredEntries(): Promise<void> {
    const comingFrom = "MongoCatalogService [cleanupExpiredEntries]";

    try {
      const cutoff = new Date(Date.now() - this.DEFAULT_TTL);
      const result = await CatalogDataModel.deleteMany({
        $or: [{ "metadata.expiresAt": { $lt: new Date() } }, { "metadata.cachedAt": { $lt: cutoff } }],
      });

      Logger.info(`${comingFrom} - Cleaned up ${result.deletedCount} expired entries`);
    } catch (error: any) {
      Logger.error(`${comingFrom} - Error during cleanup: ${error.message}`);
      throw error;
    }
  }

  /**
   * Get cache statistics
   */
  async getCacheStatistics(): Promise<any> {
    const comingFrom = "MongoCatalogService [getCacheStatistics]";

    try {
      const [totalCount, expiredCount, typeBreakdown] = await Promise.all([
        CatalogDataModel.countDocuments({}),
        CatalogDataModel.countDocuments({
          "metadata.expiresAt": { $lt: new Date() },
        }),
        CatalogDataModel.aggregate([
          {
            $group: {
              _id: "$type",
              count: { $sum: 1 },
              totalItems: { $sum: "$metadata.itemCount" },
              avgAge: {
                $avg: { $subtract: [new Date(), "$metadata.cachedAt"] },
              },
            },
          },
        ]),
      ]);

      return {
        totalEntries: totalCount,
        expiredEntries: expiredCount,
        activeEntries: totalCount - expiredCount,
        typeBreakdown,
        timestamp: new Date().toISOString(),
      };
    } catch (error: any) {
      Logger.error(`${comingFrom} - Error getting cache statistics: ${error.message}`);
      return {
        error: error.message,
        timestamp: new Date().toISOString(),
      };
    }
  }

  // ==================== HEALTH CHECK ====================

  /**
   * Health check for MongoDB cache
   */
  async healthCheck(): Promise<any> {
    const comingFrom = "MongoCatalogService [healthCheck]";

    try {
      // Test MongoDB connection
      const stats = await this.getCacheStatistics();

      return {
        status: "healthy",
        mongodb: {
          connected: true,
          collections: "catalog_cache",
        },
        cache: {
          totalEntries: stats.totalEntries || 0,
          activeEntries: stats.activeEntries || 0,
          expiredEntries: stats.expiredEntries || 0,
        },
        timestamp: new Date().toISOString(),
      };
    } catch (error: any) {
      Logger.error(`${comingFrom} - Health check failed: ${error.message}`);
      return {
        status: "unhealthy",
        error: error.message,
        timestamp: new Date().toISOString(),
      };
    }
  }
}
