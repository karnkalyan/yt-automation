import fs from 'fs';
import path from 'path';
import { execFileSync } from 'child_process';
import { google } from 'googleapis';
import { prisma } from '../src/config/db.js';
import { getAuthorizedClient, updateVideoThumbnail } from '../src/services/youtubeService.js';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const BACKEND_ROOT = path.resolve(__dirname, '..');
const FFMPEG_BIN = process.env.FFMPEG_BIN || (process.platform === 'win32' ? 'ffmpeg.exe' : 'ffmpeg');

const BD_ACCOUNT_ID = 'cmxzpavdg0p14i24ckphn2ir0';
const VIDEO_ID = 'iwHCvxUcTAM';
const OUT_DIR = path.join(BACKEND_ROOT, 'uploads', 'shorts', 'bd-costco-10min');
const THUMB_PATH = path.join(OUT_DIR, 'thumbnail-1280x720.jpg');
const HF_BIN = path.join(BACKEND_ROOT, 'node_modules', 'hyperframes', 'bin', 'hyperframes.mjs');
const GSAP_JS = path.join(BACKEND_ROOT, 'node_modules', 'hyperframes', 'dist', 'vendor', 'npm', 'gsap@3.15.0', 'dist', 'gsap.min.js');

const NEW_TITLE = 'Why Costco Charges $65 Before You Shop';

