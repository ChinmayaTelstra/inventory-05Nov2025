import { Service } from "typedi";
import { EnhancedLogger, LogContext } from "@shared/utils/loggerUtils";
import { Chassis as ChassisModel, Chassis } from "@shared/database/models";
import { chassisSvc } from "@chassis/services/chassisSvc";
import { ChassisDetails } from "@chassis/models/iChassis";
import { RedisChassisCache } from "@shared/cache/redisChassisCache";
import { Logger } from "@gmnsrv/common";

/**
 * api/chassis/services/cachedChassisSvc.ts
 * Uses dedicated RedisChassisCache with EnhancedLogger
 */

@Service()
export class CachedChassisSvc {
  // Class-level service name for consistent logging
  private readonly serviceName = "CachedChassisSvc";
  private redisCache: RedisChassisCache;

  constructor(private chassisService: chassisSvc) {
    // Initialize dedicated Redis cache for chassis
    this.redisCache = new RedisChassisCache();
  }

  /**
   * Get chassis details with 3-tier caching:
   * 1. Redis (hot cache) - TTL 24 hours
   * 2. MongoDB (warm cache) - Persistent
   * 3. DNA API (cold) - Source of truth
   */
  async getChassisIdExecuter(chassisId: string): Promise<Array<ChassisDetails>> {
    const methodName = "getChassisIdExecuter";
    const context: LogContext = {
      service: this.serviceName,
      method: methodName,
      chassisId,
    };

    const overallMetrics = EnhancedLogger.startTimer("getChassis_3tier_cache", context);

    try {
      // 1. Check Redis cache first (hot cache)
      const redisMetrics = EnhancedLogger.startTimer("redis_lookup", context);
      const cachedData = await this.redisCache.getCachedChassisData(chassisId);
      EnhancedLogger.endTimer(redisMetrics);

      if (cachedData) {
        EnhancedLogger.logCacheOperation("HIT", "Redis", chassisId, Date.now() - redisMetrics.startTime);
        EnhancedLogger.endTimer(overallMetrics);
        return cachedData.data;
      }

      EnhancedLogger.logCacheOperation("MISS", "Redis", chassisId);

      // 2. Check MongoDB (warm cache)
      const mongoMetrics = EnhancedLogger.startTimer("mongodb_lookup", context);
      const mongoData = await this.getChassisFromMongoDB(chassisId);
      EnhancedLogger.endTimer(mongoMetrics);

      if (mongoData) {
        EnhancedLogger.logCacheOperation("HIT", "MongoDB", chassisId, Date.now() - mongoMetrics.startTime);

        // Re-populate Redis cache
        await this.redisCache.cacheChassisData(chassisId, mongoData);
        EnhancedLogger.logCacheOperation("SET", "Redis", chassisId);

        EnhancedLogger.endTimer(overallMetrics);
        return mongoData;
      }

      EnhancedLogger.logCacheOperation("MISS", "MongoDB", chassisId);

      // 3. Fetch from DNA API (cold storage)
      const apiMetrics = EnhancedLogger.startTimer("dna_api_lookup", context);
      const apiData = await this.chassisService.getChassisIdExecuter(chassisId);
      EnhancedLogger.endTimer(apiMetrics);

      EnhancedLogger.logCacheOperation("HIT", "API", chassisId, Date.now() - apiMetrics.startTime);

      // Cache in both Redis and MongoDB
      await Promise.all([
        this.redisCache
          .cacheChassisData(chassisId, apiData)
          .then(() => EnhancedLogger.logCacheOperation("SET", "Redis", chassisId)),
        this.saveChassisToMongoDB(chassisId, apiData).then(() =>
          EnhancedLogger.logCacheOperation("SET", "MongoDB", chassisId),
        ),
      ]);

      EnhancedLogger.endTimer(overallMetrics);
      return apiData;
    } catch (error: any) {
      EnhancedLogger.endTimer(overallMetrics, false);
      EnhancedLogger.logError(error, context);
      throw error;
    }
  }

  /**
   * Get chassis from MongoDB
   */
  private async getChassisFromMongoDB(chassisId: string): Promise<ChassisDetails[] | null> {
    const methodName = "getChassisFromMongoDB";
    const context: LogContext = {
      service: this.serviceName,
      method: methodName,
      chassisId,
    };

    try {
      const chassisDoc = await Chassis.findOne({
        chassisId,
        isActive: true,
      }).lean();

      if (!chassisDoc || !chassisDoc.rawData) {
        EnhancedLogger.debug("No data found", context);
        return null;
      }

      // Check data freshness (24 hours)
      const ageMs = Date.now() - chassisDoc.lastSyncAt.getTime();
      const ageHours = ageMs / (1000 * 60 * 60);

      if (ageHours > 24) {
        EnhancedLogger.debug("MongoDB data is stale", context, { ageHours: ageHours.toFixed(1) });
        return null;
      }

      // Return the stored raw data
      return chassisDoc.rawData as ChassisDetails[];
    } catch (error: any) {
      EnhancedLogger.logError(error, context);
      return null;
    }
  }

