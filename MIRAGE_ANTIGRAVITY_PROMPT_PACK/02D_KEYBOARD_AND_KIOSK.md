/goal

Continue from the completed desktop, Files, and Terminal checkpoints. Read the browser-desktop architecture addendum and prior walkthroughs.

Implement desktop keyboard routing, fullscreen capability detection, and Debian Chromium kiosk/autostart preparation. Do not falsely claim that a browser can capture every OS-reserved key.

## Keyboard router

Route keyboard input by priority:

1. modal/permission dialog;
2. active terminal;
3. focused application;
4. desktop shortcut;
5. browser/OS fallback.

Global shortcuts must not trigger while typing in inputs, editors, or the terminal unless explicitly intended.

Implement and document:

```text
Ctrl+Space       launcher
Ctrl+Alt+T       Terminal
Ctrl+Alt+F       Files
Alt+Tab          desktop switcher when captured
Alt+Shift+Tab    reverse switcher
Alt+F4           close MIRAGE window when captured
Ctrl+Shift+Esc   System Monitor
F2               rename selected file
Delete           Trash selected file
Shift+Delete     permanent delete confirmation
Ctrl+F           focused-app search
Escape           close transient UI
```

Add Meta/Super window shortcuts only when the controlled kiosk environment actually delivers them.

## Capability states

Detect and display:

- normal browser;
- fullscreen;
- keyboard-lock supported/unsupported;
- keyboard-lock granted/denied;
- kiosk configuration expected.

Use Fullscreen and Keyboard Lock only as progressive enhancements. Provide an explicit user action and escape/recovery path.

## Debian kiosk preparation

Add opt-in deployment files to start Chromium at the local MIRAGE URL after the graphical session starts. Do not force kiosk mode during general installation.

Document:

- enable/disable kiosk;
- administrator recovery;
- browser permissions;
- behavior if services are not ready;
- screen/keyboard capability test.

## Tests

Test focus routing, terminal typing, input typing, shortcut conflicts, window switching, rename/delete confirmation, capability detection, fullscreen enter/exit, and unsupported API behavior.

## Browser/manual verification

Verify supported shortcuts in the target Chromium environment. Record every reserved shortcut that remains controlled by the browser/OS. Do not claim success for untestable keys.

## Definition of done

- [ ] Keyboard behavior is predictable by focus.
- [ ] Essential desktop shortcuts work in the tested environment.
- [ ] Terminal receives normal key combinations correctly.
- [ ] Fullscreen/keyboard-lock states are truthful.
- [ ] Kiosk is opt-in and recoverable.
- [ ] Tests and production build pass.

Create a **Keyboard and Kiosk Walkthrough artifact** with support matrix, tested shortcuts, limitations, and handoff for prompt 03.
