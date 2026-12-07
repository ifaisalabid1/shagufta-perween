# Production Deployment Guide — Hostinger VPS (Debian 13) + Cloudflare

This guide deploys the platform on a **Hostinger VPS running Debian 13 (Trixie)** with **Bun**, **SQLite (WAL + FTS5)**, **Cloudflare Proxy + R2 + Images**, and **Caddy** or **Nginx**.

---

## 1. Hostinger VPS Preparation (Debian 13 Trixie)

### Base packages, NTP clock sync & security updates

```bash
sudo apt update && sudo apt upgrade -y
sudo apt install -y curl unzip git ca-certificates chrony ufw unattended-upgrades
sudo dpkg-reconfigure -plow unattended-upgrades
timedatectl status   # Verify NTP is synchronized (drift >30s breaks TOTP 2FA)
```

### Add a 2 GB swapfile (prevents Vite 8 / Rolldown OOM on 1–2 GB VPS plans)

```bash
sudo fallocate -l 2G /swapfile
sudo chmod 600 /swapfile
sudo mkswap /swapfile
sudo swapon /swapfile
echo '/swapfile none swap sw 0 0' | sudo tee -a /etc/fstab
```

### Cap `journald` disk usage & harden SSH

```bash
sudo sed -i 's/^#SystemMaxUse=.*/SystemMaxUse=500M/' /etc/systemd/journald.conf
sudo systemctl restart systemd-journald
```

Ensure SSH uses key-based authentication (`PasswordAuthentication no` in `/etc/ssh/sshd_config`).

### Install Bun globally at `/usr/local/bin/bun`

> **Important:** `studyportal.service` sets `ProtectHome=true`. Installing Bun under `/root/.bun` will fail with `203/EXEC`. Install Bun system-wide:

```bash
sudo BUN_INSTALL=/usr/local bash -c 'curl -fsSL https://bun.sh/install | bash'
sudo chmod 755 /usr/local/bin/bun
/usr/local/bin/bun --version
```

---

## 2. Firewall Setup (Lock Origin to Cloudflare IPs)

In **Hostinger hPanel Firewall** (and/or Debian `ufw`), allow SSH (`22/tcp`, ideally restricted to your IP) and restrict ports `80/tcp` and `443/tcp` strictly to Cloudflare's IPv4/IPv6
ranges (`https://www.cloudflare.com/ips-v4` and `https://www.cloudflare.com/ips-v6`):

```bash
sudo ufw default deny incoming
sudo ufw default allow outgoing
sudo ufw allow OpenSSH

for ip in $(curl -fsS https://www.cloudflare.com/ips-v4); do
  sudo ufw allow proto tcp from "$ip" to any port 80,443
done
for ip in $(curl -fsS https://www.cloudflare.com/ips-v6); do
  sudo ufw allow proto tcp from "$ip" to any port 80,443
done

sudo ufw enable
sudo ufw status
```

Keeping ports 80/443 closed to direct public traffic prevents visitors from bypassing Cloudflare WAF and spoofing `CF-Connecting-IP`.

---

## 3. Cloudflare Configuration

1. **DNS:** Add **Proxied (Orange Cloud)** `A`/`AAAA` records for `@` (`yourdomain.com`) and `www` pointing to your Hostinger VPS.
2. **SSL/TLS Mode:** Set strictly to **`Full (strict)`** (never `Flexible`).
3. **Origin Certificate + Authenticated Origin Pulls (mTLS):**
   - Go to **SSL/TLS → Origin Server → Create Certificate** (15-year validity for `yourdomain.com`, `*.yourdomain.com`).
   - Save cert and private key to `/etc/ssl/cloudflare/origin.pem` and `/etc/ssl/cloudflare/origin.key` (`chmod 600` on key).
   - Enable **SSL/TLS → Origin Server → Authenticated Origin Pulls** and download Cloudflare's `origin-pull-ca.pem` to `/etc/ssl/cloudflare/origin-pull-ca.pem`.
