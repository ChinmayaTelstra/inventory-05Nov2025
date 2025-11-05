import { Logger } from "@gmnsrv/common";
import { RedisClient } from "@shared/cache/redisClient";
import { PortDetails } from "@port/models/iPort";

/**
 * api/shared/cache/redisPortCache.ts
 * Dedicated Redis cache implementation for Port resources
 *
 * Features:
 * - Individual port caching with TTL
 * - Metadata tracking for cache freshness
 * - Pattern-based cache invalidation
 * - Support for port grouping by slot/chassis
 * - Cache statistics and monitoring
 */

export class RedisPortCache {
  private client = RedisClient.getInstance();
  private readonly CACHE_PREFIX = "port";
  private readonly TTL = 24 * 60 * 60; // 24 hours in seconds

  // ==================== CACHE KEY GENERATORS ====================

  /**
   * Generate cache key for port data
   * Pattern: port:{portId}:data
   */
  private getPortDataKey(portId: string): string {
    return `${this.CACHE_PREFIX}:${portId}:data`;
  }

  /**
   * Generate cache key for port metadata
   * Pattern: port:{portId}:meta
   */
  private getPortMetaKey(portId: string): string {
    return `${this.CACHE_PREFIX}:${portId}:meta`;
  }

  /**
   * Generate cache key for slot-level port list
   * Pattern: port:slot:{slotId}:list
   */
  private getSlotPortListKey(slotId: string): string {
    return `${this.CACHE_PREFIX}:slot:${slotId}:list`;
  }

  /**
   * Generate cache key for chassis-level port list
   * Pattern: port:chassis:{chassisId}:list
   */
  private getChassisPortListKey(chassisId: string): string {
    return `${this.CACHE_PREFIX}:chassis:${chassisId}:list`;
  }

  /**
   * Generate cache key for site-level port list
   * Pattern: port:site:{siteCode}:list
   */
  private getSitePortListKey(siteCode: string): string {
    return `${this.CACHE_PREFIX}:site:${siteCode}:list`;
  }

  // ==================== CACHE OPERATIONS ====================

  /**
   * Cache port data with metadata
   */
  async cachePortData(portId: string, data: PortDetails): Promise<void> {
    const comingFrom = "RedisPortCache [cachePortData]";

    try {
      if (!data) {
        Logger.warn(`${comingFrom} - No data to cache for port ${portId}`);
        return;
      }

      const dataKey = this.getPortDataKey(portId);
      const metaKey = this.getPortMetaKey(portId);

      // Extract relationships
      const slotRel = data.resourceRelationship?.find((rel) => rel.resource?.["@referredType"] === "Slot");
      const chassisRel = data.resourceRelationship?.find((rel) => rel.resource?.["@referredType"] === "Chassis");

      const metadata = {
        portId,
        portName: data.name,
        siteCode: data.place?.siteCode || "",
        slotId: slotRel?.resource?.id || "",
        chassisId: chassisRel?.resource?.id || "",
        cachedAt: new Date().toISOString(),
        dataSize: JSON.stringify(data).length,
        resourceStatus: data.resourceStatus,
        administrativeState: data.administrativeState,
      };

      // Cache main data and metadata with TTL
      await Promise.all([
        this.client.setex(dataKey, this.TTL, JSON.stringify(data)),
        this.client.setex(metaKey, this.TTL, JSON.stringify(metadata)),
      ]);

      Logger.info(`${comingFrom} - Cached port ${portId} (${data.name}) for site ${metadata.siteCode}`);
    } catch (error: any) {
      Logger.error(`${comingFrom} - Error caching port data: ${error.message}`);
      throw error;
    }
  }

  /**
   * Retrieve cached port data
   */
  async getCachedPortData(portId: string): Promise<{ data: PortDetails; metadata: any } | null> {
    const comingFrom = "RedisPortCache [getCachedPortData]";

    try {
      const dataKey = this.getPortDataKey(portId);
      const metaKey = this.getPortMetaKey(portId);

      const [dataResult, metaResult] = await Promise.all([this.client.get(dataKey), this.client.get(metaKey)]);

      if (!dataResult || !metaResult) {
        Logger.debug(`${comingFrom} - No cached data found for port ${portId}`);
        return null;
      }

      const data = JSON.parse(dataResult) as PortDetails;
      const metadata = JSON.parse(metaResult);

      Logger.info(`${comingFrom} - Retrieved cached port ${portId} (${metadata.portName})`);

      return { data, metadata };
    } catch (error: any) {
      Logger.error(`${comingFrom} - Error retrieving cached port data: ${error.message}`);
      return null;
    }
  }

