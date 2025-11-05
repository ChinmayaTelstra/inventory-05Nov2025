// api/catalog/services/catalogSvc.ts
// Service layer for Catalog APIs - Uses ApiClientSingleton
// TypeDI @Service() decorator for dependency injection

import { Service } from "typedi";
import { ApiClientSingleton } from "@app/apiClientSingleton";
import {
  getAllSiteTypesUrl,
  getAllStatesUrl,
  getCatalogByTypeUrl,
  getCatalogByValueUrl,
  getNodeStatusUrl,
  getSiteArchitectureUrl,
  getStreetSuffixUrl,
  getCountryCodesUrl,
  getPinoutDesignUrl,
  getCardDefaultAppUrl,
  getCardStatusUrl,
  getServiceTypeUrl,
  // Port Related URLs
  getPortDefaultAppUrl,
  getPortStatusUrl,
  getServiceUseUrl,
  getPortVirtualInterfaceTypeUrl,
  getFlowPathUrl,
  // Chassis Related URLs
  getChassisStatusUrl,
  getChassisUseTypeUrl,
  // Flow Related URLs
  getFlowRequestTypeUrl,
  getFlowYesNoUrl,
  getAllRegionSubnetSpecsUrl,
} from "@catalog/catalogApi";
import {
  AllSiteTypesResponse,
  AllStatesResponse,
  CatalogReferenceItem,
  NodeStatusResponse,
  SiteArchitectureResponse,
  SiteTypeResourceItem,
  StateResourceItem,
  StreetSuffixResponse,
  RegionSubnetSpecs,
  AllRegionSubnetSpecs,
  CatalogReferenceResponse,
} from "@catalog/models/iCatalog";
import { Logger } from "@gmnsrv/common";
import { handleDNAError } from "@shared/utils/errorHandler";

@Service()
export class catalogSvc {
  // ==================== SITE RELATED METHODS ====================

  /**
   * Get Node Status options
   * @returns Array of node status reference items
   */
  async getNodeStatusExecuter(): Promise<CatalogReferenceItem[]> {
    const comingFrom = "catalogSvc [getNodeStatusExecuter]";
    const url = getNodeStatusUrl();
    const { client } = await ApiClientSingleton.getInstance();

    try {
      Logger.info(`${comingFrom} - Fetching node status options`);
      const { meta, data }: NodeStatusResponse = await client.get(url);
      Logger.info(`${comingFrom} - Retrieved ${data.length} node status options - meta: ${JSON.stringify(meta)}`);
      return data;
    } catch (error) {
      Logger.error(`${comingFrom} - Error getting node status options: ${JSON.stringify(error)}`);
      handleDNAError(error, comingFrom);
      throw error;
    }
  }

  /**
   * Get Site Architecture Types
   * @returns Array of site architecture reference items
   */
  async getSiteArchitectureExecuter(): Promise<CatalogReferenceItem[]> {
    const comingFrom = "catalogSvc [getSiteArchitectureExecuter]";
    const url = getSiteArchitectureUrl();
    const { client } = await ApiClientSingleton.getInstance();

    try {
      Logger.info(`${comingFrom} - Fetching site architecture types`);
      const { meta, data }: SiteArchitectureResponse = await client.get(url);
      Logger.info(`${comingFrom} - Retrieved ${data.length} architecture types - meta: ${JSON.stringify(meta)}`);
      return data;
    } catch (error) {
      Logger.error(`${comingFrom} - Error getting site architecture types: ${JSON.stringify(error)}`);
      handleDNAError(error, comingFrom);
      throw error;
    }
  }

  /**
   * Get Street Suffix options
   * @returns Array of street suffix reference items
   */
  async getStreetSuffixExecuter(): Promise<CatalogReferenceItem[]> {
    const comingFrom = "catalogSvc [getStreetSuffixExecuter]";
    const url = getStreetSuffixUrl();
    const { client } = await ApiClientSingleton.getInstance();

    try {
      Logger.info(`${comingFrom} - Fetching street suffix options`);
      const { meta, data }: StreetSuffixResponse = await client.get(url);
      Logger.info(`${comingFrom} - Retrieved ${data.length} street suffix options - meta: ${JSON.stringify(meta)}`);
      return data;
    } catch (error) {
      Logger.error(`${comingFrom} - Error getting street suffix options: ${JSON.stringify(error)}`);
      handleDNAError(error, comingFrom);
      throw error;
    }
  }

