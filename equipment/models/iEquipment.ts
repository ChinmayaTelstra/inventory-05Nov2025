/**
 * api/equipment/models/iEquipment.ts
 * TypeScript interfaces for Equipment API responses
 * Used by both NEW and LEGACY implementations
 */

export interface IEquipmentApiInfo {
  contextPath: string;
}

/**
 * Common metadata structure for DNA API responses
 */
export interface Meta {
  status: string;
  message: string;
  details: string;
}

// ==================== CHASSIS RELATED INTERFACES ====================

/**
 * Chassis Specification Response
 * Used for:
 * - NEW API 1: GET /chassis/specifications (All chassis)
 * - NEW API 3: GET /chassis/specifications/usetype/:id (By use type)
 * - LEGACY: getAllChassisSpecificationsLegacy, getChassisSpecificationsByUseTypeLegacy
 */
export interface ChassisSpecificationResponse {
  meta: Meta;
  data: ChassisSpecificationItem[];
  _cached?: boolean; // Internal flag for cache tracking (NEW methods only)
}

export interface ChassisSpecificationItem {
  id: string;
  name: string;
  href: string;
  referredType: string;
  model: string;
  materialNumber: string | null;
  description: string;
  specificChassisUse: string;
  vendor?: string | null;
  slots: Slot[];
}

export interface Slot {
  slotNo: string;
  slotName: string;
  availableCards: AvailableCard[];
}

export interface AvailableCard {
  id: string;
  model: string;
  description: string;
}

/**
 * Chassis Type Per Use Type Specification Response
 * Used for:
 * - NEW API 2: GET /chassis/specifications/type/:id (By chassis type ID)
 * - LEGACY: getChassisSpecificationsLegacy
 */
export interface ChassisTypePerUseTypeSpecificationResponse {
  meta: Meta;
  data: ChassisSpecByUseType[];
  _cached?: boolean; // Internal flag for cache tracking (NEW methods only)
}

export interface ChassisSpecByUseType {
  name: string;
  href: string;
  referredType: string;
  referenceType: string;
  id: string;
  value: string;
  chassisUseType: string;
  chassisUseSpecType: string;
  chassisAdminSpecType: string;
  network: string;
  validUseType: string;
  chassisPower: string;
  archE?: string;
}

// ==================== CARD RELATED INTERFACES ====================

/**
 * Card Specification Item
 */
export interface CardSpecificationItem {
  id: string;
  name: string;
  href: string;
  referredType: string;
  model: string;
  materialNumber: string | null;
  description: string;
  specificChassis: string;
  specificSlot: string | null;
}

/**
 * Card Specification Response
 */
export interface CardSpecificationResponse {
  meta: Meta;
  data: CardSpecificationItem[];
}

// ==================== OPTICAL INTERFACE RELATED INTERFACES ====================

/**
 * Optical Interface Specification Item
 */
export interface OpticalInterfaceSpecificationItem {
  id: string;
  name: string;
  href: string;
  referredType: string;
  model: string;
  materialNumber: string | null;
  description: string;
  network: string;
  specificCard: string;
  totalBandwidth: string | null;
}

/**
 * Optical Interface Specification Response
 */
export interface OpticalInterfaceSpecificationResponse {
  meta: Meta;
  data: OpticalInterfaceSpecificationItem[];
}

// ==================== GENERIC INTERFACES ====================

/**
 * Query parameter interfaces for generic lookup
 */
export interface EquipmentValueQuery {
  value: string;
  id?: string;
}

/**
 * Cache metadata interface
 */
export interface ICacheMetadata {
  key: string;
  ttl: number;
  createdAt: Date;
  expiresAt: Date;
}

// ==================== TYPE GUARDS ====================

/**
 * Type guards for runtime validation
 */
export const isChassisSpecificationResponse = (obj: any): obj is ChassisSpecificationResponse => {
  return obj && obj.meta && Array.isArray(obj.data);
};

export const isChassisTypePerUseTypeSpecificationResponse = (
  obj: any,
): obj is ChassisTypePerUseTypeSpecificationResponse => {
  return obj && obj.meta && Array.isArray(obj.data);
};
