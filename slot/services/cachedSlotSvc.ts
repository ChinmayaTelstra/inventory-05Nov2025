import { Service } from "typedi";
import { EnhancedLogger, LogContext } from "@shared/utils/loggerUtils";
import { slotSvc } from "@slot/services/slotSvc";
import { SlotDetails } from "@slot/models/iSlot";
import { Slot as SlotModel } from "@shared/database/models";
import { RedisSlotCache } from "@shared/cache/redisSlotCache";
import { Logger } from "@gmnsrv/common";

/**
 * api/slot/services/cachedSlotSvc.ts
 * Uses dedicated RedisSlotCache with EnhancedLogger
 */

@Service()
export class CachedSlotSvc {
  // Class-level service name for consistent logging
  private readonly serviceName = "CachedSlotSvc";
  private redisCache: RedisSlotCache;

  constructor(private slotService: slotSvc) {
    // Initialize dedicated Redis cache for slots
    this.redisCache = new RedisSlotCache();
  }

  /**
   * Get slot details with 3-tier caching
   */
  async getSlot(slotId: string): Promise<SlotDetails> {
    const methodName = "getSlot";
    const context: LogContext = {
      service: this.serviceName,
      method: methodName,
      slotId,
    };

    const overallMetrics = EnhancedLogger.startTimer("getSlot_3tier_cache", context);

    try {
      // 1. Check Redis cache first
      const redisMetrics = EnhancedLogger.startTimer("redis_lookup", context);
      const cachedData = await this.redisCache.getCachedSlotData(slotId);
      EnhancedLogger.endTimer(redisMetrics);

      if (cachedData) {
        EnhancedLogger.logCacheOperation("HIT", "Redis", slotId, Date.now() - redisMetrics.startTime);
        EnhancedLogger.endTimer(overallMetrics);
        return cachedData.data;
      }

      EnhancedLogger.logCacheOperation("MISS", "Redis", slotId);

      // 2. Check MongoDB
      const mongoMetrics = EnhancedLogger.startTimer("mongodb_lookup", context);
      const mongoData = await this.getSlotFromMongoDB(slotId);
      EnhancedLogger.endTimer(mongoMetrics);

      if (mongoData) {
        EnhancedLogger.logCacheOperation("HIT", "MongoDB", slotId, Date.now() - mongoMetrics.startTime);

        // Re-populate Redis cache
        await this.redisCache.cacheSlotData(slotId, mongoData);
        EnhancedLogger.logCacheOperation("SET", "Redis", slotId);

        EnhancedLogger.endTimer(overallMetrics);
        return mongoData;
      }

      EnhancedLogger.logCacheOperation("MISS", "MongoDB", slotId);

      // 3. Fetch from DNA API
      const apiMetrics = EnhancedLogger.startTimer("dna_api_lookup", context);
      const apiData = await this.slotService.getSlot(slotId);
      EnhancedLogger.endTimer(apiMetrics);

      EnhancedLogger.logCacheOperation("HIT", "API", slotId, Date.now() - apiMetrics.startTime);

      // Cache in both Redis and MongoDB
      await Promise.all([
        this.redisCache
          .cacheSlotData(slotId, apiData)
          .then(() => EnhancedLogger.logCacheOperation("SET", "Redis", slotId)),
        this.saveSlotToMongoDB(slotId, apiData).then(() => EnhancedLogger.logCacheOperation("SET", "MongoDB", slotId)),
      ]);

      EnhancedLogger.endTimer(overallMetrics);
      return apiData;
    } catch (error: any) {
      EnhancedLogger.endTimer(overallMetrics, false);
      EnhancedLogger.logError(error, context);
      throw error;
    }
  }

  private async getSlotFromMongoDB(slotId: string): Promise<SlotDetails | null> {
    try {
      const slotDoc = await SlotModel.findOne({
        slotId,
        isActive: true,
      }).lean();

      if (!slotDoc || !slotDoc.rawData) {
        return null;
      }

      // Check freshness (24 hours)
      const ageMs = Date.now() - slotDoc.lastSyncAt.getTime();
      const ageHours = ageMs / (1000 * 60 * 60);

      if (ageHours > 24) {
        EnhancedLogger.debug(
          "MongoDB data is stale",
          {
            service: this.serviceName,
            method: "getSlotFromMongoDB",
            slotId,
          },
          { ageHours: ageHours.toFixed(1) },
        );
        return null;
      }

      // Return the first item if it's an array, or the data directly
      const rawData = slotDoc.rawData;
      return Array.isArray(rawData) ? rawData[0] : rawData;
    } catch (error: any) {
      EnhancedLogger.logError(error, {
        service: this.serviceName,
        method: "getSlotFromMongoDB",
        slotId,
      });
      return null;
    }
  }

