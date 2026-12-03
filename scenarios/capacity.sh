#!/usr/bin/env bash
set -euo pipefail

root="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$root"
main_url="${AOS_MAIN_URL:-http://127.0.0.1:8080}"
account_url="${AOS_ACCOUNT_URL:-http://127.0.0.1:8081}"
check_ready() {
  curl -fsS --max-time 5 "${main_url%/}/catalog/api/v1/categories" -o /dev/null &&
    curl -fsS --max-time 5 "${account_url%/}/accountservice/accountrest/api/v1/health-check" -o /dev/null
}

check_ready
series="${1:-.local/results/$(date +%Y%m%d-%H%M%S)-capacity-series}"
mkdir -p "$(dirname "$series")"
mkdir "$series"
printf 'operations_per_second,k6_exit_code\n' > "$series/steps.csv"

run_step() {
  local units="$1"
  local code=0
  if ! check_ready; then
    printf 'The AOS APIs must recover before the next capacity step.\n' >&2
    exit 70
  fi
  ./scenarios/run.sh capacity "$units" "$series/$units" >&2 || code=$?
  printf '%s,%s\n' "$units" "$code" >> "$series/steps.csv"
  if [[ "$code" != 0 && "$code" != 99 ]]; then
    exit "$code"
  fi
  return "$code"
}

last_pass=0
first_failure=0
for units in 10 20 40 80 160 320; do
  if run_step "$units"; then
    last_pass="$units"
  else
    first_failure="$units"
    break
  fi
done

while (( first_failure - last_pass > 1 )); do
  finer_step=$(( (last_pass + first_failure) / 2 ))
  if run_step "$finer_step"; then
    last_pass="$finer_step"
  else
    first_failure="$finer_step"
  fi
done
