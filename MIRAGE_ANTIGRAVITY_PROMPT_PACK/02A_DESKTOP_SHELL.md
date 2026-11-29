/goal

Continue from the completed Next.js workspace checkpoint. Read `MIRAGE_README.md`, `docs/MVP_BUILD_CONTRACT.md`, and `MIRAGE_BROWSER_DESKTOP_ARCHITECTURE_ADDENDUM.md`. Inspect the current frontend and preserve all working routes and behavior.

Build the MIRAGE browser desktop shell. This checkpoint implements the visual desktop, application registry, and window manager only. Do not implement real filesystem or terminal access yet.

## Required desktop

Implement:

- boot/loading screen based on real service readiness;
- full viewport desktop surface;
- top bar with active window title and system status;
- application launcher;
- dock/taskbar;
- desktop icons;
- window manager;
- app switcher;
- notification center;
- permission-dialog host;
- command palette.

Register these applications:

- Files — placeholder until prompt 02B;
- Terminal — placeholder until prompt 02C;
- Documents;
- Knowledge;
- Investigations;
- Assistant;
- System Monitor;
- Settings.

Placeholders must say what checkpoint enables them and must not look operational.

## Window behavior

Support:

- open/close;
- focus and deterministic z-index;
- drag within visible desktop bounds;
- resize with minimum sizes;
- minimize;
- maximize/restore;
- snap left/right;
- multiple windows only for apps declared multi-instance;
- persistent non-sensitive layout preferences;
- reset desktop layout.

Use one typed window-state store. Do not put canonical app/domain data into it.

## Application embedding

Existing Documents/Investigations routes and components should render inside app windows without duplicating their data layer. Preserve deep-link routes so reload and browser navigation remain valid.

Choose and document one consistent strategy:

- route-backed windows, or
- desktop route with URL-synchronized window state.

Do not use iframes for internal apps.

## Visual design

The desktop must feel purpose-built for MIRAGE, not like a Windows/macOS clone or generic neon “hacker OS.” Use the established restrained institutional design system. Avoid glassmorphism, excessive rounded cards, fake terminal decoration, gradients, and unreadable microtext.

## Accessibility

- semantic buttons and dialogs;
- visible focus;
- keyboard-reachable launcher/dock/windows;
- focus returns correctly after closing windows;
- reduced-motion behavior;
- window title announced when focus changes;
- no drag-only operation without keyboard alternative.

## Tests

Test window reducer/store behavior, bounds, z-index, minimize/maximize, snap, single-instance rules, layout restoration, and focus return.

## Browser verification

At 1440×900 and 1024×768:

- open every registered app;
- move/resize/snap/minimize/maximize;
- switch windows;
- reload and verify supported restoration;
- reset layout;
- verify existing Documents/Investigations behavior;
- inspect console errors.

## Definition of done

- [ ] Browser opens a coherent desktop shell.
- [ ] Window management works without breaking routes or app state.
- [ ] Existing MIRAGE apps run inside windows.
- [ ] Files/Terminal are honest placeholders.
- [ ] Keyboard and accessibility basics work.
- [ ] Tests and production build pass.

Create a **Desktop Shell Walkthrough artifact** with screenshots, state architecture, tests, limitations, and handoff for prompt 02B.
