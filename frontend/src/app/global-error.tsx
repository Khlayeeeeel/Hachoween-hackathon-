"use client";

import { AlertTriangle, RotateCw } from "lucide-react";

export default function GlobalError({
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <html lang="en">
      <body className="flex min-h-screen flex-col items-center justify-center bg-[#0b0f17] p-6 text-center text-[#f4f1ea]">
        <div className="max-w-md rounded-lg border border-[#223048] bg-[#121927] p-8 shadow-xl">
          <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-red-500/15 text-red-400">
            <AlertTriangle className="h-6 w-6" />
          </div>
          <h1 className="mb-2 text-xl font-bold tracking-tight">System Error</h1>
          <p className="mb-6 text-xs text-[#8e9eb5]">
            A critical error occurred while rendering the MIRAGE workstation layout.
          </p>
          <button
            type="button"
            onClick={() => reset()}
            className="inline-flex items-center gap-2 rounded bg-[#4b83f2] px-4 py-2 text-xs font-semibold text-white hover:bg-[#3b73e2]"
          >
            <RotateCw className="h-3.5 w-3.5" />
            Reload Workstation
          </button>
        </div>
      </body>
    </html>
  );
}
