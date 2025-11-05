// api/extractPorts/models/iPortCache.ts
// Interface definitions for cached port data and types for extractPorts

export interface IPortCacheApiInfo {
  contextPath: string;
}

export interface ConnectionState {
  isAlive: boolean;
  requestId: string;
}

// Core cache data interfaces
export interface CacheMetadata {
  siteCode: string;
  path?: "A" | "B";
  direction?: "primaryIngress" | "primaryEgress" | "secondaryIngress" | "secondaryEgress";
  totalPorts: number;
  chassisProcessed: string[];
  slotsProcessed: string[];
  processingStats: any;
  cachedAt: string;
  dataVersion?: string; // MD5 hash for change detection
}

export interface CachedPortData {
  data: any; // PortWorkflowData
  metadata: CacheMetadata;
}

export interface DataFreshness {
  isFresh: boolean;
  age: number; // in hours
  metadata: CacheMetadata | null;
}

// Cache metrics and monitoring
export interface CacheMetrics {
  redis: {
    totalKeys: number;
    portDataKeys: number;
    portMetaKeys: number;
    memoryInfo: {
      used_memory_human?: string;
      used_memory?: string;
      used_memory_peak_human?: string;
      maxmemory_human?: string;
      [key: string]: any;
      used_memory_rss?: string;
      used_memory_peak?: string;
    };
    timestamp: string;
  };
  mongodb: {
    totalDocuments: {
      sites: number;
      chassis: number;
      slots: number;
      ports: number;
    };
    dataFreshness: {
      fresh: number; // < 1 day
      stale: number; // 1-3 days
      old: number; // > 3 days or never synced
    };
    error?: string;
  };
  timestamp: string;
}

export interface CacheHitRatio {
  siteCode?: string;
  hitRatio: number;
  totalRequests: number;
  cacheHits: number;
  cacheMisses: number;
  timeWindow: string;
  timestamp: string;
}

// Site inventory and status
export interface SiteInventorySummary {
  siteCode: string;
  paths: {
    [key: string]: {
      [direction: string]: {
        portCount: number;
        lastUpdated: string;
      };
    };
  };
  totalPorts: number;
  lastUpdated: string | null;
}

export interface CacheStatus {
  siteCode: string;
  redis: {
    totalKeys: number;
    portDataKeys: number;
    portMetaKeys: number;
    memoryInfo: any;
    connectionStatus: "connected" | "disconnected" | "error";
  };
  mongodb: {
    isFresh: boolean;
    age: number; // hours
    lastSync: Date | null;
    connectionStatus: "connected" | "disconnected" | "error";
  };
  inventory: SiteInventorySummary;
  timestamp: string;
}

// Sync job interfaces
export interface SyncJob {
  id: string;
  siteCode: string;
  status: "pending" | "running" | "completed" | "failed";
  startTime?: Date;
  endTime?: Date;
  error?: string;
  portsProcessed?: number;
  pathsProcessed?: string[];
  operationType?: "manual" | "scheduled" | "automatic";
}

export interface SyncStatus {
  isRunning: boolean;
  cronJobsActive: number;
  activeJobs: SyncJob[];
  recentJobs: SyncJob[];
  totalJobsTracked: number;
  lastUpdate: string;
}

export interface SyncStatistics {
  scheduler: {
    isRunning: boolean;
    cronJobsActive: number;
    nextScheduledRuns: {
      dailySync: string;
      weeklyRefresh: string;
      monthlyCleanup: string;
    };
  };
  sites: {
    total: number;
    recentlySynced: number;
    needSync: number;
    syncCoverage: string; // percentage
  };
  jobs: {
    total: number;
    completed: number;
    failed: number;
    running: number;
    successRate: string; // percentage
    averageSyncTimeMs: number;
    averageSyncTimeFormatted: string;
  };
  lastUpdate: string;
}

