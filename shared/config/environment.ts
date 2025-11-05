// api/shared/config/environment.ts
// environment configuration helper

interface AppConfig {
  app: {
    nodeEnv: string;
    port: number;
    apiRoot: string;
    version: string;
  };
  logging: {
    level: string;
    verbose: boolean;
    verboseServices: string[];
    enablePerformanceLogging: boolean;
    slowRequestThreshold: number;
  };
  security: {
    corsOrigins: string[];
    rateLimitWindowMs: number;
    rateLimitMaxRequests: number;
    maxRequestSizeBytes: number;
  };
  cache: {
    defaultTtlSeconds: number;
    redisHost?: string;
    redisPort?: number;
    redisPassword?: string;
  };
  monitoring: {
    enableHealthChecks: boolean;
    healthCheckInterval: number;
    enableMetrics: boolean;
  };
}

const getEnvironmentConfig = (): AppConfig => {
  return {
    app: {
      nodeEnv: process.env.NODE_ENV || "development",
      port: parseInt(process.env.PORT || "3000"),
      apiRoot: process.env.API_ROOT || "/api",
      version: process.env.APP_VERSION || "1.0.0",
    },
    logging: {
      level: process.env.LOG_LEVEL || "info",
      verbose: process.env.LOG_VERBOSE === "true",
      verboseServices: process.env.LOG_VERBOSE_SERVICES?.split(",") || [],
      enablePerformanceLogging: process.env.ENABLE_PERFORMANCE_LOGGING !== "false",
      slowRequestThreshold: parseInt(process.env.SLOW_REQUEST_THRESHOLD || "1000"),
    },
    security: {
      corsOrigins: process.env.CORS_ORIGINS?.split(",") || ["*"],
      rateLimitWindowMs: parseInt(process.env.RATE_LIMIT_WINDOW_MS || "900000"), // 15 minutes
      rateLimitMaxRequests: parseInt(process.env.RATE_LIMIT_MAX_REQUESTS || "100"),
      maxRequestSizeBytes: parseInt(process.env.MAX_REQUEST_SIZE_BYTES || "10485760"), // 10MB
    },
    cache: {
      defaultTtlSeconds: parseInt(process.env.CACHE_DEFAULT_TTL || "300"), // 5 minutes
      redisHost: process.env.REDIS_HOST,
      redisPort: parseInt(process.env.REDIS_PORT || "6379"),
      redisPassword: process.env.REDIS_PASSWORD,
    },
    monitoring: {
      enableHealthChecks: process.env.ENABLE_HEALTH_CHECKS !== "false",
      healthCheckInterval: parseInt(process.env.HEALTH_CHECK_INTERVAL || "30000"), // 30 seconds
      enableMetrics: process.env.ENABLE_METRICS !== "false",
    },
  };
};

export const environmentConfig = getEnvironmentConfig();

// Environment-specific configurations
export const isProduction = environmentConfig.app.nodeEnv === "production";
export const isDevelopment = environmentConfig.app.nodeEnv === "development";
export const isTest = environmentConfig.app.nodeEnv === "test";

// Validation helper
export const validateEnvironment = (): { valid: boolean; errors: string[] } => {
  const errors: string[] = [];

  // Required environment variables in production
  if (isProduction) {
    const requiredVars = ["API_ROOT", "REDIS_HOST", "REDIS_PASSWORD"];

    for (const varName of requiredVars) {
      if (!process.env[varName]) {
        errors.push(`Missing required environment variable: ${varName}`);
      }
    }
  }

  // Validate port range
  if (environmentConfig.app.port < 1 || environmentConfig.app.port > 65535) {
    errors.push("PORT must be between 1 and 65535");
  }

  // Validate log level
  const validLogLevels = ["error", "warn", "info", "debug"];
  if (!validLogLevels.includes(environmentConfig.logging.level)) {
    errors.push(`LOG_LEVEL must be one of: ${validLogLevels.join(", ")}`);
  }

  return {
    valid: errors.length === 0,
    errors,
  };
};

// Example .env files content
export const exampleEnvironmentFiles = {
  production: `
# Production Environment
NODE_ENV=production
PORT=3000
API_ROOT=/api
APP_VERSION=1.0.0

# Logging
LOG_LEVEL=info
LOG_VERBOSE=false
ENABLE_PERFORMANCE_LOGGING=true
SLOW_REQUEST_THRESHOLD=2000

# Security
CORS_ORIGINS=https://yourdomain.com,https://admin.yourdomain.com
RATE_LIMIT_WINDOW_MS=900000
RATE_LIMIT_MAX_REQUESTS=100
MAX_REQUEST_SIZE_BYTES=10485760

# Cache
CACHE_DEFAULT_TTL=300
REDIS_HOST=your-redis-host
REDIS_PORT=6379
REDIS_PASSWORD=your-redis-password

# Monitoring
ENABLE_HEALTH_CHECKS=true
HEALTH_CHECK_INTERVAL=30000
ENABLE_METRICS=true
`,
  development: `
# Development Environment
NODE_ENV=development
PORT=3000
API_ROOT=/api
APP_VERSION=1.0.0-dev

# Logging (Verbose for debugging)
LOG_LEVEL=debug
LOG_VERBOSE=true
LOG_VERBOSE_SERVICES=PortSvc,CachedPortSvc,PortController
ENABLE_PERFORMANCE_LOGGING=true
SLOW_REQUEST_THRESHOLD=1000

# Security (Relaxed for development)
CORS_ORIGINS=*
RATE_LIMIT_WINDOW_MS=900000
RATE_LIMIT_MAX_REQUESTS=1000
MAX_REQUEST_SIZE_BYTES=52428800

# Cache
CACHE_DEFAULT_TTL=60
REDIS_HOST=localhost
REDIS_PORT=6379
REDIS_PASSWORD=

# Monitoring
ENABLE_HEALTH_CHECKS=true
HEALTH_CHECK_INTERVAL=10000
ENABLE_METRICS=true
`,
  test: `
# Test Environment
NODE_ENV=test
PORT=0
API_ROOT=/api
APP_VERSION=1.0.0-test

# Logging (Minimal for tests)
LOG_LEVEL=error
LOG_VERBOSE=false
ENABLE_PERFORMANCE_LOGGING=false
SLOW_REQUEST_THRESHOLD=5000

# Security
CORS_ORIGINS=*
RATE_LIMIT_WINDOW_MS=60000
RATE_LIMIT_MAX_REQUESTS=1000
MAX_REQUEST_SIZE_BYTES=10485760

# Cache (In-memory for tests)
CACHE_DEFAULT_TTL=10
REDIS_HOST=
REDIS_PORT=6379
REDIS_PASSWORD=

# Monitoring (Disabled for tests)
ENABLE_HEALTH_CHECKS=false
HEALTH_CHECK_INTERVAL=60000
ENABLE_METRICS=false
`,
};
