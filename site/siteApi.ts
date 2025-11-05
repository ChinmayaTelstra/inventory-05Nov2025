/**
 * Contains DNA API URLs for Site
 */

import { ISiteApiInfo } from "@site/models/iSite";
import { config } from "@app/config";

// DNA API Base URL
type BaseURL = string;
export const baseURL: BaseURL = config.client.dnaURL;

// Site API context
export const URL_INFO: ISiteApiInfo = {
  contextPath: "/sites",
};

// Get Sites URL
export const getSitesUrl = (country: string) => {
  return `v1/site?country=${encodeURIComponent(country)}&network=GMN`;
};

// Get Site by Id URL
export const getSiteUrl = (siteId: string) => {
  return `v1/site?id=${encodeURIComponent(siteId)}`;
};

// Create Site URL
export const getCreateSiteUrl = () => {
  return `v1/site`;
};
