"use client";

import React, { useEffect, useState } from "react";
import { Keyboard, Maximize2, Minimize2, Monitor, RotateCcw, Settings } from "lucide-react";
import {
  detectDesktopCapabilities,
  enterFullscreenWithOptionalLock,
  exitFullscreenAndUnlock,
  type DesktopCapabilities,
} from "@/lib/desktop/capabilities";
import { useDesktopStore } from "@/lib/desktop/windowStore";

const SHORTCUTS = [
  { chord: "Ctrl+Space", action: "Toggle Application Launcher", note: "Captured when focused in MIRAGE" },
  { chord: "Ctrl+Alt+T", action: "Open Terminal", note: "May be intercepted by host Linux WM" },
  { chord: "Ctrl+Alt+F", action: "Open Files", note: "Captured by MIRAGE desktop" },
  { chord: "Alt+Tab / Alt+Shift+Tab", action: "Cycle Windows", note: "OS-reserved unless Keyboard Lock granted" },
  { chord: "Alt+F4", action: "Close Active MIRAGE Window", note: "OS-reserved unless Keyboard Lock granted" },
  { chord: "Ctrl+Shift+Esc", action: "Open System Monitor", note: "OS-reserved on Windows; works in kiosk/Linux" },
  { chord: "F2 / Delete / Shift+Delete", action: "Rename / Trash / Confirm Delete", note: "Active when Files window focused (not in inputs)" },
  { chord: "Escape", action: "Close launcher, palette, or modal", note: "Long-press Escape exits fullscreen lock" },
];

export function DesktopSettingsView() {
  const { windows, resetLayout, pushNotification } = useDesktopStore();
  const [caps, setCaps] = useState<DesktopCapabilities>(() =>
    detectDesktopCapabilities("not_requested")
  );

  useEffect(() => {
    const sync = () =>
      setCaps((prev) => detectDesktopCapabilities(prev.keyboardLockState));
    document.addEventListener("fullscreenchange", sync);
    sync();
    return () => document.removeEventListener("fullscreenchange", sync);
  }, []);

  const handleReset = () => {
    resetLayout();
    pushNotification({
      title: "Desktop layout reset",
      detail: "Cleared saved window positions and sizes from local storage.",
      level: "info",
    });
  };

  const handleEnterFullscreen = async () => {
    const res = await enterFullscreenWithOptionalLock();
    setCaps(detectDesktopCapabilities(res.keyboardLockState));
  };

  const handleExitFullscreen = async () => {
    await exitFullscreenAndUnlock();
    setCaps(detectDesktopCapabilities("not_requested"));
  };

  return (
    <div className="space-y-5">
      <div className="border-b border-mirage-border pb-3">
        <h2 className="flex items-center gap-2 text-base font-semibold text-mirage-ivory">
          <Settings className="h-4 w-4 text-mirage-accent" aria-hidden="true" />
          MIRAGE Desktop Preferences &amp; Capabilities
        </h2>
        <p className="mt-1 text-xs text-mirage-muted">
          Manage local window layout persistence, fullscreen progressive
          enhancement, and inspect truthful browser keyboard capabilities.
        </p>
      </div>

      <div className="rounded border border-mirage-border bg-mirage-bg p-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="text-xs font-semibold text-mirage-ivory">
              Window Layout Persistence
            </div>
            <p className="mt-0.5 text-xs text-mirage-muted">
              Currently tracking {windows.length} open window(s) in local
              storage (non-sensitive geometry only).
            </p>
          </div>
          <button
            type="button"
            onClick={handleReset}
            className="inline-flex items-center gap-1.5 rounded border border-mirage-border bg-mirage-surface px-3 py-1.5 text-xs font-medium text-mirage-ivory hover:border-mirage-accent"
          >
            <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
            Reset Desktop Layout
          </button>
        </div>
      </div>

      <div className="rounded border border-mirage-border bg-mirage-bg p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2 text-xs font-semibold text-mirage-ivory">
            <Monitor className="h-4 w-4 text-mirage-accent" aria-hidden="true" />
            Fullscreen &amp; Keyboard Lock Capability Status
          </div>
          <div className="flex gap-2">
            {!caps.isFullscreen ? (
              <button
                type="button"
                onClick={handleEnterFullscreen}
                disabled={!caps.fullscreenSupported}
                className="inline-flex items-center gap-1 rounded bg-mirage-accent px-2.5 py-1 text-xs font-semibold text-white disabled:opacity-50"
              >
                <Maximize2 className="h-3.5 w-3.5" aria-hidden="true" />
                Enter Fullscreen
              </button>
            ) : (
              <button
                type="button"
                onClick={handleExitFullscreen}
                className="inline-flex items-center gap-1 rounded border border-mirage-border bg-mirage-surface px-2.5 py-1 text-xs font-medium text-mirage-ivory"
              >
                <Minimize2 className="h-3.5 w-3.5" aria-hidden="true" />
                Exit Fullscreen
              </button>
            )}
          </div>
        </div>

        <div className="grid grid-cols-2 gap-2 text-xs sm:grid-cols-3">
          <div className="rounded border border-mirage-border bg-mirage-surface p-2">
            <div className="text-[10px] uppercase text-mirage-muted">Mode</div>
            <div className="font-mono text-mirage-ivory">{caps.environment}</div>
          </div>
          <div className="rounded border border-mirage-border bg-mirage-surface p-2">
            <div className="text-[10px] uppercase text-mirage-muted">Keyboard Lock API</div>
            <div className="font-mono text-mirage-ivory">{caps.keyboardLockState}</div>
          </div>
          <div className="rounded border border-mirage-border bg-mirage-surface p-2">
            <div className="text-[10px] uppercase text-mirage-muted">Kiosk Expected</div>
            <div className="font-mono text-mirage-ivory">
              {caps.kioskExpected ? "yes (?kiosk=1)" : "no (normal browser)"}
            </div>
          </div>
        </div>
      </div>

      <div className="rounded border border-mirage-border bg-mirage-bg p-4">
        <div className="mb-2 flex items-center gap-2 text-xs font-semibold text-mirage-ivory">
          <Keyboard className="h-4 w-4 text-mirage-accent" aria-hidden="true" />
          Keyboard Shortcut Support Matrix
        </div>
        <div className="space-y-1.5 text-xs">
          {SHORTCUTS.map((s) => (
            <div
              key={s.chord}
              className="flex flex-wrap items-center justify-between gap-2 border-b border-mirage-border/60 py-1.5 last:border-0"
            >
              <span className="font-mono text-mirage-accent">{s.chord}</span>
              <span className="text-mirage-ivory">{s.action}</span>
              <span className="text-[11px] text-mirage-muted">{s.note}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
