/**
 * Contains all interfaces & types for Chassis
 */

export interface IChassisApiInfo {
  contextPath: string;
}

export interface Meta {
  status: string;
  message: string;
  details: string;
}

// BELOW INTERFACES: GET ALL CHASSIS FOR A SITE

// Get chassis by SiteCode
export interface ChassisList {
  meta: Meta;
  data?: ChassisObject[];
}

export interface ChassisObject {
  id: string;
  href: string;
  name: string;
  publicIdentifier: string;
  description: string;
  administrativeState: string;
  operationalState: any;
  serialNumber: string;
  chassisType: string;
  siteId: string;
  type: string;
}

// BELOW INTERFACES ARE FOR GET SINGLE CHASSIS DETAILS

// Get chassis by Id
export interface ChassisInfo {
  meta: Meta;
  data: ChassisDetails[];
}

export interface ChassisDetails {
  id: string;
  href: string;
  name: string;
  publicIdentifier: string;
  description: string;
  administrativeState: string;
  operationalState: any;
  usageState: string;
  resourceStatus: string;
  serialNumber: string;
  versionNumber: string;
  manufactureDate: string;
  resourceSpecification: ResourceSpecification[];
  resourceRelationship: ResourceRelationship[];
  resourceCharacteristics: ResourceCharacteristic[];
  resourceLookup: ResourceLookup[];
  relatedParty: RelatedParty[];
  resourceAttachment: ResourceAttachment[];
  note: Note[];
  place: Place;
  "@type": string;
  "@schemaLocation": string;
  "@baseType": string;
}

export interface ResourceSpecification {
  id: string;
  name: string;
  href: string;
  "@referredType": string;
  model: string;
  materialNumber: any;
  description: string;
  specificChassisUse: string;
  vendor: string;
}

export interface ResourceRelationship {
  relationshipType: string;
  resource: Resource;
}

export interface Resource {
  id: string;
  href: string;
  name?: string;
  "@referredType": string;
}

export interface ResourceCharacteristic {
  name: string;
  valueType: string;
  value?: string;
}

export interface ResourceLookup {
  id: string;
  href: string;
  referenceType: string;
  value: string;
  description: string;
  deleted: any;
  typeComment?: string;
  chassisType: any;
}

export interface RelatedParty {
  href: string;
  id: string;
  name: string;
  "@referredType": string;
}

export interface ResourceAttachment {
  id: string;
  href: string;
}

export interface Note {}

export interface Place {
  id: string;
  href: string;
  "@type": string;
  "@referredType": string;
  siteCode: string;
  siteAddress: string;
}

// BELOW INTERFACES ARE FOR CHASSIS CREATION

// Create Chassis: Request Interface
export interface CreateChassisRequest {
  // Site details
  siteId: string;
  siteCode: string;
  siteName: string;
  siteAddress: string;
  selectedArchitecture: string;

  // Core Site Ids
  primaryCore: string;
  secondaryCore: string;

  // Parent references (can be null for hierarchy level 1)
  accessSwitch: string | null;
  accessSwitchName: string | null;

  // Chassis details
  chassisNumber: string;
  chassisTypeId: string; // ID for the chassis type specification
  chassisUseType: string; // Used as query param and in payload under resourceChassisTypeSpecification

  // Chassis Specs
  chassisModel?: string;
  chassisVendor?: string;
  chassisSpecificUse?: string;

  // Metadata
  projectNumber: string;
  createdBy: string;
  modifiedBy: string;
  extraInfo?: string; // Optional field - Remarks value would be suffice for now
}

// Create Chassis: DNA API Payload
export interface DNAChassisPayload {
  data: DNAChassisData[];
}

// Create Chassis: DNA API Chassis data
export interface DNAChassisData {
  id: string;
  href: string;
  name: string;
  resourceSpecification: DNAResourceSpecification[];
  resourceCharacteristics: DNAResourceCharacteristic[];
  resourceLookup: DNAResourceLookup[];
  relatedParty: DNARelatedParty[];
  place: DNAPlaceRef;
  "@type": string;
  "@schemaLocation": string;
  "@baseType": string;
}

export interface DNAResourceSpecification {
  id: string;
  name: string;
  href: string;
  "@referredType": string;
  model: string;
  materialNumber: any;
  description: string;
  specificChassisUse: string;
  vendor: string;
}

export interface DNAResourceCharacteristic {
  name: string;
  valueType: string;
  value: any; // Can be string, number, or null
}

export interface DNAResourceLookup {
  id: string;
  href: string;
  referenceType: string;
  value: string;
  description: string;
  deleted: any;
  typeComment?: string;
  chassisType?: any;
}

export interface DNARelatedParty {
  href: string;
  id: any;
  name: any;
  "@referredType": string;
}

export interface DNAResourceAttachment {
  id: string;
  href: string;
}

export interface DNANote {}

export interface DNAPlaceRef {
  id: string;
  href: string;
  code: string; // Changed from siteCode to code
  "@type": string;
  "@referredType": string;
}

// Create Chassis: Response Interface
export interface CreateChassisResponse {
  success: boolean;
  message: string;
  projectNumber: string;
  chassisNumber: string;
  chassisId?: string; // Extracted chassis ID
  dnaResponse: {
    data: any;
    meta: any;
  } | null;
  siteCode: string;
}
