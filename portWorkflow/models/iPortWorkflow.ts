// api/portWorkflow/models/iPortWorkflow.ts
// Models (iPortWorkflow.ts) - TypeScript interfaces for requests/responses
// TODO - virtual ports (flows)

export interface IPortWorkflowApiInfo {
  contextPath: string;
}

// Request interfaces
export interface PortWorkflowRequest {
  siteCode: string;
  path: "A" | "B";
  direction: "primaryIngress" | "primaryEgress" | "secondaryIngress" | "secondaryEgress";
  pathType?: "single" | "dual";
  signalType?: "VIP" | "SDI" | "ASI";
  hitlessCapability?: "Hitless" | "Non-Hitless";
  includeFlows?: boolean; // NEW: Flag to include virtual ports
}

// TODO - Validate virtual ports (flows)
export interface VirtualPort {
  flowId: string;
  flowName: string;
  flowType?: string;
  bandwidth?: number;
  status?: string;
  parentPortId: string;
  parentPortName: string;
  chassisId: string;
  chassisName: string;
  slotId: string;
  slotName: string;
  signalType?: "VIP" | "SDI" | "ASI" | "UNKNOWN";
  hitlessCapability?: "Hitless" | "Non-Hitless";
  extractedPath?: "A" | "B";
  direction?: string;
  // Add other flow-specific fields as needed
}

// Response interfaces
export interface PortWorkflowResponse {
  success: boolean;
  data?: PortWorkflowData;
  error?: string;
}

export interface PortWorkflowData {
  siteCode: string;
  path: "A" | "B";
  direction?: "primaryIngress" | "primaryEgress" | "secondaryIngress" | "secondaryEgress";
  pathType: "single" | "dual";
  pathsProcessed: string[]; //  ["A"] or ["A", "B"] or ["B"]
  ports: PortExtractionResult[];
  flows?: VirtualPort[]; // NEW: Array of virtual ports
  portsByPath?: {
    A: PortExtractionResult[];
    B: PortExtractionResult[];
    total: number;
  };
  flowsByPath?: {
    // NEW: Flows grouped by path
    A: VirtualPort[];
    B: VirtualPort[];
    total: number;
  };
  totalPorts: number;
  totalFlows?: number; // NEW: Count of virtual ports
  chassisProcessed: string[];
  slotsProcessed: string[];
  processingStats: ProcessingStats;
}

export interface PortExtractionResult {
  chassisId: string;
  chassisName: string;
  slotId: string;
  slotName: string; // Use slot's publicIdentifier
  signalType: "VIP" | "SDI" | "ASI" | "UNKNOWN";
  portId: string;
  portName: string;
  hitlessCapability: "Hitless" | "Non-Hitless";
  extractedPath: "A" | "B"; // Path this port was extracted from
}

export interface ProcessingStats {
  totalChassisFound: number;
  filteredChassisCount: number;
  totalSlotsFound: number;
  filteredSlotsCount: number;
  totalPortsExtracted: number;
  totalFlowsExtracted?: number; // NEW: Flow extraction count
  processingTimeMs: number;
  apiCallsPerformed: {
    siteApiCalls: number;
    chassisApiCalls: number;
    slotApiCalls: number;
    portApiCalls: number;
    flowApiCalls?: number; // NEW: Flow API call count
  };
}

// Internal processing interfaces
export interface ChassisFilterResult {
  chassisId: string;
  chassisName: string;
  siteId: string;
}

export interface SlotFilterResult {
  slotId: string;
  slotName: string;
  chassisId: string;
  chassisName: string;
}

export interface PortFilterResult {
  portId: string;
  portName: string;
  slotId: string;
  slotName: string;
  chassisId: string;
  chassisName: string;
  direction: "TX" | "RX";
  hitless: boolean;
}

export interface SignalTypeMapping {
  slotId: string;
  signalType: "VIP" | "SDI" | "ASI" | "UNKNOWN";
  productGroupValue: string;
}

// Error interfaces
export interface PortWorkflowError {
  stage: "site" | "chassis" | "slot" | "port" | "processing";
  resourceId?: string;
  message: string;
  details?: string;
}

// Metadata interfaces
export interface Meta {
  status: string;
  message: string;
  details: string;
}

// Cache interfaces (for future Redis implementation)
export interface CacheKey {
  type: "site" | "chassis" | "slot";
  id: string;
  timestamp: number;
  ttl: number;
}

export interface CachedData<T> {
  key: CacheKey;
  data: T;
  metadata: {
    cachedAt: string;
    expiresAt: string;
    hitCount: number;
  };
}

