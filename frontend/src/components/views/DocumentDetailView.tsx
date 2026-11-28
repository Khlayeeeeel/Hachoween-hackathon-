"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  ArrowLeft,
  ChevronLeft,
  ChevronRight,
  FileText,
  Sparkles,
} from "lucide-react";
import type {
  Citation,
  DocumentPage,
  DocumentRecord,
  ExtractedField,
} from "@/types/contracts";

interface DocumentDetailViewProps {
  documentId: string;
  initialPage?: number;
  initialAnchor?: string | null;
}

export function DocumentDetailView({
  documentId,
  initialPage = 1,
  initialAnchor = null,
}: DocumentDetailViewProps) {
  const [doc, setDoc] = useState<DocumentRecord | null>(null);
  const [pages, setPages] = useState<DocumentPage[]>([]);
  const [fields, setFields] = useState<ExtractedField[]>([]);
  const [citations, setCitations] = useState<Citation[]>([]);
  const [activePageNum, setActivePageNum] = useState(initialPage);
  const [activeAnchor, setActiveAnchor] = useState<string | null>(initialAnchor);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadAll = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [docRes, pagesRes, fieldsRes] = await Promise.all([
        fetch(`/api/v1/documents/${encodeURIComponent(documentId)}`, {
          cache: "no-store",
        }),
        fetch(`/api/v1/documents/${encodeURIComponent(documentId)}/pages`, {
          cache: "no-store",
        }),
        fetch(`/api/v1/documents/${encodeURIComponent(documentId)}/fields`, {
          cache: "no-store",
        }),
      ]);
      const docData = await docRes.json();
      if (!docRes.ok) {
        throw new Error(docData?.error?.message ?? "Document not found.");
      }
      const pagesData = await pagesRes.json();
      const fieldsData = await fieldsRes.json();
      setDoc(docData.document);
      setCitations(docData.summary_citations ?? []);
      setPages(pagesData.pages ?? []);
      setFields(fieldsData.fields ?? []);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load document.");
    } finally {
      setLoading(false);
    }
  }, [documentId]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const handleRegenerateSummary = async () => {
    const res = await fetch(
      `/api/v1/documents/${encodeURIComponent(documentId)}/summarize`,
      { method: "POST" }
    );
    if (res.ok) {
      const data = await res.json();
      setDoc(data.document);
      setCitations(data.summary_citations ?? []);
    }
  };

  if (loading) {
    return (
      <div className="rounded border border-mirage-border bg-mirage-surface p-6 text-xs text-mirage-muted">
        Loading extracted document details...
      </div>
    );
  }

  if (error || !doc) {
    return (
      <div className="space-y-3">
        <div
          role="alert"
          className="rounded border border-mirage-critical/50 bg-mirage-critical/15 p-4 text-xs text-mirage-critical"
        >
          {error ?? "Document not found."}
        </div>
        <Link
          href="/workspace/documents"
          className="inline-block text-xs text-mirage-accent hover:underline"
        >
          Back to documents
        </Link>
      </div>
    );
  }

  const currentPage =
    pages.find((p) => p.page_number === activePageNum) ?? pages[0] ?? null;
  const lines = (currentPage?.text ?? "").split(/\r?\n/);

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-mirage-border pb-4">
        <div className="flex items-center gap-3">
          <Link
            href="/workspace/documents"
            className="inline-flex items-center gap-1 rounded border border-mirage-border bg-mirage-surface px-2.5 py-1 text-xs text-mirage-ivory hover:border-mirage-accent"
          >
            <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
            Documents
          </Link>
          <div>
            <h1 className="flex items-center gap-2 text-base font-semibold text-mirage-ivory">
              <FileText className="h-4 w-4 text-mirage-accent" aria-hidden="true" />
              {doc.display_name}
            </h1>
            <p className="font-mono text-[11px] text-mirage-muted">
              {doc.document_type} · {doc.mime_type} · {doc.page_count} page(s) ·{" "}
              status: {doc.processing_status}
            </p>
          </div>
        </div>

        <span className="rounded border border-mirage-accent/40 bg-mirage-accent/10 px-3 py-1 text-xs font-medium text-mirage-accent">
          Document Intelligence — no investigation scoring
        </span>
      </div>

      {doc.processing_status === "ocr_unavailable" && (
        <div
          role="status"
          className="flex items-center gap-2 rounded border border-mirage-warning/50 bg-mirage-warning/15 px-4 py-3 text-xs text-mirage-warning"
        >
          <AlertTriangle className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>
            OCR is unavailable on this workstation (`ocr_unavailable`). Image
            text was not fabricated.
          </span>
        </div>
      )}

      {/* Local Summary Section */}
      <section className="rounded border border-mirage-border bg-mirage-surface p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-xs font-semibold text-mirage-ivory">
            <Sparkles className="h-4 w-4 text-mirage-accent" aria-hidden="true" />
            <span>
              {doc.summary_mode === "local_model"
                ? "Local model summary"
                : "Local extractive summary"}
            </span>
          </div>
          <button
            type="button"
            onClick={handleRegenerateSummary}
            className="rounded border border-mirage-border bg-mirage-bg px-2.5 py-1 text-xs text-mirage-ivory hover:border-mirage-accent"
          >
            Regenerate Summary
          </button>
        </div>

        <pre className="mt-3 whitespace-pre-wrap rounded border border-mirage-border bg-mirage-bg p-3 font-sans text-xs leading-relaxed text-mirage-ivory">
          {doc.summary_text ??
            "No text available to generate an extractive summary."}
        </pre>

        {citations.length > 0 && (
          <div className="mt-3 flex flex-wrap gap-2">
            {citations.map((c) => (
              <button
                key={c.citation_id}
                type="button"
                onClick={() => {
                  setActivePageNum(c.page_number);
                  setActiveAnchor(c.text_anchor);
                }}
                className="rounded border border-mirage-accent/40 bg-mirage-accent/10 px-2 py-1 font-mono text-[11px] text-mirage-accent hover:bg-mirage-accent/20"
              >
                Citation: Page {c.page_number} ({c.text_anchor})
              </button>
            ))}
          </div>
        )}
      </section>

      <div className="grid gap-5 lg:grid-cols-12">
        {/* Safe Text Facsimile & Page Navigation */}
        <section className="rounded border border-mirage-border bg-mirage-surface p-4 lg:col-span-7">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="text-xs font-semibold uppercase tracking-wider text-mirage-muted">
              Extracted Page Content (Safe Text Preview)
            </h2>
            <div className="flex items-center gap-2 text-xs">
              <button
                type="button"
                disabled={activePageNum <= 1}
                onClick={() => setActivePageNum((p) => Math.max(1, p - 1))}
                aria-label="Previous page"
                className="rounded border border-mirage-border bg-mirage-bg p-1 disabled:opacity-40"
              >
                <ChevronLeft className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
              <span className="font-mono text-mirage-ivory">
                Page {currentPage?.page_number ?? 0} / {pages.length}
              </span>
              <button
                type="button"
                disabled={activePageNum >= pages.length}
                onClick={() =>
                  setActivePageNum((p) => Math.min(pages.length, p + 1))
                }
                aria-label="Next page"
                className="rounded border border-mirage-border bg-mirage-bg p-1 disabled:opacity-40"
              >
                <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            </div>
          </div>

          {currentPage && currentPage.text ? (
            <div className="max-h-[420px] space-y-0.5 overflow-auto rounded border border-mirage-border bg-mirage-bg p-3 font-mono text-xs">
              {lines.map((ln, idx) => {
                const anchor = `line:${idx + 1}`;
                const highlighted = activeAnchor === anchor;
                return (
                  <div
                    key={anchor}
                    className={`flex gap-3 px-1.5 py-0.5 ${
                      highlighted
                        ? "rounded bg-mirage-accent/25 text-mirage-ivory"
                        : "text-mirage-muted"
                    }`}
                  >
                    <span className="w-8 shrink-0 select-none text-right text-[10px] opacity-60">
                      {idx + 1}
                    </span>
                    <span className="whitespace-pre-wrap break-all text-mirage-ivory">
                      {ln || " "}
                    </span>
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="rounded border border-dashed border-mirage-border p-6 text-center text-xs text-mirage-muted">
              No extracted text on this page.
            </div>
          )}
        </section>

        {/* Extracted Fields */}
        <section className="rounded border border-mirage-border bg-mirage-surface p-4 lg:col-span-5">
          <h2 className="mb-3 text-xs font-semibold uppercase tracking-wider text-mirage-muted">
            Extracted Fields ({fields.length})
          </h2>

          {fields.length === 0 ? (
            <div className="rounded border border-dashed border-mirage-border p-6 text-center text-xs text-mirage-muted">
              No structured fields extracted.
            </div>
          ) : (
            <div className="max-h-[420px] space-y-2 overflow-auto">
              {fields.map((f) => (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => {
                    setActivePageNum(f.page_number);
                    setActiveAnchor(f.text_anchor);
                  }}
                  className="w-full rounded border border-mirage-border bg-mirage-bg p-2.5 text-left text-xs hover:border-mirage-accent"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono font-semibold text-mirage-accent">
                      {f.field_name}
                    </span>
                    <span className="font-mono text-[10px] text-mirage-muted">
                      p.{f.page_number} · {f.text_anchor}
                    </span>
                  </div>
                  <div className="mt-1 text-mirage-ivory">
                    Original: <span className="font-mono">{f.original_value}</span>
                  </div>
                  {f.normalized_value &&
                    f.normalized_value !== f.original_value && (
                      <div className="text-mirage-valid">
                        Normalized:{" "}
                        <span className="font-mono">{f.normalized_value}</span>
                      </div>
                    )}
                  {f.confidence != null && (
                    <div className="text-[11px] text-mirage-muted">
                      Processor confidence: {f.confidence}
                    </div>
                  )}
                </button>
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
