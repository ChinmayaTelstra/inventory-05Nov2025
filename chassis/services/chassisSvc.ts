import { Service } from "typedi";
import {
  ChassisDetails,
  ChassisInfo,
  ChassisObject,
  CreateChassisRequest,
  CreateChassisResponse,
  DNAChassisData,
  DNAChassisPayload,
  ChassisList,
} from "@chassis/models/iChassis";
import { Logger, checkExternalError } from "@gmnsrv/common";
import { ApiClientSingleton } from "@app/apiClientSingleton";
import { getChassisIdUrl, getChassisUrl, createChassisUrl, baseURL } from "@chassis/chassisApi";

/**
 * api/chassis/services/chassisSvc.ts
 * Service class for resource 'Chassis'
 */

@Service()
export class chassisSvc {
  // Create Chassis: Set to false to use real API
  private readonly USE_MOCK_DNA_API = process.env.MOCK_DNA_API === "true";

  // Get chassis (with performance tracking)
  async getChassisExecuter(siteCode: string): Promise<Array<ChassisObject>> {
    const comingFrom = `Inventory [chassisSvc: getChassisExecuter]`;
    const startTime = Date.now();
    const url = getChassisUrl(siteCode);

    Logger.info(`${comingFrom} - siteCode: ${siteCode}, url: ${url}`);

    const { client } = await ApiClientSingleton.getInstance();
    try {
      const { meta, data }: ChassisList = await client.get(url);
      const responseTime = Date.now() - startTime;

      Logger.debug(`${comingFrom} - Success: Retrieved ${data.length} chassis in ${responseTime}ms`);
      Logger.debug(`${comingFrom} - meta: ${JSON.stringify(meta, null, 2)}`);

      return data;
    } catch (error) {
      const responseTime = Date.now() - startTime;
      Logger.error(`${comingFrom} - Error after ${responseTime}ms: ${JSON.stringify(error)}`);
      throw error;
    }
  }

  // Batch Get chassis details (if multiple chassis IDs)
  async getChassisIdExecuter(chassisId: string): Promise<Array<ChassisDetails>> {
    const comingFrom = `Inventory [chassisSvc: getChassisIdExecuter]`;
    const startTime = Date.now();
    const url = getChassisIdUrl(chassisId);

    Logger.info(`${comingFrom} - chassisId: ${chassisId}, url: ${url}`);

    const { client } = await ApiClientSingleton.getInstance();
    try {
      const { meta, data }: ChassisInfo = await client.get(url);
      const responseTime = Date.now() - startTime;

      Logger.debug(`${comingFrom} - Success: Chassis details retrieved in ${responseTime}ms`);
      Logger.debug(`${comingFrom} - meta: ${JSON.stringify(meta, null, 2)}`);

      return data;
    } catch (error) {
      const responseTime = Date.now() - startTime;
      Logger.error(`${comingFrom} - Error after ${responseTime}ms: ${JSON.stringify(error, null, 2)}`);
      throw error;
    }
  }

  // Batch chassis details retrieval (for parallel processing)
  async getBatchChassisDetails(chassisIds: string[]): Promise<Map<string, ChassisDetails[]>> {
    const startTime = Date.now();
    const results = new Map<string, ChassisDetails[]>();

    Logger.info(`Inventory [chassisSvc] - Getting batch chassis details for ${chassisIds.length} chassis`);

    // Process in parallel batches of 8
    const batchSize = 8;
    const batches: string[][] = [];

    for (let i = 0; i < chassisIds.length; i += batchSize) {
      batches.push(chassisIds.slice(i, i + batchSize));
    }

    for (const batch of batches) {
      const batchPromises = batch.map(async (chassisId) => {
        try {
          const details = await this.getChassisIdExecuter(chassisId);
          return { chassisId, details };
        } catch (error: any) {
          Logger.error(`Inventory [chassisSvc] - Failed to get details for chassis ${chassisId}`);
          return { chassisId, details: [] };
        }
      });

      const batchResults = await Promise.all(batchPromises);
      batchResults.forEach(({ chassisId, details }) => {
        results.set(chassisId, details);
      });
    }

    const totalTime = Date.now() - startTime;
    Logger.info(`Inventory [chassisSvc] - Batch completed: ${chassisIds.length} chassis in ${totalTime}ms`);

    return results;
  }

