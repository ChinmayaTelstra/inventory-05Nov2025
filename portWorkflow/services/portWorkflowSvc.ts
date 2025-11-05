import { Service } from "typedi";
import {
  AllPortExtractionResult,
  AllPortsProcessingStats,
  ChassisFilterResult,
  ExtractAllPortsData,
  ExtractAllPortsRequest,
  ExtractAllPortsResponse,
  PortExtractionResult,
  PortWorkflowData,
  PortWorkflowRequest,
  PortWorkflowResponse,
  ProcessingStats,
  ProgressCallback,
  SlotFilterResult,
} from "@portWorkflow/models/iPortWorkflow";
import { Logger } from "@gmnsrv/common";
import { SlotDetails } from "@slot/models/iSlot";
import { slotSvc } from "@slot/services/slotSvc";
import { chassisSvc } from "@chassis/services/chassisSvc";
import { ChassisDetails, ChassisObject } from "@chassis/models/iChassis";
import { CHASSIS_PATTERNS, PORT_PATTERNS, PROCESSING_CONFIG, SLOT_PATTERNS } from "@portWorkflow/portWorkflowApi";

/**
 * api/portWorkflow/services/portWorkflowSvc.ts
 * Extraction of ports from chassis/slots
 */

@Service()
export class portWorkflowSvc {
  constructor(
    public _chassisSvc: chassisSvc,
    public _slotSvc: slotSvc,
  ) {}

  /**
   * Extract ports with signal type mapping and hitless capability detection
   * Workflow: Site → Chassis (A1105 + Path) → MS Slots → Ports → Signal Type Mapping → Hitless Detection
   * Site → Chassis (A1105 + Path) → MS Slots →
   * Get Slot Details → Extract Signal Type → Extract Ports →
   * Map Hitless Capability → Apply Filters
   */
  async extractPorts(request: PortWorkflowRequest): Promise<PortWorkflowResponse> {
    const startTime = Date.now();
    const comingFrom = "Inventory [PortWorkflowSvc: extractPorts]";

    try {
      Logger.info(`${comingFrom} - Starting SLOT-BASED port extraction for: ${JSON.stringify(request)}`);

      // Validate request
      this.validateRequest(request);

      // Initialize processing stats
      const processingStats: ProcessingStats = {
        totalChassisFound: 0,
        filteredChassisCount: 0,
        totalSlotsFound: 0,
        filteredSlotsCount: 0,
        totalPortsExtracted: 0,
        processingTimeMs: 0,
        apiCallsPerformed: {
          siteApiCalls: 0,
          chassisApiCalls: 0,
          slotApiCalls: 0,
          portApiCalls: 0,
        },
      };

      // Step 1: Get Site data and filter chassis by path and A1105 pattern
      Logger.info(
        `${comingFrom} - Step 1: Getting site data and filtering A1105 chassis for site ${request.siteCode} on path ${request.path}`,
      );
      const chassisResults = await this.getFilteredChassisFromSiteResponse(
        request.siteCode,
        request.path,
        processingStats,
      );

      if (chassisResults.length === 0) {
        Logger.warn(`${comingFrom} - No A1105 chassis found for site ${request.siteCode} on path ${request.path}`);
        return this.createEmptyResponse(request, processingStats, startTime, []);
      }

      // Step 2: Get detailed chassis information
      Logger.info(`${comingFrom} - Step 2: Getting detailed chassis information for ${chassisResults.length} chassis`);
      const detailedChassisResults = await this.getDetailedChassisInformation(chassisResults, processingStats);

      // Step 3: Extract MS slots from detailed chassis
      Logger.info(`${comingFrom} - Step 3: Getting MS slots from ${detailedChassisResults.length} chassis`);
      const slotResults = await this.getFilteredSlotsFromDetailedChassis(detailedChassisResults, processingStats);

      if (slotResults.length === 0) {
        Logger.warn(`${comingFrom} - No MS slots found in chassis`);
        return this.createEmptyResponse(request, processingStats, startTime, []);
      }

      // Step 4: Extract ports from slots WITH signal type mapping and hitless detection
      Logger.info(`${comingFrom} - Step 4: Extracting ports from ${slotResults.length} slots with signal type mapping`);
      const portResults = await this.extractPortsFromSlotsWithSignalTypeMapping(
        slotResults,
        request.direction,
        processingStats,
      );

      // Step 5: Apply optional filters if specified
      const filteredResults = this.applyFilters(portResults, request);

      // Calculate final stats
      processingStats.totalPortsExtracted = filteredResults.length;
      processingStats.processingTimeMs = Date.now() - startTime;

      const responseData: PortWorkflowData = {
        siteCode: request.siteCode,
        path: request.path,
        direction: request.direction,
        pathType: request.pathType || "single",
        pathsProcessed: [request.path],
        ports: filteredResults,
        totalPorts: processingStats.totalPortsExtracted,
        chassisProcessed: chassisResults.map((c) => c.chassisName),
        slotsProcessed: slotResults.map((s) => s.slotName),
        processingStats: processingStats,
      };

      const response: PortWorkflowResponse = {
        success: true,
        data: responseData,
      };

      Logger.info(
        `${comingFrom} - Successfully extracted ${processingStats.totalPortsExtracted} ports in ${processingStats.processingTimeMs}ms`,
      );
      return response;
    } catch (error: any) {
      const processingTime = Date.now() - startTime;
      Logger.error(`${comingFrom} - Error during port extraction: ${error.message}`);

      const errorStats: ProcessingStats = {
        totalChassisFound: 0,
        filteredChassisCount: 0,
        totalSlotsFound: 0,
        filteredSlotsCount: 0,
        totalPortsExtracted: 0,
        processingTimeMs: processingTime,
        apiCallsPerformed: {
          siteApiCalls: 0,
          chassisApiCalls: 0,
          slotApiCalls: 0,
          portApiCalls: 0,
        },
      };

      const errorData: PortWorkflowData = {
        siteCode: request.siteCode,
        path: request.path,
        direction: request.direction,
        pathType: request.pathType || "single",
        pathsProcessed: [],
        ports: [],
        totalPorts: 0,
        chassisProcessed: [],
        slotsProcessed: [],
        processingStats: errorStats,
      };

      return {
        success: false,
        data: errorData,
        error: error.message,
      };
    }
  }

