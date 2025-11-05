import { Logger } from "@gmnsrv/common";
import { RedisClient } from "@shared/cache/redisClient";
import { ChassisDetails } from "@chassis/models/iChassis";

/**
 * api/shared/cache/redisChassisCache.ts
 * Dedicated Redis cache implementation for Chassis resources
 *
 * Features:
 * - Individual chassis caching with TTL
 * - Metadata tracking for cache freshness
 * - Pattern-based cache invalidation
 * - Cache statistics and monitoring
 */

export class RedisChassisCache {
  private redis = RedisClient.getInstance();
  private readonly CACHE_PREFIX = "chassis";
  private readonly TTL = 24 * 60 * 60; // 24 hours in seconds

  // ==================== CACHE KEY GENERATORS ====================

  /**
   * Generate cache key for chassis data
   * Pattern: chassis:{chassisId}:data
   */
  private getChassisDataKey(chassisId: string): string {
    return `${this.CACHE_PREFIX}:${chassisId}:data`;
  }

  /**
   * Generate cache key for chassis metadata
   * Pattern: chassis:{chassisId}:meta
   */
  private getChassisMetaKey(chassisId: string): string {
    return `${this.CACHE_PREFIX}:${chassisId}:meta`;
  }

  /**
   * Generate cache key for site-level chassis list
   * Pattern: chassis:site:{siteCode}:list
   */
  private getSiteChassisListKey(siteCode: string): string {
    return `${this.CACHE_PREFIX}:site:${siteCode}:list`;
  }

  // ==================== CACHE OPERATIONS ====================

  /**
   * Cache chassis data with metadata
   */
  async cacheChassisData(chassisId: string, data: ChassisDetails[]): Promise<void> {
    const comingFrom = "RedisChassisCache [cacheChassisData]";

    try {
      if (!data || data.length === 0) {
        Logger.warn(`${comingFrom} - No data to cache for chassis ${chassisId}`);
        return;
      }

      const dataKey = this.getChassisDataKey(chassisId);
      const metaKey = this.getChassisMetaKey(chassisId);

      const chassisDetails = data[0];

      const metadata = {
        chassisId,
        chassisName: chassisDetails.name,
        siteCode: chassisDetails.place?.siteCode || "",
        cachedAt: new Date().toISOString(),
        dataSize: JSON.stringify(data).length,
        totalSlots:
          chassisDetails.resourceRelationship?.filter((rel) => rel.resource?.["@referredType"] === "Slot").length || 0,
        totalPorts:
          chassisDetails.resourceRelationship?.filter((rel) => rel.resource?.["@referredType"] === "Port").length || 0,
      };

      // Cache main data and metadata with TTL
      await Promise.all([
        this.redis.setex(dataKey, this.TTL, JSON.stringify(data)),
        this.redis.setex(metaKey, this.TTL, JSON.stringify(metadata)),
      ]);

      Logger.info(
        `${comingFrom} - Cached chassis ${chassisId} (${chassisDetails.name}) with ${metadata.totalSlots} slots, ${metadata.totalPorts} ports`,
      );
    } catch (error: any) {
      Logger.error(`${comingFrom} - Error caching chassis data: ${error.message}`);
      throw error;
    }
  }

  /**
   * Retrieve cached chassis data
   */
  async getCachedChassisData(chassisId: string): Promise<{ data: ChassisDetails[]; metadata: any } | null> {
    const comingFrom = "RedisChassisCache [getCachedChassisData]";

    try {
      const dataKey = this.getChassisDataKey(chassisId);
      const metaKey = this.getChassisMetaKey(chassisId);

      const [dataResult, metaResult] = await Promise.all([this.redis.get(dataKey), this.redis.get(metaKey)]);

      if (!dataResult || !metaResult) {
        Logger.debug(`${comingFrom} - No cached data found for chassis ${chassisId}`);
        return null;
      }

      const data = JSON.parse(dataResult) as ChassisDetails[];
      const metadata = JSON.parse(metaResult);

      Logger.info(`${comingFrom} - Retrieved cached chassis ${chassisId} (${metadata.chassisName})`);

      return { data, metadata };
    } catch (error: any) {
      Logger.error(`${comingFrom} - Error retrieving cached chassis data: ${error.message}`);
      return null;
    }
  }

