import { Service } from "typedi";
import { equipmentSvc } from "@equipment/services/equipmentSvc";
import { RedisEquipmentCache } from "@shared/cache/redisEquipmentCache";
import { Logger } from "@gmnsrv/common";
import {
  ChassisSpecificationItem,
  CardSpecificationItem,
  OpticalInterfaceSpecificationItem,
  ChassisSpecByUseType,
  ChassisTypePerUseTypeSpecificationResponse,
  ChassisSpecificationResponse,
} from "@equipment/models/iEquipment";

/**
 * api/equipment/services/cachedEquipmentSvc.ts
 * Cached Equipment Service - Implements 3-tier caching strategy
 *
 * DUAL SYSTEM:
 * - NEW Methods: Use simple cache keys (chassis:type:specs:*) and return full response
 * - LEGACY Methods: Use complex cache keys (equipment::spec:*) and return data only (deconstructed)
 *
 * Tier 1: Redis Cache (Fast lookup)
 * Tier 2: Service Layer (Business logic)
 * Tier 3: DNA API (External data source)
 */
@Service()
export class CachedEquipmentSvc {
  private readonly comingFrom = "CachedEquipmentSvc";

  constructor(
    private equipmentSvc: equipmentSvc,
    private cache: RedisEquipmentCache,
  ) {}

  // ==================== NEW CHASSIS CACHING METHODS ====================

  /**
   * NEW API 1: Get all chassis type specifications with 3-tier caching
   * Cache Key: chassis:type:specs:all
   * Controller: getAllChassisSpecifications
   * Endpoint: /api/dna/equipment/chassis/specifications
   * Returns: Full response with meta + data + _cached flag
   */
  public async getAllChassisTypeSpecs(): Promise<ChassisSpecificationResponse> {
    const methodName = "getAllChassisTypeSpecs";
    const cacheKey = "chassis:type:specs:all";

    try {
      // Tier 1: Check Redis cache
      const cachedData = await this.cache.get<ChassisSpecificationResponse>(cacheKey);
      if (cachedData) {
        Logger.info(`${this.comingFrom} [${methodName}] - Cache HIT for all chassis type specs`);
        return { ...cachedData, _cached: true };
      }

      // Tier 2 & 3: Cache MISS - Fetch from service (which calls DNA API)
      Logger.info(`${this.comingFrom} [${methodName}] - Cache MISS for all chassis type specs - fetching from DNA API`);
      const data = await this.equipmentSvc.getAllChassisTypeSpecs();

      // Store in Redis cache (fire and forget - don't block response)
      this.cache.set(cacheKey, data).catch((err) => {
        Logger.warn(`${this.comingFrom} [${methodName}] - Failed to cache data: ${err.message}`);
      });

      Logger.info(`${this.comingFrom} [${methodName}] - Data cached successfully in Redis`);

      return { ...data, _cached: false };
    } catch (error: any) {
      Logger.error(`${this.comingFrom} [${methodName}] - Error:`, error);
      throw error;
    }
  }

  /**
   * NEW API 2: Get chassis type specifications by ID with 3-tier caching
   * Cache Key: chassis:type:specs:id:{id}
   * Controller: getChassisSpecifications
   * Endpoint: /api/dna/equipment/chassis/specifications/type/:id
   * Returns: Full response with meta + data + _cached flag
   */
  public async getChassisTypeSpecsById(id: string): Promise<ChassisTypePerUseTypeSpecificationResponse> {
    const methodName = "getChassisTypeSpecsById";
    const cacheKey = `chassis:type:specs:id:${id}`;

    try {
      // Tier 1: Check Redis cache
      const cachedData = await this.cache.get<ChassisTypePerUseTypeSpecificationResponse>(cacheKey);
      if (cachedData) {
        Logger.info(`${this.comingFrom} [${methodName}] - Cache HIT for chassis type specs ID: ${id}`);
        return { ...cachedData, _cached: true };
      }

      // Tier 2 & 3: Cache MISS - Fetch from service (which calls DNA API)
      Logger.info(`${this.comingFrom} [${methodName}] - Cache MISS for ID ${id} - fetching from DNA API`);
      const data = await this.equipmentSvc.getChassisTypeSpecsById(id);

      // Store in Redis cache (fire and forget)
      this.cache.set(cacheKey, data).catch((err) => {
        Logger.warn(`${this.comingFrom} [${methodName}] - Failed to cache data for ID ${id}: ${err.message}`);
      });

      Logger.info(`${this.comingFrom} [${methodName}] - Data for ID ${id} cached successfully in Redis`);

      return { ...data, _cached: false };
    } catch (error: any) {
      Logger.error(`${this.comingFrom} [${methodName}] - Error for ID ${id}:`, error);
      throw error;
    }
  }

