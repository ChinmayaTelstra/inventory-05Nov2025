export interface ISlotApiInfo {
  contextPath: string;
}

export interface Slot {
  meta: Meta;
}

export interface Meta {
  status: string;
  message: string;
  details: string;
}

export interface SlotErrorBody {
  error: {
    status: string;
    message: string;
    details: string;
  };
}

export type SlotResponse = Slot | SlotErrorBody;

export interface SlotPayload {
  id: string;
  projectNumber: string;
  defaultApp: string;
  pinoutDesign: string;
  serviceType: string;
  cardStatus: string;
  cardType: string;
  userId: string;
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

export interface SlotInfo {
  meta: Meta;
  data?: SlotDetails; // Single object, not array
}

export interface SlotDetails {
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
  name: string;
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
