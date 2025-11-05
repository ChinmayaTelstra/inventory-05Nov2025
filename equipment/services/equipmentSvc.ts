import { Service } from "typedi";
import {
  getChassisTypeSpecificationUrl,
  getChassisTypeSpecificationByIdUrl,
  getChassisTypePerUseTypeSpecificationUrl,
  getAllChassisSpecificationsLegacyUrl,
  getChassisSpecificationsByTypeLegacyUrl,
  getChassisSpecificationsByUseTypeLegacyUrl,
  getAllCardSpecificationsUrl,
  getCardSpecificationsByIdUrl,
  getAllOpticalInterfacesUrl,
  getOpticalInterfacesByIdUrl,
  getEquipmentByValueUrl,
} from "@equipment/equipmentApi";
import {
  ChassisSpecificationItem,
  ChassisSpecificationResponse,
  CardSpecificationItem,
  CardSpecificationResponse,
  OpticalInterfaceSpecificationItem,
  OpticalInterfaceSpecificationResponse,
  ChassisSpecByUseType,
  ChassisTypePerUseTypeSpecificationResponse,
} from "@equipment/models/iEquipment";
import { Logger } from "@gmnsrv/common";
import { ApiClientSingleton } from "@app/apiClientSingleton";
import { handleDNAError } from "@shared/utils/errorHandler";

/**
 * api/equipment/services/equipmentSvc.ts
 * Service layer for Equipment APIs - Uses ApiClientSingleton for all DNA API calls
 * TypeDI @Service() decorator for dependency injection
 *
 * DUAL SYSTEM:
 * - NEW Methods: Return full response (meta + data)
 * - LEGACY Methods: Return data only (deconstructed)
 */

@Service()
export class equipmentSvc {
  private readonly comingFrom = "equipmentSvc";

  // ==================== NEW CHASSIS METHODS ====================

  /**
   * NEW API 1: Fetch all chassis type specifications from DNA API
   * URL: /api/v1/equipment?value=resourceChassisTypeSpecification
   * Controller: getAllChassisSpecifications
   * Returns: Full response (meta + data)
   */
  public async getAllChassisTypeSpecs(): Promise<ChassisSpecificationResponse> {
    const methodName = "getAllChassisTypeSpecs";
    const url = getChassisTypeSpecificationUrl();
    const { client } = await ApiClientSingleton.getInstance();

    try {
      Logger.info(`${this.comingFrom} [${methodName}] - Fetching all chassis type specs from DNA: ${url}`);

      const response: ChassisSpecificationResponse = await client.get(url);

      if (!response || !response.data) {
        throw new Error("Invalid response structure from DNA API");
      }

      Logger.info(
        `${this.comingFrom} [${methodName}] - Successfully fetched ${response.data.length} chassis type specifications`,
      );

      return response; // Return full response
    } catch (error: any) {
      Logger.error(`${this.comingFrom} [${methodName}] - Error fetching chassis type specs from DNA:`, error);
      handleDNAError(error, `${this.comingFrom} [${methodName}]`);
      throw error;
    }
  }

  /**
   * NEW API 2: Fetch chassis type specifications by ID from DNA API
   * URL: /api/v1/equipment?value=resourceChassisTypeSpecification&id={id}
   * Controller: getChassisSpecifications
   * Returns: Full response (meta + data)
   */
  public async getChassisTypeSpecsById(id: string): Promise<ChassisTypePerUseTypeSpecificationResponse> {
    const methodName = "getChassisTypeSpecsById";
    const url = getChassisTypeSpecificationByIdUrl(id);
    const { client } = await ApiClientSingleton.getInstance();

    try {
      Logger.info(`${this.comingFrom} [${methodName}] - Fetching chassis type specs for ID ${id} from DNA: ${url}`);

      const response: ChassisTypePerUseTypeSpecificationResponse = await client.get(url);

      if (!response || !response.data) {
        throw new Error("Invalid response structure from DNA API");
      }

      Logger.info(
        `${this.comingFrom} [${methodName}] - Successfully fetched ${response.data.length} chassis type specifications for ID ${id}`,
      );

      return response; // Return full response
    } catch (error: any) {
      Logger.error(
        `${this.comingFrom} [${methodName}] - Error fetching chassis type specs for ID ${id} from DNA:`,
        error,
      );
      handleDNAError(error, `${this.comingFrom} [${methodName}]`);
      throw error;
    }
  }

