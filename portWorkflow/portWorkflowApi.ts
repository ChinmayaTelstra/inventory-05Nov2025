/**
 * api/portWorkflow/portWorkflowApi.ts
 * API Configs - Constants, patterns, and configuration for parallel processing and performance
 * Base Path: /api/dna/portWorkflow
 */

import { IPortWorkflowApiInfo } from "@portWorkflow/models/iPortWorkflow";

export const URL_INFO: IPortWorkflowApiInfo = {
  contextPath: "/portWorkflow",
};

// API endpoint constants
export const ENDPOINTS = {
  EXTRACT_PORTS: "/extractPorts",
  EXTRACT_ALL_PORTS: "/extractAllPorts",
  EXTRACT_PORTS_WITH_FILTERS: "/extractPortsWithFilters",
  GET_PROCESSING_STATS: "/getProcessingStats",
  GET_SUPPORTED_SIGNAL_TYPES: "/getSupportedSignalTypes",
} as const;

// Signal type mapping constants
export const SIGNAL_TYPE_MAPPINGS = {
  VIP: ["aperi-app-natfw-1g"],
  SDI: ["aperi-app-h264-dec", "aperi-app-h264-enc-10b"],
  ASI: ["aperi-app-s22-127"],
} as const;

// In PORT_PATTERNS constant
export const PORT_PATTERNS = {
  TX: ".TX",
  RX: ".RX",
  VIP: ".VIP", // Add VIP pattern
  HITLESS: ".H.",
  NON_HITLESS_A: ".A.",
  NON_HITLESS_B: ".B.",
} as const;

// Chassis filtering constants
export const CHASSIS_PATTERNS = {
  APERI: "A1105",
  PATH_A_PATTERN: /-\d+A$/,
  PATH_B_PATTERN: /-\d+B$/,

  // Alternative patterns if needed
  // ALTERNATIVE_A1105_PATTERNS: ["A1105", "a1105"],
  // CHASSIS_TYPE_A1105: "201", // Currently in DNA, A1105 chassis have chassisType "201"
} as const;

// Slot filtering constants
export const SLOT_PATTERNS = {
  MS_PREFIX: "MS",
  SLOT_TYPES: ["MS 1", "MS 2", "MS 3", "MS 4", "MS 5"],
} as const;

// API response codes
export const RESPONSE_CODES = {
  SUCCESS: "200",
  BAD_REQUEST: "400",
  NOT_FOUND: "404",
  INTERNAL_ERROR: "500",
} as const;

// Processing configuration for parallel execution
export const PROCESSING_CONFIG = {
  // Parallel processing limits (optimized for DNA API)
  MAX_CONCURRENT_CHASSIS_CALLS: 8, // Increased from 5 to 8
  MAX_CONCURRENT_SLOT_CALLS: 15, // Increased from 10 to 15
  MAX_CONCURRENT_PORT_CALLS: 20, // Increased from 15 to 20

  // Timeout optimization
  API_TIMEOUT_MS: 30 * 1000, // Reduced from 10 minutes to 30 seconds
  FAST_TIMEOUT_MS: 15 * 1000, // Fast timeout for cached operations

  // Retry configuration
  RETRY_ATTEMPTS: 2, // Reduced from 3 to 2
  RETRY_DELAY_MS: 500, // Reduced from 1000ms to 500ms
  EXPONENTIAL_BACKOFF: true, // Add exponential backoff

  // Circuit breaker pattern
  CIRCUIT_BREAKER: {
    FAILURE_THRESHOLD: 5, // Open circuit after 5 failures
    RECOVERY_TIMEOUT_MS: 60 * 1000, // Try again after 1 minute
    HALF_OPEN_MAX_CALLS: 3, // Test with 3 calls when half-open
  },

  // Batch processing
  BATCH_SIZES: {
    CHASSIS_BATCH: 8, // Process chassis in batches of 8
    SLOT_BATCH: 15, // Process slots in batches of 15
    PORT_BATCH: 20, // Process ports in batches of 20
  },

  // Performance monitoring
  ENABLE_METRICS: true,
  LOG_SLOW_OPERATIONS_MS: 1000, // Log operations taking > 1 second
  LOG_PERFORMANCE_SUMMARY: true,
} as const;