  /**
   * Cache list of ports for a slot
   */
  async cacheSlotPortIds(slotId: string, portIds: string[]): Promise<void> {
    const comingFrom = "RedisPortCache [cacheSlotPortIds]";

    try {
      const listKey = this.getSlotPortListKey(slotId);

      const metadata = {
        slotId,
        portCount: portIds.length,
        cachedAt: new Date().toISOString(),
      };

      // Store as JSON array
      await this.client.setex(
        listKey,
        this.TTL,
        JSON.stringify({
          portIds,
          metadata,
        }),
      );

      Logger.info(`${comingFrom} - Cached ${portIds.length} port IDs for slot ${slotId}`);
    } catch (error: any) {
      Logger.error(`${comingFrom} - Error caching slot port list: ${error.message}`);
      throw error;
    }
  }

  /**
   * Retrieve cached list of ports for a slot
   */
  async getCachedSlotPortIds(slotId: string): Promise<{ portIds: string[]; metadata: any } | null> {
    const comingFrom = "RedisPortCache [getCachedSlotPortIds]";

    try {
      const listKey = this.getSlotPortListKey(slotId);
      const result = await this.client.get(listKey);

      if (!result) {
        Logger.debug(`${comingFrom} - No cached port list for slot ${slotId}`);
        return null;
      }

      const { portIds, metadata } = JSON.parse(result);

      Logger.info(`${comingFrom} - Retrieved ${portIds.length} port IDs for slot ${slotId}`);

      return { portIds, metadata };
    } catch (error: any) {
      Logger.error(`${comingFrom} - Error retrieving cached slot port list: ${error.message}`);
      return null;
    }
  }

  /**
   * Cache list of ports for a chassis
   */
  async cacheChassisPortIds(chassisId: string, portIds: string[]): Promise<void> {
    const comingFrom = "RedisPortCache [cacheChassisPortIds]";

    try {
      const listKey = this.getChassisPortListKey(chassisId);

      const metadata = {
        chassisId,
        portCount: portIds.length,
        cachedAt: new Date().toISOString(),
      };

      await this.client.setex(
        listKey,
        this.TTL,
        JSON.stringify({
          portIds,
          metadata,
        }),
      );

      Logger.info(`${comingFrom} - Cached ${portIds.length} port IDs for chassis ${chassisId}`);
    } catch (error: any) {
      Logger.error(`${comingFrom} - Error caching chassis port list: ${error.message}`);
      throw error;
    }
  }

  /**
   * Retrieve cached list of ports for a chassis
   */
  async getCachedChassisPortIds(chassisId: string): Promise<{ portIds: string[]; metadata: any } | null> {
    const comingFrom = "RedisPortCache [getCachedChassisPortIds]";

    try {
      const listKey = this.getChassisPortListKey(chassisId);
      const result = await this.client.get(listKey);

      if (!result) {
        Logger.debug(`${comingFrom} - No cached port list for chassis ${chassisId}`);
        return null;
      }

      const { portIds, metadata } = JSON.parse(result);

      Logger.info(`${comingFrom} - Retrieved ${portIds.length} port IDs for chassis ${chassisId}`);

      return { portIds, metadata };
    } catch (error: any) {
      Logger.error(`${comingFrom} - Error retrieving cached chassis port list: ${error.message}`);
      return null;
    }
  }

  /**
   * Cache list of ports for a site
   */
  async cacheSitePortIds(siteCode: string, portIds: string[]): Promise<void> {
    const comingFrom = "RedisPortCache [cacheSitePortIds]";

    try {
      const listKey = this.getSitePortListKey(siteCode);

      const metadata = {
        siteCode,
        portCount: portIds.length,
        cachedAt: new Date().toISOString(),
      };

      await this.client.setex(
        listKey,
        this.TTL,
        JSON.stringify({
          portIds,
          metadata,
        }),
      );

      Logger.info(`${comingFrom} - Cached ${portIds.length} port IDs for site ${siteCode}`);
    } catch (error: any) {
      Logger.error(`${comingFrom} - Error caching site port list: ${error.message}`);
      throw error;
    }
  }

