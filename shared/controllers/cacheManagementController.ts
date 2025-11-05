import { Get, JsonController, QueryParam, Delete, Post } from "routing-controllers";
import { Service } from "typedi";
import { Logger } from "@gmnsrv/common";
import { RedisChassisCache } from "@shared/cache/redisChassisCache";
import { RedisFlowCache } from "@shared/cache/redisFlowCache";
import { RedisPortCache } from "@shared/cache/redisPortCache";
import { RedisSlotCache } from "@shared/cache/redisSlotCache";
import { RedisClient } from "@shared/cache/redisClient";

/**
 * api/shared/controllers/cacheManagementController.ts
 *
 * Cache Management API
 * Provides endpoints to:
 * - Inspect cached data - View cached data for chassis, slot, port & flow
 * - View cache statistics
 * - Search cache by patterns
 * - Validate cache keys & freshness
 * - Invalidate specific cache entries
 * - Monitor health & statistics
 * - Test cache operations
 */

@JsonController("/api/cache")
@Service()
export class CacheManagementController {
  private chassisCache: RedisChassisCache;
  private flowCache: RedisFlowCache;
  private portCache: RedisPortCache;
  private slotCache: RedisSlotCache;
  private redis = RedisClient.getInstance();

  constructor() {
    this.chassisCache = new RedisChassisCache();
    this.flowCache = new RedisFlowCache();
    this.portCache = new RedisPortCache();
    this.slotCache = new RedisSlotCache();
  }

  // ==================== CHASSIS CACHE ENDPOINTS ====================

  /**
   * Get cached chassis data
   * GET /api/cache/chassis?id=12345
   */
  @Get("/chassis")
  async getCachedChassis(@QueryParam("id") chassisId: string): Promise<any> {
    const comingFrom = "CacheManagementController [getCachedChassis]";

    try {
      Logger.info(`${comingFrom} - Fetching cached chassis: ${chassisId}`);

      const cached = await this.chassisCache.getCachedChassisData(chassisId);

      if (!cached) {
        return {
          success: false,
          message: `No cached data found for chassis ${chassisId}`,
          chassisId,
        };
      }

      const freshness = await this.chassisCache.checkDataFreshness(chassisId);

      return {
        success: true,
        chassisId,
        cached: true,
        data: cached.data,
        metadata: cached.metadata,
        freshness: {
          isFresh: freshness.isFresh,
          ageHours: freshness.age,
        },
        cacheKeys: {
          data: `chassis:${chassisId}:data`,
          meta: `chassis:${chassisId}:meta`,
        },
      };
    } catch (error: any) {
      Logger.error(`${comingFrom} - Error: ${error.message}`);
      return {
        success: false,
        error: error.message,
        chassisId,
      };
    }
  }

  /**
   * Get all cached chassis keys
   * GET /api/cache/chassis/keys
   */
  @Get("/chassis/keys")
  async getChassisKeys(): Promise<any> {
    const comingFrom = "CacheManagementController [getChassisKeys]";

    try {
      Logger.info(`${comingFrom} - Fetching all chassis cache keys`);

      const dataKeys = await this.redis.keys("chassis:*:data");
      const metaKeys = await this.redis.keys("chassis:*:meta");
      const siteKeys = await this.redis.keys("chassis:site:*");

      const chassisIds = dataKeys.map((key) => key.split(":")[1]);

      return {
        success: true,
        totalKeys: dataKeys.length + metaKeys.length + siteKeys.length,
        chassisCount: chassisIds.length,
        chassisIds,
        keys: {
          dataKeys,
          metaKeys,
          siteKeys,
        },
        patterns: {
          individual: "chassis:{id}:data",
          metadata: "chassis:{id}:meta",
          siteList: "chassis:site:{siteCode}:list",
        },
      };
    } catch (error: any) {
      Logger.error(`${comingFrom} - Error: ${error.message}`);
      return {
        success: false,
        error: error.message,
      };
    }
  }

  /**
   * Invalidate chassis cache
   * DELETE /api/cache/chassis?id=12345
   */
  @Delete("/chassis")
  async invalidateChassis(@QueryParam("id") chassisId: string): Promise<any> {
    const comingFrom = "CacheManagementController [invalidateChassis]";

    try {
      Logger.info(`${comingFrom} - Invalidating chassis cache: ${chassisId}`);

      await this.chassisCache.invalidateChassisCache(chassisId);

      return {
        success: true,
        message: `Cache invalidated for chassis ${chassisId}`,
        chassisId,
      };
    } catch (error: any) {
      Logger.error(`${comingFrom} - Error: ${error.message}`);
      return {
        success: false,
        error: error.message,
        chassisId,
      };
    }
  }