  /**
   * Cache list of chassis for a site
   */
  async cacheSiteChassisIds(siteCode: string, chassisIds: string[]): Promise<void> {
    const comingFrom = "RedisChassisCache [cacheSiteChassisIds]";

    try {
      const listKey = this.getSiteChassisListKey(siteCode);

      const metadata = {
        siteCode,
        chassisCount: chassisIds.length,
        cachedAt: new Date().toISOString(),
      };

      // Store as JSON array
      await this.redis.setex(
        listKey,
        this.TTL,
        JSON.stringify({
          chassisIds,
          metadata,
        }),
      );

      Logger.info(`${comingFrom} - Cached ${chassisIds.length} chassis IDs for site ${siteCode}`);
    } catch (error: any) {
      Logger.error(`${comingFrom} - Error caching site chassis list: ${error.message}`);
      throw error;
    }
  }

  /**
   * Retrieve cached list of chassis for a site
   */
  async getCachedSiteChassisIds(siteCode: string): Promise<{ chassisIds: string[]; metadata: any } | null> {
    const comingFrom = "RedisChassisCache [getCachedSiteChassisIds]";

    try {
      const listKey = this.getSiteChassisListKey(siteCode);
      const result = await this.redis.get(listKey);

      if (!result) {
        Logger.debug(`${comingFrom} - No cached chassis list for site ${siteCode}`);
        return null;
      }

      const { chassisIds, metadata } = JSON.parse(result);

      Logger.info(`${comingFrom} - Retrieved ${chassisIds.length} chassis IDs for site ${siteCode}`);

      return { chassisIds, metadata };
    } catch (error: any) {
      Logger.error(`${comingFrom} - Error retrieving cached site chassis list: ${error.message}`);
      return null;
    }
  }

  // ==================== CACHE FRESHNESS ====================

  /**
   * Check data freshness for a chassis
   */
  async checkDataFreshness(
    chassisId: string,
    maxAgeHours: number = 24,
  ): Promise<{ isFresh: boolean; age: number; metadata: any }> {
    const comingFrom = "RedisChassisCache [checkDataFreshness]";

    try {
      const metaKey = this.getChassisMetaKey(chassisId);
      const metaResult = await this.redis.get(metaKey);

      if (!metaResult) {
        return { isFresh: false, age: Infinity, metadata: null };
      }

      const metadata = JSON.parse(metaResult);
      const cachedAt = new Date(metadata.cachedAt);
      const ageMs = Date.now() - cachedAt.getTime();
      const ageHours = ageMs / (1000 * 60 * 60);

      const isFresh = ageHours <= maxAgeHours;

      Logger.debug(`${comingFrom} - Chassis ${chassisId} age: ${ageHours.toFixed(1)}h, Fresh: ${isFresh}`);

      return { isFresh, age: ageHours, metadata };
    } catch (error: any) {
      Logger.error(`${comingFrom} - Error checking freshness: ${error.message}`);
      return { isFresh: false, age: Infinity, metadata: null };
    }
  }

  // ==================== CACHE INVALIDATION ====================

  /**
   * Invalidate specific chassis cache
   */
  async invalidateChassisCache(chassisId: string): Promise<void> {
    const comingFrom = "RedisChassisCache [invalidateChassisCache]";

    try {
      const dataKey = this.getChassisDataKey(chassisId);
      const metaKey = this.getChassisMetaKey(chassisId);

      const deletedCount = await this.redis.del(dataKey, metaKey);

      Logger.info(`${comingFrom} - Invalidated ${deletedCount} cache keys for chassis ${chassisId}`);
    } catch (error: any) {
      Logger.error(`${comingFrom} - Error invalidating chassis cache: ${error.message}`);
      throw error;
    }
  }

