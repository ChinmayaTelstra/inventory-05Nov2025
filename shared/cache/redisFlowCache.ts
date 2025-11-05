import { Logger } from "@gmnsrv/common";
import { RedisClient } from "@shared/cache/redisClient";
import { FlowObject } from "@flow/models/iFlow";

/**
 * api/shared/cache/redisFlowCache.ts
 * Dedicated Redis cache implementation for Flow resources
 *
 * Features:
 * - Individual flow caching with TTL
 * - Metadata tracking for cache freshness
 * - Pattern-based cache invalidation
 * - Cache statistics and monitoring
 */

export class RedisFlowCache {
  private redis = RedisClient.getInstance();
  private readonly CACHE_PREFIX = "flow";
  private readonly TTL = 24 * 60 * 60; // 24 hours in seconds

  // ==================== CACHE KEY GENERATORS ====================

  /**
   * Generate cache key for flow data
   * Pattern: flow:{flowId}:data
   */
  private getFlowDataKey(flowId: string): string {
    return `${this.CACHE_PREFIX}:${flowId}:data`;
  }

  /**
   * Generate cache key for flow metadata
   * Pattern: flow:{flowId}:meta
   */
  private getFlowMetaKey(flowId: string): string {
    return `${this.CACHE_PREFIX}:${flowId}:meta`;
  }

  /**
   * Generate cache key for port-level flow list
   * Pattern: flow:port:{portId}:list
   */
  private getPortFlowListKey(portId: string): string {
    return `${this.CACHE_PREFIX}:port:${portId}:list`;
  }

  /**
   * Generate cache key for site-level flow list
   * Pattern: flow:site:{siteCode}:list
   */
  private getSiteFlowListKey(siteCode: string): string {
    return `${this.CACHE_PREFIX}:site:${siteCode}:list`;
  }

  // ==================== CACHE OPERATIONS ====================

  /**
   * Cache flow data with metadata
   */
  async cacheFlowData(flowId: string, data: FlowObject): Promise<void> {
    const comingFrom = "RedisFlowCache [cacheFlowData]";

    try {
      if (!data) {
        Logger.warn(`${comingFrom} - No data to cache for flow ${flowId}`);
        return;
      }

      const dataKey = this.getFlowDataKey(flowId);
      const metaKey = this.getFlowMetaKey(flowId);

      // Extract port relationship
      const portRel = data.resourceRelationship?.find((rel) => rel.resource?.["@referredType"] === "Port");

      const metadata = {
        flowId,
        flowName: data.name,
        siteCode: data.place?.siteCode || "",
        portId: portRel?.resource?.id || "",
        cachedAt: new Date().toISOString(),
        dataSize: JSON.stringify(data).length,
        resourceStatus: data.resourceStatus,
      };

      // Cache main data and metadata with TTL
      await Promise.all([
        this.redis.setex(dataKey, this.TTL, JSON.stringify(data)),
        this.redis.setex(metaKey, this.TTL, JSON.stringify(metadata)),
      ]);

      Logger.info(`${comingFrom} - Cached flow ${flowId} (${data.name}) for site ${metadata.siteCode}`);
    } catch (error: any) {
      Logger.error(`${comingFrom} - Error caching flow data: ${error.message}`);
      throw error;
    }
  }

  /**
   * Retrieve cached flow data
   */
  async getCachedFlowData(flowId: string): Promise<{ data: FlowObject; metadata: any } | null> {
    const comingFrom = "RedisFlowCache [getCachedFlowData]";

    try {
      const dataKey = this.getFlowDataKey(flowId);
      const metaKey = this.getFlowMetaKey(flowId);

      const [dataResult, metaResult] = await Promise.all([this.redis.get(dataKey), this.redis.get(metaKey)]);

      if (!dataResult || !metaResult) {
        Logger.debug(`${comingFrom} - No cached data found for flow ${flowId}`);
        return null;
      }

      const data = JSON.parse(dataResult) as FlowObject;
      const metadata = JSON.parse(metaResult);

      Logger.info(`${comingFrom} - Retrieved cached flow ${flowId} (${metadata.flowName})`);

      return { data, metadata };
    } catch (error: any) {
      Logger.error(`${comingFrom} - Error retrieving cached flow data: ${error.message}`);
      return null;
    }
  }

  /**
   * Cache list of flows for a port
   */
  async cachePortFlowIds(portId: string, flowIds: string[]): Promise<void> {
    const comingFrom = "RedisFlowCache [cachePortFlowIds]";

    try {
      const listKey = this.getPortFlowListKey(portId);

      const metadata = {
        portId,
        flowCount: flowIds.length,
        cachedAt: new Date().toISOString(),
      };

      // Store as JSON array
      await this.redis.setex(
        listKey,
        this.TTL,
        JSON.stringify({
          flowIds,
          metadata,
        }),
      );

      Logger.info(`${comingFrom} - Cached ${flowIds.length} flow IDs for port ${portId}`);
    } catch (error: any) {
      Logger.error(`${comingFrom} - Error caching port flow list: ${error.message}`);
      throw error;
    }
  }