  /**
   * Get chassis cache statistics
   * GET /api/cache/chassis/stats
   */
  @Get("/chassis/stats")
  async getChassisStats(): Promise<any> {
    const comingFrom = "CacheManagementController [getChassisStats]";

    try {
      Logger.info(`${comingFrom} - Fetching chassis cache statistics`);

      const stats = await this.chassisCache.getCacheStats();

      return {
        success: true,
        resource: "chassis",
        stats,
      };
    } catch (error: any) {
      Logger.error(`${comingFrom} - Error: ${error.message}`);
      return {
        success: false,
        error: error.message,
      };
    }
  }

  // ==================== FLOW CACHE ENDPOINTS ====================

  /**
   * Get cached flow data
   * GET /api/cache/flow?id=67890
   */
  @Get("/flow")
  async getCachedFlow(@QueryParam("id") flowId: string): Promise<any> {
    const comingFrom = "CacheManagementController [getCachedFlow]";

    try {
      Logger.info(`${comingFrom} - Fetching cached flow: ${flowId}`);

      const cached = await this.flowCache.getCachedFlowData(flowId);

      if (!cached) {
        return {
          success: false,
          message: `No cached data found for flow ${flowId}`,
          flowId,
        };
      }

      const freshness = await this.flowCache.checkDataFreshness(flowId);

      return {
        success: true,
        flowId,
        cached: true,
        data: cached.data,
        metadata: cached.metadata,
        freshness: {
          isFresh: freshness.isFresh,
          ageHours: freshness.age,
        },
        cacheKeys: {
          data: `flow:${flowId}:data`,
          meta: `flow:${flowId}:meta`,
        },
      };
    } catch (error: any) {
      Logger.error(`${comingFrom} - Error: ${error.message}`);
      return {
        success: false,
        error: error.message,
        flowId,
      };
    }
  }

  /**
   * Get all cached flow keys
   * GET /api/cache/flow/keys
   */
  @Get("/flow/keys")
  async getFlowKeys(): Promise<any> {
    const comingFrom = "CacheManagementController [getFlowKeys]";

    try {
      Logger.info(`${comingFrom} - Fetching all flow cache keys`);

      const dataKeys = await this.redis.keys("flow:*:data");
      const metaKeys = await this.redis.keys("flow:*:meta");
      const portKeys = await this.redis.keys("flow:port:*");
      const siteKeys = await this.redis.keys("flow:site:*");

      const flowIds = dataKeys.map((key) => key.split(":")[1]);

      return {
        success: true,
        totalKeys: dataKeys.length + metaKeys.length + portKeys.length + siteKeys.length,
        flowCount: flowIds.length,
        flowIds,
        keys: {
          dataKeys,
          metaKeys,
          portKeys,
          siteKeys,
        },
        patterns: {
          individual: "flow:{id}:data",
          metadata: "flow:{id}:meta",
          portList: "flow:port:{portId}:list",
          siteList: "flow:site:{siteCode}:list",
        },
      };
    } catch (error: any) {
      Logger.error(`${comingFrom} - Error: ${error.message}`);
      return {
        success: false,
        error: error.message,
      };
    }
  }

  /**
   * Invalidate flow cache
   * DELETE /api/cache/flow?id=67890
   */
  @Delete("/flow")
  async invalidateFlow(@QueryParam("id") flowId: string): Promise<any> {
    const comingFrom = "CacheManagementController [invalidateFlow]";

    try {
      Logger.info(`${comingFrom} - Invalidating flow cache: ${flowId}`);

      await this.flowCache.invalidateFlowCache(flowId);

      return {
        success: true,
        message: `Cache invalidated for flow ${flowId}`,
        flowId,
      };
    } catch (error: any) {
      Logger.error(`${comingFrom} - Error: ${error.message}`);
      return {
        success: false,
        error: error.message,
        flowId,
      };
    }
  }

  /**
   * Get flow cache statistics
   * GET /api/cache/flow/stats
   */
  @Get("/flow/stats")
  async getFlowStats(): Promise<any> {
    const comingFrom = "CacheManagementController [getFlowStats]";

    try {
      Logger.info(`${comingFrom} - Fetching flow cache statistics`);

      const stats = await this.flowCache.getCacheStats();

      return {
        success: true,
        resource: "flow",
        stats,
      };
    } catch (error: any) {
      Logger.error(`${comingFrom} - Error: ${error.message}`);
      return {
        success: false,
        error: error.message,
      };
    }
  }

