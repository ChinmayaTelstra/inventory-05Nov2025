import cron from "node-cron";
import { Logger } from "@gmnsrv/common";
import { Site } from "@shared/database/models";
import { PortDataSyncService } from "@shared/sync/portDataSyncService";
import { RedisResourceCache } from "@shared/cache/redisResourceCache";

/**
 * 9. api/shared/sync/scheduledSyncService.ts
 * Background sync jobs with cron scheduling
 * Features:
 * Cron-based scheduling - Daily, weekly, monthly jobs
 * Incremental sync - Only sync stale data
 * Full refresh - Force update all sites
 * Job tracking - Monitor sync progress
 * Manual triggers - On-demand sync
 * Health monitoring - Detect stuck jobs
 * Comprehensive statistics - Performance metrics
 *
 * Scheduled Jobs:
 * Daily Sync - 2 AM UTC (incremental)
 * Weekly Refresh - Sunday 1 AM UTC (full refresh)
 * Monthly Cleanup - 1st day 3 AM UTC (data cleanup)
 *
 * Key Methods:
 * startScheduledSync() - Start all cron jobs
 * runIncrementalSync() - Sync only stale sites
 * runFullRefresh() - Force refresh all sites
 * triggerManualSync() - Manual sync trigger
 * getSyncStatistics() - Comprehensive metrics
 * healthCheck() - Monitor scheduler health
 */

// Job Tracking
export interface SyncJob {
  id: string;
  siteCode: string;
  status: "pending" | "running" | "completed" | "failed";
  startTime?: Date;
  endTime?: Date;
  error?: string;
  portsProcessed?: number;
}

export class ScheduledSyncService {
  private syncService: PortDataSyncService;
  private redisCache: RedisResourceCache;
  private isRunning: boolean = false;
  private activeJobs: Map<string, SyncJob> = new Map();
  private cronJobs: cron.ScheduledTask[] = [];

  constructor(syncService: PortDataSyncService, redisCache: RedisResourceCache) {
    this.syncService = syncService;
    this.redisCache = redisCache;
  }

  // Start all scheduled sync jobs
  startScheduledSync(): void {
    const comingFrom = "ScheduledSyncService [startScheduledSync]";

    if (this.isRunning) {
      Logger.warn(`${comingFrom} - Scheduled sync is already running`);
      return;
    }

    try {
      // Daily incremental sync at 2 AM UTC
      const dailySync = cron.schedule(
        "0 2 * * *",
        async () => {
          Logger.info(`${comingFrom} - Starting scheduled daily incremental sync`);
          await this.runIncrementalSync();
        },
        {
          scheduled: false,
          timezone: "UTC",
        },
      );

      // Weekly full refresh on Sundays at 1 AM UTC
      const weeklySync = cron.schedule(
        "0 1 * * 0",
        async () => {
          Logger.info(`${comingFrom} - Starting scheduled weekly full refresh`);
          await this.runFullRefresh();
        },
        {
          scheduled: false,
          timezone: "UTC",
        },
      );

      // Monthly cleanup on 1st day at 3 AM UTC
      const monthlyCleanup = cron.schedule(
        "0 3 1 * *",
        async () => {
          Logger.info(`${comingFrom} - Starting monthly data cleanup`);
          await this.runDataCleanup();
        },
        {
          scheduled: false,
          timezone: "UTC",
        },
      );

      // Start all jobs
      dailySync.start();
      weeklySync.start();
      monthlyCleanup.start();

      this.cronJobs = [dailySync, weeklySync, monthlyCleanup];
      this.isRunning = true;

      Logger.info(`${comingFrom} - Scheduled sync services started successfully`);
      Logger.info(`${comingFrom} - Jobs: Daily sync (2 AM), Weekly refresh (Sunday 1 AM), Monthly cleanup (1st 3 AM)`);
    } catch (error: any) {
      Logger.error(`${comingFrom} - Error starting scheduled sync: ${error.message}`);
      throw error;
    }
  }

  // Stop all scheduled sync jobs
  stopScheduledSync(): void {
    const comingFrom = "ScheduledSyncService [stopScheduledSync]";

    try {
      this.cronJobs.forEach((job) => job.stop());
      this.cronJobs = [];
      this.isRunning = false;

      Logger.info(`${comingFrom} - Scheduled sync services stopped`);
    } catch (error: any) {
      Logger.error(`${comingFrom} - Error stopping scheduled sync: ${error.message}`);
    }
  }