  /**
   * Get All States/Regions
   * @returns Array of state resource items
   */
  async getAllStatesExecuter(): Promise<StateResourceItem[]> {
    const comingFrom = "catalogSvc [getAllStatesExecuter]";
    const url = getAllStatesUrl();
    const { client } = await ApiClientSingleton.getInstance();

    try {
      Logger.info(`${comingFrom} - Fetching all states/regions`);
      const { meta, data }: AllStatesResponse = await client.get(url);
      Logger.info(`${comingFrom} - Retrieved ${data.length} states/regions - meta: ${JSON.stringify(meta)}`);
      return data;
    } catch (error) {
      Logger.error(`${comingFrom} - Error getting all states: ${JSON.stringify(error)}`);
      handleDNAError(error, comingFrom);
      throw error;
    }
  }

  /**
   * Get All Site Types
   * @returns Array of site type resource items
   */
  async getAllSiteTypesExecuter(): Promise<SiteTypeResourceItem[]> {
    const comingFrom = "catalogSvc [getAllSiteTypesExecuter]";
    const url = getAllSiteTypesUrl();
    const { client } = await ApiClientSingleton.getInstance();

    try {
      Logger.info(`${comingFrom} - Fetching all site types`);
      const { meta, data }: AllSiteTypesResponse = await client.get(url);
      Logger.info(`${comingFrom} - Retrieved ${data.length} site types - meta: ${JSON.stringify(meta)}`);
      return data;
    } catch (error) {
      Logger.error(`${comingFrom} - Error getting all site types: ${JSON.stringify(error)}`);
      handleDNAError(error, comingFrom);
      throw error;
    }
  }

  /**
   * Get All Region Subnet Specifications
   * @param state State parameter for filtering
   * @returns Array of Region Subnet Specifications
   */
  async getAllRegionSubnetSpecsExecuter(state?: string): Promise<RegionSubnetSpecs[]> {
    const comingFrom = "catalogSvc [getAllRegionSubnetSpecsExecuter]";
    const url = getAllRegionSubnetSpecsUrl(state); // Pass state to URL builder
    const { client } = await ApiClientSingleton.getInstance();

    try {
      Logger.info(`${comingFrom} - Fetching all Region Subnet Specifications${state ? ` for state: ${state}` : ""}`);
      const { meta, data }: AllRegionSubnetSpecs = await client.get(url);
      Logger.info(
        `${comingFrom} - Retrieved ${data.length} Region Subnet Specifications - meta: ${JSON.stringify(meta)}`,
      );
      return data;
    } catch (error) {
      Logger.error(`${comingFrom} - Error getting all Region Subnet Specifications: ${JSON.stringify(error)}`);
      handleDNAError(error, comingFrom);
      throw error;
    }
  }

  // ==================== EQUIPMENT/CARD RELATED METHODS ====================

  /**
   * Get Country Codes
   * @returns Array of country code reference items
   */
  async getCountryCodesExecuter(): Promise<CatalogReferenceItem[]> {
    const comingFrom = "catalogSvc [getCountryCodesExecuter]";
    const url = getCountryCodesUrl();
    const { client } = await ApiClientSingleton.getInstance();

    try {
      Logger.info(`${comingFrom} - Fetching country codes`);
      const response: any = await client.get(url);
      Logger.info(
        `${comingFrom} - Retrieved ${response.data.length} country codes - meta: ${JSON.stringify(response.meta)}`,
      );
      return response.data;
    } catch (error) {
      Logger.error(`${comingFrom} - Error getting country codes: ${JSON.stringify(error)}`);
      handleDNAError(error, comingFrom);
      throw error;
    }
  }

  /**
   * Get Pinout Design options
   * @returns Array of pinout design reference items
   */
  async getPinoutDesignExecuter(): Promise<CatalogReferenceItem[]> {
    const comingFrom = "catalogSvc [getPinoutDesignExecuter]";
    const url = getPinoutDesignUrl();
    const { client } = await ApiClientSingleton.getInstance();

    try {
      Logger.info(`${comingFrom} - Fetching pinout design options`);
      const response: any = await client.get(url);
      Logger.info(
        `${comingFrom} - Retrieved ${response.data.length} pinout design options - meta: ${JSON.stringify(response.meta)}`,
      );
      return response.data;
    } catch (error) {
      Logger.error(`${comingFrom} - Error getting pinout design: ${JSON.stringify(error)}`);
      handleDNAError(error, comingFrom);
      throw error;
    }
  }

