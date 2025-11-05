// api/health/healthController.ts
// health check controller to verify connections

import { Service } from "typedi";
import { Get, JsonController } from "routing-controllers";
import { mongoConnection } from "@app/database/mongodb";
import { redisConnection } from "@app/database/redis";
import { Logger } from "@gmnsrv/common";

@JsonController("/health")
@Service()
export class HealthController {
  @Get("/")
  async getHealth(): Promise<any> {
    const comingFrom = "getHealth";
    const health = {
      status: "healthy",
      timestamp: new Date().toISOString(),
      services: {
        mongodb: await this.checkMongoDB(),
        redis: await this.checkRedis(),
      },
    };

    // Determine overall health
    if (health.services.mongodb.status === "unhealthy" || health.services.redis.status === "unhealthy") {
      health.status = "unhealthy";
    }

    Logger.info(`${comingFrom} - Determine overall health: ${JSON.stringify(health)}`);
    return health;
  }

  @Get("/mongodb")
  async checkMongoDB(): Promise<any> {
    const comingFrom = "checkMongoDB";

    try {
      const result = await mongoConnection.healthCheck();
      Logger.info(`${comingFrom} - result: ${JSON.stringify(result)}`);
      return result;
    } catch (error: any) {
      Logger.error(`${comingFrom} - Error: ${error.message}`);
      return {
        status: "unhealthy",
        error: error.message,
        timestamp: new Date().toISOString(),
      };
    }
  }

  @Get("/redis")
  async checkRedis(): Promise<any> {
    const comingFrom = "checkRedis";

    try {
      const result = await redisConnection.healthCheck();
      Logger.info(`${comingFrom} - result: ${JSON.stringify(result)}`);
      return result;
    } catch (error: any) {
      Logger.error(`${comingFrom} - Error: ${error.message}`);
      return {
        status: "unhealthy",
        error: error.message,
        timestamp: new Date().toISOString(),
      };
    }
  }
}
