import { Service } from "typedi";
import { RedisClient } from "@shared/cache/redisClient";
import {
  ChassisSpecificationItem,
  CardSpecificationItem,
  OpticalInterfaceSpecificationItem,
  ChassisSpecByUseType,
} from "@equipment/models/iEquipment";
import { Logger } from "@gmnsrv/common";

/**
 * api/shared/cache/redisEquipmentCache.ts
 * Redis cache implementation pattern specifically for DNA Equipment data
 * Uses singleton RedisClient for connection management
 * TTL management and pattern-based invalidation
 * Redis Equipment Cache - Handles caching for equipment/chassis/card/optical interface data
 * Pattern: equipment:{id}
 */

@Service()
export class RedisEquipmentCache {
  private readonly comingFrom = "RedisEquipmentCache";
  private readonly DEFAULT_TTL = 7 * 24 * 60 * 60; // 7 days for static equipment data
  private readonly EQUIPMENT_PREFIX = "equipment:";
  private client: any; // Redis client instance

  constructor() {
    this.initializeClient();
  }

  /**
   * Initialize Redis client using singleton pattern
   */
  private initializeClient(): void {
    try {
      this.client = RedisClient.getInstance();
      Logger.info(`${this.comingFrom} - Redis client initialized successfully`);
    } catch (error: any) {
      Logger.error(`${this.comingFrom} - Failed to initialize Redis client:`, error);
      throw error;
    }
  }

  // ==================== NEW CACHE KEY STRATEGIES ====================

  /**
   * Get data from cache
   * @param key - Cache key (without prefix)
   * @returns Parsed data or null if not found
   */
  public async get<T = any>(key: string): Promise<T | null> {
    const methodName = "get";

    try {
      const fullKey = this.getFullKey(key);
      const data = await this.client.get(fullKey);

      if (!data) {
        Logger.debug(`${this.comingFrom} [${methodName}] - Cache MISS for key: ${fullKey}`);
        return null;
      }

      Logger.debug(`${this.comingFrom} [${methodName}] - Cache HIT for key: ${fullKey}`);
      return JSON.parse(data) as T;
    } catch (error: any) {
      Logger.error(`${this.comingFrom} [${methodName}] - Error getting cache for key ${key}:`, error);
      return null; // Graceful degradation - return null to allow API fallback
    }
  }

  /**
   * Set data in cache
   * @param key - Cache key (without prefix)
   * @param data - Data to cache
   * @param ttl - Time to live in seconds (optional)
   */
  public async set(key: string, data: any, ttl?: number): Promise<void> {
    const methodName = "set";

    try {
      const fullKey = this.getFullKey(key);
      const serializedData = JSON.stringify(data);
      const expiration = ttl || this.DEFAULT_TTL;

      await this.client.setex(fullKey, expiration, serializedData);
      Logger.debug(`${this.comingFrom} [${methodName}] - Cached data for key: ${fullKey} (TTL: ${expiration}s)`);
    } catch (error: any) {
      Logger.error(`${this.comingFrom} [${methodName}] - Error setting cache for key ${key}:`, error);
      // Don't throw - caching failures shouldn't break the application
    }
  }

  /**
   * Delete a specific cache entry
   * @param key - Cache key (without prefix)
   */
  public async delete(key: string): Promise<void> {
    const methodName = "delete";

    try {
      const fullKey = this.getFullKey(key);
      await this.client.del(fullKey);
      Logger.debug(`${this.comingFrom} [${methodName}] - Deleted cache for key: ${fullKey}`);
    } catch (error: any) {
      Logger.error(`${this.comingFrom} [${methodName}] - Error deleting cache for key ${key}:`, error);
    }
  }

