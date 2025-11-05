import { ISlotApiInfo } from "@slot/models/iSlot";

export const URL_INFO: ISlotApiInfo = {
  contextPath: "/slots",
};

export const getSlotsUrl = (slotId: string) => {
  return `v1/resource?id=${encodeURIComponent(slotId)}`;
};