export interface CacheHitRatio {
  siteCode?: string;
  hitRatio: number;
  totalRequests: number;
  cacheHits: number;
  cacheMisses: number;
  timeWindow: string;
  timestamp: string;
}

// Site inventory and status
export interface SiteInventorySummary {
  siteCode: string;
  paths: {
    [key: string]: {
      [direction: string]: {
        portCount: number;
        lastUpdated: string;
      };
    };
  };
  totalPorts: number;
  lastUpdated: string | null;
}

// Health check interfaces
export interface HealthStatus {
  status: "healthy" | "degraded" | "unhealthy" | "error";
  timestamp: string;
  uptime?: number;
}

export interface DatabaseHealth extends HealthStatus {
  connectionStatus?: {
    isConnected: boolean;
    readyState?: number;
    host?: string;
    port?: number | string;
    name?: string;
  };
  databaseStats?: {
    collections?: number;
    objects?: number;
    dataSize?: number;
    storageSize?: number;
  };
  error?: string;
}

export interface RedisHealth extends HealthStatus {
  connectionStatus?: {
    isConnected: boolean;
    status?: string;
    host?: string;
    port?: string;
    db?: string;
  };
  redisInfo?: {
    version?: string;
    uptime?: string;
    connectedClients?: string;
    usedMemory?: string;
    totalKeys?: number;
  };
  error?: string;
}

export interface CacheHealth {
  status: "healthy" | "degraded" | "unhealthy" | "error";
  services: {
    mongodb: DatabaseHealth;
    redis: RedisHealth;
  };
  caching: {
    enabled: boolean;
    scheduledSyncRunning: boolean;
    cacheHitRatio?: number;
  };
  mongodb: {
    status: "connected" | "error" | "unknown";
    latency: number;
    error?: string;
  };
  timestamp: string;
}

export interface ConnectivityTest {
  redis: {
    status: "connected" | "error" | "unknown";
    latency: number;
    error?: string;
  };
  mongodb: {
    status: "connected" | "error" | "unknown";
    latency: number;
    error?: string;
  };
  timestamp: string;
}

// Cache operation results
export interface CacheInvalidationResult {
  success: boolean;
  siteCode: string;
  keysInvalidated?: number;
  message: string;
  timestamp: string;
  error?: string;
}

export interface ManualSyncResult {
  success: boolean;
  siteCode: string;
  jobId: string;
  message: string;
  estimatedDuration?: string;
  timestamp: string;
  error?: string;
}

export interface CacheWarmupResult {
  success: boolean;
  siteCode: string;
  jobId: string;
  message: string;
  pathsWarmed?: string[];
  timestamp: string;
  error?: string;
}

// Configuration interfaces
export interface CacheConfiguration {
  redis: {
    host: string;
    port: number;
    db: number;
    hasPassword: boolean;
    timeout: number;
  };
  mongodb: {
    uri: string; // Credentials should be masked in responses
    maxPoolSize: number;
    timeout: number;
  };
  cache: {
    ttlHours: number;
    forceRefreshHours: number;
    scheduledSyncEnabled: boolean;
    maxCacheSize: number;
  };
  performance: {
    maxConcurrentChassis: number;
    maxConcurrentSlots: number;
    apiTimeoutMs: number;
    batchSize?: number;
  };
  monitoring: {
    enableMetrics: boolean;
    metricsInterval: number;
    alertThresholds: {
      cacheHitRatio: number;
      maxResponseTime: number;
      errorRate: number;
    };
  };
}

// API Response wrappers
export interface ApiResponse<T = any> {
  success: boolean;
  data?: T;
  error?: string;
  timestamp: string;
  duration?: number; // Response time in ms
}

export interface CacheStatsResponse extends ApiResponse<CacheMetrics> {
  cacheEnabled: boolean;
  lastRefresh: string;
}

export interface SyncStatusResponse extends ApiResponse<SyncStatus> {
  schedulerHealth: "running" | "stopped" | "error";
}

