/**
 * api/site/services/siteSvc.ts
 * Service class for location 'Site'
 */

import { Service } from "typedi";
import { Logger } from "@gmnsrv/common";
import { ApiClientSingleton } from "@app/apiClientSingleton";
import { getCreateSiteUrl, getSitesUrl, getSiteUrl, baseURL } from "@site/siteApi";
import {
  CreateSiteRequest,
  CreateSiteResponse,
  DNASiteData,
  DNASitePayload,
  SiteInfo,
  SiteObject,
  SitesInfo,
} from "@site/models/iSite";

@Service()
export class siteSvc {
  // Get All Sites
  async getSitesExecuter(country: string): Promise<Array<SiteObject>> {
    const url = getSitesUrl(country);
    const comingFrom = `Inventory [siteSvc: getSites]`;
    const { client } = await ApiClientSingleton.getInstance();
    try {
      const { meta, data }: SitesInfo = await client.get(url);
      Logger.info(`${comingFrom} - meta: ${JSON.stringify(meta, null, 2)}`);
      return data;
    } catch (error) {
      Logger.error(`${comingFrom} - Error getting Sites for a country: ${JSON.stringify(error, null, 2)}`);
      throw error;
    }
  }

  // Get Site
  async getSiteExecuter(siteId: string): Promise<SiteObject> {
    const url = getSiteUrl(siteId);
    const comingFrom = `Inventory [siteSvc: getSite]`;
    const { client } = await ApiClientSingleton.getInstance();
    try {
      const { meta, data }: SiteInfo = await client.get(url);
      Logger.info(`${comingFrom} - meta: ${JSON.stringify(meta, null, 2)}`);
      return data;
    } catch (error) {
      Logger.error(`${comingFrom} - Error getting Sites for a country: ${JSON.stringify(error, null, 2)}`);
      throw error;
    }
  }

  // Create Site
  async createSiteExecuter(createSiteRequest: CreateSiteRequest): Promise<CreateSiteResponse> {
    const comingFrom = `Inventory [siteSvc: createSite]`;
    try {
      Logger.info(`${comingFrom} - Creating site for project: ${createSiteRequest.projectNumber}`);

      const { siteDetails } = createSiteRequest.sotServiceOrder;
      if (!siteDetails.siteCode || !siteDetails.siteName) {
        throw new Error(`Site code and site name are required`);
      }

      if (!siteDetails.country || !siteDetails.city) {
        throw new Error(`Country and city are required`);
      }

      // Transform the SOT order data to DNA API payload format
      const sitePayload = this.constructSitePayload(createSiteRequest);

      Logger.debug(`${comingFrom} - Final sitePayload: ${JSON.stringify(sitePayload, null, 2)}`);

      // Call external DNA API
      const url = getCreateSiteUrl();
      const { client } = await ApiClientSingleton.getInstance();
      const { meta, data }: SiteInfo = await client.post(url, sitePayload);

      Logger.debug(`${comingFrom} - meta: ${JSON.stringify(meta, null, 2)}, data: ${JSON.stringify(data, null, 2)}`);

      // Return success response
      const response: CreateSiteResponse = {
        status: meta.status,
        message: meta.message,
        details: meta.details,
        siteId: data.id,
        siteCode: data.code,
        siteName: data.name,
        projectNumber: createSiteRequest.projectNumber,
        orderId: createSiteRequest.orderId,
        dnaResponse: data,
      };

      Logger.debug(`${comingFrom} - Final Response: ${JSON.stringify(response, null, 2)} `);

      return response;
    } catch (error: any) {
      let errorMessage = "Unknown error occurred";

      if (error.response) {
        errorMessage = `DNA API Error: ${error.response.status} - ${error.response.data?.error?.details || error.response.statusText}`;
      } else if (error.request) {
        errorMessage = `Network error when calling DNA API`;
      } else {
        errorMessage = error.message || errorMessage;
      }

      // Throw a proper Error instead of plain object
      const enrichedError = new Error(errorMessage);
      // TODO: Attach extra info if needed
      (enrichedError as any).statusCode = error.response?.status || 500;
      (enrichedError as any).details = error.response?.data?.error || error.stack;

      throw enrichedError;
    }
  }

