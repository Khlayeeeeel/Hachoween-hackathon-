import { create } from "zustand";
import {
  DESKTOP_APP_REGISTRY,
  type DesktopAppId,
} from "@/lib/desktop/appRegistry";

export type SnapMode = "none" | "left" | "right" | "maximized";

export interface DesktopWindowInstance {
  windowId: string;
  appId: DesktopAppId;
  title: string;
  x: number;
  y: number;
  width: number;
  height: number;
  minWidth: number;
  minHeight: number;
  zIndex: number;
  minimized: boolean;
  snap: SnapMode;
  params?: Record<string, string>;
}

export interface DesktopNotification {
  id: string;
  title: string;
  detail: string;
  level: "info" | "warning" | "error";
  createdAt: string;
}

export interface PendingPermissionDialog {
  id: string;
  title: string;
  description: string;
  confirmLabel: string;
  danger?: boolean;
  onConfirm: () => void;
  onCancel?: () => void;
}

export interface DesktopBounds {
  width: number;
  height: number;
}

const LAYOUT_STORAGE_KEY = "mirage.desktop.layout.v1";

export function clampWindowToBounds(
  win: Pick<
    DesktopWindowInstance,
    "x" | "y" | "width" | "height" | "minWidth" | "minHeight"
  >,
  bounds: DesktopBounds
): Pick<DesktopWindowInstance, "x" | "y" | "width" | "height"> {
  const safeBoundsW = Math.max(480, bounds.width);
  const safeBoundsH = Math.max(360, bounds.height);
  const width = Math.max(win.minWidth, Math.min(win.width, safeBoundsW));
  const height = Math.max(win.minHeight, Math.min(win.height, safeBoundsH));
  const x = Math.max(0, Math.min(win.x, Math.max(0, safeBoundsW - width)));
  const y = Math.max(0, Math.min(win.y, Math.max(0, safeBoundsH - height)));
  return { x, y, width, height };
}

interface DesktopState {
  bounds: DesktopBounds;
  windows: DesktopWindowInstance[];
  activeWindowId: string | null;
  focusHistory: string[];
  nextZIndex: number;
  launcherOpen: boolean;
  commandPaletteOpen: boolean;
  appSwitcherOpen: boolean;
  notificationsOpen: boolean;
  notifications: DesktopNotification[];
  permissionDialog: PendingPermissionDialog | null;

  setBounds: (bounds: DesktopBounds) => void;
  openApp: (
    appId: DesktopAppId,
    params?: Record<string, string>,
    forceNew?: boolean
  ) => string;
  closeWindow: (windowId: string) => void;
  focusWindow: (windowId: string) => void;
  minimizeWindow: (windowId: string) => void;
  toggleMaximizeWindow: (windowId: string) => void;
  snapWindow: (windowId: string, snap: SnapMode) => void;
  moveWindow: (windowId: string, x: number, y: number) => void;
  resizeWindow: (
    windowId: string,
    width: number,
    height: number,
    x?: number,
    y?: number
  ) => void;
  setWindowParams: (windowId: string, params: Record<string, string>) => void;
  cycleWindows: (reverse?: boolean) => void;
  toggleLauncher: (open?: boolean) => void;
  toggleCommandPalette: (open?: boolean) => void;
  toggleAppSwitcher: (open?: boolean) => void;
  toggleNotifications: (open?: boolean) => void;
  pushNotification: (
    item: Omit<DesktopNotification, "id" | "createdAt">
  ) => void;
  clearNotifications: () => void;
  requestPermission: (dialog: PendingPermissionDialog) => void;
  resolvePermission: (confirmed: boolean) => void;
  saveLayout: () => void;
  restoreLayout: () => void;
  resetLayout: () => void;
}

function persistWindowLayout(windows: DesktopWindowInstance[]): void {
  if (typeof window === "undefined") return;
  try {
    const compact = windows.map((w) => ({
      appId: w.appId,
      x: w.x,
      y: w.y,
      width: w.width,
      height: w.height,
      minimized: w.minimized,
      snap: w.snap,
    }));
    window.localStorage.setItem(LAYOUT_STORAGE_KEY, JSON.stringify(compact));
  } catch {
    // Ignore storage errors in restricted environments
  }
}