  // ==================== PORT CACHE ENDPOINTS ====================

  /**
   * Get cached port data
   * GET /api/cache/port?id=54321
   */
  @Get("/port")
  async getCachedPort(@QueryParam("id") portId: string): Promise<any> {
    const comingFrom = "CacheManagementController [getCachedPort]";

    try {
      Logger.info(`${comingFrom} - Fetching cached port: ${portId}`);

      const cached = await this.portCache.getCachedPortData(portId);

      if (!cached) {
        return {
          success: false,
          message: `No cached data found for port ${portId}`,
          portId,
        };
      }

      const freshness = await this.portCache.checkDataFreshness(portId);

      return {
        success: true,
        portId,
        cached: true,
        data: cached.data,
        metadata: cached.metadata,
        freshness: {
          isFresh: freshness.isFresh,
          ageHours: freshness.age,
        },
        cacheKeys: {
          data: `port:${portId}:data`,
          meta: `port:${portId}:meta`,
        },
      };
    } catch (error: any) {
      Logger.error(`${comingFrom} - Error: ${error.message}`);
      return {
        success: false,
        error: error.message,
        portId,
      };
    }
  }

  /**
   * Get all cached port keys
   * GET /api/cache/port/keys
   */
  @Get("/port/keys")
  async getPortKeys(): Promise<any> {
    const comingFrom = "CacheManagementController [getPortKeys]";

    try {
      Logger.info(`${comingFrom} - Fetching all port cache keys`);

      const dataKeys = await this.redis.keys("port:*:data");
      const metaKeys = await this.redis.keys("port:*:meta");
      const slotKeys = await this.redis.keys("port:slot:*");
      const chassisKeys = await this.redis.keys("port:chassis:*");
      const siteKeys = await this.redis.keys("port:site:*");

      const portIds = dataKeys.filter((key) => !key.includes("single")).map((key) => key.split(":")[1]);

      return {
        success: true,
        totalKeys: dataKeys.length + metaKeys.length + slotKeys.length + chassisKeys.length + siteKeys.length,
        portCount: portIds.length,
        portIds,
        keys: {
          dataKeys,
          metaKeys,
          slotKeys,
          chassisKeys,
          siteKeys,
        },
        patterns: {
          individual: "port:{id}:data",
          metadata: "port:{id}:meta",
          slotList: "port:slot:{slotId}:list",
          chassisList: "port:chassis:{chassisId}:list",
          siteList: "port:site:{siteCode}:list",
        },
      };
    } catch (error: any) {
      Logger.error(`${comingFrom} - Error: ${error.message}`);
      return {
        success: false,
        error: error.message,
      };
    }
  }

  /**
   * Invalidate port cache
   * DELETE /api/cache/port?id=54321
   */
  @Delete("/port")
  async invalidatePort(@QueryParam("id") portId: string): Promise<any> {
    const comingFrom = "CacheManagementController [invalidatePort]";

    try {
      Logger.info(`${comingFrom} - Invalidating port cache: ${portId}`);

      await this.portCache.invalidatePortCache(portId);

      return {
        success: true,
        message: `Cache invalidated for port ${portId}`,
        portId,
      };
    } catch (error: any) {
      Logger.error(`${comingFrom} - Error: ${error.message}`);
      return {
        success: false,
        error: error.message,
        portId,
      };
    }
  }

  /**
   * Get port cache statistics
   * GET /api/cache/port/stats
   */
  @Get("/port/stats")
  async getPortStats(): Promise<any> {
    const comingFrom = "CacheManagementController [getPortStats]";

    try {
      Logger.info(`${comingFrom} - Fetching port cache statistics`);

      const stats = await this.portCache.getCacheStats();

      return {
        success: true,
        resource: "port",
        stats,
      };
    } catch (error: any) {
      Logger.error(`${comingFrom} - Error: ${error.message}`);
      return {
        success: false,
        error: error.message,
      };
    }
  }

  // ==================== SLOT CACHE ENDPOINTS ====================

