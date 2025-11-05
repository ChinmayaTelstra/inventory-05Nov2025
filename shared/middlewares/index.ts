// api/shared/middlewares/index.ts

import { Request, Response, NextFunction } from "express";
import { EnhancedLogger, LogContext } from "@shared/utils/loggerUtils";

// Request ID Middleware
export const requestIdMiddleware = (req: Request, res: Response, next: NextFunction) => {
  const requestId =
    (req.headers["x-request-id"] as string) || `${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;

  req.headers["x-request-id"] = requestId;
  res.setHeader("x-request-id", requestId);

  res.locals.requestContext = {
    requestId,
    startTime: Date.now(),
    method: req.method,
    url: req.url,
    userAgent: req.headers["user-agent"],
    ip: req.ip,
  };

  next();
};

// Performance Logging Middleware
export const performanceMiddleware = (req: Request, res: Response, next: NextFunction) => {
  const startTime = Date.now();

  res.on("finish", () => {
    const duration = Date.now() - startTime;
    const context: LogContext = {
      service: "HTTP",
      method: req.method,
      requestId: req.headers["x-request-id"] as string,
    };

    // Log slow requests (>1000ms) as warnings
    if (duration > 1000) {
      EnhancedLogger.logError(new Error("Slow request detected"), context, {
        url: req.url,
        duration,
        statusCode: res.statusCode,
        threshold: 1000,
      });
    } else {
      EnhancedLogger.debug(`${req.method} ${req.url}`, context, {
        duration,
        statusCode: res.statusCode,
        responseSize: res.get("content-length"),
      });
    }
  });

  next();
};

// Security Headers Middleware
export const securityHeadersMiddleware = (req: Request, res: Response, next: NextFunction) => {
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader("X-Frame-Options", "DENY");
  res.setHeader("X-XSS-Protection", "1; mode=block");
  res.setHeader("Strict-Transport-Security", "max-age=31536000; includeSubDomains");
  res.removeHeader("X-Powered-By");
  next();
};

// Rate Limiting Middleware (Simple in-memory implementation)
interface RateLimitEntry {
  count: number;
  resetTime: number;
}

const rateLimitStore = new Map<string, RateLimitEntry>();

export const rateLimitMiddleware = (
  windowMs: number = 15 * 60 * 1000, // 15 minutes
  maxRequests: number = 100,
) => {
  return (req: Request, res: Response, next: NextFunction) => {
    const identifier = req.ip || "unknown";
    const now = Date.now();

    let entry = rateLimitStore.get(identifier);

    if (!entry || now > entry.resetTime) {
      entry = {
        count: 1,
        resetTime: now + windowMs,
      };
      rateLimitStore.set(identifier, entry);
      return next();
    }

    entry.count++;

    if (entry.count > maxRequests) {
      const context: LogContext = {
        service: "RateLimit",
        method: req.method,
        requestId: req.headers["x-request-id"] as string,
      };

      EnhancedLogger.logError(new Error("Rate limit exceeded"), context, {
        ip: req.ip,
        url: req.url,
        count: entry.count,
        limit: maxRequests,
        resetTime: new Date(entry.resetTime).toISOString(),
      });

      res.status(429).json({
        status: "error",
        message: "Too many requests",
        retryAfter: Math.ceil((entry.resetTime - now) / 1000),
        requestId: req.headers["x-request-id"],
      });
      return;
    }

    next();
  };
};

// Cache Response Middleware
export const cacheResponseMiddleware = (cacheDuration: number = 300) => {
  return (req: Request, res: Response, next: NextFunction) => {
    if (req.method === "GET") {
      res.setHeader("Cache-Control", `public, max-age=${cacheDuration}`);
    } else {
      res.setHeader("Cache-Control", "no-cache, no-store, must-revalidate");
    }
    next();
  };
};

// Request Size Limit Middleware
export const requestSizeLimitMiddleware = (maxSizeBytes: number = 10 * 1024 * 1024) => {
  return (req: Request, res: Response, next: NextFunction) => {
    const contentLength = parseInt(req.headers["content-length"] || "0");

    if (contentLength > maxSizeBytes) {
      const context: LogContext = {
        service: "RequestSizeLimit",
        method: req.method,
        requestId: req.headers["x-request-id"] as string,
      };

      EnhancedLogger.logError(new Error("Request size limit exceeded"), context, {
        contentLength,
        maxSize: maxSizeBytes,
        url: req.url,
      });

      res.status(413).json({
        status: "error",
        message: "Request entity too large",
        maxSize: maxSizeBytes,
        currentSize: contentLength,
        requestId: req.headers["x-request-id"],
      });
      return;
    }

    next();
  };
};

// Health Check Data Provider
export const getHealthCheckData = () => {
  return {
    status: "healthy",
    timestamp: new Date().toISOString(),
    environment: process.env.NODE_ENV,
    version: process.env.APP_VERSION || "1.0.0",
    uptime: process.uptime(),
    memory: process.memoryUsage(),
    cpu: process.cpuUsage(),
    // Add more health indicators as needed
    dependencies: {
      // TODO: Add actual dependency health checks
      database: "connected",
      cache: "connected",
      externalAPI: "connected",
    },
  };
};

// Cleanup rate limit store periodically
setInterval(
  () => {
    const now = Date.now();
    for (const [key, entry] of rateLimitStore.entries()) {
      if (now > entry.resetTime) {
        rateLimitStore.delete(key);
      }
    }
  },
  5 * 60 * 1000,
); // Clean every 5 minutes
