#!/usr/bin/env bash
set -euo pipefail

if [[ "${EUID:-$(id -u)}" -ne 0 ]]; then
  echo "Run as root (e.g., sudo ./deploy/debian/install.sh)." >&2
  exit 1
fi

APP_DIR="${MIRAGE_INSTALL_DIR:-/opt/mirage}"
SRC_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"

if ! id -u mirage >/dev/null 2>&1; then
  useradd --system --create-home --home-dir /var/lib/mirage --shell /usr/sbin/nologin mirage
fi

mkdir -p "$APP_DIR" /etc/mirage /var/lib/mirage/runtime/uploads /home/mirage/Workspace
cp -a "$SRC_DIR"/. "$APP_DIR"/

if [[ ! -f /etc/mirage/mirage.env ]]; then
  cp "$APP_DIR/deploy/debian/.env.debian.example" /etc/mirage/mirage.env
fi
chown root:mirage /etc/mirage/mirage.env
chmod 640 /etc/mirage/mirage.env

# Backend Python venv
python3 -m venv "$APP_DIR/backend/.venv"
"$APP_DIR/backend/.venv/bin/pip" install --no-cache-dir -r "$APP_DIR/backend/requirements.txt"

# Desktop bridge (install optional node-pty on Linux if compiler present)
pushd "$APP_DIR/desktop-bridge" >/dev/null
npm ci
npm install --no-save node-pty || true
npm run build
popd >/dev/null

# Frontend standalone production build
pushd "$APP_DIR/frontend" >/dev/null
npm ci
npm run build
cp -a public .next/standalone/public 2>/dev/null || true
cp -a .next/static .next/standalone/.next/static
popd >/dev/null

chown -R mirage:mirage /var/lib/mirage /home/mirage/Workspace
chown -R root:mirage "$APP_DIR"

cp "$APP_DIR/deploy/debian/units/"*.service /etc/systemd/system/
systemctl daemon-reload
systemctl enable --now mirage-core.service mirage-desktop-bridge.service mirage-ui.service

echo "MIRAGE installed. Core, Bridge, and UI enabled on 127.0.0.1."
echo "Optional services (mirage-model, mirage-voice, mirage-kiosk) remain disabled by default."
