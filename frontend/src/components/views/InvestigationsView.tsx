"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { AlertTriangle, ArrowRight, CheckCircle2, GitBranch, Search } from "lucide-react";
import { StatusBadge } from "@/components/StatusBadge";
import {
  HERO_DEMO_INVESTIGATION,
  HERO_INVESTIGATION_SUMMARY,
  SIMULATION_NOTICE,
} from "@/lib/data/heroCase";
import type { InvestigationResult } from "@/types/contracts";

export function InvestigationsView() {
  const [query, setQuery] = useState("");
  const [liveResult, setLiveResult] = useState<InvestigationResult>(HERO_DEMO_INVESTIGATION);
  const [isLive, setIsLive] = useState(false);

  useEffect(() => {
    let active = true;
    async function loadCase() {
      try {
        const res = await fetch("/api/v1/investigations/inv-hero-001", { cache: "no-store" });
        if (res.ok) {
          const data = (await res.json()) as InvestigationResult;
          if (active) {
            setLiveResult(data);
            setIsLive(!data.simulated && (data.engine_mode === "xgboost" || (data.engine_mode as string) === "full"));
          }
        }
      } catch {
        // keep fallback
      }
    }
    loadCase();
    return () => {
      active = false;
    };
  }, []);

  const cases = [
    {
      ...HERO_INVESTIGATION_SUMMARY,
      result: liveResult,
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
            <GitBranch className="h-5 w-5 text-mirage-accent" aria-hidden="true" />
            MIRAGE Investigations
          </h1>
          <p className="mt-1 text-xs text-mirage-muted">
            Cross-sector banking &amp; insurance evidence graphs, timelines, and
            human-reviewed findings. Prioritization indices are never automated
            verdicts.
          </p>
        </div>

        <StatusBadge
          state={isLive ? "ready" : "demo"}
          label={`Engine mode: ${isLive ? "full" : "demo"}`}
        />
      </div>

      {isLive ? (
        <div
          role="status"
          className="flex flex-wrap items-center justify-between gap-3 rounded border border-emerald-500/60 bg-emerald-500/15 px-4 py-3 text-xs font-semibold text-emerald-400"
        >
          <div className="flex items-center gap-2">
            <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>XGBoost Fraud Engine connected — Live model scoring active</span>
          </div>
          <span className="font-mono text-[11px]">engine_mode=full · model={liveResult.model_version}</span>
        </div>
      ) : (
        <div
          role="status"
          className="flex items-center gap-2.5 rounded border border-mirage-warning/50 bg-mirage-warning/10 px-4 py-3 text-xs font-medium text-mirage-warning"
        >
          <AlertTriangle className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{SIMULATION_NOTICE}</span>
        </div>
      )}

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
                  <StatusBadge
                    state={isLive ? "ready" : "demo"}
                    label={isLive ? "Live XGBoost" : "Demo result"}
                  />
                </div>
                <h2 className="text-sm font-semibold text-mirage-ivory">
                  {item.display_name} — {item.title}
                </h2>
                <p className="text-xs text-mirage-muted">
                  Scope: {item.scope.join(" + ")} · Findings:{" "}
                  {item.result.findings.length} · Live priority index:{" "}
                  {item.result.risk_index ?? "—"}% ({item.result.risk_band ?? "N/A"}) · Human review:{" "}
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
