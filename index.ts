import { app } from "./app";
import Container from "typedi";
import mongoose from "mongoose";
import { config } from "@app/config";
import { natsWrapper } from "@app/nats-wrapper";
import {
  EnhancedCacheServices,
  initializeEnhancedCachingServices,
  servicesInitialized,
} from "@app/initialization/enhanced-cache-services";
import { portSvc } from "@port/services/portSvc";
import { RedisCatalogCache } from "@shared/cache/redisCatalogCache";
import { catalogSvc } from "@catalog/services/catalogSvc";
import { equipmentSvc } from "@equipment/services/equipmentSvc";
import { CacheServices } from "@app/initialization/cacheServices";
import { CachedCatalogSvc } from "@catalog/services/cachedCatalogSvc";
import { RedisEquipmentCache } from "@shared/cache/redisEquipmentCache";
import { CachedEquipmentSvc } from "@equipment/services/cachedEquipmentSvc";
import { BadRequestError, JWT_KEY, Logger } from "@gmnsrv/common";
import { EnhancedExtractPortsSvc } from "@extractPorts/services/enhancedExtractPortsSvc";
import { CacheInvalidatedListener } from "@shared/events/listeners/cache-invalidated-listener";
import { PortDataExtractedListener } from "@shared/events/listeners/port-data-extracted-listener";
import { InventoryCacheInvalidatedListener } from "@shared/events/listeners/inventory-event-listeners";

/**
 * inventory/api/index.ts
 * Main entry point for the Inventory service
 *
 * INITIALIZATION ORDER:
 * 1. Enhanced Caching Services (Port Cache + NATS)
 * 2. Catalog Cache Services
 * 3. Equipment Cache Services
 * 4. TypeDI Container Registration
 * 5. Event Listeners Setup
 * 6. Graceful Shutdown Handlers
 * 7. Express Server Start
 */

// ============================================================================
// GLOBAL REFERENCES (for graceful shutdown)
// ============================================================================

let globalServices: EnhancedCacheServices | undefined;
let catalogCacheService: RedisCatalogCache | undefined;
let equipmentCacheService: RedisEquipmentCache | undefined;

// ============================================================================
// APPLICATION STARTUP
// ============================================================================