  // Run incremental sync (only stale data)
  async runIncrementalSync(): Promise<void> {
    const comingFrom = "ScheduledSyncService [runIncrementalSync]";

    try {
      const sites = await Site.find({ isActive: true }).lean();
      Logger.info(`${comingFrom} - Starting incremental sync for ${sites.length} sites`);

      const staleThresholdHours = 24; // Consider data stale after 24 hours
      let processedCount = 0;
      let skippedCount = 0;

      for (const site of sites) {
        try {
          // Incremental sync only processes stale data
          const freshness = await this.syncService.checkMongoDataFreshness(site.siteCode, staleThresholdHours);

          if (!freshness.isFresh) {
            Logger.info(
              `${comingFrom} - Site ${site.siteCode} data is stale (${freshness.age.toFixed(1)}h), syncing...`,
            );
            await this.syncSiteAllCombinations(site.siteCode);
            processedCount++;
          } else {
            Logger.info(`${comingFrom} - Site ${site.siteCode} data is fresh (${freshness.age.toFixed(1)}h), skipping`);
            skippedCount++;
          }

          // Add delay between sites to avoid overwhelming DNA API
          await this.delay(30000); // 30 seconds
        } catch (error: any) {
          Logger.error(`${comingFrom} - Error syncing site ${site.siteCode}: ${error.message}`);
        }
      }

      Logger.info(`${comingFrom} - Incremental sync completed: ${processedCount} processed, ${skippedCount} skipped`);
    } catch (error: any) {
      Logger.error(`${comingFrom} - Error in incremental sync: ${error.message}`);
    }
  }

  // Run full refresh (all sites, force update)
  async runFullRefresh(): Promise<void> {
    const comingFrom = "ScheduledSyncService [runFullRefresh]";

    try {
      const sites = await Site.find({ isActive: true }).distinct("siteCode");
      Logger.info(`${comingFrom} - Starting full refresh for ${sites.length} sites`);

      let successCount = 0;
      let errorCount = 0;

      for (const siteCode of sites) {
        try {
          // Invalidate cache first
          await this.redisCache.invalidateSiteCache(siteCode);
          Logger.info(`${comingFrom} - Invalidated cache for ${siteCode}`);

          // Force refresh from DNA API
          await this.syncSiteAllCombinations(siteCode, true);
          successCount++;

          Logger.info(`${comingFrom} - Full refresh completed for ${siteCode}`);

          // Longer delay for full refresh to be gentle on DNA API
          await this.delay(60000); // 1 minute
        } catch (error: any) {
          Logger.error(`${comingFrom} - Error in full refresh for ${siteCode}: ${error.message}`);
          errorCount++;
        }
      }

      Logger.info(`${comingFrom} - Full refresh completed: ${successCount} successful, ${errorCount} errors`);
    } catch (error: any) {
      Logger.error(`${comingFrom} - Error in full refresh: ${error.message}`);
    }
  }

  // Run data cleanup
  async runDataCleanup(): Promise<void> {
    const comingFrom = "ScheduledSyncService [runDataCleanup]";

    try {
      Logger.info(`${comingFrom} - Starting monthly data cleanup`);

      // Clean up old inactive data (older than 30 days)
      await this.syncService.cleanupOldData(30);

      // Clean up old Redis keys (this would need to be implemented in RedisResourceCache)
      // await this.redisCache.cleanupOldKeys();

      Logger.info(`${comingFrom} - Data cleanup completed`);
    } catch (error: any) {
      Logger.error(`${comingFrom} - Error in data cleanup: ${error.message}`);
    }
  }

