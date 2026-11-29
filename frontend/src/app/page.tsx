import React, { Suspense } from "react";
import { DesktopShell } from "@/components/desktop/DesktopShell";

export const dynamic = "force-dynamic";

export default function MirageOsPage() {
  return (
    <Suspense
      fallback={
        <div className="mirage-os-shell flex items-center justify-center bg-mirage-bg text-sm text-mirage-muted">
          <div className="flex items-center gap-3">
            <span className="h-2 w-2 animate-pulse rounded-full bg-mirage-accent" />
            Initializing MIRAGE Evidence OS
          </div>
        </div>
      }
    >
      <DesktopShell />
    </Suspense>
  );
}