  /**
   * Extract ports from slots WITH signal type mapping and hitless capability detection
   * This is the key difference from extractAllPorts - we get signal types from slots
   */
  private async extractPortsFromSlotsWithSignalTypeMapping(
    slotResults: SlotFilterResult[],
    direction: "primaryIngress" | "primaryEgress" | "secondaryIngress" | "secondaryEgress",
    processingStats: ProcessingStats,
  ): Promise<PortExtractionResult[]> {
    const comingFrom = "Inventory [extractPortsFromSlotsWithSignalTypeMapping]";

    try {
      const portResults: PortExtractionResult[] = [];
      const portPattern =
        direction === "primaryIngress" || direction === "secondaryIngress" ? PORT_PATTERNS.TX : PORT_PATTERNS.RX;

      Logger.info(
        `${comingFrom} - Extracting ${direction} ports (pattern: ${portPattern}) from ${slotResults.length} slots WITH signal type mapping`,
      );

      // Process slots in batches
      const batchSize = PROCESSING_CONFIG.MAX_CONCURRENT_SLOT_CALLS;
      for (let i = 0; i < slotResults.length; i += batchSize) {
        const batch = slotResults.slice(i, i + batchSize);

        const batchPromises = batch.map(async (slot) => {
          try {
            processingStats.apiCallsPerformed.slotApiCalls++;
            Logger.info(`${comingFrom} - Getting slot details for: ${slot.slotName} (ID: ${slot.slotId})`);

            // IMPORTANT: The slot service seems to be returning the raw API response (array)
            // rather than extracting the data field. Let's handle both cases.
            const slotRawResponse = await this._slotSvc.getSlot(slot.slotId);

            let slotDetails: SlotDetails;

            // Handle case where API returns array directly (current situation)
            if (Array.isArray(slotRawResponse)) {
              if (slotRawResponse.length === 0) {
                Logger.warn(`${comingFrom} - Empty slot array response for slot ${slot.slotId}`);
                return [];
              }
              slotDetails = slotRawResponse[0]; // Take first element
              Logger.info(`${comingFrom} - Using first element from slot array for ${slot.slotName}`);
            }
            // Handle case where API returns single object (expected case)
            else if (slotRawResponse && typeof slotRawResponse === "object" && slotRawResponse.id) {
              slotDetails = slotRawResponse;
              Logger.info(`${comingFrom} - Using direct slot object for ${slot.slotName}`);
            }
            // Handle null/undefined response
            else {
              Logger.error(
                `${comingFrom} - Invalid slot response for slot ${slot.slotId}: ${JSON.stringify(slotRawResponse)}`,
              );
              return [];
            }

            // In the slot processing, after getting slotDetails
            if (!slotDetails || !slotDetails.id) {
              Logger.error(
                `${comingFrom} - Invalid slot details structure for ${slot.slotName}: ${JSON.stringify(slotDetails).substring(0, 200)}`,
              );
              return [];
            }

            Logger.info(`${comingFrom} - Valid slot: ${slotDetails.name} (ID: ${slotDetails.id})`);

            // Extract signal type from slot's resourceLookup
            const signalType = this.getSignalTypeFromSlotWorking(slotDetails, slot.slotName);

            // Extract the path from the chassis name
            const extractedPath = this.getPathFromChassisName(slot.chassisName);

            Logger.info(
              `${comingFrom} - Slot ${slot.slotName} has signal type: ${signalType} on Path: ${extractedPath}`,
            );

            // Extract ports from slot's resourceRelationship
            const portsInSlot = this.getPortsFromSlotWorking(slotDetails, portPattern, slot.slotName);

            Logger.info(`${comingFrom} - Found ${portsInSlot.length} ${direction} ports in slot ${slot.slotName}`);

            // Convert to expected result format with signal type and hitless capability
            // In the port mapping section, update the hitless capability call
            return portsInSlot.map((port): PortExtractionResult => {
              const portName = port.resource.name || "";
              const hitlessCapability = this.getHitlessCapabilityFromPortName(
                portName,
                extractedPath, // Pass the path parameter
              );

              return {
                chassisId: slot.chassisId,
                chassisName: slot.chassisName,
                slotId: slot.slotId,
                slotName: slotDetails.publicIdentifier || slot.slotName,
                signalType: signalType,
                portId: port.resource.id,
                portName: portName,
                hitlessCapability: hitlessCapability,
                extractedPath: extractedPath,
              };
            });
          } catch (error: any) {
            Logger.error(`${comingFrom} - Error processing slot ${slot.slotId}: ${error.message}`);
            return [];
          }
        });

        const batchResults = await Promise.all(batchPromises);
        batchResults.forEach((result) => portResults.push(...result));
      }

      Logger.info(
        `${comingFrom} - Total extracted: ${portResults.length} ${direction} ports with signal type mapping from ${slotResults.length} slots`,
      );

      // Log summary by signal type for debugging
      if (portResults.length > 0) {
        const summaryBySignalType = portResults.reduce(
          (acc, port) => {
            acc[port.signalType] = (acc[port.signalType] || 0) + 1;
            return acc;
          },
          {} as Record<string, number>,
        );
        Logger.info(`${comingFrom} - Port extraction by signal type: ${JSON.stringify(summaryBySignalType)}`);
      } else {
        Logger.warn(`${comingFrom} - No ports extracted! Check slot responses and filtering logic.`);
      }

      return portResults;
    } catch (error: any) {
      Logger.error(`${comingFrom} - Error extracting ports with signal type mapping: ${error.message}`);
      throw error;
    }
  }

  // Helper method to extract path from chassis name
  private getPathFromChassisName(chassisName: string): "A" | "B" {
    // Check if chassis name ends with A or B pattern
    if (CHASSIS_PATTERNS.PATH_A_PATTERN.test(chassisName)) {
      return "A";
    } else if (CHASSIS_PATTERNS.PATH_B_PATTERN.test(chassisName)) {
      return "B";
    }
    // Default to A if pattern not found
    return "A";
  }

  /**
   * Step 1: Get Site response and filter chassis from it
   * This calls the Site API first: {{baseUrl}}/{{resource}}/resource?siteCode=GDIH
   * Then extracts chassis that match our criteria from the Site response
   */
  private async getFilteredChassisFromSiteResponse(
    siteCode: string,
    path: "A" | "B",
    processingStats: ProcessingStats,
  ): Promise<ChassisFilterResult[]> {
    const comingFrom = "Inventory [portWorkflowSvc: getFilteredChassisFromSiteResponse]";

    try {
      // Call Site API using siteCode to get the site data which contains chassis list
      processingStats.apiCallsPerformed.siteApiCalls++;
      Logger.info(`${comingFrom} - Calling Site API for siteCode: ${siteCode}`);

      // This should call the endpoint: {{baseUrl}}/{{resource}}/resource?siteCode=GDIH
      // But currently we need to use chassis API that filters by siteCode
      // TODO: Update this when Site API is available to return chassis list
      const chassisArray: ChassisObject[] = await this._chassisSvc.getChassisExecuter(siteCode);
      processingStats.totalChassisFound = chassisArray.length;

      Logger.info(`${comingFrom} - Retrieved ${chassisArray.length} chassis from site ${siteCode}`);
      Logger.info(`${comingFrom} - Available chassis: ${chassisArray.map((c) => c.name).join(", ")}`);

      const pathPattern = path === "A" ? CHASSIS_PATTERNS.PATH_A_PATTERN : CHASSIS_PATTERNS.PATH_B_PATTERN;

      const filteredChassis = chassisArray.filter((chassis) => {
        // FIXED: Add null safety check
        const chassisName = chassis.name;

        if (!chassisName) {
          Logger.warn(`${comingFrom} - Chassis ${chassis.id} has null/empty name, skipping`);
          return false;
        }

        // Check if chassis name contains A1105 pattern
        const hasA1105Pattern = chassisName.includes(CHASSIS_PATTERNS.APERI);
        // Check if chassis name matches path pattern (e.g., ends with -1A, -2A, -3A for Path A)
        const hasCorrectPath = pathPattern.test(chassisName);

        Logger.info(
          `${comingFrom} - Checking chassis: ${chassisName}, hasA1105: ${hasA1105Pattern}, hasPath: ${hasCorrectPath} (pattern: ${pathPattern})`,
        );

        if (hasA1105Pattern && hasCorrectPath) {
          Logger.info(`${comingFrom} - Selected chassis: ${chassisName} (ID: ${chassis.id})`);
          return true;
        }
        return false;
      });

      processingStats.filteredChassisCount = filteredChassis.length;

      // Convert to our result format with chassis IDs that we'll use for detailed calls
      const results: ChassisFilterResult[] = filteredChassis.map((chassis) => ({
        chassisId: chassis.id,
        chassisName: chassis.name!, // We know it's not null because we filtered out nulls
        siteId: chassis.siteId,
      }));

      Logger.info(
        `${comingFrom} - Filtered ${results.length} A1105 chassis on path ${path} from ${chassisArray.length} total chassis`,
      );

      if (results.length === 0) {
        Logger.warn(
          `${comingFrom} - No matching chassis found. Looking for pattern "${CHASSIS_PATTERNS.APERI}" ending with "${pathPattern}"`,
        );
      } else {
        Logger.info(
          `${comingFrom} - Selected chassis IDs: ${results.map((r) => `${r.chassisName}(${r.chassisId})`).join(", ")}`,
        );
      }

      return results;
    } catch (error: any) {
      Logger.error(`${comingFrom} - Error getting chassis from site response: ${error.message}`);
      throw error;
    }
  }

