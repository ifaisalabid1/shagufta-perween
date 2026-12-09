#!/usr/bin/env bash
# Daily job (run from cron): prune old rows, then back up the SQLite database
# (to R2 when R2_* is set in .env, otherwise into the data volume under backups/).
set -euo pipefail
cd "$(dirname "$0")/.."

echo "[$(date -u +%FT%TZ)] maintenance start"
docker compose exec -T app bun run db:prune
docker compose exec -T app bun run db:backup
echo "[$(date -u +%FT%TZ)] maintenance done"
