import { Logger } from "@gmnsrv/common";
import { RedisClient } from "@shared/cache/redisClient";
import { ChassisDetails } from "@chassis/models/iChassis";
import { CryptoUtils } from "@shared/utils/cryptoUtils";
import { PortWorkflowData } from "@portWorkflow/models/iPortWorkflow";

/**
 * api/shared/cache/redisResourceCache.ts
 * Redis cache implementation for PortWorkflow/ExtractPorts
 *
 * NOTE: This is a legacy cache class maintained for backward compatibility
 * with extractPorts and portWorkflow features.
 *
 * For new implementations, use dedicated cache classes:
 * - RedisChassisCache (api/shared/cache/redisChassisCache.ts)
 * - RedisFlowCache (api/shared/cache/redisFlowCache.ts)
 * - RedisPortCache (api/shared/cache/redisPortCache.ts)
 * - RedisSlotCache (api/shared/cache/redisSlotCache.ts)
 *
 * This class provides:
 * 1. Port workflow data caching
 * 2. Site inventory tracking
 * 3. Data versioning with MD5 hashing
 * 4. Legacy methods for chassis, slot, and single port caching
 */

export class RedisResourceCache {
  private redis = RedisClient.getInstance();
  private readonly TTL = 24 * 60 * 60; // 24 hours in seconds
  private readonly VERSION_TTL = 7 * 24 * 60 * 60; // 7 days for version tracking

  // ==================== PORT WORKFLOW CACHE KEYS ====================

  /**
   * Get cache key for port workflow data
   * Pattern: ports:{siteCode}:{path}:{direction}
   */
  private getPortDataKey(
    siteCode: string,
    path: "A" | "B",
    direction: "primaryIngress" | "primaryEgress" | "secondaryIngress" | "secondaryEgress",
  ): string {
    return `ports:${siteCode}:${path}:${direction}`;
  }

  /**
   * Get metadata key for port workflow data
   * Pattern: ports:meta:{siteCode}:{path}:{direction}
   */
  private getPortMetadataKey(
    siteCode: string,
    path: "A" | "B",
    direction: "primaryIngress" | "primaryEgress" | "secondaryIngress" | "secondaryEgress",
  ): string {
    return `ports:meta:${siteCode}:${path}:${direction}`;
  }

  /**
   * Get site inventory tracking key
   * Pattern: site:inventory:{siteCode}
   */
  private getSiteInventoryKey(siteCode: string): string {
    return `site:inventory:${siteCode}`;
  }

  /**
   * Get last sync tracking key
   * Pattern: site:lastsync:{siteCode}
   */
  private getLastSyncKey(siteCode: string): string {
    return `site:lastsync:${siteCode}`;
  }

  /**
   * Get site version key for change detection
   * Pattern: site:version:{siteCode}
   */
  private getSiteVersionKey(siteCode: string): string {
    return `site:version:${siteCode}`;
  }

  // ==================== LEGACY CACHE KEYS ====================

  /**
   * Legacy: Chassis cache key
   * Pattern: chassis:{chassisId}
   */
  private getChassisKey(chassisId: string): string {
    return `chassis:${chassisId}`;
  }

  /**
   * Legacy: Chassis metadata key
   * Pattern: chassis:meta:{chassisId}
   */
  private getChassisMetaKey(chassisId: string): string {
    return `chassis:meta:${chassisId}`;
  }

  /**
   * Legacy: Slot cache key
   * Pattern: slot:{slotId}
   */
  private getSlotKey(slotId: string): string {
    return `slot:${slotId}`;
  }

  /**
   * Legacy: Single port cache key
   * Pattern: port:single:{portId}
   */
  private getSinglePortKey(portId: string): string {
    return `port:single:${portId}`;
  }

  /**
   * Legacy: Single port metadata key
   * Pattern: port:single:meta:{portId}
   */
  private getSinglePortMetaKey(portId: string): string {
    return `port:single:meta:${portId}`;
  }

  // ==================== PORT WORKFLOW CACHING ====================

