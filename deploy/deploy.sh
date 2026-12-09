#!/usr/bin/env bash
# Update the running site: pull code, rebuild, back up the DB, migrate, restart, health-check, and
# roll back to the previous image if the new one does not become healthy.
#
#   ./deploy/deploy.sh            # deploy the latest commit of the current branch
#   ./deploy/deploy.sh v1.4.0     # deploy a tag or commit
set -euo pipefail

cd "$(dirname "$0")/.."
REF="${1:-}"
IMAGE="studyportal-app"

log() { printf '\n==> %s\n' "$*"; }

log "Fetching code"
git fetch --tags --prune origin
if [[ -n "$REF" ]]; then
  git checkout --detach "$REF"
else
  git pull --ff-only
fi
git log -1 --oneline

if docker image inspect "$IMAGE:latest" >/dev/null 2>&1; then
  docker tag "$IMAGE:latest" "$IMAGE:previous"
fi

log "Building new image"
docker compose build app

if docker compose ps --status running --services | grep -qx app; then
  log "Backing up database before migrating"
  docker compose exec -T app bun run db:backup
fi

log "Applying database migrations (new image, one-off container)"
docker compose run --rm --no-deps -T app bun run db:migrate

log "Starting new version"
docker compose up -d

log "Waiting for the app to report healthy"
for _ in $(seq 1 60); do
  status="$(docker inspect --format '{{.State.Health.Status}}' "$(docker compose ps -q app)" 2>/dev/null || echo starting)"
  if [[ "$status" == "healthy" ]]; then
    log "Deploy OK"
    docker image prune -f >/dev/null
    exit 0
  fi
  sleep 2
done

log "App did not become healthy. Last logs:"
docker compose logs --tail 50 app || true

if docker image inspect "$IMAGE:previous" >/dev/null 2>&1; then
  log "Rolling back to the previous image"
  docker tag "$IMAGE:previous" "$IMAGE:latest"
  docker compose up -d --no-build app
  echo "Rolled back. Migrations are NOT undone: restore the pre-deploy backup if a schema change caused this."
fi
exit 1