export interface SyncStatisticsResponse extends ApiResponse<SyncStatistics> {
  reportGenerated: string;
  coveragePeriod: string;
}

export interface CacheStatusResponse extends ApiResponse<CacheStatus> {
  recommendedActions?: string[];
}

export interface HealthResponse extends ApiResponse<CacheHealth> {
  systemLoad?: number;
  memoryUsage?: number;
}

export interface InvalidationResponse extends ApiResponse<CacheInvalidationResult> {}
export interface ManualSyncResponse extends ApiResponse<ManualSyncResult> {}
export interface ConnectivityResponse extends ApiResponse<ConnectivityTest> {}

// Utility types and enums
export type CacheSource = "redis_cache" | "mongodb" | "dna_api";
export type SyncType = "manual" | "scheduled" | "automatic";
export type CacheOperation = "read" | "write" | "invalidate" | "refresh" | "delete";
export type DataSource = "cache" | "database" | "api";
export type CacheTier = "hot" | "warm" | "cold";

export enum CacheEventType {
  HIT = "cache_hit",
  MISS = "cache_miss",
  WRITE = "cache_write",
  INVALIDATE = "cache_invalidate",
  ERROR = "cache_error",
  SYNC_START = "sync_start",
  SYNC_COMPLETE = "sync_complete",
  SYNC_ERROR = "sync_error",
}

export enum SyncJobStatus {
  PENDING = "pending",
  RUNNING = "running",
  COMPLETED = "completed",
  FAILED = "failed",
}

// Cache key patterns
export interface CacheKeys {
  portData: (
    siteCode: string,
    path: "A" | "B",
    // direction: "Ingress" | "Egress",
    direction?: "primaryIngress" | "primaryEgress" | "secondaryIngress" | "secondaryEgress",
  ) => string;
  portMetadata: (
    siteCode: string,
    path: "A" | "B",
    // direction: "Ingress" | "Egress",
    direction: "primaryIngress" | "primaryEgress" | "secondaryIngress" | "secondaryEgress",
  ) => string;
  siteVersion: (siteCode: string) => string;
  siteInventory: (siteCode: string) => string;
  lastSync: (siteCode: string) => string;
}

// Event interfaces for monitoring
export interface CacheEvent {
  type: CacheEventType;
  siteCode?: string;
  path?: "A" | "B";
  // direction?: "Ingress" | "Egress";
  direction?: "primaryIngress" | "primaryEgress" | "secondaryIngress" | "secondaryEgress";
  source: CacheSource;
  timestamp: string;
  duration?: number;
  error?: string;
  metadata?: any;
}

export interface SyncEvent {
  type: "sync_started" | "sync_completed" | "sync_failed";
  jobId: string;
  siteCode: string;
  syncType: SyncType;
  timestamp: string;
  duration?: number;
  portsProcessed?: number;
  error?: string;
}

// Cache operation interfaces
export interface CacheOperationResult {
  success: boolean;
  operation: CacheOperation;
  key?: string;
  siteCode?: string;
  duration: number; // milliseconds
  timestamp: string;
  error?: string;
}

export interface CacheEntry {
  key: string;
  siteCode: string;
  path: "A" | "B";
  // direction: "Ingress" | "Egress";
  direction?: "primaryIngress" | "primaryEgress" | "secondaryIngress" | "secondaryEgress";
  size: number; // bytes
  ttl: number; // seconds remaining
  createdAt: string;
  lastAccessed: string;
  hitCount: number;
}

export interface CacheInventory {
  totalEntries: number;
  totalSize: number; // bytes
  entries: CacheEntry[];
  oldestEntry: string;
  newestEntry: string;
  mostAccessed: CacheEntry;
  avgHitCount: number;
}

// Performance monitoring interfaces
export interface PerformanceMetrics {
  cacheHitRatio: number; // 0-1
  averageResponseTime: number; // milliseconds
  apiCallReduction: number; // percentage
  totalRequests: number;
  cacheHits: number;
  cacheMisses: number;
  errorRate: number; // 0-1
  timestamp: string;
  timeWindow: string; // e.g., "24h", "7d"
}