  /**
   * Cache port workflow data with metadata and versioning
   * Used by extractPorts/portWorkflow feature
   */
  async cachePortData(
    siteCode: string,
    path: "A" | "B",
    direction: "primaryIngress" | "primaryEgress" | "secondaryIngress" | "secondaryEgress",
    data: PortWorkflowData,
  ): Promise<void> {
    const comingFrom = "RedisResourceCache [cachePortData]";

    try {
      const dataKey = this.getPortDataKey(siteCode, path, direction);
      const metaKey = this.getPortMetadataKey(siteCode, path, direction);
      const versionKey = this.getSiteVersionKey(siteCode);

      const metadata = {
        siteCode,
        path,
        direction,
        cachedAt: new Date().toISOString(),
        totalPorts: data.totalPorts,
        chassisProcessed: data.chassisProcessed,
        slotsProcessed: data.slotsProcessed,
        processingStats: data.processingStats,
        dataVersion: this.generateDataVersion(data),
      };

      // Cache main data
      await this.redis.setex(dataKey, this.TTL, JSON.stringify(data));

      // Cache metadata
      await this.redis.setex(metaKey, this.TTL, JSON.stringify(metadata));

      // Update site version for change tracking
      await this.redis.setex(versionKey, this.VERSION_TTL, metadata.dataVersion);

      // Update site inventory tracking
      await this.updateSiteInventory(siteCode, path, direction, data.totalPorts);

      // Update last sync time
      await this.redis.set(this.getLastSyncKey(siteCode), new Date().toISOString());

      Logger.info(`${comingFrom} - Cached ${data.totalPorts} ports for ${siteCode}:${path}:${direction}`);
    } catch (error: any) {
      Logger.error(`${comingFrom} - Error caching port data: ${error.message}`);
      throw error;
    }
  }

  /**
   * Retrieve cached port workflow data
   * Used by extractPorts/portWorkflow feature
   */
  async getCachedPortData(
    siteCode: string,
    path: "A" | "B",
    direction: "primaryIngress" | "primaryEgress" | "secondaryIngress" | "secondaryEgress",
  ): Promise<{ data: PortWorkflowData; metadata: any } | null> {
    const comingFrom = "RedisResourceCache [getCachedPortData]";

    try {
      const dataKey = this.getPortDataKey(siteCode, path, direction);
      const metaKey = this.getPortMetadataKey(siteCode, path, direction);

      const [dataResult, metaResult] = await Promise.all([this.redis.get(dataKey), this.redis.get(metaKey)]);

      if (!dataResult || !metaResult) {
        Logger.info(`${comingFrom} - No cached data found for ${siteCode}:${path}:${direction}`);
        return null;
      }

      const data = JSON.parse(dataResult) as PortWorkflowData;
      const metadata = JSON.parse(metaResult);

      Logger.info(
        `${comingFrom} - Retrieved cached data: ${data.totalPorts} ports for ${siteCode}:${path}:${direction}`,
      );

      return { data, metadata };
    } catch (error: any) {
      Logger.error(`${comingFrom} - Error retrieving cached data: ${error.message}`);
      return null;
    }
  }

  // ==================== DATA VERSIONING ====================

  /**
   * Generate data version hash for change detection
   * Uses MD5 hash of port signatures
   */
  private generateDataVersion(data: PortWorkflowData): string {
    const portSignature = data.ports
      .map((port) => `${port.chassisId}:${port.slotId}:${port.portId}:${port.signalType}`)
      .sort()
      .join("|");

    return CryptoUtils.generateMD5Hash(portSignature);
  }

  /**
   * Check if port data has changed since last cache
   */
  async hasDataChanged(siteCode: string, newData: PortWorkflowData): Promise<boolean> {
    const versionKey = this.getSiteVersionKey(siteCode);
    const currentVersion = await this.redis.get(versionKey);
    const newVersion = this.generateDataVersion(newData);

    return currentVersion !== newVersion;
  }

  // ==================== DATA FRESHNESS ====================

  /**
   * Check if cached data is still fresh
   */
  async checkDataFreshness(
    siteCode: string,
    path: "A" | "B",
    direction: "primaryIngress" | "primaryEgress" | "secondaryIngress" | "secondaryEgress",
    maxAgeHours: number = 24,
  ): Promise<{ isFresh: boolean; age: number; metadata: any }> {
    const comingFrom = "RedisResourceCache [checkDataFreshness]";

    try {
      const metaKey = this.getPortMetadataKey(siteCode, path, direction);
      const metaResult = await this.redis.get(metaKey);

      if (!metaResult) {
        return { isFresh: false, age: Infinity, metadata: null };
      }

      const metadata = JSON.parse(metaResult);
      const cachedAt = new Date(metadata.cachedAt);
      const ageMs = Date.now() - cachedAt.getTime();
      const ageHours = ageMs / (1000 * 60 * 60);

      const isFresh = ageHours <= maxAgeHours;

      Logger.info(`${comingFrom} - Data age: ${ageHours.toFixed(1)}h, Fresh: ${isFresh}`);

      return { isFresh, age: ageHours, metadata };
    } catch (error: any) {
      Logger.error(`${comingFrom} - Error checking freshness: ${error.message}`);
      return { isFresh: false, age: Infinity, metadata: null };
    }
  }

