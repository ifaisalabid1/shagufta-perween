#!/usr/bin/env bash
# Zero-surprise deploy for /srv/studyportal (run as root or a sudoer):
#   sudo /srv/studyportal/deploy/deploy.sh            # deploy current branch HEAD from origin
#   sudo /srv/studyportal/deploy/deploy.sh v1.2.3     # deploy a tag/commit
#
# Order: fetch -> install -> verify -> backup -> migrate -> build into build.new ->
# swap directories -> restart -> health check (auto-rollback of the build on failure).
# The live server keeps serving the old build until the swap, so users never hit a
# half-written build/ directory.
set -euo pipefail

APP_DIR=${APP_DIR:-/srv/studyportal}
APP_USER=${APP_USER:-studyportal}
ENV_FILE=${ENV_FILE:-/etc/studyportal/app.env}
SERVICE=${SERVICE:-studyportal.service}
BRANCH=${BRANCH:-main}
HEALTH_URL=${HEALTH_URL:-http://127.0.0.1:3000/api/health}
REF=${1:-}

log() { printf '\n==> %s\n' "$*"; }
as_app() {
  sudo -u "$APP_USER" -H bash -c "set -euo pipefail; set -a; source '$ENV_FILE'; set +a; cd '$APP_DIR'; $1"
}

cd "$APP_DIR"

log "Fetching code"
as_app "git fetch --tags --prune origin"
if [[ -n "$REF" ]]; then
  as_app "git checkout --detach '$REF'"
else
  as_app "git checkout -q '$BRANCH' && git pull --ff-only origin '$BRANCH'"
fi
as_app "git log -1 --oneline"

log "Installing dependencies (frozen lockfile)"
as_app "bun install --frozen-lockfile"

log "Static checks + unit tests"
as_app "bun run check && bun run test"

log "Snapshot database before migrating"
as_app "bun run db:backup"

log "Applying migrations"
as_app "bun run db:migrate"

log "Building into build.new"
as_app "rm -rf build.new && BUILD_OUT=build.new bun run build"
test -f build.new/index.js || { echo "build.new/index.js missing, aborting"; exit 1; }

log "Swapping build directories"
as_app "rm -rf build.prev && if [ -d build ]; then mv build build.prev; fi && mv build.new build"

log "Restarting $SERVICE"
systemctl restart "$SERVICE"

log "Waiting for health check"
for _ in $(seq 1 30); do
  if curl -fsS --max-time 2 "$HEALTH_URL" >/dev/null; then
    log "Deploy OK"
    exit 0
  fi
  sleep 1
done

log "Health check failed; rolling back to previous build"
journalctl -u "$SERVICE" -n 50 --no-pager || true
if [[ -d build.prev ]]; then
  as_app "rm -rf build.failed && mv build build.failed && mv build.prev build"
  systemctl restart "$SERVICE"
  echo "Rolled back build/ (failed build kept in build.failed). Migrations are NOT rolled back:"
  echo "restore the pre-deploy snapshot from R2/backups if the schema change is the cause."
fi
exit 1