  /**
   * Step 2: Get detailed chassis information using the filtered chassis IDs
   * This calls the Chassis API for each chassis ID: {{baseUrl}}/{{resource}}/resource?id=86564
   */
  private async getDetailedChassisInformation(
    chassisResults: ChassisFilterResult[],
    processingStats: ProcessingStats,
  ): Promise<ChassisDetails[]> {
    const comingFrom = "Inventory [getDetailedChassisInformation]";

    try {
      const detailedChassisResults: ChassisDetails[] = [];

      Logger.info(`${comingFrom} - Getting detailed information for ${chassisResults.length} chassis`);

      // Process chassis in batches to avoid overwhelming the API
      const batchSize = PROCESSING_CONFIG.MAX_CONCURRENT_CHASSIS_CALLS;
      for (let i = 0; i < chassisResults.length; i += batchSize) {
        const batch = chassisResults.slice(i, i + batchSize);

        const batchPromises = batch.map(async (chassis) => {
          try {
            processingStats.apiCallsPerformed.chassisApiCalls++;
            Logger.info(
              `${comingFrom} - Getting detailed info for chassis ${chassis.chassisName} (ID: ${chassis.chassisId})`,
            );

            // This calls: {{baseUrl}}/{{resource}}/resource?id=86564
            const chassisDetails: ChassisDetails[] = await this._chassisSvc.getChassisIdExecuter(chassis.chassisId);

            if (chassisDetails.length === 0) {
              Logger.warn(`${comingFrom} - No detailed info found for chassis ${chassis.chassisId}`);
              return null;
            }

            const chassisDetail = chassisDetails[0];
            Logger.info(
              `${comingFrom} - Got detailed info for chassis ${chassisDetail.name}, contains ${chassisDetail.resourceRelationship.length} resources`,
            );

            return chassisDetail;
          } catch (error: any) {
            Logger.error(
              `${comingFrom} - Error getting detailed info for chassis ${chassis.chassisId}: ${error.message}`,
            );
            return null;
          }
        });

        const batchResults = await Promise.all(batchPromises);
        batchResults.forEach((result) => {
          if (result) {
            detailedChassisResults.push(result);
          }
        });
      }

      Logger.info(
        `Inventory [PortWorkflowSvc] - Successfully got detailed information for ${detailedChassisResults.length} chassis`,
      );
      return detailedChassisResults;
    } catch (error: any) {
      Logger.error(`Inventory [PortWorkflowSvc] - Error getting detailed chassis information: ${error.message}`);
      throw error;
    }
  }

  // Step 3: Get and filter MS slots from detailed chassis information
  private async getFilteredSlotsFromDetailedChassis(
    detailedChassisResults: ChassisDetails[],
    processingStats: ProcessingStats,
  ): Promise<SlotFilterResult[]> {
    try {
      const slotResults: SlotFilterResult[] = [];

      detailedChassisResults.forEach((chassisDetail) => {
        // Log all slots found
        const allSlots = chassisDetail.resourceRelationship.filter(
          (rel) => rel.relationshipType === "contains" && rel.resource["@referredType"] === "Slot",
        );

        Logger.info(`Inventory [PortWorkflowSvc] - Chassis ${chassisDetail.name} has ${allSlots.length} total slots`);

        // Extract MS slots
        const msSlots = allSlots.filter((rel) => rel.resource.name?.startsWith(SLOT_PATTERNS.MS_PREFIX));

        processingStats.totalSlotsFound += msSlots.length;

        Logger.info(`Inventory [PortWorkflowSvc] - Found ${msSlots.length} MS slots in chassis ${chassisDetail.name}`);

        msSlots.forEach((slot) => {
          Logger.info(`Inventory [PortWorkflowSvc] - Adding MS slot: ${slot.resource.name} (ID: ${slot.resource.id})`);

          slotResults.push({
            slotId: slot.resource.id,
            slotName: slot.resource.name || "",
            chassisId: chassisDetail.id,
            chassisName: chassisDetail.name,
          });
        });
      });

      processingStats.filteredSlotsCount = slotResults.length;

      // Log summary
      Logger.info(
        `Inventory [PortWorkflowSvc] - MS slots found: ${slotResults.map((s) => `${s.slotName}(${s.slotId})`).join(", ")}`,
      );

      return slotResults;
    } catch (error: any) {
      Logger.error(`Inventory [PortWorkflowSvc] - Error filtering slots: ${error.message}`);
      throw error;
    }
  }

  /**
   * Extract ALL ports directly from chassis based on site, path, and direction only
   * POST /api/dna/portWorkflow/extractAllPorts
   * No slot-level processing, no signal type filtering, no hitless filtering
   * Workflow:
   * 1. Get Site data → Filter A1105 chassis by path
   * 2. For each chassis → Get detailed chassis info
   * 3. Extract ports directly from chassis resourceRelationship
   * 4. Filter ports by direction (TX for Ingress, RX for Egress)
   */

  async extractAllPorts(request: ExtractAllPortsRequest): Promise<ExtractAllPortsResponse> {
    const startTime = Date.now();
    const comingFrom = "Inventory [PortWorkflowSvc: extractAllPorts]";

    try {
      Logger.info(`${comingFrom} - Starting ALL ports extraction for: ${JSON.stringify(request)}`);

      // Validate request
      this.validateAllPortsRequest(request);

      // Initialize processing stats (compatible with existing ProcessingStats)
      const processingStats: AllPortsProcessingStats = {
        totalChassisFound: 0,
        filteredChassisCount: 0,
        totalSlotsFound: 0, // Set to 0 since we skip slot processing
        filteredSlotsCount: 0, // Set to 0 since we skip slot processing
        totalPortsExtracted: 0,
        processingTimeMs: 0,
        apiCallsPerformed: {
          siteApiCalls: 0,
          chassisApiCalls: 0,
          slotApiCalls: 0, // Set to 0 since we skip slot processing
          portApiCalls: 0, // Set to 0 since we extract from chassis directly
        },
      };

      // Step 1: Get Site data and filter chassis by path and A1105 pattern
      Logger.info(
        `${comingFrom} - Step 1: Getting site data and filtering A1105 chassis for site ${request.siteCode} on path ${request.path}`,
      );

      // Reuse existing method but pass the AllPortsProcessingStats
      // We need to create a temporary ProcessingStats object for the existing method
      const tempProcessingStats = {
        totalChassisFound: 0,
        filteredChassisCount: 0,
        totalSlotsFound: 0,
        filteredSlotsCount: 0,
        totalPortsExtracted: 0,
        processingTimeMs: 0,
        apiCallsPerformed: {
          siteApiCalls: 0,
          chassisApiCalls: 0,
          slotApiCalls: 0,
          portApiCalls: 0,
        },
      };

      const chassisResults = await this.getFilteredChassisFromSiteResponse(
        request.siteCode,
        request.path,
        tempProcessingStats,
      );

      // Copy relevant stats back to our AllPortsProcessingStats
      processingStats.totalChassisFound = tempProcessingStats.totalChassisFound;
      processingStats.filteredChassisCount = tempProcessingStats.filteredChassisCount;
      processingStats.apiCallsPerformed.siteApiCalls = tempProcessingStats.apiCallsPerformed.siteApiCalls;

      if (chassisResults.length === 0) {
        Logger.warn(`${comingFrom} - No A1105 chassis found for site ${request.siteCode} on path ${request.path}`);
        return this.createEmptyAllPortsResponse(request, processingStats, startTime);
      }

      // Step 2: Get detailed chassis information and extract ports directly
      Logger.info(
        `${comingFrom} - Step 2: Getting detailed chassis info and extracting ALL ports from ${chassisResults.length} chassis`,
      );
      const allPortsResults = await this.extractAllPortsDirectlyFromChassis(
        chassisResults,
        request.direction,
        processingStats,
      );

      // Calculate final stats
      processingStats.totalPortsExtracted = allPortsResults.length;
      processingStats.processingTimeMs = Date.now() - startTime;

      const responseData: ExtractAllPortsData = {
        siteCode: request.siteCode,
        path: request.path,
        direction: request.direction,
        ports: allPortsResults,
        totalPorts: processingStats.totalPortsExtracted,
        chassisProcessed: chassisResults.map((c) => c.chassisName),
        processingStats: processingStats,
      };

      const response: ExtractAllPortsResponse = {
        success: true,
        data: responseData,
      };

      Logger.info(
        `${comingFrom} - Successfully extracted ${processingStats.totalPortsExtracted} ALL ports in ${processingStats.processingTimeMs}ms`,
      );
      return response;
    } catch (error: any) {
      const processingTime = Date.now() - startTime;
      Logger.error(`${comingFrom} - Error during ALL ports extraction: ${error.message}`);

      const errorStats: AllPortsProcessingStats = {
        totalChassisFound: 0,
        filteredChassisCount: 0,
        totalSlotsFound: 0,
        filteredSlotsCount: 0,
        totalPortsExtracted: 0,
        processingTimeMs: processingTime,
        apiCallsPerformed: {
          siteApiCalls: 0,
          chassisApiCalls: 0,
          slotApiCalls: 0,
          portApiCalls: 0,
        },
      };

      const errorData: ExtractAllPortsData = {
        siteCode: request.siteCode,
        path: request.path,
        direction: request.direction,
        ports: [],
        totalPorts: 0,
        chassisProcessed: [],
        processingStats: errorStats,
      };

      return {
        success: false,
        data: errorData,
        error: error.message,
      };
    }
  }