  // ==================== SITE INVENTORY TRACKING ====================

  /**
   * Update site inventory with port counts
   */
  private async updateSiteInventory(
    siteCode: string,
    path: "A" | "B",
    direction: "primaryIngress" | "primaryEgress" | "secondaryIngress" | "secondaryEgress",
    portCount: number,
  ): Promise<void> {
    const inventoryKey = this.getSiteInventoryKey(siteCode);
    const field = `${path}:${direction}`;

    await this.redis.hset(
      inventoryKey,
      field,
      JSON.stringify({
        portCount,
        lastUpdated: new Date().toISOString(),
      }),
    );

    await this.redis.expire(inventoryKey, this.VERSION_TTL);
  }

  /**
   * Get site inventory summary
   */
  async getSiteInventorySummary(siteCode: string): Promise<any> {
    const inventoryKey = this.getSiteInventoryKey(siteCode);
    const inventory = await this.redis.hgetall(inventoryKey);

    const summary: any = {
      siteCode,
      paths: {},
      totalPorts: 0,
      lastUpdated: null,
    };

    for (const [key, value] of Object.entries(inventory)) {
      const [path, direction] = key.split(":");
      const data = JSON.parse(value);

      if (!summary.paths[path]) {
        summary.paths[path] = {};
      }

      summary.paths[path][direction] = {
        portCount: data.portCount,
        lastUpdated: data.lastUpdated,
      };

      summary.totalPorts += data.portCount;

      if (!summary.lastUpdated || new Date(data.lastUpdated) > new Date(summary.lastUpdated)) {
        summary.lastUpdated = data.lastUpdated;
      }
    }

    return summary;
  }

  // ==================== LEGACY METHODS ====================
  // These methods are maintained for backward compatibility
  // New code should use dedicated cache classes instead

  /**
   * @deprecated Use RedisChassisCache instead
   * Legacy method for chassis caching
   */
  async cacheChassisData(chassisId: string, data: ChassisDetails[]): Promise<void> {
    const comingFrom = "RedisResourceCache [cacheChassisData - LEGACY]";

    try {
      const dataKey = this.getChassisKey(chassisId);
      const metaKey = this.getChassisMetaKey(chassisId);

      const metadata = {
        chassisId,
        cachedAt: new Date().toISOString(),
        dataCount: data.length,
      };

      // Cache with TTL
      await this.redis.setex(dataKey, this.TTL, JSON.stringify(data));
      await this.redis.setex(metaKey, this.TTL, JSON.stringify(metadata));

      Logger.info(`${comingFrom} - Cached chassis data for ${chassisId}`);
    } catch (error: any) {
      Logger.error(`${comingFrom} - Error caching chassis data: ${error.message}`);
      throw error;
    }
  }

  /**
   * @deprecated Use RedisChassisCache instead
   * Legacy method for retrieving cached chassis
   */
  async getCachedChassisData(chassisId: string): Promise<{ data: ChassisDetails[]; metadata: any } | null> {
    const comingFrom = "RedisResourceCache [getCachedChassisData - LEGACY]";

    try {
      const dataKey = this.getChassisKey(chassisId);
      const metaKey = this.getChassisMetaKey(chassisId);

      const [dataResult, metaResult] = await Promise.all([this.redis.get(dataKey), this.redis.get(metaKey)]);

      if (!dataResult || !metaResult) {
        Logger.info(`${comingFrom} - No cached data found for chassis ${chassisId}`);
        return null;
      }

      const data = JSON.parse(dataResult);
      const metadata = JSON.parse(metaResult);

      Logger.info(`${comingFrom} - Retrieved cached chassis data for ${chassisId}`);
      return { data, metadata };
    } catch (error: any) {
      Logger.error(`${comingFrom} - Error retrieving cached chassis data: ${error.message}`);
      return null;
    }
  }