4. **Cache Rules:** Create a Cloudflare Cache Rule to **Bypass Cache** when URI Path starts with `/admin`, `/api`, `/downloads`, or equals `/contact` (protects sessions, CSRF checks,
   and 60s signed R2 URLs).
5. **WAF Rate Limiting:** Add a free WAF rate-limit rule covering `/admin/login` and `/contact` in front of the app's in-memory limiter.
6. **R2 Buckets & CORS (`R2_PRIVATE_BUCKET`, `R2_PUBLIC_BUCKET`):**
   - Admin uploads use browser `PUT` directly to R2 presigned URLs. Add this **CORS Policy** on **both** buckets:
     ```json
     [
       {
         "AllowedOrigins": ["https://yourdomain.com"],
         "AllowedMethods": ["PUT", "GET", "HEAD"],
         "AllowedHeaders": ["Content-Type"],
         "ExposeHeaders": ["ETag"],
         "MaxAgeSeconds": 3600
       }
     ]
     ```
   - Attach a Custom Domain (e.g. `https://cdn.yourdomain.com`) to `R2_PUBLIC_BUCKET` and set `PUBLIC_R2_CDN_URL=https://cdn.yourdomain.com`.
   - To enable `/cdn-cgi/image/...` optimization, enable **Cloudflare Images → Transformations** on `yourdomain.com` and set `PUBLIC_CF_IMAGE_DOMAIN=https://yourdomain.com`.
7. **SMTP Email (Hostinger Port 25 Note):** Hostinger blocks outbound port `25`. Use port `587` (`SMTP_SECURE=false`) or `465` (`SMTP_SECURE=true`) with a transactional SMTP provider
   (Resend, Brevo, Postmark, Hostinger SMTP) and publish `SPF`, `DKIM`, and `DMARC` records in Cloudflare DNS.

---

## 4. Create Service User & Environment

```bash
sudo useradd --system --home /srv/studyportal --shell /usr/sbin/nologin studyportal
sudo mkdir -p /srv/studyportal/data /etc/studyportal
sudo chown -R studyportal:studyportal /srv/studyportal
```

Deploy or clone the repository to `/srv/studyportal`, then configure `/etc/studyportal/app.env`:

```bash
sudo cp /srv/studyportal/.env.example /etc/studyportal/app.env
sudo chown root:studyportal /etc/studyportal/app.env
sudo chmod 640 /etc/studyportal/app.env
```

Required production values in `/etc/studyportal/app.env`:

- `DATABASE_URL=/srv/studyportal/data/app.db`
- `BETTER_AUTH_SECRET` (generate with `openssl rand -base64 32`)
- `BETTER_AUTH_URL=https://yourdomain.com`
- `ORIGIN=https://yourdomain.com`
- `PUBLIC_SITE_NAME=StudyPortal`
- `PUBLIC_SITE_URL=https://yourdomain.com`
- `PUBLIC_R2_CDN_URL=https://cdn.yourdomain.com`
- `PUBLIC_CF_IMAGE_DOMAIN=https://yourdomain.com` (optional; leave blank to serve raw R2 URLs)
- `R2_ACCOUNT_ID`, `R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY`, `R2_PRIVATE_BUCKET`, `R2_PUBLIC_BUCKET`
- `SMTP_HOST`, `SMTP_PORT`, `SMTP_SECURE`, `SMTP_USER`, `SMTP_PASS`, `SMTP_FROM`, `CONTACT_TO_EMAIL`

---

## 5. Install Dependencies, Migrate, Bootstrap Admin & Build

> **Critical:** Always source `/etc/studyportal/app.env` before `bun run build` so prerendered static pages (`/about`, `/privacy-policy`, `/terms`, `/disclaimer`) embed your real
> `PUBLIC_SITE_URL` instead of `localhost`.

