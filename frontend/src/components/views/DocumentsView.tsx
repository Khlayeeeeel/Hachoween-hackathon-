"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  ArrowUpDown,
  FileText,
  RefreshCw,
  Search,
  Trash2,
  Upload,
} from "lucide-react";
import type { DocumentRecord } from "@/types/contracts";

export function DocumentsView() {
  const [documents, setDocuments] = useState<DocumentRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [sortBy, setSortBy] = useState<"newest" | "name">("newest");
  const [deleteTarget, setDeleteTarget] = useState<DocumentRecord | null>(null);

  const loadDocuments = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/v1/documents", { cache: "no-store" });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data?.error?.message ?? "Failed to load documents.");
      }
      setDocuments(data.documents ?? []);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Document service error.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadDocuments();
  }, [loadDocuments]);

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    setError(null);
    try {
      const form = new FormData();
      form.append("file", file);
      const res = await fetch("/api/v1/documents/upload", {
        method: "POST",
        body: form,
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data?.error?.message ?? "Upload failed.");
      }
      await loadDocuments();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Upload failed.");
    } finally {
      setUploading(false);
      e.target.value = "";
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setError(null);
    try {
      const res = await fetch(
        `/api/v1/documents/${encodeURIComponent(deleteTarget.id)}?confirm=true`,
        { method: "DELETE" }
      );
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data?.error?.message ?? "Failed to delete document.");
      }
      setDeleteTarget(null);
      await loadDocuments();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Delete failed.");
    }
  };

  const filteredDocs = useMemo(() => {
    const needle = searchQuery.trim().toLowerCase();
    const list = documents.filter(
      (d) =>
        d.display_name.toLowerCase().includes(needle) ||
        d.document_type.toLowerCase().includes(needle) ||
        d.processing_status.toLowerCase().includes(needle)
    );
    if (sortBy === "name") {
      return [...list].sort((a, b) =>
        a.display_name.localeCompare(b.display_name)
      );
    }
    return list;
  }, [documents, searchQuery, sortBy]);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-mirage-border pb-4">
        <div>
          <h1 className="flex items-center gap-2 text-lg font-semibold text-mirage-ivory">
            <FileText className="h-5 w-5 text-mirage-accent" aria-hidden="true" />
            Document Intelligence
          </h1>
          <p className="mt-1 text-xs text-mirage-muted">
            Import local synthetic documents, inspect extracted pages and
            normalized fields, and generate grounded local summaries.
          </p>
        </div>

        <span className="rounded border border-mirage-accent/40 bg-mirage-accent/10 px-3 py-1 text-xs font-medium text-mirage-accent">
          Document Intelligence — no investigation scoring
        </span>
      </div>

      {/* Import bar & supported types guidance */}
      <div className="flex flex-wrap items-center justify-between gap-4 rounded border border-mirage-border bg-mirage-surface p-4">
        <div className="space-y-1 text-xs">
          <div className="font-semibold text-mirage-ivory">
            Import Local Document
          </div>
          <p className="text-mirage-muted">
            Supported: PDF (`.pdf`), plain text (`.txt`), PNG/JPEG (`.png`,
            `.jpg` — requires local OCR when installed). Maximum file size: 15
            MB. Content is treated as untrusted text.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <label className="inline-flex cursor-pointer items-center gap-1.5 rounded bg-mirage-accent px-3.5 py-2 text-xs font-semibold text-white hover:bg-mirage-accent/90">
            <Upload className="h-3.5 w-3.5" aria-hidden="true" />
            {uploading ? "Processing..." : "Import Document"}
            <input
              type="file"
              accept=".pdf,.txt,.png,.jpg,.jpeg"
              onChange={handleFileUpload}
              disabled={uploading}
              className="sr-only"
            />
          </label>
          <button
            type="button"
            onClick={loadDocuments}
            aria-label="Refresh document list"
            className="rounded border border-mirage-border bg-mirage-bg p-2 text-mirage-muted hover:text-mirage-ivory"
          >
            <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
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

      {/* Search & sort */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="relative w-full max-w-md">
          <Search
            className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-mirage-muted"
            aria-hidden="true"
          />
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Filter by document name, type, or status..."
            aria-label="Filter documents"
            className="w-full rounded border border-mirage-border bg-mirage-surface py-2 pl-9 pr-3 text-xs text-mirage-ivory placeholder:text-mirage-muted"
          />
        </div>

        <button
          type="button"
          onClick={() => setSortBy(sortBy === "newest" ? "name" : "newest")}
          className="inline-flex items-center gap-1.5 rounded border border-mirage-border bg-mirage-surface px-3 py-1.5 text-xs text-mirage-ivory"
        >
          <ArrowUpDown className="h-3.5 w-3.5 text-mirage-accent" aria-hidden="true" />
          Sort: {sortBy === "newest" ? "Newest" : "Name"}
        </button>
      </div>

      {/* Document list */}
      {loading ? (
        <div className="rounded border border-mirage-border bg-mirage-surface p-6 text-xs text-mirage-muted">
          Loading local documents...
        </div>
      ) : filteredDocs.length === 0 ? (
        <div className="rounded border border-dashed border-mirage-border bg-mirage-surface p-8 text-center text-xs text-mirage-muted">
          No documents imported yet. Import a synthetic PDF or text file above
          to run local extraction.
        </div>
      ) : (
        <div className="overflow-hidden rounded border border-mirage-border bg-mirage-surface">
          <table className="w-full border-collapse text-left text-xs">
            <thead>
              <tr className="border-b border-mirage-border text-[11px] uppercase tracking-wider text-mirage-muted">
                <th className="px-4 py-3">Document</th>
                <th className="px-4 py-3">Type</th>
                <th className="px-4 py-3">Pages</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3">Imported</th>
                <th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-mirage-border">
              {filteredDocs.map((doc) => (
                <tr key={doc.id} className="hover:bg-mirage-bg/60">
                  <td className="px-4 py-3 font-medium text-mirage-ivory">
                    <Link
                      href={`/workspace/documents/${doc.id}`}
                      className="text-mirage-accent hover:underline"
                    >
                      {doc.display_name}
                    </Link>
                  </td>
                  <td className="px-4 py-3 font-mono text-mirage-muted">
                    {doc.document_type}
                  </td>
                  <td className="px-4 py-3 font-mono text-mirage-muted">
                    {doc.page_count}
                  </td>
                  <td className="px-4 py-3">
                    <span
                      className={`inline-block rounded border px-2 py-0.5 font-mono text-[11px] ${
                        doc.processing_status === "completed"
                          ? "border-mirage-valid/50 bg-mirage-valid/15 text-mirage-valid"
                          : doc.processing_status === "ocr_unavailable" ||
                              doc.processing_status === "unsupported"
                            ? "border-mirage-warning/50 bg-mirage-warning/15 text-mirage-warning"
                            : "border-mirage-critical/50 bg-mirage-critical/15 text-mirage-critical"
                      }`}
                    >
                      {doc.processing_status}
                    </span>
                  </td>
                  <td className="px-4 py-3 font-mono text-mirage-muted">
                    {doc.created_at.slice(0, 19).replace("T", " ")}
                  </td>
                  <td className="px-4 py-3 text-right">
                    <button
                      type="button"
                      onClick={() => setDeleteTarget(doc)}
                      aria-label={`Delete ${doc.display_name}`}
                      className="inline-flex items-center gap-1 rounded border border-mirage-border px-2 py-1 text-mirage-muted hover:border-mirage-critical hover:text-mirage-critical"
                    >
                      <Trash2 className="h-3 w-3" aria-hidden="true" />
                      Delete
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Confirmation dialog for safe delete */}
      {deleteTarget && (
        <div
          role="alertdialog"
          aria-modal="true"
          aria-label="Confirm document deletion"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4"
        >
          <div className="w-full max-w-md rounded border border-mirage-border bg-mirage-surface p-5 shadow-2xl">
            <h2 className="text-sm font-semibold text-mirage-ivory">
              Delete &ldquo;{deleteTarget.display_name}&rdquo;?
            </h2>
            <p className="mt-2 text-xs text-mirage-muted">
              This removes the local file, extracted pages, extracted fields,
              and any knowledge entries for this document.
            </p>
            <div className="mt-4 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setDeleteTarget(null)}
                className="rounded border border-mirage-border px-3 py-1.5 text-xs text-mirage-ivory"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleConfirmDelete}
                className="rounded bg-mirage-critical px-3 py-1.5 text-xs font-semibold text-white"
              >
                Confirm Delete
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
