/**
 * api/portWorkflow/controllers/portWorkflowController.ts
 * Controller - REST endpoints with routing-controllers decorators
 *
 * API Workflow Process:
 * Site Validation → Checks if site exists
 * Chassis Discovery → Gets all chassis for site from DNA API
 * Chassis Filtering → Filters for A1105 chassis with correct path suffix
 * Detailed Chassis Info → Gets full chassis details including slot relationships
 * Slot Extraction → Extracts MS slots from each chassis
 * Port Discovery → Gets ports from each slot based on direction
 * Signal Type Mapping → Maps product groups to signal types (VIP/SDI/ASI)
 * Result Grouping → Groups ports by signal type and hitless capability
 * Performance Metrics → Collects timing and API call statistics
 */

import { Request, Response } from "express";
import { Service } from "typedi";
import { Logger } from "@gmnsrv/common";
import { URL_INFO } from "@portWorkflow/portWorkflowApi";
import { portWorkflowSvc } from "@portWorkflow/services/portWorkflowSvc";
import { PortWorkflowRequest, ProgressUpdate } from "@portWorkflow/models/iPortWorkflow";
import { Get, JsonController, OnUndefined, QueryParam, Req, Res } from "routing-controllers";

@JsonController(URL_INFO.contextPath)
@Service()
export class PortWorkflowController {
  constructor(public _portWorkflowSvc: portWorkflowSvc) {}

  /**
   * 9 - Extract ports for single/dual path - SSE IMPLEMENTATION
   * GET /api/dna/portWorkflow/extractPortsStream
   * GET /api/dna/portWorkflow/extractPortsStream?siteCode=ULHZ&path=A&direction=Ingress&pathType=single
   * GET /api/dna/portWorkflow/extractPortsStream?siteCode=ULHZ&path=A&direction=Ingress&pathType=dual
   * Purpose: Extract ports with live progress updates via Server-Sent Events
   */
  @Get("/extractPortsStream")
  @OnUndefined(200) // tell routing-controllers not to process the response
  public async extractPortsStream(
    @QueryParam("siteCode") siteCode: string,
    @QueryParam("path") path: string,
    @QueryParam("direction") direction: string,
    @QueryParam("signalType") signalType: string | undefined,
    @QueryParam("hitlessCapability") hitlessCapability: string | undefined,
    @QueryParam("pathType") pathType: string | undefined, // NEW: "single" | "dual"
    @Req() request: Request,
    @Res() response: Response,
  ): Promise<void> {
    const comingFrom = "Inventory [extractPortsStream]";

    try {
      Logger.info(`${comingFrom} - Starting SSE extraction for ${siteCode}`);

      // Validate required parameters
      if (!siteCode || !path || !direction) {
        response.status(400).json({
          error: "Missing required parameters: siteCode, path, direction",
        });
        return;
      }

      // Validate enum values
      if (!["A", "B"].includes(path)) {
        response.status(400).json({ error: 'Path must be "A" or "B"' });
        return;
      }

      if (!["primaryIngress", "primaryEgress", "secondaryIngress", "secondaryEgress"].includes(direction)) {
        response.status(400).json({
          error: "Direction must be one of these primaryIngress, primaryEgress, secondaryIngress, secondaryEgress",
        });
        return;
      }

      if (signalType && !["VIP", "SDI", "ASI"].includes(signalType)) {
        response.status(400).json({ error: 'signalType must be "VIP", "SDI", or "ASI"' });
        return;
      }

      if (hitlessCapability && !["Hitless", "Non-Hitless"].includes(hitlessCapability)) {
        response.status(400).json({
          error: 'hitlessCapability must be "Hitless" or "Non-Hitless"',
        });
        return;
      }

      // Validate pathType parameter
      const validatedPathType =
        pathType && ["single", "dual"].includes(pathType) ? (pathType as "single" | "dual") : "single";

      if (pathType && !["single", "dual"].includes(pathType)) {
        response.status(400).json({ error: 'pathType must be "single" or "dual"' });
        return;
      }

      Logger.info(`${comingFrom} - Extraction mode: ${validatedPathType} path(s)`);

      // Set SSE headers
      response.writeHead(200, {
        "Content-Type": "text/event-stream",
        "Cache-Control": "no-cache",
        Connection: "keep-alive",
        "Access-Control-Allow-Origin": "*",
        "Access-Control-Allow-Headers": "Cache-Control",
      });

      // Send initial connection confirmation
      response.write(
        `data: ${JSON.stringify({
          stage: "connected",
          message: `Connection established for ${validatedPathType} path extraction`,
          progress: 0,
          currentStep: 0,
          totalSteps: validatedPathType === "dual" ? 10 : 8, // More steps for dual path
          timestamp: new Date().toISOString(),
        })}\n\n`,
      );

      // Keep connection alive with heartbeat
      const keepAlive = setInterval(() => {
        response.write(": heartbeat\n\n");
      }, 30000);

      // Build request object with proper type casting
      const extractRequest: PortWorkflowRequest = {
        siteCode,
        path: path as "A" | "B",
        // direction: direction as "Ingress" | "Egress",
        direction: direction as "primaryIngress" | "primaryEgress" | "secondaryIngress" | "secondaryEgress",
        signalType: signalType as "VIP" | "SDI" | "ASI" | undefined,
        hitlessCapability: hitlessCapability as "Hitless" | "Non-Hitless" | undefined,
        pathType: validatedPathType, // NEW
      };

      // Progress callback function
      const progressCallback = (progress: ProgressUpdate) => {
        const data = JSON.stringify(progress);
        response.write(`data: ${data}\n\n`);
        Logger.info(`${comingFrom} - Progress: ${progress.stage} - ${progress.progress}%`);
      };

      try {
        // Start the extraction with progress updates
        const result = await this._portWorkflowSvc.extractPortsWithProgress(extractRequest, progressCallback);

        // Send completion event
        const completionData = JSON.stringify({
          type: "completion",
          success: true,
          data: result,
          timestamp: new Date().toISOString(),
        });
        response.write(`event: complete\ndata: ${completionData}\n\n`);

        Logger.info(
          `${comingFrom} - Extraction completed successfully with ${result.data.totalPorts} ports from ${result.data.pathsProcessed.join(" & ")} path(s)`,
        );
      } catch (extractionError: any) {
        Logger.error(`${comingFrom} - Extraction error: ${extractionError.message}`);

        // Send error event
        const errorData = JSON.stringify({
          type: "error",
          success: false,
          error: extractionError.message,
          timestamp: new Date().toISOString(),
        });
        response.write(`event: error\ndata: ${errorData}\n\n`);
      }

      // Cleanup and close
      clearInterval(keepAlive);
      response.end();

      Logger.info(`${comingFrom} - SSE stream completed`);
    } catch (error: any) {
      Logger.error(`${comingFrom} - SSE setup error: ${error.message}`);

      if (!response.headersSent) {
        response.status(500).json({ error: error.message });
      } else {
        const errorData = JSON.stringify({
          type: "error",
          success: false,
          error: error.message,
          timestamp: new Date().toISOString(),
        });
        response.write(`event: error\ndata: ${errorData}\n\n`);
        response.end();
      }
    }
  }
}
