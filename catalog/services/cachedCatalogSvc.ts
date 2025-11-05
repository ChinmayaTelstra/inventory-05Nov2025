// api/catalog/services/cachedCatalogSvc.ts
// Cached service layer for Catalog APIs with Redis integration

import { Service } from "typedi";
import { catalogSvc } from "@catalog/services/catalogSvc";
import { RedisCatalogCache } from "@shared/cache/redisCatalogCache";
import {
  CatalogReferenceItem,
  SiteTypeResourceItem,
  StateResourceItem,
  RegionSubnetSpecs,
} from "@catalog/models/iCatalog";
import { Logger } from "@gmnsrv/common";

@Service()
export class CachedCatalogSvc {
  constructor(
    private catalogSvc: catalogSvc,
    private catalogCache: RedisCatalogCache,
  ) {}

  // ==================== SITE RELATED CACHING METHODS ====================

  /**
   * Get Node Status with caching
   * @param forceRefresh Optional flag to bypass cache
   * @returns Array of node status reference items
   */
  async getNodeStatusExecuter(forceRefresh: boolean = false): Promise<CatalogReferenceItem[]> {
    const comingFrom = "CachedCatalogSvc [getNodeStatusExecuter]";
    const type = "NODE_STATUS";

    try {
      // Check cache first (unless force refresh)
      if (!forceRefresh) {
        const freshness = await this.catalogCache.checkCatalogDataFreshness(type);
        if (freshness.isFresh) {
          const cached = await this.catalogCache.getCachedCatalogReferenceData(type);
          if (cached) {
            Logger.info(`${comingFrom} - Returning cached node status data (${cached.data.length} items)`);
            return cached.data;
          }
        }
      }

      // Fetch from DNA API
      Logger.info(`${comingFrom} - Fetching fresh node status data from DNA API`);
      const data = await this.catalogSvc.getNodeStatusExecuter();

      // Cache the results
      await this.catalogCache.cacheCatalogReferenceData(type, data);
      Logger.info(`${comingFrom} - Cached ${data.length} node status items`);

      return data;
    } catch (error: any) {
      Logger.error(`${comingFrom} - Error: ${JSON.stringify(error)}`);
      throw error;
    }
  }

  /**
   * Get Site Architecture with caching
   * @param forceRefresh Optional flag to bypass cache
   * @returns Array of site architecture reference items
   */
  async getSiteArchitectureExecuter(forceRefresh: boolean = false): Promise<CatalogReferenceItem[]> {
    const comingFrom = "CachedCatalogSvc [getSiteArchitectureExecuter]";
    const type = "GMN_ARCHTYPE";

    try {
      if (!forceRefresh) {
        const freshness = await this.catalogCache.checkCatalogDataFreshness(type);
        if (freshness.isFresh) {
          const cached = await this.catalogCache.getCachedCatalogReferenceData(type);
          if (cached) {
            Logger.info(`${comingFrom} - Returning cached site architecture data (${cached.data.length} items)`);
            return cached.data;
          }
        }
      }

      Logger.info(`${comingFrom} - Fetching fresh site architecture data from DNA API`);
      const data = await this.catalogSvc.getSiteArchitectureExecuter();

      await this.catalogCache.cacheCatalogReferenceData(type, data);
      Logger.info(`${comingFrom} - Cached ${data.length} site architecture items`);

      return data;
    } catch (error: any) {
      Logger.error(`${comingFrom} - Error: ${JSON.stringify(error)}`);
      throw error;
    }
  }

  /**
   * Get Street Suffix with caching
   * @param forceRefresh Optional flag to bypass cache
   * @returns Array of street suffix reference items
   */
  async getStreetSuffixExecuter(forceRefresh: boolean = false): Promise<CatalogReferenceItem[]> {
    const comingFrom = "CachedCatalogSvc [getStreetSuffixExecuter]";
    const type = "STREET_SUFFIX";

    try {
      if (!forceRefresh) {
        const freshness = await this.catalogCache.checkCatalogDataFreshness(type);
        if (freshness.isFresh) {
          const cached = await this.catalogCache.getCachedCatalogReferenceData(type);
          if (cached) {
            Logger.info(`${comingFrom} - Returning cached street suffix data (${cached.data.length} items)`);
            return cached.data;
          }
        }
      }

      Logger.info(`${comingFrom} - Fetching fresh street suffix data from DNA API`);
      const data = await this.catalogSvc.getStreetSuffixExecuter();

      await this.catalogCache.cacheCatalogReferenceData(type, data);
      Logger.info(`${comingFrom} - Cached ${data.length} street suffix items`);

      return data;
    } catch (error: any) {
      Logger.error(`${comingFrom} - Error: ${JSON.stringify(error)}`);
      throw error;
    }
  }

