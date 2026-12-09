# syntax=docker/dockerfile:1
# StudyPortal: SvelteKit (adapter-bun) + SQLite. Keep the Bun version in step with CI.
ARG BUN_VERSION=1.4.5

# ---------- 1. All dependencies (needed to build) ----------
FROM oven/bun:${BUN_VERSION} AS deps
WORKDIR /app
COPY package.json bun.lock ./
# --ignore-scripts: "prepare" runs svelte-kit sync, which needs the source; vite build syncs anyway
RUN bun install --frozen-lockfile --ignore-scripts

# ---------- 2. Production-only dependencies (shipped in the final image) ----------
FROM oven/bun:${BUN_VERSION} AS prod-deps
WORKDIR /app
COPY package.json bun.lock ./
RUN bun install --frozen-lockfile --production --ignore-scripts

# ---------- 3. Build ----------
FROM deps AS build
# Prerendered pages (/about, /privacy-policy, ...) embed these at build time,
# so they must be the real production values, not localhost.
ARG PUBLIC_SITE_NAME=StudyPortal
ARG PUBLIC_SITE_URL
ARG PUBLIC_R2_CDN_URL=
ARG PUBLIC_CF_IMAGE_DOMAIN=
ENV PUBLIC_SITE_NAME=$PUBLIC_SITE_NAME \
    PUBLIC_SITE_URL=$PUBLIC_SITE_URL \
    PUBLIC_R2_CDN_URL=$PUBLIC_R2_CDN_URL \
    PUBLIC_CF_IMAGE_DOMAIN=$PUBLIC_CF_IMAGE_DOMAIN
COPY . .
RUN test -n "$PUBLIC_SITE_URL" || (echo "PUBLIC_SITE_URL build arg is required" && exit 1)
RUN bun run build

# ---------- 4. Runtime ----------
FROM oven/bun:${BUN_VERSION}-slim AS runtime
WORKDIR /app

ENV NODE_ENV=production \
    HOST=0.0.0.0 \
    PORT=3000 \
    DATABASE_URL=/app/data/app.db \
    BODY_SIZE_LIMIT=4M \
    SHUTDOWN_TIMEOUT=15

COPY --from=prod-deps --chown=bun:bun /app/node_modules ./node_modules
COPY --from=build --chown=bun:bun /app/build ./build
# Maintenance scripts (db:migrate, db:backup, db:prune, auth:create-admin) run from source
COPY --chown=bun:bun package.json ./
COPY --chown=bun:bun drizzle ./drizzle
COPY --chown=bun:bun src/lib ./src/lib

# The SQLite database lives here; mount a volume on it
RUN mkdir -p /app/data && chown bun:bun /app/data

USER bun
EXPOSE 3000

HEALTHCHECK --interval=30s --timeout=5s --start-period=20s --retries=3 \
  CMD ["bun", "-e", "fetch('http://127.0.0.1:3000/api/health').then(r => process.exit(r.ok ? 0 : 1)).catch(() => process.exit(1))"]

# Migrations are NOT run here: run them explicitly (see deploy/DEPLOY.md, deploy/deploy.sh)
CMD ["bun", "./build/index.js"]
