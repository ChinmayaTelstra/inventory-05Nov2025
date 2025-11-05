// api/catalog/controllers/catalogController.ts
// REST Controller for Catalog APIs - /api/dna/catalog
// Uses routing-controllers decorators (@JsonController, @Get)

import { Get, JsonController, QueryParam } from "routing-controllers";
import { Service } from "typedi";
import { URL_INFO } from "@catalog/catalogApi";
import { Logger } from "@gmnsrv/common";
import { CachedCatalogSvc } from "@catalog/services/cachedCatalogSvc";

@JsonController(URL_INFO.contextPath)
@Service()
export class CatalogController {
  constructor(public _catalogSvc: CachedCatalogSvc) {}

  /** Site Related APIs **/

  /**
   * GET /catalog/nodeStatus
   * Get all available node status options
   */
  @Get("/nodeStatus")
  public async getNodeStatus(): Promise<any> {
    const comingFrom = "CatalogController [getNodeStatus]";
    try {
      Logger.info(`${comingFrom} - Fetching node status options`);
      const resp = await this._catalogSvc.getNodeStatusExecuter();
      Logger.info(`${comingFrom} - Successfully retrieved ${resp.length} node status options`);
      return Promise.resolve(resp);
    } catch (error) {
      Logger.error(`${comingFrom} - Error getting node status options: ${JSON.stringify(error)}`);
      return Promise.reject(error);
    }
  }

  /**
   * GET /catalog/siteArchitecture
   * Get all available site architecture types
   */
  @Get("/siteArchitecture")
  public async getSiteArchitecture(): Promise<any> {
    const comingFrom = "CatalogController [getSiteArchitecture]";
    try {
      Logger.info(`${comingFrom} - Fetching site architecture types`);
      const resp = await this._catalogSvc.getSiteArchitectureExecuter();
      Logger.info(`${comingFrom} - Successfully retrieved ${resp.length} architecture types`);
      return Promise.resolve(resp);
    } catch (error) {
      Logger.error(`${comingFrom} - Error getting site architecture types: ${JSON.stringify(error)}`);
      return Promise.reject(error);
    }
  }

  /**
   * GET /catalog/streetSuffix
   * Get all available street suffix options
   */
  @Get("/streetSuffix")
  public async getStreetSuffix(): Promise<any> {
    const comingFrom = "CatalogController [getStreetSuffix]";
    try {
      Logger.info(`${comingFrom} - Fetching street suffix options`);
      const resp = await this._catalogSvc.getStreetSuffixExecuter();
      Logger.info(`${comingFrom} - Successfully retrieved ${resp.length} street suffix options`);
      return Promise.resolve(resp);
    } catch (error) {
      Logger.error(`${comingFrom} - Error getting street suffix options: ${JSON.stringify(error)}`);
      return Promise.reject(error);
    }
  }

  /**
   * GET /catalog/states
   * Get all available states/regions
   */
  @Get("/states")
  public async getAllStates(): Promise<any> {
    const comingFrom = "CatalogController [getAllStates]";
    try {
      Logger.info(`${comingFrom} - Fetching all states/regions`);
      const resp = await this._catalogSvc.getAllStatesExecuter();
      Logger.info(`${comingFrom} - Successfully retrieved ${resp.length} states/regions`);
      return Promise.resolve(resp);
    } catch (error) {
      Logger.error(`${comingFrom} - Error getting all states: ${JSON.stringify(error)}`);
      return Promise.reject(error);
    }
  }

  /**
   * GET /catalog/siteTypes
   * Get all available site types
   */
  @Get("/siteTypes")
  public async getAllSiteTypes(): Promise<any> {
    const comingFrom = "CatalogController [getAllSiteTypes]";
    try {
      Logger.info(`${comingFrom} - Fetching all site types`);
      const resp = await this._catalogSvc.getAllSiteTypesExecuter();
      Logger.info(`${comingFrom} - Successfully retrieved ${resp.length} site types`);
      return Promise.resolve(resp);
    } catch (error) {
      Logger.error(`${comingFrom} - Error getting all site types: ${JSON.stringify(error)}`);
      return Promise.reject(error);
    }
  }

