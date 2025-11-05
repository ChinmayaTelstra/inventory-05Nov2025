import { Logger } from "@gmnsrv/common";
import { RedisResourceCache } from "@shared/cache/redisResourceCache";
import { Chassis, Flow, Port, Site, Slot } from "@shared/database/models";
import { PortExtractionResult, PortWorkflowData, VirtualPort } from "@portWorkflow/models/iPortWorkflow";

/**
 * 9. api/shared/sync/portDataSyncService.ts
 * Data synchronization > Sync between Redis/MongoDB/DNA API
 *
 * Core Features:
 * Full Redis & MongoDB sync - Complete data persistence
 * Data retrieval from MongoDB - Fast cached queries
 * Data freshness checking - Age-based validation
 * Site statistics - Comprehensive metrics
 * Site deactivation - Soft delete functionality
 * Data cleanup - Remove old inactive records
 * Bulk operations - MongoDB bulkWrite for performance
 *
 * Key Methods:
 * syncPortData() - Sync DNA API data to Redis + MongoDB
 * getPortsFromMongoDB() - Retrieve cached data with filtering
 * checkMongoDataFreshness() - Check if data needs refresh
 * getSiteStats() - Get comprehensive site statistics
 * deactivateSite() - Mark site as inactive
 * cleanupOldData() - Remove old records *
 */

export class PortDataSyncService {
  private redisCache: RedisResourceCache;

  constructor(redisCache: RedisResourceCache) {
    this.redisCache = redisCache;
  }

  // Sync data from DNA API to both Redis and MongoDB
  async syncPortData(
    siteCode: string,
    path: "A" | "B",
    direction: "primaryIngress" | "primaryEgress" | "secondaryIngress" | "secondaryEgress",
    data: PortWorkflowData,
    forceUpdate: boolean = false,
  ): Promise<void> {
    const comingFrom = "PortDataSyncService [syncPortData]";

    try {
      Logger.info(`${comingFrom} - Syncing port data for ${siteCode}:${path}:${direction}`);

      // 1. Cache in Redis (includes flows)
      await this.redisCache.cachePortData(siteCode, path, direction, data);

      // 2. Save to MongoDB (includes flows)
      await this.saveToMongoDB(siteCode, path, direction, data, forceUpdate);

      Logger.info(`${comingFrom} - Successfully synced ${data.totalPorts} ports and ${data.totalFlows || 0} flows`);
    } catch (error: any) {
      Logger.error(`${comingFrom} - Error syncing data: ${error.message}`);
      throw error;
    }
  }

