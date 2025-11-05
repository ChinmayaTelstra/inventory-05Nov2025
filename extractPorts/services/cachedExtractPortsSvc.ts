import { Service } from "typedi";
import {
  PortExtractionResult,
  PortWorkflowData,
  PortWorkflowRequest,
  PortWorkflowResponse,
  ProgressCallback,
  VirtualPort,
} from "@portWorkflow/models/iPortWorkflow";
import { Logger } from "@gmnsrv/common";
import { portSvc } from "@port/services/portSvc";
import { slotSvc } from "@slot/services/slotSvc";
import { chassisSvc } from "@chassis/services/chassisSvc";
import { PORT_PATTERNS } from "@portWorkflow/portWorkflowApi";
import { RedisResourceCache } from "@shared/cache/redisResourceCache";
import { PortDataSyncService } from "@shared/sync/portDataSyncService";
import { portWorkflowSvc } from "@portWorkflow/services/portWorkflowSvc";

/**
 * api/extractPorts/services/cachedExtractPortsSvc.ts
 * The service implementing the caching logic
 * Main cached service (extends original)
 */

@Service()
export class CachedExtractPortsSvc extends portWorkflowSvc {
  public redisCache: RedisResourceCache;
  private syncService: PortDataSyncService;
  private readonly CACHE_TTL_HOURS = parseInt(process.env.CACHE_TTL_HOURS || "24");

  public chassisSvc: chassisSvc;
  public slotSvc: slotSvc;

  constructor(
    chassisSvc: chassisSvc,
    slotSvc: slotSvc,
    redisCache: RedisResourceCache,
    syncService: PortDataSyncService,
    private portService: portSvc, // Add this
  ) {
    super(chassisSvc, slotSvc);
    this.chassisSvc = chassisSvc;
    this.slotSvc = slotSvc;
    this.redisCache = redisCache;
    this.syncService = syncService;
  }

  // Override the main extraction method with caching
  async extractPortsWithProgress(
    request: PortWorkflowRequest,
    progressCallback: ProgressCallback,
  ): Promise<PortWorkflowResponse> {
    const comingFrom = "CachedExtractPortsSvc [extractPortsWithProgress]";

    try {
      Logger.info(`${comingFrom} - Processing request: ${JSON.stringify(request)}`);

      if (request.pathType === "dual") {
        return await this.handleDualPathWithCache(request, progressCallback);
      } else {
        return await this.handleSinglePathWithCache(request, progressCallback);
      }
    } catch (error: any) {
      Logger.error(`${comingFrom} - Error: ${error.message}`);
      Logger.info(`${comingFrom} - Falling back to DNA API`);
      return await super.extractPortsWithProgress(request, progressCallback);
    }
  }