  // Create Chassis
  async createChassisExecuter(createChassisRequest: CreateChassisRequest): Promise<CreateChassisResponse> {
    const comingFrom = `Inventory [chassisSvc: createChassis]`;
    try {
      Logger.debug(`${comingFrom} - Creating Chassis for project: ${createChassisRequest.projectNumber}`);

      // Transform the request data to DNA API payload format
      const chassisPayload = this.constructChassisPayload(createChassisRequest);

      Logger.info(`${comingFrom} - Final chassisPayload: ${JSON.stringify(chassisPayload, null, 2)}`);

      let meta: any;
      let data: any;

      // TEMPORARY MOCK: Use mock data if flag is enabled
      if (this.USE_MOCK_DNA_API) {
        Logger.warn(`${comingFrom} - USING MOCK DNA API RESPONSE (temporary testing mode)`);

        // Simulate API delay
        await new Promise((resolve) => setTimeout(resolve, 500));

        // Mock response matching expected format
        meta = {
          status: "200",
          message: "Success",
          details: `Chassis created with ID ${Math.floor(Math.random() * 100000)} and chassis code ${createChassisRequest.chassisNumber}`,
        };

        data = [
          {
            ...chassisPayload.data[0],
            id: Math.floor(Math.random() * 100000).toString(),
            createdAt: new Date().toISOString(),
            status: "active",
          },
        ];

        Logger.debug(
          `${comingFrom} - MOCK meta: ${JSON.stringify(meta, null, 2)}, data: ${JSON.stringify(data, null, 2)}`,
        );
      } else {
        // Real API call
        const url = createChassisUrl(createChassisRequest.chassisUseType);
        const { client } = await ApiClientSingleton.getInstance();

        Logger.debug(`${comingFrom} - Axios client: ${JSON.stringify(Object.keys(client))}`);

        // Make the POST request to DNA API
        const response: ChassisInfo = await client.post(url, chassisPayload);
        meta = response.meta;
        data = response.data;

        Logger.info(`${comingFrom} - meta: ${JSON.stringify(meta, null, 2)}, data: ${JSON.stringify(data, null, 2)}`);
      }

      // EXTRACT CHASSIS ID FROM RESPONSE
      let chassisId: string | null = null;

      // Strategy 1: Try to get ID from data array (standard format)
      if (data && Array.isArray(data) && data.length > 0 && data[0]?.id) {
        chassisId = data[0].id.toString();
        Logger.info(`${comingFrom} - Extracted chassis ID from data[0].id: ${chassisId}`);
      }
      // Strategy 2: Extract from meta.details string (fallback)
      else if (meta?.details) {
        const idMatch = meta.details.match(/ID\s+(\d+)/i);
        if (idMatch && idMatch[1]) {
          chassisId = idMatch[1];
          Logger.info(`${comingFrom} - Extracted chassis ID from meta.details: ${chassisId}`);

          // Create a data structure for consistency
          if (!data || data === null) {
            data = [
              {
                id: chassisId,
                // Include other relevant info from the request
                chassisNumber: createChassisRequest.chassisNumber,
                siteCode: createChassisRequest.siteCode,
                projectNumber: createChassisRequest.projectNumber,
              },
            ];
          }
        }
      }

      if (!chassisId) {
        Logger.warn(
          `${comingFrom} - Could not extract chassis ID from response. ` +
            `meta: ${JSON.stringify(meta)}, data: ${JSON.stringify(data)}`,
        );
      }

      // Return success response
      const response: CreateChassisResponse = {
        success: true,
        message: this.USE_MOCK_DNA_API
          ? "Chassis created successfully (MOCK DATA)"
          : "Chassis created successfully in DNA",
        projectNumber: createChassisRequest.projectNumber,
        chassisNumber: createChassisRequest.chassisNumber,
        chassisId: chassisId, // Include extracted ID at root level
        dnaResponse: {
          data: data,
          meta: meta,
        },
        siteCode: createChassisRequest.siteCode,
      };

      Logger.info(`${comingFrom} - Final Response: ${JSON.stringify(response)}`);

      return response;
    } catch (error: any) {
      if (error.response) {
        checkExternalError(error.response, error.response.data);
      }
      throw error; // rethrow if it’s not a handled API error
    }
  }

