#!/usr/bin/env bash
set -euo pipefail

MIRAGE_URL="${MIRAGE_KIOSK_URL:-http://127.0.0.1:3000/desktop?kiosk=1}"
HEALTH_URL="${MIRAGE_HEALTH_URL:-http://127.0.0.1:3000/api/health}"

# Wait up to 30 seconds for Next.js UI before opening browser
for _ in $(seq 1 30); do
  if curl -fsS --max-time 2 "$HEALTH_URL" >/dev/null 2>&1; then
    break
  fi
  sleep 1
done

CHROMIUM_BIN="$(command -v chromium || command -v chromium-browser || command -v google-chrome || true)"
if [[ -z "$CHROMIUM_BIN" ]]; then
  echo "ERROR: Chromium binary not found." >&2
  exit 1
fi

exec "$CHROMIUM_BIN" \
  --kiosk \
  --noerrdialogs \
  --disable-infobars \
  --no-first-run \
  --disable-session-crashed-bubble \
  --app="$MIRAGE_URL"
