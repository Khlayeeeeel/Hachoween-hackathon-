"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  BookOpen,
  CheckCircle2,
  Database,
  ExternalLink,
  Search,
  Trash2,
} from "lucide-react";
import type { Citation, DocumentRecord } from "@/types/contracts";

interface KnowledgeAskResponse {
  question: string;
  retrieval_mode: "keyword_local" | "vector_local";
  answer_mode: "local_model" | "extractive";
  insufficient_evidence: boolean;
  retrieved_source_count: number;
  answer: string;
  citations: Citation[];
}

export function KnowledgeView() {
  const [documents, setDocuments] = useState<DocumentRecord[]>([]);
  const [retrievalMode, setRetrievalMode] = useState<string>("keyword_local");
  const [totalChunks, setTotalChunks] = useState<number>(0);
  const [question, setQuestion] = useState("");
  const [answerData, setAnswerData] = useState<KnowledgeAskResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [asking, setAsking] = useState(false);
  const [indexingDocId, setIndexingDocId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const loadState = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [docsRes, statusRes] = await Promise.all([
        fetch("/api/v1/documents", { cache: "no-store" }),
        fetch("/api/v1/knowledge/status", { cache: "no-store" }),
      ]);
      const docsJson = await docsRes.json();
      const statusJson = await statusRes.json();
      if (!docsRes.ok) {
        throw new Error(docsJson?.error?.message ?? "Failed to load documents.");
      }
      setDocuments(docsJson.documents ?? []);
      setRetrievalMode(statusJson.retrieval_mode ?? "keyword_local");
      setTotalChunks(statusJson.total_chunks ?? 0);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Knowledge service unavailable."
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadState();
  }, [loadState]);

  const handleApprove = async (docId: string) => {
    setIndexingDocId(docId);
    setError(null);
    try {
      const res = await fetch(
        `/api/v1/knowledge/documents/${encodeURIComponent(docId)}/approve`,
        { method: "POST" }
      );
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data?.error?.message ?? "Failed to index document.");
      }
      await loadState();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Indexing failed.");
    } finally {
      setIndexingDocId(null);
    }
  };

  const handleExclude = async (docId: string) => {
    setIndexingDocId(docId);
    setError(null);
    try {
      const res = await fetch(
        `/api/v1/knowledge/documents/${encodeURIComponent(docId)}`,
        { method: "DELETE" }
      );
      if (!res.ok) {
        const data = await res.json().catch(() => null);
        throw new Error(data?.error?.message ?? "Failed to remove document.");
      }
      await loadState();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Removal failed.");
    } finally {
      setIndexingDocId(null);
    }
  };

  const handleAsk = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!question.trim()) return;
    setAsking(true);
    setError(null);
    try {
      const res = await fetch("/api/v1/knowledge/ask", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ question: question.trim() }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data?.error?.message ?? "Knowledge query failed.");
      }
      setAnswerData(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Query failed.");
    } finally {
      setAsking(false);
    }
  };

  const approvedDocs = documents.filter((d) => d.knowledge_approved);
  const excludedDocs = documents.filter((d) => !d.knowledge_approved);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-mirage-border pb-4">
        <div>
          <h1 className="flex items-center gap-2 text-lg font-semibold text-mirage-ivory">
            <BookOpen className="h-5 w-5 text-mirage-accent" aria-hidden="true" />
            Private Local Knowledge
          </h1>
          <p className="mt-1 text-xs text-mirage-muted">
            Retrieval-only local SQLite FTS5 index over user-approved documents.
            Zero automatic fine-tuning or model weight changes.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 text-xs">
          <span className="inline-flex items-center gap-1.5 rounded border border-mirage-valid/50 bg-mirage-valid/15 px-2.5 py-1 font-mono text-mirage-valid">
            <Database className="h-3.5 w-3.5" aria-hidden="true" />
            retrieval_mode={retrievalMode}
          </span>
          <span className="rounded border border-mirage-border bg-mirage-surface px-2.5 py-1 font-mono text-mirage-muted">
            {totalChunks} indexed chunk(s)
          </span>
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

      {/* Cited Question Interface */}
      <section className="rounded border border-mirage-border bg-mirage-surface p-5">
        <form onSubmit={handleAsk} className="flex flex-wrap gap-2">
          <div className="relative flex-1 min-w-[240px]">
            <Search
              className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-mirage-muted"
              aria-hidden="true"
            />
            <input
              type="search"
              value={question}
              onChange={(e) => setQuestion(e.target.value)}
              placeholder="Ask a grounded question over approved local documents..."
              aria-label="Ask private knowledge question"
              className="w-full rounded border border-mirage-border bg-mirage-bg py-2 pl-9 pr-3 text-xs text-mirage-ivory placeholder:text-mirage-muted"
            />
          </div>
          <button
            type="submit"
            disabled={asking || !question.trim()}
            className="rounded bg-mirage-accent px-4 py-2 text-xs font-semibold text-white hover:bg-mirage-accent/90 disabled:opacity-50"
          >
            {asking ? "Retrieving..." : "Ask with Citations"}
          </button>
        </form>

        {answerData && (
          <div className="mt-4 space-y-4 border-t border-mirage-border pt-4">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
              <div className="flex items-center gap-2 font-mono">
                <span className="rounded border border-mirage-border bg-mirage-bg px-2 py-0.5 text-mirage-accent">
                  answer_mode={answerData.answer_mode}
                </span>
                <span className="rounded border border-mirage-border bg-mirage-bg px-2 py-0.5 text-mirage-muted">
                  sources={answerData.retrieved_source_count}
                </span>
              </div>
              {answerData.insufficient_evidence && (
                <span className="inline-flex items-center gap-1 font-medium text-mirage-warning">
                  <AlertTriangle className="h-3.5 w-3.5" aria-hidden="true" />
                  Insufficient evidence
                </span>
              )}
            </div>

            <pre className="whitespace-pre-wrap rounded border border-mirage-border bg-mirage-bg p-3 font-sans text-xs leading-relaxed text-mirage-ivory">
              {answerData.answer}
            </pre>

            {answerData.citations.length > 0 && (
              <div className="space-y-2">
                <h2 className="text-xs font-semibold uppercase tracking-wider text-mirage-muted">
                  Supporting Citations ({answerData.citations.length})
                </h2>
                <div className="grid gap-2 md:grid-cols-2">
                  {answerData.citations.map((cit) => (
                    <Link
                      key={cit.citation_id}
                      href={`/workspace/documents/${cit.document_id}?page=${cit.page_number}&anchor=${encodeURIComponent(cit.text_anchor)}`}
                      className="flex flex-col justify-between rounded border border-mirage-border bg-mirage-bg p-3 text-xs hover:border-mirage-accent"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-medium text-mirage-accent">
                          {cit.document_name}
                        </span>
                        <span className="inline-flex items-center gap-1 font-mono text-[11px] text-mirage-muted">
                          p.{cit.page_number} · {cit.text_anchor}
                          <ExternalLink className="h-3 w-3" aria-hidden="true" />
                        </span>
                      </div>
                      <p className="mt-1.5 text-mirage-ivory">{cit.snippet}</p>
                    </Link>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}
      </section>

      {/* Approved vs Excluded Documents */}
      {loading ? (
        <div className="rounded border border-mirage-border bg-mirage-surface p-6 text-xs text-mirage-muted">
          Loading local knowledge inventory...
        </div>
      ) : (
        <div className="grid gap-5 md:grid-cols-2">
          <section className="rounded border border-mirage-border bg-mirage-surface p-4">
            <h2 className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-mirage-valid">
              <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
              Approved &amp; Indexed ({approvedDocs.length})
            </h2>
            <div className="mt-3 space-y-2">
              {approvedDocs.length === 0 ? (
                <p className="rounded border border-dashed border-mirage-border p-4 text-xs text-mirage-muted">
                  No documents approved for knowledge indexing yet.
                </p>
              ) : (
                approvedDocs.map((d) => (
                  <div
                    key={d.id}
                    className="flex items-center justify-between gap-2 rounded border border-mirage-border bg-mirage-bg px-3 py-2 text-xs"
                  >
                    <div>
                      <Link
                        href={`/workspace/documents/${d.id}`}
                        className="font-medium text-mirage-ivory hover:text-mirage-accent"
                      >
                        {d.display_name}
                      </Link>
                      <div className="font-mono text-[11px] text-mirage-muted">
                        {d.document_type} · {d.page_count} page(s)
                      </div>
                    </div>
                    <button
                      type="button"
                      disabled={indexingDocId === d.id}
                      onClick={() => handleExclude(d.id)}
                      className="inline-flex items-center gap-1 rounded border border-mirage-border px-2 py-1 text-mirage-muted hover:border-mirage-critical hover:text-mirage-critical"
                    >
                      <Trash2 className="h-3 w-3" aria-hidden="true" />
                      Remove
                    </button>
                  </div>
                ))
              )}
            </div>
          </section>

          <section className="rounded border border-mirage-border bg-mirage-surface p-4">
            <h2 className="text-xs font-semibold uppercase tracking-wider text-mirage-muted">
              Available / Excluded ({excludedDocs.length})
            </h2>
            <div className="mt-3 space-y-2">
              {excludedDocs.length === 0 ? (
                <p className="rounded border border-dashed border-mirage-border p-4 text-xs text-mirage-muted">
                  Import a document in Documents mode to approve it for local
                  knowledge retrieval.
                </p>
              ) : (
                excludedDocs.map((d) => (
                  <div
                    key={d.id}
                    className="flex items-center justify-between gap-2 rounded border border-mirage-border bg-mirage-bg px-3 py-2 text-xs"
                  >
                    <div>
                      <div className="font-medium text-mirage-ivory">
                        {d.display_name}
                      </div>
                      <div className="font-mono text-[11px] text-mirage-muted">
                        {d.processing_status}
                      </div>
                    </div>
                    <button
                      type="button"
                      disabled={
                        indexingDocId === d.id ||
                        (d.processing_status !== "completed" &&
                          d.processing_status !== "needs_review")
                      }
                      onClick={() => handleApprove(d.id)}
                      className="rounded bg-mirage-accent px-2.5 py-1 font-semibold text-white disabled:opacity-40"
                    >
                      {indexingDocId === d.id ? "Indexing..." : "Approve & Index"}
                    </button>
                  </div>
                ))
              )}
            </div>
          </section>
        </div>
      )}
    </div>
  );
}
