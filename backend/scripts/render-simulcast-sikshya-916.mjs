#!/usr/bin/env node
/**
 * Simulcast Technologies Pvt. Ltd. — 2-Minute Vertical 9:16 Explainer Reel
 * Built in the exact HamroSikshya Explainer / Infographic Reel style:
 *   - Scene 1: Rotating Royal Plum Sunburst Hook + official logo pill + tilted Magenta badge
 *   - Scene 2: Sunburst Problem/Value Counter (7 tech icons + "6+ Vendors" red strike -> "1 PARTNER" slam)
 *   - Scene 3: Soft Pearl Dot-Grid Overview (ST mini header + progress dots + uncropped mockup + 4 stat tiles)
 *   - Scene 4: 7 Core Capabilities Icon Grid (exact "कुन कुन AI Tools?" layout!)
 *   - Scene 5: 5 Complete Solutions Card Stack (exact "के के सिकिन्छ?" left-bordered cards + colored badges!)
 *   - Scene 6: Cost & Complexity Comparison Bar (exact "बजारमा कति लाग्छ?" gradient bar + red strike!)
 *   - Scene 7: 10x10 Live Connected Network Dot Matrix + pulsing "YOU?" seat!
 *   - Scene 8: 5-Stage Delivery Roadmap Cards (Understand -> Architect -> Integrate -> Train -> AMC)
 *   - Scene 9: 3x4 Trusted Partners Wall (AP1 HD, TV Today, Fewa HD, Laxmi TV, Earth News, Kisan Net...)
 *   - Scene 10: Contact & Call-To-Action (simulcast.com.np, WhatsApp/Phone banner, Lalitpur office & checklist!)
 *
 * Output: backend/uploads/shorts/simulcast-technologies-explainer-916-2min.mp4 (1080x1920 @ 30fps)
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
const workRoot = path.resolve(backendRoot, 'uploads/shorts/simulcast-sikshya-916');
const webAssetsDir = path.resolve(backendRoot, 'uploads/shorts/simulcast-promo-ad/assets/web');
const fontsDir = path.resolve(backendRoot, 'uploads/shorts/kashtrix-promo-v2/fonts');
const scenesOutDir = path.join(workRoot, 'scenes');
const tmpDir = path.join(workRoot, '_hf_tmp');
const finalMp4 = path.resolve(backendRoot, 'uploads/shorts/simulcast-technologies-explainer-916-2min.mp4');
const posterJpg = path.resolve(backendRoot, 'uploads/shorts/simulcast-technologies-explainer-916-2min.jpg');
const hyperframesBin = path.resolve(backendRoot, 'node_modules/hyperframes/bin/hyperframes.mjs');
const gsapSrc = path.resolve(backendRoot, 'node_modules/hyperframes/dist/vendor/npm/gsap@3.15.0/dist/gsap.min.js');

fs.mkdirSync(scenesOutDir, { recursive: true });
fs.mkdirSync(tmpDir, { recursive: true });

const W = 1080;
const H = 1920;

// Clean crisp SVG icons for the 7 core Simulcast capabilities
const ICONS = {
  playout: `<svg viewBox="0 0 64 64" width="100%" height="100%" fill="none" stroke="#E11D72" stroke-width="4.2" stroke-linecap="round" stroke-linejoin="round"><rect x="8" y="14" width="48" height="34" rx="7"/><polygon points="27,23 41,31 27,39" fill="#E11D72" stroke="none"/><line x1="22" y1="54" x2="42" y2="54"/></svg>`,
  cg: `<svg viewBox="0 0 64 64" width="100%" height="100%" fill="none" stroke="#7C3AED" stroke-width="4.2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 46l12-28 12 28"/><line x1="16" y1="36" x2="32" y2="36"/><rect x="40" y="20" width="14" height="26" rx="4" fill="#EDE9FE"/></svg>`,
  nrcs: `<svg viewBox="0 0 64 64" width="100%" height="100%" fill="none" stroke="#2B0D3A" stroke-width="4.2" stroke-linecap="round" stroke-linejoin="round"><rect x="12" y="10" width="40" height="44" rx="6"/><line x1="20" y1="22" x2="44" y2="22"/><line x1="20" y1="32" x2="44" y2="32"/><line x1="20" y1="42" x2="34" y2="42"/></svg>`,
  ott: `<svg viewBox="0 0 64 64" width="100%" height="100%" fill="none" stroke="#00A38E" stroke-width="4.2" stroke-linecap="round" stroke-linejoin="round"><circle cx="32" cy="32" r="6" fill="#00C2A8" stroke="none"/><path d="M20 44a17 17 0 0 1 0-24"/><path d="M44 20a17 17 0 0 1 0 24"/><path d="M12 52a28 28 0 0 1 0-40"/><path d="M52 12a28 28 0 0 1 0 40"/></svg>`,
  oss: `<svg viewBox="0 0 64 64" width="100%" height="100%" fill="none" stroke="#2563EB" stroke-width="4.2" stroke-linecap="round" stroke-linejoin="round"><rect x="10" y="12" width="44" height="14" rx="4"/><rect x="10" y="38" width="44" height="14" rx="4"/><line x1="32" y1="26" x2="32" y2="38"/><circle cx="20" cy="19" r="2.5" fill="#2563EB" stroke="none"/><circle cx="20" cy="45" r="2.5" fill="#2563EB" stroke="none"/></svg>`,
  ai: `<svg viewBox="0 0 64 64" width="100%" height="100%" fill="none" stroke="#E11D72" stroke-width="4.2" stroke-linecap="round" stroke-linejoin="round"><path d="M32 8l6 18 18 6-18 6-6 18-6-18-18-6 18-6z" fill="#FCE7F3"/></svg>`,
  cloud: `<svg viewBox="0 0 64 64" width="100%" height="100%" fill="none" stroke="#2B0D3A" stroke-width="4.2" stroke-linecap="round" stroke-linejoin="round"><path d="M18 46h29a11 11 0 0 0 2-21.8A16 16 0 0 0 17.5 22 12 12 0 0 0 18 46z" fill="#F3E8FF"/></svg>`,
};

const BASE_CSS = `
* { box-sizing: border-box; margin: 0; padding: 0; }
html, body { width: ${W}px; height: ${H}px; overflow: hidden; -webkit-font-smoothing: antialiased; font-family: 'Poppins', 'Inter', sans-serif; }
#root { position: relative; width: ${W}px; height: ${H}px; overflow: hidden; }
.f-poppins { font-family: 'Poppins', sans-serif; }
.f-space { font-family: 'Space Grotesk', sans-serif; }
.f-playfair { font-family: 'Playfair Display', serif; }
.f-mono { font-family: 'JetBrains Mono', monospace; }

/* Sunburst BG (Scenes 1 & 2 — exact Sikshya signature in Simulcast Plum!) */
.sunburst-bg {
  position: absolute; inset: 0;
  background: radial-gradient(circle at 50% 42%, #4A1B7A 0%, #2B0D3A 52%, #190724 100%);
  overflow: hidden;
}
.sunburst-rays {
  position: absolute; top: 42%; left: 50%; width: 2800px; height: 2800px;
  margin-left: -1400px; margin-top: -1400px;
  background: repeating-conic-gradient(from 0deg, rgba(225,29,114,0.13) 0deg 10deg, transparent 10deg 20deg);
}
.sunburst-vig {
  position: absolute; inset: 0;
  background: radial-gradient(circle at 50% 42%, transparent 25%, rgba(16,4,24,0.58) 100%);
}

/* Pearl Dot-Grid BG (Scenes 3 - 10 — exact Sikshya light feel in Simulcast theme!) */
.pearl-bg {
  position: absolute; inset: 0;
  background:
    linear-gradient(rgba(43,13,58,0.045) 1px, transparent 1px),
    linear-gradient(90deg, rgba(43,13,58,0.045) 1px, transparent 1px),
    radial-gradient(circle at 88% 8%, rgba(225,29,114,0.11), transparent 36%),
    radial-gradient(circle at 12% 92%, rgba(124,58,237,0.09), transparent 36%),
    #FAF8FB;
  background-size: 62px 62px, 62px 62px, 100% 100%, 100% 100%, 100% 100%;
}

/* Persistent top header bar (Sikshya progress dots!) */
.top-bar {
  position: absolute; top: 92px; left: 68px; right: 68px;
  display: flex; align-items: center; justify-content: space-between; z-index: 25;
}
.top-brand { display: flex; align-items: center; gap: 15px; }
.st-mini {
  width: 50px; height: 50px; border-radius: 14px;
  background: linear-gradient(135deg, #E11D72, #2B0D3A);
  color: #FFFFFF; font-weight: 900; font-size: 20px;
  display: flex; align-items: center; justify-content: center;
  box-shadow: 0 8px 20px rgba(43,13,58,0.22);
}
.top-label { font-size: 21px; font-weight: 800; color: #2B0D3A; letter-spacing: 0.05em; }
.top-dots { display: flex; align-items: center; gap: 8px; }
.tdot { width: 10px; height: 10px; border-radius: 999px; background: rgba(43,13,58,0.16); }
.tdot.done { background: #10B981; }
.tdot.active { width: 28px; background: #E11D72; }

/* Section header (exact Sikshya badge + pill + bold title + underline!) */
.sec-head {
  position: absolute; top: 205px; left: 68px; right: 68px;
  display: flex; align-items: center; gap: 24px; z-index: 20;
}
.sec-icon {
  width: 94px; height: 94px; border-radius: 26px;
  display: flex; align-items: center; justify-content: center;
  flex-shrink: 0; font-size: 44px; color: #FFFFFF;
  box-shadow: 0 18px 34px rgba(43,13,58,0.16);
}
.sec-meta { display: flex; flex-direction: column; gap: 9px; }
.sec-pill {
  display: inline-flex; align-self: flex-start;
  padding: 7px 18px; border-radius: 999px;
  font-family: 'JetBrains Mono', monospace;
  font-size: 18px; font-weight: 800; letter-spacing: 0.08em;
  color: #FFFFFF; background: #2B0D3A;
}
.sec-title { font-size: 56px; font-weight: 900; color: #2B0D3A; line-height: 1.08; letter-spacing: -0.025em; }
.sec-underline {
  position: absolute; top: 344px; left: 68px; right: 68px;
  height: 7px; border-radius: 999px; transform-origin: left center;
}

.logo-pill {
  background: #FFFFFF; border-radius: 28px; padding: 20px 38px;
  box-shadow: 0 24px 60px rgba(0,0,0,0.28);
  display: inline-flex; align-items: center; justify-content: center;
}
.logo-pill img { height: 64px; width: auto; display: block; }

.tilt-badge {
  background: linear-gradient(135deg, #FF4D94 0%, #E11D72 60%, #B8145C 100%);
  border: 9px solid #FFFFFF; border-radius: 38px;
  padding: 18px 66px; transform: rotate(-3.5deg);
  box-shadow: 0 26px 60px rgba(0,0,0,0.34), 0 12px 0 #190724;
  text-align: center;
}
.tilt-badge span {
  display: block; font-size: 108px; font-weight: 900;
  color: #FFFFFF; line-height: 1.04; letter-spacing: 0.01em;
}

/* Persistent bottom caption pill (Sikshya signature!) */
.cap-host {
  position: absolute; bottom: 100px; left: 56px; right: 56px;
  display: flex; justify-content: center; z-index: 90;
}
.cap-pill {
  background: #2B0D3A; border: 3px solid #E11D72; border-radius: 999px;
  padding: 16px 32px 16px 20px; display: flex; align-items: center; gap: 20px;
  box-shadow: 0 18px 42px rgba(25,7,36,0.38); max-width: 960px;
}
.cap-av {
  width: 60px; height: 60px; border-radius: 18px;
  background: linear-gradient(135deg, #FF4D94, #E11D72);
  display: flex; align-items: center; justify-content: center;
  font-size: 30px; flex-shrink: 0; color: #FFFFFF;
}
.cap-text { font-size: 31px; font-weight: 700; color: #FFFFFF; line-height: 1.24; }
.cap-hi { color: #FFE066; }
`;

function makeHeader(activeIdx) {
  return `
  <div class="top-bar">
    <div class="top-brand">
      <div class="st-mini">ST</div>
      <span class="top-label">SIMULCAST · NEPAL</span>
    </div>
    <div class="top-dots">
      ${Array.from({ length: 8 }, (_, i) => `<span class="tdot ${i === activeIdx ? 'active' : i < activeIdx ? 'done' : ''}"></span>`).join('')}
    </div>
  </div>`;
}

function capJs(cues) {
  return cues
    .map(
      (c) => `
    tl.to('#cap-pill', { opacity: 0.2, y: 6, duration: 0.12 }, ${Math.max(0, c.t - 0.12).toFixed(2)});
    tl.call(() => { const el = document.getElementById('cap-text'); if (el) el.innerHTML = ${JSON.stringify(c.html)}; }, null, ${c.t.toFixed(2)});
    tl.to('#cap-pill', { opacity: 1, y: 0, duration: 0.22, ease: 'power3.out' }, ${(c.t + 0.01).toFixed(2)});`
    )
    .join('\n');
}

function getSceneSpec(sc) {
  const dur = Number(sc.sceneDuration);
  const f = (r) => Number((dur * r).toFixed(2));

  switch (sc.id) {
    // 1. SUNBURST HOOK
    case 'sc_01':
      return {
        bg: '#2B0D3A',
        assets: ['logo-wordmark.png'],
        firstCap: 'Build your <span class="cap-hi">TV, ISP or Software</span> platform',
        html: `
          <div class="sunburst-bg"><div class="sunburst-rays" id="rays1"></div><div class="sunburst-vig"></div></div>
          <div style="position:relative;z-index:12;width:100%;height:100%;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:38px;padding-bottom:130px;">
            <div class="logo-pill" id="s1-logo"><img src="assets/web/logo-wordmark.png" /></div>
            <div id="s1-w1" style="font-size:74px;font-weight:900;color:#FFFFFF;text-align:center;line-height:1.12;padding:0 56px;">Your Complete</div>
            <div class="tilt-badge" id="s1-badge"><span>ALL-IN-ONE</span></div>
            <div id="s1-w2" style="font-size:80px;font-weight:900;color:#FFFFFF;text-align:center;line-height:1.1;">Tech Partner</div>
            <div id="s1-chip" style="padding:14px 30px;border-radius:999px;background:rgba(255,255,255,0.14);border:2px solid rgba(255,255,255,0.34);color:#FFE4F0;font-family:'JetBrains Mono',monospace;font-size:24px;font-weight:700;letter-spacing:0.08em;">
              BROADCAST · SOFTWARE · CLOUD
            </div>
          </div>`,
        script: `
          tl.to('#rays1', { rotation: 65, duration: ${dur}, ease: 'none' }, 0);
          tl.from('#s1-logo', { y: -60, scale: 0.72, opacity: 0, duration: 0.45, ease: 'back.out(1.7)' }, 0.05);
          tl.from('#s1-w1', { y: 40, opacity: 0, duration: 0.38, ease: 'power3.out' }, 0.22);
          tl.from('#s1-badge', { scale: 0.35, rotation: -14, opacity: 0, duration: 0.5, ease: 'back.out(2)' }, 0.42);
          tl.from('#s1-w2', { y: 46, opacity: 0, duration: 0.4, ease: 'power3.out' }, 0.65);
          tl.from('#s1-chip', { y: 30, opacity: 0, duration: 0.42, ease: 'back.out(1.5)' }, 0.92);
          tl.to('#s1-badge', { scale: 1.05, duration: 0.7, yoyo: true, repeat: 4, ease: 'sine.inOut' }, 1.2);
          ${capJs([
            { t: f(0.48), html: 'Meet <span class="cap-hi">Simulcast Technologies</span>' },
            { t: f(0.74), html: 'Nepal’s complete <span class="cap-hi">all-in-one</span> tech partner' },
          ])}`,
      };

    // 2. SUNBURST VALUE COUNTER (6+ VENDORS -> RED STRIKE -> 1 PARTNER!)
    case 'sc_02':
      return {
        bg: '#2B0D3A',
        assets: [],
        firstCap: 'Most teams juggle <span class="cap-hi">6 different vendors</span>',
        html: `
          <div class="sunburst-bg"><div class="sunburst-rays" id="rays2"></div><div class="sunburst-vig"></div></div>
          <div style="position:relative;z-index:12;width:100%;height:100%;display:flex;flex-direction:column;align-items:center;padding:175px 54px 250px;gap:42px;">
            <div style="display:flex;align-items:center;justify-content:center;gap:16px;">
              ${Object.values(ICONS).map((svg) => `<div class="s2-ic" style="width:118px;height:118px;background:#FFFFFF;border-radius:28px;padding:20px;box-shadow:0 16px 34px rgba(0,0,0,0.28);">${svg}</div>`).join('')}
            </div>
            <div id="s2-sub" style="font-size:48px;font-weight:800;color:#FFE4F0;margin-top:34px;text-align:center;">Managing Everything Separately</div>
            <div id="s2-box" style="position:relative;background:#FFFFFF;border-radius:40px;padding:44px 72px;box-shadow:0 32px 72px rgba(0,0,0,0.34);min-width:800px;text-align:center;">
              <div id="s2-num" style="font-size:112px;font-weight:900;color:#2B0D3A;line-height:1.05;">2 Vendors</div>
              <svg viewBox="0 0 800 220" preserveAspectRatio="none" style="position:absolute;inset:-10px -16px;width:calc(100% + 32px);height:calc(100% + 20px);pointer-events:none;">
                <path id="s2-strike" d="M 35 168 L 765 56" stroke="#EF4444" stroke-width="24" stroke-linecap="round" fill="none" stroke-dasharray="760" stroke-dashoffset="760"/>
              </svg>
            </div>
            <div id="s2-slam"><div class="tilt-badge" style="padding:16px 68px;"><span>1 PARTNER</span></div></div>
            <div id="s2-proof" style="background:#FFFFFF;border-radius:999px;padding:20px 38px;display:flex;align-items:center;gap:20px;box-shadow:0 22px 46px rgba(0,0,0,0.26);margin-top:16px;">
              <div style="display:flex;">
                ${['#2B0D3A', '#E11D72', '#7C3AED', '#00C2A8'].map((c, i) => `<div style="width:50px;height:50px;border-radius:50%;background:${c};border:4px solid #FFFFFF;margin-left:${i ? -14 : 0}px;color:#fff;font-weight:900;font-size:20px;display:flex;align-items:center;justify-content:center;">${['A', 'T', 'F', 'K'][i]}</div>`).join('')}
              </div>
              <div style="font-size:34px;font-weight:800;color:#2B0D3A;">15+ Broadcasters & ISPs Trust Us!</div>
            </div>
          </div>`,
        script: `
          tl.to('#rays2', { rotation: 90, duration: ${dur}, ease: 'none' }, 0);
          tl.from('.s2-ic', { scale: 0.3, y: -40, opacity: 0, duration: 0.36, stagger: 0.08, ease: 'back.out(1.8)' }, 0.12);
          tl.from('#s2-sub', { y: 26, opacity: 0, duration: 0.38 }, 0.52);
          tl.from('#s2-box', { scale: 0.78, opacity: 0, duration: 0.42, ease: 'back.out(1.5)' }, 0.72);
          const vo = { v: 2 };
          tl.to(vo, { v: 6, duration: 2.2, ease: 'power1.out', onUpdate: () => { const el = document.getElementById('s2-num'); if (el) el.textContent = Math.round(vo.v) + '+ Vendors'; } }, 0.85);
          tl.to('#s2-strike', { strokeDashoffset: 0, duration: 0.48, ease: 'power3.inOut' }, ${f(0.52)});
          tl.from('#s2-slam', { scale: 2.0, rotation: 8, opacity: 0, duration: 0.48, ease: 'back.out(1.7)' }, ${f(0.58)});
          tl.from('#s2-proof', { y: 50, opacity: 0, duration: 0.46, ease: 'back.out(1.5)' }, ${f(0.70)});
          ${capJs([
            { t: f(0.30), html: 'Hardware, software, cloud, network & <span class="cap-hi">support</span>' },
            { t: f(0.58), html: 'Replace chaos with <span class="cap-hi">1 integrated partner</span>' },
            { t: f(0.80), html: 'Trusted by <span class="cap-hi">15+ broadcasters & ISPs</span>' },
          ])}`,
      };

    // 3. PEARL GRID OVERVIEW (PHONE/FRAME + 4 STAT TILES — exact Sikshya S3!)
    case 'sc_03':
      return {
        bg: '#FAF8FB',
        assets: ['streaming_dash.webp'],
        firstCap: 'Founded in <span class="cap-hi">2019 · Lalitpur, Nepal</span>',
        html: `
          <div class="pearl-bg"></div>
          ${makeHeader(0)}
          <div id="s3-head" style="position:absolute;top:192px;left:68px;right:68px;z-index:20;">
            <div class="f-mono" style="font-size:22px;font-weight:800;letter-spacing:0.14em;color:#E11D72;margin-bottom:10px;">SIMULCAST TECHNOLOGIES</div>
            <div style="display:flex;align-items:center;gap:22px;">
              <div style="width:82px;height:82px;border-radius:24px;background:linear-gradient(135deg,#E11D72,#2B0D3A);color:#fff;display:flex;align-items:center;justify-content:center;font-size:38px;">📡</div>
              <div style="font-size:64px;font-weight:900;color:#2B0D3A;letter-spacing:-0.025em;">Connected by design</div>
            </div>
          </div>
          <div style="position:absolute;top:400px;left:60px;right:60px;bottom:260px;display:flex;align-items:center;gap:34px;z-index:15;">
            <div id="s3-phone" style="width:515px;height:960px;background:#190724;border-radius:58px;padding:18px;box-shadow:0 42px 84px rgba(43,13,58,0.28);transform:rotate(-2.5deg);flex-shrink:0;position:relative;">
              <div style="position:absolute;top:26px;left:50%;transform:translateX(-50%);width:130px;height:26px;border-radius:999px;background:#09020E;z-index:5;"></div>
              <div style="width:100%;height:100%;border-radius:42px;overflow:hidden;background:#FFFFFF;display:flex;flex-direction:column;justify-content:center;">
                <img src="assets/web/streaming_dash.webp" style="width:100%;height:68%;object-fit:contain;background:#FFFFFF;display:block;" />
                <div style="padding:28px 26px;background:#FAF8FB;border-top:2px solid #EEE8EF;flex:1;display:flex;flex-direction:column;justify-content:center;gap:10px;">
                  <div class="f-mono" style="font-size:18px;font-weight:800;color:#E11D72;">UNIFIED PLATFORM</div>
                  <div style="font-size:30px;font-weight:900;color:#2B0D3A;line-height:1.15;">Broadcast, Cloud & Software</div>
                  <div style="font-size:21px;font-weight:600;color:#554262;">Engineered end-to-end in Nepal</div>
                </div>
              </div>
            </div>
            <div style="flex:1;display:flex;flex-direction:column;gap:26px;">
              <div class="s3-st" style="background:#FFFFFF;border-radius:30px;padding:30px 28px;border:2px solid #EEE8EF;box-shadow:0 16px 36px rgba(43,13,58,0.09);">
                <div style="font-size:36px;">🕒</div><div style="font-size:56px;font-weight:900;color:#2B0D3A;line-height:1.05;">24/7</div><div style="font-size:26px;font-weight:700;color:#554262;">Mission-Critical</div>
              </div>
              <div class="s3-st" style="background:#FFFFFF;border-radius:30px;padding:30px 28px;border:2px solid #EEE8EF;box-shadow:0 16px 36px rgba(43,13,58,0.09);">
                <div style="font-size:36px;">🧩</div><div style="font-size:56px;font-weight:900;color:#E11D72;line-height:1.05;">6+</div><div style="font-size:26px;font-weight:700;color:#554262;">Core Disciplines</div>
              </div>
              <div class="s3-st" style="background:#FFFFFF;border-radius:30px;padding:30px 28px;border:2px solid #EEE8EF;box-shadow:0 16px 36px rgba(43,13,58,0.09);">
                <div style="font-size:36px;">🇳🇵</div><div style="font-size:52px;font-weight:900;color:#2B0D3A;line-height:1.05;">2019</div><div style="font-size:26px;font-weight:700;color:#554262;">Built in Nepal</div>
              </div>
              <div class="s3-st" style="background:#FFFFFF;border-radius:30px;padding:30px 28px;border:2px solid #EEE8EF;box-shadow:0 16px 36px rgba(43,13,58,0.09);">
                <div style="font-size:36px;">🛡️</div><div style="font-size:48px;font-weight:900;color:#00A38E;line-height:1.05;">AMC SLA</div><div style="font-size:26px;font-weight:700;color:#554262;">Ongoing Care</div>
              </div>
            </div>
          </div>`,
        script: `
          tl.from('#s3-head', { y: -32, opacity: 0, duration: 0.45 }, 0.08);
          tl.from('#s3-phone', { x: -130, rotation: -10, opacity: 0, duration: 0.65, ease: 'back.out(1.4)' }, 0.16);
          tl.to('#s3-phone', { y: -14, duration: 2.2, yoyo: true, repeat: 3, ease: 'sine.inOut' }, 0.9);
          tl.from('.s3-st', { x: 90, opacity: 0, scale: 0.9, duration: 0.45, stagger: 1.05, ease: 'back.out(1.5)' }, 0.65);
          ${capJs([
            { t: f(0.40), html: 'Mission-critical systems built to run <span class="cap-hi">24/7</span>' },
            { t: f(0.72), html: 'Planning, install, training & <span class="cap-hi">AMC support</span>' },
          ])}`,
      };

    // 4. 7 CORE CAPABILITIES ICON GRID (exact Sikshya AI Tools layout!)
    case 'sc_04':
      return {
        bg: '#FAF8FB',
        assets: [],
        firstCap: 'Everything you need <span class="cap-hi">under one roof</span>',
        html: `
          <div class="pearl-bg"></div>
          ${makeHeader(1)}
          <div class="sec-head" id="s4-h">
            <div class="sec-icon" style="background:linear-gradient(135deg,#E11D72,#B8145C);">⚡</div>
            <div class="sec-meta"><span class="sec-pill">ONE ROOF</span><div class="sec-title">7 Core Capabilities</div></div>
          </div>
          <div class="sec-underline" id="s4-line" style="background:#E11D72;"></div>
          <div style="position:absolute;top:445px;left:64px;right:64px;display:flex;flex-wrap:wrap;justify-content:center;gap:42px 34px;z-index:15;">
            ${[
              [ICONS.playout, 'Broadcast Playout'],
              [ICONS.cg, 'On-Air CG'],
              [ICONS.nrcs, 'Newsroom NRCS'],
              [ICONS.ott, 'IPTV / OTT'],
              [ICONS.oss, 'OSS / BSS Billing'],
              [ICONS.ai, 'Agentic AI'],
              [ICONS.cloud, 'Cloud & Servers'],
            ]
              .map(
                ([svg, label]) => `
              <div class="s4-t" style="width:286px;display:flex;flex-direction:column;align-items:center;gap:18px;">
                <div style="width:228px;height:228px;border-radius:46px;background:#FFFFFF;padding:42px;border:2px solid #EEE8EF;box-shadow:0 22px 46px rgba(43,13,58,0.11);">${svg}</div>
                <div style="font-size:30px;font-weight:800;color:#2B0D3A;text-align:center;">${label}</div>
              </div>`
              )
              .join('')}
          </div>`,
        script: `
          tl.from('#s4-h', { y: -28, opacity: 0, duration: 0.42 }, 0.08);
          tl.from('#s4-line', { scaleX: 0, duration: 0.45, ease: 'power3.out' }, 0.22);
          tl.from('.s4-t', { y: 60, scale: 0.65, opacity: 0, duration: 0.45, stagger: 0.95, ease: 'back.out(1.7)' }, 0.42);
          ${capJs([
            { t: f(0.28), html: 'Playout, <span class="cap-hi">On-Air CG</span> & Newsroom NRCS' },
            { t: f(0.56), html: '<span class="cap-hi">IPTV/OTT</span> & Telecom OSS/BSS billing' },
            { t: f(0.78), html: '<span class="cap-hi">Agentic AI</span> & enterprise Cloud servers' },
          ])}`,
      };

    // 5. 5 COMPLETE SOLUTIONS STACK (exact Sikshya Syllabus cards!)
    case 'sc_05':
      return {
        bg: '#FAF8FB',
        assets: [],
        firstCap: '<span class="cap-hi">5 complete solutions</span> for real operations',
        html: `
          <div class="pearl-bg"></div>
          ${makeHeader(2)}
          <div class="sec-head" id="s5-h">
            <div class="sec-icon" style="background:linear-gradient(135deg,#7C3AED,#2B0D3A);">🧩</div>
            <div class="sec-meta"><span class="sec-pill">5 SOLUTIONS</span><div class="sec-title">What We Build</div></div>
          </div>
          <div class="sec-underline" id="s5-line" style="background:#7C3AED;"></div>
          <div style="position:absolute;top:415px;left:64px;right:64px;display:flex;flex-direction:column;gap:30px;z-index:15;">
            ${[
              ['#E11D72', '#FCE7F3', '📺', 'Broadcast & Media', 'Playout, CG, NRCS, MAM & DVB Headends', '24/7', 'LIVE'],
              ['#2B0D3A', '#F3E8FF', '💻', 'Custom Software & SaaS', 'Web platforms, mobile apps & secure APIs', '100%', 'CUSTOM'],
              ['#00A38E', '#CCFBF1', '📡', 'Streaming & IPTV / OTT', 'Live ingest, transcoding & multiviewer walls', 'HD/4K', 'READY'],
              ['#7C3AED', '#EDE9FE', '🤖', 'Agentic AI Automation', 'Smart engagement & autonomous workflows', 'AUTO', 'FLOW'],
              ['#2563EB', '#DBEAFE', '🗄️', 'Data Centers & Networks', 'Resilient servers, fiber & enterprise security', 'HA', 'UPTIME'],
            ]
              .map(
                ([color, bg, em, title, desc, big, sm]) => `
              <div class="s5-c" style="background:#FFFFFF;border-radius:30px;padding:32px 34px;border:2px solid #EEE8EF;border-left:14px solid ${color};box-shadow:0 20px 44px rgba(43,13,58,0.09);display:flex;align-items:center;justify-content:space-between;gap:24px;">
                <div style="display:flex;align-items:center;gap:26px;">
                  <div style="width:82px;height:82px;border-radius:22px;background:${bg};display:flex;align-items:center;justify-content:center;font-size:40px;flex-shrink:0;">${em}</div>
                  <div>
                    <div style="font-size:38px;font-weight:900;color:#2B0D3A;line-height:1.12;">${title}</div>
                    <div style="font-size:24px;font-weight:600;color:#554262;margin-top:6px;">${desc}</div>
                  </div>
                </div>
                <div style="min-width:136px;padding:16px 18px;border-radius:22px;background:${color};color:#FFFFFF;text-align:center;flex-shrink:0;">
                  <div style="font-size:36px;font-weight:900;line-height:1;">${big}</div>
                  <div class="f-mono" style="font-size:15px;font-weight:800;letter-spacing:0.08em;margin-top:4px;">${sm}</div>
                </div>
              </div>`
              )
              .join('')}
          </div>`,
        script: `
          tl.from('#s5-h', { y: -28, opacity: 0, duration: 0.42 }, 0.08);
          tl.from('#s5-line', { scaleX: 0, duration: 0.45 }, 0.20);
          const times = ${JSON.stringify([f(0.14), f(0.32), f(0.50), f(0.68), f(0.84)])};
          document.querySelectorAll('.s5-c').forEach((el, i) => {
            tl.from(el, { x: 140, opacity: 0, duration: 0.52, ease: 'back.out(1.3)' }, times[i]);
          });
          ${capJs([
            { t: f(0.16), html: '1. <span class="cap-hi">Broadcast & Media</span> · 24/7 playout' },
            { t: f(0.34), html: '2. <span class="cap-hi">Custom Software & SaaS</span>' },
            { t: f(0.52), html: '3. <span class="cap-hi">IPTV, OTT & Multiviewer</span> walls' },
            { t: f(0.70), html: '4. <span class="cap-hi">Agentic AI</span> smart automation' },
            { t: f(0.85), html: '5. <span class="cap-hi">Data Centers</span> & secure networks' },
          ])}`,
      };

    // 6. COST / COMPLEXITY COMPARISON BAR (exact Sikshya market price card!)
    case 'sc_06':
      return {
        bg: '#FAF8FB',
        assets: [],
        firstCap: 'Disconnected vendors <span class="cap-hi">double costs & delays</span>',
        html: `
          <div class="pearl-bg"></div>
          ${makeHeader(3)}
          <div class="sec-head" id="s6-h">
            <div class="sec-icon" style="background:linear-gradient(135deg,#F43F5E,#E11D72);">⚖️</div>
            <div class="sec-meta"><span class="sec-pill" style="background:#E11D72;">THE DIFFERENCE</span><div class="sec-title">Why Integrate?</div></div>
          </div>
          <div id="s6-card" style="position:absolute;top:480px;left:68px;right:68px;background:#FFFFFF;border-radius:42px;padding:64px 56px;border:2px solid #EEE8EF;box-shadow:0 32px 72px rgba(43,13,58,0.12);z-index:15;display:flex;flex-direction:column;gap:48px;">
            <div style="font-size:38px;font-weight:800;color:#554262;text-align:center;">Fragmented Multi-Vendor Setup</div>
            <div style="width:100%;height:52px;border-radius:999px;background:#E2E8F0;padding:6px;overflow:hidden;">
              <div id="s6-bar" style="width:100%;height:100%;border-radius:999px;background:linear-gradient(90deg,#F59E0B,#F97316,#EF4444);transform-origin:left center;"></div>
            </div>
            <div style="position:relative;display:flex;justify-content:space-between;align-items:flex-end;">
              <div><div style="font-size:66px;font-weight:900;color:#2B0D3A;line-height:1;">6 Vendors</div><div style="font-size:28px;font-weight:700;color:#64748B;margin-top:6px;">Broken handoffs</div></div>
              <div style="text-align:right;"><div style="font-size:66px;font-weight:900;color:#E11D72;line-height:1;">2× Cost</div><div style="font-size:28px;font-weight:700;color:#64748B;margin-top:6px;">Support delays</div></div>
              <svg viewBox="0 0 820 80" preserveAspectRatio="none" style="position:absolute;left:-14px;right:-14px;top:4px;height:72px;pointer-events:none;">
                <path id="s6-strike" d="M 10 42 L 810 42" stroke="#EF4444" stroke-width="14" stroke-linecap="round" fill="none" stroke-dasharray="820" stroke-dashoffset="820"/>
              </svg>
            </div>
            <div id="s6-win" style="background:linear-gradient(135deg,#2B0D3A,#E11D72);border-radius:30px;padding:34px 36px;color:#FFFFFF;text-align:center;">
              <div class="f-mono" style="font-size:20px;font-weight:800;color:#FFE066;letter-spacing:0.12em;">WITH SIMULCAST</div>
              <div style="font-size:48px;font-weight:900;margin-top:8px;">1 Team · Zero Gaps</div>
              <div style="font-size:26px;font-weight:600;color:#FFE4F0;margin-top:6px;">Faster deploy · Clear accountability</div>
            </div>
          </div>`,
        script: `
          tl.from('#s6-h', { y: -28, opacity: 0, duration: 0.42 }, 0.08);
          tl.from('#s6-card', { scale: 0.9, y: 40, opacity: 0, duration: 0.48, ease: 'back.out(1.4)' }, 0.22);
          tl.from('#s6-bar', { scaleX: 0, duration: 2.2, ease: 'power2.out' }, 0.55);
          tl.to('#s6-strike', { strokeDashoffset: 0, duration: 0.65, ease: 'power3.inOut' }, ${f(0.45)});
          tl.from('#s6-win', { scale: 0.85, y: 30, opacity: 0, duration: 0.5, ease: 'back.out(1.6)' }, ${f(0.56)});
          ${capJs([
            { t: f(0.52), html: 'Simulcast makes every piece <span class="cap-hi">work together</span>' },
            { t: f(0.80), html: 'Faster deploy · <span class="cap-hi">Zero gaps</span>' },
          ])}`,
      };

    // 7. 10x10 CONNECTED NETWORK DOT MATRIX (exact Sikshya seat matrix!)
    case 'sc_07': {
      const colors = ['#2B0D3A', '#E11D72', '#7C3AED', '#00C2A8', '#F59E0B', '#10B981', '#EC4899', '#4A1B7A'];
      const dots = Array.from({ length: 100 }, (_, i) => {
        if (i === 46) return `<div id="dot-you" style="width:100%;aspect-ratio:1;border-radius:50%;background:#E11D72;display:flex;align-items:center;justify-content:center;color:#fff;font-size:17px;font-weight:900;box-shadow:0 0 0 10px rgba(225,29,114,0.28);position:relative;z-index:5;">YOU?</div>`;
        return `<div class="ndot" style="width:100%;aspect-ratio:1;border-radius:50%;background:${colors[(i * 7 + (i % 9) * 3) % colors.length]};"></div>`;
      }).join('');
      return {
        bg: '#FAF8FB',
        assets: [],
        firstCap: 'Studios, newsrooms & hubs <span class="cap-hi">connected nationwide</span>',
        html: `
          <div class="pearl-bg"></div>
          ${makeHeader(4)}
          <div class="sec-head" id="s7-h">
            <div class="sec-icon" style="background:linear-gradient(135deg,#00C2A8,#0F766E);">🌐</div>
            <div class="sec-meta"><span class="sec-pill" style="background:#0F766E;">LIVE NETWORK</span><div class="sec-title">Your Node Is Next!</div></div>
          </div>
          <div id="s7-mat" style="position:absolute;top:430px;left:68px;right:68px;background:#FFFFFF;border-radius:42px;padding:46px;border:2px solid #EEE8EF;box-shadow:0 28px 62px rgba(43,13,58,0.12);display:grid;grid-template-columns:repeat(10,1fr);gap:18px;z-index:15;">${dots}</div>
          <div id="s7-foot" style="position:absolute;top:1380px;left:68px;right:68px;text-align:center;z-index:15;">
            <div style="font-size:48px;font-weight:900;color:#2B0D3A;">Dozens of Live Systems Running</div>
            <div style="font-size:52px;font-weight:900;color:#E11D72;margin-top:12px;">Now It’s Your Turn! 🚀</div>
          </div>`,
        script: `
          tl.from('#s7-h', { y: -28, opacity: 0, duration: 0.42 }, 0.08);
          tl.from('#s7-mat', { scale: 0.92, opacity: 0, duration: 0.4 }, 0.16);
          tl.from('.ndot', { scale: 0, opacity: 0, duration: 0.25, stagger: { amount: 2.2, from: 'start' }, ease: 'back.out(1.7)' }, 0.30);
          tl.from('#dot-you', { scale: 0, duration: 0.45, ease: 'back.out(2)' }, 2.1);
          tl.to('#dot-you', { scale: 1.28, duration: 0.55, yoyo: true, repeat: 6, ease: 'sine.inOut' }, 2.6);
          tl.from('#s7-foot', { y: 45, opacity: 0, duration: 0.5, ease: 'back.out(1.4)' }, 2.5);
          ${capJs([
            { t: f(0.58), html: 'Now it’s <span class="cap-hi">your turn</span> to upgrade!' },
          ])}`,
      };
    }

    // 8. 5-STAGE DELIVERY ROADMAP (exact Sikshya milestone cards!)
    case 'sc_08':
      return {
        bg: '#FAF8FB',
        assets: [],
        firstCap: 'Simple <span class="cap-hi">5-stage delivery</span> roadmap',
        html: `
          <div class="pearl-bg"></div>
          ${makeHeader(5)}
          <div class="sec-head" id="s8-h">
            <div class="sec-icon" style="background:linear-gradient(135deg,#2B0D3A,#4A1B7A);">🗺️</div>
            <div class="sec-meta"><span class="sec-pill">HOW WE DELIVER</span><div class="sec-title">5 Simple Steps</div></div>
          </div>
          <div style="position:absolute;top:425px;left:68px;right:68px;display:flex;flex-direction:column;gap:30px;z-index:15;">
            ${[
              ['01', '#E11D72', 'Understand', 'Listen, survey & clarify your workflow goals'],
              ['02', '#7C3AED', 'Architect', 'Design modular software & hardware blueprint'],
              ['03', '#2B0D3A', 'Integrate', 'Install, configure, test & commission live'],
              ['04', '#00A38E', 'Train', 'Hands-on training for your operations team'],
              ['05', '#10B981', 'AMC Support', 'Long-term maintenance & SLA protection'],
            ]
              .map(
                ([num, col, t, d]) => `
              <div class="s8-card" style="background:#FFFFFF;border-radius:30px;padding:34px 36px;border:2px solid #EEE8EF;box-shadow:0 20px 44px rgba(43,13,58,0.09);display:flex;align-items:center;gap:28px;">
                <div style="width:94px;height:94px;border-radius:26px;background:${col};color:#FFFFFF;font-size:42px;font-weight:900;display:flex;align-items:center;justify-content:center;flex-shrink:0;">${num}</div>
                <div>
                  <div style="font-size:42px;font-weight:900;color:#2B0D3A;line-height:1.1;">${t}</div>
                  <div style="font-size:25px;font-weight:600;color:#554262;margin-top:6px;">${d}</div>
                </div>
              </div>`
              )
              .join('')}
          </div>`,
        script: `
          tl.from('#s8-h', { y: -28, opacity: 0, duration: 0.42 }, 0.08);
          const times = ${JSON.stringify([f(0.16), f(0.32), f(0.48), f(0.64), f(0.80)])};
          document.querySelectorAll('.s8-card').forEach((el, i) => {
            tl.from(el, { y: 50, opacity: 0, scale: 0.94, duration: 0.48, ease: 'back.out(1.4)' }, times[i]);
          });
          ${capJs([
            { t: f(0.20), html: 'Step 1–2: <span class="cap-hi">Understand & Architect</span>' },
            { t: f(0.52), html: 'Step 3–4: <span class="cap-hi">Integrate & Train</span>' },
            { t: f(0.80), html: 'Step 5: <span class="cap-hi">Long-term AMC Support</span>' },
          ])}`,
      };

    // 9. TRUSTED PARTNERS 3x4 GRID
    case 'sc_09': {
      const partners = [
        'AP1 HD', 'TV TODAY', 'FEWA HD',
        'LAXMI TV', 'EARTH NEWS', 'KISAN NET',
        'BLACKMAGIC', 'YOLOLIV', 'AVMATRIX',
        'APPAN TV', 'KANCHAN SKY', 'FEELWORLD',
      ];
      return {
        bg: '#FAF8FB',
        assets: [],
        firstCap: 'Trusted by <span class="cap-hi">Nepal’s top broadcasters</span>',
        html: `
          <div class="pearl-bg"></div>
          ${makeHeader(6)}
          <div class="sec-head" id="s9-h">
            <div class="sec-icon" style="background:linear-gradient(135deg,#E11D72,#2B0D3A);">🏆</div>
            <div class="sec-meta"><span class="sec-pill">PROVEN TRUST</span><div class="sec-title">Clients & Partners</div></div>
          </div>
          <div style="position:absolute;top:430px;left:64px;right:64px;display:grid;grid-template-columns:repeat(3,1fr);gap:26px;z-index:15;">
            ${partners
              .map(
                (p, i) => `
              <div class="s9-p" style="background:${i % 4 === 1 ? '#2B0D3A' : i % 5 === 2 ? '#E11D72' : '#FFFFFF'};color:${i % 4 === 1 || i % 5 === 2 ? '#FFFFFF' : '#2B0D3A'};border:2px solid #E9E2EE;border-radius:28px;height:184px;display:flex;align-items:center;justify-content:center;font-family:'Space Grotesk',sans-serif;font-size:32px;font-weight:800;text-align:center;padding:18px;box-shadow:0 18px 38px rgba(43,13,58,0.09);">
                ${p}
              </div>`
              )
              .join('')}
          </div>
          <div id="s9-note" style="position:absolute;top:1340px;left:68px;right:68px;background:#FFFFFF;border-radius:30px;padding:34px;text-align:center;border:2px solid #EEE8EF;box-shadow:0 18px 38px rgba(43,13,58,0.08);">
            <div style="font-size:38px;font-weight:900;color:#2B0D3A;">Serving Broadcasters, ISPs & Schools</div>
            <div style="font-size:26px;font-weight:600;color:#E11D72;margin-top:8px;">Across Nepal & Beyond</div>
          </div>`,
        script: `
          tl.from('#s9-h', { y: -28, opacity: 0, duration: 0.42 }, 0.08);
          tl.from('.s9-p', { scale: 0.65, y: 30, opacity: 0, duration: 0.4, stagger: 0.14, ease: 'back.out(1.6)' }, 0.25);
          tl.from('#s9-note', { y: 36, opacity: 0, duration: 0.48 }, 2.2);
          ${capJs([
            { t: f(0.50), html: 'AP1 HD, TV Today, Fewa HD, <span class="cap-hi">Laxmi TV & Kisan Net</span>' },
          ])}`,
      };
    }

    // 10. CONTACT & SUPPORT CTA (exact Sikshya S10 Help & Support style!)
    default:
      return {
        bg: '#FAF8FB',
        assets: ['logo-wordmark.png', 'support_net.webp'],
        firstCap: 'Visit <span class="cap-hi">simulcast.com.np</span> today',
        html: `
          <div class="pearl-bg"></div>
          ${makeHeader(7)}
          <div style="position:relative;z-index:15;width:100%;height:100%;display:flex;flex-direction:column;align-items:center;padding:190px 64px 230px;gap:32px;">
            <div class="logo-pill" id="s10-logo"><img src="assets/web/logo-wordmark.png" style="height:68px;" /></div>
            <div style="font-size:58px;font-weight:900;color:#2B0D3A;text-align:center;line-height:1.1;">Let’s Build Together</div>
            <div style="width:100%;display:grid;grid-template-columns:1fr 1fr;gap:26px;">
              <div class="s10-c" style="background:#FFFFFF;border-radius:32px;padding:34px 24px;text-align:center;border:2px solid #EEE8EF;box-shadow:0 20px 44px rgba(43,13,58,0.09);">
                <div style="font-size:50px;">🌐</div>
                <div style="font-size:32px;font-weight:900;color:#2B0D3A;margin-top:8px;">Website</div>
                <div style="font-size:25px;font-weight:700;color:#E11D72;margin-top:6px;">simulcast.com.np</div>
              </div>
              <div class="s10-c" style="background:#FFFFFF;border-radius:32px;padding:34px 24px;text-align:center;border:2px solid #EEE8EF;box-shadow:0 20px 44px rgba(43,13,58,0.09);">
                <div style="font-size:50px;">✉️</div>
                <div style="font-size:32px;font-weight:900;color:#2B0D3A;margin-top:8px;">Email Us</div>
                <div style="font-size:22px;font-weight:700;color:#7C3AED;margin-top:6px;">info@simulcast.com.np</div>
              </div>
            </div>
            <div id="s10-wa" style="width:100%;background:linear-gradient(135deg,#22C55E,#16A34A);border-radius:38px;padding:42px 36px;text-align:center;color:#FFFFFF;box-shadow:0 26px 56px rgba(22,163,74,0.34);">
              <div style="font-size:36px;font-weight:800;">📞 Call / WhatsApp Support</div>
              <div style="font-size:62px;font-weight:900;margin-top:10px;letter-spacing:-0.015em;">+977 9851188274</div>
              <div style="font-size:32px;font-weight:700;opacity:0.92;margin-top:6px;">+977 9814823222</div>
            </div>
            <div style="width:100%;display:grid;grid-template-columns:380px 1fr;gap:28px;align-items:center;">
              <div id="s10-img" style="background:#FFFFFF;border-radius:32px;padding:16px;border:4px solid #E11D72;box-shadow:0 20px 44px rgba(43,13,58,0.12);overflow:hidden;">
                <img src="assets/web/support_net.webp" style="width:100%;height:260px;object-fit:cover;border-radius:20px;display:block;" />
              </div>
              <div id="s10-chk" style="background:#FFFFFF;border-radius:32px;padding:36px 32px;border:2px solid #EEE8EF;box-shadow:0 20px 44px rgba(43,13,58,0.09);display:flex;flex-direction:column;gap:24px;">
                <div style="font-size:34px;font-weight:900;color:#2B0D3A;">✅ Free Consultation</div>
                <div style="font-size:34px;font-weight:900;color:#2B0D3A;">✅ Custom System Design</div>
                <div style="font-size:34px;font-weight:900;color:#2B0D3A;">✅ 24/7 AMC Support</div>
              </div>
            </div>
            <div id="s10-addr" style="background:#2B0D3A;color:#FFFFFF;border-radius:999px;padding:20px 42px;font-size:28px;font-weight:700;text-align:center;">
              📍 Kumaripati, Lagankhel Road · Lalitpur, Nepal
            </div>
          </div>`,
        script: `
          tl.from('#s10-logo', { y: -32, scale: 0.85, opacity: 0, duration: 0.45, ease: 'back.out(1.6)' }, 0.08);
          tl.from('.s10-c', { y: 40, opacity: 0, duration: 0.45, stagger: 0.16, ease: 'back.out(1.4)' }, 0.35);
          tl.from('#s10-wa', { scale: 0.82, opacity: 0, duration: 0.52, ease: 'back.out(1.6)' }, 0.82);
          tl.to('#s10-wa', { scale: 1.03, duration: 0.72, yoyo: true, repeat: 6, ease: 'sine.inOut' }, 1.6);
          tl.from('#s10-img', { x: -45, opacity: 0, duration: 0.48 }, 1.25);
          tl.from('#s10-chk', { x: 45, opacity: 0, duration: 0.48 }, 1.45);
          tl.from('#s10-addr', { y: 30, opacity: 0, duration: 0.45 }, 1.85);
          ${capJs([
            { t: f(0.40), html: 'Call <span class="cap-hi">+977 9851188274</span> or email us' },
            { t: f(0.75), html: 'Kumaripati, <span class="cap-hi">Lalitpur, Nepal</span>' },
          ])}`,
      };
  }
}

function buildHtml(sc) {
  const dur = Number(sc.sceneDuration);
  const spec = getSceneSpec(sc);
  const fontsCss = fs.existsSync(path.join(fontsDir, 'fonts.css'))
    ? fs.readFileSync(path.join(fontsDir, 'fonts.css'), 'utf8')
    : '';
  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8" />
<meta name="viewport" content="width=${W}, height=${H}, initial-scale=1.0" />
<style>
${fontsCss}
${BASE_CSS}
</style>
<script src="assets/gsap.min.js"></script>
</head>
<body style="background:${spec.bg};">
<div id="root" data-composition-id="scene" data-start="0" data-duration="${dur}" data-width="${W}" data-height="${H}" style="background:${spec.bg};">
  ${spec.html}
  <div class="cap-host">
    <div class="cap-pill" id="cap-pill"><div class="cap-av">📡</div><div class="cap-text" id="cap-text">${spec.firstCap}</div></div>
  </div>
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

function copyDir(src, dest) {
  fs.mkdirSync(dest, { recursive: true });
  for (const f of fs.readdirSync(src)) fs.copyFileSync(path.join(src, f), path.join(dest, f));
}

async function renderOne(sc) {
  const scDir = path.join(tmpDir, sc.id);
  fs.rmSync(scDir, { recursive: true, force: true });
  fs.mkdirSync(path.join(scDir, 'assets', 'web'), { recursive: true });
  fs.copyFileSync(gsapSrc, path.join(scDir, 'assets', 'gsap.min.js'));
  copyDir(fontsDir, path.join(scDir, 'assets', 'fonts'));
  const spec = getSceneSpec(sc);
  for (const a of spec.assets || []) {
    const src = path.join(webAssetsDir, a);
    if (fs.existsSync(src)) fs.copyFileSync(src, path.join(scDir, 'assets', 'web', a));
  }
  fs.writeFileSync(path.join(scDir, 'index.html'), buildHtml(sc), 'utf8');
  const outMp4 = path.join(scenesOutDir, `${sc.id}.mp4`);
  if (fs.existsSync(outMp4) && fs.statSync(outMp4).size > 200000 && process.env.FORCE_REBUILD !== '1') {
    console.log(`  CACHED ${sc.id}.mp4`);
    return;
  }
  console.log(`Rendering 9:16 ${sc.id} (${sc.title}, ${sc.sceneDuration}s)...`);
  await execFileAsync(
    process.execPath,
    [hyperframesBin, 'render', scDir, '--output', outMp4, '--fps', '30', '--quality', 'high', '--low-memory-mode'],
    { maxBuffer: 25 * 1024 * 1024 }
  );
  console.log(`  DONE ${sc.id}.mp4`);
}

async function stitchAll(tl) {
  const scenes = tl.scenes;
  const masterWav = path.join(workRoot, 'master_audio.wav');
  const inputs = [];
  const filters = [];
  const trDur = 0.28;
  const trs = ['fade', 'smoothleft', 'fade', 'smoothleft', 'fade', 'smoothleft', 'fade', 'smoothleft', 'fade'];

  scenes.forEach((sc, i) => {
    inputs.push('-i', path.join(scenesOutDir, `${sc.id}.mp4`));
    const pad = i < scenes.length - 1 ? `,tpad=stop_mode=clone:stop_duration=${trDur.toFixed(3)}` : '';
    filters.push(`[${i}:v]fps=30,setsar=1,format=yuv420p,settb=1/30${pad}[v${i}]`);
  });
  inputs.push('-i', masterWav);

  let cur = '[v0]';
  let offset = Number(scenes[0].sceneDuration);
  for (let i = 1; i < scenes.length; i++) {
    const out = i === scenes.length - 1 ? '[vout]' : `[vx${i}]`;
    filters.push(`${cur}[v${i}]xfade=transition=${trs[(i - 1) % trs.length]}:duration=${trDur.toFixed(3)}:offset=${offset.toFixed(3)}${out}`);
    cur = out;
    offset += Number(scenes[i].sceneDuration);
  }

  console.log(`Stitching 10 vertical scenes -> ${finalMp4} (${tl.totalDuration}s)...`);
  await execFileAsync(
    'ffmpeg',
    [
      '-y', ...inputs,
      '-filter_complex', filters.join(';'),
      '-map', '[vout]', '-map', `${scenes.length}:a`,
      '-t', String(tl.totalDuration),
      '-c:v', 'libx264', '-preset', 'fast', '-crf', '19', '-pix_fmt', 'yuv420p', '-r', '30',
      '-af', 'loudnorm=I=-14:TP=-1.5:LRA=9',
      '-c:a', 'aac', '-b:a', '192k', '-ar', '44100',
      '-movflags', '+faststart',
      finalMp4,
    ],
    { maxBuffer: 25 * 1024 * 1024 }
  );
  await execFileAsync('ffmpeg', ['-y', '-ss', '2.0', '-i', finalMp4, '-frames:v', '1', '-q:v', '2', posterJpg]);
  console.log('SIMULCAST_SIKSHYA_916_SUCCESS ->', finalMp4);
}

async function main() {
  const tl = JSON.parse(fs.readFileSync(path.join(workRoot, 'timeline.json'), 'utf8'));
  for (const sc of tl.scenes) await renderOne(sc);
  await stitchAll(tl);
}

main().catch((err) => {
  console.error('SIMULCAST_SIKSHYA_916_FAILED:', err.stderr || err.message || err);
  process.exit(1);
});
