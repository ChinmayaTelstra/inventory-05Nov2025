import { Logger } from "@gmnsrv/common";
import { RedisClient } from "@shared/cache/redisClient";
import { SlotDetails } from "@slot/models/iSlot";

/**
 * api/shared/cache/redisSlotCache.ts
 * Dedicated Redis cache implementation for Slot resources
 *
 * Features:
 * - Individual slot caching with TTL
 * - Metadata tracking for cache freshness
 * - Pattern-based cache invalidation
 * - Support for slot grouping by chassis/site
 * - Cache statistics and monitoring
 */

export class RedisSlotCache {
  private redis = RedisClient.getInstance();
  private readonly CACHE_PREFIX = "slot";
  private readonly TTL = 24 * 60 * 60; // 24 hours in seconds

  // ==================== CACHE KEY GENERATORS ====================

  /**
   * Generate cache key for slot data
   * Pattern: slot:{slotId}:data
   */
  private getSlotDataKey(slotId: string): string {
    return `${this.CACHE_PREFIX}:${slotId}:data`;
  }

  /**
   * Generate cache key for slot metadata
   * Pattern: slot:{slotId}:meta
   */
  private getSlotMetaKey(slotId: string): string {
    return `${this.CACHE_PREFIX}:${slotId}:meta`;
  }

  /**
   * Generate cache key for chassis-level slot list
   * Pattern: slot:chassis:{chassisId}:list
   */
  private getChassisSlotListKey(chassisId: string): string {
    return `${this.CACHE_PREFIX}:chassis:${chassisId}:list`;
  }

  /**
   * Generate cache key for site-level slot list
   * Pattern: slot:site:{siteCode}:list
   */
  private getSiteSlotListKey(siteCode: string): string {
    return `${this.CACHE_PREFIX}:site:${siteCode}:list`;
  }

  // ==================== CACHE OPERATIONS ====================

  /**
   * Cache slot data with metadata
   */
  async cacheSlotData(slotId: string, data: SlotDetails): Promise<void> {
    const comingFrom = "RedisSlotCache [cacheSlotData]";

    try {
      if (!data) {
        Logger.warn(`${comingFrom} - No data to cache for slot ${slotId}`);
        return;
      }

      const dataKey = this.getSlotDataKey(slotId);
      const metaKey = this.getSlotMetaKey(slotId);

      // Extract relationships
      const chassisRel = data.resourceRelationship?.find((rel) => rel.resource?.["@referredType"] === "Chassis");

      // Extract signal type from resourceLookup
      const productGroupLookup = data.resourceLookup?.find((lookup: any) => lookup.referenceType === "GMN_CRD_PRD_GRP");

      let signalType: "VIP" | "SDI" | "ASI" | "UNKNOWN" = "UNKNOWN";
      if (productGroupLookup?.value?.includes("aperi-app-natfw-1g")) {
        signalType = "VIP";
      } else if (productGroupLookup?.value?.toLowerCase().includes("sdi")) {
        signalType = "SDI";
      } else if (productGroupLookup?.value?.toLowerCase().includes("asi")) {
        signalType = "ASI";
      }

      const metadata = {
        slotId,
        slotName: data.name,
        siteCode: data.place?.siteCode || "",
        chassisId: chassisRel?.resource?.id || "",
        signalType,
        cachedAt: new Date().toISOString(),
        dataSize: JSON.stringify(data).length,
        resourceStatus: data.resourceStatus,
        administrativeState: data.administrativeState,
        totalPorts: data.resourceRelationship?.filter((rel) => rel.resource?.["@referredType"] === "Port").length || 0,
      };

      // Cache main data and metadata with TTL
      await Promise.all([
        this.redis.setex(dataKey, this.TTL, JSON.stringify(data)),
        this.redis.setex(metaKey, this.TTL, JSON.stringify(metadata)),
      ]);

      Logger.info(
        `${comingFrom} - Cached slot ${slotId} (${data.name}) with ${metadata.totalPorts} ports, signal type: ${signalType}`,
      );
    } catch (error: any) {
      Logger.error(`${comingFrom} - Error caching slot data: ${error.message}`);
      throw error;
    }
  }

  /**
   * Retrieve cached slot data
   */
  async getCachedSlotData(slotId: string): Promise<{ data: SlotDetails; metadata: any } | null> {
    const comingFrom = "RedisSlotCache [getCachedSlotData]";

    try {
      const dataKey = this.getSlotDataKey(slotId);
      const metaKey = this.getSlotMetaKey(slotId);

      const [dataResult, metaResult] = await Promise.all([this.redis.get(dataKey), this.redis.get(metaKey)]);

      if (!dataResult || !metaResult) {
        Logger.debug(`${comingFrom} - No cached data found for slot ${slotId}`);
        return null;
      }

      const data = JSON.parse(dataResult) as SlotDetails;
      const metadata = JSON.parse(metaResult);

      Logger.info(`${comingFrom} - Retrieved cached slot ${slotId} (${metadata.slotName})`);

      return { data, metadata };
    } catch (error: any) {
      Logger.error(`${comingFrom} - Error retrieving cached slot data: ${error.message}`);
      return null;
    }
  }