const start = async () => {
  const SERVER_PORT = process.env.SERVER_PORT || config.app.serverPort;
  const environment = process.env.NODE_ENV || config.app.nodeEnv;
  const comingFrom = "Inventory [Index]";

  // --------------------------------------------------------------------------
  // STEP 0: Validate Environment Variables
  // --------------------------------------------------------------------------

  const requiredEnvVars = ["NATS_CLIENT_ID", "NATS_URL", "NATS_CLUSTER_ID"];
  const missingEnvVars = requiredEnvVars.filter((envVar) => !process.env[envVar]);

  if (missingEnvVars.length > 0) {
    throw new BadRequestError(`${comingFrom} - Missing required environment variables: ${missingEnvVars.join(", ")}`);
  }
  if (environment !== "local") {
    if (!JWT_KEY) {
      throw new BadRequestError(`${comingFrom} - JWT_KEY must be defined in ${environment} environment`);
    }
  }

  try {
    // --------------------------------------------------------------------------
    // STEP 1: Initialize Enhanced Caching Services (Port Cache + NATS)
    // --------------------------------------------------------------------------

    Logger.info(`${comingFrom} - [1/7] Initializing Enhanced Caching Services with NATS`);
    globalServices = await initializeEnhancedCachingServices();
    Logger.info(`${comingFrom} - [1/7]  Enhanced caching services initialized successfully`);

    // --------------------------------------------------------------------------
    // STEP 2: Initialize Catalog Cache Services
    // --------------------------------------------------------------------------

    Logger.info(`${comingFrom} - [2/7] Initializing Catalog Cache Services`);
    catalogCacheService = new RedisCatalogCache();
    Logger.info(`${comingFrom} - [2/7]  Catalog cache services initialized successfully`);

    // --------------------------------------------------------------------------
    // STEP 3: Initialize Equipment Cache Services
    // --------------------------------------------------------------------------

    Logger.info(`${comingFrom} - [3/7] Initializing Equipment Cache Services`);
    equipmentCacheService = new RedisEquipmentCache();
    Logger.info(`${comingFrom} - [3/7]  Equipment cache services initialized successfully`);

    // --------------------------------------------------------------------------
    // STEP 4: TypeDI Container Registration
    // --------------------------------------------------------------------------

    if (!globalServices) {
      throw new Error(`${comingFrom} - Global services not initialized`);
    }

    Logger.info(`${comingFrom} - [4/7] Registering services in TypeDI container`);

    // --- Port Cache Services ---
    Container.set("RedisPortCache", globalServices.redisCache);
    Container.set("PortDataSyncService", globalServices.syncService);
    Container.set("CacheMonitoringService", globalServices.monitoringService);
    Container.set("ScheduledSyncService", globalServices.scheduledSyncService);
    Container.set("CachedExtractPortsSvc", globalServices.cachedExtractPortsService);

    // --- Enhanced Services ---
    Container.set("EventBus", globalServices.eventBus);
    Container.set("CacheEventIntegration", globalServices.cacheEventIntegration);
    Container.set("EnhancedCacheServices", globalServices);

    // --- Port Service ---
    Container.set("portSvc", new portSvc());

    // --- Catalog Services ---
    Logger.info(`${comingFrom} -   ↳ Registering Catalog Services`);
    Container.set(RedisCatalogCache, catalogCacheService);
    Container.set("RedisCatalogCache", catalogCacheService);

    const catalogService = new catalogSvc();
    Container.set(catalogSvc, catalogService);
    Container.set("catalogSvc", catalogService);

    const cachedCatalogService = new CachedCatalogSvc(catalogService, catalogCacheService);
    Container.set(CachedCatalogSvc, cachedCatalogService);
    Container.set("CachedCatalogSvc", cachedCatalogService);
    Logger.info(`${comingFrom} -  Catalog services registered successfully`);

    // --- Equipment Services ---
    Logger.info(`${comingFrom} -   ↳ Registering Equipment Services`);
    Container.set(RedisEquipmentCache, equipmentCacheService);
    Container.set("RedisEquipmentCache", equipmentCacheService);

    const equipmentService = new equipmentSvc();
    Container.set(equipmentSvc, equipmentService);
    Container.set("equipmentSvc", equipmentService);

    const cachedEquipmentService = new CachedEquipmentSvc(equipmentService, equipmentCacheService);
    Container.set(CachedEquipmentSvc, cachedEquipmentService);
    Container.set("CachedEquipmentSvc", cachedEquipmentService);
    Logger.info(`${comingFrom} -  Equipment services registered successfully`);

    // --- Enhanced Extract Ports Service ---
    Logger.info(`${comingFrom} -   ↳ Registering Enhanced Extract Ports Service`);
    const enhancedExtractPortsSvc = new EnhancedExtractPortsSvc(
      globalServices.cachedExtractPortsService.chassisSvc,
      globalServices.cachedExtractPortsService.slotSvc,
      globalServices.redisCache,
      globalServices.syncService,
      Container.get<portSvc>("portSvc"),
    );

    enhancedExtractPortsSvc.initializeEventIntegration(globalServices.eventBus, globalServices.cacheEventIntegration);

    Container.set("EnhancedExtractPortsSvc", enhancedExtractPortsSvc);

    if (globalServices.cachedExtractPortsService) {
      Container.set("CachedChassisSvc", globalServices.cachedExtractPortsService.chassisSvc);
      Container.set("CachedSlotSvc", globalServices.cachedExtractPortsService.slotSvc);
    }
    Logger.info(`${comingFrom} -  Enhanced extract ports service registered successfully`);

    Logger.info(`${comingFrom} - [4/7]  TypeDI container registration completed`);

    // --------------------------------------------------------------------------
    // STEP 4.1: Optional Cache Warmup
    // --------------------------------------------------------------------------

    // Catalog Cache Warmup
    if (process.env.WARMUP_CATALOG_CACHE === "true") {
      Logger.info(`${comingFrom} -   ↳ Starting Catalog Cache Warmup...`);
      try {
        await cachedCatalogService.warmupCache();
        Logger.info(`${comingFrom} -  Catalog cache warmup completed`);
      } catch (error: any) {
        Logger.warn(`${comingFrom} -   ⚠ Catalog cache warmup failed (non-critical): ${error.message}`);
      }
    }

    // Equipment Cache Warmup (NEW methods only)
    if (process.env.WARMUP_EQUIPMENT_CACHE === "true") {
      Logger.info(`${comingFrom} - Starting Equipment Cache Warmup (NEW methods)...`);
      try {
        await cachedEquipmentService.warmupCache();
        Logger.info(`${comingFrom} - Equipment cache warmup completed`);
      } catch (error: any) {
        Logger.warn(`${comingFrom} - Equipment cache warmup failed (non-critical): ${error.message}`);
      }
    }

    // --------------------------------------------------------------------------
    // STEP 5: Initialize Event Listeners
    // --------------------------------------------------------------------------

    Logger.info(`${comingFrom} - [5/7] Starting Event Listeners`);

    // cache:invalidated - Distributed cache invalidation
    new CacheInvalidatedListener(natsWrapper.client).listen();
    Logger.info(`${comingFrom} -  CacheInvalidatedListener registered`);

    // ports:data-extracted - Port extraction analytics
    new PortDataExtractedListener(natsWrapper.client).listen();
    Logger.info(`${comingFrom} -  PortDataExtractedListener registered`);

    // ports:data-cached - Cache performance tracking
    const cacheServices = getGlobalCacheServices();

    if (!cacheServices) {
      throw new Error(`${comingFrom} - Cache services are not initialized!`);
    }

    const redisCache = cacheServices.redisCache;
    new InventoryCacheInvalidatedListener(natsWrapper.client, redisCache).listen();
    Logger.info(`${comingFrom} -  InventoryCacheInvalidatedListener registered`);

    Logger.info(`${comingFrom} - [5/7]  All event listeners started successfully`);

    // --------------------------------------------------------------------------
    // STEP 6: Setup Graceful Shutdown Handlers
    // --------------------------------------------------------------------------

    Logger.info(`${comingFrom} - [6/7] Setting up Graceful Shutdown Handlers`);
    setupGracefulShutdown();
    Logger.info(`${comingFrom} - [6/7]  Graceful shutdown handlers registered`);

    // --------------------------------------------------------------------------
    // STEP 7: Start Express Server
    // --------------------------------------------------------------------------

    Logger.info(`${comingFrom} - [7/7] Starting Express Server on port ${SERVER_PORT}`);
  } catch (err) {
    Logger.error(`${comingFrom} - Error during initialization: ${err}`);
    await gracefulShutdown("startup_error");
    throw new BadRequestError(`${comingFrom} - Error connecting to NATS, MongoDB, or Cache services: ${err}`);
  }

  // --------------------------------------------------------------------------
  // Express Server Listen
  // --------------------------------------------------------------------------

  app.listen(SERVER_PORT, () => {
    servicesInitialized.express = true;

    Logger.info(`\n${"=".repeat(80)}`);
    Logger.info(`Inventory Service - READY`);
    Logger.info(`${"=".repeat(80)}`);
    Logger.info(`Environment: ${environment}`);
    Logger.info(`Port: ${SERVER_PORT}`);
    Logger.info(`\nInitialized Services:`);
    Logger.info(` Enhanced Cache Services (Redis + MongoDB)`);
    Logger.info(` Catalog Cache Services (RedisCatalogCache)`);
    Logger.info(` Equipment Cache Services (RedisEquipmentCache)`);
    Logger.info(` NATS Streaming`);
    Logger.info(` Event Bus`);
    Logger.info(` Background Sync`);
    Logger.info(` Event Listeners`);
    Logger.info(`${"=".repeat(80)}\n`);

    // Log service health after 5 seconds
    logServiceHealth(comingFrom);
  });

  // --------------------------------------------------------------------------
  // Process Error Handlers
  // --------------------------------------------------------------------------

  process.on("unhandledRejection", async (reason) => {
    Logger.error(`${comingFrom} - Unhandled rejection: ${reason}`);
    await gracefulShutdown("unhandled_rejection");
  });

  process.on("uncaughtException", async (error) => {
    Logger.error(`${comingFrom} - Uncaught exception: ${error.message}`);
    await gracefulShutdown("uncaught_exception");
  });
};