  /**
   * NEW API 3: Fetch chassis type specifications by use type from DNA API
   * URL: /api/v1/equipment?value=resourceChassisTypePerUseTypeSpecification&chassisUseType={chassisUseType}
   * Controller: getChassisSpecificationsByUseType
   * Returns: Full response (meta + data)
   */
  public async getChassisTypePerUseTypeSpecs(chassisUseType: string): Promise<ChassisSpecificationResponse> {
    const methodName = "getChassisTypePerUseTypeSpecs";
    const url = getChassisTypePerUseTypeSpecificationUrl(chassisUseType);
    const { client } = await ApiClientSingleton.getInstance();

    try {
      Logger.info(
        `${this.comingFrom} [${methodName}] - Fetching chassis specs for use type ${chassisUseType} from DNA: ${url}`,
      );

      const response: ChassisSpecificationResponse = await client.get(url);

      if (!response || !response.data) {
        throw new Error("Invalid response structure from DNA API");
      }

      Logger.info(
        `${this.comingFrom} [${methodName}] - Successfully fetched ${response.data.length} chassis specifications for use type ${chassisUseType}`,
      );

      return response; // Return full response
    } catch (error: any) {
      Logger.error(
        `${this.comingFrom} [${methodName}] - Error fetching chassis specs for use type ${chassisUseType} from DNA:`,
        error,
      );
      handleDNAError(error, `${this.comingFrom} [${methodName}]`);
      throw error;
    }
  }

  // ==================== LEGACY CHASSIS METHODS ====================

  /**
   * LEGACY: Get all chassis specs
   * Returns: Data only (deconstructed - no meta)
   * Usage: Not Known - Provides Model, specificChassisUse, Vendor, Slots, AvailableCard per Slot for all chassis Types
   */
  async getAllChassisSpecificationsLegacyExecuter(): Promise<ChassisSpecificationItem[]> {
    const methodName = "getAllChassisSpecificationsLegacyExecuter";
    const url = getAllChassisSpecificationsLegacyUrl();
    const { client } = await ApiClientSingleton.getInstance();

    try {
      Logger.info(`${this.comingFrom} [${methodName}] - Fetching all chassis specs (LEGACY)`);

      const { meta, data }: ChassisSpecificationResponse = await client.get(url);

      Logger.info(
        `${this.comingFrom} [${methodName}] - Fetched ${data.length} chassis specs, meta: ${JSON.stringify(meta, null, 2)} (LEGACY)`,
      );

      return data; // Return data only
    } catch (error) {
      Logger.error(
        `${this.comingFrom} [${methodName}] - Error getting chassis specs (LEGACY): ${JSON.stringify(error, null, 2)}`,
      );
      handleDNAError(error, `${this.comingFrom} [${methodName}]`);
      throw error;
    }
  }