  /**
   * @deprecated Use RedisSlotCache instead
   * Legacy method for slot caching
   */
  async cacheSlotData(slotId: string, data: any[]): Promise<void> {
    const comingFrom = "RedisResourceCache [cacheSlotData - LEGACY]";

    try {
      const dataKey = this.getSlotKey(slotId);
      const metaKey = `slot:meta:${slotId}`;

      const metadata = {
        slotId,
        cachedAt: new Date().toISOString(),
        dataCount: data.length,
      };

      await this.redis.setex(dataKey, this.TTL, JSON.stringify(data));
      await this.redis.setex(metaKey, this.TTL, JSON.stringify(metadata));

      Logger.info(`${comingFrom} - Cached slot data for ${slotId}`);
    } catch (error: any) {
      Logger.error(`${comingFrom} - Error caching slot data: ${error.message}`);
      throw error;
    }
  }

  /**
   * @deprecated Use RedisSlotCache instead
   * Legacy method for retrieving cached slot
   */
  async getCachedSlotData(slotId: string): Promise<{ data: any[]; metadata: any } | null> {
    const comingFrom = "RedisResourceCache [getCachedSlotData - LEGACY]";

    try {
      const dataKey = this.getSlotKey(slotId);
      const metaKey = `slot:meta:${slotId}`;

      const [dataResult, metaResult] = await Promise.all([this.redis.get(dataKey), this.redis.get(metaKey)]);

      if (!dataResult || !metaResult) {
        Logger.info(`${comingFrom} - No cached data found for slot ${slotId}`);
        return null;
      }

      const data = JSON.parse(dataResult);
      const metadata = JSON.parse(metaResult);

      Logger.info(`${comingFrom} - Retrieved cached slot data for ${slotId}`);
      return { data, metadata };
    } catch (error: any) {
      Logger.error(`${comingFrom} - Error retrieving cached slot data: ${error.message}`);
      return null;
    }
  }

  /**
   * @deprecated Use RedisPortCache instead
   * Legacy method for single port caching
   */
  async cacheSinglePortData(portId: string, data: any[]): Promise<void> {
    const comingFrom = "RedisResourceCache [cacheSinglePortData - LEGACY]";

    try {
      const dataKey = this.getSinglePortKey(portId);
      const metaKey = this.getSinglePortMetaKey(portId);

      const metadata = {
        portId,
        cachedAt: new Date().toISOString(),
        dataCount: data.length,
      };

      await this.redis.setex(dataKey, this.TTL, JSON.stringify(data));
      await this.redis.setex(metaKey, this.TTL, JSON.stringify(metadata));

      Logger.info(`${comingFrom} - Cached port data for ${portId}`);
    } catch (error: any) {
      Logger.error(`${comingFrom} - Error caching port data: ${error.message}`);
      throw error;
    }
  }

  /**
   * @deprecated Use RedisPortCache instead
   * Legacy method for retrieving cached single port
   */
  async getCachedSinglePortData(portId: string): Promise<{ data: any[]; metadata: any } | null> {
    const comingFrom = "RedisResourceCache [getCachedSinglePortData - LEGACY]";

    try {
      const dataKey = this.getSinglePortKey(portId);
      const metaKey = this.getSinglePortMetaKey(portId);

      const [dataResult, metaResult] = await Promise.all([this.redis.get(dataKey), this.redis.get(metaKey)]);

      if (!dataResult || !metaResult) {
        Logger.info(`${comingFrom} - No cached data found for port ${portId}`);
        return null;
      }

      const data = JSON.parse(dataResult);
      const metadata = JSON.parse(metaResult);

      Logger.info(`${comingFrom} - Retrieved cached port data for ${portId}`);
      return { data, metadata };
    } catch (error: any) {
      Logger.error(`${comingFrom} - Error retrieving cached port data: ${error.message}`);
      return null;
    }
  }

  // ==================== CACHE INVALIDATION ====================

