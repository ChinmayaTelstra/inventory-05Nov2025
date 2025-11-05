import { Service } from "typedi";
import { Logger } from "@gmnsrv/common";
import { RedisClient } from "@shared/cache/redisClient";
import { CatalogReferenceItem, StateResourceItem, SiteTypeResourceItem } from "@catalog/models/iCatalog";

/**
 * api/shared/cache/redisCatalogCache.ts
 * Uses singleton RedisClient for connection management
 * TTL management and pattern-based invalidation
 * Redis cache implementation pattern specifically for catalog
 * Pattern: catalog:{type}:{value?}
 */

@Service()
export class RedisCatalogCache {
  private redis = RedisClient.getInstance();
  private readonly CATALOG_TTL = 7 * 24 * 60 * 60; // 7 days for static catalog data
  private readonly CATALOG_PREFIX = "catalog";

  // ==================== CACHE KEY STRATEGIES ====================

  /**
   * Get cache key for catalog reference data
   * @param type Reference type (e.g., 'NODE_STATUS', 'GMN_COUNTRY')
   * @param value Optional value parameter for compound keys
   */
  private getCatalogKey(type: string, value?: string): string {
    return value ? `${this.CATALOG_PREFIX}:ref:${type}:${value}` : `${this.CATALOG_PREFIX}:ref:${type}`;
  }

  /**
   * Get metadata key for catalog reference data
   */
  private getCatalogMetaKey(type: string, value?: string): string {
    return value ? `${this.CATALOG_PREFIX}:meta:ref:${type}:${value}` : `${this.CATALOG_PREFIX}:meta:ref:${type}`;
  }

  /**
   * Get cache key for catalog resource data
   * @param resourceType Resource type (e.g., 'resourceStateSpecification')
   * @param parameter Optional parameter for compound keys (e.g., state)
   */
  private getCatalogResourceKey(resourceType: string, parameter?: string): string {
    return parameter
      ? `${this.CATALOG_PREFIX}:resource:${resourceType}:${parameter}`
      : `${this.CATALOG_PREFIX}:resource:${resourceType}`;
  }

  /**
   * Get metadata key for catalog resource data
   * @param resourceType Resource type
   * @param parameter Optional parameter for compound keys
   */
  private getCatalogResourceMetaKey(resourceType: string, parameter?: string): string {
    return parameter
      ? `${this.CATALOG_PREFIX}:meta:resource:${resourceType}:${parameter}`
      : `${this.CATALOG_PREFIX}:meta:resource:${resourceType}`;
  }

  // ==================== REFERENCE DATA CACHING ====================

  /**
   * Cache catalog reference data (NODE_STATUS, GMN_COUNTRY, CARD_STATUS, etc.)
   * @param type Reference type
   * @param data Array of catalog reference items
   * @param value Optional value parameter for compound keys
   */
  async cacheCatalogReferenceData(type: string, data: CatalogReferenceItem[], value?: string): Promise<void> {
    const comingFrom = "RedisCatalogCache [cacheCatalogReferenceData]";

    try {
      const dataKey = this.getCatalogKey(type, value);
      const metaKey = this.getCatalogMetaKey(type, value);

      const metadata = {
        type,
        value: value || null,
        cachedAt: new Date().toISOString(),
        expiresAt: new Date(Date.now() + this.CATALOG_TTL * 1000).toISOString(),
        itemCount: data.length,
        ttl: this.CATALOG_TTL,
        cacheVersion: "1.0",
      };

      // Store data and metadata
      await Promise.all([
        this.redis.setex(dataKey, this.CATALOG_TTL, JSON.stringify(data)),
        this.redis.setex(metaKey, this.CATALOG_TTL, JSON.stringify(metadata)),
      ]);

      Logger.info(
        `${comingFrom} - Cached ${data.length} items for catalog type: ${type}${value ? `, value: ${value}` : ""}`,
      );
    } catch (error: any) {
      Logger.error(`${comingFrom} - Error caching catalog data: ${error.message}`);
      throw error;
    }
  }

