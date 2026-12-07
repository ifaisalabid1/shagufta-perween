# Production VPS Deployment Guide

This directory contains production configuration templates for running the platform on a Linux VPS with **Bun**, **SQLite (WAL + FTS5)**, **Cloudflare R2**, and either **Caddy** or
**Nginx**.

## 1. Prerequisites

- Ubuntu 24.04 LTS / Debian 12+ (or equivalent `systemd` Linux server)
- [Bun](https://bun.sh/) v1.4+ installed globally at `/usr/local/bin/bun`
- Reverse proxy: **Caddy** (recommended for automatic HTTPS) or **Nginx**
- Cloudflare R2 private and public buckets (`R2_PRIVATE_BUCKET`, `R2_PUBLIC_BUCKET`)
- Transactional SMTP credentials (for admin editorial invites and `/contact` notifications)

## 2. Create Service User & Directories

```bash
sudo useradd --system --home /srv/studyportal --shell /usr/sbin/nologin studyportal
sudo mkdir -p /srv/studyportal/data /etc/studyportal
sudo chown -R studyportal:studyportal /srv/studyportal
```

Clone or rsync the repository into `/srv/studyportal`, ensuring `/srv/studyportal/data` stays writable only by `studyportal`.

## 3. Configure Production Environment (`/etc/studyportal/app.env`)

Create `/etc/studyportal/app.env` from `.env.example` and lock down permissions:

```bash
sudo cp /srv/studyportal/.env.example /etc/studyportal/app.env
sudo chmod 600 /etc/studyportal/app.env
sudo chown root:studyportal /etc/studyportal/app.env
sudo chmod 640 /etc/studyportal/app.env
```

Required production values in `/etc/studyportal/app.env`:

- `DATABASE_URL=/srv/studyportal/data/app.db`
- `BETTER_AUTH_SECRET` (generate with `openssl rand -base64 32`)
- `BETTER_AUTH_URL=https://yourdomain.com`
- `ORIGIN=https://yourdomain.com` (required by `@sveltejs/adapter-bun` for CSRF origin checks behind reverse proxy)
- `PUBLIC_SITE_NAME=StudyPortal`
- `PUBLIC_SITE_URL=https://yourdomain.com`
- `PUBLIC_R2_CDN_URL` and `PUBLIC_CF_IMAGE_DOMAIN` (your R2 public CDN & Cloudflare Images domain)
- `R2_ACCOUNT_ID`, `R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY`, `R2_PRIVATE_BUCKET`, `R2_PUBLIC_BUCKET`
- `SMTP_HOST`, `SMTP_PORT`, `SMTP_SECURE`, `SMTP_USER`, `SMTP_PASS`, `SMTP_FROM`, `CONTACT_TO_EMAIL`

## 4. Install Dependencies, Migrate, Seed & Build

Run as `studyportal` (loading `/etc/studyportal/app.env`):

```bash
cd /srv/studyportal
set -a && source /etc/studyportal/app.env && set +a
bun install --frozen-lockfile
bun run db:migrate
bun run db:seed
bun run build
```

## 5. Install systemd Services & Backup Timer

```bash
sudo cp deploy/studyportal.service /etc/systemd/system/
sudo cp deploy/studyportal-backup.service /etc/systemd/system/
sudo cp deploy/studyportal-backup.timer /etc/systemd/system/

sudo systemctl daemon-reload
sudo systemctl enable --now studyportal.service
sudo systemctl enable --now studyportal-backup.timer
```

Check logs and timer schedule:

```bash
sudo journalctl -u studyportal.service -f
sudo systemctl list-timers studyportal-backup.timer
```

## 6. Configure Reverse Proxy (Caddy or Nginx)

Replace `example.com` with your production domain:

- **Option A — Caddy (automatic TLS):** Copy `deploy/Caddyfile` into `/etc/caddy/Caddyfile` and run `sudo systemctl reload caddy`.
- **Option B — Nginx:** Copy `deploy/nginx.conf` to `/etc/nginx/sites-available/studyportal.conf`, update TLS certificate paths, symlink to `/etc/nginx/sites-enabled/`, run `sudo nginx
-t && sudo systemctl reload nginx`.

If proxying through **Cloudflare Orange Cloud + Caddy/Nginx**, update `Environment=XFF_DEPTH=2` in `/etc/systemd/system/studyportal.service` and run `sudo systemctl daemon-reload &&
sudo systemctl restart studyportal.service`.

## 7. Post-Deploy Verification

Verify all endpoints after startup:

1. `curl -fsS https://yourdomain.com/api/health` -> returns `{ "status": "ok" }`
2. `curl -I https://yourdomain.com/robots.txt` -> `200 OK` with `Sitemap:` directive
3. `curl -I https://yourdomain.com/sitemap.xml` -> `200 OK` valid XML sitemap index
4. Open `/about`, `/privacy-policy`, `/terms`, `/disclaimer`, and `/contact` in a browser
5. Sign in at `/admin/login` and verify mandatory authenticator **TOTP 2FA** setup works on `/admin/setup-2fa`

## 8. Updating & Restoring Backups

### Zero-drama update flow

```bash
cd /srv/studyportal
git pull --ff-only
set -a && source /etc/studyportal/app.env && set +a
bun install --frozen-lockfile
bun run db:migrate
bun run build
sudo systemctl restart studyportal.service
```

### Restoring SQLite from an R2 backup

Backups created by `bun run db:backup` use `VACUUM INTO` + gzip compression and are stored in `R2_PRIVATE_BUCKET` under `backups/YYYY/MM/app-YYYYMMDD-HHMMSS.db.gz`.

To restore:

```bash
sudo systemctl stop studyportal.service
gunzip -c app-YYYYMMDD-HHMMSS.db.gz > /srv/studyportal/data/app.db.restored
rm -f /srv/studyportal/data/app.db-wal /srv/studyportal/data/app.db-shm
mv /srv/studyportal/data/app.db.restored /srv/studyportal/data/app.db
sudo chown studyportal:studyportal /srv/studyportal/data/app.db
sudo systemctl start studyportal.service
```
