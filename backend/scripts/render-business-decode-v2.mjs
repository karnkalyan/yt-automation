#!/usr/bin/env node
/**
 * Business Decode v2 — McDonald's Real Estate Documentary (1920x1080 @ 30fps)
 * COMPLETELY FRESH EDITORIAL DESIGN — ZERO Simulcast pills/cream-grid reuse!
 * Every scene lives in its OWN authentic story world:
 *   S01: Dusk Highway & Glowing Golden Arches Diner (Deep Slate Dusk #0E1A2B)
 *   S02: 1940s California Sky & Grounded Drive-In Lot (Vintage Sky #C9E2EE + Hills — ZERO cropped heads!)
 *   S03: Architectural Blueprint Drafting Table (#12354E + crisp white grid)
 *   S04: City Intersection & Glowing Corner Property Deed (Urban Asphalt #232A34)
 *   S05: Deep Financial Ledger Emerald (#0A2B26 + Gold Cash Flow)
 *   S06: Kitchen Operations Split (Warm Diner Cream vs. Corporate Slate)
 *   S07: Deep Ocean Cartographic World Atlas (#112A42)
 *   S08: Financial Times Editorial Salmon-Cream Report (#FFF1E5 + serif broadsheet rules!)
 *   S09: Dramatic Charcoal Stage (#14171C + Gold Headline)
 *   S10: Midnight Documentary Signature Slate (#0E1A2B)
 *
 * Output: backend/uploads/shorts/business-decode-mcdonalds-v2-1080p.mp4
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
const workRoot = path.resolve(backendRoot, 'uploads/shorts/business-decode-mcd-v2');
const scenesOutDir = path.join(workRoot, 'scenes');
const tmpDir = path.join(workRoot, '_hf_tmp');
const finalMp4 = path.resolve(backendRoot, 'uploads/shorts/business-decode-mcdonalds-v2-1080p.mp4');
const posterJpg = path.resolve(backendRoot, 'uploads/shorts/business-decode-mcdonalds-v2-1080p.jpg');
const hyperframesBin = path.resolve(backendRoot, 'node_modules/hyperframes/bin/hyperframes.mjs');
const gsapSrc = path.resolve(backendRoot, 'node_modules/hyperframes/dist/vendor/npm/gsap@3.15.0/dist/gsap.min.js');

fs.mkdirSync(scenesOutDir, { recursive: true });
fs.mkdirSync(tmpDir, { recursive: true });

const W = 1920;
const H = 1080;

// Clean grounded character helper: origin (x, y) is the BOTTOM OF THE FEET on the ground line!
// Height from feet (y=0) to top of hair is EXACTLY 198px * scale!
function charAtFeet(role, id, label = '', x = 0, y = 0, scale = 1, pointing = false) {
  const palette = {
    bro: { suit: '#1D6F72', shirt: '#F7E7CE', tie: '#D97706', skin: '#ECC09B', hair: '#3B2F2F' },
    kroc: { suit: '#1F2937', shirt: '#FFFFFF', tie: '#C0392B', skin: '#F1C6A1', hair: '#4B5563' },
    harry: { suit: '#2C3E50', shirt: '#EEF2F7', tie: '#D4A017', skin: '#E9BC96', hair: '#2D3748' },
    crew: { suit: '#C0392B', shirt: '#FFFFFF', tie: '#F5B041', skin: '#EAB890', hair: '#222222' },
    customer: { suit: '#3B6E8C', shirt: '#FFFFFF', tie: '#FFFFFF', skin: '#E4AC82', hair: '#1E293B' },
  };
  const p = palette[role] || palette.kroc;
  const rArm = pointing ? -52 : 10;
  return `
  <g id="${id}" transform="translate(${x}, ${y}) scale(${scale})">
    <ellipse cx="0" cy="2" rx="38" ry="8" fill="rgba(0,0,0,0.22)"/>
    <g class="char-body">
      <!-- Legs grounded cleanly at y=0 -->
      <rect x="-22" y="-64" width="16" height="62" rx="6" fill="#182230"/>
      <rect x="6" y="-64" width="16" height="62" rx="6" fill="#182230"/>
      <rect x="-25" y="-6" width="22" height="8" rx="4" fill="#0F172A"/>
      <rect x="4" y="-6" width="22" height="8" rx="4" fill="#0F172A"/>
      <!-- Left Arm -->
      <g transform="translate(-28, -118) rotate(12)">
        <rect x="-7" y="0" width="14" height="52" rx="7" fill="${p.suit}" stroke="#0F172A" stroke-width="2.5"/>
        <circle cx="0" cy="54" r="8" fill="${p.skin}" stroke="#0F172A" stroke-width="2"/>
      </g>
      <!-- Torso -->
      <rect x="-30" y="-128" width="60" height="72" rx="16" fill="${p.suit}" stroke="#0F172A" stroke-width="3"/>
      <polygon points="-9,-128 9,-128 0,-94" fill="${p.shirt}"/>
      <polygon points="-4,-118 4,-118 0,-90" fill="${p.tie}"/>
      <!-- Right Arm -->
      <g class="arm-r" transform="translate(28, -118) rotate(${rArm})">
        <rect x="-7" y="0" width="14" height="52" rx="7" fill="${p.suit}" stroke="#0F172A" stroke-width="2.5"/>
        <circle cx="0" cy="54" r="8" fill="${p.skin}" stroke="#0F172A" stroke-width="2"/>
      </g>
      <!-- Head (top of hair at y=-198) -->
      <circle cx="0" cy="-160" r="30" fill="${p.skin}" stroke="#0F172A" stroke-width="3"/>
      <path d="M-29 -166 C-29 -202, 29 -202, 29 -166 C18 -175, -18 -175, -29 -166 Z" fill="${p.hair}"/>
      <ellipse class="eye" cx="-10" cy="-160" rx="3.4" ry="4.2" fill="#0F172A"/>
      <ellipse class="eye" cx="10" cy="-160" rx="3.4" ry="4.2" fill="#0F172A"/>
      <path d="M-9 -144 Q0 -138 9 -144" fill="none" stroke="#0F172A" stroke-width="3" stroke-linecap="round"/>
    </g>
    ${label ? `<rect x="-76" y="16" width="152" height="28" rx="4" fill="#0F172A"/><text x="0" y="35" text-anchor="middle" font-family="Inter, Segoe UI, sans-serif" font-size="13" font-weight="700" letter-spacing="0.06em" fill="#F8FAFC">${label}</text>` : ''}
  </g>`;
}

// Grounded storefront SVG: origin (x, y) is the BASELINE of the building (y=0 sits on ground!)
function storeAtGround(id, x = 0, y = 0, scale = 1, neon = false) {
  const glow = neon ? 'filter="url(#archesGlow)"' : '';
  return `
  <g id="${id}" transform="translate(${x}, ${y}) scale(${scale})">
    <ellipse cx="0" cy="4" rx="190" ry="12" fill="rgba(0,0,0,0.22)"/>
    <!-- Golden Arches -->
    <path d="M-58 -152 C-58 -232, -5 -232, 0 -152 C5 -232, 58 -232, 58 -152" fill="none" stroke="#F6B93B" stroke-width="18" stroke-linecap="round" ${glow}/>
    <!-- Building body -->
    <rect x="-156" y="-128" width="312" height="128" rx="6" fill="#FFFDF7" stroke="#182230" stroke-width="4"/>
    <rect x="-172" y="-154" width="344" height="32" rx="5" fill="#C0392B" stroke="#182230" stroke-width="4"/>
    <rect x="-172" y="-134" width="344" height="8" fill="#F6B93B"/>
    <!-- Windows -->
    <rect x="-126" y="-98" width="90" height="66" rx="4" fill="${neon ? '#FFE9A8' : '#CFE6EF'}" stroke="#182230" stroke-width="3.5"/>
    <rect x="36" y="-98" width="90" height="66" rx="4" fill="${neon ? '#FFE9A8' : '#CFE6EF'}" stroke="#182230" stroke-width="3.5"/>
    <!-- Door -->
    <rect x="-22" y="-84" width="44" height="84" rx="3" fill="${neon ? '#F6B93B' : '#D98E2B'}" stroke="#182230" stroke-width="3.5"/>
    <circle cx="14" cy="-42" r="3.5" fill="#182230"/>
  </g>`;
}

const BASE_CSS = `
* { box-sizing: border-box; margin: 0; padding: 0; }
html, body { width: ${W}px; height: ${H}px; overflow: hidden; -webkit-font-smoothing: antialiased; font-family: 'Segoe UI', 'Inter', Arial, sans-serif; }
#root { position: relative; width: ${W}px; height: ${H}px; overflow: hidden; }
.serif { font-family: Georgia, 'Times New Roman', serif; }
.sans { font-family: 'Segoe UI', Arial, sans-serif; }
.mono { font-family: Consolas, 'Courier New', monospace; }

/* Documentary thin newsroom chapter strip — NOT rounded SaaS pill! */
.doc-kicker {
  position: absolute; top: 44px; left: 88px; right: 88px;
  display: flex; justify-content: space-between; align-items: center;
  padding-bottom: 14px; border-bottom: 2px solid currentColor; z-index: 30;
}
.doc-kicker-left { font-family: Consolas, monospace; font-size: 14px; font-weight: 700; letter-spacing: 0.16em; text-transform: uppercase; }
.doc-kicker-right { font-family: Georgia, serif; font-style: italic; font-size: 18px; opacity: 0.85; }