  /**
   * Get cached catalog reference data
   * @param type Reference type
   * @param value Optional value parameter
   * @returns Cached data with metadata or null if not found
   */
  async getCachedCatalogReferenceData(
    type: string,
    value?: string,
  ): Promise<{ data: CatalogReferenceItem[]; metadata: any } | null> {
    const comingFrom = "RedisCatalogCache [getCachedCatalogReferenceData]";

    try {
      const dataKey = this.getCatalogKey(type, value);
      const metaKey = this.getCatalogMetaKey(type, value);

      const [dataResult, metaResult] = await Promise.all([this.redis.get(dataKey), this.redis.get(metaKey)]);

      if (!dataResult || !metaResult) {
        Logger.debug(`${comingFrom} - Cache miss for catalog type: ${type}${value ? `, value: ${value}` : ""}`);
        return null;
      }

      const data = JSON.parse(dataResult) as CatalogReferenceItem[];
      const metadata = JSON.parse(metaResult);

      Logger.info(`${comingFrom} - Cache hit: Retrieved ${data.length} items for type: ${type}`);
      return { data, metadata };
    } catch (error: any) {
      Logger.error(`${comingFrom} - Error retrieving cached catalog data: ${error.message}`);
      return null;
    }
  }

  // ==================== RESOURCE DATA CACHING ====================

  /**
   * Cache catalog resource data (states, site types, region subnet specs)
   * @param resourceType Resource type
   * @param data Array of resource items
   * @param parameter Optional parameter for compound keys
   */
  async cacheCatalogResourceData(
    resourceType: string,
    data: StateResourceItem[] | SiteTypeResourceItem[] | any[],
    parameter?: string,
  ): Promise<void> {
    const comingFrom = "RedisCatalogCache [cacheCatalogResourceData]";

    try {
      const dataKey = this.getCatalogResourceKey(resourceType, parameter);
      const metaKey = this.getCatalogResourceMetaKey(resourceType, parameter);

      const metadata = {
        resourceType,
        parameter: parameter || null,
        cachedAt: new Date().toISOString(),
        expiresAt: new Date(Date.now() + this.CATALOG_TTL * 1000).toISOString(),
        itemCount: data.length,
        ttl: this.CATALOG_TTL,
        cacheVersion: "1.0",
      };

      await Promise.all([
        this.redis.setex(dataKey, this.CATALOG_TTL, JSON.stringify(data)),
        this.redis.setex(metaKey, this.CATALOG_TTL, JSON.stringify(metadata)),
      ]);

      Logger.info(
        `${comingFrom} - Cached ${data.length} items for catalog resource: ${resourceType}${
          parameter ? `, parameter: ${parameter}` : ""
        }`,
      );
    } catch (error: any) {
      Logger.error(`${comingFrom} - Error caching catalog resource data: ${error.message}`);
      throw error;
    }
  }

  /**
   * Get cached catalog resource data
   * @param resourceType Resource type
   * @param parameter Optional parameter for compound keys
   * @returns Cached data with metadata or null if not found
   */
  async getCachedCatalogResourceData(
    resourceType: string,
    parameter?: string,
  ): Promise<{ data: any[]; metadata: any } | null> {
    const comingFrom = "RedisCatalogCache [getCachedCatalogResourceData]";

    try {
      const dataKey = this.getCatalogResourceKey(resourceType, parameter);
      const metaKey = this.getCatalogResourceMetaKey(resourceType, parameter);

      const [dataResult, metaResult] = await Promise.all([this.redis.get(dataKey), this.redis.get(metaKey)]);

      if (!dataResult || !metaResult) {
        Logger.debug(
          `${comingFrom} - Cache miss for catalog resource: ${resourceType}${
            parameter ? `, parameter: ${parameter}` : ""
          }`,
        );
        return null;
      }

      const data = JSON.parse(dataResult);
      const metadata = JSON.parse(metaResult);

      Logger.info(`${comingFrom} - Cache hit: Retrieved ${data.length} items for resource: ${resourceType}`);
      return { data, metadata };
    } catch (error: any) {
      Logger.error(`${comingFrom} - Error retrieving cached catalog resource data: ${error.message}`);
      return null;
    }
  }

