#!/usr/bin/env node
/**
 * Renders Kashtrix Flagship 2-Minute Promotional Commercial v3 (BRAND NEW — never overwrites v2!):
 * - Output: backend/uploads/shorts/kashtrix-omni-channel-promo-v3.mp4
 * - Fixes v2's 10-15s static screenshot holds: EVERY 2.5s-3.8s voiceover phrase triggers
 *   a fresh kinetic typography beat, animated floating callout card, spotlight pan/zoom
 *   across real authenticated Kashtrix screenshots, animated progress/chart sweeps,
 *   or live SVG cursor clicks — ZERO static stretches anywhere!
 * - Uses 8 ui-ux-pro-max color systems (Light + Pastel + Editorial + Dark contrast),
 *   7 local designer fonts, and clean echo-free commercial audio + quiet ducked BGM.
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
const v2Root = path.resolve(backendRoot, 'uploads/shorts/kashtrix-promo-v2');
const v3Root = path.resolve(backendRoot, 'uploads/shorts/kashtrix-promo-v3');
const screensDir = path.join(v2Root, 'screens');
const fontsDir = path.join(v2Root, 'fonts');
const scenesOutDir = path.join(v3Root, 'scenes');
const tmpDir = path.join(v3Root, '_hf_tmp');
const finalMp4 = path.resolve(backendRoot, 'uploads/shorts/kashtrix-omni-channel-promo-v3.mp4');
const posterJpg = path.resolve(backendRoot, 'uploads/shorts/kashtrix-omni-channel-promo-v3.jpg');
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
  box-shadow: 0 26px 64px -16px rgba(15, 23, 42, 0.22), 0 8px 24px -8px rgba(15, 23, 42, 0.10);
  background: #ffffff;
}
.browser-frame.dark {
  border: 1px solid rgba(255, 255, 255, 0.16);
  box-shadow: 0 32px 80px -14px rgba(0, 0, 0, 0.72), 0 0 0 1px rgba(99, 102, 241, 0.25);
  background: #090b12;
}
.browser-bar {
  height: 28px;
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
.dot { width: 8px; height: 8px; border-radius: 99px; }
.url-pill {
  font-family: 'JetBrains Mono', monospace;
  font-size: 10px;
  padding: 2px 10px;
  border-radius: 99px;
  background: rgba(15, 23, 42, 0.06);
  color: #475569;
}
.browser-frame.dark .url-pill {
  background: rgba(255, 255, 255, 0.08);
  color: #94a3b8;
}
.screen-viewport {
  position: relative;
  overflow: hidden;
  width: 100%;
  height: calc(100% - 28px);
}
.screen-viewport img {
  width: 100%;
  height: 100%;
  object-fit: cover;
  object-position: top left;
  display: block;
  transform-origin: center center;
}
.caption-strip {
  position: absolute;
  bottom: 16px;
  left: 50%;
  transform: translateX(-50%);
  z-index: 50;
  padding: 8px 20px;
  border-radius: 999px;
  font-family: 'Poppins', sans-serif;
  font-weight: 600;
  font-size: 15px;
  letter-spacing: -0.01em;
  white-space: nowrap;
  box-shadow: 0 10px 30px rgba(15, 23, 42, 0.22);
}
.caption-strip.on-light { background: rgba(15, 23, 42, 0.92); color: #ffffff; }
.caption-strip.on-dark { background: rgba(255, 255, 255, 0.95); color: #0f172a; }
.mask-line { overflow: hidden; display: block; }
.mask-inner { display: inline-block; }

/* Animated Callout Banner / Voice-Synced Kinetic Card */
.beat-card {
  position: absolute;
  z-index: 35;
  border-radius: 14px;
  padding: 12px 16px;
  box-shadow: 0 18px 42px -12px rgba(15, 23, 42, 0.24);
  display: flex;
  align-items: center;
  gap: 12px;
  opacity: 0;
}
.beat-card.light { background: #ffffff; border: 1px solid rgba(15, 23, 42, 0.12); color: #0f172a; }
.beat-card.dark { background: #141724; border: 1px solid rgba(255, 255, 255, 0.16); color: #f8fafc; }
.beat-badge {
  font-family: 'JetBrains Mono', monospace;
  font-size: 11px;
  font-weight: 800;
  padding: 5px 10px;
  border-radius: 8px;
  shrink: 0;
}
.beat-title { font-family: 'Poppins', sans-serif; font-weight: 700; font-size: 14px; line-height: 1.2; }
.beat-sub { font-family: 'Inter', sans-serif; font-size: 11px; opacity: 0.78; margin-top: 2px; }

/* Progress Pill Top-Right */
.act-progress {
  position: absolute;
  top: 16px;
  right: 22px;
  z-index: 45;
  width: 140px;
  height: 4px;
  border-radius: 99px;
  background: rgba(148, 163, 184, 0.25);
  overflow: hidden;
}
.act-progress-fill {
  height: 100%;
  width: 0%;
  border-radius: 99px;
}
`;

function captionAnimJs(lines, dur) {
  const step = dur / lines.length;
  return lines
    .map(
      (txt, i) => `
    tl.to('#cap-box', { opacity: 0, y: 8, duration: 0.12 }, ${(i * step).toFixed(2)});
    tl.call(() => { const el = document.getElementById('cap-text'); if (el) el.textContent = ${JSON.stringify(txt)}; }, null, ${(i * step + 0.12).toFixed(2)});
    tl.to('#cap-box', { opacity: 1, y: 0, duration: 0.22, ease: 'power3.out' }, ${(i * step + 0.13).toFixed(2)});`
    )
    .join('\n');
}

function getActSpec(act) {
  const dur = Number(act.sceneDuration || 15);
  switch (act.id) {
    // =========================================================================
    // ACT 01 (12.59s) — 4 Voice-Synced Kinetic Beats (every ~3.0s!)
    // =========================================================================
    case 'act_01':
      return {
        screens: [],
        style: `
          #root { background: linear-gradient(135deg, #fff1f2 0%, #ffffff 52%, #eff6ff 100%); color: #0f172a; display: flex; align-items: center; padding: 54px 68px 82px; gap: 48px; }
          .bg-orb { position: absolute; border-radius: 999px; filter: blur(68px); opacity: 0.45; pointer-events: none; }
          .col-left { flex: 1.08; z-index: 5; display: flex; flex-direction: column; gap: 16px; }
          .kicker { display: inline-flex; align-items: center; gap: 8px; align-self: flex-start; padding: 6px 14px; border-radius: 999px; background: #ffe4e6; color: #be123c; font-size: 12px; font-weight: 700; letter-spacing: 0.08em; }
          .hero-word { font-family: 'Poppins', sans-serif; font-weight: 900; font-size: 72px; line-height: 1.02; letter-spacing: -0.04em; color: #0f172a; }
          .hero-word.accent { color: #e11d48; }
          .cursive-note { font-family: 'Caveat', cursive; font-weight: 700; font-size: 46px; color: #2563eb; margin-top: 4px; position: relative; display: inline-block; align-self: flex-start; }
          .col-right { flex: 0.92; z-index: 5; display: flex; flex-direction: column; gap: 14px; position: relative; }
          .plat-card { display: flex; align-items: center; justify-content: space-between; padding: 16px 20px; border-radius: 16px; background: #ffffff; border: 1px solid rgba(15,23,42,0.08); box-shadow: 0 14px 34px -10px rgba(15,23,42,0.10); }
          .plat-left { display: flex; align-items: center; gap: 14px; }
          .plat-dot { width: 40px; height: 40px; border-radius: 11px; display: flex; align-items: center; justify-content: center; color: #fff; font-family: 'Poppins', sans-serif; font-weight: 800; font-size: 13px; }
          .plat-title { font-family: 'Poppins', sans-serif; font-weight: 700; font-size: 17px; color: #0f172a; }
          .plat-sub { font-size: 12px; color: #64748b; margin-top: 2px; }
          .plat-pill { font-family: 'JetBrains Mono', monospace; font-size: 11px; font-weight: 700; padding: 5px 11px; border-radius: 999px; }
        `,
        html: `
          <div class="bg-orb" id="orb1" style="width:420px;height:420px;background:#fda4af;top:-110px;left:-90px;"></div>
          <div class="bg-orb" id="orb2" style="width:380px;height:380px;background:#93c5fd;bottom:-120px;right:-60px;"></div>
          <div class="act-progress"><div class="act-progress-fill" id="act-bar" style="background:#e11d48;"></div></div>
          <div class="col-left">
            <div class="kicker f-mono" id="a1-kick">✦ 01 · OMNI-CHANNEL CREATOR AUTOMATION</div>
            <div>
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
            <div class="plat-card" id="pc1"><div class="plat-left"><div class="plat-dot" style="background:#dc2626;">YT</div><div><div class="plat-title">YouTube SEO &amp; Diagnostics</div><div class="plat-sub">CTR × APV audits, viral tags &amp; Shorts</div></div></div><span class="plat-pill" id="pp1" style="background:#fef2f2;color:#dc2626;">OPTIMIZED</span></div>
            <div class="plat-card" id="pc2"><div class="plat-left"><div class="plat-dot" style="background:#db2777;">IG</div><div><div class="plat-title">Instagram Reels &amp; DMs</div><div class="plat-sub">Scheduled Reels + AI smart replies</div></div></div><span class="plat-pill" id="pp2" style="background:#fdf2f8;color:#db2777;">SYNCED</span></div>
            <div class="plat-card" id="pc3"><div class="plat-left"><div class="plat-dot" style="background:#2563eb;">FB</div><div><div class="plat-title">Facebook Pages &amp; Video</div><div class="plat-sub">Multi-page scheduling &amp; analytics</div></div></div><span class="plat-pill" id="pp3" style="background:#eff6ff;color:#2563eb;">AUTO-POST</span></div>
            <div class="plat-card" id="pc4"><div class="plat-left"><div class="plat-dot" style="background:#0f172a;">TT</div><div><div class="plat-title">TikTok Growth Engine</div><div class="plat-sub">9:16 viral cuts &amp; trend hooks</div></div></div><span class="plat-pill" id="pp4" style="background:#f1f5f9;color:#0f172a;">24/7 LIVE</span></div>
          </div>
          <div class="caption-strip on-light" id="cap-box"><span id="cap-text">Are you looking for complete social media automation?</span></div>
        `,
        captions: [
          'Are you looking for complete social media automation?',
          'Stop juggling ten disconnected tools.',
          'One studio for video editing, AI SEO, auto-posting & growth.',
        ],
        js: `
          tl.to('#act-bar', { width: '100%', duration: ${dur}, ease: 'none' }, 0);
          tl.fromTo('#a1-kick', { opacity: 0, y: 12 }, { opacity: 1, y: 0, duration: 0.45 }, 0.15);
          // Beat 1 (0.4s): "Automate."
          tl.fromTo('#w1', { yPercent: 110, opacity: 0 }, { yPercent: 0, opacity: 1, duration: 0.65, ease: 'power4.out' }, 0.4);
          tl.fromTo('#pc1', { x: 70, opacity: 0 }, { x: 0, opacity: 1, duration: 0.55, ease: 'back.out(1.4)' }, 0.8);
          // Beat 2 (3.2s): "Edit Fast." + IG Card
          tl.fromTo('#w2', { yPercent: 110, opacity: 0 }, { yPercent: 0, opacity: 1, duration: 0.65, ease: 'power4.out' }, 3.1);
          tl.fromTo('#pc2', { x: 70, opacity: 0 }, { x: 0, opacity: 1, duration: 0.55, ease: 'back.out(1.4)' }, 3.4);
          tl.to('#pc1', { scale: 1.02, borderColor: '#dc2626', duration: 0.35, yoyo: true, repeat: 1 }, 3.6);
          // Beat 3 (6.2s): "Auto-Post." + FB & TT Cards
          tl.fromTo('#w3', { yPercent: 110, opacity: 0 }, { yPercent: 0, opacity: 1, duration: 0.65, ease: 'power4.out' }, 6.0);
          tl.fromTo('#pc3', { x: 70, opacity: 0 }, { x: 0, opacity: 1, duration: 0.55, ease: 'back.out(1.4)' }, 6.4);
          tl.fromTo('#pc4', { x: 70, opacity: 0 }, { x: 0, opacity: 1, duration: 0.55, ease: 'back.out(1.4)' }, 7.0);
          // Beat 4 (9.2s): Cursive underline + active highlight sweep
          tl.fromTo('#a1-curs', { opacity: 0, y: 14 }, { opacity: 1, y: 0, duration: 0.55, ease: 'power3.out' }, 8.9);
          tl.to('#curs-line', { strokeDashoffset: 0, duration: 0.85, ease: 'power2.out' }, 9.2);
          tl.to('#orb1', { x: 40, y: 24, duration: ${dur}, ease: 'sine.inOut' }, 0);
          tl.to('#orb2', { x: -40, y: -24, duration: ${dur}, ease: 'sine.inOut' }, 0);
        `,
      };

    // =========================================================================
    // ACT 02 (15.50s) — LIVE OMNI-CHANNEL DASHBOARD (4 Voice-Synced Focus Beats!)
    // =========================================================================
    case 'act_02':
      return {
        screens: [{ file: 'dashboard_light.png', key: 'dash' }],
        style: `
          #root { background: linear-gradient(155deg, #f8fafc 0%, #eff6ff 100%); color: #0f172a; padding: 28px 46px 68px; display: flex; flex-direction: column; gap: 16px; }
          .top-row { display: flex; align-items: flex-end; justify-content: space-between; gap: 20px; }
          .tag { font-family: 'JetBrains Mono', monospace; font-size: 11px; font-weight: 700; color: #2563eb; letter-spacing: 0.1em; }
          .h2 { font-family: 'Poppins', sans-serif; font-weight: 800; font-size: 42px; letter-spacing: -0.03em; line-height: 1.06; color: #0f172a; }
          .h2 span { color: #2563eb; }
          .chips { display: flex; gap: 8px; flex-wrap: wrap; }
          .chip { padding: 6px 12px; border-radius: 999px; font-size: 11px; font-weight: 700; background: #ffffff; border: 1px solid #cbd5e1; display: flex; align-items: center; gap: 6px; }
          .dot-c { width: 8px; height: 8px; border-radius: 99px; }
          .stage-wrap { flex: 1; min-height: 0; position: relative; }
          .browser-frame { width: 100%; height: 100%; }
        `,
        html: `
          <div class="act-progress"><div class="act-progress-fill" id="act-bar" style="background:#2563eb;"></div></div>
          <div class="top-row" id="a2-head">
            <div>
              <div class="tag">02 · LIVE OMNI-CHANNEL COMMAND CENTER</div>
              <h2 class="h2">Meet <span>Kashtrix</span></h2>
            </div>
            <div class="chips" id="a2-chips">
              <div class="chip" id="c-yt"><span class="dot-c" style="background:#dc2626;"></span>YouTube</div>
              <div class="chip" id="c-ig"><span class="dot-c" style="background:#db2777;"></span>Instagram</div>
              <div class="chip" id="c-fb"><span class="dot-c" style="background:#2563eb;"></span>Facebook</div>
              <div class="chip" id="c-tt"><span class="dot-c" style="background:#059669;"></span>TikTok</div>
            </div>
          </div>
          <div class="stage-wrap">
            <div class="browser-frame" id="a2-frame">
              <div class="browser-bar">
                <div class="dots"><div class="dot" style="background:#ef4444;"></div><div class="dot" style="background:#f59e0b;"></div><div class="dot" style="background:#10b981;"></div></div>
                <div class="url-pill" id="a2-url">kashtrix.studio / overview · LIVE DATABASE SYNC</div>
                <div class="f-mono" style="font-size:10px;color:#059669;font-weight:700;">● LIVE</div>
              </div>
              <div class="screen-viewport">
                <img id="a2-img" src="screens/dash.png" alt="Kashtrix Live Dashboard" />
              </div>
            </div>

            <!-- Voice-Synced Callout Cards popping at exact narration moments -->
            <div class="beat-card light" id="a2-b1" style="top:22px;right:24px;">
              <div class="beat-badge" style="background:#dbeafe;color:#1d4ed8;">4 PLATFORMS</div>
              <div><div class="beat-title">Unified Workspace</div><div class="beat-sub">YouTube · IG · Facebook · TikTok</div></div>
            </div>
            <div class="beat-card light" id="a2-b2" style="bottom:28px;left:24px;">
              <div class="beat-badge" style="background:#dcfce7;color:#15803d;">+14% LIVE</div>
              <div><div class="beat-title">Real-Time Channel Sync</div><div class="beat-sub">5,420 views · 56.8% Avg Retention</div></div>
            </div>
            <div class="beat-card light" id="a2-b3" style="bottom:28px;right:24px;">
              <div class="beat-badge" style="background:#ede9fe;color:#6d28d9;">1-CLICK</div>
              <div><div class="beat-title">Instant Health Diagnostics</div><div class="beat-sub">Deleted videos purged automatically</div></div>
            </div>
          </div>
          <div class="caption-strip on-light" id="cap-box"><span id="cap-text">Meet Kashtrix — built for creators, agencies &amp; brands.</span></div>
        `,
        captions: [
          'Meet Kashtrix — built for creators, agencies & brands.',
          'Connect YouTube, Instagram, Facebook & TikTok in one workspace.',
          'Sync live views, audience growth & channel health in one click.',
        ],
        js: `
          tl.to('#act-bar', { width: '100%', duration: ${dur}, ease: 'none' }, 0);
          tl.fromTo('#a2-head', { y: -18, opacity: 0 }, { y: 0, opacity: 1, duration: 0.55, ease: 'power3.out' }, 0.1);
          tl.fromTo('#a2-frame', { y: 36, scale: 0.96, opacity: 0 }, { y: 0, scale: 1, opacity: 1, duration: 0.75, ease: 'power3.out' }, 0.25);
          // Beat 1 (1.5s): Platform chips pop + Callout 1
          tl.fromTo('#a2-b1', { x: 40, opacity: 0, scale: 0.92 }, { x: 0, opacity: 1, scale: 1, duration: 0.5, ease: 'back.out(1.4)' }, 2.2);
          // Beat 2 (5.2s): Zoom into KPI cards + Callout 2
          tl.to('#a2-img', { scale: 1.18, xPercent: -4, yPercent: -6, duration: 1.6, ease: 'power2.inOut' }, 5.0);
          tl.to('#a2-b1', { opacity: 0, y: -12, duration: 0.35 }, 5.2);
          tl.fromTo('#a2-b2', { y: 24, opacity: 0, scale: 0.92 }, { y: 0, opacity: 1, scale: 1, duration: 0.5, ease: 'back.out(1.4)' }, 5.6);
          // Beat 3 (9.8s): Pan to Performance Chart & Top Movers + Callout 3
          tl.to('#a2-img', { scale: 1.22, xPercent: -10, yPercent: -14, duration: 1.8, ease: 'power2.inOut' }, 9.5);
          tl.fromTo('#a2-b3', { y: 24, opacity: 0, scale: 0.92 }, { y: 0, opacity: 1, scale: 1, duration: 0.5, ease: 'back.out(1.4)' }, 10.2);
          // Beat 4 (13.0s): Smooth pull back to full view
          tl.to('#a2-img', { scale: 1.04, xPercent: 0, yPercent: 0, duration: 1.4, ease: 'power2.out' }, 13.0);
        `,
      };

    // =========================================================================
    // ACT 03 (18.41s) — REPORTS & SEO DIAGNOSTICS (5 Voice-Synced Beats!)
    // =========================================================================
    case 'act_03':
      return {
        screens: [{ file: 'reports_light.png', key: 'rep' }],
        style: `
          #root { background: linear-gradient(145deg, #f8fafc 0%, #ecfdf5 100%); color: #0f172a; padding: 34px 48px 72px; display: flex; align-items: center; gap: 36px; }
          .col-screen { flex: 1.38; height: 100%; position: relative; }
          .browser-frame { width: 100%; height: 100%; }
          .col-copy { flex: 0.72; display: flex; flex-direction: column; gap: 14px; }
          .tag { font-family: 'JetBrains Mono', monospace; font-size: 11px; font-weight: 700; color: #059669; letter-spacing: 0.08em; }
          .h2 { font-family: 'Poppins', sans-serif; font-weight: 800; font-size: 38px; line-height: 1.08; letter-spacing: -0.03em; }
          .serif { font-family: 'Playfair Display', serif; font-style: italic; color: #059669; }
          .feat-item { padding: 12px 15px; border-radius: 13px; background: #ffffff; border: 1px solid rgba(5, 150, 105, 0.16); box-shadow: 0 8px 20px -10px rgba(15,23,42,0.08); transition: border-color 0.3s; }
          .feat-title { font-family: 'Poppins', sans-serif; font-weight: 700; font-size: 13.5px; color: #0f172a; }
          .feat-desc { font-size: 11.5px; color: #64748b; margin-top: 2px; }
        `,
        html: `
          <div class="act-progress"><div class="act-progress-fill" id="act-bar" style="background:#059669;"></div></div>
          <div class="col-screen">
            <div class="browser-frame" id="a3-frame">
              <div class="browser-bar">
                <div class="dots"><div class="dot" style="background:#ef4444;"></div><div class="dot" style="background:#f59e0b;"></div><div class="dot" style="background:#10b981;"></div></div>
                <div class="url-pill">Reports, Analytics &amp; Change Tracker</div>
                <div class="f-mono" style="font-size:10px;color:#059669;font-weight:700;">SEO AUDIT</div>
              </div>
              <div class="screen-viewport">
                <img id="a3-img" src="screens/rep.png" alt="Reports & SEO" />
              </div>
            </div>
            <!-- Live Metric Callout Badge over Screen -->
            <div class="beat-card light" id="a3-pop" style="bottom:24px;left:22px;">
              <div class="beat-badge" style="background:#dcfce7;color:#15803d;" id="a3-ctr">87/100</div>
              <div><div class="beat-title">AI SEO + Hidden Gem Radar</div><div class="beat-sub">Spots high-APV sleepers &amp; stops over-editing</div></div>
            </div>
          </div>
          <div class="col-copy">
            <div class="tag" id="a3-tag">03 · YOUTUBE SEO &amp; DIAGNOSTICS</div>
            <h2 class="h2" id="a3-h2">Stop Guessing.<br/><span class="serif">Grow Smarter.</span></h2>
            <div class="feat-item" id="f1"><div class="feat-title">● Live CTR × APV Matrix</div><div class="feat-desc">Diagnoses Low Impressions &amp; Packaging Gaps</div></div>
            <div class="feat-item" id="f2"><div class="feat-title">● Hidden Gem Detector</div><div class="feat-desc">Finds high-retention videos waiting for a title upgrade</div></div>
            <div class="feat-item" id="f3"><div class="feat-title">● 72h Over-Editing Guardrail</div><div class="feat-desc">Protects YouTube's algorithm test phase</div></div>
            <div class="feat-item" id="f4"><div class="feat-title">● 1-Click AI SEO Generator</div><div class="feat-desc">High-ranking titles, descriptions &amp; 20 viral tags</div></div>
          </div>
          <div class="caption-strip on-light" id="cap-box"><span id="cap-text">Every video gets a real CTR and retention diagnosis.</span></div>
        `,
        captions: [
          'Every video gets a real CTR and retention diagnosis.',
          'Spot hidden gems & prevent over-editing penalties automatically.',
          'Generate high-ranking SEO titles, descriptions & viral tags.',
        ],
        js: `
          tl.to('#act-bar', { width: '100%', duration: ${dur}, ease: 'none' }, 0);
          tl.fromTo('#a3-frame', { x: -42, opacity: 0 }, { x: 0, opacity: 1, duration: 0.7, ease: 'power3.out' }, 0.15);
          tl.fromTo('#a3-tag, #a3-h2', { y: 18, opacity: 0 }, { y: 0, opacity: 1, stagger: 0.12, duration: 0.5 }, 0.25);
          // Progressive voice-synced beats every ~3.5s
          tl.fromTo('#f1', { x: 32, opacity: 0 }, { x: 0, opacity: 1, duration: 0.45, ease: 'back.out(1.4)' }, 1.2);
          tl.fromTo('#f2', { x: 32, opacity: 0 }, { x: 0, opacity: 1, duration: 0.45, ease: 'back.out(1.4)' }, 4.5);
          tl.to('#a3-img', { scale: 1.18, xPercent: -5, yPercent: -10, duration: 1.4, ease: 'power2.inOut' }, 4.6);
          tl.fromTo('#a3-pop', { y: 20, opacity: 0, scale: 0.9 }, { y: 0, opacity: 1, scale: 1, duration: 0.5, ease: 'back.out(1.5)' }, 6.0);
          tl.fromTo('#f3', { x: 32, opacity: 0 }, { x: 0, opacity: 1, duration: 0.45, ease: 'back.out(1.4)' }, 8.6);
          tl.to('#a3-img', { scale: 1.22, xPercent: -8, yPercent: -22, duration: 1.6, ease: 'power2.inOut' }, 9.2);
          tl.fromTo('#f4', { x: 32, opacity: 0 }, { x: 0, opacity: 1, duration: 0.45, ease: 'back.out(1.4)' }, 12.6);
          tl.to('#f4', { borderColor: '#059669', scale: 1.03, duration: 0.4 }, 13.4);
          tl.to('#a3-img', { scale: 1.03, xPercent: 0, yPercent: 0, duration: 1.4, ease: 'power2.out' }, 15.2);
        `,
      };

    // =========================================================================
    // ACT 04 (18.80s) — PRO VIDEO EDITOR STUDIO (5 Voice-Synced Beats!)
    // =========================================================================
    case 'act_04':
      return {
        screens: [{ file: 'editor_dark.png', key: 'ed' }],
        style: `
          #root { background: radial-gradient(circle at 22% 18%, #1e1b4b 0%, #090b12 65%); color: #f8fafc; padding: 26px 46px 68px; display: flex; flex-direction: column; gap: 14px; }
          .top-row { display: flex; align-items: flex-end; justify-content: space-between; gap: 18px; }
          .tag { font-family: 'JetBrains Mono', monospace; font-size: 11px; font-weight: 700; color: #38bdf8; letter-spacing: 0.1em; }
          .h2 { font-family: 'Space Grotesk', sans-serif; font-weight: 700; font-size: 40px; letter-spacing: -0.03em; color: #ffffff; }
          .pills { display: flex; gap: 8px; }
          .pill { font-family: 'JetBrains Mono', monospace; font-size: 10.5px; font-weight: 700; padding: 5px 12px; border-radius: 999px; background: rgba(56,189,248,0.14); border: 1px solid rgba(56,189,248,0.35); color: #7dd3fc; opacity: 0.45; }
          .stage-wrap { flex: 1; min-height: 0; position: relative; }
          .browser-frame { width: 100%; height: 100%; }
        `,
        html: `
          <div class="act-progress"><div class="act-progress-fill" id="act-bar" style="background:#38bdf8;"></div></div>
          <div class="top-row" id="a4-head">
            <div>
              <div class="tag">04 · PREMIERE-GRADE NON-LINEAR STUDIO</div>
              <h2 class="h2">Built-In Video Editor Studio</h2>
            </div>
            <div class="pills">
              <span class="pill" id="ep1">Unlimited Tracks</span>
              <span class="pill" id="ep2">Speed Curve Ramps</span>
              <span class="pill" id="ep3">RGB Color Wheels</span>
              <span class="pill" id="ep4">AI Auto-Edit</span>
            </div>
          </div>
          <div class="stage-wrap">
            <div class="browser-frame dark" id="a4-frame">
              <div class="browser-bar">
                <div class="dots"><div class="dot" style="background:#ef4444;"></div><div class="dot" style="background:#f59e0b;"></div><div class="dot" style="background:#10b981;"></div></div>
                <div class="url-pill">kashtrix.studio / editor · MULTI-TRACK NLE</div>
                <div class="f-mono" style="font-size:10px;color:#38bdf8;font-weight:700;">60FPS READY</div>
              </div>
              <div class="screen-viewport">
                <img id="a4-img" src="screens/ed.png" alt="Video Editor Studio" />
              </div>
            </div>

            <div class="beat-card dark" id="a4-b1" style="top:22px;left:22px;">
              <div class="beat-badge" style="background:#312e81;color:#a5b4fc;">CROSS DISSOLVE</div>
              <div><div class="beat-title">Zero-Gap Optical Transitions</div><div class="beat-sub">Whip Pan · Zoom Blur · Glitch · Flash</div></div>
            </div>
            <div class="beat-card dark" id="a4-b2" style="top:22px;right:22px;">
              <div class="beat-badge" style="background:#0c4a6e;color:#7dd3fc;">CURVE RAMP</div>
              <div><div class="beat-title">Bezier Speed &amp; Color Wheels</div><div class="beat-sub">0.15x Slow-Mo → 8x + Optical Flow</div></div>
            </div>
            <div class="beat-card dark" id="a4-b3" style="bottom:26px;right:22px;">
              <div class="beat-badge" style="background:#831843;color:#f9a8d4;">AI AUTO-EDIT</div>
              <div><div class="beat-title">Beat-Synced Montage Assembly</div><div class="beat-sub">Auto cuts, PiP, B&amp;W, SFX &amp; captions</div></div>
            </div>
          </div>
          <div class="caption-strip on-dark" id="cap-box"><span id="cap-text">Edit like a pro right inside your browser.</span></div>
        `,
        captions: [
          'Edit like a pro right inside your browser.',
          'Unlimited multi-track timeline with zero-gap cross dissolves.',
          'Speed curve ramps, color wheels & After Effects motion packs.',
          'Autonomous AI Auto-Edit with synced kinetic word captions.',
        ],
        js: `
          tl.to('#act-bar', { width: '100%', duration: ${dur}, ease: 'none' }, 0);
          tl.fromTo('#a4-head', { y: -16, opacity: 0 }, { y: 0, opacity: 1, duration: 0.5 }, 0.1);
          tl.fromTo('#a4-frame', { scale: 0.95, opacity: 0 }, { scale: 1, opacity: 1, duration: 0.7, ease: 'power3.out' }, 0.2);
          // Beat 1 (2.0s): Track pill + Optical transition callout
          tl.to('#ep1', { opacity: 1, scale: 1.06, duration: 0.35 }, 1.8);
          tl.fromTo('#a4-b1', { x: -30, opacity: 0 }, { x: 0, opacity: 1, duration: 0.45, ease: 'back.out(1.4)' }, 2.2);
          // Beat 2 (6.0s): Pan right to Speed Curve + Color Wheels
          tl.to('#ep2, #ep3', { opacity: 1, scale: 1.06, stagger: 0.25, duration: 0.35 }, 5.8);
          tl.to('#a4-img', { scale: 1.24, xPercent: -12, yPercent: 6, duration: 1.8, ease: 'power2.inOut' }, 6.0);
          tl.fromTo('#a4-b2', { x: 30, opacity: 0 }, { x: 0, opacity: 1, duration: 0.45, ease: 'back.out(1.4)' }, 6.8);
          // Beat 3 (11.2s): Pan down to Multi-Track Timeline + AI Auto-Edit
          tl.to('#ep4', { opacity: 1, scale: 1.08, duration: 0.35 }, 11.0);
          tl.to('#a4-img', { scale: 1.2, xPercent: 4, yPercent: -18, duration: 1.8, ease: 'power2.inOut' }, 11.2);
          tl.fromTo('#a4-b3', { y: 24, opacity: 0 }, { y: 0, opacity: 1, duration: 0.45, ease: 'back.out(1.4)' }, 12.2);
          // Beat 4 (15.8s): Pull back smoothly
          tl.to('#a4-img', { scale: 1.04, xPercent: 0, yPercent: 0, duration: 1.4, ease: 'power2.out' }, 15.8);
        `,
      };

    // =========================================================================
    // ACT 05 (21.90s) — AI MOTION STUDIO · 72 SKILLS (6 Voice-Synced Beats!)
    // =========================================================================
    case 'act_05':
      return {
        screens: [{ file: 'shorts_studio_light.png', key: 'shorts' }],
        style: `
          #root { background: linear-gradient(135deg, #f5f3ff 0%, #ffffff 55%, #fdf2f8 100%); color: #0f172a; padding: 30px 46px 70px; display: flex; align-items: center; gap: 36px; }
          .col-left { flex: 0.85; display: flex; flex-direction: column; gap: 12px; }
          .tag { font-family: 'JetBrains Mono', monospace; font-size: 11px; font-weight: 700; color: #7c3aed; letter-spacing: 0.08em; }
          .big-num { font-family: 'Syne', sans-serif; font-weight: 800; font-size: 74px; line-height: 0.95; color: #7c3aed; }
          .h2 { font-family: 'Poppins', sans-serif; font-weight: 800; font-size: 32px; line-height: 1.1; letter-spacing: -0.02em; }
          .cursive { font-family: 'Caveat', cursive; font-size: 32px; font-weight: 700; color: #db2777; }
          .skill-grid { display: flex; flex-wrap: wrap; gap: 7px; margin-top: 2px; }
          .sk-pill { font-family: 'Inter', sans-serif; font-size: 11px; font-weight: 700; padding: 5px 11px; border-radius: 9px; background: #ffffff; border: 1px solid rgba(124,58,237,0.22); color: #4c1d95; box-shadow: 0 4px 12px -4px rgba(124,58,237,0.12); }
          .col-right { flex: 1.35; height: 100%; position: relative; }
          .browser-frame { width: 100%; height: 100%; }
        `,
        html: `
          <div class="act-progress"><div class="act-progress-fill" id="act-bar" style="background:#7c3aed;"></div></div>
          <div class="col-left">
            <div class="tag">05 · AI MOTION &amp; SHORTS STUDIO</div>
            <div class="big-num" id="a5-num">72</div>
            <h2 class="h2" id="a5-h2">Visual Motion Skills.<br/>One Prompt.</h2>
            <div class="cursive" id="a5-cur">From 3D WebGL to Puppet Theatre!</div>
            <div class="skill-grid">
              <span class="sk-pill" id="sp1">AE Kinetic Type</span>
              <span class="sk-pill" id="sp2">3D Glass WebGL</span>
              <span class="sk-pill" id="sp3">Zurich Swiss Grid</span>
              <span class="sk-pill" id="sp4">Indian Puppet Studio</span>
              <span class="sk-pill" id="sp5">YT URL Multi-Clipper</span>
              <span class="sk-pill" id="sp6">Python Audio Worlds</span>
            </div>
          </div>
          <div class="col-right">
            <div class="browser-frame" id="a5-frame">
              <div class="browser-bar">
                <div class="dots"><div class="dot" style="background:#ef4444;"></div><div class="dot" style="background:#f59e0b;"></div><div class="dot" style="background:#10b981;"></div></div>
                <div class="url-pill">AI Motion Studio · 72 Skills + Live GIF Samples</div>
                <div class="f-mono" style="font-size:10px;color:#7c3aed;font-weight:700;">FREE EDGE-TTS</div>
              </div>
              <div class="screen-viewport">
                <img id="a5-img" src="screens/shorts.png" alt="AI Motion Studio" />
              </div>
            </div>

            <div class="beat-card light" id="a5-b1" style="top:22px;right:20px;">
              <div class="beat-badge" style="background:#ede9fe;color:#6d28d9;">LIVE PREVIEWS</div>
              <div><div class="beat-title">Searchable 72-Skill Library</div><div class="beat-sub">Hover any skill to inspect its style</div></div>
            </div>
            <div class="beat-card light" id="a5-b2" style="bottom:24px;left:20px;">
              <div class="beat-badge" style="background:#fce7f3;color:#be185d;">PYTHON AUDIO</div>
              <div><div class="beat-title">84–142 BPM Custom Soundtracks</div><div class="beat-sub">Auto-ducked + Hindi/English neural TTS</div></div>
            </div>
          </div>
          <div class="caption-strip on-light" id="cap-box"><span id="cap-text">Turn one prompt into full animated films across 72 visual skills.</span></div>
        `,
        captions: [
          'Turn one prompt into full animated films across 72 visual skills.',
          'AE kinetic type, 3D WebGL launches, Swiss grid & puppet theatre.',
          'With custom Python music, SFX & crystal-clear Hindi or English voice.',
          'Or paste any YouTube URL to auto-clip viral 9:16 vertical shorts.',
        ],
        js: `
          tl.to('#act-bar', { width: '100%', duration: ${dur}, ease: 'none' }, 0);
          tl.fromTo('#a5-frame', { x: 46, opacity: 0 }, { x: 0, opacity: 1, duration: 0.7, ease: 'power3.out' }, 0.15);
          tl.fromTo('#a5-num, #a5-h2, #a5-cur', { y: 20, opacity: 0 }, { y: 0, opacity: 1, stagger: 0.14, duration: 0.55 }, 0.25);
          // Beat 1 (1.8s): Skill pills wave in
          tl.fromTo('.sk-pill', { scale: 0.85, opacity: 0 }, { scale: 1, opacity: 1, stagger: 0.12, duration: 0.35, ease: 'back.out(1.6)' }, 1.6);
          // Beat 2 (4.8s): Live Preview Callout + Zoom left onto Skill Combobox
          tl.fromTo('#a5-b1', { x: 30, opacity: 0 }, { x: 0, opacity: 1, duration: 0.45, ease: 'back.out(1.4)' }, 4.6);
          tl.to('#a5-img', { scale: 1.24, xPercent: 10, yPercent: 8, duration: 1.8, ease: 'power2.inOut' }, 5.0);
          // Beat 3 (9.8s): Highlight Puppet & Audio pills + Python Audio Callout
          tl.to('#sp4, #sp6', { backgroundColor: '#7c3aed', color: '#ffffff', scale: 1.06, duration: 0.35 }, 9.5);
          tl.fromTo('#a5-b2', { y: 22, opacity: 0 }, { y: 0, opacity: 1, duration: 0.45, ease: 'back.out(1.4)' }, 10.2);
          // Beat 4 (14.5s): Pan right onto Render Queue & YouTube Multi-Clipper
          tl.to('#sp5', { backgroundColor: '#db2777', color: '#ffffff', scale: 1.06, duration: 0.35 }, 14.5);
          tl.to('#a5-img', { scale: 1.18, xPercent: -10, yPercent: -10, duration: 1.8, ease: 'power2.inOut' }, 14.8);
          // Beat 5 (18.8s): Pull back cleanly
          tl.to('#a5-img', { scale: 1.03, xPercent: 0, yPercent: 0, duration: 1.4, ease: 'power2.out' }, 18.8);
        `,
      };

    // =========================================================================
    // ACT 06 (16.64s) — SCRIPT LAB + SMART AUTO-POSTER (4 Voice-Synced Beats!)
    // =========================================================================
    case 'act_06':
      return {
        screens: [
          { file: 'script_lab_light.png', key: 'scr' },
          { file: 'upload_light.png', key: 'upl' },
        ],
        style: `
          #root { background: linear-gradient(140deg, #ecfdf5 0%, #ffffff 55%, #f0fdfa 100%); color: #0f172a; padding: 28px 46px 68px; display: flex; flex-direction: column; gap: 14px; }
          .head-row { display: flex; align-items: baseline; justify-content: space-between; }
          .tag { font-family: 'JetBrains Mono', monospace; font-size: 11px; font-weight: 700; color: #0d9488; letter-spacing: 0.08em; }
          .h2 { font-family: 'Poppins', sans-serif; font-weight: 800; font-size: 36px; letter-spacing: -0.03em; }
          .dual-stage { flex: 1; min-height: 0; display: flex; gap: 22px; position: relative; }
          .pane { flex: 1; height: 100%; display: flex; flex-direction: column; gap: 8px; }
          .pane-lbl { font-family: 'Poppins', sans-serif; font-weight: 700; font-size: 13px; color: #0f766e; }
          .browser-frame { flex: 1; min-height: 0; }
        `,
        html: `
          <div class="act-progress"><div class="act-progress-fill" id="act-bar" style="background:#0d9488;"></div></div>
          <div class="head-row" id="a6-head">
            <div>
              <div class="tag">06 · IDEAS TO SCHEDULED OMNI-PUBLISHING</div>
              <h2 class="h2">Script Lab <span style="color:#0d9488;">+</span> Smart Auto-Poster</h2>
            </div>
            <div class="f-mono" style="font-size:11px;color:#64748b;">YOUTUBE · IG · FB · TIKTOK</div>
          </div>
          <div class="dual-stage">
            <div class="pane" id="p-left">
              <div class="pane-lbl">1. Channel-Tuned Viral Hooks &amp; Scripts</div>
              <div class="browser-frame">
                <div class="browser-bar">
                  <div class="dots"><div class="dot" style="background:#ef4444;"></div><div class="dot" style="background:#f59e0b;"></div><div class="dot" style="background:#10b981;"></div></div>
                  <div class="url-pill">Script &amp; Flow Lab</div>
                  <div class="f-mono" style="font-size:10px;color:#0d9488;">AI SCRIPT</div>
                </div>
                <div class="screen-viewport"><img id="a6-img1" src="screens/scr.png" alt="Script Lab" /></div>
              </div>
            </div>
            <div class="pane" id="p-right">
              <div class="pane-lbl">2. AI Metadata Auto-Fill &amp; Multi-Platform Queue</div>
              <div class="browser-frame">
                <div class="browser-bar">
                  <div class="dots"><div class="dot" style="background:#ef4444;"></div><div class="dot" style="background:#f59e0b;"></div><div class="dot" style="background:#10b981;"></div></div>
                  <div class="url-pill">Smart Scheduled Uploader</div>
                  <div class="f-mono" style="font-size:10px;color:#059669;">AUTO-POST</div>
                </div>
                <div class="screen-viewport"><img id="a6-img2" src="screens/upl.png" alt="Smart Uploader" /></div>
              </div>
            </div>

            <div class="beat-card light" id="a6-b1" style="bottom:20px;left:24px;">
              <div class="beat-badge" style="background:#ccfbf1;color:#0f766e;">HOOK LAB</div>
              <div><div class="beat-title">Fresh Viral Ideas On Every Click</div><div class="beat-sub">Tailored to your top-performing niche</div></div>
            </div>
            <div class="beat-card light" id="a6-b2" style="bottom:20px;right:24px;">
              <div class="beat-badge" style="background:#dcfce7;color:#15803d;">1-CLICK QUEUE</div>
              <div><div class="beat-title">AI Auto-Fill Titles, Tags &amp; Time</div><div class="beat-sub">Cross-post everywhere automatically</div></div>
            </div>
          </div>
          <div class="caption-strip on-light" id="cap-box"><span id="cap-text">Script &amp; Flow Lab writes channel-tuned viral hooks &amp; prompts.</span></div>
        `,
        captions: [
          'Script & Flow Lab writes channel-tuned viral hooks & prompts.',
          'Smart Uploader auto-fills titles, descriptions, hashtags & tags.',
          'Auto-post across YouTube, Instagram, Facebook & TikTok on schedule.',
        ],
        js: `
          tl.to('#act-bar', { width: '100%', duration: ${dur}, ease: 'none' }, 0);
          tl.fromTo('#a6-head', { y: -14, opacity: 0 }, { y: 0, opacity: 1, duration: 0.5 }, 0.1);
          tl.fromTo('#p-left', { x: -40, opacity: 0 }, { x: 0, opacity: 1, duration: 0.65, ease: 'power3.out' }, 0.25);
          tl.fromTo('#p-right', { x: 40, opacity: 0 }, { x: 0, opacity: 1, duration: 0.65, ease: 'power3.out' }, 0.5);
          // Beat 1 (2.5s): Focus left pane + Hook callout
          tl.to('#a6-img1', { scale: 1.18, xPercent: -4, yPercent: -6, duration: 1.5, ease: 'power2.inOut' }, 2.2);
          tl.fromTo('#a6-b1', { y: 20, opacity: 0 }, { y: 0, opacity: 1, duration: 0.45, ease: 'back.out(1.4)' }, 2.6);
          // Beat 2 (7.6s): Focus right pane + Uploader callout
          tl.to('#a6-img1', { scale: 1.0, xPercent: 0, yPercent: 0, duration: 1.0 }, 7.4);
          tl.to('#a6-img2', { scale: 1.2, xPercent: 5, yPercent: -8, duration: 1.6, ease: 'power2.inOut' }, 7.6);
          tl.fromTo('#a6-b2', { y: 20, opacity: 0 }, { y: 0, opacity: 1, duration: 0.45, ease: 'back.out(1.4)' }, 8.2);
          // Beat 3 (12.6s): Smooth dual zoom out
          tl.to('#a6-img2', { scale: 1.03, xPercent: 0, yPercent: 0, duration: 1.4, ease: 'power2.out' }, 12.6);
        `,
      };

    // =========================================================================
    // ACT 07 (16.87s) — AI COMMENTS, PREDICTIONS & MCP (4 Voice-Synced Beats!)
    // =========================================================================
    case 'act_07':
      return {
        screens: [{ file: 'comments_light.png', key: 'com' }],
        style: `
          #root { background: linear-gradient(150deg, #fffbeb 0%, #ffffff 55%, #fef3c7 100%); color: #0f172a; padding: 34px 48px 72px; display: flex; align-items: center; gap: 38px; }
          .col-copy { flex: 0.78; display: flex; flex-direction: column; gap: 13px; }
          .tag { font-family: 'JetBrains Mono', monospace; font-size: 11px; font-weight: 700; color: #b45309; letter-spacing: 0.08em; }
          .h2 { font-family: 'Poppins', sans-serif; font-weight: 800; font-size: 36px; line-height: 1.08; letter-spacing: -0.02em; }
          .serif { font-family: 'Playfair Display', serif; font-style: italic; color: #b45309; }
          .card { padding: 13px 16px; border-radius: 13px; background: #ffffff; border: 1px solid rgba(180,83,9,0.18); box-shadow: 0 8px 20px -10px rgba(15,23,42,0.08); }
          .card-t { font-family: 'Poppins', sans-serif; font-weight: 700; font-size: 13.5px; }
          .card-s { font-size: 11.5px; color: #64748b; margin-top: 2px; }
          .mcp-badges { display: flex; gap: 6px; flex-wrap: wrap; margin-top: 6px; }
          .mcp-b { font-family: 'JetBrains Mono', monospace; font-size: 10px; font-weight: 700; padding: 4px 8px; border-radius: 6px; background: #1e293b; color: #fbbf24; }
          .col-screen { flex: 1.32; height: 100%; position: relative; }
          .browser-frame { width: 100%; height: 100%; }
        `,
        html: `
          <div class="act-progress"><div class="act-progress-fill" id="act-bar" style="background:#b45309;"></div></div>
          <div class="col-copy">
            <div class="tag">07 · ANALYTICS, COMMENTS &amp; AUTOPILOT</div>
            <h2 class="h2">Run Your Media Stack<br/><span class="serif">On Autopilot.</span></h2>
            <div class="card" id="a7-c1"><div class="card-t">● Live Reconciliation &amp; 7-Day Forecasts</div><div class="card-s">Daily snapshot deltas, top movers &amp; Action Report</div></div>
            <div class="card" id="a7-c2"><div class="card-t">● AI Comment Triage in Your Voice</div><div class="card-s">Draft &amp; reply across YouTube, IG, FB &amp; TikTok</div></div>
            <div class="card" id="a7-c3">
              <div class="card-t">● Built-In MCP Server &amp; Workflows</div>
              <div class="mcp-badges"><span class="mcp-b">YT</span><span class="mcp-b">IG</span><span class="mcp-b">FB</span><span class="mcp-b">TT</span><span class="mcp-b">EDITOR</span><span class="mcp-b">AI</span></div>
            </div>
          </div>
          <div class="col-screen">
            <div class="browser-frame" id="a7-frame">
              <div class="browser-bar">
                <div class="dots"><div class="dot" style="background:#ef4444;"></div><div class="dot" style="background:#f59e0b;"></div><div class="dot" style="background:#10b981;"></div></div>
                <div class="url-pill">Comments &amp; AI Auto-Reply Inbox</div>
                <div class="f-mono" style="font-size:10px;color:#b45309;font-weight:700;">MCP READY</div>
              </div>
              <div class="screen-viewport">
                <img id="a7-img" src="screens/com.png" alt="AI Comments & MCP" />
              </div>
            </div>

            <div class="beat-card light" id="a7-pop" style="bottom:22px;right:22px;">
              <div class="beat-badge" style="background:#fef3c7;color:#b45309;">MCP API</div>
              <div><div class="beat-title">Full Agent &amp; Cron Automation</div><div class="beat-sub">Trigger renders, replies &amp; uploads hands-free</div></div>
            </div>
          </div>
          <div class="caption-strip on-light" id="cap-box"><span id="cap-text">Live database reconciliation, daily deltas &amp; 7-day forecasts.</span></div>
        `,
        captions: [
          'Live database reconciliation, daily deltas & 7-day forecasts.',
          'Reply to comments in your own voice with one click.',
          'Connect MCP workflows to run your entire operation on autopilot.',
        ],
        js: `
          tl.to('#act-bar', { width: '100%', duration: ${dur}, ease: 'none' }, 0);
          tl.fromTo('#a7-frame', { x: 46, opacity: 0 }, { x: 0, opacity: 1, duration: 0.7, ease: 'power3.out' }, 0.15);
          tl.fromTo('#a7-c1', { x: -24, opacity: 0 }, { x: 0, opacity: 1, duration: 0.45 }, 0.5);
          // Beat 2 (4.8s): Comments triage highlight + zoom
          tl.fromTo('#a7-c2', { x: -24, opacity: 0 }, { x: 0, opacity: 1, duration: 0.45 }, 4.6);
          tl.to('#a7-img', { scale: 1.2, xPercent: -6, yPercent: -10, duration: 1.6, ease: 'power2.inOut' }, 5.0);
          // Beat 3 (10.2s): MCP Server highlight + MCP callout
          tl.fromTo('#a7-c3', { x: -24, opacity: 0 }, { x: 0, opacity: 1, duration: 0.45 }, 10.0);
          tl.fromTo('#a7-pop', { y: 20, opacity: 0, scale: 0.92 }, { y: 0, opacity: 1, scale: 1, duration: 0.45, ease: 'back.out(1.4)' }, 10.6);
          tl.to('#a7-img', { scale: 1.04, xPercent: 0, yPercent: 0, duration: 1.5, ease: 'power2.out' }, 13.6);
        `,
      };

    // =========================================================================
    // ACT 08 (12.37s) — RAPID COLOR-BLOCK MONTAGE -> KASHTRIX BRAND FINALE!
    // =========================================================================
    case 'act_08':
    default:
      return {
        screens: [],
        style: `
          #root { background: #090b12; color: #ffffff; }
          .beat-slide { position: absolute; inset: 0; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 10px; opacity: 0; }
          .beat-kicker { font-family: 'JetBrains Mono', monospace; font-size: 13px; font-weight: 700; letter-spacing: 0.16em; opacity: 0.78; }
          .beat-big { font-family: 'Syne', sans-serif; font-weight: 800; font-size: 112px; letter-spacing: -0.04em; line-height: 0.95; }
          .finale { position: absolute; inset: 0; background: radial-gradient(circle at 50% 44%, #1e1b4b 0%, #090b12 68%); display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 16px; opacity: 0; }
          .brand-logo { font-family: 'Poppins', sans-serif; font-weight: 900; font-size: 92px; letter-spacing: -0.04em; line-height: 1; }
          .brand-logo span { color: #e11d72; }
          .tag-curs { font-family: 'Caveat', cursive; font-weight: 700; font-size: 50px; color: #fbbf24; }
          .sub-line { font-family: 'JetBrains Mono', monospace; font-size: 12px; letter-spacing: 0.22em; color: #94a3b8; }
          .cta-pill { margin-top: 8px; padding: 12px 30px; border-radius: 999px; background: linear-gradient(90deg, #4f46e5, #e11d72); color: #ffffff; font-family: 'Poppins', sans-serif; font-weight: 700; font-size: 16px; box-shadow: 0 12px 34px rgba(225, 29, 114, 0.42); }
        `,
        html: `
          <div class="beat-slide" id="b1" style="background:#fff1f2;color:#be123c;"><div class="beat-kicker">01 / CONNECT</div><div class="beat-big">SYNC.</div></div>
          <div class="beat-slide" id="b2" style="background:#eff6ff;color:#1d4ed8;"><div class="beat-kicker">02 / CREATE</div><div class="beat-big">EDIT.</div></div>
          <div class="beat-slide" id="b3" style="background:#0f172a;color:#34d399;"><div class="beat-kicker">03 / PUBLISH</div><div class="beat-big">POST.</div></div>
          <div class="beat-slide" id="b4" style="background:#141413;color:#fbbf24;"><div class="beat-kicker">04 / MULTIPLY</div><div class="beat-big">SCALE.</div></div>
          <div class="finale" id="fin">
            <div class="brand-logo" id="fin-logo">KASH<span>TRIX</span></div>
            <div class="tag-curs" id="fin-curs">Create without limits.</div>
            <div class="sub-line" id="fin-sub">YOUTUBE · INSTAGRAM · FACEBOOK · TIKTOK · PRO EDITOR · 72 AI SKILLS</div>
            <div class="cta-pill" id="fin-cta">Power Your Studio Today →</div>
          </div>
        `,
        captions: [],
        js: `
          tl.set('#b1', { opacity: 1 }, 0);
          tl.fromTo('#b1 .beat-big', { scale: 0.85 }, { scale: 1.04, duration: 0.7, ease: 'power3.out' }, 0);
          tl.set('#b1', { opacity: 0 }, 0.8);
          tl.set('#b2', { opacity: 1 }, 0.8);
          tl.fromTo('#b2 .beat-big', { scale: 0.85 }, { scale: 1.04, duration: 0.7, ease: 'power3.out' }, 0.8);
          tl.set('#b2', { opacity: 0 }, 1.6);
          tl.set('#b3', { opacity: 1 }, 1.6);
          tl.fromTo('#b3 .beat-big', { scale: 0.85 }, { scale: 1.04, duration: 0.7, ease: 'power3.out' }, 1.6);
          tl.set('#b3', { opacity: 0 }, 2.4);
          tl.set('#b4', { opacity: 1 }, 2.4);
          tl.fromTo('#b4 .beat-big', { scale: 0.85 }, { scale: 1.04, duration: 0.7, ease: 'power3.out' }, 2.4);
          tl.set('#b4', { opacity: 0 }, 3.2);
          tl.fromTo('#fin', { opacity: 0 }, { opacity: 1, duration: 0.45 }, 3.2);
          tl.fromTo('#fin-logo', { y: 24, scale: 0.88, opacity: 0 }, { y: 0, scale: 1, opacity: 1, duration: 0.75, ease: 'back.out(1.4)' }, 3.35);
          tl.fromTo('#fin-curs', { y: 16, opacity: 0 }, { y: 0, opacity: 1, duration: 0.65, ease: 'power3.out' }, 4.5);
          tl.fromTo('#fin-sub', { opacity: 0 }, { opacity: 1, duration: 0.5 }, 5.6);
          tl.fromTo('#fin-cta', { scale: 0.88, opacity: 0 }, { scale: 1, opacity: 1, duration: 0.55, ease: 'back.out(1.6)' }, 6.3);
        `,
      };
  }
}

async function renderSingleAct(act) {
  const projDir = path.join(tmpDir, act.id);
  const compDir = path.join(projDir, 'compositions');
  const assetsDir = path.join(projDir, 'assets');
  const screenOutDir = path.join(projDir, 'screens');
  const fontOutDir = path.join(projDir, 'fonts');
  fs.mkdirSync(compDir, { recursive: true });
  fs.mkdirSync(assetsDir, { recursive: true });
  fs.mkdirSync(screenOutDir, { recursive: true });
  fs.mkdirSync(fontOutDir, { recursive: true });

  fs.copyFileSync(gsapSrc, path.join(assetsDir, 'gsap.min.js'));
  for (const f of fs.readdirSync(fontsDir)) {
    fs.copyFileSync(path.join(fontsDir, f), path.join(fontOutDir, f));
  }

  const spec = getActSpec(act);
  for (const sc of spec.screens) {
    fs.copyFileSync(path.join(screensDir, sc.file), path.join(screenOutDir, `${sc.key}.png`));
  }

  const dur = Number(act.sceneDuration);
  const capAnim = spec.captions?.length ? captionAnimJs(spec.captions, dur) : '';
  const sceneHtml = `<template>
  <style>
    ${BASE_CSS}
    ${spec.style}
  </style>
  <div id="root" data-composition-id="${act.id}" data-width="${W}" data-height="${H}">
    ${spec.html}
  </div>
  <script>
    const tl = gsap.timeline({ paused: true });
    ${spec.js}
    ${capAnim}
    window.__timelines["${act.id}"] = tl;
  </script>
</template>`;
  fs.writeFileSync(path.join(compDir, `${act.id}.html`), sceneHtml, 'utf8');

  const rootHtml = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <link rel="stylesheet" href="fonts/fonts.css" />
  <style>
    * { box-sizing: border-box; margin: 0; padding: 0; }
    html, body { width: ${W}px; height: ${H}px; overflow: hidden; background: #ffffff; }
    #stage { position: relative; width: ${W}px; height: ${H}px; overflow: hidden; }
    .clip { position: absolute; inset: 0; width: 100%; height: 100%; }
  </style>
</head>
<body>
  <div id="stage" data-composition-id="root" data-start="0" data-duration="${dur.toFixed(3)}" data-width="${W}" data-height="${H}">
    <div id="${act.id}" class="clip" data-composition-src="compositions/${act.id}.html" data-start="0" data-duration="${dur.toFixed(3)}"></div>
  </div>
  <script src="assets/gsap.min.js"></script>
  <script>
    window.__timelines = window.__timelines || {};
    const rootTl = gsap.timeline({ paused: true });
    window.__timelines["root"] = rootTl;
  </script>
</body>
</html>`;
  fs.writeFileSync(path.join(projDir, 'index.html'), rootHtml, 'utf8');

  const outActMp4 = path.join(scenesOutDir, `${act.id}.mp4`);
  console.log(`Rendering v3 ${act.id} (${act.title}, ${dur}s)...`);
  await execFileAsync(
    process.execPath,
    [hyperframesBin, 'render', projDir, '--output', outActMp4, '--fps', '30', '--quality', 'high', '--low-memory-mode'],
    { timeout: 600000, maxBuffer: 20 * 1024 * 1024 }
  );
  console.log(`  DONE v3 ${act.id}.mp4`);
}

async function main() {
  const mode = process.argv[2] || 'all';
  const tl = JSON.parse(fs.readFileSync(path.join(v2Root, 'timeline.json'), 'utf8'));
  const acts = tl.acts || [];

  if (mode === 'batch1') {
    for (const act of acts.slice(0, 4)) await renderSingleAct(act);
    return;
  }
  if (mode === 'batch2') {
    for (const act of acts.slice(4)) await renderSingleAct(act);
    return;
  }
  if (mode === 'stitch') {
    const concatList = path.join(v3Root, 'concat.txt');
    const lines = acts.map((a) => `file '${path.join(scenesOutDir, `${a.id}.mp4`).replace(/\\/g, '/')}'`);
    fs.writeFileSync(concatList, lines.join('\n'), 'utf8');
    const videoOnly = path.join(v3Root, 'video_only.mp4');
    await execFileAsync('ffmpeg', [
      '-y', '-f', 'concat', '-safe', '0', '-i', concatList, '-c', 'copy', videoOnly,
    ], { timeout: 120000 });
    const masterAudio = path.join(v2Root, 'master_audio.wav');
    await execFileAsync('ffmpeg', [
      '-y', '-i', videoOnly, '-i', masterAudio,
      '-map', '0:v:0', '-map', '1:a:0',
      '-c:v', 'copy', '-c:a', 'aac', '-b:a', '192k', '-ar', '44100',
      '-shortest', '-movflags', '+faststart', finalMp4,
    ], { timeout: 120000 });
    await execFileAsync('ffmpeg', [
      '-y', '-ss', '19.0', '-i', finalMp4, '-frames:v', '1', '-q:v', '2', posterJpg,
    ], { timeout: 30000 });
    console.log(`KASHTRIX_V3_COMMERCIAL_SUCCESS -> ${finalMp4}`);
    return;
  }

  for (const act of acts) await renderSingleAct(act);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
