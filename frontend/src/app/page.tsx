import Link from "next/link";
import {
  AlertTriangle,
  ArrowRight,
  FileText,
  GitBranch,
  HardDrive,
  Monitor,
  ShieldCheck,
} from "lucide-react";
import { StatusBadge } from "@/components/StatusBadge";
import type { HealthStatus } from "@/types/contracts";

export const dynamic = "force-dynamic";

async function getHealth(): Promise<HealthStatus | null> {
  const backendUrl =
    process.env.BACKEND_INTERNAL_URL ?? "http://127.0.0.1:8000";
  try {
    const res = await fetch(`${backendUrl}/api/v1/health`, {
      cache: "no-store",
      signal: AbortSignal.timeout(2500),
    });
    if (!res.ok) return null;
    return (await res.json()) as HealthStatus;
  } catch {
    return null;
  }
}

export default async function LandingPage() {
  const health = await getHealth();

  return (
    <div className="min-h-screen bg-mirage-bg text-mirage-ivory">
      <header className="border-b border-mirage-border bg-mirage-surface">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-6 py-4">
          <div className="flex items-center gap-3">
            <span className="inline-block h-3 w-3 rounded-sm bg-mirage-accent" />
            <span className="text-sm font-semibold tracking-widest">
              MIRAGE
            </span>
            <span className="rounded border border-mirage-border bg-mirage-bg px-2 py-0.5 text-xs text-mirage-muted">
              Local AI Workstation
            </span>
          </div>

          <nav aria-label="Primary actions" className="flex items-center gap-3">
            <Link
              href="/workspace/settings/system"
              className="focus-visible:outline focus-visible:outline-2 focus-visible:outline-mirage-accent"
            >
              <StatusBadge
                state={health?.status ?? "unavailable"}
                label={`Services: ${health?.status ?? "unreachable"}`}
              />
            </Link>
            <Link
              href="/desktop"
              className="inline-flex items-center gap-1.5 rounded border border-mirage-border bg-mirage-bg px-3 py-1.5 text-xs font-medium text-mirage-ivory hover:border-mirage-accent"
            >
              <Monitor className="h-3.5 w-3.5 text-mirage-accent" aria-hidden="true" />
              Desktop Shell
            </Link>
            <Link
              href="/workspace"
              className="inline-flex items-center gap-1.5 rounded bg-mirage-accent px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-mirage-accent/90"
            >
              Open Workspace
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </Link>
          </nav>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-6 py-12">
        <section className="max-w-3xl space-y-4">
          <p className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-widest text-mirage-accent">
            <HardDrive className="h-3.5 w-3.5" aria-hidden="true" />
            Loopback-Only Cross-Sector Workstation (Synthetic Tunisian Data)
          </p>
          <h1 className="text-3xl font-semibold tracking-tight text-mirage-ivory sm:text-4xl">
            See beyond documents. Discover the hidden truth.
          </h1>
          <p className="text-base leading-relaxed text-mirage-muted">
            MIRAGE separates private document intelligence from cross-sector
            financial investigation. Every finding traces directly to source
            documents, fields, chronology, and graph provenance for human
            review.
          </p>
          <div className="flex flex-wrap gap-3 pt-2">
            <Link
              href="/workspace"
              className="inline-flex items-center gap-2 rounded bg-mirage-accent px-4 py-2.5 text-sm font-semibold text-white hover:bg-mirage-accent/90"
            >
              Enter Workspace
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
            <Link
              href="/workspace/investigations/inv-hero-001"
              className="inline-flex items-center gap-2 rounded border border-mirage-border bg-mirage-surface px-4 py-2.5 text-sm font-medium text-mirage-ivory hover:border-mirage-warning"
            >
              Inspect Hero Investigation (Demo)
            </Link>
          </div>
        </section>

        <section
          aria-label="Two explicit product modes"
          className="mt-12 grid gap-6 md:grid-cols-2"
        >
          <div className="rounded border border-mirage-border bg-mirage-surface p-6">
            <div className="flex items-center gap-2 text-sm font-semibold text-mirage-ivory">
              <FileText className="h-4 w-4 text-mirage-accent" aria-hidden="true" />
              Document Intelligence Mode
            </div>
            <p className="mt-2 text-sm text-mirage-muted">
              Import PDF and text records locally, inspect page-anchored fields,
              generate honest extractive or local-model summaries, and query
              user-approved private knowledge without model weight training.
            </p>
            <div className="mt-4 border-t border-mirage-border pt-3 text-xs text-mirage-ivory">
              Never computes fraud indices or runs implicit investigations.
            </div>
          </div>

          <div className="rounded border border-mirage-border bg-mirage-surface p-6">
            <div className="flex items-center gap-2 text-sm font-semibold text-mirage-ivory">
              <GitBranch className="h-4 w-4 text-mirage-warning" aria-hidden="true" />
              MIRAGE Investigation Mode
            </div>
            <p className="mt-2 text-sm text-mirage-muted">
              Reconstruct a connected Financial Identity Graph across banking
              and insurance records, evaluate chronological rules, and record
              separate human verification decisions.
            </p>
            <div className="mt-4 flex items-center gap-2 rounded border border-mirage-warning/40 bg-mirage-warning/10 px-3 py-2 text-xs text-mirage-warning">
              <AlertTriangle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>
                Simulated investigation result — XGBoost service is not
                connected.
              </span>
            </div>
          </div>
        </section>

        <section
          aria-label="Workstation principles"
          className="mt-8 rounded border border-mirage-border bg-mirage-surface p-5"
        >
          <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-mirage-muted">
            <ShieldCheck className="h-4 w-4 text-mirage-valid" aria-hidden="true" />
            Evidence-First &amp; Truthful Local Runtime
          </div>
          <div className="mt-3 grid gap-4 text-xs text-mirage-muted sm:grid-cols-3">
            <div>
              <strong className="block text-mirage-ivory">
                1. Evidence Provenance
              </strong>
              Every finding links directly to exact document pages, extracted
              fields, and graph edges.
            </div>
            <div>
              <strong className="block text-mirage-ivory">
                2. Human Oversight
              </strong>
              Risk indices are prioritization heuristics, never automated fraud
              verdicts.
            </div>
            <div>
              <strong className="block text-mirage-ivory">
                3. Honest Capability Reporting
              </strong>
              Unavailable OCR, LLM, voice, or XGBoost services never claim
              readiness.
            </div>
          </div>
        </section>
      </main>
    </div>
  );
}
