// api/shared/events/cache-event-integration.ts
// Integration between NATS events and cache services

import { EventBus } from "@shared/events/event-bus";
import { RedisResourceCache } from "@shared/cache/redisResourceCache";
import { PortDataSyncService } from "@shared/sync/portDataSyncService";
import { ScheduledSyncService } from "@shared/sync/scheduledSyncService";
import { Logger } from "@gmnsrv/common";

export class CacheEventIntegration {
  private eventBus: EventBus;
  private redisCache: RedisResourceCache;
  // @ts-ignore
  private syncService: PortDataSyncService;
  private scheduledSync: ScheduledSyncService;

  constructor(
    eventBus: EventBus,
    redisCache: RedisResourceCache,
    syncService: PortDataSyncService,
    scheduledSync: ScheduledSyncService,
  ) {
    this.eventBus = eventBus;
    this.redisCache = redisCache;
    this.syncService = syncService;
    this.scheduledSync = scheduledSync;
  }

  // Enhanced cache invalidation with event publishing
  async invalidateCacheWithEvent(
    siteCode: string,
    reason: "manual" | "scheduled" | "stale" | "error",
    userId?: string,
    path?: "A" | "B",
    // direction?: 'Ingress' | 'Egress'
    direction?: "primaryIngress" | "primaryEgress" | "secondaryIngress" | "secondaryEgress",
  ): Promise<void> {
    const comingFrom = "CacheEventIntegration [invalidateCacheWithEvent]";

    try {
      // Invalidate the cache
      await this.redisCache.invalidateSiteCache(siteCode);

      // Publish event for other services
      await this.eventBus.publishCacheInvalidated({
        siteCode,
        path,
        direction,
        reason,
        userId,
      });

      Logger.info(`${comingFrom} - Cache invalidated and event published for ${siteCode}`);
    } catch (error: any) {
      Logger.error(`${comingFrom} - Error invalidating cache with event: ${error.message}`);
      throw error;
    }
  }

  // Enhanced sync job with event publishing
  async triggerSyncWithEvents(
    siteCode: string,
    jobType: "manual" | "scheduled_daily" | "scheduled_weekly" | "scheduled_monthly",
    forceRefresh: boolean = false,
  ): Promise<string> {
    const comingFrom = "CacheEventIntegration [triggerSyncWithEvents]";

    try {
      const jobId = `${jobType}_${siteCode}_${Date.now()}`;

      // Publish job started event
      await this.eventBus.publishSyncJobStarted({
        jobId,
        siteCode,
        jobType,
        forceRefresh,
      });

      // Trigger the actual sync
      const actualJobId = await this.scheduledSync.triggerManualSync(siteCode, forceRefresh);

      Logger.info(`${comingFrom} - Sync job started with events: ${jobId}`);
      return actualJobId;
    } catch (error: any) {
      Logger.error(`${comingFrom} - Error triggering sync with events: ${error.message}`);
      throw error;
    }
  }

  // Enhanced port extraction with event publishing
  async extractPortsWithEvents(
    siteCode: string,
    path: "A" | "B",
    // direction: 'Ingress' | 'Egress',
    direction: "primaryIngress" | "primaryEgress" | "secondaryIngress" | "secondaryEgress",
    pathType: "single" | "dual",
    source: "dna_api" | "cache" | "mongodb",
    result: any,
    processingTimeMs: number,
    requestId?: string,
  ): Promise<void> {
    const comingFrom = "CacheEventIntegration [extractPortsWithEvents]";

    try {
      // Publish port extraction event
      await this.eventBus.publishPortDataExtracted({
        siteCode,
        path,
        direction,
        pathType,
        totalPorts: result.totalPorts || 0,
        chassisProcessed: result.chassisProcessed || [],
        processingTimeMs,
        source,
        requestId,
      });

      Logger.info(`${comingFrom} - Port extraction event published for ${siteCode}:${path}:${direction}`);
    } catch (error: any) {
      Logger.error(`${comingFrom} - Error publishing port extraction event: ${error.message}`);
    }
  }
}