  // Sync a specific site for all path/direction combinations
  private async syncSiteAllCombinations(siteCode: string, forceUpdate: boolean = false): Promise<void> {
    const comingFrom = "ScheduledSyncService [syncSiteAllCombinations]";

    try {
      const jobId = `${siteCode}_${Date.now()}`;
      const job: SyncJob = {
        id: jobId,
        siteCode,
        status: "running",
        startTime: new Date(),
        portsProcessed: 0,
      };

      this.activeJobs.set(jobId, job);

      Logger.info(`${comingFrom} - Starting sync for site: ${siteCode} (force: ${forceUpdate})`);

      // Note: This is a placeholder for the actual sync logic
      // In a real implementation, you would integrate with your actual portWorkflowSvc
      // to call extractPortsWithProgress for each combination

      const combinations = [
        { path: "A" as const, direction: "Ingress" as const },
        { path: "A" as const, direction: "Egress" as const },
        { path: "B" as const, direction: "Ingress" as const },
        { path: "B" as const, direction: "Egress" as const },
      ];

      const totalPorts = 0;

      for (const { path, direction } of combinations) {
        try {
          Logger.info(`${comingFrom} - Syncing ${siteCode}:${path}:${direction}`);

          // TODO: Replace this with actual DNA API call
          // const result = await this.portWorkflowSvc.extractPortsWithProgress({
          //   siteCode,
          //   path,
          //   direction,
          //   pathType: 'single'
          // }, () => {});

          // if (result.success) {
          //   await this.syncService.syncPortData(siteCode, path, direction, result.data, forceUpdate);
          //   totalPorts += result.data.totalPorts;
          //   Logger.info(`${comingFrom} - Synced ${result.data.totalPorts} ports for ${siteCode}:${path}:${direction}`);
          // }

          // For now, just log the attempt
          Logger.info(`${comingFrom} - Would sync ${siteCode}:${path}:${direction}`);

          // Add delay between combinations
          await this.delay(10000); // 10 seconds
        } catch (error: any) {
          Logger.error(`${comingFrom} - Error syncing ${siteCode}:${path}:${direction}: ${error.message}`);
        }
      }

      // Update job status
      job.status = "completed";
      job.endTime = new Date();
      job.portsProcessed = totalPorts;
      this.activeJobs.set(jobId, job);

      Logger.info(`${comingFrom} - Completed sync for site ${siteCode}: ${totalPorts} total ports`);

      // Clean up old jobs (keep only last 10)
      if (this.activeJobs.size > 10) {
        const sortedJobs = Array.from(this.activeJobs.entries()).sort(
          ([, a], [, b]) => (b.startTime?.getTime() || 0) - (a.startTime?.getTime() || 0),
        );

        sortedJobs.slice(10).forEach(([id]) => this.activeJobs.delete(id));
      }
    } catch (error: any) {
      Logger.error(`${comingFrom} - Error syncing site ${siteCode}: ${error.message}`);

      // Update job status with error
      const job = Array.from(this.activeJobs.values()).find((j) => j.siteCode === siteCode);
      if (job) {
        job.status = "failed";
        job.error = error.message;
        job.endTime = new Date();
      }
    }
  }

  // Manual sync trigger for specific site
  async triggerManualSync(siteCode: string, forceRefresh: boolean = false): Promise<string> {
    const comingFrom = "ScheduledSyncService [triggerManualSync]";

    try {
      Logger.info(`${comingFrom} - Manual sync triggered for ${siteCode}, force: ${forceRefresh}`);

      if (forceRefresh) {
        await this.redisCache.invalidateSiteCache(siteCode);
        Logger.info(`${comingFrom} - Cache invalidated for ${siteCode}`);
      }

      // Run sync in background
      const jobId = `manual_${siteCode}_${Date.now()}`;
      this.syncSiteAllCombinations(siteCode, forceRefresh).catch((error) => {
        Logger.error(`${comingFrom} - Manual sync failed for ${siteCode}: ${error.message}`);
      });

      Logger.info(`${comingFrom} - Manual sync started for ${siteCode} with job ID: ${jobId}`);
      return jobId;
    } catch (error: any) {
      Logger.error(`${comingFrom} - Error starting manual sync for ${siteCode}: ${error.message}`);
      throw error;
    }
  }

  // Get sync status
  getSyncStatus(): any {
    const activeJobsArray = Array.from(this.activeJobs.values());

    return {
      isRunning: this.isRunning,
      cronJobsActive: this.cronJobs.length,
      activeJobs: activeJobsArray.filter((job) => job.status === "running"),
      recentJobs: activeJobsArray
        .sort((a, b) => (b.startTime?.getTime() || 0) - (a.startTime?.getTime() || 0))
        .slice(0, 5),
      totalJobsTracked: this.activeJobs.size,
      lastUpdate: new Date().toISOString(),
    };
  }