  /**
   * Extract ALL ports directly from chassis (bypassing slot-level processing)
   * This is the key difference from the extractPorts method
   */

  private async extractAllPortsDirectlyFromChassis(
    chassisResults: ChassisFilterResult[],
    direction: "primaryIngress" | "primaryEgress" | "secondaryIngress" | "secondaryEgress",
    processingStats: AllPortsProcessingStats,
  ): Promise<AllPortExtractionResult[]> {
    const comingFrom = "Inventory [PortWorkflowSvc: extractAllPortsDirectlyFromChassis]";

    try {
      const allPortsResults: AllPortExtractionResult[] = [];
      const portPattern =
        // direction === "Ingress" ? PORT_PATTERNS.TX : PORT_PATTERNS.RX;
        direction === "primaryIngress" || direction === "secondaryIngress" ? PORT_PATTERNS.TX : PORT_PATTERNS.RX;

      Logger.info(
        `${comingFrom} - Extracting ALL ${direction} ports (pattern: ${portPattern}) directly from ${chassisResults.length} chassis`,
      );

      // Process chassis in batches to avoid overwhelming the API
      const batchSize = PROCESSING_CONFIG.MAX_CONCURRENT_CHASSIS_CALLS;
      for (let i = 0; i < chassisResults.length; i += batchSize) {
        const batch = chassisResults.slice(i, i + batchSize);

        const batchPromises = batch.map(async (chassis) => {
          try {
            processingStats.apiCallsPerformed.chassisApiCalls++;
            Logger.info(
              `${comingFrom} - Getting detailed info for chassis ${chassis.chassisName} (ID: ${chassis.chassisId})`,
            );

            // Call getChassis API: {{baseUrl}}/{{resource}}/resource?id=86564
            const chassisDetails: ChassisDetails[] = await this._chassisSvc.getChassisIdExecuter(chassis.chassisId);

            if (chassisDetails.length === 0) {
              Logger.warn(`${comingFrom} - No detailed info found for chassis ${chassis.chassisId}`);
              return [];
            }

            const chassisDetail = chassisDetails[0];
            Logger.info(
              `${comingFrom} - Got detailed info for chassis ${chassisDetail.name}, scanning ${chassisDetail.resourceRelationship.length} resources for ports`,
            );

            // Extract ports DIRECTLY from chassis resourceRelationship
            // Looking for: relationshipType="contains" + @referredType="Port" + name contains direction pattern
            const portsInChassis = chassisDetail.resourceRelationship.filter(
              (rel) =>
                rel.relationshipType === "contains" &&
                rel.resource["@referredType"] === "Port" &&
                rel.resource.name && // Port must have a name
                rel.resource.name.includes(portPattern), // Must match direction (TX/RX)
            );

            Logger.info(
              `${comingFrom} - Found ${portsInChassis.length} ${direction} ports in chassis ${chassisDetail.name}`,
            );

            // Convert to our result format
            const chassisPortResults: AllPortExtractionResult[] = portsInChassis.map((port) => {
              const portName = port.resource.name || "";
              Logger.info(
                `${comingFrom} - Extracted port: ${portName} (ID: ${port.resource.id}) from chassis ${chassisDetail.name}`,
              );

              return {
                chassisId: chassisDetail.id,
                chassisName: chassisDetail.name,
                portId: port.resource.id,
                portName: portName,
              };
            });

            return chassisPortResults;
          } catch (error: any) {
            Logger.error(`${comingFrom} - Error processing chassis ${chassis.chassisId}: ${error.message}`);
            return [];
          }
        });

        const batchResults = await Promise.all(batchPromises);
        batchResults.forEach((result) => allPortsResults.push(...result));
      }

      Logger.info(
        `${comingFrom} - Total extracted: ${allPortsResults.length} ALL ${direction} ports from ${chassisResults.length} chassis`,
      );

      // Log summary by chassis for debugging
      const summaryByChassis = chassisResults.map((chassis) => {
        const chassisPorts = allPortsResults.filter((p) => p.chassisId === chassis.chassisId);
        return `${chassis.chassisName}: ${chassisPorts.length} ports`;
      });
      Logger.info(`${comingFrom} - Port extraction summary: ${summaryByChassis.join(", ")}`);

      return allPortsResults;
    } catch (error: any) {
      Logger.error(`${comingFrom} - Error extracting ALL ports from chassis: ${error.message}`);
      throw error;
    }
  }

  // Validate the extractAllPorts request
  private validateAllPortsRequest(request: ExtractAllPortsRequest): void {
    if (!request.siteCode || request.siteCode.trim() === "") {
      throw new Error("Site code is required");
    }

    if (!["A", "B"].includes(request.path)) {
      throw new Error('Path must be either "A" or "B"');
    }

    if (!["primaryIngress", "primaryEgress", "secondaryIngress", "secondaryEgress"].includes(request.direction)) {
      throw new Error(
        "Direction must be one of these primaryIngress, primaryEgress, secondaryIngress, secondaryEgress",
      );
    }
  }

  // Create empty response for extractAllPorts when no data found
  private createEmptyAllPortsResponse(
    request: ExtractAllPortsRequest,
    processingStats: AllPortsProcessingStats,
    startTime: number,
  ): ExtractAllPortsResponse {
    const emptyData: ExtractAllPortsData = {
      siteCode: request.siteCode,
      path: request.path,
      direction: request.direction,
      ports: [],
      totalPorts: 0,
      chassisProcessed: [],
      processingStats: {
        ...processingStats,
        processingTimeMs: Date.now() - startTime,
      },
    };

    return {
      success: true,
      data: emptyData,
    };
  }