  private async saveToMongoDB(
    siteCode: string,
    path: "A" | "B",
    direction: "primaryIngress" | "primaryEgress" | "secondaryIngress" | "secondaryEgress",
    data: PortWorkflowData,
    forceUpdate: boolean,
  ): Promise<void> {
    const comingFrom = "PortDataSyncService [saveToMongoDB]";
    const now = new Date();

    try {
      // Update or create site
      await Site.findOneAndUpdate(
        { siteCode },
        {
          siteCode,
          lastSyncAt: now,
          isActive: true,
        },
        { upsert: true, new: true },
      );

      // Process chassis
      for (const chassisName of data.chassisProcessed) {
        const chassisData = data.ports.find((port) => port.chassisName === chassisName);
        if (chassisData) {
          await Chassis.findOneAndUpdate(
            { chassisId: chassisData.chassisId },
            {
              chassisId: chassisData.chassisId,
              chassisName: chassisData.chassisName,
              siteCode,
              path,
              lastSyncAt: now,
              isActive: true,
            },
            { upsert: true, new: true },
          );
        }
      }

      // Process slots
      const uniqueSlots = new Map<string, any>();
      data.ports.forEach((port) => {
        if (!uniqueSlots.has(port.slotId)) {
          uniqueSlots.set(port.slotId, port);
        }
      });

      for (const [slotId, portData] of uniqueSlots) {
        await Slot.findOneAndUpdate(
          { slotId },
          {
            slotId,
            slotName: portData.slotName,
            chassisId: portData.chassisId,
            siteCode,
            path,
            signalType: portData.signalType,
            lastSyncAt: now,
            isActive: true,
          },
          { upsert: true, new: true },
        );
      }

      // Process ports
      if (forceUpdate) {
        // Delete existing ports for this site/path/direction
        await Port.deleteMany({ siteCode, path, direction });
      }

      const portOps = data.ports.map((port) => ({
        updateOne: {
          filter: { portId: port.portId },
          update: {
            portId: port.portId,
            portName: port.portName,
            slotId: port.slotId,
            chassisId: port.chassisId,
            siteCode,
            path,
            direction,
            signalType: port.signalType,
            hitlessCapability: port.hitlessCapability,
            lastSyncAt: now,
            isActive: true,
          },
          upsert: true,
        },
      }));

      if (portOps.length > 0) {
        await Port.bulkWrite(portOps);
      }

      // Process flows
      if (data.flows && data.flows.length > 0) {
        if (forceUpdate) {
          // Delete existing flows for this site/path/direction
          await Flow.deleteMany({ siteCode, path, direction });
        }

        const flowOps = data.flows.map((flow) => ({
          updateOne: {
            filter: { flowId: flow.flowId },
            update: {
              flowId: flow.flowId,
              flowName: flow.flowName,
              flowType: flow.flowType || "VIP Flow",
              parentPortId: flow.parentPortId,
              parentPortName: flow.parentPortName,
              chassisId: flow.chassisId,
              chassisName: flow.chassisName,
              slotId: flow.slotId,
              slotName: flow.slotName,
              siteCode,
              path,
              direction,
              signalType: flow.signalType,
              hitlessCapability: flow.hitlessCapability,
              lastSyncAt: now,
              isActive: true,
            },
            upsert: true,
          },
        }));

        if (flowOps.length > 0) {
          await Flow.bulkWrite(flowOps);
        }

        Logger.info(`${comingFrom} - Saved ${data.flows.length} flows to MongoDB`);
      }

      // Update counts
      await this.updateCounts(siteCode);

      Logger.info(`${comingFrom} - Saved ${data.totalPorts} ports and ${data.totalFlows || 0} flows to MongoDB`);
    } catch (error: any) {
      Logger.error(`${comingFrom} - Error saving to MongoDB: ${error.message}`);
      throw error;
    }
  }

  private async updateCounts(siteCode: string): Promise<void> {
    try {
      // Update site counts
      const totalPorts = await Port.countDocuments({
        siteCode,
        isActive: true,
      });

      const totalChassis = await Chassis.countDocuments({
        siteCode,
        isActive: true,
      });

      // Update site with flow counts
      const totalFlows = await Flow.countDocuments({
        siteCode,
        isActive: true,
      });

      await Site.findOneAndUpdate(
        { siteCode },
        {
          totalPorts,
          totalChassis,
          totalFlows, // Add this
        },
      );

      // Update chassis counts
      const chassisIds = await Chassis.find({ siteCode }).distinct("chassisId");
      for (const chassisId of chassisIds) {
        const chassisPorts = await Port.countDocuments({
          chassisId,
          isActive: true,
        });
        const chassisSlots = await Slot.countDocuments({
          chassisId,
          isActive: true,
        });

        await Chassis.findOneAndUpdate({ chassisId }, { totalPorts: chassisPorts, totalSlots: chassisSlots });
      }

      // Update slot counts
      const slotIds = await Slot.find({ siteCode }).distinct("slotId");
      for (const slotId of slotIds) {
        const slotPorts = await Port.countDocuments({ slotId, isActive: true });

        await Slot.findOneAndUpdate({ slotId }, { totalPorts: slotPorts });
      }
    } catch (error: any) {
      Logger.error(`Error updating counts: ${error.message}`);
    }
  }

