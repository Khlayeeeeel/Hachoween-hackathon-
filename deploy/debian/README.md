# MIRAGE Debian Stable Deployment Guide

## Supported Platform
- **OS:** Debian 12 (Bookworm) or Debian 13 (Trixie), `amd64` / `arm64`
- **Prerequisites:** `nodejs (>=20.11)`, `npm`, `python3 (>=3.12)`, `python3-venv`, `bubblewrap` (for rootless Terminal `/workspace` isolation), `build-essential` (for optional `node-pty`), `curl`
- **Optional:** `tesseract-ocr`, `whisper.cpp` (for `local_whisper`), `ollama` / `llama.cpp` (for `local_model`)

## Dedicated User & Directory Ownership
- System service account: `mirage` (unprivileged, no `sudo`, home `/var/lib/mirage`)
- Application root: `/opt/mirage` (read-only to service user where possible)
- Writable data paths:
  - `/var/lib/mirage/runtime` (SQLite DB + UUID-keyed document uploads)
  - `/home/mirage/Workspace` (confined Files & Terminal workspace root)
- Environment config: `/etc/mirage/mirage.env` (`chmod 640`, `root:mirage`)

## Install / Uninstall
```bash
sudo ./deploy/debian/install.sh
```
Uninstall preserves user data (`/var/lib/mirage` and `/home/mirage/Workspace`) by default:
```bash
sudo ./deploy/debian/uninstall.sh
# Only purge user data when explicitly confirmed:
sudo ./deploy/debian/uninstall.sh --purge-data --confirm
```

## Service Control & Logs
```bash
sudo systemctl status mirage-core mirage-desktop-bridge mirage-ui
sudo systemctl restart mirage-ui
journalctl -u mirage-core -u mirage-desktop-bridge -u mirage-ui -f
```

## Hardware Resource Profiles (systemd MemoryHigh / MemoryMax)
Edit unit overrides (`systemctl edit mirage-core`) as needed:
- **Low-memory (8 GB RAM):** `mirage-core` `MemoryHigh=768M MemoryMax=1G`; `mirage-ui` `MemoryHigh=512M MemoryMax=768M`; optional `mirage-model` disabled.
- **Balanced (16 GB RAM):** `mirage-core` `MemoryHigh=1.5G MemoryMax=2G`; `mirage-ui` `MemoryHigh=768M MemoryMax=1G`; `mirage-voice` `MemoryHigh=1G MemoryMax=1.5G`.
- **GPU Workstation (32+ GB RAM):** Keep defaults above and enable `mirage-model.service` with GPU backend limits.

## Upgrade, Backup & Restore
- **Backup:** Stop `mirage-core` briefly, archive `/var/lib/mirage/runtime/mirage.db`, `/var/lib/mirage/runtime/uploads`, and `/home/mirage/Workspace`.
- **Restore:** Extract backup into `/var/lib/mirage/runtime` and `/home/mirage/Workspace`, restore `chown -R mirage:mirage`, start services.
- **Upgrade:** Pull updated repo to `/opt/mirage`, rebuild `frontend` (`npm ci && npm run build`) and `desktop-bridge` (`npm ci && npm run build`), run `systemctl daemon-reload && systemctl restart mirage-core mirage-desktop-bridge mirage-ui`.

## Offline Readiness Notes
- Next.js uses system fonts (no Google Fonts or external CDN requests) and standalone Node output (`frontend/.next/standalone`).
- React Flow, Dagre, Lucide, and xterm.js CSS/JS are bundled locally at build time.
- Full air-gap operation requires installing npm/pip packages before disconnecting networking and was **not verified on Debian** from this Windows build environment.

## Manual Debian Verification Checklist
1. Run `sudo ./deploy/debian/install.sh` on a clean Debian Stable host.
2. Reboot and confirm `mirage-core`, `mirage-desktop-bridge`, and `mirage-ui` are active and bound only to `127.0.0.1` (`ss -tlnp`).
3. Verify `curl http://127.0.0.1:3000/api/health`.
4. Stop `mirage-desktop-bridge` and confirm Documents/Investigations remain usable while Files/Terminal show `unavailable`.
5. Disconnect network and run the canonical Document + Knowledge + Demo Investigation flow.
6. Run `sudo ./deploy/debian/uninstall.sh` and verify `/var/lib/mirage/runtime` and `/home/mirage/Workspace` are preserved.
