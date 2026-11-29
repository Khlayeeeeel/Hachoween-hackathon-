# MIRAGE Debian Chromium Kiosk (Opt-In)

Kiosk mode is **disabled by default** during installation so administrators retain full desktop control.

## Enable Kiosk Autostart (Optional)
1. Ensure `mirage-ui.service`, `mirage-core.service`, and `mirage-desktop-bridge.service` are running.
2. Copy `mirage-kiosk.desktop` to `~/.config/autostart/mirage-kiosk.desktop` for the dedicated workstation user.
3. Edit `X-GNOME-Autostart-enabled=true` in that user's copy.

## Disable & Administrator Recovery
- Press `Ctrl+Alt+F2` (or `Ctrl+Alt+F3`) to switch to a Linux TTY and run:
  `pkill -f chromium` and set `X-GNOME-Autostart-enabled=false` or remove `~/.config/autostart/mirage-kiosk.desktop`.
- If running `mirage-kiosk.service`: `sudo systemctl stop mirage-kiosk.service && sudo systemctl disable mirage-kiosk.service`.

## Browser Permissions & Startup Resilience
- `launch-kiosk.sh` polls `http://127.0.0.1:3000/api/health` for up to 30 seconds before opening Chromium.
- If the FastAPI backend or desktop bridge is down, `/desktop` still loads and displays truthful `unavailable` states inside System Monitor.
- OS-reserved keys (`Super`, `Ctrl+Alt+Del`, TTY switch `Ctrl+Alt+F1..F6`) remain handled by Debian/X11/Wayland unless explicitly overridden by a dedicated compositor.