  /**
   * Get All States with caching
   * @param forceRefresh Optional flag to bypass cache
   * @returns Array of state resource items
   */
  async getAllStatesExecuter(forceRefresh: boolean = false): Promise<StateResourceItem[]> {
    const comingFrom = "CachedCatalogSvc [getAllStatesExecuter]";
    const resourceType = "resourceStateSpecification";

    try {
      if (!forceRefresh) {
        const cached = await this.catalogCache.getCachedCatalogResourceData(resourceType);
        if (cached) {
          // Check if data is fresh (7 days for states data)
          const freshness = await this.catalogCache.checkResourceDataFreshness(resourceType);
          if (freshness.isFresh) {
            Logger.info(`${comingFrom} - Returning cached states data (${cached.data.length} items)`);
            return cached.data;
          }
        }
      }

      Logger.info(`${comingFrom} - Fetching fresh states data from DNA API`);
      const data = await this.catalogSvc.getAllStatesExecuter();

      await this.catalogCache.cacheCatalogResourceData(resourceType, data);
      Logger.info(`${comingFrom} - Cached ${data.length} state items`);

      return data;
    } catch (error: any) {
      Logger.error(`${comingFrom} - Error: ${JSON.stringify(error)}`);
      throw error;
    }
  }

  /**
   * Get All Site Types with caching
   * @param forceRefresh Optional flag to bypass cache
   * @returns Array of site type resource items
   */
  async getAllSiteTypesExecuter(forceRefresh: boolean = false): Promise<SiteTypeResourceItem[]> {
    const comingFrom = "CachedCatalogSvc [getAllSiteTypesExecuter]";
    const resourceType = "resourceSiteTypeSpecification";

    try {
      if (!forceRefresh) {
        const cached = await this.catalogCache.getCachedCatalogResourceData(resourceType);
        if (cached) {
          const freshness = await this.catalogCache.checkResourceDataFreshness(resourceType);
          if (freshness.isFresh) {
            Logger.info(`${comingFrom} - Returning cached site types data (${cached.data.length} items)`);
            return cached.data;
          }
        }
      }

      Logger.info(`${comingFrom} - Fetching fresh site types data from DNA API`);
      const data = await this.catalogSvc.getAllSiteTypesExecuter();

      await this.catalogCache.cacheCatalogResourceData(resourceType, data);
      Logger.info(`${comingFrom} - Cached ${data.length} site type items`);

      return data;
    } catch (error: any) {
      Logger.error(`${comingFrom} - Error: ${JSON.stringify(error)}`);
      throw error;
    }
  }

  /**
   * Get All Region Subnet Specification with caching
   * @param state Optional state parameter for filtering
   * @param forceRefresh Optional flag to bypass cache
   * @returns Array of Region Subnet Specifications
   */
  async getAllRegionSubnetSpecs(
    state?: string, // optional
    forceRefresh: boolean = false,
  ): Promise<RegionSubnetSpecs[]> {
    const comingFrom = "CachedCatalogSvc [getAllRegionSubnetSpecs]";
    const resourceType = "resourceRegionSubnetSpecification";

    try {
      // Create cache key that includes state for proper caching
      const cacheKey = state ? `${resourceType}_${state}` : resourceType;

      if (!forceRefresh) {
        const cached = await this.catalogCache.getCachedCatalogResourceData(cacheKey, state);
        if (cached) {
          const freshness = await this.catalogCache.checkResourceDataFreshness(cacheKey, state);
          if (freshness.isFresh) {
            Logger.info(
              `${comingFrom} - Returning cached Region Subnet Specifications (${cached.data.length} items)${state ? ` for state: ${state}` : ""}`,
            );
            return cached.data;
          }
        }
      }

      Logger.info(
        `${comingFrom} - Fetching fresh Region Subnet Specifications from DNA API${state ? ` for state: ${state}` : ""}`,
      );

      // Pass the state parameter to the service
      const data = await this.catalogSvc.getAllRegionSubnetSpecsExecuter(state);

      // Cache with proper key including state
      await this.catalogCache.cacheCatalogResourceData(cacheKey, data, state);
      Logger.info(
        `${comingFrom} - Cached ${data.length} Region Subnet Specifications${state ? ` for state: ${state}` : ""}`,
      );

      return data;
    } catch (error: any) {
      Logger.error(`${comingFrom} - Error: ${JSON.stringify(error)}`);
      throw error;
    }
  }

