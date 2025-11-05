import { ICountriesApiInfo } from "@country/models/iCountries";

export const URL_INFO: ICountriesApiInfo = {
  contextPath: "/countries",
};

export const getCountriesUrl = () => {
  return "v1/catalog?type=GMN_COUNTRY";
};
