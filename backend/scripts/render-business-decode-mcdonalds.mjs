#!/usr/bin/env node
/**
 * Business Decode — 2-Minute Animated Business Documentary Renderer
 * Topic: How McDonald's Actually Makes Money — The Real Estate Business Behind the Golden Arches
 * Skill: business-documentary-animation (Ink #182332 | Paper #F5F1E8 | Teal #167D86 | Amber #F3B544 | Coral #E86B56)
 * Specs: 1920x1080 @ 30fps, EXACT 120.00s (3600 frames), direct index.html + GSAP 3.15 + FFmpeg xfade + -14 LUFS audio
 * Output: backend/uploads/shorts/business-decode-mcdonalds-1080p-120s.mp4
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
const workRoot = path.resolve(backendRoot, 'uploads/shorts/business-decode-mcdonalds');
const fontsDir = path.resolve(backendRoot, 'uploads/shorts/kashtrix-promo-v2/fonts');
const scenesOutDir = path.join(workRoot, 'scenes');
const tmpDir = path.join(workRoot, '_hf_tmp');
const finalMp4 = path.resolve(backendRoot, 'uploads/shorts/business-decode-mcdonalds-1080p-120s.mp4');
const posterJpg = path.resolve(backendRoot, 'uploads/shorts/business-decode-mcdonalds-1080p-120s.jpg');
const hyperframesBin = path.resolve(backendRoot, 'node_modules/hyperframes/bin/hyperframes.mjs');
const gsapSrc = path.resolve(backendRoot, 'node_modules/hyperframes/dist/vendor/npm/gsap@3.15.0/dist/gsap.min.js');

fs.mkdirSync(scenesOutDir, { recursive: true });
fs.mkdirSync(tmpDir, { recursive: true });

const W = 1920;
const H = 1080;

const C = {
  ink: '#182332',
  inkSoft: '#334155',
  paper: '#F5F1E8',
  paperWarm: '#EBE4D4',
  teal: '#167D86',
  tealSoft: '#D5EBEE',
  amber: '#F3B544',
  coral: '#E86B56',
  green: '#1B9C73',
  card: '#FFFFFF',
  muted: '#64748B',
  border: '#D5CBB7',
};

// Reusable handcrafted SVG character generator
function svgChar(role, id, label = '', x = 0, y = 0, scale = 1, pointing = false) {
  const map = {
    entrepreneur: { suit: '#182332', skin: '#F0C29A', accent: '#E86B56', hair: '#2D3748' },
    owner: { suit: '#167D86', skin: '#E7B48B', accent: '#F3B544', hair: '#182332' },
    investor: { suit: '#2C4257', skin: '#F2CAA6', accent: '#1B9C73', hair: '#4A5568' },
    employee: { suit: '#E86B56', skin: '#EAB68E', accent: '#F3B544', hair: '#2D201A' },
    customer: { suit: '#3B6E8C', skin: '#E5AE84', accent: '#FFFFFF', hair: '#1A202C' },
    analyst: { suit: '#4A5568', skin: '#F0C6A0', accent: '#167D86', hair: '#182332' },
  };
  const p = map[role] || map.entrepreneur;
  const armRot = pointing ? -48 : 8;
  return `
  <g id="${id}" class="char-idle" transform="translate(${x}, ${y}) scale(${scale})">
    <ellipse cx="0" cy="126" rx="40" ry="10" fill="rgba(24,35,50,0.16)"/>
    <rect x="-24" y="56" width="18" height="64" rx="9" fill="${C.ink}"/>
    <rect x="6" y="56" width="18" height="64" rx="9" fill="${C.ink}"/>
    <g class="arm-left" transform="translate(-28, 6) rotate(12)">
      <rect x="-8" y="-4" width="16" height="58" rx="8" fill="${p.suit}" stroke="${C.ink}" stroke-width="3.5"/>
      <circle cx="0" cy="56" r="9" fill="${p.skin}" stroke="${C.ink}" stroke-width="3"/>
    </g>
    <rect x="-32" y="-14" width="64" height="78" rx="20" fill="${p.suit}" stroke="${C.ink}" stroke-width="4"/>
    <polygon points="-10,-14 10,-14 0,18" fill="${p.accent}"/>
    <g class="arm-right" transform="translate(28, 6) rotate(${armRot})">
      <rect x="-8" y="-4" width="16" height="58" rx="8" fill="${p.suit}" stroke="${C.ink}" stroke-width="3.5"/>
      <circle cx="0" cy="56" r="9" fill="${p.skin}" stroke="${C.ink}" stroke-width="3"/>
    </g>
    <circle cx="0" cy="-46" r="32" fill="${p.skin}" stroke="${C.ink}" stroke-width="4"/>
    <path d="M-30 -50 C-30 -84, 30 -84, 30 -50 C18 -60, -18 -60, -30 -50 Z" fill="${p.hair}"/>
    <ellipse class="char-eye" cx="-10" cy="-46" rx="3.8" ry="4.5" fill="${C.ink}"/>
    <ellipse class="char-eye" cx="10" cy="-46" rx="3.8" ry="4.5" fill="${C.ink}"/>
    <path class="char-mouth" d="M-9 -28 Q0 -21 9 -28" fill="none" stroke="${C.ink}" stroke-width="3.5" stroke-linecap="round"/>
    ${label ? `<rect x="-66" y="138" width="132" height="30" rx="15" fill="${C.ink}"/><text x="0" y="159" text-anchor="middle" font-family="Poppins, sans-serif" font-size="14" font-weight="700" fill="#FFFFFF">${label}</text>` : ''}
  </g>`;
}

// Reusable handcrafted fast-food restaurant storefront SVG
function svgRestaurant(id, x = 0, y = 0, scale = 1, badge = '') {
  return `
  <g id="${id}" transform="translate(${x}, ${y}) scale(${scale})">
    <ellipse cx="190" cy="248" rx="195" ry="16" fill="rgba(24,35,50,0.14)"/>
    <path d="M126 78 C126 10, 184 10, 190 78 C196 10, 254 10, 254 78" fill="none" stroke="${C.amber}" stroke-width="20" stroke-linecap="round"/>
    <rect x="24" y="102" width="332" height="142" rx="12" fill="#FFFFFF" stroke="${C.ink}" stroke-width="5"/>
    <rect x="12" y="76" width="356" height="34" rx="10" fill="${C.coral}" stroke="${C.ink}" stroke-width="5"/>
    <rect x="52" y="132" width="102" height="78" rx="8" fill="${C.tealSoft}" stroke="${C.ink}" stroke-width="4"/>
    <line x1="68" y1="146" x2="108" y2="196" stroke="#FFFFFF" stroke-width="6" stroke-linecap="round" opacity="0.65"/>
    <rect x="226" y="132" width="102" height="78" rx="8" fill="${C.tealSoft}" stroke="${C.ink}" stroke-width="4"/>
    <line x1="242" y1="146" x2="282" y2="196" stroke="#FFFFFF" stroke-width="6" stroke-linecap="round" opacity="0.65"/>
    <rect x="166" y="152" width="48" height="92" rx="6" fill="${C.amber}" stroke="${C.ink}" stroke-width="4"/>
    <circle cx="204" cy="200" r="4" fill="${C.ink}"/>
    ${badge ? `<rect x="70" y="256" width="240" height="38" rx="19" fill="${C.ink}"/><text x="190" y="281" text-anchor="middle" font-family="JetBrains Mono, monospace" font-size="16" font-weight="700" fill="${C.amber}">${badge}</text>` : ''}
  </g>`;
}

// Reusable burger icon SVG
function svgBurger(id, x = 0, y = 0, scale = 1) {
  return `
  <g id="${id}" transform="translate(${x}, ${y}) scale(${scale})">
    <path d="M-52 0 C-52 -46, 52 -46, 52 0 Z" fill="${C.amber}" stroke="${C.ink}" stroke-width="4"/>
    <circle cx="-18" cy="-22" r="3" fill="#FFF7E0"/><circle cx="8" cy="-28" r="3" fill="#FFF7E0"/><circle cx="24" cy="-14" r="3" fill="#FFF7E0"/>
    <rect x="-56" y="0" width="112" height="12" rx="6" fill="#2FA36B" stroke="${C.ink}" stroke-width="3.5"/>
    <rect x="-58" y="12" width="116" height="16" rx="7" fill="#6F3E28" stroke="${C.ink}" stroke-width="3.5"/>
    <path d="M-52 28 L52 28 C52 44, -52 44, -52 28 Z" fill="${C.amber}" stroke="${C.ink}" stroke-width="4"/>
  </g>`;
}

// Reusable coin SVG
function svgCoin(cls, x = 0, y = 0, r = 20) {
  return `<g class="${cls}" transform="translate(${x},${y})"><circle r="${r}" fill="${C.amber}" stroke="${C.ink}" stroke-width="3.5"/><text y="${r * 0.35}" text-anchor="middle" font-family="Poppins, sans-serif" font-size="${r * 1.1}" font-weight="900" fill="${C.ink}">$</text></g>`;
}

// Reusable property deed / commercial land SVG
function svgLandLot(id, x = 0, y = 0, scale = 1) {
  return `
  <g id="${id}" transform="translate(${x}, ${y}) scale(${scale})">
    <polygon points="240,30 460,130 240,230 20,130" fill="#B7DFC6" stroke="${C.ink}" stroke-width="5"/>
    <polygon points="240,56 416,130 240,204 64,130" fill="${C.tealSoft}" stroke="${C.teal}" stroke-width="4" stroke-dasharray="10 8"/>
    <line x1="20" y1="130" x2="20" y2="152" stroke="${C.ink}" stroke-width="5"/>
    <polygon points="20,130 240,230 240,252 20,152" fill="#89B89C" stroke="${C.ink}" stroke-width="4"/>
    <polygon points="240,230 460,130 460,152 240,252" fill="#6F9F82" stroke="${C.ink}" stroke-width="4"/>
  </g>`;
}

// Reusable simplified stylized world map SVG (illustrative)
function svgWorldMap() {
  return `
  <svg viewBox="0 0 1000 440" width="100%" height="100%">
    <rect width="1000" height="440" rx="22" fill="#DCECEF" stroke="${C.ink}" stroke-width="4"/>
    <g fill="#FFFFFF" stroke="${C.teal}" stroke-width="2.5" stroke-linejoin="round">
      <!-- North America -->
      <path d="M90,95 L235,70 L285,120 L255,195 L195,215 L155,190 L110,160 Z"/>
      <!-- South America -->
      <path d="M235,230 L295,250 L315,315 L275,390 L240,360 L225,280 Z"/>
      <!-- Europe -->
      <path d="M445,85 L545,78 L560,135 L500,155 L455,140 Z"/>
      <!-- Africa -->
      <path d="M455,175 L560,170 L605,245 L560,355 L505,345 L465,255 Z"/>
      <!-- Asia -->
      <path d="M565,75 L825,85 L865,175 L790,235 L685,230 L585,175 Z"/>
      <!-- Australia -->
      <path d="M770,295 L875,290 L895,355 L815,375 L765,340 Z"/>
    </g>
    <!-- Expansion pins -->
    ${[
      [180, 140, 'USA'],
      [270, 300, 'BRAZIL'],
      [495, 115, 'EUROPE'],
      [530, 245, 'AFRICA'],
      [675, 155, 'INDIA'],
      [785, 140, 'JAPAN'],
      [830, 330, 'AUSTRALIA'],
    ]
      .map(
        ([px, py, lbl], i) => `
      <g class="map-pin" id="pin-${i}" transform="translate(${px},${py})">
        <circle class="pin-ring" r="22" fill="${C.amber}" opacity="0.35"/>
        <circle r="10" fill="${C.coral}" stroke="${C.ink}" stroke-width="3"/>
        <rect x="-42" y="-36" width="84" height="22" rx="11" fill="${C.ink}"/>
        <text y="-21" text-anchor="middle" font-family="JetBrains Mono, monospace" font-size="10.5" font-weight="700" fill="#FFFFFF">${lbl}</text>
      </g>`
      )
      .join('')}
  </svg>`;
}

const BASE_CSS = `
* { box-sizing: border-box; margin: 0; padding: 0; }
html, body { width: ${W}px; height: ${H}px; overflow: hidden; -webkit-font-smoothing: antialiased; font-family: 'Poppins', 'Inter', sans-serif; color: ${C.ink}; }
#root { position: relative; width: ${W}px; height: ${H}px; overflow: hidden; background: ${C.paper}; }
.f-poppins { font-family: 'Poppins', sans-serif; }
.f-playfair { font-family: 'Playfair Display', serif; }
.f-space { font-family: 'Space Grotesk', sans-serif; }
.f-mono { font-family: 'JetBrains Mono', monospace; }

.paper-bg {
  position: absolute; inset: 0;
  background:
    radial-gradient(circle at 86% 14%, rgba(243,181,68,0.16), transparent 38%),
    radial-gradient(circle at 12% 88%, rgba(22,125,134,0.12), transparent 40%),
    linear-gradient(rgba(24,35,50,0.032) 1px, transparent 1px),
    linear-gradient(90deg, rgba(24,35,50,0.032) 1px, transparent 1px),
    ${C.paper};
  background-size: 100% 100%, 100% 100%, 64px 64px, 64px 64px, 100% 100%;
}
.ink-bg {
  position: absolute; inset: 0;
  background:
    radial-gradient(circle at 82% 20%, rgba(243,181,68,0.18), transparent 42%),
    radial-gradient(circle at 16% 84%, rgba(22,125,134,0.28), transparent 44%),
    ${C.ink};
}
.top-hdr {
  position: absolute; top: 44px; left: 96px; right: 96px;
  display: flex; align-items: center; justify-content: space-between; z-index: 30;
}
.ch-badge {
  display: inline-flex; align-items: center; gap: 10px;
  background: ${C.amber}; color: ${C.ink}; padding: 8px 18px; border-radius: 999px;
  border: 3px solid ${C.ink}; font-family: 'JetBrains Mono', monospace;
  font-size: 14px; font-weight: 800; letter-spacing: 0.08em;
}
.ch-title { font-size: 32px; font-weight: 800; letter-spacing: -0.02em; }
.brand-wm { font-family: 'JetBrains Mono', monospace; font-size: 15px; font-weight: 800; letter-spacing: 0.14em; opacity: 0.72; }
.prog-rail { position: absolute; top: 0; left: 0; right: 0; height: 6px; background: rgba(24,35,50,0.12); z-index: 60; }
.prog-bar { height: 100%; width: 0%; background: linear-gradient(90deg, ${C.teal}, ${C.amber}, ${C.coral}); }

.sub-host {
  position: absolute; bottom: 38px; left: 96px; right: 96px;
  display: flex; justify-content: center; z-index: 50;
}
.sub-box {
  background: rgba(24,35,50,0.94); color: #FFFFFF;
  border: 3px solid ${C.amber}; border-radius: 16px;
  padding: 14px 34px; max-width: 1460px;
  font-size: 27px; font-weight: 600; text-align: center; line-height: 1.28;
  box-shadow: 0 18px 40px rgba(24,35,50,0.28);
}
.sub-box strong { color: ${C.amber}; font-weight: 800; }
`;

function highlightSub(text, key) {
  if (!key) return text;
  return text.replace(key, `<strong>${key}</strong>`);
}

function getSceneSpec(sc) {
  const dur = Number(sc.duration);
  const f = (r) => Number((dur * r).toFixed(2));
  const commonCharIdle = `
    tl.to('.char-idle', { y: '-=6', duration: 1.6, yoyo: true, repeat: ${Math.max(1, Math.floor(dur / 1.8))}, ease: 'sine.inOut' }, 0.2);
    tl.to('.char-eye', { scaleY: 0.15, transformOrigin: 'center center', duration: 0.10, yoyo: true, repeat: 1, repeatDelay: 2.8 }, 1.4);`;

  switch (sc.id) {
    // S01 (00-08s): OPENING HOOK — BURGERS VS REAL ESTATE
    case 'scene_01':
      return {
        bg: C.ink,
        subHtml: highlightSub(sc.subtitle, 'real estate empire'),
        html: `
          <div class="ink-bg"></div>
          <div class="top-hdr" style="color:#FFFFFF;">
            <div style="display:flex;align-items:center;gap:16px;">
              <span class="ch-badge">BUSINESS DECODE</span>
              <span class="ch-title" style="color:#FFFFFF;opacity:0.9;">Episode 01</span>
            </div>
            <span class="brand-wm" style="color:${C.amber};">DOCUMENTARY · 2024 10-K</span>
          </div>

          <div id="s1-stage" style="position:relative;z-index:12;width:100%;height:100%;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:30px;padding-bottom:60px;">
            <div style="display:flex;align-items:center;gap:58px;">
              <svg width="260" height="220" viewBox="-120 -110 240 220" id="s1-burger">${svgBurger('bg1', 0, 10, 1.85)}</svg>
              <div id="s1-vs" class="f-playfair" style="font-size:66px;font-style:italic;font-weight:700;color:${C.amber};">≠</div>
              <svg width="340" height="240" viewBox="0 0 480 280" id="s1-land">${svgLandLot('ld1', 0, 10, 0.95)}</svg>
            </div>
            <div style="text-align:center;max-width:1460px;">
              <div id="s1-h1" style="font-size:74px;font-weight:900;color:#FFFFFF;line-height:1.08;letter-spacing:-0.03em;">
                How McDonald’s <span style="color:${C.amber};">Actually</span> Makes Money
              </div>
              <div id="s1-h2" class="f-playfair" style="font-size:44px;font-style:italic;font-weight:700;color:${C.coral};margin-top:12px;">
                The Real Estate Empire Behind the Golden Arches
              </div>
            </div>
          </div>`,
        script: `
          tl.from('#s1-burger', { x: -120, scale: 0.7, opacity: 0, duration: 0.65, ease: 'back.out(1.6)' }, 0.15);
          tl.from('#s1-vs', { scale: 0, rotation: -30, opacity: 0, duration: 0.45, ease: 'back.out(2)' }, 0.85);
          tl.from('#s1-land', { x: 120, scale: 0.7, opacity: 0, duration: 0.65, ease: 'back.out(1.6)' }, 1.1);
          tl.from('#s1-h1', { y: 45, opacity: 0, duration: 0.6, ease: 'power3.out' }, 0.45);
          tl.from('#s1-h2', { y: 32, opacity: 0, duration: 0.55, ease: 'power3.out' }, 1.8);
          tl.to('#s1-stage', { scale: 1.04, duration: ${dur}, ease: 'none' }, 0);`,
      };

    // S02 (08-18s): ORIGIN STORY (1940–1955 TIMELINE)
    case 'scene_02':
      return {
        bg: C.paper,
        subHtml: highlightSub(sc.subtitle, 'Ray Kroc saw nationwide scale'),
        html: `
          <div class="paper-bg"></div>
          <div class="top-hdr">
            <div style="display:flex;align-items:center;gap:16px;"><span class="ch-badge">01 · ORIGINS</span><span class="ch-title">From Burger Stand to Blueprint</span></div>
            <span class="brand-wm">BUSINESS DECODE</span>
          </div>

          <div style="position:relative;z-index:12;width:100%;height:100%;display:flex;flex-direction:column;justify-content:center;padding:120px 104px 120px;gap:56px;">
            <svg viewBox="0 0 1712 310" width="100%" height="310">
              <line x1="120" y1="268" x2="1592" y2="268" stroke="${C.ink}" stroke-width="6" stroke-linecap="round"/>
              ${svgRestaurant('s2-store', 210, 12, 0.96, 'SAN BERNARDINO · 1940')}
              ${svgChar('owner', 's2-bro1', 'MCDONALD BRO.', 740, 108, 0.92, true)}
              ${svgChar('entrepreneur', 's2-kroc', 'RAY KROC · 1954', 1110, 108, 0.96, true)}
              ${svgBurger('s2-bg', 1420, 130, 1.35)}
            </svg>

            <div style="position:relative;display:flex;justify-content:space-between;align-items:flex-start;padding:0 80px;">
              <div id="tline" style="position:absolute;left:150px;right:150px;top:36px;height:8px;background:${C.ink};border-radius:99px;transform-origin:left center;"></div>
              ${[
                ['1940', 'First Drive-In', 'Richard & Maurice McDonald open in California', C.teal],
                ['1948', 'Speedee System', 'Assembly-line kitchen cuts wait to 30 sec', C.amber],
                ['1954', 'Ray Kroc Arrives', 'Sees franchise potential across America', C.coral],
                ['1955', 'Des Plaines Store', 'First modern McDonald’s Corp. franchise opens', C.ink],
              ]
                .map(
                  ([yr, t, d, col], i) => `
                <div class="s2-ev" style="position:relative;z-index:2;width:300px;text-align:center;">
                  <div style="width:76px;height:76px;border-radius:50%;background:${col};color:${col === C.amber ? C.ink : '#FFFFFF'};border:5px solid ${C.ink};display:flex;align-items:center;justify-content:center;font-weight:900;font-size:20px;margin:0 auto 14px;">${yr}</div>
                  <div style="font-size:24px;font-weight:800;color:${C.ink};">${t}</div>
                  <div style="font-size:16px;font-weight:500;color:${C.inkSoft};margin-top:6px;line-height:1.35;">${d}</div>
                </div>`
                )
                .join('')}
            </div>
          </div>`,
        script: `
          tl.from('#s2-store', { x: -80, opacity: 0, duration: 0.65, ease: 'power3.out' }, 0.15);
          tl.from('#s2-bro1', { y: 40, opacity: 0, duration: 0.55, ease: 'back.out(1.4)' }, 0.65);
          tl.from('#s2-kroc', { x: 90, opacity: 0, duration: 0.65, ease: 'back.out(1.4)' }, 2.6);
          tl.from('#s2-bg', { scale: 0, rotation: -18, opacity: 0, duration: 0.5, ease: 'back.out(1.8)' }, 1.5);
          tl.from('#tline', { scaleX: 0, duration: 3.2, ease: 'power2.out' }, 0.4);
          tl.from('.s2-ev', { y: 36, opacity: 0, duration: 0.52, stagger: 0.9, ease: 'back.out(1.4)' }, 0.55);
          ${commonCharIdle}`,
      };

    // S03 (18-30s): FRANCHISE MODEL (95% FRANCHISED!)
    case 'scene_03':
      return {
        bg: C.paper,
        subHtml: highlightSub(sc.subtitle, '95% of McDonald\'s 43,477 global restaurants'),
        html: `
          <div class="paper-bg"></div>
          <div class="top-hdr">
            <div style="display:flex;align-items:center;gap:16px;"><span class="ch-badge">02 · FRANCHISE</span><span class="ch-title">How the Franchise Model Works</span></div>
            <span class="brand-wm">SOURCE: 2024 10-K</span>
          </div>

          <div style="position:relative;z-index:12;width:100%;height:100%;display:grid;grid-template-columns:1.1fr 0.9fr;gap:56px;align-items:center;padding:120px 104px 120px;">
            <div style="display:flex;flex-direction:column;gap:28px;">
              <div style="background:#FFFFFF;border:4px solid ${C.ink};border-radius:24px;padding:34px;box-shadow:0 20px 44px rgba(24,35,50,0.08);">
                <div class="f-mono" style="font-size:15px;font-weight:800;color:${C.teal};letter-spacing:0.12em;">GLOBAL FOOTPRINT (DEC 31, 2024)</div>
                <div id="s3-total" class="f-space" style="font-size:88px;font-weight:800;color:${C.ink};line-height:1.05;margin-top:8px;">10,000</div>
                <div style="font-size:22px;font-weight:600;color:${C.muted};">Total Worldwide Restaurants</div>

                <div style="margin-top:26px;display:flex;height:54px;border-radius:14px;overflow:hidden;border:4px solid ${C.ink};">
                  <div id="s3-bar-f" style="width:95%;background:${C.teal};display:flex;align-items:center;justify-content:center;color:#FFFFFF;font-weight:800;font-size:20px;">95% FRANCHISED (41,309)</div>
                  <div style="width:5%;background:${C.coral};"></div>
                </div>
                <div style="display:flex;justify-content:space-between;margin-top:12px;font-size:17px;font-weight:700;">
                  <span style="color:${C.teal};">● Independent Owners fund & run daily ops</span>
                  <span style="color:${C.coral};">● 5% Corporate (2,168)</span>
                </div>
              </div>
              <div style="display:grid;grid-template-columns:1fr 1fr;gap:20px;">
                <div class="s3-card" style="background:${C.ink};color:#FFFFFF;border-radius:20px;padding:24px;">
                  <div class="f-mono" style="font-size:13px;color:${C.amber};">UPFRONT FEE</div>
                  <div style="font-size:28px;font-weight:800;margin-top:6px;">Brand License</div>
                </div>
                <div class="s3-card" style="background:${C.amber};color:${C.ink};border:4px solid ${C.ink};border-radius:20px;padding:24px;">
                  <div class="f-mono" style="font-size:13px;font-weight:800;">ONGOING</div>
                  <div style="font-size:28px;font-weight:900;margin-top:6px;">Sales Royalties</div>
                </div>
              </div>
            </div>

            <svg viewBox="0 0 640 520" width="100%" height="520">
              ${svgRestaurant('s3-r', 130, 20, 0.98, 'LICENSED SYSTEM')}
              ${svgChar('owner', 's3-own', 'FRANCHISEE', 160, 355, 0.92, true)}
              ${svgChar('investor', 's3-inv', 'MCDONALD’S HQ', 480, 355, 0.92, false)}
              <path id="s3-arr" d="M235 370 Q320 315 405 370" fill="none" stroke="${C.coral}" stroke-width="6" stroke-dasharray="12 8" marker-end="url(#ah)"/>
              <defs><marker id="ah" markerWidth="10" markerHeight="10" refX="8" refY="5" orient="auto"><polygon points="0,0 10,5 0,10" fill="${C.coral}"/></marker></defs>
              ${svgCoin('s3-coin', 320, 330, 22)}
            </svg>
          </div>`,
        script: `
          const cnt = { v: 10000 };
          tl.to(cnt, { v: 43477, duration: 2.8, ease: 'power2.out', onUpdate: () => { const el = document.getElementById('s3-total'); if (el) el.textContent = Math.round(cnt.v).toLocaleString('en-US'); } }, 0.4);
          tl.from('#s3-bar-f', { scaleX: 0, transformOrigin: 'left center', duration: 1.8, ease: 'power3.out' }, 0.8);
          tl.from('.s3-card', { y: 30, opacity: 0, duration: 0.5, stagger: 0.25, ease: 'back.out(1.4)' }, 1.6);
          tl.from('#s3-r', { scale: 0.85, opacity: 0, duration: 0.6, ease: 'back.out(1.4)' }, 0.2);
          tl.from('#s3-own, #s3-inv', { y: 40, opacity: 0, duration: 0.55, stagger: 0.25, ease: 'back.out(1.4)' }, 0.5);
          tl.fromTo('.s3-coin', { x: 235, y: 365 }, { x: 405, y: 365, duration: 1.4, repeat: 4, ease: 'power1.inOut' }, 1.2);
          ${commonCharIdle}`,
      };

    // S04 (30-45s): THE REAL ESTATE BREAKTHROUGH (HARRY SONNEBORN · 1956)
    case 'scene_04':
      return {
        bg: C.ink,
        subHtml: highlightSub(sc.subtitle, 'Harry Sonneborn bought prime land'),
        html: `
          <div class="ink-bg"></div>
          <div class="top-hdr">
            <div style="display:flex;align-items:center;gap:16px;"><span class="ch-badge">03 · BREAKTHROUGH</span><span class="ch-title" style="color:#FFFFFF;">The Real Estate Engine (1956)</span></div>
            <span class="brand-wm" style="color:${C.amber};">FRANCHISE REALTY CORP.</span>
          </div>

          <div style="position:relative;z-index:12;width:100%;height:100%;display:grid;grid-template-columns:1fr 1fr;gap:52px;align-items:center;padding:120px 104px 120px;">
            <svg viewBox="0 0 760 540" width="100%" height="540">
              ${svgLandLot('s4-lot', 140, 275, 1.05)}
              ${svgRestaurant('s4-rest', 200, 70, 0.92, 'SUBLEASED TO TENANT')}
              ${svgChar('analyst', 's4-harry', 'HARRY SONNEBORN', 110, 390, 0.9, true)}
            </svg>

            <div style="display:flex;flex-direction:column;gap:28px;">
              <div id="s4-quote" style="background:rgba(255,255,255,0.08);border-left:8px solid ${C.amber};border-radius:18px;padding:34px 36px;">
                <div class="f-playfair" style="font-size:36px;font-style:italic;font-weight:700;color:#FFFFFF;line-height:1.3;">
                  “We are not technically in the food business. We are in the <span style="color:${C.amber};">real estate business.</span>”
                </div>
                <div class="f-mono" style="font-size:15px;color:${C.amber};margin-top:16px;font-weight:700;">— HARRY SONNEBORN, FIRST CFO (1956)</div>
              </div>

              <div style="display:flex;flex-direction:column;gap:16px;">
                <div class="s4-step" style="background:rgba(22,125,134,0.28);border:2px solid ${C.teal};border-radius:16px;padding:20px 26px;color:#FFFFFF;font-size:22px;font-weight:700;">1. Buy or master-lease prime corner land</div>
                <div class="s4-step" style="background:rgba(243,181,68,0.20);border:2px solid ${C.amber};border-radius:16px;padding:20px 26px;color:#FFFFFF;font-size:22px;font-weight:700;">2. Sublease restaurant back to franchisee</div>
                <div class="s4-step" style="background:rgba(232,107,86,0.22);border:2px solid ${C.coral};border-radius:16px;padding:20px 26px;color:#FFFFFF;font-size:22px;font-weight:700;">3. Collect base rent or % of sales — forever</div>
              </div>
            </div>
          </div>`,
        script: `
          tl.from('#s4-lot', { y: 80, opacity: 0, duration: 0.75, ease: 'power3.out' }, 0.2);
          tl.from('#s4-rest', { y: -110, opacity: 0, duration: 0.75, ease: 'back.out(1.4)' }, 1.0);
          tl.from('#s4-harry', { x: -70, opacity: 0, duration: 0.6, ease: 'back.out(1.4)' }, 0.5);
          tl.from('#s4-quote', { x: 60, opacity: 0, duration: 0.65, ease: 'power3.out' }, 0.45);
          tl.from('.s4-step', { x: 50, opacity: 0, duration: 0.48, stagger: 1.4, ease: 'back.out(1.4)' }, 2.6);
          ${commonCharIdle}`,
      };

    // S05 (45-60s): HOW MONEY FLOWS (ANIMATED DIAGRAM + $15.7B / $10B RENT!)
    case 'scene_05':
      return {
        bg: C.paper,
        subHtml: highlightSub(sc.subtitle, '$10.0B in rent and $5.6B in royalties'),
        html: `
          <div class="paper-bg"></div>
          <div class="top-hdr">
            <div style="display:flex;align-items:center;gap:16px;"><span class="ch-badge">04 · CASH FLOW</span><span class="ch-title">Follow the Money (2024 10-K)</span></div>
            <span class="brand-wm">FRANCHISED REVENUE: $15.72B</span>
          </div>

          <div style="position:relative;z-index:12;width:100%;height:100%;display:flex;flex-direction:column;justify-content:center;padding:120px 88px 120px;gap:42px;">
            <!-- 5-node animated flow diagram -->
            <div style="display:grid;grid-template-columns:1fr 56px 1fr 56px 1fr 56px 1fr 56px 1fr;align-items:center;">
              ${[
                ['CUSTOMER', 'Buys Burger & Fries', C.teal],
                ['RESTAURANT', 'Daily Store Sales', C.coral],
                ['FRANCHISEE', 'Pays Food, Labor & Ops', C.ink],
                ['MCDONALD’S', 'Collects Fees & Royalties', C.amber],
                ['LANDLORD', 'Collects Monthly Rent', C.green],
              ]
                .map(
                  ([lbl, sub, col], i) => `
                <div class="s5-node" style="background:#FFFFFF;border:4px solid ${C.ink};border-top:10px solid ${col};border-radius:20px;padding:24px 16px;text-align:center;box-shadow:0 16px 32px rgba(24,35,50,0.08);">
                  <div style="font-size:21px;font-weight:900;color:${C.ink};">${lbl}</div>
                  <div style="font-size:15px;font-weight:600;color:${C.muted};margin-top:6px;">${sub}</div>
                </div>
                ${i < 4 ? `<div class="s5-arr" style="text-align:center;font-size:38px;font-weight:900;color:${C.coral};">→</div>` : ''}`
                )
                .join('')}
            </div>

            <!-- Verified 2024 Franchised Revenue Breakdown Bars -->
            <div style="background:#FFFFFF;border:4px solid ${C.ink};border-radius:24px;padding:34px 48px;display:grid;grid-template-columns:0.85fr 1.15fr;gap:48px;align-items:center;">
              <div>
                <div class="f-mono" style="font-size:14px;font-weight:800;color:${C.teal};letter-spacing:0.12em;">2024 FRANCHISED REVENUE</div>
                <div id="s5-big" class="f-space" style="font-size:84px;font-weight:800;color:${C.ink};line-height:1.05;margin-top:8px;">$0.0B</div>
                <div style="font-size:19px;font-weight:600;color:${C.muted};margin-top:8px;">Source: McDonald’s Corp. 2024 Form 10-K</div>
              </div>
              <div style="display:flex;flex-direction:column;gap:22px;">
                <div>
                  <div style="display:flex;justify-content:space-between;font-size:20px;font-weight:800;margin-bottom:8px;"><span>Rent from Franchisees</span><span style="color:${C.green};">$10.02B (63.7%)</span></div>
                  <div style="height:32px;background:${C.paperWarm};border-radius:10px;border:3px solid ${C.ink};overflow:hidden;"><div id="s5-b1" style="width:63.7%;height:100%;background:${C.green};transform-origin:left center;"></div></div>
                </div>
                <div>
                  <div style="display:flex;justify-content:space-between;font-size:20px;font-weight:800;margin-bottom:8px;"><span>Royalties (Brand & System)</span><span style="color:${C.amber};">$5.61B (35.7%)</span></div>
                  <div style="height:32px;background:${C.paperWarm};border-radius:10px;border:3px solid ${C.ink};overflow:hidden;"><div id="s5-b2" style="width:35.7%;height:100%;background:${C.amber};transform-origin:left center;"></div></div>
                </div>
                <div>
                  <div style="display:flex;justify-content:space-between;font-size:18px;font-weight:700;margin-bottom:6px;"><span>Initial Fees & Other</span><span style="color:${C.teal};">$0.09B (0.6%)</span></div>
                  <div style="height:18px;background:${C.paperWarm};border-radius:8px;border:2px solid ${C.ink};overflow:hidden;"><div id="s5-b3" style="width:4%;height:100%;background:${C.teal};transform-origin:left center;"></div></div>
                </div>
              </div>
            </div>
          </div>`,
        script: `
          tl.from('.s5-node', { y: 34, opacity: 0, duration: 0.48, stagger: 0.45, ease: 'back.out(1.4)' }, 0.25);
          tl.from('.s5-arr', { scale: 0, opacity: 0, duration: 0.3, stagger: 0.45 }, 0.55);
          const v = { n: 0 };
          tl.to(v, { n: 15.72, duration: 2.6, ease: 'power2.out', onUpdate: () => { const el = document.getElementById('s5-big'); if (el) el.textContent = '$' + v.n.toFixed(2) + 'B'; } }, 2.2);
          tl.from('#s5-b1', { scaleX: 0, duration: 1.5, ease: 'power3.out' }, 2.8);
          tl.from('#s5-b2', { scaleX: 0, duration: 1.3, ease: 'power3.out' }, 3.3);
          tl.from('#s5-b3', { scaleX: 0, duration: 0.9, ease: 'power3.out' }, 3.8);`,
      };

    // S06 (60-75s): RESTAURANT OPERATIONS (LABS VS FRANCHISED RISK)
    case 'scene_06':
      return {
        bg: C.paper,
        subHtml: highlightSub(sc.subtitle, '2,168 company-operated labs'),
        html: `
          <div class="paper-bg"></div>
          <div class="top-hdr">
            <div style="display:flex;align-items:center;gap:16px;"><span class="ch-badge">05 · OPERATIONS</span><span class="ch-title">Why Corporate Keeps 5% of Stores</span></div>
            <span class="brand-wm">RISK ALLOCATION</span>
          </div>

          <div style="position:relative;z-index:12;width:100%;height:100%;display:grid;grid-template-columns:1fr 1fr;gap:48px;align-items:center;padding:120px 104px 120px;">
            <div class="s6-panel" style="background:#FFFFFF;border:4px solid ${C.ink};border-top:12px solid ${C.coral};border-radius:26px;padding:38px;display:flex;flex-direction:column;gap:22px;">
              <div style="display:flex;justify-content:space-between;align-items:center;">
                <div>
                  <div class="f-mono" style="font-size:14px;font-weight:800;color:${C.coral};">COMPANY-OPERATED (McOpCo)</div>
                  <div class="f-space" style="font-size:66px;font-weight:800;color:${C.ink};">2,168</div>
                </div>
                <span style="background:${C.coral};color:#FFFFFF;font-weight:800;font-size:20px;padding:10px 20px;border-radius:999px;">5% · LABS</span>
              </div>
              <svg viewBox="0 0 460 190" width="100%" height="190">
                ${svgChar('employee', 's6-emp', 'CREW', 110, 100, 0.72, false)}
                ${svgChar('customer', 's6-cus', 'CUSTOMER', 330, 100, 0.72, false)}
                ${svgBurger('s6-bg', 220, 72, 0.8)}
              </svg>
              <div style="font-size:19px;font-weight:600;color:${C.inkSoft};line-height:1.4;">Tests new menus, kitchen robotics, digital kiosks & drive-thru timing before global rollout.</div>
            </div>

            <div class="s6-panel" style="background:${C.ink};color:#FFFFFF;border:4px solid ${C.ink};border-top:12px solid ${C.teal};border-radius:26px;padding:38px;display:flex;flex-direction:column;gap:22px;">
              <div style="display:flex;justify-content:space-between;align-items:center;">
                <div>
                  <div class="f-mono" style="font-size:14px;font-weight:800;color:${C.amber};">FRANCHISED RESTAURANTS</div>
                  <div class="f-space" style="font-size:66px;font-weight:800;color:#FFFFFF;">41,309</div>
                </div>
                <span style="background:${C.teal};color:#FFFFFF;font-weight:800;font-size:20px;padding:10px 20px;border-radius:999px;">95% · SCALE</span>
              </div>
              <div style="display:flex;flex-direction:column;gap:14px;margin-top:8px;">
                <div style="background:rgba(255,255,255,0.08);border-radius:14px;padding:16px 20px;font-size:19px;font-weight:700;">● Food & commodity inflation absorbed locally</div>
                <div style="background:rgba(255,255,255,0.08);border-radius:14px;padding:16px 20px;font-size:19px;font-weight:700;">● Staffing, scheduling & utility bills managed locally</div>
                <div style="background:rgba(243,181,68,0.20);border:2px solid ${C.amber};border-radius:14px;padding:16px 20px;font-size:19px;font-weight:800;color:${C.amber};">● Corporate collects predictable rent + royalties</div>
              </div>
            </div>
          </div>`,
        script: `
          tl.from('.s6-panel', { y: 46, opacity: 0, duration: 0.6, stagger: 0.35, ease: 'back.out(1.4)' }, 0.25);
          tl.fromTo('#s6-bg', { x: 140 }, { x: 300, duration: 2.2, repeat: 3, yoyo: true, ease: 'sine.inOut' }, 0.8);
          ${commonCharIdle}`,
      };

    // S07 (75-90s): GLOBAL EXPANSION (WORLD MAP + PINS)
    case 'scene_07':
      return {
        bg: C.paper,
        subHtml: highlightSub(sc.subtitle, '100+ global markets'),
        html: `
          <div class="paper-bg"></div>
          <div class="top-hdr">
            <div style="display:flex;align-items:center;gap:16px;"><span class="ch-badge">06 · GLOBAL SCALE</span><span class="ch-title">Expansion Across 100+ Markets</span></div>
            <span class="brand-wm">ILLUSTRATIVE MAP</span>
          </div>

          <div style="position:relative;z-index:12;width:100%;height:100%;display:flex;flex-direction:column;justify-content:center;padding:120px 104px 124px;gap:28px;">
            <div style="height:560px;width:100%;">${svgWorldMap()}</div>
            <div style="display:grid;grid-template-columns:repeat(3,1fr);gap:24px;">
              <div class="s7-kpi" style="background:#FFFFFF;border:4px solid ${C.ink};border-radius:18px;padding:20px 26px;display:flex;justify-content:space-between;align-items:center;">
                <span style="font-size:20px;font-weight:700;color:${C.inkSoft};">Global Markets</span>
                <span class="f-space" style="font-size:38px;font-weight:800;color:${C.teal};">100+</span>
              </div>
              <div class="s7-kpi" style="background:#FFFFFF;border:4px solid ${C.ink};border-radius:18px;padding:20px 26px;display:flex;justify-content:space-between;align-items:center;">
                <span style="font-size:20px;font-weight:700;color:${C.inkSoft};">Dev. Licensed Stores</span>
                <span class="f-space" style="font-size:38px;font-weight:800;color:${C.amber};">19,417</span>
              </div>
              <div class="s7-kpi" style="background:#FFFFFF;border:4px solid ${C.ink};border-radius:18px;padding:20px 26px;display:flex;justify-content:space-between;align-items:center;">
                <span style="font-size:20px;font-weight:700;color:${C.inkSoft};">Prime Site Rule</span>
                <span class="f-space" style="font-size:28px;font-weight:800;color:${C.coral};">CORNER LOTS</span>
              </div>
            </div>
          </div>`,
        script: `
          tl.from('.map-pin', { scale: 0, opacity: 0, transformOrigin: 'center center', duration: 0.45, stagger: 0.55, ease: 'back.out(2)' }, 0.45);
          tl.to('.pin-ring', { scale: 1.6, opacity: 0, transformOrigin: 'center center', duration: 1.2, repeat: 8, ease: 'power1.out' }, 0.8);
          tl.from('.s7-kpi', { y: 30, opacity: 0, duration: 0.48, stagger: 0.3, ease: 'back.out(1.4)' }, 1.2);`,
      };

    // S08 (90-105s): COMPETITIVE ADVANTAGE ($25.92B 2024 REVENUE CHART)
    case 'scene_08':
      return {
        bg: C.paper,
        subHtml: highlightSub(sc.subtitle, 'Over 60% comes from high-margin franchised streams'),
        html: `
          <div class="paper-bg"></div>
          <div class="top-hdr">
            <div style="display:flex;align-items:center;gap:16px;"><span class="ch-badge">07 · ADVANTAGE</span><span class="ch-title">2024 Revenue Breakdown ($25.92B)</span></div>
            <span class="brand-wm">SOURCE: FORM 10-K</span>
          </div>

          <div style="position:relative;z-index:12;width:100%;height:100%;display:grid;grid-template-columns:1.15fr 0.85fr;gap:54px;align-items:center;padding:120px 104px 120px;">
            <div style="background:#FFFFFF;border:4px solid ${C.ink};border-radius:26px;padding:42px 48px;box-shadow:0 22px 46px rgba(24,35,50,0.08);">
              <div style="display:flex;align-items:flex-end;justify-content:space-around;height:420px;border-bottom:5px solid ${C.ink};padding-bottom:14px;">
                <div style="display:flex;flex-direction:column;align-items:center;gap:14px;">
                  <div class="f-space" style="font-size:32px;font-weight:800;color:${C.teal};">$15.72B</div>
                  <div id="s8-b1" style="width:160px;height:320px;background:${C.teal};border:4px solid ${C.ink};border-radius:16px 16px 4px 4px;transform-origin:bottom center;"></div>
                </div>
                <div style="display:flex;flex-direction:column;align-items:center;gap:14px;">
                  <div class="f-space" style="font-size:32px;font-weight:800;color:${C.coral};">$9.78B</div>
                  <div id="s8-b2" style="width:160px;height:200px;background:${C.coral};border:4px solid ${C.ink};border-radius:16px 16px 4px 4px;transform-origin:bottom center;"></div>
                </div>
                <div style="display:flex;flex-direction:column;align-items:center;gap:14px;">
                  <div class="f-space" style="font-size:32px;font-weight:800;color:${C.amber};">$0.42B</div>
                  <div id="s8-b3" style="width:160px;height:24px;background:${C.amber};border:4px solid ${C.ink};border-radius:8px 8px 4px 4px;transform-origin:bottom center;"></div>
                </div>
              </div>
              <div style="display:flex;justify-content:space-around;margin-top:16px;font-size:20px;font-weight:800;color:${C.ink};text-align:center;">
                <span style="width:180px;">Franchised<br/>(60.6%)</span>
                <span style="width:180px;">Company-Op<br/>(37.7%)</span>
                <span style="width:180px;">Other<br/>(1.6%)</span>
              </div>
            </div>

            <div style="display:flex;flex-direction:column;gap:24px;">
              <div style="background:${C.ink};color:#FFFFFF;border-radius:24px;padding:34px;">
                <div class="f-mono" style="font-size:14px;color:${C.amber};">BUILT-IN HEDGE</div>
                <div class="f-playfair" style="font-size:40px;font-style:italic;font-weight:700;margin-top:10px;line-height:1.2;">Inflation-linked cash flow</div>
                <div style="font-size:19px;color:#DCE6F2;margin-top:14px;line-height:1.45;">When menu prices rise, percentage-based rent climbs automatically — protecting margins without adding store labor costs.</div>
              </div>
              <svg viewBox="0 0 540 240" width="100%" height="240">
                ${svgChar('analyst', 's8-an', 'ANALYST', 130, 125, 0.78, true)}
                ${svgCoin('s8-c', 360, 110, 32)}
              </svg>
            </div>
          </div>`,
        script: `
          tl.from('#s8-b1', { scaleY: 0, duration: 1.4, ease: 'power3.out' }, 0.45);
          tl.from('#s8-b2', { scaleY: 0, duration: 1.2, ease: 'power3.out' }, 0.85);
          tl.from('#s8-b3', { scaleY: 0, duration: 0.7, ease: 'power3.out' }, 1.25);
          tl.from('#s8-an', { x: -50, opacity: 0, duration: 0.55, ease: 'back.out(1.4)' }, 0.9);
          tl.to('#s8-c', { y: -22, duration: 1.0, yoyo: true, repeat: 8, ease: 'sine.inOut' }, 1.2);
          ${commonCharIdle}`,
      };

    // S09 (105-115s): THE CORE BUSINESS LESSON
    case 'scene_09':
      return {
        bg: C.ink,
        subHtml: highlightSub(sc.subtitle, 'Owning the system and land compounds lasting wealth'),
        html: `
          <div class="ink-bg"></div>
          <div class="top-hdr">
            <div style="display:flex;align-items:center;gap:16px;"><span class="ch-badge">08 · TAKEAWAY</span><span class="ch-title" style="color:#FFFFFF;">The Core Business Lesson</span></div>
            <span class="brand-wm" style="color:${C.amber};">BUSINESS DECODE</span>
          </div>

          <div style="position:relative;z-index:12;width:100%;height:100%;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:42px;padding:100px 120px 110px;text-align:center;">
            <div id="s9-q1" class="f-poppins" style="font-size:66px;font-weight:900;color:#FFFFFF;line-height:1.14;max-width:1420px;">
              Products attract the <span style="color:${C.coral};">crowd.</span>
            </div>
            <div id="s9-q2" class="f-playfair" style="font-size:74px;font-style:italic;font-weight:700;color:${C.amber};line-height:1.12;max-width:1420px;">
              Owning the system &amp; land compounds wealth.
            </div>
            <div style="display:flex;gap:30px;margin-top:12px;">
              <div class="s9-pill" style="background:rgba(255,255,255,0.10);border:2px solid ${C.coral};color:#FFFFFF;padding:16px 32px;border-radius:999px;font-size:24px;font-weight:800;">Burgers drive traffic</div>
              <div class="s9-pill" style="background:${C.amber};color:${C.ink};padding:16px 32px;border-radius:999px;font-size:24px;font-weight:900;">Real estate compounds it</div>
            </div>
          </div>`,
        script: `
          tl.from('#s9-q1', { y: 45, opacity: 0, duration: 0.65, ease: 'power3.out' }, 0.2);
          tl.from('#s9-q2', { y: 50, opacity: 0, duration: 0.72, ease: 'power3.out' }, 1.6);
          tl.from('.s9-pill', { scale: 0.8, y: 24, opacity: 0, duration: 0.5, stagger: 0.45, ease: 'back.out(1.6)' }, 2.9);`,
      };

    // S10 (115-120s): CHANNEL OUTRO
    default:
      return {
        bg: C.paper,
        subHtml: highlightSub(sc.subtitle, 'Business Decode'),
        html: `
          <div class="paper-bg"></div>
          <div style="position:relative;z-index:12;width:100%;height:100%;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:28px;padding-bottom:60px;">
            <div id="s10-badge" style="background:${C.amber};border:5px solid ${C.ink};border-radius:24px;padding:18px 44px;font-size:58px;font-weight:900;letter-spacing:-0.02em;color:${C.ink};box-shadow:0 16px 0 ${C.ink};">
              BUSINESS DECODE
            </div>
            <div id="s10-sub" class="f-playfair" style="font-size:42px;font-style:italic;font-weight:700;color:${C.inkSoft};margin-top:12px;">
              Stories behind the world’s smartest business models.
            </div>
            <div id="s10-cta" style="background:${C.coral};color:#FFFFFF;border:4px solid ${C.ink};border-radius:999px;padding:16px 42px;font-size:26px;font-weight:800;margin-top:6px;">
              Subscribe for Episode 02 →
            </div>
          </div>`,
        script: `
          tl.from('#s10-badge', { scale: 0.7, y: 30, opacity: 0, duration: 0.55, ease: 'back.out(1.7)' }, 0.12);
          tl.from('#s10-sub', { y: 24, opacity: 0, duration: 0.5, ease: 'power3.out' }, 0.55);
          tl.from('#s10-cta', { scale: 0.85, opacity: 0, duration: 0.45, ease: 'back.out(1.6)' }, 0.95);`,
      };
  }
}

function buildHtml(sc) {
  const dur = Number(sc.duration);
  const spec = getSceneSpec(sc);
  const fontsCss = fs.existsSync(path.join(fontsDir, 'fonts.css')) ? fs.readFileSync(path.join(fontsDir, 'fonts.css'), 'utf8') : '';
  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8" />
<meta name="viewport" content="width=${W}, height=${H}, initial-scale=1.0" />
<style>${fontsCss}${BASE_CSS}</style>
<script src="assets/gsap.min.js"></script>
</head>
<body style="background:${spec.bg};">
<div id="root" data-composition-id="scene" data-start="0" data-duration="${dur}" data-width="${W}" data-height="${H}" style="background:${spec.bg};">
  <div class="prog-rail"><div class="prog-bar" id="prog"></div></div>
  ${spec.html}
  <div class="sub-host"><div class="sub-box">${spec.subHtml}</div></div>
</div>
<script>
const tl = gsap.timeline({ paused: true });
tl.fromTo('#prog', { width: '${((sc.startTime / 120) * 100).toFixed(2)}%' }, { width: '${((sc.endTime / 120) * 100).toFixed(2)}%', duration: ${dur}, ease: 'none' }, 0);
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
  fs.mkdirSync(path.join(scDir, 'assets'), { recursive: true });
  fs.copyFileSync(gsapSrc, path.join(scDir, 'assets', 'gsap.min.js'));
  copyDir(fontsDir, path.join(scDir, 'assets', 'fonts'));
  fs.writeFileSync(path.join(scDir, 'index.html'), buildHtml(sc), 'utf8');
  const outMp4 = path.join(scenesOutDir, `${sc.id}.mp4`);
  if (fs.existsSync(outMp4) && fs.statSync(outMp4).size > 200000 && process.env.FORCE_REBUILD !== '1') {
    console.log(`  CACHED ${sc.id}.mp4`);
    return;
  }
  console.log(`Rendering 1080p ${sc.id} (${sc.title}, ${sc.duration}s)...`);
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
  const trDur = 0.35;
  const trs = ['fade', 'smoothleft', 'wipeleft', 'fade', 'smoothleft', 'circleopen', 'fade', 'smoothleft', 'fade'];

  scenes.forEach((sc, i) => {
    inputs.push('-i', path.join(scenesOutDir, `${sc.id}.mp4`));
    const pad = i < scenes.length - 1 ? `,tpad=stop_mode=clone:stop_duration=${trDur.toFixed(3)}` : '';
    filters.push(`[${i}:v]fps=30,setsar=1,format=yuv420p,settb=1/30${pad}[v${i}]`);
  });
  inputs.push('-i', masterWav);

  let cur = '[v0]';
  let offset = Number(scenes[0].duration);
  for (let i = 1; i < scenes.length; i++) {
    const out = i === scenes.length - 1 ? '[vout]' : `[vx${i}]`;
    filters.push(`${cur}[v${i}]xfade=transition=${trs[(i - 1) % trs.length]}:duration=${trDur.toFixed(3)}:offset=${offset.toFixed(3)}${out}`);
    cur = out;
    offset += Number(scenes[i].duration);
  }

  console.log(`Stitching 10 scenes (EXACT 120.00s @ 1920x1080 30fps) -> ${finalMp4}...`);
  await execFileAsync(
    'ffmpeg',
    [
      '-y', ...inputs,
      '-filter_complex', filters.join(';'),
      '-map', '[vout]', '-map', `${scenes.length}:a`,
      '-t', '120',
      '-c:v', 'libx264', '-preset', 'fast', '-crf', '19', '-pix_fmt', 'yuv420p', '-r', '30',
      '-af', 'loudnorm=I=-14:TP=-1.5:LRA=9',
      '-c:a', 'aac', '-b:a', '192k', '-ar', '44100',
      '-movflags', '+faststart',
      finalMp4,
    ],
    { maxBuffer: 25 * 1024 * 1024 }
  );
  await execFileAsync('ffmpeg', ['-y', '-ss', '52.0', '-i', finalMp4, '-frames:v', '1', '-q:v', '2', posterJpg]);
  console.log('BUSINESS_DECODE_MCDONALDS_SUCCESS ->', finalMp4);
}

async function main() {
  const tl = JSON.parse(fs.readFileSync(path.join(workRoot, 'timeline.json'), 'utf8'));
  for (const sc of tl.scenes) await renderOne(sc);
  await stitchAll(tl);
}

main().catch((err) => {
  console.error('BUSINESS_DECODE_FAILED:', err.stderr || err.message || err);
  process.exit(1);
});