  private async saveSlotToMongoDB(slotId: string, data: SlotDetails): Promise<void> {
    try {
      if (!data) return;

      const slotDetails = data;
      const slotName = slotDetails.name || "";

      // Extract signal type from resourceLookup
      const productGroupLookup = slotDetails.resourceLookup?.find(
        (lookup: any) => lookup.referenceType === "GMN_CRD_PRD_GRP",
      );

      let signalType: "VIP" | "SDI" | "ASI" | "UNKNOWN" = "UNKNOWN";
      if (productGroupLookup?.value?.includes("aperi-app-natfw-1g")) {
        signalType = "VIP";
      } else if (productGroupLookup?.value?.toLowerCase().includes("sdi")) {
        signalType = "SDI";
      } else if (productGroupLookup?.value?.toLowerCase().includes("asi")) {
        signalType = "ASI";
      }

      await SlotModel.findOneAndUpdate(
        { slotId },
        {
          slotId,
          slotName,
          chassisId:
            slotDetails.resourceRelationship?.find((rel: any) => rel.resource?.["@referredType"] === "Chassis")
              ?.resource?.id || "",
          siteCode: slotDetails.place?.siteCode || "",
          path: this.extractPathFromSlot(slotDetails),
          signalType,
          isActive: true,
          lastSyncAt: new Date(),
          rawData: data, // Store as single object, not array
          totalPorts:
            slotDetails.resourceRelationship?.filter((rel: any) => rel.resource?.["@referredType"] === "Port").length ||
            0,
        },
        { upsert: true, new: true },
      );
    } catch (error: any) {
      EnhancedLogger.logError(error, {
        service: this.serviceName,
        method: "savePortToMongoDB",
        slotId,
      });
    }
  }

  // Extract Path/Ring from chassisName name
  private extractPathFromSlot(slot: SlotDetails): "A" | "B" {
    // Extract from chassis relationship
    const chassisRel = slot.resourceRelationship?.find((rel: any) => rel.resource?.["@referredType"] === "Chassis");

    if (chassisRel?.resource?.name) {
      const chassisName = chassisRel.resource.name;
      if (chassisName.endsWith("A")) return "A";
      if (chassisName.endsWith("B")) return "B";
    }

    return "A";
  }

  /**
   * Force refresh Slot data (bypass cache)
   */
  async refreshSlotData(slotId: string): Promise<SlotDetails> {
    const methodName = "refreshPortData";
    const context: LogContext = {
      service: this.serviceName,
      method: methodName,
      slotId,
    };

    const metrics = EnhancedLogger.startTimer("refresh_port_data", context);
    try {
      EnhancedLogger.logRequest(context);

      // Fetch fresh from API
      const apiData = await this.slotService.getSlot(slotId);

      // Update both caches
      await Promise.all([this.redisCache.cacheSlotData(slotId, apiData), this.saveSlotToMongoDB(slotId, apiData)]);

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
   * Clear slot cache from Redis and MongoDB, then fetch fresh from DNA
   * @param slotId - Slot ID to refresh
   * @returns Fresh slot data from DNA API
   */
  async clearAndRefreshSlot(slotId: string): Promise<SlotDetails> {
    const comingFrom = "CachedSlotSvc [clearAndRefreshSlot]";

    try {
      Logger.info(`${comingFrom} - Clearing cache and fetching fresh data for slot ${slotId}`);

      // Step 1: Clear Redis cache
      await this.redisCache.invalidateSlotCache(slotId);
      Logger.info(`${comingFrom} - * Redis cache cleared for slot ${slotId}`);

      // Step 2: Clear MongoDB
      await SlotModel.deleteOne({ slotId });
      Logger.info(`${comingFrom} - * MongoDB record deleted for slot ${slotId}`);

      // Step 3: Fetch fresh from DNA API
      const freshData = await this.slotService.getSlot(slotId);
      Logger.info(`${comingFrom} - * Fresh data fetched from DNA for slot ${slotId}`);

      // Step 4: Re-populate caches
      await Promise.all([this.redisCache.cacheSlotData(slotId, freshData), this.saveSlotToMongoDB(slotId, freshData)]);
      Logger.info(`${comingFrom} - * Caches repopulated for slot ${slotId}`);

      return freshData;
    } catch (error: any) {
      Logger.error(`${comingFrom} - Error: ${error.message}`);
      throw error;
    }
  }

  /**
   * Clear specific slot cache (Redis + MongoDB)
   */
  async clearSlotCache(slotId: string): Promise<void> {
    const comingFrom = "CachedSlotSvc [clearSlotCache]";

    try {
      Logger.info(`${comingFrom} - Clearing cache for slot ${slotId}`);

      // Clear Redis
      await this.redisCache.invalidateSlotCache(slotId);

      // Clear MongoDB
      await SlotModel.deleteOne({ slotId });

      Logger.info(`${comingFrom} - * Cache cleared for slot ${slotId}`);
    } catch (error: any) {
      Logger.error(`${comingFrom} - Error clearing slot cache: ${error.message}`);
      throw error;
    }
  }
}
