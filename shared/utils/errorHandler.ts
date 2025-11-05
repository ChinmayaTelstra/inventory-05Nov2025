// api/shared/utils/errorHandler.ts
// Handles API errors from DNA API responses.
// TODO - Move this logging Utility to common module

import { BadRequestError, InternalServerError, Logger } from "@gmnsrv/common";

// Extracts meaningful error messages and throws appropriate exceptions
export const handleDNAError = (error: any, comingFrom: string) => {
  Logger.error(`Inventory [${comingFrom}] - Error: ${JSON.stringify(error)}`);

  // CASE 1: DNA API response contains an `error` object
  if (error.response?.data?.error) {
    const { status, message, details } = error.response.data.error;
    Logger.error(`Inventory [${comingFrom}] - status: ${status}, message: ${message}, details: ${details}`);

    throw new BadRequestError(
      message || "Unknown error from DNA",
      undefined,
      comingFrom,
      details || "",
      status || "400",
    );
  }

  // CASE 2: DNA API response contains top-level `status`, `message`, `details`
  if (error.response?.data?.status && error.response?.data?.message) {
    const { status, message, details } = error.response.data;
    Logger.error(`Inventory [${comingFrom}] - status: ${status}, message: ${message}, details: ${details}`);

    throw new InternalServerError(message, undefined, comingFrom, details || "", status || "500");
  }

  // CASE 3: DNA API returned an HTML error response
  if (typeof error.response?.data === "string" && error.response.data.includes("<html>")) {
    const extractedMessage = "DNA returned an HTML error response. Please check logs for details.";
    throw new InternalServerError(extractedMessage, undefined, comingFrom, error.response.data);
  }

  // CASE 4: Generic fallback error handling
  throw new InternalServerError("Unknown error occurred", undefined, comingFrom, JSON.stringify(error));
};