  /**
   * Invalidate all cache for a specific site
   */
  async invalidateSiteCache(siteCode: string): Promise<void> {
    const comingFrom = "RedisResourceCache [invalidateSiteCache]";

    try {
      const patterns = [
        `*${siteCode}*`,
        `ports:${siteCode}:*`,
        `ports:meta:${siteCode}:*`,
        `site:inventory:${siteCode}`,
        `site:lastsync:${siteCode}`,
        `site:version:${siteCode}`,
      ];

      for (const pattern of patterns) {
        const keys = await this.redis.keys(pattern);
        if (keys.length > 0) {
          await this.redis.del(...keys);
          Logger.info(`${comingFrom} - Invalidated ${keys.length} keys matching pattern ${pattern}`);
        }
      }
    } catch (error: any) {
      Logger.error(`${comingFrom} - Error invalidating cache: ${error.message}`);
    }
  }

  /**
   * Invalidate specific port workflow cache
   */
  async invalidateSpecificCache(
    siteCode: string,
    path: "A" | "B",
    direction: "primaryIngress" | "primaryEgress" | "secondaryIngress" | "secondaryEgress",
  ): Promise<void> {
    const dataKey = this.getPortDataKey(siteCode, path, direction);
    const metaKey = this.getPortMetadataKey(siteCode, path, direction);

    await Promise.all([this.redis.del(dataKey), this.redis.del(metaKey)]);
  }

  /**
   * @deprecated Use RedisSlotCache.invalidateSlotCache instead
   * Legacy method for slot cache invalidation
   */
  async invalidateSlotCache(slotId: string): Promise<void> {
    const comingFrom = "RedisResourceCache [invalidateSlotCache - LEGACY]";

    try {
      const cacheKey = this.getSlotKey(slotId);
      const metaKey = `slot:meta:${slotId}`;

      const deletedCount = await this.redis.del(cacheKey, metaKey);

      Logger.info(`${comingFrom} - Deleted ${deletedCount} cache keys for slot ${slotId}`);
    } catch (error: any) {
      Logger.error(`${comingFrom} - Error invalidating slot cache: ${error.message}`);
      throw error;
    }
  }

  // ==================== CACHE STATISTICS ====================

  /**
   * Get comprehensive cache statistics
   */
  async getCacheStats(): Promise<any> {
    const info = await this.redis.info("memory");
    const dbSize = await this.redis.dbsize();

    // Get all cache keys
    const portKeys = await this.redis.keys("ports:*");
    const metaKeys = await this.redis.keys("ports:meta:*");
    const chassisKeys = await this.redis.keys("chassis:*");
    const slotKeys = await this.redis.keys("slot:*");
    const singlePortKeys = await this.redis.keys("port:single:*");
    const siteKeys = await this.redis.keys("site:*");

    return {
      totalKeys: dbSize,
      portDataKeys: portKeys.length,
      portMetaKeys: metaKeys.length,
      chassisKeys: chassisKeys.length,
      slotKeys: slotKeys.length,
      singlePortKeys: singlePortKeys.length,
      siteKeys: siteKeys.length,
      memoryInfo: this.parseRedisInfo(info),
      timestamp: new Date().toISOString(),
    };
  }

  /**
   * Parse Redis INFO command output
   */
  private parseRedisInfo(info: string): any {
    const lines = info.split("\r\n");
    const result: any = {};

    lines.forEach((line) => {
      if (line.includes(":")) {
        const [key, value] = line.split(":");
        result[key] = value;
      }
    });

    return result;
  }

  // ==================== CLEANUP OPERATIONS ====================

  /**
   * Clean up expired cache keys
   */
  async cleanupOldPortKeys(): Promise<void> {
    const comingFrom = "RedisResourceCache [cleanupOldPortKeys]";

    try {
      const patterns = ["ports:*", "chassis:*", "slot:*", "port:single:*", "site:*"];
      const expiredKeys: string[] = [];

      for (const pattern of patterns) {
        const keys = await this.redis.keys(pattern);
        for (const key of keys) {
          const ttl = await this.redis.ttl(key);
          // TTL = -1 means no expiration, TTL = -2 means key doesn't exist
          if (ttl === -1 || ttl === -2) {
            expiredKeys.push(key);
          }
        }
      }

      if (expiredKeys.length > 0) {
        await this.redis.del(...expiredKeys);
        Logger.info(`${comingFrom} - Cleaned up ${expiredKeys.length} expired keys`);
      }
    } catch (error: any) {
      Logger.error(`${comingFrom} - Error cleaning up old keys: ${error.message}`);
    }
  }
}