  /**
   * NEW API 3: Get chassis type specifications by use type with 3-tier caching
   * Cache Key: chassis:type:specs:usetype:{chassisUseType}
   * Controller: getChassisSpecificationsByUseType
   * Endpoint: /api/dna/equipment/chassis/specifications/usetype/:id
   * Returns: Full response with meta + data + _cached flag
   */
  public async getChassisTypePerUseTypeSpecs(chassisUseType: string): Promise<ChassisSpecificationResponse> {
    const methodName = "getChassisTypePerUseTypeSpecs";
    const cacheKey = `chassis:type:specs:usetype:${chassisUseType}`;

    try {
      // Tier 1: Check Redis cache
      const cachedData = await this.cache.get<ChassisSpecificationResponse>(cacheKey);
      if (cachedData) {
        Logger.info(`${this.comingFrom} [${methodName}] - Cache HIT for chassis use type: ${chassisUseType}`);
        return { ...cachedData, _cached: true };
      }

      // Tier 2 & 3: Cache MISS - Fetch from service (which calls DNA API)
      Logger.info(
        `${this.comingFrom} [${methodName}] - Cache MISS for use type ${chassisUseType} - fetching from DNA API`,
      );
      const data = await this.equipmentSvc.getChassisTypePerUseTypeSpecs(chassisUseType);

      // Store in Redis cache (fire and forget)
      this.cache.set(cacheKey, data).catch((err) => {
        Logger.warn(
          `${this.comingFrom} [${methodName}] - Failed to cache data for use type ${chassisUseType}: ${err.message}`,
        );
      });

      Logger.info(
        `${this.comingFrom} [${methodName}] - Data for use type ${chassisUseType} cached successfully in Redis`,
      );

      return { ...data, _cached: false };
    } catch (error: any) {
      Logger.error(`${this.comingFrom} [${methodName}] - Error for use type ${chassisUseType}:`, error);
      throw error;
    }
  }

  /**
   * Clear all NEW chassis-related cache entries
   * Cache Keys: chassis:type:specs:*
   */
  public async clearChassisCache(): Promise<void> {
    const methodName = "clearChassisCache";

    try {
      // Clear all NEW chassis cache patterns
      await this.cache.delete("chassis:type:specs:all");
      await this.cache.deletePattern("chassis:type:specs:id:*");
      await this.cache.deletePattern("chassis:type:specs:usetype:*");

      Logger.info(`${this.comingFrom} [${methodName}] - All NEW chassis cache cleared successfully`);
    } catch (error: any) {
      Logger.error(`${this.comingFrom} [${methodName}] - Error clearing NEW chassis cache:`, error);
      throw error;
    }
  }

  /**
   * Warm up NEW chassis cache with commonly accessed data
   * Call this during application startup if WARMUP_EQUIPMENT_CACHE=true
   */
  public async warmupCache(): Promise<void> {
    const methodName = "warmupCache";

    try {
      Logger.info(`${this.comingFrom} [${methodName}] - Starting NEW chassis cache warmup...`);

      // Fetch all chassis specs to populate cache
      await this.getAllChassisTypeSpecs();

      Logger.info(`${this.comingFrom} [${methodName}] - NEW chassis cache warmup completed`);
    } catch (error: any) {
      Logger.warn(
        `${this.comingFrom} [${methodName}] - NEW chassis cache warmup failed (non-critical): ${error.message}`,
      );
    }
  }

  // ==================== LEGACY CHASSIS CACHING METHODS ====================

  /**
   * LEGACY: Get All Chassis Specifications with caching
   * Returns: Data only (deconstructed - no meta, no _cached flag)
   * @param forceRefresh Optional flag to bypass cache
   */
  async getAllChassisSpecificationsLegacyExecuter(forceRefresh: boolean = false): Promise<ChassisSpecificationItem[]> {
    const methodName = "getAllChassisSpecificationsLegacyExecuter";
    const type = "resourceChassisTypeSpecification";

    try {
      // Check cache first (unless force refresh)
      if (!forceRefresh) {
        const freshness = await this.cache.checkEquipmentDataFreshness(type);
        if (freshness.isFresh) {
          const cached = await this.cache.getCachedChassisSpecification();
          if (cached) {
            Logger.info(
              `${methodName} - Returning cached chassis specifications (${cached.data.length} items) [LEGACY]`,
            );
            return cached.data; // Return data only
          }
        }
      }

      // Fetch from DNA
      Logger.info(`${methodName} - Fetching fresh chassis specifications from DNA [LEGACY]`);
      const data = await this.equipmentSvc.getAllChassisSpecificationsLegacyExecuter();

      // Cache the results
      await this.cache.cacheChassisSpecificationData(data);
      Logger.info(`${methodName} - Cached ${data.length} chassis specifications [LEGACY]`);

      return data; // Return data only
    } catch (error: any) {
      Logger.error(`${methodName} - Error: ${JSON.stringify(error)} [LEGACY]`);
      throw error;
    }
  }

