/**
 * api/equipment/equipmentApi.ts
 * Equipment API URL builders for DNA API endpoints
 * Base URL: https://{{DNA_URL}}/api/v1/equipment
 *
 * CONSOLIDATED: Contains both NEW and LEGACY URL builders
 */

import { IEquipmentApiInfo } from "@equipment/models/iEquipment";

export const URL_INFO: IEquipmentApiInfo = {
  contextPath: "/equipment",
};

// ==================== NEW CHASSIS URL BUILDERS ====================

/**
 * NEW API 1: Get all chassis type specifications
 * URL: /api/v1/equipment?value=resourceChassisTypeSpecification
 * Controller: getAllChassisSpecifications
 * Endpoint: GET /api/dna/equipment/chassis/specifications
 */
export const getChassisTypeSpecificationUrl = () => {
  return `v1/equipment?value=${encodeURIComponent("resourceChassisTypeSpecification")}`;
};

/**
 * NEW API 2: Get chassis type specifications by chassisTypeId
 * URL: /api/v1/equipment?value=resourceChassisTypeSpecification&id={id}
 * Controller: getChassisSpecifications
 * Endpoint: GET /api/dna/equipment/chassis/specifications/type/:id
 */
export const getChassisTypeSpecificationByIdUrl = (id: string) => {
  return `v1/equipment?value=${encodeURIComponent("resourceChassisTypeSpecification")}&id=${encodeURIComponent(id)}`;
};

/**
 * NEW API 3: Get chassis type specifications by chassisUseType
 * URL: /api/v1/equipment?value=resourceChassisTypePerUseTypeSpecification&chassisUseType={chassisUseType}
 * Controller: getChassisSpecificationsByUseType
 * Endpoint: GET /api/dna/equipment/chassis/specifications/usetype/:id
 */
export const getChassisTypePerUseTypeSpecificationUrl = (chassisUseType: string) => {
  return `v1/equipment?value=${encodeURIComponent("resourceChassisTypePerUseTypeSpecification")}&chassisUseType=${encodeURIComponent(chassisUseType)}`;
};

// ==================== LEGACY CHASSIS URL BUILDERS ====================

/**
 * LEGACY: Get all chassis specs
 * URL: /api/v1/equipment?value=resourceChassisTypeSpecification
 * Controller: getAllChassisSpecificationsLegacy
 * Endpoint: GET /api/dna/equipment/chassis/legacy/specifications
 * Usage: Not Known - Provides Model, specificChassisUse, Vendor, Slots, AvailableCard per Slot for all chassis Types
 */
export const getAllChassisSpecificationsLegacyUrl = () => {
  return `v1/equipment?value=${encodeURIComponent("resourceChassisTypeSpecification")}`;
};

/**
 * LEGACY: Get chassis specs filtered by chassisType
 * URL: /api/v1/equipment?value=resourceChassisTypeSpecification&id={id}
 * Controller: getChassisSpecificationsLegacy
 * Endpoint: GET /api/dna/equipment/chassis/legacy/specifications/type/:id
 * @param id chassisType ID
 * Usage: Step 3 in Topology builder to load Slots, AvailableCards per Slot for selected chassisType
 */
export const getChassisSpecificationsByTypeLegacyUrl = (id: string) => {
  return `v1/equipment?value=${encodeURIComponent("resourceChassisTypeSpecification")}&id=${encodeURIComponent(id)}`;
};

/**
 * LEGACY: Get chassis specs filtered by chassisUseType
 * URL: /api/v1/equipment?value=resourceChassisTypePerUseTypeSpecification&chassisUseType={id}
 * Controller: getChassisSpecificationsByUseTypeLegacy
 * Endpoint: GET /api/dna/equipment/chassis/legacy/specifications/usetype/:id
 * @param id chassisUseType ID
 * chassisUseType is specific to Arch types:
 * - Arch E: { access: '16', accessCustomer: '15', customer: '17' }
 * - Arch A & Arch B: { access: '13', accessCustomer: '14', customer: '5' }
 * Usage: Step 2 in Topology builder to load Chassis Specs for 'Add Chassis Configuration' modal filtered with selected Use type
 */
export const getChassisSpecificationsByUseTypeLegacyUrl = (id: string) => {
  return `v1/equipment?value=${encodeURIComponent("resourceChassisTypePerUseTypeSpecification")}&chassisUseType=${encodeURIComponent(id)}`;
};

// ==================== CARD RELATED URL BUILDERS ====================

/**
 * Get All Card Specifications
 * @returns URL for all card specifications
 */
export const getAllCardSpecificationsUrl = () => {
  return `v1/equipment?value=${encodeURIComponent("resourceCardTypeSpecification")}`;
};

/**
 * Get Card Specifications by ID & Spec Name
 * @param id Card specification ID
 * @returns URL for specific card specification
 */
export const getCardSpecificationsByIdUrl = (id: string) => {
  return `v1/equipment?value=${encodeURIComponent("resourceCardTypeSpecification")}&id=${encodeURIComponent(id)}`;
};

// ==================== OPTICAL INTERFACE RELATED URL BUILDERS ====================

/**
 * Get All Optical Interface Specifications
 * @returns URL for all optical interface specifications
 */
export const getAllOpticalInterfacesUrl = () => {
  return `v1/equipment?value=${encodeURIComponent("resourceOpticalInterfaceSpecification")}`;
};

/**
 * Get Optical Interface Specifications by ID & Spec Name
 * @param id Optical interface specification ID
 * @returns URL for specific optical interface specification
 */
export const getOpticalInterfacesByIdUrl = (id: string) => {
  return `v1/equipment?value=${encodeURIComponent("resourceOpticalInterfaceSpecification")}&id=${encodeURIComponent(id)}`;
};

// ==================== GENERIC URL BUILDERS ====================

/**
 * Generic equipment lookup by value and optional ID
 * @param value Resource specification value
 * @param id Optional ID parameter
 * @returns URL for equipment lookup
 */
export const getEquipmentByValueUrl = (value: string, id?: string) => {
  if (id) {
    return `v1/equipment?value=${encodeURIComponent(value)}&id=${encodeURIComponent(id)}`;
  }
  return `v1/equipment?value=${encodeURIComponent(value)}`;
};