  // ==================== EQUIPMENT/CARD RELATED CACHING METHODS ====================

  /**
   * Get Country Codes with caching
   * @param forceRefresh Optional flag to bypass cache
   * @returns Array of country code reference items
   */
  async getCountryCodesExecuter(forceRefresh: boolean = false): Promise<CatalogReferenceItem[]> {
    const comingFrom = "CachedCatalogSvc [getCountryCodesExecuter]";
    const type = "GMN_COUNTRY";

    try {
      if (!forceRefresh) {
        const freshness = await this.catalogCache.checkCatalogDataFreshness(type);
        if (freshness.isFresh) {
          const cached = await this.catalogCache.getCachedCatalogReferenceData(type);
          if (cached) {
            Logger.info(`${comingFrom} - Returning cached country codes data (${cached.data.length} items)`);
            return cached.data;
          }
        }
      }

      Logger.info(`${comingFrom} - Fetching fresh country codes data from DNA API`);
      const data = await this.catalogSvc.getCountryCodesExecuter();

      await this.catalogCache.cacheCatalogReferenceData(type, data);
      Logger.info(`${comingFrom} - Cached ${data.length} country codes`);

      return data;
    } catch (error: any) {
      Logger.error(`${comingFrom} - Error: ${JSON.stringify(error)}`);
      throw error;
    }
  }

  /**
   * Get Pinout Design with caching
   * @param forceRefresh Optional flag to bypass cache
   * @returns Array of pinout design reference items
   */
  async getPinoutDesignExecuter(forceRefresh: boolean = false): Promise<CatalogReferenceItem[]> {
    const comingFrom = "CachedCatalogSvc [getPinoutDesignExecuter]";
    const type = "GMN_CRD_PINOUT";

    try {
      if (!forceRefresh) {
        const freshness = await this.catalogCache.checkCatalogDataFreshness(type);
        if (freshness.isFresh) {
          const cached = await this.catalogCache.getCachedCatalogReferenceData(type);
          if (cached) {
            Logger.info(`${comingFrom} - Returning cached pinout design data (${cached.data.length} items)`);
            return cached.data;
          }
        }
      }

      Logger.info(`${comingFrom} - Fetching fresh pinout design data from DNA API`);
      const data = await this.catalogSvc.getPinoutDesignExecuter();

      await this.catalogCache.cacheCatalogReferenceData(type, data);
      Logger.info(`${comingFrom} - Cached ${data.length} pinout design options`);

      return data;
    } catch (error: any) {
      Logger.error(`${comingFrom} - Error: ${JSON.stringify(error)}`);
      throw error;
    }
  }