  /**
   * Delete all cache entries matching a pattern
   * @param pattern - Pattern to match (without prefix)
   * Example: 'chassis:type:specs:id:*'
   */
  public async deletePattern(pattern: string): Promise<void> {
    const methodName = "deletePattern";

    try {
      const fullPattern = this.getFullKey(pattern);
      const keys = await this.client.keys(fullPattern);

      if (keys.length > 0) {
        await this.client.del(...keys);
        Logger.info(
          `${this.comingFrom} [${methodName}] - Deleted ${keys.length} cache entries matching pattern: ${fullPattern}`,
        );
      } else {
        Logger.debug(`${this.comingFrom} [${methodName}] - No cache entries found matching pattern: ${fullPattern}`);
      }
    } catch (error: any) {
      Logger.error(`${this.comingFrom} [${methodName}] - Error deleting cache pattern ${pattern}:`, error);
    }
  }

  /**
   * Clear all equipment-related cache
   */
  public async clearAll(): Promise<void> {
    const methodName = "clearAll";

    try {
      const pattern = `${this.EQUIPMENT_PREFIX}*`;
      const keys = await this.client.keys(pattern);

      if (keys.length > 0) {
        await this.client.del(...keys);
        Logger.info(`${this.comingFrom} [${methodName}] - Cleared all equipment cache: ${keys.length} entries deleted`);
      } else {
        Logger.info(`${this.comingFrom} [${methodName}] - No equipment cache entries to clear`);
      }
    } catch (error: any) {
      Logger.error(`${this.comingFrom} [${methodName}] - Error clearing all equipment cache:`, error);
    }
  }

  /**
   * Check if a key exists in cache
   * @param key - Cache key (without prefix)
   */
  public async exists(key: string): Promise<boolean> {
    const methodName = "exists";

    try {
      const fullKey = this.getFullKey(key);
      const result = await this.client.exists(fullKey);
      return result === 1;
    } catch (error: any) {
      Logger.error(`${this.comingFrom} [${methodName}] - Error checking cache existence for key ${key}:`, error);
      return false;
    }
  }

  /**
   * Get remaining TTL for a key
   * @param key - Cache key (without prefix)
   * @returns TTL in seconds, -1 if no expiration, -2 if key doesn't exist
   */
  public async getTTL(key: string): Promise<number> {
    const methodName = "getTTL";

    try {
      const fullKey = this.getFullKey(key);
      return await this.client.ttl(fullKey);
    } catch (error: any) {
      Logger.error(`${this.comingFrom} [${methodName}] - Error getting TTL for key ${key}:`, error);
      return -2;
    }
  }

  /**
   * Get cache statistics for monitoring
   */
  public async getStats(): Promise<{
    totalKeys: number;
    keysByPattern: { [pattern: string]: number };
  }> {
    const methodName = "getStats";

    try {
      const allPattern = `${this.EQUIPMENT_PREFIX}*`;
      const allKeys = await this.client.keys(allPattern);

      // Count keys by sub-patterns
      const patterns = {
        "chassis:type:specs:all": 0,
        "chassis:type:specs:id:*": 0,
        "chassis:type:specs:usetype:*": 0,
      };

      for (const pattern of Object.keys(patterns)) {
        const fullPattern = this.getFullKey(pattern);
        const keys = await this.client.keys(fullPattern);
        patterns[pattern] = keys.length;
      }

      Logger.debug(`${this.comingFrom} [${methodName}] - Cache stats retrieved`);

      return {
        totalKeys: allKeys.length,
        keysByPattern: patterns,
      };
    } catch (error: any) {
      Logger.error(`${this.comingFrom} [${methodName}] - Error getting cache stats:`, error);
      return {
        totalKeys: 0,
        keysByPattern: {},
      };
    }
  }

  /**
   * Health check for equipment cache
   * Follows the same pattern as RedisCatalogCache.healthCheck()
   */
  public async healthCheck(): Promise<{
    status: string;
    cache?: {
      totalKeys: number;
      keysByPattern: { [pattern: string]: number };
    };
  }> {
    const methodName = "healthCheck";

    try {
      // Test Redis connection with a ping
      await this.client.ping();

      // Get cache statistics
      const stats = await this.getStats();

      Logger.debug(`${this.comingFrom} [${methodName}] - Health check passed`);

      return {
        status: "healthy",
        cache: stats,
      };
    } catch (error: any) {
      Logger.error(`${this.comingFrom} [${methodName}] - Health check failed:`, error);
      return {
        status: "unhealthy",
      };
    }
  }