// ============================================================================
// GRACEFUL SHUTDOWN
// ============================================================================

function setupGracefulShutdown() {
  const comingFrom = "Inventory [setupGracefulShutdown]";

  // Handle SIGINT (Ctrl+C)
  process.on("SIGINT", async () => {
    Logger.info(`${comingFrom} - Received SIGINT, shutting down gracefully...`);
    await gracefulShutdown("SIGINT");
  });

  // Handle SIGTERM (Docker/Kubernetes shutdown)
  process.on("SIGTERM", async () => {
    Logger.info(`${comingFrom} - Received SIGTERM, shutting down gracefully...`);
    await gracefulShutdown("SIGTERM");
  });

  Logger.info(`${comingFrom} - Graceful shutdown handlers registered`);
}

async function gracefulShutdown(reason: string) {
  const comingFrom = "Inventory [gracefulShutdown]";

  Logger.warn(`\n${comingFrom} - Starting graceful shutdown (reason: ${reason})...`);

  try {
    // 1. Stop scheduled sync jobs
    if (globalServices?.scheduledSyncService) {
      Logger.warn(`${comingFrom} - Stopping scheduled sync services...`);
      globalServices.scheduledSyncService.stopScheduledSync();
    }

    // 2. Disconnect from NATS
    if (natsWrapper.isConnected) {
      Logger.warn(`${comingFrom} - Disconnecting from NATS...`);
      await natsWrapper.disconnect();
    }

    // 3. Disconnect from Redis (handled by RedisClient singleton)
    if (globalServices?.redisCache) {
      Logger.warn(`${comingFrom} - Redis disconnection handled by RedisClient singleton`);
    }

    // 4. Disconnect from MongoDB
    if (mongoose.connection.readyState === 1) {
      Logger.warn(`${comingFrom} - Disconnecting from MongoDB...`);
      await mongoose.connection.close();
    }

    Logger.warn(`${comingFrom} - Graceful shutdown completed successfully\n`);
  } catch (error: any) {
    Logger.error(`${comingFrom} - Error during graceful shutdown: ${error.message}`);
  } finally {
    // Force exit after timeout
    setTimeout(() => {
      Logger.warn(`${comingFrom} - Force exiting after timeout`);
      process.exit(0);
    }, 5000); // 5 second timeout

    process.exit(0);
  }
}