export const useDesktopStore = create<DesktopState>((set, get) => ({
  bounds: { width: 1360, height: 760 },
  windows: [],
  activeWindowId: null,
  focusHistory: [],
  nextZIndex: 10,
  launcherOpen: false,
  commandPaletteOpen: false,
  appSwitcherOpen: false,
  notificationsOpen: false,
  notifications: [],
  permissionDialog: null,

  setBounds: (bounds) =>
    set((state) => ({
      bounds,
      windows: state.windows.map((w) => ({
        ...w,
        ...clampWindowToBounds(w, bounds),
      })),
    })),

  openApp: (appId, params, forceNew = false) => {
    const def = DESKTOP_APP_REGISTRY[appId];
    const state = get();
    const existing = state.windows.find((w) => w.appId === appId);

    if (existing && (!def.multiInstance || !forceNew)) {
      const nextZ = state.nextZIndex + 1;
      const updated = state.windows.map((w) =>
        w.windowId === existing.windowId
          ? {
              ...w,
              minimized: false,
              zIndex: nextZ,
              params: params ? { ...w.params, ...params } : w.params,
            }
          : w
      );
      persistWindowLayout(updated);
      set({
        windows: updated,
        activeWindowId: existing.windowId,
        focusHistory: [
          existing.windowId,
          ...state.focusHistory.filter((id) => id !== existing.windowId),
        ],
        nextZIndex: nextZ,
        launcherOpen: false,
        commandPaletteOpen: false,
      });
      return existing.windowId;
    }

    const offset = (state.windows.length % 5) * 28;
    const clamped = clampWindowToBounds(
      {
        x: 48 + offset,
        y: 36 + offset,
        width: def.defaultWidth,
        height: def.defaultHeight,
        minWidth: def.minWidth,
        minHeight: def.minHeight,
      },
      state.bounds
    );
    const windowId = `${appId}-${state.nextZIndex + 1}`;
    const nextZ = state.nextZIndex + 1;

    const created: DesktopWindowInstance = {
      windowId,
      appId,
      title: def.title,
      ...clamped,
      minWidth: def.minWidth,
      minHeight: def.minHeight,
      zIndex: nextZ,
      minimized: false,
      snap: "none",
      params,
    };

    const updated = [...state.windows, created];
    persistWindowLayout(updated);
    set({
      windows: updated,
      activeWindowId: windowId,
      focusHistory: [windowId, ...state.focusHistory],
      nextZIndex: nextZ,
      launcherOpen: false,
      commandPaletteOpen: false,
    });
    return windowId;
  },

  closeWindow: (windowId) =>
    set((state) => {
      const remaining = state.windows.filter((w) => w.windowId !== windowId);
      const nextHistory = state.focusHistory.filter((id) => id !== windowId);
      const nextActive =
        state.activeWindowId === windowId
          ? nextHistory.find((id) =>
              remaining.some((w) => w.windowId === id && !w.minimized)
            ) ??
            remaining.find((w) => !w.minimized)?.windowId ??
            null
          : state.activeWindowId;
      persistWindowLayout(remaining);
      return {
        windows: remaining,
        focusHistory: nextHistory,
        activeWindowId: nextActive,
      };
    }),

  focusWindow: (windowId) =>
    set((state) => {
      const target = state.windows.find((w) => w.windowId === windowId);
      if (!target) return state;
      const nextZ = state.nextZIndex + 1;
      const updated = state.windows.map((w) =>
        w.windowId === windowId ? { ...w, minimized: false, zIndex: nextZ } : w
      );
      return {
        windows: updated,
        activeWindowId: windowId,
        focusHistory: [
          windowId,
          ...state.focusHistory.filter((id) => id !== windowId),
        ],
        nextZIndex: nextZ,
      };
    }),

  minimizeWindow: (windowId) =>
    set((state) => {
      const updated = state.windows.map((w) =>
        w.windowId === windowId ? { ...w, minimized: true } : w
      );
      const nextActive =
        state.activeWindowId === windowId
          ? state.focusHistory.find(
              (id) =>
                id !== windowId &&
                updated.some((w) => w.windowId === id && !w.minimized)
            ) ?? null
          : state.activeWindowId;
      persistWindowLayout(updated);
      return {
        windows: updated,
        activeWindowId: nextActive,
      };
    }),

  toggleMaximizeWindow: (windowId) =>
    set((state) => {
      const nextZ = state.nextZIndex + 1;
      const updated = state.windows.map((w) => {
        if (w.windowId !== windowId) return w;
        const nextSnap: SnapMode =
          w.snap === "maximized" ? "none" : "maximized";
        return { ...w, snap: nextSnap, minimized: false, zIndex: nextZ };
      });
      persistWindowLayout(updated);
      return {
        windows: updated,
        activeWindowId: windowId,
        nextZIndex: nextZ,
      };
    }),

  snapWindow: (windowId, snap) =>
    set((state) => {
      const nextZ = state.nextZIndex + 1;
      const updated = state.windows.map((w) =>
        w.windowId === windowId
          ? { ...w, snap, minimized: false, zIndex: nextZ }
          : w
      );
      persistWindowLayout(updated);
      return {
        windows: updated,
        activeWindowId: windowId,
        nextZIndex: nextZ,
      };
    }),

  moveWindow: (windowId, x, y) =>
    set((state) => {
      const updated = state.windows.map((w) => {
        if (w.windowId !== windowId) return w;
        const clamped = clampWindowToBounds(
          { ...w, x, y },
          state.bounds
        );
        return { ...w, ...clamped, snap: "none" as SnapMode };
      });
      return { windows: updated };
    }),

  resizeWindow: (windowId, width, height, x, y) =>
    set((state) => {
      const updated = state.windows.map((w) => {
        if (w.windowId !== windowId) return w;
        const clamped = clampWindowToBounds(
          {
            ...w,
            x: x ?? w.x,
            y: y ?? w.y,
            width,
            height,
          },
          state.bounds
        );
        return { ...w, ...clamped, snap: "none" as SnapMode };
      });
      return { windows: updated };
    }),

  setWindowParams: (windowId, params) =>
    set((state) => ({
      windows: state.windows.map((w) =>
        w.windowId === windowId ? { ...w, params: { ...w.params, ...params } } : w
      ),
    })),

  cycleWindows: (reverse = false) => {
    const state = get();
    if (state.windows.length === 0) return;
    const ordered = [...state.windows].sort((a, b) => b.zIndex - a.zIndex);
    const currentIdx = ordered.findIndex(
      (w) => w.windowId === state.activeWindowId
    );
    const delta = reverse ? -1 : 1;
    const nextIdx =
      currentIdx === -1
        ? 0
        : (currentIdx + delta + ordered.length) % ordered.length;
    get().focusWindow(ordered[nextIdx].windowId);
  },

  toggleLauncher: (open) =>
    set((s) => ({
      launcherOpen: open ?? !s.launcherOpen,
      commandPaletteOpen: false,
      notificationsOpen: false,
    })),

  toggleCommandPalette: (open) =>
    set((s) => ({
      commandPaletteOpen: open ?? !s.commandPaletteOpen,
      launcherOpen: false,
      notificationsOpen: false,
    })),

  toggleAppSwitcher: (open) =>
    set((s) => ({ appSwitcherOpen: open ?? !s.appSwitcherOpen })),

  toggleNotifications: (open) =>
    set((s) => ({
      notificationsOpen: open ?? !s.notificationsOpen,
      launcherOpen: false,
      commandPaletteOpen: false,
    })),

  pushNotification: (item) =>
    set((s) => ({
      notifications: [
        {
          ...item,
          id: `notif-${Date.now()}-${s.notifications.length}`,
          createdAt: new Date().toISOString(),
        },
        ...s.notifications.slice(0, 24),
      ],
    })),

  clearNotifications: () => set({ notifications: [] }),

  requestPermission: (dialog) => set({ permissionDialog: dialog }),

  resolvePermission: (confirmed) => {
    const current = get().permissionDialog;
    set({ permissionDialog: null });
    if (!current) return;
    if (confirmed) {
      current.onConfirm();
    } else {
      current.onCancel?.();
    }
  },

  saveLayout: () => persistWindowLayout(get().windows),

  restoreLayout: () => {
    if (typeof window === "undefined") return;
    try {
      const raw = window.localStorage.getItem(LAYOUT_STORAGE_KEY);
      if (!raw) return;
      const parsed = JSON.parse(raw) as Array<{
        appId: DesktopAppId;
        x: number;
        y: number;
        width: number;
        height: number;
        minimized: boolean;
        snap: SnapMode;
      }>;
      if (!Array.isArray(parsed)) return;
      const bounds = get().bounds;
      let z = 10;
      const restored: DesktopWindowInstance[] = [];
      for (const item of parsed) {
        const def = DESKTOP_APP_REGISTRY[item.appId];
        if (!def) continue;
        z += 1;
        const clamped = clampWindowToBounds(
          {
            x: item.x,
            y: item.y,
            width: item.width,
            height: item.height,
            minWidth: def.minWidth,
            minHeight: def.minHeight,
          },
          bounds
        );
        restored.push({
          windowId: `${item.appId}-${z}`,
          appId: item.appId,
          title: def.title,
          ...clamped,
          minWidth: def.minWidth,
          minHeight: def.minHeight,
          zIndex: z,
          minimized: Boolean(item.minimized),
          snap: item.snap ?? "none",
        });
      }
      const active =
        [...restored].reverse().find((w) => !w.minimized)?.windowId ?? null;
      set({
        windows: restored,
        activeWindowId: active,
        focusHistory: restored.map((w) => w.windowId).reverse(),
        nextZIndex: z,
      });
    } catch {
      // Ignore malformed stored layout
    }
  },

  resetLayout: () => {
    if (typeof window !== "undefined") {
      try {
        window.localStorage.removeItem(LAYOUT_STORAGE_KEY);
      } catch {
        // ignore
      }
    }
    set({
      windows: [],
      activeWindowId: null,
      focusHistory: [],
      nextZIndex: 10,
      launcherOpen: false,
      commandPaletteOpen: false,
      appSwitcherOpen: false,
      notificationsOpen: false,
    });
  },
}));
