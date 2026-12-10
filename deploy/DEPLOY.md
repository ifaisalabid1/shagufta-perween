# Deploying StudyPortal on a Hostinger VPS with Docker + Cloudflare

This guide assumes you have never set up a server before. Run the commands in order.
Lines starting with `#` are comments; you don't type them.

## How it fits together

```
Visitor ──HTTPS──► Cloudflare (orange-cloud A records) ──HTTPS :443──► VPS: caddy ─► app (Bun + SQLite)
```

- **app** – your SvelteKit site, built into a Docker image. Database: a SQLite file on a Docker volume.
  Not reachable from the internet; only Caddy talks to it.
- **caddy** – the web server on port 443. It uses a free **Cloudflare Origin Certificate** and only accepts
  connections that present **your own** client certificate, which only your Cloudflare zone holds
  (**Authenticated Origin Pulls**). Nobody can bypass Cloudflare by connecting to your VPS IP directly, not even
  through another Cloudflare account. It also redirects `www` → bare domain and adds security headers.

Two layers keep direct visitors out:

1. **Authenticated Origin Pulls** (in Caddy): connections without your zone's client certificate are refused. Required.
   It uses a private CA you create (Step 7), **not** Cloudflare's shared certificate: that one is identical for every
   Cloudflare customer, so anyone with a Cloudflare account could point their own domain at your IP and get through.
2. **Hostinger firewall** (in hPanel): port 443 only accepts Cloudflare's IP ranges. Docker's published ports bypass
   `ufw`, so this has to be done in hPanel, not with `ufw`.

Placeholders used below. Replace them everywhere:

| Placeholder        | Meaning                                      |
| ------------------ | -------------------------------------------- |
| `YOUR_VPS_IP`      | The VPS IP shown in Hostinger hPanel         |
| `yourdomain.com`   | Your Cloudflare domain                       |
| `YOUR_GITHUB_USER` | Your GitHub username, `REPO` your repository |

---

## Step 0 — On your own computer: push the code

The server downloads your code from GitHub. Commit the Docker files and push:

```bash
git add Dockerfile .dockerignore docker-compose.yml deploy/ .env.example
git commit -m "Dockerize for VPS deployment"
git push
```

(A private GitHub repository is fine; step 6 gives the server read access.)

If you don't already have an SSH key on your computer, create one (press Enter at every question):

```bash
ssh-keygen -t ed25519 -C "my-laptop"
cat ~/.ssh/id_ed25519.pub      # your PUBLIC key; you'll paste it in a moment
```

---

## Step 1 — Hostinger: choose the OS and log in

1. In **hPanel → VPS → your server → OS & Panel → Operating System**, install a **plain OS**: **Debian 13** or **Ubuntu 24.04**
   (no control panel). If you pick Hostinger's "Ubuntu with Docker" template, you can skip Step 4.
2. Set a root password when asked. In **hPanel → VPS → Settings → SSH keys**, add the public key you printed above.
3. Log in from your computer's terminal:

```bash
ssh root@YOUR_VPS_IP
# type "yes" the first time it asks about the fingerprint
```

You are now typing commands **on the server**. Everything until Step 10 runs there.

---

## Step 2 — Create your own user (don't work as root)

```bash
adduser deploy                       # choose a password; other questions can be left blank
usermod -aG sudo deploy
mkdir -p /home/deploy/.ssh
cp /root/.ssh/authorized_keys /home/deploy/.ssh/
chown -R deploy:deploy /home/deploy/.ssh
chmod 700 /home/deploy/.ssh && chmod 600 /home/deploy/.ssh/authorized_keys
```

**Open a second terminal on your computer** and check the new user works _before_ locking root out:

```bash
ssh deploy@YOUR_VPS_IP
sudo whoami        # should print: root
```

If that worked, switch off password logins and root login (in the `deploy` session):

```bash
sudo tee /etc/ssh/sshd_config.d/99-hardening.conf >/dev/null <<'EOF'
PermitRootLogin no
PasswordAuthentication no
KbdInteractiveAuthentication no
EOF
sudo systemctl restart ssh
```

From now on log in with `ssh deploy@YOUR_VPS_IP`. (If you ever lock yourself out, hPanel has a browser terminal.)

---

## Step 3 — Basic server setup

