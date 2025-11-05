export interface ICountriesApiInfo {
  contextPath: string;
}

export interface CountriesInfo {
  meta: Meta;
  data: CountryObject[];
}

export interface Meta {
  status: string;
  message: string;
  details: string;
}

export interface CountryObject {
  id: string;
  referenceType: string;
  value: string;
  description: string;
  deleted: any;
}