  /**
   * Get Card Default App with caching
   * @param forceRefresh Optional flag to bypass cache
   * @returns Array of card default app reference items
   */
  async getCardDefaultAppExecuter(forceRefresh: boolean = false): Promise<CatalogReferenceItem[]> {
    const comingFrom = "CachedCatalogSvc [getCardDefaultAppExecuter]";
    const type = "GMN_CRD_PRD_GRP";

    try {
      if (!forceRefresh) {
        const freshness = await this.catalogCache.checkCatalogDataFreshness(type);
        if (freshness.isFresh) {
          const cached = await this.catalogCache.getCachedCatalogReferenceData(type);
          if (cached) {
            Logger.info(`${comingFrom} - Returning cached card default app data (${cached.data.length} items)`);
            return cached.data;
          }
        }
      }

      Logger.info(`${comingFrom} - Fetching fresh card default app data from DNA API`);
      const data = await this.catalogSvc.getCardDefaultAppExecuter();

      await this.catalogCache.cacheCatalogReferenceData(type, data);
      Logger.info(`${comingFrom} - Cached ${data.length} card default app options`);

      return data;
    } catch (error: any) {
      Logger.error(`${comingFrom} - Error: ${JSON.stringify(error)}`);
      throw error;
    }
  }

  /**
   * Get Card Status with caching
   * @param forceRefresh Optional flag to bypass cache
   * @returns Array of card status reference items
   */
  async getCardStatusExecuter(forceRefresh: boolean = false): Promise<CatalogReferenceItem[]> {
    const comingFrom = "CachedCatalogSvc [getCardStatusExecuter]";
    const type = "CARD_STATUS";

    try {
      if (!forceRefresh) {
        const freshness = await this.catalogCache.checkCatalogDataFreshness(type);
        if (freshness.isFresh) {
          const cached = await this.catalogCache.getCachedCatalogReferenceData(type);
          if (cached) {
            Logger.info(`${comingFrom} - Returning cached card status data (${cached.data.length} items)`);
            return cached.data;
          }
        }
      }

      Logger.info(`${comingFrom} - Fetching fresh card status data from DNA API`);
      const data = await this.catalogSvc.getCardStatusExecuter();

      await this.catalogCache.cacheCatalogReferenceData(type, data);
      Logger.info(`${comingFrom} - Cached ${data.length} card status options`);

      return data;
    } catch (error: any) {
      Logger.error(`${comingFrom} - Error: ${JSON.stringify(error)}`);
      throw error;
    }
  }

  /**
   * Get Service Type with caching
   * @param value Optional value parameter (e.g., 'H' for Hitless)
   * @param forceRefresh Optional flag to bypass cache
   * @returns Array of service type reference items
   */
  async getServiceTypeExecuter(value?: string, forceRefresh: boolean = false): Promise<CatalogReferenceItem[]> {
    const comingFrom = "CachedCatalogSvc [getServiceTypeExecuter]";
    const type = "GMN_HITLESS";

    try {
      if (!forceRefresh) {
        const freshness = await this.catalogCache.checkCatalogDataFreshness(type, value);
        if (freshness.isFresh) {
          const cached = await this.catalogCache.getCachedCatalogReferenceData(type, value);
          if (cached) {
            Logger.info(`${comingFrom} - Returning cached service type data (${cached.data.length} items)`);
            return cached.data;
          }
        }
      }

      Logger.info(
        `${comingFrom} - Fetching fresh service type data from DNA API${value ? ` with value: ${value}` : ""}`,
      );
      const data = await this.catalogSvc.getServiceTypeExecuter(value);

      await this.catalogCache.cacheCatalogReferenceData(type, data, value);
      Logger.info(`${comingFrom} - Cached ${data.length} service type options`);

      return data;
    } catch (error: any) {
      Logger.error(`${comingFrom} - Error: ${JSON.stringify(error)}`);
      throw error;
    }
  }

  // ==================== PORT RELATED CACHING METHODS ====================

  /**
   * Get Port Default App with caching
   * @param forceRefresh Optional flag to bypass cache
   * @returns Array of port default app reference items
   */
  async getPortDefaultAppExecuter(forceRefresh: boolean = false): Promise<CatalogReferenceItem[]> {
    const comingFrom = "CachedCatalogSvc [getPortDefaultAppExecuter]";
    const type = "GMN_PROD_GROUP";

    try {
      if (!forceRefresh) {
        const freshness = await this.catalogCache.checkCatalogDataFreshness(type);
        if (freshness.isFresh) {
          const cached = await this.catalogCache.getCachedCatalogReferenceData(type);
          if (cached) {
            Logger.info(`${comingFrom} - Returning cached port default app data (${cached.data.length} items)`);
            return cached.data;
          }
        }
      }

      Logger.info(`${comingFrom} - Fetching fresh port default app data from DNA API`);
      const data = await this.catalogSvc.getPortDefaultAppExecuter();

      await this.catalogCache.cacheCatalogReferenceData(type, data);
      Logger.info(`${comingFrom} - Cached ${data.length} port default app options`);

      return data;
    } catch (error: any) {
      Logger.error(`${comingFrom} - Error: ${JSON.stringify(error)}`);
      throw error;
    }
  }

