/**
 * api/extractPorts/controllers/extractPortsController.ts
 * The controller handling the endpoint logic
 */

import { Request, Response } from "express";
import { Inject, Service } from "typedi";
import { Logger } from "@gmnsrv/common";
import { ENDPOINTS, URL_INFO } from "@extractPorts/extractPortsApi";
import { getGlobalCacheServices, getGlobalServices } from "@api/index";
import { EnhancedExtractPortsSvc } from "@extractPorts/services/enhancedExtractPortsSvc";
import { PortWorkflowRequest, ProgressCallback } from "@portWorkflow/models/iPortWorkflow";
import { Get, JsonController, Param, Post, QueryParam, Req, Res } from "routing-controllers";

@JsonController(URL_INFO.contextPath)
@Service()
export class ExtractPortsController {
  constructor(
    @Inject("EnhancedExtractPortsSvc")
    private _enhancedExtractPortsSvc: EnhancedExtractPortsSvc,
  ) {
    Logger.info(`ExtractPortsController - Enhanced cached service injected via TypeDI`);
  }

  // MAIN ENDPOINT - Fixed based on test results
  @Get(ENDPOINTS.EXTRACT_PORTS_CACHE)
  public extractPortsCache(
    @QueryParam("siteCode") siteCode: string,
    @QueryParam("path") path: string,
    @QueryParam("direction") direction: string,
    @QueryParam("signalType") signalType: string | undefined,
    @QueryParam("hitlessCapability") hitlessCapability: string | undefined,
    @QueryParam("pathType") pathType: string | undefined,
    @QueryParam("includeFlows") includeFlows: string | undefined, // Important Parameter
    @Req() request: Request,
    @Res() response: Response,
  ): Response {
    // CRITICAL: Must return Response
    const comingFrom = "ExtractPortsController [extractPortsCache]";
    const requestId = `req_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;

    try {
      Logger.info(`${comingFrom} - Starting SSE for ${siteCode} (${requestId})`);

      // Validation
      if (!siteCode || !path || !direction) {
        response.status(400).json({
          error: "Missing required parameters: siteCode, path, direction",
        });
        return response;
      }

      if (!["A", "B"].includes(path)) {
        response.status(400).json({ error: 'Path must be "A" or "B"' });
        return response;
      }

      if (!["primaryIngress", "primaryEgress", "secondaryIngress", "secondaryEgress"].includes(direction)) {
        response.status(400).json({
          error: "Direction must be one of these primaryIngress, primaryEgress, secondaryIngress, secondaryEgress",
        });
        return response;
      }

      const validatedPathType =
        pathType && ["single", "dual"].includes(pathType) ? (pathType as "single" | "dual") : "single";

      // Validate includeFlows parameter
      const shouldIncludeFlows = includeFlows === "Y" || includeFlows === "y";

      // Set SSE headers
      response.writeHead(200, {
        "Content-Type": "text/event-stream",
        "Cache-Control": "no-cache",
        Connection: "keep-alive",
        "X-Accel-Buffering": "no",
      });

      // Send initial connection message
      response.write("retry: 10000\n\n");
      response.write(
        `data: ${JSON.stringify({
          stage: "connected",
          message: "SSE connection established",
          progress: 0,
          requestId: requestId,
          timestamp: new Date().toISOString(),
        })}\n\n`,
      );

      // Track connection state
      let isConnected = true;

      // Handle disconnection
      const cleanup = () => {
        isConnected = false;
        Logger.info(`${comingFrom} - Client disconnected (${requestId})`);
      };

      request.on("close", cleanup);
      request.on("end", cleanup);

      // Keep alive interval
      const keepAlive = setInterval(() => {
        if (isConnected && !response.writableEnded) {
          response.write(": heartbeat\n\n");
        } else {
          clearInterval(keepAlive);
        }
      }, 30000);

      // Build request with flows flag
      const extractRequest: PortWorkflowRequest = {
        siteCode,
        path: path as "A" | "B",
        direction: direction as any,
        signalType: signalType as any,
        hitlessCapability: hitlessCapability as any,
        pathType: validatedPathType,
        includeFlows: shouldIncludeFlows, // NEW FIELD
      };

      // Progress callback
      const progressCallback: ProgressCallback = (progress) => {
        if (!isConnected || response.writableEnded) {
          Logger.debug(`${comingFrom} - Skipping progress update, client disconnected`);
          return;
        }

        try {
          const data = JSON.stringify({
            ...progress,
            requestId: requestId,
          });
          response.write(`data: ${data}\n\n`);
          Logger.info(`${comingFrom} - Progress: ${progress.stage} - ${progress.progress}%`);
        } catch (error) {
          Logger.error(`${comingFrom} - Error writing progress: ${error}`);
          isConnected = false;
        }
      };

      // Execute extraction asynchronously
      setImmediate(async () => {
        try {
          Logger.info(`${comingFrom} - Starting extraction for ${siteCode} (includeFlows: ${shouldIncludeFlows})`);

          const result = await this._enhancedExtractPortsSvc.extractPortsWithProgress(extractRequest, progressCallback);

          if (isConnected && !response.writableEnded) {
            // Send completion stage event (optional, for backward compatibility)
            response.write(
              `data: ${JSON.stringify({
                stage: "completed",
                message: "Extraction completed successfully",
                success: true,
                totalPorts: result.data?.totalPorts || 0,
                totalFlows: result.data?.totalFlows || 0, // Include flow count
                requestId: requestId,
                timestamp: new Date().toISOString(),
              })}\n\n`,
            );

            // Send completion event with full data (matching legacy format)
            const completionData = {
              type: "completion",
              success: true,
              data: result, // This contains { success: true, data: {...actual port data...} }
              timestamp: new Date().toISOString(),
            };

            response.write(`event: complete\ndata: ${JSON.stringify(completionData)}\n\n`);

            Logger.info(
              `${comingFrom} - Extraction completed for ${siteCode} with ${result.data?.totalPorts || 0} ports and ${result.data?.totalFlows || 0} flows`,
            );

            // Clean up after a short delay
            setTimeout(() => {
              clearInterval(keepAlive);
              if (!response.writableEnded) {
                response.end();
              }
            }, 100);
          }
        } catch (error: any) {
          Logger.error(`${comingFrom} - Extraction error: ${error.message}`);

          if (isConnected && !response.writableEnded) {
            response.write(
              `event: error\ndata: ${JSON.stringify({
                error: error.message,
                requestId: requestId,
                timestamp: new Date().toISOString(),
              })}\n\n`,
            );

            clearInterval(keepAlive);
            response.end();
          }
        }
      });

      // CRITICAL: Return response to prevent routing-controllers from processing it
      return response;
    } catch (error: any) {
      Logger.error(`${comingFrom} - Setup error: ${error.message}`);

      if (!response.headersSent) {
        response.status(500).json({ error: error.message });
      }

      return response;
    }
  }

  /**
   * TODO: Cache management endpoints:
   * Cache invalidation with event publishing
   * Event system health > GET /api/dna/extractPorts/events/health
   * Event statistics > GET /api/dna/extractPorts/events/stats
   */

  // Cache operations (with events)
  // POST /api/dna/extractPorts/cache/invalidate/GDIH
  // Manual sync trigger with enhanced event publishing
  @Post("/cache/invalidate/:siteCode")
  public async invalidateCache(@Param("siteCode") siteCode: string, @Req() request: any): Promise<any> {
    const comingFrom = "ExtractPortsController [invalidateCache]";

    try {
      Logger.info(`${comingFrom} - Invalidating cache for site: ${siteCode}`);

      const userId = request.user?.id || request.headers["x-user-id"] || "unknown";

      await this._enhancedExtractPortsSvc.invalidateCache(siteCode, userId);

      return {
        success: true,
        message: `Cache invalidated for site ${siteCode}`,
        siteCode: siteCode,
        userId: userId,
        timestamp: new Date().toISOString(),
      };
    } catch (error: any) {
      Logger.error(`${comingFrom} - Error invalidating cache: ${error.message}`);
      return {
        success: false,
        error: error.message,
        siteCode: siteCode,
        timestamp: new Date().toISOString(),
      };
    }
  }

  @Get("/cache/status/:siteCode")
  public async getCacheStatus(@Param("siteCode") siteCode: string): Promise<any> {
    const comingFrom = "ExtractPortsController [getCacheStatus]";

    try {
      Logger.info(`${comingFrom} - Getting cache status for site: ${siteCode}`);

      const status = await this._enhancedExtractPortsSvc.getCacheStatus(siteCode);

      return {
        success: true,
        data: status,
        timestamp: new Date().toISOString(),
      };
    } catch (error: any) {
      Logger.error(`${comingFrom} - Error getting cache status: ${error.message}`);
      return {
        success: false,
        error: error.message,
        timestamp: new Date().toISOString(),
      };
    }
  }

  @Get("/cache/stats")
  public async getCacheStats(): Promise<any> {
    const comingFrom = "ExtractPortsController [getCacheStats]";

    try {
      const services = getGlobalServices();

      if (!services) {
        return {
          success: false,
          error: "Cache services not initialized",
          timestamp: new Date().toISOString(),
        };
      }

      const stats = await services.monitoringService.getCacheMetrics();

      return {
        success: true,
        data: stats,
        timestamp: new Date().toISOString(),
      };
    } catch (error: any) {
      Logger.error(`${comingFrom} - Error getting cache stats: ${error.message}`);
      return {
        success: false,
        error: error.message,
        timestamp: new Date().toISOString(),
      };
    }
  }

  // Manual Sync trigger with event publishing
  @Post("/sync/trigger/:siteCode")
  public async triggerManualSync(
    @Param("siteCode") siteCode: string,
    @QueryParam("force") force: boolean = false,
  ): Promise<any> {
    const comingFrom = "ExtractPortsController [triggerManualSync]";

    try {
      Logger.info(`${comingFrom} - Triggering manual sync for site: ${siteCode}, force: ${force}`);

      const cacheServices = getGlobalCacheServices();

      if (!cacheServices) {
        return {
          success: false,
          error: "Cache services not initialized",
          timestamp: new Date().toISOString(),
        };
      }

      const jobId = await cacheServices.scheduledSyncService.triggerManualSync(siteCode, force);

      return {
        success: true,
        jobId,
        message: `Manual sync triggered for ${siteCode}`,
        siteCode: siteCode,
        forceRefresh: force,
        timestamp: new Date().toISOString(),
      };
    } catch (error: any) {
      Logger.error(`${comingFrom} - Error triggering manual sync: ${error.message}`);
      return {
        success: false,
        error: error.message,
        siteCode: siteCode,
        timestamp: new Date().toISOString(),
      };
    }
  }

  // NATS health check endpoint
  @Get("/events/health")
  public async getEventsHealth(): Promise<any> {
    const comingFrom = "extractPortsController [getEventsHealth]";

    try {
      const services = getGlobalServices();

      if (!services) {
        return {
          success: false,
          error: "Global services not available",
          timestamp: new Date().toISOString(),
        };
      }

      // Get NATS health from wrapper
      const { natsWrapper } = await import("@app/nats-wrapper");
      const natsHealth = await natsWrapper.healthCheck();

      return {
        success: true,
        data: {
          nats: natsHealth,
          eventBus: services.eventBus ? "initialized" : "not_initialized",
          cacheIntegration: services.cacheEventIntegration ? "initialized" : "not_initialized",
        },
        timestamp: new Date().toISOString(),
      };
    } catch (error: any) {
      Logger.error(`${comingFrom} - Error getting events health: ${error.message}`);
      return {
        success: false,
        error: error.message,
        timestamp: new Date().toISOString(),
      };
    }
  }

  // Event statistics endpoint
  @Get("/events/stats")
  public async getEventStats(): Promise<any> {
    const comingFrom = "extractPortsController [getEventStats]";

    try {
      const { natsWrapper } = await import("@app/nats-wrapper");
      const stats = natsWrapper.getConnectionStats();

      return {
        success: true,
        data: {
          nats: stats,
          events: {
            publishedEvents: stats.metrics.publishedEvents,
            receivedEvents: stats.metrics.receivedEvents,
            errors: stats.metrics.errors,
            uptime: stats.metrics.uptime,
          },
        },
        timestamp: new Date().toISOString(),
      };
    } catch (error: any) {
      Logger.error(`${comingFrom} - Error getting event stats: ${error.message}`);
      return {
        success: false,
        error: error.message,
        timestamp: new Date().toISOString(),
      };
    }
  }

  // TODO - Validate & testing for Sync methods

  @Get("/sync/status")
  public async getSyncStatus(): Promise<any> {
    const comingFrom = "ExtractPortsController [getSyncStatus]";

    try {
      const cacheServices = getGlobalCacheServices();

      if (!cacheServices) {
        return {
          success: false,
          error: "Cache services not initialized",
          timestamp: new Date().toISOString(),
        };
      }

      const status = cacheServices.scheduledSyncService.getSyncStatus();
      return {
        success: true,
        data: status,
        timestamp: new Date().toISOString(),
      };
    } catch (error: any) {
      Logger.error(`${comingFrom} - Error getting sync status: ${error.message}`);
      return {
        success: false,
        error: error.message,
        timestamp: new Date().toISOString(),
      };
    }
  }

  @Get("/sync/statistics")
  public async getSyncStatistics(): Promise<any> {
    const comingFrom = "ExtractPortsController [getSyncStatistics]";

    try {
      const cacheServices = getGlobalCacheServices();

      if (!cacheServices) {
        return {
          success: false,
          error: "Cache services not initialized",
          timestamp: new Date().toISOString(),
        };
      }

      const stats = await cacheServices.scheduledSyncService.getSyncStatistics();
      return {
        success: true,
        data: stats,
        timestamp: new Date().toISOString(),
      };
    } catch (error: any) {
      Logger.error(`${comingFrom} - Error getting sync statistics: ${error.message}`);
      return {
        success: false,
        error: error.message,
        timestamp: new Date().toISOString(),
      };
    }
  }

  // Test SSE endpoints - simple test without any service calls

  // Working test endpoint
  @Get("/test-sse-simple")
  public testSSESimple(@Req() req: Request, @Res() res: Response): Response {
    console.log("SSE Test endpoint called");

    // CRITICAL: Set headers correctly
    res.writeHead(200, {
      "Content-Type": "text/event-stream",
      "Cache-Control": "no-cache",
      Connection: "keep-alive",
      "X-Accel-Buffering": "no", // Disable Nginx buffering
    });

    // Send initial message immediately
    res.write("retry: 10000\n\n");
    res.write('data: {"message": "Connected", "counter": 0}\n\n');

    let counter = 0;
    let isConnected = true;

    // Handle client disconnect
    req.on("close", () => {
      console.log("Client disconnected");
      isConnected = false;
    });

    // Send updates every second
    const interval = setInterval(() => {
      if (!isConnected) {
        clearInterval(interval);
        return;
      }

      counter++;

      try {
        res.write(`data: {"message": "Update", "counter": ${counter}}\n\n`);

        if (counter >= 5) {
          res.write('event: complete\ndata: {"message": "Done"}\n\n');
          clearInterval(interval);
          res.end();
        }
      } catch (error) {
        console.error("Error writing to response:", error);
        clearInterval(interval);
        isConnected = false;
      }
    }, 1000);

    // IMPORTANT: Return the response object to prevent routing-controllers from ending it
    return res;
  }

  // Debug endpoint with immediate response
  @Get("/debug-cache-immediate")
  public async debugCacheImmediate(
    @QueryParam("siteCode") siteCode: string,
    @QueryParam("path") path: string,
    @QueryParam("direction") direction: string,
    @Res() response: Response,
  ): Promise<void> {
    const comingFrom = "ExtractPortsController [debugCacheImmediate]";

    try {
      Logger.info(`${comingFrom} - Debug cache check for ${siteCode}`);

      // Just check cache without SSE
      const cached = await this._enhancedExtractPortsSvc.redisCache.getCachedPortData(
        siteCode,
        path as "A" | "B",
        direction as any,
      );

      response.json({
        cached: !!cached,
        data: cached?.data || null,
        timestamp: new Date().toISOString(),
      });
    } catch (error: any) {
      Logger.error(`${comingFrom} - Error: ${error.message}`);
      response.status(500).json({ error: error.message });
    }
  }

  // Simpler version of the main endpoint with better error handling:
  @Get("/extractPortsCacheDebug")
  public async extractPortsCacheDebug(
    @QueryParam("siteCode") siteCode: string,
    @QueryParam("path") path: string,
    @QueryParam("direction") direction: string,
    @Req() request: Request,
    @Res() response: Response,
  ): Promise<void> {
    const comingFrom = "ExtractPortsController [extractPortsCacheDebug]";
    const requestId = `debug_${Date.now()}`;

    Logger.info(`${comingFrom} - Starting debug SSE for ${siteCode} (${requestId})`);

    // Set headers
    response.setHeader("Content-Type", "text/event-stream");
    response.setHeader("Cache-Control", "no-cache");
    response.setHeader("Connection", "keep-alive");
    response.setHeader("X-Accel-Buffering", "no");

    // Don't use writeHead, use setHeader instead
    response.status(200);

    // Write initial data
    response.write("retry: 10000\n\n");
    response.write(
      `data: {"stage":"connected","message":"Debug connection established","requestId":"${requestId}"}\n\n`,
    );

    let disconnected = false;

    request.on("close", () => {
      Logger.info(`${comingFrom} - Client disconnected (${requestId})`);
      disconnected = true;
    });

    try {
      // Small delay to test connection
      await new Promise((resolve) => setTimeout(resolve, 100));

      if (disconnected) {
        Logger.info(`${comingFrom} - Connection already closed (${requestId})`);
        return;
      }

      // Send progress
      response.write(`data: {"stage":"checking","message":"Checking cache...","progress":20}\n\n`);

      // Actually check cache
      const cached = await this._enhancedExtractPortsSvc.redisCache.getCachedPortData(
        siteCode,
        path as "A" | "B",
        direction as any,
      );

      if (disconnected) return;

      if (cached) {
        response.write(`data: {"stage":"found","message":"Found in cache","progress":50}\n\n`);

        await new Promise((resolve) => setTimeout(resolve, 500));
        if (disconnected) return;

        response.write(
          `data: {"stage":"completed","message":"Cache hit","progress":100,"data":${JSON.stringify(cached.data)}}\n\n`,
        );
      } else {
        response.write(`data: {"stage":"not-found","message":"Not in cache","progress":100}\n\n`);
      }

      response.write(`event: complete\ndata: {"message":"Debug complete"}\n\n`);
      response.end();
    } catch (error: any) {
      Logger.error(`${comingFrom} - Error: ${error.message}`);
      if (!disconnected && !response.writableEnded) {
        response.write(`event: error\ndata: {"error":"${error.message}"}\n\n`);
        response.end();
      }
    }
  }
}