  // Retrieve data from MongoDB with filtering
  async getPortsFromMongoDB(
    siteCode: string,
    path?: "A" | "B",
    direction?: "primaryIngress" | "primaryEgress" | "secondaryIngress" | "secondaryEgress",
    signalType?: "VIP" | "SDI" | "ASI",
    hitlessCapability?: "Hitless" | "Non-Hitless",
  ): Promise<PortWorkflowData | null> {
    const comingFrom = "PortDataSyncService [getPortsFromMongoDB]";

    try {
      // Retrieve ports
      const filter: any = { siteCode, isActive: true };
      if (path) filter.path = path;
      if (direction) filter.direction = direction;
      if (signalType) filter.signalType = signalType;
      if (hitlessCapability) filter.hitlessCapability = hitlessCapability;

      const ports = await Port.find(filter).lean();

      if (ports.length === 0) {
        Logger.info(`${comingFrom} - No ports found in MongoDB for ${siteCode}`);
        return null;
      }

      // Convert to PortWorkflowData format
      const portResults: PortExtractionResult[] = ports.map((port) => ({
        chassisId: port.chassisId,
        chassisName: "", // Will be populated from chassis lookup
        slotId: port.slotId,
        slotName: "", // Will be populated from slot lookup
        signalType: port.signalType,
        portId: port.portId,
        portName: port.portName,
        hitlessCapability: port.hitlessCapability,
        extractedPath: port.path,
      }));

      // Populate chassis and slot names
      const chassisMap = new Map();
      const slotMap = new Map();

      const chassisIds = [...new Set(ports.map((port) => port.chassisId))];
      const slotIds = [...new Set(ports.map((port) => port.slotId))];

      const [chassisData, slotData] = await Promise.all([
        Chassis.find({ chassisId: { $in: chassisIds } }).lean(),
        Slot.find({ slotId: { $in: slotIds } }).lean(),
      ]);

      chassisData.forEach((chassis) => chassisMap.set(chassis.chassisId, chassis.chassisName));
      slotData.forEach((slot) => slotMap.set(slot.slotId, slot.slotName));

      portResults.forEach((port) => {
        port.chassisName = chassisMap.get(port.chassisId) || "Unknown";
        port.slotName = slotMap.get(port.slotId) || "Unknown";
      });

      // Retrieve flows
      const flowFilter: any = { siteCode, isActive: true };
      if (path) flowFilter.path = path;
      if (direction) flowFilter.direction = direction;
      if (signalType) flowFilter.signalType = signalType;
      if (hitlessCapability) flowFilter.hitlessCapability = hitlessCapability;

      const flows = await Flow.find(flowFilter).lean();

      // Convert flows to VirtualPort format
      const virtualPorts: VirtualPort[] = flows.map((flow) => ({
        flowId: flow.flowId,
        flowName: flow.flowName,
        flowType: flow.flowType,
        parentPortId: flow.parentPortId,
        parentPortName: flow.parentPortName,
        chassisId: flow.chassisId,
        chassisName: flow.chassisName,
        slotId: flow.slotId,
        slotName: flow.slotName,
        signalType: flow.signalType,
        hitlessCapability: flow.hitlessCapability,
        extractedPath: flow.path,
        direction: flow.direction,
      }));

      // Build response structure
      const pathsProcessed = [...new Set(ports.map((port) => port.path))];
      const chassisProcessed = [...new Set(ports.map((port) => chassisMap.get(port.chassisId) || "Unknown"))];
      const slotsProcessed = [...new Set(ports.map((port) => slotMap.get(port.slotId) || "Unknown"))];

      // Add ports to response
      const portsByPath = {
        A: portResults.filter((port) => port.extractedPath === "A"),
        B: portResults.filter((port) => port.extractedPath === "B"),
        total: portResults.length,
      };

      // Add flows to response
      const flowsByPath = {
        A: virtualPorts.filter((flow) => flow.extractedPath === "A"),
        B: virtualPorts.filter((flow) => flow.extractedPath === "B"),
        total: virtualPorts.length,
      };

      const response: PortWorkflowData = {
        siteCode,
        path: path || "A",
        direction: direction,
        pathType: pathsProcessed.length > 1 ? "dual" : "single",
        pathsProcessed,
        ports: portResults,
        portsByPath,
        totalPorts: portResults.length,
        chassisProcessed,
        slotsProcessed,
        flows: virtualPorts,
        flowsByPath,
        totalFlows: virtualPorts.length,
        processingStats: {
          totalChassisFound: chassisProcessed.length,
          filteredChassisCount: chassisProcessed.length,
          totalSlotsFound: slotsProcessed.length,
          filteredSlotsCount: slotsProcessed.length,
          totalPortsExtracted: portResults.length,
          totalFlowsExtracted: virtualPorts.length, // TODO: Validate Flows Length
          processingTimeMs: 0, // Instant from database
          apiCallsPerformed: {
            siteApiCalls: 0,
            chassisApiCalls: 0,
            slotApiCalls: 0,
            portApiCalls: 0,
          },
        },
      };

      Logger.info(
        `${comingFrom} - Retrieved ${portResults.length} ports and ${virtualPorts.length} flows from MongoDB`,
      );
      return response;
    } catch (error: any) {
      Logger.error(`${comingFrom} - Error retrieving from MongoDB: ${error.message}`);
      return null;
    }
  }