export interface PerformanceAlert {
  id: string;
  type: "cache_hit_ratio_low" | "response_time_high" | "error_rate_high" | "sync_failed";
  severity: "info" | "warning" | "critical";
  message: string;
  threshold: number;
  actualValue: number;
  siteCode?: string;
  timestamp: string;
  acknowledged?: boolean;
  duration?: number;
  portsProcessed?: number;
  error?: string;
}

// Statistics aggregation
export interface CacheStatsPeriod {
  startTime: string;
  endTime: string;
  requests: {
    total: number;
    hits: number;
    misses: number;
    errors: number;
  };
  performance: {
    avgResponseTime: number;
    maxResponseTime: number;
    minResponseTime: number;
  };
  sources: {
    redis: number;
    mongodb: number;
    dnaApi: number;
  };
}

export interface SyncStatsPeriod {
  startTime: string;
  endTime: string;
  jobs: {
    total: number;
    completed: number;
    failed: number;
    avgDuration: number;
  };
  sites: {
    total: number;
    synced: number;
    failed: number;
  };
  performance: {
    avgPortsPerSecond: number;
    totalPortsProcessed: number;
  };
}

// Type guards for runtime type checking
export function isCacheMetrics(obj: any): obj is CacheMetrics {
  return (
    obj &&
    obj.redis &&
    obj.mongodb &&
    typeof obj.timestamp === "string" &&
    typeof obj.redis.totalKeys === "number" &&
    typeof obj.mongodb.totalDocuments === "object"
  );
}

export function isSyncJob(obj: any): obj is SyncJob {
  return (
    obj &&
    typeof obj.id === "string" &&
    typeof obj.siteCode === "string" &&
    Object.values(SyncJobStatus).includes(obj.status)
  );
}

export function isCacheEvent(obj: any): obj is CacheEvent {
  return (
    obj &&
    Object.values(CacheEventType).includes(obj.type) &&
    typeof obj.timestamp === "string" &&
    ["redis_cache", "mongodb", "dna_api"].includes(obj.source)
  );
}

export function isApiResponse<T>(obj: any): obj is ApiResponse<T> {
  return obj && typeof obj.success === "boolean" && typeof obj.timestamp === "string";
}

// Constants for cache operations
export const CACHE_CONSTANTS = {
  // TTL Settings
  DEFAULT_TTL_HOURS: 24,
  MAX_TTL_HOURS: 168, // 7 days
  MIN_TTL_HOURS: 1,

  // Performance Settings
  DEFAULT_BATCH_SIZE: 10,
  MAX_CONCURRENT_OPERATIONS: 5,
  DEFAULT_TIMEOUT: 30000, // 30 seconds

  // Monitoring Settings
  HEARTBEAT_INTERVAL: 30000, // 30 seconds
  METRICS_COLLECTION_INTERVAL: 300000, // 5 minutes
  HEALTH_CHECK_INTERVAL: 60000, // 1 minute

  // Alert Thresholds
  CACHE_HIT_RATIO_WARNING: 0.8, // 80%
  CACHE_HIT_RATIO_CRITICAL: 0.6, // 60%
  RESPONSE_TIME_WARNING: 5000, // 5 seconds
  RESPONSE_TIME_CRITICAL: 10000, // 10 seconds
  ERROR_RATE_WARNING: 0.05, // 5%
  ERROR_RATE_CRITICAL: 0.1, // 10%

  // Cache Size Limits
  MAX_CACHE_ENTRIES: 10000,
  MAX_MEMORY_USAGE_MB: 1024, // 1GB

  // Sync Settings
  SYNC_BATCH_DELAY: 10000, // 10 seconds between batches
  MAX_SYNC_RETRIES: 3,
  SYNC_RETRY_DELAY: 30000, // 30 seconds
} as const;

