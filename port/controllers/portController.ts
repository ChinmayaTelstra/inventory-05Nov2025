import { Service } from "typedi";
import { Body, Get, JsonController, OnUndefined, Put, QueryParam, Req } from "routing-controllers";
import { portSvc } from "@port/services/portSvc";
import { CachedPortSvc } from "@port/services/cachedPortSvc";
import { PortPayload } from "@port/models/iPort";
import { URL_INFO } from "@port/portApi";
import { EnhancedLogger, LogContext } from "@shared/utils/loggerUtils";

@JsonController(URL_INFO.contextPath)
@Service()
export class PortController {
  constructor(
    public _portSvc: portSvc,
    private cachedPortSvc: CachedPortSvc,
  ) {}

  @Get("/getPort")
  public async getPort(
    @QueryParam("id") portId: string,
    @QueryParam("refresh") refresh?: boolean,
    @Req() request?: any,
  ): Promise<any> {
    const context: LogContext = {
      service: "PortController",
      method: "getPort",
      portId,
      requestId: request?.headers?.["x-request-id"],
    };

    const metrics = EnhancedLogger.startTimer("getPort", context);

    try {
      EnhancedLogger.logRequest(context, { refresh });

      const resp = refresh
        ? await this.cachedPortSvc.refreshPortData(portId)
        : await this.cachedPortSvc.getPort(portId);

      EnhancedLogger.endTimer(metrics, true);
      EnhancedLogger.logResponse(context, true);

      return Promise.resolve(resp);
    } catch (error) {
      EnhancedLogger.endTimer(metrics, false);
      EnhancedLogger.logError(error, context);
      return Promise.reject(error);
    }
  }

  @Put("/updatePort")
  @OnUndefined(404)
  public async updatePort(@QueryParam("id") portId: string, @Body() portPayload: PortPayload, @Req() request?: any) {
    const finalPortId = portId || portPayload?.id || portPayload?.params?.id;

    const context: LogContext = {
      service: "PortController",
      method: "updatePort",
      portId: finalPortId,
      requestId: request?.headers?.["x-request-id"],
    };

    const metrics = EnhancedLogger.startTimer("updatePort", context);

    try {
      // Validate port ID
      if (!finalPortId) {
        const errorMsg = "Port ID is missing in both query parameter and request body";
        EnhancedLogger.logError(new Error(errorMsg), context, {
          availableIds: {
            queryParam: portId,
            bodyId: portPayload?.id,
            bodyParamsId: portPayload?.params?.id,
          },
        });
        throw new Error(errorMsg);
      }

      EnhancedLogger.logRequest(context, {
        payloadKeys: Object.keys(portPayload || {}),
        payloadSize: JSON.stringify(portPayload).length,
      });

      const resp = await this._portSvc.updatePort(finalPortId, portPayload);

      const success = resp.status === "200";
      EnhancedLogger.endTimer(metrics, success);
      EnhancedLogger.logResponse(context, success, { status: resp.status });

      if (!success) {
        return {
          status: "error",
          message: resp.message,
          details: resp.details,
        };
      }

      return resp;
    } catch (error: any) {
      EnhancedLogger.endTimer(metrics, false);
      EnhancedLogger.logError(error, context, {
        payloadKeys: Object.keys(portPayload || {}),
        requestUrl: request?.url,
      });

      return {
        status: "error",
        message: error.message,
        details: error.details || "Unexpected error",
      };
    }
  }
}