  // Check if MongoDB data exists and is fresh
  async checkMongoDataFreshness(
    siteCode: string,
    maxAgeHours: number = 24,
  ): Promise<{ isFresh: boolean; age: number; lastSync: Date | null }> {
    const comingFrom = "PortDataSyncService [checkMongoDataFreshness]";

    try {
      const site = await Site.findOne({ siteCode }).lean();

      if (!site || !site.lastSyncAt) {
        Logger.info(`${comingFrom} - No sync data found for site ${siteCode}`);
        return { isFresh: false, age: Infinity, lastSync: null };
      }

      const ageMs = Date.now() - site.lastSyncAt.getTime();
      const ageHours = ageMs / (1000 * 60 * 60);
      const isFresh = ageHours <= maxAgeHours;

      Logger.info(`${comingFrom} - Site ${siteCode} data age: ${ageHours.toFixed(1)}h, Fresh: ${isFresh}`);

      return { isFresh, age: ageHours, lastSync: site.lastSyncAt };
    } catch (error: any) {
      Logger.error(`${comingFrom} - Error checking freshness: ${error.message}`);
      return { isFresh: false, age: Infinity, lastSync: null };
    }
  }

  // Get site statistics
  async getSiteStats(siteCode: string): Promise<any> {
    try {
      const [site, chassisCount, slotCount, portCount] = await Promise.all([
        Site.findOne({ siteCode }).lean(),
        Chassis.countDocuments({ siteCode, isActive: true }),
        Slot.countDocuments({ siteCode, isActive: true }),
        Port.countDocuments({ siteCode, isActive: true }),
      ]);

      // Get port distribution by path and direction
      const portDistribution = await Port.aggregate([
        { $match: { siteCode, isActive: true } },
        {
          $group: {
            _id: {
              path: "$path",
              direction: "$direction",
              signalType: "$signalType",
            },
            count: { $sum: 1 },
          },
        },
        { $sort: { "_id.path": 1, "_id.direction": 1, "_id.signalType": 1 } },
      ]);

      return {
        siteCode,
        lastSyncAt: site?.lastSyncAt,
        isActive: site?.isActive || false,
        counts: {
          chassis: chassisCount,
          slots: slotCount,
          ports: portCount,
        },
        portDistribution,
        timestamp: new Date().toISOString(),
      };
    } catch (error: any) {
      Logger.error("Error getting site stats:", error.message);
      return { siteCode, error: error.message };
    }
  }

  // Mark site as inactive (soft delete)
  async deactivateSite(siteCode: string): Promise<void> {
    const comingFrom = "PortDataSyncService [deactivateSite]";

    try {
      await Promise.all([
        Site.findOneAndUpdate({ siteCode }, { isActive: false }),
        Chassis.updateMany({ siteCode }, { isActive: false }),
        Slot.updateMany({ siteCode }, { isActive: false }),
        Port.updateMany({ siteCode }, { isActive: false }),
      ]);

      // Also invalidate Redis cache
      await this.redisCache.invalidateSiteCache(siteCode);

      Logger.info(`${comingFrom} - Deactivated site ${siteCode} and cleared cache`);
    } catch (error: any) {
      Logger.error(`${comingFrom} - Error deactivating site: ${error.message}`);
      throw error;
    }
  }

  // Cleanup old inactive data
  async cleanupOldData(olderThanDays: number = 30): Promise<void> {
    const comingFrom = "PortDataSyncService [cleanupOldData]";

    try {
      const cutoffDate = new Date(Date.now() - olderThanDays * 24 * 60 * 60 * 1000);

      const result = await Promise.all([
        Port.deleteMany({ isActive: false, updatedAt: { $lt: cutoffDate } }),
        Slot.deleteMany({ isActive: false, updatedAt: { $lt: cutoffDate } }),
        Chassis.deleteMany({ isActive: false, updatedAt: { $lt: cutoffDate } }),
        Site.deleteMany({ isActive: false, updatedAt: { $lt: cutoffDate } }),
      ]);

      const totalDeleted = result.reduce((sum, res) => sum + res.deletedCount, 0);

      Logger.info(`${comingFrom} - Cleaned up ${totalDeleted} old inactive records`);
    } catch (error: any) {
      Logger.error(`${comingFrom} - Error cleaning up old data: ${error.message}`);
    }
  }
}