  /**
   * GET /catalog/regionSubnetSpecs
   * Get All Region Subnet Specification
   */
  @Get("/regionSubnetSpecs")
  public async getAllRegionSubnetSpecs(
    @QueryParam("state") state?: string, // optional
  ): Promise<any> {
    const comingFrom = "CatalogController [regionSubnetSpecs]";
    try {
      Logger.info(`${comingFrom} - Fetching all region Subnet Specs for ${state}`);
      const resp = await this._catalogSvc.getAllRegionSubnetSpecs(state);
      Logger.info(`${comingFrom} - Successfully retrieved ${resp.length} region Subnet Specs`);
      return Promise.resolve(resp);
    } catch (error) {
      Logger.error(`${comingFrom} - Error getting all region Subnet Specs: ${JSON.stringify(error)}`);
      return Promise.reject(error);
    }
  }

  /** Equipment and Card related APIs **/

  /**
   * GET /catalog/countryCodes
   * Get all country codes (GMN_COUNTRY)
   */
  @Get("/countryCodes")
  public async getCountryCodes(): Promise<any> {
    const comingFrom = "CatalogController [getCountryCodes]";
    try {
      Logger.info(`${comingFrom} - Fetching country codes`);
      const resp = await this._catalogSvc.getCountryCodesExecuter();
      Logger.info(`${comingFrom} - Successfully retrieved ${resp.length} country codes`);
      return Promise.resolve(resp);
    } catch (error) {
      Logger.error(`${comingFrom} - Error getting country codes: ${JSON.stringify(error)}`);
      return Promise.reject(error);
    }
  }

  /**
   * GET /catalog/pinoutDesign
   * Get pinout design options (GMN_CRD_PINOUT)
   */
  @Get("/pinoutDesign")
  public async getPinoutDesign(): Promise<any> {
    const comingFrom = "CatalogController [getPinoutDesign]";
    try {
      Logger.info(`${comingFrom} - Fetching pinout design options`);
      const resp = await this._catalogSvc.getPinoutDesignExecuter();
      Logger.info(`${comingFrom} - Successfully retrieved ${resp.length} pinout design options`);
      return Promise.resolve(resp);
    } catch (error) {
      Logger.error(`${comingFrom} - Error getting pinout design: ${JSON.stringify(error)}`);
      return Promise.reject(error);
    }
  }

  /**
   * GET /catalog/cardDefaultApp
   * Get card default application options (GMN_CRD_PRD_GRP)
   */
  @Get("/cardDefaultApp")
  public async getCardDefaultApp(): Promise<any> {
    const comingFrom = "CatalogController [getCardDefaultApp]";
    try {
      Logger.info(`${comingFrom} - Fetching card default app options`);
      const resp = await this._catalogSvc.getCardDefaultAppExecuter();
      Logger.info(`${comingFrom} - Successfully retrieved ${resp.length} card default app options`);
      return Promise.resolve(resp);
    } catch (error) {
      Logger.error(`${comingFrom} - Error getting card default app: ${JSON.stringify(error)}`);
      return Promise.reject(error);
    }
  }

  /**
   * GET /catalog/cardStatus
   * Get card status options (CARD_STATUS)
   */
  @Get("/cardStatus")
  public async getCardStatus(): Promise<any> {
    const comingFrom = "CatalogController [getCardStatus]";
    try {
      Logger.info(`${comingFrom} - Fetching card status options`);
      const resp = await this._catalogSvc.getCardStatusExecuter();
      Logger.info(`${comingFrom} - Successfully retrieved ${resp.length} card status options`);
      return Promise.resolve(resp);
    } catch (error) {
      Logger.error(`${comingFrom} - Error getting card status: ${JSON.stringify(error)}`);
      return Promise.reject(error);
    }
  }

  /**
   * GET /catalog/serviceType
   * Get service type options (GMN_HITLESS)
   * Optional query parameter: value (e.g., value=H)
   */
  @Get("/serviceType")
  public async getServiceType(@QueryParam("value") value?: string): Promise<any> {
    const comingFrom = "CatalogController [getServiceType]";
    try {
      Logger.info(`${comingFrom} - Fetching service type options${value ? ` with value: ${value}` : ""}`);
      const resp = await this._catalogSvc.getServiceTypeExecuter(value);
      Logger.info(`${comingFrom} - Successfully retrieved ${resp.length} service type options`);
      return Promise.resolve(resp);
    } catch (error) {
      Logger.error(`${comingFrom} - Error getting service type: ${JSON.stringify(error)}`);
      return Promise.reject(error);
    }
  }

