import React from "react";
import { WorkspaceShell } from "@/components/WorkspaceShell";
import type { HealthStatus } from "@/types/contracts";

export const dynamic = "force-dynamic";

async function getInitialHealth(): Promise<HealthStatus | null> {
  const backendUrl =
    process.env.BACKEND_INTERNAL_URL ?? "http://127.0.0.1:8000";
  try {
    const res = await fetch(`${backendUrl}/api/v1/health`, {
      cache: "no-store",
      signal: AbortSignal.timeout(2000),
    });
    if (!res.ok) return null;
    return (await res.json()) as HealthStatus;
  } catch {
    return null;
  }
}

export default async function WorkspaceLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const initialHealth = await getInitialHealth();
  return <WorkspaceShell initialHealth={initialHealth}>{children}</WorkspaceShell>;
}