  /**
   * Generate full cache key with prefix
   * @param key - Base key
   * @returns Full key with prefix
   */
  private getFullKey(key: string): string {
    return `${this.EQUIPMENT_PREFIX}${key}`;
  }

  /**
   * Close Redis connection (called during graceful shutdown)
   * Note: Since we use singleton RedisClient, this is managed centrally
   */
  public async close(): Promise<void> {
    const methodName = "close";

    try {
      Logger.info(`${this.comingFrom} [${methodName}] - Redis connection managed by RedisClient singleton`);
      // Connection closing is handled by RedisClient.disconnect()
    } catch (error: any) {
      Logger.error(`${this.comingFrom} [${methodName}] - Error closing Redis client:`, error);
    }
  }

  // ==================== LEGACY CACHE KEY STRATEGIES ====================

  /**
   * Get cache key for equipment specification data
   * @param type Specification type (e.g., 'resourceChassisTypeSpecification')
   * @param id Optional ID parameter for compound keys
   */
  private getEquipmentKey(type: string, id?: string): string {
    return id ? `${this.EQUIPMENT_PREFIX}:spec:${type}:${id}` : `${this.EQUIPMENT_PREFIX}:spec:${type}`;
  }

  /**
   * Get metadata key for equipment specification data
   */
  private getEquipmentMetaKey(type: string, id?: string): string {
    return id ? `${this.EQUIPMENT_PREFIX}:meta:spec:${type}:${id}` : `${this.EQUIPMENT_PREFIX}:meta:spec:${type}`;
  }

  // ==================== CHASSIS DATA CACHING ====================

  /**
   * Cache chassis specification data without filter
   * @param data Array of chassis specification items
   * @param id Optional ID parameter for compound keys
   */
  async cacheChassisSpecificationData(data: ChassisSpecificationItem[], id?: string): Promise<void> {
    const comingFrom = "RedisEquipmentCache [cacheChassisSpecificationData]";
    const type = "resourceChassisTypeSpecification";

    try {
      const dataKey = this.getEquipmentKey(type, id);
      const metaKey = this.getEquipmentMetaKey(type, id);

      const metadata = {
        type,
        id: id || null,
        cachedAt: new Date().toISOString(),
        expiresAt: new Date(Date.now() + this.DEFAULT_TTL * 1000).toISOString(),
        itemCount: data.length,
        ttl: this.DEFAULT_TTL,
        cacheVersion: "1.0",
      };

      await Promise.all([
        this.client.setex(dataKey, this.DEFAULT_TTL, JSON.stringify(data)),
        this.client.setex(metaKey, this.DEFAULT_TTL, JSON.stringify(metadata)),
      ]);

      Logger.info(`${comingFrom} - Cached ${data.length} chassis specifications${id ? ` for ID: ${id}` : ""}`);
    } catch (error: any) {
      Logger.error(`${comingFrom} - Error caching chassis data: ${error.message}`);
      throw error;
    }
  }

  /**
   * Cache chassis specification data by UseType
   * @param data Array of chassis specification items
   * @param id Optional UseTypeID parameter for compound keys
   */
  async cacheChassisSpecByUseType(data: ChassisSpecByUseType[], id?: string): Promise<void> {
    const comingFrom = "RedisEquipmentCache [cacheChassisSpecByUseType]";
    const type = "resourceChassisTypePerUseTypeSpecification";

    try {
      const dataKey = this.getEquipmentKey(type, id);
      const metaKey = this.getEquipmentMetaKey(type, id);

      const metadata = {
        type,
        id: id || null,
        cachedAt: new Date().toISOString(),
        expiresAt: new Date(Date.now() + this.DEFAULT_TTL * 1000).toISOString(),
        itemCount: data.length,
        ttl: this.DEFAULT_TTL,
        cacheVersion: "1.0",
      };

      await Promise.all([
        this.client.setex(dataKey, this.DEFAULT_TTL, JSON.stringify(data)),
        this.client.setex(metaKey, this.DEFAULT_TTL, JSON.stringify(metadata)),
      ]);

      Logger.info(`${comingFrom} - Cached ${data.length} ChassisSpecByUseType${id ? ` for ID: ${id}` : ""}`);
    } catch (error: any) {
      Logger.error(`${comingFrom} - Error caching ChassisSpecByUseType data: ${error.message}`);
      throw error;
    }
  }