  // PORT RELATED APIs

  /**
   * GET /catalog/portDefaultApp
   * Get port default application options (GMN_PROD_GROUP)
   */
  @Get("/portDefaultApp")
  public async getPortDefaultApp(): Promise<any> {
    const comingFrom = "CatalogController [getPortDefaultApp]";
    try {
      Logger.info(`${comingFrom} - Fetching port default app options`);
      const resp = await this._catalogSvc.getPortDefaultAppExecuter();
      Logger.info(`${comingFrom} - Successfully retrieved ${resp.length} port default app options`);
      return Promise.resolve(resp);
    } catch (error) {
      Logger.error(`${comingFrom} - Error getting port default app: ${JSON.stringify(error)}`);
      return Promise.reject(error);
    }
  }

  /**
   * GET /catalog/portStatus
   * Get port status options (PORT_STATUS)
   */
  @Get("/portStatus")
  public async getPortStatus(): Promise<any> {
    const comingFrom = "CatalogController [getPortStatus]";
    try {
      Logger.info(`${comingFrom} - Fetching port status options`);
      const resp = await this._catalogSvc.getPortStatusExecuter();
      Logger.info(`${comingFrom} - Successfully retrieved ${resp.length} port status options`);
      return Promise.resolve(resp);
    } catch (error) {
      Logger.error(`${comingFrom} - Error getting port status: ${JSON.stringify(error)}`);
      return Promise.reject(error);
    }
  }

  /**
   * GET /catalog/serviceUse
   * Get service use options (GMN_PERM_ITIN)
   */
  @Get("/serviceUse")
  public async getServiceUse(): Promise<any> {
    const comingFrom = "CatalogController [getServiceUse]";
    try {
      Logger.info(`${comingFrom} - Fetching service use options`);
      const resp = await this._catalogSvc.getServiceUseExecuter();
      Logger.info(`${comingFrom} - Successfully retrieved ${resp.length} service use options`);
      return Promise.resolve(resp);
    } catch (error) {
      Logger.error(`${comingFrom} - Error getting service use: ${JSON.stringify(error)}`);
      return Promise.reject(error);
    }
  }

  /**
   * GET /catalog/portVirtualInterface
   * Get port virtual interface type options (GMN_INTERF_TYPE)
   */
  @Get("/portVirtualInterface")
  public async getPortVirtualInterface(): Promise<any> {
    const comingFrom = "CatalogController [getPortVirtualInterface]";
    try {
      Logger.info(`${comingFrom} - Fetching port virtual interface options`);
      const resp = await this._catalogSvc.getPortVirtualInterfaceExecuter();
      Logger.info(`${comingFrom} - Successfully retrieved ${resp.length} interface options`);
      return Promise.resolve(resp);
    } catch (error) {
      Logger.error(`${comingFrom} - Error getting port virtual interface: ${JSON.stringify(error)}`);
      return Promise.reject(error);
    }
  }

  /**
   * GET /catalog/flowPath
   * Get flow path options (GMN_PATH)
   */
  @Get("/flowPath")
  public async getFlowPath(): Promise<any> {
    const comingFrom = "CatalogController [getFlowPath]";
    try {
      Logger.info(`${comingFrom} - Fetching flow path options`);
      const resp = await this._catalogSvc.getFlowPathExecuter();
      Logger.info(`${comingFrom} - Successfully retrieved ${resp.length} flow path options`);
      return Promise.resolve(resp);
    } catch (error) {
      Logger.error(`${comingFrom} - Error getting flow path: ${JSON.stringify(error)}`);
      return Promise.reject(error);
    }
  }

  // CHASSIS RELATED APIs

  /**
   * GET /catalog/chassisStatus
   * Get chassis status options (CHASSIS_STATUS)
   */
  @Get("/chassisStatus")
  public async getChassisStatus(): Promise<any> {
    const comingFrom = "CatalogController [getChassisStatus]";
    try {
      Logger.info(`${comingFrom} - Fetching chassis status options`);
      const resp = await this._catalogSvc.getChassisStatusExecuter();
      Logger.info(`${comingFrom} - Successfully retrieved ${resp.length} chassis status options`);
      return Promise.resolve(resp);
    } catch (error) {
      Logger.error(`${comingFrom} - Error getting chassis status: ${JSON.stringify(error)}`);
      return Promise.reject(error);
    }
  }

