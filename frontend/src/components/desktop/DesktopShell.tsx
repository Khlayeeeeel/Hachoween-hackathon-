"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import {
  Bell,
  ChevronRight,
  CircleHelp,
  Command,
  Expand,
  Layers3,
  Lock,
  Minimize2,
  RotateCcw,
  Search,
  ShieldCheck,
  X,
} from "lucide-react";
import { logout } from "@/lib/auth";
import { DesktopAppIcon } from "@/components/desktop/DesktopAppIcon";
import { DesktopWindow } from "@/components/desktop/DesktopWindow";
import { MotionSurface } from "@/components/desktop/MotionSurface";
import { SmoothScrollArea } from "@/components/desktop/SmoothScrollArea";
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

const SHORTCUT_GROUPS = [
  {
    title: "System",
    items: [
      ["Ctrl + Esc", "Open MIRAGE Command Surface"],
      ["Ctrl + Space", "Open universal command search"],
      ["F1", "Show this shortcut reference"],
      ["F8", "Open window overview"],
      ["F10", "Focus the System Rail"],
    ],
  },
  {
    title: "Applications",
    items: [
      ["Ctrl + Alt + T", "Open or focus Terminal"],
      ["Ctrl + Shift + E", "Open or focus Files"],
      ["F9", "Open or focus Terminal"],
      ["F3 / Ctrl + F", "Search the focused application"],
    ],
  },
  {
    title: "Windows",
    items: [
      ["Ctrl + Tab", "Cycle MIRAGE windows"],
      ["Alt + Tab", "Cycle when the browser delivers the shortcut"],
      ["Alt + F4", "Close the focused MIRAGE window"],
      ["F11", "Browser fullscreen; MIRAGE follows its state"],
    ],
  },
];

function SystemClock() {
  const [now, setNow] = useState(() => new Date());

  useEffect(() => {
    const timer = window.setInterval(() => setNow(new Date()), 30_000);
    return () => window.clearInterval(timer);
  }, []);

  return (
    <div className="hidden min-w-[74px] text-right sm:block">
      <div className="font-mono text-[12px] font-semibold text-mirage-ivory">
        {new Intl.DateTimeFormat(undefined, {
          hour: "2-digit",
          minute: "2-digit",
        }).format(now)}
      </div>
      <div className="font-mono text-[9px] uppercase tracking-wider text-mirage-subtle">
        {new Intl.DateTimeFormat(undefined, {
          month: "short",
          day: "2-digit",
        }).format(now)}
      </div>
    </div>
  );
}
function PanelHeader({
  eyebrow,
  title,
  onClose,
}: {
  eyebrow: string;
  title: string;
  onClose: () => void;
}) {
  return (
    <div className="flex items-start justify-between gap-4 border-b border-mirage-border px-4 py-3">
      <div>
        <div className="mirage-context-label">{eyebrow}</div>
        <h2 className="mt-1 text-base font-semibold text-mirage-ivory">{title}</h2>
      </div>
      <button
        type="button"
        onClick={onClose}
        aria-label={`Close ${title}`}
        className="mirage-control inline-flex h-8 w-8 items-center justify-center"
      >
        <X className="h-4 w-4" aria-hidden="true" />
      </button>
    </div>
  );
}