  // Extract ports with progress callback
  async extractPortsWithProgress(
    request: PortWorkflowRequest,
    progressCallback: ProgressCallback,
  ): Promise<PortWorkflowResponse> {
    const startTime = Date.now();
    const comingFrom = "Inventory [PortWorkflowSvc: extractPortsWithProgress]";

    try {
      Logger.info(`${comingFrom} - Starting port extraction with progress tracking`);
      Logger.info(`${comingFrom} - Mode: ${request.pathType || "single"} path extraction`);

      // Send initial progress
      const totalSteps = request.pathType === "dual" ? 10 : 8;
      progressCallback({
        stage: "validation",
        message: `Validating request parameters for ${request.pathType || "single"} path extraction`,
        progress: 5,
        currentStep: 1,
        totalSteps: totalSteps,
        timestamp: new Date().toISOString(),
      });

      // Validate request
      this.validateRequest(request);

      // Initialize processing stats
      const processingStats: ProcessingStats = {
        totalChassisFound: 0,
        filteredChassisCount: 0,
        totalSlotsFound: 0,
        filteredSlotsCount: 0,
        totalPortsExtracted: 0,
        processingTimeMs: 0,
        apiCallsPerformed: {
          siteApiCalls: 0,
          chassisApiCalls: 0,
          slotApiCalls: 0,
          portApiCalls: 0,
        },
      };

      // FIXED: Determine which paths to process
      const pathsToProcess: ("A" | "B")[] = request.pathType === "dual" ? ["A", "B"] : [request.path];
      const pathsProcessed: string[] = [];

      Logger.info(`${comingFrom} - Will process paths: ${pathsToProcess.join(", ")}`);

      // FIXED: Call Site API only once before the loop
      progressCallback({
        stage: "chassis-discovery",
        message: `Calling Site API for ${request.siteCode} (will filter for ${pathsToProcess.join(" & ")} path(s))`,
        progress: 15,
        currentStep: 2,
        totalSteps: totalSteps,
        timestamp: new Date().toISOString(),
      });

      // Get ALL chassis for the site once - FIXED: Only one API call
      processingStats.apiCallsPerformed.siteApiCalls++;
      const allChassisArray: ChassisObject[] = await this._chassisSvc.getChassisExecuter(request.siteCode);
      processingStats.totalChassisFound = allChassisArray.length;

      Logger.info(`${comingFrom} - Retrieved ${allChassisArray.length} total chassis from site ${request.siteCode}`);

      // Initialize results arrays
      const allChassisResults: ChassisFilterResult[] = [];
      const allPortResults: PortExtractionResult[] = [];
      const allSlotsProcessed: string[] = [];

      // Process each path
      for (let pathIndex = 0; pathIndex < pathsToProcess.length; pathIndex++) {
        const currentPath = pathsToProcess[pathIndex];

        Logger.info(`${comingFrom} - Processing path ${currentPath} (${pathIndex + 1}/${pathsToProcess.length})`);

        // Adjust progress based on which path we're processing
        const baseProgress = request.pathType === "dual" ? pathIndex * 45 : 0;
        const stepOffset = request.pathType === "dual" ? pathIndex * 4 : 0;

        // Step 1: Filter chassis for current path from cached result
        progressCallback({
          stage: "chassis-discovery",
          message: `Filtering A1105 chassis for site ${request.siteCode} on path ${currentPath}${request.pathType === "dual" ? ` (${pathIndex + 1}/${pathsToProcess.length})` : ""}`,
          progress: 18 + baseProgress,
          currentStep: 2 + stepOffset,
          totalSteps: totalSteps,
          data: {
            currentPath,
            pathIndex: pathIndex + 1,
            totalPaths: pathsToProcess.length,
          },
          timestamp: new Date().toISOString(),
        });

        // FIXED: Filter from cached chassis array instead of calling API again
        const chassisResults = this.filterChassisForPath(allChassisArray, currentPath);

        if (chassisResults.length === 0) {
          Logger.warn(`${comingFrom} - No A1105 chassis found for path ${currentPath}`);
          if (request.pathType === "single") {
            return this.createEmptyResponse(request, processingStats, startTime, pathsProcessed);
          }
          // For dual path, continue with other path
          continue;
        }

        allChassisResults.push(...chassisResults);
        pathsProcessed.push(currentPath);

        progressCallback({
          stage: "chassis-discovery",
          message: `Found ${chassisResults.length} A1105 chassis on path ${currentPath}`,
          progress: 25 + baseProgress,
          currentStep: 2 + stepOffset,
          totalSteps: totalSteps,
          data: {
            filteredChassis: chassisResults.length,
            chassisNames: chassisResults.map((r) => r.chassisName),
          },
          timestamp: new Date().toISOString(),
        });

        // Step 2: Get detailed chassis info
        progressCallback({
          stage: "chassis-details",
          message: `Getting detailed information for ${chassisResults.length} chassis on path ${currentPath}`,
          progress: 30 + baseProgress,
          currentStep: 3 + stepOffset,
          totalSteps: totalSteps,
          data: { currentPath, chassisFound: chassisResults.length },
          timestamp: new Date().toISOString(),
        });

        const detailedChassisResults = await this.getDetailedChassisInformationWithProgress(
          chassisResults,
          processingStats,
          progressCallback,
          baseProgress,
          stepOffset,
          totalSteps,
        );

        // Step 3: Extract slots
        progressCallback({
          stage: "slot-extraction",
          message: `Extracting MS slots from ${detailedChassisResults.length} chassis on path ${currentPath}`,
          progress: 50 + baseProgress,
          currentStep: 4 + stepOffset,
          totalSteps: totalSteps,
          timestamp: new Date().toISOString(),
        });

        const slotResults = await this.getFilteredSlotsFromDetailedChassisWithProgress(
          detailedChassisResults,
          processingStats,
          progressCallback,
          baseProgress,
          stepOffset,
          totalSteps,
        );

        if (slotResults.length === 0) {
          Logger.warn(`${comingFrom} - No MS slots found in chassis on path ${currentPath}`);
          if (request.pathType === "single") {
            return this.createEmptyResponse(request, processingStats, startTime, pathsProcessed);
          }
          // For dual path, continue with other path
          continue;
        }

        // Add slots to processed list
        allSlotsProcessed.push(...slotResults.map((s) => s.slotName));

        // Step 4: Extract ports with path information
        progressCallback({
          stage: "port-extraction",
          message: `Extracting ${request.direction} ports from ${slotResults.length} slots on path ${currentPath}`,
          progress: 70 + baseProgress,
          currentStep: 5 + stepOffset,
          totalSteps: totalSteps,
          data: { currentPath, slotsFound: slotResults.length },
          timestamp: new Date().toISOString(),
        });

        const pathPortResults = await this.extractPortsFromSlotsWithSignalTypeMappingWithProgress(
          slotResults,
          request.direction,
          processingStats,
          progressCallback,
          currentPath, // Pass current path
          baseProgress,
          stepOffset,
          totalSteps,
        );

        allPortResults.push(...pathPortResults);
      }

      // Final steps: Apply filters and finalize
      progressCallback({
        stage: "filtering",
        message: `Applying signal type and hitless capability filters across ${pathsProcessed.join(" & ")} path(s)`,
        progress: 85,
        currentStep: totalSteps - 2,
        totalSteps: totalSteps,
        data: {
          pathsProcessed,
          portsExtracted: allPortResults.length,
          totalPaths: pathsToProcess.length,
        },
        timestamp: new Date().toISOString(),
      });

      const filteredResults = this.applyFilters(allPortResults, request);

      progressCallback({
        stage: "finalizing",
        message: `Finalizing results for ${request.pathType || "single"} path extraction`,
        progress: 95,
        currentStep: totalSteps - 1,
        totalSteps: totalSteps,
        data: { finalPortCount: filteredResults.length },
        timestamp: new Date().toISOString(),
      });

      // FIXED: Calculate final stats correctly
      processingStats.totalPortsExtracted = filteredResults.length;
      processingStats.processingTimeMs = Date.now() - startTime;
      processingStats.filteredChassisCount = allChassisResults.length; // FIXED: Total chassis processed across all paths
      processingStats.filteredSlotsCount = allSlotsProcessed.length; // FIXED: Total MS slots processed

      // FIXED: Separate ports by path for easier ui rendering
      const portsByPath = {
        A: filteredResults.filter((port) => port.extractedPath === "A"),
        B: filteredResults.filter((port) => port.extractedPath === "B"),
        total: filteredResults.length,
      };

      const responseData: PortWorkflowData = {
        siteCode: request.siteCode,
        path: request.path,
        direction: request.direction,
        pathType: request.pathType || "single",
        pathsProcessed: pathsProcessed,
        ports: filteredResults, // Keep existing for backward compatibility

        // FIXED: Add ports separated by path
        portsByPath: portsByPath,

        totalPorts: processingStats.totalPortsExtracted,
        chassisProcessed: allChassisResults.map((c) => c.chassisName),
        slotsProcessed: allSlotsProcessed,
        processingStats: processingStats,
      };

      const response: PortWorkflowResponse = {
        success: true,
        data: responseData,
      };

      Logger.info(
        `${comingFrom} - Successfully extracted ${processingStats.totalPortsExtracted} ports from ${pathsProcessed.join(" & ")} path(s) in ${processingStats.processingTimeMs}ms`,
      );
      return response;
    } catch (error: any) {
      const processingTime = Date.now() - startTime;
      Logger.error(`${comingFrom} - Error during port extraction: ${error.message}`);

      progressCallback({
        stage: "error",
        message: `Error during extraction: ${error.message}`,
        progress: 0,
        currentStep: 0,
        totalSteps: 8,
        error: error.message,
        timestamp: new Date().toISOString(),
      });

      const errorStats: ProcessingStats = {
        totalChassisFound: 0,
        filteredChassisCount: 0,
        totalSlotsFound: 0,
        filteredSlotsCount: 0,
        totalPortsExtracted: 0,
        processingTimeMs: processingTime,
        apiCallsPerformed: {
          siteApiCalls: 0,
          chassisApiCalls: 0,
          slotApiCalls: 0,
          portApiCalls: 0,
        },
      };

      const errorData: PortWorkflowData = {
        siteCode: request.siteCode,
        path: request.path,
        direction: request.direction,
        pathType: request.pathType || "single",
        pathsProcessed: [],
        ports: [],
        totalPorts: 0,
        chassisProcessed: [],
        slotsProcessed: [],
        processingStats: errorStats,
      };

      return {
        success: false,
        data: errorData,
        error: error.message,
      };
    }
  }

