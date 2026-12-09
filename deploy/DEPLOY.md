# Deploying StudyPortal on a Hostinger VPS with Docker + Cloudflare

This guide assumes you have never set up a server before. Run the commands in order.
Lines starting with `#` are comments; you don't type them.

## How it fits together

```
Visitor ──HTTPS──► Cloudflare ──(encrypted tunnel)──► VPS: cloudflared ─► caddy ─► app (Bun + SQLite)
```

- **app** – your SvelteKit site, built into a Docker image. Database: a SQLite file on a Docker volume.
- **caddy** – small internal proxy: `www` → bare domain redirect and security headers.
- **cloudflared** – Cloudflare Tunnel. It connects **out** from your VPS to Cloudflare, so the VPS needs **no open web ports**,
  no SSL certificates, and nobody can bypass Cloudflare to reach your server directly.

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

# Firewall: only SSH is needed. Web traffic comes through the Cloudflare Tunnel.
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

## Step 5 — Cloudflare: create the tunnel

1. In the Cloudflare dashboard open **Networking → Tunnels** (older layout: **Zero Trust → Networks → Tunnels**).
2. **Create a tunnel** → type **Cloudflared** → name it `studyportal` → Save.
3. On the "install connector" screen choose **Docker**. It shows a command containing `--token eyJ...`.
   **Copy only the long token** after `--token` (starts with `eyJ`). Don't run the command; Docker Compose will run cloudflared.
   Keep the token secret: anyone with it can serve traffic for your tunnel.
4. Go to **DNS → Records** for `yourdomain.com` and **delete any existing `A`, `AAAA` or `CNAME` records named
   `yourdomain.com` (`@`) or `www`**. (The tunnel creates its own, and fails if these exist.) Leave MX/TXT email records alone.
5. Back in your tunnel → **Routes** (or **Public Hostname**) → **Add route → Published application**:
   - Subdomain: _(empty)_ · Domain: `yourdomain.com` · Service URL: `http://caddy:80`
     (older form: Type `HTTP`, URL `caddy:80`)
   - Add a second one: Subdomain `www` · Domain `yourdomain.com` · Service URL `http://caddy:80`

The tunnel will show as "Inactive" until Step 7 starts it. That's expected.

### Other Cloudflare settings (once)

- **SSL/TLS → Overview:** `Full (strict)`. **SSL/TLS → Edge Certificates:** turn on **Always Use HTTPS**.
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
CLOUDFLARE_TUNNEL_TOKEN=eyJ...<token from Step 5>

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

Build the image, create the database tables, then start everything (the first build takes a few minutes).
Migrations never run automatically when the app starts; you run them as their own step:

```bash
docker compose build                                        # 1. build the image
docker compose run --rm --no-deps app bun run db:migrate    # 2. create/update the database tables
docker compose up -d                                        # 3. start app, caddy, cloudflared
docker compose ps                 # app should be "healthy", caddy and cloudflared "running"
docker compose logs -f            # watch logs; Ctrl+C stops watching (the site keeps running)
```

Step 2 should print `Migrations and FTS5 index applied successfully`. In the logs look for
`Listening on http://0.0.0.0:3000/`, and from cloudflared
`Registered tunnel connection`. The tunnel in the Cloudflare dashboard turns **Healthy**.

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

## Troubleshooting

| Symptom                                       | What to check                                                                                                          |
| --------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------- |
| Cloudflare error **1033** / tunnel "Inactive" | `docker compose logs cloudflared`. Usually a wrong `CLOUDFLARE_TUNNEL_TOKEN`; fix `.env`, then `docker compose up -d`. |
| Cloudflare **502 / Bad gateway**              | Route's Service URL must be `http://caddy:80`. Check `docker compose ps`: is `app` healthy?                            |
| `app` keeps restarting                        | `docker compose logs app`: a missing/short `BETTER_AUTH_SECRET` or invalid URL in `.env` is printed there.             |
| Pages show `localhost` links                  | `PUBLIC_SITE_URL` was wrong at build time. Fix `.env`, then `docker compose up -d --build`.                            |
| Build killed / "out of memory"                | Check swap with `free -h` (Step 3).                                                                                    |
| "permission denied … docker.sock"             | You skipped logging out/in after Step 4.                                                                               |
| DNS record error when adding the tunnel route | Delete the old `@` / `www` records (Step 5.4) and add the route again.                                                 |
| Can't SSH in any more                         | Use hPanel's browser terminal and check `/etc/ssh/sshd_config.d/99-hardening.conf`.                                    |

Demo content: `bun run db:seed` needs development packages, so it isn't available in the production image.
Run it locally if you want sample data for testing.
