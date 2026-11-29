# MIRAGE Frontend-Only Fullscreen Browser Desktop — Final Report

## 1. Summary of Final Behavior

The MIRAGE frontend (`frontend/`) now operates in two clean, deterministic presentation modes without any backend, bridge, PTY, or OS dependencies:

- **Normal Mode (default)**: Preserves all existing routes (`/`, `/workspace`, `/workspace/documents`, `/workspace/documents/[documentId]`, `/workspace/investigations`, `/workspace/investigations/[investigationId]`, `/workspace/knowledge`, `/workspace/assistant`, `/workspace/settings/system`), document scrolling, design tokens, and responsive mobile/desktop layout. No desktop shell is forced while windowed.
- **OS Mode (fullscreen)**: Activates automatically when browser fullscreen is entered via the in-page **Enter fullscreen** button (`document.documentElement.requestFullscreen()`) or via the debounced F11 window/screen-size fallback (on viewports `>= 960×540`). The interface fills `100vw × 100dvh` with page scrolling disabled, presenting `DesktopShell` (`DesktopSurface`, `DesktopIcons`, `WindowLayer`, `Taskbar`, `StartMenu`, `WindowSwitcher`, `ContextMenuLayer`, `NotificationLayer`, and `ShortcutHelpOverlay`). Exiting fullscreen returns cleanly to Normal mode while restoring body/root overflow styles and previous scroll position.

---

## 2. Architecture of Fullscreen Detection & Window Management

### Fullscreen Detection (`fullscreenMode.ts` & `useFullscreenMode.ts`)
- **States**: `normal`, `api-fullscreen`, `browser-fullscreen-likely`, `fullscreen-unsupported`, `fullscreen-denied`.
- **Signals**: `document.fullscreenElement`, `fullscreenchange`, `fullscreenerror`, `window.resize`, and `window.visualViewport.resize`.
- **F11 Fallback**: `isLikelyBrowserFullscreen()` compares `innerWidth`/`innerHeight` (and `visualViewport` when present) plus `outerWidth`/`outerHeight` against `screen.width`/`screen.height` using documented tolerances (`F11_WIDTH_TOLERANCE_PX = 12`, `F11_HEIGHT_TOLERANCE_PX = 24`, `F11_CHROME_GAP_TOLERANCE_PX = 12`) and a `180ms` debounce (`F11_DEBOUNCE_MS`) to prevent flicker during browser chrome animations and false positives on normal maximized windows or emulated DevTools viewports.
- **Safety & Restoration**: Captures `window.scrollX`/`window.scrollY` and prior `html`/`body` `overflow` before entering OS mode and restores them on exit or unmount. All event listeners and timers are cleaned up safely under React StrictMode. `exitFullscreen()` only calls `document.exitFullscreen()` when the document owns `document.fullscreenElement`; when `browser-fullscreen-likely` is active, the UI instructs the user to press `F11` instead of faking programmatic exit.
- **Minimum Viewport Guard**: OS mode requires `>= 960×540`; smaller viewports remain in responsive Normal mode with an explanatory notice.

### Window Manager (`windowStore.ts` & `DesktopWindow.tsx`)
- **State Model**: Each window stores `{ windowId, appId, title, x, y, width, height, minWidth, minHeight, state: "normal" | "minimized" | "maximized", snap: "none" | "left" | "right", restoreBounds, zIndex, focused, params }`.
- **Operations**: Open, focus, bring to front, drag, resize, minimize, maximize, restore (to `restoreBounds`), snap left/right, close (returning focus to the next visible window in focus history), cycle windows, arrange windows, and reset layout.
- **Pointer & Performance**: Uses Pointer Events with `setPointerCapture()`, `requestAnimationFrame` DOM style batching during active drag/resize (avoiding React rerenders on pointer move), work-area clamping excluding the taskbar, and pointer-event isolation on the window body during drag/resize.
- **Z-Index Layers**: Windows operate in `[10, 400)` with automatic normalization (`Z_LAYERS.WINDOW_NORMALIZE_THRESHOLD = 400`), strictly below Taskbar/Panels (`1000`), Switcher (`1100`), ContextMenu (`1200`), and Modals (`1300`).
- **Persistence**: `mirage.desktop.prefs.v2` persists only validated presentation preferences (`version: 2`, `wallpaper`, `pinnedApps`, and valid registered `windows`), safely discarding malformed or outdated schemas.

