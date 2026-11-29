"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  Calendar,
  CheckCircle2,
  CheckSquare,
  FileText,
  GitBranch,
  Info,
  Play,
  ShieldAlert,
} from "lucide-react";
import { InvestigationGraph } from "@/components/graph/InvestigationGraph";
import { StatusBadge } from "@/components/StatusBadge";
import {
  HERO_DEMO_INVESTIGATION,
  HERO_INVESTIGATION_SUMMARY,
  SIMULATION_NOTICE,
} from "@/lib/data/heroCase";
import { useMirageStore } from "@/lib/store";
import type {
  EngineMode,
  HumanReviewState,
  InvestigationResult,
} from "@/types/contracts";

interface InvestigationRoomViewProps {
  investigationId: string;
}

export function InvestigationRoomView({
  investigationId,
}: InvestigationRoomViewProps) {
  const {
    selectedNodeId,
    selectedEdgeId,
    selectedFindingId,
    selectedEventId,
    graphViewMode,
    setSelectedInvestigationId,
    selectNode,
    selectEdge,
    selectFinding,
    selectTimelineEvent,
    setGraphViewMode,
    clearInvestigationSelection,
  } = useMirageStore();

  const [result, setResult] = useState<InvestigationResult | null>(null);
  const [loading, setLoading] = useState(true);
  const [running, setRunning] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [centerTab, setCenterTab] = useState<"graph" | "timeline">("graph");
  const [engineMode, setEngineMode] = useState<EngineMode>("demo");
  const [reviewStatus, setReviewStatus] =
    useState<HumanReviewState["status"]>("pending_review");
  const [reviewNotes, setReviewNotes] = useState("");
  const [reviewSavedAt, setReviewSavedAt] = useState<string | null>(null);

  useEffect(() => {
    setSelectedInvestigationId(investigationId);
  }, [investigationId, setSelectedInvestigationId]);

  useEffect(() => {
    let active = true;
    async function loadInvestigation() {
      setLoading(true);
      setError(null);
      try {
        const res = await fetch(
          `/api/v1/investigations/${encodeURIComponent(investigationId)}`,
          { cache: "no-store" }
        );
        if (res.ok) {
          const data = (await res.json()) as InvestigationResult;
          if (active) {
            setResult(data);
            setEngineMode(data.engine_mode);
            setReviewStatus(data.human_review.status);
            setReviewNotes(data.human_review.reviewer_notes ?? "");
            setReviewSavedAt(data.human_review.updated_at ?? null);
          }
          return;
        }
        // In Step 02 (before Step 05 backend endpoint exists), load canonical synthetic hero case
        if (
          active &&
          investigationId === HERO_INVESTIGATION_SUMMARY.investigation_id
        ) {
          setResult(HERO_DEMO_INVESTIGATION);
          setEngineMode(HERO_DEMO_INVESTIGATION.engine_mode);
        } else if (active) {
          setError(`Investigation '${investigationId}' was not found.`);
        }
      } catch {
        if (
          active &&
          investigationId === HERO_INVESTIGATION_SUMMARY.investigation_id
        ) {
          setResult(HERO_DEMO_INVESTIGATION);
          setEngineMode(HERO_DEMO_INVESTIGATION.engine_mode);
        } else if (active) {
          setError("Unable to reach investigation service.");
        }
      } finally {
        if (active) setLoading(false);
      }
    }
    loadInvestigation();
    return () => {
      active = false;
    };
  }, [investigationId]);

  const handleRunAnalysis = async () => {
    setRunning(true);
    setError(null);
    try {
      const res = await fetch(
        `/api/v1/investigations/${encodeURIComponent(investigationId)}/analyze`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            investigation_id: investigationId,
            identity_id:
              result?.identity_id ?? HERO_INVESTIGATION_SUMMARY.identity_id,
            document_ids:
              result?.document_ids ?? HERO_DEMO_INVESTIGATION.document_ids,
            scope: ["banking", "insurance"],
          }),
        }
      );
      if (res.ok) {
        const updated = (await res.json()) as InvestigationResult;
        setResult(updated);
        setEngineMode(updated.engine_mode);
        return;
      }
      if (res.status === 404) {
        // Step 02 deterministic local hero fallback prior to Step 05 backend adapter
        setResult({
          ...HERO_DEMO_INVESTIGATION,
          completed_at: new Date().toISOString(),
        });
        return;
      }
      const errBody = await res.json().catch(() => null);
      setError(
        errBody?.error?.message ??
          "Investigation engine is currently unavailable."
      );
    } catch {
      setResult({
        ...HERO_DEMO_INVESTIGATION,
        completed_at: new Date().toISOString(),
      });
    } finally {
      setRunning(false);
    }
  };

  const handleSaveReview = async (e: React.FormEvent) => {
    e.preventDefault();
    const now = new Date().toISOString();
    try {
      const res = await fetch(
        `/api/v1/investigations/${encodeURIComponent(investigationId)}/review`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            status: reviewStatus,
            reviewer_notes: reviewNotes,
          }),
        }
      );
      if (res.ok) {
        const updated = (await res.json()) as HumanReviewState;
        setReviewStatus(updated.status);
        setReviewSavedAt(updated.updated_at ?? now);
        return;
      }
    } catch {
      // Local fallback prior to Step 05 backend persistence
    }
    setReviewSavedAt(now);
  };

  if (loading) {
    return (
      <div className="rounded border border-mirage-border bg-mirage-surface p-6 text-sm text-mirage-muted">
        Loading investigation workspace...
      </div>
    );
  }

  if (error && !result) {
    return (
      <div className="space-y-4">
        <div
          role="alert"
          className="rounded border border-mirage-critical/50 bg-mirage-critical/15 p-4 text-sm text-mirage-critical"
        >
          {error}
        </div>
        <Link
          href="/workspace/investigations"
          className="inline-block text-xs text-mirage-accent hover:underline"
        >
          Back to investigations
        </Link>
      </div>
    );
  }

  if (!result) return null;

  const activeFinding =
    result.findings.find((f) => f.id === selectedFindingId) ?? null;
  const activeNode =
    result.graph.nodes.find((n) => n.id === selectedNodeId) ?? null;
  const activeEdge =
    result.graph.edges.find((e) => e.id === selectedEdgeId) ?? null;

  const filteredNodes =
    graphViewMode === "investigation" && activeFinding
      ? result.graph.nodes.filter(
          (n) =>
            activeFinding.related_entity_ids.includes(n.id) ||
            n.id === `node-${activeFinding.id}`
        )
      : result.graph.nodes;

  const visibleNodeIds = new Set(filteredNodes.map((n) => n.id));
  const filteredEdges = result.graph.edges.filter(
    (e) => visibleNodeIds.has(e.source) && visibleNodeIds.has(e.target)
  );

  return (
    <div className="space-y-5">
      {/* Persistent non-negotiable demo / simulation notice */}
      {result.simulated || engineMode === "demo" ? (
        <div
          role="status"
          className="flex flex-wrap items-center justify-between gap-3 rounded border border-mirage-warning/60 bg-mirage-warning/15 px-4 py-3 text-xs font-semibold text-mirage-warning"
        >
          <div className="flex items-center gap-2">
            <AlertTriangle className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{SIMULATION_NOTICE}</span>
          </div>
          <div className="flex items-center gap-2 font-mono text-[11px]">
            <span>engine_mode={result.engine_mode}</span>
            <span>·</span>
            <span>adapter={result.adapter_version}</span>
            {result.fixture_id && (
              <>
                <span>·</span>
                <span>fixture={result.fixture_id}</span>
              </>
            )}
          </div>
        </div>
      ) : (
        <div
          role="status"
          className="flex flex-wrap items-center justify-between gap-3 rounded border border-emerald-500/60 bg-emerald-500/15 px-4 py-3 text-xs font-semibold text-emerald-400"
        >
          <div className="flex items-center gap-2">
            <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>XGBoost Fraud Engine connected — Live model scoring ({result.model_version})</span>
          </div>
          <div className="flex items-center gap-2 font-mono text-[11px]">
            <span>engine_mode={result.engine_mode}</span>
            <span>·</span>
            <span>risk_score={result.risk_index}%</span>
            <span>·</span>
            <span>risk_band={result.risk_band}</span>
          </div>
        </div>
      )}

      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4 rounded border border-mirage-border bg-mirage-surface p-4">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-lg font-semibold text-mirage-ivory">
              {HERO_INVESTIGATION_SUMMARY.display_name}
            </h1>
            <span className="rounded border border-mirage-border bg-mirage-bg px-2 py-0.5 font-mono text-xs text-mirage-accent">
              {result.investigation_id}
            </span>
            <StatusBadge
              state={result.simulated ? "demo" : "ready"}
              label={result.simulated ? "Demo result" : "Verified engine"}
            />
          </div>
          <p className="mt-1 text-xs text-mirage-muted">
            Identity: {result.identity_id} · Documents:{" "}
            {result.document_ids.join(", ")} · Rule set:{" "}
            {result.rule_set_version}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="rounded border border-mirage-border bg-mirage-bg px-3 py-1.5 text-right">
            <div className="text-[10px] uppercase tracking-wider text-mirage-muted">
              Priority Index (Heuristic)
            </div>
            <div className="text-sm font-semibold text-mirage-warning">
              {result.risk_index ?? "—"} / 100
            </div>
          </div>

          <button
            type="button"
            onClick={handleRunAnalysis}
            disabled={running}
            className="inline-flex items-center gap-1.5 rounded bg-mirage-accent px-3.5 py-2 text-xs font-semibold text-white hover:bg-mirage-accent/90 disabled:opacity-50"
          >
            <Play className="h-3.5 w-3.5" aria-hidden="true" />
            {running ? "Running..." : "Run Analysis"}
          </button>
        </div>
      </div>

      {error && (
        <div
          role="alert"
          className="rounded border border-mirage-critical/50 bg-mirage-critical/15 px-4 py-3 text-xs text-mirage-critical"
        >
          {error}
        </div>
      )}

      {/* Main 3-column analytical Investigation Room */}
      <div className="grid gap-4 lg:grid-cols-12">
        {/* Left panel: controls & navigation */}
        <aside className="space-y-4 rounded border border-mirage-border bg-mirage-surface p-4 lg:col-span-3">
          <div>
            <h2 className="text-xs font-semibold uppercase tracking-wider text-mirage-muted">
              Graph Mode
            </h2>
            <div className="mt-2 grid grid-cols-2 gap-1.5">
              <button
                type="button"
                onClick={() => setGraphViewMode("investigation")}
                className={`rounded border px-2 py-1.5 text-xs font-medium ${
                  graphViewMode === "investigation"
                    ? "border-mirage-accent bg-mirage-accent/20 text-mirage-ivory"
                    : "border-mirage-border bg-mirage-bg text-mirage-muted"
                }`}
              >
                Investigation
              </button>
              <button
                type="button"
                onClick={() => setGraphViewMode("identity")}
                className={`rounded border px-2 py-1.5 text-xs font-medium ${
                  graphViewMode === "identity"
                    ? "border-mirage-accent bg-mirage-accent/20 text-mirage-ivory"
                    : "border-mirage-border bg-mirage-bg text-mirage-muted"
                }`}
              >
                Full Identity
              </button>
            </div>
          </div>

          <div>
            <h2 className="text-xs font-semibold uppercase tracking-wider text-mirage-muted">
              Center View
            </h2>
            <div className="mt-2 grid grid-cols-2 gap-1.5">
              <button
                type="button"
                onClick={() => setCenterTab("graph")}
                className={`inline-flex items-center justify-center gap-1 rounded border px-2 py-1.5 text-xs font-medium ${
                  centerTab === "graph"
                    ? "border-mirage-accent bg-mirage-accent/20 text-mirage-ivory"
                    : "border-mirage-border bg-mirage-bg text-mirage-muted"
                }`}
              >
                <GitBranch className="h-3.5 w-3.5" aria-hidden="true" />
                Graph
              </button>
              <button
                type="button"
                onClick={() => setCenterTab("timeline")}
                className={`inline-flex items-center justify-center gap-1 rounded border px-2 py-1.5 text-xs font-medium ${
                  centerTab === "timeline"
                    ? "border-mirage-accent bg-mirage-accent/20 text-mirage-ivory"
                    : "border-mirage-border bg-mirage-bg text-mirage-muted"
                }`}
              >
                <Calendar className="h-3.5 w-3.5" aria-hidden="true" />
                Timeline
              </button>
            </div>
          </div>

          <div>
            <div className="flex items-center justify-between">
              <h2 className="text-xs font-semibold uppercase tracking-wider text-mirage-muted">
                Findings ({result.findings.length})
              </h2>
              {selectedFindingId && (
                <button
                  type="button"
                  onClick={clearInvestigationSelection}
                  className="text-[11px] text-mirage-accent hover:underline"
                >
                  Clear filter
                </button>
              )}
            </div>
            <div className="mt-2 space-y-2">
              {result.findings.map((finding) => {
                const isSelected = finding.id === selectedFindingId;
                return (
                  <button
                    key={finding.id}
                    type="button"
                    onClick={() => selectFinding(isSelected ? null : finding.id)}
                    className={`w-full rounded border p-2.5 text-left transition-colors ${
                      isSelected
                        ? "border-mirage-warning bg-mirage-warning/15"
                        : "border-mirage-border bg-mirage-bg hover:border-mirage-warning/60"
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2 text-[11px]">
                      <span className="font-mono font-semibold text-mirage-warning">
                        {finding.rule_id}
                      </span>
                      <span className="uppercase text-mirage-muted">
                        {finding.severity}
                      </span>
                    </div>
                    <div className="mt-1 text-xs font-medium text-mirage-ivory">
                      {finding.title}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="rounded border border-mirage-border bg-mirage-bg p-3 text-[11px] text-mirage-muted">
            <div className="flex items-center gap-1.5 font-semibold text-mirage-ivory">
              <Info className="h-3.5 w-3.5 text-mirage-accent" aria-hidden="true" />
              Methodology Note
            </div>
            <p className="mt-1">{result.risk_label}.</p>
          </div>
        </aside>

        {/* Center canvas: Interactive Graph or Timeline */}
        <section className="rounded border border-mirage-border bg-mirage-surface p-4 lg:col-span-6">
          {centerTab === "graph" ? (
            <div className="space-y-3">
              <div className="flex items-center justify-between text-xs text-mirage-muted">
                <span>
                  Click any node or edge to inspect provenance and highlight
                  connected evidence.
                </span>
                <span className="font-mono">
                  {filteredNodes.length} nodes · {filteredEdges.length} edges
                </span>
              </div>
              <InvestigationGraph
                rawNodes={filteredNodes}
                rawEdges={filteredEdges}
                selectedNodeId={selectedNodeId}
                selectedEdgeId={selectedEdgeId}
                selectedFindingRelatedIds={
                  activeFinding?.related_entity_ids ?? []
                }
                onSelectNode={selectNode}
                onSelectEdge={selectEdge}
              />
            </div>
          ) : (
            <div className="space-y-3">
              <h2 className="text-sm font-semibold text-mirage-ivory">
                Chronological Financial Timeline
              </h2>
              <div className="space-y-2.5">
                {result.timeline.map((evt) => {
                  const isSelected = evt.id === selectedEventId;
                  return (
                    <button
                      key={evt.id}
                      type="button"
                      onClick={() =>
                        selectTimelineEvent(evt.id, evt.entity_id)
                      }
                      className={`w-full rounded border p-3 text-left ${
                        isSelected
                          ? "border-mirage-accent bg-mirage-accent/15"
                          : "border-mirage-border bg-mirage-bg hover:border-mirage-accent/60"
                      }`}
                    >
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-mono font-semibold text-mirage-accent">
                          {evt.event_date}
                        </span>
                        <span className="uppercase text-mirage-muted">
                          {evt.category}
                        </span>
                      </div>
                      <div className="mt-1 text-sm font-medium text-mirage-ivory">
                        {evt.title}
                      </div>
                      <p className="mt-1 text-xs text-mirage-muted">
                        {evt.description}
                      </p>
                      {evt.document_id && (
                        <div className="mt-1.5 font-mono text-[11px] text-mirage-muted">
                          Source: {evt.document_id} (page {evt.page_number ?? 1})
                        </div>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </section>

        {/* Right panel: contextual inspector + human review */}
        <aside className="space-y-4 rounded border border-mirage-border bg-mirage-surface p-4 lg:col-span-3">
          <div>
            <h2 className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-mirage-muted">
              <ShieldAlert className="h-3.5 w-3.5 text-mirage-accent" aria-hidden="true" />
              Evidence &amp; Selection Inspector
            </h2>

            {activeNode && (
              <div className="mt-3 space-y-2 rounded border border-mirage-border bg-mirage-bg p-3 text-xs">
                <div className="font-semibold text-mirage-ivory">
                  {activeNode.label}
                </div>
                <div className="font-mono text-[11px] text-mirage-accent">
                  {activeNode.node_type} · {activeNode.synthetic_ref ?? activeNode.id}
                </div>
                <pre className="overflow-x-auto rounded bg-mirage-surface p-2 font-mono text-[11px] text-mirage-muted">
                  {JSON.stringify(activeNode.attributes, null, 2)}
                </pre>
              </div>
            )}

            {activeEdge && (
              <div className="mt-3 space-y-1.5 rounded border border-mirage-border bg-mirage-bg p-3 text-xs">
                <div className="font-mono font-semibold text-mirage-accent">
                  {activeEdge.relationship}
                </div>
                <div className="text-mirage-muted">
                  Status: <span className="text-mirage-ivory">{activeEdge.status}</span>{" "}
                  ({activeEdge.creation_method})
                </div>
                {activeEdge.evidence_ref && (
                  <div className="font-mono text-[11px] text-mirage-ivory">
                    Evidence: {activeEdge.evidence_ref}
                  </div>
                )}
                {activeEdge.valid_from && (
                  <div className="text-[11px] text-mirage-muted">
                    Valid from: {activeEdge.valid_from}
                  </div>
                )}
                {activeEdge.confidence != null && (
                  <div className="text-[11px] text-mirage-muted">
                    Relationship confidence: {activeEdge.confidence}
                  </div>
                )}
              </div>
            )}

            {activeFinding && (
              <div className="mt-3 space-y-2 rounded border border-mirage-warning/50 bg-mirage-warning/10 p-3 text-xs">
                <div className="font-semibold text-mirage-warning">
                  {activeFinding.rule_id}: {activeFinding.title}
                </div>
                <p className="text-mirage-ivory">{activeFinding.explanation}</p>
                <div className="space-y-1 border-t border-mirage-warning/30 pt-2">
                  <div className="font-semibold text-mirage-ivory">
                    Supporting Evidence
                  </div>
                  {activeFinding.evidence.map((ev, i) => (
                    <div
                      key={`${ev.document_id}-${i}`}
                      className="flex items-start gap-1.5 font-mono text-[11px] text-mirage-ivory"
                    >
                      <FileText className="mt-0.5 h-3 w-3 shrink-0 text-mirage-accent" aria-hidden="true" />
                      <span>
                        {ev.document_id} p.{ev.page_number} · {ev.field}=
                        {ev.value}
                      </span>
                    </div>
                  ))}
                </div>
                <div className="border-t border-mirage-warning/30 pt-2 text-[11px] text-mirage-muted">
                  <strong className="text-mirage-ivory">Recommended action:</strong>{" "}
                  {activeFinding.recommended_action}
                </div>
              </div>
            )}

            {!activeNode && !activeEdge && !activeFinding && (
              <p className="mt-3 rounded border border-dashed border-mirage-border p-3 text-xs text-mirage-muted">
                Select a node, edge, timeline event, or finding to inspect
                exact provenance.
              </p>
            )}
          </div>

          {/* Separate Human Review State */}
          <form
            onSubmit={handleSaveReview}
            className="space-y-2.5 border-t border-mirage-border pt-4"
          >
            <h2 className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-mirage-muted">
              <CheckSquare className="h-3.5 w-3.5 text-mirage-valid" aria-hidden="true" />
              Human Investigator Review
            </h2>
            <p className="text-[11px] text-mirage-muted">
              Recorded separately from machine findings. Does not modify source
              evidence.
            </p>
            <label className="block text-xs">
              <span className="text-mirage-muted">Decision state</span>
              <select
                value={reviewStatus}
                onChange={(e) =>
                  setReviewStatus(e.target.value as HumanReviewState["status"])
                }
                className="mt-1 w-full rounded border border-mirage-border bg-mirage-bg px-2.5 py-1.5 text-xs text-mirage-ivory"
              >
                <option value="pending_review">Pending review</option>
                <option value="confirmed">Confirmed relevant</option>
                <option value="explained">Explained / legitimate</option>
                <option value="escalated">Escalated for verification</option>
                <option value="closed">Closed</option>
              </select>
            </label>
            <label className="block text-xs">
              <span className="text-mirage-muted">Reviewer notes</span>
              <textarea
                rows={3}
                value={reviewNotes}
                onChange={(e) => setReviewNotes(e.target.value)}
                placeholder="Record verification steps or HR confirmation notes..."
                className="mt-1 w-full rounded border border-mirage-border bg-mirage-bg px-2.5 py-1.5 text-xs text-mirage-ivory placeholder:text-mirage-muted"
              />
            </label>
            <button
              type="submit"
              className="w-full rounded border border-mirage-valid/60 bg-mirage-valid/15 px-3 py-1.5 text-xs font-semibold text-mirage-valid hover:bg-mirage-valid/25"
            >
              Save Human Review
            </button>
            {reviewSavedAt && (
              <div className="font-mono text-[10px] text-mirage-valid">
                Saved locally at {reviewSavedAt}
              </div>
            )}
          </form>
        </aside>
      </div>
    </div>
  );
}
