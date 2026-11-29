import { describe, expect, it } from "vitest";
import type {
  AnalysisJob,
  AuditEvent,
  EngineMode,
  ErrorEnvelope,
  HealthStatus,
  InvestigationResult,
} from "@/types/contracts";

describe("MIRAGE canonical TypeScript contracts", () => {
  it("supports demo mode with explicit simulated notice", () => {
    const mode: EngineMode = "demo";
    const result: InvestigationResult = {
      investigation_id: "inv-hero-001",
      identity_id: "id-hero-001",
      document_ids: ["doc-001", "doc-002"],
      engine_mode: mode,
      simulated: true,
      simulation_notice:
        "Simulated investigation result — XGBoost service is not connected.",
      adapter_version: "0.1.0",
      status: "completed",
      started_at: "2026-01-28T10:00:00Z",
      model_version: "demo-adapter-v1",
      rule_set_version: "1.0.0",
      risk_label: "Prioritization heuristic — not a fraud verdict",
      findings: [],
      evidence_refs: [],
      graph: { nodes: [], edges: [] },
      timeline: [],
      uncertainty_notes: [],
      human_review: { status: "pending_review" },
    };

    expect(result.engine_mode).toBe("demo");
    expect(result.simulated).toBe(true);
  });

  it("models HealthStatus, AnalysisJob, ErrorEnvelope, and AuditEvent", () => {
    const health: HealthStatus = {
      status: "degraded",
      version: "0.1.0",
      environment: "development",
      engine_mode: "demo",
      components: [
        {
          name: "application_core",
          status: "ready",
          detail: "Running",
          checked_at: "2026-01-28T10:00:00Z",
        },
        {
          name: "document_processor",
          status: "unavailable",
          detail: "Not enabled",
          checked_at: "2026-01-28T10:00:00Z",
        },
      ],
      timestamp: "2026-01-28T10:00:00Z",
    };

    const job: AnalysisJob = {
      job_id: "job-1",
      job_type: "document_extraction",
      target_id: "doc-1",
      status: "queued",
      progress_pct: 0,
      message: "Queued",
    };

    const err: ErrorEnvelope = {
      error: {
        code: "UNAVAILABLE",
        message: "Service unavailable",
        retryable: true,
        request_id: "req-1",
        timestamp: "2026-01-28T10:00:00Z",
      },
    };

    const audit: AuditEvent = {
      event_id: "aud-1",
      timestamp: "2026-01-28T10:00:00Z",
      category: "system",
      action: "health_check",
      actor: "system",
      resource_ids: [],
      outcome: "success",
      metadata: {},
    };

    expect(health.components).toHaveLength(2);
    expect(job.progress_pct).toBe(0);
    expect(err.error.retryable).toBe(true);
    expect(audit.outcome).toBe("success");
  });
});
