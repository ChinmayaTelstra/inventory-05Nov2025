import { Service } from "typedi";
import { Logger } from "@gmnsrv/common";
import { flowSvc } from "@flow/services/flowSvc";
import { FlowObject } from "@flow/models/iFlow";
import { Flow as FlowModel } from "@shared/database/models";
import { RedisFlowCache } from "@shared/cache/redisFlowCache";
import { LogContext, EnhancedLogger } from "@shared/utils/loggerUtils";

/**
 * api/flow/services/cachedFlowSvc.ts
 * Cached service for Flow with 3-tier caching strategy
 *
 * Tier 1: Redis (hot cache) - 24 hours TTL
 * Tier 2: MongoDB (warm cache) - Persistent with freshness checks
 * Tier 3: DNA API (cold) - Source of truth
 */

@Service()
export class CachedFlowSvc {
  // Class-level service name for consistent logging
  private readonly serviceName = "CachedPortSvc";
  private redisCache: RedisFlowCache;

  constructor(private flowService: flowSvc) {
    // Initialize dedicated Redis cache for flows
    this.redisCache = new RedisFlowCache();
  }

  // Get flow details with 3-tier caching
  async getFlow(flowId: string): Promise<FlowObject> {
    const methodName = "getFlow";
    const context: LogContext = {
      service: this.serviceName,
      method: methodName,
      flowId,
    };

    const overallMetrics = EnhancedLogger.startTimer("getPort_3tier_cache", context);

    try {
      // 1. Check Redis cache first (hot cache)
      const redisMetrics = EnhancedLogger.startTimer("redis_lookup", context);
      const cachedData = await this.redisCache.getCachedFlowData(flowId);
      EnhancedLogger.endTimer(redisMetrics);

      if (cachedData) {
        EnhancedLogger.logCacheOperation("HIT", "Redis", flowId, Date.now() - redisMetrics.startTime);
        EnhancedLogger.endTimer(overallMetrics);
        return cachedData.data;
      }

      EnhancedLogger.logCacheOperation("MISS", "Redis", flowId);

      // 2. Check MongoDB (warm cache)
      const mongoMetrics = EnhancedLogger.startTimer("mongodb_lookup", context);
      const mongoData = await this.getFlowFromMongoDB(flowId);
      EnhancedLogger.endTimer(mongoMetrics);

      if (mongoData) {
        EnhancedLogger.logCacheOperation("HIT", "MongoDB", flowId, Date.now() - mongoMetrics.startTime);

        // Re-populate Redis cache
        await this.redisCache.cacheFlowData(flowId, mongoData);
        EnhancedLogger.logCacheOperation("SET", "Redis", flowId);

        EnhancedLogger.endTimer(overallMetrics);

        return mongoData;
      }

      EnhancedLogger.logCacheOperation("MISS", "MongoDB", flowId);

      // 3. Fetch from DNA API (cold storage)
      const apiMetrics = EnhancedLogger.startTimer("dna_api_lookup", context);
      const apiData = await this.flowService.getFlow(flowId);
      EnhancedLogger.endTimer(apiMetrics);

      EnhancedLogger.logCacheOperation("HIT", "API", flowId, Date.now() - apiMetrics.startTime);

      // Cache in both Redis and MongoDB
      await Promise.all([
        this.redisCache
          .cacheFlowData(flowId, apiData)
          .then(() => EnhancedLogger.logCacheOperation("SET", "Redis", flowId)),
        this.saveFlowToMongoDB(flowId, apiData).then(() => EnhancedLogger.logCacheOperation("SET", "MongoDB", flowId)),
      ]);

      EnhancedLogger.endTimer(overallMetrics);
      return apiData;
    } catch (error: any) {
      EnhancedLogger.endTimer(overallMetrics, false);
      EnhancedLogger.logError(error, context);
      throw error;
    }
  }

  // Get flow from MongoDB
  private async getFlowFromMongoDB(flowId: string): Promise<FlowObject | null> {
    try {
      const flowDoc = await FlowModel.findOne({
        flowId,
        isActive: true,
      }).lean();

      if (!flowDoc || !flowDoc.rawData) {
        return null;
      }

      // Check data freshness (24 hours)
      const ageMs = Date.now() - flowDoc.lastSyncAt.getTime();
      const ageHours = ageMs / (1000 * 60 * 60);

      if (ageHours > 24) {
        EnhancedLogger.debug(
          "MongoDB data is stale",
          {
            service: this.serviceName,
            method: "getFlowFromMongoDB",
            flowId,
          },
          { ageHours: ageHours.toFixed(1) },
        );
        return null;
      }

      // Return the stored raw data
      return flowDoc.rawData as FlowObject;
    } catch (error: any) {
      EnhancedLogger.logError(error, {
        service: this.serviceName,
        method: "getFlowFromMongoDB",
        flowId,
      });
      return null;
    }
  }

  // Save flow data to MongoDB
  private async saveFlowToMongoDB(flowId: string, data: FlowObject): Promise<void> {
    try {
      if (!data) return;

      // Extract port relationship
      const portRel = data.resourceRelationship?.find((rel) => rel.resource?.["@referredType"] === "Port");

      // Extract chassis relationship
      const chassisRel = data.resourceRelationship?.find((rel) => rel.resource?.["@referredType"] === "Chassis");

      // Extract service type from characteristics
      const serviceTypeChar = data.resourceCharacteristics?.find((char) => char.name === "serviceType");

      await FlowModel.findOneAndUpdate(
        { flowId },
        {
          flowId,
          flowName: data.name,
          siteCode: data.place?.siteCode || "",
          portId: portRel?.resource?.id || "",
          chassisId: chassisRel?.resource?.id || "",
          serviceType: serviceTypeChar?.value || "UNKNOWN",
          resourceStatus: data.resourceStatus,
          isActive: true,
          lastSyncAt: new Date(),
          rawData: data, // Store complete response
        },
        { upsert: true, new: true },
      );
    } catch (error: any) {
      EnhancedLogger.logError(error, {
        service: this.serviceName,
        method: "savePortToMongoDB",
        flowId,
      });
    }
  }

