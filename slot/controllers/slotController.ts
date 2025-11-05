import { Service } from "typedi";
import { Logger } from "@gmnsrv/common";
import { URL_INFO } from "@slot/slotApi";
import { SlotPayload } from "@slot/models/iSlot";
import { slotSvc } from "@slot/services/slotSvc";
import { CachedSlotSvc } from "@slot/services/cachedSlotSvc";
import { Body, Get, JsonController, OnUndefined, Put, QueryParam, Param, Delete } from "routing-controllers";

/**
 * api/slot/controllers/slotController.ts
 */

@Service()
@JsonController(URL_INFO.contextPath)
export class SlotController {
  private readonly comingFrom = "SlotController";
  constructor(
    public _slotSvc: slotSvc,
    private cachedSlotSvc: CachedSlotSvc,
  ) {}

  @Get("/getSlot")
  public async getSlot(@QueryParam("id") slotId: string, @QueryParam("refresh") refresh?: boolean): Promise<any> {
    try {
      Logger.info(`Inventory [SlotController: getSlot] - slotId: ${slotId}, refresh: ${refresh}`);

      let resp;
      if (refresh) {
        resp = await this.cachedSlotSvc.refreshSlotData(slotId);
      } else {
        resp = await this.cachedSlotSvc.getSlot(slotId);
      }

      Logger.silly("Inventory [SlotController: getSlot] - Response: " + JSON.stringify(resp));
      return Promise.resolve(resp);
    } catch (error) {
      Logger.error("Inventory [SlotController: getSlot] - Error: " + JSON.stringify(error));
      return Promise.reject(error);
    }
  }

  @Put("/updateSlot")
  @OnUndefined(404)
  public async updateSlot(@QueryParam("id") slotId: string, @Body() slotPayload: SlotPayload) {
    const comingFrom = "Inventory [SlotController: updateSlot]";
    try {
      const finalSlotId = slotId || slotPayload?.id || slotPayload?.params?.id;

      Logger.info(`${comingFrom} - slotId: ${slotId} - slotPayloadId: ${slotPayload?.id} 
			- slotPayloadParamId: ${slotPayload?.params?.id} - finalSlotId: ${finalSlotId} `);

      if (!finalSlotId) {
        Logger.error(`${comingFrom} - Slot ID  ${finalSlotId} is missing in both query and body!`);
        throw new Error("${comingFrom} - Slot ID is missing in both query and body!");
      }

      const resp = await this._slotSvc.updateSlot(finalSlotId, slotPayload);

      if (resp.status && resp.status !== "200") {
        Logger.error(`${comingFrom} - Failed with status ${resp.status}, message: ${resp.message}`);

        return {
          status: "error",
          message: resp.message,
          details: resp.details,
        };
      }

      Logger.info(`${comingFrom} - Success: ${JSON.stringify(resp)}`);
      return resp;
    } catch (error: any) {
      Logger.error(`${comingFrom} - Exception: ${error.message}`);

      return {
        status: "error",
        message: error.message,
        details: error.details || "Unexpected error",
      };
    }
  }

  /**
   * User-triggered refresh that clears cache AND fetches fresh data
   * GET /api/dna/slots/:slotId/refresh
   * 1. Clears Redis cache
   * 2. Deletes MongoDB record
   * 3. Fetches fresh from DNA
   * 4. Re-caches in Redis and MongoDB
   */
  @Get("/:slotId/refresh")
  public async refreshSlot(@Param("slotId") slotId: string) {
    const methodName = "refreshSlot";

    try {
      Logger.info(`${this.comingFrom} [${methodName}] - Refreshing slot ${slotId} from DNA`);

      const freshData = await this.cachedSlotSvc.clearAndRefreshSlot(slotId);

      return {
        success: true,
        message: `Slot ${slotId} refreshed from DNA API`,
        data: freshData,
        timestamp: new Date().toISOString(),
      };
    } catch (error: any) {
      Logger.error(`${this.comingFrom} [${methodName}] - Error: ${error.message}`);
      throw error;
    }
  }

  /**
   * ALTERNATIVE: Only clear cache (Redis + MongoDB) without immediate fetch
   * DELETE /api/dna/slots/:slotId/cache
   * Use this if you want to clear cache but fetch later
   */
  @Delete("/:slotId/cache")
  public async clearSlotCache(@Param("slotId") slotId: string) {
    const methodName = "clearSlotCache";

    try {
      Logger.info(`${this.comingFrom} [${methodName}] - Clearing cache for slot ${slotId}`);

      await this.cachedSlotSvc.clearSlotCache(slotId);

      return {
        success: true,
        message: `Cache cleared for slot ${slotId} (Redis + MongoDB)`,
        timestamp: new Date().toISOString(),
      };
    } catch (error: any) {
      Logger.error(`${this.comingFrom} [${methodName}] - Error: ${error.message}`);
      throw error;
    }
  }
}
