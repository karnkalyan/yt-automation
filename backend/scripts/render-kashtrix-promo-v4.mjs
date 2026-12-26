#!/usr/bin/env node
/**
 * Renders Kashtrix Flagship 2-Minute Promotional Commercial v4 (BRAND NEW — leaves v2 & v3 untouched!):
 * - Built DIRECTLY on v2's proven direct index.html + BASE_CSS + Flexbox/Grid + xfade stitch pipeline
 *   (ZERO sub-composition <template> CSS scoping bugs, ZERO collapsed columns, ZERO overlaps!)
 * - Upgrades every single act with REAL audio-synced kinetic typography, active card focus highlights,
 *   live count-ups, spotlight zoom/pan across real authenticated screenshots & clean phrase captions
 *   timed directly to the exact spoken words of each act!
 * - Output: backend/uploads/shorts/kashtrix-omni-channel-promo-v4.mp4
 */
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { execFile } from 'child_process';
import { promisify } from 'util';

const execFileAsync = promisify(execFile);
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const backendRoot = path.resolve(__dirname, '..');
const workRoot = path.resolve(backendRoot, 'uploads/shorts/kashtrix-promo-v2');
const v4Root = path.resolve(backendRoot, 'uploads/shorts/kashtrix-promo-v4');
const screensDir = path.join(workRoot, 'screens');
const fontsDir = path.join(workRoot, 'fonts');
const scenesOutDir = path.join(v4Root, 'scenes');
const tmpDir = path.join(v4Root, '_hf_tmp');
const finalMp4 = path.resolve(backendRoot, 'uploads/shorts/kashtrix-omni-channel-promo-v4.mp4');
const posterJpg = path.resolve(backendRoot, 'uploads/shorts/kashtrix-omni-channel-promo-v4.jpg');
const hyperframesBin = path.resolve(backendRoot, 'node_modules/hyperframes/bin/hyperframes.mjs');
const gsapSrc = path.resolve(backendRoot, 'node_modules/hyperframes/dist/vendor/npm/gsap@3.15.0/dist/gsap.min.js');

fs.mkdirSync(scenesOutDir, { recursive: true });
fs.mkdirSync(tmpDir, { recursive: true });

const W = 1280;
const H = 720;

const BASE_CSS = `
* { box-sizing: border-box; margin: 0; padding: 0; }
html, body { width: ${W}px; height: ${H}px; overflow: hidden; background: #ffffff; -webkit-font-smoothing: antialiased; }
#root { position: relative; width: ${W}px; height: ${H}px; overflow: hidden; font-family: 'Inter', sans-serif; }
.f-poppins { font-family: 'Poppins', sans-serif; }
.f-inter { font-family: 'Inter', sans-serif; }
.f-playfair { font-family: 'Playfair Display', serif; }
.f-cursive { font-family: 'Caveat', cursive; }
.f-space { font-family: 'Space Grotesk', sans-serif; }
.f-syne { font-family: 'Syne', sans-serif; }
.f-mono { font-family: 'JetBrains Mono', monospace; }

.browser-frame {
  position: relative;
  border-radius: 16px;
  overflow: hidden;
  border: 1px solid rgba(15, 23, 42, 0.12);
  box-shadow: 0 28px 70px -16px rgba(15, 23, 42, 0.22), 0 8px 24px -8px rgba(15, 23, 42, 0.10);
  background: #ffffff;
}
.browser-frame.dark {
  border: 1px solid rgba(255, 255, 255, 0.14);
  box-shadow: 0 32px 80px -14px rgba(0, 0, 0, 0.72), 0 0 0 1px rgba(99, 102, 241, 0.25);
  background: #090b12;
}
.browser-bar {
  position: relative;
  height: 30px;
  padding: 0 14px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  background: #f1f5f9;
  border-bottom: 1px solid rgba(15, 23, 42, 0.08);
}
.browser-frame.dark .browser-bar {
  background: #141724;
  border-bottom: 1px solid rgba(255, 255, 255, 0.08);
}
.bar-prog {
  position: absolute;
  left: 0;
  bottom: 0;
  height: 2.5px;
  width: 0%;
  border-radius: 2px;
}
.dots { display: flex; gap: 6px; }
.dot { width: 9px; height: 9px; border-radius: 99px; }
.url-pill {
  font-family: 'JetBrains Mono', monospace;
  font-size: 10px;
  padding: 2px 12px;
  border-radius: 99px;
  background: rgba(15, 23, 42, 0.06);
  color: #475569;
}
.browser-frame.dark .url-pill {
  background: rgba(255, 255, 255, 0.07);
  color: #94a3b8;
}
.screen-viewport {
  position: relative;
  overflow: hidden;
  width: 100%;
  height: calc(100% - 30px);
}
.screen-viewport img {
  width: 100%;
  height: 100%;
  object-fit: cover;
  object-position: top left;
  display: block;
  transform-origin: 0 0;
}
.vp-toast {
  position: absolute;
  left: 18px;
  bottom: 18px;
  z-index: 25;
  display: inline-flex;
  align-items: center;
  gap: 10px;
  padding: 9px 14px;
  border-radius: 12px;
  font-family: 'Poppins', sans-serif;
  font-size: 12.5px;
  font-weight: 700;
  box-shadow: 0 14px 32px -10px rgba(15, 23, 42, 0.32);
  opacity: 0;
  transform: translateY(14px);
}
.vp-toast.light {
  background: rgba(255, 255, 255, 0.96);
  color: #0f172a;
  border: 1px solid rgba(15, 23, 42, 0.14);
}
.vp-toast.dark {
  background: rgba(15, 23, 42, 0.94);
  color: #f8fafc;
  border: 1px solid rgba(125, 211, 252, 0.35);
}
.vp-toast .t-tag {
  font-family: 'JetBrains Mono', monospace;
  font-size: 10px;
  font-weight: 800;
  padding: 3px 8px;
  border-radius: 6px;
}
.caption-strip {
  position: absolute;
  bottom: 18px;
  left: 50%;
  transform: translateX(-50%);
  z-index: 40;
  padding: 9px 22px;
  border-radius: 999px;
  font-family: 'Poppins', sans-serif;
  font-weight: 600;
  font-size: 16px;
  letter-spacing: -0.01em;
  white-space: nowrap;
  box-shadow: 0 10px 30px rgba(15, 23, 42, 0.18);
}
.caption-strip.on-light { background: rgba(15, 23, 42, 0.92); color: #ffffff; }
.caption-strip.on-dark { background: rgba(255, 255, 255, 0.94); color: #0f172a; }
.mask-line { overflow: hidden; display: block; }
.mask-inner { display: inline-block; }
`;

function captionAnimJs(cues) {
  return cues
    .map(
      (c) => `
    tl.to('#cap-box', { opacity: 0, y: 7, duration: 0.13, ease: 'power2.in' }, ${Math.max(0, c.t - 0.13).toFixed(2)});
    tl.call(() => { const el = document.getElementById('cap-text'); if (el) el.textContent = ${JSON.stringify(c.text)}; }, null, ${c.t.toFixed(2)});
    tl.to('#cap-box', { opacity: 1, y: 0, duration: 0.22, ease: 'power3.out' }, ${(c.t + 0.01).toFixed(2)});`
    )
    .join('\n');
}

function vpToastSwapJs(sel, tagSel, textSel, cues) {
  return cues
    .map(
      (c, i) => `
    ${i > 0 ? `tl.to('${sel}', { opacity: 0, y: 10, duration: 0.16, ease: 'power2.in' }, ${Math.max(0, c.t - 0.18).toFixed(2)});` : ''}
    tl.call(() => {
      const tg = document.querySelector('${tagSel}');
      const tx = document.querySelector('${textSel}');
      if (tg) { tg.textContent = ${JSON.stringify(c.tag)}; tg.style.background = ${JSON.stringify(c.bg)}; tg.style.color = ${JSON.stringify(c.fg)}; }
      if (tx) tx.textContent = ${JSON.stringify(c.text)};
    }, null, ${c.t.toFixed(2)});
    tl.to('${sel}', { opacity: 1, y: 0, duration: 0.34, ease: 'back.out(1.4)' }, ${(c.t + 0.02).toFixed(2)});`
    )
    .join('\n');
}