  // FIXED: New method to filter chassis for a specific path from cached array
  private filterChassisForPath(chassisArray: ChassisObject[], path: "A" | "B"): ChassisFilterResult[] {
    const comingFrom = "Inventory [filterChassisForPath]";

    const pathPattern = path === "A" ? CHASSIS_PATTERNS.PATH_A_PATTERN : CHASSIS_PATTERNS.PATH_B_PATTERN;

    Logger.info(`${comingFrom} - Filtering chassis for path ${path} using pattern: ${pathPattern}`);

    const filteredChassis = chassisArray.filter((chassis) => {
      const chassisName = chassis.name;

      if (!chassisName) {
        Logger.warn(`${comingFrom} - Chassis ${chassis.id} has null/empty name, skipping`);
        return false;
      }

      const hasA1105Pattern = chassisName.includes(CHASSIS_PATTERNS.APERI);
      const hasCorrectPath = pathPattern.test(chassisName);

      if (hasA1105Pattern && hasCorrectPath) {
        Logger.info(`${comingFrom} - SELECTED: ${chassisName} (ID: ${chassis.id}) for path ${path}`);
        return true;
      }

      return false;
    });

    const results: ChassisFilterResult[] = filteredChassis.map((chassis) => ({
      chassisId: chassis.id,
      chassisName: chassis.name,
      siteId: chassis.siteId,
    }));

    Logger.info(`${comingFrom} - Found ${results.length} A1105 chassis on path ${path}`);

    return results;
  }

  // Enhanced detailed chassis info with progress updates
  private async getDetailedChassisInformationWithProgress(
    chassisResults: ChassisFilterResult[],
    processingStats: ProcessingStats,
    progressCallback: ProgressCallback,
    baseProgress: number = 0,
    stepOffset: number = 0,
    totalSteps: number = 8,
  ): Promise<ChassisDetails[]> {
    const comingFrom = "Inventory [getDetailedChassisInformationWithProgress]";

    try {
      const detailedChassisResults: ChassisDetails[] = [];
      Logger.info(`${comingFrom} - Getting detailed information for ${chassisResults.length} chassis`);

      // Process chassis in batches to avoid overwhelming the API
      const batchSize = PROCESSING_CONFIG.MAX_CONCURRENT_CHASSIS_CALLS;

      for (let i = 0; i < chassisResults.length; i += batchSize) {
        const batch = chassisResults.slice(i, i + batchSize);
        const batchNum = Math.floor(i / batchSize) + 1;
        const totalBatches = Math.ceil(chassisResults.length / batchSize);

        progressCallback({
          stage: "chassis-details",
          message: `Processing chassis batch ${batchNum}/${totalBatches} (${batch.length} chassis)`,
          progress: 30 + baseProgress + 15 * (i / chassisResults.length),
          currentStep: 3 + stepOffset,
          totalSteps: totalSteps,
          data: {
            batchNum,
            totalBatches,
            batchSize: batch.length,
            processingChassis: batch.map((c) => c.chassisName),
          },
          timestamp: new Date().toISOString(),
        });

        const batchPromises = batch.map(async (chassis) => {
          try {
            processingStats.apiCallsPerformed.chassisApiCalls++;
            const chassisDetails = await this._chassisSvc.getChassisIdExecuter(chassis.chassisId);
            return chassisDetails.length > 0 ? chassisDetails[0] : null;
          } catch (error: any) {
            Logger.error(`${comingFrom} - Error getting details for chassis ${chassis.chassisId}: ${error.message}`);
            return null;
          }
        });

        const batchResults = await Promise.all(batchPromises);
        batchResults.forEach((result) => {
          if (result) {
            detailedChassisResults.push(result);
          }
        });
      }

      progressCallback({
        stage: "chassis-details",
        message: `Completed detailed info for ${detailedChassisResults.length} chassis`,
        progress: 45 + baseProgress,
        currentStep: 3 + stepOffset,
        totalSteps: totalSteps,
        data: { detailedChassisCount: detailedChassisResults.length },
        timestamp: new Date().toISOString(),
      });

      return detailedChassisResults;
    } catch (error: any) {
      Logger.error(`${comingFrom} - Error getting detailed chassis information: ${error.message}`);
      throw error;
    }
  }

  // FIXED: Enhanced slot extraction with correct statistics tracking
  private async getFilteredSlotsFromDetailedChassisWithProgress(
    detailedChassisResults: ChassisDetails[],
    processingStats: ProcessingStats,
    progressCallback: ProgressCallback,
    baseProgress: number = 0,
    stepOffset: number = 0,
    totalSteps: number = 8,
  ): Promise<SlotFilterResult[]> {
    const comingFrom = "Inventory [getFilteredSlotsFromDetailedChassisWithProgress]";
    const slotResults: SlotFilterResult[] = [];

    progressCallback({
      stage: "slot-extraction",
      message: `Scanning ${detailedChassisResults.length} chassis for MS slots`,
      progress: 52 + baseProgress,
      currentStep: 4 + stepOffset,
      totalSteps: totalSteps,
      timestamp: new Date().toISOString(),
    });

    detailedChassisResults.forEach((chassisDetail, index) => {
      // FIXED: Count ALL slots first (for totalSlotsFound)
      const allSlots = chassisDetail.resourceRelationship.filter(
        (rel) => rel.relationshipType === "contains" && rel.resource["@referredType"] === "Slot",
      );

      // Then filter for MS slots only
      const msSlots = allSlots.filter((rel) => rel.resource.name?.startsWith(SLOT_PATTERNS.MS_PREFIX));

      // FIXED: Update statistics correctly
      processingStats.totalSlotsFound += allSlots.length; // ALL slots from this chassis

      Logger.info(
        `${comingFrom} - Chassis ${chassisDetail.name}: ${allSlots.length} total slots, ${msSlots.length} MS slots`,
      );

      msSlots.forEach((slot) => {
        slotResults.push({
          slotId: slot.resource.id,
          slotName: slot.resource.name || "",
          chassisId: chassisDetail.id,
          chassisName: chassisDetail.name,
        });
      });

      // Update progress for each chassis processed
      const progressPercent = 52 + baseProgress + 8 * ((index + 1) / detailedChassisResults.length);
      progressCallback({
        stage: "slot-extraction",
        message: `Processed ${index + 1}/${detailedChassisResults.length} chassis - found ${msSlots.length} MS slots in ${chassisDetail.name}`,
        progress: progressPercent,
        currentStep: 4 + stepOffset,
        totalSteps: totalSteps,
        data: {
          chassisProcessed: index + 1,
          totalChassis: detailedChassisResults.length,
          currentChassis: chassisDetail.name,
          slotsInChassis: msSlots.length,
          totalSlotsFound: slotResults.length,
        },
        timestamp: new Date().toISOString(),
      });
    });

    // Note: filteredSlotsCount will be updated at the end of the main method

    progressCallback({
      stage: "slot-extraction",
      message: `Found ${slotResults.length} total MS slots across all chassis`,
      progress: 60 + baseProgress,
      currentStep: 4 + stepOffset,
      totalSteps: totalSteps,
      data: { totalSlots: slotResults.length },
      timestamp: new Date().toISOString(),
    });

    return slotResults;
  }

