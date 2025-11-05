// api/extractPorts/services/enhancedExtractPortsSvc.ts
// Enhanced extraction service (if used by the cache endpoint) (NATS events can be added later)

import { Service } from "typedi";
import { Logger } from "@gmnsrv/common";
import { EventBus } from "@shared/events/event-bus";
import { CachedExtractPortsSvc } from "@extractPorts/services/cachedExtractPortsSvc";
import { CacheEventIntegration } from "@shared/events/cache-event-integration";
import { PortWorkflowRequest, PortWorkflowResponse, ProgressCallback } from "@portWorkflow/models/iPortWorkflow";

// Add @Service() decorator
@Service()
export class EnhancedExtractPortsSvc extends CachedExtractPortsSvc {
  public eventBus?: EventBus;
  public cacheEventIntegration?: CacheEventIntegration;
  private natsEnabled: boolean = false;

  // Initialize event integration (optional)
  initializeEventIntegration(eventBus: EventBus, cacheEventIntegration: CacheEventIntegration) {
    this.eventBus = eventBus;
    this.cacheEventIntegration = cacheEventIntegration;
    this.natsEnabled = true;
    Logger.info("EnhancedExtractPortsSvc - NATS event integration initialized");
  }

  // Override extractPortsWithProgress - Focus on caching first
  async extractPortsWithProgress(
    request: PortWorkflowRequest,
    progressCallback: ProgressCallback,
  ): Promise<PortWorkflowResponse> {
    const comingFrom = "EnhancedExtractPortsSvc [extractPortsWithProgress]";
    const startTime = Date.now();

    try {
      // Call parent implementation (handles all caching logic)
      const result = await super.extractPortsWithProgress(request, progressCallback);

      // OPTIONAL: Publish NATS events if enabled (non-blocking)
      if (this.natsEnabled && this.cacheEventIntegration && result.success) {
        // Fire and forget - don't wait for NATS
        this.publishEventAsync(request, result, startTime).catch((error) => {
          Logger.warn(`${comingFrom} - NATS event publishing failed (non-critical): ${error.message}`);
        });
      }

      return result;
    } catch (error: any) {
      Logger.error(`${comingFrom} - Extraction failed: ${error.message}`);
      throw error;
    }
  }

  // Async event publishing (non-blocking)
  private async publishEventAsync(
    request: PortWorkflowRequest,
    result: PortWorkflowResponse,
    startTime: number,
  ): Promise<void> {
    const comingFrom = "EnhancedExtractPortsSvc [publishEventAsync]";

    try {
      if (!this.cacheEventIntegration || !result.data) return;

      const processingTime = Date.now() - startTime;

      // Determine data source based on processing time
      let dataSource: "dna_api" | "cache" | "mongodb";
      if (processingTime < 500) {
        dataSource = "cache"; // Very fast = Redis
      } else if (processingTime < 3000) {
        dataSource = "mongodb"; // Moderately fast = MongoDB
      } else {
        dataSource = "dna_api"; // Slow = DNA API
      }

      Logger.info(`${comingFrom} - Publishing event: source=${dataSource}, time=${processingTime}ms`);

      await this.cacheEventIntegration.extractPortsWithEvents(
        request.siteCode,
        request.path,
        request.direction,
        request.pathType || "single",
        dataSource,
        result.data,
        processingTime,
      );
    } catch (error: any) {
      // Don't throw - this is non-critical
      Logger.error(`${comingFrom} - Event publishing error: ${error.message}`);
    }
  }

  // Override invalidateCache - simpler version
  async invalidateCache(siteCode: string, userId?: string): Promise<void> {
    const comingFrom = "EnhancedExtractPortsSvc [invalidateCache]";

    try {
      // Always invalidate cache
      await super.invalidateCache(siteCode);

      // OPTIONAL: Publish NATS event if enabled
      if (this.natsEnabled && this.cacheEventIntegration) {
        this.cacheEventIntegration.invalidateCacheWithEvent(siteCode, "manual", userId).catch((error) => {
          Logger.warn(`${comingFrom} - NATS event failed (non-critical): ${error.message}`);
        });
      }
    } catch (error: any) {
      Logger.error(`${comingFrom} - Cache invalidation failed: ${error.message}`);
      throw error;
    }
  }
}
