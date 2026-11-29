import Link from "next/link";
import { AlertCircle, ArrowLeft } from "lucide-react";

export default function NotFound() {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-mirage-bg p-6 text-center text-mirage-ivory">
      <div className="max-w-md rounded-lg border border-mirage-border bg-mirage-surface p-8 shadow-xl">
        <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-mirage-accent/15 text-mirage-accent">
          <AlertCircle className="h-6 w-6" />
        </div>
        <h1 className="mb-2 text-xl font-bold tracking-tight">404 — Page Not Found</h1>
        <p className="mb-6 text-xs text-mirage-muted">
          The requested path does not exist in this MIRAGE workstation.
        </p>
        <div className="flex justify-center gap-3">
          <Link
            href="/desktop"
            className="inline-flex items-center gap-2 rounded bg-mirage-accent px-4 py-2 text-xs font-semibold text-white hover:bg-mirage-accent/90"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Return to Desktop
          </Link>
          <Link
            href="/workspace"
            className="inline-flex items-center gap-2 rounded border border-mirage-border bg-mirage-bg px-4 py-2 text-xs font-medium text-mirage-ivory hover:border-mirage-accent"
          >
            Open Workspace
          </Link>
        </div>
      </div>
    </div>
  );
}
