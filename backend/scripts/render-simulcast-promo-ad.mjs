#!/usr/bin/env node
/**
 * Renders Simulcast Technologies Pvt. Ltd. (https://simulcast.com.np/) Official Promotional Ad
 * - 1280x720 @ 30fps, 8 distinct color-blocked After Effects-style kinetic acts
 * - Direct index.html + GSAP 3.15 per act (ZERO <template> sub-composition bugs!)
 * - Authentic Simulcast brand palette extracted live from simulcast.com.np:
 *     #E11D72 Broadcast Magenta | #2B0D3A Royal Plum | #FAF8FB Pearl | #0B0C16 Midnight | #7C3AED Violet | #10B981 Live Green
 * - Official Simulcast wordmarks, monogram & studio/cloud/AI visuals downloaded from simulcast.com.np
 * - Audio-synced phrase captions, active card focus cycling, trim-path signal waves & smooth xfade transitions
 * - Output: backend/uploads/shorts/simulcast-technologies-promo-ad.mp4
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
const workRoot = path.resolve(backendRoot, 'uploads/shorts/simulcast-promo-ad');
const webAssetsDir = path.join(workRoot, 'assets', 'web');
const fontsDir = path.resolve(backendRoot, 'uploads/shorts/kashtrix-promo-v2/fonts');
const scenesOutDir = path.join(workRoot, 'scenes');
const tmpDir = path.join(workRoot, '_hf_tmp');
const finalMp4 = path.resolve(backendRoot, 'uploads/shorts/simulcast-technologies-promo-ad.mp4');
const posterJpg = path.resolve(backendRoot, 'uploads/shorts/simulcast-technologies-promo-ad.jpg');
const hyperframesBin = path.resolve(backendRoot, 'node_modules/hyperframes/bin/hyperframes.mjs');
const gsapSrc = path.resolve(backendRoot, 'node_modules/hyperframes/dist/vendor/npm/gsap@3.15.0/dist/gsap.min.js');

fs.mkdirSync(scenesOutDir, { recursive: true });
fs.mkdirSync(tmpDir, { recursive: true });

const W = 1280;
const H = 720;

const BASE_CSS = `
* { box-sizing: border-box; margin: 0; padding: 0; }
html, body { width: ${W}px; height: ${H}px; overflow: hidden; -webkit-font-smoothing: antialiased; }
#root { position: relative; width: ${W}px; height: ${H}px; overflow: hidden; font-family: 'Inter', sans-serif; }
.f-poppins { font-family: 'Poppins', sans-serif; }
.f-playfair { font-family: 'Playfair Display', serif; }
.f-space { font-family: 'Space Grotesk', sans-serif; }
.f-syne { font-family: 'Syne', sans-serif; }
.f-mono { font-family: 'JetBrains Mono', monospace; }

.mask-line { overflow: hidden; display: block; }
.mask-inner { display: inline-block; }

.brand-top {
  position: absolute;
  top: 26px;
  left: 48px;
  right: 48px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  z-index: 30;
}
.live-pill {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  padding: 6px 14px;
  border-radius: 999px;
  font-family: 'JetBrains Mono', monospace;
  font-size: 11px;
  font-weight: 700;
  letter-spacing: 0.08em;
}
.live-dot {
  width: 8px;
  height: 8px;
  border-radius: 50%;
  background: #10B981;
  box-shadow: 0 0 10px rgba(16, 185, 129, 0.9);
}
.act-progress {
  position: absolute;
  top: 0;
  left: 0;
  height: 4px;
  width: 0%;
  background: linear-gradient(90deg, #E11D72, #7C3AED, #10B981);
  z-index: 50;
}
.media-card {
  position: relative;
  border-radius: 22px;
  overflow: hidden;
  box-shadow: 0 28px 66px -18px rgba(43, 13, 58, 0.34);
}
.media-card img {
  width: 100%;
  height: 100%;
  object-fit: cover;
  display: block;
}
.cap-strip {
  position: absolute;
  bottom: 20px;
  left: 50%;
  transform: translateX(-50%);
  z-index: 45;
  padding: 9px 24px;
  border-radius: 999px;
  font-family: 'Poppins', sans-serif;
  font-size: 15.5px;
  font-weight: 600;
  letter-spacing: -0.01em;
  white-space: nowrap;
  display: inline-flex;
  align-items: center;
  gap: 10px;
  box-shadow: 0 14px 36px rgba(11, 12, 22, 0.24);
}
.cap-strip.on-light { background: #2B0D3A; color: #FFFFFF; border: 1px solid rgba(225, 29, 114, 0.35); }
.cap-strip.on-dark { background: rgba(255, 255, 255, 0.95); color: #2B0D3A; }
.cap-strip.on-magenta { background: #0B0C16; color: #FFFFFF; }
.cap-dot { width: 8px; height: 8px; border-radius: 50%; background: #E11D72; flex-shrink: 0; }
.cap-strip.on-magenta .cap-dot { background: #FDE047; }

.eq-bars { display: inline-flex; align-items: flex-end; gap: 3px; height: 18px; }
.eq-bar { width: 3.5px; border-radius: 2px; background: #E11D72; height: 6px; }
`;

function captionAnimJs(cues) {
  return cues
    .map(
      (c) => `
    tl.to('#cap-box', { opacity: 0, y: 6, duration: 0.12, ease: 'power2.in' }, ${Math.max(0, c.t - 0.12).toFixed(2)});
    tl.call(() => { const el = document.getElementById('cap-text'); if (el) el.textContent = ${JSON.stringify(c.text)}; }, null, ${c.t.toFixed(2)});
    tl.to('#cap-box', { opacity: 1, y: 0, duration: 0.22, ease: 'power3.out' }, ${(c.t + 0.01).toFixed(2)});`
    )
    .join('\n');
}

function getActSpec(act) {
  const dur = Number(act.sceneDuration);
  const f = (r) => Number((dur * r).toFixed(2));

  switch (act.id) {
    // =========================================================
    // ACT 1: KINETIC EDITORIAL OPENING (Soft Pearl #FAF8FB + Plum + Magenta)
    // =========================================================
    case 'act_01':
      return {
        bg: '#FAF8FB',
        capClass: 'on-light',
        assets: ['logo-wordmark.png', 'logo-mark.png'],
        firstCap: 'Software. Systems. Infrastructure. Connected by design.',
        html: `
          <div style="position:absolute;inset:0;background:radial-gradient(circle at 86% 20%, rgba(225,29,114,0.12), transparent 42%), radial-gradient(circle at 12% 85%, rgba(124,58,237,0.10), transparent 44%), #FAF8FB;"></div>
          <!-- Subtle concentric broadcast wave SVG -->
          <svg viewBox="0 0 1280 720" style="position:absolute;inset:0;width:100%;height:100%;pointer-events:none;opacity:0.42;">
            <circle class="wave-c" cx="640" cy="360" r="150" fill="none" stroke="#E11D72" stroke-width="1.5" stroke-dasharray="10 8"/>
            <circle class="wave-c" cx="640" cy="360" r="260" fill="none" stroke="#2B0D3A" stroke-width="1" stroke-opacity="0.35"/>
            <circle class="wave-c" cx="640" cy="360" r="390" fill="none" stroke="#7C3AED" stroke-width="1" stroke-dasharray="6 14" stroke-opacity="0.3"/>
            <line x1="0" y1="360" x2="1280" y2="360" stroke="#2B0D3A" stroke-opacity="0.06" stroke-width="1"/>
            <line x1="640" y1="0" x2="640" y2="720" stroke="#2B0D3A" stroke-opacity="0.06" stroke-width="1"/>
          </svg>

          <!-- Kinetic giant wipe pill -->
          <div id="a1-wipe" style="position:absolute;top:0;left:0;width:100%;height:100%;background:#E11D72;transform:scaleX(0);transform-origin:left center;z-index:8;pointer-events:none;"></div>

          <div class="brand-top">
            <img id="a1-logo" src="assets/web/logo-wordmark.png" style="height:36px;width:auto;" />
            <div class="live-pill" style="background:rgba(43,13,58,0.07);color:#2B0D3A;border:1px solid rgba(43,13,58,0.14);">
              <span class="live-dot"></span>INTEGRATED TECHNOLOGY · NEPAL
            </div>
          </div>

          <div style="position:relative;z-index:12;width:100%;height:100%;display:flex;flex-direction:column;align-items:center;justify-content:center;padding-bottom:36px;">
            <div id="a1-kicker" class="f-mono" style="font-size:13px;font-weight:700;letter-spacing:0.22em;color:#E11D72;margin-bottom:20px;background:#FFFFFF;padding:7px 18px;border-radius:999px;border:1px solid rgba(225,29,114,0.22);box-shadow:0 8px 20px rgba(43,13,58,0.06);">
              01 / SIMULCAST TECHNOLOGIES PVT. LTD.
            </div>
            <div style="position:relative;width:1120px;height:148px;display:flex;align-items:center;justify-content:center;overflow:hidden;">
              <div id="a1-w1" class="f-syne" style="position:absolute;font-size:122px;font-weight:800;letter-spacing:-0.04em;color:#2B0D3A;line-height:1;">SOFTWARE<span style="color:#E11D72;">.</span></div>
              <div id="a1-w2" class="f-syne" style="position:absolute;font-size:122px;font-weight:800;letter-spacing:-0.04em;color:#E11D72;line-height:1;opacity:0;">SYSTEMS<span style="color:#2B0D3A;">.</span></div>
              <div id="a1-w3" class="f-syne" style="position:absolute;font-size:94px;font-weight:800;letter-spacing:-0.04em;color:#2B0D3A;line-height:1;opacity:0;">INFRASTRUCTURE<span style="color:#E11D72;">.</span></div>
            </div>
            <div id="a1-stack" style="display:flex;align-items:center;gap:14px;margin-top:10px;opacity:0;">
              <span class="f-mono" style="font-size:13px;font-weight:700;color:#2B0D3A;padding:6px 14px;background:#EEE8EF;border-radius:8px;">SOFTWARE</span>
              <span style="color:#E11D72;font-weight:900;">•</span>
              <span class="f-mono" style="font-size:13px;font-weight:700;color:#E11D72;padding:6px 14px;background:rgba(225,29,114,0.10);border-radius:8px;">SYSTEMS</span>
              <span style="color:#E11D72;font-weight:900;">•</span>
              <span class="f-mono" style="font-size:13px;font-weight:700;color:#7C3AED;padding:6px 14px;background:rgba(124,58,237,0.10);border-radius:8px;">INFRASTRUCTURE</span>
            </div>
            <div id="a1-tagline" class="f-playfair" style="font-size:66px;font-style:italic;font-weight:700;color:#2B0D3A;margin-top:18px;letter-spacing:-0.02em;opacity:0;">
              Connected <span style="color:#E11D72;">by design.</span>
            </div>
            <div id="a1-sub" class="f-poppins" style="font-size:18px;font-weight:500;color:#554262;max-width:760px;text-align:center;margin-top:14px;line-height:1.45;opacity:0;">
              Complete broadcast, cloud, AI automation & enterprise software ecosystems — engineered and supported in Nepal.
            </div>
          </div>
        `,
        script: `
          tl.to('.wave-c', { rotation: 40, scale: 1.12, transformOrigin: '640px 360px', duration: ${dur}, ease: 'none' }, 0);
          tl.from('#a1-logo', { y: -24, opacity: 0, duration: 0.45, ease: 'power3.out' }, 0.05);
          tl.from('#a1-kicker', { y: 18, opacity: 0, duration: 0.42, ease: 'back.out(1.6)' }, 0.12);
          tl.from('#a1-w1', { y: 110, scale: 0.88, opacity: 0, duration: 0.44, ease: 'back.out(1.5)' }, 0.25);
          tl.to('#a1-w1', { y: -110, opacity: 0, duration: 0.26, ease: 'power2.in' }, 1.15);
          tl.fromTo('#a1-w2', { y: 110, opacity: 0 }, { y: 0, opacity: 1, duration: 0.40, ease: 'back.out(1.5)' }, 1.25);
          tl.to('#a1-w2', { y: -110, opacity: 0, duration: 0.26, ease: 'power2.in' }, 2.10);
          tl.fromTo('#a1-w3', { y: 110, opacity: 0 }, { y: 0, opacity: 1, duration: 0.42, ease: 'back.out(1.5)' }, 2.18);
          tl.to('#a1-w3', { y: -26, scale: 0.56, opacity: 0.14, duration: 0.48, ease: 'power3.inOut' }, 3.15);
          tl.fromTo('#a1-stack', { y: 24, opacity: 0 }, { y: 0, opacity: 1, duration: 0.45, ease: 'back.out(1.5)' }, 3.25);
          tl.fromTo('#a1-tagline', { y: 46, opacity: 0 }, { y: 0, opacity: 1, duration: 0.58, ease: 'power3.out' }, 3.55);
          tl.fromTo('#a1-sub', { y: 24, opacity: 0 }, { y: 0, opacity: 1, duration: 0.55, ease: 'power3.out' }, 4.65);
          tl.to('#a1-wipe', { scaleX: 1, duration: 0.30, ease: 'power3.in' }, ${f(0.89)});
          tl.to('#a1-wipe', { transformOrigin: 'right center', scaleX: 0, duration: 0.32, ease: 'power3.out' }, ${f(0.94)});
          ${captionAnimJs([
            { t: f(0.28), text: 'Most companies sell you separate pieces.' },
            { t: f(0.56), text: 'Simulcast engineers the complete broadcast & cloud ecosystem.' },
            { t: f(0.82), text: 'Software. Systems. Infrastructure — built in Nepal.' },
          ])}
        `,
      };

    // =========================================================
    // ACT 2: BROADCAST & MEDIA (Deep Royal Plum #2B0D3A + Broadcast Control Room)
    // =========================================================
    case 'act_02':
      return {
        bg: '#2B0D3A',
        capClass: 'on-dark',
        assets: ['logo-wordmark-reverse.png', 'broadcast_control.webp'],
        firstCap: 'Reliable from studio to screen — 24/7 master control.',
        html: `
          <div style="position:absolute;inset:0;background:radial-gradient(circle at 80% 18%, rgba(225,29,114,0.28), transparent 44%), radial-gradient(circle at 12% 85%, rgba(124,58,237,0.24), transparent 45%), #2B0D3A;"></div>
          <div class="brand-top">
            <img src="assets/web/logo-wordmark-reverse.png" style="height:32px;width:auto;" />
            <div class="live-pill" style="background:rgba(225,29,114,0.18);color:#FFE4F0;border:1px solid rgba(225,29,114,0.45);">
              <span style="width:8px;height:8px;border-radius:50%;background:#E11D72;"></span>01 / BROADCAST & MEDIA
            </div>
          </div>

          <div style="position:relative;z-index:12;width:100%;height:100%;display:grid;grid-template-columns:1.06fr 0.94fr;gap:42px;align-items:center;padding:86px 48px 72px;">
            <!-- Left: Editorial Headline + 4 Capability Cards -->
            <div style="display:flex;flex-direction:column;gap:22px;">
              <div>
                <div class="f-mono" style="font-size:12px;font-weight:700;color:#FF7EB6;letter-spacing:0.16em;margin-bottom:10px;">MISSION-CRITICAL WORKFLOWS</div>
                <div class="mask-line"><span id="a2-h1" class="mask-inner f-syne" style="font-size:52px;font-weight:800;color:#FFFFFF;line-height:1.04;letter-spacing:-0.03em;">Studio to screen.</span></div>
                <div class="mask-line"><span id="a2-h2" class="mask-inner f-playfair" style="font-size:46px;font-style:italic;font-weight:700;color:#FF7EB6;line-height:1.08;">24/7 continuous playout.</span></div>
              </div>

              <div style="display:grid;grid-template-columns:1fr 1fr;gap:14px;">
                <div class="a2-card" id="a2-c0" style="background:rgba(255,255,255,0.07);border:1.5px solid rgba(255,255,255,0.13);border-radius:16px;padding:18px 18px;">
                  <div class="f-mono" style="font-size:10.5px;color:#FF7EB6;font-weight:700;margin-bottom:6px;">01 · AUTOMATION</div>
                  <div class="f-poppins" style="font-size:18px;font-weight:700;color:#FFFFFF;">Broadcast Playout</div>
                  <div class="f-inter" style="font-size:12.5px;color:#D8CCE2;margin-top:4px;line-height:1.35;">Scheduling, playlists & transmission control</div>
                </div>
                <div class="a2-card" id="a2-c1" style="background:rgba(255,255,255,0.07);border:1.5px solid rgba(255,255,255,0.13);border-radius:16px;padding:18px 18px;">
                  <div class="f-mono" style="font-size:10.5px;color:#FF7EB6;font-weight:700;margin-bottom:6px;">02 · GRAPHICS</div>
                  <div class="f-poppins" style="font-size:18px;font-weight:700;color:#FFFFFF;">Motion & On-Air CG</div>
                  <div class="f-inter" style="font-size:12.5px;color:#D8CCE2;margin-top:4px;line-height:1.35;">Lower-thirds, tickers & live templates</div>
                </div>
                <div class="a2-card" id="a2-c2" style="background:rgba(255,255,255,0.07);border:1.5px solid rgba(255,255,255,0.13);border-radius:16px;padding:18px 18px;">
                  <div class="f-mono" style="font-size:10.5px;color:#FF7EB6;font-weight:700;margin-bottom:6px;">03 · NEWSROOM</div>
                  <div class="f-poppins" style="font-size:18px;font-weight:700;color:#FFFFFF;">NRCS & MAM</div>
                  <div class="f-inter" style="font-size:12.5px;color:#D8CCE2;margin-top:4px;line-height:1.35;">Scripts, rundowns, proxy & archive</div>
                </div>
                <div class="a2-card" id="a2-c3" style="background:rgba(255,255,255,0.07);border:1.5px solid rgba(255,255,255,0.13);border-radius:16px;padding:18px 18px;">
                  <div class="f-mono" style="font-size:10.5px;color:#FF7EB6;font-weight:700;margin-bottom:6px;">04 · HEADEND</div>
                  <div class="f-poppins" style="font-size:18px;font-weight:700;color:#FFFFFF;">DVB-C / DVB-S2</div>
                  <div class="f-inter" style="font-size:12.5px;color:#D8CCE2;margin-top:4px;line-height:1.35;">Turn-key digital headends & DTH</div>
                </div>
              </div>
            </div>

            <!-- Right: Official Broadcast Control Room Showcase -->
            <div class="media-card" id="a2-media" style="height:452px;border:1.5px solid rgba(225,29,114,0.45);box-shadow:0 30px 75px rgba(0,0,0,0.45);">
              <img id="a2-img" src="assets/web/broadcast_control.webp" />
              <div style="position:absolute;inset:0;background:linear-gradient(180deg, rgba(43,13,58,0) 55%, rgba(11,12,22,0.88) 100%);"></div>
              <div style="position:absolute;top:16px;left:16px;background:rgba(11,12,22,0.82);color:#FFFFFF;padding:6px 13px;border-radius:999px;display:inline-flex;align-items:center;gap:8px;border:1px solid rgba(225,29,114,0.5);">
                <span style="width:8px;height:8px;border-radius:50%;background:#E11D72;"></span>
                <span class="f-mono" style="font-size:11px;font-weight:700;letter-spacing:0.08em;">ON AIR · MCR-01</span>
              </div>
              <div style="position:absolute;bottom:18px;left:18px;right:18px;display:flex;align-items:flex-end;justify-content:space-between;">
                <div>
                  <div class="f-mono" style="font-size:10.5px;color:#FF7EB6;letter-spacing:0.1em;">CONTINUOUS PLAYOUT</div>
                  <div class="f-poppins" style="font-size:19px;font-weight:700;color:#FFFFFF;">Engineered Master Control</div>
                </div>
                <div class="eq-bars">
                  <div class="eq-bar a2-eq"></div><div class="eq-bar a2-eq"></div><div class="eq-bar a2-eq"></div><div class="eq-bar a2-eq"></div><div class="eq-bar a2-eq"></div>
                </div>
              </div>
            </div>
          </div>
        `,
        script: `
          tl.from('#a2-h1', { y: 70, duration: 0.52, ease: 'power3.out' }, 0.08);
          tl.from('#a2-h2', { y: 70, duration: 0.56, ease: 'power3.out' }, 0.22);
          tl.from('#a2-media', { x: 80, scale: 0.94, opacity: 0, duration: 0.65, ease: 'power3.out' }, 0.18);
          tl.to('#a2-img', { scale: 1.08, x: -16, duration: ${dur}, ease: 'none' }, 0);
          tl.from('.a2-card', { y: 28, opacity: 0, duration: 0.45, stagger: 0.14, ease: 'back.out(1.4)' }, 0.45);
          // Equalizer animation
          document.querySelectorAll('.a2-eq').forEach((el, i) => {
            tl.to(el, { height: 18 - (i % 2) * 5, duration: 0.22 + i * 0.05, yoyo: true, repeat: ${Math.floor(dur / 0.3)}, ease: 'sine.inOut' }, 0.1 * i);
          });
          // Active card focus cycling synced to voiceover!
          const focusTimes = ${JSON.stringify([f(0.18), f(0.36), f(0.55), f(0.75)])};
          focusTimes.forEach((ft, idx) => {
            tl.to('#a2-c' + idx, { backgroundColor: 'rgba(225,29,114,0.22)', borderColor: '#E11D72', y: -4, duration: 0.28 }, ft);
            if (idx > 0) tl.to('#a2-c' + (idx - 1), { backgroundColor: 'rgba(255,255,255,0.07)', borderColor: 'rgba(255,255,255,0.13)', y: 0, duration: 0.24 }, ft);
          });
          ${captionAnimJs([
            { t: f(0.22), text: 'Automated channel playout & real-time on-air CG.' },
            { t: f(0.50), text: 'Digital newsroom NRCS & media asset management.' },
            { t: f(0.74), text: 'DVB-C & DVB-S2 headends engineered as one pipeline.' },
          ])}
        `,
      };

    // =========================================================
    // ACT 3: IPTV, OTT & LIVE MONITORING (Ice Lavender #F6F3F8 + Isometric Visual)
    // =========================================================
    case 'act_03':
      return {
        bg: '#F6F3F8',
        capClass: 'on-light',
        assets: ['logo-wordmark.png', 'streaming_dash.webp'],
        firstCap: 'Deliver every frame across satellite, cable & screens.',
        html: `
          <div style="position:absolute;inset:0;background:radial-gradient(circle at 18% 20%, rgba(124,58,237,0.10), transparent 40%), radial-gradient(circle at 88% 82%, rgba(225,29,114,0.10), transparent 40%), #F6F3F8;"></div>
          <div class="brand-top">
            <img src="assets/web/logo-wordmark.png" style="height:32px;width:auto;" />
            <div class="live-pill" style="background:#FFFFFF;color:#7C3AED;border:1px solid rgba(124,58,237,0.25);">
              <span class="live-dot"></span>02 / IPTV · OTT · MONITORING
            </div>
          </div>

          <div style="position:relative;z-index:12;width:100%;height:100%;display:flex;flex-direction:column;justify-content:center;padding:82px 48px 72px;gap:22px;">
            <div style="display:grid;grid-template-columns:1.05fr 0.95fr;gap:38px;align-items:center;">
              <div class="media-card" id="a3-media" style="height:356px;background:#FFFFFF;border:1.5px solid rgba(43,13,58,0.10);">
                <img id="a3-img" src="assets/web/streaming_dash.webp" />
                <div style="position:absolute;top:16px;right:16px;background:#2B0D3A;color:#FFFFFF;padding:8px 14px;border-radius:12px;box-shadow:0 12px 26px rgba(43,13,58,0.25);">
                  <div class="f-mono" style="font-size:9.5px;color:#10B981;letter-spacing:0.08em;">SIGNAL HEALTH</div>
                  <div class="f-syne" style="font-size:20px;font-weight:800;" id="a3-uptime">99.10%</div>
                </div>
              </div>

              <div style="display:flex;flex-direction:column;gap:16px;">
                <div class="f-mono" style="font-size:12px;font-weight:700;color:#E11D72;letter-spacing:0.16em;">MULTI-SCREEN DELIVERY</div>
                <div class="mask-line"><span id="a3-h1" class="mask-inner f-syne" style="font-size:48px;font-weight:800;color:#2B0D3A;line-height:1.05;letter-spacing:-0.03em;">Every screen.</span></div>
                <div class="mask-line"><span id="a3-h2" class="mask-inner f-playfair" style="font-size:44px;font-style:italic;font-weight:700;color:#E11D72;line-height:1.06;">Zero dropped frames.</span></div>
                <p id="a3-desc" class="f-inter" style="font-size:16px;color:#554262;line-height:1.5;">
                  Live ingest, multi-bitrate transcoding, end-to-end IPTV/OTT platforms, and centralized multiviewer alarms protecting every channel in real time.
                </p>
                <div style="display:flex;gap:10px;flex-wrap:wrap;margin-top:4px;">
                  <span class="a3-chip f-mono" style="font-size:11.5px;font-weight:700;padding:8px 14px;border-radius:10px;background:#FFFFFF;color:#2B0D3A;border:1px solid rgba(43,13,58,0.12);">SRT / RTMP / SDI</span>
                  <span class="a3-chip f-mono" style="font-size:11.5px;font-weight:700;padding:8px 14px;border-radius:10px;background:#E11D72;color:#FFFFFF;">HLS / DASH OTT</span>
                  <span class="a3-chip f-mono" style="font-size:11.5px;font-weight:700;padding:8px 14px;border-radius:10px;background:#FFFFFF;color:#7C3AED;border:1px solid rgba(124,58,237,0.25);">MULTIVIEWER WALL</span>
                </div>
              </div>
            </div>

            <!-- Live animated Signal Pipeline Bar -->
            <div style="background:#FFFFFF;border-radius:18px;padding:18px 28px;border:1.5px solid rgba(43,13,58,0.09);box-shadow:0 16px 40px -16px rgba(43,13,58,0.15);display:grid;grid-template-columns:1fr 48px 1fr 48px 1fr 48px 1fr;align-items:center;">
              <div class="a3-node" id="a3-n0" style="text-align:center;padding:10px 8px;border-radius:12px;">
                <div class="f-mono" style="font-size:10px;color:#E11D72;font-weight:700;">STEP 01</div>
                <div class="f-poppins" style="font-size:16px;font-weight:700;color:#2B0D3A;">Live Ingest</div>
              </div>
              <div style="height:3px;background:linear-gradient(90deg,#E11D72,#7C3AED);border-radius:99px;"></div>
              <div class="a3-node" id="a3-n1" style="text-align:center;padding:10px 8px;border-radius:12px;">
                <div class="f-mono" style="font-size:10px;color:#7C3AED;font-weight:700;">STEP 02</div>
                <div class="f-poppins" style="font-size:16px;font-weight:700;color:#2B0D3A;">Transcoding</div>
              </div>
              <div style="height:3px;background:linear-gradient(90deg,#7C3AED,#10B981);border-radius:99px;"></div>
              <div class="a3-node" id="a3-n2" style="text-align:center;padding:10px 8px;border-radius:12px;">
                <div class="f-mono" style="font-size:10px;color:#10B981;font-weight:700;">STEP 03</div>
                <div class="f-poppins" style="font-size:16px;font-weight:700;color:#2B0D3A;">IPTV / OTT</div>
              </div>
              <div style="height:3px;background:linear-gradient(90deg,#10B981,#2B0D3A);border-radius:99px;"></div>
              <div class="a3-node" id="a3-n3" style="text-align:center;padding:10px 8px;border-radius:12px;">
                <div class="f-mono" style="font-size:10px;color:#2B0D3A;font-weight:700;">STEP 04</div>
                <div class="f-poppins" style="font-size:16px;font-weight:700;color:#2B0D3A;">Multiviewer</div>
              </div>
            </div>
          </div>
        `,
        script: `
          tl.from('#a3-media', { x: -70, scale: 0.94, opacity: 0, duration: 0.65, ease: 'power3.out' }, 0.10);
          tl.to('#a3-img', { scale: 1.07, duration: ${dur}, ease: 'none' }, 0);
          tl.from('#a3-h1', { y: 65, duration: 0.5, ease: 'power3.out' }, 0.14);
          tl.from('#a3-h2', { y: 65, duration: 0.52, ease: 'power3.out' }, 0.28);
          tl.from('#a3-desc', { y: 20, opacity: 0, duration: 0.45, ease: 'power3.out' }, 0.48);
          tl.from('.a3-chip', { y: 16, opacity: 0, duration: 0.35, stagger: 0.12, ease: 'back.out(1.6)' }, 0.65);
          const up = { v: 99.10 };
          tl.to(up, { v: 99.98, duration: 2.2, ease: 'power2.out', onUpdate: () => { const el = document.getElementById('a3-uptime'); if (el) el.textContent = up.v.toFixed(2) + '%'; } }, 0.6);
          tl.from('.a3-node', { y: 20, opacity: 0, duration: 0.4, stagger: 0.14, ease: 'power3.out' }, 0.9);
          ${JSON.stringify([f(0.22), f(0.40), f(0.58), f(0.76)])}.forEach((ft, i) => {
            tl.to('#a3-n' + i, { backgroundColor: '#F6F0FA', scale: 1.06, boxShadow: '0 8px 20px rgba(225,29,114,0.18)', duration: 0.25 }, ft);
            if (i > 0) tl.to('#a3-n' + (i - 1), { backgroundColor: 'transparent', scale: 1, boxShadow: 'none', duration: 0.22 }, ft);
          });
          ${captionAnimJs([
            { t: f(0.28), text: 'Live ingest & multi-bitrate transcoding workflows.' },
            { t: f(0.58), text: 'End-to-end IPTV & OTT distribution across devices.' },
            { t: f(0.80), text: 'Centralized multiviewer alarms in real time.' },
          ])}
        `,
      };

    // =========================================================
    // ACT 4: SOFTWARE, SAAS & TELECOM OSS/BSS (Crisp Pure White Editorial Grid)
    // =========================================================
    case 'act_04':
      return {
        bg: '#FFFFFF',
        capClass: 'on-light',
        assets: ['logo-wordmark.png'],
        firstCap: 'More than services — systems built for real work.',
        html: `
          <div style="position:absolute;inset:0;background:linear-gradient(rgba(43,13,58,0.04) 1px, transparent 1px), linear-gradient(90deg, rgba(43,13,58,0.04) 1px, transparent 1px), #FFFFFF;background-size:52px 52px;"></div>
          <div class="brand-top">
            <img src="assets/web/logo-wordmark.png" style="height:32px;width:auto;" />
            <div class="live-pill" style="background:#2B0D3A;color:#FFFFFF;">
              <span class="live-dot"></span>03 / SOFTWARE & TELECOM OSS/BSS
            </div>
          </div>

          <div style="position:relative;z-index:12;width:100%;height:100%;display:flex;flex-direction:column;justify-content:center;padding:86px 48px 72px;gap:28px;">
            <div style="display:flex;align-items:flex-end;justify-content:space-between;">
              <div>
                <div class="f-mono" style="font-size:12px;font-weight:700;color:#E11D72;letter-spacing:0.16em;margin-bottom:8px;">CUSTOM ENGINEERING</div>
                <div class="mask-line"><span id="a4-h1" class="mask-inner f-syne" style="font-size:54px;font-weight:800;color:#2B0D3A;line-height:1.05;letter-spacing:-0.03em;">Built for <span class="f-playfair" style="font-style:italic;color:#E11D72;">real work.</span></span></div>
              </div>
              <div id="a4-stat" style="background:#2B0D3A;color:#FFFFFF;border-radius:16px;padding:14px 24px;text-align:right;box-shadow:0 16px 36px rgba(43,13,58,0.18);">
                <div class="f-mono" style="font-size:10px;color:#FF7EB6;letter-spacing:0.1em;">ARCHITECTURE</div>
                <div class="f-syne" style="font-size:28px;font-weight:800;">CARRIER-GRADE</div>
              </div>
            </div>

            <div style="display:grid;grid-template-columns:repeat(4, 1fr);gap:18px;">
              <div class="a4-bento" id="a4-b0" style="background:#FAF8FB;border:1.5px solid #E9E2EE;border-top:5px solid #E11D72;border-radius:18px;padding:24px 20px;display:flex;flex-direction:column;gap:12px;">
                <div class="f-mono" style="font-size:11px;font-weight:800;color:#E11D72;">01 / TELECOM</div>
                <div class="f-poppins" style="font-size:21px;font-weight:800;color:#2B0D3A;line-height:1.18;">OSS / BSS Billing</div>
                <div class="f-inter" style="font-size:13.5px;color:#554262;line-height:1.45;">Subscriber management, ISP provisioning, billing & NOC automation.</div>
              </div>
              <div class="a4-bento" id="a4-b1" style="background:#FAF8FB;border:1.5px solid #E9E2EE;border-top:5px solid #7C3AED;border-radius:18px;padding:24px 20px;display:flex;flex-direction:column;gap:12px;">
                <div class="f-mono" style="font-size:11px;font-weight:800;color:#7C3AED;">02 / PLATFORMS</div>
                <div class="f-poppins" style="font-size:21px;font-weight:800;color:#2B0D3A;line-height:1.18;">Enterprise SaaS</div>
                <div class="f-inter" style="font-size:13.5px;color:#554262;line-height:1.45;">Multi-tenant web apps, management dashboards & cloud platforms.</div>
              </div>
              <div class="a4-bento" id="a4-b2" style="background:#FAF8FB;border:1.5px solid #E9E2EE;border-top:5px solid #2B0D3A;border-radius:18px;padding:24px 20px;display:flex;flex-direction:column;gap:12px;">
                <div class="f-mono" style="font-size:11px;font-weight:800;color:#2B0D3A;">03 / MOBILE</div>
                <div class="f-poppins" style="font-size:21px;font-weight:800;color:#2B0D3A;line-height:1.18;">iOS & Android</div>
                <div class="f-inter" style="font-size:13.5px;color:#554262;line-height:1.45;">Native & cross-platform mobile apps engineered for performance.</div>
              </div>
              <div class="a4-bento" id="a4-b3" style="background:#FAF8FB;border:1.5px solid #E9E2EE;border-top:5px solid #10B981;border-radius:18px;padding:24px 20px;display:flex;flex-direction:column;gap:12px;">
                <div class="f-mono" style="font-size:11px;font-weight:800;color:#059669;">04 / CONNECTIVITY</div>
                <div class="f-poppins" style="font-size:21px;font-weight:800;color:#2B0D3A;line-height:1.18;">Secure APIs</div>
                <div class="f-inter" style="font-size:13.5px;color:#554262;line-height:1.45;">Payment gateways, ERP sync & zero-trust service integrations.</div>
              </div>
            </div>

            <!-- Clean live metric ribbon -->
            <div style="background:#F6F3F8;border-radius:16px;padding:18px 28px;border:1px solid #E9E2EE;display:flex;align-items:center;justify-content:space-between;">
              <div style="display:flex;align-items:center;gap:18px;">
                <span class="f-mono" style="font-size:12px;font-weight:700;color:#E11D72;">DEPLOYED STACK</span>
                <span class="f-poppins" style="font-size:15px;font-weight:600;color:#2B0D3A;">Cloud-Native · Modular APIs · Role-Based Security · Multi-Tenant Ready</span>
              </div>
              <div class="f-mono" style="font-size:13px;font-weight:800;color:#10B981;">● 100% CUSTOM FIT</div>
            </div>
          </div>
        `,
        script: `
          tl.from('#a4-h1', { y: 72, duration: 0.52, ease: 'power3.out' }, 0.08);
          tl.from('#a4-stat', { scale: 0.85, opacity: 0, duration: 0.45, ease: 'back.out(1.6)' }, 0.25);
          tl.from('.a4-bento', { y: 46, opacity: 0, duration: 0.5, stagger: 0.14, ease: 'back.out(1.4)' }, 0.35);
          ${JSON.stringify([f(0.20), f(0.42), f(0.62), f(0.80)])}.forEach((ft, i) => {
            tl.to('#a4-b' + i, { y: -12, backgroundColor: '#FFFFFF', boxShadow: '0 22px 46px -14px rgba(43,13,58,0.22)', duration: 0.28 }, ft);
            if (i > 0) tl.to('#a4-b' + (i - 1), { y: 0, backgroundColor: '#FAF8FB', boxShadow: 'none', duration: 0.24 }, ft);
          });
          ${captionAnimJs([
            { t: f(0.24), text: 'Carrier-grade telecom OSS/BSS billing & subscriber control.' },
            { t: f(0.55), text: 'Custom enterprise web platforms, iOS & Android apps.' },
            { t: f(0.80), text: 'Secure API integrations built around your team.' },
          ])}
        `,
      };

    // =========================================================
    // ACT 5: AGENTIC AI & AUTOMATION (Bold Broadcast Magenta #E11D72 Signature Block!)
    // =========================================================
    case 'act_05':
      return {
        bg: '#E11D72',
        capClass: 'on-magenta',
        assets: ['logo-wordmark-reverse.png', 'ai_room.webp'],
        firstCap: 'Multiply your speed with intelligent AI automation.',
        html: `
          <div style="position:absolute;inset:0;background:radial-gradient(circle at 82% 20%, rgba(255,255,255,0.20), transparent 38%), radial-gradient(circle at 12% 85%, rgba(43,13,58,0.45), transparent 50%), #E11D72;"></div>
          <div class="brand-top">
            <img src="assets/web/logo-wordmark-reverse.png" style="height:32px;width:auto;" />
            <div class="live-pill" style="background:rgba(11,12,22,0.34);color:#FFFFFF;border:1px solid rgba(255,255,255,0.28);">
              <span style="width:8px;height:8px;border-radius:50%;background:#FDE047;"></span>04 / AGENTIC AI & AUTOMATION
            </div>
          </div>

          <div style="position:relative;z-index:12;width:100%;height:100%;display:grid;grid-template-columns:0.98fr 1.02fr;gap:38px;align-items:center;padding:86px 48px 72px;">
            <div style="display:flex;flex-direction:column;gap:20px;">
              <div class="f-mono" style="font-size:12px;font-weight:700;color:#FDE047;letter-spacing:0.18em;">INTELLIGENT OPERATIONS</div>
              <div class="mask-line"><span id="a5-h1" class="mask-inner f-syne" style="font-size:56px;font-weight:800;color:#FFFFFF;line-height:1.02;letter-spacing:-0.03em;">Work faster</span></div>
              <div class="mask-line"><span id="a5-h2" class="mask-inner f-playfair" style="font-size:54px;font-style:italic;font-weight:700;color:#FDE047;line-height:1.04;">with Agentic AI.</span></div>
              <div style="display:flex;flex-direction:column;gap:12px;margin-top:6px;">
                <div class="a5-step" id="a5-s0" style="background:rgba(11,12,22,0.26);border:1.5px solid rgba(255,255,255,0.22);border-radius:14px;padding:15px 18px;display:flex;align-items:center;gap:14px;">
                  <span class="f-mono" style="font-size:12px;font-weight:800;color:#FDE047;background:rgba(11,12,22,0.35);padding:6px 10px;border-radius:8px;">01</span>
                  <span class="f-poppins" style="font-size:17px;font-weight:700;color:#FFFFFF;">Autonomous Workflow Triggers</span>
                </div>
                <div class="a5-step" id="a5-s1" style="background:rgba(11,12,22,0.26);border:1.5px solid rgba(255,255,255,0.22);border-radius:14px;padding:15px 18px;display:flex;align-items:center;gap:14px;">
                  <span class="f-mono" style="font-size:12px;font-weight:800;color:#FDE047;background:rgba(11,12,22,0.35);padding:6px 10px;border-radius:8px;">02</span>
                  <span class="f-poppins" style="font-size:17px;font-weight:700;color:#FFFFFF;">Smart Customer Engagement</span>
                </div>
                <div class="a5-step" id="a5-s2" style="background:rgba(11,12,22,0.26);border:1.5px solid rgba(255,255,255,0.22);border-radius:14px;padding:15px 18px;display:flex;align-items:center;gap:14px;">
                  <span class="f-mono" style="font-size:12px;font-weight:800;color:#FDE047;background:rgba(11,12,22,0.35);padding:6px 10px;border-radius:8px;">03</span>
                  <span class="f-poppins" style="font-size:17px;font-weight:700;color:#FFFFFF;">Automated Newsroom Handoffs</span>
                </div>
              </div>
            </div>

            <div class="media-card" id="a5-media" style="height:444px;border:2px solid rgba(255,255,255,0.45);box-shadow:0 32px 72px rgba(43,13,58,0.45);">
              <img id="a5-img" src="assets/web/ai_room.webp" />
              <div style="position:absolute;bottom:16px;left:16px;background:rgba(11,12,22,0.88);color:#FFFFFF;padding:10px 16px;border-radius:12px;display:flex;align-items:center;gap:10px;">
                <span style="width:9px;height:9px;border-radius:50%;background:#10B981;"></span>
                <span class="f-mono" style="font-size:11.5px;font-weight:700;">AI PIPELINE · ZERO BOTTLENECKS</span>
              </div>
            </div>
          </div>
        `,
        script: `
          tl.from('#a5-h1', { y: 74, duration: 0.5, ease: 'power3.out' }, 0.08);
          tl.from('#a5-h2', { y: 74, duration: 0.52, ease: 'power3.out' }, 0.22);
          tl.from('#a5-media', { x: 85, scale: 0.92, opacity: 0, duration: 0.65, ease: 'power3.out' }, 0.16);
          tl.to('#a5-img', { scale: 1.09, x: -12, duration: ${dur}, ease: 'none' }, 0);
          tl.from('.a5-step', { x: -40, opacity: 0, duration: 0.44, stagger: 0.18, ease: 'back.out(1.4)' }, 0.5);
          ${JSON.stringify([f(0.24), f(0.52), f(0.76)])}.forEach((ft, i) => {
            tl.to('#a5-s' + i, { backgroundColor: 'rgba(11,12,22,0.68)', borderColor: '#FDE047', x: 8, duration: 0.26 }, ft);
            if (i > 0) tl.to('#a5-s' + (i - 1), { backgroundColor: 'rgba(11,12,22,0.26)', borderColor: 'rgba(255,255,255,0.22)', x: 0, duration: 0.22 }, ft);
          });
          ${captionAnimJs([
            { t: f(0.26), text: 'Agentic AI automation & smart customer engagement.' },
            { t: f(0.60), text: 'Automated newsroom handoffs & task orchestration.' },
            { t: f(0.84), text: 'Remove bottlenecks across your whole organization.' },
          ])}
        `,
      };

    // =========================================================
    // ACT 6: DATA CENTERS, SERVERS & NETWORKS (Deep Midnight #0B0C16)
    // =========================================================
    case 'act_06':
      return {
        bg: '#0B0C16',
        capClass: 'on-dark',
        assets: ['logo-wordmark-reverse.png', 'cloud_noc.webp', 'av_hub.webp'],
        firstCap: 'Every great platform stands on rock-solid infrastructure.',
        html: `
          <div style="position:absolute;inset:0;background:radial-gradient(circle at 22% 24%, rgba(124,58,237,0.22), transparent 46%), radial-gradient(circle at 82% 76%, rgba(225,29,114,0.22), transparent 46%), #0B0C16;"></div>
          <!-- Giant scrolling kinetic watermark -->
          <div id="a6-marquee" class="f-syne" style="position:absolute;top:270px;left:0;font-size:168px;font-weight:800;color:rgba(255,255,255,0.035);white-space:nowrap;letter-spacing:0.04em;pointer-events:none;">
            SERVERS · CLOUD · NETWORKS · DATA CENTER · FIBER · SERVERS · CLOUD
          </div>

          <div class="brand-top">
            <img src="assets/web/logo-wordmark-reverse.png" style="height:32px;width:auto;" />
            <div class="live-pill" style="background:rgba(16,185,129,0.16);color:#A7F3D0;border:1px solid rgba(16,185,129,0.40);">
              <span class="live-dot"></span>05 / DATA CENTER & INFRASTRUCTURE
            </div>
          </div>

          <div style="position:relative;z-index:12;width:100%;height:100%;display:flex;flex-direction:column;justify-content:center;padding:84px 48px 72px;gap:22px;">
            <div style="display:flex;align-items:flex-end;justify-content:space-between;">
              <div>
                <div class="f-mono" style="font-size:12px;font-weight:700;color:#FF7EB6;letter-spacing:0.16em;margin-bottom:8px;">FOUNDATION & SCALE</div>
                <div class="mask-line"><span id="a6-h1" class="mask-inner f-syne" style="font-size:50px;font-weight:800;color:#FFFFFF;line-height:1.05;letter-spacing:-0.03em;">Rock-solid <span class="f-playfair" style="font-style:italic;color:#FF7EB6;">infrastructure.</span></span></div>
              </div>
              <div style="display:flex;gap:12px;">
                <div style="background:rgba(255,255,255,0.06);border:1px solid rgba(255,255,255,0.14);border-radius:14px;padding:10px 18px;text-align:center;">
                  <div class="f-syne" style="font-size:26px;font-weight:800;color:#10B981;">24/7</div>
                  <div class="f-mono" style="font-size:9.5px;color:#94A3B8;">UPTIME</div>
                </div>
                <div style="background:rgba(255,255,255,0.06);border:1px solid rgba(255,255,255,0.14);border-radius:14px;padding:10px 18px;text-align:center;">
                  <div class="f-syne" style="font-size:26px;font-weight:800;color:#E11D72;">HA</div>
                  <div class="f-mono" style="font-size:9.5px;color:#94A3B8;">RESILIENCY</div>
                </div>
              </div>
            </div>

            <div style="display:grid;grid-template-columns:1fr 1fr;gap:24px;">
              <div class="media-card a6-card" style="height:312px;background:#FFFFFF;border:1.5px solid rgba(124,58,237,0.4);">
                <img id="a6-img1" src="assets/web/cloud_noc.webp" />
                <div style="position:absolute;bottom:14px;left:14px;background:#0B0C16;color:#FFFFFF;padding:8px 14px;border-radius:10px;font-family:'Poppins',sans-serif;font-size:14px;font-weight:700;">Cloud & Data Center NOC</div>
              </div>
              <div class="media-card a6-card" style="height:312px;background:#FFFFFF;border:1.5px solid rgba(225,29,114,0.4);">
                <img id="a6-img2" src="assets/web/av_hub.webp" />
                <div style="position:absolute;bottom:14px;left:14px;background:#2B0D3A;color:#FFFFFF;padding:8px 14px;border-radius:10px;font-family:'Poppins',sans-serif;font-size:14px;font-weight:700;">Servers, Fiber & AV Integration</div>
              </div>
            </div>
          </div>
        `,
        script: `
          tl.to('#a6-marquee', { x: -420, duration: ${dur}, ease: 'none' }, 0);
          tl.from('#a6-h1', { y: 68, duration: 0.5, ease: 'power3.out' }, 0.08);
          tl.from('.a6-card', { y: 40, scale: 0.94, opacity: 0, duration: 0.55, stagger: 0.22, ease: 'power3.out' }, 0.26);
          tl.to('#a6-img1', { scale: 1.07, duration: ${dur}, ease: 'none' }, 0);
          tl.to('#a6-img2', { scale: 1.07, x: -10, duration: ${dur}, ease: 'none' }, 0);
          ${captionAnimJs([
            { t: f(0.30), text: 'High-resiliency servers & scalable cloud architecture.' },
            { t: f(0.65), text: 'Data-center integration & secure enterprise networking.' },
            { t: f(0.84), text: 'Engineered for continuous uptime from day one.' },
          ])}
        `,
      };

    // =========================================================
    // ACT 7: TRUSTED PARTNERS & 5-STAGE DELIVERY (Warm Pearl #FAF8FB)
    // =========================================================
    case 'act_07':
      const partners = [
        'AP1 HD', 'TV TODAY', 'FEWA HD', 'LAXMI TV', 'EARTH NEWS',
        'BLACKMAGIC DESIGN', 'KISAN NET', 'YOLOLIV', 'AVMATRIX',
        'APPAN TV', 'KANCHAN SKY', 'FEELWORLD', 'M-STAR',
      ];
      const partnerHtml = [...partners, ...partners]
        .map((p, i) => `<span class="f-syne" style="display:inline-flex;align-items:center;padding:10px 22px;margin-right:16px;border-radius:999px;font-size:15px;font-weight:800;letter-spacing:0.04em;background:${i % 3 === 0 ? '#2B0D3A' : i % 3 === 1 ? '#E11D72' : '#FFFFFF'};color:${i % 3 === 2 ? '#2B0D3A' : '#FFFFFF'};border:1.5px solid ${i % 3 === 2 ? '#DDD5E2' : 'transparent'};white-space:nowrap;">${p}</span>`)
        .join('');

      return {
        bg: '#FAF8FB',
        capClass: 'on-light',
        assets: ['logo-wordmark.png', 'support_net.webp'],
        firstCap: 'Trusted by leading broadcasters, ISPs & institutions across Nepal.',
        html: `
          <div style="position:absolute;inset:0;background:radial-gradient(circle at 88% 12%, rgba(225,29,114,0.10), transparent 36%), #FAF8FB;"></div>
          <div class="brand-top">
            <img src="assets/web/logo-wordmark.png" style="height:32px;width:auto;" />
            <div class="live-pill" style="background:rgba(43,13,58,0.08);color:#2B0D3A;border:1px solid rgba(43,13,58,0.14);">
              <span class="live-dot"></span>06 / CLIENTS & DELIVERY
            </div>
          </div>

          <div style="position:relative;z-index:12;width:100%;height:100%;display:flex;flex-direction:column;justify-content:center;padding:86px 0 70px;gap:26px;">
            <div style="padding:0 48px;display:flex;align-items:center;justify-content:space-between;">
              <div>
                <div class="f-mono" style="font-size:12px;font-weight:700;color:#E11D72;letter-spacing:0.16em;margin-bottom:8px;">PROVEN ACROSS NEPAL</div>
                <div class="mask-line"><span id="a7-h1" class="mask-inner f-syne" style="font-size:48px;font-weight:800;color:#2B0D3A;line-height:1.06;letter-spacing:-0.03em;">Trusted partners. <span class="f-playfair" style="font-style:italic;color:#E11D72;">End-to-end care.</span></span></div>
              </div>
              <div class="media-card" id="a7-media" style="width:268px;height:142px;border:1.5px solid rgba(43,13,58,0.10);flex-shrink:0;">
                <img src="assets/web/support_net.webp" />
              </div>
            </div>

            <!-- Infinite smooth partner ticker -->
            <div style="width:100%;overflow:hidden;padding:6px 0;">
              <div id="a7-ticker" style="display:inline-flex;align-items:center;width:max-content;">${partnerHtml}</div>
            </div>

            <!-- 5-Stage Delivery Process Rail -->
            <div style="padding:0 48px;">
              <div class="f-mono" style="font-size:11.5px;font-weight:700;color:#554262;letter-spacing:0.14em;margin-bottom:14px;">HOW WE DELIVER · FROM REQUIREMENT → OPERATIONS</div>
              <div style="display:grid;grid-template-columns:repeat(5, 1fr);gap:14px;">
                <div class="a7-st" id="a7-st0" style="background:#FFFFFF;border:1.5px solid #E9E2EE;border-radius:16px;padding:18px 16px;">
                  <div class="f-mono" style="font-size:11px;font-weight:800;color:#E11D72;">01</div>
                  <div class="f-poppins" style="font-size:18px;font-weight:800;color:#2B0D3A;margin-top:6px;">Understand</div>
                  <div class="f-inter" style="font-size:12px;color:#554262;margin-top:4px;">Survey goals & workflows</div>
                </div>
                <div class="a7-st" id="a7-st1" style="background:#FFFFFF;border:1.5px solid #E9E2EE;border-radius:16px;padding:18px 16px;">
                  <div class="f-mono" style="font-size:11px;font-weight:800;color:#7C3AED;">02</div>
                  <div class="f-poppins" style="font-size:18px;font-weight:800;color:#2B0D3A;margin-top:6px;">Architect</div>
                  <div class="f-inter" style="font-size:12px;color:#554262;margin-top:4px;">Design modular system</div>
                </div>
                <div class="a7-st" id="a7-st2" style="background:#FFFFFF;border:1.5px solid #E9E2EE;border-radius:16px;padding:18px 16px;">
                  <div class="f-mono" style="font-size:11px;font-weight:800;color:#2B0D3A;">03</div>
                  <div class="f-poppins" style="font-size:18px;font-weight:800;color:#2B0D3A;margin-top:6px;">Integrate</div>
                  <div class="f-inter" style="font-size:12px;color:#554262;margin-top:4px;">Deploy & commission</div>
                </div>
                <div class="a7-st" id="a7-st3" style="background:#FFFFFF;border:1.5px solid #E9E2EE;border-radius:16px;padding:18px 16px;">
                  <div class="f-mono" style="font-size:11px;font-weight:800;color:#E11D72;">04</div>
                  <div class="f-poppins" style="font-size:18px;font-weight:800;color:#2B0D3A;margin-top:6px;">Train</div>
                  <div class="f-inter" style="font-size:12px;color:#554262;margin-top:4px;">Empower your ops team</div>
                </div>
                <div class="a7-st" id="a7-st4" style="background:#FFFFFF;border:1.5px solid #E9E2EE;border-radius:16px;padding:18px 16px;">
                  <div class="f-mono" style="font-size:11px;font-weight:800;color:#10B981;">05</div>
                  <div class="f-poppins" style="font-size:18px;font-weight:800;color:#2B0D3A;margin-top:6px;">AMC Support</div>
                  <div class="f-inter" style="font-size:12px;color:#554262;margin-top:4px;">Long-term SLA care</div>
                </div>
              </div>
            </div>
          </div>
        `,
        script: `
          tl.from('#a7-h1', { y: 65, duration: 0.5, ease: 'power3.out' }, 0.08);
          tl.from('#a7-media', { scale: 0.88, opacity: 0, duration: 0.5, ease: 'back.out(1.4)' }, 0.20);
          tl.fromTo('#a7-ticker', { x: 0 }, { x: -1150, duration: ${dur}, ease: 'none' }, 0);
          tl.from('.a7-st', { y: 30, opacity: 0, duration: 0.42, stagger: 0.14, ease: 'back.out(1.5)' }, 0.55);
          ${JSON.stringify([f(0.45), f(0.55), f(0.65), f(0.75), f(0.84)])}.forEach((ft, i) => {
            tl.to('#a7-st' + i, { backgroundColor: '#2B0D3A', color: '#FFFFFF', borderColor: '#E11D72', y: -8, duration: 0.25 }, ft);
            tl.to('#a7-st' + i + ' .f-poppins', { color: '#FFFFFF', duration: 0.2 }, ft);
            tl.to('#a7-st' + i + ' .f-inter', { color: '#E2D6EB', duration: 0.2 }, ft);
            if (i > 0) {
              tl.to('#a7-st' + (i - 1), { backgroundColor: '#FFFFFF', borderColor: '#E9E2EE', y: 0, duration: 0.22 }, ft);
              tl.to('#a7-st' + (i - 1) + ' .f-poppins', { color: '#2B0D3A', duration: 0.2 }, ft);
              tl.to('#a7-st' + (i - 1) + ' .f-inter', { color: '#554262', duration: 0.2 }, ft);
            }
          });
          ${captionAnimJs([
            { t: f(0.24), text: 'AP1 HD, TV Today, Fewa HD, Laxmi TV, Earth News & Kisan Net.' },
            { t: f(0.52), text: 'Understand · Architect · Integrate · Train · AMC Support.' },
            { t: f(0.82), text: 'One dependable partner for the entire lifecycle.' },
          ])}
        `,
      };

    // =========================================================
    // ACT 8: DRAMATIC KINETIC FINALE & CTA (Royal Plum #2B0D3A + Magenta Flash)
    // =========================================================
    default:
      return {
        bg: '#2B0D3A',
        capClass: 'on-dark',
        assets: ['logo-wordmark-reverse.png'],
        firstCap: 'Every frame. Every signal. Every second.',
        html: `
          <div style="position:absolute;inset:0;background:radial-gradient(circle at 50% 45%, rgba(225,29,114,0.38), rgba(43,13,58,0.92) 60%, #160620 100%);"></div>
          <svg viewBox="0 0 1280 720" style="position:absolute;inset:0;width:100%;height:100%;pointer-events:none;opacity:0.30;">
            <circle id="a8-ring1" cx="640" cy="360" r="180" fill="none" stroke="#E11D72" stroke-width="2" stroke-dasharray="14 10"/>
            <circle id="a8-ring2" cx="640" cy="360" r="320" fill="none" stroke="#FFFFFF" stroke-width="1" stroke-dasharray="8 16"/>
          </svg>

          <!-- Rapid beat flash words -->
          <div id="a8-flash" style="position:absolute;inset:0;display:flex;align-items:center;justify-content:center;z-index:20;">
            <div id="a8-f1" class="f-syne" style="position:absolute;font-size:108px;font-weight:800;color:#FFFFFF;letter-spacing:-0.04em;opacity:0;">EVERY <span style="color:#FF7EB6;">FRAME.</span></div>
            <div id="a8-f2" class="f-syne" style="position:absolute;font-size:108px;font-weight:800;color:#FF7EB6;letter-spacing:-0.04em;opacity:0;">EVERY <span style="color:#FFFFFF;">SIGNAL.</span></div>
            <div id="a8-f3" class="f-syne" style="position:absolute;font-size:108px;font-weight:800;color:#FFFFFF;letter-spacing:-0.04em;opacity:0;">EVERY <span style="color:#10B981;">SECOND.</span></div>
          </div>

          <!-- Brand Finale Lockup -->
          <div id="a8-final" style="position:relative;z-index:22;width:100%;height:100%;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:22px;padding-bottom:34px;opacity:0;">
            <img src="assets/web/logo-wordmark-reverse.png" style="height:82px;width:auto;filter:drop-shadow(0 18px 40px rgba(0,0,0,0.45));" />
            <div class="f-playfair" style="font-size:44px;font-style:italic;font-weight:700;color:#FFE4F0;">
              Software. Systems. Infrastructure. <span style="color:#FF7EB6;">Connected by design.</span>
            </div>
            <div style="display:flex;align-items:center;gap:14px;margin-top:8px;">
              <div id="a8-cta-btn" class="f-poppins" style="background:#E11D72;color:#FFFFFF;padding:14px 32px;border-radius:999px;font-size:21px;font-weight:800;box-shadow:0 18px 42px rgba(225,29,114,0.45);">
                simulcast.com.np
              </div>
              <div class="f-mono" style="background:rgba(255,255,255,0.10);color:#FFFFFF;padding:14px 24px;border-radius:999px;font-size:15px;font-weight:700;border:1px solid rgba(255,255,255,0.22);">
                info@simulcast.com.np
              </div>
            </div>
            <div class="f-mono" style="font-size:13.5px;color:#E2D6EB;letter-spacing:0.08em;margin-top:4px;">
              +977 9851188274 · +977 9814823222 · Kumaripati, Lagankhel Road, Lalitpur, Nepal
            </div>
          </div>
        `,
        script: `
          tl.to('#a8-ring1', { rotation: 60, transformOrigin: '640px 360px', duration: ${dur}, ease: 'none' }, 0);
          tl.to('#a8-ring2', { rotation: -45, transformOrigin: '640px 360px', duration: ${dur}, ease: 'none' }, 0);
          tl.fromTo('#a8-f1', { scale: 0.72, opacity: 0 }, { scale: 1, opacity: 1, duration: 0.28, ease: 'back.out(1.8)' }, 0.20);
          tl.to('#a8-f1', { scale: 1.18, opacity: 0, duration: 0.20, ease: 'power2.in' }, 0.85);
          tl.fromTo('#a8-f2', { scale: 0.72, opacity: 0 }, { scale: 1, opacity: 1, duration: 0.28, ease: 'back.out(1.8)' }, 0.96);
          tl.to('#a8-f2', { scale: 1.18, opacity: 0, duration: 0.20, ease: 'power2.in' }, 1.62);
          tl.fromTo('#a8-f3', { scale: 0.72, opacity: 0 }, { scale: 1, opacity: 1, duration: 0.28, ease: 'back.out(1.8)' }, 1.72);
          tl.to('#a8-f3', { scale: 1.18, opacity: 0, duration: 0.24, ease: 'power2.in' }, 2.48);
          tl.fromTo('#a8-final', { scale: 0.88, y: 30, opacity: 0 }, { scale: 1, y: 0, opacity: 1, duration: 0.72, ease: 'back.out(1.4)' }, 2.65);
          tl.to('#a8-cta-btn', { scale: 1.06, duration: 0.75, yoyo: true, repeat: 8, ease: 'sine.inOut' }, 3.5);
          ${captionAnimJs([
            { t: f(0.32), text: 'Software. Systems. Infrastructure. Connected by design.' },
            { t: f(0.65), text: 'Start your next project at simulcast.com.np' },
          ])}
        `,
      };
  }
}

function buildActHtml(act) {
  const dur = Number(act.sceneDuration);
  const spec = getActSpec(act);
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
  <div class="act-progress" id="act-prog"></div>
  ${spec.html}
  <div class="cap-strip ${spec.capClass}" id="cap-box"><span class="cap-dot"></span><span id="cap-text">${spec.firstCap}</span></div>
</div>
<script>
const tl = gsap.timeline({ paused: true });
tl.to('#act-prog', { width: '100%', duration: ${dur}, ease: 'none' }, 0);
${spec.script}
tl.set({}, {}, ${dur});
window.__timelines = { scene: tl };
tl.progress(0);
</script>
</body>
</html>`;
}

function copyDirSync(src, dest) {
  fs.mkdirSync(dest, { recursive: true });
  for (const f of fs.readdirSync(src)) {
    fs.copyFileSync(path.join(src, f), path.join(dest, f));
  }
}

async function renderOneAct(act) {
  const actDir = path.join(tmpDir, act.id);
  fs.rmSync(actDir, { recursive: true, force: true });
  fs.mkdirSync(path.join(actDir, 'assets', 'web'), { recursive: true });
  fs.copyFileSync(gsapSrc, path.join(actDir, 'assets', 'gsap.min.js'));
  copyDirSync(fontsDir, path.join(actDir, 'assets', 'fonts'));

  const spec = getActSpec(act);
  for (const asset of spec.assets || []) {
    const src = path.join(webAssetsDir, asset);
    if (fs.existsSync(src)) fs.copyFileSync(src, path.join(actDir, 'assets', 'web', asset));
  }

  fs.writeFileSync(path.join(actDir, 'index.html'), buildActHtml(act), 'utf8');
  const outMp4 = path.join(scenesOutDir, `${act.id}.mp4`);
  if (fs.existsSync(outMp4) && fs.statSync(outMp4).size > 200000 && process.env.FORCE_REBUILD !== '1') {
    console.log(`  CACHED ${act.id}.mp4`);
    return;
  }
  console.log(`Rendering Simulcast ${act.id} (${act.title}, ${act.sceneDuration}s)...`);
  await execFileAsync(
    process.execPath,
    [hyperframesBin, 'render', actDir, '--output', outMp4, '--fps', '30', '--quality', 'high', '--low-memory-mode'],
    { maxBuffer: 25 * 1024 * 1024 }
  );
  console.log(`  DONE ${act.id}.mp4`);
}

async function stitchAll(timeline) {
  const acts = timeline.acts;
  const masterWav = path.join(workRoot, 'master_audio.wav');
  const inputs = [];
  const filters = [];
  const transitions = ['smoothleft', 'wipeleft', 'fade', 'circleopen', 'smoothleft', 'wipeleft', 'fade'];
  const trDur = 0.40;

  acts.forEach((act, i) => {
    inputs.push('-i', path.join(scenesOutDir, `${act.id}.mp4`));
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

  console.log(`Stitching Simulcast ${acts.length} acts + studio audio -> ${finalMp4} (${timeline.totalDuration}s)...`);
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
  await execFileAsync('ffmpeg', ['-y', '-ss', '14.5', '-i', finalMp4, '-frames:v', '1', '-q:v', '2', posterJpg]);
  console.log('SIMULCAST_PROMO_SUCCESS ->', finalMp4);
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
  console.error('SIMULCAST_RENDER_FAILED:', err.stderr || err.message || err);
  process.exit(1);
});