  /**
   * Get cached slot data
   * GET /api/cache/slot?id=98765
   */
  @Get("/slot")
  async getCachedSlot(@QueryParam("id") slotId: string): Promise<any> {
    const comingFrom = "CacheManagementController [getCachedSlot]";

    try {
      Logger.info(`${comingFrom} - Fetching cached slot: ${slotId}`);

      const cached = await this.slotCache.getCachedSlotData(slotId);

      if (!cached) {
        return {
          success: false,
          message: `No cached data found for slot ${slotId}`,
          slotId,
        };
      }

      const freshness = await this.slotCache.checkDataFreshness(slotId);

      return {
        success: true,
        slotId,
        cached: true,
        data: cached.data,
        metadata: cached.metadata,
        freshness: {
          isFresh: freshness.isFresh,
          ageHours: freshness.age,
        },
        cacheKeys: {
          data: `slot:${slotId}:data`,
          meta: `slot:${slotId}:meta`,
        },
      };
    } catch (error: any) {
      Logger.error(`${comingFrom} - Error: ${error.message}`);
      return {
        success: false,
        error: error.message,
        slotId,
      };
    }
  }

  /**
   * Get all cached slot keys
   * GET /api/cache/slot/keys
   */
  @Get("/slot/keys")
  async getSlotKeys(): Promise<any> {
    const comingFrom = "CacheManagementController [getSlotKeys]";

    try {
      Logger.info(`${comingFrom} - Fetching all slot cache keys`);

      const dataKeys = await this.redis.keys("slot:*:data");
      const metaKeys = await this.redis.keys("slot:*:meta");
      const chassisKeys = await this.redis.keys("slot:chassis:*");
      const siteKeys = await this.redis.keys("slot:site:*");

      const slotIds = dataKeys.map((key) => key.split(":")[1]);

      return {
        success: true,
        totalKeys: dataKeys.length + metaKeys.length + chassisKeys.length + siteKeys.length,
        slotCount: slotIds.length,
        slotIds,
        keys: {
          dataKeys,
          metaKeys,
          chassisKeys,
          siteKeys,
        },
        patterns: {
          individual: "slot:{id}:data",
          metadata: "slot:{id}:meta",
          chassisList: "slot:chassis:{chassisId}:list",
          siteList: "slot:site:{siteCode}:list",
        },
      };
    } catch (error: any) {
      Logger.error(`${comingFrom} - Error: ${error.message}`);
      return {
        success: false,
        error: error.message,
      };
    }
  }

  /**
   * Invalidate slot cache
   * DELETE /api/cache/slot?id=98765
   */
  @Delete("/slot")
  async invalidateSlot(@QueryParam("id") slotId: string): Promise<any> {
    const comingFrom = "CacheManagementController [invalidateSlot]";

    try {
      Logger.info(`${comingFrom} - Invalidating slot cache: ${slotId}`);

      await this.slotCache.invalidateSlotCache(slotId);

      return {
        success: true,
        message: `Cache invalidated for slot ${slotId}`,
        slotId,
      };
    } catch (error: any) {
      Logger.error(`${comingFrom} - Error: ${error.message}`);
      return {
        success: false,
        error: error.message,
        slotId,
      };
    }
  }

  /**
   * Get slot cache statistics
   * GET /api/cache/slot/stats
   */
  @Get("/slot/stats")
  async getSlotStats(): Promise<any> {
    const comingFrom = "CacheManagementController [getSlotStats]";

    try {
      Logger.info(`${comingFrom} - Fetching slot cache statistics`);

      const stats = await this.slotCache.getCacheStats();

      return {
        success: true,
        resource: "slot",
        stats,
      };
    } catch (error: any) {
      Logger.error(`${comingFrom} - Error: ${error.message}`);
      return {
        success: false,
        error: error.message,
      };
    }
  }

  // ==================== ADVANCED CACHE OPERATIONS ====================

  /**
   * Search cache keys by pattern
   * GET /api/cache/search?pattern=chassis:*
   */
  @Get("/search")
  async searchCacheKeys(@QueryParam("pattern") pattern: string): Promise<any> {
    const comingFrom = "CacheManagementController [searchCacheKeys]";

    try {
      Logger.info(`${comingFrom} - Searching keys with pattern: ${pattern}`);

      const keys = await this.redis.keys(pattern);

      // Get TTL for each key
      const keysWithTTL = await Promise.all(
        keys.map(async (key) => {
          const ttl = await this.redis.ttl(key);
          return {
            key,
            ttl,
            ttlHours: ttl > 0 ? (ttl / 3600).toFixed(2) : ttl,
            expired: ttl === -2,
            neverExpires: ttl === -1,
          };
        }),
      );

      return {
        success: true,
        pattern,
        count: keys.length,
        keys: keysWithTTL,
      };
    } catch (error: any) {
      Logger.error(`${comingFrom} - Error: ${error.message}`);
      return {
        success: false,
        error: error.message,
        pattern,
      };
    }
  }