export function DesktopShell() {
  const searchParams = useSearchParams();
  const surfaceRef = useRef<HTMLDivElement | null>(null);
  const railRef = useRef<HTMLElement | null>(null);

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
  const [shortcutHelpOpen, setShortcutHelpOpen] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);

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
    const resizeObserver = new ResizeObserver(updateBounds);
    if (surfaceRef.current) resizeObserver.observe(surfaceRef.current);
    window.addEventListener("resize", updateBounds);
    return () => {
      resizeObserver.disconnect();
      window.removeEventListener("resize", updateBounds);
    };
  }, [setBounds, booting]);

  useEffect(() => {
    const syncFullscreen = () => {
      const likelyBrowserFullscreen =
        Math.abs(window.innerWidth - window.screen.width) <= 12 &&
        Math.abs(window.innerHeight - window.screen.height) <= 24;
      setIsFullscreen(Boolean(document.fullscreenElement) || likelyBrowserFullscreen);
    };
    syncFullscreen();
    document.addEventListener("fullscreenchange", syncFullscreen);
    window.addEventListener("resize", syncFullscreen);
    return () => {
      document.removeEventListener("fullscreenchange", syncFullscreen);
      window.removeEventListener("resize", syncFullscreen);
    };
  }, []);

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
        // A local service that cannot be reached remains truthfully unavailable.
      } finally {
        if (!active) return;
        restoreLayout();
        const requestedApp = searchParams.get("app") as DesktopAppId | null;
        if (requestedApp && DESKTOP_APP_REGISTRY[requestedApp]) {
          openApp(requestedApp);
        } else if (useDesktopStore.getState().windows.length === 0) {
          openApp("investigations");
        }
        setBooting(false);
      }
    }
    boot();
    return () => {
      active = false;
    };
    // The initial deep-link and persisted layout are intentionally restored once.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const activeWindow = useMemo(
    () => windows.find((window) => window.windowId === activeWindowId) ?? null,
    [windows, activeWindowId]
  );

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      const inXterm = Boolean(target?.closest("[data-mirage-terminal='true']"));
      const layer = detectFocusLayer({
        hasModalOpen: Boolean(permissionDialog || shortcutHelpOpen),
        activeAppId: activeWindow?.appId ?? null,
        targetTagName: target?.tagName ?? "",
        isContentEditable: Boolean(target?.isContentEditable),
        inXtermContainer: inXterm,
      });

      const action = resolveKeyboardShortcut(
        event,
        layer,
        activeWindow?.appId ?? null
      );
      if (action.type === "passthrough") return;

      event.preventDefault();
      switch (action.type) {
        case "close_transient":
          if (shortcutHelpOpen) {
            setShortcutHelpOpen(false);
          } else if (permissionDialog) {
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
        case "toggle_command_palette":
          toggleCommandPalette();
          break;
        case "toggle_switcher":
          toggleAppSwitcher();
          break;
        case "toggle_shortcut_help":
          setShortcutHelpOpen((open) => !open);
          break;
        case "focus_system_rail":
          railRef.current?.querySelector<HTMLButtonElement>("button")?.focus();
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
        case "file_rename":
        case "file_trash":
        case "file_permanent_delete":
          window.dispatchEvent(
            new CustomEvent("mirage:files-shortcut", {
              detail: { action: action.type },
            })
          );
          break;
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
    shortcutHelpOpen,
    toggleAppSwitcher,
    toggleCommandPalette,
    toggleLauncher,
    toggleNotifications,
  ]);

  useEffect(() => {
    if (activeWindow) {
      setAnnouncement(`Active window: ${activeWindow.title}`);
      const url = new URL(window.location.href);
      url.searchParams.set("app", activeWindow.appId);
      window.history.replaceState(null, "", url.toString());
    } else if (!booting) {
      setAnnouncement("MIRAGE Evidence Plane active");
      const url = new URL(window.location.href);
      url.searchParams.delete("app");
      window.history.replaceState(null, "", url.toString());
    }
  }, [activeWindow, booting]);

  const paletteMatches = DESKTOP_APP_LIST.filter((app) => {
    const query = paletteQuery.trim().toLowerCase();
    return (
      !query ||
      app.title.toLowerCase().includes(query) ||
      app.description.toLowerCase().includes(query)
    );
  });

  const closeAllTransient = () => {
    toggleLauncher(false);
    toggleCommandPalette(false);
    toggleAppSwitcher(false);
    toggleNotifications(false);
  };

  const toggleFullscreen = async () => {
    try {
      if (document.fullscreenElement) {
        await document.exitFullscreen();
      } else if (document.fullscreenEnabled) {
        await document.documentElement.requestFullscreen();
      }
    } catch {
      // Browser refusal is reflected by the unchanged state; never claim success.
    }
  };

  if (booting) {
    return (
      <div className="mirage-os-shell mirage-evidence-plane flex items-center justify-center px-6">
        <MotionSurface
          origin="center"
          className="mirage-floating-panel w-full max-w-md overflow-hidden"
        >
          <div className="h-1 bg-mirage-accent" />
          <div className="p-6">
            <div className="mirage-context-label">MIRAGE / Evidence OS</div>
            <h1 className="mt-3 text-xl font-semibold text-mirage-ivory">
              Establishing the local workspace
            </h1>
            <p className="mt-2 text-sm leading-6 text-mirage-muted">
              Validating the desktop layout and local service boundary. No
              artificial boot delay is added.
            </p>
            <div className="mt-5 flex items-center gap-2 text-xs text-mirage-accent">
              <span className="h-2 w-2 animate-pulse rounded-full bg-mirage-accent" />
              Preparing Evidence Plane
            </div>
          </div>
        </MotionSurface>
      </div>
    );
  }

  const serviceState = health?.status ?? "unavailable";
  const anyOverlayOpen =
    launcherOpen ||
    commandPaletteOpen ||
    appSwitcherOpen ||
    notificationsOpen ||
    shortcutHelpOpen ||
    Boolean(permissionDialog);

  return (
    <div className="mirage-os-shell flex flex-col bg-mirage-bg text-mirage-ivory">
      <div className="sr-only" aria-live="polite" aria-atomic="true">
        {announcement}
      </div>

      <header className="flex h-8 shrink-0 items-center justify-between border-b border-mirage-border/70 bg-mirage-ink px-3">
        <div className="flex min-w-0 items-center gap-3">
          <div className="mirage-context-label text-mirage-accent">
            MIRAGE / EVIDENCE PLANE 01
          </div>
          <span className="h-3 w-px bg-mirage-border" aria-hidden="true" />
          <div className="truncate text-[11px] text-mirage-muted">
            {activeWindow ? activeWindow.title : "Desktop"}
          </div>
        </div>
        <div className="flex items-center gap-3 font-mono text-[9px] uppercase tracking-widest text-mirage-subtle">
          <button
            type="button"
            onClick={() => logout()}
            title="Lock workstation (Passphrase: hackween)"
            className="flex items-center gap-1 rounded border border-mirage-border/50 bg-mirage-bg/60 px-2 py-0.5 text-mirage-muted hover:border-mirage-accent hover:text-mirage-ivory transition-colors"
          >
            <Lock className="h-2.5 w-2.5 text-mirage-accent" />
            <span>Lock</span>
          </button>
          <span className="hidden sm:inline">Local session</span>
          <span
            className={`h-1.5 w-1.5 rounded-full ${
              serviceState === "ready"
                ? "bg-mirage-valid"
                : "bg-mirage-warning"
            }`}
            aria-hidden="true"
          />
          <span>{serviceState}</span>
        </div>
      </header>

      <main
        ref={surfaceRef}
        aria-label="MIRAGE desktop"
        className="mirage-evidence-plane relative min-h-0 flex-1 overflow-hidden"
        onPointerDown={(event) => {
          if (event.target === event.currentTarget && anyOverlayOpen) {
            closeAllTransient();
          }
        }}
      >
        <div className="pointer-events-none absolute left-4 top-4 z-[2]">
          <div className="mirage-context-label">Workspace / Local</div>
          <div className="mt-1 text-xs text-mirage-muted">
            Evidence remains on this device
          </div>
        </div>

        <div
          aria-label="Desktop applications"
          className="absolute left-3 top-14 z-[3] grid w-24 grid-cols-1 gap-1 max-[899px]:hidden"
        >
          {DESKTOP_APP_LIST.map((app) => (
            <button
              key={app.id}
              type="button"
              onClick={() => openApp(app.id)}
              className="mirage-app-icon group flex w-24 flex-col items-center gap-1.5 px-2 py-2.5 text-center focus-visible:outline-none"
            >
              <span className="flex h-10 w-10 items-center justify-center rounded-lg border border-mirage-border bg-mirage-surface text-mirage-accent transition-colors group-hover:border-mirage-accent/50 group-hover:bg-mirage-elevated">
                <DesktopAppIcon appId={app.id} className="h-5 w-5" />
              </span>
              <span className="w-full truncate text-[11px] font-medium text-mirage-ivory">
                {app.title}
              </span>
            </button>
          ))}
        </div>

        <div className="pointer-events-none absolute bottom-5 right-5 z-[2] hidden text-right lg:block">
          <div className="mirage-context-label">Operational posture</div>
          <div className="mt-1 text-[11px] text-mirage-muted">
            Human review remains authoritative
          </div>
          <div className="mt-2 inline-flex items-center gap-2 border-t border-mirage-border pt-2 text-[10px] uppercase tracking-widest text-mirage-warning">
            <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
            Model state is disclosed per finding
          </div>
        </div>

        {windows.map((window) => (
          <DesktopWindow
            key={window.windowId}
            win={window}
            isActive={window.windowId === activeWindowId}
            bounds={bounds}
            onCloseReturnFocus={() => {
              railRef.current?.querySelector<HTMLButtonElement>("button")?.focus();
            }}
          />
        ))}

        {launcherOpen && (
          <>
            <button
              type="button"
              aria-label="Close Command Surface"
              className="mirage-overlay-backdrop"
              onClick={() => toggleLauncher(false)}
            />
            <MotionSurface
              origin="bottom"
              role="dialog"
              aria-modal="true"
              aria-label="MIRAGE Command Surface"
              className="mirage-floating-panel absolute bottom-3 left-3 z-[9900] flex h-[min(560px,calc(100%-24px))] w-[min(680px,calc(100%-24px))] flex-col overflow-hidden"
            >
              <PanelHeader
                eyebrow="MIRAGE / Command Surface"
                title="Move from signal to action"
                onClose={() => toggleLauncher(false)}
              />
              <div className="border-b border-mirage-border p-3">
                <button
                  type="button"
                  onClick={() => {
                    toggleLauncher(false);
                    toggleCommandPalette(true);
                  }}
                  className="mirage-command-input flex w-full items-center gap-3 px-3 py-2.5 text-left text-sm text-mirage-muted"
                >
                  <Search className="h-4 w-4 text-mirage-accent" aria-hidden="true" />
                  Search apps and actions
                  <span className="ml-auto mirage-kbd">Ctrl Space</span>
                </button>
              </div>
              <SmoothScrollArea className="flex-1">
                <div className="grid gap-5 p-4 sm:grid-cols-[1.2fr_0.8fr]">
                  <section>
                    <div className="mirage-context-label mb-2">Applications</div>
                    <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                      {DESKTOP_APP_LIST.map((app) => {
                        const running = windows.some((window) => window.appId === app.id);
                        return (
                          <button
                            key={app.id}
                            type="button"
                            onClick={() => openApp(app.id)}
                            className="group flex min-h-[88px] flex-col items-start justify-between rounded-lg border border-mirage-border bg-mirage-bg p-3 text-left transition-colors hover:border-mirage-accent/60 hover:bg-mirage-elevated"
                          >
                            <div className="flex w-full items-start justify-between gap-2">
                              <DesktopAppIcon appId={app.id} className="h-5 w-5 text-mirage-accent" />
                              {running && (
                                <span className="h-1.5 w-1.5 rounded-full bg-mirage-accent" aria-label="Running" />
                              )}
                            </div>
                            <div>
                              <div className="text-xs font-semibold text-mirage-ivory">{app.title}</div>
                              <div className="mt-1 line-clamp-1 text-[10px] text-mirage-subtle">{app.description}</div>
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  </section>
                  <aside className="space-y-4">
                    <div>
                      <div className="mirage-context-label mb-2">Current session</div>
                      <div className="rounded-lg border border-mirage-border bg-mirage-bg p-3">
                        <div className="flex items-center justify-between text-xs">
                          <span className="text-mirage-muted">Open windows</span>
                          <strong className="font-mono text-mirage-ivory">{windows.length}</strong>
                        </div>
                        <div className="mt-2 flex items-center justify-between text-xs">
                          <span className="text-mirage-muted">Local service</span>
                          <strong className="font-mono text-mirage-warning">{serviceState}</strong>
                        </div>
                        <div className="mt-2 flex items-center justify-between text-xs">
                          <span className="text-mirage-muted">Display</span>
                          <strong className="font-mono text-mirage-ivory">{isFullscreen ? "fullscreen" : "windowed"}</strong>
                        </div>
                      </div>
                    </div>
                    <div>
                      <div className="mirage-context-label mb-2">System actions</div>
                      <div className="space-y-1">
                        <button
                          type="button"
                          onClick={() => {
                            setShortcutHelpOpen(true);
                            toggleLauncher(false);
                          }}
                          className="flex w-full items-center gap-2 rounded-md px-2 py-2 text-left text-xs text-mirage-muted hover:bg-mirage-elevated hover:text-mirage-ivory"
                        >
                          <CircleHelp className="h-4 w-4 text-mirage-accent" aria-hidden="true" />
                          Keyboard reference
                        </button>
                        <button
                          type="button"
                          onClick={toggleFullscreen}
                          className="flex w-full items-center gap-2 rounded-md px-2 py-2 text-left text-xs text-mirage-muted hover:bg-mirage-elevated hover:text-mirage-ivory"
                        >
                          {isFullscreen ? <Minimize2 className="h-4 w-4 text-mirage-accent" /> : <Expand className="h-4 w-4 text-mirage-accent" />}
                          {isFullscreen ? "Exit API fullscreen" : "Enter fullscreen"}
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            resetLayout();
                            openApp("investigations");
                          }}
                          className="flex w-full items-center gap-2 rounded-md px-2 py-2 text-left text-xs text-mirage-muted hover:bg-mirage-elevated hover:text-mirage-ivory"
                        >
                          <RotateCcw className="h-4 w-4 text-mirage-warning" aria-hidden="true" />
                          Reset window layout
                        </button>
                      </div>
                    </div>
                  </aside>
                </div>
              </SmoothScrollArea>
            </MotionSurface>
          </>
        )}

        {commandPaletteOpen && (
          <>
            <button
              type="button"
              aria-label="Close universal command search"
              className="mirage-overlay-backdrop"
              onClick={() => toggleCommandPalette(false)}
            />
            <MotionSurface
              origin="top"
              role="dialog"
              aria-modal="true"
              aria-label="Universal command search"
              className="mirage-floating-panel absolute left-1/2 top-[9%] z-[9950] w-[min(620px,calc(100%-24px))] -translate-x-1/2 overflow-hidden"
            >
              <div className="flex items-center gap-3 border-b border-mirage-border p-3">
                <Command className="h-5 w-5 text-mirage-accent" aria-hidden="true" />
                <input
                  type="search"
                  autoFocus
                  value={paletteQuery}
                  onChange={(event) => setPaletteQuery(event.target.value)}
                  placeholder="Open an application or search an action…"
                  aria-label="Search MIRAGE commands"
                  className="min-w-0 flex-1 bg-transparent text-sm text-mirage-ivory placeholder:text-mirage-subtle focus:outline-none"
                />
                <span className="mirage-kbd">Esc</span>
              </div>
              <SmoothScrollArea className="max-h-[420px]">
                <div className="p-2">
                  <div className="mirage-context-label px-2 py-2">Applications</div>
                  {paletteMatches.length === 0 ? (
                    <div className="px-3 py-8 text-center text-sm text-mirage-muted">
                      No matching application or action.
                    </div>
                  ) : (
                    paletteMatches.map((app, index) => (
                      <button
                        key={app.id}
                        type="button"
                        autoFocus={index === 0 && paletteQuery.length > 0}
                        onClick={() => {
                          setPaletteQuery("");
                          openApp(app.id);
                        }}
                        className="group flex w-full items-center gap-3 rounded-md px-3 py-2.5 text-left hover:bg-mirage-elevated focus-visible:bg-mirage-elevated focus-visible:outline-none"
                      >
                        <span className="flex h-8 w-8 items-center justify-center rounded-md border border-mirage-border bg-mirage-bg text-mirage-accent">
                          <DesktopAppIcon appId={app.id} className="h-4 w-4" />
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className="block text-xs font-semibold text-mirage-ivory">{app.title}</span>
                          <span className="mt-0.5 block truncate text-[11px] text-mirage-muted">{app.description}</span>
                        </span>
                        <ChevronRight className="h-4 w-4 text-mirage-subtle group-hover:text-mirage-accent" aria-hidden="true" />
                      </button>
                    ))
                  )}
                </div>
              </SmoothScrollArea>
            </MotionSurface>
          </>
        )}

        {appSwitcherOpen && (
          <>
            <button
              type="button"
              aria-label="Close window overview"
              className="mirage-overlay-backdrop"
              onClick={() => toggleAppSwitcher(false)}
            />
            <MotionSurface
              origin="center"
              role="dialog"
              aria-modal="true"
              aria-label="Window overview"
              className="absolute inset-5 z-[9950] flex flex-col"
            >
              <div className="mb-4 flex items-end justify-between gap-4">
                <div>
                  <div className="mirage-context-label">F8 / Window overview</div>
                  <h2 className="mt-1 text-xl font-semibold text-mirage-ivory">
                    Active workspaces
                  </h2>
                </div>
                <button
                  type="button"
                  onClick={() => toggleAppSwitcher(false)}
                  className="mirage-control inline-flex h-9 items-center gap-2 px-3 text-xs"
                >
                  <X className="h-4 w-4" aria-hidden="true" />
                  Close overview
                </button>
              </div>
              {windows.length === 0 ? (
                <div className="mirage-floating-panel flex flex-1 items-center justify-center text-sm text-mirage-muted">
                  No open windows. Open the Command Surface to begin.
                </div>
              ) : (
                <div className="grid min-h-0 flex-1 auto-rows-fr grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
                  {[...windows]
                    .sort((a, b) => b.zIndex - a.zIndex)
                    .map((window) => (
                      <button
                        key={window.windowId}
                        type="button"
                        onClick={() => {
                          focusWindow(window.windowId);
                          toggleAppSwitcher(false);
                        }}
                        className={`group relative flex min-h-[150px] flex-col overflow-hidden rounded-xl border p-4 text-left transition-colors ${
                          window.windowId === activeWindowId
                            ? "border-mirage-accent bg-mirage-elevated"
                            : "border-mirage-border bg-mirage-surface hover:border-mirage-accent/60"
                        }`}
                      >
                        <div className="flex items-start justify-between gap-3">
                          <span className="flex h-10 w-10 items-center justify-center rounded-lg border border-mirage-border bg-mirage-bg text-mirage-accent">
                            <DesktopAppIcon appId={window.appId} className="h-5 w-5" />
                          </span>
                          <span className="font-mono text-[9px] uppercase tracking-widest text-mirage-subtle">
                            {window.minimized ? "minimized" : window.snap}
                          </span>
                        </div>
                        <div className="mt-auto">
                          <div className="text-sm font-semibold text-mirage-ivory">{window.title}</div>
                          <div className="mt-1 truncate font-mono text-[10px] text-mirage-subtle">{window.windowId}</div>
                        </div>
                        <div className="absolute inset-x-0 bottom-0 h-0.5 bg-mirage-accent opacity-0 transition-opacity group-hover:opacity-100" />
                      </button>
                    ))}
                </div>
              )}
            </MotionSurface>
          </>
        )}

        {notificationsOpen && (
          <>
            <button
              type="button"
              aria-label="Close notification center"
              className="mirage-overlay-backdrop"
              onClick={() => toggleNotifications(false)}
            />
            <MotionSurface
              origin="right"
              role="dialog"
              aria-modal="true"
              aria-label="Notification center"
              className="mirage-floating-panel absolute bottom-3 right-3 top-3 z-[9900] flex w-[min(380px,calc(100%-24px))] flex-col overflow-hidden"
            >
              <PanelHeader
                eyebrow="System / Activity"
                title="Notifications"
                onClose={() => toggleNotifications(false)}
              />
              <div className="flex items-center justify-between border-b border-mirage-border px-4 py-2 text-[11px] text-mirage-muted">
                <span>{notifications.length} recorded event{notifications.length === 1 ? "" : "s"}</span>
                {notifications.length > 0 && (
                  <button type="button" onClick={clearNotifications} className="text-mirage-accent hover:underline">
                    Clear all
                  </button>
                )}
              </div>
              <SmoothScrollArea className="flex-1">
                <div className="space-y-2 p-3">
                  {notifications.length === 0 ? (
                    <div className="flex min-h-48 flex-col items-center justify-center text-center">
                      <Bell className="h-6 w-6 text-mirage-subtle" aria-hidden="true" />
                      <div className="mt-3 text-sm font-medium text-mirage-ivory">No pending activity</div>
                      <div className="mt-1 max-w-56 text-xs leading-5 text-mirage-muted">
                        Important local operations and service changes will appear here.
                      </div>
                    </div>
                  ) : (
                    notifications.map((notification) => (
                      <article key={notification.id} className="rounded-lg border border-mirage-border bg-mirage-bg p-3">
                        <div className="flex items-start justify-between gap-3">
                          <div className="text-xs font-semibold text-mirage-ivory">{notification.title}</div>
                          <span className="font-mono text-[9px] uppercase text-mirage-subtle">{notification.level}</span>
                        </div>
                        <p className="mt-1 text-xs leading-5 text-mirage-muted">{notification.detail}</p>
                      </article>
                    ))
                  )}
                </div>
              </SmoothScrollArea>
            </MotionSurface>
          </>
        )}

        {shortcutHelpOpen && (
          <div className="mirage-overlay-backdrop flex items-center justify-center p-4">
            <MotionSurface
              origin="center"
              role="dialog"
              aria-modal="true"
              aria-label="Keyboard reference"
              className="mirage-floating-panel z-[9990] flex max-h-[min(680px,calc(100%-32px))] w-full max-w-3xl flex-col overflow-hidden"
            >
              <PanelHeader
                eyebrow="F1 / Input map"
                title="Keyboard reference"
                onClose={() => setShortcutHelpOpen(false)}
              />
              <SmoothScrollArea className="flex-1">
                <div className="grid gap-5 p-5 md:grid-cols-3">
                  {SHORTCUT_GROUPS.map((group) => (
                    <section key={group.title}>
                      <div className="mirage-context-label mb-3">{group.title}</div>
                      <div className="space-y-2">
                        {group.items.map(([keys, label]) => (
                          <div key={keys} className="border-b border-mirage-border/60 pb-2">
                            <div className="inline-flex mirage-kbd">{keys}</div>
                            <div className="mt-1.5 text-xs leading-5 text-mirage-muted">{label}</div>
                          </div>
                        ))}
                      </div>
                    </section>
                  ))}
                </div>
              </SmoothScrollArea>
              <div className="border-t border-mirage-border px-5 py-3 text-[11px] text-mirage-subtle">
                Browser and operating-system reserved shortcuts may not reach MIRAGE. F11 and F12 remain browser-owned.
              </div>
            </MotionSurface>
          </div>
        )}

        {permissionDialog && (
          <div className="mirage-overlay-backdrop flex items-center justify-center p-4">
            <MotionSurface
              origin="center"
              role="alertdialog"
              aria-modal="true"
              aria-labelledby="permission-dialog-title"
              className="mirage-floating-panel z-[9999] w-full max-w-md overflow-hidden"
            >
              <div className={`h-1 ${permissionDialog.danger ? "bg-mirage-critical" : "bg-mirage-accent"}`} />
              <div className="p-5">
                <div className="mirage-context-label">Confirmation required</div>
                <h2 id="permission-dialog-title" className="mt-2 text-base font-semibold text-mirage-ivory">
                  {permissionDialog.title}
                </h2>
                <p className="mt-2 text-sm leading-6 text-mirage-muted">{permissionDialog.description}</p>
                <div className="mt-5 flex justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => resolvePermission(false)}
                    className="mirage-control px-3 py-2 text-xs"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    onClick={() => resolvePermission(true)}
                    className={`rounded-md px-3 py-2 text-xs font-semibold ${
                      permissionDialog.danger
                        ? "bg-mirage-critical text-mirage-ink"
                        : "bg-mirage-accentStrong text-mirage-ivory"
                    }`}
                  >
                    {permissionDialog.confirmLabel}
                  </button>
                </div>
              </div>
            </MotionSurface>
          </div>
        )}
      </main>

      <footer
        ref={railRef}
        aria-label="MIRAGE System Rail"
        className="mirage-system-rail z-[10000] mx-2 flex shrink-0 items-center gap-2 px-2 sm:mx-3 sm:px-3"
      >
        <button
          type="button"
          onClick={() => toggleLauncher()}
          aria-expanded={launcherOpen}
          aria-label="Open MIRAGE Command Surface"
          className="group inline-flex h-10 shrink-0 items-center gap-2 rounded-lg border border-mirage-border bg-mirage-surface px-3 text-xs font-semibold text-mirage-ivory transition-colors hover:border-mirage-accent/60 hover:bg-mirage-elevated"
        >
          <span className="flex h-5 w-5 items-center justify-center rounded border border-mirage-accent/50 bg-mirage-accentStrong text-[9px] font-bold text-mirage-ivory">
            M
          </span>
          <span className="hidden sm:inline">MIRAGE</span>
        </button>

        <button
          type="button"
          onClick={() => toggleCommandPalette()}
          aria-label="Open universal command search"
          className="mirage-control hidden h-9 min-w-[190px] items-center gap-2 px-3 text-left text-xs md:flex"
        >
          <Search className="h-3.5 w-3.5 text-mirage-accent" aria-hidden="true" />
          <span className="text-mirage-muted">Search the Evidence OS</span>
          <span className="ml-auto mirage-kbd">Ctrl Space</span>
        </button>

        <span className="h-7 w-px shrink-0 bg-mirage-border" aria-hidden="true" />

        <div className="flex min-w-0 flex-1 items-center gap-1 overflow-x-auto px-1" aria-label="Applications">
          {DESKTOP_APP_LIST.map((app) => {
            const runningInstances = windows.filter((window) => window.appId === app.id);
            const hasActive = runningInstances.some(
              (window) => window.windowId === activeWindowId && !window.minimized
            );
            return (
              <button
                key={app.id}
                type="button"
                onClick={() => {
                  const first = runningInstances[0];
                  if (!first) {
                    openApp(app.id);
                  } else if (hasActive) {
                    useDesktopStore.getState().minimizeWindow(first.windowId);
                  } else {
                    focusWindow(first.windowId);
                  }
                }}
                aria-label={`${app.title}${runningInstances.length ? `, ${runningInstances.length} running` : ""}`}
                title={app.title}
                data-active={String(hasActive)}
                data-running={String(runningInstances.length > 0)}
                className="mirage-rail-app shrink-0"
              >
                <DesktopAppIcon appId={app.id} className="h-4 w-4" />
                {runningInstances.length > 1 && (
                  <span className="absolute right-0 top-0 flex h-4 min-w-4 items-center justify-center rounded-full bg-mirage-accentStrong px-1 font-mono text-[8px] text-mirage-ivory">
                    {runningInstances.length}
                  </span>
                )}
              </button>
            );
          })}
        </div>

        <div className="flex shrink-0 items-center gap-1 border-l border-mirage-border pl-2">
          <button
            type="button"
            onClick={() => toggleAppSwitcher()}
            aria-label={`Window overview, ${windows.length} open`}
            title="Window overview (F8)"
            className="mirage-rail-app"
          >
            <Layers3 className="h-4 w-4" aria-hidden="true" />
          </button>
          <button
            type="button"
            onClick={() => setShortcutHelpOpen(true)}
            aria-label="Keyboard reference"
            title="Keyboard reference (F1)"
            className="mirage-rail-app hidden sm:inline-flex"
          >
            <CircleHelp className="h-4 w-4" aria-hidden="true" />
          </button>
          <button
            type="button"
            onClick={() => toggleNotifications()}
            aria-label={`Notifications, ${notifications.length} items`}
            title="Notifications"
            className="mirage-rail-app"
          >
            <Bell className="h-4 w-4" aria-hidden="true" />
            {notifications.length > 0 && (
              <span className="absolute right-1 top-1 h-1.5 w-1.5 rounded-full bg-mirage-warning" />
            )}
          </button>
          <button
            type="button"
            onClick={toggleFullscreen}
            aria-label={isFullscreen ? "Exit API fullscreen" : "Enter fullscreen"}
            title={isFullscreen ? "Exit API fullscreen" : "Enter fullscreen"}
            className="mirage-rail-app hidden sm:inline-flex"
          >
            {isFullscreen ? <Minimize2 className="h-4 w-4" /> : <Expand className="h-4 w-4" />}
          </button>
          <button
            type="button"
            onClick={() => openApp("system_monitor")}
            aria-label={`Local services: ${serviceState}`}
            title={`Local services: ${serviceState}`}
            className="mirage-rail-app"
          >
            <span
              className={`h-2.5 w-2.5 rounded-full border-2 border-mirage-ink ${
                serviceState === "ready"
                  ? "bg-mirage-valid"
                  : "bg-mirage-warning"
              }`}
            />
          </button>
          <SystemClock />
        </div>
      </footer>
    </div>
  );
}
