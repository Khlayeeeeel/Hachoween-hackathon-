/goal

Continue from the completed Files/desktop-bridge checkpoint. Read all architecture and walkthrough artifacts. Build a real browser terminal backed by a PTY running inside an unprivileged sandbox.

## Terminal frontend

Use the maintained xterm.js package and appropriate fit/search addons. Implement a Terminal desktop app with:

- create/close sessions;
- multiple tabs only if stable;
- focus and keyboard input;
- responsive resize;
- copy/paste with browser permission behavior;
- search;
- exit code and disconnected state;
- reconnect guidance;
- visible sandbox notice.

## PTY backend

Extend the desktop bridge using `node-pty` or an equivalent maintained PTY implementation. Use WebSocket transport for input/output/resize/exit messages.

## Real isolation

Do not merely set the starting directory. Run the shell inside a rootless container or equivalent filesystem/process sandbox.

Mount only the MIRAGE workspace read-write at `/workspace`. Run a non-root shell without `sudo`, host package manager, host systemd, raw devices, or host administration.

Required basic commands:

```text
pwd cd ls mkdir touch cat head tail echo printf cp mv rm rmdir find grep wc sort clear date whoami
```

## Shared workspace

Files and Terminal must observe the same workspace. A terminal `mkdir Test` must appear in Files through real change events. A Files rename must be visible to the terminal.

## Limits

- maximum sessions per local user;
- idle timeout;
- process/resource limits;
- bounded output buffering;
- clean termination on window close/logout/service restart;
- no PTY exposed over LAN.

## Tests

Test session lifecycle, resize, exit codes, required commands, filesystem synchronization, blocked host paths, failed `sudo`, failed host `systemctl`, process/session limits, output bounds, and cleanup.

## Browser verification

In the production desktop:

1. open Terminal;
2. run `pwd` and verify `/workspace`;
3. run `mkdir DemoFolder`;
4. see it appear in Files;
5. use `cd`, `touch`, `cat`, `cp`, and `mv`;
6. rename through Files and verify in Terminal;
7. attempt prohibited host access and verify isolation;
8. close/reopen sessions;
9. inspect console, bridge logs, and orphan processes.

## Definition of done

- [ ] Terminal is a real PTY, not a command mock.
- [ ] Basic commands work.
- [ ] Terminal runs as non-root inside a real sandbox.
- [ ] Workspace changes synchronize with Files.
- [ ] Host and administrative access are blocked.
- [ ] Tests and production build pass.

Create a **Sandboxed Terminal Walkthrough artifact** with command evidence, isolation tests, screenshots, limitations, and handoff for prompt 02D.
