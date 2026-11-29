"use client";

import { useEffect } from "react";
import Link from "next/link";
import { AlertTriangle, RotateCw } from "lucide-react";

export default function ErrorPage({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error("App Router error boundary caught:", error);
  }, [error]);

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-mirage-bg p-6 text-center text-mirage-ivory">
      <div className="max-w-md rounded-lg border border-mirage-border bg-mirage-surface p-8 shadow-xl">
        <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-mirage-critical/15 text-mirage-critical">
          <AlertTriangle className="h-6 w-6" />
        </div>
        <h1 className="mb-2 text-xl font-bold tracking-tight">Workstation Error</h1>
        <p className="mb-6 text-xs text-mirage-muted">
          An unexpected error occurred in this workspace view.
        </p>
        <div className="flex justify-center gap-3">
          <button
            type="button"
            onClick={() => reset()}
            className="inline-flex items-center gap-2 rounded bg-mirage-accent px-4 py-2 text-xs font-semibold text-white hover:bg-mirage-accent/90"
          >
            <RotateCw className="h-3.5 w-3.5" />
            Retry
          </button>
          <Link
            href="/desktop"
            className="inline-flex items-center gap-2 rounded border border-mirage-border bg-mirage-bg px-4 py-2 text-xs font-medium text-mirage-ivory hover:border-mirage-accent"
          >
            Return to Desktop
          </Link>
        </div>
      </div>
    </div>
  );
}
