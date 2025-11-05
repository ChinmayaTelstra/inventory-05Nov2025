import { IPortApiInfo } from "@port/models/iPort";
import { Logger } from "@gmnsrv/common";

export const URL_INFO: IPortApiInfo = {
  contextPath: "/ports",
};

export const getPortsUrl = (portId: string) => {
  return `v1/resource?id=${encodeURIComponent(portId)}`;
};

export const getFlowsFromPortsUrl = (portId: string) => {
  return `v1/resource?id=${encodeURIComponent(portId)}&flows=Y`;
};

export const logErrorSafely = (error: unknown, context: string) => {
  if (error instanceof Error) {
    Logger.error(`${context} - Error name: ${error.name}`);
    Logger.error(`${context} - Error message: ${error.message}`);
    Logger.error(`${context} - Error stack: ${error.stack}`);
  } else {
    Logger.error(`${context} - Unknown error: ${String(error)}`);
  }
};
