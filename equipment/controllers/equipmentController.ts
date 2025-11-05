import { Get, JsonController, Param, QueryParam } from "routing-controllers";
import { Service } from "typedi";
import { URL_INFO } from "@equipment/equipmentApi";
import { Logger } from "@gmnsrv/common";
import { CachedEquipmentSvc } from "@equipment/services/cachedEquipmentSvc";
import {
  ChassisSpecificationItem,
  ChassisSpecificationResponse,
  ChassisTypePerUseTypeSpecificationResponse,
} from "@equipment/models/iEquipment";

/**
 * Equipment Controller - Handles equipment endpoints
 * api/equipment/controllers/equipmentController.ts
 * Uses routing-controllers decorators (@JsonController, @Get) for automatic routing and response handling
 *
 * DUAL SYSTEM ARCHITECTURE:
 * - NEW Methods: /chassis/specifications/* - Returns full response with meta + data + _cached
 * - LEGACY Methods: /chassis/legacy/* - Returns data only (deconstructed) for backward compatibility
 */

@Service()
@JsonController(URL_INFO.contextPath)
export class EquipmentController {
  private readonly comingFrom = "EquipmentController";
  constructor(private cachedEquipmentSvc: CachedEquipmentSvc) {}

  // ==================== NEW CHASSIS METHODS (PRIMARY) ====================

  /**
   * API 1 (NEW): Get all chassis type specifications
   *
   * @route GET /api/dna/equipment/chassis/specifications
   * @returns ChassisSpecificationResponse with meta + data + _cached flag
   *
   * Cache Key: chassis:type:specs:all
   * DNA URL: /api/v1/equipment?value=resourceChassisTypeSpecification
   */
  @Get("/chassis/specifications")
  public async getAllChassisSpecifications(): Promise<ChassisSpecificationResponse> {
    const methodName = "getAllChassisSpecifications";

    try {
      Logger.info(`${this.comingFrom} [${methodName}] - Fetching all chassis type specifications`);

      const chassisSpecs = await this.cachedEquipmentSvc.getAllChassisTypeSpecs();

      Logger.info(
        `${this.comingFrom} [${methodName}] - Successfully retrieved ${chassisSpecs.data.length} chassis specifications (cached: ${chassisSpecs._cached})`,
      );

      return chassisSpecs;
    } catch (error: any) {
      Logger.error(`${this.comingFrom} [${methodName}] - Error fetching all chassis specifications:`, error);
      throw error;
    }
  }

  /**
   * API 2 (NEW): Get chassis type specifications filtered by chassisTypeId
   *
   * @route GET /api/dna/equipment/chassis/specifications/type/:id
   * @param id - Chassis type ID (e.g., "204")
   * @returns ChassisTypePerUseTypeSpecificationResponse with meta + data + _cached flag
   *
   * Cache Key: chassis:type:specs:id:{id}
   * DNA URL: /api/v1/equipment?value=resourceChassisTypeSpecification&id={id}
   */
  @Get("/chassis/specifications/type/:id")
  public async getChassisSpecifications(@Param("id") id: string): Promise<ChassisTypePerUseTypeSpecificationResponse> {
    const methodName = "getChassisSpecifications";

    try {
      Logger.info(`${this.comingFrom} [${methodName}] - Fetching chassis specifications for type ID: ${id}`);

      const chassisSpecs = await this.cachedEquipmentSvc.getChassisTypeSpecsById(id);

      Logger.info(
        `${this.comingFrom} [${methodName}] - Successfully retrieved ${chassisSpecs.data.length} chassis specifications for ID ${id} (cached: ${chassisSpecs._cached})`,
      );

      return chassisSpecs;
    } catch (error: any) {
      Logger.error(`${this.comingFrom} [${methodName}] - Error fetching chassis specifications for ID ${id}:`, error);
      throw error;
    }
  }

