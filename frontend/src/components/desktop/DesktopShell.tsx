"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import {
  Activity,
  Bell,
  BookOpen,
  Command,
  FileText,
  FolderOpen,
  GitBranch,
  Grid,
  LayoutGrid,
  Mic,
  Settings,
  TerminalSquare,
} from "lucide-react";
import { DesktopWindow } from "@/components/desktop/DesktopWindow";
import { StatusBadge } from "@/components/StatusBadge";
import {
  DESKTOP_APP_LIST,
  DESKTOP_APP_REGISTRY,
  type DesktopAppId,
} from "@/lib/desktop/appRegistry";
import {
  detectFocusLayer,
  resolveKeyboardShortcut,
} from "@/lib/desktop/keyboardRouter";
import { useDesktopStore } from "@/lib/desktop/windowStore";
import type { HealthStatus } from "@/types/contracts";

export function getAppIcon(appId: DesktopAppId) {
  switch (appId) {
    case "files":
      return FolderOpen;
    case "terminal":
      return TerminalSquare;
    case "documents":
      return FileText;
    case "knowledge":
      return BookOpen;
    case "investigations":
      return GitBranch;
    case "assistant":
      return Mic;
    case "system_monitor":
      return Activity;
    case "settings":
      return Settings;
  }
}

export function DesktopShell() {
  const searchParams = useSearchParams();
  const surfaceRef = useRef<HTMLDivElement | null>(null);
  const dockRef = useRef<HTMLDivElement | null>(null);

  const {
    bounds,
    windows,
    activeWindowId,
    launcherOpen,
    commandPaletteOpen,
    appSwitcherOpen,
    notificationsOpen,
    notifications,
    permissionDialog,
    setBounds,
    openApp,
    focusWindow,
    toggleLauncher,
    toggleCommandPalette,
    toggleAppSwitcher,
    toggleNotifications,
    clearNotifications,
    resolvePermission,
    restoreLayout,
    resetLayout,
    cycleWindows,
  } = useDesktopStore();

  const [booting, setBooting] = useState(true);
  const [health, setHealth] = useState<HealthStatus | null>(null);
  const [paletteQuery, setPaletteQuery] = useState("");
  const [announcement, setAnnouncement] = useState("");

  // Measure desktop surface bounds
  useEffect(() => {
    const updateBounds = () => {
      if (!surfaceRef.current) return;
      const rect = surfaceRef.current.getBoundingClientRect();
      if (rect.width > 0 && rect.height > 0) {
        setBounds({
          width: Math.floor(rect.width),
          height: Math.floor(rect.height),
        });
      }
    };
    updateBounds();
    window.addEventListener("resize", updateBounds);
    return () => window.removeEventListener("resize", updateBounds);
  }, [setBounds, booting]);

  // Boot sequence driven by real /api/health readiness check
  useEffect(() => {
    let active = true;
    async function boot() {
      try {
        const res = await fetch("/api/health", { cache: "no-store" });
        if (res.ok) {
          const data = (await res.json()) as HealthStatus;
          if (active) setHealth(data);
        }
      } catch {
        // Keep null health truthfully
      } finally {
        if (active) {
          restoreLayout();
          const requestedApp = searchParams.get("app") as DesktopAppId | null;
          if (requestedApp && DESKTOP_APP_REGISTRY[requestedApp]) {
            openApp(requestedApp);
          }
          setBooting(false);
        }
      }
    }
    boot();
    return () => {
      active = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const activeWindow = useMemo(
    () => windows.find((w) => w.windowId === activeWindowId) ?? null,
    [windows, activeWindowId]
  );

  // Priority Keyboard Router (Step 02D)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const inXterm = Boolean(target?.closest("[data-mirage-terminal='true']"));
      const layer = detectFocusLayer({
        hasModalOpen: Boolean(permissionDialog),
        activeAppId: activeWindow?.appId ?? null,
        targetTagName: target?.tagName ?? "",
        isContentEditable: Boolean(target?.isContentEditable),
        inXtermContainer: inXterm,
      });

      const action = resolveKeyboardShortcut(
        e,
        layer,
        activeWindow?.appId ?? null
      );
      if (action.type === "passthrough") return;

      e.preventDefault();
      switch (action.type) {
        case "close_transient":
          if (permissionDialog) {
            resolvePermission(false);
          } else {
            toggleLauncher(false);
            toggleCommandPalette(false);
            toggleAppSwitcher(false);
            toggleNotifications(false);
          }
          break;
        case "toggle_launcher":
          toggleLauncher();
          break;
        case "open_app":
          if (action.appId) openApp(action.appId);
          break;
        case "cycle_windows":
          cycleWindows(action.reverse);
          break;
        case "close_active_window":
          if (activeWindow) {
            useDesktopStore.getState().closeWindow(activeWindow.windowId);
          }
          break;
        case "app_search": {
          const searchInput = document.querySelector<HTMLInputElement>(
            `[data-window-id="${activeWindow?.windowId ?? ""}"] input[type="search"]`
          );
          searchInput?.focus();
          break;
        }
        default:
          break;
      }
    };

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [
    activeWindow,
    cycleWindows,
    openApp,
    permissionDialog,
    resolvePermission,
    toggleAppSwitcher,
    toggleCommandPalette,
    toggleLauncher,
    toggleNotifications,
  ]);

  // Announce active window title changes to assistive technologies & sync URL
  useEffect(() => {
    if (activeWindow) {
      setAnnouncement(`Active window: ${activeWindow.title}`);
      if (typeof window !== "undefined") {
        const url = new URL(window.location.href);
        url.searchParams.set("app", activeWindow.appId);
        window.history.replaceState(null, "", url.toString());
      }
    } else if (!booting) {
      setAnnouncement("Desktop surface active");
      if (typeof window !== "undefined") {
        const url = new URL(window.location.href);
        url.searchParams.delete("app");
        window.history.replaceState(null, "", url.toString());
      }
    }
  }, [activeWindow, booting]);

  const paletteMatches = DESKTOP_APP_LIST.filter(
    (app) =>
      app.title.toLowerCase().includes(paletteQuery.toLowerCase()) ||
      app.description.toLowerCase().includes(paletteQuery.toLowerCase())
  );

  if (booting) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center bg-mirage-bg px-6 text-mirage-ivory">
        <div className="w-full max-w-md rounded border border-mirage-border bg-mirage-surface p-6">
          <div className="text-xs font-semibold uppercase tracking-widest text-mirage-accent">
            MIRAGE Workstation Desktop
          </div>
          <h1 className="mt-2 text-lg font-semibold">
            Verifying local services...
          </h1>
          <p className="mt-2 text-xs text-mirage-muted">
            Querying loopback health endpoint before starting desktop shell.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="flex h-screen w-screen flex-col overflow-hidden bg-mirage-bg text-mirage-ivory">
      {/* Screen-reader window focus announcer */}
      <div className="sr-only" aria-live="polite" aria-atomic="true">
        {announcement}
      </div>

      {/* Top Bar */}
      <header className="flex h-10 shrink-0 items-center justify-between border-b border-mirage-border bg-mirage-surface px-3 text-xs">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => toggleLauncher()}
            aria-expanded={launcherOpen}
            aria-label="Open application launcher"
            className="inline-flex items-center gap-1.5 rounded border border-mirage-border bg-mirage-bg px-2.5 py-1 font-semibold text-mirage-ivory hover:border-mirage-accent focus-visible:outline focus-visible:outline-2 focus-visible:outline-mirage-accent"
          >
            <Grid className="h-3.5 w-3.5 text-mirage-accent" aria-hidden="true" />
            MIRAGE
          </button>

          <span className="truncate font-medium text-mirage-ivory">
            {activeWindow ? activeWindow.title : "Desktop Workspace"}
          </span>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => toggleCommandPalette()}
            aria-label="Open command palette"
            className="inline-flex items-center gap-1.5 rounded border border-mirage-border bg-mirage-bg px-2.5 py-1 text-mirage-muted hover:border-mirage-accent hover:text-mirage-ivory focus-visible:outline focus-visible:outline-2 focus-visible:outline-mirage-accent"
          >
            <Command className="h-3.5 w-3.5" aria-hidden="true" />
            <span className="hidden sm:inline">Command Palette</span>
          </button>

          <button
            type="button"
            onClick={() => toggleAppSwitcher()}
            aria-label="Open window switcher"
            className="inline-flex items-center gap-1.5 rounded border border-mirage-border bg-mirage-bg px-2.5 py-1 text-mirage-muted hover:border-mirage-accent hover:text-mirage-ivory focus-visible:outline focus-visible:outline-2 focus-visible:outline-mirage-accent"
          >
            <LayoutGrid className="h-3.5 w-3.5" aria-hidden="true" />
            <span className="hidden sm:inline">Windows ({windows.length})</span>
          </button>

          <button
            type="button"
            onClick={() => toggleNotifications()}
            aria-label="Toggle notification center"
            className="inline-flex items-center gap-1 rounded border border-mirage-border bg-mirage-bg px-2 py-1 text-mirage-muted hover:border-mirage-accent hover:text-mirage-ivory focus-visible:outline focus-visible:outline-2 focus-visible:outline-mirage-accent"
          >
            <Bell className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{notifications.length}</span>
          </button>

          <button
            type="button"
            onClick={() => openApp("system_monitor")}
            className="focus-visible:outline focus-visible:outline-2 focus-visible:outline-mirage-accent"
          >
            <StatusBadge
              state={health?.status ?? "unavailable"}
              label={health?.status ?? "unreachable"}
            />
          </button>

          <Link
            href="/workspace"
            className="rounded border border-mirage-border bg-mirage-bg px-2.5 py-1 text-mirage-muted hover:text-mirage-ivory"
          >
            Web View
          </Link>
        </div>
      </header>

      {/* Main Desktop Surface */}
      <div
        ref={surfaceRef}
        className="relative flex-1 overflow-hidden bg-mirage-bg p-4"
      >
        {/* Desktop Icons */}
        <div
          aria-label="Desktop applications"
          className="grid w-fit grid-cols-2 gap-3 sm:grid-cols-1"
        >
          {DESKTOP_APP_LIST.map((app) => {
            const Icon = getAppIcon(app.id);
            return (
              <button
                key={app.id}
                type="button"
                onClick={() => openApp(app.id)}
                className="flex w-28 flex-col items-center gap-1.5 rounded border border-transparent p-2 text-center hover:border-mirage-border hover:bg-mirage-surface/80 focus-visible:border-mirage-accent focus-visible:outline-none"
              >
                <div className="flex h-10 w-10 items-center justify-center rounded border border-mirage-border bg-mirage-surface text-mirage-accent">
                  <Icon className="h-5 w-5" aria-hidden="true" />
                </div>
                <span className="text-xs font-medium text-mirage-ivory">
                  {app.title}
                </span>
              </button>
            );
          })}
        </div>

        {/* Open Windows */}
        {windows.map((win) => (
          <DesktopWindow
            key={win.windowId}
            win={win}
            isActive={win.windowId === activeWindowId}
            bounds={bounds}
            onCloseReturnFocus={() => {
              const btn = dockRef.current?.querySelector("button");
              btn?.focus();
            }}
          />
        ))}

        {/* Application Launcher Drawer */}
        {launcherOpen && (
          <div
            role="dialog"
            aria-label="Application launcher"
            className="absolute bottom-2 left-3 z-[9990] w-80 rounded border border-mirage-border bg-mirage-surface p-3 shadow-2xl"
          >
            <div className="mb-2 flex items-center justify-between text-xs font-semibold text-mirage-ivory">
              <span>Applications</span>
              <button
                type="button"
                onClick={() => {
                  resetLayout();
                  toggleLauncher(false);
                }}
                className="text-[11px] text-mirage-muted hover:text-mirage-ivory"
              >
                Reset Layout
              </button>
            </div>
            <div className="space-y-1">
              {DESKTOP_APP_LIST.map((app) => {
                const Icon = getAppIcon(app.id);
                return (
                  <button
                    key={app.id}
                    type="button"
                    onClick={() => openApp(app.id)}
                    className="flex w-full items-center gap-3 rounded px-2.5 py-2 text-left hover:bg-mirage-bg focus-visible:outline focus-visible:outline-2 focus-visible:outline-mirage-accent"
                  >
                    <Icon className="h-4 w-4 shrink-0 text-mirage-accent" aria-hidden="true" />
                    <div>
                      <div className="text-xs font-medium text-mirage-ivory">
                        {app.title}
                      </div>
                      <div className="text-[11px] text-mirage-muted">
                        {app.description}
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* Notification Center */}
        {notificationsOpen && (
          <div
            role="dialog"
            aria-label="Notification center"
            className="absolute right-3 top-2 z-[9990] w-80 rounded border border-mirage-border bg-mirage-surface p-3 shadow-2xl"
          >
            <div className="mb-2 flex items-center justify-between text-xs font-semibold text-mirage-ivory">
              <span>Notifications</span>
              <button
                type="button"
                onClick={clearNotifications}
                className="text-[11px] text-mirage-muted hover:text-mirage-ivory"
              >
                Clear all
              </button>
            </div>
            {notifications.length === 0 ? (
              <p className="py-4 text-center text-xs text-mirage-muted">
                No notifications.
              </p>
            ) : (
              <div className="max-h-64 space-y-2 overflow-auto">
                {notifications.map((n) => (
                  <div
                    key={n.id}
                    className="rounded border border-mirage-border bg-mirage-bg p-2.5 text-xs"
                  >
                    <div className="font-semibold text-mirage-ivory">
                      {n.title}
                    </div>
                    <div className="mt-0.5 text-mirage-muted">{n.detail}</div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* Command Palette */}
        {commandPaletteOpen && (
          <div
            role="dialog"
            aria-label="Command palette"
            className="absolute left-1/2 top-10 z-[9995] w-full max-w-md -translate-x-1/2 rounded border border-mirage-accent bg-mirage-surface p-3 shadow-2xl"
          >
            <input
              type="search"
              autoFocus
              value={paletteQuery}
              onChange={(e) => setPaletteQuery(e.target.value)}
              placeholder="Jump to MIRAGE application..."
              aria-label="Search applications in command palette"
              className="w-full rounded border border-mirage-border bg-mirage-bg px-3 py-2 text-xs text-mirage-ivory focus:border-mirage-accent focus:outline-none"
            />
            <div className="mt-2 max-h-60 space-y-1 overflow-auto">
              {paletteMatches.map((app) => {
                const Icon = getAppIcon(app.id);
                return (
                  <button
                    key={app.id}
                    type="button"
                    onClick={() => {
                      setPaletteQuery("");
                      openApp(app.id);
                    }}
                    className="flex w-full items-center gap-2.5 rounded px-2.5 py-2 text-left text-xs hover:bg-mirage-bg"
                  >
                    <Icon className="h-4 w-4 text-mirage-accent" aria-hidden="true" />
                    <span className="font-medium text-mirage-ivory">
                      {app.title}
                    </span>
                    <span className="ml-auto text-[11px] text-mirage-muted">
                      Open
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* App Switcher */}
        {appSwitcherOpen && (
          <div
            role="dialog"
            aria-label="Application switcher"
            className="absolute left-1/2 top-1/2 z-[9995] w-full max-w-sm -translate-x-1/2 -translate-y-1/2 rounded border border-mirage-border bg-mirage-surface p-4 shadow-2xl"
          >
            <div className="mb-2 flex items-center justify-between text-xs font-semibold text-mirage-ivory">
              <span>Active Windows</span>
              <button
                type="button"
                onClick={() => cycleWindows()}
                className="text-mirage-accent hover:underline"
              >
                Cycle Next
              </button>
            </div>
            {windows.length === 0 ? (
              <p className="text-xs text-mirage-muted">No open windows.</p>
            ) : (
              <div className="space-y-1">
                {windows.map((w) => (
                  <button
                    key={w.windowId}
                    type="button"
                    onClick={() => {
                      focusWindow(w.windowId);
                      toggleAppSwitcher(false);
                    }}
                    className={`flex w-full items-center justify-between rounded px-2.5 py-2 text-xs ${
                      w.windowId === activeWindowId
                        ? "bg-mirage-accent/20 text-mirage-ivory"
                        : "hover:bg-mirage-bg text-mirage-muted"
                    }`}
                  >
                    <span>{w.title}</span>
                    <span className="font-mono text-[10px]">
                      {w.minimized ? "minimized" : "open"}
                    </span>
                  </button>
                ))}
              </div>
            )}
          </div>
        )}

        {/* Permission Dialog Host */}
        {permissionDialog && (
          <div
            role="alertdialog"
            aria-modal="true"
            aria-labelledby="perm-dialog-title"
            className="absolute inset-0 z-[9999] flex items-center justify-center bg-black/60 p-4"
          >
            <div className="w-full max-w-md rounded border border-mirage-border bg-mirage-surface p-5 shadow-2xl">
              <h2
                id="perm-dialog-title"
                className="text-sm font-semibold text-mirage-ivory"
              >
                {permissionDialog.title}
              </h2>
              <p className="mt-2 text-xs text-mirage-muted">
                {permissionDialog.description}
              </p>
              <div className="mt-5 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => resolvePermission(false)}
                  className="rounded border border-mirage-border bg-mirage-bg px-3 py-1.5 text-xs text-mirage-ivory hover:border-mirage-accent"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={() => resolvePermission(true)}
                  className={`rounded px-3 py-1.5 text-xs font-semibold text-white ${
                    permissionDialog.danger
                      ? "bg-mirage-critical hover:bg-mirage-critical/90"
                      : "bg-mirage-accent hover:bg-mirage-accent/90"
                  }`}
                >
                  {permissionDialog.confirmLabel}
                </button>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Dock / Taskbar */}
      <footer
        ref={dockRef}
        aria-label="Desktop dock"
        className="flex h-12 shrink-0 items-center justify-center gap-2 overflow-x-auto border-t border-mirage-border bg-mirage-surface px-4"
      >
        {DESKTOP_APP_LIST.map((app) => {
          const Icon = getAppIcon(app.id);
          const runningInstances = windows.filter((w) => w.appId === app.id);
          const hasActive = runningInstances.some(
            (w) => w.windowId === activeWindowId && !w.minimized
          );
          return (
            <button
              key={app.id}
              type="button"
              onClick={() => {
                if (runningInstances.length > 0) {
                  focusWindow(runningInstances[0].windowId);
                } else {
                  openApp(app.id);
                }
              }}
              aria-label={`Dock: ${app.title}`}
              className={`relative inline-flex items-center gap-1.5 rounded border px-2.5 py-1.5 text-xs font-medium transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-mirage-accent ${
                hasActive
                  ? "border-mirage-accent bg-mirage-bg text-mirage-ivory"
                  : "border-mirage-border/60 bg-mirage-bg/60 text-mirage-muted hover:text-mirage-ivory"
              }`}
            >
              <Icon className="h-3.5 w-3.5 text-mirage-accent" aria-hidden="true" />
              <span className="hidden md:inline">{app.title}</span>
              {runningInstances.length > 0 && (
                <span
                  aria-hidden="true"
                  className="h-1.5 w-1.5 rounded-full bg-mirage-accent"
                />
              )}
            </button>
          );
        })}
      </footer>
    </div>
  );
}
