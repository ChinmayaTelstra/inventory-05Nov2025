import express, { Request, Response, NextFunction, json, urlencoded } from "express";
import { useContainer as routingContainer, useExpressServer } from "routing-controllers";
import "reflect-metadata";
import Container from "typedi";
import { config } from "@app/config";
import { morganMiddleware } from "@gmnsrv/common";
import { EnhancedLogger, LogContext } from "@shared/utils/loggerUtils";

/*
 * inventory/api/app.ts - Main bootstrap
 */

const environment = process.env.NODE_ENV || config.app.nodeEnv;
const app = express();
const baseDir = __dirname;

// Application Context for Logging
const appContext: LogContext = {
  service: "App",
  method: "initialization",
};

EnhancedLogger.logRequest(appContext, {
  environment,
  baseDir,
  nodeVersion: process.version,
  platform: process.platform,
});

app.disable("x-powered-by");
app.set("trust proxy", true);

// Middleware SetUp (Registration)

// 1. Request ID Middleware (First middleware for request tracking)
app.use((req: Request, res: Response, next: NextFunction) => {
  const requestId =
    (req.headers["x-request-id"] as string) || `${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;

  req.headers["x-request-id"] = requestId;
  res.setHeader("x-request-id", requestId);

  // Add request context to locals for controllers to access
  res.locals.requestContext = {
    requestId,
    startTime: Date.now(),
    method: req.method,
    url: req.url,
    userAgent: req.headers["user-agent"],
    ip: req.ip,
  };

  next();
});

// 2. Request Logging Middleware (Replace console.log)
app.use((req: Request, res: Response, next: NextFunction) => {
  const requestContext: LogContext = {
    service: "Express",
    method: req.method,
    requestId: req.headers["x-request-id"] as string,
  };

  // Log request start
  EnhancedLogger.debug(`${req.method} ${req.url}`, requestContext, {
    userAgent: req.headers["user-agent"],
    contentLength: req.headers["content-length"],
    contentType: req.headers["content-type"],
  });

  // Log response end
  const originalSend = res.send;
  res.send = function (data) {
    const duration = Date.now() - res.locals.requestContext.startTime;

    EnhancedLogger.debug(`${req.method} ${req.url} completed`, requestContext, {
      statusCode: res.statusCode,
      duration,
      responseSize: data ? data.length : 0,
    });

    return originalSend.call(this, data);
  };

  next();
});

// 3. Health Check Endpoints (Before other routes)
app.get("/health", (req: Request, res: Response) => {
  const healthContext: LogContext = {
    service: "HealthCheck",
    method: "GET",
    requestId: req.headers["x-request-id"] as string,
  };

  try {
    const healthData = {
      status: "healthy",
      timestamp: new Date().toISOString(),
      environment,
      version: process.env.APP_VERSION || "1.0.0",
      uptime: process.uptime(),
      memory: process.memoryUsage(),
      requestId: req.headers["x-request-id"],
    };

    EnhancedLogger.debug("Health check requested", healthContext);
    res.status(200).json(healthData);
  } catch (error) {
    EnhancedLogger.logError(error, healthContext);
    res.status(503).json({
      status: "unhealthy",
      timestamp: new Date().toISOString(),
      error: "Health check failed",
    });
  }
});

// 4. Ready Check (for Kubernetes readiness probe)
app.get("/ready", (req: Request, res: Response) => {
  // Add checks for database connectivity, cache availability, etc.
  const readyContext: LogContext = {
    service: "ReadinessCheck",
    method: "GET",
    requestId: req.headers["x-request-id"] as string,
  };

  try {
    // TODO: Add actual readiness checks (database, cache, external APIs)
    const isReady = true; // Replace with actual checks

    if (isReady) {
      res.status(200).json({
        status: "ready",
        timestamp: new Date().toISOString(),
      });
    } else {
      throw new Error("Service not ready");
    }
  } catch (error) {
    EnhancedLogger.logError(error, readyContext);
    res.status(503).json({
      status: "not_ready",
      timestamp: new Date().toISOString(),
    });
  }
});

// 5. Body parsing middleware
app.use(urlencoded({ extended: false }));
app.use(json());

// 6. Morgan middleware for access logs
app.use(morganMiddleware);

// Dependency Injection Setup (Across the entire application)
routingContainer(Container);

// Routing Controllers SetUp
useExpressServer(app, {
  cors: {
    // Allows requests from all origins.
    // TODO: restrict only required domains
    origin: "*",
  },
  routePrefix: config.app.apiRoot,

  // Disables internal handler > Global GlobalErrorHandler takes effect
  defaultErrorHandler: false,

  // Auto-Discovery pattern for Controllers (Loads all Controllers from the directories and provides routing)
  controllers: [baseDir + "/**/controllers/*{.js,.ts}"],

  // Auto-discover middlewares from shared/middlewares
  middlewares: [baseDir + "/**/middlewares/*{.js,.ts}"],
});

export { app };
