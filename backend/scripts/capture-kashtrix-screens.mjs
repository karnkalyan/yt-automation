#!/usr/bin/env node
/**
 * Captures real 1440x900 live screenshots of our running Kashtrix app (http://localhost:5173)
 * using puppeteer-core + local Chrome, authenticating with a freshly signed local JWT,
 * AND downloads real designer Google Fonts (.woff2: Poppins, Inter, Playfair Display, Caveat cursive, Space Grotesk, Syne, JetBrains Mono)
 * into backend/uploads/shorts/kashtrix-promo-v2/{screens,fonts}/.
 */
import fs from 'fs';
import path from 'path';
import jwt from 'jsonwebtoken';
import puppeteer from 'puppeteer-core';
import { prisma } from '../src/config/db.js';
import { env } from '../src/config/env.js';

const OUT_ROOT = path.resolve(process.cwd(), 'uploads/shorts/kashtrix-promo-v2');
const SCREENS_DIR = path.join(OUT_ROOT, 'screens');
const FONTS_DIR = path.join(OUT_ROOT, 'fonts');
fs.mkdirSync(SCREENS_DIR, { recursive: true });
fs.mkdirSync(FONTS_DIR, { recursive: true });

const CHROME_PATH = process.env.CHROME_PATH || [
  '/usr/bin/chromium',
  '/usr/bin/chromium-browser',
  '/usr/bin/google-chrome',
  'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
  'C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe',
].find((p) => fs.existsSync(p)) || 'chromium';

const PAGES_TO_CAPTURE = [
  { name: 'dashboard_light', route: '/', theme: 'light', waitMs: 2800 },
  { name: 'reports_light', route: '/reports', theme: 'light', waitMs: 3200 },
  { name: 'editor_dark', route: '/editor', theme: 'dark', waitMs: 3200 },
  { name: 'shorts_studio_light', route: '/shorts-studio', theme: 'light', waitMs: 2800 },
  { name: 'script_lab_light', route: '/script-lab', theme: 'light', waitMs: 2500 },
  { name: 'upload_light', route: '/upload', theme: 'light', waitMs: 2500 },
  { name: 'comments_light', route: '/comments', theme: 'light', waitMs: 2500 },
];

async function downloadGoogleFontCssAndWoff2() {
  if (fs.existsSync(path.join(FONTS_DIR, 'fonts.css'))) {
    console.log('FONTS_CACHED');
    return;
  }
  const url =
    'https://fonts.googleapis.com/css2?family=Caveat:wght@600;700&family=Inter:wght@400;500;600;700&family=JetBrains+Mono:wght@500;700&family=Playfair+Display:ital,wght@0,700;1,700&family=Poppins:wght@500;700;800;900&family=Space+Grotesk:wght@500;700&family=Syne:wght@700;800&display=swap';
  const resp = await fetch(url, {
    headers: {
      'User-Agent':
        'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36',
    },
  });
  let css = await resp.text();
  const urls = [...new Set([...css.matchAll(/url\((https:\/\/[^)]+\.woff2)\)/g)].map((m) => m[1]))];
  let idx = 0;
  for (const fontUrl of urls) {
    const fileName = `f_${String(idx++).padStart(2, '0')}.woff2`;
    const localPath = path.join(FONTS_DIR, fileName);
    if (!fs.existsSync(localPath)) {
      const fr = await fetch(fontUrl);
      const buf = Buffer.from(await fr.arrayBuffer());
      fs.writeFileSync(localPath, buf);
    }
    css = css.split(fontUrl).join(`assets/fonts/${fileName}`);
  }
  fs.writeFileSync(path.join(FONTS_DIR, 'fonts.css'), css, 'utf8');
  console.log(`FONTS_OK: downloaded ${urls.length} woff2 faces -> fonts/fonts.css`);
}

async function captureScreens() {
  const user = await prisma.user.findFirst();
  if (!user) throw new Error('No user found in DB for screenshot auth');
  const token = jwt.sign({ sub: user.id, email: user.email }, env.jwtSecret, { expiresIn: '2h' });

  const browser = await puppeteer.launch({
    executablePath: CHROME_PATH,
    headless: true,
    args: ['--no-sandbox', '--disable-setuid-sandbox', '--disable-gpu', '--window-size=1440,900'],
  });

  try {
    const page = await browser.newPage();
    await page.setViewport({ width: 1440, height: 900, deviceScaleFactor: 1.5 });

    // Seed localStorage on origin first
    await page.goto('http://localhost:5173/login', { waitUntil: 'domcontentloaded', timeout: 25000 });
    await page.evaluate((tok) => {
      localStorage.setItem('yt_growth_token', tok);
      localStorage.setItem('kashtrix_theme', 'light');
      localStorage.setItem('theme', 'light');
    }, token);

    for (const item of PAGES_TO_CAPTURE) {
      await page.evaluate((th) => {
        localStorage.setItem('kashtrix_theme', th);
        localStorage.setItem('theme', th);
        document.documentElement.classList.remove('light', 'dark');
        document.documentElement.classList.add(th);
      }, item.theme);

      await page.goto(`http://localhost:5173${item.route}`, {
        waitUntil: 'domcontentloaded',
        timeout: 15000,
      }).catch(() => {});

      await new Promise((r) => setTimeout(r, item.waitMs));

      await page.evaluate((th) => {
        document.documentElement.classList.remove('light', 'dark');
        document.documentElement.classList.add(th);
      }, item.theme);

      await new Promise((r) => setTimeout(r, 600));

      const outPath = path.join(SCREENS_DIR, `${item.name}.png`);
      await page.screenshot({ path: outPath, type: 'png' });
      console.log(`SCREEN_OK -> ${item.name}.png`);
    }
  } finally {
    try {
      const proc = browser.process();
      if (proc) proc.kill('SIGKILL');
    } catch { /* ignore */ }
  }
}

async function main() {
  await Promise.all([downloadGoogleFontCssAndWoff2(), captureScreens()]);
  console.log('ALL_SCREENS_AND_FONTS_READY');
  process.exit(0);
}

main().catch((err) => {
  console.error('CAPTURE_FAILED:', err);
  process.exit(1);
});
