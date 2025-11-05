import { Service } from "typedi";
import { Body, Get, JsonController, OnUndefined, Put, QueryParam } from "routing-controllers";
import { flowSvc } from "@flow/services/flowSvc";
import { FlowPayload } from "@flow/models/iFlow";
import { URL_INFO } from "@flow/flowApi";
import { Logger } from "@gmnsrv/common";

@JsonController(URL_INFO.contextPath)
@Service()
export class FlowController {
  constructor(public _flowSvc: flowSvc) {}

  @Get("/getFlow")
  @OnUndefined(404)
  public async getFlow(@QueryParam("id") flowId: string): Promise<any> {
    try {
      const resp = await this._flowSvc.getFlow(flowId);
      Logger.silly(`Inventory [FlowController: getFlow] - Response for flowId: ${flowId} - ${resp} `);
      return Promise.resolve(resp);
    } catch (error) {
      Logger.error("Inventory [FlowController: getFlow] - Error getting the Flow details: " + JSON.stringify(error));
      return Promise.reject(error);
    }
  }

  @Put("/updateFlow")
  @OnUndefined(404)
  public async updateFlow(@QueryParam("id") flowId: string, @Body() flowPayload: FlowPayload): Promise<any> {
    const comingFrom = "Inventory [FlowController: updateFlow]";
    try {
      const finalFlowId = flowId || flowPayload?.id || flowPayload?.params?.id;

      Logger.info(`${comingFrom} - flowId: ${flowId} - flowPayloadId: ${flowPayload?.id} 
			- flowPayloadParamId: ${flowPayload?.params?.id} - finalFlowId: ${finalFlowId} `);

      if (!finalFlowId) {
        Logger.error(`${comingFrom} - Flow Id  ${finalFlowId} is missing in both query and body!`);
        throw new Error(`${comingFrom} - Flow ID is missing in both query and body!`);
      }

      const resp = await this._flowSvc.updateFlow(finalFlowId, flowPayload);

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
}