  /**
   * GET /catalog/chassisUseType
   * Get chassis use type options (GMN_IPPI_USE)
   */
  @Get("/chassisUseType")
  public async getChassisUseType(): Promise<any> {
    const comingFrom = "CatalogController [getChassisUseType]";
    try {
      Logger.info(`${comingFrom} - Fetching chassis use type options`);
      const resp = await this._catalogSvc.getChassisUseTypeExecuter();
      Logger.info(`${comingFrom} - Successfully retrieved ${resp.length} chassis use type options`);
      return Promise.resolve(resp);
    } catch (error) {
      Logger.error(`${comingFrom} - Error getting chassis use type: ${JSON.stringify(error)}`);
      return Promise.reject(error);
    }
  }

  // FLOW RELATED APIs

  /**
   * GET /catalog/flowRequestType
   * Get VIP flow request type options (REQUEST_TYPE)
   */
  @Get("/flowRequestType")
  public async getFlowRequestType(): Promise<any> {
    const comingFrom = "CatalogController [getFlowRequestType]";
    try {
      Logger.debug(`${comingFrom} - Fetching flow request type options`);
      const resp = await this._catalogSvc.getFlowRequestTypeExecuter();
      Logger.info(`${comingFrom} - Successfully retrieved ${resp.length} request type options`);
      return Promise.resolve(resp);
    } catch (error) {
      Logger.error(`${comingFrom} - Error getting flow request type: ${JSON.stringify(error)}`);
      return Promise.reject(error);
    }
  }

  /**
   * GET /catalog/flowYesNo
   * Get VIP flow yes/no options (IN_USE_YN)
   */
  @Get("/flowYesNo")
  public async getFlowYesNo(): Promise<any> {
    const comingFrom = "CatalogController [getFlowYesNo]";
    try {
      Logger.debug(`${comingFrom} - Fetching flow yes/no options`);
      const resp = await this._catalogSvc.getFlowYesNoExecuter();
      Logger.info(`${comingFrom} - Successfully retrieved ${resp.length} yes/no options`);
      return Promise.resolve(resp);
    } catch (error) {
      Logger.error(`${comingFrom} - Error getting flow yes/no: ${JSON.stringify(error)}`);
      return Promise.reject(error);
    }
  }

  // GENERIC ENDPOINTS

  /**
   * GET /catalog/lookup
   * Generic catalog lookup by type with optional value parameter
   * Example: /catalog/lookup?type=NODE_STATUS
   * Example: /catalog/lookup?type=GMN_HITLESS&value=H
   */
  @Get("/lookup")
  public async getCatalogLookup(@QueryParam("type") type: string, @QueryParam("value") value?: string): Promise<any> {
    const comingFrom = "CatalogController [getCatalogLookup]";
    try {
      if (!type) {
        throw new Error("Type parameter is required");
      }

      Logger.info(`${comingFrom} - Fetching catalog lookup for type: ${type}${value ? `, value: ${value}` : ""}`);
      const resp = await this._catalogSvc.getCatalogByTypeExecuter(type, value);
      Logger.info(`${comingFrom} - Successfully retrieved ${resp.length} catalog items`);
      return Promise.resolve(resp);
    } catch (error) {
      Logger.error(`${comingFrom} - Error getting catalog lookup: ${JSON.stringify(error)}`);
      return Promise.reject(error);
    }
  }

  /**
   * GET /catalog/resource
   * Generic catalog lookup by value parameter
   * Example: /catalog/resource?value=resourceStateSpecification
   * Example: /catalog/resource?value=resourceSiteTypeSpecification
   */
  @Get("/resource")
  public async getCatalogResource(@QueryParam("value") value: string): Promise<any> {
    const comingFrom = "CatalogController [getCatalogResource]";
    try {
      if (!value) {
        throw new Error("Value parameter is required");
      }

      Logger.info(`${comingFrom} - Fetching catalog resource for value: ${value}`);
      const resp = await this._catalogSvc.getCatalogByValueExecuter(value);
      Logger.info(`${comingFrom} - Successfully retrieved ${resp.length} catalog items`);
      return Promise.resolve(resp);
    } catch (error) {
      Logger.error(`${comingFrom} - Error getting catalog resource: ${JSON.stringify(error)}`);
      return Promise.reject(error);
    }
  }
}