  /**
   * Retrieve cached list of flows for a port
   */
  async getCachedPortFlowIds(portId: string): Promise<{ flowIds: string[]; metadata: any } | null> {
    const comingFrom = "RedisFlowCache [getCachedPortFlowIds]";

    try {
      const listKey = this.getPortFlowListKey(portId);
      const result = await this.redis.get(listKey);

      if (!result) {
        Logger.debug(`${comingFrom} - No cached flow list for port ${portId}`);
        return null;
      }

      const { flowIds, metadata } = JSON.parse(result);

      Logger.info(`${comingFrom} - Retrieved ${flowIds.length} flow IDs for port ${portId}`);

      return { flowIds, metadata };
    } catch (error: any) {
      Logger.error(`${comingFrom} - Error retrieving cached port flow list: ${error.message}`);
      return null;
    }
  }

  /**
   * Cache list of flows for a site
   */
  async cacheSiteFlowIds(siteCode: string, flowIds: string[]): Promise<void> {
    const comingFrom = "RedisFlowCache [cacheSiteFlowIds]";

    try {
      const listKey = this.getSiteFlowListKey(siteCode);

      const metadata = {
        siteCode,
        flowCount: flowIds.length,
        cachedAt: new Date().toISOString(),
      };

      await this.redis.setex(
        listKey,
        this.TTL,
        JSON.stringify({
          flowIds,
          metadata,
        }),
      );

      Logger.info(`${comingFrom} - Cached ${flowIds.length} flow IDs for site ${siteCode}`);
    } catch (error: any) {
      Logger.error(`${comingFrom} - Error caching site flow list: ${error.message}`);
      throw error;
    }
  }

  /**
   * Retrieve cached list of flows for a site
   */
  async getCachedSiteFlowIds(siteCode: string): Promise<{ flowIds: string[]; metadata: any } | null> {
    const comingFrom = "RedisFlowCache [getCachedSiteFlowIds]";

    try {
      const listKey = this.getSiteFlowListKey(siteCode);
      const result = await this.redis.get(listKey);

      if (!result) {
        Logger.debug(`${comingFrom} - No cached flow list for site ${siteCode}`);
        return null;
      }

      const { flowIds, metadata } = JSON.parse(result);

      Logger.info(`${comingFrom} - Retrieved ${flowIds.length} flow IDs for site ${siteCode}`);

      return { flowIds, metadata };
    } catch (error: any) {
      Logger.error(`${comingFrom} - Error retrieving cached site flow list: ${error.message}`);
      return null;
    }
  }

  // ==================== CACHE FRESHNESS ====================

  /**
   * Check data freshness for a flow
   */
  async checkDataFreshness(
    flowId: string,
    maxAgeHours: number = 24,
  ): Promise<{ isFresh: boolean; age: number; metadata: any }> {
    const comingFrom = "RedisFlowCache [checkDataFreshness]";

    try {
      const metaKey = this.getFlowMetaKey(flowId);
      const metaResult = await this.redis.get(metaKey);

      if (!metaResult) {
        return { isFresh: false, age: Infinity, metadata: null };
      }

      const metadata = JSON.parse(metaResult);
      const cachedAt = new Date(metadata.cachedAt);
      const ageMs = Date.now() - cachedAt.getTime();
      const ageHours = ageMs / (1000 * 60 * 60);

      const isFresh = ageHours <= maxAgeHours;

      Logger.debug(`${comingFrom} - Flow ${flowId} age: ${ageHours.toFixed(1)}h, Fresh: ${isFresh}`);

      return { isFresh, age: ageHours, metadata };
    } catch (error: any) {
      Logger.error(`${comingFrom} - Error checking freshness: ${error.message}`);
      return { isFresh: false, age: Infinity, metadata: null };
    }
  }

  // ==================== CACHE INVALIDATION ====================

  /**
   * Invalidate specific flow cache
   */
  async invalidateFlowCache(flowId: string): Promise<void> {
    const comingFrom = "RedisFlowCache [invalidateFlowCache]";

    try {
      const dataKey = this.getFlowDataKey(flowId);
      const metaKey = this.getFlowMetaKey(flowId);

      const deletedCount = await this.redis.del(dataKey, metaKey);

      Logger.info(`${comingFrom} - Invalidated ${deletedCount} cache keys for flow ${flowId}`);
    } catch (error: any) {
      Logger.error(`${comingFrom} - Error invalidating flow cache: ${error.message}`);
      throw error;
    }
  }