// Error classes for better error handling
export class CacheError extends Error {
  constructor(
    message: string,
    public operation: CacheOperation,
    public siteCode?: string,
    public path?: "A" | "B",
    // public direction?: "Ingress" | "Egress",
    public direction?: "primaryIngress" | "primaryEgress" | "secondaryIngress" | "secondaryEgress",
    public cause?: Error,
  ) {
    super(message);
    this.name = "CacheError";
  }
}

export class SyncError extends Error {
  constructor(
    message: string,
    public syncType: SyncType,
    public siteCode?: string,
    public jobId?: string,
    public cause?: Error,
  ) {
    super(message);
    this.name = "SyncError";
  }
}

export class CacheTimeoutError extends CacheError {
  constructor(
    message: string,
    operation: CacheOperation,
    public timeoutMs: number,
    siteCode?: string,
  ) {
    super(message, operation, siteCode);
    this.name = "CacheTimeoutError";
  }
}

export class CacheConnectionError extends CacheError {
  constructor(
    message: string,
    public service: "redis" | "mongodb",
    cause?: Error,
  ) {
    super(message, "read", undefined, undefined, undefined, cause);
    this.name = "CacheConnectionError";
  }
}

export function isCacheStatus(obj: any): obj is CacheStatus {
  return (
    obj &&
    typeof obj.siteCode === "string" &&
    obj.redis &&
    obj.mongodb &&
    obj.inventory &&
    typeof obj.timestamp === "string"
  );
}

export function isPerformanceMetrics(obj: any): obj is PerformanceMetrics {
  return (
    obj &&
    typeof obj.cacheHitRatio === "number" &&
    typeof obj.averageResponseTime === "number" &&
    typeof obj.totalRequests === "number" &&
    typeof obj.timestamp === "string"
  );
}

// Utility functions
export function calculateCacheHitRatio(hits: number, total: number): number {
  return total === 0 ? 0 : Number((hits / total).toFixed(3));
}

export function formatCacheSize(bytes: number): string {
  const units = ["B", "KB", "MB", "GB"];
  let size = bytes;
  let unitIndex = 0;

  while (size >= 1024 && unitIndex < units.length - 1) {
    size /= 1024;
    unitIndex++;
  }

  return `${size.toFixed(2)} ${units[unitIndex]}`;
}

export function formatDuration(milliseconds: number): string {
  if (milliseconds < 1000) {
    return `${milliseconds}ms`;
  }

  const seconds = Math.floor(milliseconds / 1000);
  const minutes = Math.floor(seconds / 60);
  const hours = Math.floor(minutes / 60);

  if (hours > 0) {
    return `${hours}h ${minutes % 60}m ${seconds % 60}s`;
  } else if (minutes > 0) {
    return `${minutes}m ${seconds % 60}s`;
  } else {
    return `${seconds}s`;
  }
}

export function generateCacheKey(
  siteCode: string,
  path: "A" | "B",
  direction: "primaryIngress" | "primaryEgress" | "secondaryIngress" | "secondaryEgress",
): string {
  return `ports:${siteCode}:${path}:${direction}`;
}

export function parseCacheKey(key: string): {
  siteCode: string;
  path: "A" | "B";
  direction: "primaryIngress" | "primaryEgress" | "secondaryIngress" | "secondaryEgress";
} | null {
  const parts = key.split(":");
  if (parts.length !== 4 || parts[0] !== "ports") {
    return null;
  }

  const [, siteCode, path, direction] = parts;

  if (
    !["A", "B"].includes(path) ||
    !["primaryIngress", "primaryEgress", "secondaryIngress", "secondaryEgress"].includes(direction)
  ) {
    return null;
  }

  return {
    siteCode,
    path: path as "A" | "B",
    direction: direction as "primaryIngress" | "primaryEgress" | "secondaryIngress" | "secondaryEgress",
  };
}
