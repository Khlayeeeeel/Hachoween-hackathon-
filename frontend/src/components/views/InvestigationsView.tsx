"use client";

import React from "react";
import Link from "next/link";
import { AlertTriangle, ArrowRight, GitBranch, Search } from "lucide-react";
import { StatusBadge } from "@/components/StatusBadge";
import {
  HERO_DEMO_INVESTIGATION,
  HERO_INVESTIGATION_SUMMARY,
  SIMULATION_NOTICE,
} from "@/lib/data/heroCase";

export function InvestigationsView() {
  const [query, setQuery] = React.useState("");

  const cases = [
    {
      ...HERO_INVESTIGATION_SUMMARY,
      result: HERO_DEMO_INVESTIGATION,
    },
  ].filter(
    (c) =>
      c.display_name.toLowerCase().includes(query.toLowerCase()) ||
      c.identity_ref.toLowerCase().includes(query.toLowerCase()) ||
      c.investigation_id.toLowerCase().includes(query.toLowerCase())
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-mirage-border pb-4">
        <div>
          <h1 className="flex items-center gap-2 text-lg font-semibold text-mirage-ivory">
            <GitBranch className="h-5 w-5 text-mirage-warning" aria-hidden="true" />
            MIRAGE Investigations
          </h1>
          <p className="mt-1 text-xs text-mirage-muted">
            Cross-sector banking &amp; insurance evidence graphs, timelines, and
            human-reviewed findings. Prioritization indices are never automated
            verdicts.
          </p>
        </div>

        <StatusBadge state="demo" label="Engine mode: demo" />
      </div>

      <div
        role="status"
        className="flex items-center gap-2.5 rounded border border-mirage-warning/50 bg-mirage-warning/10 px-4 py-3 text-xs font-medium text-mirage-warning"
      >
        <AlertTriangle className="h-4 w-4 shrink-0" aria-hidden="true" />
        <span>{SIMULATION_NOTICE}</span>
      </div>

      <div className="relative max-w-md">
        <Search
          className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-mirage-muted"
          aria-hidden="true"
        />
        <input
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search by synthetic identity or case ID..."
          aria-label="Search investigations"
          className="w-full rounded border border-mirage-border bg-mirage-surface py-2 pl-9 pr-3 text-xs text-mirage-ivory placeholder:text-mirage-muted focus:border-mirage-accent focus:outline-none"
        />
      </div>

      {cases.length === 0 ? (
        <div className="rounded border border-dashed border-mirage-border p-8 text-center text-sm text-mirage-muted">
          No synthetic investigations match your filter.
        </div>
      ) : (
        <div className="space-y-3">
          {cases.map((item) => (
            <div
              key={item.investigation_id}
              className="flex flex-wrap items-center justify-between gap-4 rounded border border-mirage-border bg-mirage-surface p-4"
            >
              <div className="space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-mono text-xs text-mirage-accent">
                    {item.investigation_id}
                  </span>
                  <span className="rounded border border-mirage-border bg-mirage-bg px-2 py-0.5 text-[11px] text-mirage-muted">
                    {item.identity_ref}
                  </span>
                  <StatusBadge state="demo" label="Demo result" />
                </div>
                <h2 className="text-sm font-semibold text-mirage-ivory">
                  {item.display_name} — {item.title}
                </h2>
                <p className="text-xs text-mirage-muted">
                  Scope: {item.scope.join(" + ")} · Findings:{" "}
                  {item.result.findings.length} · Heuristic priority index:{" "}
                  {item.result.risk_index ?? "—"} · Human review:{" "}
                  {item.result.human_review.status}
                </p>
              </div>

              <Link
                href={`/workspace/investigations/${item.investigation_id}`}
                className="inline-flex items-center gap-1.5 rounded bg-mirage-accent px-3.5 py-2 text-xs font-semibold text-white hover:bg-mirage-accent/90"
              >
                Open Investigation Room
                <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </Link>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