  // Get comprehensive sync statistics
  async getSyncStatistics(): Promise<any> {
    const comingFrom = "ScheduledSyncService [getSyncStatistics]";

    try {
      // Get site statistics
      const totalSites = await Site.countDocuments({ isActive: true });
      const sitesWithRecentSync = await Site.countDocuments({
        isActive: true,
        lastSyncAt: { $gte: new Date(Date.now() - 24 * 60 * 60 * 1000) },
      });

      // Get job statistics
      const activeJobsArray = Array.from(this.activeJobs.values());
      const completedJobs = activeJobsArray.filter((job) => job.status === "completed");
      const failedJobs = activeJobsArray.filter((job) => job.status === "failed");

      // Calculate average sync time
      const avgSyncTime =
        completedJobs.length > 0
          ? completedJobs.reduce((sum, job) => {
              const duration = job.endTime && job.startTime ? job.endTime.getTime() - job.startTime.getTime() : 0;
              return sum + duration;
            }, 0) / completedJobs.length
          : 0;

      // Returns Comprehensive Statistics
      return {
        scheduler: {
          isRunning: this.isRunning,
          cronJobsActive: this.cronJobs.length,
          nextScheduledRuns: {
            dailySync: "02:00 UTC",
            weeklyRefresh: "Sunday 01:00 UTC",
            monthlyCleanup: "1st day 03:00 UTC",
          },
        },
        sites: {
          total: totalSites,
          recentlySynced: sitesWithRecentSync,
          needSync: totalSites - sitesWithRecentSync,
          syncCoverage: totalSites > 0 ? ((sitesWithRecentSync / totalSites) * 100).toFixed(1) + "%" : "0%",
        },
        jobs: {
          total: this.activeJobs.size,
          completed: completedJobs.length,
          failed: failedJobs.length,
          running: activeJobsArray.filter((job) => job.status === "running").length,
          successRate:
            this.activeJobs.size > 0 ? ((completedJobs.length / this.activeJobs.size) * 100).toFixed(1) + "%" : "0%",
          averageSyncTimeMs: Math.round(avgSyncTime),
          averageSyncTimeFormatted: this.formatDuration(avgSyncTime),
        },
        lastUpdate: new Date().toISOString(),
      };
    } catch (error: any) {
      Logger.error(`${comingFrom} - Error getting sync statistics: ${error.message}`);
      return {
        error: error.message,
        timestamp: new Date().toISOString(),
      };
    }
  }

  // Get sites that need sync (stale data)
  async getSitesNeedingSync(staleHours: number = 24): Promise<string[]> {
    try {
      const staleThreshold = new Date(Date.now() - staleHours * 60 * 60 * 1000);

      const staleSites = await Site.find({
        isActive: true,
        $or: [{ lastSyncAt: { $lt: staleThreshold } }, { lastSyncAt: { $exists: false } }],
      }).distinct("siteCode");

      return staleSites;
    } catch (error: any) {
      Logger.error("Error getting sites needing sync:", error.message);
      return [];
    }
  }

  // Cancel running job (if possible)
  async cancelJob(jobId: string): Promise<boolean> {
    const job = this.activeJobs.get(jobId);

    if (!job) {
      return false;
    }

    if (job.status === "running") {
      job.status = "failed";
      job.error = "Cancelled by user";
      job.endTime = new Date();

      Logger.info(`ScheduledSyncService - Job ${jobId} cancelled`);
      return true;
    }

    return false;
  }

  // Utility: Sleep delay
  private delay(ms: number): Promise<void> {
    return new Promise((resolve) => setTimeout(resolve, ms));
  }

  // Utility: Format duration
  private formatDuration(ms: number): string {
    if (ms < 1000) return `${Math.round(ms)}ms`;

    const seconds = Math.floor(ms / 1000);
    const minutes = Math.floor(seconds / 60);
    const hours = Math.floor(minutes / 60);

    if (hours > 0) {
      return `${hours}h ${minutes % 60}m ${seconds % 60}s`;
    } else if (minutes > 0) {
      return `${minutes}m ${seconds % 60}s`;
    } else {
      return `${seconds}s`;
    }
  }

  // Health Monitoring - Health checks for the scheduler
  async healthCheck(): Promise<any> {
    const comingFrom = "ScheduledSyncService [healthCheck]";

    try {
      const runningJobs = Array.from(this.activeJobs.values()).filter((job) => job.status === "running");

      // Detects stuck jobs (running > 2 hours)
      const stuckJobs = runningJobs.filter((job) => {
        const runTime = Date.now() - (job.startTime?.getTime() || 0);
        return runTime > 2 * 60 * 60 * 1000; // 2 hours
      });

      const health = {
        status: this.isRunning ? "healthy" : "stopped",
        cronJobs: this.cronJobs.length,
        activeJobs: runningJobs.length,
        stuckJobs: stuckJobs.length,
        issues: [] as string[],
        timestamp: new Date().toISOString(),
      };

      // Check for issues
      if (!this.isRunning) {
        health.status = "unhealthy";
        health.issues.push("Scheduler is not running");
      }

      if (stuckJobs.length > 0) {
        health.status = "degraded";
        health.issues.push(`${stuckJobs.length} jobs appear to be stuck`);
      }

      if (this.cronJobs.length === 0 && this.isRunning) {
        health.status = "degraded";
        health.issues.push("No cron jobs are scheduled");
      }

      return health;
    } catch (error: any) {
      Logger.error(`${comingFrom} - Error in health check: ${error.message}`);
      return {
        status: "error",
        error: error.message,
        timestamp: new Date().toISOString(),
      };
    }
  }

  // Get job details by ID
  getJobDetails(jobId: string): SyncJob | null {
    return this.activeJobs.get(jobId) || null;
  }
}
