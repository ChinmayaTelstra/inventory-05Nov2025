import { Service } from "typedi";
import { Logger } from "@gmnsrv/common";
import { portSvc } from "@port/services/portSvc";
import { PortDetails } from "@port/models/iPort";
import { Port as PortModel } from "@shared/database/models";
import { RedisPortCache } from "@shared/cache/redisPortCache";
import { PORT_PATTERNS } from "@portWorkflow/portWorkflowApi";
import { EnhancedLogger, LogContext } from "@shared/utils/loggerUtils";

/**
 * api/port/services/cachedPortSvc.ts
 * Uses dedicated RedisPortCache with EnhancedLogger
 */

@Service()
export class CachedPortSvc {
  // Class-level service name for consistent logging
  private readonly serviceName = "CachedPortSvc";
  private redisCache: RedisPortCache;

  constructor(private portService: portSvc) {
    // Initialize dedicated Redis cache for ports
    this.redisCache = new RedisPortCache();
  }

  // Get Port details with 3-tier caching
  async getPort(portId: string): Promise<PortDetails> {
    const methodName = "getPort";
    const context: LogContext = {
      service: this.serviceName,
      method: methodName,
      portId,
    };

    const overallMetrics = EnhancedLogger.startTimer("getPort_3tier_cache", context);

    try {
      // 1. Check Redis Cache first
      const redisMetrics = EnhancedLogger.startTimer("redis_lookup", context);
      const cachedData = await this.redisCache.getCachedPortData(portId);
      EnhancedLogger.endTimer(redisMetrics);

      if (cachedData) {
        EnhancedLogger.logCacheOperation("HIT", "Redis", portId, Date.now() - redisMetrics.startTime);
        EnhancedLogger.endTimer(overallMetrics);
        return cachedData.data;
      }

      EnhancedLogger.logCacheOperation("MISS", "Redis", portId);

      // 2. Check MongoDB
      const mongoMetrics = EnhancedLogger.startTimer("mongodb_lookup", context);
      const mongoData = await this.getPortFromMongoDB(portId);
      EnhancedLogger.endTimer(mongoMetrics);

      if (mongoData) {
        EnhancedLogger.logCacheOperation("HIT", "MongoDB", portId, Date.now() - mongoMetrics.startTime);

        // Re-populate Redis cache
        await this.redisCache.cachePortData(portId, mongoData);
        EnhancedLogger.logCacheOperation("SET", "Redis", portId);

        EnhancedLogger.endTimer(overallMetrics);
        return mongoData;
      }

      EnhancedLogger.logCacheOperation("MISS", "MongoDB", portId);

      // 3. Fetch from DNA API
      const apiMetrics = EnhancedLogger.startTimer("dna_api_lookup", context);
      const apiData = await this.portService.getPort(portId);
      EnhancedLogger.endTimer(apiMetrics);

      EnhancedLogger.logCacheOperation("HIT", "API", portId, Date.now() - apiMetrics.startTime);

      // Cache in both Redis and MongoDB
      await Promise.all([
        this.redisCache
          .cachePortData(portId, apiData)
          .then(() => EnhancedLogger.logCacheOperation("SET", "Redis", portId)),
        this.savePortToMongoDB(portId, apiData).then(() => EnhancedLogger.logCacheOperation("SET", "MongoDB", portId)),
      ]);

      EnhancedLogger.endTimer(overallMetrics);
      return apiData;
    } catch (error: any) {
      EnhancedLogger.endTimer(overallMetrics, false);
      EnhancedLogger.logError(error, context);
      throw error;
    }
  }

  private async getPortFromMongoDB(portId: string): Promise<PortDetails | null> {
    try {
      const portDoc = await PortModel.findOne({
        portId,
        isActive: true,
      }).lean();

      if (!portDoc || !portDoc.rawData) {
        return null;
      }

      // Check freshness (24 hours)
      const ageMs = Date.now() - portDoc.lastSyncAt.getTime();
      const ageHours = ageMs / (1000 * 60 * 60);

      if (ageHours > 24) {
        EnhancedLogger.debug(
          "MongoDB data is stale",
          {
            service: this.serviceName,
            method: "getPortFromMongoDB",
            portId,
          },
          { ageHours: ageHours.toFixed(1) },
        );
        return null;
      }

      // Return the first item if it's an array, or the data directly
      const rawData = portDoc.rawData;
      return Array.isArray(rawData) ? rawData[0] : rawData;
    } catch (error: any) {
      EnhancedLogger.logError(error, {
        service: this.serviceName,
        method: "getPortFromMongoDB",
        portId,
      });
      return null;
    }
  }