  /**
   * Get cached chassis specification data for useType
   * @param id Optional useTypeID parameter
   * @returns Cached data with metadata or null if not found
   */
  async getCachedChassisSpecificationData(
    id?: string,
  ): Promise<{ data: ChassisSpecByUseType[]; metadata: any } | null> {
    const comingFrom = "RedisEquipmentCache [getCachedChassisSpecificationData]";
    const type = "resourceChassisTypePerUseTypeSpecification";

    try {
      const dataKey = this.getEquipmentKey(type, id);
      const metaKey = this.getEquipmentMetaKey(type, id);

      const [dataResult, metaResult] = await Promise.all([this.client.get(dataKey), this.client.get(metaKey)]);

      if (!dataResult || !metaResult) {
        Logger.debug(`${comingFrom} - Cache miss for chassis specifications${id ? ` ID: ${id}` : ""}`);
        return null;
      }

      const data = JSON.parse(dataResult) as ChassisSpecByUseType[];
      const metadata = JSON.parse(metaResult);

      Logger.info(`${comingFrom} - Cache hit: Retrieved ${data.length} chassis specs for useType`);
      return { data, metadata };
    } catch (error: any) {
      Logger.error(`${comingFrom} - Error retrieving cached chassis data for useType: ${error.message}`);
      return null;
    }
  }

  /**
   * Get cached chassis spec data
   * @param id Optional chassisTypeID parameter
   * @returns Cached data with metadata or null if not found
   */
  async getCachedChassisSpecification(
    id?: string,
  ): Promise<{ data: ChassisSpecificationItem[]; metadata: any } | null> {
    const comingFrom = "RedisEquipmentCache [getCachedChassisSpecification]";
    const type = "resourceChassisTypeSpecification";

    try {
      const dataKey = this.getEquipmentKey(type, id);
      const metaKey = this.getEquipmentMetaKey(type, id);

      const [dataResult, metaResult] = await Promise.all([this.client.get(dataKey), this.client.get(metaKey)]);

      if (!dataResult || !metaResult) {
        Logger.debug(`${comingFrom} - Cache miss for chassis specification${id ? ` ID: ${id}` : ""}`);
        return null;
      }

      const data = JSON.parse(dataResult) as ChassisSpecificationItem[];
      const metadata = JSON.parse(metaResult);

      Logger.info(`${comingFrom} - Cache hit: Retrieved ${data.length} chassis specification`);
      return { data, metadata };
    } catch (error: any) {
      Logger.error(`${comingFrom} - Error retrieving cached chassis data: ${error.message}`);
      return null;
    }
  }

  // ==================== CARD DATA CACHING ====================

  /**
   * Cache card specification data
   * @param data Array of card specification items
   * @param id Optional ID parameter for compound keys
   */
  async cacheCardSpecificationData(data: CardSpecificationItem[], id?: string): Promise<void> {
    const comingFrom = "RedisEquipmentCache [cacheCardSpecificationData]";
    const type = "resourceCardTypeSpecification";

    try {
      const dataKey = this.getEquipmentKey(type, id);
      const metaKey = this.getEquipmentMetaKey(type, id);

      const metadata = {
        type,
        id: id || null,
        cachedAt: new Date().toISOString(),
        expiresAt: new Date(Date.now() + this.DEFAULT_TTL * 1000).toISOString(),
        itemCount: data.length,
        ttl: this.DEFAULT_TTL,
        cacheVersion: "1.0",
      };

      await Promise.all([
        this.client.setex(dataKey, this.DEFAULT_TTL, JSON.stringify(data)),
        this.client.setex(metaKey, this.DEFAULT_TTL, JSON.stringify(metadata)),
      ]);

      Logger.info(`${comingFrom} - Cached ${data.length} card specifications${id ? ` for ID: ${id}` : ""}`);
    } catch (error: any) {
      Logger.error(`${comingFrom} - Error caching card data: ${error.message}`);
      throw error;
    }
  }

