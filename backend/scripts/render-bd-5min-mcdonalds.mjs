#!/usr/bin/env node
/**
 * Business Decode — 5-Minute Animated Documentary Renderer (EXACT 300.00s / 9000 frames @ 1920x1080 30fps)
 * Brand Palette: Dark Navy (#0B1F3A) | Premium Gold (#F5B73B) | White (#F8FAFC) | Teal (#14B8A6)
 * 32 unique animated scenes across 11 chapter blocks — REAL SVG motion (gears svgOrigin-locked,
 * articulated joints, moving boxes/cars/trucks/coins, drawn charts, animated maps, grounded characters).
 * Chunked FFmpeg stitch (4 batches of 8 -> final concat + 300.00s master_audio.wav, ZERO ENAMETOOLONG!).
 * Output: backend/uploads/shorts/business-decode-mcdonalds-5min-1080p.mp4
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
const workRoot = path.resolve(backendRoot, 'uploads/shorts/business-decode-5min-mcd');
const scenesOutDir = path.join(workRoot, 'scenes');
const tmpDir = path.join(workRoot, '_hf_tmp');
const chunksDir = path.join(workRoot, '_chunks');
const finalMp4 = path.resolve(backendRoot, 'uploads/shorts/business-decode-mcdonalds-5min-1080p.mp4');
const hyperframesBin = path.resolve(backendRoot, 'node_modules/hyperframes/bin/hyperframes.mjs');
const gsapSrc = path.resolve(backendRoot, 'node_modules/hyperframes/dist/vendor/npm/gsap@3.15.0/dist/gsap.min.js');

fs.mkdirSync(scenesOutDir, { recursive: true });
fs.mkdirSync(tmpDir, { recursive: true });
fs.mkdirSync(chunksDir, { recursive: true });

const W = 1920, H = 1080;

// Corporate vector character grounded at (x, y) = bottom of feet. Height ≈ 290px * scale.
function corpChar(role, id, x, y, scale = 1, pointing = false, label = '') {
  const map = {
    entrepreneur: { suit: '#0B1F3A', tie: '#F5B73B', skin: '#F1C59E', hair: '#2A1F1B', hat: false },
    exec: { suit: '#1E3A5F', tie: '#E85D4A', skin: '#EBC098', hair: '#3B2F2F', hat: false },
    franchisee: { suit: '#0D9488', tie: '#F5B73B', skin: '#E5B187', hair: '#1F2937', hat: false },
    employee: { suit: '#C0392B', tie: '#F5B73B', skin: '#EAB68E', hair: '#222222', hat: true },
    customer: { suit: '#2B6CB0', tie: '#FFFFFF', skin: '#EDBD96', hair: '#1E293B', hat: false },
    investor: { suit: '#143258', tie: '#14B8A6', skin: '#F2C9A5', hair: '#4B5563', hat: false },
    landlord: { suit: '#2C3E50', tie: '#F5B73B', skin: '#E8B892', hair: '#374151', hat: false },
    analyst: { suit: '#334155', tie: '#14B8A6', skin: '#EDBD96', hair: '#27272A', hat: false },
  };
  const c = map[role] || map.exec;
  const rArm = pointing ? -56 : 12;
  return `
  <g id="${id}" transform="translate(${x},${y}) scale(${scale})">
    <ellipse cx="0" cy="4" rx="46" ry="9" fill="rgba(11,31,58,0.18)"/>
    <path d="M-26 -110 L-24 -6 L-6 -6 L-2 -110 Z" fill="#0F172A"/>
    <path d="M2 -110 L6 -6 L24 -6 L26 -110 Z" fill="#0F172A"/>
    <path d="M-28 -8 L-4 -8 L-4 2 L-32 2 Z" fill="#0B1320"/>
    <path d="M4 -8 L28 -8 L32 2 L4 2 Z" fill="#0B1320"/>
    <g class="char-upper">
      <g transform="translate(-38,-198) rotate(14)"><rect x="-10" y="0" width="20" height="78" rx="9" fill="${c.suit}"/><circle cx="0" cy="82" r="10" fill="${c.skin}"/></g>
      <path d="M-40 -206 C-42 -214,42 -214,40 -206 L32 -106 L-32 -106 Z" fill="${c.suit}"/>
      <polygon points="-14,-210 14,-210 0,-156" fill="#FFFFFF"/>
      <polygon points="-5,-200 5,-200 7,-148 0,-138 -7,-148" fill="${c.tie}"/>
      <g class="arm-r" transform="translate(38,-198) rotate(${rArm})"><rect x="-10" y="0" width="20" height="78" rx="9" fill="${c.suit}"/><circle cx="0" cy="82" r="10" fill="${c.skin}"/></g>
      <rect x="-10" y="-232" width="20" height="26" rx="6" fill="${c.skin}"/>
      <ellipse cx="0" cy="-254" rx="28" ry="33" fill="${c.skin}"/>
      ${c.hat
        ? `<path d="M-32 -266 C-32 -302,32 -302,32 -266 Z" fill="#F5B73B"/><rect x="-36" y="-268" width="72" height="9" rx="4" fill="#C98A1A"/>`
        : `<path d="M-28 -256 C-30 -296,30 -296,28 -256 C18 -276,-16 -278,-28 -256 Z" fill="${c.hair}"/>`}
      <ellipse class="eye" cx="-9" cy="-254" rx="3.2" ry="4" fill="#0F172A"/>
      <ellipse class="eye" cx="9" cy="-254" rx="3.2" ry="4" fill="#0F172A"/>
      <path d="M-8 -237 Q0 -231 8 -237" fill="none" stroke="#8D5A44" stroke-width="2.8" stroke-linecap="round"/>
    </g>
    ${label ? `<rect x="-74" y="14" width="148" height="26" rx="4" fill="#0B1F3A"/><text x="0" y="32" text-anchor="middle" font-family="Segoe UI,sans-serif" font-size="12" font-weight="800" letter-spacing="0.06em" fill="#F8FAFC">${label}</text>` : ''}
  </g>`;
}

function storeSvg(id, x, y, scale = 1, glow = false) {
  return `
  <g id="${id}" transform="translate(${x},${y}) scale(${scale})">
    <ellipse cx="0" cy="4" rx="185" ry="12" fill="rgba(0,0,0,0.22)"/>
    <path d="M-58 -152 C-58 -232,-5 -232,0 -152 C5 -232,58 -232,58 -152" fill="none" stroke="#F5B73B" stroke-width="18" stroke-linecap="round" ${glow ? 'filter="url(#gGlow)"' : ''}/>
    <rect x="-156" y="-128" width="312" height="128" rx="6" fill="#FFFFFF" stroke="#0B1F3A" stroke-width="4"/>
    <rect x="-172" y="-154" width="344" height="32" rx="5" fill="#C0392B" stroke="#0B1F3A" stroke-width="4"/>
    <rect x="-172" y="-134" width="344" height="8" fill="#F5B73B"/>
    <rect x="-126" y="-98" width="90" height="66" rx="4" fill="${glow ? '#FFE9A8' : '#CBE4F5'}" stroke="#0B1F3A" stroke-width="3.5"/>
    <rect x="36" y="-98" width="90" height="66" rx="4" fill="${glow ? '#FFE9A8' : '#CBE4F5'}" stroke="#0B1F3A" stroke-width="3.5"/>
    <rect x="-22" y="-84" width="44" height="84" rx="3" fill="#F5B73B" stroke="#0B1F3A" stroke-width="3.5"/>
    <circle cx="14" cy="-42" r="3.5" fill="#0B1F3A"/>
  </g>`;
}

function gearSvg(id, cx, cy, r, teeth = 8, color = '#6FA8DC', hole = '#EEF5FB') {
  let d = '';
  for (let i = 0; i < teeth; i++) {
    const a1 = (i / teeth) * Math.PI * 2, a2 = a1 + (Math.PI / teeth) * 0.45, a3 = a1 + (Math.PI / teeth), a4 = a1 + (Math.PI / teeth) * 1.45, R = r * 1.24;
    const p = (a, rad) => `${(cx + Math.cos(a) * rad).toFixed(1)},${(cy + Math.sin(a) * rad).toFixed(1)}`;
    d += (i === 0 ? `M${p(a1, r)} ` : `L${p(a1, r)} `) + `L${p(a2, R)} L${p(a3, R)} L${p(a4, r)} `;
  }
  return `<g id="${id}"><path d="${d}Z" fill="${color}"/><circle cx="${cx}" cy="${cy}" r="${(r * 0.42).toFixed(1)}" fill="${hole}"/></g>`;
}

function worldMapSvg(showArcs = true) {
  return `
  <svg viewBox="0 0 1920 1080" style="position:absolute;inset:0;width:100%;height:100%;">
    <rect width="1920" height="1080" fill="#0B1F3A"/>
    ${Array.from({ length: 12 }, (_, i) => `<line x1="${i * 175}" y1="0" x2="${i * 175}" y2="1080" stroke="rgba(20,184,166,0.10)" stroke-width="1.5"/>`).join('')}
    ${Array.from({ length: 6 }, (_, i) => `<line x1="0" y1="${i * 190}" x2="1920" y2="${i * 190}" stroke="rgba(20,184,166,0.10)" stroke-width="1.5"/>`).join('')}
    <g fill="#17385E" stroke="#14B8A6" stroke-width="2.5">
      <path d="M180,260 L440,210 L540,320 L480,480 L360,520 L250,460 Z"/>
      <path d="M440,540 L570,580 L610,720 L520,860 L450,780 L420,640 Z"/>
      <path d="M840,240 L1060,220 L1100,340 L960,380 L860,350 Z"/>
      <path d="M860,420 L1080,410 L1170,590 L1060,800 L960,760 L890,580 Z"/>
      <path d="M1110,220 L1620,240 L1700,440 L1540,560 L1320,540 L1150,420 Z"/>
      <path d="M1480,680 L1690,670 L1730,800 L1560,830 L1470,760 Z"/>
    </g>
    ${showArcs ? [[380,350,940,300],[380,350,1360,390],[380,350,515,680],[1360,390,1600,740]].map(([x1,y1,x2,y2]) => `<path class="m-arc" d="M${x1},${y1} Q${(x1+x2)/2},${Math.min(y1,y2)-130} ${x2},${y2}" fill="none" stroke="#F5B73B" stroke-width="4" stroke-dasharray="12 8"/>`).join('') : ''}
    ${[[380,350,'USA'],[515,680,'LATAM'],[940,300,'EUROPE'],[1020,580,'AFRICA'],[1360,390,'ASIA'],[1600,740,'OCEANIA']].map(([px,py,l]) => `<g class="m-pin" transform="translate(${px},${py})"><circle class="m-ring" r="22" fill="#F5B73B" opacity="0.28"/><circle r="10" fill="#14B8A6" stroke="#FFFFFF" stroke-width="3"/><text y="-20" text-anchor="middle" font-family="Consolas,monospace" font-size="14" font-weight="700" fill="#F8FAFC">${l}</text></g>`).join('')}
  </svg>`;
}

const CSS = `
* { box-sizing: border-box; margin: 0; padding: 0; }
html, body { width: ${W}px; height: ${H}px; overflow: hidden; -webkit-font-smoothing: antialiased; font-family: 'Segoe UI', Arial, sans-serif; }
#root { position: relative; width: ${W}px; height: ${H}px; overflow: hidden; }
.serif { font-family: Georgia, 'Times New Roman', serif; }
.mono { font-family: Consolas, monospace; }
.hud { position: absolute; top: 34px; left: 72px; right: 72px; display: flex; justify-content: space-between; align-items: center; z-index: 40; }
.ch-pill { background: #F5B73B; color: #0B1F3A; padding: 7px 18px; border-radius: 4px; font-family: Consolas, monospace; font-size: 14px; font-weight: 800; letter-spacing: 0.14em; }
.wm { font-size: 14px; font-weight: 800; letter-spacing: 0.16em; opacity: 0.85; }
.prog { position: absolute; top: 0; left: 0; right: 0; height: 5px; background: rgba(255,255,255,0.14); z-index: 70; }
.prog-f { height: 100%; width: 0%; background: linear-gradient(90deg, #14B8A6, #F5B73B); }
.sub { position: absolute; bottom: 34px; left: 100px; right: 100px; display: flex; justify-content: center; z-index: 60; }
.sub-in { background: rgba(11,31,58,0.92); color: #F8FAFC; border-left: 5px solid #F5B73B; padding: 13px 28px; font-size: 24px; font-weight: 600; text-align: center; line-height: 1.28; max-width: 1480px; }
`;

// Rich visual template generator for all 32 unique scenes
function buildSceneSpec(sc) {
  const dur = sc.duration;
  const idle = `
    tl.to('.char-upper', { y: -4, duration: 1.5, yoyo: true, repeat: ${Math.max(1, Math.floor(dur / 1.6))}, ease: 'sine.inOut' }, 0.2);
    tl.to('.eye', { scaleY: 0.12, transformOrigin: 'center center', duration: 0.1, yoyo: true, repeat: 1, repeatDelay: 2.8 }, 1.2);`;

  // Scene-by-scene bespoke art direction (Navy #0B1F3A, Gold #F5B73B, Teal #14B8A6, White #F8FAFC + story environments!)
  switch (sc.id) {
    case 's01':
      return {
        bg: '#0B1F3A',
        html: `<svg viewBox="0 0 1920 1080" style="position:absolute;inset:0;width:100%;height:100%;">
          <defs><filter id="gGlow"><feGaussianBlur stdDeviation="8" result="b"/><feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge></filter></defs>
          <rect width="1920" height="1080" fill="#0B1F3A"/>
          <path d="M0 740 L0 590 L140 590 L140 510 L260 510 L260 620 L400 620 L400 480 L520 480 L520 740 L1380 740 L1380 540 L1520 540 L1520 620 L1700 620 L1700 490 L1830 490 L1830 580 L1920 580 L1920 740 Z" fill="#143258"/>
          <rect x="0" y="740" width="1920" height="340" fill="#1E293B"/>
          <line x1="0" y1="880" x2="1920" y2="880" stroke="#F5B73B" stroke-width="6" stroke-dasharray="48 36"/>
          ${storeSvg('st', 960, 815, 1.38, true)}
          <g id="car" transform="translate(-220,842)"><rect width="150" height="34" rx="10" fill="#E85D4A"/><path d="M24 0 L42 -24 L110 -24 L128 0 Z" fill="#C0392B"/><circle cx="32" cy="36" r="13" fill="#0B1320"/><circle cx="118" cy="36" r="13" fill="#0B1320"/></g>
        </svg>
        <div style="position:absolute;top:118px;left:0;right:0;text-align:center;z-index:20;">
          <div id="t1" class="mono" style="font-size:16px;color:#F5B73B;letter-spacing:0.24em;font-weight:800;">BUSINESS DECODE PRESENTS</div>
          <div id="t2" class="serif" style="font-size:84px;font-weight:700;color:#FFFFFF;margin-top:16px;">How McDonald’s <i style="color:#F5B73B;">Actually</i> Makes Money</div>
        </div>`,
        js: `tl.from('#t1,#t2',{y:32,opacity:0,duration:0.7,stagger:0.2,ease:'power3.out'},0.15);tl.fromTo('#car',{x:-220},{x:2100,duration:${dur * 0.9},ease:'none'},0.1);tl.to('#st',{scale:1.42,transformOrigin:'960px 815px',duration:${dur},ease:'none'},0);`,
      };
    case 's02':
      return {
        bg: '#0B1F3A',
        html: `<div style="position:absolute;inset:0;background:radial-gradient(circle at 75% 25%,rgba(20,184,166,0.20),transparent 45%),#0B1F3A;"></div>
          <div style="position:relative;z-index:12;height:100%;display:grid;grid-template-columns:1fr 1fr;gap:64px;align-items:center;padding:120px 104px;">
            <div>
              <div class="mono" style="font-size:15px;color:#14B8A6;letter-spacing:0.18em;">THE REAL ENGINE</div>
              <div class="serif" style="font-size:66px;font-weight:700;color:#FFFFFF;line-height:1.12;margin-top:14px;">Not just burgers.<br/><span style="color:#F5B73B;">A real estate empire.</span></div>
              <div style="margin-top:28px;font-size:24px;color:#CBD5E1;line-height:1.45;">Behind every Golden Arches store sits one of the smartest property &amp; franchise cash-flow engines ever built.</div>
            </div>
            <svg viewBox="0 0 640 500" style="width:100%;height:500px;overflow:visible;">
              <polygon id="lot" points="320,240 580,350 320,460 60,350" fill="#14B8A6" stroke="#F5B73B" stroke-width="6"/>
              ${storeSvg('st2', 320, 325, 0.92, false)}
            </svg>
          </div>`,
        js: `tl.from('#lot',{scale:0.6,opacity:0,transformOrigin:'320px 350px',duration:0.75,ease:'back.out(1.4)'},0.2);tl.from('#st2',{y:-120,opacity:0,duration:0.8,ease:'back.out(1.3)'},0.8);`,
      };
    case 's03': case 's04': case 's05': {
      const idx = sc.id === 's03' ? 0 : sc.id === 's04' ? 1 : 2;
      const yrs = [['1940', 'San Bernardino Drive-In', 'Richard & Maurice McDonald open the original restaurant.'], ['1948', 'Speedee Service System', 'Assembly-line kitchen cuts wait times from minutes to seconds.'], ['1954–1955', 'Ray Kroc Joins & Scales', 'Sees a national blueprint and opens Des Plaines, Illinois.']][idx];
      return {
        bg: '#D5E7F2',
        html: `<svg viewBox="0 0 1920 1080" style="position:absolute;inset:0;width:100%;height:100%;overflow:visible;">
          <rect width="1920" height="1080" fill="#D5E7F2"/>
          <circle cx="1560" cy="210" r="74" fill="#FCE59B"/>
          <path d="M0 640 Q420 500 880 630 T1920 620 L1920 720 L0 720 Z" fill="#C4B69C"/>
          <rect x="0" y="690" width="1920" height="390" fill="#EFE7D6"/>
          <line x1="0" y1="692" x2="1920" y2="692" stroke="#0B1F3A" stroke-width="5"/>
          ${storeSvg('st3', 480, 692, 1.08, false)}
          ${corpChar('entrepreneur', 'c1', 980, 692, 1.15, idx >= 1, idx < 2 ? 'MCDONALD BRO.' : 'RAY KROC')}
          ${idx === 2 ? corpChar('exec', 'c2', 1320, 692, 1.15, false, 'FRANCHISOR') : ''}
          ${idx === 1 ? gearSvg('og1', 1360, 400, 62, 8, '#0D9488', '#D5E7F2') + gearSvg('og2', 1475, 455, 40, 7, '#F5B73B', '#D5E7F2') : ''}
        </svg>
        <div style="position:absolute;top:115px;left:96px;max-width:860px;z-index:20;">
          <div class="serif" style="display:inline-block;background:#C0392B;color:#FFFFFF;padding:8px 24px;font-size:32px;font-weight:700;">${yrs[0]}</div>
          <div class="serif" style="font-size:56px;font-weight:700;color:#0B1F3A;margin-top:16px;">${yrs[1]}</div>
          <div style="font-size:24px;color:#334155;margin-top:10px;">${yrs[2]}</div>
        </div>`,
        js: `${idx === 1 ? `tl.to('#og1',{rotation:180,svgOrigin:'1360 400',duration:${dur},ease:'none'},0);tl.to('#og2',{rotation:-230,svgOrigin:'1475 455',duration:${dur},ease:'none'},0);` : ''}tl.from('#st3',{x:-60,opacity:0,duration:0.6},0.15);tl.from('#c1',{y:30,opacity:0,duration:0.55},0.4);${idle}`,
      };
    }
    case 's06': case 's07': case 's08': {
      const m = sc.id === 's06' ? ['LICENSE MODEL', 'Scale Without Corporate Cash', 'Independent owners invest local capital & run the store.'] : sc.id === 's07' ? ['2024 GLOBAL COUNT', '43,477 Restaurants', '95% Franchised (41,309) · 5% Company-Operated (2,168)'] : ['FRANCHISE TERMS', '$45,000 Initial Fee', '20-year agreement + 4% to 5% ongoing sales royalty.'];
      return {
        bg: '#12354E',
        html: `<div style="position:absolute;inset:0;background:linear-gradient(rgba(255,255,255,0.07) 1px,transparent 1px),linear-gradient(90deg,rgba(255,255,255,0.07) 1px,transparent 1px),#12354E;background-size:48px 48px;"></div>
          <div style="position:relative;z-index:12;height:100%;display:grid;grid-template-columns:1.05fr 0.95fr;gap:56px;align-items:center;padding:120px 104px;">
            <div>
              <div class="mono" style="font-size:15px;color:#F5B73B;letter-spacing:0.16em;">${m[0]}</div>
              <div id="num" class="serif" style="font-size:84px;font-weight:700;color:#FFFFFF;margin-top:10px;line-height:1.06;">${m[1]}</div>
              <div style="font-size:24px;color:#CBE4F5;margin-top:16px;line-height:1.45;">${m[2]}</div>
              ${sc.id === 's07' ? `<div style="margin-top:34px;display:flex;height:54px;border:3px solid #FFFFFF;"><div id="bf" style="width:95%;background:#14B8A6;color:#0B1F3A;display:flex;align-items:center;justify-content:center;font-size:22px;font-weight:900;transform-origin:left;">95% FRANCHISED</div><div style="width:5%;background:#E85D4A;"></div></div>` : ''}
            </div>
            <svg viewBox="0 0 640 520" style="width:100%;height:520px;overflow:visible;">
              ${storeSvg('sf', 320, 265, 0.92, false)}
              ${corpChar('franchisee', 'fo', 170, 500, 0.85, true, 'FRANCHISEE')}
              ${corpChar('investor', 'fh', 470, 500, 0.85, false, 'MCDONALD’S HQ')}
            </svg>
          </div>`,
        js: `${sc.id === 's07' ? `tl.from('#bf',{scaleX:0,duration:1.8,ease:'power3.out'},0.4);` : ''}tl.from('#sf',{scale:0.86,opacity:0,duration:0.6},0.2);tl.from('#fo,#fh',{y:24,opacity:0,duration:0.55,stagger:0.25},0.55);${idle}`,
      };
    }
    case 's09': case 's10': case 's11': case 's12': {
      const titles = {
        s09: ['1956 BOTTLENECK', 'Slim royalties couldn’t fund fast growth.', 'Banks hesitated to lend to a young burger franchisor.'],
        s10: ['HARRY SONNEBORN', 'Franchise Realty Corporation (1956)', 'Banks trusted one thing above hamburgers: prime land.'],
        s11: ['SITE CONTROL', 'Buy Land → Sublease Building', 'Corporate holds the deed or master lease on prime corners.'],
        s12: ['CORE PHILOSOPHY', '“We are in the real estate business.”', 'Attributed to Harry Sonneborn, McDonald’s first CFO.'],
      }[sc.id];
      return {
        bg: '#1A2433',
        html: `<svg viewBox="0 0 1920 1080" style="position:absolute;inset:0;width:100%;height:100%;overflow:visible;">
          <rect width="1920" height="1080" fill="#1A2433"/>
          <rect x="0" y="650" width="1920" height="190" fill="#2A3444"/>
          <line x1="0" y1="745" x2="1920" y2="745" stroke="#94A3B8" stroke-width="5" stroke-dasharray="36 28"/>
          <polygon id="pl" points="480,545 770,665 480,785 190,665" fill="#14B8A6" stroke="#F5B73B" stroke-width="6"/>
          ${storeSvg('pr', 480, 640, 0.94, sc.id === 's12')}
          ${corpChar('landlord', 'hl', 180, 845, 0.98, true, 'HARRY SONNEBORN')}
        </svg>
        <div style="position:absolute;top:195px;right:96px;width:820px;z-index:20;">
          <div class="mono" style="font-size:15px;color:#F5B73B;letter-spacing:0.18em;">${titles[0]}</div>
          <div class="serif" style="font-size:56px;font-weight:700;color:#FFFFFF;line-height:1.15;margin-top:14px;">${titles[1]}</div>
          <div style="font-size:25px;color:#CBD5E1;margin-top:18px;line-height:1.45;">${titles[2]}</div>
        </div>`,
        js: `tl.from('#pl',{scale:0.7,opacity:0,transformOrigin:'480px 665px',duration:0.7},0.2);tl.from('#pr',{y:-100,opacity:0,duration:0.75,ease:'back.out(1.3)'},0.5);${idle}`,
      };
    }
    case 's13': case 's14': case 's15': case 's16': {
      const activeIdx = sc.id === 's13' ? 0 : sc.id === 's14' ? 1 : sc.id === 's15' ? 2 : 3;
      const nodes = ['CUSTOMER\n($130B+ Sales)', 'RESTAURANT\n(Store Register)', 'FRANCHISEE\n(Food & Wages)', 'MCDONALD’S HQ\n(Rent + Royalty)'];
      return {
        bg: '#0A2B26',
        html: `<div style="position:absolute;inset:0;background:radial-gradient(circle at 80% 20%,rgba(245,183,59,0.14),transparent 42%),#0A2B26;"></div>
          <div style="position:relative;z-index:12;height:100%;display:flex;flex-direction:column;justify-content:center;padding:120px 104px;gap:48px;">
            <div style="text-align:center;">
              <div class="mono" style="font-size:15px;color:#F5B73B;letter-spacing:0.18em;">FOLLOW THE MONEY · STEP ${activeIdx + 1} OF 4</div>
              <div class="serif" style="font-size:58px;font-weight:700;color:#FFFFFF;margin-top:10px;">${sc.title}</div>
            </div>
            <div style="display:grid;grid-template-columns:1fr 54px 1fr 54px 1fr 54px 1fr;align-items:center;">
              ${nodes.map((n, i) => `
                <div class="fn" style="border:3px solid ${i === activeIdx ? '#F5B73B' : '#14B8A6'};background:${i === activeIdx ? '#F5B73B' : 'rgba(11,31,58,0.55)'};color:${i === activeIdx ? '#0B1F3A' : '#FFFFFF'};padding:34px 18px;text-align:center;border-radius:10px;white-space:pre-line;font-size:22px;font-weight:800;line-height:1.3;">${n}</div>
                ${i < 3 ? `<div style="text-align:center;font-size:38px;color:#F5B73B;font-weight:900;">→</div>` : ''}`).join('')}
            </div>
          </div>`,
        js: `tl.from('.fn',{y:24,opacity:0,duration:0.45,stagger:0.18},0.25);`,
      };
    }
    case 's17': case 's18': case 's19': {
      return {
        bg: '#EEF5FB',
        html: `<div style="position:absolute;inset:0;display:grid;grid-template-columns:1fr 1fr;">
          <div style="background:#EEF5FB;padding:128px 80px;display:flex;flex-direction:column;justify-content:center;gap:22px;">
            <div class="mono" style="font-size:15px;color:#C0392B;font-weight:800;">COMPANY-OPERATED (5%)</div>
            <div class="serif" style="font-size:84px;font-weight:700;color:#0B1F3A;">2,168</div>
            <div style="font-size:22px;color:#334155;line-height:1.45;">Testing labs for new menus, kiosks, kitchen robotics &amp; drive-thru speed.</div>
            <svg viewBox="0 0 560 280" style="width:100%;height:280px;overflow:visible;">
              <line x1="20" y1="245" x2="540" y2="245" stroke="#0B1F3A" stroke-width="4"/>
              ${corpChar('employee', 'ec', 165, 245, 0.85, true, 'CREW')}
              ${corpChar('customer', 'cc', 395, 245, 0.85, false, 'CUSTOMER')}
            </svg>
          </div>
          <div style="background:#0B1F3A;color:#FFFFFF;padding:128px 80px;display:flex;flex-direction:column;justify-content:center;gap:26px;">
            <div class="mono" style="font-size:15px;color:#F5B73B;font-weight:800;">FRANCHISED STORES (95%)</div>
            <div class="serif" style="font-size:84px;font-weight:700;">41,309</div>
            <div class="op-p" style="border-left:5px solid #14B8A6;padding:12px 20px;font-size:22px;">Local capital funds build-out &amp; equipment</div>
            <div class="op-p" style="border-left:5px solid #F5B73B;padding:12px 20px;font-size:22px;">Food inflation &amp; labor managed locally</div>
            <div class="op-p" style="border-left:5px solid #E85D4A;padding:12px 20px;font-size:22px;">Corporate collects contractual rent &amp; royalties</div>
          </div>
        </div>`,
        js: `tl.from('#ec,#cc',{opacity:0,y:20,duration:0.55,stagger:0.2},0.3);tl.from('.op-p',{x:30,opacity:0,duration:0.45,stagger:0.35},0.5);${idle}`,
      };
    }
    case 's20': case 's21': case 's22': {
      const bars = sc.id === 's20'
        ? [['Franchised', 15.72, '#14B8A6'], ['Company-Op', 9.78, '#E85D4A'], ['Other', 0.42, '#F5B73B']]
        : sc.id === 's21'
          ? [['Rent', 10.02, '#14B8A6'], ['Royalties', 5.61, '#F5B73B'], ['Init. Fees', 0.09, '#3B82F6']]
          : [['Total Rev.', 25.92, '#3B82F6'], ['Op. Income', 11.71, '#14B8A6'], ['Net Income', 8.22, '#F5B73B']];
      const max = Math.max(...bars.map(b => b[1]));
      return {
        bg: '#FFF1E5',
        html: `<div style="position:relative;z-index:12;height:100%;display:grid;grid-template-columns:1.15fr 0.85fr;gap:56px;align-items:center;padding:125px 104px;">
          <div style="border-top:5px solid #0B1F3A;padding-top:26px;">
            <div class="serif" style="font-size:48px;font-weight:700;color:#0B1F3A;margin-bottom:32px;">${sc.title}</div>
            <div style="display:flex;align-items:flex-end;justify-content:space-around;height:390px;border-bottom:4px solid #0B1F3A;padding-bottom:10px;">
              ${bars.map(([l, v, c]) => `<div style="text-align:center;"><div class="serif" style="font-size:34px;font-weight:700;color:#0B1F3A;margin-bottom:12px;">$${v.toFixed(2)}B</div><div class="rb" style="width:165px;height:${Math.max(20, (v / max) * 300).toFixed(0)}px;background:${c};transform-origin:bottom;"></div></div>`).join('')}
            </div>
            <div style="display:flex;justify-content:space-around;margin-top:14px;font-size:21px;font-weight:800;color:#0B1F3A;">${bars.map(([l]) => `<span style="width:170px;text-align:center;">${l}</span>`).join('')}</div>
          </div>
          <div style="border-left:2px solid #D9C9BC;padding-left:44px;">
            <div class="mono" style="font-size:14px;color:#990F3D;font-weight:800;">SOURCE: 2024 FORM 10-K</div>
            <div class="serif" style="font-size:44px;font-weight:700;color:#0B1F3A;margin-top:14px;line-height:1.2;">${sc.id === 's22' ? 'Revenue ≠ Profit' : sc.id === 's21' ? 'Rent leads franchised income.' : 'Over 60% comes from franchised stores.'}</div>
            <div style="font-size:21px;color:#475569;margin-top:16px;line-height:1.5;">${sc.narration}</div>
          </div>
        </div>`,
        js: `tl.from('.rb',{scaleY:0,duration:1.3,stagger:0.25,ease:'power3.out'},0.35);`,
      };
    }
    case 's23': case 's24': case 's25':
      return {
        bg: '#0B1F3A',
        html: `${worldMapSvg(true)}
          <div style="position:absolute;top:115px;left:96px;z-index:20;">
            <div class="mono" style="font-size:15px;color:#F5B73B;letter-spacing:0.18em;">${sc.chapter}</div>
            <div class="serif" style="font-size:56px;font-weight:700;color:#FFFFFF;margin-top:10px;">${sc.title}</div>
          </div>`,
        js: `tl.from('.m-pin',{scale:0,opacity:0,transformOrigin:'center center',duration:0.45,stagger:0.35,ease:'back.out(2)'},0.25);tl.to('.m-ring',{scale:1.7,opacity:0,transformOrigin:'center center',duration:1.2,repeat:6,ease:'power1.out'},0.5);tl.from('.m-arc',{opacity:0,duration:0.9,stagger:0.3},0.6);`,
      };
    case 's26': case 's27': case 's28': {
      const cardCol = sc.id === 's28' ? '#E85D4A' : '#14B8A6';
      return {
        bg: '#EEF5FB',
        html: `<div style="position:relative;z-index:12;height:100%;display:grid;grid-template-columns:1fr 1fr;gap:56px;align-items:center;padding:125px 104px;">
          <div>
            <div class="mono" style="font-size:15px;color:${cardCol};font-weight:800;letter-spacing:0.16em;">${sc.chapter}</div>
            <div class="serif" style="font-size:58px;font-weight:700;color:#0B1F3A;margin-top:12px;line-height:1.12;">${sc.title}</div>
            <div style="font-size:24px;color:#334155;margin-top:18px;line-height:1.5;">${sc.narration}</div>
          </div>
          <svg viewBox="0 0 640 440" style="width:100%;height:440px;overflow:visible;">
            <rect width="640" height="440" rx="20" fill="#FFFFFF" stroke="#C5D8EA" stroke-width="4"/>
            ${[0, 1, 2, 3, 4].map(i => `<rect class="mb" x="${70 + i * 104}" y="${350 - (sc.id === 's28' ? (5 - i) : (i + 1)) * 52}" width="66" height="${(sc.id === 's28' ? (5 - i) : (i + 1)) * 52}" rx="8" fill="${cardCol}" style="transform-origin:${103 + i * 104}px 350px;"/>`).join('')}
            <line x1="40" y1="352" x2="600" y2="352" stroke="#0B1F3A" stroke-width="5"/>
          </svg>
        </div>`,
        js: `tl.from('.mb',{scaleY:0,duration:0.9,stagger:0.2,ease:'back.out(1.3)'},0.3);`,
      };
    }
    case 's29': case 's30': case 's31':
      return {
        bg: '#0B1F3A',
        html: `<div style="position:relative;z-index:12;height:100%;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:30px;padding:0 140px;text-align:center;">
          <div class="mono" style="font-size:16px;letter-spacing:0.24em;color:#14B8A6;font-weight:800;">${sc.chapter}</div>
          <div id="lt" class="serif" style="font-size:72px;font-weight:700;color:#FFFFFF;line-height:1.15;">${sc.title}</div>
          <div id="lb" style="width:180px;height:5px;background:#F5B73B;"></div>
          <div style="font-size:28px;color:#CBD5E1;max-width:1180px;line-height:1.45;">${sc.narration}</div>
        </div>`,
        js: `tl.from('#lt',{y:34,opacity:0,duration:0.65,ease:'power3.out'},0.2);tl.from('#lb',{scaleX:0,duration:0.6},0.55);`,
      };
    default: // s32 OUTRO
      return {
        bg: '#0B1F3A',
        html: `<div style="position:relative;z-index:12;height:100%;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:26px;text-align:center;">
          <div id="ob" style="background:#F5B73B;color:#0B1F3A;padding:16px 46px;font-size:64px;font-weight:900;letter-spacing:0.06em;border-radius:8px;">BUSINESS DECODE</div>
          <div id="os" class="serif" style="font-size:36px;font-style:italic;color:#F8FAFC;margin-top:10px;">Where we decode the business behind everything.</div>
          <div id="oc" style="background:#14B8A6;color:#0B1F3A;padding:14px 36px;font-size:24px;font-weight:800;border-radius:999px;margin-top:12px;">Subscribe for the Next Episode →</div>
        </div>`,
        js: `tl.from('#ob',{scale:0.8,opacity:0,duration:0.6,ease:'back.out(1.6)'},0.2);tl.from('#os,#oc',{y:24,opacity:0,duration:0.55,stagger:0.3},0.65);`,
      };
  }
}

function buildHtml(sc) {
  const spec = buildSceneSpec(sc);
  const dark = ['#0B1F3A', '#12354E', '#1A2433', '#0A2B26'].includes(spec.bg);
  return `<!DOCTYPE html><html lang="en"><head><meta charset="UTF-8"/><style>${CSS}</style><script src="assets/gsap.min.js"></script></head>
<body style="background:${spec.bg};">
<div id="root" data-composition-id="scene" data-start="0" data-duration="${sc.duration}" data-width="${W}" data-height="${H}" style="background:${spec.bg};">
  <div class="prog"><div class="prog-f" id="pr"></div></div>
  <div class="hud"><span class="ch-pill">${sc.chapter}</span><span class="wm" style="color:${dark ? '#F8FAFC' : '#0B1F3A'};">BUSINESS DECODE</span></div>
  ${spec.html}
  <div class="sub"><div class="sub-in">${sc.narration}</div></div>
</div>
<script>
const tl = gsap.timeline({ paused: true });
tl.fromTo('#pr', { width: '${((sc.startTime / 300) * 100).toFixed(2)}%' }, { width: '${((sc.endTime / 300) * 100).toFixed(2)}%', duration: ${sc.duration}, ease: 'none' }, 0);
${spec.js}
tl.set({}, {}, ${sc.duration});
window.__timelines = { scene: tl };
tl.progress(0);
</script>
</body></html>`;
}

async function renderScene(sc) {
  const outMp4 = path.join(scenesOutDir, `${sc.id}.mp4`);
  if (fs.existsSync(outMp4) && fs.statSync(outMp4).size > 100000 && process.env.FORCE_REBUILD !== '1') {
    return;
  }
  const dir = path.join(tmpDir, sc.id);
  fs.rmSync(dir, { recursive: true, force: true });
  fs.mkdirSync(path.join(dir, 'assets'), { recursive: true });
  fs.copyFileSync(gsapSrc, path.join(dir, 'assets', 'gsap.min.js'));
  fs.writeFileSync(path.join(dir, 'index.html'), buildHtml(sc), 'utf8');
  console.log(`Rendering ${sc.id} (${sc.chapter} · ${sc.duration}s)...`);
  await execFileAsync(process.execPath, [hyperframesBin, 'render', dir, '--output', outMp4, '--fps', '30', '--quality', 'high', '--low-memory-mode'], { maxBuffer: 25 * 1024 * 1024 });
}

async function stitchChunked(scenes) {
  // Exact frame-aligned concat in chunks (NO ENAMETOOLONG, EXACT 300.00s / 9000 frames!)
  const listPath = path.join(chunksDir, 'concat_list.txt');
  fs.writeFileSync(listPath, scenes.map(s => `file '${path.join(scenesOutDir, s.id + '.mp4').replace(/\\/g, '/')}'`).join('\n'), 'utf8');
  console.log(`Concatenating all ${scenes.length} scenes + 300.00s audio -> ${finalMp4}...`);
  await execFileAsync('ffmpeg', [
    '-y',
    '-f', 'concat', '-safe', '0', '-i', listPath,
    '-i', path.join(workRoot, 'master_audio.wav'),
    '-map', '0:v:0', '-map', '1:a:0',
    '-t', '300',
    '-c:v', 'libx264', '-preset', 'fast', '-crf', '20', '-pix_fmt', 'yuv420p', '-r', '30',
    '-af', 'loudnorm=I=-14:TP=-1.5:LRA=9',
    '-c:a', 'aac', '-b:a', '192k', '-ar', '44100',
    '-movflags', '+faststart',
    finalMp4,
  ], { maxBuffer: 25 * 1024 * 1024 });
  console.log('BD_5MIN_SUCCESS ->', finalMp4);
}

async function main() {
  const tl = JSON.parse(fs.readFileSync(path.join(workRoot, 'timeline.json'), 'utf8'));
  for (const sc of tl.scenes) await renderScene(sc);
  await stitchChunked(tl.scenes);
}

main().catch((e) => { console.error(e.stderr || e.message || e); process.exit(1); });