  /**
   * Retrieve cached list of ports for a site
   */
  async getCachedSitePortIds(siteCode: string): Promise<{ portIds: string[]; metadata: any } | null> {
    const comingFrom = "RedisPortCache [getCachedSitePortIds]";

    try {
      const listKey = this.getSitePortListKey(siteCode);
      const result = await this.client.get(listKey);

      if (!result) {
        Logger.debug(`${comingFrom} - No cached port list for site ${siteCode}`);
        return null;
      }

      const { portIds, metadata } = JSON.parse(result);

      Logger.info(`${comingFrom} - Retrieved ${portIds.length} port IDs for site ${siteCode}`);

      return { portIds, metadata };
    } catch (error: any) {
      Logger.error(`${comingFrom} - Error retrieving cached site port list: ${error.message}`);
      return null;
    }
  }

  // ==================== CACHE FRESHNESS ====================

  /**
   * Check data freshness for a port
   */
  async checkDataFreshness(
    portId: string,
    maxAgeHours: number = 24,
  ): Promise<{ isFresh: boolean; age: number; metadata: any }> {
    const comingFrom = "RedisPortCache [checkDataFreshness]";

    try {
      const metaKey = this.getPortMetaKey(portId);
      const metaResult = await this.client.get(metaKey);

      if (!metaResult) {
        return { isFresh: false, age: Infinity, metadata: null };
      }

      const metadata = JSON.parse(metaResult);
      const cachedAt = new Date(metadata.cachedAt);
      const ageMs = Date.now() - cachedAt.getTime();
      const ageHours = ageMs / (1000 * 60 * 60);

      const isFresh = ageHours <= maxAgeHours;

      Logger.debug(`${comingFrom} - Port ${portId} age: ${ageHours.toFixed(1)}h, Fresh: ${isFresh}`);

      return { isFresh, age: ageHours, metadata };
    } catch (error: any) {
      Logger.error(`${comingFrom} - Error checking freshness: ${error.message}`);
      return { isFresh: false, age: Infinity, metadata: null };
    }
  }

  // ==================== CACHE INVALIDATION ====================

  /**
   * Invalidate specific port cache
   */
  async invalidatePortCache(portId: string): Promise<void> {
    const comingFrom = "RedisPortCache [invalidatePortCache]";

    try {
      const dataKey = this.getPortDataKey(portId);
      const metaKey = this.getPortMetaKey(portId);

      const deletedCount = await this.client.del(dataKey, metaKey);

      Logger.info(`${comingFrom} - Invalidated ${deletedCount} cache keys for port ${portId}`);
    } catch (error: any) {
      Logger.error(`${comingFrom} - Error invalidating port cache: ${error.message}`);
      throw error;
    }
  }

  /**
   * Invalidate all ports cache for a slot
   */
  async invalidateSlotPortCache(slotId: string): Promise<void> {
    const comingFrom = "RedisPortCache [invalidateSlotPortCache]";

    try {
      const patterns = [
        `${this.CACHE_PREFIX}:*:data`,
        `${this.CACHE_PREFIX}:*:meta`,
        `${this.CACHE_PREFIX}:slot:${slotId}:*`,
      ];

      let totalDeleted = 0;

      for (const pattern of patterns) {
        const keys = await this.client.keys(pattern);
        const keysToDelete: string[] = [];

        for (const key of keys) {
          // Check if this is a slot-specific key
          if (key.includes(`slot:${slotId}`)) {
            keysToDelete.push(key);
          } else {
            // For individual ports, check metadata
            const metaKey = key.replace(":data", ":meta");
            const metaResult = await this.client.get(metaKey);

            if (metaResult) {
              const metadata = JSON.parse(metaResult);
              if (metadata.slotId === slotId) {
                keysToDelete.push(key);
                keysToDelete.push(metaKey);
              }
            }
          }
        }

        if (keysToDelete.length > 0) {
          const deleted = await this.client.del(...keysToDelete);
          totalDeleted += deleted;
        }
      }

      Logger.info(`${comingFrom} - Invalidated ${totalDeleted} port cache keys for slot ${slotId}`);
    } catch (error: any) {
      Logger.error(`${comingFrom} - Error invalidating slot port cache: ${error.message}`);
      throw error;
    }
  }