  /**
   * Cache list of slots for a chassis
   */
  async cacheChassisSlotIds(chassisId: string, slotIds: string[]): Promise<void> {
    const comingFrom = "RedisSlotCache [cacheChassisSlotIds]";

    try {
      const listKey = this.getChassisSlotListKey(chassisId);

      const metadata = {
        chassisId,
        slotCount: slotIds.length,
        cachedAt: new Date().toISOString(),
      };

      // Store as JSON array
      await this.redis.setex(
        listKey,
        this.TTL,
        JSON.stringify({
          slotIds,
          metadata,
        }),
      );

      Logger.info(`${comingFrom} - Cached ${slotIds.length} slot IDs for chassis ${chassisId}`);
    } catch (error: any) {
      Logger.error(`${comingFrom} - Error caching chassis slot list: ${error.message}`);
      throw error;
    }
  }

  /**
   * Retrieve cached list of slots for a chassis
   */
  async getCachedChassisSlotIds(chassisId: string): Promise<{ slotIds: string[]; metadata: any } | null> {
    const comingFrom = "RedisSlotCache [getCachedChassisSlotIds]";

    try {
      const listKey = this.getChassisSlotListKey(chassisId);
      const result = await this.redis.get(listKey);

      if (!result) {
        Logger.debug(`${comingFrom} - No cached slot list for chassis ${chassisId}`);
        return null;
      }

      const { slotIds, metadata } = JSON.parse(result);

      Logger.info(`${comingFrom} - Retrieved ${slotIds.length} slot IDs for chassis ${chassisId}`);

      return { slotIds, metadata };
    } catch (error: any) {
      Logger.error(`${comingFrom} - Error retrieving cached chassis slot list: ${error.message}`);
      return null;
    }
  }

  /**
   * Cache list of slots for a site
   */
  async cacheSiteSlotIds(siteCode: string, slotIds: string[]): Promise<void> {
    const comingFrom = "RedisSlotCache [cacheSiteSlotIds]";

    try {
      const listKey = this.getSiteSlotListKey(siteCode);

      const metadata = {
        siteCode,
        slotCount: slotIds.length,
        cachedAt: new Date().toISOString(),
      };

      await this.redis.setex(
        listKey,
        this.TTL,
        JSON.stringify({
          slotIds,
          metadata,
        }),
      );

      Logger.info(`${comingFrom} - Cached ${slotIds.length} slot IDs for site ${siteCode}`);
    } catch (error: any) {
      Logger.error(`${comingFrom} - Error caching site slot list: ${error.message}`);
      throw error;
    }
  }

  /**
   * Retrieve cached list of slots for a site
   */
  async getCachedSiteSlotIds(siteCode: string): Promise<{ slotIds: string[]; metadata: any } | null> {
    const comingFrom = "RedisSlotCache [getCachedSiteSlotIds]";

    try {
      const listKey = this.getSiteSlotListKey(siteCode);
      const result = await this.redis.get(listKey);

      if (!result) {
        Logger.debug(`${comingFrom} - No cached slot list for site ${siteCode}`);
        return null;
      }

      const { slotIds, metadata } = JSON.parse(result);

      Logger.info(`${comingFrom} - Retrieved ${slotIds.length} slot IDs for site ${siteCode}`);

      return { slotIds, metadata };
    } catch (error: any) {
      Logger.error(`${comingFrom} - Error retrieving cached site slot list: ${error.message}`);
      return null;
    }
  }

  // ==================== CACHE FRESHNESS ====================

  /**
   * Check data freshness for a slot
   */
  async checkDataFreshness(
    slotId: string,
    maxAgeHours: number = 24,
  ): Promise<{ isFresh: boolean; age: number; metadata: any }> {
    const comingFrom = "RedisSlotCache [checkDataFreshness]";

    try {
      const metaKey = this.getSlotMetaKey(slotId);
      const metaResult = await this.redis.get(metaKey);

      if (!metaResult) {
        return { isFresh: false, age: Infinity, metadata: null };
      }

      const metadata = JSON.parse(metaResult);
      const cachedAt = new Date(metadata.cachedAt);
      const ageMs = Date.now() - cachedAt.getTime();
      const ageHours = ageMs / (1000 * 60 * 60);

      const isFresh = ageHours <= maxAgeHours;

      Logger.debug(`${comingFrom} - Slot ${slotId} age: ${ageHours.toFixed(1)}h, Fresh: ${isFresh}`);

      return { isFresh, age: ageHours, metadata };
    } catch (error: any) {
      Logger.error(`${comingFrom} - Error checking freshness: ${error.message}`);
      return { isFresh: false, age: Infinity, metadata: null };
    }
  }