```bash
# Updates + useful tools
sudo apt update && sudo apt upgrade -y
sudo apt install -y git curl ca-certificates ufw unattended-upgrades chrony

# Automatic security updates (choose "Yes")
sudo dpkg-reconfigure -plow unattended-upgrades

# Clock must be correct, or 2FA codes fail. Look for "System clock synchronized: yes"
timedatectl status

# Firewall for services on the host itself (SSH). Docker's port 443 bypasses ufw;
# it is restricted to Cloudflare in the Hostinger firewall (Step 3b) instead.
sudo ufw default deny incoming
sudo ufw default allow outgoing
sudo ufw allow OpenSSH
sudo ufw enable          # answer "y"
sudo ufw status

# 2 GB swap so building the site can't run out of memory
sudo fallocate -l 2G /swapfile
sudo chmod 600 /swapfile
sudo mkswap /swapfile
sudo swapon /swapfile
echo '/swapfile none swap sw 0 0' | sudo tee -a /etc/fstab
free -h                  # "Swap:" should show 2.0Gi
```

---

## Step 3b — Hostinger firewall: only Cloudflare may reach port 443

Print Cloudflare's current IP ranges (on the server or your computer):

```bash
curl -fsS https://www.cloudflare.com/ips-v4; echo; curl -fsS https://www.cloudflare.com/ips-v6; echo
```

In **hPanel → VPS → your server → Security → Firewall**:

1. **Create firewall configuration**, name it `web`, then open it with **⋯ → Edit**.
2. Add the SSH rule **first** (Hostinger's firewall drops everything that has no accept rule, so without it you lock
   yourself out): Action **Accept**, Protocol **TCP**, Port **22**, Source **Any** (or your own IP if it never changes).
3. For **each** range printed above, add: Action **Accept**, Protocol **TCP**, Port **443**, Source **Custom** →
   the range (e.g. `173.245.48.0/20`). That's about 22 rules; IPv6 ranges are entered the same way.
4. Do **not** add a rule for port 80 or 3000. Then **activate/apply** the configuration (takes up to 2 minutes).

Cloudflare rarely changes these ranges. If they do, add the new ones here.

---

## Step 4 — Install Docker

These commands work on both Debian and Ubuntu:

```bash
sudo install -m 0755 -d /etc/apt/keyrings
sudo curl -fsSL "https://download.docker.com/linux/$(. /etc/os-release && echo "$ID")/gpg" -o /etc/apt/keyrings/docker.asc
sudo chmod a+r /etc/apt/keyrings/docker.asc

sudo tee /etc/apt/sources.list.d/docker.sources >/dev/null <<EOF
Types: deb
URIs: https://download.docker.com/linux/$(. /etc/os-release && echo "$ID")
Suites: $(. /etc/os-release && echo "${UBUNTU_CODENAME:-$VERSION_CODENAME}")
Components: stable
Architectures: $(dpkg --print-architecture)
Signed-By: /etc/apt/keyrings/docker.asc
EOF

sudo apt update
sudo apt install -y docker-ce docker-ce-cli containerd.io docker-buildx-plugin docker-compose-plugin

# Let "deploy" use docker without sudo
sudo usermod -aG docker deploy
```

**Log out and back in** (`exit`, then `ssh deploy@YOUR_VPS_IP`) so the group change applies. Then check:

```bash
docker run --rm hello-world      # prints "Hello from Docker!"
docker compose version
```

---

## Step 5 — Cloudflare: DNS, SSL and certificates

All of this is in the Cloudflare dashboard for `yourdomain.com`.

### 5.1 DNS records

**DNS → Records → Add record** (edit them if they already exist):

| Type | Name  | IPv4 address  | Proxy status               |
| ---- | ----- | ------------- | -------------------------- |
| `A`  | `@`   | `YOUR_VPS_IP` | **Proxied** (orange cloud) |
| `A`  | `www` | `YOUR_VPS_IP` | **Proxied** (orange cloud) |

The orange cloud is essential: it hides your VPS IP and sends traffic through Cloudflare.
(Optional: if your VPS has an IPv6 address, add `AAAA` records the same way.)

### 5.2 SSL mode

- **SSL/TLS → Overview:** set encryption mode to **Full (strict)** (never "Flexible").
- **SSL/TLS → Edge Certificates:** turn on **Always Use HTTPS**.

### 5.3 Origin Certificate (the certificate Caddy uses)

1. **SSL/TLS → Origin Server → Create Certificate**.
2. Keep "Generate private key and CSR with Cloudflare", key type **RSA (2048)**, hostnames
   `yourdomain.com` and `*.yourdomain.com`, validity **15 years**. Select **Create**.