  /**
   * Get cached card specification data
   * @param id Optional ID parameter
   * @returns Cached data with metadata or null if not found
   */
  async getCachedCardSpecificationData(id?: string): Promise<{ data: CardSpecificationItem[]; metadata: any } | null> {
    const comingFrom = "RedisEquipmentCache [getCachedCardSpecificationData]";
    const type = "resourceCardTypeSpecification";

    try {
      const dataKey = this.getEquipmentKey(type, id);
      const metaKey = this.getEquipmentMetaKey(type, id);

      const [dataResult, metaResult] = await Promise.all([this.client.get(dataKey), this.client.get(metaKey)]);

      if (!dataResult || !metaResult) {
        Logger.debug(`${comingFrom} - Cache miss for card specifications${id ? ` ID: ${id}` : ""}`);
        return null;
      }

      const data = JSON.parse(dataResult) as CardSpecificationItem[];
      const metadata = JSON.parse(metaResult);

      Logger.info(`${comingFrom} - Cache hit: Retrieved ${data.length} card specifications`);
      return { data, metadata };
    } catch (error: any) {
      Logger.error(`${comingFrom} - Error retrieving cached card data: ${error.message}`);
      return null;
    }
  }

  // ==================== OPTICAL INTERFACE DATA CACHING ====================

  /**
   * Cache optical interface specification data
   * @param data Array of optical interface specification items
   * @param id Optional ID parameter for compound keys
   */
  async cacheOpticalInterfaceSpecificationData(data: OpticalInterfaceSpecificationItem[], id?: string): Promise<void> {
    const comingFrom = "RedisEquipmentCache [cacheOpticalInterfaceSpecificationData]";
    const type = "resourceOpticalInterfaceSpecification";

    try {
      const dataKey = this.getEquipmentKey(type, id);
      const metaKey = this.getEquipmentMetaKey(type, id);

      const metadata = {
        type,
        id: id || null,
        cachedAt: new Date().toISOString(),
        expiresAt: new Date(Date.now() + this.DEFAULT_TTL * 1000).toISOString(),
        itemCount: data.length,
        ttl: this.DEFAULT_TTL,
        cacheVersion: "1.0",
      };

      await Promise.all([
        this.client.setex(dataKey, this.DEFAULT_TTL, JSON.stringify(data)),
        this.client.setex(metaKey, this.DEFAULT_TTL, JSON.stringify(metadata)),
      ]);

      Logger.info(
        `${comingFrom} - Cached ${data.length} optical interface specifications${id ? ` for ID: ${id}` : ""}`,
      );
    } catch (error: any) {
      Logger.error(`${comingFrom} - Error caching optical interface data: ${error.message}`);
      throw error;
    }
  }

  /**
   * Get cached optical interface specification data
   * @param id Optional ID parameter
   * @returns Cached data with metadata or null if not found
   */
  async getCachedOpticalInterfaceSpecificationData(id?: string): Promise<{
    data: OpticalInterfaceSpecificationItem[];
    metadata: any;
  } | null> {
    const comingFrom = "RedisEquipmentCache [getCachedOpticalInterfaceSpecificationData]";
    const type = "resourceOpticalInterfaceSpecification";

    try {
      const dataKey = this.getEquipmentKey(type, id);
      const metaKey = this.getEquipmentMetaKey(type, id);

      const [dataResult, metaResult] = await Promise.all([this.client.get(dataKey), this.client.get(metaKey)]);

      if (!dataResult || !metaResult) {
        Logger.debug(`${comingFrom} - Cache miss for optical interface specifications${id ? ` ID: ${id}` : ""}`);
        return null;
      }

      const data = JSON.parse(dataResult) as OpticalInterfaceSpecificationItem[];
      const metadata = JSON.parse(metaResult);

      Logger.info(`${comingFrom} - Cache hit: Retrieved ${data.length} optical interface specifications`);
      return { data, metadata };
    } catch (error: any) {
      Logger.error(`${comingFrom} - Error retrieving cached optical interface data: ${error.message}`);
      return null;
    }
  }

