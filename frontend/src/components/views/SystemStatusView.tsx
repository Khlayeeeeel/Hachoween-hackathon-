"use client";

import React, { useCallback, useEffect, useState } from "react";
import { RefreshCw, Server } from "lucide-react";
import { StatusBadge } from "@/components/StatusBadge";
import type { HealthStatus } from "@/types/contracts";

interface SystemStatusViewProps {
  initialHealth?: HealthStatus | null;
}

export function SystemStatusView({ initialHealth = null }: SystemStatusViewProps) {
  const [health, setHealth] = useState<HealthStatus | null>(initialHealth);
  const [loading, setLoading] = useState<boolean>(!initialHealth);
  const [error, setError] = useState<string | null>(null);

  const loadHealth = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/health", { cache: "no-store" });
      if (!res.ok) {
        throw new Error(`HTTP ${res.status}`);
      }
      const data = (await res.json()) as HealthStatus;
      setHealth(data);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to fetch service status."
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadHealth();
  }, [loadHealth]);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-mirage-border pb-4">
        <div>
          <h1 className="flex items-center gap-2 text-lg font-semibold text-mirage-ivory">
            <Server className="h-5 w-5 text-mirage-accent" aria-hidden="true" />
            Local System &amp; Service Health
          </h1>
          <p className="mt-1 text-xs text-mirage-muted">
            Live component readiness reported directly by the local FastAPI core
            and optional adapters. Unavailable components never report ready.
          </p>
        </div>

        <button
          type="button"
          onClick={loadHealth}
          disabled={loading}
          className="inline-flex items-center gap-1.5 rounded border border-mirage-border bg-mirage-surface px-3 py-1.5 text-xs font-medium text-mirage-ivory hover:border-mirage-accent disabled:opacity-50"
        >
          <RefreshCw
            className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`}
            aria-hidden="true"
          />
          Refresh Status
        </button>
      </div>

      {error && (
        <div
          role="alert"
          className="rounded border border-mirage-critical/50 bg-mirage-critical/15 px-4 py-3 text-xs text-mirage-critical"
        >
          Error querying local health endpoint: {error}
        </div>
      )}

      {health && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center gap-4 rounded border border-mirage-border bg-mirage-surface px-4 py-3 text-xs">
            <div className="flex items-center gap-2">
              <span className="text-mirage-muted">Overall:</span>
              <StatusBadge state={health.status} />
            </div>
            <div className="flex items-center gap-2">
              <span className="text-mirage-muted">Investigation Engine:</span>
              <code className="rounded bg-mirage-bg px-1.5 py-0.5 text-mirage-ivory">
                {health.engine_mode}
              </code>
            </div>
            <div className="flex items-center gap-2">
              <span className="text-mirage-muted">Environment:</span>
              <code className="rounded bg-mirage-bg px-1.5 py-0.5 text-mirage-ivory">
                {health.environment}
              </code>
            </div>
            <div className="ml-auto font-mono text-mirage-muted">
              {health.timestamp}
            </div>
          </div>

          <div className="overflow-hidden rounded border border-mirage-border bg-mirage-surface">
            <table className="w-full border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-mirage-border text-xs uppercase tracking-wider text-mirage-muted">
                  <th className="px-4 py-3 font-medium">Component</th>
                  <th className="px-4 py-3 font-medium">State</th>
                  <th className="px-4 py-3 font-medium">Mode / Adapter</th>
                  <th className="px-4 py-3 font-medium">Detail</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-mirage-border">
                {health.components.map((comp) => (
                  <tr key={comp.name}>
                    <td className="px-4 py-3 font-mono text-xs text-mirage-ivory">
                      {comp.name}
                    </td>
                    <td className="px-4 py-3">
                      <StatusBadge state={comp.status} />
                    </td>
                    <td className="px-4 py-3 font-mono text-xs text-mirage-muted">
                      {comp.mode ?? "—"}
                    </td>
                    <td className="px-4 py-3 text-xs text-mirage-muted">
                      {comp.detail}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
