import { Service } from "typedi";
import { ApiClientSingleton } from "@app/apiClientSingleton";
import { FlowInfo, FlowObject, FlowPayload, FlowResponse, Meta } from "@flow/models/iFlow";
import { getFlowsUrl } from "@flow/flowApi";
import { handleDNAError } from "@shared/utils/errorHandler";
import { BadRequestError, InternalServerError, Logger } from "@gmnsrv/common";

@Service()
export class flowSvc {
  // Get Flow
  async getFlow(flowId: string): Promise<FlowObject> {
    const url = getFlowsUrl(flowId);
    Logger.info(`Inventory [flowSvc: getFlow] - flowId: ${flowId} and url: ${url} `);

    try {
      const { client } = await ApiClientSingleton.getInstance();
      const { meta, data }: FlowInfo = await client.get(url);
      Logger.info("Inventory [flowSvc: getFlow] - meta: " + JSON.stringify(meta));
      return data[0];
    } catch (error) {
      Logger.error("Inventory [flowSvc: getFlow] - Error getting a Flow: " + JSON.stringify(error));
      throw error;
    }
  }

  // Update Flow
  async updateFlow(flowId: string, flowPayload: FlowPayload): Promise<Meta> {
    const comingFrom = "Inventory [FlowSvc: updateFlow]";
    const url = getFlowsUrl(flowId);
    Logger.info(`${comingFrom} - url: ${url}`);

    try {
      const { client } = await ApiClientSingleton.getInstance();
      const response: FlowResponse = await client.put(url, flowPayload);
      Logger.info(`${comingFrom} - FlowResponse: ${JSON.stringify(response)}`);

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