function renderV2Thumb() {
  const hfDir = path.join(OUT_DIR, 'hf_thumb_v2');
  const rawMp4 = path.join(OUT_DIR, 'thumb_v2_raw.mp4');
  fs.mkdirSync(hfDir, { recursive: true });
  fs.copyFileSync(GSAP_JS, path.join(hfDir, 'gsap.min.js'));
  const html = `<!DOCTYPE html>
<html>
<head><meta charset="utf-8"/><style>*{margin:0;padding:0;box-sizing:border-box;}html,body{width:1920px;height:1080px;overflow:hidden;background:#0F172A;font-family:Arial,sans-serif;}</style>
<script src="./gsap.min.js"></script></head>
<body>
  <div id="root" data-composition-id="scene" data-start="0" data-duration="0.2" data-width="1920" data-height="1080" style="position:relative;width:1920px;height:1080px;background:linear-gradient(135deg,#0B1526 0%,#162A4A 58%,#1E3A5F 100%);">
    <svg viewBox="0 0 1920 1080" style="width:1920px;height:1080px;">
      <radialGradient id="gl" cx="72%" cy="48%" r="48%"><stop offset="0%" stop-color="#005DAA" stop-opacity="0.65"/><stop offset="100%" stop-color="#0B1526" stop-opacity="0"/></radialGradient>
      <rect width="1920" height="1080" fill="url(#gl)"/>
      <!-- Warehouse doorway silhouette -->
      <rect x="1150" y="95" width="660" height="890" rx="28" fill="#13243B" stroke="#38BDF8" stroke-width="4" opacity="0.72"/>
      <!-- Costco Card Focal Hero -->
      <g transform="translate(1410,490) rotate(-4) scale(1.88)">
        <rect x="-180" y="-110" width="360" height="220" rx="18" fill="#FFFFFF" stroke="#005DAA" stroke-width="5"/>
        <rect x="-180" y="-110" width="360" height="48" rx="14" fill="#005DAA"/>
        <text x="-154" y="-78" font-family="'Arial Black',sans-serif" font-style="italic" font-size="26" fill="#FFFFFF">COSTCO</text>
        <text x="154" y="-79" text-anchor="end" font-size="14" font-weight="800" fill="#E2E8F0">GOLD STAR · $65/YR</text>
        <rect x="-154" y="-42" width="78" height="94" rx="10" fill="#CBD5E1"/>
        <circle cx="-115" cy="-12" r="18" fill="#64748B"/>
        <path d="M-139 38 C-135 14,-95 14,-91 38 Z" fill="#475569"/>
        <text x="-58" y="-12" font-size="20" font-weight="900" fill="#13243B">ANNUAL MEMBER</text>
        <text x="-58" y="15" font-size="15" font-weight="700" fill="#475569">890 CLUBS WORLDWIDE</text>
        <rect x="-58" y="34" width="200" height="26" rx="6" fill="#E31837"/>
        <text x="42" y="52" text-anchor="middle" font-size="13" font-weight="900" fill="#FFFFFF">SCAN TO ENTER</text>
      </g>
      <!-- Costco Authentic Logo Pill -->
      <g transform="translate(520,255) scale(1.36)">
        <rect x="-225" y="-80" width="450" height="160" rx="22" fill="#FFFFFF"/>
        <text x="0" y="-2" text-anchor="middle" font-family="'Arial Black',Impact,sans-serif" font-style="italic" font-weight="900" font-size="76" letter-spacing="3" fill="#E31837">COSTCO</text>
        <rect x="-176" y="14" width="352" height="6" rx="3" fill="#005DAA"/>
        <rect x="-176" y="25" width="352" height="4" rx="2" fill="#005DAA"/>
        <text x="0" y="58" text-anchor="middle" font-family="Arial,sans-serif" font-weight="900" font-size="25" letter-spacing="11" fill="#005DAA">WHOLESALE</text>
      </g>
      <!-- 2-Word High-Contrast Hook: 92.9% RENEW (zero overlap with title!) -->
      <text x="520" y="570" text-anchor="middle" font-family="Impact,sans-serif" font-size="210" fill="#F59E0B">92.9%</text>
      <rect x="130" y="618" width="780" height="168" rx="28" fill="#E31837"/>
      <text x="520" y="750" text-anchor="middle" font-family="Impact,sans-serif" font-size="146" letter-spacing="6" fill="#FFFFFF">RENEW</text>
      <text x="520" y="882" text-anchor="middle" font-size="42" font-weight="900" fill="#38BDF8">$4.83 BILLION MEMBERSHIP ENGINE</text>
    </svg>
  </div>
  <script>
    const tl = gsap.timeline({paused:true});
    tl.set({},{},0.2); tl.progress(0);
    window.__timelines = { scene: tl };
  </script>
</body></html>`;
  fs.writeFileSync(path.join(hfDir, 'index.html'), html, 'utf8');
  execFileSync('node', [HF_BIN, 'render', hfDir, '--output', rawMp4, '--fps', '30', '--quality', 'high', '--low-memory-mode'], { stdio: 'inherit', timeout: 120000 });
  execFileSync(FFMPEG_BIN, ['-y', '-i', rawMp4, '-vframes', '1', '-vf', 'scale=1280:720:flags=lanczos', '-q:v', '2', THUMB_PATH], { stdio: 'pipe' });
  fs.rmSync(hfDir, { recursive: true, force: true });
  if (fs.existsSync(rawMp4)) fs.rmSync(rawMp4, { force: true });
}

async function run() {
  renderV2Thumb();
  const { oauth2Client } = await getAuthorizedClient(BD_ACCOUNT_ID);
  const yt = google.youtube({ version: 'v3', auth: oauth2Client });
  const cur = await yt.videos.list({ part: ['snippet'], id: [VIDEO_ID] });
  const snippet = cur.data.items?.[0]?.snippet;
  if (!snippet) throw new Error('Video not found: ' + VIDEO_ID);

  await yt.videos.update({
    part: ['snippet'],
    requestBody: {
      id: VIDEO_ID,
      snippet: {
        ...snippet,
        title: NEW_TITLE,
        categoryId: snippet.categoryId || '27',
      },
    },
  });
  await updateVideoThumbnail(BD_ACCOUNT_ID, VIDEO_ID, THUMB_PATH);

  await prisma.video.update({
    where: { videoId: VIDEO_ID },
    data: { title: NEW_TITLE },
  });

  console.log('UPDATED_COSTCO_100:', { videoId: VIDEO_ID, title: NEW_TITLE, thumbWords: '92.9% RENEW', thumbPath: THUMB_PATH });
}

run().catch((e) => { console.error(e); process.exit(1); }).finally(() => prisma.$disconnect());