3. Key format **PEM**. You'll see two boxes: **Origin Certificate** and **Private Key**.
   **Keep this page open**: the private key is shown only once. You'll paste both into the server in Step 7.
   (If you lose the key, just create a new certificate.)

### 5.4 Authenticated Origin Pulls

This needs a certificate you create on the server, so it's done in **Step 7** (after the code is on the server).

### Other Cloudflare settings (once)

- **Turn OFF** Rocket Loader (Speed → Optimization), Email Address Obfuscation (Scrape Shield) and other HTML-rewriting features.
  They inject scripts that the site's Content-Security-Policy blocks.
- **Caching → Cache Rules:** create a rule **Bypass cache** when _URI Path starts with_ `/admin`, `/api`, `/downloads`, **or** _URI Path equals_ `/contact`.
- **Security → WAF → Rate limiting rules:** one rule covering `/admin/login` and `/contact`.
- **R2** (file uploads, backups): create two buckets (one private, one public) and an API token (R2 → Manage API tokens, "Object Read & Write").
  On **both** buckets set this **CORS policy**:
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
  Attach a custom domain such as `cdn.yourdomain.com` to the public bucket.
  On the private bucket add a **lifecycle rule**: prefix `backups/`, delete after 30 days.
- **Email:** Hostinger blocks port 25. Use an SMTP provider (Brevo, Resend, Postmark, Hostinger Mail) on port `587`, and add its
  SPF/DKIM/DMARC records in Cloudflare DNS.

---

## Step 6 — Get the code onto the server

Give the server read-only access to your GitHub repo with a **deploy key**:

```bash
ssh-keygen -t ed25519 -C "studyportal-vps" -f ~/.ssh/github_deploy -N ""
cat ~/.ssh/github_deploy.pub
```

On GitHub: **repo → Settings → Deploy keys → Add deploy key**, paste it, leave "Allow write access" **off**.

```bash
cat >> ~/.ssh/config <<'EOF'
Host github.com
  IdentityFile ~/.ssh/github_deploy
  IdentitiesOnly yes
EOF
chmod 600 ~/.ssh/config

git clone git@github.com:YOUR_GITHUB_USER/REPO.git ~/studyportal
cd ~/studyportal
```

---

## Step 7 — Configure and start

Create the settings file from the template:

```bash
cd ~/studyportal
cp .env.example .env
chmod 600 .env
openssl rand -base64 32       # copy the output: it's your BETTER_AUTH_SECRET
nano .env
```

In `nano`, set at least these (arrow keys to move; **Ctrl+O, Enter** saves; **Ctrl+X** exits):

```ini
BETTER_AUTH_SECRET=<the value openssl printed>
PUBLIC_SITE_NAME=StudyPortal
PUBLIC_SITE_URL=https://yourdomain.com
DOMAIN=yourdomain.com

# Uploads (from Step 5 / R2)
PUBLIC_R2_CDN_URL=https://cdn.yourdomain.com
R2_ACCOUNT_ID=...
R2_ACCESS_KEY_ID=...
R2_SECRET_ACCESS_KEY=...
R2_PRIVATE_BUCKET=...
R2_PUBLIC_BUCKET=...

# Email
SMTP_HOST=...
SMTP_PORT=587
SMTP_SECURE=false
SMTP_USER=...
SMTP_PASS=...
SMTP_FROM="StudyPortal <no-reply@yourdomain.com>"
CONTACT_TO_EMAIL=you@yourdomain.com
```

You can leave `DATABASE_URL`, `BETTER_AUTH_URL`, `ORIGIN` and `AUTH_CLIENT_IP_HEADER` as they are:
`docker-compose.yml` sets the correct production values for them.

### Certificates

Everything goes in `~/studyportal/certs/`. This folder is ignored by git, so keys never end up on GitHub.

**a) Origin Certificate** (from Step 5.3):

```bash
mkdir -p ~/studyportal/certs && cd ~/studyportal/certs
nano origin.pem    # paste the "Origin Certificate" box from Step 5.3, save, exit
nano origin.key    # paste the "Private Key" box from Step 5.3, save, exit
chmod 600 origin.key
head -1 origin.pem origin.key      # each must start with "-----BEGIN"
cd ~/studyportal
```

**b) Your own Authenticated Origin Pulls certificate:**

```bash
./deploy/make-aop-cert.sh
```

