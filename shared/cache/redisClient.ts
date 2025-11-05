import Redis from "ioredis";
import { Logger } from "@gmnsrv/common";

/**
 * api/shared/cache/redisClient.ts
 * Redis Client/connection Setup - supports both local Redis and AWS ElasticCache
 * Singleton pattern with Redis/ElasticCache support
 * Automatic retry strategy
 * Connection monitoring & health checks, Error handling
 * TLS support for production
 */

export class RedisClient {
  private static instance: Redis;

  static getInstance(): Redis {
    if (!RedisClient.instance) {
      const nodeEnv = process.env.NODE_ENV;
      const isModel = nodeEnv === "model";
      const isProduction = nodeEnv === "production";
      const useElasticCache = isModel || isProduction;

      Logger.info(`RedisClient - Initializing: NODE_ENV=${nodeEnv}, useElasticCache=${useElasticCache}`);

      if (useElasticCache) {
        RedisClient.instance = RedisClient.createElasticCacheConnection();
      } else {
        RedisClient.instance = RedisClient.createLocalConnection();
      }
    }

    return RedisClient.instance;
  }

  private static createLocalConnection(): Redis {
    Logger.info("RedisClient - Creating LOCAL Redis connection");

    const options = {
      host: process.env.REDIS_HOST || "localhost",
      port: parseInt(process.env.REDIS_PORT || "6379"),
      password: process.env.REDIS_PASSWORD, // Optional for local
      db: parseInt(process.env.REDIS_DB || "0"),
      maxRetriesPerRequest: 3,
      lazyConnect: true,
      retryStrategy: (times: number) => {
        const delay = Math.min(times * 50, 2000);
        return delay;
      },
    };

    Logger.info(`RedisClient - Local connection to ${options.host}:${options.port}`);

    const redis = new Redis(options);
    RedisClient.setupEventHandlers(redis, "Local Redis");
    return redis;
  }

  private static createElasticCacheConnection(): Redis {
    Logger.info("RedisClient - Creating ElasticCache connection");

    // Get values from environment variables (populated by configmap in deployment)
    const host = process.env.REDIS_HOST;
    const port = parseInt(process.env.REDIS_PORT || "6379");
    const password = process.env.REDIS_PASSWORD; // This comes from configmap REDIS_AUTH_TOKEN
    const tlsEnabled = process.env.REDIS_TLS_ENABLED === "true";

    if (!host) {
      throw new Error("REDIS_HOST is required for ElasticCache connection");
    }

    if (!password) {
      throw new Error("REDIS_PASSWORD is required for ElasticCache connection");
    }

    const options = {
      host: host,
      port: port,
      password: password,
      family: 4, // Force IPv4
      maxRetriesPerRequest: 5,
      lazyConnect: true,
      enableReadyCheck: true,
      enableOfflineQueue: true,
      connectTimeout: 20000,
      commandTimeout: 10000,
      retryStrategy: (times: number) => {
        if (times > 5) {
          Logger.error("RedisClient - Max retries reached");
          return null;
        }
        const delay = Math.min(times * 100, 3000);
        Logger.info(`RedisClient - Retry attempt ${times}, delay: ${delay}ms`);
        return delay;
      },
      reconnectOnError: (err: Error) => {
        const targetError = "READONLY";
        if (err.message.includes(targetError)) {
          Logger.warn("RedisClient - READONLY error, reconnecting...");
          return true;
        }
        return false;
      },
    };

    // Add TLS configuration if enabled
    if (tlsEnabled) {
      (options as any).tls = {
        rejectUnauthorized: true,
        checkServerIdentity: () => undefined, // AWS manages certificates
      };
      Logger.info("RedisClient - TLS enabled for in-transit encryption");
    }

    Logger.info(`RedisClient - ElasticCache connection to ${host}:${port} (TLS: ${tlsEnabled})`);

    const redis = new Redis(options);
    RedisClient.setupEventHandlers(redis, "ElasticCache");
    return redis;
  }

  private static setupEventHandlers(redis: Redis, connectionName: string): void {
    redis.on("connect", () => {
      Logger.info(`${connectionName} - Connected successfully`);
    });

    redis.on("ready", () => {
      Logger.info(`${connectionName} - Ready to accept commands`);
    });

    redis.on("error", (error) => {
      Logger.error(`${connectionName} - Connection error:`, error);
      // Don't throw here, let ioredis handle retries
    });

    redis.on("close", () => {
      Logger.warn(`${connectionName} - Connection closed`);
    });

    redis.on("reconnecting", (delay: number) => {
      Logger.info(`${connectionName} - Reconnecting in ${delay}ms`);
    });

    redis.on("end", () => {
      Logger.warn(`${connectionName} - Connection ended`);
    });
  }

  static async disconnect(): Promise<void> {
    if (RedisClient.instance) {
      try {
        await RedisClient.instance.quit();
        Logger.info("RedisClient - Disconnected");
      } catch (error) {
        Logger.error("RedisClient - Error during disconnect:", error);
      }
    }
  }

  // Health check method
  static async healthCheck(): Promise<boolean> {
    try {
      if (!RedisClient.instance) {
        return false;
      }
      const result = await RedisClient.instance.ping();
      return result === "PONG";
    } catch (error) {
      Logger.error("RedisClient - Health check failed:", error);
      return false;
    }
  }
}