  /**
   * Invalidate cache by pattern
   * DELETE /api/cache/pattern?pattern=chassis:*
   */
  @Delete("/pattern")
  async invalidateByPattern(@QueryParam("pattern") pattern: string): Promise<any> {
    const comingFrom = "CacheManagementController [invalidateByPattern]";

    try {
      Logger.info(`${comingFrom} - Invalidating keys with pattern: ${pattern}`);

      const keys = await this.redis.keys(pattern);

      if (keys.length === 0) {
        return {
          success: true,
          message: `No keys found matching pattern: ${pattern}`,
          pattern,
          deletedCount: 0,
        };
      }

      await this.redis.del(...keys);

      return {
        success: true,
        message: `Deleted ${keys.length} keys matching pattern: ${pattern}`,
        pattern,
        deletedCount: keys.length,
        deletedKeys: keys,
      };
    } catch (error: any) {
      Logger.error(`${comingFrom} - Error: ${error.message}`);
      return {
        success: false,
        error: error.message,
        pattern,
      };
    }
  }

  /**
   * Get comprehensive cache overview
   * GET /api/cache/overview
   */
  @Get("/overview")
  async getCacheOverview(): Promise<any> {
    const comingFrom = "CacheManagementController [getCacheOverview]";

    try {
      Logger.info(`${comingFrom} - Fetching cache overview`);

      const [chassisStats, flowStats, portStats, slotStats, dbSize] = await Promise.all([
        this.chassisCache.getCacheStats(),
        this.flowCache.getCacheStats(),
        this.portCache.getCacheStats(),
        this.slotCache.getCacheStats(),
        this.redis.dbsize(),
        this.redis.info("memory"),
      ]);

      return {
        success: true,
        overview: {
          totalKeys: dbSize,
          resources: {
            chassis: {
              entries: chassisStats.totalChassisEntries,
              memoryKB: chassisStats.approximateMemoryKB,
            },
            flow: {
              entries: flowStats.totalFlowEntries,
              memoryKB: flowStats.approximateMemoryKB,
            },
            port: {
              entries: portStats.totalPortEntries,
              memoryKB: portStats.approximateMemoryKB,
            },
            slot: {
              entries: slotStats.totalSlotEntries,
              memoryKB: slotStats.approximateMemoryKB,
            },
          },
          timestamp: new Date().toISOString(),
        },
      };
    } catch (error: any) {
      Logger.error(`${comingFrom} - Error: ${error.message}`);
      return {
        success: false,
        error: error.message,
      };
    }
  }

  /**
   * Health check for cache system
   * GET /api/cache/health
   */
  @Get("/health")
  async healthCheck(): Promise<any> {
    const comingFrom = "CacheManagementController [healthCheck]";

    try {
      Logger.info(`${comingFrom} - Performing cache health check`);

      const [chassisHealth, flowHealth, portHealth, slotHealth] = await Promise.all([
        this.chassisCache.healthCheck(),
        this.flowCache.healthCheck(),
        this.portCache.healthCheck(),
        this.slotCache.healthCheck(),
      ]);

      const allHealthy =
        chassisHealth.status === "healthy" &&
        flowHealth.status === "healthy" &&
        portHealth.status === "healthy" &&
        slotHealth.status === "healthy";

      return {
        success: true,
        status: allHealthy ? "healthy" : "degraded",
        resources: {
          chassis: chassisHealth,
          flow: flowHealth,
          port: portHealth,
          slot: slotHealth,
        },
        timestamp: new Date().toISOString(),
      };
    } catch (error: any) {
      Logger.error(`${comingFrom} - Error: ${error.message}`);
      return {
        success: false,
        status: "unhealthy",
        error: error.message,
        timestamp: new Date().toISOString(),
      };
    }
  }

  /**
   * Cleanup expired cache entries
   * POST /api/cache/cleanup
   */
  @Post("/cleanup")
  async cleanupCache(): Promise<any> {
    const comingFrom = "CacheManagementController [cleanupCache]";

    try {
      Logger.info(`${comingFrom} - Starting cache cleanup`);

      await Promise.all([
        this.chassisCache.cleanupExpiredEntries(),
        this.flowCache.cleanupExpiredEntries(),
        this.portCache.cleanupExpiredEntries(),
        this.slotCache.cleanupExpiredEntries(),
      ]);

      return {
        success: true,
        message: "Cache cleanup completed successfully",
        timestamp: new Date().toISOString(),
      };
    } catch (error: any) {
      Logger.error(`${comingFrom} - Error: ${error.message}`);
      return {
        success: false,
        error: error.message,
        timestamp: new Date().toISOString(),
      };
    }
  }
}