  // ==================== CACHE INVALIDATION ====================

  /**
   * Invalidate specific slot cache
   */
  async invalidateSlotCache(slotId: string): Promise<void> {
    const comingFrom = "RedisSlotCache [invalidateSlotCache]";

    try {
      const dataKey = this.getSlotDataKey(slotId);
      const metaKey = this.getSlotMetaKey(slotId);

      const deletedCount = await this.redis.del(dataKey, metaKey);

      Logger.info(`${comingFrom} - Invalidated ${deletedCount} cache keys for slot ${slotId}`);
    } catch (error: any) {
      Logger.error(`${comingFrom} - Error invalidating slot cache: ${error.message}`);
      throw error;
    }
  }

  /**
   * Invalidate all slots cache for a chassis
   */
  async invalidateChassisSlotCache(chassisId: string): Promise<void> {
    const comingFrom = "RedisSlotCache [invalidateChassisSlotCache]";

    try {
      const patterns = [
        `${this.CACHE_PREFIX}:*:data`,
        `${this.CACHE_PREFIX}:*:meta`,
        `${this.CACHE_PREFIX}:chassis:${chassisId}:*`,
      ];

      let totalDeleted = 0;

      for (const pattern of patterns) {
        const keys = await this.redis.keys(pattern);
        const keysToDelete: string[] = [];

        for (const key of keys) {
          // Check if this is a chassis-specific key
          if (key.includes(`chassis:${chassisId}`)) {
            keysToDelete.push(key);
          } else {
            // For individual slots, check metadata
            const metaKey = key.replace(":data", ":meta");
            const metaResult = await this.redis.get(metaKey);

            if (metaResult) {
              const metadata = JSON.parse(metaResult);
              if (metadata.chassisId === chassisId) {
                keysToDelete.push(key);
                keysToDelete.push(metaKey);
              }
            }
          }
        }

        if (keysToDelete.length > 0) {
          const deleted = await this.redis.del(...keysToDelete);
          totalDeleted += deleted;
        }
      }

      Logger.info(`${comingFrom} - Invalidated ${totalDeleted} slot cache keys for chassis ${chassisId}`);
    } catch (error: any) {
      Logger.error(`${comingFrom} - Error invalidating chassis slot cache: ${error.message}`);
      throw error;
    }
  }

  /**
   * Invalidate all slots cache for a site
   */
  async invalidateSiteSlotCache(siteCode: string): Promise<void> {
    const comingFrom = "RedisSlotCache [invalidateSiteSlotCache]";

    try {
      const patterns = [
        `${this.CACHE_PREFIX}:*:data`,
        `${this.CACHE_PREFIX}:*:meta`,
        `${this.CACHE_PREFIX}:site:${siteCode}:*`,
      ];

      let totalDeleted = 0;

      for (const pattern of patterns) {
        const keys = await this.redis.keys(pattern);
        const keysToDelete: string[] = [];

        for (const key of keys) {
          // Check if this is a site-specific key
          if (key.includes(`site:${siteCode}`)) {
            keysToDelete.push(key);
          } else {
            // For individual slots, check metadata
            const metaKey = key.replace(":data", ":meta");
            const metaResult = await this.redis.get(metaKey);

            if (metaResult) {
              const metadata = JSON.parse(metaResult);
              if (metadata.siteCode === siteCode) {
                keysToDelete.push(key);
                keysToDelete.push(metaKey);
              }
            }
          }
        }

        if (keysToDelete.length > 0) {
          const deleted = await this.redis.del(...keysToDelete);
          totalDeleted += deleted;
        }
      }

      Logger.info(`${comingFrom} - Invalidated ${totalDeleted} slot cache keys for site ${siteCode}`);
    } catch (error: any) {
      Logger.error(`${comingFrom} - Error invalidating site slot cache: ${error.message}`);
      throw error;
    }
  }

