#!/usr/bin/env bash
set -euo pipefail

root="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$root"

profile="${1:-smoke}"
units="${2:-1}"
destination="${3:-.local/results/$(date +%Y%m%d-%H%M%S)-$profile-$units}"
mkdir -p "$(dirname "$destination")"
mkdir "$destination"

monitor_pid=""
if [[ "$profile" != smoke ]]; then
  python3 deploy/monitor.py "$destination/resources.csv" > "$destination/monitor.log" 2>&1 &
  monitor_pid=$!
fi
cleanup() {
  if [[ -n "$monitor_pid" ]]; then
    kill "$monitor_pid" 2>/dev/null || true
    wait "$monitor_pid" 2>/dev/null || true
  fi
}
trap cleanup EXIT

date -u '+%Y-%m-%dT%H:%M:%SZ' > "$destination/start-utc.txt"
set +e
PROFILE="$profile" LOAD_UNITS="$units" RESULT_FILE="$destination/summary.json" \
  k6 run --quiet --out "csv=$destination/metrics.csv" scenarios/run.js \
  > "$destination/k6.log" 2>&1
exit_code=$?
set -e
date -u '+%Y-%m-%dT%H:%M:%SZ' > "$destination/end-utc.txt"
printf '%s\n' "$exit_code" > "$destination/k6-exit-code.txt"
tail -n 12 "$destination/k6.log"
exit "$exit_code"