  /**
   * Save chassis data to MongoDB
   */
  private async saveChassisToMongoDB(chassisId: string, data: ChassisDetails[]): Promise<void> {
    const methodName = "saveChassisToMongoDB";
    const context: LogContext = {
      service: this.serviceName,
      method: methodName,
      chassisId,
    };

    try {
      if (!data || data.length === 0) {
        EnhancedLogger.debug("No data to save", context);
        return;
      }

      const chassisDetails = data[0]; // Usually single chassis details

      await Chassis.findOneAndUpdate(
        { chassisId },
        {
          chassisId,
          chassisName: chassisDetails.name,
          siteCode: chassisDetails.place?.siteCode || "",
          chassisType: chassisDetails.resourceSpecification?.[0]?.model || "",
          path: this.extractPathFromChassisName(chassisDetails.name),
          isActive: true,
          lastSyncAt: new Date(),
          rawData: data, // Store complete response
          // Update counts if needed
          totalSlots:
            chassisDetails.resourceRelationship?.filter((rel) => rel.resource?.["@referredType"] === "Slot").length ||
            0,
          totalPorts:
            chassisDetails.resourceRelationship?.filter((rel) => rel.resource?.["@referredType"] === "Port").length ||
            0,
        },
        { upsert: true, new: true },
      );
    } catch (error: any) {
      EnhancedLogger.logError(error, context);
      // Don't throw - caching errors shouldn't break the flow
    }
  }

  /**
   * Extract path from chassis name (e.g., "TGL-GDIH-A1105-1A" -> "A")
   */
  private extractPathFromChassisName(chassisName: string): "A" | "B" {
    if (!chassisName) return "A";

    // Check last character after last hyphen
    const parts = chassisName.split("-");
    const lastPart = parts[parts.length - 1];

    if (lastPart.endsWith("A")) return "A";
    if (lastPart.endsWith("B")) return "B";

    // Default to A
    return "A";
  }

  /**
   * Batch get chassis details with caching
   */
  async getBatchChassisDetails(chassisIds: string[]): Promise<Map<string, ChassisDetails[]>> {
    const methodName = "getBatchChassisDetails";
    const context: LogContext = {
      service: this.serviceName,
      method: methodName,
    };

    const results = new Map<string, ChassisDetails[]>();
    const uncachedIds: string[] = [];

    EnhancedLogger.debug(`Getting batch chassis details for ${chassisIds.length} chassis`, context);

    // 1. Check cache for all IDs
    for (const chassisId of chassisIds) {
      const cachedData = await this.redisCache.getCachedChassisData(chassisId);
      if (cachedData) {
        results.set(chassisId, cachedData.data);
      } else {
        uncachedIds.push(chassisId);
      }
    }

    EnhancedLogger.debug(`Cache hits: ${results.size}, misses: ${uncachedIds.length}`, context);

    // 2. Fetch uncached from MongoDB or API
    if (uncachedIds.length > 0) {
      const batchResults = await this.chassisService.getBatchChassisDetails(uncachedIds);

      // Cache the results
      for (const [chassisId, details] of batchResults) {
        results.set(chassisId, details);
        if (details.length > 0) {
          await Promise.all([
            this.redisCache.cacheChassisData(chassisId, details),
            this.saveChassisToMongoDB(chassisId, details),
          ]);
        }
      }
    }

    return results;
  }

  /**
   * Force refresh Chassis data (bypass cache)
   */
  async refreshChassisData(chassisId: string): Promise<ChassisDetails[]> {
    const methodName = "refreshChassisData";
    const context: LogContext = {
      service: this.serviceName,
      method: methodName,
      chassisId,
    };

    const metrics = EnhancedLogger.startTimer("refresh_chassis_data", context);

    try {
      EnhancedLogger.logRequest(context);

      // Fetch fresh from API
      const apiData = await this.chassisService.getChassisIdExecuter(chassisId);

      // Update both caches
      await Promise.all([
        this.redisCache.cacheChassisData(chassisId, apiData),
        this.saveChassisToMongoDB(chassisId, apiData),
      ]);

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
   * Clear chassis cache from Redis and MongoDB, then fetch fresh from DNA
   * @param chassisId - Chassis ID to refresh
   * @returns Fresh slot data from DNA API
   */
  async clearAndRefreshChassis(chassisId: string): Promise<ChassisDetails[]> {
    const comingFrom = "cachedChassisSvc [clearAndRefreshChassis]";

    try {
      Logger.info(`${comingFrom} - Clearing cache and fetching fresh data for chassis ${chassisId}`);

      // Step 1: Clear Redis cache
      await this.redisCache.invalidateChassisCache(chassisId);
      Logger.info(`${comingFrom} - * Redis cache cleared for chassis ${chassisId}`);

      // Step 2: Clear MongoDB
      await ChassisModel.deleteOne({ chassisId });
      Logger.info(`${comingFrom} - * MongoDB record deleted for chassis ${chassisId}`);

      // Step 3: Fetch fresh from DNA API
      const freshData = await this.chassisService.getChassisIdExecuter(chassisId);
      Logger.info(`${comingFrom} - * Fresh data fetched from DNA for chassis ${chassisId}`);

      // Step 4: Re-populate caches
      await Promise.all([
        this.redisCache.cacheChassisData(chassisId, freshData),
        this.saveChassisToMongoDB(chassisId, freshData),
      ]);
      Logger.info(`${comingFrom} - * Caches repopulated for slot ${chassisId}`);

      return freshData;
    } catch (error: any) {
      Logger.error(`${comingFrom} - Error: ${error.message}`);
      throw error;
    }
  }

  /**
   * Clear specific chassis cache (Redis + MongoDB)
   */
  async clearChassisCache(chassisId: string): Promise<void> {
    const comingFrom = "cachedChassisSvc [clearChassisCache]";

    try {
      Logger.info(`${comingFrom} - Clearing cache for chassis ${chassisId}`);

      // Clear Redis
      await this.redisCache.invalidateChassisCache(chassisId);

      // Clear MongoDB
      await ChassisModel.deleteOne({ chassisId });

      Logger.info(`${comingFrom} - * Cache cleared for chassis ${chassisId}`);
    } catch (error: any) {
      Logger.error(`${comingFrom} - Error clearing chassis cache: ${error.message}`);
      throw error;
    }
  }
}