// ============================================================================
// SERVICE HEALTH LOGGING
// ============================================================================

function logServiceHealth(comingFrom: string) {
  setTimeout(async () => {
    try {
      const health = await natsWrapper.healthCheck();
      const stats = natsWrapper.getConnectionStats();

      Logger.info(`\n${comingFrom} - Service Health Check:`);
      Logger.info(`${"─".repeat(60)}`);

      // NATS Health
      Logger.info(`NATS:`);
      Logger.info(`  Status: ${health.status}`);
      Logger.info(`  Published Events: ${stats.metrics.publishedEvents}`);
      Logger.info(`  Received Events: ${stats.metrics.receivedEvents}`);
      Logger.info(`  Reconnections: ${stats.metrics.reconnectAttempts}`);
      Logger.info(`  Uptime: ${Math.floor(stats.metrics.uptime / 1000)}s`);

      // Catalog Cache Health
      if (catalogCacheService) {
        const catalogHealth = await catalogCacheService.healthCheck();
        Logger.info(`\nCatalog Cache:`);
        Logger.info(`  Status: ${catalogHealth.status}`);
        Logger.info(`  Total Keys: ${catalogHealth.cache?.totalKeys || 0}`);
      }

      // Equipment Cache Health
      if (equipmentCacheService) {
        const equipmentHealth = await equipmentCacheService.healthCheck();
        Logger.info(`\nEquipment Cache:`);
        Logger.info(`  Status: ${equipmentHealth.status}`);
        Logger.info(`  Total Keys: ${equipmentHealth.cache?.totalKeys || 0}`);

        if (equipmentHealth.cache?.keysByPattern) {
          Logger.info(`  Keys by Pattern:`);
          Object.entries(equipmentHealth.cache.keysByPattern).forEach(([pattern, count]) => {
            Logger.info(`    ${pattern}: ${count}`);
          });
        }
      }

      Logger.info(`${"─".repeat(60)}\n`);
    } catch (error) {
      Logger.warn(`${comingFrom} - Could not get health metrics: ${error}`);
    }
  }, 5000); // Log health after 5 seconds
}

