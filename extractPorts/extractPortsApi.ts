// api/extractPorts/extractPortsApi.ts
// Base Path: /api/dna/extractPorts

import { IPortCacheApiInfo } from "@extractPorts/models/iPortCache";

export const URL_INFO: IPortCacheApiInfo = {
  contextPath: "/extractPorts",
};

// API endpoint constants
export const ENDPOINTS = {
  EXTRACT_PORTS_CACHE: "/extractPortsCache",
} as const;
