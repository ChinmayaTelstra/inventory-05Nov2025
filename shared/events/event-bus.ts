// api/shared/events/event-bus.ts
// Event Bus Service for easier event management

import { Stan } from "node-nats-streaming";
import { Logger } from "@gmnsrv/common";
import { CacheInvalidatedPublisher } from "@shared/events/publishers/cache-invalidated-publisher";
import { PortDataExtractedPublisher } from "@shared/events/publishers/port-data-extracted-publisher";
import { SyncJobCompletedPublisher, SyncJobStartedPublisher } from "@shared/events/publishers/sync-job-publisher";

export class EventBus {
  private stan: Stan;
  private publishers: any = {};

  constructor(stan: Stan) {
    this.stan = stan;
    this.initializePublishers();
  }

  private initializePublishers() {
    this.publishers = {
      cacheInvalidated: new CacheInvalidatedPublisher(this.stan),
      portDataExtracted: new PortDataExtractedPublisher(this.stan),
      syncJobStarted: new SyncJobStartedPublisher(this.stan),
      syncJobCompleted: new SyncJobCompletedPublisher(this.stan),
    };
  }

  // Convenience methods for publishing events
  async publishCacheInvalidated(data: {
    siteCode: string;
    path?: "A" | "B";
    // direction?: 'Ingress' | 'Egress';
    direction?: "primaryIngress" | "primaryEgress" | "secondaryIngress" | "secondaryEgress";
    reason: "manual" | "scheduled" | "stale" | "error";
    userId?: string;
  }) {
    try {
      await this.publishers.cacheInvalidated.publish({
        ...data,
        timestamp: new Date().toISOString(),
      });
    } catch (error: any) {
      Logger.error(`EventBus - Failed to publish cache invalidated event: ${error.message}`);
    }
  }

  async publishPortDataExtracted(data: {
    siteCode: string;
    path: "A" | "B";
    // direction: 'Ingress' | 'Egress';
    direction: "primaryIngress" | "primaryEgress" | "secondaryIngress" | "secondaryEgress";
    pathType: "single" | "dual";
    totalPorts: number;
    chassisProcessed: string[];
    processingTimeMs: number;
    source: "dna_api" | "cache" | "mongodb";
    requestId?: string;
  }) {
    try {
      await this.publishers.portDataExtracted.publish({
        ...data,
        timestamp: new Date().toISOString(),
      });
    } catch (error: any) {
      Logger.error(`EventBus - Failed to publish port data extracted event: ${error.message}`);
    }
  }

  async publishSyncJobStarted(data: {
    jobId: string;
    siteCode: string;
    jobType: "manual" | "scheduled_daily" | "scheduled_weekly" | "scheduled_monthly";
    forceRefresh: boolean;
  }) {
    try {
      await this.publishers.syncJobStarted.publish({
        ...data,
        timestamp: new Date().toISOString(),
      });
    } catch (error: any) {
      Logger.error(`EventBus - Failed to publish sync job started event: ${error.message}`);
    }
  }

  async publishSyncJobCompleted(data: {
    jobId: string;
    siteCode: string;
    portsProcessed: number;
    pathsProcessed: string[];
    durationMs: number;
  }) {
    try {
      await this.publishers.syncJobCompleted.publish({
        ...data,
        timestamp: new Date().toISOString(),
      });
    } catch (error: any) {
      Logger.error(`EventBus - Failed to publish sync job completed event: ${error.message}`);
    }
  }
}
