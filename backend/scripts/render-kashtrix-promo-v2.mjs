#!/usr/bin/env node
/**
 * Renders Kashtrix Flagship 2-Minute Promotional Commercial v2:
 * - Built with REAL CSS Flexbox/Grid HTML + GSAP 3.15 (ZERO overlapping text!)
 * - 7 Real Designer Fonts (Poppins, Inter, Playfair Display Italic, Caveat Cursive, Space Grotesk, Syne, JetBrains Mono)
 * - 8 Distinct ui-ux-pro-max Color Systems (6 Bright Light/Pastel/Editorial + 2 Dark Studio)
 * - 7 REAL Live Authenticated Screenshots of our actual Kashtrix App inside 3D macOS showcase frames!
 * - Clean zero-echo-wash commercial audio with quiet ducked BGM + crisp ending echo on "Kashtrix"!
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
const screensDir = path.join(workRoot, 'screens');
const fontsDir = path.join(workRoot, 'fonts');
const scenesOutDir = path.join(workRoot, 'scenes');
const tmpDir = path.join(workRoot, '_hf_tmp');
const finalMp4 = path.resolve(backendRoot, 'uploads/shorts/kashtrix-omni-channel-promo-2min.mp4');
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
  transform-origin: top left;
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
.caption-strip.on-light {
  background: rgba(15, 23, 42, 0.92);
  color: #ffffff;
}
.caption-strip.on-dark {
  background: rgba(255, 255, 255, 0.94);
  color: #0f172a;
}
.mask-line { overflow: hidden; display: block; }
.mask-inner { display: inline-block; }
`;

function captionAnimJs(lines, dur) {
  const step = dur / lines.length;
  return lines
    .map(
      (txt, i) => `
    tl.to('#cap-box', { opacity: 0, y: 8, duration: 0.14 }, ${(i * step).toFixed(2)});
    tl.call(() => { const el = document.getElementById('cap-text'); if (el) el.textContent = ${JSON.stringify(txt)}; }, null, ${(i * step + 0.14).toFixed(2)});
    tl.to('#cap-box', { opacity: 1, y: 0, duration: 0.25, ease: 'power3.out' }, ${(i * step + 0.15).toFixed(2)});`
    )
    .join('\n');
}

function getActSpec(act) {
  const dur = Number(act.sceneDuration || 15);
  switch (act.id) {
    // =========================================================================
    // ACT 01 — BRIGHT PORCELAIN ROSE EDITORIAL HOOK (Poppins + Caveat Cursive!)
    // ui-ux-pro-max #15 Creator Economy (LIGHT MODE!)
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
          .col-right { flex: 0.9; z-index: 5; display: flex; flex-direction: column; gap: 16px; }
          .plat-card { display: flex; align-items: center; justify-content: space-between; padding: 18px 22px; border-radius: 18px; background: #ffffff; border: 1px solid rgba(15,23,42,0.08); box-shadow: 0 14px 34px -10px rgba(15,23,42,0.10); }
          .plat-left { display: flex; align-items: center; gap: 14px; }
          .plat-dot { width: 42px; height: 42px; border-radius: 12px; display: flex; align-items: center; justify-content: center; color: #fff; font-family: 'Poppins', sans-serif; font-weight: 800; font-size: 14px; }
          .plat-title { font-family: 'Poppins', sans-serif; font-weight: 700; font-size: 18px; color: #0f172a; }
          .plat-sub { font-size: 12px; color: #64748b; margin-top: 2px; }
          .plat-pill { font-family: 'JetBrains Mono', monospace; font-size: 11px; font-weight: 700; padding: 5px 12px; border-radius: 999px; }
        `,
        html: `
          <div class="bg-orb" style="width:420px;height:420px;background:#fda4af;top:-110px;left:-90px;"></div>
          <div class="bg-orb" style="width:380px;height:380px;background:#93c5fd;bottom:-120px;right:-60px;"></div>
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
          <div class="caption-strip on-light" id="cap-box"><span id="cap-text">Are you looking for complete social media automation?</span></div>
        `,
        script: `
          tl.from('#a1-kick', { opacity: 0, y: 18, duration: 0.45, ease: 'power3.out' }, 0.1);
          tl.from('#w1', { yPercent: 110, duration: 0.55, ease: 'power4.out' }, 0.3);
          tl.from('#w2', { yPercent: 110, duration: 0.55, ease: 'power4.out' }, 1.15);
          tl.from('#w3', { yPercent: 110, duration: 0.55, ease: 'power4.out' }, 2.0);
          tl.from('#a1-curs', { opacity: 0, y: 20, duration: 0.55, ease: 'power3.out' }, 2.7);
          tl.to('#curs-line', { strokeDashoffset: 0, duration: 0.8, ease: 'power2.out' }, 3.0);
          ['#pc1','#pc2','#pc3','#pc4'].forEach((id, i) => {
            tl.from(id, { opacity: 0, x: 56, scale: 0.95, duration: 0.55, ease: 'back.out(1.4)' }, 0.65 + i * 0.75);
          });
          // Subtle continuous float
          tl.to('.col-right', { y: -8, duration: ${(dur - 4).toFixed(2)}, ease: 'sine.inOut' }, 3.8);
          ${captionAnimJs([
            'Are you looking for complete social media automation?',
            'Pro video editing, smart auto-posting & YouTube SEO — in one studio.',
            'Stop juggling ten disconnected tools.'
          ], dur)}
        `,
      };

    // =========================================================================
    // ACT 02 — REAL LIVE DASHBOARD SCREENSHOT (SaaS Daylight Blue · Poppins + Inter)
    // ui-ux-pro-max #1 SaaS (LIGHT MODE!) — ZERO OVERLAP FLEXBOX!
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
          .kpi-chip { padding: 8px 14px; border-radius: 12px; background: #ffffff; border: 1px solid #dbeafe; box-shadow: 0 6px 18px rgba(37,99,235,0.08); font-size: 12px; font-weight: 700; color: #1e293b; display: flex; align-items: center; gap: 7px; }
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
              <div class="kpi-chip"><span style="color:#dc2626;">●</span> YouTube</div>
              <div class="kpi-chip"><span style="color:#db2777;">●</span> Instagram</div>
              <div class="kpi-chip"><span style="color:#2563eb;">●</span> Facebook</div>
              <div class="kpi-chip"><span style="color:#0d9488;">●</span> TikTok</div>
            </div>
          </div>
          <div class="stage-wrap">
            <div class="browser-frame dash-frame" id="a2-frame">
              <div class="browser-bar">
                <div class="dots"><span class="dot" style="background:#ef4444;"></span><span class="dot" style="background:#f59e0b;"></span><span class="dot" style="background:#10b981;"></span></div>
                <div class="url-pill">kashtrix.studio / overview · LIVE DATABASE SYNC</div>
                <div style="font-size:10px;font-weight:700;color:#10b981;">● LIVE</div>
              </div>
              <div class="screen-viewport">
                <img id="a2-img" src="assets/screens/dashboard_light.png" alt="Kashtrix Live Dashboard" />
              </div>
            </div>
          </div>
          <div class="caption-strip on-light" id="cap-box"><span id="cap-text">Meet Kashtrix — your unified omni-channel operating system.</span></div>
        `,
        script: `
          tl.from('#a2-b', { opacity: 0, y: 12, duration: 0.4 }, 0.05);
          tl.from('#a2-h', { opacity: 0, y: 20, duration: 0.5, ease: 'power3.out' }, 0.15);
          tl.from('#a2-pills .kpi-chip', { opacity: 0, y: 14, stagger: 0.1, duration: 0.4, ease: 'back.out(1.4)' }, 0.35);
          tl.from('#a2-frame', { opacity: 0, y: 46, rotateX: 8, scale: 0.94, duration: 0.85, ease: 'power3.out' }, 0.25);
          // Smooth documentary Ken Burns zoom onto real KPIs & charts inside live screenshot!
          tl.to('#a2-img', { scale: 1.14, x: -45, y: -12, duration: ${(dur - 2).toFixed(2)}, ease: 'sine.inOut' }, 1.6);
          ${captionAnimJs([
            'Meet Kashtrix — built for creators, agencies & brands.',
            'Connect YouTube, Instagram, Facebook & TikTok in one workspace.',
            'Sync live views, audience growth & channel health in one click.'
          ], dur)}
        `,
      };

    // =========================================================================
    // ACT 03 — REAL LIVE REPORTS & DIAGNOSTICS (Sage Ivory · Playfair Display Italic + Poppins)
    // ui-ux-pro-max #3 / #7 (LIGHT EDITORIAL!)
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
          .feat-item { padding: 12px 16px; border-radius: 14px; background: #ffffff; border: 1px solid rgba(5,150,105,0.18); box-shadow: 0 8px 20px -8px rgba(6,78,59,0.12); display: flex; flex-direction: column; gap: 2px; }
          .feat-item strong { font-family: 'Poppins', sans-serif; font-size: 14px; color: #0f172a; }
          .feat-item span { font-size: 12px; color: #475569; }
        `,
        html: `
          <div class="left-screen">
            <div class="browser-frame rep-frame" id="a3-frame">
              <div class="browser-bar">
                <div class="dots"><span class="dot" style="background:#ef4444;"></span><span class="dot" style="background:#f59e0b;"></span><span class="dot" style="background:#10b981;"></span></div>
                <div class="url-pill">kashtrix.studio / reports · CTR × APV MATRIX</div>
                <div style="font-size:10px;font-weight:700;color:#059669;">SEO 98/100</div>
              </div>
              <div class="screen-viewport">
                <img id="a3-img" src="assets/screens/reports_light.png" alt="Kashtrix Reports" />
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
          tl.from('#a3-frame', { opacity: 0, x: -48, rotateY: 8, duration: 0.85, ease: 'power3.out' }, 0.15);
          tl.from('#a3-k', { opacity: 0, y: 12, duration: 0.4 }, 0.25);
          tl.from('#a3-t', { opacity: 0, y: 20, duration: 0.55, ease: 'power3.out' }, 0.35);
          ['#f3-1','#f3-2','#f3-3','#f3-4'].forEach((id, i) => {
            tl.from(id, { opacity: 0, x: 34, duration: 0.45, ease: 'power3.out' }, 0.7 + i * 0.9);
          });
          tl.to('#a3-img', { scale: 1.18, y: -95, x: -24, duration: ${(dur - 2.2).toFixed(2)}, ease: 'sine.inOut' }, 1.6);
          ${captionAnimJs([
            'Run a live CTR × APV diagnostic matrix across every upload.',
            'Spot hidden gems & prevent over-editing penalties automatically.',
            'Generate high-ranking SEO titles, descriptions & viral tags.'
          ], dur)}
        `,
      };

    // =========================================================================
    // ACT 04 — REAL LIVE DARK-MODE VIDEO EDITOR STUDIO (Space Grotesk + JetBrains Mono)
    // ui-ux-pro-max #6 / #12 (DARK CINEMA CONTRAST ACT!)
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
              <span class="chip">Unlimited Tracks</span>
              <span class="chip">Speed Curve Ramps</span>
              <span class="chip">RGB Color Wheels</span>
              <span class="chip">AI Auto-Edit</span>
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
              </div>
            </div>
          </div>
          <div class="caption-strip on-dark" id="cap-box"><span id="cap-text">Cut on an unlimited multi-track timeline with zero-gap dissolves.</span></div>
        `,
        script: `
          tl.from('#a4-tag', { opacity: 0, y: 12, duration: 0.35 }, 0.05);
          tl.from('#a4-h', { opacity: 0, y: 18, duration: 0.5, ease: 'power3.out' }, 0.15);
          tl.from('#a4-chips .chip', { opacity: 0, y: 12, stagger: 0.12, duration: 0.38 }, 0.35);
          tl.from('#a4-frame', { opacity: 0, scale: 0.94, y: 36, duration: 0.8, ease: 'power3.out' }, 0.2);
          // Pan gently from inspector to multi-track timeline
          tl.to('#a4-img', { scale: 1.16, y: -90, x: -30, duration: ${(dur - 2).toFixed(2)}, ease: 'sine.inOut' }, 1.5);
          ${captionAnimJs([
            'Unlimited multi-track timeline with zero-gap cross dissolves.',
            'RGB color wheels, adjustment layers & smooth optical slo-mo curves.',
            'Autonomous AI Auto-Edit with synced kinetic word captions.'
          ], dur)}
        `,
      };

    // =========================================================================
    // ACT 05 — REAL LIVE AI MOTION STUDIO · 72 SKILLS (Soft Lavender + Syne + Caveat Cursive!)
    // ui-ux-pro-max #18 AI Platform (LIGHT PASTEL!)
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
          .sp { padding: 7px 12px; border-radius: 10px; background: #ffffff; border: 1px solid #e9d5ff; font-family: 'Poppins', sans-serif; font-size: 12px; font-weight: 600; color: #4c1d95; box-shadow: 0 4px 12px rgba(124,58,237,0.07); }
          .right-screen { flex: 1.35; height: 100%; perspective: 1400px; display: flex; align-items: center; }
          .st-frame { width: 100%; height: 96%; }
        `,
        html: `
          <div class="left-copy">
            <span class="kicker" id="a5-k">05 · AI MOTION &amp; SHORTS STUDIO</span>
            <div class="big-num" id="a5-num">72</div>
            <h2 class="h-sub" id="a5-h">Visual Motion Skills.<br/>One Prompt.</h2>
            <div class="curs" id="a5-c">From 3D WebGL to Puppet Theatre!</div>
            <div class="skill-pills" id="a5-pills">
              <span class="sp">AE Kinetic Type</span>
              <span class="sp">3D Glass WebGL</span>
              <span class="sp">Zurich Swiss Grid</span>
              <span class="sp">Indian Puppet Studio</span>
              <span class="sp">9:16 URL Multi-Clipper</span>
              <span class="sp">10 Python Audio Worlds</span>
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
              </div>
            </div>
          </div>
          <div class="caption-strip on-light" id="cap-box"><span id="cap-text">Turn one prompt into animated films using 72 visual skills.</span></div>
        `,
        script: `
          tl.from('#a5-k', { opacity: 0, y: 10, duration: 0.35 }, 0.05);
          tl.from('#a5-num', { opacity: 0, scale: 0.75, duration: 0.55, ease: 'back.out(1.6)' }, 0.15);
          tl.from('#a5-h', { opacity: 0, y: 18, duration: 0.5, ease: 'power3.out' }, 0.35);
          tl.from('#a5-c', { opacity: 0, x: -20, duration: 0.5 }, 0.55);
          tl.from('#a5-pills .sp', { opacity: 0, y: 14, stagger: 0.12, duration: 0.4 }, 0.8);
          tl.from('#a5-frame', { opacity: 0, x: 52, rotateY: -8, duration: 0.85, ease: 'power3.out' }, 0.25);
          tl.to('#a5-img', { scale: 1.15, x: -22, y: -42, duration: ${(dur - 2).toFixed(2)}, ease: 'sine.inOut' }, 1.6);
          ${captionAnimJs([
            'Turn one prompt into full animated films across 72 visual skills.',
            'AE kinetic type, 3D WebGL launches, Swiss grid & puppet theatre.',
            'Or paste any YouTube URL to auto-clip viral 9:16 vertical shorts.'
          ], dur)}
        `,
      };

    // =========================================================================
    // ACT 06 — DUAL REAL SCREENSHOTS: SCRIPT LAB + SMART AUTO-POSTER (Mint Teal Light!)
    // ui-ux-pro-max #16 Productivity Teal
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
          .sp-b { padding: 6px 12px; border-radius: 999px; font-family: 'JetBrains Mono', monospace; font-size: 11px; font-weight: 700; background: #ffffff; border: 1px solid #99f6e4; color: #0f766e; }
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
              <span class="sp-b">YT ✓</span>
              <span class="sp-b">IG ✓</span>
              <span class="sp-b">FB ✓</span>
              <span class="sp-b">TT ✓</span>
            </div>
          </div>
          <div class="dual-grid">
            <div class="card-col" id="a6-c1">
              <div class="sub-lbl">1. Channel-Tuned Viral Hooks &amp; Scripts <span>SCRIPT &amp; FLOW LAB</span></div>
              <div class="browser-frame mini-frame">
                <div class="browser-bar">
                  <div class="dots"><span class="dot" style="background:#ef4444;"></span><span class="dot" style="background:#f59e0b;"></span><span class="dot" style="background:#10b981;"></span></div>
                  <div class="url-pill">kashtrix.studio / script-lab</div>
                  <div style="width:24px;"></div>
                </div>
                <div class="screen-viewport"><img id="a6-i1" src="assets/screens/script_lab_light.png" alt="Script Lab" /></div>
              </div>
            </div>
            <div class="card-col" id="a6-c2">
              <div class="sub-lbl">2. AI Metadata Auto-Fill &amp; Multi-Platform Queue <span>SMART SCHEDULER</span></div>
              <div class="browser-frame mini-frame">
                <div class="browser-bar">
                  <div class="dots"><span class="dot" style="background:#ef4444;"></span><span class="dot" style="background:#f59e0b;"></span><span class="dot" style="background:#10b981;"></span></div>
                  <div class="url-pill">kashtrix.studio / upload</div>
                  <div style="width:24px;"></div>
                </div>
                <div class="screen-viewport"><img id="a6-i2" src="assets/screens/upload_light.png" alt="Smart Uploader" /></div>
              </div>
            </div>
          </div>
          <div class="caption-strip on-light" id="cap-box"><span id="cap-text">Script Lab writes channel-tuned viral hooks &amp; pacing beats.</span></div>
        `,
        script: `
          tl.from('#a6-k', { opacity: 0, y: 10, duration: 0.35 }, 0.05);
          tl.from('#a6-h', { opacity: 0, y: 16, duration: 0.45 }, 0.15);
          tl.from('#a6-p .sp-b', { opacity: 0, scale: 0.8, stagger: 0.1, duration: 0.35 }, 0.35);
          tl.from('#a6-c1', { opacity: 0, y: 36, duration: 0.7, ease: 'power3.out' }, 0.25);
          tl.from('#a6-c2', { opacity: 0, y: 36, duration: 0.7, ease: 'power3.out' }, 1.2);
          tl.to('#a6-i1', { scale: 1.12, y: -24, duration: ${(dur - 2).toFixed(2)}, ease: 'sine.inOut' }, 1.5);
          tl.to('#a6-i2', { scale: 1.12, y: -24, duration: ${(dur - 2).toFixed(2)}, ease: 'sine.inOut' }, 2.2);
          ${captionAnimJs([
            'Script & Flow Lab writes channel-tuned viral hooks & prompts.',
            'Smart Uploader auto-fills your highest-ranking SEO metadata.',
            'Auto-post across YouTube, Instagram, Facebook & TikTok on schedule.'
          ], dur)}
        `,
      };

    // =========================================================================
    // ACT 07 — REAL LIVE COMMENTS + AUTONOMOUS MCP WORKFLOWS (Luxury Ivory & Gold!)
    // ui-ux-pro-max #4 Luxury Editorial (WARM IVORY LIGHT!)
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
          .card { padding: 14px 16px; border-radius: 14px; background: #ffffff; border: 1px solid #e7e5e4; box-shadow: 0 8px 20px -10px rgba(28,25,23,0.12); }
          .card-t { font-family: 'Poppins', sans-serif; font-weight: 700; font-size: 14px; color: #1c1917; margin-bottom: 3px; }
          .card-d { font-size: 12px; color: #57534e; }
          .flow-row { display: flex; align-items: center; gap: 8px; margin-top: 4px; }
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
                  <span class="node">SYNC</span><span class="arrow">→</span>
                  <span class="node">AI SEO</span><span class="arrow">→</span>
                  <span class="node">RENDER</span><span class="arrow">→</span>
                  <span class="node" style="background:#059669;color:#fff;">PUBLISH</span>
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
              </div>
            </div>
          </div>
          <div class="caption-strip on-light" id="cap-box"><span id="cap-text">Track real daily progress with live deltas &amp; 7-day forecasts.</span></div>
        `,
        script: `
          tl.from('#a7-k', { opacity: 0, y: 10, duration: 0.35 }, 0.05);
          tl.from('#a7-h', { opacity: 0, y: 18, duration: 0.5 }, 0.15);
          ['#c7-1','#c7-2','#c7-3'].forEach((id, i) => {
            tl.from(id, { opacity: 0, x: -28, duration: 0.5, ease: 'power3.out' }, 0.55 + i * 1.1);
          });
          tl.from('#a7-frame', { opacity: 0, x: 48, duration: 0.8, ease: 'power3.out' }, 0.25);
          tl.to('#a7-img', { scale: 1.12, y: -32, duration: ${(dur - 2).toFixed(2)}, ease: 'sine.inOut' }, 1.5);
          ${captionAnimJs([
            'Live database reconciliation, daily deltas & 7-day forecasts.',
            'AI Comment Triage drafts replies in your exact creator voice.',
            'Connect MCP workflows to run your entire operation on autopilot.'
          ], dur)}
        `,
      };

    // =========================================================================
    // ACT 08 — MULTI-PALETTE FLASH MONTAGE -> REFINED BRAND FINALE (Poppins + Caveat Cursive!)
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
          .brand-mark { font-family: 'Poppins', sans-serif; font-weight: 900; font-size: 118px; letter-spacing: -0.04em; line-height: 0.98; color: #ffffff; }
          .brand-mark span { color: #f43f5e; }
          .brand-curs { font-family: 'Caveat', cursive; font-weight: 700; font-size: 52px; color: #fbbf24; }
          .brand-sub { font-family: 'JetBrains Mono', monospace; font-size: 13px; letter-spacing: 0.14em; color: #94a3b8; text-align: center; }
          .cta-btn { margin-top: 10px; padding: 16px 38px; border-radius: 999px; background: linear-gradient(90deg, #4f46e5, #e11d48); color: #ffffff; font-family: 'Poppins', sans-serif; font-weight: 800; font-size: 20px; box-shadow: 0 18px 45px rgba(225,29,72,0.38); }
        `,
        html: `
          <div class="flash-stage" id="f-stage" style="background:#fff1f2;color:#0f172a;">
            <div class="flash-idx" id="f-idx" style="color:#e11d48;">01 // AUTOMATION</div>
            <div class="flash-word" id="f-word">AUTOMATE.</div>
          </div>
          <div class="hero-finale" id="finale">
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
          tl.from('#b-mark', { y: 38, scale: 0.9, opacity: 0, duration: 0.7, ease: 'back.out(1.4)' }, 3.55);
          tl.from('#b-curs', { y: 20, opacity: 0, duration: 0.6, ease: 'power3.out' }, 4.15);
          tl.from('#b-sub', { y: 14, opacity: 0, duration: 0.5 }, 4.6);
          tl.from('#b-cta', { y: 24, scale: 0.9, opacity: 0, duration: 0.6, ease: 'back.out(1.5)' }, 5.0);
          tl.to('#b-cta', { scale: 1.04, duration: 0.8, yoyo: true, repeat: 3, ease: 'sine.inOut' }, 6.0);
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
${spec.html}
</div>
<script>
const tl = gsap.timeline({ paused: true });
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
  console.log(`Rendering v2 ${act.id} (${act.title}, ${act.sceneDuration}s)...`);
  await execFileAsync(
    process.execPath,
    [hyperframesBin, 'render', actWorkDir, '--output', outMp4, '--fps', '30', '--quality', 'high'],
    { maxBuffer: 25 * 1024 * 1024 }
  );
  console.log(`  DONE v2 ${act.id}.mp4`);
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

  console.log(`Stitching v2 ${acts.length} acts + clean ad audio -> ${finalMp4} (${timeline.totalDuration}s)...`);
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

  const thumbOut = path.resolve(backendRoot, 'uploads/shorts/kashtrix-omni-channel-promo-2min.jpg');
  await execFileAsync('ffmpeg', ['-y', '-ss', '16.5', '-i', finalMp4, '-frames:v', '1', '-q:v', '2', thumbOut]);
  console.log('KASHTRIX_V2_COMMERCIAL_SUCCESS ->', finalMp4);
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
  console.error('V2_RENDER_FAILED:', err.stderr || err.message || err);
  process.exit(1);
});
