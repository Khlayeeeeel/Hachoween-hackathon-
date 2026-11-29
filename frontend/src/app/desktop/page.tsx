import React, { Suspense } from "react";
import { DesktopShell } from "@/components/desktop/DesktopShell";

export default function DesktopPage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen items-center justify-center bg-mirage-bg text-xs text-mirage-muted">
          Initializing MIRAGE Desktop...
        </div>
      }
    >
      <DesktopShell />
    </Suspense>
  );
}
