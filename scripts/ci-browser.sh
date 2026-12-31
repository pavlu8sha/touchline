#!/usr/bin/env bash
set -euo pipefail
export TOUCHLINE_URL=http://127.0.0.1:43219
python3 -m http.server 43219 --bind 127.0.0.1 --directory dist &
server=$!
trap 'kill "$server" 2>/dev/null || true' EXIT
curl -fsS --retry 8 --retry-connrefused --retry-delay 1 --max-time 5 "$TOUCHLINE_URL/" >/dev/null
kill -0 "$server"
case "${1:-smoke}" in
  smoke) python3 tests/browser.py ;;
  media)
    python3 tests/rondo.py
    python3 tests/spatial.py
    python3 tests/video.py ;;
  *) echo "Expected smoke or media" >&2; exit 2 ;;
esac
