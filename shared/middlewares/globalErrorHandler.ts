/**
 * inventory/api/shared/middlewares/globalErrorHandler.ts - Centralized global error middleware
 * routing-controllers supports a global error handler
 * This is designed as a routing-controllers middleware, not a native Express middleware.
 * Aim: Enable all controllers to get consistent JSON error responses automatically
 * Avoid adding HttpError in each controller
 * Register it in app.ts (the main bootstrap under inventory/api/app.ts)
 */

import { Service } from "typedi";
import { Middleware, ExpressErrorMiddlewareInterface } from "routing-controllers";
import { HttpError as CommonHttpError, Logger } from "@gmnsrv/common";

@Service()
@Middleware({ type: "after" })
export class GlobalErrorHandler implements ExpressErrorMiddlewareInterface {
  error(error: any, req: any, res: any, next: (err?: any) => any) {
    const isCustom = error instanceof CommonHttpError;

    Logger.error(
      `[GlobalErrorHandler] - ${error?.message || error} - Details: ${
        JSON.stringify(error?.details, null, 2) || "none"
      }`,
    );

    if (isCustom) {
      // HttpError already has proper structure
      return res.status(error?.statusCode || 500).json({
        success: false,
        message: error?.message || null,
        details: error?.details || null,
        error: {
          status: error.statusCode,
          message: error.opts?.detail,
          details: error.details || null,
        },
        data: null,
        timestamp: new Date().toISOString(),
      });
    }

    // Fallback for generic or unexpected errors
    return res.status(error?.statusCode || 500).json({
      error: {
        status: error?.statusCode || 500,
        message: error?.message || "Internal Server Error",
        details: error?.details || null,
      },
      data: null,
      timestamp: new Date().toISOString(),
    });
  }
}
