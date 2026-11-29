# MIRAGE OS-Only Browser Desktop Architecture

## 1. Architectural Overview

MIRAGE is a **frontend-only, OS-only browser desktop** built with Next.js App Router, React 19, TypeScript, Tailwind CSS, Zustand, and ReactFlow + Dagre.

There is no conventional website shell, marketing landing page, or dual-mode toggle. Every route loads the persistent desktop environment immediately (`width: 100vw; height: 100dvh; overflow: hidden`), and fullscreen expands the existing desktop workspace seamlessly without changing product identity or resetting state.

```text
RootLayout (app/layout.tsx)
└── FullscreenStateProvider (useFullscreenState)
    └── DesktopShell (src/components/desktop/DesktopShell.tsx)
        ├── BootScreen (client hydration & local layout check; zero artificial delay)
        ├── DesktopSurface (wallpaper theme, desktop context menu trigger, work-area ref)
        │   ├── DesktopIcons (grid of registered frontend apps; hidden when compact mobile window active)
        │   └── WindowLayer (DesktopWindow instances clamped to work area, or single active window < 900px)
        ├── Taskbar (Start button, pinned/running apps, switcher, F1, notifications, FullscreenControl, local clock)
        ├── StartMenu (searchable app launcher with arrow-key navigation & focus management)
        ├── WindowSwitcher (keyboard/taskbar window list overlay)
        ├── ContextMenuLayer (viewport-clamped desktop & window context menus)
        ├── NotificationLayer (local notification popover)
        └── ShortcutHelpOverlay (F1 keyboard shortcut reference)
```

---

## 2. Route & Deep-Link Architecture

Deep-link routes resolve directly inside `DesktopShell` (`src/lib/desktop/appRegistry.ts` -> `resolveDeepLinkFromLocation`) and stay synchronized with `window.history.replaceState` (`buildRouteForApp`) so direct navigation, browser back/forward, and page reload (`F5`) always open the matching window and resource.

| Route | Target App ID | Window / Resource Context |
|---|---|---|
| `/` | `command_center` | Desktop home with Command Center open |
| `/documents` | `documents` | Documents list (local synthetic fixtures) |
| `/documents/[documentId]` | `documents` | `DocumentDetailView` for `[documentId]` (`?page=&anchor=`) |
| `/investigations` | `investigations` | Investigations case list |
| `/investigations/[investigationId]` | `investigations` | `InvestigationRoomView` for `[investigationId]` (`inv-hero-001`) |
| `/system` | `system` | Local capability & fullscreen diagnostics |
| `/preferences` | `preferences` | Desktop surface, taskbar pins, layout & shortcuts |
| `/desktop`, `/workspace/*` | Redirects | Server-side `redirect()` to equivalent OS deep-link route |

---

## 3. Fullscreen State Machine (`useFullscreenState`)

Implemented in `src/lib/desktop/fullscreenMode.ts` and `src/hooks/useFullscreenState.ts`:

- **Tracked States**:
  - `windowed`: Standard browser viewport (`document.fullscreenElement === null` and not F11-sized).
  - `api-fullscreen`: `document.fullscreenElement` is owned by `document.documentElement`.
  - `browser-fullscreen-likely`: Debounced (`180ms`) heuristic detects collapsed browser chrome matching `screen.width × screen.height` within documented tolerances (`F11_WIDTH_TOLERANCE_PX = 12`, `F11_HEIGHT_TOLERANCE_PX = 24`, `F11_CHROME_GAP_TOLERANCE_PX = 12`).
  - `unsupported`: `document.fullscreenEnabled === false` or `requestFullscreen` unavailable.
  - `denied`: User/browser rejected `requestFullscreen()` or dispatched `fullscreenerror`.
- **Control Rules** (`FullscreenControl.tsx`):
  - Enters API fullscreen strictly from a user click gesture (`document.documentElement.requestFullscreen()`), verifying `document.fullscreenElement` before reporting `api-fullscreen`.
  - Calls `document.exitFullscreen()` only when `canProgrammaticallyExit` is true (`api-fullscreen`).
  - Never claims JavaScript can exit browser-initiated `F11` fullscreen; displays `"F11 Fullscreen (Press F11 to exit)"`.

---

## 4. Window Manager & Z-Index Hierarchy

Implemented in `src/lib/desktop/windowStore.ts` (`useDesktopStore`) and `src/components/desktop/DesktopWindow.tsx`:

- **Window Instance Schema**:
  - `windowId`, `appId`, `title`
  - `x`, `y`, `width`, `height`, `minWidth`, `minHeight`
  - `state`: `"normal" | "minimized" | "maximized"`
  - `snap`: `"none" | "left" | "right"`
  - `restoreBounds`: `{ x, y, width, height }`
  - `zIndex`, `focused`, `params`
- **Pointer & Render Optimization**:
  - Drag and resize use Pointer Events with `setPointerCapture()`, `requestAnimationFrame` direct DOM updates (preventing React rerenders on pointer movement), pointer-event isolation on window content during interaction, and work-area clamping on commit.
- **Layer Hierarchy (`Z_LAYERS`)**:
  - `10..399`: Windows (automatically normalized when `nextZIndex >= 400`)
  - `1000`: `Taskbar`, `StartMenu`, `NotificationLayer`
  - `1100`: `WindowSwitcher`
  - `1200`: `ContextMenuLayer`
  - `1300`: `ShortcutHelpOverlay` (Modal)
- **Validated Local Persistence** (`mirage.desktop.prefs.v2`):
  - Stores only schema-versioned (`version: 2`) non-sensitive layout state (`wallpaper`, `pinnedApps`, `windows` bounds/params). Rejects corrupted JSON, old versions, or unregistered `appId`s safely (migrating legacy `"workspace"` -> `"command_center"`).

---

## 5. Responsive Layout Modes

- **Desktop Multi-Window (`viewport.width >= 900px`)**: Tested at `1920×1080`, `1440×900`, `1366×768`, and `1024×768`. Floating windows support drag, resize, left/right snap, maximize, restore, and minimize.
- **Compact Single-Window OS Mode (`viewport.width < 900px`)**: Preserves the OS desktop shell (`100vw × 100dvh`, `Taskbar`, `StartMenu`, `DesktopIcons`) while rendering only the single active non-minimized window full-bleed inside the usable work area (`data-compact="true"`), avoiding squeezed overlapping windows.

---

## 6. Focus-Aware Keyboard Router & Selection Boundaries

Implemented in `src/lib/desktop/keyboardRouter.ts`:
- **Focus Layers**: `input_editor` (`INPUT`, `TEXTAREA`, `SELECT`, `contentEditable`), `overlay_modal`, `focused_app`, `desktop`.
- **Protection Rule**: While typing inside `input_editor`, all global shortcuts pass through untouched except `Escape` (which closes active transient overlays).
- **Text Selection**: `.mirage-chrome-noselect` (`user-select: none`) applies strictly to desktop chrome (surface, icons, taskbar, title bars, resize handles, start menu, context menus); `.select-text` remains enabled inside all application content, documents, tables, and form controls.
