/**
 * Contains all interfaces & types for Site
 */

export interface ISiteApiInfo {
  contextPath: string;
}

export interface Meta {
  status: string;
  message: string;
  details: string;
}

export interface SitesInfo {
  meta: Meta;
  data?: Array<SiteObject>;
}

export interface SiteInfo {
  meta: Meta;
  data: SiteObject;
}

export interface SiteObject {
  id: string;
  href: string;
  code: string;
  description: string;
  name: string;
  status: string;
  place: Place[];
  characteristics: Characteristic[];
  siteLookup: SiteLookup[];
  siteContact: SiteContact[];
  "@type": string;
}

export interface Place {
  "@type": string;
  geographicAddress: GeographicAddress;
}

export interface GeographicAddress {
  addressPrefix: string;
  streetNr: string;
  streetName: string;
  streetType: string;
  postcode: string;
  locality: string;
  city: string;
  stateOrProvince: string;
  country: string;
  latitude: string;
  longitude: string;
}

export interface Characteristic {
  createdDate: string;
  modifiedDate: string;
  network: string;
  siteGroup: string;
  siteArchitecture: string;
  siteOwner?: string;
  siteFriendlyName: string;
}

export interface SiteLookup {
  id: string;
  href: string;
  referenceType: string;
  value: string;
  description: string;
  deleted: any;
  typeComment?: string;
}

export interface SiteContact {
  contactName: string;
  company: string;
  type: string;
}

// INTERFACES FOR SITE CREATION

// Create Site: Request Interface
export interface CreateSiteRequest {
  orderId: string;
  projectNumber: string;
  sotServiceOrder: SOTOrderData;
}

export interface SOTOrderData {
  userId: string;
  userName: string;
  status: string;
  network: string;
  projectName: string;
  customerId?: string;
  remarks: string;
  handoverDate: string;
  supportingDocs: SupportingDoc[];
  orderType: string;
  customerName: string;
  cidn: string;
  aSiteName: string;
  aEndAddress: string;
  currentStageCode: string;
  serviceType: string;
  siteDetails: SiteDetails;
  createdAt: string;
  updatedAt: string;
  version: number;
  id: string;
}

export interface SupportingDoc {
  path: string;
  preview: string;
}

export interface SiteDetails {
  country: string;
  siteCode: string;
  siteName: string;
  architectureType: string;
  siteFriendlyName: string;
  street: string;
  streetName: string;
  suburb: string;
  city: string;
  postcode: string;
  coreRegion: string;
  contactName: string;
  contactEmail: string;
  contactPhone: string;
  countryCode: string;
  latitude?: string;
  longitude?: string;
}

// Create Site: DNA API Site data
export interface DNASitePayload {
  data: DNASiteData[];
}

export interface DNASiteData {
  id?: string;
  href?: string;
  code: string;
  name: string;
  status: string;
  place: DNAPlace[];
  characteristics: DNACharacteristic[];
  siteLookup: DNASiteLookup[];
  siteContact: DNASiteContact[];
  "@type": string;
}

export interface DNAPlace {
  "@type": string;
  geographicAddress: DNAGeographicAddress;
}

export interface DNAGeographicAddress {
  addressPrefix: string;
  streetNr: string;
  streetName: string;
  streetType: string;
  postcode: string;
  locality: any;
  city: string;
  stateOrProvince: string;
  country: string;
  latitude?: any;
  longitude?: any;
}

export interface DNACharacteristic {
  name: string;
  valueType: string;
  value: string;
}

export interface DNASiteLookup {
  id: string;
  href: string;
  referenceType: string;
  value: string;
  description: string;
  deleted: any;
  typeComment?: string;
  chassisType: any;
}

export interface DNASiteContact {
  name: string;
  valueType: string;
  value: string;
}

// Create Site: Response Interface
export interface CreateSiteResponse {
  status?: string;
  message: string;
  details?: string;
  siteId?: string;
  siteCode?: string;
  siteName?: string;
  projectNumber: string;
  orderId: string;
  error?: string;
  dnaResponse?: any;
}
