export interface IPortApiInfo {
  contextPath: string;
}

export interface Port {
  meta: Meta;
}

export interface Meta {
  status: string;
  message: string;
  details: string;
}

export interface PortErrorBody {
  error: {
    status: string;
    message: string;
    details: string;
  };
}

export type PortResponse = Port | PortErrorBody;

export interface PortPayload {
  id: string;
  projectNumber: string;
  portStatus: string;
  defaultApp: string;
  serviceType: string;
  serviceUse: string;
  noOfFlows: number;
  txRxVipFlows: string;
  vipBlock: number;
  physicalInterfaceType: string;
  path: string;
  bulkDeleteVipFlows: string;
  resourceLookup?: ResourceLookup[];
  params?: {
    id?: string;
  };
}

export interface ResourceLookup {
  id: string;
  href: string;
  referenceType: string;
  value: string;
  description: string;
  deleted: any;
  typeComment?: string;
}

export interface PortInfo {
  meta: Meta;
  data?: PortDetails;
}

export interface PortDetails {
  id: string;
  href: string;
  name: string;
  publicIdentifier: string;
  description: string;
  administrativeState: string;
  operationalState: any;
  usageState: string;
  resourceStatus: string;
  serialNumber: any;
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
  materialNumber?: string;
  description: string;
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
  value: string;
}

export interface ResourceLookup {
  id: string;
  href: string;
  referenceType: string;
  value: string;
  description: string;
  deleted: any;
  typeComment?: string;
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

export interface Note {
  text: string;
}

export interface Place {
  id: string;
  href: string;
  "@type": string;
  "@referredType": string;
  siteCode: string;
  siteAddress: string;
}
