```typescript
import { Service } from "typedi";
import { EnhancedLogger, LogContext } from "@shared/utils/loggerUtils";
import { {Resource}Model } from "@shared/database/models";
import { {resource}Svc } from "@{resource}/services/{resource}Svc";
import { {Resource}Details } from "@{resource}/models/i{Resource}";
import { Redis{Resource}Cache } from "@shared/cache/redis{Resource}Cache";

/**
 * api/{resource}/services/cached{Resource}Svc.ts
 * Standard Template (For all Modules)
 * Cached service implementation with 3-tier caching:
 * - Tier 1: Redis (hot cache) - 2-10ms
 * - Tier 2: MongoDB (warm cache) - 10-50ms
 * - Tier 3: DNA API (cold) - 200-500ms
 */

@Service()
export class Cached{Resource}Svc {
  // ✅ NEW: Class-level service name
  private readonly serviceName = "Cached{Resource}Svc";
  private redisCache: Redis{Resource}Cache;

  constructor(private {resource}Service: {resource}Svc) {
    this.redisCache = new Redis{Resource}Cache();
  }

  /**
   * Get {resource} details with 3-tier caching
   */
  async get{Resource}(or get{Resource}IdExecuter)({resource}Id: string): Promise<{Resource}Details (or array)> {
    // ✅ NEW: Method-level method name
    const methodName = "get{Resource}";

    // ✅ NEW: Create context with class-level service name
    const context: LogContext = {
      service: this.serviceName,
      method: methodName,
      {resource}Id,  // or portId, slotId, etc.
    };

    const overallMetrics = EnhancedLogger.startTimer("get{Resource}_3tier_cache", context);

    try {
      // Tier 1: Redis Cache
      const redisMetrics = EnhancedLogger.startTimer("redis_lookup", context);
      const cachedData = await this.redisCache.getCached{Resource}Data({resource}Id);
      EnhancedLogger.endTimer(redisMetrics);

      if (cachedData) {
        EnhancedLogger.logCacheOperation("HIT", "Redis", {resource}Id, Date.now() - redisMetrics.startTime);
        EnhancedLogger.endTimer(overallMetrics);
        return cachedData.data;
      }

      EnhancedLogger.logCacheOperation("MISS", "Redis", {resource}Id);

      // Tier 2: MongoDB
      const mongoMetrics = EnhancedLogger.startTimer("mongodb_lookup", context);
      const mongoData = await this.get{Resource}FromMongoDB({resource}Id);
      EnhancedLogger.endTimer(mongoMetrics);

      if (mongoData) {
        EnhancedLogger.logCacheOperation("HIT", "MongoDB", {resource}Id, Date.now() - mongoMetrics.startTime);

        // Re-populate Redis
        await this.redisCache.cache{Resource}Data({resource}Id, mongoData);
        EnhancedLogger.logCacheOperation("SET", "Redis", {resource}Id);

        EnhancedLogger.endTimer(overallMetrics);
        return mongoData;
      }

      EnhancedLogger.logCacheOperation("MISS", "MongoDB", {resource}Id);

      // Tier 3: DNA API
      const apiMetrics = EnhancedLogger.startTimer("dna_api_lookup", context);
      const apiData = await this.{resource}Service.get{Resource}({resource}Id);
      EnhancedLogger.endTimer(apiMetrics);

      EnhancedLogger.logCacheOperation("HIT", "API", {resource}Id, Date.now() - apiMetrics.startTime);

      // Cache in both tiers
      await Promise.all([
        this.redisCache.cache{Resource}Data({resource}Id, apiData)
          .then(() => EnhancedLogger.logCacheOperation("SET", "Redis", {resource}Id)),
        this.save{Resource}ToMongoDB({resource}Id, apiData)
          .then(() => EnhancedLogger.logCacheOperation("SET", "MongoDB", {resource}Id)),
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
   * Get {resource} from MongoDB with freshness check
   */
  private async get{Resource}FromMongoDB({resource}Id: string): Promise<{Resource}Details | null> {
    const methodName = "get{Resource}FromMongoDB";
    const context: LogContext = {
      service: this.serviceName,
      method: methodName,
      {resource}Id,
    };

    try {
      const doc = await {Resource}Model.findOne({ {resource}Id, isActive: true }).lean();

      if (!doc || !doc.rawData) {
        EnhancedLogger.debug("No data found", context);
        return null;
      }

      // Check freshness (24 hours)
      const ageMs = Date.now() - doc.lastSyncAt.getTime();
      const ageHours = ageMs / (1000 * 60 * 60);

      if (ageHours > 24) {
        EnhancedLogger.debug("MongoDB data is stale", context, { ageHours: ageHours.toFixed(1) });
        return null;
      }

      // Return appropriate format (array or single object based on module)
      const rawData = doc.rawData;
      return Array.isArray(rawData) ? rawData[0] : rawData;

    } catch (error: any) {
      EnhancedLogger.logError(error, context);
      return null;
    }
  }

  /**
   * Save {resource} data to MongoDB
   */
  private async save{Resource}ToMongoDB({resource}Id: string, data: {Resource}Details): Promise<void> {
    const methodName = "save{Resource}ToMongoDB";
    const context: LogContext = {
      service: this.serviceName,
      method: methodName,
      {resource}Id,
    };

    try {
      if (!data) {
        EnhancedLogger.debug("No data to save", context);
        return;
      }

      // Module-specific field extraction and saving logic
      // KEEP AS-IS - Don't change business logic

      await {Resource}Model.findOneAndUpdate(
        { {resource}Id },
        {
          // ... module-specific fields
          isActive: true,
          lastSyncAt: new Date(),
          rawData: data,
        },
        { upsert: true, new: true }
      );

    } catch (error: any) {
      EnhancedLogger.logError(error, context);
      // Don't throw - caching errors shouldn't break flow
    }
  }

  /**
   * Force refresh {resource} data (bypass cache)
   */
  async refresh{Resource}Data({resource}Id: string): Promise<{Resource}Details> {
    const methodName = "refresh{Resource}Data";
    const context: LogContext = {
      service: this.serviceName,
      method: methodName,
      {resource}Id,
    };

    const metrics = EnhancedLogger.startTimer("refresh_{resource}_data", context);

    try {
      EnhancedLogger.logRequest(context);

      const apiData = await this.{resource}Service.get{Resource}({resource}Id);

      await Promise.all([
        this.redisCache.cache{Resource}Data({resource}Id, apiData),
        this.save{Resource}ToMongoDB({resource}Id, apiData),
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
}
```
