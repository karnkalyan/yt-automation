# yt-automation (Kashtrix Growth & Video Automation Studio)

Multi-channel YouTube, Facebook, Instagram & TikTok Growth, Analytics, AI Video Editor, HyperFrames Motion Studio, Admin Integration Hub, and MCP Automation platform.

- **Authentication:** Email/Password Login & Registration (first user becomes Admin, or seed via `DEFAULT_ADMIN_EMAIL` / `DEFAULT_ADMIN_PASSWORD`). Connect YouTube, Facebook, Instagram & TikTok *after* signing in.
- **Dynamic Admin Panel (`/admin`):** Manage YouTube/Google, Meta (Facebook + Instagram), TikTok, and Gemini AI credentials live in MySQL (AES-256-GCM encrypted) with automatic fallback to `.env` defaults.
- **External MySQL Ready:** Connects directly to your existing VPS MySQL server via `DATABASE_URL` (**no MySQL container created**).

---

## VPS Deployment (Existing MySQL + Host Nginx `/api` Same-Domain Origin)

### 1. Create the `yt_automation` database on your existing MySQL container

```bash
docker exec -i kisan-mysql mysql -uroot -p'YOUR_MYSQL_PASSWORD' \
  -e "CREATE DATABASE IF NOT EXISTS yt_automation CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;"
```

### 2. Clone & configure `.env`

```bash
git clone https://github.com/karnkalyan/yt-automation.git
cd yt-automation
cp .env.example .env
nano .env
```

Set `DATABASE_URL` pointing to your existing MySQL on `host.docker.internal:3307/yt_automation`, plus `FRONTEND_URL`, `JWT_SECRET`, `ENCRYPTION_KEY`, and your default OAuth/Gemini keys.

### 3. Build & launch containers

```bash
docker compose up -d --build
docker compose ps
curl http://127.0.0.1:4100/api/health
```

### 4. Configure VPS Host Nginx (same domain origin for `/` and `/api`)

```bash
sudo cp vps-nginx.conf.example /etc/nginx/sites-available/yt-automation
sudo sed -i 's/your-domain.com/YOUR_ACTUAL_DOMAIN/g' /etc/nginx/sites-available/yt-automation
sudo ln -sf /etc/nginx/sites-available/yt-automation /etc/nginx/sites-enabled/yt-automation
sudo nginx -t && sudo systemctl reload nginx
sudo certbot --nginx -d YOUR_ACTUAL_DOMAIN
```

Visit `https://YOUR_ACTUAL_DOMAIN/login` to create your Admin account (or sign in with `DEFAULT_ADMIN_EMAIL`), then open **Admin & Integrations** (`/admin`) to connect YouTube, Facebook, Instagram, and TikTok or update any API credentials live.
