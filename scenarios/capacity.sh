#!/usr/bin/env bash
set -euo pipefail

root="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$root"
series="${1:-.local/results/$(date +%Y%m%d-%H%M%S)-capacity-series}"
mkdir -p "$(dirname "$series")"
mkdir "$series"
printf 'operations_per_second,k6_exit_code\n' > "$series/steps.csv"

run_step() {
  local units="$1"
  local code=0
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

if (( first_failure > 1 )); then
  finer_step=$(( (last_pass + first_failure) / 2 ))
  if (( finer_step > last_pass )); then
    run_step "$finer_step" || [[ "$?" == 99 ]]
  fi
fi