  /**
   * LEGACY: Get Chassis Specs by chassisTypeId with caching
   * Returns: Data only (deconstructed - no meta, no _cached flag)
   * @param id chassisType ID
   * @param forceRefresh Optional flag to bypass cache
   */
  async getChassisSpecificationsLegacyExecuter(
    id: string,
    forceRefresh: boolean = false,
  ): Promise<ChassisSpecificationItem[]> {
    const methodName = "getChassisSpecificationsLegacyExecuter";
    const type = "resourceChassisTypeSpecification";

    try {
      if (!forceRefresh) {
        const freshness = await this.cache.checkEquipmentDataFreshness(type, id);
        if (freshness.isFresh) {
          const cached = await this.cache.getCachedChassisSpecification(id);
          if (cached) {
            Logger.info(
              `${methodName} - Returning cached chassis spec for ID: ${id} (${cached.data.length} items) [LEGACY]`,
            );
            return cached.data; // Return data only
          }
        }
      }

      Logger.info(`${methodName} - Fetching fresh chassis spec from DNA for ID: ${id} [LEGACY]`);
      const data = await this.equipmentSvc.getChassisSpecificationsLegacyExecuter(id);

      await this.cache.cacheChassisSpecificationData(data, id);
      Logger.info(`${methodName} - Cached ${data.length} chassis spec for ID: ${id} [LEGACY]`);

      return data; // Return data only
    } catch (error: any) {
      Logger.error(`${methodName} - Error: ${JSON.stringify(error)} [LEGACY]`);
      throw error;
    }
  }

  /**
   * LEGACY: Get Chassis Specifications by chassisUseTypeID with caching
   * Returns: Data only (deconstructed - no meta, no _cached flag)
   * @param id chassisUseTypeID
   * @param forceRefresh Optional flag to bypass cache
   */
  async getChassisSpecificationsByUseTypeLegacyExecuter(
    id: string,
    forceRefresh: boolean = false,
  ): Promise<ChassisSpecByUseType[]> {
    const methodName = "getChassisSpecificationsByUseTypeLegacyExecuter";
    const type = "resourceChassisTypePerUseTypeSpecification";

    try {
      if (!forceRefresh) {
        const freshness = await this.cache.checkEquipmentDataFreshness(type, id);
        if (freshness.isFresh) {
          const cached = await this.cache.getCachedChassisSpecificationData(id);
          if (cached) {
            Logger.info(
              `${methodName} - Returning cached chassis specifications for chassisUseTypeID: ${id} (${cached.data.length} items) [LEGACY]`,
            );
            return cached.data; // Return data only
          }
        }
      }

      Logger.info(`${methodName} - Fetching fresh chassis specifications from DNA for chassisUseType: ${id} [LEGACY]`);
      const data = await this.equipmentSvc.getChassisSpecificationsByUseTypeLegacyExecuter(id);

      await this.cache.cacheChassisSpecByUseType(data, id);
      Logger.info(`${methodName} - Cached ${data.length} chassis specifications for ID: ${id} [LEGACY]`);

      return data; // Return data only
    } catch (error: any) {
      Logger.error(`${methodName} - Error: ${JSON.stringify(error)} [LEGACY]`);
      throw error;
    }
  }

  // ==================== CARD CACHING METHODS ====================

  /**
   * Get All Card Specifications with caching
   * @param forceRefresh Optional flag to bypass cache
   * @returns Array of card specification items (data only)
   */
  async getAllCardSpecificationsExecuter(forceRefresh: boolean = false): Promise<CardSpecificationItem[]> {
    const methodName = "getAllCardSpecificationsExecuter";
    const type = "resourceCardTypeSpecification";

    try {
      if (!forceRefresh) {
        const freshness = await this.cache.checkEquipmentDataFreshness(type);
        if (freshness.isFresh) {
          const cached = await this.cache.getCachedCardSpecificationData();
          if (cached) {
            Logger.info(`${methodName} - Returning cached card specifications (${cached.data.length} items)`);
            return cached.data;
          }
        }
      }

      Logger.info(`${methodName} - Fetching fresh card specifications from DNA`);
      const data = await this.equipmentSvc.getAllCardSpecificationsExecuter();

      await this.cache.cacheCardSpecificationData(data);
      Logger.info(`${methodName} - Cached ${data.length} card specifications`);

      return data;
    } catch (error: any) {
      Logger.error(`${methodName} - Error: ${JSON.stringify(error)}`);
      throw error;
    }
  }