  /**
   * Get Card Default Application options
   * @returns Array of card default app reference items
   */
  async getCardDefaultAppExecuter(): Promise<CatalogReferenceItem[]> {
    const comingFrom = "catalogSvc [getCardDefaultAppExecuter]";
    const url = getCardDefaultAppUrl();
    const { client } = await ApiClientSingleton.getInstance();

    try {
      Logger.info(`${comingFrom} - Fetching card default app options`);
      const response: any = await client.get(url);
      Logger.info(
        `${comingFrom} - Retrieved ${response.data.length} card default app options - meta: ${JSON.stringify(response.meta)}`,
      );
      return response.data;
    } catch (error) {
      Logger.error(`${comingFrom} - Error getting card default app: ${JSON.stringify(error)}`);
      handleDNAError(error, comingFrom);
      throw error;
    }
  }

  /**
   * Get Card Status options
   * @returns Array of card status reference items
   */
  async getCardStatusExecuter(): Promise<CatalogReferenceItem[]> {
    const comingFrom = "catalogSvc [getCardStatusExecuter]";
    const url = getCardStatusUrl();
    const { client } = await ApiClientSingleton.getInstance();

    try {
      Logger.info(`${comingFrom} - Fetching card status options`);
      const response: any = await client.get(url);
      Logger.info(
        `${comingFrom} - Retrieved ${response.data.length} card status options - meta: ${JSON.stringify(response.meta)}`,
      );
      return response.data;
    } catch (error) {
      Logger.error(`${comingFrom} - Error getting card status: ${JSON.stringify(error)}`);
      handleDNAError(error, comingFrom);
      throw error;
    }
  }

  /**
   * Get Service Type options
   * @param value Optional value parameter (e.g., 'H' for Hitless)
   * @returns Array of service type reference items
   */
  async getServiceTypeExecuter(value?: string): Promise<CatalogReferenceItem[]> {
    const comingFrom = "catalogSvc [getServiceTypeExecuter]";
    const url = getServiceTypeUrl(value);
    const { client } = await ApiClientSingleton.getInstance();

    try {
      Logger.info(`${comingFrom} - Fetching service type options${value ? ` with value: ${value}` : ""}`);
      const response: any = await client.get(url);
      Logger.info(
        `${comingFrom} - Retrieved ${response.data.length} service type options - meta: ${JSON.stringify(response.meta)}`,
      );
      return response.data;
    } catch (error) {
      Logger.error(`${comingFrom} - Error getting service type: ${JSON.stringify(error)}`);
      handleDNAError(error, comingFrom);
      throw error;
    }
  }

  // ==================== PORT RELATED METHODS (NEW) ====================

  /**
   * Get Port Default Application options
   * @returns Array of port default app reference items
   */
  async getPortDefaultAppExecuter(): Promise<CatalogReferenceItem[]> {
    const comingFrom = "catalogSvc [getPortDefaultAppExecuter]";
    const url = getPortDefaultAppUrl();
    const { client } = await ApiClientSingleton.getInstance();

    try {
      Logger.info(`${comingFrom} - Fetching port default app options`);
      const response: any = await client.get(url);
      Logger.info(
        `${comingFrom} - Retrieved ${response.data.length} port default app options - meta: ${JSON.stringify(response.meta)}`,
      );
      return response.data;
    } catch (error) {
      Logger.error(`${comingFrom} - Error getting port default app: ${JSON.stringify(error)}`);
      handleDNAError(error, comingFrom);
      throw error;
    }
  }

