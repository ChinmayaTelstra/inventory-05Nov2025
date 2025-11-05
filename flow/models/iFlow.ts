export interface IFlowApiInfo {
  contextPath: string;
}

export interface Flow {
  meta: Meta;
}

export interface Meta {
  status: string;
  message: string;
  details: string;
}

export interface FlowErrorBody {
  error: {
    status: string;
    message: string;
    details: string;
  };
}

export type FlowResponse = Flow | FlowErrorBody;

export interface FlowObject {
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
  resourceRelationship: ResourceRelationship[];
  resourceCharacteristics: ResourceCharacteristic[];
  resourceLookup: ResourceLookup[];
  relatedParty: RelatedParty[];
  resourceAttachment: ResourceAttachment[];
  note: Note[];
  place: Place;
}

export interface FlowPayload {
  id: string;
  projectNumber: string;
  inUse: string;
  serviceType: string;
  serviceUse: string;
  requestType: string;
  scheduallUpdated: string;
  customerVideoIp: string;
  dataminerUpdated: string;
  metFlowName: string;
  flowPath: string;
  customerVlan: string;
  customerNetmask: string;
  customerGateway: string;
  customerIgmpVersion: string;
  mediaFlowSourceIp: string;
  mediaFlowDestIp: string;
  mediaFlowDestPort: string;
  mediaFlowSourcePort: string;
  mediaFlowSsrc: string;
  mediaFlowProtocol: string;
  mediaFlowHitlessMode: string;
  mediaFlowMbps: string;
  resourceLookup?: ResourceLookup[];
  params?: {
    id?: string;
  };
}

export interface FlowInfo {
  meta: Meta;
  data?: FlowObject[];
}

export interface ResourceRelationship {
  relationshipType: string;
  resource: Resource;
}

export interface Resource {
  id: string;
  href: string;
  name: string;
  "@referredType": string;
  chassisId: string;
  cardId: string;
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
  chassisType?: any;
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