  // Create Site: Transform SOT Order data to DNA API payload format
  private constructSitePayload(createSiteRequest: CreateSiteRequest): DNASitePayload {
    const comingFrom = `Inventory [siteSvc: constructSitePayload]`;
    const { sotServiceOrder, projectNumber } = createSiteRequest;
    const { siteDetails, network, customerName, aSiteName } = sotServiceOrder;

    Logger.info(
      `${comingFrom} - Input data: ${JSON.stringify({ projectNumber, siteDetails, network, customerName, aSiteName })}`,
    );

    // Street parsing logic with valid street type mapping
    const streetParts = siteDetails.street?.split(" ") || [];
    const streetNr = streetParts[0] || "";
    const streetName = streetParts.slice(1).join(" ") || siteDetails.streetName || "";

    // Extract potential street type
    const potentialStreetType = streetName.split(" ").pop() || "Street";

    // Map to valid DNA API street types
    const streetTypeMapping: { [key: string]: string } = {
      // TODO: Currently using Australian street types to map to valid DNA types
      Grove: "Street",
      Close: "Street",
      Court: "Court",
      Place: "Place",
      Drive: "Drive",
      Road: "Road",
      Street: "Street",
      Avenue: "Avenue",
      Lane: "Lane",
      Way: "Way",
      Crescent: "Street",
      Circuit: "Street",
      Boulevard: "Street",
      Parade: "Street",
      Terrace: "Street",
      View: "View",
    };

    // Use mapped street type or default to 'Street'
    const streetType = streetTypeMapping[potentialStreetType] || "Street";

    // Build address prefix (everything except the last word which is street type)
    const streetNameParts = streetName.split(" ");
    const addressPrefix = streetNameParts.slice(0, -1).join(" ") || siteDetails.street || "";

    Logger.info(
      `${comingFrom} - Parsed address: ` +
        JSON.stringify({
          original: siteDetails.street,
          streetNr,
          streetName,
          potentialStreetType,
          mappedStreetType: streetType,
          addressPrefix,
        }),
    );

    // Create DNA site data
    const dnaSiteData: DNASiteData = {
      code: siteDetails.siteCode,
      name: siteDetails.siteName,
      status: "PLANNED", // Default
      place: [
        {
          "@type": "GeographicSite",
          geographicAddress: {
            addressPrefix: addressPrefix,
            streetNr: streetNr,
            streetName: streetName.replace(` ${potentialStreetType}`, ""), // Remove street type from name
            streetType: streetType, // Use mapped valid street type
            postcode: siteDetails.postcode || "",
            locality: siteDetails.suburb || null,
            city: siteDetails.city,
            stateOrProvince: siteDetails.coreRegion || "", // CoreState is coreRegion
            country: siteDetails.country,
          },
        },
      ],
      characteristics: [
        {
          name: "deleted",
          valueType: "string",
          value: "N", // Default
        },
        {
          name: "network",
          valueType: "string",
          value: network || "G", // Default
        },
        {
          name: "siteTypeGroup",
          valueType: "string",
          value: "CUST", // Default
        },
        {
          name: "siteArchitecture",
          valueType: "string",
          value: siteDetails.architectureType || "-", // Default to '-' if not provided
        },
        {
          name: "siteOwner",
          valueType: "string",
          value: null,
        },
        {
          name: "siteFriendlyName",
          valueType: "string",
          value: siteDetails.siteFriendlyName || siteDetails.siteName,
        },
        {
          name: "projectNumber",
          valueType: "string",
          value: projectNumber,
        },
        {
          name: "coreSiteRegion",
          valueType: "string",
          value: siteDetails.coreRegion,
        },
      ],
      siteLookup: [
        {
          id: "402",
          href: `${baseURL}/v1/catalog?id=402`,
          referenceType: "NODE_STATUS",
          value: "PLANNED",
          description: "Planned", // Default to 'Planned'
          deleted: null,
          typeComment: "Status used on the Site Code Allocations screen.",
          chassisType: null,
        },
        {
          id: "1753",
          href: `${baseURL}/v1/catalog?id=1753`,
          referenceType: "GMN_COUNTRY",
          value: siteDetails.country,
          description: "", // TODO
          deleted: null,
          typeComment: "Lookup to Identify Countries.",
          chassisType: null,
        },
        {
          id: "1216",
          href: `${baseURL}/v1/catalog?id=1216`,
          referenceType: "NETWORK_TYPE",
          value: network,
          description: network === "G" ? "GMN" : network, // Default to 'GMN'
          deleted: null,
          typeComment: null,
          chassisType: null,
        },
      ],
      siteContact: [
        {
          name: "contactName",
          valueType: "string",
          value: siteDetails.contactName || "Portal user",
        },
        {
          name: "contactCompany",
          valueType: "string",
          value: customerName || "Telstra Global",
        },
      ],
      "@type": "GeographicSite",
    };

    // Add optional GPS coordinates if available
    if (siteDetails.latitude && siteDetails.longitude) {
      dnaSiteData.characteristics.push(
        {
          name: "latitude",
          valueType: "string",
          value: siteDetails.latitude,
        },
        {
          name: "longitude",
          valueType: "string",
          value: siteDetails.longitude,
        },
      );
    }

    // Return the complete payload
    const sitePayload: DNASitePayload = {
      data: [dnaSiteData],
    };

    Logger.debug(`${comingFrom} - Final sitePayload: ${JSON.stringify(sitePayload, null, 2)} `);

    return sitePayload;
  }
}
