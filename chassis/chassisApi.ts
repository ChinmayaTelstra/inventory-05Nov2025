import { IChassisApiInfo } from "@chassis/models/iChassis";
import { config } from "@app/config";

/**
 * Contains DNA API URLs for Chassis
 */

// DNA API Base URL
type BaseURL = string;
export const baseURL: BaseURL = config.client.dnaURL;

// Chassis API context
export const URL_INFO: IChassisApiInfo = {
  contextPath: "/chassis",
};

// Get Chassis URL
export const getChassisUrl = (siteCode: string) => {
  return `v1/resource?siteCode=${encodeURIComponent(siteCode)}`;
};

// Get Chassis by Id URL
export const getChassisIdUrl = (chassisId: string) => {
  return `v1/resource?id=${encodeURIComponent(chassisId)}`;
};

// Create Chassis URL
export const createChassisUrl = (chassisUseType: string = "") => {
  return `v1/resource?chassisUseType=${encodeURIComponent(chassisUseType)}`;
};