  /**
   * Get Port Status with caching
   * @param forceRefresh Optional flag to bypass cache
   * @returns Array of port status reference items
   */
  async getPortStatusExecuter(forceRefresh: boolean = false): Promise<CatalogReferenceItem[]> {
    const comingFrom = "CachedCatalogSvc [getPortStatusExecuter]";
    const type = "PORT_STATUS";

    try {
      if (!forceRefresh) {
        const freshness = await this.catalogCache.checkCatalogDataFreshness(type);
        if (freshness.isFresh) {
          const cached = await this.catalogCache.getCachedCatalogReferenceData(type);
          if (cached) {
            Logger.info(`${comingFrom} - Returning cached port status data (${cached.data.length} items)`);
            return cached.data;
          }
        }
      }

      Logger.info(`${comingFrom} - Fetching fresh port status data from DNA API`);
      const data = await this.catalogSvc.getPortStatusExecuter();

      await this.catalogCache.cacheCatalogReferenceData(type, data);
      Logger.info(`${comingFrom} - Cached ${data.length} port status options`);

      return data;
    } catch (error: any) {
      Logger.error(`${comingFrom} - Error: ${JSON.stringify(error)}`);
      throw error;
    }
  }

  /**
   * Get Service Use with caching
   * @param forceRefresh Optional flag to bypass cache
   * @returns Array of service use reference items
   */
  async getServiceUseExecuter(forceRefresh: boolean = false): Promise<CatalogReferenceItem[]> {
    const comingFrom = "CachedCatalogSvc [getServiceUseExecuter]";
    const type = "GMN_PERM_ITIN";

    try {
      if (!forceRefresh) {
        const freshness = await this.catalogCache.checkCatalogDataFreshness(type);
        if (freshness.isFresh) {
          const cached = await this.catalogCache.getCachedCatalogReferenceData(type);
          if (cached) {
            Logger.info(`${comingFrom} - Returning cached service use data (${cached.data.length} items)`);
            return cached.data;
          }
        }
      }

      Logger.info(`${comingFrom} - Fetching fresh service use data from DNA API`);
      const data = await this.catalogSvc.getServiceUseExecuter();

      await this.catalogCache.cacheCatalogReferenceData(type, data);
      Logger.info(`${comingFrom} - Cached ${data.length} service use options`);

      return data;
    } catch (error: any) {
      Logger.error(`${comingFrom} - Error: ${JSON.stringify(error)}`);
      throw error;
    }
  }

  /**
   * Get Port Virtual Interface with caching
   * @param forceRefresh Optional flag to bypass cache
   * @returns Array of interface type reference items
   */
  async getPortVirtualInterfaceExecuter(forceRefresh: boolean = false): Promise<CatalogReferenceItem[]> {
    const comingFrom = "CachedCatalogSvc [getPortVirtualInterfaceExecuter]";
    const type = "GMN_INTERF_TYPE";

    try {
      if (!forceRefresh) {
        const freshness = await this.catalogCache.checkCatalogDataFreshness(type);
        if (freshness.isFresh) {
          const cached = await this.catalogCache.getCachedCatalogReferenceData(type);
          if (cached) {
            Logger.info(`${comingFrom} - Returning cached interface type data (${cached.data.length} items)`);
            return cached.data;
          }
        }
      }

      Logger.info(`${comingFrom} - Fetching fresh interface type data from DNA API`);
      const data = await this.catalogSvc.getPortVirtualInterfaceExecuter();

      await this.catalogCache.cacheCatalogReferenceData(type, data);
      Logger.info(`${comingFrom} - Cached ${data.length} interface type options`);

      return data;
    } catch (error: any) {
      Logger.error(`${comingFrom} - Error: ${JSON.stringify(error)}`);
      throw error;
    }
  }