  /**
   * LEGACY: Get chassis specs filtered by chassisType
   * @param id chassisType ID
   * Returns: Data only (deconstructed - no meta)
   * Usage: Step 3 in Topology builder to load Slots, AvailableCards per Slot for selected chassisType
   */
  async getChassisSpecificationsLegacyExecuter(id: string): Promise<ChassisSpecificationItem[]> {
    const methodName = "getChassisSpecificationsLegacyExecuter";
    const url = getChassisSpecificationsByTypeLegacyUrl(id);
    const { client } = await ApiClientSingleton.getInstance();

    try {
      Logger.info(`${this.comingFrom} [${methodName}] - Fetching chassis specs for type: ${id} (LEGACY)`);

      const { meta, data }: ChassisSpecificationResponse = await client.get(url);

      Logger.info(
        `${this.comingFrom} [${methodName}] - Fetched ${data.length} chassis specs, meta: ${JSON.stringify(meta, null, 2)} (LEGACY)`,
      );

      return data; // Return data only
    } catch (error) {
      Logger.error(
        `${this.comingFrom} [${methodName}] - Error getting chassis specs for type ${id} (LEGACY): ${JSON.stringify(error, null, 2)}`,
      );
      handleDNAError(error, `${this.comingFrom} [${methodName}]`);
      throw error;
    }
  }

  /**
   * LEGACY: Get chassis specs filtered by chassisUseType
   * @param id chassisUseType ID
   * Returns: Data only (deconstructed - no meta)
   * Usage: Step 2 in Topology builder to load Chassis Specs for 'Add Chassis Configuration' modal filtered with selected Use type
   */
  async getChassisSpecificationsByUseTypeLegacyExecuter(id: string): Promise<ChassisSpecByUseType[]> {
    const methodName = "getChassisSpecificationsByUseTypeLegacyExecuter";
    const url = getChassisSpecificationsByUseTypeLegacyUrl(id);
    const { client } = await ApiClientSingleton.getInstance();

    try {
      Logger.info(`${this.comingFrom} [${methodName}] - Fetching chassis specs for UseTypeId: ${id} (LEGACY)`);

      const { meta, data }: ChassisTypePerUseTypeSpecificationResponse = await client.get(url);

      Logger.info(
        `${this.comingFrom} [${methodName}] - Fetched ${data.length} chassis specs, meta: ${JSON.stringify(meta, null, 2)} (LEGACY)`,
      );

      return data; // Return data only
    } catch (error) {
      Logger.error(
        `${this.comingFrom} [${methodName}] - Error getting chassis specs for UseTypeId ${id} (LEGACY): ${JSON.stringify(error, null, 2)}`,
      );
      handleDNAError(error, `${this.comingFrom} [${methodName}]`);
      throw error;
    }
  }

  // ==================== CARD METHODS ====================

  /**
   * Get All Card Specifications
   * @returns Array of card specification items (data only)
   */
  async getAllCardSpecificationsExecuter(): Promise<CardSpecificationItem[]> {
    const methodName = "getAllCardSpecificationsExecuter";
    const url = getAllCardSpecificationsUrl();
    const { client } = await ApiClientSingleton.getInstance();

    try {
      Logger.info(`${this.comingFrom} [${methodName}] - Fetching all card specifications`);

      const { meta, data }: CardSpecificationResponse = await client.get(url);

      Logger.info(
        `${this.comingFrom} [${methodName}] - Retrieved ${data.length} card specifications - meta: ${JSON.stringify(meta)}`,
      );

      return data;
    } catch (error) {
      Logger.error(`${this.comingFrom} [${methodName}] - Error getting card specifications: ${JSON.stringify(error)}`);
      handleDNAError(error, `${this.comingFrom} [${methodName}]`);
      throw error;
    }
  }

  /**
   * Get Card Specifications by ID & Spec Name
   * @param id Card specification ID
   * @returns Array of card specification items (data only)
   */
  async getCardSpecificationsByIdExecuter(id: string): Promise<CardSpecificationItem[]> {
    const methodName = "getCardSpecificationsByIdExecuter";
    const url = getCardSpecificationsByIdUrl(id);
    const { client } = await ApiClientSingleton.getInstance();

    try {
      Logger.info(`${this.comingFrom} [${methodName}] - Fetching card specifications for ID: ${id}`);

      const { meta, data }: CardSpecificationResponse = await client.get(url);

      Logger.info(
        `${this.comingFrom} [${methodName}] - Retrieved ${data.length} card specifications - meta: ${JSON.stringify(meta)}`,
      );

      return data;
    } catch (error) {
      Logger.error(
        `${this.comingFrom} [${methodName}] - Error getting card specifications by ID: ${JSON.stringify(error)}`,
      );
      handleDNAError(error, `${this.comingFrom} [${methodName}]`);
      throw error;
    }
  }

