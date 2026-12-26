#!/usr/bin/env node
/**
 * Renders Simulcast Technologies Pvt. Ltd. — v2 Broadcast Commercial Film
 * - Completely fresh visual & audio design (never overwrites v1!)
 * - 1280x720 @ 30fps, 7 completely unique full-bleed scene architectures
 * - Uses Poppins / Space Grotesk / Playfair Display / JetBrains Mono (NO ultra-wide Syne clipping!)
 * - Generous safe horizontal margins & zero horizontal overflow clipping on hero typography
 * - Official brand assets & colors pulled directly from https://simulcast.com.np/
 * - Output: backend/uploads/shorts/simulcast-technologies-promo-v2.mp4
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
const workRoot = path.resolve(backendRoot, 'uploads/shorts/simulcast-promo-v2');
const webAssetsDir = path.resolve(backendRoot, 'uploads/shorts/simulcast-promo-ad/assets/web');
const fontsDir = path.resolve(backendRoot, 'uploads/shorts/kashtrix-promo-v2/fonts');
const scenesOutDir = path.join(workRoot, 'scenes');
const tmpDir = path.join(workRoot, '_hf_tmp');
const finalMp4 = path.resolve(backendRoot, 'uploads/shorts/simulcast-technologies-promo-v2.mp4');
const posterJpg = path.resolve(backendRoot, 'uploads/shorts/simulcast-technologies-promo-v2.jpg');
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
.f-space { font-family: 'Space Grotesk', sans-serif; }
.f-playfair { font-family: 'Playfair Display', serif; }
.f-mono { font-family: 'JetBrains Mono', monospace; }

.safe-line { overflow-y: clip; overflow-x: visible; display: block; padding-bottom: 4px; }
.safe-inner { display: inline-block; }

.prog-track {
  position: absolute; top: 0; left: 0; right: 0; height: 4px;
  background: rgba(255,255,255,0.12); z-index: 60;
}
.prog-fill {
  height: 100%; width: 0%;
  background: linear-gradient(90deg, #E11D72, #FF4D94, #00C2A8);
}

.cap-bar {
  position: absolute; bottom: 22px; left: 50%; transform: translateX(-50%);
  z-index: 55; padding: 9px 24px; border-radius: 999px;
  font-family: 'Poppins', sans-serif; font-size: 15px; font-weight: 600;
  white-space: nowrap; display: inline-flex; align-items: center; gap: 10px;
  box-shadow: 0 12px 30px rgba(15, 23, 42, 0.22);
}
.cap-bar.dark { background: rgba(25, 7, 36, 0.92); color: #FFFFFF; border: 1px solid rgba(255,77,148,0.35); }
.cap-bar.light { background: rgba(255, 255, 255, 0.96); color: #190724; border: 1px solid rgba(43,13,58,0.12); }
.cap-pip { width: 8px; height: 8px; border-radius: 50%; background: #E11D72; flex-shrink: 0; }
`;

function captionJs(cues) {
  return cues
    .map(
      (c) => `
    tl.to('#cap-box', { opacity: 0, y: 6, duration: 0.12, ease: 'power2.in' }, ${Math.max(0, c.t - 0.12).toFixed(2)});
    tl.call(() => { const el = document.getElementById('cap-text'); if (el) el.textContent = ${JSON.stringify(c.text)}; }, null, ${c.t.toFixed(2)});
    tl.to('#cap-box', { opacity: 1, y: 0, duration: 0.22, ease: 'power3.out' }, ${(c.t + 0.01).toFixed(2)});`
    )
    .join('\n');
}

function getSceneSpec(sc) {
  const dur = Number(sc.sceneDuration);
  const f = (r) => Number((dur * r).toFixed(2));

  switch (sc.id) {
    // =========================================================================
    // SCENE 1: CINEMATIC DARK PLUM OPEN -> DIAGONAL WIPE -> PEARL TAGLINE
    // =========================================================================
    case 'sc_01':
      return {
        bg: '#190724',
        capClass: 'light',
        assets: ['logo-wordmark-reverse.png', 'logo-wordmark.png'],
        firstCap: 'Software. Systems. Infrastructure. Connected by design.',
        html: `
          <!-- Layer A: Dark Plum Kinetic Word Open -->
          <div id="s1-dark" style="position:absolute;inset:0;background:radial-gradient(circle at 75% 22%, rgba(225,29,114,0.34), transparent 45%), radial-gradient(circle at 20% 82%, rgba(0,194,168,0.16), transparent 42%), #190724;display:flex;flex-direction:column;align-items:center;justify-content:center;padding:48px 64px 72px;gap:18px;">
            <img id="s1-logo-w" src="assets/web/logo-wordmark-reverse.png" style="height:40px;width:auto;margin-bottom:10px;" />
            <div style="width:1120px;height:132px;position:relative;display:flex;align-items:center;justify-content:center;">
              <div id="s1-w1" class="f-poppins" style="position:absolute;font-size:96px;font-weight:900;letter-spacing:-0.03em;color:#FFFFFF;white-space:nowrap;padding:0 18px;">SOFTWARE<span style="color:#E11D72;">.</span></div>
              <div id="s1-w2" class="f-poppins" style="position:absolute;font-size:96px;font-weight:900;letter-spacing:-0.03em;color:#FF6BA8;white-space:nowrap;opacity:0;padding:0 18px;">SYSTEMS<span style="color:#FFFFFF;">.</span></div>
              <div id="s1-w3" class="f-poppins" style="position:absolute;font-size:80px;font-weight:900;letter-spacing:-0.03em;color:#FFFFFF;white-space:nowrap;opacity:0;padding:0 18px;">INFRASTRUCTURE<span style="color:#00C2A8;">.</span></div>
            </div>
            <div id="s1-bar" style="width:180px;height:5px;border-radius:99px;background:linear-gradient(90deg,#E11D72,#00C2A8);transform-origin:center;"></div>
          </div>

          <!-- Diagonal Magenta Accent Blade Wipe -->
          <div id="s1-blade" style="position:absolute;inset:-120px -240px;background:#E11D72;transform:translateX(-115%) skewX(-16deg);z-index:12;"></div>

          <!-- Layer B: Crisp Pearl Reveal -->
          <div id="s1-light" style="position:absolute;inset:0;background:radial-gradient(circle at 86% 18%, rgba(225,29,114,0.11), transparent 40%), #FAF8FB;clip-path:polygon(0 0, 0 0, 0 100%, 0 100%);z-index:16;display:flex;flex-direction:column;align-items:center;justify-content:center;padding:48px 72px 72px;gap:18px;">
            <img id="s1-logo-d" src="assets/web/logo-wordmark.png" style="height:54px;width:auto;margin-bottom:6px;" />
            <div id="s1-tag" class="f-playfair" style="font-size:74px;font-style:italic;font-weight:700;color:#2B0D3A;line-height:1.1;text-align:center;">
              Connected <span style="color:#E11D72;">by design.</span>
            </div>
            <div id="s1-sub" class="f-space" style="font-size:21px;font-weight:500;color:#554262;text-align:center;max-width:780px;line-height:1.45;">
              One unified broadcast, cloud, AI & enterprise software ecosystem — built in Nepal.
            </div>
            <div id="s1-pills" style="display:flex;gap:12px;margin-top:8px;">
              <span class="f-mono" style="font-size:12px;font-weight:700;color:#2B0D3A;background:#EEE8EF;padding:8px 16px;border-radius:999px;">BROADCAST</span>
              <span class="f-mono" style="font-size:12px;font-weight:700;color:#FFFFFF;background:#E11D72;padding:8px 16px;border-radius:999px;">SOFTWARE</span>
              <span class="f-mono" style="font-size:12px;font-weight:700;color:#2B0D3A;background:#E6FAF6;border:1px solid #00C2A8;padding:8px 16px;border-radius:999px;">INFRASTRUCTURE</span>
            </div>
          </div>
        `,
        script: `
          tl.from('#s1-logo-w', { y: -22, opacity: 0, duration: 0.45, ease: 'power3.out' }, 0.08);
          tl.from('#s1-bar', { scaleX: 0, duration: 0.55, ease: 'power3.out' }, 0.25);
          tl.from('#s1-w1', { y: 58, opacity: 0, duration: 0.42, ease: 'back.out(1.4)' }, 0.20);
          tl.to('#s1-w1', { y: -48, opacity: 0, duration: 0.26, ease: 'power2.in' }, 1.15);
          tl.fromTo('#s1-w2', { y: 58, opacity: 0 }, { y: 0, opacity: 1, duration: 0.40, ease: 'back.out(1.4)' }, 1.25);
          tl.to('#s1-w2', { y: -48, opacity: 0, duration: 0.26, ease: 'power2.in' }, 2.15);
          tl.fromTo('#s1-w3', { y: 58, opacity: 0 }, { y: 0, opacity: 1, duration: 0.42, ease: 'back.out(1.4)' }, 2.25);

          // Diagonal blade sweep into crisp pearl reveal
          tl.to('#s1-blade', { x: '115%', duration: 0.85, ease: 'power3.inOut' }, 3.25);
          tl.to('#s1-light', { clipPath: 'polygon(0 0, 100% 0, 100% 100%, 0 100%)', duration: 0.52, ease: 'power3.inOut' }, 3.45);
          tl.from('#s1-logo-d', { y: 24, opacity: 0, duration: 0.48, ease: 'power3.out' }, 3.95);
          tl.from('#s1-tag', { y: 38, opacity: 0, duration: 0.58, ease: 'power3.out' }, 4.18);
          tl.from('#s1-sub', { y: 22, opacity: 0, duration: 0.52, ease: 'power3.out' }, 4.75);
          tl.from('#s1-pills span', { y: 18, opacity: 0, duration: 0.36, stagger: 0.12, ease: 'back.out(1.5)' }, 5.35);

          tl.to('#cap-box', { backgroundColor: '#190724', color: '#FFFFFF', duration: 0.25 }, 3.6);
          ${captionJs([
            { t: f(0.45), text: 'One unified ecosystem — instead of disconnected vendors.' },
            { t: f(0.76), text: 'Simulcast Technologies · Built in Nepal.' },
          ])}
        `,
      };

    // =========================================================================
    // SCENE 2: FULL-BLEED CINEMA BROADCAST PANORAMA + LOWER-THIRD SWITCHER
    // =========================================================================
    case 'sc_02':
      return {
        bg: '#190724',
        capClass: 'light',
        assets: ['logo-wordmark-reverse.png', 'broadcast_control.webp'],
        firstCap: 'From studio floor to every living room — 24/7.',
        html: `
          <img id="s2-bg" src="assets/web/broadcast_control.webp" style="position:absolute;inset:0;width:100%;height:100%;object-fit:cover;transform-origin:center center;" />
          <div style="position:absolute;inset:0;background:linear-gradient(180deg, rgba(25,7,36,0.72) 0%, rgba(25,7,36,0.28) 42%, rgba(25,7,36,0.92) 100%);"></div>

          <!-- Top minimal watermark -->
          <div style="position:absolute;top:28px;left:48px;right:48px;display:flex;justify-content:space-between;align-items:center;z-index:20;">
            <img src="assets/web/logo-wordmark-reverse.png" style="height:30px;width:auto;" />
            <div style="display:inline-flex;align-items:center;gap:8px;background:#E11D72;color:#FFFFFF;padding:6px 14px;border-radius:999px;font-family:'JetBrains Mono',monospace;font-size:11px;font-weight:700;letter-spacing:0.1em;">
              <span style="width:7px;height:7px;border-radius:50%;background:#FFFFFF;"></span>ON AIR · 24/7
            </div>
          </div>

          <!-- Full-width editorial lower-third stack -->
          <div style="position:absolute;left:56px;right:56px;bottom:86px;z-index:20;display:flex;flex-direction:column;gap:22px;">
            <div>
              <div class="f-mono" style="font-size:12px;font-weight:700;color:#FF7EB6;letter-spacing:0.18em;margin-bottom:8px;">BROADCAST & MEDIA ENGINEERING</div>
              <div class="safe-line"><span id="s2-h" class="safe-inner f-poppins" style="font-size:58px;font-weight:800;color:#FFFFFF;line-height:1.08;letter-spacing:-0.025em;">Zero-downtime <span class="f-playfair" style="font-style:italic;font-weight:700;color:#FF7EB6;">television.</span></span></div>
            </div>

            <!-- 4-tab broadcast switcher bar -->
            <div style="display:grid;grid-template-columns:repeat(4, 1fr);gap:14px;">
              <div class="s2-tab" id="s2-t0" style="background:rgba(255,255,255,0.10);backdrop-filter:blur(8px);border-top:4px solid #E11D72;border-radius:12px;padding:14px 16px;">
                <div class="f-mono" style="font-size:10px;color:#FF7EB6;font-weight:700;">01</div>
                <div class="f-poppins" style="font-size:17px;font-weight:700;color:#FFFFFF;margin-top:3px;">Playout Automation</div>
              </div>
              <div class="s2-tab" id="s2-t1" style="background:rgba(255,255,255,0.10);backdrop-filter:blur(8px);border-top:4px solid rgba(255,255,255,0.28);border-radius:12px;padding:14px 16px;">
                <div class="f-mono" style="font-size:10px;color:#E2D6EB;font-weight:700;">02</div>
                <div class="f-poppins" style="font-size:17px;font-weight:700;color:#FFFFFF;margin-top:3px;">Live On-Air CG</div>
              </div>
              <div class="s2-tab" id="s2-t2" style="background:rgba(255,255,255,0.10);backdrop-filter:blur(8px);border-top:4px solid rgba(255,255,255,0.28);border-radius:12px;padding:14px 16px;">
                <div class="f-mono" style="font-size:10px;color:#E2D6EB;font-weight:700;">03</div>
                <div class="f-poppins" style="font-size:17px;font-weight:700;color:#FFFFFF;margin-top:3px;">Newsroom NRCS</div>
              </div>
              <div class="s2-tab" id="s2-t3" style="background:rgba(255,255,255,0.10);backdrop-filter:blur(8px);border-top:4px solid rgba(255,255,255,0.28);border-radius:12px;padding:14px 16px;">
                <div class="f-mono" style="font-size:10px;color:#E2D6EB;font-weight:700;">04</div>
                <div class="f-poppins" style="font-size:17px;font-weight:700;color:#FFFFFF;margin-top:3px;">DVB-C / S2 Headends</div>
              </div>
            </div>
          </div>
        `,
        script: `
          tl.fromTo('#s2-bg', { scale: 1.02 }, { scale: 1.13, x: -18, duration: ${dur}, ease: 'none' }, 0);
          tl.from('#s2-h', { y: 65, opacity: 0, duration: 0.58, ease: 'power3.out' }, 0.14);
          tl.from('.s2-tab', { y: 30, opacity: 0, duration: 0.44, stagger: 0.14, ease: 'back.out(1.4)' }, 0.42);
          ${JSON.stringify([f(0.24), f(0.44), f(0.64), f(0.82)])}.forEach((ft, i) => {
            tl.to('#s2-t' + i, { backgroundColor: 'rgba(225,29,114,0.34)', borderTopColor: '#00C2A8', y: -6, duration: 0.25 }, ft);
            if (i > 0) tl.to('#s2-t' + (i - 1), { backgroundColor: 'rgba(255,255,255,0.10)', borderTopColor: 'rgba(255,255,255,0.28)', y: 0, duration: 0.22 }, ft);
          });
          ${captionJs([
            { t: f(0.32), text: 'Automated playout, live graphics & digital newsrooms.' },
            { t: f(0.68), text: 'DVB-C & DVB-S2 headends built for zero downtime.' },
          ])}
        `,
      };

    // =========================================================================
    // SCENE 3: MAGAZINE SPREAD — GIANT 99.98% + SIGNAL ARCS (#FAF8FB)
    // =========================================================================
    case 'sc_03':
      return {
        bg: '#FAF8FB',
        capClass: 'dark',
        assets: ['logo-wordmark.png', 'streaming_dash.webp'],
        firstCap: 'Move every signal across satellite, cable & connected screens.',
        html: `
          <div style="position:absolute;inset:0;background:#FAF8FB;"></div>
          <div style="position:absolute;top:26px;left:48px;right:48px;display:flex;justify-content:space-between;align-items:center;z-index:20;">
            <img src="assets/web/logo-wordmark.png" style="height:30px;width:auto;" />
            <span class="f-mono" style="font-size:11px;font-weight:700;color:#2B0D3A;letter-spacing:0.14em;">IPTV · OTT · MONITORING</span>
          </div>

          <div style="position:relative;z-index:12;width:100%;height:100%;display:grid;grid-template-columns:0.92fr 1.08fr;gap:34px;align-items:center;padding:84px 56px 76px;">
            <div style="display:flex;flex-direction:column;gap:14px;">
              <div class="f-mono" style="font-size:12px;font-weight:700;color:#E11D72;letter-spacing:0.16em;">SIGNAL INTEGRITY</div>
              <div id="s3-num" class="f-space" style="font-size:108px;font-weight:700;color:#2B0D3A;line-height:0.98;letter-spacing:-0.04em;">98.4%</div>
              <div id="s3-h" class="f-playfair" style="font-size:44px;font-style:italic;font-weight:700;color:#E11D72;line-height:1.1;">Every frame. Every screen.</div>
              <p class="f-poppins" style="font-size:16px;color:#554262;line-height:1.5;max-width:460px;">
                Multi-bitrate transcoding, IPTV & OTT distribution, and real-time multiviewer health monitoring — unified.
              </p>
              <div style="display:flex;gap:10px;margin-top:8px;flex-wrap:wrap;">
                <span class="s3-pill f-mono" style="font-size:11.5px;font-weight:700;padding:8px 14px;border-radius:999px;background:#2B0D3A;color:#FFFFFF;">SATELLITE</span>
                <span class="s3-pill f-mono" style="font-size:11.5px;font-weight:700;padding:8px 14px;border-radius:999px;background:#E11D72;color:#FFFFFF;">CABLE IPTV</span>
                <span class="s3-pill f-mono" style="font-size:11.5px;font-weight:700;padding:8px 14px;border-radius:999px;background:#FFFFFF;color:#0F766E;border:1.5px solid #00C2A8;">OTT & MOBILE</span>
              </div>
            </div>

            <div style="position:relative;height:446px;">
              <div id="s3-card" style="width:100%;height:100%;border-radius:26px;overflow:hidden;background:#FFFFFF;border:2px solid #EEE8EF;box-shadow:0 30px 68px -20px rgba(43,13,58,0.24);">
                <img id="s3-img" src="assets/web/streaming_dash.webp" style="width:100%;height:100%;object-fit:cover;display:block;" />
              </div>
              <div id="s3-badge" style="position:absolute;bottom:-14px;left:28px;background:#190724;color:#FFFFFF;padding:10px 18px;border-radius:14px;display:inline-flex;align-items:center;gap:10px;box-shadow:0 16px 32px rgba(25,7,36,0.28);">
                <span style="width:9px;height:9px;border-radius:50%;background:#00C2A8;"></span>
                <span class="f-mono" style="font-size:11.5px;font-weight:700;">LIVE MULTIVIEWER ACTIVE</span>
              </div>
            </div>
          </div>
        `,
        script: `
          const cnt = { v: 98.40 };
          tl.to(cnt, { v: 99.98, duration: 2.6, ease: 'power2.out', onUpdate: () => { const el = document.getElementById('s3-num'); if (el) el.textContent = cnt.v.toFixed(2) + '%'; } }, 0.25);
          tl.from('#s3-h', { y: 32, opacity: 0, duration: 0.52, ease: 'power3.out' }, 0.22);
          tl.from('#s3-card', { x: 64, rotate: 2, opacity: 0, duration: 0.68, ease: 'power3.out' }, 0.16);
          tl.to('#s3-img', { scale: 1.07, duration: ${dur}, ease: 'none' }, 0);
          tl.from('.s3-pill', { y: 18, opacity: 0, duration: 0.36, stagger: 0.14, ease: 'back.out(1.6)' }, 0.72);
          tl.from('#s3-badge', { y: 24, scale: 0.85, opacity: 0, duration: 0.45, ease: 'back.out(1.6)' }, 1.15);
          ${captionJs([
            { t: f(0.42), text: 'Multi-bitrate transcoding & end-to-end IPTV / OTT.' },
            { t: f(0.74), text: 'Real-time multiviewer signal health monitoring.' },
          ])}
        `,
      };

    // =========================================================================
    // SCENE 4: NEWSROOM WINDOW + OVERLAPPING ARCHITECTURAL BENTO STRIP
    // =========================================================================
    case 'sc_04':
      return {
        bg: '#FFFFFF',
        capClass: 'dark',
        assets: ['logo-wordmark.png', 'newsroom.webp'],
        firstCap: 'Beyond broadcast — software built for real operations.',
        html: `
          <div style="position:absolute;top:0;left:0;right:0;height:290px;background:#FAF8FB;"></div>
          <div style="position:absolute;top:24px;left:48px;right:48px;display:flex;justify-content:space-between;align-items:center;z-index:20;">
            <img src="assets/web/logo-wordmark.png" style="height:28px;width:auto;" />
            <span class="f-mono" style="font-size:11px;font-weight:700;color:#E11D72;letter-spacing:0.14em;">SOFTWARE & TELECOM OSS/BSS</span>
          </div>

          <div style="position:relative;z-index:12;padding:74px 56px 0;display:flex;flex-direction:column;gap:18px;">
            <div style="display:flex;align-items:baseline;justify-content:space-between;">
              <div class="safe-line"><span id="s4-h" class="safe-inner f-poppins" style="font-size:52px;font-weight:800;color:#2B0D3A;letter-spacing:-0.03em;">Software built for <span class="f-playfair" style="font-style:italic;color:#E11D72;">real work.</span></span></div>
              <span class="f-mono" style="font-size:12px;font-weight:700;color:#0F766E;background:#E6FAF6;padding:7px 14px;border-radius:999px;">CARRIER-GRADE STACK</span>
            </div>

            <!-- Wide panoramic newsroom window -->
            <div id="s4-win" style="height:262px;border-radius:22px;overflow:hidden;border:1.5px solid #EEE8EF;box-shadow:0 24px 56px -18px rgba(43,13,58,0.22);position:relative;">
              <img id="s4-img" src="assets/web/newsroom.webp" style="width:100%;height:100%;object-fit:cover;object-position:center 40%;" />
              <div style="position:absolute;inset:0;background:linear-gradient(180deg,transparent 50%, rgba(25,7,36,0.55) 100%);"></div>
            </div>

            <!-- 4 overlapping architectural cards below -->
            <div style="display:grid;grid-template-columns:repeat(4,1fr);gap:16px;margin-top:-52px;padding:0 18px;position:relative;z-index:20;">
              <div class="s4-c" id="s4-c0" style="background:#FFFFFF;border:1.5px solid #E9E2EE;border-top:5px solid #E11D72;border-radius:16px;padding:18px 18px;box-shadow:0 16px 34px -14px rgba(43,13,58,0.18);">
                <div class="f-mono" style="font-size:10px;font-weight:800;color:#E11D72;">TELECOM</div>
                <div class="f-poppins" style="font-size:18px;font-weight:800;color:#2B0D3A;margin-top:4px;">OSS / BSS Billing</div>
                <div class="f-inter" style="font-size:12.5px;color:#554262;margin-top:5px;line-height:1.38;">Subscriber control & ISP provisioning</div>
              </div>
              <div class="s4-c" id="s4-c1" style="background:#FFFFFF;border:1.5px solid #E9E2EE;border-top:5px solid #7C3AED;border-radius:16px;padding:18px 18px;box-shadow:0 16px 34px -14px rgba(43,13,58,0.18);">
                <div class="f-mono" style="font-size:10px;font-weight:800;color:#7C3AED;">CLOUD</div>
                <div class="f-poppins" style="font-size:18px;font-weight:800;color:#2B0D3A;margin-top:4px;">Enterprise SaaS</div>
                <div class="f-inter" style="font-size:12.5px;color:#554262;margin-top:5px;line-height:1.38;">Multi-tenant web apps & dashboards</div>
              </div>
              <div class="s4-c" id="s4-c2" style="background:#FFFFFF;border:1.5px solid #E9E2EE;border-top:5px solid #2B0D3A;border-radius:16px;padding:18px 18px;box-shadow:0 16px 34px -14px rgba(43,13,58,0.18);">
                <div class="f-mono" style="font-size:10px;font-weight:800;color:#2B0D3A;">MOBILE</div>
                <div class="f-poppins" style="font-size:18px;font-weight:800;color:#2B0D3A;margin-top:4px;">iOS & Android</div>
                <div class="f-inter" style="font-size:12.5px;color:#554262;margin-top:5px;line-height:1.38;">High-speed native & hybrid apps</div>
              </div>
              <div class="s4-c" id="s4-c3" style="background:#FFFFFF;border:1.5px solid #E9E2EE;border-top:5px solid #00C2A8;border-radius:16px;padding:18px 18px;box-shadow:0 16px 34px -14px rgba(43,13,58,0.18);">
                <div class="f-mono" style="font-size:10px;font-weight:800;color:#0F766E;">APIs</div>
                <div class="f-poppins" style="font-size:18px;font-weight:800;color:#2B0D3A;margin-top:4px;">Secure Integrations</div>
                <div class="f-inter" style="font-size:12.5px;color:#554262;margin-top:5px;line-height:1.38;">ERP sync, payments & automation</div>
              </div>
            </div>
          </div>
        `,
        script: `
          tl.from('#s4-h', { y: 55, opacity: 0, duration: 0.52, ease: 'power3.out' }, 0.08);
          tl.from('#s4-win', { y: 36, scale: 0.96, opacity: 0, duration: 0.60, ease: 'power3.out' }, 0.16);
          tl.to('#s4-img', { scale: 1.07, duration: ${dur}, ease: 'none' }, 0);
          tl.from('.s4-c', { y: 44, opacity: 0, duration: 0.48, stagger: 0.14, ease: 'back.out(1.4)' }, 0.42);
          ${JSON.stringify([f(0.26), f(0.46), f(0.65), f(0.82)])}.forEach((ft, i) => {
            tl.to('#s4-c' + i, { y: -12, borderColor: '#2B0D3A', boxShadow: '0 24px 48px -14px rgba(43,13,58,0.30)', duration: 0.26 }, ft);
            if (i > 0) tl.to('#s4-c' + (i - 1), { y: 0, borderColor: '#E9E2EE', boxShadow: '0 16px 34px -14px rgba(43,13,58,0.18)', duration: 0.22 }, ft);
          });
          ${captionJs([
            { t: f(0.32), text: 'Carrier-grade telecom OSS/BSS billing & SaaS platforms.' },
            { t: f(0.70), text: 'Mobile apps & secure APIs tailored to your team.' },
          ])}
        `,
      };

    // =========================================================================
    // SCENE 5: SIGNATURE BOLD MAGENTA POSTER + HOLLOW OUTLINE TYPE
    // =========================================================================
    case 'sc_05':
      return {
        bg: '#E11D72',
        capClass: 'dark',
        assets: ['logo-wordmark-reverse.png', 'ai_room.webp'],
        firstCap: 'Step into intelligent operations with Agentic AI.',
        html: `
          <div style="position:absolute;inset:0;background:radial-gradient(circle at 22% 18%, #FF4D94 0%, #E11D72 48%, #B01256 100%);"></div>
          <!-- Hollow outline giant drifting word -->
          <div id="s5-outline" class="f-poppins" style="position:absolute;top:175px;left:-40px;font-size:190px;font-weight:900;color:transparent;-webkit-text-stroke:2px rgba(255,255,255,0.22);white-space:nowrap;letter-spacing:0.02em;pointer-events:none;">
            AUTOMATE · ADAPT · SCALE · AUTOMATE
          </div>

          <div style="position:absolute;top:26px;left:48px;right:48px;display:flex;justify-content:space-between;align-items:center;z-index:20;">
            <img src="assets/web/logo-wordmark-reverse.png" style="height:30px;width:auto;" />
            <span class="f-mono" style="font-size:11px;font-weight:700;color:#FFFFFF;letter-spacing:0.14em;background:rgba(25,7,36,0.28);padding:6px 14px;border-radius:999px;">AGENTIC AI</span>
          </div>

          <div style="position:relative;z-index:16;width:100%;height:100%;display:grid;grid-template-columns:1fr 1fr;gap:42px;align-items:center;padding:74px 56px 76px;">
            <div style="display:flex;flex-direction:column;gap:18px;">
              <div class="safe-line"><span id="s5-h1" class="safe-inner f-poppins" style="font-size:64px;font-weight:900;color:#FFFFFF;line-height:1.02;letter-spacing:-0.03em;">Hours into</span></div>
              <div class="safe-line"><span id="s5-h2" class="safe-inner f-playfair" style="font-size:66px;font-style:italic;font-weight:700;color:#FFE680;line-height:1.02;">seconds.</span></div>
              <p class="f-poppins" style="font-size:17.5px;color:#FFEAF3;line-height:1.48;max-width:480px;">
                Agentic AI automation links your newsroom, customer support & internal workflows into one autonomous system.
              </p>
              <div style="display:flex;gap:10px;flex-wrap:wrap;margin-top:4px;">
                <span class="s5-tag f-mono" style="font-size:11.5px;font-weight:700;color:#190724;background:#FFE680;padding:8px 14px;border-radius:10px;">NEWSROOM SYNC</span>
                <span class="s5-tag f-mono" style="font-size:11.5px;font-weight:700;color:#FFFFFF;background:rgba(25,7,36,0.42);padding:8px 14px;border-radius:10px;border:1px solid rgba(255,255,255,0.28);">SMART SUPPORT</span>
                <span class="s5-tag f-mono" style="font-size:11.5px;font-weight:700;color:#FFFFFF;background:rgba(25,7,36,0.42);padding:8px 14px;border-radius:10px;border:1px solid rgba(255,255,255,0.28);">AUTO TRIGGERS</span>
              </div>
            </div>

            <!-- Angled white editorial polaroid frame -->
            <div id="s5-frame" style="background:#FFFFFF;padding:16px 16px 24px;border-radius:22px;transform:rotate(2.2deg);box-shadow:0 36px 80px rgba(25,7,36,0.42);">
              <div style="height:368px;border-radius:14px;overflow:hidden;">
                <img id="s5-img" src="assets/web/ai_room.webp" style="width:100%;height:100%;object-fit:cover;" />
              </div>
              <div style="display:flex;justify-content:space-between;align-items:center;margin-top:12px;padding:0 4px;">
                <span class="f-poppins" style="font-size:14px;font-weight:700;color:#2B0D3A;">AI-Driven Operations Hub</span>
                <span class="f-mono" style="font-size:11px;font-weight:700;color:#E11D72;">● AUTONOMOUS</span>
              </div>
            </div>
          </div>
        `,
        script: `
          tl.to('#s5-outline', { x: -340, duration: ${dur}, ease: 'none' }, 0);
          tl.from('#s5-h1', { y: 68, opacity: 0, duration: 0.48, ease: 'power3.out' }, 0.10);
          tl.from('#s5-h2', { y: 68, opacity: 0, duration: 0.50, ease: 'power3.out' }, 0.24);
          tl.from('#s5-frame', { x: 80, rotation: 8, opacity: 0, duration: 0.65, ease: 'back.out(1.3)' }, 0.18);
          tl.to('#s5-img', { scale: 1.07, duration: ${dur}, ease: 'none' }, 0);
          tl.from('.s5-tag', { y: 18, opacity: 0, duration: 0.36, stagger: 0.16, ease: 'back.out(1.6)' }, 0.62);
          ${captionJs([
            { t: f(0.36), text: 'Connecting newsrooms, support & internal workflows.' },
            { t: f(0.72), text: 'Turning hours of manual work into seconds.' },
          ])}
        `,
      };

    // =========================================================================
    // SCENE 6: TRUE 50/50 SPLIT SHUTTER (PEARL LEFT | DEEP PLUM RIGHT)
    // =========================================================================
    case 'sc_06':
      return {
        bg: '#2B0D3A',
        capClass: 'light',
        assets: ['cloud_noc.webp', 'av_hub.webp'],
        firstCap: 'Built on dependable, high-availability infrastructure.',
        html: `
          <div style="position:absolute;inset:0;display:grid;grid-template-columns:1fr 1fr;">
            <!-- Left Light Panel -->
            <div id="s6-left" style="background:#FAF8FB;padding:56px 52px 86px 52px;display:flex;flex-direction:column;justify-content:center;gap:20px;">
              <div class="f-mono" style="font-size:11.5px;font-weight:700;color:#E11D72;letter-spacing:0.16em;">01 / CLOUD & SERVERS</div>
              <div class="f-poppins" style="font-size:42px;font-weight:800;color:#2B0D3A;line-height:1.08;">High-Availability<br/>Foundations</div>
              <div style="height:268px;border-radius:18px;overflow:hidden;border:1.5px solid #E9E2EE;box-shadow:0 20px 44px -16px rgba(43,13,58,0.18);">
                <img id="s6-img1" src="assets/web/cloud_noc.webp" style="width:100%;height:100%;object-fit:cover;" />
              </div>
            </div>

            <!-- Right Deep Plum Panel -->
            <div id="s6-right" style="background:#2B0D3A;padding:56px 52px 86px 52px;display:flex;flex-direction:column;justify-content:center;gap:20px;">
              <div class="f-mono" style="font-size:11.5px;font-weight:700;color:#00C2A8;letter-spacing:0.16em;">02 / FIBER & NETWORKS</div>
              <div class="f-poppins" style="font-size:42px;font-weight:800;color:#FFFFFF;line-height:1.08;">Security & Full<br/>Integration</div>
              <div style="height:268px;border-radius:18px;overflow:hidden;border:1.5px solid rgba(255,255,255,0.2);box-shadow:0 20px 44px rgba(0,0,0,0.34);">
                <img id="s6-img2" src="assets/web/av_hub.webp" style="width:100%;height:100%;object-fit:cover;" />
              </div>
            </div>
          </div>

          <!-- Center Seam Badge -->
          <div id="s6-seam" style="position:absolute;top:50%;left:50%;transform:translate(-50%,-50%);z-index:25;width:116px;height:116px;border-radius:50%;background:#E11D72;border:6px solid #FFFFFF;display:flex;flex-direction:column;align-items:center;justify-content:center;color:#FFFFFF;box-shadow:0 20px 44px rgba(25,7,36,0.36);text-align:center;">
            <span class="f-poppins" style="font-size:17px;font-weight:900;line-height:1.05;">ONE<br/>TEAM</span>
          </div>
        `,
        script: `
          tl.from('#s6-left', { y: -720, duration: 0.62, ease: 'power3.out' }, 0);
          tl.from('#s6-right', { y: 720, duration: 0.62, ease: 'power3.out' }, 0);
          tl.from('#s6-seam', { scale: 0, rotation: -45, duration: 0.50, ease: 'back.out(1.8)' }, 0.45);
          tl.to('#s6-img1', { scale: 1.07, duration: ${dur}, ease: 'none' }, 0);
          tl.to('#s6-img2', { scale: 1.07, duration: ${dur}, ease: 'none' }, 0);
          ${captionJs([
            { t: f(0.40), text: 'High-availability servers, cloud, fiber & security.' },
            { t: f(0.74), text: 'All integrated seamlessly by one engineering team.' },
          ])}
        `,
      };

    // =========================================================================
    // SCENE 7: PARTNER PROOF WALL (100% READABLE) -> PURE WHITE BRAND CLOSE
    // =========================================================================
    default: {
      const partners = [
        'AP1 HD', 'TV TODAY', 'FEWA HD', 'LAXMI TV',
        'EARTH NEWS', 'KISAN NET', 'BLACKMAGIC DESIGN', 'YOLOLIV',
        'AVMATRIX', 'APPAN TV', 'KANCHAN SKY', 'FEELWORLD',
      ];
      const gridHtml = partners
        .map(
          (p, i) => `
          <div class="s7-p" style="background:${i % 4 === 1 ? 'rgba(225,29,114,0.22)' : 'rgba(255,255,255,0.08)'};border:1px solid ${i % 4 === 1 ? 'rgba(255,77,148,0.55)' : 'rgba(255,255,255,0.16)'};border-radius:14px;padding:15px 10px;text-align:center;color:#FFFFFF;font-family:'Space Grotesk',sans-serif;font-weight:700;font-size:15px;letter-spacing:0.04em;">
            ${p}
          </div>`
        )
        .join('');

      return {
        bg: '#2B0D3A',
        capClass: 'light',
        assets: ['logo-wordmark-reverse.png', 'logo-wordmark.png'],
        firstCap: 'Trusted by leading broadcasters, ISPs & institutions.',
        html: `
          <!-- Phase A: Partner Grid & 5-Step Delivery -->
          <div id="s7-partners" style="position:absolute;inset:0;background:radial-gradient(circle at 82% 20%, rgba(225,29,114,0.28), transparent 46%), #2B0D3A;padding:64px 56px 86px;display:flex;flex-direction:column;justify-content:center;gap:26px;">
            <div style="display:flex;align-items:flex-end;justify-content:space-between;">
              <div>
                <div class="f-mono" style="font-size:12px;font-weight:700;color:#FF7EB6;letter-spacing:0.18em;margin-bottom:8px;">PROVEN ACROSS NEPAL</div>
                <div class="f-poppins" style="font-size:46px;font-weight:800;color:#FFFFFF;line-height:1.08;">Trusted by <span class="f-playfair" style="font-style:italic;color:#FF7EB6;">industry leaders.</span></div>
              </div>
              <img src="assets/web/logo-wordmark-reverse.png" style="height:28px;width:auto;opacity:0.9;" />
            </div>

            <div style="display:grid;grid-template-columns:repeat(4,1fr);gap:14px;">${gridHtml}</div>

            <div style="display:flex;align-items:center;justify-content:space-between;background:rgba(255,255,255,0.06);border:1px solid rgba(255,255,255,0.14);border-radius:16px;padding:18px 28px;">
              ${['01 Understand', '02 Architect', '03 Integrate', '04 Train', '05 Support']
                .map((s, i) => `<div class="s7-step f-poppins" id="s7-st${i}" style="font-size:15px;font-weight:700;color:#E2D6EB;">${s}</div>`)
                .join('<span style="color:#E11D72;font-weight:900;">→</span>')}
            </div>
          </div>

          <!-- Phase B: Ultra-Clean Pure Light Final Brand Lockup -->
          <div id="s7-close" style="position:absolute;inset:0;background:radial-gradient(circle at 50% 42%, #FFFFFF 0%, #FAF8FB 65%, #F2ECF5 100%);z-index:30;opacity:0;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:20px;padding:48px 72px 76px;">
            <img id="s7-logo" src="assets/web/logo-wordmark.png" style="height:78px;width:auto;" />
            <div class="f-playfair" style="font-size:40px;font-style:italic;font-weight:700;color:#2B0D3A;text-align:center;">
              Software. Systems. Infrastructure. <span style="color:#E11D72;">Connected by design.</span>
            </div>
            <div style="display:flex;align-items:center;gap:14px;margin-top:8px;">
              <div id="s7-cta" class="f-poppins" style="background:#E11D72;color:#FFFFFF;padding:14px 36px;border-radius:999px;font-size:21px;font-weight:800;box-shadow:0 16px 36px rgba(225,29,114,0.32);">
                simulcast.com.np
              </div>
              <div class="f-mono" style="background:#FFFFFF;color:#2B0D3A;padding:14px 24px;border-radius:999px;font-size:15px;font-weight:700;border:1.5px solid #DDD5E2;">
                info@simulcast.com.np
              </div>
            </div>
            <div class="f-mono" style="font-size:13px;font-weight:600;color:#554262;letter-spacing:0.06em;margin-top:4px;">
              +977 9851188274 · +977 9814823222 · Kumaripati, Lagankhel Road, Lalitpur, Nepal
            </div>
          </div>
        `,
        script: `
          tl.from('.s7-p', { scale: 0.86, y: 18, opacity: 0, duration: 0.36, stagger: 0.06, ease: 'back.out(1.5)' }, 0.14);
          tl.from('.s7-step', { y: 16, opacity: 0, duration: 0.32, stagger: 0.12, ease: 'power3.out' }, 1.15);
          ${JSON.stringify([f(0.28), f(0.35), f(0.42), f(0.49), f(0.56)])}.forEach((ft, i) => {
            tl.to('#s7-st' + i, { color: '#00C2A8', scale: 1.08, duration: 0.2 }, ft);
          });

          // Smooth cross-reveal to crisp white closing card
          const closeAt = ${f(0.64)};
          tl.to('#s7-close', { opacity: 1, duration: 0.52, ease: 'power3.inOut' }, closeAt);
          tl.from('#s7-logo', { y: 24, scale: 0.92, duration: 0.55, ease: 'back.out(1.4)' }, closeAt + 0.18);
          tl.to('#s7-cta', { scale: 1.05, duration: 0.72, yoyo: true, repeat: 4, ease: 'sine.inOut' }, closeAt + 0.9);
          tl.to('#cap-box', { backgroundColor: '#190724', color: '#FFFFFF', duration: 0.25 }, closeAt);
          ${captionJs([
            { t: f(0.32), text: 'Understand · Architect · Integrate · Train · Support.' },
            { t: f(0.68), text: 'Start your next project at simulcast.com.np' },
          ])}
        `,
      };
    }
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
  <div class="prog-track"><div class="prog-fill" id="act-prog"></div></div>
  ${spec.html}
  <div class="cap-bar ${spec.capClass}" id="cap-box"><span class="cap-pip"></span><span id="cap-text">${spec.firstCap}</span></div>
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
  console.log(`Rendering Simulcast v2 ${sc.id} (${sc.title}, ${sc.sceneDuration}s)...`);
  await execFileAsync(
    process.execPath,
    [hyperframesBin, 'render', scDir, '--output', outMp4, '--fps', '30', '--quality', 'high', '--low-memory-mode'],
    { maxBuffer: 25 * 1024 * 1024 }
  );
  console.log(`  DONE ${sc.id}.mp4`);
}

async function stitchAll(timeline) {
  const scenes = timeline.scenes;
  const masterWav = path.join(workRoot, 'master_audio.wav');
  const inputs = [];
  const filters = [];
  const transitions = ['smoothleft', 'wipeleft', 'circleopen', 'fade', 'smoothright', 'fade'];
  const trDur = 0.42;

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
    filters.push(`${cur}[v${i}]xfade=transition=${transitions[(i - 1) % transitions.length]}:duration=${trDur.toFixed(3)}:offset=${offset.toFixed(3)}${out}`);
    cur = out;
    offset += Number(scenes[i].sceneDuration);
  }

  console.log(`Stitching Simulcast v2 -> ${finalMp4} (${timeline.totalDuration}s)...`);
  await execFileAsync(
    'ffmpeg',
    [
      '-y',
      ...inputs,
      '-filter_complex', filters.join(';'),
      '-map', '[vout]',
      '-map', `${scenes.length}:a`,
      '-t', String(timeline.totalDuration),
      '-c:v', 'libx264', '-preset', 'fast', '-crf', '19', '-pix_fmt', 'yuv420p', '-r', '30',
      '-af', 'loudnorm=I=-14:TP=-1.5:LRA=9',
      '-c:a', 'aac', '-b:a', '192k', '-ar', '44100',
      '-movflags', '+faststart',
      finalMp4,
    ],
    { maxBuffer: 25 * 1024 * 1024 }
  );
  await execFileAsync('ffmpeg', ['-y', '-ss', '5.0', '-i', finalMp4, '-frames:v', '1', '-q:v', '2', posterJpg]);
  console.log('SIMULCAST_V2_SUCCESS ->', finalMp4);
}

async function main() {
  const tl = JSON.parse(fs.readFileSync(path.join(workRoot, 'timeline.json'), 'utf8'));
  for (const sc of tl.scenes) await renderOne(sc);
  await stitchAll(tl);
}

main().catch((err) => {
  console.error('SIMULCAST_V2_FAILED:', err.stderr || err.message || err);
  process.exit(1);
});