  /**
   * API 3 (NEW): Get chassis type specifications filtered by chassis use type
   *
   * @route GET /api/dna/equipment/chassis/specifications/usetype/:id
   * @param id - Chassis use type (e.g., "13")
   * @returns ChassisSpecificationResponse with meta + data + _cached flag
   *
   * Cache Key: chassis:type:specs:usetype:{id}
   * DNA URL: /api/v1/equipment?value=resourceChassisTypePerUseTypeSpecification&chassisUseType={id}
   */
  @Get("/chassis/specifications/usetype/:id")
  public async getChassisSpecificationsByUseType(@Param("id") id: string): Promise<ChassisSpecificationResponse> {
    const methodName = "getChassisSpecificationsByUseType";

    try {
      Logger.info(`${this.comingFrom} [${methodName}] - Fetching chassis specifications for use type: ${id}`);

      const chassisSpecs = await this.cachedEquipmentSvc.getChassisTypePerUseTypeSpecs(id);

      Logger.info(
        `${this.comingFrom} [${methodName}] - Successfully retrieved ${chassisSpecs.data.length} chassis specifications for use type ${id} (cached: ${chassisSpecs._cached})`,
      );

      return chassisSpecs;
    } catch (error: any) {
      Logger.error(
        `${this.comingFrom} [${methodName}] - Error fetching chassis specifications for use type ${id}:`,
        error,
      );
      throw error;
    }
  }

  /**
   * Clear new chassis cache
   *
   * @route GET /api/dna/equipment/chassis/cache/clear
   * @returns Success message
   */
  @Get("/chassis/cache/clear")
  public async clearChassisCache(): Promise<{ message: string; success: boolean }> {
    const methodName = "clearChassisCache";

    try {
      Logger.info(`${this.comingFrom} [${methodName}] - Clearing new chassis cache...`);

      await this.cachedEquipmentSvc.clearChassisCache();

      Logger.info(`${this.comingFrom} [${methodName}] - New chassis cache cleared successfully`);

      return {
        success: true,
        message: "New chassis cache cleared successfully",
      };
    } catch (error: any) {
      Logger.error(`${this.comingFrom} [${methodName}] - Error clearing chassis cache:`, error);
      throw error;
    }
  }

  // ==================== LEGACY CHASSIS METHODS (BACKUP) ====================

  /**
   * LEGACY API 1: Get all chassis specifications
   *
   * @route GET /api/dna/equipment/chassis/legacy/specifications
   * @returns Array of chassis specifications (data only - deconstructed)
   *
   * Usage: Backward compatibility for existing clients
   * Provides Model, specificChassisUse, Vendor, Slots, AvailableCard per Slot for all chassis Types
   */
  @Get("/chassis/legacy/specifications")
  public async getAllChassisSpecificationsLegacy(): Promise<ChassisSpecificationItem[]> {
    const methodName = "getAllChassisSpecificationsLegacy";

    try {
      Logger.info(`${this.comingFrom} [${methodName}] - Fetching all chassis specifications (LEGACY)`);

      const resp: ChassisSpecificationItem[] =
        await this.cachedEquipmentSvc.getAllChassisSpecificationsLegacyExecuter();

      Logger.info(
        `${this.comingFrom} [${methodName}] - Successfully retrieved ${resp.length} chassis specifications (LEGACY)`,
      );

      return resp;
    } catch (error) {
      Logger.error(
        `${this.comingFrom} [${methodName}] - Error getting chassis specifications (LEGACY): ${JSON.stringify(error, null, 2)}`,
      );
      throw error;
    }
  }

