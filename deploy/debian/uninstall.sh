#!/usr/bin/env bash
set -euo pipefail

if [[ "${EUID:-$(id -u)}" -ne 0 ]]; then
  echo "Run as root (e.g., sudo ./deploy/debian/uninstall.sh)." >&2
  exit 1
fi

PURGE_DATA=false
CONFIRMED=false
for arg in "$@"; do
  [[ "$arg" == "--purge-data" ]] && PURGE_DATA=true
  [[ "$arg" == "--confirm" ]] && CONFIRMED=true
done

for svc in mirage-kiosk mirage-ui mirage-desktop-bridge mirage-core mirage-voice mirage-model; do
  systemctl stop "${svc}.service" >/dev/null 2>&1 || true
  systemctl disable "${svc}.service" >/dev/null 2>&1 || true
  rm -f "/etc/systemd/system/${svc}.service"
done

systemctl daemon-reload
rm -rf /opt/mirage

if [[ "$PURGE_DATA" == "true" ]]; then
  if [[ "$CONFIRMED" != "true" ]]; then
    echo "Refusing to delete user data without both --purge-data and --confirm." >&2
    exit 1
  fi
  rm -rf /var/lib/mirage /home/mirage/Workspace /etc/mirage
  echo "MIRAGE removed including user data."
else
  echo "MIRAGE services removed. User data preserved at /var/lib/mirage and /home/mirage/Workspace."
fi
