import { Logger } from "@gmnsrv/common";

/**
 * api/shared/utils/loggerUtils.ts
 * TODO - Move this logging Utility to common module
 */

export interface LogContext {
  service: string;
  method: string;
  chassisId?: string;
  slotId?: string;
  portId?: string;
  flowId?: string;
  requestId?: string;
  userId?: string;
}

export interface PerformanceMetrics {
  startTime: number;
  operation: string;
  context: LogContext;
}

export class EnhancedLogger {
  private static isVerboseMode = process.env.LOG_VERBOSE === "true";
  private static isDevelopment = process.env.NODE_ENV === "development";
  private static verboseServices = process.env.LOG_VERBOSE_SERVICES?.split(",") || [];
  private static slowRequestThreshold = parseInt(process.env.SLOW_REQUEST_THRESHOLD || "1000");

  // Check if verbose logging is enabled for a specific service
  private static isServiceVerbose(serviceName: string): boolean {
    return this.isVerboseMode || this.verboseServices.includes(serviceName);
  }

  // Performance tracking
  static startTimer(operation: string, context: LogContext): PerformanceMetrics {
    return {
      startTime: Date.now(),
      operation,
      context,
    };
  }

  static endTimer(metrics: PerformanceMetrics, success: boolean = true): void {
    const duration = Date.now() - metrics.startTime;
    const { operation, context } = metrics;
    const logLevel = success ? "info" : "warn";

    Logger[logLevel](`${context.service}[${context.method}] - ${operation} completed in ${duration}ms`, {
      duration,
      operation,
      success,
      portId: context.portId,
      requestId: context.requestId,
    });

    // Check for slow operations
    this.logSlowOperation(metrics, duration);
  }

  // Request/Response logging
  static logRequest(context: LogContext, data?: any): void {
    const shouldLogVerbose = this.isServiceVerbose(context.service);

    Logger.info(`${context.service}[${context.method}] - Request started`, {
      portId: context.portId,
      requestId: context.requestId,
      ...(shouldLogVerbose && data && { requestData: data }),
    });
  }

  static logResponse(context: LogContext, success: boolean, data?: any): void {
    const logLevel = success ? "info" : "error";
    const shouldLogVerbose = this.isServiceVerbose(context.service);

    Logger[logLevel](`${context.service}[${context.method}] - Request ${success ? "completed" : "failed"}`, {
      success,
      portId: context.portId,
      requestId: context.requestId,
      ...(shouldLogVerbose && data && { responseData: data }),
    });
  }

  // Cache operations
  static logCacheOperation(
    operation: "HIT" | "MISS" | "SET",
    tier: "Redis" | "MongoDB" | "API",
    portId: string,
    duration?: number,
  ): void {
    Logger.info(`Cache ${operation} - ${tier}`, {
      operation,
      tier,
      portId,
      ...(duration && { duration }),
    });
  }

  // Error logging with context
  static logError(error: any, context: LogContext, additionalInfo?: any): void {
    Logger.error(`${context.service}[${context.method}] - Error occurred`, {
      errorName: error.constructor.name,
      errorMessage: error.message,
      errorStatus: error.status || error.response?.status,
      portId: context.portId,
      requestId: context.requestId,
      ...(this.isDevelopment && { errorStack: error.stack }),
      ...(additionalInfo && { additionalInfo }),
    });
  }

  // DNA API specific logging
  static logDNAApiCall(method: string, url: string, context: LogContext): void {
    const shouldLogVerbose = this.isServiceVerbose(context.service);

    if (shouldLogVerbose) {
      Logger.info(`${context.service}[${context.method}] - DNA API ${method} call`, {
        method,
        url,
        portId: context.portId,
        requestId: context.requestId,
      });
    }
  }

  // Debug logging (only in development or verbose mode for specific services)
  static debug(message: string, context: LogContext, data?: any): void {
    const shouldLogVerbose = this.isDevelopment || this.isServiceVerbose(context.service);

    if (shouldLogVerbose) {
      Logger.debug(`${context.service}[${context.method}] - ${message}`, {
        portId: context.portId,
        requestId: context.requestId,
        ...(data && { debugData: data }),
      });
    }
  }

  // Performance logging with threshold checking
  static logSlowOperation(metrics: PerformanceMetrics, actualDuration: number): void {
    if (actualDuration > this.slowRequestThreshold) {
      Logger.warn(`${metrics.context.service}[${metrics.context.method}] - Slow operation detected`, {
        operation: metrics.operation,
        duration: actualDuration,
        threshold: this.slowRequestThreshold,
        portId: metrics.context.portId,
        requestId: metrics.context.requestId,
      });
    }
  }
}