  private async extractFlowsFromPorts(
    ports: PortExtractionResult[],
    progressCallback: ProgressCallback,
    includeFlows: boolean,
    request: PortWorkflowRequest,
  ): Promise<VirtualPort[]> {
    const comingFrom = "CachedExtractPortsSvc [extractFlowsFromPorts]";

    if (!includeFlows || ports.length === 0) {
      return [];
    }

    const allFlows: VirtualPort[] = [];

    try {
      // FILTER: Only process VIP ports for flow extraction
      const vipPorts = ports.filter((port) => port.portName.includes(PORT_PATTERNS.VIP));

      Logger.info(
        `${comingFrom} - Found ${vipPorts.length} VIP ports (out of ${ports.length} total ports) to check for flows`,
      );

      if (vipPorts.length === 0) {
        Logger.info(`${comingFrom} - No VIP ports found, skipping flow extraction`);
        return [];
      }

      // Send flow extraction progress
      progressCallback({
        stage: "flow-extraction",
        message: `Extracting virtual ports (flows) from ${vipPorts.length} VIP ports`,
        progress: 87,
        currentStep: 7,
        totalSteps: 9,
        timestamp: new Date().toISOString(),
      });

      // TODO - Process VIP ports in batches to avoid overwhelming the API
      // TODO - Validate if DNA can handle batch size
      const batchSize = 10;
      for (let i = 0; i < vipPorts.length; i += batchSize) {
        const batch = vipPorts.slice(i, i + batchSize);

        const batchPromises = batch.map(async (port) => {
          try {
            Logger.info(`${comingFrom} - Calling port API for VIP port: ${port.portName} (ID: ${port.portId})`);

            // Call port API with flows=Y (already handled by getPort)
            const portData = await this.portService.getPort(port.portId);

            // Extract flows from vipFlowCharacteristics
            if (portData && Array.isArray(portData)) {
              const portInfo = portData[0];

              if (portInfo?.vipFlowCharacteristics && Array.isArray(portInfo.vipFlowCharacteristics)) {
                Logger.info(
                  `${comingFrom} - Port ${port.portName} has ${portInfo.vipFlowCharacteristics.length} flows`,
                );

                // Determine if we need TX or RX flows based on request direction
                const isIngress = request.direction.includes("Ingress");
                const requiredFlowDirection = isIngress ? "TX" : "RX";

                const flows: VirtualPort[] = portInfo.vipFlowCharacteristics
                  .map((flow: any) => {
                    // Extract direction from resourceCharacteristics
                    const directionChar = flow.resourceCharacteristics?.find((char: any) => char.name === "direction");
                    const flowDirection = directionChar?.value || "TX";

                    // Extract serviceType for hitless capability
                    const serviceTypeChar = flow.resourceCharacteristics?.find(
                      (char: any) => char.name === "serviceType",
                    );
                    const isHitless = serviceTypeChar?.value === "H";

                    // Return null if flow doesn't match required direction
                    if (flowDirection !== requiredFlowDirection) {
                      Logger.info(
                        `${comingFrom} - Excluding flow ${flow.name} (${flowDirection}) for ${request.direction}`,
                      );
                      return null;
                    }

                    // Create the VirtualPort object
                    return {
                      flowId: flow.id,
                      flowName: flow.name,
                      flowType: flow["@referredType"] || "VIP Flow",
                      parentPortId: port.portId,
                      parentPortName: port.portName,
                      chassisId: port.chassisId,
                      chassisName: port.chassisName,
                      slotId: port.slotId,
                      slotName: port.slotName,
                      signalType: "VIP", // Flows are always VIP type
                      hitlessCapability: isHitless ? "Hitless" : "Non-Hitless",
                      extractedPath: port.extractedPath,
                      direction: request.direction, // Use the request direction for consistency
                    };
                  })
                  .filter((flow): flow is VirtualPort => flow !== null); // Type guard to remove nulls

                Logger.info(
                  `${comingFrom} - Extracted ${flows.length} ${request.direction} flows from port ${port.portName}`,
                );
                return flows;
              } else {
                Logger.info(`${comingFrom} - Port ${port.portName} has no vipFlowCharacteristics`);
              }
            }
            return [];
          } catch (error: any) {
            Logger.error(`${comingFrom} - Error getting flows for VIP port ${port.portId}: ${error.message}`);
            return [];
          }
        });

        const batchResults = await Promise.all(batchPromises);
        batchResults.forEach((flows) => allFlows.push(...flows));

        // Update progress
        const progress = 87 + (10 * (i + batch.length)) / vipPorts.length;
        progressCallback({
          stage: "flow-extraction",
          message: `Processed ${Math.min(i + batch.length, vipPorts.length)} of ${vipPorts.length} VIP ports for flows`,
          progress: Math.min(progress, 97),
          currentStep: 7,
          totalSteps: 9,
          data: { flowsFound: allFlows.length },
          timestamp: new Date().toISOString(),
        });
      }

      Logger.info(`${comingFrom} - Extracted ${allFlows.length} flows from ${vipPorts.length} VIP ports`);
      return allFlows;
    } catch (error: any) {
      Logger.error(`${comingFrom} - Error extracting flows: ${error.message}`);
      return [];
    }
  }