  /**
   * Get Card Specifications by ID with caching
   * @param id Card specification ID
   * @param forceRefresh Optional flag to bypass cache
   * @returns Array of card specification items (data only)
   */
  async getCardSpecificationsByIdExecuter(id: string, forceRefresh: boolean = false): Promise<CardSpecificationItem[]> {
    const methodName = "getCardSpecificationsByIdExecuter";
    const type = "resourceCardTypeSpecification";

    try {
      if (!forceRefresh) {
        const freshness = await this.cache.checkEquipmentDataFreshness(type, id);
        if (freshness.isFresh) {
          const cached = await this.cache.getCachedCardSpecificationData(id);
          if (cached) {
            Logger.info(
              `${methodName} - Returning cached card specifications for ID: ${id} (${cached.data.length} items)`,
            );
            return cached.data;
          }
        }
      }

      Logger.info(`${methodName} - Fetching fresh card specifications from DNA for ID: ${id}`);
      const data = await this.equipmentSvc.getCardSpecificationsByIdExecuter(id);

      await this.cache.cacheCardSpecificationData(data, id);
      Logger.info(`${methodName} - Cached ${data.length} card specifications for ID: ${id}`);

      return data;
    } catch (error: any) {
      Logger.error(`${methodName} - Error: ${JSON.stringify(error)}`);
      throw error;
    }
  }

  // ==================== OPTICAL INTERFACE CACHING METHODS ====================

  /**
   * Get All Optical Interface Specifications with caching
   * @param forceRefresh Optional flag to bypass cache
   * @returns Array of optical interface specification items (data only)
   */
  async getAllOpticalInterfacesExecuter(forceRefresh: boolean = false): Promise<OpticalInterfaceSpecificationItem[]> {
    const methodName = "getAllOpticalInterfacesExecuter";
    const type = "resourceOpticalInterfaceSpecification";

    try {
      if (!forceRefresh) {
        const freshness = await this.cache.checkEquipmentDataFreshness(type);
        if (freshness.isFresh) {
          const cached = await this.cache.getCachedOpticalInterfaceSpecificationData();
          if (cached) {
            Logger.info(
              `${methodName} - Returning cached optical interface specifications (${cached.data.length} items)`,
            );
            return cached.data;
          }
        }
      }

      Logger.info(`${methodName} - Fetching fresh optical interface specifications from DNA`);
      const data = await this.equipmentSvc.getAllOpticalInterfacesExecuter();

      await this.cache.cacheOpticalInterfaceSpecificationData(data);
      Logger.info(`${methodName} - Cached ${data.length} optical interface specifications`);

      return data;
    } catch (error: any) {
      Logger.error(`${methodName} - Error: ${JSON.stringify(error)}`);
      throw error;
    }
  }

  /**
   * Get Optical Interface Specifications by ID with caching
   * @param id Optical interface specification ID
   * @param forceRefresh Optional flag to bypass cache
   * @returns Array of optical interface specification items (data only)
   */
  async getOpticalInterfacesByIdExecuter(
    id: string,
    forceRefresh: boolean = false,
  ): Promise<OpticalInterfaceSpecificationItem[]> {
    const methodName = "getOpticalInterfacesByIdExecuter";
    const type = "resourceOpticalInterfaceSpecification";

    try {
      if (!forceRefresh) {
        const freshness = await this.cache.checkEquipmentDataFreshness(type, id);
        if (freshness.isFresh) {
          const cached = await this.cache.getCachedOpticalInterfaceSpecificationData(id);
          if (cached) {
            Logger.info(
              `${methodName} - Returning cached optical interface specifications for ID: ${id} (${cached.data.length} items)`,
            );
            return cached.data;
          }
        }
      }

      Logger.info(`${methodName} - Fetching fresh optical interface specifications from DNA for ID: ${id}`);
      const data = await this.equipmentSvc.getOpticalInterfacesByIdExecuter(id);

      await this.cache.cacheOpticalInterfaceSpecificationData(data, id);
      Logger.info(`${methodName} - Cached ${data.length} optical interface specifications for ID: ${id}`);

      return data;
    } catch (error: any) {
      Logger.error(`${methodName} - Error: ${JSON.stringify(error)}`);
      throw error;
    }
  }

  // ==================== GENERIC CACHING METHODS ====================