---

## 3. Files Created, Modified, and Safely Removed

### Created (Frontend)
- `frontend/src/lib/desktop/fullscreenMode.ts`
- `frontend/src/hooks/useFullscreenMode.ts`
- `frontend/src/hooks/useFullscreenMode.test.tsx`
- `frontend/src/components/MirageModeHost.tsx`
- `frontend/src/components/FullscreenControl.tsx`
- `frontend/src/components/desktop/appIcon.tsx`
- `frontend/src/components/desktop/DesktopSurface.tsx`
- `frontend/src/components/desktop/DesktopIcons.tsx`
- `frontend/src/components/desktop/WindowLayer.tsx`
- `frontend/src/components/desktop/Taskbar.tsx`
- `frontend/src/components/desktop/StartMenu.tsx`
- `frontend/src/components/desktop/WindowSwitcher.tsx`
- `frontend/src/components/desktop/ContextMenuLayer.tsx`
- `frontend/src/components/desktop/NotificationLayer.tsx`
- `frontend/src/components/desktop/ShortcutHelpOverlay.tsx`
- `frontend/src/components/desktop/DesktopUI.test.tsx`
- `frontend/src/lib/data/localDocuments.ts`
- `frontend/src/app/workspace/settings/page.tsx`
- `frontend/src/app/icon.svg`

### Modified (Frontend)
- `frontend/src/app/layout.tsx`, `frontend/src/app/globals.css`, `frontend/src/app/page.tsx`, `frontend/src/app/desktop/page.tsx`, `frontend/src/app/workspace/layout.tsx`, `frontend/src/app/api/health/route.ts`
- `frontend/src/components/WorkspaceShell.tsx`
- `frontend/src/components/desktop/DesktopShell.tsx`, `DesktopWindow.tsx`, `DesktopAppContent.tsx`
- `frontend/src/components/views/WorkspaceHomeView.tsx`, `DocumentsView.tsx`, `DocumentDetailView.tsx`, `InvestigationsView.tsx`, `InvestigationRoomView.tsx`, `KnowledgeView.tsx`, `AssistantView.tsx`, `SystemStatusView.tsx`, `DesktopSettingsView.tsx`
- `frontend/src/lib/desktop/appRegistry.ts`, `windowStore.ts`, `keyboardRouter.ts`
- `frontend/src/lib/desktop/windowStore.test.ts`, `keyboardRouter.test.ts`
- `frontend/src/types/contracts.ts`, `frontend/vitest.config.ts`

### Safely Removed (Frontend-Owned Abandoned Bridge/PTY/Kiosk Files)
All four files below were committed in `e80d40a` on `feat/frontend` specifically for the abandoned `desktop-bridge` (`127.0.0.1:3030`) / PTY / kiosk plan and had zero production use in the frontend-only architecture:
- `frontend/src/app/api/bridge/[...path]/route.ts` — proxy to abandoned `127.0.0.1:3030` bridge.
- `frontend/src/components/views/FilesView.tsx` — filesystem view bound to `/api/bridge/fs/*` and `ws://127.0.0.1:3030/ws/events`.
- `frontend/src/components/views/TerminalView.tsx` — xterm PTY shell bound to `ws://127.0.0.1:3030/ws/pty`.
- `frontend/src/lib/desktop/capabilities.ts` — `navigator.keyboard.lock` / `?kiosk=1` capability helper replaced by `fullscreenMode.ts`.

### Untracked Non-Frontend Artifacts Left Untouched
Untracked directories in the repository root (`backend/`, `data/`, `deploy/`, `desktop-bridge/`, `scripts/`, `MIRAGE_ANTIGRAVITY_PROMPT_PACK/`, `.env.example`, `.gitignore`) created prior to commit `e80d40a` were left untouched to preserve strict frontend-only scope and avoid destructive deletion of untracked directories. Specifically, `desktop-bridge/` and `deploy/debian/kiosk/` / `deploy/debian/units/mirage-desktop-bridge.service` / `mirage-kiosk.service` belong to the abandoned bridge/kiosk plan and are unreferenced by the frontend.

---