  // Helper method to map flow direction
  private async handleSinglePathWithCache(
    request: PortWorkflowRequest,
    progressCallback: ProgressCallback,
  ): Promise<PortWorkflowResponse> {
    const comingFrom = "CachedExtractPortsSvc [handleSinglePathWithCache]";

    // Send initial validation
    progressCallback({
      stage: "validation",
      message: "Validating request parameters",
      progress: 5,
      currentStep: 1,
      totalSteps: request.includeFlows ? 9 : 8, // Extra step for flows
      timestamp: new Date().toISOString(),
    });

    // Small delay to ensure event is sent
    await new Promise((resolve) => setTimeout(resolve, 50));

    progressCallback({
      stage: "cache-check",
      message: "Checking cache...",
      progress: 10,
      currentStep: 2,
      totalSteps: request.includeFlows ? 9 : 8,
      timestamp: new Date().toISOString(),
    });

    // Check Redis cache
    const cached = await this.redisCache.getCachedPortData(request.siteCode, request.path, request.direction);

    if (cached) {
      const { isFresh } = await this.redisCache.checkDataFreshness(
        request.siteCode,
        request.path,
        request.direction,
        this.CACHE_TTL_HOURS,
      );

      if (isFresh) {
        Logger.info(`${comingFrom} - Redis cache HIT`);

        // Apply filters to cached data
        const filteredData = this.applyCacheFilters(cached.data, request);

        // Check if flows are already in cache or need to be fetched
        if (request.includeFlows && (!filteredData.flows || filteredData.flows.length === 0)) {
          // Extract flows if not in cache
          const flows = await this.extractFlowsFromPorts(
            filteredData.ports,
            progressCallback,
            true,
            request, // Add this
          );

          filteredData.flows = flows;
          filteredData.totalFlows = flows.length;

          // Group flows by path
          filteredData.flowsByPath = {
            A: flows.filter((flow) => flow.extractedPath === "A"),
            B: flows.filter((flow) => flow.extractedPath === "B"),
            total: flows.length,
          };

          // Update cache with flows
          await this.redisCache.cachePortData(request.siteCode, request.path, request.direction, filteredData);
        }

        // Send cache hit progress events
        progressCallback({
          stage: "data-found",
          message: "Found in Redis cache",
          progress: 50,
          currentStep: 4,
          totalSteps: 8,
          timestamp: new Date().toISOString(),
        });

        await new Promise((resolve) => setTimeout(resolve, 100));

        progressCallback({
          stage: "processing",
          message: "Processing cached data",
          progress: 80,
          currentStep: 6,
          totalSteps: 8,
          timestamp: new Date().toISOString(),
        });

        await new Promise((resolve) => setTimeout(resolve, 100));

        progressCallback({
          stage: "finalizing",
          message: "Finalizing results for single path extraction",
          progress: 95,
          currentStep: 7,
          totalSteps: 8,
          data: { finalPortCount: filteredData.totalPorts },
          timestamp: new Date().toISOString(),
        });

        await new Promise((resolve) => setTimeout(resolve, 100));

        // Don't send the data in this stage event - it will be in the completion event
        progressCallback({
          stage: "completed",
          message: "Data retrieved from Redis cache",
          progress: 100,
          currentStep: 8,
          totalSteps: 8,
          timestamp: new Date().toISOString(),
        });

        Logger.info(`${comingFrom} - Returned ${filteredData.totalPorts} ports from Redis`);

        return {
          success: true,
          data: filteredData,
        };
      }
    }

    // Check MongoDB
    const mongoData = await this.syncService.getPortsFromMongoDB(request.siteCode, request.path, request.direction);

    if (mongoData) {
      const { isFresh } = await this.syncService.checkMongoDataFreshness(request.siteCode, this.CACHE_TTL_HOURS);

      if (isFresh) {
        Logger.info(`${comingFrom} - MongoDB cache HIT`);

        const filteredData = this.applyCacheFilters(mongoData, request);

        // Update Redis for next time
        await this.redisCache.cachePortData(request.siteCode, request.path, request.direction, mongoData);

        progressCallback({
          stage: "data-found",
          message: "Found in MongoDB",
          progress: 50,
          currentStep: 4,
          totalSteps: 8,
          timestamp: new Date().toISOString(),
        });

        await new Promise((resolve) => setTimeout(resolve, 100));

        progressCallback({
          stage: "finalizing",
          message: "Finalizing results for single path extraction",
          progress: 95,
          currentStep: 7,
          totalSteps: 8,
          data: { finalPortCount: filteredData.totalPorts },
          timestamp: new Date().toISOString(),
        });

        await new Promise((resolve) => setTimeout(resolve, 100));

        progressCallback({
          stage: "completed",
          message: "Data retrieved from MongoDB",
          progress: 100,
          currentStep: 8,
          totalSteps: 8,
          timestamp: new Date().toISOString(),
        });

        Logger.info(`${comingFrom} - Returned ${filteredData.totalPorts} ports from MongoDB`);

        return {
          success: true,
          data: filteredData,
        };
      }
    }

    // No cache hit - fetch from DNA API
    Logger.info(`${comingFrom} - Cache MISS - fetching from DNA API`);

    progressCallback({
      stage: "api-call",
      message: "No cache found, fetching from DNA API...",
      progress: 15,
      currentStep: 2,
      totalSteps: request.includeFlows ? 9 : 8,
      timestamp: new Date().toISOString(),
    });

    const apiResponse = await super.extractPortsWithProgress(request, progressCallback);

    // Extract flows if requested
    if (apiResponse.success && apiResponse.data && request.includeFlows) {
      const flows = await this.extractFlowsFromPorts(
        apiResponse.data.ports,
        progressCallback,
        true,
        request, // Add this
      );

      apiResponse.data.flows = flows;
      apiResponse.data.totalFlows = flows.length;

      // Group flows by path
      apiResponse.data.flowsByPath = {
        A: flows.filter((flow) => flow.extractedPath === "A"),
        B: flows.filter((flow) => flow.extractedPath === "B"),
        total: flows.length,
      };
    }

    // Cache the fresh data with flows
    if (apiResponse.success && apiResponse.data) {
      await Promise.all([
        this.redisCache.cachePortData(request.siteCode, request.path, request.direction, apiResponse.data),
        this.syncService.syncPortData(request.siteCode, request.path, request.direction, apiResponse.data),
      ]);

      Logger.info(`${comingFrom} - Cached fresh data from DNA API`);
    }

    return apiResponse;
  }

