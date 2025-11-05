/**
 * api/catalog/catalogApi.ts
 * URL builders for Catalog APIs
 */

import { ICatalogApiInfo } from "@catalog/models/iCatalog";

export const URL_INFO: ICatalogApiInfo = {
  contextPath: "/catalog",
};

// ==================== SITE RELATED URL BUILDERS ====================

/**
 * Get Node Status - Returns available node status options
 * @returns URL for node status lookup
 */
export const getNodeStatusUrl = () => {
  return `v1/catalog?type=${encodeURIComponent("NODE_STATUS")}`;
};

/**
 * Get Site Architecture Types - Returns GMN architecture types
 * @returns URL for site architecture types lookup
 */
export const getSiteArchitectureUrl = () => {
  return `v1/catalog?type=${encodeURIComponent("GMN_ARCHTYPE")}`;
};

/**
 * Get Street Suffixes - Returns available street suffix options
 * @returns URL for street suffix lookup
 */
export const getStreetSuffixUrl = () => {
  return `v1/catalog?type=${encodeURIComponent("STREET_SUFFIX")}`;
};

/**
 * Get All States - Returns all available states/regions
 * @returns URL for states lookup
 */
export const getAllStatesUrl = () => {
  return `v1/catalog?value=${encodeURIComponent("resourceStateSpecification")}`;
};

/**
 * Get All Site Types - Returns all available site types
 * @returns URL for site types lookup
 */
export const getAllSiteTypesUrl = () => {
  return `v1/catalog?value=${encodeURIComponent("resourceSiteTypeSpecification")}`;
};

/**
 * Get All Region Subnet Specification - Returns all Regions Core Sites
 * @param state Optional state parameter for filtering
 * @returns URL for Region Subnet Specification
 */
export const getAllRegionSubnetSpecsUrl = (state?: string) => {
  const baseUrl = `v1/catalog?value=${encodeURIComponent("resourceRegionSubnetSpecification")}`;
  return state ? `${baseUrl}&state=${encodeURIComponent(state)}` : baseUrl;
};

// ==================== EQUIPMENT/CARD RELATED URL BUILDERS ====================

/**
 * Get Country Codes - Returns ISO country codes (GMN_COUNTRY)
 * @returns URL for country codes lookup
 */
export const getCountryCodesUrl = () => {
  return `v1/catalog?type=${encodeURIComponent("GMN_COUNTRY")}`;
};

/**
 * Get Pinout Design - Returns port design identifiers (GMN_CRD_PINOUT)
 * @returns URL for pinout design lookup
 */
export const getPinoutDesignUrl = () => {
  return `v1/catalog?type=${encodeURIComponent("GMN_CRD_PINOUT")}`;
};

/**
 * Get Card Default App - Returns product groupings for cards (GMN_CRD_PRD_GRP)
 * @returns URL for card default app lookup
 */
export const getCardDefaultAppUrl = () => {
  return `v1/catalog?type=${encodeURIComponent("GMN_CRD_PRD_GRP")}`;
};

/**
 * Get Card Status - Returns card lifecycle states (CARD_STATUS)
 * @returns URL for card status lookup
 */
export const getCardStatusUrl = () => {
  return `v1/catalog?type=${encodeURIComponent("CARD_STATUS")}`;
};

/**
 * Get Service Type - Returns service type options (GMN_HITLESS)
 * @param value Optional value parameter (e.g., 'H' for Hitless)
 * @returns URL for service type lookup
 */
export const getServiceTypeUrl = (value?: string) => {
  if (value) {
    return `v1/catalog?type=${encodeURIComponent("GMN_HITLESS")}&value=${encodeURIComponent(value)}`;
  }
  return `v1/catalog?type=${encodeURIComponent("GMN_HITLESS")}`;
};

// ==================== PORT RELATED URL BUILDERS ====================
// Ready for future port-related catalog APIs

/**
 * Get Port Default App - Returns product groupings for ports (GMN_PROD_GROUP)
 * @returns URL for port default app lookup
 */
export const getPortDefaultAppUrl = () => {
  return `v1/catalog?type=${encodeURIComponent("GMN_PROD_GROUP")}`;
};

/**
 * Get Port Status - Returns port status options (PORT_STATUS)
 * @returns URL for port status lookup
 */
export const getPortStatusUrl = () => {
  return `v1/catalog?type=${encodeURIComponent("PORT_STATUS")}`;
};

/**
 * Get Service Use - Returns permanent/itinerant options (GMN_PERM_ITIN)
 * @returns URL for service use lookup
 */
export const getServiceUseUrl = () => {
  return `v1/catalog?type=${encodeURIComponent("GMN_PERM_ITIN")}`;
};

/**
 * Get Port Virtual Interface Type - Returns interface types (GMN_INTERF_TYPE)
 * @returns URL for interface type lookup
 */
export const getPortVirtualInterfaceTypeUrl = () => {
  return `v1/catalog?type=${encodeURIComponent("GMN_INTERF_TYPE")}`;
};

/**
 * Get Port/VIP Flow Path - Returns flow path options (GMN_PATH)
 * @returns URL for flow path lookup
 */
export const getFlowPathUrl = () => {
  return `v1/catalog?type=${encodeURIComponent("GMN_PATH")}`;
};

// ==================== CHASSIS RELATED URL BUILDERS ====================
// Ready for future chassis-related catalog APIs

/**
 * Get Chassis Status - Returns chassis status options (CHASSIS_STATUS)
 * @returns URL for chassis status lookup
 */
export const getChassisStatusUrl = () => {
  return `v1/catalog?type=${encodeURIComponent("CHASSIS_STATUS")}`;
};

/**
 * Get Chassis Use Type for GMN_IPPI_USE
 * Returns types of Chassis (like Access, A/C, Cust across all Arch)
 * Arch E: { access: '16', accessCustomer: '15', customer: '17' },
 * default: { access: '13', accessCustomer: '14', customer: '5' },
 * Usage: Step 1 in Topology builder with drag 'n' drop
 */
export const getChassisUseTypeUrl = () => {
  return `v1/catalog?type=${encodeURIComponent("GMN_IPPI_USE")}`;
};

// ==================== FLOW RELATED URL BUILDERS ====================
// Ready for future flow-related catalog APIs

/**
 * Get VIP Flow Request Type - Returns request types (REQUEST_TYPE)
 * @returns URL for request type lookup
 */
export const getFlowRequestTypeUrl = () => {
  return `v1/catalog?type=${encodeURIComponent("REQUEST_TYPE")}`;
};

/**
 * Get VIP Flow Yes/No - Returns yes/no options (IN_USE_YN)
 * @returns URL for yes/no lookup
 */
export const getFlowYesNoUrl = () => {
  return `v1/catalog?type=${encodeURIComponent("IN_USE_YN")}`;
};

// ==================== GENERIC URL BUILDERS ====================

/**
 * Generic catalog lookup by type
 * @param type Reference type to look up
 * @param value Optional value parameter
 * @returns URL for catalog lookup
 */
export const getCatalogByTypeUrl = (type: string, value?: string) => {
  if (value) {
    return `v1/catalog?type=${encodeURIComponent(type)}&value=${encodeURIComponent(value)}`;
  }
  return `v1/catalog?type=${encodeURIComponent(type)}`;
};

/**
 * Generic catalog lookup by value
 * @param value Value to look up
 * @returns URL for catalog lookup
 */
export const getCatalogByValueUrl = (value: string) => {
  return `v1/catalog?value=${encodeURIComponent(value)}`;
};
