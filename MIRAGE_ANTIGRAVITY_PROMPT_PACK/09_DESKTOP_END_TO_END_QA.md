/goal

Perform the final browser-desktop acceptance pass after prompt 08. Read every architecture, contract, and walkthrough artifact. Do not add features. Repair integration defects and prove the complete desktop experience.

## Canonical desktop flow

1. Start Debian/local production services.
2. Open MIRAGE Desktop in the configured browser session.
3. Use launcher and dock.
4. Open Files and Terminal as windows.
5. Run `mkdir HackathonCase` in Terminal.
6. Confirm the folder appears in Files.
7. Import a synthetic document into that folder.
8. Open it in Document Intelligence.
9. Extract, summarize, index, and ask a cited question.
10. Enter Investigation mode.
11. Run the visibly simulated investigation adapter.
12. Inspect graph, timeline, finding, and evidence.
13. Use an allowlisted voice/text command to open an app or create a folder.
14. Move a test file to Trash and restore it.
15. Switch, minimize, maximize, snap, and close windows using mouse and supported keyboard shortcuts.
16. Reboot/restart the session and verify documented persistence.

## Mandatory safety checks

- Terminal is non-root.
- Terminal cannot see host paths outside its sandbox.
- `sudo`, host package management, host `systemctl`, mount, and device access fail.
- File manager cannot escape workspace root through traversal or symlinks.
- Permanent deletion requires confirmation.
- Voice cannot execute shell commands.
- Desktop bridge binds to loopback.
- XGBoost result remains visibly simulated.

## Keyboard matrix

Test every documented shortcut in normal browser, fullscreen, and kiosk where available. Record supported, intercepted by browser, intercepted by OS, permission denied, and not tested.

## Resilience

Test desktop bridge restart, terminal disconnect, backend restart, optional model/voice failure, page reload, window-state recovery, and Files directory-watch recovery.

## Browser and viewport checks

- Target desktop resolution.
- 1440×900.
- 1024×768 degraded workspace.

The 390×844 view may provide app summaries rather than the full desktop. It must not shrink windows into unusable forms.

## Definition of done

- [ ] Desktop shell, Files and Terminal work together.
- [ ] Basic Linux commands work in the sandbox.
- [ ] Keyboard behavior matches the documented support matrix.
- [ ] Document and Investigation apps function inside desktop windows.
- [ ] Voice/text desktop actions use typed APIs.
- [ ] Host access is blocked.
- [ ] Failure/restart states recover honestly.
- [ ] Automated and browser checks pass without application console errors.
- [ ] Final screenshots/video show the complete desktop workflow.

Create a final **MIRAGE Desktop Verification artifact** containing architecture diagram, real versus simulated feature matrix, command evidence, security tests, shortcut matrix, browser screenshots, Debian/kiosk verification status, known limitations, and exact demo procedure.