  // ==================== FRESHNESS CHECKING ====================

  /**
   * Check equipment data freshness
   * @param type Specification type
   * @param id Optional ID parameter
   * @param maxAgeHours Maximum age in hours (default 168 = 7 days)
   * @returns Freshness status, age, and metadata
   */
  async checkEquipmentDataFreshness(
    type: string,
    id?: string,
    maxAgeHours: number = 168, // 7 days default
  ): Promise<{ isFresh: boolean; age: number; metadata: any }> {
    const comingFrom = "RedisEquipmentCache [checkEquipmentDataFreshness]";

    try {
      const metaKey = this.getEquipmentMetaKey(type, id);
      const metaResult = await this.client.get(metaKey);

      if (!metaResult) {
        return { isFresh: false, age: Infinity, metadata: null };
      }

      const metadata = JSON.parse(metaResult);
      const cachedAt = new Date(metadata.cachedAt);
      const ageMs = Date.now() - cachedAt.getTime();
      const ageHours = ageMs / (1000 * 60 * 60);

      const isFresh = ageHours <= maxAgeHours;

      Logger.debug(`${comingFrom} - Equipment data for ${type}: Age ${ageHours.toFixed(1)}h, Fresh: ${isFresh}`);
      return { isFresh, age: ageHours, metadata };
    } catch (error: any) {
      Logger.error(`${comingFrom} - Error checking equipment freshness: ${error.message}`);
      return { isFresh: false, age: Infinity, metadata: null };
    }
  }

  // ==================== CACHE INVALIDATION ====================

  /**
   * Invalidate all equipment cache entries
   */
  async invalidateAllEquipmentCache(): Promise<void> {
    const comingFrom = "RedisEquipmentCache [invalidateAllEquipmentCache]";

    try {
      const keys = await this.client.keys(`${this.EQUIPMENT_PREFIX}:*`);

      if (keys.length > 0) {
        await this.client.del(...keys);
        Logger.info(`${comingFrom} - Invalidated ${keys.length} equipment cache entries`);
      } else {
        Logger.info(`${comingFrom} - No equipment cache entries to invalidate`);
      }
    } catch (error: any) {
      Logger.error(`${comingFrom} - Error invalidating equipment cache: ${error.message}`);
      throw error;
    }
  }

  /**
   * Invalidate specific equipment cache entry
   * @param type Specification type
   * @param id Optional ID parameter
   */
  async invalidateSpecificEquipmentCache(type: string, id?: string): Promise<void> {
    const comingFrom = "RedisEquipmentCache [invalidateSpecificEquipmentCache]";

    try {
      const dataKey = this.getEquipmentKey(type, id);
      const metaKey = this.getEquipmentMetaKey(type, id);

      const result = await this.client.del(dataKey, metaKey);

      Logger.info(`${comingFrom} - Invalidated ${result} keys for type: ${type}${id ? `, ID: ${id}` : ""}`);
    } catch (error: any) {
      Logger.error(`${comingFrom} - Error invalidating specific equipment cache: ${error.message}`);
      throw error;
    }
  }

  // ==================== HEALTH CHECK ====================

  /**
   * Health check for equipment cache
   * @returns Health status of the cache
   */
  async legacyHealthCheck(): Promise<any> {
    const comingFrom = "RedisEquipmentCache [legacyHealthCheck]";

    try {
      // Test Redis connection
      const pingResult = await this.client.ping();

      return {
        status: "healthy",
        client: {
          connected: pingResult === "PONG",
          ping: pingResult,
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
