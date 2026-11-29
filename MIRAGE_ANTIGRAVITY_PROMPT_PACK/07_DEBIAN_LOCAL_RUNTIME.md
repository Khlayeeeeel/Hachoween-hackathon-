/goal

Continue from the completed voice checkpoint. Read `MIRAGE_README.md`, `docs/MVP_BUILD_CONTRACT.md`, all prior walkthroughs, and the current runtime configuration.

Package the working application for standard Debian Stable as a local AI workstation. Do not build a custom ISO. Do not replace working services with containers unless the existing repository already uses them successfully.

## Target outcome

After installation and reboot, the local user can start or automatically open MIRAGE, and these services are managed independently:

- Next.js interface;
- restricted desktop bridge and PTY service;
- local application core/backend;
- local model runtime when configured;
- local voice service when configured.

The application must remain usable in degraded mode when optional model or voice services are unavailable.

## Next.js production packaging

Use the existing production setup. Prefer Next.js standalone output for a minimal local Node runtime if compatible with the project.

Verify that required `public` and static assets are included. Do not rely on development mode or remote CDN assets.

The production interface must bind to loopback by default unless LAN access is explicitly configured.

## Reproducible installation

Create a `deploy/debian/` directory containing:

- `README.md` with supported Debian release/architecture and prerequisites;
- an idempotent install script;
- an uninstall script that does not delete user data unless explicitly requested and confirmed;
- environment example;
- systemd unit templates;
- service user/directory ownership instructions;
- start/stop/status/log commands;
- upgrade procedure;
- backup/restore procedure;
- troubleshooting guide.

Do not hardcode developer home directories, secrets, or machine-specific GPU paths.

## Service design

Create units equivalent to:

```text
mirage-ui.service
mirage-desktop-bridge.service
mirage-core.service
mirage-model.service      # optional/configured
mirage-voice.service      # optional/configured
mirage-kiosk.service      # optional graphical-session launcher
```

Requirements:

- run as an unprivileged dedicated user;
- explicit working directories;
- environment file with restricted permissions;
- restart-on-failure with bounded retry behavior;
- startup dependencies and health ordering;
- graceful SIGTERM shutdown;
- filesystem protections appropriate to required write paths;
- localhost binding by default;
- logs through journald;
- no shell constructed from model/user input;
- resource policies configurable by hardware profile.

Use `MemoryHigh` as a preferred pressure control and `MemoryMax` as a last-resort boundary where appropriate. Do not invent aggressive defaults that make the app unusable. Document sample profiles instead:

- low-memory;
- balanced;
- GPU workstation.

## Local launcher

Provide one simple supported way to open the interface:

- desktop launcher, or
- optional browser kiosk/autostart entry.

Do not force kiosk mode during installation. Make it opt-in.

## Health and degraded behavior

The Next.js system-status page must reflect real service states:

- UI/core ready;
- document processor ready/unavailable;
- knowledge provider and mode;
- model ready/unavailable;
- voice mode;
- investigation engine mode (`demo` or `xgboost`).

Required degraded cases:

- model unavailable → deterministic extractive document/knowledge behavior remains;
- voice unavailable → text commands remain;
- desktop bridge unavailable → Files and Terminal show unavailable while Documents/Investigations remain accessible when possible;
- real XGBoost unavailable → transparent demo adapter remains only when demo mode is explicitly configured;
- optional service crash → UI explains it and offers safe retry guidance.

## Offline check

Verify that the frozen demo can run without internet after all dependencies/models are installed. Identify any remote fonts, scripts, images, analytics, or APIs and remove or locally package them.

Do not claim full air-gap readiness unless it was tested on Debian with networking disabled.

## Security checks

- services do not run as root;
- app binds to loopback by default;
- writable paths are narrow and documented;
- environment files contain no committed secrets;
- upload storage cannot escape its root;
- update/uninstall scripts preserve user data by default;
- model/voice optional services cannot execute arbitrary commands;
- document files are not served by unrestricted static paths.

## Verification

If running on Debian, perform a clean installation test, controlled reboot, service failure/restart test, offline test, and uninstall/reinstall test preserving data.

If the current environment is not Debian, validate scripts statically and with available tooling, but mark runtime behavior **not verified on Debian**. Provide an exact manual Debian checklist instead of claiming success.

Run frontend/backend tests and production build after packaging changes.

## Definition of done

- [ ] Reproducible Debian deployment files exist.
- [ ] Next.js runs from a production build, not dev mode.
- [ ] Services use unprivileged accounts and loopback defaults.
- [ ] Optional service failures degrade honestly.
- [ ] Demo mode remains visibly simulated.
- [ ] Install/uninstall behavior protects user data.
- [ ] Offline dependencies are identified.
- [ ] Actual Debian verification status is reported accurately.

Create a **Debian Runtime Walkthrough artifact** with install commands, unit overview, health screenshots, verified/unverified checks, failure tests, and handoff for prompt 08.
