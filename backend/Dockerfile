FROM node:20-bookworm-slim

# System dependencies: FFmpeg, Python 3, Chromium (for HyperFrames), fonts, SSL
RUN apt-get update && apt-get install -y --no-install-recommends \
    ffmpeg \
    python3 \
    python3-pip \
    python3-venv \
    libsndfile1 \
    chromium \
    fonts-dejavu-core \
    fonts-liberation \
    fonts-noto-core \
    ca-certificates \
    curl \
    openssl \
  && rm -rf /var/lib/apt/lists/*

# Isolated Python environment for edge-tts, numpy, soundfile, yt-dlp
RUN python3 -m venv /opt/venv \
  && /opt/venv/bin/pip install --no-cache-dir --upgrade pip

WORKDIR /app

# Install Python runtime packages
COPY requirements.txt ./
RUN /opt/venv/bin/pip install --no-cache-dir -r requirements.txt \
  && ln -sf /opt/venv/bin/python3 /usr/local/bin/python \
  && ln -sf /opt/venv/bin/yt-dlp /usr/local/bin/yt-dlp

# Install Node.js dependencies
COPY package.json package-lock.json* ./
RUN npm ci

# Generate Prisma Client for Linux Debian Bookworm (OpenSSL 3)
COPY prisma ./prisma
RUN npx prisma generate

# Copy backend source and helper scripts
COPY src ./src
COPY scripts ./scripts
COPY docker-entrypoint.sh ./docker-entrypoint.sh
RUN sed -i 's/\r$//' ./docker-entrypoint.sh && chmod +x ./docker-entrypoint.sh

# Ensure upload directories exist
RUN mkdir -p \
    /app/uploads/shorts \
    /app/uploads/thumbnails \
    /app/uploads/banners \
    /app/uploads/editor \
    /app/uploads/editor-templates \
    /app/uploads/exports \
    /app/uploads/scheduled \
    /app/uploads/skill-previews

ENV NODE_ENV=production \
    PORT=4000 \
    PATH="/opt/venv/bin:${PATH}" \
    PYTHON_BIN="/opt/venv/bin/python3" \
    FFMPEG_BIN="/usr/bin/ffmpeg" \
    FFPROBE_BIN="/usr/bin/ffprobe" \
    CHROME_PATH="/usr/bin/chromium" \
    PUPPETEER_EXECUTABLE_PATH="/usr/bin/chromium"

EXPOSE 4000

HEALTHCHECK --interval=30s --timeout=10s --start-period=25s --retries=3 \
  CMD curl -fsS http://127.0.0.1:4000/api/health || exit 1

ENTRYPOINT ["./docker-entrypoint.sh"]