function getActSpec(act) {
  const dur = Number(act.sceneDuration || 15);
  switch (act.id) {
    // =========================================================================
    // ACT 01 (12.59s) — Exact v2 Porcelain Rose Hook + Audio-Synced Kinetic Beats
    // Spoken:
    //   0.5s: "Are you looking for social media automation?"
    //   3.0s: "An omni-channel growth engine?"
    //   5.1s: "Pro video editing, smart auto-posting, and YouTube SEO optimization —"
    //   8.8s: "all in one studio? Stop juggling ten disconnected tools."
    // =========================================================================
    case 'act_01':
      return {
        screens: [],
        style: `
          #root { background: linear-gradient(135deg, #fff1f2 0%, #ffffff 52%, #eff6ff 100%); color: #0f172a; display: flex; align-items: center; padding: 54px 68px 82px; gap: 52px; }
          .bg-orb { position: absolute; border-radius: 999px; filter: blur(70px); opacity: 0.45; pointer-events: none; }
          .col-left { flex: 1.1; z-index: 5; display: flex; flex-direction: column; gap: 18px; }
          .kicker { display: inline-flex; align-items: center; gap: 8px; align-self: flex-start; padding: 6px 14px; border-radius: 999px; background: #ffe4e6; color: #be123c; font-size: 12px; font-weight: 700; letter-spacing: 0.08em; }
          .hero-stack { display: flex; flex-direction: column; gap: 4px; }
          .hero-word { font-family: 'Poppins', sans-serif; font-weight: 900; font-size: 74px; line-height: 1.02; letter-spacing: -0.04em; color: #0f172a; }
          .hero-word.accent { color: #e11d48; }
          .cursive-note { font-family: 'Caveat', cursive; font-weight: 700; font-size: 46px; color: #2563eb; margin-top: 6px; position: relative; display: inline-block; align-self: flex-start; }
          .sub-badge { display: inline-flex; align-items: center; gap: 8px; align-self: flex-start; padding: 7px 14px; border-radius: 10px; background: #0f172a; color: #ffffff; font-family: 'JetBrains Mono', monospace; font-size: 11px; font-weight: 700; opacity: 0; }
          .col-right { flex: 0.9; z-index: 5; display: flex; flex-direction: column; gap: 16px; }
          .plat-card { display: flex; align-items: center; justify-content: space-between; padding: 18px 22px; border-radius: 18px; background: #ffffff; border: 1.5px solid rgba(15,23,42,0.08); box-shadow: 0 14px 34px -10px rgba(15,23,42,0.10); }
          .plat-left { display: flex; align-items: center; gap: 14px; }
          .plat-dot { width: 42px; height: 42px; border-radius: 12px; display: flex; align-items: center; justify-content: center; color: #fff; font-family: 'Poppins', sans-serif; font-weight: 800; font-size: 14px; }
          .plat-title { font-family: 'Poppins', sans-serif; font-weight: 700; font-size: 18px; color: #0f172a; }
          .plat-sub { font-size: 12px; color: #64748b; margin-top: 2px; }
          .plat-pill { font-family: 'JetBrains Mono', monospace; font-size: 11px; font-weight: 700; padding: 5px 12px; border-radius: 999px; }
        `,
        html: `
          <div class="bg-orb" id="orb1" style="width:420px;height:420px;background:#fda4af;top:-110px;left:-90px;"></div>
          <div class="bg-orb" id="orb2" style="width:380px;height:380px;background:#93c5fd;bottom:-120px;right:-60px;"></div>
          <div class="col-left">
            <div class="kicker f-mono" id="a1-kick">✦ 01 · OMNI-CHANNEL CREATOR AUTOMATION</div>
            <div class="hero-stack">
              <span class="mask-line"><span class="mask-inner hero-word" id="w1">Automate.</span></span>
              <span class="mask-line"><span class="mask-inner hero-word accent" id="w2">Edit Fast.</span></span>
              <span class="mask-line"><span class="mask-inner hero-word" id="w3">Auto-Post.</span></span>
            </div>
            <div class="cursive-note" id="a1-curs">
              All in one creative studio.
              <svg viewBox="0 0 340 16" style="position:absolute;left:0;bottom:-6px;width:100%;height:14px;">
                <path id="curs-line" d="M 4 10 Q 170 2 336 10" fill="none" stroke="#e11d48" stroke-width="4" stroke-linecap="round" stroke-dasharray="360" stroke-dashoffset="360"/>
              </svg>
            </div>
            <div class="sub-badge" id="a1-stop">✕ STOP JUGGLING 10 DISCONNECTED TOOLS</div>
          </div>
          <div class="col-right">
            <div class="plat-card" id="pc1">
              <div class="plat-left">
                <div class="plat-dot" style="background:#dc2626;">YT</div>
                <div><div class="plat-title">YouTube SEO &amp; Diagnostics</div><div class="plat-sub">CTR × APV audits, viral tags &amp; Shorts</div></div>
              </div>
              <span class="plat-pill" style="background:#fef2f2;color:#dc2626;">OPTIMIZED</span>
            </div>
            <div class="plat-card" id="pc2">
              <div class="plat-left">
                <div class="plat-dot" style="background:#db2777;">IG</div>
                <div><div class="plat-title">Instagram Reels &amp; DMs</div><div class="plat-sub">Scheduled Reels + AI smart replies</div></div>
              </div>
              <span class="plat-pill" style="background:#fdf2f8;color:#db2777;">SYNCED</span>
            </div>
            <div class="plat-card" id="pc3">
              <div class="plat-left">
                <div class="plat-dot" style="background:#2563eb;">FB</div>
                <div><div class="plat-title">Facebook Pages &amp; Video</div><div class="plat-sub">Multi-page analytics &amp; publishing</div></div>
              </div>
              <span class="plat-pill" style="background:#eff6ff;color:#2563eb;">AUTO-POST</span>
            </div>
            <div class="plat-card" id="pc4">
              <div class="plat-left">
                <div class="plat-dot" style="background:#0d9488;">TT</div>
                <div><div class="plat-title">TikTok Growth Engine</div><div class="plat-sub">9:16 vertical clipper &amp; kinetic reels</div></div>
              </div>
              <span class="plat-pill" style="background:#f0fdfa;color:#0d9488;">24/7 LIVE</span>
            </div>
          </div>
          <div class="caption-strip on-light" id="cap-box"><span id="cap-text">Are you looking for social media automation?</span></div>
        `,
        script: `
          tl.from('#a1-kick', { opacity: 0, y: 18, duration: 0.45, ease: 'power3.out' }, 0.1);
          tl.from('#w1', { yPercent: 110, duration: 0.55, ease: 'power4.out' }, 0.3);
          tl.from('#pc1', { opacity: 0, x: 56, scale: 0.95, duration: 0.5, ease: 'back.out(1.4)' }, 0.6);
          // Beat 2: "omni-channel growth engine?"
          tl.from('#pc2', { opacity: 0, x: 56, scale: 0.95, duration: 0.5, ease: 'back.out(1.4)' }, 2.6);
          tl.from('#pc3', { opacity: 0, x: 56, scale: 0.95, duration: 0.5, ease: 'back.out(1.4)' }, 3.2);
          tl.from('#pc4', { opacity: 0, x: 56, scale: 0.95, duration: 0.5, ease: 'back.out(1.4)' }, 3.8);
          // Beat 3: "Pro video editing, smart auto-posting, and YouTube SEO"
          tl.from('#w2', { yPercent: 110, duration: 0.55, ease: 'power4.out' }, 4.9);
          tl.to('#pc4', { scale: 1.03, borderColor: '#0d9488', duration: 0.3, yoyo: true, repeat: 1 }, 5.1);
          tl.from('#w3', { yPercent: 110, duration: 0.55, ease: 'power4.out' }, 6.4);
          tl.to('#pc3', { scale: 1.03, borderColor: '#2563eb', duration: 0.3, yoyo: true, repeat: 1 }, 6.5);
          tl.to('#pc1', { scale: 1.04, borderColor: '#dc2626', duration: 0.3, yoyo: true, repeat: 1 }, 7.5);
          // Beat 4: "all in one studio? Stop juggling ten disconnected tools."
          tl.from('#a1-curs', { opacity: 0, y: 20, duration: 0.55, ease: 'power3.out' }, 8.7);
          tl.to('#curs-line', { strokeDashoffset: 0, duration: 0.75, ease: 'power2.out' }, 9.0);
          tl.to('#a1-stop', { opacity: 1, y: 0, duration: 0.45, ease: 'back.out(1.5)' }, 10.1);
          tl.to('#orb1', { x: 42, y: 24, duration: ${dur.toFixed(2)}, ease: 'sine.inOut' }, 0);
          tl.to('#orb2', { x: -42, y: -24, duration: ${dur.toFixed(2)}, ease: 'sine.inOut' }, 0);
          tl.to('.col-right', { y: -8, duration: ${(dur - 4.2).toFixed(2)}, ease: 'sine.inOut' }, 4.2);
          ${captionAnimJs([
            { t: 2.8, text: 'An omni-channel growth engine?' },
            { t: 5.0, text: 'Pro video editing, smart auto-posting & YouTube SEO —' },
            { t: 8.6, text: 'All in one studio. Stop juggling ten disconnected tools.' },
          ])}
        `,
      };

    // =========================================================================
    // ACT 02 (15.50s) — Exact v2 Live Dashboard + Voice-Synced Focus Beats
    // Spoken:
    //   0.3s: "Meet Kashtrix — the complete omni-channel operating system..."
    //   5.4s: "Connect YouTube, Instagram, Facebook, and TikTok into one unified workspace."
    //  10.3s: "Sync live views, audience growth, and real-time account health in a single click."
    // =========================================================================
    case 'act_02':
      return {
        screens: ['dashboard_light.png'],
        style: `
          #root { background: linear-gradient(180deg, #f8fafc 0%, #e0e7ff 100%); color: #0f172a; padding: 36px 52px 76px; display: flex; flex-direction: column; gap: 20px; }
          .top-row { display: flex; align-items: flex-end; justify-content: space-between; gap: 24px; }
          .brand-col { display: flex; flex-direction: column; gap: 4px; }
          .badge-sm { font-family: 'JetBrains Mono', monospace; font-size: 11px; font-weight: 700; color: #2563eb; letter-spacing: 0.08em; }
          .h-main { font-family: 'Poppins', sans-serif; font-weight: 900; font-size: 44px; line-height: 1.05; letter-spacing: -0.03em; color: #0f172a; }
          .h-main span { color: #2563eb; }
          .right-pills { display: flex; gap: 10px; flex-wrap: wrap; justify-content: flex-end; }
          .kpi-chip { padding: 8px 14px; border-radius: 12px; background: #ffffff; border: 1.5px solid #dbeafe; box-shadow: 0 6px 18px rgba(37,99,235,0.08); font-size: 12px; font-weight: 700; color: #1e293b; display: flex; align-items: center; gap: 7px; }
          .stage-wrap { flex: 1; min-height: 0; perspective: 1500px; display: flex; align-items: center; justify-content: center; }
          .dash-frame { width: 100%; height: 100%; transform-style: preserve-3d; }
        `,
        html: `
          <div class="top-row">
            <div class="brand-col">
              <span class="badge-sm" id="a2-b">02 · LIVE OMNI-CHANNEL COMMAND CENTER</span>
              <h1 class="h-main" id="a2-h">Meet <span>Kashtrix</span></h1>
            </div>
            <div class="right-pills" id="a2-pills">
              <div class="kpi-chip" id="ch-yt"><span style="color:#dc2626;">●</span> YouTube</div>
              <div class="kpi-chip" id="ch-ig"><span style="color:#db2777;">●</span> Instagram</div>
              <div class="kpi-chip" id="ch-fb"><span style="color:#2563eb;">●</span> Facebook</div>
              <div class="kpi-chip" id="ch-tt"><span style="color:#0d9488;">●</span> TikTok</div>
            </div>
          </div>
          <div class="stage-wrap">
            <div class="browser-frame dash-frame" id="a2-frame">
              <div class="browser-bar">
                <div class="dots"><span class="dot" style="background:#ef4444;"></span><span class="dot" style="background:#f59e0b;"></span><span class="dot" style="background:#10b981;"></span></div>
                <div class="url-pill" id="a2-url">kashtrix.studio / overview · LIVE DATABASE SYNC</div>
                <div style="font-size:10px;font-weight:700;color:#10b981;">● LIVE</div>
              </div>
              <div class="screen-viewport">
                <img id="a2-img" src="assets/screens/dashboard_light.png" alt="Kashtrix Live Dashboard" />
                <div class="vp-toast light" id="a2-toast"><span class="t-tag" id="a2-ttag"></span><span id="a2-ttxt"></span></div>
              </div>
            </div>
          </div>
          <div class="caption-strip on-light" id="cap-box"><span id="cap-text">Meet Kashtrix — built for creators, agencies &amp; brands.</span></div>
        `,
        script: `
          tl.from('#a2-b', { opacity: 0, y: 12, duration: 0.4 }, 0.05);
          tl.from('#a2-h', { opacity: 0, y: 20, duration: 0.5, ease: 'power3.out' }, 0.15);
          tl.from('#a2-pills .kpi-chip', { opacity: 0, y: 14, stagger: 0.1, duration: 0.4, ease: 'back.out(1.4)' }, 0.35);
          tl.from('#a2-frame', { opacity: 0, y: 42, rotateX: 7, scale: 0.95, duration: 0.8, ease: 'power3.out' }, 0.2);
          // Beat 1 (5.3s): Platform chips pop in exact speech order
          tl.to('#ch-yt', { borderColor: '#dc2626', scale: 1.09, y: -3, duration: 0.28, yoyo: true, repeat: 1 }, 5.6);
          tl.to('#ch-ig', { borderColor: '#db2777', scale: 1.09, y: -3, duration: 0.28, yoyo: true, repeat: 1 }, 6.3);
          tl.to('#ch-fb', { borderColor: '#2563eb', scale: 1.09, y: -3, duration: 0.28, yoyo: true, repeat: 1 }, 7.0);
          tl.to('#ch-tt', { borderColor: '#0d9488', scale: 1.09, y: -3, duration: 0.28, yoyo: true, repeat: 1 }, 7.7);
          // Beat 2 (10.0s): Smooth zoom onto live KPIs & chart
          tl.to('#a2-img', { scale: 1.15, x: -45, y: -12, duration: 2.0, ease: 'power2.inOut' }, 9.8);
          tl.to('#a2-img', { scale: 1.2, x: -68, y: -86, duration: 2.2, ease: 'power2.inOut' }, 12.2);
          ${vpToastSwapJs('#a2-toast', '#a2-ttag', '#a2-ttxt', [
            { t: 1.6, tag: 'OMNI-OS', text: 'One command center for creators, agencies & brands', bg: '#dbeafe', fg: '#1d4ed8' },
            { t: 5.5, tag: '4 PLATFORMS', text: 'YouTube · Instagram · Facebook · TikTok synced live', bg: '#fce7f3', fg: '#be185d' },
            { t: 10.2, tag: '+14% LIVE', text: 'Real-time views, retention & account health in 1 click', bg: '#dcfce7', fg: '#15803d' },
          ])}
          ${captionAnimJs([
            { t: 5.3, text: 'Connect YouTube, Instagram, Facebook & TikTok in one workspace.' },
            { t: 10.1, text: 'Sync live views, audience growth & channel health in one click.' },
          ])}
        `,
      };

    // =========================================================================
    // ACT 03 (18.41s) — Exact v2 Sage Ivory Reports + Active Highlighted Feature Cards
    // Spoken:
    //   0.3s: "Never guess why a video stalls again. Kashtrix runs a live CTR & retention matrix."
    //   6.3s: "It automatically spots hidden gems with high watch time,"
    //  10.1s: "warns you against over-editing penalties,"
    //  13.2s: "and generates high-ranking SEO titles, descriptions, and viral tags..."
    // =========================================================================
    case 'act_03':
      return {
        screens: ['reports_light.png'],
        style: `
          #root { background: linear-gradient(135deg, #ecfdf5 0%, #ffffff 55%, #fef3c7 100%); color: #064e3b; padding: 40px 52px 78px; display: flex; align-items: center; gap: 36px; }
          .left-screen { flex: 1.35; height: 100%; perspective: 1400px; display: flex; align-items: center; }
          .rep-frame { width: 100%; height: 96%; }
          .right-copy { flex: 0.85; display: flex; flex-direction: column; gap: 16px; }
          .kicker { font-family: 'JetBrains Mono', monospace; font-size: 11px; font-weight: 700; color: #059669; letter-spacing: 0.08em; }
          .title-mix { font-family: 'Poppins', sans-serif; font-weight: 800; font-size: 40px; line-height: 1.08; color: #0f172a; letter-spacing: -0.03em; }
          .title-mix em { font-family: 'Playfair Display', serif; font-style: italic; font-weight: 700; color: #059669; }
          .feat-list { display: flex; flex-direction: column; gap: 10px; margin-top: 4px; }
          .feat-item { padding: 12px 16px; border-radius: 14px; background: #ffffff; border: 1.5px solid rgba(5,150,105,0.16); box-shadow: 0 8px 20px -8px rgba(6,78,59,0.10); display: flex; flex-direction: column; gap: 2px; }
          .feat-item strong { font-family: 'Poppins', sans-serif; font-size: 14px; color: #0f172a; }
          .feat-item span { font-size: 12px; color: #475569; }
        `,
        html: `
          <div class="left-screen">
            <div class="browser-frame rep-frame" id="a3-frame">
              <div class="browser-bar">
                <div class="dots"><span class="dot" style="background:#ef4444;"></span><span class="dot" style="background:#f59e0b;"></span><span class="dot" style="background:#10b981;"></span></div>
                <div class="url-pill">kashtrix.studio / reports · CTR × APV MATRIX</div>
                <div style="font-size:10px;font-weight:700;color:#059669;">SEO 87/100</div>
              </div>
              <div class="screen-viewport">
                <img id="a3-img" src="assets/screens/reports_light.png" alt="Kashtrix Reports" />
                <div class="vp-toast light" id="a3-toast"><span class="t-tag" id="a3-ttag"></span><span id="a3-ttxt"></span></div>
              </div>
            </div>
          </div>
          <div class="right-copy">
            <div class="kicker" id="a3-k">03 · YOUTUBE SEO &amp; DIAGNOSTICS</div>
            <h2 class="title-mix" id="a3-t">Stop Guessing.<br/><em>Grow Smarter.</em></h2>
            <div class="feat-list">
              <div class="feat-item" id="f3-1"><strong>🎯 Live CTR × APV Matrix</strong><span>Diagnoses Low Impressions, Packaging &amp; Retention instantly</span></div>
              <div class="feat-item" id="f3-2"><strong>💎 Hidden Gem Detector</strong><span>Spots high-watch-time videos ready for 1-click breakout</span></div>
              <div class="feat-item" id="f3-3"><strong>🛡️ 72h Over-Editing Guardrail</strong><span>Protects channels from resetting YouTube's test phase</span></div>
              <div class="feat-item" id="f3-4"><strong>⚡ 1-Click AI SEO Generator</strong><span>Highest-ranking Titles, Descriptions &amp; 20 Viral Tags</span></div>
            </div>
          </div>
          <div class="caption-strip on-light" id="cap-box"><span id="cap-text">Never guess why a video stalls — run live CTR × APV diagnostics.</span></div>
        `,
        script: `
          tl.from('#a3-frame', { opacity: 0, x: -46, rotateY: 7, duration: 0.8, ease: 'power3.out' }, 0.12);
          tl.from('#a3-k', { opacity: 0, y: 12, duration: 0.4 }, 0.2);
          tl.from('#a3-t', { opacity: 0, y: 20, duration: 0.55, ease: 'power3.out' }, 0.3);
          // Progressive audio-synced reveal + active spotlight border on each card as spoken!
          tl.from('#f3-1', { opacity: 0, x: 34, duration: 0.45, ease: 'back.out(1.3)' }, 1.2);
          tl.to('#f3-1', { borderColor: '#059669', scale: 1.03, backgroundColor: '#f0fdf4', duration: 0.35 }, 2.1);
          tl.to('#a3-img', { scale: 1.14, x: -16, y: -18, duration: 2.0, ease: 'power2.inOut' }, 2.2);

          tl.to('#f3-1', { scale: 1.0, backgroundColor: '#ffffff', borderColor: 'rgba(5,150,105,0.16)', duration: 0.3 }, 6.0);
          tl.from('#f3-2', { opacity: 0, x: 34, duration: 0.45, ease: 'back.out(1.3)' }, 6.2);
          tl.to('#f3-2', { borderColor: '#059669', scale: 1.03, backgroundColor: '#f0fdf4', duration: 0.35 }, 6.5);
          tl.to('#a3-img', { scale: 1.2, x: -24, y: -86, duration: 2.0, ease: 'power2.inOut' }, 6.4);

          tl.to('#f3-2', { scale: 1.0, backgroundColor: '#ffffff', borderColor: 'rgba(5,150,105,0.16)', duration: 0.3 }, 9.8);
          tl.from('#f3-3', { opacity: 0, x: 34, duration: 0.45, ease: 'back.out(1.3)' }, 10.0);
          tl.to('#f3-3', { borderColor: '#d97706', scale: 1.03, backgroundColor: '#fffbeb', duration: 0.35 }, 10.3);
          tl.to('#a3-img', { scale: 1.18, x: -42, y: -120, duration: 2.0, ease: 'power2.inOut' }, 10.2);

          tl.to('#f3-3', { scale: 1.0, backgroundColor: '#ffffff', borderColor: 'rgba(5,150,105,0.16)', duration: 0.3 }, 13.0);
          tl.from('#f3-4', { opacity: 0, x: 34, duration: 0.45, ease: 'back.out(1.3)' }, 13.1);
          tl.to('#f3-4', { borderColor: '#059669', scale: 1.03, backgroundColor: '#f0fdf4', duration: 0.35 }, 13.4);
          tl.to('#a3-img', { scale: 1.04, x: 0, y: 0, duration: 2.0, ease: 'power2.out' }, 15.2);
          ${vpToastSwapJs('#a3-toast', '#a3-ttag', '#a3-ttxt', [
            { t: 2.0, tag: 'CTR × APV', text: 'Real diagnostic health score on every synced upload', bg: '#dcfce7', fg: '#15803d' },
            { t: 6.4, tag: 'HIDDEN GEM', text: 'Flags high-retention sleepers ready to break out', bg: '#dbeafe', fg: '#1d4ed8' },
            { t: 10.2, tag: 'GUARDRAIL', text: '72-hour lock prevents over-editing algorithm resets', bg: '#fef3c7', fg: '#b45309' },
            { t: 13.3, tag: 'AI SEO', text: '1-click titles, descriptions & 20 viral ranking tags', bg: '#dcfce7', fg: '#15803d' },
          ])}
          ${captionAnimJs([
            { t: 6.2, text: 'Spot hidden gems & prevent over-editing penalties automatically.' },
            { t: 12.8, text: 'Generate high-ranking SEO titles, descriptions & viral tags.' },
          ])}
        `,
      };

    // =========================================================================
    // ACT 04 (18.80s) — Exact v2 Dark Cinema Video Editor + Synced Chip Beats
    // Spoken:
    //   0.4s: "Need studio-grade edits in minutes? Launch the built-in Video Editor Studio."
    //   5.0s: "Cut on an unlimited multi-track timeline with zero-gap cross dissolves,"
    //   9.6s: "RGB color wheels, adjustment layers, smooth optical slow-motion, speed ramp curves,"
    //  14.4s: "and autonomous AI auto-editing with synced kinetic captions."
    // =========================================================================
    case 'act_04':
      return {
        screens: ['editor_dark.png'],
        style: `
          #root { background: radial-gradient(circle at 20% 10%, #1e1b4b 0%, #090b12 58%, #04060b 100%); color: #f8fafc; padding: 34px 52px 76px; display: flex; flex-direction: column; gap: 18px; }
          .hdr { display: flex; align-items: flex-end; justify-content: space-between; gap: 20px; }
          .h-left { display: flex; flex-direction: column; gap: 4px; }
          .tag { font-family: 'JetBrains Mono', monospace; font-size: 11px; font-weight: 700; color: #38bdf8; letter-spacing: 0.08em; }
          .h-title { font-family: 'Space Grotesk', sans-serif; font-weight: 700; font-size: 40px; letter-spacing: -0.03em; color: #ffffff; }
          .chips { display: flex; gap: 8px; flex-wrap: wrap; justify-content: flex-end; }
          .chip { font-family: 'JetBrains Mono', monospace; font-size: 11px; font-weight: 600; padding: 6px 12px; border-radius: 999px; background: rgba(99,102,241,0.16); border: 1px solid rgba(129,140,248,0.35); color: #e0e7ff; }
          .stage { flex: 1; min-height: 0; perspective: 1500px; display: flex; align-items: center; }
          .ed-frame { width: 100%; height: 100%; }
        `,
        html: `
          <div class="hdr">
            <div class="h-left">
              <span class="tag" id="a4-tag">04 · PREMIERE-STYLE NON-LINEAR STUDIO</span>
              <h2 class="h-title" id="a4-h">Built-In Video Editor Studio</h2>
            </div>
            <div class="chips" id="a4-chips">
              <span class="chip" id="ec-1">Unlimited Tracks</span>
              <span class="chip" id="ec-2">Speed Curve Ramps</span>
              <span class="chip" id="ec-3">RGB Color Wheels</span>
              <span class="chip" id="ec-4">AI Auto-Edit</span>
            </div>
          </div>
          <div class="stage">
            <div class="browser-frame dark ed-frame" id="a4-frame">
              <div class="browser-bar">
                <div class="dots"><span class="dot" style="background:#ef4444;"></span><span class="dot" style="background:#f59e0b;"></span><span class="dot" style="background:#10b981;"></span></div>
                <div class="url-pill">kashtrix.studio / editor · 4K 60FPS MULTI-TRACK NLE</div>
                <div style="font-size:10px;font-weight:700;color:#38bdf8;">⚡ SPEED CURVES</div>
              </div>
              <div class="screen-viewport">
                <img id="a4-img" src="assets/screens/editor_dark.png" alt="Kashtrix Video Editor Studio" />
                <div class="vp-toast dark" id="a4-toast"><span class="t-tag" id="a4-ttag"></span><span id="a4-ttxt"></span></div>
              </div>
            </div>
          </div>
          <div class="caption-strip on-dark" id="cap-box"><span id="cap-text">Need studio-grade edits in minutes? Open Video Editor Studio.</span></div>
        `,
        script: `
          tl.from('#a4-tag', { opacity: 0, y: 12, duration: 0.35 }, 0.05);
          tl.from('#a4-h', { opacity: 0, y: 18, duration: 0.5, ease: 'power3.out' }, 0.15);
          tl.from('#a4-chips .chip', { opacity: 0, y: 12, stagger: 0.1, duration: 0.35 }, 0.35);
          tl.from('#a4-frame', { opacity: 0, scale: 0.94, y: 34, duration: 0.8, ease: 'power3.out' }, 0.2);
          // Audio-synced highlight pulse on chips + smooth viewport pans
          tl.to('#ec-1', { backgroundColor: '#4f46e5', borderColor: '#a5b4fc', scale: 1.07, duration: 0.3 }, 4.9);
          tl.to('#a4-img', { scale: 1.15, x: -24, y: -76, duration: 2.0, ease: 'power2.inOut' }, 5.1);

          tl.to('#ec-1', { backgroundColor: 'rgba(99,102,241,0.16)', scale: 1.0, duration: 0.25 }, 9.2);
          tl.to('#ec-3', { backgroundColor: '#0284c7', borderColor: '#7dd3fc', scale: 1.07, duration: 0.3 }, 9.4);
          tl.to('#a4-img', { scale: 1.22, x: -135, y: -22, duration: 2.0, ease: 'power2.inOut' }, 9.5);

          tl.to('#ec-3', { backgroundColor: 'rgba(99,102,241,0.16)', scale: 1.0, duration: 0.25 }, 11.9);
          tl.to('#ec-2', { backgroundColor: '#e11d72', borderColor: '#f9a8d4', scale: 1.07, duration: 0.3 }, 12.1);

          tl.to('#ec-2', { backgroundColor: 'rgba(99,102,241,0.16)', scale: 1.0, duration: 0.25 }, 14.3);
          tl.to('#ec-4', { backgroundColor: '#059669', borderColor: '#6ee7b7', scale: 1.08, duration: 0.3 }, 14.5);
          tl.to('#a4-img', { scale: 1.05, x: 0, y: 0, duration: 2.0, ease: 'power2.out' }, 15.0);
          ${vpToastSwapJs('#a4-toast', '#a4-ttag', '#a4-ttxt', [
            { t: 5.0, tag: 'MULTI-TRACK', text: 'Zero-gap cross dissolves, whip pans & zoom blurs', bg: '#4f46e5', fg: '#ffffff' },
            { t: 9.5, tag: 'COLOR + SPEED', text: 'RGB color wheels, LUTs & 0.15x–8x optical speed ramps', bg: '#0284c7', fg: '#ffffff' },
            { t: 14.4, tag: 'AI AUTO-EDIT', text: 'Beat-synced montage cuts, PiP, B&W & SFX in 1 click', bg: '#059669', fg: '#ffffff' },
          ])}
          ${captionAnimJs([
            { t: 4.9, text: 'Unlimited multi-track timeline with zero-gap cross dissolves.' },
            { t: 9.4, text: 'RGB color wheels, adjustment layers & smooth optical slo-mo curves.' },
            { t: 14.2, text: 'Autonomous AI Auto-Edit with synced kinetic word captions.' },
          ])}
        `,
      };

    // =========================================================================
    // ACT 05 (21.90s) — Exact v2 Soft Lavender AI Motion Studio + Count-Up & Active Skill Beats
    // Spoken:
    //   0.4s: "Go even further with the AI Motion Studio. Turn one prompt into full animated films using 72 skills —"
    //   6.8s: "from After Effects kinetic typography and 3D WebGL glass product launches"
    //  12.2s: "to Swiss editorial grids and shadow-puppet storytelling."
    //  16.4s: "Or paste any YouTube URL to auto-clip viral vertical shorts instantly."
    // =========================================================================
    case 'act_05':
      return {
        screens: ['shorts_studio_light.png'],
        style: `
          #root { background: linear-gradient(135deg, #faf5ff 0%, #ffffff 50%, #fff7ed 100%); color: #1e1b4b; padding: 40px 52px 78px; display: flex; align-items: center; gap: 36px; }
          .left-copy { flex: 0.85; display: flex; flex-direction: column; gap: 14px; }
          .kicker { font-family: 'JetBrains Mono', monospace; font-size: 11px; font-weight: 700; color: #7c3aed; letter-spacing: 0.08em; }
          .big-num { font-family: 'Syne', sans-serif; font-weight: 800; font-size: 76px; line-height: 0.92; color: #7c3aed; letter-spacing: -0.04em; }
          .h-sub { font-family: 'Poppins', sans-serif; font-weight: 800; font-size: 32px; line-height: 1.12; color: #0f172a; }
          .curs { font-family: 'Caveat', cursive; font-weight: 700; font-size: 34px; color: #ea580c; }
          .skill-pills { display: flex; flex-wrap: wrap; gap: 8px; margin-top: 6px; }
          .sp { padding: 7px 12px; border-radius: 10px; background: #ffffff; border: 1.5px solid #e9d5ff; font-family: 'Poppins', sans-serif; font-size: 12px; font-weight: 600; color: #4c1d95; box-shadow: 0 4px 12px rgba(124,58,237,0.07); }
          .right-screen { flex: 1.35; height: 100%; perspective: 1400px; display: flex; align-items: center; }
          .st-frame { width: 100%; height: 96%; }
        `,
        html: `
          <div class="left-copy">
            <span class="kicker" id="a5-k">05 · AI MOTION &amp; SHORTS STUDIO</span>
            <div class="big-num" id="a5-num">0</div>
            <h2 class="h-sub" id="a5-h">Visual Motion Skills.<br/>One Prompt.</h2>
            <div class="curs" id="a5-c">From 3D WebGL to Puppet Theatre!</div>
            <div class="skill-pills" id="a5-pills">
              <span class="sp" id="sk-1">AE Kinetic Type</span>
              <span class="sp" id="sk-2">3D Glass WebGL</span>
              <span class="sp" id="sk-3">Zurich Swiss Grid</span>
              <span class="sp" id="sk-4">Indian Puppet Studio</span>
              <span class="sp" id="sk-5">9:16 URL Multi-Clipper</span>
              <span class="sp" id="sk-6">10 Python Audio Worlds</span>
            </div>
          </div>
          <div class="right-screen">
            <div class="browser-frame st-frame" id="a5-frame">
              <div class="browser-bar">
                <div class="dots"><span class="dot" style="background:#ef4444;"></span><span class="dot" style="background:#f59e0b;"></span><span class="dot" style="background:#10b981;"></span></div>
                <div class="url-pill">kashtrix.studio / shorts-studio · 72 VERIFIED SKILLS</div>
                <div style="font-size:10px;font-weight:700;color:#7c3aed;">LIVE GIF PREVIEWS</div>
              </div>
              <div class="screen-viewport">
                <img id="a5-img" src="assets/screens/shorts_studio_light.png" alt="Kashtrix AI Motion Studio" />
                <div class="vp-toast light" id="a5-toast"><span class="t-tag" id="a5-ttag"></span><span id="a5-ttxt"></span></div>
              </div>
            </div>
          </div>
          <div class="caption-strip on-light" id="cap-box"><span id="cap-text">Turn one prompt into animated films across 72 visual skills.</span></div>
        `,
        script: `
          const cnt = { v: 0 };
          tl.from('#a5-k', { opacity: 0, y: 10, duration: 0.35 }, 0.05);
          tl.to(cnt, {
            v: 72, duration: 1.4, ease: 'power3.out',
            onUpdate: () => { const el = document.getElementById('a5-num'); if (el) el.textContent = String(Math.round(cnt.v)); }
          }, 0.15);
          tl.from('#a5-h', { opacity: 0, y: 18, duration: 0.5, ease: 'power3.out' }, 0.35);
          tl.from('#a5-c', { opacity: 0, x: -20, duration: 0.5 }, 0.6);
          tl.from('#a5-pills .sp', { opacity: 0, y: 14, stagger: 0.12, duration: 0.4 }, 0.8);
          tl.from('#a5-frame', { opacity: 0, x: 52, rotateY: -7, duration: 0.8, ease: 'power3.out' }, 0.25);
          // Audio-synced highlight on each skill group + viewport pan!
          tl.to('#sk-1, #sk-2', { backgroundColor: '#7c3aed', color: '#ffffff', scale: 1.06, duration: 0.3 }, 6.8);
          tl.to('#a5-img', { scale: 1.18, x: -10, y: -38, duration: 2.0, ease: 'power2.inOut' }, 6.8);

          tl.to('#sk-1, #sk-2', { backgroundColor: '#ffffff', color: '#4c1d95', scale: 1.0, duration: 0.25 }, 12.0);
          tl.to('#sk-3, #sk-4, #sk-6', { backgroundColor: '#ea580c', color: '#ffffff', scale: 1.06, duration: 0.3 }, 12.2);
          tl.to('#a5-img', { scale: 1.2, x: -45, y: -70, duration: 2.0, ease: 'power2.inOut' }, 12.2);

          tl.to('#sk-3, #sk-4, #sk-6', { backgroundColor: '#ffffff', color: '#4c1d95', scale: 1.0, duration: 0.25 }, 16.2);
          tl.to('#sk-5', { backgroundColor: '#dc2626', color: '#ffffff', scale: 1.07, duration: 0.3 }, 16.5);
          tl.to('#a5-img', { scale: 1.04, x: 0, y: 0, duration: 2.0, ease: 'power2.out' }, 17.5);
          ${vpToastSwapJs('#a5-toast', '#a5-ttag', '#a5-ttxt', [
            { t: 2.2, tag: '72 SKILLS', text: 'Searchable library with live animated GIF samples', bg: '#ede9fe', fg: '#6d28d9' },
            { t: 6.9, tag: 'AE + 3D', text: 'Kinetic typography & Three.js WebGL glass launches', bg: '#ede9fe', fg: '#6d28d9' },
            { t: 12.2, tag: 'STORY + AUDIO', text: 'Swiss grids, puppet theatre & 10 Python audio worlds', bg: '#ffedd5', fg: '#c2410c' },
            { t: 16.5, tag: 'AUTO-CLIP', text: 'Paste any YouTube URL -> instant 9:16 viral shorts', bg: '#fee2e2', fg: '#dc2626' },
          ])}
          ${captionAnimJs([
            { t: 6.7, text: 'After Effects kinetic type & 3D WebGL glass launches.' },
            { t: 12.1, text: 'Swiss editorial grids & shadow-puppet storytelling.' },
            { t: 16.3, text: 'Or paste any YouTube URL to auto-clip viral 9:16 shorts.' },
          ])}
        `,
      };

    // =========================================================================
    // ACT 06 (16.64s) — Exact v2 Mint Teal Dual Screenshots + Spotlight Alternating Focus
    // Spoken:
    //   0.4s: "Never run out of winning content. Script & Flow Lab generates channel-tuned viral hooks..."
    //   8.2s: "Then send any video straight to the Smart Uploader — AI auto-fills metadata & auto-posts..."
    // =========================================================================
    case 'act_06':
      return {
        screens: ['script_lab_light.png', 'upload_light.png'],
        style: `
          #root { background: linear-gradient(135deg, #f0fdfa 0%, #ffffff 55%, #eff6ff 100%); color: #134e4a; padding: 34px 52px 76px; display: flex; flex-direction: column; gap: 18px; }
          .top-row { display: flex; align-items: flex-end; justify-content: space-between; gap: 20px; }
          .kicker { font-family: 'JetBrains Mono', monospace; font-size: 11px; font-weight: 700; color: #0d9488; letter-spacing: 0.08em; }
          .h-title { font-family: 'Poppins', sans-serif; font-weight: 900; font-size: 38px; letter-spacing: -0.03em; color: #0f172a; }
          .h-title span { color: #0d9488; }
          .sched-pills { display: flex; gap: 8px; }
          .sp-b { padding: 6px 12px; border-radius: 999px; font-family: 'JetBrains Mono', monospace; font-size: 11px; font-weight: 700; background: #ffffff; border: 1.5px solid #99f6e4; color: #0f766e; }
          .dual-grid { flex: 1; min-height: 0; display: grid; grid-template-columns: 1fr 1fr; gap: 24px; }
          .card-col { display: flex; flex-direction: column; gap: 8px; min-height: 0; }
          .sub-lbl { font-family: 'Poppins', sans-serif; font-weight: 700; font-size: 14px; color: #0f172a; display: flex; align-items: center; justify-content: space-between; }
          .sub-lbl span { font-family: 'JetBrains Mono', monospace; font-size: 10px; color: #ea580c; }
          .mini-frame { flex: 1; min-height: 0; }
        `,
        html: `
          <div class="top-row">
            <div>
              <div class="kicker" id="a6-k">06 · VIRAL IDEAS TO SCHEDULED PUBLISHING</div>
              <h2 class="h-title" id="a6-h">Script Lab <span>+ Smart Auto-Poster</span></h2>
            </div>
            <div class="sched-pills" id="a6-p">
              <span class="sp-b" id="pb-1">YT ✓</span>
              <span class="sp-b" id="pb-2">IG ✓</span>
              <span class="sp-b" id="pb-3">FB ✓</span>
              <span class="sp-b" id="pb-4">TT ✓</span>
            </div>
          </div>
          <div class="dual-grid">
            <div class="card-col" id="a6-c1">
              <div class="sub-lbl">1. Channel-Tuned Viral Hooks &amp; Scripts <span>SCRIPT &amp; FLOW LAB</span></div>
              <div class="browser-frame mini-frame" id="a6-f1">
                <div class="browser-bar">
                  <div class="dots"><span class="dot" style="background:#ef4444;"></span><span class="dot" style="background:#f59e0b;"></span><span class="dot" style="background:#10b981;"></span></div>
                  <div class="url-pill">kashtrix.studio / script-lab</div>
                  <div style="width:24px;"></div>
                </div>
                <div class="screen-viewport">
                  <img id="a6-i1" src="assets/screens/script_lab_light.png" alt="Script Lab" />
                  <div class="vp-toast light" id="a6-t1"><span class="t-tag" style="background:#ccfbf1;color:#0f766e;">HOOK LAB</span><span>Fresh viral ideas tailored to your niche</span></div>
                </div>
              </div>
            </div>
            <div class="card-col" id="a6-c2">
              <div class="sub-lbl">2. AI Metadata Auto-Fill &amp; Multi-Platform Queue <span>SMART SCHEDULER</span></div>
              <div class="browser-frame mini-frame" id="a6-f2">
                <div class="browser-bar">
                  <div class="dots"><span class="dot" style="background:#ef4444;"></span><span class="dot" style="background:#f59e0b;"></span><span class="dot" style="background:#10b981;"></span></div>
                  <div class="url-pill">kashtrix.studio / upload</div>
                  <div style="width:24px;"></div>
                </div>
                <div class="screen-viewport">
                  <img id="a6-i2" src="assets/screens/upload_light.png" alt="Smart Uploader" />
                  <div class="vp-toast light" id="a6-t2"><span class="t-tag" style="background:#dcfce7;color:#15803d;">AUTO-POST</span><span>AI titles, tags &amp; scheduled omni-publish</span></div>
                </div>
              </div>
            </div>
          </div>
          <div class="caption-strip on-light" id="cap-box"><span id="cap-text">Script &amp; Flow Lab writes channel-tuned viral hooks &amp; prompts.</span></div>
        `,
        script: `
          tl.from('#a6-k', { opacity: 0, y: 10, duration: 0.35 }, 0.05);
          tl.from('#a6-h', { opacity: 0, y: 16, duration: 0.45 }, 0.15);
          tl.from('#a6-p .sp-b', { opacity: 0, scale: 0.8, stagger: 0.1, duration: 0.35 }, 0.35);
          tl.from('#a6-c1', { opacity: 0, y: 34, duration: 0.65, ease: 'power3.out' }, 0.25);
          tl.from('#a6-c2', { opacity: 0, y: 34, duration: 0.65, ease: 'power3.out' }, 0.7);
          // Spotlight Left Pane during Script Lab narration
          tl.to('#a6-f1', { borderColor: '#0d9488', scale: 1.02, duration: 0.4 }, 1.5);
          tl.to('#a6-i1', { scale: 1.14, x: -16, y: -24, duration: 2.2, ease: 'power2.inOut' }, 1.6);
          tl.to('#a6-t1', { opacity: 1, y: 0, duration: 0.4, ease: 'back.out(1.4)' }, 2.0);
          // Spotlight Right Pane during Smart Uploader narration
          tl.to('#a6-f1', { borderColor: 'rgba(15,23,42,0.12)', scale: 1.0, duration: 0.35 }, 8.0);
          tl.to('#a6-i1', { scale: 1.02, x: 0, y: 0, duration: 1.0 }, 8.0);
          tl.to('#a6-f2', { borderColor: '#059669', scale: 1.02, duration: 0.4 }, 8.1);
          tl.to('#a6-i2', { scale: 1.16, x: -18, y: -30, duration: 2.2, ease: 'power2.inOut' }, 8.2);
          tl.to('#a6-t2', { opacity: 1, y: 0, duration: 0.4, ease: 'back.out(1.4)' }, 8.6);
          // Sequential platform check pop as scheduled auto-post is spoken
          tl.to('#pb-1', { backgroundColor: '#dc2626', color: '#fff', borderColor: '#dc2626', scale: 1.08, duration: 0.25 }, 11.4);
          tl.to('#pb-2', { backgroundColor: '#db2777', color: '#fff', borderColor: '#db2777', scale: 1.08, duration: 0.25 }, 11.9);
          tl.to('#pb-3', { backgroundColor: '#2563eb', color: '#fff', borderColor: '#2563eb', scale: 1.08, duration: 0.25 }, 12.4);
          tl.to('#pb-4', { backgroundColor: '#059669', color: '#fff', borderColor: '#059669', scale: 1.08, duration: 0.25 }, 12.9);
          ${captionAnimJs([
            { t: 7.9, text: 'Smart Uploader auto-fills your highest-ranking SEO metadata.' },
            { t: 11.8, text: 'Auto-post across YouTube, Instagram, Facebook & TikTok on schedule.' },
          ])}
        `,
      };

    // =========================================================================
    // ACT 07 (16.87s) — Exact v2 Luxury Ivory Comments & MCP Autopilot
    // Spoken:
    //   0.4s: "Track every win with live database reconciliation, daily snapshot deltas & 7-day forecasts."
    //   7.4s: "Let AI Comment Triage draft replies in your voice,"
    //  10.8s: "and connect custom MCP workflows to run your entire media operation on autopilot."
    // =========================================================================
    case 'act_07':
      return {
        screens: ['comments_light.png'],
        style: `
          #root { background: linear-gradient(135deg, #fafaf9 0%, #ffffff 55%, #fefce8 100%); color: #1c1917; padding: 40px 52px 78px; display: flex; align-items: center; gap: 36px; }
          .left-copy { flex: 0.9; display: flex; flex-direction: column; gap: 16px; }
          .kicker { font-family: 'JetBrains Mono', monospace; font-size: 11px; font-weight: 700; color: #b45309; letter-spacing: 0.08em; }
          .h-ed { font-family: 'Playfair Display', serif; font-weight: 700; font-size: 42px; line-height: 1.1; color: #1c1917; }
          .h-ed em { font-style: italic; color: #b45309; }
          .cards { display: flex; flex-direction: column; gap: 10px; }
          .card { padding: 14px 16px; border-radius: 14px; background: #ffffff; border: 1.5px solid #e7e5e4; box-shadow: 0 8px 20px -10px rgba(28,25,23,0.12); }
          .card-t { font-family: 'Poppins', sans-serif; font-weight: 700; font-size: 14px; color: #1c1917; margin-bottom: 3px; }
          .card-d { font-size: 12px; color: #57534e; }
          .flow-row { display: flex; align-items: center; gap: 8px; margin-top: 6px; }
          .node { padding: 6px 10px; border-radius: 8px; background: #1c1917; color: #fef3c7; font-family: 'JetBrains Mono', monospace; font-size: 10px; font-weight: 700; }
          .arrow { color: #b45309; font-weight: 800; font-size: 12px; }
          .right-screen { flex: 1.3; height: 100%; display: flex; align-items: center; }
          .cm-frame { width: 100%; height: 96%; }
        `,
        html: `
          <div class="left-copy">
            <span class="kicker" id="a7-k">07 · ANALYTICS, COMMENTS &amp; AUTOPILOT</span>
            <h2 class="h-ed" id="a7-h">Run Your Media Stack<br/><em>On Autopilot.</em></h2>
            <div class="cards">
              <div class="card" id="c7-1"><div class="card-t">📈 Live Reconciliation &amp; 7-Day Forecasts</div><div class="card-d">Daily snapshot deltas, before/after history &amp; deleted-video cleanup</div></div>
              <div class="card" id="c7-2"><div class="card-t">💬 AI Comment Triage in Your Voice</div><div class="card-d">Instant smart replies keeping every audience thread active 24/7</div></div>
              <div class="card" id="c7-3">
                <div class="card-t">🤖 Built-In MCP Server &amp; Workflows</div>
                <div class="flow-row">
                  <span class="node" id="nd-1">SYNC</span><span class="arrow">→</span>
                  <span class="node" id="nd-2">AI SEO</span><span class="arrow">→</span>
                  <span class="node" id="nd-3">RENDER</span><span class="arrow">→</span>
                  <span class="node" id="nd-4" style="background:#059669;color:#fff;">PUBLISH</span>
                </div>
              </div>
            </div>
          </div>
          <div class="right-screen">
            <div class="browser-frame cm-frame" id="a7-frame">
              <div class="browser-bar">
                <div class="dots"><span class="dot" style="background:#ef4444;"></span><span class="dot" style="background:#f59e0b;"></span><span class="dot" style="background:#10b981;"></span></div>
                <div class="url-pill">kashtrix.studio / comments · AI SMART REPLIES</div>
                <div style="font-size:10px;font-weight:700;color:#b45309;">MCP READY</div>
              </div>
              <div class="screen-viewport">
                <img id="a7-img" src="assets/screens/comments_light.png" alt="Kashtrix Comments & Automation" />
                <div class="vp-toast light" id="a7-toast"><span class="t-tag" id="a7-ttag"></span><span id="a7-ttxt"></span></div>
              </div>
            </div>
          </div>
          <div class="caption-strip on-light" id="cap-box"><span id="cap-text">Live database reconciliation, daily deltas &amp; 7-day forecasts.</span></div>
        `,
        script: `
          tl.from('#a7-k', { opacity: 0, y: 10, duration: 0.35 }, 0.05);
          tl.from('#a7-h', { opacity: 0, y: 18, duration: 0.5 }, 0.15);
          tl.from('#a7-frame', { opacity: 0, x: 46, duration: 0.8, ease: 'power3.out' }, 0.25);
          // Progressive audio-synced card spotlights
          tl.from('#c7-1', { opacity: 0, x: -28, duration: 0.45, ease: 'back.out(1.3)' }, 0.6);
          tl.to('#c7-1', { borderColor: '#b45309', scale: 1.03, backgroundColor: '#fffbeb', duration: 0.35 }, 1.1);
          tl.to('#a7-img', { scale: 1.12, x: -16, y: -18, duration: 2.0, ease: 'power2.inOut' }, 1.6);

          tl.to('#c7-1', { scale: 1.0, backgroundColor: '#ffffff', borderColor: '#e7e5e4', duration: 0.3 }, 7.0);
          tl.from('#c7-2', { opacity: 0, x: -28, duration: 0.45, ease: 'back.out(1.3)' }, 7.2);
          tl.to('#c7-2', { borderColor: '#b45309', scale: 1.03, backgroundColor: '#fffbeb', duration: 0.35 }, 7.5);
          tl.to('#a7-img', { scale: 1.18, x: -26, y: -62, duration: 2.0, ease: 'power2.inOut' }, 7.4);

          tl.to('#c7-2', { scale: 1.0, backgroundColor: '#ffffff', borderColor: '#e7e5e4', duration: 0.3 }, 10.6);
          tl.from('#c7-3', { opacity: 0, x: -28, duration: 0.45, ease: 'back.out(1.3)' }, 10.8);
          tl.to('#c7-3', { borderColor: '#059669', scale: 1.03, backgroundColor: '#f0fdf4', duration: 0.35 }, 11.1);
          // Animate MCP workflow node pulse sequence!
          tl.to('#nd-1', { scale: 1.14, backgroundColor: '#b45309', duration: 0.25, yoyo: true, repeat: 1 }, 11.8);
          tl.to('#nd-2', { scale: 1.14, backgroundColor: '#b45309', duration: 0.25, yoyo: true, repeat: 1 }, 12.5);
          tl.to('#nd-3', { scale: 1.14, backgroundColor: '#b45309', duration: 0.25, yoyo: true, repeat: 1 }, 13.2);
          tl.to('#nd-4', { scale: 1.16, duration: 0.3, yoyo: true, repeat: 1 }, 13.9);
          tl.to('#a7-img', { scale: 1.03, x: 0, y: 0, duration: 1.8, ease: 'power2.out' }, 14.0);
          ${vpToastSwapJs('#a7-toast', '#a7-ttag', '#a7-ttxt', [
            { t: 1.4, tag: 'LIVE SYNC', text: 'Auto-reconciles real views & purges deleted videos', bg: '#fef3c7', fg: '#b45309' },
            { t: 7.5, tag: 'AI REPLIES', text: 'Drafts authentic replies across every social inbox', bg: '#dbeafe', fg: '#1d4ed8' },
            { t: 11.1, tag: 'MCP API', text: 'Hands-free agent workflows & scheduled automation', bg: '#dcfce7', fg: '#15803d' },
          ])}
          ${captionAnimJs([
            { t: 7.2, text: 'AI Comment Triage drafts replies in your exact creator voice.' },
            { t: 10.8, text: 'Connect MCP workflows to run your entire operation on autopilot.' },
          ])}
        `,
      };

    // =========================================================================
    // ACT 08 (12.37s) — Exact v2 Multi-Palette Flash Cuts -> Brand Finale
    // =========================================================================
    case 'act_08':
    default:
      return {
        screens: [],
        style: `
          #root { background: #090b12; color: #ffffff; }
          .flash-stage { position: absolute; inset: 0; display: flex; align-items: center; justify-content: center; flex-direction: column; gap: 10px; z-index: 20; }
          .flash-word { font-family: 'Syne', sans-serif; font-weight: 800; font-size: 132px; letter-spacing: -0.04em; line-height: 1; }
          .flash-idx { font-family: 'JetBrains Mono', monospace; font-size: 14px; font-weight: 700; letter-spacing: 0.15em; }
          .hero-finale { position: absolute; inset: 0; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 18px; background: radial-gradient(circle at 50% 35%, #1e1b4b 0%, #090b12 68%); opacity: 0; z-index: 10; padding: 48px; }
          .pre-pill { font-family: 'JetBrains Mono', monospace; font-size: 12px; font-weight: 700; letter-spacing: 0.14em; color: #a5b4fc; padding: 6px 14px; border-radius: 999px; border: 1px solid rgba(165,180,252,0.3); background: rgba(79,70,229,0.14); }
          .brand-mark { font-family: 'Poppins', sans-serif; font-weight: 900; font-size: 118px; letter-spacing: -0.04em; line-height: 0.98; color: #ffffff; }
          .brand-mark span { color: #f43f5e; }
          .brand-curs { font-family: 'Caveat', cursive; font-weight: 700; font-size: 52px; color: #fbbf24; }
          .brand-sub { font-family: 'JetBrains Mono', monospace; font-size: 13px; letter-spacing: 0.14em; color: #94a3b8; text-align: center; }
          .cta-btn { margin-top: 10px; padding: 16px 38px; border-radius: 999px; background: linear-gradient(90deg, #4f46e5, #e11d72); color: #ffffff; font-family: 'Poppins', sans-serif; font-weight: 800; font-size: 20px; box-shadow: 0 18px 45px rgba(225,29,72,0.38); }
        `,
        html: `
          <div class="flash-stage" id="f-stage" style="background:#fff1f2;color:#0f172a;">
            <div class="flash-idx" id="f-idx" style="color:#e11d48;">01 // AUTOMATION</div>
            <div class="flash-word" id="f-word">AUTOMATE.</div>
          </div>
          <div class="hero-finale" id="finale">
            <div class="pre-pill" id="b-pre">ONE PLATFORM · ZERO BOTTLENECKS · UNLIMITED SPEED</div>
            <div class="brand-mark" id="b-mark">KASH<span>TRIX</span></div>
            <div class="brand-curs" id="b-curs">Create without limits.</div>
            <div class="brand-sub" id="b-sub">YOUTUBE  ·  INSTAGRAM  ·  FACEBOOK  ·  TIKTOK  ·  PRO EDITOR  ·  72 AI SKILLS</div>
            <div class="cta-btn" id="b-cta">Power Your Studio Today →</div>
          </div>
        `,
        script: `
          const cuts = [
            { t: 0.0,  w: 'AUTOMATE.', idx: '01 // OMNI-CHANNEL', bg: '#fff1f2', fg: '#0f172a', acc: '#e11d48' },
            { t: 0.62, w: 'OPTIMIZE.', idx: '02 // YOUTUBE SEO', bg: '#2563eb', fg: '#ffffff', acc: '#bfdbfe' },
            { t: 1.24, w: 'EDIT.',     idx: '03 // PRO STUDIO',  bg: '#ecfdf5', fg: '#064e3b', acc: '#059669' },
            { t: 1.86, w: 'PUBLISH.',  idx: '04 // AUTO-POST',   bg: '#7c3aed', fg: '#ffffff', acc: '#ddd6fe' },
            { t: 2.48, w: 'SCALE.',    idx: '05 // 24/7 GROWTH', bg: '#0f172a', fg: '#fbbf24', acc: '#f43f5e' },
          ];
          cuts.forEach((c) => {
            tl.call(() => {
              const st = document.getElementById('f-stage');
              const wd = document.getElementById('f-word');
              const ix = document.getElementById('f-idx');
              if (st) { st.style.background = c.bg; st.style.color = c.fg; }
              if (wd) wd.textContent = c.w;
              if (ix) { ix.textContent = c.idx; ix.style.color = c.acc; }
            }, null, c.t);
            tl.fromTo('#f-word', { scale: 1.22, opacity: 0.6 }, { scale: 1.0, opacity: 1, duration: 0.24, ease: 'power3.out' }, c.t);
          });
          tl.to('#f-stage', { opacity: 0, scale: 1.08, duration: 0.45, ease: 'power3.in' }, 3.15);
          tl.to('#finale', { opacity: 1, duration: 0.55, ease: 'power3.out' }, 3.35);
          tl.from('#b-pre', { y: -14, opacity: 0, duration: 0.5 }, 3.55);
          tl.from('#b-mark', { y: 38, scale: 0.9, opacity: 0, duration: 0.7, ease: 'back.out(1.4)' }, 4.65);
          tl.from('#b-curs', { y: 20, opacity: 0, duration: 0.6, ease: 'power3.out' }, 5.65);
          tl.from('#b-sub', { y: 14, opacity: 0, duration: 0.5 }, 6.3);
          tl.from('#b-cta', { y: 24, scale: 0.9, opacity: 0, duration: 0.6, ease: 'back.out(1.5)' }, 6.9);
          tl.to('#b-cta', { scale: 1.04, duration: 0.8, yoyo: true, repeat: 2, ease: 'sine.inOut' }, 8.0);
        `,
      };
  }
}