This creates a private CA (`aop-ca.pem`, which Caddy trusts) and a client certificate signed by it.
Now give the client certificate to Cloudflare:

```bash
cat certs/aop-client.pem     # copy everything, including the BEGIN/END lines
cat certs/aop-client.key     # copy everything, including the BEGIN/END lines
```

In Cloudflare: **SSL/TLS → Origin Server → Authenticated Origin Pulls → Zone-level → Upload certificate**.
Paste the certificate and the key, **Continue**, **Done**. Then switch **zone-level Authenticated Origin Pulls On**.

> Never copy `certs/aop-ca.key` anywhere. It stays on the server and is only used to issue new client certificates.
> The client certificate is valid for 2 years: see "Renew the Authenticated Origin Pulls certificate" below.

Build the image, create the database tables, then start everything (the first build takes a few minutes).
Migrations never run automatically when the app starts; you run them as their own step:

```bash
docker compose build                                        # 1. build the image
docker compose run --rm --no-deps app bun run db:migrate    # 2. create/update the database tables
docker compose up -d                                        # 3. start app and caddy
docker compose ps                 # app "healthy", caddy "running" with 0.0.0.0:443->443/tcp
docker compose logs -f            # watch logs; Ctrl+C stops watching (the site keeps running)
```

Step 2 should print `Migrations and FTS5 index applied successfully`. In the logs look for
`Listening on http://0.0.0.0:3000/` from the app and no `"level":"error"` lines from caddy. (Caddy's warnings
`admin endpoint disabled` and `enabling strict SNI-Host enforcement` are expected.)

> `PUBLIC_*` values are baked into the pages at build time. After changing any `PUBLIC_*` value in `.env`, run
> `docker compose up -d --build`. For other values a restart is enough: `docker compose up -d`.

---

## Step 8 — Create your admin account

```bash
read -rs -p "Admin password: " ADMIN_PASSWORD && echo && export ADMIN_PASSWORD
docker compose exec -e ADMIN_PASSWORD app bun run auth:create-admin -- --email you@yourdomain.com --name "Site Admin"
unset ADMIN_PASSWORD
```

(The password is typed hidden and never appears in your shell history.) Then open `https://yourdomain.com/admin/login`,
sign in, and set up the mandatory 2FA with an authenticator app.

---

## Step 9 — Check it works

```bash
curl -fsS https://yourdomain.com/api/health                    # {"status":"ok","db":"ok",...}
curl -sI https://www.yourdomain.com/ | grep -i location        # → https://yourdomain.com/
curl -sI https://yourdomain.com/ | grep -iE 'content-security-policy|strict-transport|x-frame'
```

Check that **nobody can skip Cloudflare**. Run this on **your computer** (not the server); it connects straight to the VPS IP:

```bash
curl -kv --max-time 10 --resolve yourdomain.com:443:YOUR_VPS_IP https://yourdomain.com/
```

It must **fail**: a timeout means the Hostinger firewall blocked it (good), and a TLS/handshake error means
Authenticated Origin Pulls refused it (also good). If it returns your page, re-check Step 3b and Step 7b.

In a browser: visit the home page, `/about`, `/contact`, sign in to `/admin`, upload a PDF and an image in **Media**.
Open devtools → Console: there should be no Content-Security-Policy errors.

---

## Step 10 — Daily backups

`deploy/maintenance.sh` prunes old rows and backs up the database (to your private R2 bucket when R2 is configured,
otherwise into the data volume under `backups/`). Schedule it daily at 02:30 server time:

```bash
crontab -e        # choose nano if asked
```

Add this line at the bottom, save and exit:

```
30 2 * * * /home/deploy/studyportal/deploy/maintenance.sh >> /home/deploy/maintenance.log 2>&1
```

Test it once now:

```bash
~/studyportal/deploy/maintenance.sh
```

---

## Updating the site later

On your computer: commit and `git push`. Then on the server:

```bash
cd ~/studyportal
./deploy/deploy.sh
```