  /**
   * Get Flow Path with caching
   * @param forceRefresh Optional flag to bypass cache
   * @returns Array of flow path reference items
   */
  async getFlowPathExecuter(forceRefresh: boolean = false): Promise<CatalogReferenceItem[]> {
    const comingFrom = "CachedCatalogSvc [getFlowPathExecuter]";
    const type = "GMN_PATH";

    try {
      if (!forceRefresh) {
        const freshness = await this.catalogCache.checkCatalogDataFreshness(type);
        if (freshness.isFresh) {
          const cached = await this.catalogCache.getCachedCatalogReferenceData(type);
          if (cached) {
            Logger.info(`${comingFrom} - Returning cached flow path data (${cached.data.length} items)`);
            return cached.data;
          }
        }
      }

      Logger.info(`${comingFrom} - Fetching fresh flow path data from DNA API`);
      const data = await this.catalogSvc.getFlowPathExecuter();

      await this.catalogCache.cacheCatalogReferenceData(type, data);
      Logger.info(`${comingFrom} - Cached ${data.length} flow path options`);

      return data;
    } catch (error: any) {
      Logger.error(`${comingFrom} - Error: ${JSON.stringify(error)}`);
      throw error;
    }
  }

  // ==================== CHASSIS RELATED CACHING METHODS ====================

  /**
   * Get Chassis Status with caching
   * @param forceRefresh Optional flag to bypass cache
   * @returns Array of chassis status reference items
   */
  async getChassisStatusExecuter(forceRefresh: boolean = false): Promise<CatalogReferenceItem[]> {
    const comingFrom = "CachedCatalogSvc [getChassisStatusExecuter]";
    const type = "CHASSIS_STATUS";

    try {
      if (!forceRefresh) {
        const freshness = await this.catalogCache.checkCatalogDataFreshness(type);
        if (freshness.isFresh) {
          const cached = await this.catalogCache.getCachedCatalogReferenceData(type);
          if (cached) {
            Logger.info(`${comingFrom} - Returning cached chassis status data (${cached.data.length} items)`);
            return cached.data;
          }
        }
      }

      Logger.info(`${comingFrom} - Fetching fresh chassis status data from DNA API`);
      const data = await this.catalogSvc.getChassisStatusExecuter();

      await this.catalogCache.cacheCatalogReferenceData(type, data);
      Logger.info(`${comingFrom} - Cached ${data.length} chassis status options`);

      return data;
    } catch (error: any) {
      Logger.error(`${comingFrom} - Error: ${JSON.stringify(error)}`);
      throw error;
    }
  }

  /**
   * Get Chassis Use Type with caching
   * @param forceRefresh Optional flag to bypass cache
   * @returns Array of chassis use type reference items
   */
  async getChassisUseTypeExecuter(forceRefresh: boolean = false): Promise<CatalogReferenceItem[]> {
    const comingFrom = "CachedCatalogSvc [getChassisUseTypeExecuter]";
    const type = "GMN_IPPI_USE";

    try {
      if (!forceRefresh) {
        const freshness = await this.catalogCache.checkCatalogDataFreshness(type);
        if (freshness.isFresh) {
          const cached = await this.catalogCache.getCachedCatalogReferenceData(type);
          if (cached) {
            Logger.info(`${comingFrom} - Returning cached chassis use type data (${cached.data.length} items)`);
            return cached.data;
          }
        }
      }

      Logger.info(`${comingFrom} - Fetching fresh chassis use type data from DNA API`);
      const data = await this.catalogSvc.getChassisUseTypeExecuter();

      await this.catalogCache.cacheCatalogReferenceData(type, data);
      Logger.info(`${comingFrom} - Cached ${data.length} chassis use type options`);

      return data;
    } catch (error: any) {
      Logger.error(`${comingFrom} - Error: ${JSON.stringify(error)}`);
      throw error;
    }
  }

  // ==================== FLOW RELATED CACHING METHODS ====================

