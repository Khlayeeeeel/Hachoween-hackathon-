/**
 * Canonical MIRAGE MVP Contracts (source of truth: docs/MVP_BUILD_CONTRACT.md).
 * Mirrors backend/app/schemas/contracts.py without duplicating shapes.
 */

export type ComponentState =
  | "ready"
  | "degraded"
  | "unavailable"
  | "starting"
  | "demo";

export type EngineMode = "demo" | "xgboost";

export type ComponentName =
  | "application_core"
  | "document_processor"
  | "knowledge_service"
  | "local_model"
  | "voice_service"
  | "investigation_engine"
  | "desktop_bridge";

export interface ComponentHealth {
  name: ComponentName;
  status: ComponentState;
  mode?: string | null;
  detail: string;
  checked_at: string;
}

export interface HealthStatus {
  status: ComponentState;
  version: string;
  environment: "development" | "production";
  engine_mode: EngineMode;
  components: ComponentHealth[];
  timestamp: string;
}

export interface ErrorDetail {
  code: string;
  message: string;
  details?: Record<string, unknown> | null;
  retryable: boolean;
  request_id: string;
  timestamp: string;
}

export interface ErrorEnvelope {
  error: ErrorDetail;
}

export type DocumentLifecycleStatus =
  | "uploaded"
  | "queued"
  | "processing"
  | "completed"
  | "needs_review"
  | "unsupported"
  | "ocr_unavailable"
  | "failed";

export interface DocumentRecord {
  id: string;
  workspace_id: string;
  display_name: string;
  document_type: string;
  mime_type: string;
  file_size_bytes: number;
  sha256: string;
  storage_id: string;
  processing_status: DocumentLifecycleStatus;
  page_count: number;
  summary_mode?: "extractive" | "local_model" | null;
  summary_text?: string | null;
  knowledge_approved: boolean;
  created_at: string;
  updated_at: string;
}

export interface DocumentPage {
  document_id: string;
  page_number: number;
  text: string;
  char_count: number;
  extraction_method: "pdf_text" | "text" | "ocr" | "none";
  confidence?: number | null;
}

export interface BoundingBox {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface ExtractedField {
  id: string;
  document_id: string;
  field_name: string;
  original_value: string;
  normalized_value?: string | null;
  value_type: "date" | "currency" | "reference" | "label" | "text";
  currency?: string | null;
  page_number: number;
  text_anchor: string;
  bounding_box?: BoundingBox | null;
  confidence?: number | null;
  extraction_method: "pdf_text" | "text" | "ocr" | "deterministic_regex";
  validation_status: "valid" | "needs_review" | "unverified";
}

export interface KnowledgeSource {
  chunk_id: string;
  workspace_id: string;
  document_id: string;
  document_name: string;
  document_type: string;
  page_number: number;
  text_anchor: string;
  content: string;
  content_hash: string;
  indexed_at: string;
  review_state: "approved" | "excluded";
  index_version: string;
  retrieval_mode: "keyword_local" | "vector_local";
}

export interface Citation {
  citation_id: string;
  document_id: string;
  document_name: string;
  page_number: number;
  text_anchor: string;
  snippet: string;
  score?: number | null;
}

export type JobStatus =
  | "queued"
  | "running"
  | "completed"
  | "failed"
  | "cancelled";

export interface AnalysisJob {
  job_id: string;
  job_type:
    | "document_extraction"
    | "knowledge_indexing"
    | "investigation_run"
    | "voice_transcription";
  target_id: string;
  status: JobStatus;
  progress_pct: number;
  message: string;
  started_at?: string | null;
  completed_at?: string | null;
  error?: ErrorDetail | null;
}

export type VoiceIntentName =
  | "open_application"
  | "create_workspace_folder"
  | "open_workspace_path"
  | "search_workspace"
  | "summarize_selected_document"
  | "show_selected_finding_evidence"
  | "open_latest_investigation"
  | "unknown";

export interface VoiceIntent {
  intent: VoiceIntentName;
  arguments: Record<string, string>;
  requires_confirmation: boolean;
  preview_summary: string;
  confidence?: number | null;
}

export interface PermissionDecision {
  decision: "allow" | "require_confirmation" | "deny";
  reason: string;
  scope_path?: string | null;
  confirmed_by_user: boolean;
}

export interface AssistantMessage {
  id: string;
  role: "user" | "assistant" | "system";
  content: string;
  provider_mode: "local_whisper" | "text_fallback";
  intent?: VoiceIntent | null;
  permission?: PermissionDecision | null;
  citations: Citation[];
  created_at: string;
}

export interface InvestigationEvidenceRef {
  document_id: string;
  field: string;
  value: string;
  page_number: number;
  text_anchor?: string | null;
}

export interface InvestigationFinding {
  id: string;
  rule_id: string;
  rule_version: string;
  category: "financial" | "temporal" | "cross_sector" | "graph" | "anomaly";
  severity: "informational" | "low" | "medium" | "high" | "critical";
  status: "pass" | "warning" | "fail" | "unknown" | "not_applicable";
  confidence?: number | null;
  title: string;
  explanation: string;
  evidence: InvestigationEvidenceRef[];
  related_entity_ids: string[];
  recommended_action: string;
}

export interface GraphNode {
  id: string;
  node_type: string;
  label: string;
  synthetic_ref?: string | null;
  attributes: Record<string, unknown>;
}

export interface GraphEdge {
  id: string;
  source: string;
  target: string;
  relationship: string;
  creation_method: "extracted" | "imported" | "inferred";
  status: "confirmed" | "provisional" | "disputed";
  evidence_ref?: string | null;
  valid_from?: string | null;
  valid_to?: string | null;
  confidence?: number | null;
}

export interface TimelineEvent {
  id: string;
  event_date: string;
  title: string;
  category: string;
  entity_id: string;
  document_id?: string | null;
  page_number?: number | null;
  description: string;
}

export interface HumanReviewState {
  status: "pending_review" | "confirmed" | "explained" | "escalated" | "closed";
  reviewer_notes?: string | null;
  updated_at?: string | null;
}

export interface InvestigationRequest {
  investigation_id: string;
  identity_id: string;
  document_ids: string[];
  scope: Array<"banking" | "insurance">;
}

export interface InvestigationResult {
  investigation_id: string;
  identity_id: string;
  document_ids: string[];
  engine_mode: EngineMode;
  simulated: boolean;
  simulation_notice?: string | null;
  adapter_version: string;
  fixture_id?: string | null;
  status: "queued" | "running" | "completed" | "failed" | "unavailable";
  started_at: string;
  completed_at?: string | null;
  model_version: string;
  rule_set_version: string;
  risk_index?: number | null;
  risk_band?: string | null;
  risk_label: string;
  findings: InvestigationFinding[];
  evidence_refs: InvestigationEvidenceRef[];
  graph: {
    nodes: GraphNode[];
    edges: GraphEdge[];
  };
  timeline: TimelineEvent[];
  confidence?: number | null;
  uncertainty_notes: string[];
  human_review: HumanReviewState;
  error?: ErrorDetail | null;
}

export interface AuditEvent {
  event_id: string;
  timestamp: string;
  category:
    | "document"
    | "knowledge"
    | "voice"
    | "investigation"
    | "filesystem"
    | "system";
  action: string;
  actor: "local_user" | "system";
  provider_mode?: string | null;
  resource_ids: string[];
  decision?: PermissionDecision | null;
  outcome: "success" | "cancelled" | "rejected" | "failed";
  metadata: Record<string, unknown>;
}