It pulls the code, builds a new image, backs up the database, runs the migrations in a one-off container,
restarts, waits for the health check and
**rolls back automatically** to the previous image if the new one doesn't come up healthy.
(Migrations aren't undone by a rollback; see "Restore a backup" if a schema change caused the failure.)

`./deploy/deploy.sh v1.2.0` deploys a specific tag/commit. Afterwards, `git checkout main` returns to normal updates.

---

## Everyday commands (run inside `~/studyportal`)

| What                              | Command                                                    |
| --------------------------------- | ---------------------------------------------------------- |
| Status                            | `docker compose ps`                                        |
| Live logs (all / app only)        | `docker compose logs -f` / `docker compose logs -f app`    |
| Restart the app                   | `docker compose restart app`                               |
| Stop / start everything           | `docker compose down` / `docker compose up -d`             |
| Apply changed `.env` (non-PUBLIC) | `docker compose up -d`                                     |
| Run database migrations by hand   | `docker compose run --rm --no-deps app bun run db:migrate` |
| Rebuild after `PUBLIC_*` change   | `docker compose up -d --build`                             |
| Shell inside the app container    | `docker compose exec app sh`                               |
| Disk usage / clean old images     | `docker system df` / `docker image prune -f`               |

> **Never run `docker compose down -v`.** `-v` deletes the volumes, which contain your database.

---

## Restore a backup

1. Get the backup file onto the server:
   - From R2: download `backups/YYYY/MM/app-....db.gz` from the private bucket in the Cloudflare dashboard, then from your computer:
     `scp app-....db.gz deploy@YOUR_VPS_IP:~/studyportal/restore.db.gz`
   - Local backups: `docker compose exec app ls data/backups`, then
     `docker compose cp app:/app/data/backups/app-....db.gz ./restore.db.gz`
2. Restore it:

```bash
cd ~/studyportal
docker compose stop app
docker compose run --rm --no-deps --entrypoint sh -v "$PWD/restore.db.gz:/tmp/restore.db.gz:ro" app -c '
  gzip -dc /tmp/restore.db.gz > /app/data/app.db.restored &&
  rm -f /app/data/app.db-wal /app/data/app.db-shm &&
  mv /app/data/app.db.restored /app/data/app.db'
docker compose start app
docker compose ps        # wait for "healthy"
```

Practise this once before launch so you know it works.

---

## Renew the Authenticated Origin Pulls certificate (every 2 years)

`./deploy/make-aop-cert.sh` printed the client certificate's expiry date; set a calendar reminder a month before.
To renew, run it again (it keeps your CA, so Caddy needs no change), then in Cloudflare upload the new
`certs/aop-client.pem` + `certs/aop-client.key` as in Step 7b and remove the old certificate.

Check the current expiry date any time with `openssl x509 -noout -enddate -in certs/aop-client.pem`.

---

## Troubleshooting

| Symptom                                               | What to check                                                                                                                                                               |
| ----------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Cloudflare error **521** (web server is down)         | `docker compose ps`: is caddy running with `443->443`? Is port 443 allowed for Cloudflare's ranges in the hPanel firewall (Step 3b)?                                        |
| Cloudflare error **522** (timed out)                  | Usually the hPanel firewall: a Cloudflare range missing, or the configuration not applied.                                                                                  |
| Cloudflare error **525** (SSL handshake failed)       | Zone-level Authenticated Origin Pulls is off, or the uploaded client certificate isn't `certs/aop-client.pem` (Step 7b). `docker compose logs caddy`.                       |
| Cloudflare error **526** (invalid certificate)        | `certs/origin.pem` / `origin.key` aren't the Origin Certificate from Step 5.3, or SSL mode isn't Full (strict). Restart caddy after fixing: `docker compose restart caddy`. |
| Caddy won't start / "bind source path does not exist" | A file is missing in `certs/` (`origin.pem`, `origin.key`, `aop-ca.pem`; Step 7). Otherwise `docker compose logs caddy`: often a certificate/key mismatch.                  |
| Cloudflare **502 / Bad gateway**                      | Check `docker compose ps`: is `app` healthy? `docker compose logs app`.                                                                                                     |
| `app` keeps restarting                                | `docker compose logs app`: a missing/short `BETTER_AUTH_SECRET` or invalid URL in `.env` is printed there.                                                                  |
| Pages show `localhost` links                          | `PUBLIC_SITE_URL` was wrong at build time. Fix `.env`, then `docker compose up -d --build`.                                                                                 |
| Build killed / "out of memory"                        | Check swap with `free -h` (Step 3).                                                                                                                                         |
| "permission denied … docker.sock"                     | You skipped logging out/in after Step 4.                                                                                                                                    |
| Can't SSH in any more                                 | Use hPanel's browser terminal and check `/etc/ssh/sshd_config.d/99-hardening.conf`.                                                                                         |

Demo content: `bun run db:seed` needs development packages, so it isn't available in the production image.
Run it locally if you want sample data for testing.
