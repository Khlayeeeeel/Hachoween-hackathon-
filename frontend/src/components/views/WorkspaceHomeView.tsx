"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  ArrowRight,
  BookOpen,
  FileText,
  GitBranch,
  Mic,
  Server,
} from "lucide-react";
import { StatusBadge } from "@/components/StatusBadge";
import {
  HERO_INVESTIGATION_SUMMARY,
  SIMULATION_NOTICE,
} from "@/lib/data/heroCase";
import type { DocumentRecord, HealthStatus } from "@/types/contracts";

interface WorkspaceHomeViewProps {
  initialHealth?: HealthStatus | null;
}

export function WorkspaceHomeView({
  initialHealth = null,
}: WorkspaceHomeViewProps) {
  const [health, setHealth] = useState<HealthStatus | null>(initialHealth);
  const [recentDocs, setRecentDocs] = useState<DocumentRecord[]>([]);

  useEffect(() => {
    fetch("/api/health", { cache: "no-store" })
      .then((res) => (res.ok ? res.json() : null))
      .then((data: HealthStatus | null) => {
        if (data) setHealth(data);
      })
      .catch(() => {});

    fetch("/api/v1/documents", { cache: "no-store" })
      .then((res) => (res.ok ? res.json() : null))
      .then((data: { documents?: DocumentRecord[] } | null) => {
        if (data?.documents) setRecentDocs(data.documents.slice(0, 5));
      })
      .catch(() => {});
  }, []);

  return (
    <div className="space-y-8">
      <section className="border-b border-mirage-border pb-6">
        <p className="text-xs font-semibold uppercase tracking-widest text-mirage-accent">
          Local AI Workstation
        </p>
        <h1 className="mt-1 text-2xl font-semibold text-mirage-ivory">
          MIRAGE Operational Workspace
        </h1>
        <p className="mt-2 max-w-3xl text-sm text-mirage-muted">
          Choose an explicit analytical mode. Document Intelligence handles
          local import, extraction, summaries, and cited knowledge without fraud
          scoring. Investigation mode evaluates cross-sector identity graphs,
          chronology, and rule findings for human review.
        </p>
      </section>

      <section
        aria-label="Primary task entry points"
        className="grid gap-5 md:grid-cols-2"
      >
        <div className="flex flex-col justify-between rounded border border-mirage-border bg-mirage-surface p-6">
          <div>
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-2 text-base font-semibold text-mirage-ivory">
                <FileText className="h-5 w-5 text-mirage-accent" aria-hidden="true" />
                Analyze documents
              </span>
              <span className="rounded border border-mirage-border bg-mirage-bg px-2 py-0.5 text-[11px] text-mirage-muted">
                Document Mode
              </span>
            </div>
            <p className="mt-2 text-sm text-mirage-muted">
              Import local documents, inspect page-anchored text and extracted
              fields, generate an honest local summary, and approve documents
              for private cited retrieval.
            </p>
          </div>
          <div className="mt-5 flex flex-wrap gap-3">
            <Link
              href="/workspace/documents"
              className="inline-flex items-center gap-1.5 rounded bg-mirage-accent px-3.5 py-2 text-xs font-semibold text-white hover:bg-mirage-accent/90"
            >
              Open Documents
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </Link>
            <Link
              href="/workspace/knowledge"
              className="inline-flex items-center gap-1.5 rounded border border-mirage-border bg-mirage-bg px-3.5 py-2 text-xs font-medium text-mirage-ivory hover:border-mirage-accent"
            >
              <BookOpen className="h-3.5 w-3.5 text-mirage-accent" aria-hidden="true" />
              Private Knowledge
            </Link>
          </div>
        </div>

        <div className="flex flex-col justify-between rounded border border-mirage-border bg-mirage-surface p-6">
          <div>
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-2 text-base font-semibold text-mirage-ivory">
                <GitBranch className="h-5 w-5 text-mirage-warning" aria-hidden="true" />
                Open an investigation
              </span>
              <span className="rounded border border-mirage-warning/50 bg-mirage-warning/15 px-2 py-0.5 text-[11px] font-medium text-mirage-warning">
                Demo Adapter
              </span>
            </div>
            <p className="mt-2 text-sm text-mirage-muted">
              Inspect the Financial Identity Graph, chronological timeline,
              rule findings, exact evidence references, and record a separate
              human review.
            </p>
            <p className="mt-3 flex items-center gap-2 rounded border border-mirage-warning/40 bg-mirage-warning/10 px-3 py-2 text-xs text-mirage-warning">
              <AlertTriangle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>{SIMULATION_NOTICE}</span>
            </p>
          </div>
          <div className="mt-5 flex flex-wrap gap-3">
            <Link
              href={`/workspace/investigations/${HERO_INVESTIGATION_SUMMARY.investigation_id}`}
              className="inline-flex items-center gap-1.5 rounded bg-mirage-warning px-3.5 py-2 text-xs font-semibold text-mirage-bg hover:bg-mirage-warning/90"
            >
              Open Hero Investigation
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </Link>
            <Link
              href="/workspace/investigations"
              className="inline-flex items-center gap-1.5 rounded border border-mirage-border bg-mirage-bg px-3.5 py-2 text-xs font-medium text-mirage-ivory hover:border-mirage-warning"
            >
              All Cases
            </Link>
          </div>
        </div>
      </section>

      <section className="grid gap-5 md:grid-cols-2">
        <div className="rounded border border-mirage-border bg-mirage-surface p-5">
          <h2 className="text-sm font-semibold text-mirage-ivory">
            Recent Documents &amp; Investigations
          </h2>
          <div className="mt-3 space-y-2.5">
            <Link
              href={`/workspace/investigations/${HERO_INVESTIGATION_SUMMARY.investigation_id}`}
              className="flex items-center justify-between rounded border border-mirage-border bg-mirage-bg px-3 py-2.5 text-xs hover:border-mirage-warning"
            >
              <div>
                <div className="font-medium text-mirage-ivory">
                  {HERO_INVESTIGATION_SUMMARY.display_name}
                </div>
                <div className="text-mirage-muted">
                  {HERO_INVESTIGATION_SUMMARY.identity_ref} · Synthetic Demo Case
                </div>
              </div>
              <StatusBadge state="demo" label="demo" />
            </Link>

            {recentDocs.length === 0 ? (
              <div className="rounded border border-dashed border-mirage-border px-3 py-4 text-xs text-mirage-muted">
                No local documents imported yet. Open Documents to import a
                synthetic PDF or text record.
              </div>
            ) : (
              recentDocs.map((doc) => (
                <Link
                  key={doc.id}
                  href={`/workspace/documents/${doc.id}`}
                  className="flex items-center justify-between rounded border border-mirage-border bg-mirage-bg px-3 py-2 text-xs hover:border-mirage-accent"
                >
                  <span className="truncate font-medium text-mirage-ivory">
                    {doc.display_name}
                  </span>
                  <span className="font-mono text-mirage-muted">
                    {doc.processing_status}
                  </span>
                </Link>
              ))
            )}
          </div>
        </div>

        <div className="rounded border border-mirage-border bg-mirage-surface p-5">
          <div className="flex items-center justify-between">
            <h2 className="flex items-center gap-2 text-sm font-semibold text-mirage-ivory">
              <Server className="h-4 w-4 text-mirage-accent" aria-hidden="true" />
              Local Service Availability
            </h2>
            <Link
              href="/workspace/settings/system"
              className="text-xs text-mirage-accent hover:underline"
            >
              Full diagnostics
            </Link>
          </div>
          <div className="mt-3 space-y-2">
            {health?.components.map((comp) => (
              <div
                key={comp.name}
                className="flex items-center justify-between rounded border border-mirage-border bg-mirage-bg px-3 py-2 text-xs"
              >
                <span className="font-mono text-mirage-ivory">{comp.name}</span>
                <StatusBadge state={comp.status} />
              </div>
            )) ?? (
              <p className="text-xs text-mirage-muted">
                Checking local backend service status...
              </p>
            )}
          </div>
          <div className="mt-4 flex items-center justify-between border-t border-mirage-border pt-3 text-xs text-mirage-muted">
            <span className="inline-flex items-center gap-1.5">
              <Mic className="h-3.5 w-3.5" aria-hidden="true" />
              Allowlisted Voice / Text Command Layer
            </span>
            <Link
              href="/workspace/assistant"
              className="text-mirage-accent hover:underline"
            >
              Open Assistant
            </Link>
          </div>
        </div>
      </section>
    </div>
  );
}