  /**
   * Get Port Status options
   * @returns Array of port status reference items
   */
  async getPortStatusExecuter(): Promise<CatalogReferenceItem[]> {
    const comingFrom = "catalogSvc [getPortStatusExecuter]";
    const url = getPortStatusUrl();
    const { client } = await ApiClientSingleton.getInstance();

    try {
      Logger.info(`${comingFrom} - Fetching port status options`);
      const response: any = await client.get(url);
      Logger.info(
        `${comingFrom} - Retrieved ${response.data.length} port status options - meta: ${JSON.stringify(response.meta)}`,
      );
      return response.data;
    } catch (error) {
      Logger.error(`${comingFrom} - Error getting port status: ${JSON.stringify(error)}`);
      handleDNAError(error, comingFrom);
      throw error;
    }
  }

  /**
   * Get Service Use options (permanent/itinerant)
   * @returns Array of service use reference items
   */
  async getServiceUseExecuter(): Promise<CatalogReferenceItem[]> {
    const comingFrom = "catalogSvc [getServiceUseExecuter]";
    const url = getServiceUseUrl();
    const { client } = await ApiClientSingleton.getInstance();

    try {
      Logger.info(`${comingFrom} - Fetching service use options`);
      const response: any = await client.get(url);
      Logger.info(
        `${comingFrom} - Retrieved ${response.data.length} service use options - meta: ${JSON.stringify(response.meta)}`,
      );
      return response.data;
    } catch (error) {
      Logger.error(`${comingFrom} - Error getting service use: ${JSON.stringify(error)}`);
      handleDNAError(error, comingFrom);
      throw error;
    }
  }

  /**
   * Get Port Virtual Interface Type options
   * @returns Array of interface type reference items
   */
  async getPortVirtualInterfaceExecuter(): Promise<CatalogReferenceItem[]> {
    const comingFrom = "catalogSvc [getPortVirtualInterfaceExecuter]";
    const url = getPortVirtualInterfaceTypeUrl();
    const { client } = await ApiClientSingleton.getInstance();

    try {
      Logger.info(`${comingFrom} - Fetching port virtual interface options`);
      const response: any = await client.get(url);
      Logger.info(
        `${comingFrom} - Retrieved ${response.data.length} interface options - meta: ${JSON.stringify(response.meta)}`,
      );
      return response.data;
    } catch (error) {
      Logger.error(`${comingFrom} - Error getting port virtual interface: ${JSON.stringify(error)}`);
      handleDNAError(error, comingFrom);
      throw error;
    }
  }

  /**
   * Get Flow Path options
   * @returns Array of flow path reference items
   */
  async getFlowPathExecuter(): Promise<CatalogReferenceItem[]> {
    const comingFrom = "catalogSvc [getFlowPathExecuter]";
    const url = getFlowPathUrl();
    const { client } = await ApiClientSingleton.getInstance();

    try {
      Logger.info(`${comingFrom} - Fetching flow path options`);
      const response: any = await client.get(url);
      Logger.info(
        `${comingFrom} - Retrieved ${response.data.length} flow path options - meta: ${JSON.stringify(response.meta)}`,
      );
      return response.data;
    } catch (error) {
      Logger.error(`${comingFrom} - Error getting flow path: ${JSON.stringify(error)}`);
      handleDNAError(error, comingFrom);
      throw error;
    }
  }

  // ==================== CHASSIS RELATED METHODS (NEW) ====================

  /**
   * Get Chassis Status options
   * @returns Array of chassis status reference items
   */
  async getChassisStatusExecuter(): Promise<CatalogReferenceItem[]> {
    const comingFrom = "catalogSvc [getChassisStatusExecuter]";
    const url = getChassisStatusUrl();
    const { client } = await ApiClientSingleton.getInstance();

    try {
      Logger.info(`${comingFrom} - Fetching chassis status options`);
      const response: any = await client.get(url);
      Logger.info(
        `${comingFrom} - Retrieved ${response.data.length} chassis status options - meta: ${JSON.stringify(response.meta)}`,
      );
      return response.data;
    } catch (error) {
      Logger.error(`${comingFrom} - Error getting chassis status: ${JSON.stringify(error)}`);
      handleDNAError(error, comingFrom);
      throw error;
    }
  }