function copyDirSync(src, dest) {
  fs.mkdirSync(dest, { recursive: true });
  for (const entry of fs.readdirSync(src, { withFileTypes: true })) {
    const s = path.join(src, entry.name);
    const d = path.join(dest, entry.name);
    if (entry.isDirectory()) copyDirSync(s, d);
    else fs.copyFileSync(s, d);
  }
}

function buildActHtml(act) {
  const dur = Number(act.sceneDuration || 15);
  const spec = getActSpec(act);
  const progColorMap = {
    act_02: '#2563eb',
    act_03: '#059669',
    act_04: '#38bdf8',
    act_05: '#7c3aed',
    act_06: '#0d9488',
    act_07: '#b45309',
  };
  const barColor = progColorMap[act.id] || '#4f46e5';
  const htmlWithBar = spec.html.replace(
    /(<div class="browser-bar">[\s\S]*?)(<\/div>\s*<div class="screen-viewport">)/g,
    `$1<div class="bar-prog" style="background:${barColor};"></div>$2`
  );
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8" />
<link rel="stylesheet" href="assets/fonts/fonts.css" />
<style>
${BASE_CSS}
${spec.style}
</style>
<script src="assets/gsap.min.js"></script>
</head>
<body>
<div id="root" data-composition-id="scene" data-start="0" data-duration="${dur}" data-width="${W}" data-height="${H}">
${htmlWithBar}
</div>
<script>
const tl = gsap.timeline({ paused: true });
tl.to('.bar-prog', { width: '100%', duration: ${dur}, ease: 'none' }, 0);
${spec.script}
tl.set({}, {}, ${dur});
window.__timelines = { scene: tl };
tl.progress(0);
</script>
</body>
</html>`;
}

async function renderOneAct(act) {
  const actWorkDir = path.join(tmpDir, act.id);
  const assetsDir = path.join(actWorkDir, 'assets');
  fs.mkdirSync(assetsDir, { recursive: true });
  fs.copyFileSync(gsapSrc, path.join(assetsDir, 'gsap.min.js'));
  copyDirSync(fontsDir, path.join(assetsDir, 'fonts'));

  const spec = getActSpec(act);
  if (spec.screens.length) {
    const scDest = path.join(assetsDir, 'screens');
    fs.mkdirSync(scDest, { recursive: true });
    for (const sc of spec.screens) {
      const srcFile = path.join(screensDir, sc);
      if (fs.existsSync(srcFile)) fs.copyFileSync(srcFile, path.join(scDest, sc));
    }
  }

  fs.writeFileSync(path.join(actWorkDir, 'index.html'), buildActHtml(act), 'utf8');
  const outMp4 = path.join(scenesOutDir, `${act.id}.mp4`);
  console.log(`Rendering v4 ${act.id} (${act.title}, ${act.sceneDuration}s)...`);
  await execFileAsync(
    process.execPath,
    [hyperframesBin, 'render', actWorkDir, '--output', outMp4, '--fps', '30', '--quality', 'high'],
    { maxBuffer: 25 * 1024 * 1024 }
  );
  console.log(`  DONE v4 ${act.id}.mp4`);
}

async function stitchAll(timeline) {
  const acts = timeline.acts;
  const masterWav = path.join(workRoot, 'master_audio.wav');
  const inputs = [];
  const filters = [];
  const transitions = ['fade', 'smoothleft', 'wipeleft', 'fade', 'smoothleft', 'circleopen', 'fade'];
  const trDur = 0.42;

  acts.forEach((act, i) => {
    const mp4 = path.join(scenesOutDir, `${act.id}.mp4`);
    inputs.push('-i', mp4);
    const pad = i < acts.length - 1 ? `,tpad=stop_mode=clone:stop_duration=${trDur.toFixed(3)}` : '';
    filters.push(`[${i}:v]fps=30,setsar=1,format=yuv420p,settb=1/30${pad}[v${i}]`);
  });

  const audioIdx = acts.length;
  inputs.push('-i', masterWav);

  let curLabel = '[v0]';
  let curDur = Number(acts[0].sceneDuration);
  for (let i = 1; i < acts.length; i++) {
    const tr = transitions[(i - 1) % transitions.length];
    const outLbl = i === acts.length - 1 ? '[vout]' : `[vx${i}]`;
    filters.push(`${curLabel}[v${i}]xfade=transition=${tr}:duration=${trDur.toFixed(3)}:offset=${curDur.toFixed(3)}${outLbl}`);
    curLabel = outLbl;
    curDur += Number(acts[i].sceneDuration);
  }

  console.log(`Stitching v4 ${acts.length} acts + clean ad audio -> ${finalMp4} (${timeline.totalDuration}s)...`);
  await execFileAsync(
    'ffmpeg',
    [
      '-y',
      ...inputs,
      '-filter_complex', filters.join(';'),
      '-map', '[vout]',
      '-map', `${audioIdx}:a`,
      '-t', String(timeline.totalDuration),
      '-c:v', 'libx264', '-preset', 'fast', '-crf', '19', '-pix_fmt', 'yuv420p', '-r', '30',
      '-af', 'loudnorm=I=-14:TP=-1.5:LRA=9',
      '-c:a', 'aac', '-b:a', '192k', '-ar', '44100',
      '-movflags', '+faststart',
      finalMp4,
    ],
    { maxBuffer: 25 * 1024 * 1024 }
  );

  await execFileAsync('ffmpeg', ['-y', '-ss', '19.0', '-i', finalMp4, '-frames:v', '1', '-q:v', '2', posterJpg]);
  console.log('KASHTRIX_V4_COMMERCIAL_SUCCESS ->', finalMp4);
}

async function main() {
  const tlPath = path.join(workRoot, 'timeline.json');
  const timeline = JSON.parse(fs.readFileSync(tlPath, 'utf8'));
  const mode = process.argv[2] || 'all';

  if (mode === 'batch1') {
    for (const act of timeline.acts.slice(0, 4)) await renderOneAct(act);
  } else if (mode === 'batch2') {
    for (const act of timeline.acts.slice(4, 8)) await renderOneAct(act);
  } else if (mode === 'stitch') {
    await stitchAll(timeline);
  } else {
    for (const act of timeline.acts) await renderOneAct(act);
    await stitchAll(timeline);
  }
}

main().catch((err) => {
  console.error('V4_RENDER_FAILED:', err.stderr || err.message || err);
  process.exit(1);
});
