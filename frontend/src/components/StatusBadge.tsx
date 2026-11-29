"use client";

import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  FlaskConical,
  XCircle,
} from "lucide-react";
import type { ComponentState } from "@/types/contracts";

interface StatusBadgeProps {
  state: ComponentState;
  label?: string;
}

export function StatusBadge({ state, label }: StatusBadgeProps) {
  const display = label ?? state;

  switch (state) {
    case "ready":
      return (
        <span className="inline-flex items-center gap-1.5 rounded border border-mirage-valid/50 bg-mirage-valid/15 px-2 py-0.5 text-xs font-medium text-mirage-valid">
          <CheckCircle2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          <span>{display}</span>
        </span>
      );
    case "degraded":
      return (
        <span className="inline-flex items-center gap-1.5 rounded border border-mirage-warning/50 bg-mirage-warning/15 px-2 py-0.5 text-xs font-medium text-mirage-warning">
          <AlertTriangle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          <span>{display}</span>
        </span>
      );
    case "starting":
      return (
        <span className="inline-flex items-center gap-1.5 rounded border border-mirage-warning/50 bg-mirage-warning/15 px-2 py-0.5 text-xs font-medium text-mirage-warning">
          <Clock className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          <span>{display}</span>
        </span>
      );
    case "demo":
      return (
        <span className="inline-flex items-center gap-1.5 rounded border border-mirage-accent/50 bg-mirage-accent/15 px-2 py-0.5 text-xs font-medium text-mirage-accent">
          <FlaskConical className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          <span>{display}</span>
        </span>
      );
    case "unavailable":
    default:
      return (
        <span className="inline-flex items-center gap-1.5 rounded border border-mirage-critical/50 bg-mirage-critical/15 px-2 py-0.5 text-xs font-medium text-mirage-critical">
          <XCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          <span>{display}</span>
        </span>
      );
  }
}