  /**
   * Invalidate all slot cache (use with caution)
   */
  async invalidateAllSlotCache(): Promise<void> {
    const comingFrom = "RedisSlotCache [invalidateAllSlotCache]";

    try {
      const pattern = `${this.CACHE_PREFIX}:*`;
      const keys = await this.redis.keys(pattern);

      if (keys.length > 0) {
        await this.redis.del(...keys);
        Logger.info(`${comingFrom} - Invalidated ${keys.length} slot cache keys`);
      } else {
        Logger.info(`${comingFrom} - No slot cache keys to invalidate`);
      }
    } catch (error: any) {
      Logger.error(`${comingFrom} - Error invalidating all slot cache: ${error.message}`);
      throw error;
    }
  }

  // ==================== CACHE STATISTICS ====================

  /**
   * Get cache statistics for slots
   */
  async getCacheStats(): Promise<any> {
    const comingFrom = "RedisSlotCache [getCacheStats]";

    try {
      const dataKeys = await this.redis.keys(`${this.CACHE_PREFIX}:*:data`);
      const metaKeys = await this.redis.keys(`${this.CACHE_PREFIX}:*:meta`);
      const chassisKeys = await this.redis.keys(`${this.CACHE_PREFIX}:chassis:*`);
      const siteKeys = await this.redis.keys(`${this.CACHE_PREFIX}:site:*`);

      // Calculate total memory usage (approximate)
      let totalMemory = 0;
      for (const key of dataKeys) {
        const value = await this.redis.get(key);
        if (value) {
          totalMemory += value.length;
        }
      }

      return {
        totalSlotEntries: dataKeys.length,
        totalMetadataEntries: metaKeys.length,
        totalChassisListEntries: chassisKeys.length,
        totalSiteListEntries: siteKeys.length,
        approximateMemoryBytes: totalMemory,
        approximateMemoryKB: (totalMemory / 1024).toFixed(2),
        timestamp: new Date().toISOString(),
      };
    } catch (error: any) {
      Logger.error(`${comingFrom} - Error getting cache stats: ${error.message}`);
      return {
        error: error.message,
        timestamp: new Date().toISOString(),
      };
    }
  }

  /**
   * Get detailed information about a cached slot
   */
  async getSlotInfo(slotId: string): Promise<any> {
    const comingFrom = "RedisSlotCache [getSlotInfo]";

    try {
      const dataKey = this.getSlotDataKey(slotId);
      const metaKey = this.getSlotMetaKey(slotId);

      const [dataResult, metaResult] = await Promise.all([this.redis.get(dataKey), this.redis.get(metaKey)]);

      if (!dataResult || !metaResult) {
        return {
          slotId,
          cached: false,
          message: "Slot not found in cache",
        };
      }

      const metadata = JSON.parse(metaResult);
      const dataTTL = await this.redis.ttl(dataKey);
      const metaTTL = await this.redis.ttl(metaKey);

      return {
        slotId,
        cached: true,
        metadata,
        ttl: {
          data: dataTTL,
          meta: metaTTL,
          remainingHours: (dataTTL / 3600).toFixed(2),
        },
        dataSize: dataResult.length,
        dataSizeKB: (dataResult.length / 1024).toFixed(2),
      };
    } catch (error: any) {
      Logger.error(`${comingFrom} - Error getting slot info: ${error.message}`);
      return {
        slotId,
        cached: false,
        error: error.message,
      };
    }
  }

  // ==================== CLEANUP OPERATIONS ====================

  /**
   * Clean up expired slot entries
   */
  async cleanupExpiredEntries(): Promise<void> {
    const comingFrom = "RedisSlotCache [cleanupExpiredEntries]";

    try {
      const allKeys = await this.redis.keys(`${this.CACHE_PREFIX}:*`);
      const expiredKeys: string[] = [];

      for (const key of allKeys) {
        const ttl = await this.redis.ttl(key);
        // TTL = -2 means key doesn't exist
        if (ttl === -2) {
          expiredKeys.push(key);
        }
      }

      if (expiredKeys.length > 0) {
        await this.redis.del(...expiredKeys);
        Logger.info(`${comingFrom} - Cleaned up ${expiredKeys.length} expired slot keys`);
      } else {
        Logger.debug(`${comingFrom} - No expired slot keys to clean up`);
      }
    } catch (error: any) {
      Logger.error(`${comingFrom} - Error cleaning up expired entries: ${error.message}`);
    }
  }

  // ==================== HEALTH CHECK ====================

  /**
   * Health check for slot cache
   */
  async healthCheck(): Promise<any> {
    const comingFrom = "RedisSlotCache [healthCheck]";

    try {
      // Test Redis connection
      await this.redis.ping();

      // Get cache stats
      const stats = await this.getCacheStats();

      return {
        status: "healthy",
        redis: {
          connected: true,
          cachePrefix: this.CACHE_PREFIX,
        },
        cache: {
          totalEntries: stats.totalSlotEntries || 0,
          memoryUsageKB: stats.approximateMemoryKB || "0",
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