  /**
   * Generic cached equipment lookup by value and optional ID
   * Routes to LEGACY methods for backward compatibility
   * @param value Resource specification value
   * @param id Optional ID parameter
   * @param forceRefresh Optional flag to bypass cache
   * @returns Array of equipment items (data only)
   */
  async getEquipmentByValueExecuter(value: string, id?: string, forceRefresh: boolean = false): Promise<any[]> {
    const methodName = "getEquipmentByValueExecuter";

    try {
      // For chassis specifications - Route to LEGACY methods
      if (value === "resourceChassisTypeSpecification") {
        return id
          ? await this.getChassisSpecificationsLegacyExecuter(id, forceRefresh)
          : await this.getAllChassisSpecificationsLegacyExecuter(forceRefresh);
      }

      // For chassis by use type - Route to LEGACY methods
      if (value === "resourceChassisTypePerUseTypeSpecification") {
        if (!id) {
          Logger.warn(`${methodName} - chassisUseType ID required for resourceChassisTypePerUseTypeSpecification`);
          throw new Error("ID parameter required for resourceChassisTypePerUseTypeSpecification");
        }
        return await this.getChassisSpecificationsByUseTypeLegacyExecuter(id, forceRefresh);
      }

      // For card specifications
      if (value === "resourceCardTypeSpecification") {
        return id
          ? await this.getCardSpecificationsByIdExecuter(id, forceRefresh)
          : await this.getAllCardSpecificationsExecuter(forceRefresh);
      }

      // For optical interface specifications
      if (value === "resourceOpticalInterfaceSpecification") {
        return id
          ? await this.getOpticalInterfacesByIdExecuter(id, forceRefresh)
          : await this.getAllOpticalInterfacesExecuter(forceRefresh);
      }

      // Fallback to non-cached service for unknown types
      Logger.warn(`${methodName} - Unknown equipment value type: ${value}, using non-cached service`);
      return await this.equipmentSvc.getEquipmentByValueExecuter(value, id);
    } catch (error: any) {
      Logger.error(`${methodName} - Error: ${JSON.stringify(error)}`);
      throw error;
    }
  }

  // ==================== CACHE MANAGEMENT METHODS ====================

  /**
   * Invalidate all LEGACY equipment cache
   * Cache Keys: equipment::spec:*
   */
  async invalidateAllCache(): Promise<void> {
    const methodName = "invalidateAllCache";

    try {
      await this.cache.invalidateAllEquipmentCache();
      Logger.info(`${methodName} - Invalidated all LEGACY equipment cache entries`);
    } catch (error: any) {
      Logger.error(`${methodName} - Error invalidating LEGACY cache: ${JSON.stringify(error)}`);
    }
  }

  /**
   * Invalidate specific LEGACY equipment cache
   * @param type Equipment specification type
   * @param id Optional ID parameter
   */
  async invalidateSpecificCache(type: string, id?: string): Promise<void> {
    const methodName = "invalidateSpecificCache";

    try {
      await this.cache.invalidateSpecificEquipmentCache(type, id);
      Logger.info(`${methodName} - Invalidated LEGACY cache for type: ${type}${id ? `, ID: ${id}` : ""}`);
    } catch (error: any) {
      Logger.error(`${methodName} - Error invalidating specific LEGACY cache: ${JSON.stringify(error)}`);
    }
  }

  /**
   * LEGACY: Warm up equipment cache on startup
   * Preload commonly used equipment types
   */
  async legacyWarmupCache(): Promise<void> {
    const methodName = "legacyWarmupCache";

    const criticalTypes = [
      "resourceChassisTypeSpecification",
      "resourceChassisTypePerUseTypeSpecification",
      "resourceCardTypeSpecification",
      "resourceOpticalInterfaceSpecification",
    ];

    Logger.info(`${methodName} - Starting LEGACY cache warmup for ${criticalTypes.length} equipment types`);

    for (const type of criticalTypes) {
      try {
        await this.getEquipmentByValueExecuter(type, undefined, true);
        Logger.info(`${methodName} - Warmed up LEGACY cache for type: ${type}`);
      } catch (error) {
        Logger.warn(`${methodName} - Failed to warm up LEGACY cache for type ${type}: ${this.getErrorMessage(error)}`);
      }
    }

    Logger.info(`${methodName} - LEGACY cache warmup completed`);
  }

  // ==================== HELPER METHODS ====================

  /**
   * Helper method to safely extract error message
   * @private
   */
  private getErrorMessage(error: unknown): string {
    if (error instanceof Error) {
      return error.message;
    }
    if (typeof error === "string") {
      return error;
    }
    return "Unknown error occurred";
  }
}