  /**
   * LEGACY API 2: Get chassis specs by chassisTypeId
   *
   * @route GET /api/dna/equipment/chassis/legacy/specifications/type/:id
   * @param id - Chassis type ID
   * @returns Array of chassis specifications (data only - deconstructed)
   *
   * Usage: Step 3 in Topology builder to load Slots, AvailableCards per Slot for selected chassisType
   */
  @Get("/chassis/legacy/specifications/type/:id")
  public async getChassisSpecificationsLegacy(@Param("id") id: string): Promise<ChassisSpecificationItem[]> {
    const methodName = "getChassisSpecificationsLegacy";

    try {
      Logger.info(`${this.comingFrom} [${methodName}] - Fetching chassis specs for type ${id} (LEGACY)`);

      const resp = await this.cachedEquipmentSvc.getChassisSpecificationsLegacyExecuter(id);

      Logger.info(
        `${this.comingFrom} [${methodName}] - Successfully retrieved ${resp.length} chassis specs for type ${id} (LEGACY)`,
      );

      return resp;
    } catch (error) {
      Logger.error(
        `${this.comingFrom} [${methodName}] - Error getting chassis specs for type ${id} (LEGACY): ${JSON.stringify(error, null, 2)}`,
      );
      throw error;
    }
  }

  /**
   * LEGACY API 3: Get chassis specs by useTypeId
   *
   * @route GET /api/dna/equipment/chassis/legacy/specifications/usetype/:id
   * @param id - Chassis use type ID
   * @returns Array of chassis specs by use type (data only - deconstructed)
   *
   * Usage: Step 2 in Topology builder to load Chassis Specs for 'Add Chassis Configuration' modal filtered with selected Use type
   */
  @Get("/chassis/legacy/specifications/usetype/:id")
  public async getChassisSpecificationsByUseTypeLegacy(@Param("id") id: string): Promise<any> {
    const methodName = "getChassisSpecificationsByUseTypeLegacy";

    try {
      Logger.info(`${this.comingFrom} [${methodName}] - Fetching chassis specs for useType: ${id} (LEGACY)`);

      const resp = await this.cachedEquipmentSvc.getChassisSpecificationsByUseTypeLegacyExecuter(id);

      Logger.info(
        `${this.comingFrom} [${methodName}] - Successfully retrieved ${resp.length} chassis specs for useType: ${id} (LEGACY)`,
      );

      return resp;
    } catch (error) {
      Logger.error(
        `${this.comingFrom} [${methodName}] - Error getting chassis specs for useType ${id} (LEGACY): ${JSON.stringify(error, null, 2)}`,
      );
      throw error;
    }
  }

  // ==================== CARD RELATED METHODS ====================

  /**
   * GET /equipment/cards/specifications
   * Get all card specifications
   */
  @Get("/cards/specifications")
  public async getAllCardSpecifications(): Promise<any> {
    const methodName = "getAllCardSpecifications";

    try {
      Logger.info(`${this.comingFrom} [${methodName}] - Fetching all card specifications`);

      const resp = await this.cachedEquipmentSvc.getAllCardSpecificationsExecuter();

      Logger.info(`${this.comingFrom} [${methodName}] - Successfully retrieved ${resp.length} card specifications`);

      return resp;
    } catch (error) {
      Logger.error(`${this.comingFrom} [${methodName}] - Error getting card specifications: ${JSON.stringify(error)}`);
      throw error;
    }
  }

  /**
   * GET /equipment/cards/specifications/:id
   * Get card specifications by ID
   */
  @Get("/cards/specifications/:id")
  public async getCardSpecificationsById(@Param("id") id: string): Promise<any> {
    const methodName = "getCardSpecificationsById";

    try {
      Logger.info(`${this.comingFrom} [${methodName}] - Fetching card specifications for ID: ${id}`);

      const resp = await this.cachedEquipmentSvc.getCardSpecificationsByIdExecuter(id);

      Logger.info(
        `${this.comingFrom} [${methodName}] - Successfully retrieved ${resp.length} card specifications for ID: ${id}`,
      );

      return resp;
    } catch (error) {
      Logger.error(
        `${this.comingFrom} [${methodName}] - Error getting card specifications by ID: ${JSON.stringify(error)}`,
      );
      throw error;
    }
  }

  // ==================== OPTICAL INTERFACE RELATED METHODS ====================