  // Force refresh flow data (bypass cache)
  async refreshFlowData(flowId: string): Promise<FlowObject> {
    const methodName = "refreshFlowData";
    const context: LogContext = {
      service: this.serviceName,
      method: methodName,
      flowId,
    };

    const metrics = EnhancedLogger.startTimer("refresh_port_data", context);

    try {
      EnhancedLogger.logRequest(context);

      // Fetch fresh from API
      const apiData = await this.flowService.getFlow(flowId);

      // Update both caches
      await Promise.all([this.redisCache.cacheFlowData(flowId, apiData), this.saveFlowToMongoDB(flowId, apiData)]);

      EnhancedLogger.endTimer(metrics);
      EnhancedLogger.logResponse(context, true);
      return apiData;
    } catch (error) {
      EnhancedLogger.endTimer(metrics, false);
      EnhancedLogger.logError(error, context);
      throw error;
    }
  }

  /**
   * Clear flow cache from Redis and MongoDB, then fetch fresh from DNA
   * @param flowId - Flow ID to refresh
   * @returns Fresh flow data from DNA API
   */
  async clearAndRefreshFlow(flowId: string): Promise<FlowObject> {
    const comingFrom = "CachedFlowSvc [clearAndRefreshFlow]";

    try {
      Logger.info(`${comingFrom} - Clearing cache and fetching fresh data for flow ${flowId}`);

      // Step 1: Clear Redis cache
      await this.redisCache.invalidateFlowCache(flowId);
      Logger.info(`${comingFrom} - ✓ Redis cache cleared for flow ${flowId}`);

      // Step 2: Clear MongoDB
      await FlowModel.deleteOne({ flowId });
      Logger.info(`${comingFrom} - ✓ MongoDB record deleted for flow ${flowId}`);

      // Step 3: Fetch fresh from DNA API
      const freshData = await this.flowService.getFlow(flowId);
      Logger.info(`${comingFrom} - ✓ Fresh data fetched from DNA for flow ${flowId}`);

      // Step 4: Re-populate caches
      await Promise.all([this.redisCache.cacheFlowData(flowId, freshData), this.saveFlowToMongoDB(flowId, freshData)]);
      Logger.info(`${comingFrom} - ✓ Caches repopulated for flow ${flowId}`);

      return freshData;
    } catch (error: any) {
      Logger.error(`${comingFrom} - Error: ${error.message}`);
      throw error;
    }
  }

  /**
   * Clear specific flow cache (Redis + MongoDB)
   */
  async clearFlowCache(flowId: string): Promise<void> {
    const comingFrom = "CachedFlowSvc [clearFlowCache]";

    try {
      Logger.info(`${comingFrom} - Clearing cache for flow ${flowId}`);

      // Clear Redis
      await this.redisCache.invalidateFlowCache(flowId);

      // Clear MongoDB
      await FlowModel.deleteOne({ flowId });

      Logger.info(`${comingFrom} - ✓ Cache cleared for flow ${flowId}`);
    } catch (error: any) {
      Logger.error(`${comingFrom} - Error clearing flow cache: ${error.message}`);
      throw error;
    }
  }

  /**
   * Invalidate all flows for a specific port
   */
  async invalidatePortFlows(portId: string): Promise<void> {
    const comingFrom = "CachedFlowSvc [invalidatePortFlows]";

    try {
      Logger.info(`${comingFrom} - Invalidating all flows for port ${portId}`);

      // Invalidate Redis cache
      await this.redisCache.invalidatePortFlowCache(portId);

      // Invalidate MongoDB
      await FlowModel.updateMany({ portId, isActive: true }, { isActive: false, lastSyncAt: new Date() });

      Logger.info(`${comingFrom} - ✓ Invalidated flows for port ${portId}`);
    } catch (error: any) {
      Logger.error(`${comingFrom} - Error invalidating port flows: ${error.message}`);
      throw error;
    }
  }

  /**
   * Invalidate all flows for a specific site
   */
  async invalidateSiteFlows(siteCode: string): Promise<void> {
    const comingFrom = "CachedFlowSvc [invalidateSiteFlows]";

    try {
      Logger.info(`${comingFrom} - Invalidating all flows for site ${siteCode}`);

      // Invalidate Redis cache
      await this.redisCache.invalidateSiteFlowCache(siteCode);

      // Invalidate MongoDB
      await FlowModel.updateMany({ siteCode, isActive: true }, { isActive: false, lastSyncAt: new Date() });

      Logger.info(`${comingFrom} - ✓ Invalidated flows for site ${siteCode}`);
    } catch (error: any) {
      Logger.error(`${comingFrom} - Error invalidating site flows: ${error.message}`);
      throw error;
    }
  }

  /**
   * Get cache statistics for flows
   */
  async getCacheStatistics(): Promise<any> {
    const comingFrom = "CachedFlowSvc [getCacheStatistics]";

    try {
      const [redisStats, mongoCount] = await Promise.all([
        this.redisCache.getCacheStats(),
        FlowModel.countDocuments({ isActive: true }),
      ]);

      return {
        redis: redisStats,
        mongodb: {
          activeFlows: mongoCount,
        },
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
}