## 4. Normal-Mode vs. OS-Mode Behavior

| Aspect | Normal Mode | OS Mode |
|---|---|---|
| Trigger | Windowed / non-fullscreen (or viewport `< 960×540`) | API fullscreen (`requestFullscreen()`) or F11 fallback (`>= 960×540`) |
| Layout | Document flow, `min-h-screen`, standard vertical scroll | `100vw × 100dvh`, `overflow: hidden`, zero page scroll |
| Navigation | Header, mode switcher, workspace navbar, breadcrumbs | Desktop icons, Taskbar, Start Menu (`Ctrl+Space`), Window Switcher |
| Context Menu | Native browser context menu everywhere | Custom menu on desktop surface, window title bars, and taskbar items; native inside app bodies & inputs |
| Text Selection | Normal browser selection | `.mirage-chrome-noselect` on desktop chrome only; `select-text` preserved inside all app content & inputs |
| Shortcuts | Browser defaults untouched | Focus-aware OS-mode shortcut router active |

---

## 5. Implemented Applications & Intentionally Omitted Capabilities

### Registered OS Desktop Applications
1. **Overview (`workspace`)** — Mode overview, quick launch to Documents & Investigations, and local runtime summary.
2. **Documents (`documents`)** — Read-only synthetic Tunisian case documents (`doc-bank-001`, `doc-emp-002`, `doc-policy-003`) with search, sort, page navigation, extracted fields, and line-anchor highlighting (`no investigation scoring`).
3. **Investigations (`investigations`)** — Synthetic case browser and Investigation Room (`inv-hero-001`) with ReactFlow + Dagre Financial Identity Graph, Chronological Timeline, Findings filter, Evidence Inspector, local browser Human Review persistence, and `Simulated investigation result — XGBoost service is not connected.` notice.
4. **System Status (`system`)** — Live browser fullscreen, work-area, reduced-motion, and `localStorage` diagnostics with truthful `unavailable` status for backend runtimes.
5. **Preferences (`preferences`)** — Surface theme (`grid`, `slate`, `obsidian`), taskbar pin toggles, window arrangement/layout reset, fullscreen control, and `F1` shortcut help trigger.

### Intentionally Omitted from OS Launcher
- **Files** & **Terminal**: Omitted (no fake terminal or fake filesystem).
- **Voice / Assistant** & **SQLite FTS5 Knowledge**: Omitted from OS launcher because speech transcription (`whisper.cpp`) and FTS5 retrieval require backend services; Normal-mode routes (`/workspace/assistant`, `/workspace/knowledge`) remain accessible with honest offline notices and zero failing requests.

---

## 6. Keyboard Shortcut Table (OS Mode Only)

| Shortcut | Action | Focus & Browser Notes |
|---|---|---|
| `Ctrl+Space` | Open / close app launcher | Ignored inside inputs/textareas/editable elements |
| `Alt+Tab` | Switch MIRAGE windows | Best-effort; host OS/browser often reserves `Alt+Tab` |
| `Alt+Shift+Tab` | Reverse window switching | Best-effort; host OS/browser often reserves `Alt+Shift+Tab` |
| `Ctrl+Shift+M` | Minimize focused window | Ignored inside inputs/textareas/editable elements |
| `Ctrl+Shift+X` | Close focused MIRAGE window | Ignored inside inputs/textareas/editable elements |
| `Ctrl+Shift+ArrowLeft` | Snap focused window left | Ignored inside inputs/textareas/editable elements |
| `Ctrl+Shift+ArrowRight` | Snap focused window right | Ignored inside inputs/textareas/editable elements |
| `Ctrl+Shift+ArrowUp` | Maximize / restore focused window | Ignored inside inputs/textareas/editable elements |
| `Escape` | Close menu, switcher, context menu, or overlay | Passes through to browser if no transient overlay is open |
| `F1` | Open / close keyboard shortcut help | Ignored inside inputs/textareas/editable elements |

---

## 7. Automated Test & Build Results (Final Run)