```bash
cd /srv/studyportal
sudo -u studyportal -H bash -c '
  set -a && source /etc/studyportal/app.env && set +a
  bun install --frozen-lockfile
  bun run db:migrate
  bun run auth:create-admin -- --email admin@yourdomain.com --name "Site Admin" --password "YourStrongPasswordHere!"
  bun run build
'
```

> **Note:** `bun run db:seed` loads demo CBSE/ICSE sample data for evaluation — skip it on a clean live site unless you want demo records.

---

## 6. Install Reverse Proxy & systemd Units

Replace `example.com` in `deploy/Caddyfile` (or `deploy/nginx.conf`) with `yourdomain.com`, uncommenting the Cloudflare Origin CA / `origin-pull-ca.pem` directives:

- **Caddy:** Copy `deploy/Caddyfile` to `/etc/caddy/Caddyfile`, validate with `caddy validate --config /etc/caddy/Caddyfile`, and reload `sudo systemctl reload caddy`.
- **Nginx:** Copy `deploy/nginx.conf` to `/etc/nginx/sites-available/studyportal.conf`, symlink into `/etc/nginx/sites-enabled/`, remove the default site if unused, and run `sudo nginx
-t && sudo systemctl reload nginx`.

Install and start the Bun app service and daily SQLite R2 backup timer:

```bash
sudo cp /srv/studyportal/deploy/studyportal.service /etc/systemd/system/
sudo cp /srv/studyportal/deploy/studyportal-backup.service /etc/systemd/system/
sudo cp /srv/studyportal/deploy/studyportal-backup.timer /etc/systemd/system/

sudo systemctl daemon-reload
sudo systemctl enable --now studyportal.service
sudo systemctl enable --now studyportal-backup.timer
```

---

## 7. Post-Deploy Verification

1. `curl -fsS https://yourdomain.com/api/health` → `{"status":"ok","db":"ok",...}`
2. `curl -I https://yourdomain.com/robots.txt` → `200 OK` with `Sitemap:` directive
3. `curl -I https://yourdomain.com/sitemap.xml` → `200 OK` valid XML sitemap index
4. `curl -I https://www.yourdomain.com/` → `301 Moved Permanently` to `https://yourdomain.com/`
5. Visit `/about`, `/privacy-policy`, `/terms`, `/disclaimer`, `/contact`, and test uploading a PDF + image in `/admin/media` after signing in at `/admin/login` and configuring **TOTP
   2FA** on `/admin/setup-2fa`.

---

## 8. Updating & Restoring Backups

### Update flow

```bash
cd /srv/studyportal
sudo -u studyportal git pull --ff-only
sudo -u studyportal -H bash -c '
  set -a && source /etc/studyportal/app.env && set +a
  bun install --frozen-lockfile
  bun run db:migrate
  bun run build
'
sudo systemctl restart studyportal.service
```

### Restore SQLite from backup

`bun run db:backup` runs daily at 02:30 UTC via `studyportal-backup.timer`, snapshots the DB with `VACUUM INTO` on disk (`BACKUP_TMP_DIR` or `dirname(DATABASE_URL)`), compresses with
gzip, and uploads to `r2://<R2_PRIVATE_BUCKET>/backups/YYYY/MM/app-YYYYMMDD-HHMMSS.db.gz` (or local fallback with 14-day retention controlled by `BACKUP_LOCAL_RETENTION_DAYS`).

```bash
sudo systemctl stop studyportal.service
gunzip -c app-YYYYMMDD-HHMMSS.db.gz > /srv/studyportal/data/app.db.restored
rm -f /srv/studyportal/data/app.db-wal /srv/studyportal/data/app.db-shm
mv /srv/studyportal/data/app.db.restored /srv/studyportal/data/app.db
sudo chown studyportal:studyportal /srv/studyportal/data/app.db
sudo systemctl start studyportal.service
```