  private async handleDualPathWithCache(
    request: PortWorkflowRequest,
    progressCallback: ProgressCallback,
  ): Promise<PortWorkflowResponse> {
    const comingFrom = "CachedExtractPortsSvc [handleDualPathWithCache]";

    progressCallback({
      stage: "validation",
      message: "Validating dual path request",
      progress: 5,
      currentStep: 1,
      totalSteps: 10,
      timestamp: new Date().toISOString(),
    });

    // Check cache for both paths
    const [pathACache, pathBCache] = await Promise.all([
      this.redisCache.getCachedPortData(request.siteCode, "A", request.direction),
      this.redisCache.getCachedPortData(request.siteCode, "B", request.direction),
    ]);

    // Check freshness
    const [pathAFresh, pathBFresh] = await Promise.all([
      this.redisCache.checkDataFreshness(request.siteCode, "A", request.direction, this.CACHE_TTL_HOURS),
      this.redisCache.checkDataFreshness(request.siteCode, "B", request.direction, this.CACHE_TTL_HOURS),
    ]);

    // If both paths are cached and fresh
    if (pathACache && pathBCache && pathAFresh.isFresh && pathBFresh.isFresh) {
      Logger.info(`${comingFrom} - Dual path Redis cache HIT`);

      const combinedData = this.combineDualPathData(pathACache.data, pathBCache.data, request);
      const filteredData = this.applyCacheFilters(combinedData, request);

      // Check if flows need to be extracted
      if (request.includeFlows && (!filteredData.flows || filteredData.flows.length === 0)) {
        const flows = await this.extractFlowsFromPorts(
          filteredData.ports,
          progressCallback,
          true,
          request, // Add this
        );

        filteredData.flows = flows;
        filteredData.totalFlows = flows.length;
        filteredData.flowsByPath = {
          A: flows.filter((f) => f.extractedPath === "A"),
          B: flows.filter((f) => f.extractedPath === "B"),
          total: flows.length,
        };
      }

      progressCallback({
        stage: "completed",
        message: "Dual path data retrieved from Redis cache",
        progress: 100,
        currentStep: 10,
        totalSteps: 10,
        timestamp: new Date().toISOString(),
      });

      return {
        success: true,
        data: filteredData,
      };
    }

    // Otherwise, fall back to DNA API
    Logger.info(`${comingFrom} - Dual path cache MISS - fetching from DNA API`);
    return await super.extractPortsWithProgress(request, progressCallback);
  }