  // ==================== OPTICAL INTERFACE METHODS ====================

  /**
   * Get All Optical Interface Specifications
   * @returns Array of optical interface specification items (data only)
   */
  async getAllOpticalInterfacesExecuter(): Promise<OpticalInterfaceSpecificationItem[]> {
    const methodName = "getAllOpticalInterfacesExecuter";
    const url = getAllOpticalInterfacesUrl();
    const { client } = await ApiClientSingleton.getInstance();

    try {
      Logger.info(`${this.comingFrom} [${methodName}] - Fetching all optical interface specifications`);

      const { meta, data }: OpticalInterfaceSpecificationResponse = await client.get(url);
      Logger.info(
        `${this.comingFrom} [${methodName}] - Retrieved ${data.length} optical interface specifications - meta: ${JSON.stringify(meta)}`,
      );
      return data;
    } catch (error) {
      Logger.error(
        `${this.comingFrom} [${methodName}] - Error getting optical interface specifications: ${JSON.stringify(error)}`,
      );
      handleDNAError(error, `${this.comingFrom} [${methodName}]`);
      throw error;
    }
  }

  /**
   * Get Optical Interface Specifications by ID & Spec Name
   * @param id Optical interface specification ID
   * @returns Array of optical interface specification items (data only)
   */
  async getOpticalInterfacesByIdExecuter(id: string): Promise<OpticalInterfaceSpecificationItem[]> {
    const methodName = "getOpticalInterfacesByIdExecuter";
    const url = getOpticalInterfacesByIdUrl(id);
    const { client } = await ApiClientSingleton.getInstance();

    try {
      Logger.info(`${this.comingFrom} [${methodName}] - Fetching optical interface specifications for ID: ${id}`);

      const { meta, data }: OpticalInterfaceSpecificationResponse = await client.get(url);
      Logger.info(
        `${this.comingFrom} [${methodName}] - Retrieved ${data.length} optical interface specifications - meta: ${JSON.stringify(meta)}`,
      );
      return data;
    } catch (error) {
      Logger.error(
        `${this.comingFrom} [${methodName}] - Error getting optical interface specifications by ID: ${JSON.stringify(error)}`,
      );
      handleDNAError(error, `${this.comingFrom} [${methodName}]`);
      throw error;
    }
  }

  // ==================== GENERIC METHODS ====================

  /**
   * Generic method to get equipment data by value and optional ID
   * @param value Resource specification value
   * @param id Optional ID parameter
   * @returns Array of equipment items (data only)
   */
  async getEquipmentByValueExecuter(value: string, id?: string): Promise<any[]> {
    const methodName = "getEquipmentByValueExecuter";
    const url = getEquipmentByValueUrl(value, id);
    const { client } = await ApiClientSingleton.getInstance();

    try {
      Logger.info(
        `${this.comingFrom} [${methodName}] - Fetching equipment data for value: ${value}${id ? `, ID: ${id}` : ""}`,
      );

      const response: any = await client.get(url);
      Logger.info(
        `${this.comingFrom} [${methodName}] - Retrieved ${response.data.length} equipment items - meta: ${JSON.stringify(response.meta)}`,
      );
      return response.data;
    } catch (error) {
      Logger.error(
        `${this.comingFrom} [${methodName}] - Error getting equipment data for value ${value}: ${JSON.stringify(error)}`,
      );
      handleDNAError(error, `${this.comingFrom} [${methodName}]`);
      throw error;
    }
  }
}
