#!/usr/bin/env bash
set -euo pipefail

root="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
source_dir="${AOS_SOURCE_DIR:-$root/.local/account-service}"
revision=2f87b4e177df62d80e57a9d0ff288c0b2836a2fb

if [[ ! -d "$source_dir" ]]; then
  mkdir -p "$(dirname "$source_dir")"
  git clone --no-checkout https://github.com/aosapp/account-service.git "$source_dir"
  git -C "$source_dir" checkout --detach "$revision"
fi

cd "$source_dir/Nimbus_aos/aos_all_in_one"
export TAG="${AOS_IMAGE_TAG:-latest}"
exec docker compose -p aos-loadtest -f docker-compose.yml -f "$root/deploy/compose.local.yml" "$@"