  /**
   * Get Flow Request Type with caching
   * @param forceRefresh Optional flag to bypass cache
   * @returns Array of request type reference items
   */
  async getFlowRequestTypeExecuter(forceRefresh: boolean = false): Promise<CatalogReferenceItem[]> {
    const comingFrom = "CachedCatalogSvc [getFlowRequestTypeExecuter]";
    const type = "REQUEST_TYPE";

    try {
      if (!forceRefresh) {
        const freshness = await this.catalogCache.checkCatalogDataFreshness(type);
        if (freshness.isFresh) {
          const cached = await this.catalogCache.getCachedCatalogReferenceData(type);
          if (cached) {
            Logger.info(`${comingFrom} - Returning cached request type data (${cached.data.length} items)`);
            return cached.data;
          }
        }
      }

      Logger.info(`${comingFrom} - Fetching fresh request type data from DNA API`);
      const data = await this.catalogSvc.getFlowRequestTypeExecuter();

      await this.catalogCache.cacheCatalogReferenceData(type, data);
      Logger.info(`${comingFrom} - Cached ${data.length} request type options`);

      return data;
    } catch (error: any) {
      Logger.error(`${comingFrom} - Error: ${JSON.stringify(error)}`);
      throw error;
    }
  }

  /**
   * Get Flow Yes/No with caching
   * @param forceRefresh Optional flag to bypass cache
   * @returns Array of yes/no reference items
   */
  async getFlowYesNoExecuter(forceRefresh: boolean = false): Promise<CatalogReferenceItem[]> {
    const comingFrom = "CachedCatalogSvc [getFlowYesNoExecuter]";
    const type = "IN_USE_YN";

    try {
      if (!forceRefresh) {
        const freshness = await this.catalogCache.checkCatalogDataFreshness(type);
        if (freshness.isFresh) {
          const cached = await this.catalogCache.getCachedCatalogReferenceData(type);
          if (cached) {
            Logger.info(`${comingFrom} - Returning cached yes/no data (${cached.data.length} items)`);
            return cached.data;
          }
        }
      }

      Logger.info(`${comingFrom} - Fetching fresh yes/no data from DNA API`);
      const data = await this.catalogSvc.getFlowYesNoExecuter();

      await this.catalogCache.cacheCatalogReferenceData(type, data);
      Logger.info(`${comingFrom} - Cached ${data.length} yes/no options`);

      return data;
    } catch (error: any) {
      Logger.error(`${comingFrom} - Error: ${JSON.stringify(error)}`);
      throw error;
    }
  }

  // ==================== GENERIC CACHING METHODS ====================

  /**
   * Generic cached catalog lookup by type
   * @param type Reference type to look up
   * @param value Optional value parameter
   * @param forceRefresh Optional flag to bypass cache
   * @returns Array of catalog reference items
   */
  async getCatalogByTypeExecuter(
    type: string,
    value?: string,
    forceRefresh: boolean = false,
  ): Promise<CatalogReferenceItem[]> {
    const comingFrom = "CachedCatalogSvc [getCatalogByTypeExecuter]";

    try {
      if (!forceRefresh) {
        const freshness = await this.catalogCache.checkCatalogDataFreshness(type, value);
        if (freshness.isFresh) {
          const cached = await this.catalogCache.getCachedCatalogReferenceData(type, value);
          if (cached) {
            Logger.info(`${comingFrom} - Returning cached data for type ${type} (${cached.data.length} items)`);
            return cached.data;
          }
        }
      }

      Logger.info(`${comingFrom} - Fetching fresh data for type ${type} from DNA API`);
      const data = await this.catalogSvc.getCatalogByTypeExecuter(type, value);

      await this.catalogCache.cacheCatalogReferenceData(type, data, value);
      Logger.info(`${comingFrom} - Cached ${data.length} items for type ${type}`);

      return data;
    } catch (error: any) {
      Logger.error(`${comingFrom} - Error: ${JSON.stringify(error)}`);
      throw error;
    }
  }

