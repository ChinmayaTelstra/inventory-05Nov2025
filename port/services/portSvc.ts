import { Service } from "typedi";
import { ApiClientSingleton } from "@app/apiClientSingleton";
import { Meta, PortDetails, PortInfo, PortPayload, PortResponse } from "@port/models/iPort";
import { getFlowsFromPortsUrl, getPortsUrl } from "@port/portApi";
import { handleDNAError } from "@shared/utils/errorHandler";
import { BadRequestError, InternalServerError } from "@gmnsrv/common";
import { EnhancedLogger, LogContext } from "@shared/utils/loggerUtils";

@Service()
export class portSvc {
  async getPort(portId: string): Promise<PortDetails> {
    const context: LogContext = {
      service: "PortSvc",
      method: "getPort",
      portId,
    };

    const metrics = EnhancedLogger.startTimer("DNA_API_GET", context);
    const url = getFlowsFromPortsUrl(portId);

    try {
      const { client } = await ApiClientSingleton.getInstance();

      EnhancedLogger.logDNAApiCall("GET", url, context);

      const { meta, data }: PortInfo = await client.get(url);

      EnhancedLogger.endTimer(metrics, true);
      EnhancedLogger.debug("GET response received", context, {
        metaStatus: meta.status,
        dataSize: JSON.stringify(data).length,
      });

      return data;
    } catch (error) {
      EnhancedLogger.endTimer(metrics, false);
      EnhancedLogger.logError(error, context, { url });
      throw error;
    }
  }

  async updatePort(portId: string, portPayload: PortPayload): Promise<Meta> {
    const context: LogContext = {
      service: "PortSvc",
      method: "updatePort",
      portId,
    };

    const metrics = EnhancedLogger.startTimer("DNA_API_PUT", context);
    const url = getPortsUrl(portId);

    try {
      const { client } = await ApiClientSingleton.getInstance();

      EnhancedLogger.logDNAApiCall("PUT", url, context);

      // Log request details in verbose mode only
      EnhancedLogger.debug("PUT request details", context, {
        url,
        payloadKeys: Object.keys(portPayload),
        payloadSize: JSON.stringify(portPayload).length,
      });

      const response: PortResponse = await client.put(url, portPayload);

      EnhancedLogger.endTimer(metrics, true);

      // Handle response cases
      if ("meta" in response) {
        EnhancedLogger.logResponse(context, true, {
          status: response.meta.status,
          message: response.meta.message,
        });
        return response.meta;
      }

      if ("error" in response) {
        const { status, message, details } = response.error;
        EnhancedLogger.logError(new Error(message), context, {
          status,
          details,
          responseType: "error_object",
        });

        throw new BadRequestError(
          message || "Bad Request",
          undefined,
          `${context.service}[${context.method}]`,
          details || "",
          status || "400",
        );
      }

      if ("status" in response && "message" in response && "details" in response) {
        const { status, message, details } = response;
        const statusNumber = parseInt(status, 10) || 500;

        EnhancedLogger.logError(new Error(message), context, {
          status,
          details,
          responseType: "direct_error",
        });

        if (statusNumber >= 500) {
          throw new InternalServerError(message, undefined, `${context.service}[${context.method}]`, details, status);
        } else {
          throw new BadRequestError(message, undefined, `${context.service}[${context.method}]`, details, status);
        }
      }

      // Unexpected response format
      EnhancedLogger.logError(new Error("Unexpected DNA response format"), context, {
        responseKeys: Object.keys(response || {}),
        responseType: "unexpected",
      });

      throw new InternalServerError(
        "Unexpected DNA response format",
        undefined,
        `${context.service}[${context.method}]`,
        `Response keys: ${Object.keys(response || {}).join(", ")}`,
      );
    } catch (error: any) {
      EnhancedLogger.endTimer(metrics, false);

      // Enhanced error logging with actionable information
      EnhancedLogger.logError(error, context, {
        url,
        httpStatus: error.response?.status,
        dnaErrorCode: error.response?.data?.error?.status,
        dnaErrorMessage: error.response?.data?.error?.message,
        isNetworkError: !error.response,
        isAuthError: error.response?.status === 401,
        isNotFoundError: error.response?.status === 404,
        debugSuggestions: this.getDebugSuggestions(error, portId),
      });

      handleDNAError(error, `${context.service}[${context.method}]`);
      throw error;
    }
  }

  private getDebugSuggestions(error: any, portId: string): string[] {
    const suggestions: string[] = [];

    if (error.response?.status === 401) {
      suggestions.push("Check DNA API authentication token");
    }

    if (error.response?.status === 404) {
      suggestions.push(`Verify port ${portId} exists in DNA`);
    }

    if (error.response?.status === 400) {
      suggestions.push("Validate request payload format");
      suggestions.push("Check if port is in PLANNED status (cannot be updated)");
    }

    if (!error.response) {
      suggestions.push("Check network connectivity to DNA API");
      suggestions.push("Verify DNA API service is running");
    }

    return suggestions;
  }
}
