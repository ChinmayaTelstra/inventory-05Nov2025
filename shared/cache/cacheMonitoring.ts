import { Logger } from "@gmnsrv/common";
import { RedisResourceCache } from "@shared/cache/redisResourceCache";
import { Chassis, Port, Site, Slot } from "@shared/database/models";

/**
 * api/shared/cache/cacheMonitoring.ts - monitoring/logging patterns
 * Cache metrics & monitoring
 */

export class CacheMonitoringService {
  private redisCache: RedisResourceCache;

  constructor(redisCache: RedisResourceCache) {
    this.redisCache = redisCache;
  }

  async getCacheMetrics(): Promise<any> {
    const comingFrom = "CacheMonitoringService [getCacheMetrics]";

    try {
      const [redisStats, mongoStats] = await Promise.all([this.redisCache.getCacheStats(), this.getMongoDBStats()]);

      return {
        redis: redisStats,
        mongodb: mongoStats,
        timestamp: new Date().toISOString(),
      };
    } catch (error: any) {
      Logger.error(`${comingFrom} - Error getting cache metrics: ${error.message}`);
      throw error;
    }
  }

  private async getMongoDBStats(): Promise<any> {
    try {
      const [siteCount, chassisCount, slotCount, portCount] = await Promise.all([
        Site.countDocuments({ isActive: true }),
        Chassis.countDocuments({ isActive: true }),
        Slot.countDocuments({ isActive: true }),
        Port.countDocuments({ isActive: true }),
      ]);

      // Get data freshness distribution
      const now = new Date();
      const oneDayAgo = new Date(now.getTime() - 24 * 60 * 60 * 1000);
      const threeDaysAgo = new Date(now.getTime() - 3 * 24 * 60 * 60 * 1000);

      const [freshSites, staleSites, oldSites] = await Promise.all([
        Site.countDocuments({
          lastSyncAt: { $gte: oneDayAgo },
          isActive: true,
        }),
        Site.countDocuments({
          lastSyncAt: { $gte: threeDaysAgo, $lt: oneDayAgo },
          isActive: true,
        }),
        Site.countDocuments({
          $or: [{ lastSyncAt: { $lt: threeDaysAgo } }, { lastSyncAt: { $exists: false } }],
          isActive: true,
        }),
      ]);

      return {
        totalDocuments: {
          sites: siteCount,
          chassis: chassisCount,
          slots: slotCount,
          ports: portCount,
        },
        dataFreshness: {
          fresh: freshSites, // < 1 day
          stale: staleSites, // 1-3 days
          old: oldSites, // > 3 days or never synced
        },
      };
    } catch (error: any) {
      Logger.error("Error getting MongoDB stats:", error.message);
      return {
        totalDocuments: { sites: 0, chassis: 0, slots: 0, ports: 0 },
        dataFreshness: { fresh: 0, stale: 0, old: 0 },
        error: error.message,
      };
    }
  }

  async getCacheHitRatio(siteCode?: string): Promise<any> {
    /**
     *  This would require implementing cache hit/miss tracking
     *  For now, return placeholder metrics
     */
    return {
      siteCode,
      hitRatio: 0.85, // 85% hit rate
      totalRequests: 1000,
      cacheHits: 850,
      cacheMisses: 150,
      timeWindow: "24h",
      timestamp: new Date().toISOString(),
    };
  }
}