  /**
   * Invalidate all ports cache for a chassis
   */
  async invalidateChassisPortCache(chassisId: string): Promise<void> {
    const comingFrom = "RedisPortCache [invalidateChassisPortCache]";

    try {
      const patterns = [
        `${this.CACHE_PREFIX}:*:data`,
        `${this.CACHE_PREFIX}:*:meta`,
        `${this.CACHE_PREFIX}:chassis:${chassisId}:*`,
      ];

      let totalDeleted = 0;

      for (const pattern of patterns) {
        const keys = await this.client.keys(pattern);
        const keysToDelete: string[] = [];

        for (const key of keys) {
          // Check if this is a chassis-specific key
          if (key.includes(`chassis:${chassisId}`)) {
            keysToDelete.push(key);
          } else {
            // For individual ports, check metadata
            const metaKey = key.replace(":data", ":meta");
            const metaResult = await this.client.get(metaKey);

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
          const deleted = await this.client.del(...keysToDelete);
          totalDeleted += deleted;
        }
      }

      Logger.info(`${comingFrom} - Invalidated ${totalDeleted} port cache keys for chassis ${chassisId}`);
    } catch (error: any) {
      Logger.error(`${comingFrom} - Error invalidating chassis port cache: ${error.message}`);
      throw error;
    }
  }

  /**
   * Invalidate all ports cache for a site
   */
  async invalidateSitePortCache(siteCode: string): Promise<void> {
    const comingFrom = "RedisPortCache [invalidateSitePortCache]";

    try {
      const patterns = [
        `${this.CACHE_PREFIX}:*:data`,
        `${this.CACHE_PREFIX}:*:meta`,
        `${this.CACHE_PREFIX}:site:${siteCode}:*`,
      ];

      let totalDeleted = 0;

      for (const pattern of patterns) {
        const keys = await this.client.keys(pattern);
        const keysToDelete: string[] = [];

        for (const key of keys) {
          // Check if this is a site-specific key
          if (key.includes(`site:${siteCode}`)) {
            keysToDelete.push(key);
          } else {
            // For individual ports, check metadata
            const metaKey = key.replace(":data", ":meta");
            const metaResult = await this.client.get(metaKey);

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
          const deleted = await this.client.del(...keysToDelete);
          totalDeleted += deleted;
        }
      }

      Logger.info(`${comingFrom} - Invalidated ${totalDeleted} port cache keys for site ${siteCode}`);
    } catch (error: any) {
      Logger.error(`${comingFrom} - Error invalidating site port cache: ${error.message}`);
      throw error;
    }
  }

  /**
   * Invalidate all port cache (use with caution)
   */
  async invalidateAllPortCache(): Promise<void> {
    const comingFrom = "RedisPortCache [invalidateAllPortCache]";

    try {
      const pattern = `${this.CACHE_PREFIX}:*`;
      const keys = await this.client.keys(pattern);

      if (keys.length > 0) {
        await this.client.del(...keys);
        Logger.info(`${comingFrom} - Invalidated ${keys.length} port cache keys`);
      } else {
        Logger.info(`${comingFrom} - No port cache keys to invalidate`);
      }
    } catch (error: any) {
      Logger.error(`${comingFrom} - Error invalidating all port cache: ${error.message}`);
      throw error;
    }
  }

  // ==================== CACHE STATISTICS ====================

  /**
   * Get cache statistics for ports
   */
  async getCacheStats(): Promise<any> {
    const comingFrom = "RedisPortCache [getCacheStats]";

    try {
      const dataKeys = await this.client.keys(`${this.CACHE_PREFIX}:*:data`);
      const metaKeys = await this.client.keys(`${this.CACHE_PREFIX}:*:meta`);
      const slotKeys = await this.client.keys(`${this.CACHE_PREFIX}:slot:*`);
      const chassisKeys = await this.client.keys(`${this.CACHE_PREFIX}:chassis:*`);
      const siteKeys = await this.client.keys(`${this.CACHE_PREFIX}:site:*`);

      // Calculate total memory usage (approximate)
      let totalMemory = 0;
      for (const key of dataKeys) {
        const value = await this.client.get(key);
        if (value) {
          totalMemory += value.length;
        }
      }

      return {
        totalPortEntries: dataKeys.length,
        totalMetadataEntries: metaKeys.length,
        totalSlotListEntries: slotKeys.length,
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
   * Get detailed information about a cached port
   */
  async getPortInfo(portId: string): Promise<any> {
    const comingFrom = "RedisPortCache [getPortInfo]";

    try {
      const dataKey = this.getPortDataKey(portId);
      const metaKey = this.getPortMetaKey(portId);

      const [dataResult, metaResult] = await Promise.all([this.client.get(dataKey), this.client.get(metaKey)]);

      if (!dataResult || !metaResult) {
        return {
          portId,
          cached: false,
          message: "Port not found in cache",
        };
      }

      const metadata = JSON.parse(metaResult);
      const dataTTL = await this.client.ttl(dataKey);
      const metaTTL = await this.client.ttl(metaKey);

      return {
        portId,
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
      Logger.error(`${comingFrom} - Error getting port info: ${error.message}`);
      return {
        portId,
        cached: false,
        error: error.message,
      };
    }
  }

  // ==================== CLEANUP OPERATIONS ====================

  /**
   * Clean up expired port entries
   */
  async cleanupExpiredEntries(): Promise<void> {
    const comingFrom = "RedisPortCache [cleanupExpiredEntries]";

    try {
      const allKeys = await this.client.keys(`${this.CACHE_PREFIX}:*`);
      const expiredKeys: string[] = [];

      for (const key of allKeys) {
        const ttl = await this.client.ttl(key);
        // TTL = -2 means key doesn't exist
        if (ttl === -2) {
          expiredKeys.push(key);
        }
      }

      if (expiredKeys.length > 0) {
        await this.client.del(...expiredKeys);
        Logger.info(`${comingFrom} - Cleaned up ${expiredKeys.length} expired port keys`);
      } else {
        Logger.debug(`${comingFrom} - No expired port keys to clean up`);
      }
    } catch (error: any) {
      Logger.error(`${comingFrom} - Error cleaning up expired entries: ${error.message}`);
    }
  }

  // ==================== HEALTH CHECK ====================

  /**
   * Health check for port cache
   */
  async healthCheck(): Promise<any> {
    const comingFrom = "RedisPortCache [healthCheck]";

    try {
      // Test Redis connection
      await this.client.ping();

      // Get cache stats
      const stats = await this.getCacheStats();

      return {
        status: "healthy",
        redis: {
          connected: true,
          cachePrefix: this.CACHE_PREFIX,
        },
        cache: {
          totalEntries: stats.totalPortEntries || 0,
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

  // ==================== Redis-level cache invalidation ====================

  /**
   * Invalidate specific slot cache in Redis
   * @param slotId - Slot ID to invalidate
   */
  async invalidateSlotCache(slotId: string): Promise<void> {
    const comingFrom = "RedisPortCache [invalidateSlotCache]";

    try {
      const cacheKey = this.getSlotCacheKey(slotId);
      const metaKey = this.getSlotMetaKey(slotId);

      const deletedCount = await this.client.del(cacheKey, metaKey);

      Logger.info(`${comingFrom} - Deleted ${deletedCount} cache keys for slot ${slotId}`);
    } catch (error: any) {
      Logger.error(`${comingFrom} - Error invalidating slot cache: ${error.message}`);
      throw error;
    }
  }

  /**
   * Helper: Get slot cache key
   */
  private getSlotCacheKey(slotId: string): string {
    return `${this.CACHE_PREFIX}:slot:${slotId}:data`;
  }

  /**
   * Helper: Get slot metadata key
   */
  private getSlotMetaKey(slotId: string): string {
    return `${this.CACHE_PREFIX}:slot:${slotId}:meta`;
  }
}
