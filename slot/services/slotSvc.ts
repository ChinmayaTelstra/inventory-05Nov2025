import { Service } from "typedi";
import { getSlotsUrl } from "@slot/slotApi";
import { handleDNAError } from "@shared/utils/errorHandler";
import { ApiClientSingleton } from "@app/apiClientSingleton";
import { BadRequestError, InternalServerError, Logger } from "@gmnsrv/common";
import { Meta, SlotDetails, SlotInfo, SlotPayload, SlotResponse } from "@slot/models/iSlot";

/**
 * api/slot/services/slotSvc.ts
 */

@Service()
export class slotSvc {
  // Single slot call with performance tracking
  async getSlot(slotId: string): Promise<SlotDetails> {
    const startTime = Date.now();
    const url = getSlotsUrl(slotId);
    Logger.info(`Inventory [slotSvc: getSlot] - slotId: ${slotId} and url: ${url} `);

    try {
      const { client } = await ApiClientSingleton.getInstance();
      const { meta, data }: SlotInfo = await client.get(url);
      const responseTime = Date.now() - startTime;

      Logger.info(`Inventory [slotSvc] - Slot retrieved in ${responseTime}ms`);
      Logger.silly("Inventory [slotSvc: getSlot] - meta: " + JSON.stringify(meta));

      return data;
    } catch (error) {
      const responseTime = Date.now() - startTime;
      Logger.error(`Inventory [slotSvc] - Error after ${responseTime}ms: ${JSON.stringify(error)}`);
      throw error;
    }
  }

  // Batch slot retrieval for performance improvement
  async getBatchSlots(slotIds: string[]): Promise<Map<string, SlotDetails>> {
    const startTime = Date.now();
    const results = new Map<string, SlotDetails>();

    Logger.info(`Inventory [slotSvc] - Getting batch slots for ${slotIds.length} slots`);

    // Process in parallel batches of 15
    const batchSize = 15;
    const batches: string[][] = [];

    for (let i = 0; i < slotIds.length; i += batchSize) {
      batches.push(slotIds.slice(i, i + batchSize));
    }

    for (const batch of batches) {
      const batchPromises = batch.map(async (slotId) => {
        try {
          const slotData = await this.getSlot(slotId);
          return { slotId, slotData };
        } catch (error) {
          Logger.error(`Inventory [slotSvc] - Failed to get slot ${slotId}: ${error}`);
          return { slotId, slotData: null };
        }
      });

      // Use Promise.allSettled for fault tolerance
      const batchResults = await Promise.allSettled(batchPromises);

      batchResults.forEach((result) => {
        if (result.status === "fulfilled" && result.value.slotData) {
          results.set(result.value.slotId, result.value.slotData);
        }
      });
    }

    const totalTime = Date.now() - startTime;
    const successCount = results.size;
    const failureCount = slotIds.length - successCount;

    Logger.info(
      `Inventory [slotSvc] - Batch completed: ${successCount} success, ${failureCount} failures in ${totalTime}ms`,
    );

    return results;
  }

  // updateSlot method for design
  async updateSlot(slotId: string, slotPayload: SlotPayload): Promise<Meta> {
    const comingFrom = "Inventory [SlotSvc: updateSlot]";
    const url = getSlotsUrl(slotId);
    Logger.info(`${comingFrom} - url: ${url}`);

    try {
      const { client } = await ApiClientSingleton.getInstance();
      const response: SlotResponse = await client.put(url, slotPayload);
      Logger.info(`${comingFrom} - response: ${JSON.stringify(response)}`);

      // CASE A: Successful Response (contains `meta`)
      if ("meta" in response) {
        return response.meta; // { status: "200", message: "Success", details: "..." }
      }

      // CASE B: DNA API returned an error object
      if ("error" in response) {
        const { status, message, details } = response.error;
        throw new BadRequestError(message || "Bad Request", undefined, comingFrom, details || "", status || "400");
      }

      // CASE C: DNA API returned a malformed response
      if ("status" in response && "message" in response && "details" in response) {
        const { status, message, details } = response;
        const statusNumber = parseInt(status, 10) || 500;

        if (statusNumber >= 500) {
          throw new InternalServerError(message, undefined, comingFrom, details, status);
        } else {
          throw new BadRequestError(message, undefined, comingFrom, details, status);
        }
      }

      // CASE D: Unexpected response format
      throw new InternalServerError(
        "Unexpected DNA response format",
        undefined,
        comingFrom,
        `Raw response: ${JSON.stringify(response)}`,
      );
    } catch (error: any) {
      handleDNAError(error, comingFrom); // // Centralized Error Handling
      throw error; // Ensure the function always throws or returns something.
    }
  }
}