  /**
   * Invalidate all flows cache for a port
   */
  async invalidatePortFlowCache(portId: string): Promise<void> {
    const comingFrom = "RedisFlowCache [invalidatePortFlowCache]";

    try {
      const patterns = [
        `${this.CACHE_PREFIX}:*:data`,
        `${this.CACHE_PREFIX}:*:meta`,
        `${this.CACHE_PREFIX}:port:${portId}:*`,
      ];

      let totalDeleted = 0;

      for (const pattern of patterns) {
        const keys = await this.redis.keys(pattern);
        const keysToDelete: string[] = [];

        for (const key of keys) {
          // Check if this is a port-specific key
          if (key.includes(`port:${portId}`)) {
            keysToDelete.push(key);
          } else {
            // For individual flows, check metadata
            const metaKey = key.replace(":data", ":meta");
            const metaResult = await this.redis.get(metaKey);

            if (metaResult) {
              const metadata = JSON.parse(metaResult);
              if (metadata.portId === portId) {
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

      Logger.info(`${comingFrom} - Invalidated ${totalDeleted} flow cache keys for port ${portId}`);
    } catch (error: any) {
      Logger.error(`${comingFrom} - Error invalidating port flow cache: ${error.message}`);
      throw error;
    }
  }

  /**
   * Invalidate all flows cache for a site
   */
  async invalidateSiteFlowCache(siteCode: string): Promise<void> {
    const comingFrom = "RedisFlowCache [invalidateSiteFlowCache]";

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
            // For individual flows, check metadata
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

      Logger.info(`${comingFrom} - Invalidated ${totalDeleted} flow cache keys for site ${siteCode}`);
    } catch (error: any) {
      Logger.error(`${comingFrom} - Error invalidating site flow cache: ${error.message}`);
      throw error;
    }
  }

  /**
   * Invalidate all flow cache (use with caution)
   */
  async invalidateAllFlowCache(): Promise<void> {
    const comingFrom = "RedisFlowCache [invalidateAllFlowCache]";

    try {
      const pattern = `${this.CACHE_PREFIX}:*`;
      const keys = await this.redis.keys(pattern);

      if (keys.length > 0) {
        await this.redis.del(...keys);
        Logger.info(`${comingFrom} - Invalidated ${keys.length} flow cache keys`);
      } else {
        Logger.info(`${comingFrom} - No flow cache keys to invalidate`);
      }
    } catch (error: any) {
      Logger.error(`${comingFrom} - Error invalidating all flow cache: ${error.message}`);
      throw error;
    }
  }

  // ==================== CACHE STATISTICS ====================

  /**
   * Get cache statistics for flows
   */
  async getCacheStats(): Promise<any> {
    const comingFrom = "RedisFlowCache [getCacheStats]";

    try {
      const dataKeys = await this.redis.keys(`${this.CACHE_PREFIX}:*:data`);
      const metaKeys = await this.redis.keys(`${this.CACHE_PREFIX}:*:meta`);
      const portKeys = await this.redis.keys(`${this.CACHE_PREFIX}:port:*`);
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
        totalFlowEntries: dataKeys.length,
        totalMetadataEntries: metaKeys.length,
        totalPortListEntries: portKeys.length,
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
   * Get detailed information about a cached flow
   */
  async getFlowInfo(flowId: string): Promise<any> {
    const comingFrom = "RedisFlowCache [getFlowInfo]";

    try {
      const dataKey = this.getFlowDataKey(flowId);
      const metaKey = this.getFlowMetaKey(flowId);

      const [dataResult, metaResult] = await Promise.all([this.redis.get(dataKey), this.redis.get(metaKey)]);

      if (!dataResult || !metaResult) {
        return {
          flowId,
          cached: false,
          message: "Flow not found in cache",
        };
      }

      const metadata = JSON.parse(metaResult);
      const dataTTL = await this.redis.ttl(dataKey);
      const metaTTL = await this.redis.ttl(metaKey);

      return {
        flowId,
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
      Logger.error(`${comingFrom} - Error getting flow info: ${error.message}`);
      return {
        flowId,
        cached: false,
        error: error.message,
      };
    }
  }

  // ==================== CLEANUP OPERATIONS ====================

  /**
   * Clean up expired flow entries
   */
  async cleanupExpiredEntries(): Promise<void> {
    const comingFrom = "RedisFlowCache [cleanupExpiredEntries]";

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
        Logger.info(`${comingFrom} - Cleaned up ${expiredKeys.length} expired flow keys`);
      } else {
        Logger.debug(`${comingFrom} - No expired flow keys to clean up`);
      }
    } catch (error: any) {
      Logger.error(`${comingFrom} - Error cleaning up expired entries: ${error.message}`);
    }
  }

  // ==================== HEALTH CHECK ====================

  /**
   * Health check for flow cache
   */
  async healthCheck(): Promise<any> {
    const comingFrom = "RedisFlowCache [healthCheck]";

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
          totalEntries: stats.totalFlowEntries || 0,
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