  // Enhanced port extraction with progress updates
  private async extractPortsFromSlotsWithSignalTypeMappingWithProgress(
    slotResults: SlotFilterResult[],
    direction: "primaryIngress" | "primaryEgress" | "secondaryIngress" | "secondaryEgress",
    processingStats: ProcessingStats,
    progressCallback: ProgressCallback,
    extractedPath: "A" | "B", // This parameter should already be in the method signature
    baseProgress: number = 0,
    stepOffset: number = 0,
    totalSteps: number = 8,
  ): Promise<PortExtractionResult[]> {
    const comingFrom = "Inventory [extractPortsFromSlotsWithSignalTypeMappingWithProgress]";

    const portResults: PortExtractionResult[] = [];
    const portPattern =
      // direction === "Ingress" ? PORT_PATTERNS.TX : PORT_PATTERNS.RX;
      direction === "primaryIngress" || direction === "secondaryIngress" ? PORT_PATTERNS.TX : PORT_PATTERNS.RX;

    const batchSize = PROCESSING_CONFIG.MAX_CONCURRENT_SLOT_CALLS;

    // FIXED: Better progress calculation for dual path
    const isDualPath = totalSteps === 10;

    // FIXED: Calculate progress ranges properly
    let startProgress: number;
    let endProgress: number;

    if (isDualPath) {
      // Path A: 40-45%, Path B: 75-85%
      startProgress = extractedPath === "A" ? 40 : 75;
      endProgress = extractedPath === "A" ? 45 : 85;
    } else {
      // Single path: 70-82%
      startProgress = 70;
      endProgress = 82;
    }

    progressCallback({
      stage: "port-extraction",
      message: `Starting port extraction from ${slotResults.length} slots on path ${extractedPath}`,
      progress: startProgress + baseProgress,
      currentStep: 5 + stepOffset,
      totalSteps: totalSteps,
      data: {
        totalSlots: slotResults.length,
        direction,
        portPattern,
        extractedPath,
      },
      timestamp: new Date().toISOString(),
    });

    for (let i = 0; i < slotResults.length; i += batchSize) {
      const batch = slotResults.slice(i, i + batchSize);
      const batchNum = Math.floor(i / batchSize) + 1;
      const totalBatches = Math.ceil(slotResults.length / batchSize);

      // FIXED: Calculate progress within the allocated range
      const progressRange = endProgress - startProgress;
      const batchProgress = startProgress + progressRange * 0.8 * (i / slotResults.length);

      progressCallback({
        stage: "port-extraction",
        message: `Processing slot batch ${batchNum}/${totalBatches} on path ${extractedPath} (${batch.length} slots)`,
        progress: Math.round(batchProgress),
        currentStep: 5 + stepOffset,
        totalSteps: totalSteps,
        data: {
          batchNum,
          totalBatches,
          batchSize: batch.length,
          processedSlots: i,
          totalSlots: slotResults.length,
          extractedPath,
        },
        timestamp: new Date().toISOString(),
      });

      const batchPromises = batch.map(async (slot) => {
        try {
          processingStats.apiCallsPerformed.slotApiCalls++;
          Logger.info(`${comingFrom} - Getting slot details for: ${slot.slotName} (ID: ${slot.slotId})`);

          const slotRawResponse = await this._slotSvc.getSlot(slot.slotId);

          // Add detailed logging
          Logger.info(
            `${comingFrom} - Slot ${slot.slotName} raw response type: ${Array.isArray(slotRawResponse) ? "array" : typeof slotRawResponse}`,
          );

          let slotDetails: SlotDetails;
          if (Array.isArray(slotRawResponse)) {
            if (slotRawResponse.length === 0) {
              Logger.warn(`${comingFrom} - Empty slot array response for slot ${slot.slotId}`);
              return [];
            }
            slotDetails = slotRawResponse[0];
          } else if (slotRawResponse && typeof slotRawResponse === "object" && slotRawResponse.id) {
            slotDetails = slotRawResponse;
          } else {
            Logger.error(`${comingFrom} - Invalid slot response structure for slot ${slot.slotId}`);
            return [];
          }

          // Log the number of relationships in the slot
          Logger.info(
            `${comingFrom} - Slot ${slot.slotName} has ${slotDetails.resourceRelationship?.length || 0} relationships`,
          );

          const signalType = this.getSignalTypeFromSlotWorking(slotDetails, slot.slotName);
          const portsInSlot = this.getPortsFromSlotWorking(slotDetails, portPattern, slot.slotName);

          // Add logging for ports found
          Logger.info(`${comingFrom} - Slot ${slot.slotName}: Found ${portsInSlot.length} ports (${direction})`);

          if (portsInSlot.length > 0) {
            portsInSlot.forEach((port) => {
              Logger.info(`${comingFrom} - Port found: ${port.resource.name} (ID: ${port.resource.id})`);
            });
          }

          // When mapping ports, use the extractedPath parameter that's passed to the method
          return portsInSlot.map((port): PortExtractionResult => {
            const portName = port.resource.name || "";
            const hitlessCapability = this.getHitlessCapabilityFromPortName(
              portName,
              extractedPath, // This should now work as extractedPath is a parameter
            );

            return {
              chassisId: slot.chassisId,
              chassisName: slot.chassisName,
              slotId: slot.slotId,
              slotName: slotDetails.publicIdentifier || slot.slotName,
              signalType: signalType,
              portId: port.resource.id,
              portName: portName,
              hitlessCapability: hitlessCapability,
              extractedPath: extractedPath, // Use the parameter here
            };
          });
        } catch (error: any) {
          Logger.error(
            `${comingFrom} - Error processing slot ${slot.slotId} on path ${extractedPath}: ${error.message}`,
          );
          return [];
        }
      });

      const batchResults = await Promise.all(batchPromises);
      batchResults.forEach((result) => portResults.push(...result));
    }

    // FIXED: Final progress for this path
    progressCallback({
      stage: "port-extraction",
      message: `Extracted ${portResults.length} total ${direction} ports from path ${extractedPath}`,
      progress: endProgress,
      currentStep: 5 + stepOffset,
      totalSteps: totalSteps,
      data: {
        totalPorts: portResults.length,
        direction,
        extractedPath,
        signalTypeSummary: this.getSignalTypeSummary(portResults),
      },
      timestamp: new Date().toISOString(),
    });

    return portResults;
  }

  // Helper method to get signal type summary
  private getSignalTypeSummary(portResults: any[]): Record<string, number> {
    return portResults.reduce(
      (acc, port) => {
        acc[port.signalType] = (acc[port.signalType] || 0) + 1;
        return acc;
      },
      {} as Record<string, number>,
    );
  }

  // Validate the incoming request
  private validateRequest(request: PortWorkflowRequest): void {
    if (!request.siteCode || request.siteCode.trim() === "") {
      throw new Error("Site code is required");
    }

    if (!["A", "B"].includes(request.path)) {
      throw new Error('Path must be either "A" or "B"');
    }

    if (!["primaryIngress", "primaryEgress", "secondaryIngress", "secondaryEgress"].includes(request.direction)) {
      throw new Error(
        "Direction must be one of these primaryIngress, primaryEgress, secondaryIngress, secondaryEgress",
      );
    }

    if (request.signalType && !["VIP", "SDI", "ASI"].includes(request.signalType)) {
      throw new Error("Signal type must be one of: VIP, SDI, ASI");
    }

    if (request.hitlessCapability && !["Hitless", "Non-Hitless"].includes(request.hitlessCapability)) {
      throw new Error('Hitless capability must be either "Hitless" or "Non-Hitless"');
    }

    // NEW: Validate pathType
    if (request.pathType && !["single", "dual"].includes(request.pathType)) {
      throw new Error('Path type must be either "single" or "dual"');
    }
  }