  /**
   * Invalidate all chassis cache for a site
   */
  async invalidateSiteChassisCache(siteCode: string): Promise<void> {
    const comingFrom = "RedisChassisCache [invalidateSiteChassisCache]";

    try {
      const patterns = [
        `${this.CACHE_PREFIX}:*:data`,
        `${this.CACHE_PREFIX}:*:meta`,
        `${this.CACHE_PREFIX}:site:${siteCode}:*`,
      ];

      let totalDeleted = 0;

      for (const pattern of patterns) {
        const keys = await this.redis.keys(pattern);

        // Filter keys that contain the siteCode in metadata
        const keysToDelete: string[] = [];

        for (const key of keys) {
          // Check if this is a site-specific key or needs metadata check
          if (key.includes(`site:${siteCode}`)) {
            keysToDelete.push(key);
          } else {
            // For individual chassis, check metadata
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

      Logger.info(`${comingFrom} - Invalidated ${totalDeleted} chassis cache keys for site ${siteCode}`);
    } catch (error: any) {
      Logger.error(`${comingFrom} - Error invalidating site chassis cache: ${error.message}`);
      throw error;
    }
  }

  /**
   * Invalidate all chassis cache (use with caution)
   */
  async invalidateAllChassisCache(): Promise<void> {
    const comingFrom = "RedisChassisCache [invalidateAllChassisCache]";

    try {
      const pattern = `${this.CACHE_PREFIX}:*`;
      const keys = await this.redis.keys(pattern);

      if (keys.length > 0) {
        await this.redis.del(...keys);
        Logger.info(`${comingFrom} - Invalidated ${keys.length} chassis cache keys`);
      } else {
        Logger.info(`${comingFrom} - No chassis cache keys to invalidate`);
      }
    } catch (error: any) {
      Logger.error(`${comingFrom} - Error invalidating all chassis cache: ${error.message}`);
      throw error;
    }
  }

  // ==================== CACHE STATISTICS ====================

  /**
   * Get cache statistics for chassis
   */
  async getCacheStats(): Promise<any> {
    const comingFrom = "RedisChassisCache [getCacheStats]";

    try {
      const dataKeys = await this.redis.keys(`${this.CACHE_PREFIX}:*:data`);
      const metaKeys = await this.redis.keys(`${this.CACHE_PREFIX}:*:meta`);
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
        totalChassisEntries: dataKeys.length,
        totalMetadataEntries: metaKeys.length,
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
   * Get detailed information about a cached chassis
   */
  async getChassisInfo(chassisId: string): Promise<any> {
    const comingFrom = "RedisChassisCache [getChassisInfo]";

    try {
      const dataKey = this.getChassisDataKey(chassisId);
      const metaKey = this.getChassisMetaKey(chassisId);

      const [dataResult, metaResult] = await Promise.all([this.redis.get(dataKey), this.redis.get(metaKey)]);

      if (!dataResult || !metaResult) {
        return {
          chassisId,
          cached: false,
          message: "Chassis not found in cache",
        };
      }

      const metadata = JSON.parse(metaResult);
      const dataTTL = await this.redis.ttl(dataKey);
      const metaTTL = await this.redis.ttl(metaKey);

      return {
        chassisId,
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
      Logger.error(`${comingFrom} - Error getting chassis info: ${error.message}`);
      return {
        chassisId,
        cached: false,
        error: error.message,
      };
    }
  }

  // ==================== CLEANUP OPERATIONS ====================

  /**
   * Clean up expired chassis entries
   */
  async cleanupExpiredEntries(): Promise<void> {
    const comingFrom = "RedisChassisCache [cleanupExpiredEntries]";

    try {
      const allKeys = await this.redis.keys(`${this.CACHE_PREFIX}:*`);
      const expiredKeys: string[] = [];

      for (const key of allKeys) {
        const ttl = await this.redis.ttl(key);
        // TTL = -1 means no expiration, TTL = -2 means key doesn't exist
        if (ttl === -2) {
          expiredKeys.push(key);
        }
      }

      if (expiredKeys.length > 0) {
        await this.redis.del(...expiredKeys);
        Logger.info(`${comingFrom} - Cleaned up ${expiredKeys.length} expired chassis keys`);
      } else {
        Logger.debug(`${comingFrom} - No expired chassis keys to clean up`);
      }
    } catch (error: any) {
      Logger.error(`${comingFrom} - Error cleaning up expired entries: ${error.message}`);
    }
  }

  // ==================== HEALTH CHECK ====================

  /**
   * Health check for chassis cache
   */
  async healthCheck(): Promise<any> {
    const comingFrom = "RedisChassisCache [healthCheck]";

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
          totalEntries: stats.totalChassisEntries || 0,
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