// Interfaces for Extraction of all Ports
export interface ExtractAllPortsRequest {
  siteCode: string;
  path: "A" | "B";
  direction: "primaryIngress" | "primaryEgress" | "secondaryIngress" | "secondaryEgress";
}

export interface ExtractAllPortsResponse {
  success: boolean;
  data: ExtractAllPortsData;
  error?: string;
}

export interface ExtractAllPortsData {
  siteCode: string;
  path: string;
  direction: string;
  ports: AllPortExtractionResult[];
  totalPorts: number;
  chassisProcessed: string[];
  processingStats: AllPortsProcessingStats;
}

export interface AllPortExtractionResult {
  chassisId: string;
  chassisName: string;
  portId: string;
  portName: string;
}

export interface AllPortsProcessingStats {
  totalChassisFound: number;
  filteredChassisCount: number;
  totalSlotsFound: number; // Add this to match ProcessingStats
  filteredSlotsCount: number; // Add this to match ProcessingStats
  totalPortsExtracted: number;
  processingTimeMs: number;
  apiCallsPerformed: {
    siteApiCalls: number;
    chassisApiCalls: number;
    slotApiCalls: number; // Add this to match ProcessingStats
    portApiCalls: number; // Add this to match ProcessingStats
  };
}

// Progress tracking interfaces
export interface ProgressUpdate {
  stage:
    | "connected"
    | "validation"
    | "cache-check"
    | "data-found"
    | "chassis-discovery"
    | "chassis-details"
    | "slot-extraction"
    | "port-extraction"
    | "flow-extraction"
    | "filtering"
    | "finalizing"
    | "completed"
    | "api-call"
    | "error"
    | "processing"
    | "cancelled";
  message: string;
  progress: number; // 0-100
  currentStep: number;
  totalSteps: number;
  // data?: any;
  data?: {
    chassisFound?: number;
    chassisNames?: string[];
    totalChassis?: number;
    filteredChassis?: number;
    slotsFound?: number;
    totalSlots?: number;
    portsExtracted?: number;
    finalPortCount?: number;
    finalFlowCount?: number;
    signalTypeSummary?: Record<string, number>;
    batchNum?: number;
    totalBatches?: number;
    batchSize?: number;
    processingChassis?: string[];
    chassisProcessed?: number;
    currentChassis?: string;
    slotsInChassis?: number;
    totalSlotsFound?: number;
    processedSlots?: number;
    portsProcessed?: number;
    flowsFound?: number;
    direction?: string;
    portPattern?: string;
    processingTimeMs?: number;
    [key: string]: any;
  };
  error?: string;
  timestamp: string;
  processingTimeMs?: number;
}

// Update progress event interface to include flow stages
export interface ProgressEvent {
  stage:
    | "connected"
    | "validation"
    | "cache-check"
    | "data-found"
    | "chassis-discovery"
    | "chassis-details"
    | "slot-extraction"
    | "port-extraction"
    | "flow-extraction"
    | "filtering"
    | "finalizing"
    | "completed"
    | "api-call";
  message: string;
  progress: number;
  currentStep: number;
  totalSteps: number;
  data?: {
    finalPortCount?: number;
    finalFlowCount?: number;
    portsProcessed?: number;
    flowsFound?: number;
    [key: string]: any;
  };
  timestamp: string;
  requestId?: string;
}

export type ProgressCallback = (progress: ProgressUpdate) => void;

// Job status interfaces for polling approach
export interface JobStatus {
  jobId: string;
  status: "queued" | "processing" | "completed" | "error" | "cancelled";
  stage: string;
  message: string;
  progress: number;
  currentStep: number;
  totalSteps: number;
  startTime: number;
  lastUpdate: number;
  runTimeMs?: number;
  runTimeFormatted?: string;
  lastUpdateAgo?: number;
  result?: PortWorkflowResponse;
  error?: string;
  request?: PortWorkflowRequest;
  processingStartTime?: number;
  completedAt?: number;
  failedAt?: number;
  cancelledAt?: number;
}

export interface JobListResponse {
  totalJobs: number;
  activeJobs: JobSummary[];
  completedJobs: JobSummary[];
  errorJobs: JobSummary[];
  jobs: JobSummary[];
}

export interface JobSummary {
  jobId: string;
  status: string;
  stage: string;
  progress: number;
  message: string;
  startTime: number;
  runTimeMs: number;
  request: {
    siteCode: string;
    path: string;
    direction: string;
  };
}

// SSE Event types
export interface SSEEvent {
  type: "progress" | "completion" | "error" | "heartbeat";
  success?: boolean;
  data?: any;
  error?: string;
  timestamp: string;
}