Executed inside `frontend/` after the final edit:
- `npm ci --silent`: Exited `0` (clean install from existing `package-lock.json`).
- `npm run lint` (`next lint`): Passed (`No ESLint warnings or errors`).
- `npx tsc --noEmit`: Passed (`0` TypeScript errors).
- `npm test -- --run` (Vitest): **7 test files passed, 24 tests passed** (`contracts.test.ts` 2, `truthfulness.test.ts` 2, `keyboardRouter.test.ts` 2, `windowStore.test.ts` 4, `workspace.test.ts` 3, `useFullscreenMode.test.tsx` 5, `DesktopUI.test.tsx` 6).
- `npm run build` (`next build`): Passed (`14` routes built cleanly).

---

## 8. Browser Verification & Screenshots

Verified against the production standalone server (`http://127.0.0.1:3000`):
1. **Antigravity Embedded Browser Agent (`1440×900` & `390×844` mobile)**: Verified Normal mode on `/`, `/workspace`, `/workspace/documents`, `/workspace/documents/doc-bank-001`, `/workspace/investigations/inv-hero-001`, `/workspace/settings/system`, responsive mobile layout at `390×844`, document page/field inspection, and ReactFlow graph + timeline + finding filtering (`0` console errors; embedded `<webview>` did not grant `requestFullscreen` or `F11`).
2. **Headed Chromium Playwright E2E (`verify_desktop.mjs`)**: Verified with **`0` console errors and `0` failed HTTP requests**:
   - Normal mode across all routes without forced desktop shell.
   - In-page **Enter fullscreen** (`document.fullscreenElement === document.documentElement`, `body.style.overflow === "hidden"`, zero page scrollbars).
   - All 5 registered apps, zero placeholder apps, document page/anchor navigation, investigation graph/timeline + simulation notice.
   - Window drag, resize, snap left, snap right, maximize, restore, minimize, restore from taskbar, close, and z-index ordering.
   - Desktop and window context menus clamped in viewport and dismissed with `Escape`.
   - `F1` help overlay, `Ctrl+Space` launcher search/launch, `Ctrl+Shift+M` focus-protection inside input vs outside input.
   - Text selection (`user-select: none` on titlebar vs `user-select: text` on app body).
   - `prefers-reduced-motion: reduce` emulation.
   - **Exit fullscreen**, repeated enter/exit fullscreen cycles, and reload with persisted `localStorage` preferences.
   - Responsive OS-mode viewport checks at `1920×1080`, `1440×900`, `1366×768`, and `1024×768` (taskbar flush at viewport bottom, zero overflow/scroll).

Captured screenshots (stored in conversation artifact folder `screenshots/`):
- `normal_landing_1440x900.png`
- `normal_workspace_1440x900.png`
- `os_mode_1440x900.png`
- `os_mode_multiwindow_1440x900.png`
- `os_mode_1920x1080.png`
- `os_mode_1366x768.png`
- `os_mode_1024x768.png`

---

## 9. F11 / Manual-Test Status

- **Automated**: Debounced F11 window/screen-size heuristic (`isLikelyBrowserFullscreen` + `useFullscreenMode`) is verified via unit tests (`useFullscreenMode.test.tsx`), including chrome-gap checks, debounce stability, and non-programmatic exit enforcement.
- **Manual Verification Still Required**: Physical `F11` keypress detection in a standalone desktop browser (Chrome / Edge / Firefox) could not be triggered programmatically in headless/embedded browser automation and remains to be confirmed manually by pressing `F11` on a desktop browser window.

---

## 10. Known Browser Limitations

- Web pages cannot programmatically exit browser-initiated `F11` fullscreen; when `browser-fullscreen-likely` is active, the taskbar honestly prompts the user to press `F11` to exit.
- Embedded webviews (such as Electron `<webview>`) may ignore or deny `requestFullscreen()`; MIRAGE detects whether `document.fullscreenElement` was actually granted and stays cleanly in Normal mode with `fullscreen-denied` status if not.
- Host operating systems and browsers reserve certain shortcuts (`Alt+Tab`, `Esc` hold to exit fullscreen, `Ctrl+W`, `F11`), which cannot be overridden by standard web apps.

---

## 11. Confirmation of Team & Backend File Protection

- Confirmed via `git diff --name-only` and `git status --short`: zero backend, FastAPI, Python, XGBoost, dataset, or deployment files were modified or deleted. All changes outside `docs/FRONTEND_FULLSCREEN_DESKTOP_REPORT.md` are strictly inside `frontend/`.