  // ==================== FRESHNESS CHECKING ====================

  /**
   * Check catalog data freshness
   * @param type Reference type
   * @param value Optional value parameter
   * @param maxAgeHours Maximum age in hours (default 168 = 7 days)
   * @returns Freshness status, age, and metadata
   */
  async checkCatalogDataFreshness(
    type: string,
    value?: string,
    maxAgeHours: number = 168, // 7 days default
  ): Promise<{ isFresh: boolean; age: number; metadata: any }> {
    const comingFrom = "RedisCatalogCache [checkCatalogDataFreshness]";

    try {
      const metaKey = this.getCatalogMetaKey(type, value);
      const metaResult = await this.redis.get(metaKey);

      if (!metaResult) {
        return { isFresh: false, age: Infinity, metadata: null };
      }

      const metadata = JSON.parse(metaResult);
      const cachedAt = new Date(metadata.cachedAt);
      const ageMs = Date.now() - cachedAt.getTime();
      const ageHours = ageMs / (1000 * 60 * 60);

      const isFresh = ageHours <= maxAgeHours;

      Logger.debug(`${comingFrom} - Catalog data for ${type}: Age ${ageHours.toFixed(1)}h, Fresh: ${isFresh}`);
      return { isFresh, age: ageHours, metadata };
    } catch (error: any) {
      Logger.error(`${comingFrom} - Error checking catalog freshness: ${error.message}`);
      return { isFresh: false, age: Infinity, metadata: null };
    }
  }

  /**
   * Check catalog resource data freshness
   * @param resourceType Resource type
   * @param parameter Optional parameter for compound keys
   * @param maxAgeHours Maximum age in hours
   * @returns Freshness status, age, and metadata
   */
  async checkResourceDataFreshness(
    resourceType: string,
    parameter?: string,
    maxAgeHours: number = 168,
  ): Promise<{ isFresh: boolean; age: number; metadata: any }> {
    const comingFrom = "RedisCatalogCache [checkResourceDataFreshness]";

    try {
      const metaKey = this.getCatalogResourceMetaKey(resourceType, parameter);
      const metaResult = await this.redis.get(metaKey);

      if (!metaResult) {
        return { isFresh: false, age: Infinity, metadata: null };
      }

      const metadata = JSON.parse(metaResult);
      const cachedAt = new Date(metadata.cachedAt);
      const ageMs = Date.now() - cachedAt.getTime();
      const ageHours = ageMs / (1000 * 60 * 60);

      const isFresh = ageHours <= maxAgeHours;

      Logger.debug(`${comingFrom} - Resource data for ${resourceType}: Age ${ageHours.toFixed(1)}h, Fresh: ${isFresh}`);
      return { isFresh, age: ageHours, metadata };
    } catch (error: any) {
      Logger.error(`${comingFrom} - Error checking resource freshness: ${error.message}`);
      return { isFresh: false, age: Infinity, metadata: null };
    }
  }

  // ==================== CACHE INVALIDATION ====================

  /**
   * Invalidate all catalog cache entries
   */
  async invalidateAllCatalogCache(): Promise<void> {
    const comingFrom = "RedisCatalogCache [invalidateAllCatalogCache]";

    try {
      const keys = await this.redis.keys(`${this.CATALOG_PREFIX}:*`);

      if (keys.length > 0) {
        await this.redis.del(...keys);
        Logger.info(`${comingFrom} - Invalidated ${keys.length} catalog cache entries`);
      } else {
        Logger.info(`${comingFrom} - No catalog cache entries to invalidate`);
      }
    } catch (error: any) {
      Logger.error(`${comingFrom} - Error invalidating catalog cache: ${error.message}`);
      throw error;
    }
  }