  /**
   * Get Chassis Use Type options
   * @returns Array of chassis use type reference items
   */
  async getChassisUseTypeExecuter(): Promise<CatalogReferenceItem[]> {
    const comingFrom = "catalogSvc [getChassisUseTypeExecuter]";
    const url = getChassisUseTypeUrl();
    const { client } = await ApiClientSingleton.getInstance();

    try {
      Logger.info(`${comingFrom} - Fetching chassis use type options`);
      const response: CatalogReferenceResponse = await client.get(url);
      Logger.info(
        `${comingFrom} - Retrieved ${response.data.length} chassis use type options - meta: ${JSON.stringify(response.meta)}`,
      );
      return response.data;
    } catch (error) {
      Logger.error(`${comingFrom} - Error getting chassis use type: ${JSON.stringify(error)}`);
      handleDNAError(error, comingFrom);
      throw error;
    }
  }

  // ==================== FLOW RELATED METHODS (NEW) ====================

  /**
   * Get VIP Flow Request Type options
   * @returns Array of request type reference items
   */
  async getFlowRequestTypeExecuter(): Promise<CatalogReferenceItem[]> {
    const comingFrom = "catalogSvc [getFlowRequestTypeExecuter]";
    const url = getFlowRequestTypeUrl();
    const { client } = await ApiClientSingleton.getInstance();

    try {
      Logger.info(`${comingFrom} - Fetching flow request type options`);
      const response: any = await client.get(url);
      Logger.info(
        `${comingFrom} - Retrieved ${response.data.length} request type options - meta: ${JSON.stringify(response.meta)}`,
      );
      return response.data;
    } catch (error) {
      Logger.error(`${comingFrom} - Error getting flow request type: ${JSON.stringify(error)}`);
      handleDNAError(error, comingFrom);
      throw error;
    }
  }

  /**
   * Get VIP Flow Yes/No options
   * @returns Array of yes/no reference items
   */
  async getFlowYesNoExecuter(): Promise<CatalogReferenceItem[]> {
    const comingFrom = "catalogSvc [getFlowYesNoExecuter]";
    const url = getFlowYesNoUrl();
    const { client } = await ApiClientSingleton.getInstance();

    try {
      Logger.info(`${comingFrom} - Fetching flow yes/no options`);
      const response: any = await client.get(url);
      Logger.info(
        `${comingFrom} - Retrieved ${response.data.length} yes/no options - meta: ${JSON.stringify(response.meta)}`,
      );
      return response.data;
    } catch (error) {
      Logger.error(`${comingFrom} - Error getting flow yes/no: ${JSON.stringify(error)}`);
      handleDNAError(error, comingFrom);
      throw error;
    }
  }

  // ==================== GENERIC METHODS ====================

  /**
   * Generic method to get catalog data by type
   * @param type Reference type to look up
   * @param value Optional value parameter
   * @returns Array of catalog reference items
   */
  async getCatalogByTypeExecuter(type: string, value?: string): Promise<CatalogReferenceItem[]> {
    const comingFrom = "catalogSvc [getCatalogByTypeExecuter]";
    const url = getCatalogByTypeUrl(type, value);
    const { client } = await ApiClientSingleton.getInstance();

    try {
      Logger.info(`${comingFrom} - Fetching catalog data for type: ${type}${value ? `, value: ${value}` : ""}`);
      const response: any = await client.get(url);
      Logger.info(
        `${comingFrom} - Retrieved ${response.data.length} catalog items - meta: ${JSON.stringify(response.meta)}`,
      );
      return response.data;
    } catch (error) {
      Logger.error(`${comingFrom} - Error getting catalog data for type ${type}: ${JSON.stringify(error)}`);
      handleDNAError(error, comingFrom);
      throw error;
    }
  }

  /**
   * Generic method to get catalog data by value
   * @param value Value to look up
   * @returns Array of catalog items (type depends on the value parameter)
   */
  async getCatalogByValueExecuter(value: string): Promise<any[]> {
    const comingFrom = "catalogSvc [getCatalogByValueExecuter]";
    const url = getCatalogByValueUrl(value);
    const { client } = await ApiClientSingleton.getInstance();

    try {
      Logger.info(`${comingFrom} - Fetching catalog data for value: ${value}`);
      const response: any = await client.get(url);
      Logger.info(
        `${comingFrom} - Retrieved ${response.data.length} catalog items - meta: ${JSON.stringify(response.meta)}`,
      );
      return response.data;
    } catch (error) {
      Logger.error(`${comingFrom} - Error getting catalog data for value ${value}: ${JSON.stringify(error)}`);
      handleDNAError(error, comingFrom);
      throw error;
    }
  }
}
