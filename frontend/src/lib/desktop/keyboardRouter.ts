import type { DesktopAppId } from "@/lib/desktop/appRegistry";

export type FocusLayer =
  | "permission_modal"
  | "terminal"
  | "input_editor"
  | "focused_app"
  | "desktop";

export interface KeyboardShortcutAction {
  type:
    | "close_transient"
    | "toggle_launcher"
    | "toggle_command_palette"
    | "toggle_switcher"
    | "toggle_shortcut_help"
    | "focus_system_rail"
    | "open_app"
    | "cycle_windows"
    | "close_active_window"
    | "app_search"
    | "file_rename"
    | "file_trash"
    | "file_permanent_delete"
    | "passthrough";
  appId?: DesktopAppId;
  reverse?: boolean;
}

export function detectFocusLayer(opts: {
  hasModalOpen: boolean;
  activeAppId: DesktopAppId | null;
  targetTagName: string;
  isContentEditable: boolean;
  inXtermContainer: boolean;
}): FocusLayer {
  if (opts.hasModalOpen) return "permission_modal";
  if (opts.inXtermContainer || opts.activeAppId === "terminal") {
    // Allow Escape / Ctrl+Space / Ctrl+Shift+Esc / Alt+Tab / Alt+F4 to be evaluated explicitly
    return "terminal";
  }
  const tag = opts.targetTagName.toUpperCase();
  if (
    opts.isContentEditable ||
    tag === "INPUT" ||
    tag === "TEXTAREA" ||
    tag === "SELECT"
  ) {
    return "input_editor";
  }
  if (opts.activeAppId) return "focused_app";
  return "desktop";
}

/**
 * Priority keyboard router:
 * 1. modal/permission dialog
 * 2. active terminal (passes Ctrl+C/Ctrl+D/etc. to PTY)
 * 3. focused application / text input
 * 4. desktop shortcut
 * 5. browser/OS fallback
 */
export function resolveKeyboardShortcut(
  e: Pick<
    KeyboardEvent,
    "key" | "ctrlKey" | "altKey" | "shiftKey" | "metaKey"
  > & { code?: string },
  layer: FocusLayer,
  activeAppId: DesktopAppId | null
): KeyboardShortcutAction {
  const key = e.key.toLowerCase();

  if (e.key === "F11" || e.key === "F12") {
    return { type: "passthrough" };
  }

  // Layer 1: modal/permission dialog captures Escape only
  if (layer === "permission_modal") {
    if (e.key === "Escape") return { type: "close_transient" };
    return { type: "passthrough" };
  }

  // Layer 2: active terminal receives normal terminal keys (Ctrl+C, Ctrl+F, Delete, F2, etc.)
  // Only explicit desktop chord combinations outside normal terminal usage are intercepted
  if (layer === "terminal") {
    if (e.key === "F1") return { type: "toggle_shortcut_help" };
    if (e.key === "F8") return { type: "toggle_switcher" };
    if (e.key === "F9") return { type: "open_app", appId: "terminal" };
    if (e.key === "F10") return { type: "focus_system_rail" };
    if (e.ctrlKey && (e.code === "Space" || e.key === " ")) {
      return { type: "toggle_command_palette" };
    }
    if (e.ctrlKey && e.key === "Escape") {
      return { type: "toggle_launcher" };
    }
    if (e.ctrlKey && e.shiftKey && e.key === "Escape") {
      return { type: "open_app", appId: "system_monitor" };
    }
    if (e.altKey && e.key === "Tab") {
      return { type: "cycle_windows", reverse: e.shiftKey };
    }
    if (e.altKey && e.key === "F4") {
      return { type: "close_active_window" };
    }
    return { type: "passthrough" };
  }

  // Layer 3: text inputs/editors should not lose typing to single-key shortcuts like Delete/F2
  if (layer === "input_editor") {
    if (e.ctrlKey && e.key === "Escape") {
      return { type: "toggle_launcher" };
    }
    if (e.key === "Escape") return { type: "close_transient" };
    if (e.key === "F1") return { type: "toggle_shortcut_help" };
    if (e.ctrlKey && (e.key === " " || e.key === "Spacebar")) {
      return { type: "toggle_command_palette" };
    }
    return { type: "passthrough" };
  }

  // Layer 3b/4: focused app & desktop shortcuts
  if (e.ctrlKey && e.key === "Escape") {
    return { type: "toggle_launcher" };
  }
  if (e.key === "Escape") return { type: "close_transient" };
  if (e.key === "F1") return { type: "toggle_shortcut_help" };
  if (e.key === "F3") return { type: "app_search" };
  if (e.key === "F8") return { type: "toggle_switcher" };
  if (e.key === "F9") return { type: "open_app", appId: "terminal" };
  if (e.key === "F10") return { type: "focus_system_rail" };
  if (e.ctrlKey && (e.key === " " || e.key === "Spacebar")) {
    return { type: "toggle_command_palette" };
  }
  if (e.ctrlKey && e.altKey && key === "t") {
    return { type: "open_app", appId: "terminal" };
  }
  if (e.ctrlKey && e.shiftKey && key === "e") {
    return { type: "open_app", appId: "files" };
  }
  if (e.ctrlKey && e.shiftKey && e.key === "Escape") {
    return { type: "open_app", appId: "system_monitor" };
  }
  if (e.altKey && e.key === "Tab") {
    return { type: "cycle_windows", reverse: e.shiftKey };
  }
  if (e.ctrlKey && e.key === "Tab") {
    return { type: "cycle_windows", reverse: e.shiftKey };
  }
  if (e.altKey && e.key === "F4") {
    return { type: "close_active_window" };
  }
  if (e.ctrlKey && !e.altKey && key === "f") {
    return { type: "app_search" };
  }
  if (e.ctrlKey && e.shiftKey && (key === "?" || key === "/")) {
    return { type: "toggle_shortcut_help" };
  }
  if (activeAppId === "files") {
    if (e.key === "F2") return { type: "file_rename" };
    if (e.key === "Delete" && e.shiftKey) {
      return { type: "file_permanent_delete" };
    }
    if (e.key === "Delete") return { type: "file_trash" };
  }

  return { type: "passthrough" };
}