  /**
   * Invalidate specific catalog cache entry
   * @param type Reference type
   * @param value Optional value parameter
   */
  async invalidateSpecificCatalogCache(type: string, value?: string): Promise<void> {
    const comingFrom = "RedisCatalogCache [invalidateSpecificCatalogCache]";

    try {
      const dataKey = this.getCatalogKey(type, value);
      const metaKey = this.getCatalogMetaKey(type, value);

      const result = await this.redis.del(dataKey, metaKey);

      Logger.info(`${comingFrom} - Invalidated ${result} keys for type: ${type}${value ? `, value: ${value}` : ""}`);
    } catch (error: any) {
      Logger.error(`${comingFrom} - Error invalidating specific catalog cache: ${error.message}`);
      throw error;
    }
  }

  /**
   * Invalidate catalog resource cache
   * @param resourceType Resource type to invalidate
   */
  async invalidateCatalogResourceCache(resourceType: string): Promise<void> {
    const comingFrom = "RedisCatalogCache [invalidateCatalogResourceCache]";

    try {
      const dataKey = this.getCatalogResourceKey(resourceType);
      const metaKey = this.getCatalogResourceMetaKey(resourceType);

      const result = await this.redis.del(dataKey, metaKey);

      Logger.info(`${comingFrom} - Invalidated ${result} keys for resource: ${resourceType}`);
    } catch (error: any) {
      Logger.error(`${comingFrom} - Error invalidating resource cache: ${error.message}`);
      throw error;
    }
  }

  /**
   * Invalidate cache by pattern
   * @param pattern Pattern to match keys (e.g., 'GMN_*' for all GMN types)
   */
  async invalidateCacheByPattern(pattern: string): Promise<void> {
    const comingFrom = "RedisCatalogCache [invalidateCacheByPattern]";

    try {
      const keys = await this.redis.keys(`${this.CATALOG_PREFIX}:*${pattern}*`);

      if (keys.length > 0) {
        await this.redis.del(...keys);
        Logger.info(`${comingFrom} - Invalidated ${keys.length} cache entries matching pattern: ${pattern}`);
      }
    } catch (error: any) {
      Logger.error(`${comingFrom} - Error invalidating cache by pattern: ${error.message}`);
      throw error;
    }
  }

  // ==================== CACHE STATISTICS ====================

  /**
   * Get catalog cache statistics
   * @returns Detailed cache statistics
   */
  async getCatalogCacheStats(): Promise<any> {
    const comingFrom = "RedisCatalogCache [getCatalogCacheStats]";

    try {
      const allKeys = await this.redis.keys(`${this.CATALOG_PREFIX}:*`);

      // Categorize keys
      const refKeys = allKeys.filter((key) => key.includes(":ref:"));
      const resourceKeys = allKeys.filter((key) => key.includes(":resource:"));
      const metaKeys = allKeys.filter((key) => key.includes(":meta:"));
      const dataKeys = allKeys.filter((key) => !key.includes(":meta:"));

      // Get detailed breakdown
      const typeBreakdown = await this.getTypeBreakdown(dataKeys);
      const memoryUsage = await this.getMemoryUsage(allKeys);

      return {
        summary: {
          totalKeys: allKeys.length,
          dataKeys: dataKeys.length,
          metaKeys: metaKeys.length,
          referenceKeys: refKeys.length / 2, // Divide by 2 to account for meta keys
          resourceKeys: resourceKeys.length / 2,
        },
        typeBreakdown,
        memoryUsage,
        timestamp: new Date().toISOString(),
      };
    } catch (error: any) {
      Logger.error(`${comingFrom} - Error getting catalog cache stats: ${error.message}`);
      return {
        error: error.message,
        timestamp: new Date().toISOString(),
      };
    }
  }