  /**
   * GET /equipment/optical-interfaces/specifications
   * Get all optical interface specifications
   */
  @Get("/optical-interfaces/specifications")
  public async getAllOpticalInterfaces(): Promise<any> {
    const methodName = "getAllOpticalInterfaces";

    try {
      Logger.info(`${this.comingFrom} [${methodName}] - Fetching all optical interface specifications`);

      const resp = await this.cachedEquipmentSvc.getAllOpticalInterfacesExecuter();

      Logger.info(
        `${this.comingFrom} [${methodName}] - Successfully retrieved ${resp.length} optical interface specifications`,
      );

      return resp;
    } catch (error) {
      Logger.error(
        `${this.comingFrom} [${methodName}] - Error getting optical interface specifications: ${JSON.stringify(error)}`,
      );
      throw error;
    }
  }

  /**
   * GET /equipment/optical-interfaces/specifications/:id
   * Get optical interface specifications by ID
   */
  @Get("/optical-interfaces/specifications/:id")
  public async getOpticalInterfacesById(@Param("id") id: string): Promise<any> {
    const methodName = "getOpticalInterfacesById";

    try {
      Logger.info(`${this.comingFrom} [${methodName}] - Fetching optical interface specifications for ID: ${id}`);

      const resp = await this.cachedEquipmentSvc.getOpticalInterfacesByIdExecuter(id);
      Logger.info(
        `${this.comingFrom} [${methodName}] - Successfully retrieved ${resp.length} optical interface specifications for ID: ${id}`,
      );

      return resp;
    } catch (error) {
      Logger.error(
        `${this.comingFrom} [${methodName}] - Error getting optical interface specifications by ID: ${JSON.stringify(error)}`,
      );
      throw error;
    }
  }

  // ==================== GENERIC ENDPOINTS ====================

  /**
   * GET /equipment/lookup
   * Generic equipment lookup by value with optional ID parameter
   * Routes to LEGACY methods for backward compatibility
   *
   * Example: /equipment/lookup?value=resourceChassisTypeSpecification
   * Example: /equipment/lookup?value=resourceCardTypeSpecification&id=100
   */
  @Get("/lookup")
  public async getEquipmentLookup(@QueryParam("value") value: string, @QueryParam("id") id?: string): Promise<any> {
    const methodName = "getEquipmentLookup";

    try {
      if (!value) {
        throw new Error("Value parameter is required");
      }

      Logger.info(
        `${this.comingFrom} [${methodName}] - Fetching equipment lookup for value: ${value}${id ? `, ID: ${id}` : ""}`,
      );

      const resp = await this.cachedEquipmentSvc.getEquipmentByValueExecuter(value, id);

      Logger.info(`${this.comingFrom} [${methodName}] - Successfully retrieved ${resp.length} equipment items`);

      return resp;
    } catch (error) {
      Logger.error(`${this.comingFrom} [${methodName}] - Error getting equipment lookup: ${JSON.stringify(error)}`);
      throw error;
    }
  }

  // ==================== CACHE MANAGEMENT ENDPOINTS ====================

  /**
   * GET /equipment/cache/invalidate
   * Invalidate all equipment cache (LEGACY cache keys)
   */
  @Get("/cache/invalidate")
  public async invalidateAllCache(): Promise<any> {
    const methodName = "invalidateAllCache";

    try {
      Logger.info(`${this.comingFrom} [${methodName}] - Invalidating all equipment cache (LEGACY)`);

      await this.cachedEquipmentSvc.invalidateAllCache();

      Logger.info(`${this.comingFrom} [${methodName}] - Successfully invalidated all equipment cache (LEGACY)`);

      return {
        message: "All equipment cache invalidated successfully (LEGACY keys)",
        timestamp: new Date().toISOString(),
      };
    } catch (error) {
      Logger.error(`${this.comingFrom} [${methodName}] - Error invalidating cache: ${JSON.stringify(error)}`);
      throw error;
    }
  }
}