  /**
   * Generic cached catalog lookup by value (for resource specifications)
   * @param value Resource specification value
   * @param forceRefresh Optional flag to bypass cache
   * @returns Array of catalog items
   */
  async getCatalogByValueExecuter(value: string, forceRefresh: boolean = false): Promise<any[]> {
    const comingFrom = "CachedCatalogSvc [getCatalogByValueExecuter]";

    try {
      if (!forceRefresh) {
        const cached = await this.catalogCache.getCachedCatalogResourceData(value);
        if (cached) {
          const freshness = await this.catalogCache.checkResourceDataFreshness(value);
          if (freshness.isFresh) {
            Logger.info(`${comingFrom} - Returning cached data for value ${value} (${cached.data.length} items)`);
            return cached.data;
          }
        }
      }

      Logger.info(`${comingFrom} - Fetching fresh data for value ${value} from DNA API`);
      const data = await this.catalogSvc.getCatalogByValueExecuter(value);

      await this.catalogCache.cacheCatalogResourceData(value, data);
      Logger.info(`${comingFrom} - Cached ${data.length} items for value ${value}`);

      return data;
    } catch (error: any) {
      Logger.error(`${comingFrom} - Error: ${JSON.stringify(error)}`);
      throw error;
    }
  }

  // ==================== CACHE MANAGEMENT METHODS ====================

  /**
   * Invalidate all catalog cache
   */
  async invalidateAllCache(): Promise<void> {
    const comingFrom = "CachedCatalogSvc [invalidateAllCache]";
    try {
      await this.catalogCache.invalidateAllCatalogCache();
      Logger.info(`${comingFrom} - Invalidated all catalog cache entries`);
    } catch (error: any) {
      Logger.error(`${comingFrom} - Error invalidating cache: ${JSON.stringify(error)}`);
    }
  }

  /**
   * Invalidate specific catalog cache
   */
  async invalidateSpecificCache(type: string, value?: string): Promise<void> {
    const comingFrom = "CachedCatalogSvc [invalidateSpecificCache]";
    try {
      await this.catalogCache.invalidateSpecificCatalogCache(type, value);
      Logger.info(`${comingFrom} - Invalidated cache for type: ${type}${value ? `, value: ${value}` : ""}`);
    } catch (error: any) {
      Logger.error(`${comingFrom} - Error invalidating specific cache: ${JSON.stringify(error)}`);
    }
  }

  /**
   * Get catalog cache statistics
   */
  async getCacheStatistics(): Promise<any> {
    const comingFrom = "CachedCatalogSvc [getCacheStatistics]";
    try {
      return await this.catalogCache.getCatalogCacheStats();
    } catch (error: any) {
      Logger.error(`${comingFrom} - Error getting cache statistics: ${this.getErrorMessage(error)}`);
      return {
        error: this.getErrorMessage(error),
        timestamp: new Date().toISOString(),
      };
    }
  }

  /**
   * Warm up catalog cache on startup
   * Preload commonly used catalog types
   */
  async warmupCache(): Promise<void> {
    const comingFrom = "CachedCatalogSvc [warmupCache]";

    const criticalTypes = [
      // Equipment/Card Types
      "NODE_STATUS",
      "CARD_STATUS",
      "GMN_COUNTRY",
      "GMN_CRD_PINOUT",
      "GMN_CRD_PRD_GRP",
      "GMN_HITLESS",
      // Port Types (NEW)
      "GMN_PROD_GROUP",
      "PORT_STATUS",
      "GMN_PERM_ITIN",
      "GMN_INTERF_TYPE",
      "GMN_PATH",
      // Chassis Types (NEW)
      "CHASSIS_STATUS",
      "GMN_IPPI_USE",
      // Flow Types (NEW)
      "REQUEST_TYPE",
      "IN_USE_YN",
    ];

    Logger.info(`${comingFrom} - Starting cache warmup for ${criticalTypes.length} catalog types`);

    for (const type of criticalTypes) {
      try {
        await this.getCatalogByTypeExecuter(type, undefined, true);
        Logger.info(`${comingFrom} - Warmed up cache for type: ${type}`);
      } catch (error) {
        Logger.warn(`${comingFrom} - Failed to warm up cache for type ${type}: ${this.getErrorMessage(error)}`);
      }
    }

    Logger.info(`${comingFrom} - Cache warmup completed`);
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