/* Clean broadcast documentary subtitle strip */
.doc-sub {
  position: absolute; bottom: 38px; left: 0; right: 0;
  display: flex; justify-content: center; z-index: 60;
}
.doc-sub-inner {
  background: rgba(12, 18, 28, 0.88);
  color: #F8FAFC;
  border-left: 5px solid #F6B93B;
  padding: 13px 28px;
  font-family: 'Segoe UI', Arial, sans-serif;
  font-size: 26px; font-weight: 600;
  max-width: 1520px; text-align: center; line-height: 1.28;
  letter-spacing: -0.01em;
}
.doc-sub-inner b { color: #F6B93B; font-weight: 700; }

.scrub { position: absolute; top: 0; left: 0; right: 0; height: 5px; background: rgba(255,255,255,0.12); z-index: 70; }
.scrub-fill { height: 100%; width: 0%; background: #F6B93B; }
`;

function getSceneSpec(sc, totalDur) {
  const dur = Number(sc.duration);
  const f = (r) => Number((dur * r).toFixed(2));
  const idle = `
    tl.to('.char-body', { y: -5, duration: 1.8, yoyo: true, repeat: ${Math.max(1, Math.floor(dur / 2))}, ease: 'sine.inOut' }, 0.3);
    tl.to('.eye', { scaleY: 0.12, transformOrigin: 'center center', duration: 0.1, yoyo: true, repeat: 1, repeatDelay: 3.1 }, 1.6);`;

  switch (sc.id) {
    // S01: NIGHTTIME HIGHWAY & GLOWING GOLDEN ARCHES
    case 'scene_01':
      return {
        bg: '#0E1A2B',
        sub: "Most people think McDonald's sells burgers. Actually, it's a <b>real estate empire.</b>",
        html: `
          <svg viewBox="0 0 1920 1080" style="position:absolute;inset:0;width:100%;height:100%;overflow:visible;">
            <defs>
              <linearGradient id="duskSky" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stop-color="#0B1524"/>
                <stop offset="55%" stop-color="#1A2F4A"/>
                <stop offset="100%" stop-color="#3B2E3E"/>
              </linearGradient>
              <filter id="archesGlow" x="-40%" y="-40%" width="180%" height="180%">
                <feGaussianBlur stdDeviation="8" result="b"/><feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge>
              </filter>
            </defs>
            <rect width="1920" height="1080" fill="url(#duskSky)"/>
            <!-- Subtle stars -->
            ${[[180,140],[420,90],[780,160],[1120,110],[1460,150],[1700,100],[320,250],[1580,260]].map(([cx,cy])=>`<circle cx="${cx}" cy="${cy}" r="2.2" fill="#FFF7D6" opacity="0.7"/>`).join('')}
            <!-- Distant city skyline silhouette -->
            <path d="M0 730 L0 610 L110 610 L110 540 L210 540 L210 630 L340 630 L340 500 L440 500 L440 640 L620 640 L620 570 L720 570 L720 730 L1220 730 L1220 560 L1350 560 L1350 640 L1490 640 L1490 480 L1610 480 L1610 610 L1760 610 L1760 550 L1920 550 L1920 730 Z" fill="#132133"/>
            <!-- Ground & Highway -->
            <rect x="0" y="726" width="1920" height="140" fill="#1B2838"/>
            <rect x="0" y="846" width="1920" height="234" fill="#232B35"/>
            <line x1="0" y1="935" x2="1920" y2="935" stroke="#F6B93B" stroke-width="6" stroke-dasharray="48 36" opacity="0.8"/>
            <!-- Glowing diner grounded on curb y=846 -->
            ${storeAtGround('s1-diner', 960, 846, 1.32, true)}
            <!-- Passing car silhouette -->
            <g id="s1-car" transform="translate(-220, 895)">
              <rect x="0" y="16" width="160" height="36" rx="10" fill="#E63946"/>
              <path d="M26 16 L46 -12 L116 -12 L138 16 Z" fill="#C1121F"/>
              <rect x="50" y="-6" width="58" height="18" rx="4" fill="#FFE9A8"/>
              <circle cx="34" cy="54" r="14" fill="#0B1320"/><circle cx="126" cy="54" r="14" fill="#0B1320"/>
              <polygon points="160,26 260,12 260,48 160,44" fill="#FFE9A8" opacity="0.28"/>
            </g>
          </svg>
          <div style="position:absolute;top:110px;left:0;right:0;text-align:center;z-index:20;">
            <div id="s1-k" class="mono" style="font-size:15px;letter-spacing:0.26em;color:#F6B93B;font-weight:700;margin-bottom:18px;">BUSINESS DECODE  ·  EPISODE 01</div>
            <div id="s1-t" class="serif" style="font-size:82px;font-weight:700;color:#FFFFFF;line-height:1.08;text-shadow:0 8px 30px rgba(0,0,0,0.45);">How McDonald’s <i style="color:#F6B93B;">Actually</i> Makes Money</div>
            <div id="s1-s" class="sans" style="font-size:28px;color:#CBD5E1;margin-top:16px;font-weight:400;">The Real Estate Empire Behind the Golden Arches</div>
          </div>`,
        script: `
          tl.from('#s1-k', { y: 20, opacity: 0, duration: 0.5 }, 0.15);
          tl.from('#s1-t', { y: 38, opacity: 0, duration: 0.75, ease: 'power3.out' }, 0.35);
          tl.from('#s1-s', { y: 24, opacity: 0, duration: 0.65 }, 0.9);
          tl.fromTo('#s1-car', { x: -240 }, { x: 2150, duration: ${dur * 0.92}, ease: 'none' }, 0.2);
          tl.to('#s1-diner', { scale: 1.38, transformOrigin: '960px 846px', duration: ${dur}, ease: 'none' }, 0);`,
      };

    // S02: VINTAGE 1940s CALIFORNIA SKY & GROUNDED DRIVE-IN (ZERO CROPPED HEADS!)
    case 'scene_02':
      return {
        bg: '#CBE3EE',
        sub: "1940: McDonald brothers perfected speed. <b>1954: Ray Kroc saw nationwide scale.</b>",
        html: `
          <svg viewBox="0 0 1920 1080" style="position:absolute;inset:0;width:100%;height:100%;overflow:visible;">
            <defs>
              <linearGradient id="calSky" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stop-color="#8EC5DE"/>
                <stop offset="65%" stop-color="#E5F0EC"/>
                <stop offset="100%" stop-color="#F7EBD2"/>
              </linearGradient>
            </defs>
            <rect width="1920" height="1080" fill="url(#calSky)"/>
            <!-- Warm California sun -->
            <circle cx="1520" cy="240" r="76" fill="#FCE59B" opacity="0.85"/>
            <!-- Soft desert hills -->
            <path d="M0 640 Q320 480 680 610 T1420 580 T1920 620 L1920 740 L0 740 Z" fill="#C9BBA1"/>
            <path d="M0 670 Q420 560 880 660 T1920 650 L1920 740 L0 740 Z" fill="#B5A486"/>
            <!-- Solid paved ground lot (y=680!) -->
            <rect x="0" y="676" width="1920" height="404" fill="#E8DFCF"/>
            <line x1="0" y1="678" x2="1920" y2="678" stroke="#182230" stroke-width="5"/>
            <!-- Grounded 1940s drive-in + BOTH FULL CHARACTERS planted firmly at y=678 (heads reach y=460 — HUGE headroom!) -->
            ${storeAtGround('s2-st', 430, 678, 1.05, false)}
            ${charAtFeet('bro', 's2-bro', 'MCDONALD BROS.', 920, 678, 1.08, true)}
            ${charAtFeet('kroc', 's2-kroc', 'RAY KROC · 1954', 1320, 678, 1.08, false)}
          </svg>
          <div class="doc-kicker" style="color:#182230;">
            <span class="doc-kicker-left">Chapter 01 · Origins (1940–1955)</span>
            <span class="doc-kicker-right">San Bernardino, California → Des Plaines, Illinois</span>
          </div>
          <!-- Clean vintage timeline strip seated safely in the lower paved area -->
          <div style="position:absolute;top:768px;left:130px;right:130px;z-index:20;">
            <div id="s2-line" style="position:absolute;top:24px;left:60px;right:60px;height:4px;background:#182230;transform-origin:left center;"></div>
            <div style="display:grid;grid-template-columns:repeat(4,1fr);gap:24px;text-align:center;">
              ${[['1940','First Drive-In','San Bernardino, CA'],['1948','Speedee System','30-sec assembly line'],['1954','Ray Kroc Joins','Franchise vision'],['1955','First Corp Store','Des Plaines, IL']].map(([y,t,d])=>`
                <div class="s2-m">
                  <div class="serif" style="display:inline-flex;align-items:center;justify-content:center;width:104px;height:50px;background:#C0392B;color:#FFFDF7;font-size:22px;font-weight:700;border:3px solid #182230;">${y}</div>
                  <div class="sans" style="font-size:22px;font-weight:800;color:#182230;margin-top:12px;">${t}</div>
                  <div class="sans" style="font-size:16px;color:#475569;margin-top:3px;">${d}</div>
                </div>`).join('')}
            </div>
          </div>`,
        script: `
          tl.from('#s2-st', { x: -70, opacity: 0, duration: 0.65, ease: 'power3.out' }, 0.15);
          tl.from('#s2-bro', { opacity: 0, scale: 0.92, transformOrigin: '920px 678px', duration: 0.55, ease: 'back.out(1.3)' }, 0.5);
          tl.from('#s2-kroc', { x: 80, opacity: 0, duration: 0.65, ease: 'back.out(1.3)' }, 1.8);
          tl.from('#s2-line', { scaleX: 0, duration: 2.8, ease: 'power2.out' }, 0.4);
          tl.from('.s2-m', { y: 24, opacity: 0, duration: 0.5, stagger: 0.75, ease: 'power3.out' }, 0.6);
          ${idle}`,
      };

    // S03: ARCHITECTURAL BLUEPRINT DRAFTING TABLE (#12354E)
    case 'scene_03':
      return {
        bg: '#12354E',
        sub: "Franchisees fund and operate <b>~95% of McDonald's 43,477 global restaurants.</b>",
        html: `
          <div style="position:absolute;inset:0;background:linear-gradient(rgba(255,255,255,0.08) 1px,transparent 1px),linear-gradient(90deg,rgba(255,255,255,0.08) 1px,transparent 1px),#12354E;background-size:48px 48px;"></div>
          <div class="doc-kicker" style="color:#E2F1FA;">
            <span class="doc-kicker-left">Chapter 02 · The Franchise Blueprint</span>
            <span class="doc-kicker-right">Source: 2024 Form 10-K</span>
          </div>
          <div style="position:relative;z-index:12;height:100%;display:grid;grid-template-columns:1.08fr 0.92fr;gap:64px;align-items:center;padding:130px 104px 120px;">
            <div style="display:flex;flex-direction:column;gap:30px;">
              <div>
                <div class="mono" style="font-size:15px;color:#7DD3FC;letter-spacing:0.16em;">WORLDWIDE SYSTEM (DEC 31, 2024)</div>
                <div id="s3-num" class="serif" style="font-size:112px;font-weight:700;color:#FFFFFF;line-height:1.02;margin-top:6px;">12,000</div>
                <div class="sans" style="font-size:24px;color:#BAE6FD;">Total McDonald’s Restaurants Globally</div>
              </div>
              <div style="border:2px solid rgba(255,255,255,0.4);padding:26px 28px;background:rgba(10,32,48,0.6);">
                <div style="display:flex;height:56px;border:2px solid #FFFFFF;">
                  <div id="s3-f" style="width:95%;background:#F6B93B;color:#0F172A;display:flex;align-items:center;justify-content:center;font-weight:800;font-size:21px;transform-origin:left center;">95% FRANCHISED · 41,309</div>
                  <div style="width:5%;background:#E63946;"></div>
                </div>
                <div style="display:flex;justify-content:space-between;margin-top:14px;font-size:17px;color:#E2F1FA;font-weight:600;">
                  <span>■ Independent owners fund build-out &amp; daily staff</span>
                  <span style="color:#FCA5A5;">■ 5% Corp. (2,168)</span>
                </div>
              </div>
            </div>
            <svg viewBox="0 0 680 560" style="width:100%;height:560px;overflow:visible;">
              <rect x="20" y="20" width="640" height="520" fill="none" stroke="#7DD3FC" stroke-width="2" stroke-dasharray="10 8"/>
              ${storeAtGround('s3-st', 340, 290, 0.92, false)}
              ${charAtFeet('customer', 's3-o1', 'FRANCHISEE', 175, 515, 0.85, true)}
              ${charAtFeet('kroc', 's3-hq', 'MCDONALD’S HQ', 505, 515, 0.85, false)}
              <path d="M240 435 Q340 375 440 435" fill="none" stroke="#F6B93B" stroke-width="5" stroke-dasharray="10 8"/>
              <text x="340" y="388" text-anchor="middle" font-family="Consolas, monospace" font-size="16" font-weight="700" fill="#F6B93B">FEES + ROYALTIES →</text>
            </svg>
          </div>`,
        script: `
          const v = { n: 12000 };
          tl.to(v, { n: 43477, duration: 2.6, ease: 'power2.out', onUpdate: () => { const el = document.getElementById('s3-num'); if (el) el.textContent = Math.round(v.n).toLocaleString('en-US'); } }, 0.3);
          tl.from('#s3-f', { scaleX: 0, duration: 1.8, ease: 'power3.out' }, 0.7);
          tl.from('#s3-st', { scale: 0.85, opacity: 0, duration: 0.65, ease: 'back.out(1.4)' }, 0.25);
          tl.from('#s3-o1, #s3-hq', { opacity: 0, y: 24, duration: 0.55, stagger: 0.3 }, 0.75);
          ${idle}`,
      };

    // S04: URBAN INTERSECTION & PRIME CORNER PROPERTY PARCEL (#212832)
    case 'scene_04':
      return {
        bg: '#212832',
        sub: "1956: CFO Harry Sonneborn bought <b>prime corner land</b> and leased it to franchisees.",
        html: `
          <svg viewBox="0 0 1920 1080" style="position:absolute;inset:0;width:100%;height:100%;overflow:visible;">
            <rect width="1920" height="1080" fill="#1E2630"/>
            <!-- Subtle urban grid roads -->
            <rect x="0" y="640" width="1920" height="180" fill="#2D3748"/>
            <line x1="0" y1="730" x2="1920" y2="730" stroke="#94A3B8" stroke-width="5" stroke-dasharray="36 28"/>
            <!-- Isometric corner lot highlight -->
            <polygon id="s4-lot" points="480,530 760,650 480,770 200,650" fill="#2E7D5B" stroke="#F6B93B" stroke-width="6"/>
            <text x="480" y="710" text-anchor="middle" font-family="Consolas, monospace" font-size="18" font-weight="700" fill="#FFF8DC">DEED · OWNED BY CORP.</text>
            ${storeAtGround('s4-rest', 480, 628, 0.94, false)}
            ${charAtFeet('harry', 's4-h', 'HARRY SONNEBORN', 180, 825, 0.96, true)}
          </svg>
          <div class="doc-kicker" style="color:#F8FAFC;">
            <span class="doc-kicker-left">Chapter 03 · 1956 Franchise Realty Corp.</span>
            <span class="doc-kicker-right">The Real Estate Breakthrough</span>
          </div>
          <div style="position:absolute;top:210px;right:104px;width:820px;z-index:20;">
            <div id="s4-q" class="serif" style="font-size:48px;font-style:italic;color:#FFFFFF;line-height:1.28;border-left:6px solid #F6B93B;padding-left:32px;">
              “We are not technically in the food business. We are in the <span style="color:#F6B93B;">real estate business.</span>”
            </div>
            <div class="mono" style="font-size:15px;color:#F6B93B;margin-top:18px;padding-left:38px;">— HARRY SONNEBORN, FIRST CFO (1956)</div>
            <div style="margin-top:46px;padding-left:38px;display:flex;flex-direction:column;gap:18px;">
              <div class="s4-pt" style="font-size:24px;color:#E2E8F0;border-bottom:1px solid rgba(255,255,255,0.16);padding-bottom:14px;"><b style="color:#F6B93B;">01.</b> Buy or master-lease prime corner land</div>
              <div class="s4-pt" style="font-size:24px;color:#E2E8F0;border-bottom:1px solid rgba(255,255,255,0.16);padding-bottom:14px;"><b style="color:#F6B93B;">02.</b> Sublease the building back to franchisees</div>
              <div class="s4-pt" style="font-size:24px;color:#E2E8F0;"><b style="color:#F6B93B;">03.</b> Collect base rent or % of sales — for decades</div>
            </div>
          </div>`,
        script: `
          tl.from('#s4-lot', { scale: 0.6, opacity: 0, transformOrigin: '480px 650px', duration: 0.75, ease: 'power3.out' }, 0.2);
          tl.from('#s4-rest', { y: -140, opacity: 0, duration: 0.85, ease: 'back.out(1.3)' }, 0.9);
          tl.from('#s4-h', { opacity: 0, x: -50, duration: 0.6 }, 0.45);
          tl.from('#s4-q', { x: 40, opacity: 0, duration: 0.65 }, 0.35);
          tl.from('.s4-pt', { x: 30, opacity: 0, duration: 0.5, stagger: 0.85 }, 1.8);
          ${idle}`,
      };

    // S05: DEEP EMERALD FINANCIAL LEDGER (#0A2B26)
    case 'scene_05':
      return {
        bg: '#0A2B26',
        sub: "2024 Franchised Revenue: <b>$15.72B — including $10.02B from rent alone.</b>",
        html: `
          <div style="position:absolute;inset:0;background:radial-gradient(circle at 80% 18%, rgba(246,185,59,0.14), transparent 44%),#0A2B26;"></div>
          <div class="doc-kicker" style="color:#D1FAE5;">
            <span class="doc-kicker-left">Chapter 04 · Follow the Money</span>
            <span class="doc-kicker-right">2024 Form 10-K Ledger</span>
          </div>
          <div style="position:relative;z-index:12;height:100%;display:flex;flex-direction:column;justify-content:center;padding:130px 104px 120px;gap:48px;">
            <!-- Flow diagram with clean editorial dividers -->
            <div style="display:grid;grid-template-columns:1fr 48px 1fr 48px 1fr 48px 1fr 48px 1fr;align-items:center;">
              ${[['CUSTOMER','Buys meal'],['RESTAURANT','Ring-up sales'],['FRANCHISEE','Pays food & staff'],['MCDONALD’S','Royalties & fees'],['LANDLORD','Monthly rent']].map(([t,s],i)=>`
                <div class="s5-n" style="border:2px solid #34D399;background:rgba(6,78,59,0.45);padding:24px 14px;text-align:center;">
                  <div class="mono" style="font-size:18px;font-weight:700;color:#F6B93B;">${t}</div>
                  <div class="sans" style="font-size:15px;color:#ECFDF5;margin-top:8px;">${s}</div>
                </div>
                ${i<4?`<div style="text-align:center;font-size:34px;color:#F6B93B;font-weight:900;">→</div>`:''}`).join('')}
            </div>
            <!-- Ledger Breakdown -->
            <div style="display:grid;grid-template-columns:0.8fr 1.2fr;gap:56px;align-items:center;border-top:2px solid rgba(255,255,255,0.2);padding-top:42px;">
              <div>
                <div class="mono" style="font-size:14px;color:#6EE7B7;letter-spacing:0.14em;">2024 FRANCHISED REVENUE</div>
                <div id="s5-tot" class="serif" style="font-size:108px;font-weight:700;color:#FFFFFF;line-height:1.05;margin-top:6px;">$0.0B</div>
                <div class="sans" style="font-size:18px;color:#A7F3D0;">Total across 41,309 franchised stores</div>
              </div>
              <div style="display:flex;flex-direction:column;gap:24px;">
                <div>
                  <div style="display:flex;justify-content:space-between;color:#FFFFFF;font-size:22px;font-weight:700;margin-bottom:8px;"><span>Rent from Franchisees</span><span style="color:#34D399;">$10.02B (63.7%)</span></div>
                  <div style="height:30px;background:rgba(255,255,255,0.12);"><div id="s5-b1" style="width:63.7%;height:100%;background:#10B981;transform-origin:left;"></div></div>
                </div>
                <div>
                  <div style="display:flex;justify-content:space-between;color:#FFFFFF;font-size:22px;font-weight:700;margin-bottom:8px;"><span>Royalties (Brand &amp; System)</span><span style="color:#F6B93B;">$5.61B (35.7%)</span></div>
                  <div style="height:30px;background:rgba(255,255,255,0.12);"><div id="s5-b2" style="width:35.7%;height:100%;background:#F6B93B;transform-origin:left;"></div></div>
                </div>
                <div>
                  <div style="display:flex;justify-content:space-between;color:#D1FAE5;font-size:19px;margin-bottom:6px;"><span>Initial Fees &amp; Other</span><span>$0.09B (0.6%)</span></div>
                  <div style="height:16px;background:rgba(255,255,255,0.12);"><div id="s5-b3" style="width:4%;height:100%;background:#7DD3FC;transform-origin:left;"></div></div>
                </div>
              </div>
            </div>
          </div>`,
        script: `
          tl.from('.s5-n', { y: 26, opacity: 0, duration: 0.45, stagger: 0.35 }, 0.25);
          const v = { n: 0 };
          tl.to(v, { n: 15.72, duration: 2.6, ease: 'power2.out', onUpdate: () => { const el = document.getElementById('s5-tot'); if (el) el.textContent = '$' + v.n.toFixed(2) + 'B'; } }, 1.5);
          tl.from('#s5-b1', { scaleX: 0, duration: 1.5, ease: 'power3.out' }, 2.2);
          tl.from('#s5-b2', { scaleX: 0, duration: 1.2, ease: 'power3.out' }, 2.7);
          tl.from('#s5-b3', { scaleX: 0, duration: 0.8, ease: 'power3.out' }, 3.1);`,
      };

    // S06: SPLIT SCREEN — WARM DINER CREAM | CORPORATE SLATE
    case 'scene_06':
      return {
        bg: '#1E293B',
        sub: "<b>2,168 company-operated labs</b> test systems. 41,309 franchised stores run daily ops.",
        html: `
          <div style="position:absolute;inset:0;display:grid;grid-template-columns:1fr 1fr;">
            <div style="background:#F7EFE2;padding:128px 80px 120px;display:flex;flex-direction:column;justify-content:center;gap:24px;">
              <div class="mono" style="font-size:15px;color:#C0392B;font-weight:700;letter-spacing:0.14em;">COMPANY-OPERATED (McOpCo)</div>
              <div class="serif" style="font-size:88px;font-weight:700;color:#182230;line-height:1;">2,168 <span style="font-size:32px;color:#C0392B;">(5%)</span></div>
              <div class="sans" style="font-size:22px;color:#334155;line-height:1.45;">Used as real-world labs to test new menus, kitchen automation, mobile orders &amp; drive-thru speed.</div>
              <svg viewBox="0 0 560 260" style="width:100%;height:260px;overflow:visible;">
                <line x1="20" y1="220" x2="540" y2="220" stroke="#182230" stroke-width="4"/>
                ${charAtFeet('crew', 's6-c1', 'CREW', 170, 220, 0.92, true)}
                ${charAtFeet('customer', 's6-c2', 'GUEST', 390, 220, 0.92, false)}
              </svg>
            </div>
            <div style="background:#182230;padding:128px 80px 120px;display:flex;flex-direction:column;justify-content:center;gap:28px;color:#FFFFFF;">
              <div class="mono" style="font-size:15px;color:#F6B93B;font-weight:700;letter-spacing:0.14em;">FRANCHISED RESTAURANTS</div>
              <div class="serif" style="font-size:88px;font-weight:700;color:#FFFFFF;line-height:1;">41,309 <span style="font-size:32px;color:#34D399;">(95%)</span></div>
              <div style="display:flex;flex-direction:column;gap:20px;margin-top:8px;">
                <div class="s6-pt" style="border-left:4px solid #F6B93B;padding:12px 20px;font-size:22px;">Food inflation &amp; ingredient costs handled locally</div>
                <div class="s6-pt" style="border-left:4px solid #F6B93B;padding:12px 20px;font-size:22px;">Daily staffing, wages &amp; utilities managed locally</div>
                <div class="s6-pt" style="border-left:4px solid #34D399;padding:12px 20px;font-size:22px;color:#A7F3D0;font-weight:700;">HQ collects predictable rent + royalty streams</div>
              </div>
            </div>
          </div>`,
        script: `
          tl.from('#s6-c1, #s6-c2', { opacity: 0, y: 20, duration: 0.6, stagger: 0.25 }, 0.35);
          tl.from('.s6-pt', { x: 40, opacity: 0, duration: 0.5, stagger: 0.7 }, 0.8);
          ${idle}`,
      };

    // S07: DEEP OCEAN CARTOGRAPHIC ATLAS (#112A42)
    case 'scene_07':
      return {
        bg: '#112A42',
        sub: "Local menus + prime high-traffic sites drive growth across <b>100+ markets.</b>",
        html: `
          <div class="doc-kicker" style="color:#E0F2FE;">
            <span class="doc-kicker-left">Chapter 06 · Global Expansion</span>
            <span class="doc-kicker-right">100+ Markets Worldwide</span>
          </div>
          <svg viewBox="0 0 1920 1080" style="position:absolute;inset:0;width:100%;height:100%;">
            <rect width="1920" height="1080" fill="#112A42"/>
            <!-- Subtle longitude/latitude grid -->
            ${Array.from({length:12},(_,i)=>`<line x1="${i*175}" y1="0" x2="${i*175}" y2="1080" stroke="rgba(186,230,253,0.08)" stroke-width="1.5"/>`).join('')}
            ${Array.from({length:6},(_,i)=>`<line x1="0" y1="${i*190}" x2="1920" y2="${i*190}" stroke="rgba(186,230,253,0.08)" stroke-width="1.5"/>`).join('')}
            <!-- Stylized crisp continents -->
            <g fill="#1E4160" stroke="#7DD3FC" stroke-width="2.5">
              <path d="M180,260 L440,210 L540,320 L480,480 L360,520 L250,460 Z"/>
              <path d="M440,540 L570,580 L610,720 L520,860 L450,780 L420,640 Z"/>
              <path d="M840,240 L1060,220 L1100,340 L960,380 L860,350 Z"/>
              <path d="M860,420 L1080,410 L1170,590 L1060,800 L960,760 L890,580 Z"/>
              <path d="M1110,220 L1620,240 L1700,440 L1540,560 L1320,540 L1150,420 Z"/>
              <path d="M1480,680 L1690,670 L1730,800 L1560,830 L1470,760 Z"/>
            </g>
            <!-- Curved expansion arcs from Chicago HQ -->
            ${[[380,350,940,300],[380,350,1360,390],[380,350,515,680],[380,350,1600,740]].map(([x1,y1,x2,y2],i)=>`<path class="s7-arc" d="M${x1},${y1} Q${(x1+x2)/2},${Math.min(y1,y2)-140} ${x2},${y2}" fill="none" stroke="#F6B93B" stroke-width="3" stroke-dasharray="10 8" opacity="0.75"/>`).join('')}
            ${[[380,350,'USA HQ'],[515,680,'LATAM'],[940,300,'EUROPE'],[1020,580,'AFRICA'],[1360,390,'ASIA'],[1600,740,'OCEANIA']].map(([px,py,l])=>`
              <g class="s7-pin" transform="translate(${px},${py})">
                <circle r="18" fill="#F6B93B" opacity="0.28"/>
                <circle r="9" fill="#E63946" stroke="#FFFFFF" stroke-width="3"/>
                <text y="-20" text-anchor="middle" font-family="Consolas, monospace" font-size="15" font-weight="700" fill="#FFFFFF">${l}</text>
              </g>`).join('')}
          </svg>`,
        script: `
          tl.from('.s7-pin', { scale: 0, opacity: 0, transformOrigin: 'center center', duration: 0.45, stagger: 0.5, ease: 'back.out(2)' }, 0.35);
          tl.from('.s7-arc', { opacity: 0, duration: 1.2, stagger: 0.45 }, 0.8);`,
      };

    // S08: FINANCIAL TIMES EDITORIAL SALMON-CREAM REPORT (#FFF1E5)
    case 'scene_08':
      return {
        bg: '#FFF1E5',
        sub: "2024 Total Revenue: <b>$25.92B.</b> Over 60% comes from high-margin franchised revenue.",
        html: `
          <div style="position:absolute;inset:0;background:#FFF1E5;"></div>
          <div class="doc-kicker" style="color:#1A1A1A;border-bottom-color:#990F3D;">
            <span class="doc-kicker-left" style="color:#990F3D;">2024 Annual Report · Form 10-K</span>
            <span class="doc-kicker-right">Financial Breakdown</span>
          </div>
          <div style="position:relative;z-index:12;height:100%;display:grid;grid-template-columns:1.15fr 0.85fr;gap:64px;align-items:center;padding:130px 104px 120px;">
            <div style="border-top:5px solid #1A1A1A;padding-top:24px;">
              <div class="serif" style="font-size:44px;font-weight:700;color:#1A1A1A;margin-bottom:36px;">Total Revenue: $25.92 Billion</div>
              <div style="display:flex;align-items:flex-end;justify-content:space-around;height:390px;border-bottom:4px solid #1A1A1A;padding-bottom:10px;">
                <div style="text-align:center;"><div class="serif" style="font-size:32px;font-weight:700;color:#0D7680;margin-bottom:12px;">$15.72B</div><div id="s8-b1" style="width:165px;height:310px;background:#0D7680;transform-origin:bottom;"></div></div>
                <div style="text-align:center;"><div class="serif" style="font-size:32px;font-weight:700;color:#990F3D;margin-bottom:12px;">$9.78B</div><div id="s8-b2" style="width:165px;height:192px;background:#990F3D;transform-origin:bottom;"></div></div>
                <div style="text-align:center;"><div class="serif" style="font-size:32px;font-weight:700;color:#66605C;margin-bottom:12px;">$0.42B</div><div id="s8-b3" style="width:165px;height:22px;background:#66605C;transform-origin:bottom;"></div></div>
              </div>
              <div style="display:flex;justify-content:space-around;margin-top:14px;font-size:19px;font-weight:700;color:#1A1A1A;text-align:center;">
                <span style="width:175px;">Franchised<br/>(60.6%)</span>
                <span style="width:175px;">Company-Op<br/>(37.7%)</span>
                <span style="width:175px;">Other<br/>(1.6%)</span>
              </div>
            </div>
            <div style="border-left:2px solid #D9C9BC;padding-left:48px;display:flex;flex-direction:column;gap:24px;">
              <div class="mono" style="font-size:14px;color:#990F3D;font-weight:700;">THE INFLATION HEDGE</div>
              <div class="serif" style="font-size:48px;font-weight:700;color:#1A1A1A;line-height:1.18;">Rent rises automatically with menu prices.</div>
              <div class="sans" style="font-size:21px;color:#4E4A47;line-height:1.5;">Because many leases charge a percentage of store sales, corporate income climbs alongside inflation — without adding corporate payroll.</div>
            </div>
          </div>`,
        script: `
          tl.from('#s8-b1', { scaleY: 0, duration: 1.5, ease: 'power3.out' }, 0.35);
          tl.from('#s8-b2', { scaleY: 0, duration: 1.2, ease: 'power3.out' }, 0.85);
          tl.from('#s8-b3', { scaleY: 0, duration: 0.7, ease: 'power3.out' }, 1.25);`,
      };

    // S09: DRAMATIC CHARCOAL STAGE (#14171C)
    case 'scene_09':
      return {
        bg: '#14171C',
        sub: "Products attract the crowd. <b>Owning the system and land builds lasting wealth.</b>",
        html: `
          <div style="position:relative;z-index:12;height:100%;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:34px;padding:0 140px 60px;text-align:center;">
            <div class="mono" style="font-size:15px;letter-spacing:0.24em;color:#F6B93B;font-weight:700;">THE TAKEAWAY</div>
            <div id="s9-a" class="serif" style="font-size:74px;font-weight:700;color:#FFFFFF;line-height:1.15;">Products attract the crowd.</div>
            <div id="s9-b" class="serif" style="font-size:74px;font-style:italic;font-weight:700;color:#F6B93B;line-height:1.15;">Owning the system &amp; land compounds lasting wealth.</div>
            <div id="s9-bar" style="width:220px;height:4px;background:#F6B93B;margin-top:10px;"></div>
          </div>`,
        script: `
          tl.from('#s9-a', { y: 36, opacity: 0, duration: 0.7, ease: 'power3.out' }, 0.25);
          tl.from('#s9-b', { y: 40, opacity: 0, duration: 0.75, ease: 'power3.out' }, 1.45);
          tl.from('#s9-bar', { scaleX: 0, duration: 0.8, ease: 'power3.out' }, 2.2);`,
      };

    // S10: MIDNIGHT SIGNATURE OUTRO (#0E1A2B)
    default:
      return {
        bg: '#0E1A2B',
        sub: "Subscribe to <b>Business Decode</b> for Episode 02.",
        html: `
          <div style="position:relative;z-index:12;height:100%;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:24px;padding-bottom:60px;text-align:center;">
            <div id="s10-t" class="serif" style="font-size:82px;font-weight:700;color:#FFFFFF;letter-spacing:-0.02em;">BUSINESS <span style="color:#F6B93B;">DECODE</span></div>
            <div id="s10-l" style="width:160px;height:5px;background:#F6B93B;"></div>
            <div id="s10-s" class="sans" style="font-size:26px;color:#CBD5E1;margin-top:6px;">Stories behind the world’s smartest business models.</div>
          </div>`,
        script: `
          tl.from('#s10-t', { y: 30, opacity: 0, duration: 0.65, ease: 'power3.out' }, 0.2);
          tl.from('#s10-l', { scaleX: 0, duration: 0.55 }, 0.55);
          tl.from('#s10-s', { y: 20, opacity: 0, duration: 0.55 }, 0.8);`,
      };
  }
}

function buildHtml(sc, totalDur) {
  const dur = Number(sc.duration);
  const spec = getSceneSpec(sc, totalDur);
  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8" />
<meta name="viewport" content="width=${W}, height=${H}, initial-scale=1.0" />
<style>${BASE_CSS}</style>
<script src="assets/gsap.min.js"></script>
</head>
<body style="background:${spec.bg};">
<div id="root" data-composition-id="scene" data-start="0" data-duration="${dur}" data-width="${W}" data-height="${H}" style="background:${spec.bg};">
  <div class="scrub"><div class="scrub-fill" id="scrub"></div></div>
  ${spec.html}
  <div class="doc-sub"><div class="doc-sub-inner">${spec.sub}</div></div>
</div>
<script>
const tl = gsap.timeline({ paused: true });
tl.fromTo('#scrub', { width: '${((sc.sceneStart / totalDur) * 100).toFixed(2)}%' }, { width: '${((sc.sceneEnd / totalDur) * 100).toFixed(2)}%', duration: ${dur}, ease: 'none' }, 0);
${spec.script}
tl.set({}, {}, ${dur});
window.__timelines = { scene: tl };
tl.progress(0);
</script>
</body>
</html>`;
}

async function renderOne(sc, totalDur) {
  const scDir = path.join(tmpDir, sc.id);
  fs.rmSync(scDir, { recursive: true, force: true });
  fs.mkdirSync(path.join(scDir, 'assets'), { recursive: true });
  fs.copyFileSync(gsapSrc, path.join(scDir, 'assets', 'gsap.min.js'));
  fs.writeFileSync(path.join(scDir, 'index.html'), buildHtml(sc, totalDur), 'utf8');
  const outMp4 = path.join(scenesOutDir, `${sc.id}.mp4`);
  if (fs.existsSync(outMp4) && fs.statSync(outMp4).size > 200000 && process.env.FORCE_REBUILD !== '1') {
    console.log(`  CACHED ${sc.id}.mp4`);
    return;
  }
  console.log(`Rendering v2 ${sc.id} (${sc.title}, ${sc.duration}s)...`);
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
  const trDur = 0.36;
  const trs = ['fade', 'smoothleft', 'wipeleft', 'fade', 'smoothleft', 'fade', 'smoothright', 'fade', 'fade'];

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

  console.log(`Stitching Business Decode v2 (${tl.totalDuration}s @ 1920x1080 30fps) -> ${finalMp4}...`);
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
  await execFileAsync('ffmpeg', ['-y', '-ss', '12.5', '-i', finalMp4, '-frames:v', '1', '-q:v', '2', posterJpg]);
  console.log('BUSINESS_DECODE_V2_SUCCESS ->', finalMp4);
}

async function main() {
  const tl = JSON.parse(fs.readFileSync(path.join(workRoot, 'timeline.json'), 'utf8'));
  for (const sc of tl.scenes) await renderOne(sc, tl.totalDuration);
  await stitchAll(tl);
}

main().catch((err) => {
  console.error('BUSINESS_DECODE_V2_FAILED:', err.stderr || err.message || err);
  process.exit(1);
});