// ============================================================================
// EXPORT HELPERS
// ============================================================================

export function getGlobalServices(): EnhancedCacheServices | undefined {
  return globalServices;
}

/**
 * Extract base CacheServices from EnhancedCacheServices
 * This is needed because EnhancedCacheServices extends CacheServices
 * with additional NATS/Event properties
 */
export function getGlobalCacheServices(): CacheServices | undefined {
  return globalServices
    ? {
        redisCache: globalServices.redisCache,
        syncService: globalServices.syncService,
        monitoringService: globalServices.monitoringService,
        scheduledSyncService: globalServices.scheduledSyncService,
        cachedExtractPortsService: globalServices.cachedExtractPortsService,
      }
    : undefined;
}

export function getCatalogCacheService(): RedisCatalogCache | undefined {
  return catalogCacheService;
}

export function getEquipmentCacheService(): RedisEquipmentCache | undefined {
  return equipmentCacheService;
}

export function getServiceStatus() {
  return {
    services: servicesInitialized,
    nats: natsWrapper.isConnected ? natsWrapper.getConnectionStats() : null,
    mongodb: {
      readyState: mongoose.connection.readyState,
      status: mongoose.connection.readyState === 1 ? "connected" : "disconnected",
    },
    catalogCache: catalogCacheService ? "initialized" : "not_initialized",
    equipmentCache: equipmentCacheService ? "initialized" : "not_initialized",
    timestamp: new Date().toISOString(),
  };
}

export async function getServiceHealth() {
  let catalogCacheHealth = null;
  let equipmentCacheHealth = null;

  try {
    if (catalogCacheService) {
      catalogCacheHealth = await catalogCacheService.healthCheck();
    }
  } catch (error) {
    catalogCacheHealth = { status: "error", error: String(error) };
  }

  try {
    if (equipmentCacheService) {
      equipmentCacheHealth = await equipmentCacheService.healthCheck();
    }
  } catch (error) {
    equipmentCacheHealth = { status: "error", error: String(error) };
  }

  return {
    status: "healthy",
    services: {
      nats: natsWrapper.isConnected,
      mongodb: mongoose.connection.readyState === 1,
      cache: globalServices ? "initialized" : "not_initialized",
      catalogCache: catalogCacheHealth,
      equipmentCache: equipmentCacheHealth,
    },
    timestamp: new Date().toISOString(),
  };
}

// ============================================================================
// START APPLICATION
// ============================================================================

start().catch((error) => {
  Logger.error(`Inventory [Index] - Failed to start application: ${error}`);
  process.exit(1);
});