  /**
   * Get breakdown by catalog type
   * @private
   */
  private async getTypeBreakdown(dataKeys: string[]): Promise<any> {
    const breakdown: any = {};

    for (const key of dataKeys) {
      try {
        // Skip metadata keys
        if (key.includes(":meta:")) continue;

        // Extract type from key
        const keyParts = key.split(":");
        let type: string;

        if (key.includes(":ref:")) {
          type = keyParts[2]; // catalog:ref:TYPE or catalog:ref:TYPE:value
        } else if (key.includes(":resource:")) {
          type = keyParts[2]; // catalog:resource:TYPE
        } else {
          continue;
        }

        if (!breakdown[type]) {
          breakdown[type] = {
            count: 0,
            totalItems: 0,
            keys: [],
            avgItemCount: 0,
          };
        }

        breakdown[type].count += 1;
        breakdown[type].keys.push(key);

        // Get item count
        const data = await this.redis.get(key);
        if (data) {
          const parsedData = JSON.parse(data);
          const itemCount = Array.isArray(parsedData) ? parsedData.length : 1;
          breakdown[type].totalItems += itemCount;
        }
      } catch (error) {
        // Skip invalid keys
        continue;
      }
    }

    // Calculate averages
    Object.keys(breakdown).forEach((type) => {
      breakdown[type].avgItemCount =
        breakdown[type].count > 0 ? Math.round(breakdown[type].totalItems / breakdown[type].count) : 0;
      // Remove keys array for cleaner output
      delete breakdown[type].keys;
    });

    return breakdown;
  }

  /**
   * Get memory usage for catalog cache
   * @private
   */
  private async getMemoryUsage(keys: string[]): Promise<any> {
    let totalSize = 0;
    const sizeByType: any = {};

    for (const key of keys) {
      try {
        const value = await this.redis.get(key);
        if (value) {
          const size = Buffer.byteLength(value, "utf8");
          totalSize += size;

          // Categorize by type
          const category = key.includes(":meta:") ? "metadata" : "data";
          sizeByType[category] = (sizeByType[category] || 0) + size;
        }
      } catch (error) {
        continue;
      }
    }

    return {
      totalBytes: totalSize,
      totalKB: (totalSize / 1024).toFixed(2),
      totalMB: (totalSize / (1024 * 1024)).toFixed(2),
      breakdown: {
        data: {
          bytes: sizeByType.data || 0,
          kb: ((sizeByType.data || 0) / 1024).toFixed(2),
        },
        metadata: {
          bytes: sizeByType.metadata || 0,
          kb: ((sizeByType.metadata || 0) / 1024).toFixed(2),
        },
      },
    };
  }

  // ==================== BATCH OPERATIONS ====================

  /**
   * Warm up cache by preloading multiple catalog types
   * @param types Array of catalog types to preload
   */
  async warmupCache(types: string[]): Promise<void> {
    const comingFrom = "RedisCatalogCache [warmupCache]";

    Logger.info(`${comingFrom} - Starting cache warmup for ${types.length} catalog types`);

    // This method would be called during app initialization
    // The actual loading would be done by the service layer
    // This just logs the intention

    for (const type of types) {
      Logger.info(`${comingFrom} - Scheduled warmup for catalog type: ${type}`);
    }
  }

  /**
   * Get all cached catalog types
   * @returns List of all cached catalog types
   */
  async getCachedTypes(): Promise<string[]> {
    const comingFrom = "RedisCatalogCache [getCachedTypes]";

    try {
      const keys = await this.redis.keys(`${this.CATALOG_PREFIX}:ref:*`);
      const types = new Set<string>();

      keys.forEach((key) => {
        if (!key.includes(":meta:")) {
          const parts = key.split(":");
          if (parts[2]) {
            types.add(parts[2]);
          }
        }
      });

      const typeList = Array.from(types);
      Logger.info(`${comingFrom} - Found ${typeList.length} cached catalog types`);

      return typeList;
    } catch (error: any) {
      Logger.error(`${comingFrom} - Error getting cached types: ${error.message}`);
      return [];
    }
  }

  // ==================== HEALTH CHECK ====================

  /**
   * Health check for catalog cache
   * @returns Health status of the cache
   */
  async healthCheck(): Promise<any> {
    const comingFrom = "RedisCatalogCache [healthCheck]";

    try {
      // Test Redis connection
      const pingResult = await this.redis.ping();

      // Get basic stats
      const stats = await this.getCatalogCacheStats();

      return {
        status: "healthy",
        redis: {
          connected: pingResult === "PONG",
          ping: pingResult,
        },
        cache: {
          totalKeys: stats.summary?.totalKeys || 0,
          dataKeys: stats.summary?.dataKeys || 0,
          metaKeys: stats.summary?.metaKeys || 0,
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