  private combineDualPathData(
    pathAData: PortWorkflowData,
    pathBData: PortWorkflowData,
    request: PortWorkflowRequest,
  ): PortWorkflowData {
    const combinedFlows = [...(pathAData.flows || []), ...(pathBData.flows || [])];

    return {
      siteCode: request.siteCode,
      path: request.path,
      direction: request.direction,
      pathType: "dual",
      pathsProcessed: ["A", "B"],
      ports: [...pathAData.ports, ...pathBData.ports],
      portsByPath: {
        A: pathAData.ports,
        B: pathBData.ports,
        total: pathAData.ports.length + pathBData.ports.length,
      },
      totalPorts: pathAData.totalPorts + pathBData.totalPorts,
      flows: combinedFlows,
      totalFlows: combinedFlows.length,
      flowsByPath: {
        A: pathAData.flows || [],
        B: pathBData.flows || [],
        total: combinedFlows.length,
      },
      chassisProcessed: [...pathAData.chassisProcessed, ...pathBData.chassisProcessed],
      slotsProcessed: [...pathAData.slotsProcessed, ...pathBData.slotsProcessed],
      processingStats: {
        totalChassisFound: pathAData.processingStats.totalChassisFound + pathBData.processingStats.totalChassisFound,
        filteredChassisCount:
          pathAData.processingStats.filteredChassisCount + pathBData.processingStats.filteredChassisCount,
        totalSlotsFound: pathAData.processingStats.totalSlotsFound + pathBData.processingStats.totalSlotsFound,
        filteredSlotsCount: pathAData.processingStats.filteredSlotsCount + pathBData.processingStats.filteredSlotsCount,
        totalPortsExtracted: pathAData.totalPorts + pathBData.totalPorts,
        processingTimeMs: 0,
        apiCallsPerformed: {
          siteApiCalls: 0,
          chassisApiCalls: 0,
          slotApiCalls: 0,
          portApiCalls: 0,
        },
      },
    };
  }

  private applyCacheFilters(data: PortWorkflowData, request: PortWorkflowRequest): PortWorkflowData {
    let filteredPorts = data.ports;
    let filteredFlows = data.flows || [];

    // Apply signal type filter to ports
    if (request.signalType) {
      filteredPorts = filteredPorts.filter((port) => port.signalType === request.signalType);
      // Also filter flows by signal type
      filteredFlows = filteredFlows.filter((flow) => flow.signalType === request.signalType);
    }

    // Apply hitless capability filter
    if (request.hitlessCapability) {
      filteredPorts = filteredPorts.filter((port) => port.hitlessCapability === request.hitlessCapability);
      // Also filter flows by hitless capability
      filteredFlows = filteredFlows.filter((flow) => flow.hitlessCapability === request.hitlessCapability);
    }

    // Update portsByPath and flowsByPath with filtered results
    const portsByPath = {
      A: filteredPorts.filter((port) => port.extractedPath === "A"),
      B: filteredPorts.filter((port) => port.extractedPath === "B"),
      total: filteredPorts.length,
    };

    const flowsByPath = {
      A: filteredFlows.filter((flow) => flow.extractedPath === "A"),
      B: filteredFlows.filter((flow) => flow.extractedPath === "B"),
      total: filteredFlows.length,
    };

    return {
      ...data,
      ports: filteredPorts,
      flows: filteredFlows,
      portsByPath,
      flowsByPath,
      totalPorts: filteredPorts.length,
      totalFlows: filteredFlows.length,
      processingStats: {
        ...data.processingStats,
        totalPortsExtracted: filteredPorts.length,
        totalFlowsExtracted: filteredFlows.length,
      },
    };
  }

  // Cache management methods
  async invalidateCache(siteCode: string): Promise<void> {
    const comingFrom = "CachedExtractPortsSvc [invalidateCache]";

    try {
      await this.redisCache.invalidateSiteCache(siteCode);
      Logger.info(`${comingFrom} - Cache invalidated for site: ${siteCode}`);
    } catch (error: any) {
      Logger.error(`${comingFrom} - Error invalidating cache: ${error.message}`);
    }
  }

  async getCacheStatus(siteCode: string): Promise<any> {
    const comingFrom = "CachedExtractPortsSvc [getCacheStatus]";

    try {
      const [redisStats, mongoStatus, siteInventory] = await Promise.all([
        this.redisCache.getCacheStats(),
        this.syncService.checkMongoDataFreshness(siteCode),
        this.redisCache.getSiteInventorySummary(siteCode),
      ]);

      return {
        siteCode,
        redis: redisStats,
        mongodb: mongoStatus,
        inventory: siteInventory,
        timestamp: new Date().toISOString(),
      };
    } catch (error: any) {
      Logger.error(`${comingFrom} - Error getting cache status: ${error.message}`);
      return { siteCode, error: error.message };
    }
  }
}
