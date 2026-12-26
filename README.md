# yt-automation (Kashtrix Growth & Video Automation Studio)

Multi-channel YouTube & Social Media Growth, Analytics, AI Video Editor, HyperFrames Motion Graphics Studio, and MCP Automation platform.

- **Backend:** Node.js (Express + Prisma ORM + MySQL + FFmpeg + HyperFrames + Python `edge-tts`/`yt-dlp`)
- **Frontend:** React 19 + Vite + Tailwind CSS v4 (served via Nginx in Docker)
- **Database:** Uses your **existing external MySQL** server via `DATABASE_URL` (no MySQL container is spun up by Docker Compose).

---

## VPS Deployment (Docker + Existing MySQL)

### 1. Clone the repository

```bash
git clone https://github.com/karnkalyan/yt-automation.git
cd yt-automation
```

### 2. Configure `.env`

```bash
cp .env.example .env
nano .env
```

Set your existing MySQL connection URL and credentials:

```env
APP_PORT=80
FRONTEND_URL=https://your-domain.com

# If MySQL runs on the same VPS host:
DATABASE_URL="mysql://DB_USER:DB_PASSWORD@host.docker.internal:3306/yt_automation"
# Or remote MySQL host/IP:
# DATABASE_URL="mysql://DB_USER:DB_PASSWORD@10.0.0.5:3306/yt_automation"

AUTO_DB_PUSH=true
JWT_SECRET=your-long-random-secret
ENCRYPTION_KEY=64-char-hex-string
GOOGLE_CLIENT_ID=...
GOOGLE_CLIENT_SECRET=...
GOOGLE_REDIRECT_URI=https://your-domain.com/api/auth/google/callback
GEMINI_API_KEY=...
```

> **Note for VPS host MySQL:** Make sure your MySQL user allows connections from Docker's bridge subnet (e.g. `172.17.0.0/16` or `%`) and MySQL is listening on the Docker bridge IP or `0.0.0.0`.

### 3. Build & start with Docker Compose

```bash
docker compose up -d --build
```

Verify containers and backend health:

```bash
docker compose ps
curl http://127.0.0.1:${BACKEND_PORT:-4000}/api/health
```

Generated videos, thumbnails, and editor uploads persist on the host in `./backend/uploads`.

---

## Local Development (Without Docker)

### Backend

```bash
cd backend
cp .env.example .env
npm install
npx prisma generate
npx prisma db push
npm run dev
```

### Frontend

```bash
cd frontend
cp .env.example .env
npm install
npm run dev
```

Open `http://localhost:5173`.
