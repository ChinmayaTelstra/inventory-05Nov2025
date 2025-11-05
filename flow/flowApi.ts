import { IFlowApiInfo } from "@flow/models/iFlow";

export const URL_INFO: IFlowApiInfo = {
  contextPath: "/flows",
};

export const getFlowsUrl = (flowId: string) => {
  return `v1/resource?id=${encodeURIComponent(flowId)}`;
};