// Cache configuration
export const CACHE_CONFIG = {
  // TTL settings (Time To Live in milliseconds)
  SITE_TTL_MS: 5 * 60 * 1000, // 5 minutes
  CHASSIS_TTL_MS: 30 * 60 * 1000, // 30 minutes
  CHASSIS_DETAIL_TTL_MS: 15 * 60 * 1000, // 15 minutes
  SLOT_TTL_MS: 10 * 60 * 1000, // 10 minutes
  DEFAULT_TTL_MS: 5 * 60 * 1000, // 5 minutes

  // Cache size limits
  MAX_CACHE_SIZE: 1000, // Maximum entries in cache
  CLEANUP_INTERVAL_MS: 60 * 1000, // Clean expired entries every minute

  // Cache strategy
  ENABLE_CACHE: true,
  CACHE_STRATEGY: "LRU", // Least Recently Used
  PREFETCH_RELATED_DATA: true, // Prefetch related chassis when getting site
} as const;

// Error handling configuration
export const ERROR_CONFIG = {
  MAX_RETRIES_PER_OPERATION: 2,
  TIMEOUT_ERRORS: ["ECONNABORTED", "ETIMEDOUT"],
  RETRYABLE_STATUS_CODES: [408, 429, 500, 502, 503, 504],
  NON_RETRYABLE_STATUS_CODES: [400, 401, 403, 404],
  CIRCUIT_BREAKER_ENABLED: true,
} as const;

// Performance thresholds for monitoring
export const PERFORMANCE_THRESHOLDS = {
  // Warning thresholds (in milliseconds)
  CHASSIS_CALL_WARNING_MS: 2000,
  SLOT_CALL_WARNING_MS: 1500,
  TOTAL_OPERATION_WARNING_MS: 30000, // 30 seconds

  // Error thresholds (in milliseconds)
  CHASSIS_CALL_ERROR_MS: 5000,
  SLOT_CALL_ERROR_MS: 3000,
  TOTAL_OPERATION_ERROR_MS: 60000, // 1 minute

  // Success targets (in milliseconds)
  TARGET_TOTAL_TIME_MS: 20000, // Target: under 20 seconds
  TARGET_CHASSIS_TIME_MS: 1000, // Target: under 1 second per chassis
  TARGET_SLOT_TIME_MS: 500, // Target: under 500ms per slot
} as const;

// Monitoring and alerting configuration
export const MONITORING_CONFIG = {
  ENABLE_DETAILED_LOGGING: true,
  LOG_API_CALLS: true,
  LOG_CACHE_OPERATIONS: true,
  LOG_PERFORMANCE_METRICS: true,

  // Health check intervals
  HEALTH_CHECK_INTERVAL_MS: 30000, // 30 seconds
  PERFORMANCE_REPORT_INTERVAL_MS: 300000, // 5 minutes

  // Alert thresholds
  ALERT_ON_SLOW_OPERATION: true,
  ALERT_ON_HIGH_ERROR_RATE: true,
  ERROR_RATE_THRESHOLD_PERCENT: 10, // Alert if >10% error rate
} as const;

// Performance optimization flags
export const OPTIMIZATION_FLAGS = {
  ENABLE_PARALLEL_PROCESSING: true,
  ENABLE_CACHING: true,
  ENABLE_EARLY_TERMINATION: true, // Stop early if enough results found
  ENABLE_REQUEST_DEDUPLICATION: true, // Avoid duplicate API calls
  ENABLE_RESPONSE_STREAMING: false, // For future implementation
  ENABLE_BACKGROUND_REFRESH: false, // For future implementation
} as const;

// Progress Mapping
// DUAL PATH PROGRESS MAPPING:
// Validation: 0-5%
// Path A:
//   - Chassis Discovery: 5-15%
//   - Chassis Details: 15-25%
//   - Slot Extraction: 25-40%
//   - Port Extraction: 40-45%
// Path B:
//   - Chassis Discovery: 45-60%
//   - Chassis Details: 60-70%
//   - Slot Extraction: 70-75%
//   - Port Extraction: 75-85%
// Filtering: 85-95%
// Completion: 95-100%

// SINGLE PATH PROGRESS MAPPING:
// Validation: 0-5%
// Chassis Discovery: 5-25%
// Chassis Details: 25-45%
// Slot Extraction: 45-70%
// Port Extraction: 70-82%
// Filtering: 82-95%
// Completion: 95-100%