  // Transform SOT Order data to DNA API payload format
  private constructChassisPayload(createChassisRequest: CreateChassisRequest): DNAChassisPayload {
    const comingFrom = `Inventory [chassisSvc: constructChassisPayload]`;
    const {
      // Site details
      siteId,
      siteCode,
      siteName,
      siteAddress,
      selectedArchitecture,

      // Core Site Ids
      primaryCore,
      secondaryCore,

      // Parent references (can be null for hierarchy level 1)
      accessSwitch,
      accessSwitchName,

      // Chassis details
      chassisNumber,
      chassisTypeId, // ← Equipment model ID (244, 204, 206, 203)
      chassisUseType, // ← Use type code (13, 14, 5, etc.)

      // Chassis Specs
      chassisModel,
      chassisVendor,
      chassisSpecificUse,

      // Metadata
      projectNumber,
      createdBy,
      modifiedBy,
      extraInfo,
    } = createChassisRequest;

    Logger.info(
      `${comingFrom} - siteId: ${siteId}, siteCode: ${siteCode}, siteName: ${siteName}, siteAddress: ${siteAddress}, 
      selectedArchitecture: ${selectedArchitecture}, primaryCore: ${primaryCore}, secondaryCore: ${secondaryCore}, 
      accessSwitch: ${accessSwitch}, accessSwitchName: ${accessSwitchName}, chassisNumber: ${chassisNumber}, 
      chassisTypeId: ${chassisTypeId}, chassisUseType: ${chassisUseType}, chassisModel: ${chassisModel}, 
      chassisVendor: ${chassisVendor}, chassisSpecificUse: ${chassisSpecificUse}, 
      createdBy: ${createdBy}, modifiedBy: ${modifiedBy}, extraInfo: ${extraInfo}`,
    );

    // Create DNA chassis data matching the sample payload structure
    const dnaChassisData: DNAChassisData = {
      id: "",
      href: "",
      name: "",
      resourceSpecification: [
        {
          id: chassisTypeId, // "244"
          name: "resourceChassisTypeSpecification",
          href: `${baseURL}v1/equipment?value=resourceChassisTypeSpecification&id=${chassisTypeId}`,
          "@referredType": "PhysicalResourceSpecification",
          model: chassisModel || "", // "7280SR-DC"
          materialNumber: null,
          description: "",
          specificChassisUse: chassisSpecificUse || "", // "GMN CORE"
          vendor: chassisVendor || "", // "Arista"
        },
      ],
      resourceCharacteristics: [
        {
          name: "projectNumber",
          valueType: "string",
          value: projectNumber,
        },
        {
          name: "chassisUseType",
          valueType: "number",
          value: Number.parseInt(chassisUseType), // Use chassisUseType here
        },
        {
          name: "chassisNumber",
          valueType: "number",
          value: Number.parseInt(chassisNumber),
        },
        {
          name: "primaryCore",
          valueType: "number",
          value: Number.parseInt(primaryCore),
        },
        {
          name: "secondaryCore",
          valueType: "number",
          value: Number.parseInt(secondaryCore),
        },
        {
          name: "accessSwitchName",
          valueType: "string",
          value: accessSwitch ? accessSwitchName : siteCode,
        },
        {
          name: "connectedAccessSwitch",
          valueType: "number",
          value: accessSwitch ? Number.parseInt(accessSwitch) : null,
        },
        {
          name: "floor",
          valueType: "string",
          value: "TBC", // Default
        },
        {
          name: "suite",
          valueType: "string",
          value: "TBC", // Default
        },
        {
          name: "rack",
          valueType: "string",
          value: "TBC", // Default
        },
        {
          name: "subRack",
          valueType: "string",
          value: "TBC", // Default
        },
      ],
      resourceLookup: [
        {
          id: "1216",
          href: `${baseURL}v1/catalog?id=1216`,
          referenceType: "NETWORK_TYPE",
          value: "G",
          description: "GMN",
          deleted: null,
          typeComment: null,
          chassisType: null,
        },
        {
          id: "441",
          href: `${baseURL}v1/catalog?id=441`,
          referenceType: "CHASSIS_STATUS",
          value: "PLANNED",
          description: "Planned",
          deleted: null,
          typeComment:
            "Status used in all the screens against all objects in DOCTA to identify the process status it is in.",
          chassisType: null,
        },
      ],
      relatedParty: [
        {
          href: `${baseURL}partyManagement/v1/customer/1521`,
          id: "1521",
          name: "TGL",
          "@referredType": "Customer",
        },
      ],
      place: {
        id: siteId,
        href: `${baseURL}v1/site?id=${siteId}`,
        code: siteCode,
        "@type": "PlaceRef",
        "@referredType": "Site",
      },
      "@type": "Chassis",
      "@schemaLocation": `${baseURL}partyManagement/schema/PhysicalResource.schema.json`,
      "@baseType": "Resource",
    };

    // Return the complete payload
    const chassisPayload: DNAChassisPayload = {
      data: [dnaChassisData],
    };

    Logger.debug(`${comingFrom} - Final chassisPayload: ${JSON.stringify(chassisPayload, null, 2)}`);

    return chassisPayload;
  }
}