  // Create empty response with path information and when no data found
  private createEmptyResponse(
    request: PortWorkflowRequest,
    processingStats: ProcessingStats,
    startTime: number,
    pathsProcessed: string[],
  ): PortWorkflowResponse {
    const emptyData: PortWorkflowData = {
      siteCode: request.siteCode,
      path: request.path,
      direction: request.direction,
      pathType: request.pathType || "single",
      pathsProcessed: pathsProcessed,
      ports: [],
      portsByPath: {
        A: [],
        B: [],
        total: 0,
      },
      totalPorts: 0,
      chassisProcessed: [],
      slotsProcessed: [],
      processingStats: {
        ...processingStats,
        processingTimeMs: Date.now() - startTime,
      },
    };

    return {
      success: true,
      data: emptyData,
    };
  }

  // Apply optional filters to flat port results array
  private applyFilters(results: PortExtractionResult[], request: PortWorkflowRequest): PortExtractionResult[] {
    let filteredResults = results;

    // Filter by signal type if specified
    if (request.signalType) {
      filteredResults = filteredResults.filter((result) => result.signalType === request.signalType);
      Logger.info(
        `Inventory [PortWorkflowSvc] - Applied signal type filter: ${request.signalType}, results: ${filteredResults.length}`,
      );
    }

    // Filter by hitless capability if specified
    if (request.hitlessCapability) {
      filteredResults = filteredResults.filter((result) => result.hitlessCapability === request.hitlessCapability);
      Logger.info(
        `Inventory [PortWorkflowSvc] - Applied hitless filter: ${request.hitlessCapability}, results: ${filteredResults.length}`,
      );
    }

    return filteredResults;
  }

  // Extract signal type from slot with validation
  private getSignalTypeFromSlotWorking(slotDetails: SlotDetails, slotName: string): "VIP" | "SDI" | "ASI" | "UNKNOWN" {
    const comingFrom = "Inventory [getSignalTypeFromSlotWorking]";

    try {
      // Check if resourceLookup exists and is an array
      if (!slotDetails.resourceLookup || !Array.isArray(slotDetails.resourceLookup)) {
        Logger.warn(`${comingFrom} - No resourceLookup array found for slot ${slotName}`);
        return "UNKNOWN";
      }

      Logger.info(`${comingFrom} - Slot ${slotName} has ${slotDetails.resourceLookup.length} lookup entries`);

      // Find the GMN_CRD_PRD_GRP lookup entry
      const productGroupLookup = slotDetails.resourceLookup.find(
        (lookup) => lookup.referenceType === "GMN_CRD_PRD_GRP",
      );

      if (!productGroupLookup) {
        Logger.warn(
          `${comingFrom} - No GMN_CRD_PRD_GRP found for slot ${slotName}. Available types: ${slotDetails.resourceLookup.map((r) => r.referenceType).join(", ")}`,
        );
        return "UNKNOWN";
      }

      const productGroupValue = productGroupLookup.value;
      Logger.info(`${comingFrom} - Slot ${slotName} has GMN_CRD_PRD_GRP: ${productGroupValue}`);

      // Map product group value to signal type
      if (productGroupValue === "aperi-app-natfw-1g") {
        return "VIP";
      } else if (productGroupValue === "aperi-app-h264-dec" || productGroupValue === "aperi-app-h264-enc-10b") {
        return "SDI";
      } else if (productGroupValue === "aperi-app-s22-127") {
        return "ASI";
      } else {
        Logger.warn(`${comingFrom} - Unknown product group value: ${productGroupValue}`);
        return "UNKNOWN";
      }
    } catch (error: any) {
      Logger.error(`${comingFrom} - Error extracting signal type from slot ${slotName}: ${error.message}`);
      return "UNKNOWN";
    }
  }

  // Extract ports from slot with validation - INCLUDING VIP ports
  private getPortsFromSlotWorking(slotDetails: SlotDetails, portPattern: string, slotName: string): any[] {
    const comingFrom = "Inventory [PortWorkflowSvc: getPortsFromSlotWorking]";

    try {
      // Check if resourceRelationship exists and is an array
      if (!slotDetails.resourceRelationship || !Array.isArray(slotDetails.resourceRelationship)) {
        Logger.warn(`${comingFrom} - No resourceRelationship array found for slot ${slotName}`);
        return [];
      }

      Logger.info(`${comingFrom} - Slot ${slotName} has ${slotDetails.resourceRelationship.length} relationships`);

      // Log all port relationships for debugging
      const allPorts = slotDetails.resourceRelationship.filter(
        (rel) =>
          rel.relationshipType === "contains" && rel.resource?.["@referredType"] === "Port" && rel.resource?.name,
      );

      Logger.info(`${comingFrom} - Slot ${slotName} has ${allPorts.length} total ports`);

      allPorts.forEach((port) => {
        Logger.debug(`${comingFrom} - Port in slot: ${port.resource.name}`);
      });

      // Filter for direction pattern OR VIP ports
      const portsInSlot = allPorts.filter((rel) => {
        const portName = rel.resource.name;
        const matchesDirectionPattern = portName.includes(portPattern);
        const isVipPort = portName.includes(PORT_PATTERNS.VIP);

        const include = matchesDirectionPattern || isVipPort;

        if (include) {
          Logger.info(
            `${comingFrom} - Including port: ${portName} (matches ${matchesDirectionPattern ? portPattern : "VIP"})`,
          );
        }

        return include;
      });

      Logger.info(
        `${comingFrom} - Filtered ${portsInSlot.length} ports (${portPattern} + VIP) from ${allPorts.length} total ports`,
      );

      return portsInSlot;
    } catch (error: any) {
      Logger.error(`${comingFrom} - Error extracting ports from slot ${slotName}: ${error.message}`);
      return [];
    }
  }

  // Determine hitless capability from port name pattern considering path
  private getHitlessCapabilityFromPortName(portName: string, path: "A" | "B"): "Hitless" | "Non-Hitless" {
    const comingFrom = "Inventory [getHitlessCapabilityFromPortName]";

    // Check if port name contains ".H." pattern for hitless capability
    const hasHitlessPattern = portName.includes(PORT_PATTERNS.HITLESS);

    // For non-hitless, check path-specific patterns
    const hasNonHitlessPattern =
      path === "A" ? portName.includes(PORT_PATTERNS.NON_HITLESS_A) : portName.includes(PORT_PATTERNS.NON_HITLESS_B);

    // Determine result - Hitless takes precedence
    let result: "Hitless" | "Non-Hitless";
    if (hasHitlessPattern) {
      result = "Hitless";
    } else if (hasNonHitlessPattern) {
      result = "Non-Hitless";
    } else {
      // Default to Non-Hitless if neither pattern is found
      result = "Non-Hitless";
    }

    Logger.silly(
      `${comingFrom} - Port '${portName}' on path ${path}: Hitless=${hasHitlessPattern}, NonHitless=${hasNonHitlessPattern} → ${result}`,
    );
    return result;
  }

  // Get supported signal types (utility method for frontend)
  async getSupportedSignalTypes(): Promise<string[]> {
    return ["VIP", "SDI", "ASI"];
  }

  // Get processing statistics for monitoring
  async getProcessingStats(): Promise<any> {
    return {
      supportedSignalTypes: await this.getSupportedSignalTypes(),
      maxConcurrentCalls: PROCESSING_CONFIG,
      cacheConfig: {
        enabled: false, // Will be true when Redis is implemented
        ttl: "N/A",
      },
    };
  }
}
