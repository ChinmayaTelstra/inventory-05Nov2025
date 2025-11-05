// api/catalog/models/iCatalog.ts
// TypeScript interfaces for Catalog API responses

export interface ICatalogApiInfo {
  contextPath: string;
}

export interface Meta {
  status: string;
  message: string;
  details: string;
}

// Standard Catalog Reference Item (used by most catalog APIs include chassis useTypes)
export interface CatalogReferenceItem {
  id: string;
  href: string;
  referenceType: string;
  value: string;
  description: string;
  deleted: string | null;
  typeComment: string | null;
  chassisType: string | null;
}

// State Resource Item (different structure for states API)
export interface StateResourceItem {
  name: string;
  href: string;
  referredType: string;
  id: string;
  referenceType: string;
  value: string;
  description: string;
  countryCode: string | null;
  deleted: string | null;
  siteCountryAbbreviation: string | null;
}

// Site Type Resource Item
export interface SiteTypeResourceItem {
  name: string;
  href: string;
  referredType: string;
  id: string;
  referenceType: string;
  value: string;
  dvnFlag: string;
  dpnFlag: string;
  gmnFlag: string;
  deleted: string | null;
}

// Get All Region Subnet Specification
export interface RegionSubnetSpecs {
  id: string;
  name: string;
  href: string;
  referredType: string;
  referenceType: string;
  value: string;
  state?: string;
}

// Response interfaces for different catalog APIs
export interface CatalogReferenceResponse {
  meta: Meta;
  data: CatalogReferenceItem[];
}

export interface StateResourceResponse {
  meta: Meta;
  data: StateResourceItem[];
}

export interface SiteTypeResourceResponse {
  meta: Meta;
  data: SiteTypeResourceItem[];
}

export interface RegionSubnetSpecsResponse {
  meta: Meta;
  data: RegionSubnetSpecs[];
}

// Specific response types for each API
export interface NodeStatusResponse extends CatalogReferenceResponse {}
export interface SiteArchitectureResponse extends CatalogReferenceResponse {}
export interface StreetSuffixResponse extends CatalogReferenceResponse {}
export interface AllStatesResponse extends StateResourceResponse {}
export interface AllSiteTypesResponse extends SiteTypeResourceResponse {}
export interface AllRegionSubnetSpecs extends RegionSubnetSpecsResponse {}

// Query parameter interfaces
export interface CatalogTypeQuery {
  type: string;
  value?: string;
}

export interface CatalogValueQuery {
  value: string;
}