  private async savePortToMongoDB(portId: string, data: PortDetails): Promise<void> {
    try {
      if (!data) return;

      const portDetails = data;
      const portName = portDetails.name || "";

      // Extract metadata
      const direction = this.extractDirection(portName);
      const hitlessCapability = portName.includes(PORT_PATTERNS.HITLESS) ? "Hitless" : "Non-Hitless";
      const path = this.extractPathFromPort(portDetails);

      // Extract IDs from relationships
      const slotRel = portDetails.resourceRelationship?.find((rel: any) => rel.resource?.["@referredType"] === "Slot");
      const chassisRel = portDetails.resourceRelationship?.find(
        (rel: any) => rel.resource?.["@referredType"] === "Chassis",
      );

      await PortModel.findOneAndUpdate(
        { portId },
        {
          portId,
          portName,
          slotId: slotRel?.resource?.id || "",
          chassisId: chassisRel?.resource?.id || "",
          siteCode: portDetails.place?.siteCode || "",
          path,
          direction,
          signalType: "UNKNOWN", // Need slot info to determine Signal type supported by port
          hitlessCapability,
          isActive: true,
          lastSyncAt: new Date(),
          rawData: data, // Store as single object, not array
          // TODO - Validate the No of Flows for a Port
          totalFlows:
            portDetails.resourceRelationship?.filter((rel: any) => rel.resource?.["@referredType"] === "Flow").length ||
            0,
        },
        { upsert: true, new: true },
      );
    } catch (error: any) {
      EnhancedLogger.logError(error, {
        service: this.serviceName,
        method: "savePortToMongoDB",
        portId,
      });
    }
  }

  // Extract direction from Port name
  private extractDirection(
    portName: string,
  ): "primaryIngress" | "primaryEgress" | "secondaryIngress" | "secondaryEgress" {
    if (portName.includes(PORT_PATTERNS.TX)) {
      return "primaryIngress";
    } else if (portName.includes(PORT_PATTERNS.RX)) {
      return "primaryEgress";
    }
    return "primaryIngress";
  }

  // Extract path from Port details
  private extractPathFromPort(port: PortDetails): "A" | "B" {
    const chassisRel = port.resourceRelationship?.find((rel: any) => rel.resource?.["@referredType"] === "Chassis");

    if (chassisRel?.resource?.name) {
      const chassisName = chassisRel.resource.name;
      if (chassisName.endsWith("A")) return "A";
      if (chassisName.endsWith("B")) return "B";
    }

    // Check port name patterns
    const portName = port.name || "";
    if (portName.includes(".A.")) return "A";
    if (portName.includes(".B.")) return "B";

    return "A";
  }

  /**
   * Force refresh Port data (bypass cache)
   */
  async refreshPortData(portId: string): Promise<PortDetails> {
    const methodName = "refreshPortData";
    const context: LogContext = {
      service: this.serviceName,
      method: methodName,
      portId,
    };

    const metrics = EnhancedLogger.startTimer("refresh_port_data", context);

    try {
      EnhancedLogger.logRequest(context);

      // Fetch fresh from API
      const apiData = await this.portService.getPort(portId);

      // Update both caches
      await Promise.all([this.redisCache.cachePortData(portId, apiData), this.savePortToMongoDB(portId, apiData)]);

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
   * Clear port cache from Redis and MongoDB, then fetch fresh from DNA
   * @param portId - Port ID to refresh
   * @returns Fresh port data from DNA API
   */
  async clearAndRefreshPort(portId: string): Promise<PortDetails> {
    const comingFrom = "CachedPortSvc [clearAndRefreshPort]";

    try {
      Logger.info(`${comingFrom} - Clearing cache and fetching fresh data for slot ${portId}`);

      // Step 1: Clear Redis cache
      await this.redisCache.invalidateSlotCache(portId);
      Logger.info(`${comingFrom} - * Redis cache cleared for slot ${portId}`);

      // Step 2: Clear MongoDB
      await PortModel.deleteOne({ portId });
      Logger.info(`${comingFrom} - * MongoDB record deleted for slot ${portId}`);

      // Step 3: Fetch fresh from DNA API
      const freshData = await this.portService.getPort(portId);
      Logger.info(`${comingFrom} - * Fresh data fetched from DNA for slot ${portId}`);

      // Step 4: Re-populate caches
      await Promise.all([this.redisCache.cachePortData(portId, freshData), this.savePortToMongoDB(portId, freshData)]);
      Logger.info(`${comingFrom} - * Caches repopulated for slot ${portId}`);

      return freshData;
    } catch (error: any) {
      Logger.error(`${comingFrom} - Error: ${error.message}`);
      throw error;
    }
  }

  /**
   * Clear specific slot cache (Redis + MongoDB)
   */
  async clearPortCache(portId: string): Promise<void> {
    const comingFrom = "CachedPortSvc [clearPortCache]";

    try {
      Logger.info(`${comingFrom} - Clearing cache for port ${portId}`);

      // Clear Redis
      await this.redisCache.invalidateSlotCache(portId);

      // Clear MongoDB
      await PortModel.deleteOne({ portId });

      Logger.info(`${comingFrom} - * Cache cleared for slot ${portId}`);
    } catch (error: any) {
      Logger.error(`${comingFrom} - Error clearing slot cache: ${error.message}`);
      throw error;
    }
  }

  /**
   * Get cache statistics for ports
   */
  async getCacheStatistics(): Promise<any> {
    const comingFrom = "CachedPortSvc [getCacheStatistics]";

    try {
      const [redisStats, mongoCount] = await Promise.all([
        this.redisCache.getCacheStats(),
        PortModel.countDocuments({ isActive: true }),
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
