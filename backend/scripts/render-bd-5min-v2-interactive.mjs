#!/usr/bin/env node
/**
 * Business Decode — 5-Minute Interactive 2D Animated Documentary v2 (1920x1080 @ 30fps, EXACT 300.00s / 9000 frames)
 * UPGRADE FROM v1:
 *   - ZERO identical repeated 3-scene templates! ALL 32 SCENES have unique choreography & visual storytelling.
 *   - REAL continuous multi-beat SVG + AE kinetic animation synced to voiceover timestamps (NO static slides!).
 *   - Phrase-by-phrase animated kinetic subtitles with gold keyword highlights (max 2 lines, synced to narration!).
 *   - Rotating gears (svgOrigin locked), moving conveyor boxes, articulated robot arm, moving cars/trucks,
 *     coins gliding along curved Bezier pipes, drawing contract signature, pie/waterfall/dual-line/bar charts,
 *     branching franchise tree, tilting risk balance scale, rotating flywheel, pulsing world flight arcs!
 *   - Reuses verified dry 300.00s master_audio.wav (leaves v1 MP4 untouched!).
 *
 * Output: backend/uploads/shorts/business-decode-mcdonalds-5min-v2-1080p.mp4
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
const v2Root = path.resolve(backendRoot, 'uploads/shorts/business-decode-5min-mcd-v2');
const scenesOutDir = path.join(v2Root, 'scenes');
const tmpDir = path.join(v2Root, '_hf_tmp');
const finalMp4 = path.resolve(backendRoot, 'uploads/shorts/business-decode-mcdonalds-5min-v2-1080p.mp4');
const hyperframesBin = path.resolve(backendRoot, 'node_modules/hyperframes/bin/hyperframes.mjs');
const gsapSrc = path.resolve(backendRoot, 'node_modules/hyperframes/dist/vendor/npm/gsap@3.15.0/dist/gsap.min.js');

fs.mkdirSync(scenesOutDir, { recursive: true });
fs.mkdirSync(tmpDir, { recursive: true });

const W = 1920, H = 1080;

// ---- Reusable SVG Building Blocks (all grounded, clean corporate-editorial style!) ----
function corpChar(role, id, x, y, scale = 1, pointing = false, label = '') {
  const m = {
    entrepreneur: { suit: '#0B1F3A', tie: '#F5B73B', skin: '#F1C59E', hair: '#2A1F1B', hat: false },
    exec: { suit: '#1E3A5F', tie: '#E85D4A', skin: '#EBC098', hair: '#3B2F2F', hat: false },
    franchisee: { suit: '#0D9488', tie: '#F5B73B', skin: '#E5B187', hair: '#1F2937', hat: false },
    employee: { suit: '#C0392B', tie: '#F5B73B', skin: '#EAB68E', hair: '#222222', hat: true },
    customer: { suit: '#2B6CB0', tie: '#FFFFFF', skin: '#EDBD96', hair: '#1E293B', hat: false },
    investor: { suit: '#143258', tie: '#14B8A6', skin: '#F2C9A5', hair: '#4B5563', hat: false },
    landlord: { suit: '#2C3E50', tie: '#F5B73B', skin: '#E8B892', hair: '#374151', hat: false },
    analyst: { suit: '#334155', tie: '#14B8A6', skin: '#EDBD96', hair: '#27272A', hat: false },
  }[role] || { suit: '#1E3A5F', tie: '#F5B73B', skin: '#F1C59E', hair: '#2A1F1B', hat: false };
  const rArm = pointing ? -58 : 12;
  return `<g id="${id}" transform="translate(${x},${y}) scale(${scale})">
    <ellipse cx="0" cy="4" rx="46" ry="9" fill="rgba(11,31,58,0.18)"/>
    <path d="M-26 -110 L-24 -6 L-6 -6 L-2 -110 Z" fill="#0F172A"/>
    <path d="M2 -110 L6 -6 L24 -6 L26 -110 Z" fill="#0F172A"/>
    <path d="M-28 -8 L-4 -8 L-4 2 L-32 2 Z" fill="#0B1320"/>
    <path d="M4 -8 L28 -8 L32 2 L4 2 Z" fill="#0B1320"/>
    <g class="c-up">
      <g class="c-al" transform="translate(-38,-198) rotate(14)"><rect x="-10" y="0" width="20" height="78" rx="9" fill="${m.suit}"/><circle cx="0" cy="82" r="10" fill="${m.skin}"/></g>
      <path d="M-40 -206 C-42 -214,42 -214,40 -206 L32 -106 L-32 -106 Z" fill="${m.suit}"/>
      <polygon points="-14,-210 14,-210 0,-156" fill="#FFFFFF"/>
      <polygon points="-5,-200 5,-200 7,-148 0,-138 -7,-148" fill="${m.tie}"/>
      <g class="c-ar" transform="translate(38,-198) rotate(${rArm})"><rect x="-10" y="0" width="20" height="78" rx="9" fill="${m.suit}"/><circle cx="0" cy="82" r="10" fill="${m.skin}"/></g>
      <rect x="-10" y="-232" width="20" height="26" rx="6" fill="${m.skin}"/>
      <ellipse cx="0" cy="-254" rx="28" ry="33" fill="${m.skin}"/>
      ${m.hat ? `<path d="M-32 -266 C-32 -302,32 -302,32 -266 Z" fill="#F5B73B"/><rect x="-36" y="-268" width="72" height="9" rx="4" fill="#C98A1A"/>` : `<path d="M-28 -256 C-30 -296,30 -296,28 -256 C18 -276,-16 -278,-28 -256 Z" fill="${m.hair}"/>`}
      <ellipse class="c-eye" cx="-9" cy="-254" rx="3.2" ry="4" fill="#0F172A"/>
      <ellipse class="c-eye" cx="9" cy="-254" rx="3.2" ry="4" fill="#0F172A"/>
      <path d="M-8 -237 Q0 -231 8 -237" fill="none" stroke="#8D5A44" stroke-width="2.8" stroke-linecap="round"/>
    </g>
    ${label ? `<rect x="-74" y="14" width="148" height="26" rx="4" fill="#0B1F3A"/><text x="0" y="32" text-anchor="middle" font-family="Segoe UI,sans-serif" font-size="12" font-weight="800" fill="#F8FAFC">${label}</text>` : ''}
  </g>`;
}

function storeSvg(id, x, y, scale = 1, glow = false) {
  return `<g id="${id}" transform="translate(${x},${y}) scale(${scale})">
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

function burgerSvg(id, x, y, scale = 1) {
  return `<g id="${id}" transform="translate(${x},${y}) scale(${scale})">
    <path d="M-56 0 C-56 -48,56 -48,56 0 Z" fill="#F5B73B" stroke="#0B1F3A" stroke-width="4"/>
    <circle cx="-18" cy="-22" r="3" fill="#FFF7E0"/><circle cx="8" cy="-28" r="3" fill="#FFF7E0"/><circle cx="24" cy="-14" r="3" fill="#FFF7E0"/>
    <rect x="-60" y="0" width="120" height="12" rx="6" fill="#14B8A6" stroke="#0B1F3A" stroke-width="3.5"/>
    <rect x="-62" y="12" width="124" height="16" rx="7" fill="#6F3E28" stroke="#0B1F3A" stroke-width="3.5"/>
    <path d="M-56 28 L56 28 C56 44,-56 44,-56 28 Z" fill="#F5B73B" stroke="#0B1F3A" stroke-width="4"/>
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

function coinSvg(cls, x, y, r = 18) {
  return `<g class="${cls}" transform="translate(${x},${y})"><circle r="${r}" fill="#F5B73B" stroke="#0B1F3A" stroke-width="3"/><text y="${r * 0.35}" text-anchor="middle" font-family="Segoe UI,sans-serif" font-size="${r * 1.15}" font-weight="900" fill="#0B1F3A">$</text></g>`;
}

// Split narration into crisp kinetic caption phrases (max ~46 chars each) synced evenly to voiceWindow!
function buildPhraseCues(sc) {
  const words = sc.narration.split(/\s+/).filter(Boolean);
  const phrases = [];
  let cur = '';
  for (const w of words) {
    if (cur && (cur + ' ' + w).length > 46) {
      phrases.push(cur);
      cur = w;
    } else {
      cur = cur ? cur + ' ' + w : w;
    }
  }
  if (cur) phrases.push(cur);
  const vStart = Math.max(0.15, sc.voiceStart - sc.startTime);
  const vDur = Math.max(1.5, Math.min(sc.duration - 0.3, sc.voiceEnd - sc.startTime) - vStart);
  const per = vDur / Math.max(1, phrases.length);
  return phrases.map((text, i) => ({
    t: Number((vStart + i * per).toFixed(2)),
    text: text.replace(/(\$[0-9,.]+[BMK+]?|[0-9,]+%?|\b1940\b|\b1948\b|\b1954\b|\b1955\b|\b1956\b|\b2024\b|real estate|Golden Arches|Business Decode|rent|royalties|profit|revenue)/gi, '<b>$1</b>'),
  }));
}

function captionAnimJs(cues) {
  return cues.map((c, i) => i === 0
    ? `tl.call(()=>{const e=document.getElementById('cap-tx');if(e)e.innerHTML=${JSON.stringify(c.text)};},null,0);`
    : `tl.to('#cap-box',{opacity:0,y:8,duration:0.12,ease:'power2.in'},${Math.max(0, c.t - 0.12).toFixed(2)});
       tl.call(()=>{const e=document.getElementById('cap-tx');if(e)e.innerHTML=${JSON.stringify(c.text)};},null,${c.t.toFixed(2)});
       tl.to('#cap-box',{opacity:1,y:0,duration:0.20,ease:'power3.out'},${(c.t + 0.01).toFixed(2)});`
  ).join('\n');
}

const CSS = `
* { box-sizing: border-box; margin: 0; padding: 0; }
html, body { width: ${W}px; height: ${H}px; overflow: hidden; -webkit-font-smoothing: antialiased; font-family: 'Segoe UI', Arial, sans-serif; }
#root { position: relative; width: ${W}px; height: ${H}px; overflow: hidden; }
.serif { font-family: Georgia, 'Times New Roman', serif; }
.mono { font-family: Consolas, monospace; }
.hud { position: absolute; top: 32px; left: 68px; right: 68px; display: flex; justify-content: space-between; align-items: center; z-index: 40; }
.ch-pill { background: #F5B73B; color: #0B1F3A; padding: 7px 18px; border-radius: 4px; font-family: Consolas, monospace; font-size: 13.5px; font-weight: 800; letter-spacing: 0.14em; }
.wm { font-size: 13.5px; font-weight: 800; letter-spacing: 0.16em; opacity: 0.88; }
.prog { position: absolute; top: 0; left: 0; right: 0; height: 5px; background: rgba(255,255,255,0.14); z-index: 70; }
.prog-f { height: 100%; width: 0%; background: linear-gradient(90deg, #14B8A6, #F5B73B); }
.sub { position: absolute; bottom: 32px; left: 96px; right: 96px; display: flex; justify-content: center; z-index: 65; }
.sub-in { background: rgba(11,31,58,0.93); color: #F8FAFC; border-left: 5px solid #F5B73B; padding: 12px 28px; font-size: 26px; font-weight: 600; text-align: center; line-height: 1.26; max-width: 1280px; border-radius: 4px; box-shadow: 0 12px 30px rgba(0,0,0,0.28); }
.sub-in b { color: #F5B73B; font-weight: 800; }
.mask { overflow: hidden; display: inline-block; }
`;

function charIdle(dur) {
  return `
    tl.to('.c-up',{y:-5,duration:1.4,yoyo:true,repeat:${Math.max(1, Math.floor(dur / 1.5))},ease:'sine.inOut'},0.15);
    tl.to('.c-eye',{scaleY:0.12,transformOrigin:'center center',duration:0.1,yoyo:true,repeat:1,repeatDelay:2.4},1.1);
    tl.to('.c-ar',{rotation:'-=12',duration:0.9,yoyo:true,repeat:${Math.max(1, Math.floor(dur / 1.1))},ease:'sine.inOut'},0.4);`;
}

// =========================================================================
// 32 COMPLETELY UNIQUE, DYNAMIC, AUDIO-SYNCED SCENES!
// =========================================================================
function getScene(sc) {
  const dur = sc.duration;
  const f = (r) => (dur * r).toFixed(2);

  switch (sc.id) {
    case 's01': // Dusk Highway Opening + Moving Car + Kinetic Title
      return {
        bg: '#0B1F3A', dark: true,
        html: `<svg id="cam" viewBox="0 0 1920 1080" style="position:absolute;inset:0;width:100%;height:100%;">
          <defs><filter id="gGlow"><feGaussianBlur stdDeviation="10" result="b"/><feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge></filter></defs>
          <rect width="1920" height="1080" fill="#0B1F3A"/>
          <path d="M0 740 L0 590 L140 590 L140 510 L260 510 L260 620 L400 620 L400 470 L520 470 L520 740 L1380 740 L1380 540 L1520 540 L1520 620 L1700 620 L1700 490 L1830 490 L1830 580 L1920 580 L1920 740 Z" fill="#143258"/>
          <rect x="0" y="740" width="1920" height="340" fill="#1E293B"/>
          <line id="road-dash" x1="0" y1="885" x2="2200" y2="885" stroke="#F5B73B" stroke-width="6" stroke-dasharray="50 38"/>
          ${storeSvg('st1', 960, 818, 1.38, true)}
          <g id="car1" transform="translate(-260,842)"><rect width="165" height="38" rx="10" fill="#E85D4A"/><path d="M24 0 L44 -26 L116 -26 L138 0 Z" fill="#C0392B"/><rect x="48" y="-20" width="60" height="18" rx="4" fill="#FFE9A8"/><polygon points="165,12 270,-4 270,38 165,32" fill="#FFE9A8" opacity="0.28"/><circle cx="34" cy="40" r="14" fill="#0B1320"/><circle cx="132" cy="40" r="14" fill="#0B1320"/></g>
          <g id="car2" transform="translate(2100,900) scale(-1,1)"><rect width="150" height="34" rx="10" fill="#14B8A6"/><path d="M24 0 L42 -22 L106 -22 L124 0 Z" fill="#0D9488"/><circle cx="32" cy="36" r="13" fill="#0B1320"/><circle cx="118" cy="36" r="13" fill="#0B1320"/></g>
        </svg>
        <div style="position:absolute;top:118px;left:0;right:0;text-align:center;z-index:20;">
          <div id="k1" class="mono" style="font-size:16px;color:#F5B73B;letter-spacing:0.26em;font-weight:800;">BUSINESS DECODE · EPISODE 01</div>
          <div id="t1" class="serif" style="font-size:84px;font-weight:700;color:#FFFFFF;margin-top:14px;">Millions Buy the <i style="color:#F5B73B;">Burgers.</i></div>
        </div>`,
        js: `tl.from('#k1',{y:24,opacity:0,duration:0.45},0.1);tl.from('#t1',{y:44,opacity:0,duration:0.65,ease:'power3.out'},0.35);
             tl.fromTo('#car1',{x:-260},{x:2200,duration:4.8,ease:'none'},0.1);tl.fromTo('#car2',{x:2100},{x:-260,duration:5.2,ease:'none'},0.6);
             tl.to('#cam',{scale:1.06,transformOrigin:'center 70%',duration:${dur},ease:'none'},0);`,
      };

    case 's02': // Flip Reveal: Burger -> Property Deed Lot + "$10B+ RENT" Stamp
      return {
        bg: '#0B1F3A', dark: true,
        html: `<div style="position:absolute;inset:0;background:radial-gradient(circle at 75% 30%,rgba(245,183,59,0.22),transparent 45%),#0B1F3A;"></div>
          <div style="position:relative;z-index:12;height:100%;display:grid;grid-template-columns:1fr 1fr;gap:48px;align-items:center;padding:120px 104px;">
            <div>
              <div id="b2-a" class="serif" style="font-size:66px;font-weight:700;color:#FFFFFF;line-height:1.12;">You think it’s<br/><span style="color:#E85D4A;text-decoration:line-through;">fast food.</span></div>
              <div id="b2-b" class="serif" style="font-size:66px;font-weight:700;color:#F5B73B;line-height:1.12;margin-top:26px;">It’s a Real Estate Empire.</div>
              <div id="b2-st" style="display:inline-block;margin-top:34px;background:#14B8A6;color:#0B1F3A;font-size:32px;font-weight:900;padding:14px 32px;border-radius:8px;transform:rotate(-3deg);">~$10.02B / YR IN RENT</div>
            </div>
            <svg viewBox="0 0 640 520" style="width:100%;height:520px;overflow:visible;">
              ${burgerSvg('b2-bg', 320, 220, 2.2)}
              <g id="b2-em" opacity="0">
                <polygon points="320,250 590,365 320,480 50,365" fill="#14B8A6" stroke="#F5B73B" stroke-width="8"/>
                ${storeSvg('b2-store', 320, 340, 0.96, false)}
              </g>
            </svg>
          </div>`,
        js: `tl.from('#b2-a',{x:-40,opacity:0,duration:0.55},0.15);tl.from('#b2-bg',{scale:0.5,opacity:0,duration:0.6,ease:'back.out(1.7)'},0.3);
             tl.to('#b2-bg',{scale:0.3,y:-120,opacity:0,duration:0.55,ease:'power2.in'},2.8);
             tl.fromTo('#b2-em',{scale:0.6,opacity:0,transformOrigin:'320px 365px'},{scale:1,opacity:1,duration:0.7,ease:'back.out(1.4)'},3.2);
             tl.from('#b2-b',{y:34,opacity:0,duration:0.6},3.6);tl.from('#b2-st',{scale:1.6,rotation:10,opacity:0,duration:0.45,ease:'back.out(1.8)'},5.0);`,
      };

    case 's03': // 1940 California Desert + Rolling Vintage Car + Walking Brothers
      return {
        bg: '#CDE4F2', dark: false,
        html: `<svg viewBox="0 0 1920 1080" style="position:absolute;inset:0;width:100%;height:100%;overflow:visible;">
          <rect width="1920" height="1080" fill="#CDE4F2"/><circle cx="1520" cy="210" r="80" fill="#FCE59B"/>
          <path d="M0 640 Q420 490 920 630 T1920 600 L1920 740 L0 740 Z" fill="#C7B89B"/>
          <rect x="0" y="690" width="1920" height="390" fill="#EFE7D6"/><line x1="0" y1="692" x2="1920" y2="692" stroke="#0B1F3A" stroke-width="5"/>
          ${storeSvg('s3-st', 460, 692, 1.08, false)}
          <g id="s3-vcar" transform="translate(1980,745)"><rect width="190" height="44" rx="14" fill="#C0392B"/><path d="M30 0 L54 -34 L142 -34 L166 0 Z" fill="#922B21"/><circle cx="40" cy="46" r="16" fill="#182230"/><circle cx="150" cy="46" r="16" fill="#182230"/></g>
          ${corpChar('entrepreneur', 's3-b1', 960, 692, 1.08, true, 'RICHARD')}
          ${corpChar('exec', 's3-b2', 1180, 692, 1.08, false, 'MAURICE')}
        </svg>
        <div style="position:absolute;top:118px;left:96px;z-index:20;">
          <div id="s3-yr" class="serif" style="display:inline-block;background:#C0392B;color:#FFFFFF;font-size:36px;font-weight:700;padding:8px 24px;">1940</div>
          <div class="serif" style="font-size:58px;font-weight:700;color:#0B1F3A;margin-top:14px;">San Bernardino, California</div>
        </div>`,
        js: `tl.from('#s3-yr',{scale:0.7,opacity:0,duration:0.45,ease:'back.out(1.7)'},0.15);
             tl.from('#s3-st',{x:-80,opacity:0,duration:0.65},0.2);tl.from('#s3-b1',{x:180,opacity:0,duration:1.1,ease:'power2.out'},0.6);
             tl.from('#s3-b2',{x:220,opacity:0,duration:1.2,ease:'power2.out'},1.0);
             tl.to('#s3-vcar',{x:-320,duration:5.4,ease:'power1.inOut'},0.8);${charIdle(dur)}`,
      };

    case 's04': // 1948 Speedee Assembly-Line Kitchen — REAL Conveyor Burgers + Stopwatch + Gears!
      return {
        bg: '#EEF5FB', dark: false,
        html: `<svg viewBox="0 0 1920 1080" style="position:absolute;inset:0;width:100%;height:100%;">
          <rect width="1920" height="1080" fill="#EEF5FB"/>
          <rect x="0" y="760" width="1920" height="320" fill="#1E3A5F"/>
          ${gearSvg('s4g1', 310, 290, 74, 9, '#0D9488', '#EEF5FB')}
          ${gearSvg('s4g2', 450, 360, 48, 7, '#F5B73B', '#EEF5FB')}
          <!-- Live ticking 30-SEC Stopwatch -->
          <g transform="translate(1520,270)"><circle r="115" fill="#FFFFFF" stroke="#0B1F3A" stroke-width="10"/><circle id="sw-arc" r="92" fill="none" stroke="#14B8A6" stroke-width="14" stroke-dasharray="580" stroke-dashoffset="580" transform="rotate(-90)"/><text id="sw-txt" y="16" text-anchor="middle" font-family="Segoe UI,sans-serif" font-size="44" font-weight="900" fill="#0B1F3A">30s</text></g>
          <!-- Conveyor belt -->
          <rect x="0" y="610" width="1920" height="46" fill="#0B1F3A"/>
          ${Array.from({ length: 16 }, (_, i) => `<circle cx="${70 + i * 120}" cy="633" r="12" fill="#F5B73B"/>`).join('')}
          ${burgerSvg('kb1', -120, 562, 1.05)}${burgerSvg('kb2', -120, 562, 1.05)}${burgerSvg('kb3', -120, 562, 1.05)}${burgerSvg('kb4', -120, 562, 1.05)}
          ${corpChar('employee', 's4-w', 240, 865, 1.32, true, 'SPEEDEE CREW')}
        </svg>
        <div style="position:absolute;top:110px;left:640px;text-align:center;z-index:20;">
          <div class="mono" style="font-size:16px;color:#0D9488;font-weight:800;letter-spacing:0.16em;">1948 BREAKTHROUGH</div>
          <div class="serif" style="font-size:62px;font-weight:700;color:#0B1F3A;">The Speedee Assembly Line</div>
        </div>`,
        js: `tl.to('#s4g1',{rotation:240,svgOrigin:'310 290',duration:${dur},ease:'none'},0);tl.to('#s4g2',{rotation:-310,svgOrigin:'450 360',duration:${dur},ease:'none'},0);
             tl.fromTo('#kb1',{x:-120},{x:2060,duration:5.2,ease:'none'},0);tl.fromTo('#kb2',{x:-120},{x:2060,duration:5.2,ease:'none'},1.4);
             tl.fromTo('#kb3',{x:-120},{x:2060,duration:5.2,ease:'none'},2.8);tl.fromTo('#kb4',{x:-120},{x:2060,duration:5.2,ease:'none'},4.2);
             tl.to('#sw-arc',{strokeDashoffset:0,duration:3.2,ease:'power2.out'},0.6);${charIdle(dur)}`,
      };

    case 's05': // 1954 Ray Kroc -> Animated US Route CA to Des Plaines IL
      return {
        bg: '#0B1F3A', dark: true,
        html: `<svg viewBox="0 0 1920 1080" style="position:absolute;inset:0;width:100%;height:100%;overflow:visible;">
          <rect width="1920" height="1080" fill="#0B1F3A"/>
          <path d="M220,260 L1580,240 L1660,480 L1420,700 L960,720 L480,680 L240,560 Z" fill="#143258" stroke="#14B8A6" stroke-width="4"/>
          <path id="k-route" d="M380,520 Q780,280 1240,390" fill="none" stroke="#F5B73B" stroke-width="8" stroke-dasharray="1100" stroke-dashoffset="1100" stroke-linecap="round"/>
          <circle cx="380" cy="520" r="18" fill="#E85D4A" stroke="#FFFFFF" stroke-width="5"/>
          <text x="380" y="575" text-anchor="middle" fill="#FFFFFF" font-size="22" font-weight="800">San Bernardino (1954)</text>
          <circle id="k-dst" cx="1240" cy="390" r="22" fill="#F5B73B" stroke="#FFFFFF" stroke-width="5"/>
          <text x="1240" y="348" text-anchor="middle" fill="#F5B73B" font-size="24" font-weight="800">Des Plaines, IL (1955)</text>
          ${corpChar('exec', 's5-k', 1520, 860, 1.35, true, 'RAY KROC')}
        </svg>
        <div style="position:absolute;top:110px;left:96px;z-index:20;">
          <div class="mono" style="font-size:15px;color:#F5B73B;letter-spacing:0.18em;">1954 → 1955</div>
          <div class="serif" style="font-size:58px;font-weight:700;color:#FFFFFF;">Ray Kroc Saw the Blueprint</div>
        </div>`,
        js: `tl.to('#k-route',{strokeDashoffset:0,duration:2.8,ease:'power2.inOut'},0.5);tl.from('#k-dst',{scale:0,transformOrigin:'1240px 390px',duration:0.55,ease:'back.out(2)'},3.2);tl.from('#s5-k',{x:90,opacity:0,duration:0.65},0.35);${charIdle(dur)}`,
      };

    case 's06': // Office Boardroom + Branching Franchise Tree (1 -> 3 -> 9 Stores!)
      return {
        bg: '#EEF5FB', dark: false,
        html: `<svg viewBox="0 0 1920 1080" style="position:absolute;inset:0;width:100%;height:100%;overflow:visible;">
          <rect width="1920" height="1080" fill="#EEF5FB"/><rect x="0" y="830" width="1920" height="250" fill="#DCE8F2"/>
          <!-- Branching franchise tree -->
          <g id="tr-lines" stroke="#0B1F3A" stroke-width="5" fill="none">
            <path d="M1160 280 L880 460"/><path d="M1160 280 L1160 460"/><path d="M1160 280 L1440 460"/>
            ${[780,880,980,1060,1160,1260,1340,1440,1540].map((tx,i)=>`<path d="M${[880,880,880,1160,1160,1160,1440,1440,1440][i]} 500 L${tx} 660"/>`).join('')}
          </g>
          ${storeSvg('tr-root', 1160, 290, 0.45, false)}
          ${[880,1160,1440].map((x,i)=>storeSvg('tr-m'+i, x, 505, 0.34, false)).join('')}
          ${[780,880,980,1060,1160,1260,1340,1440,1540].map((x,i)=>`<circle class="tr-dot" cx="${x}" cy="680" r="24" fill="#14B8A6" stroke="#0B1F3A" stroke-width="4"/><text class="tr-dot" x="${x}" y="688" text-anchor="middle" font-size="22" font-weight="900" fill="#0B1F3A">M</text>`).join('')}
          ${corpChar('exec', 's6-ex', 360, 830, 1.48, true, 'RAY KROC')}
        </svg>
        <div style="position:absolute;top:110px;left:96px;z-index:20;">
          <div class="serif" style="font-size:54px;font-weight:700;color:#0B1F3A;">License the Brand.<br/><span style="color:#0D9488;">Multiply With Others’ Capital.</span></div>
        </div>`,
        js: `tl.from('#tr-root',{scale:0,opacity:0,transformOrigin:'1160px 250px',duration:0.55,ease:'back.out(1.7)'},0.25);
             tl.from('#tr-m0,#tr-m1,#tr-m2',{scale:0,opacity:0,duration:0.45,stagger:0.25,ease:'back.out(1.7)'},1.4);
             tl.from('.tr-dot',{scale:0,opacity:0,transformOrigin:'center center',duration:0.35,stagger:0.15,ease:'back.out(2)'},2.8);
             tl.from('#s6-ex',{x:-80,opacity:0,duration:0.6},0.2);${charIdle(dur)}`,
      };

    case 's07': // Blueprint Donut Gauge Filling to 95% + Rolling 43,477 Counter!
      return {
        bg: '#12354E', dark: true,
        html: `<div style="position:absolute;inset:0;background:linear-gradient(rgba(255,255,255,0.07) 1px,transparent 1px),linear-gradient(90deg,rgba(255,255,255,0.07) 1px,transparent 1px),#12354E;background-size:48px 48px;"></div>
          <div style="position:relative;z-index:12;height:100%;display:grid;grid-template-columns:1fr 1fr;gap:48px;align-items:center;padding:120px 104px;">
            <div>
              <div class="mono" style="font-size:16px;color:#7DD3FC;letter-spacing:0.16em;">2024 FORM 10-K · DEC 31, 2024</div>
              <div id="c43" class="serif" style="font-size:118px;font-weight:700;color:#FFFFFF;line-height:1.05;margin-top:8px;">0</div>
              <div style="font-size:28px;color:#BAE6FD;margin-top:8px;">Total Global Restaurants</div>
              <div style="display:flex;gap:20px;margin-top:34px;">
                <div style="background:rgba(20,184,166,0.22);border:2px solid #14B8A6;padding:16px 24px;border-radius:10px;"><div style="font-size:34px;font-weight:900;color:#14B8A6;">41,309</div><div style="font-size:16px;color:#E2F1FA;">Franchised (95%)</div></div>
                <div style="background:rgba(232,93,74,0.22);border:2px solid #E85D4A;padding:16px 24px;border-radius:10px;"><div style="font-size:34px;font-weight:900;color:#FCA5A5;">2,168</div><div style="font-size:16px;color:#E2F1FA;">Company-Op (5%)</div></div>
              </div>
            </div>
            <svg viewBox="0 0 460 460" style="width:460px;height:460px;margin:0 auto;">
              <circle cx="230" cy="230" r="170" fill="none" stroke="#E85D4A" stroke-width="58"/>
              <circle id="dn-arc" cx="230" cy="230" r="170" fill="none" stroke="#14B8A6" stroke-width="58" stroke-dasharray="1068" stroke-dashoffset="1068" transform="rotate(-90 230 230)"/>
              <text id="dn-pct" x="230" y="248" text-anchor="middle" font-family="Segoe UI,sans-serif" font-size="78" font-weight="900" fill="#FFFFFF">0%</text>
              <text x="230" y="290" text-anchor="middle" font-family="Consolas,monospace" font-size="18" font-weight="700" fill="#7DD3FC">FRANCHISED</text>
            </svg>
          </div>`,
        js: `const o={n:0,p:0};tl.to(o,{n:43477,p:95,duration:3.4,ease:'power2.out',onUpdate:()=>{document.getElementById('c43').textContent=Math.round(o.n).toLocaleString('en-US');document.getElementById('dn-pct').textContent=Math.round(o.p)+'%';}},0.4);
             tl.to('#dn-arc',{strokeDashoffset:53,duration:3.4,ease:'power2.out'},0.4);`,
      };

    case 's08': // Interactive Franchise Agreement Contract Signing Live + Gold Stamp!
      return {
        bg: '#F4F1EA', dark: false,
        html: `<svg viewBox="0 0 1920 1080" style="position:absolute;inset:0;width:100%;height:100%;">
          <rect width="1920" height="1080" fill="#F4F1EA"/>
          <g id="doc" transform="translate(520,130)">
            <rect width="880" height="740" rx="18" fill="#FFFFFF" stroke="#0B1F3A" stroke-width="6"/>
            <rect x="0" y="0" width="880" height="110" rx="12" fill="#0B1F3A"/>
            <text x="440" y="68" text-anchor="middle" font-family="Georgia,serif" font-size="38" font-weight="700" fill="#F5B73B">FRANCHISE AGREEMENT</text>
            ${[['Initial Fee','$45,000'],['Agreement Term','20 YEARS'],['Ongoing Royalty','4% – 5% of Sales']].map(([k,v],i)=>`
              <g class="ct-row" transform="translate(70,${175+i*125})">
                <rect width="740" height="92" rx="12" fill="#EEF5FB" stroke="#C5D8EA" stroke-width="3"/>
                <text x="34" y="56" font-family="Segoe UI,sans-serif" font-size="28" font-weight="700" fill="#334155">${k}</text>
                <text x="706" y="56" text-anchor="end" font-family="Segoe UI,sans-serif" font-size="34" font-weight="900" fill="#0B1F3A">${v}</text>
              </g>`).join('')}
            <!-- Live Signature Path Draw -->
            <line x1="70" y1="645" x2="430" y2="645" stroke="#0B1F3A" stroke-width="3"/>
            <path id="sig" d="M85 630 C115 580,145 640,185 595 C220 560,245 645,295 612 C335 588,370 632,405 608" fill="none" stroke="#1E3A5F" stroke-width="6" stroke-linecap="round" stroke-dasharray="480" stroke-dashoffset="480"/>
            <text x="70" y="682" font-family="Consolas,monospace" font-size="16" font-weight="700" fill="#64748B">FRANCHISEE SIGNATURE</text>
            <!-- Gold Approved Stamp -->
            <g id="stamp" transform="translate(650,600) rotate(-14)" opacity="0">
              <rect x="-120" y="-44" width="240" height="88" rx="12" fill="none" stroke="#0D9488" stroke-width="8"/>
              <text y="12" text-anchor="middle" font-family="Segoe UI,sans-serif" font-size="38" font-weight="900" fill="#0D9488">APPROVED</text>
            </g>
          </g>
        </svg>`,
        js: `tl.from('#doc',{y:90,opacity:0,duration:0.65,ease:'back.out(1.3)'},0.15);
             tl.from('.ct-row',{x:-40,opacity:0,duration:0.45,stagger:0.85},0.8);
             tl.to('#sig',{strokeDashoffset:0,duration:1.5,ease:'power2.inOut'},3.8);
             tl.fromTo('#stamp',{scale:2.2,opacity:0},{scale:1,opacity:1,duration:0.35,ease:'back.out(1.8)'},5.6);`,
      };

    case 's09': // 1956 Cash Bottleneck — Bank "DENIED / WAIT" vs. Shrinking Royalty Trickle
      return {
        bg: '#1E2430', dark: true,
        html: `<svg viewBox="0 0 1920 1080" style="position:absolute;inset:0;width:100%;height:100%;">
          <rect width="1920" height="1080" fill="#1E2430"/>
          <!-- Bank Building -->
          <g transform="translate(1150,240)"><polygon points="220,0 440,110 0,110" fill="#94A3B8" stroke="#0B1F3A" stroke-width="5"/><rect x="20" y="110" width="400" height="320" fill="#CBD5E1" stroke="#0B1F3A" stroke-width="5"/>${[60,155,250,345].map(x=>`<rect x="${x}" y="140" width="38" height="240" fill="#FFFFFF" stroke="#0B1F3A" stroke-width="3"/>`).join('')}<text x="220" y="88" text-anchor="middle" font-size="28" font-weight="900" fill="#0B1F3A">BANK</text></g>
          <g id="no-stamp" transform="translate(1370,480) rotate(-12)" opacity="0"><rect x="-135" y="-45" width="270" height="90" rx="10" fill="#E85D4A" stroke="#FFFFFF" stroke-width="5"/><text y="14" text-anchor="middle" font-size="40" font-weight="900" fill="#FFFFFF">TOO RISKY</text></g>
          <!-- Tiny trickle coins -->
          ${coinSvg('tc', 460, 560, 22)}${coinSvg('tc', 530, 560, 22)}${coinSvg('tc', 600, 560, 22)}
          <text x="530" y="490" text-anchor="middle" font-family="Georgia,serif" font-size="42" font-weight="700" fill="#F5B73B">Slim Royalties</text>
          <text x="530" y="540" text-anchor="middle" font-family="Segoe UI,sans-serif" font-size="24" fill="#CBD5E1">Barely covered overhead</text>
        </svg>`,
        js: `tl.from('.tc',{y:-90,opacity:0,duration:0.6,stagger:0.35,repeat:2,repeatDelay:0.9},0.4);
             tl.fromTo('#no-stamp',{scale:2.2,opacity:0},{scale:1,opacity:1,duration:0.42,ease:'back.out(1.7)'},3.2);`,
      };

    case 's10': // Harry Sonneborn Insight: Burger -> Land Deed -> Bank Greenlight!
      return {
        bg: '#0B1F3A', dark: true,
        html: `<div style="position:relative;z-index:12;height:100%;display:flex;flex-direction:column;justify-content:center;align-items:center;padding:80px 104px;gap:54px;">
          <div class="serif" style="font-size:56px;font-weight:700;color:#FFFFFF;text-align:center;">1956: <span style="color:#F5B73B;">Harry Sonneborn’s</span> Land Formula</div>
          <div style="display:flex;align-items:center;gap:42px;">
            <div class="hf-box" style="background:rgba(255,255,255,0.08);border:3px solid #E85D4A;border-radius:20px;padding:34px 44px;text-align:center;width:340px;"><div style="font-size:56px;">🍔</div><div style="font-size:28px;font-weight:800;color:#FFFFFF;margin-top:12px;">Hamburgers</div><div style="font-size:18px;color:#FCA5A5;margin-top:6px;">No Bank Collateral</div></div>
            <div class="hf-ar" style="font-size:56px;color:#F5B73B;font-weight:900;">→</div>
            <div class="hf-box" style="background:rgba(20,184,166,0.20);border:3px solid #14B8A6;border-radius:20px;padding:34px 44px;text-align:center;width:340px;"><div style="font-size:56px;">🏗️</div><div style="font-size:28px;font-weight:800;color:#FFFFFF;margin-top:12px;">Prime Land</div><div style="font-size:18px;color:#99F6E4;margin-top:6px;">Hard Asset Collateral</div></div>
            <div class="hf-ar" style="font-size:56px;color:#F5B73B;font-weight:900;">→</div>
            <div class="hf-box" style="background:#14B8A6;border-radius:20px;padding:34px 44px;text-align:center;width:340px;"><div style="font-size:56px;">✅</div><div style="font-size:28px;font-weight:900;color:#0B1F3A;margin-top:12px;">Bank Funded</div><div style="font-size:18px;color:#0B1F3A;font-weight:700;margin-top:6px;">Franchise Realty Corp.</div></div>
          </div>
        </div>`,
        js: `tl.from('.hf-box',{y:46,scale:0.85,opacity:0,duration:0.55,stagger:1.3,ease:'back.out(1.6)'},0.5);
             tl.from('.hf-ar',{scale:0,opacity:0,duration:0.35,stagger:1.3},1.2);`,
      };

    case 's11': // Aerial Intersection + Traffic + Store Dropping Onto Prime Corner
      return {
        bg: '#1E293B', dark: true,
        html: `<svg viewBox="0 0 1920 1080" style="position:absolute;inset:0;width:100%;height:100%;overflow:visible;">
          <rect width="1920" height="1080" fill="#1E293B"/>
          <!-- Cross avenues -->
          <rect x="0" y="610" width="1920" height="170" fill="#334155"/><rect x="860" y="0" width="180" height="1080" fill="#334155"/>
          <line x1="0" y1="695" x2="1920" y2="695" stroke="#F5B73B" stroke-width="5" stroke-dasharray="36 26"/>
          <line x1="950" y1="0" x2="950" y2="1080" stroke="#F5B73B" stroke-width="5" stroke-dasharray="36 26"/>
          <!-- Prime corner glowing deed parcel -->
          <polygon id="pc-lot" points="510,415 840,560 510,705 180,560" fill="#14B8A6" stroke="#F5B73B" stroke-width="7"/>
          <text x="510" y="615" text-anchor="middle" font-family="Consolas,monospace" font-size="22" font-weight="800" fill="#0B1F3A">PRIME CORNER</text>
          ${storeSvg('pc-st', 510, 540, 0.92, false)}
          <g id="pc-car1" transform="translate(-140,635)"><rect width="110" height="28" rx="8" fill="#E85D4A"/></g>
          <g id="pc-car2" transform="translate(888,-120)"><rect width="28" height="100" rx="8" fill="#3B82F6"/></g>
          <g transform="translate(1160,300)"><text class="serif" font-size="52" font-weight="700" fill="#FFFFFF">Buy Land.</text><text class="serif" y="68" font-size="52" font-weight="700" fill="#F5B73B;">Sublease Forever.</text><text y="128" font-size="26" fill="#CBD5E1">High-traffic corners become</text><text y="164" font-size="26" fill="#CBD5E1">decades-long rental assets.</text></g>
        </svg>`,
        js: `tl.from('#pc-lot',{scale:0.5,opacity:0,transformOrigin:'510px 560px',duration:0.7,ease:'back.out(1.4)'},0.25);
             tl.from('#pc-st',{y:-160,opacity:0,duration:0.8,ease:'back.out(1.3)'},1.1);
             tl.fromTo('#pc-car1',{x:-140},{x:2050,duration:5.2,ease:'none'},0.1);
             tl.fromTo('#pc-car2',{y:-120},{y:1200,duration:4.8,ease:'none'},0.4);`,
      };

    case 's12': // Dramatic Quote Reveal Word-by-Word + Gold Underline
      return {
        bg: '#0B1F3A', dark: true,
        html: `<div style="position:relative;z-index:12;height:100%;display:flex;flex-direction:column;justify-content:center;align-items:center;padding:80px 140px;text-align:center;gap:34px;">
          <div class="mono" style="font-size:16px;color:#14B8A6;letter-spacing:0.24em;font-weight:800;">HARRY SONNEBORN · FIRST CFO</div>
          <div class="serif" style="font-size:74px;font-style:italic;font-weight:700;color:#FFFFFF;line-height:1.2;">
            <span class="qw">“We are not</span> <span class="qw">technically in</span> <span class="qw">the food business.</span><br/>
            <span class="qw" style="color:#F5B73B;">We are in the</span> <span class="qw" style="color:#F5B73B;border-bottom:8px solid #14B8A6;padding-bottom:6px;">real estate business.”</span>
          </div>
        </div>`,
        js: `tl.from('.qw',{y:38,opacity:0,duration:0.5,stagger:0.55,ease:'power3.out'},0.3);`,
      };

    case 's13': // Giant $130B+ Systemwide Sales Counter + Register Burst
      return {
        bg: '#0A2B26', dark: true,
        html: `<svg viewBox="0 0 1920 1080" style="position:absolute;inset:0;width:100%;height:100%;">
          <rect width="1920" height="1080" fill="#0A2B26"/>
          ${Array.from({ length: 12 }, (_, i) => coinSvg('bc', 960, 540, 20)).join('')}
        </svg>
        <div style="position:relative;z-index:12;height:100%;display:flex;flex-direction:column;justify-content:center;align-items:center;gap:18px;">
          <div class="mono" style="font-size:18px;color:#6EE7B7;letter-spacing:0.20em;font-weight:800;">2024 SYSTEMWIDE SALES</div>
          <div id="s13-n" class="serif" style="font-size:158px;font-weight:700;color:#F5B73B;line-height:1;">$0B+</div>
          <div style="font-size:30px;color:#ECFDF5;">Total spent by customers across all 43,477 locations</div>
        </div>`,
        js: `const o={n:0};tl.to(o,{n:130,duration:3.2,ease:'power2.out',onUpdate:()=>{document.getElementById('s13-n').textContent='$'+Math.round(o.n)+'B+';}},0.3);
             document.querySelectorAll('.bc').forEach((el,i)=>{const a=(i/12)*Math.PI*2;tl.fromTo(el,{opacity:0,x:960,y:540},{opacity:0.85,x:960+Math.cos(a)*680,y:540+Math.sin(a)*340,duration:2.2,ease:'power2.out'},0.9+i*0.06);tl.to(el,{opacity:0,duration:0.6},3.6+i*0.05);});`,
      };

    case 's14': // Animated Counter Transaction: Customer -> Cash -> Burger Tray
      return {
        bg: '#EEF5FB', dark: false,
        html: `<svg viewBox="0 0 1920 1080" style="position:absolute;inset:0;width:100%;height:100%;overflow:visible;">
          <rect width="1920" height="1080" fill="#EEF5FB"/>
          <rect x="300" y="640" width="1320" height="180" rx="14" fill="#1E3A5F"/>
          <rect x="280" y="620" width="1360" height="28" rx="8" fill="#F5B73B"/>
          ${corpChar('customer', 'c-cus', 520, 622, 1.25, true, 'CUSTOMER')}
          ${corpChar('employee', 'c-emp', 1400, 622, 1.25, false, 'STORE REGISTER')}
          ${coinSvg('pay-c', 650, 560, 26)}
          ${burgerSvg('tr-b', 1240, 575, 1.0)}
        </svg>
        <div style="position:absolute;top:120px;left:0;right:0;text-align:center;"><div class="serif" style="font-size:56px;font-weight:700;color:#0B1F3A;">Step 1: Sales Hit the <span style="color:#0D9488;">Store Register</span></div></div>`,
        js: `tl.fromTo('.pay-c',{x:650,y:560},{x:1260,y:560,duration:2.2,ease:'power2.inOut',repeat:1,repeatDelay:0.6},0.6);
             tl.fromTo('#tr-b',{x:1240,y:575},{x:690,y:575,duration:2.2,ease:'power2.inOut',repeat:1,repeatDelay:0.6},1.6);${charIdle(dur)}`,
      };

    case 's15': // Live Animated Expense Pie Wheel Carving Slices!
      return {
        bg: '#0B1F3A', dark: true,
        html: `<div style="position:relative;z-index:12;height:100%;display:grid;grid-template-columns:1fr 1fr;gap:48px;align-items:center;padding:110px 120px;">
          <svg viewBox="0 0 460 460" style="width:460px;height:460px;margin:0 auto;">
            <circle cx="230" cy="230" r="150" fill="none" stroke="#1E3A5F" stroke-width="90"/>
            <circle class="ps" cx="230" cy="230" r="150" fill="none" stroke="#E85D4A" stroke-width="90" stroke-dasharray="300 942" transform="rotate(-90 230 230)"/>
            <circle class="ps" cx="230" cy="230" r="150" fill="none" stroke="#F5B73B" stroke-width="90" stroke-dasharray="280 942" transform="rotate(25 230 230)"/>
            <circle class="ps" cx="230" cy="230" r="150" fill="none" stroke="#14B8A6" stroke-width="90" stroke-dasharray="190 942" transform="rotate(132 230 230)"/>
            <circle class="ps" cx="230" cy="230" r="150" fill="none" stroke="#3B82F6" stroke-width="90" stroke-dasharray="150 942" transform="rotate(206 230 230)"/>
            <text x="230" y="238" text-anchor="middle" font-size="28" font-weight="900" fill="#FFFFFF">COSTS</text>
          </svg>
          <div style="display:flex;flex-direction:column;gap:22px;">
            <div class="serif" style="font-size:52px;font-weight:700;color:#FFFFFF;">Franchisee Expense Stack</div>
            ${[['#E85D4A','Food & Paper Ingredients'],['#F5B73B','Crew Wages & Benefits'],['#14B8A6','Taxes, Utilities & Energy'],['#3B82F6','Equipment & Maintenance']].map(([c,t])=>`<div class="ex-row" style="display:flex;align-items:center;gap:18px;font-size:26px;color:#E2F1FA;font-weight:600;"><span style="width:22px;height:22px;border-radius:4px;background:${c};display:inline-block;"></span>${t}</div>`).join('')}
          </div>
        </div>`,
        js: `tl.from('.ps',{opacity:0,scale:0.8,transformOrigin:'230px 230px',duration:0.65,stagger:0.75,ease:'back.out(1.4)'},0.3);
             tl.from('.ex-row',{x:40,opacity:0,duration:0.45,stagger:0.75},0.3);`,
      };

    case 's16': // Dual Curved Bezier Cash-Flow Pipes -> Corporate Vault!
      return {
        bg: '#0A2B26', dark: true,
        html: `<svg viewBox="0 0 1920 1080" style="position:absolute;inset:0;width:100%;height:100%;">
          <rect width="1920" height="1080" fill="#0A2B26"/>
          <!-- Curved pipes -->
          <path d="M480,540 C780,260 1120,260 1440,540" fill="none" stroke="#14B8A6" stroke-width="18" stroke-linecap="round" opacity="0.45"/>
          <path d="M480,540 C780,820 1120,820 1440,540" fill="none" stroke="#F5B73B" stroke-width="18" stroke-linecap="round" opacity="0.45"/>
          <text x="960" y="290" text-anchor="middle" font-size="32" font-weight="900" fill="#5EEAD4">ROYALTIES (4%–5% OF SALES)</text>
          <text x="960" y="830" text-anchor="middle" font-size="32" font-weight="900" fill="#F5B73B">MONTHLY PROPERTY RENT</text>
          ${storeSvg('f-st', 330, 625, 0.85, false)}
          <rect x="1350" y="380" width="320" height="320" rx="20" fill="#0B1F3A" stroke="#F5B73B" stroke-width="8"/>
          <text x="1510" y="530" text-anchor="middle" font-family="Georgia,serif" font-size="40" font-weight="700" fill="#FFFFFF">McDonald’s</text>
          <text x="1510" y="582" text-anchor="middle" font-family="Consolas,monospace" font-size="22" font-weight="800" fill="#F5B73B">CORPORATE HQ</text>
          ${coinSvg('rc1', 480, 540, 22)}${coinSvg('rc2', 480, 540, 22)}${coinSvg('pc1', 480, 540, 22)}${coinSvg('pc2', 480, 540, 22)}
        </svg>`,
        js: `tl.fromTo('.rc1',{x:480,y:540},{x:1440,y:540,duration:2.2,repeat:3,ease:'none'},0);
             tl.to('.rc1',{y:330,duration:1.1,yoyo:true,repeat:7,ease:'sine.inOut'},0);
             tl.fromTo('.pc1',{x:480,y:540},{x:1440,y:540,duration:2.2,repeat:3,ease:'none'},0.4);
             tl.to('.pc1',{y:750,duration:1.1,yoyo:true,repeat:7,ease:'sine.inOut'},0.4);`,
      };

    case 's17': // Margin Squeeze Meter!
      return {
        bg: '#1E2430', dark: true,
        html: `<div style="position:relative;z-index:12;height:100%;display:flex;flex-direction:column;justify-content:center;align-items:center;gap:42px;padding:80px 140px;">
          <div class="serif" style="font-size:60px;font-weight:700;color:#FFFFFF;">Store-Level Margin Squeeze</div>
          <div style="display:flex;align-items:center;gap:28px;">
            <div id="sq-l" style="background:#E85D4A;color:#FFFFFF;padding:34px 44px;border-radius:16px;font-size:32px;font-weight:900;text-align:center;">FOOD COSTS ↑</div>
            <div style="font-size:48px;color:#FFFFFF;">→</div>
            <div id="sq-m" style="background:#14B8A6;color:#0B1F3A;padding:38px 30px;border-radius:12px;font-size:30px;font-weight:900;text-align:center;min-width:220px;">THIN<br/>MARGIN</div>
            <div style="font-size:48px;color:#FFFFFF;">←</div>
            <div id="sq-r" style="background:#F5B73B;color:#0B1F3A;padding:34px 44px;border-radius:16px;font-size:32px;font-weight:900;text-align:center;">WAGES ↑</div>
          </div>
        </div>`,
        js: `tl.to('#sq-l',{x:36,duration:1.4,yoyo:true,repeat:3,ease:'sine.inOut'},0.4);tl.to('#sq-r',{x:-36,duration:1.4,yoyo:true,repeat:3,ease:'sine.inOut'},0.4);tl.to('#sq-m',{scaleX:0.78,duration:1.4,yoyo:true,repeat:3,ease:'sine.inOut'},0.4);`,
      };

    case 's18': // McOpCo Testing Lab (Robot Arm + Digital Kiosk + 2,168!)
      return {
        bg: '#E8F1F6', dark: false,
        html: `<svg viewBox="0 0 1920 1080" style="position:absolute;inset:0;width:100%;height:100%;">
          <rect width="1920" height="1080" fill="#E8F1F6"/><rect x="0" y="810" width="1920" height="270" fill="#1E3A5F"/>
          <g transform="translate(860,640)"><rect x="-60" y="-20" width="120" height="44" rx="8" fill="#0B1F3A"/><g id="la1" style="transform-origin:0 0;"><rect x="-18" y="-190" width="36" height="196" rx="12" fill="#F5B73B" stroke="#0B1F3A" stroke-width="5"/><circle cx="0" cy="0" r="22" fill="#0B1F3A"/><g id="la2" transform="translate(0,-180)" style="transform-origin:0 0;"><rect x="-14" y="-16" width="175" height="28" rx="10" fill="#F5B73B" stroke="#0B1F3A" stroke-width="5"/><circle cx="0" cy="-2" r="18" fill="#0B1F3A"/></g></g></g>
          <rect x="0" y="655" width="1920" height="44" fill="#0B1F3A"/>
          <rect x="1220" y="210" width="420" height="360" rx="22" fill="#FFFFFF" stroke="#0B1F3A" stroke-width="10"/>
          <text x="1430" y="340" text-anchor="middle" font-size="88" font-weight="900" fill="#0D9488">2,168</text>
          <text x="1430" y="400" text-anchor="middle" font-size="28" font-weight="800" fill="#0B1F3A">Company Lab Stores (5%)</text>
          <text x="1430" y="455" text-anchor="middle" font-size="22" fill="#475569">Test Menus · AI Kiosks · Speed</text>
          ${corpChar('analyst', 's18-a', 320, 880, 1.4, true, 'R&D LAB TEAM')}
        </svg>`,
        js: `tl.to('#la1',{rotation:-18,transformOrigin:'0px 0px',duration:1.4,yoyo:true,repeat:4,ease:'sine.inOut'},0.2);tl.to('#la2',{rotation:26,transformOrigin:'0px 0px',duration:1.4,yoyo:true,repeat:4,ease:'sine.inOut'},0.2);${charIdle(dur)}`,
      };

    case 's19': // 10x5 Animated Operator Dot Matrix -> 41,309!
      return {
        bg: '#0B1F3A', dark: true,
        html: `<div style="position:relative;z-index:12;height:100%;display:grid;grid-template-columns:0.85fr 1.15fr;gap:48px;align-items:center;padding:110px 104px;">
          <div>
            <div class="mono" style="font-size:16px;color:#14B8A6;letter-spacing:0.16em;">FRANCHISED OPERATORS</div>
            <div id="f41" class="serif" style="font-size:108px;font-weight:700;color:#F5B73B;line-height:1.05;margin-top:8px;">0</div>
            <div style="font-size:28px;color:#FFFFFF;margin-top:10px;">95% of Global Stores</div>
            <div style="font-size:21px;color:#CBD5E1;margin-top:18px;line-height:1.45;">Local owners invest capital, hire crews, and carry daily operating risk.</div>
          </div>
          <div style="display:grid;grid-template-columns:repeat(10,1fr);gap:16px;background:rgba(255,255,255,0.06);padding:34px;border-radius:20px;border:2px solid #14B8A6;">
            ${Array.from({ length: 50 }, (_, i) => `<div class="od" style="aspect-ratio:1;border-radius:50%;background:${i < 47 ? '#14B8A6' : '#E85D4A'};"></div>`).join('')}
          </div>
        </div>`,
        js: `const v={n:0};tl.to(v,{n:41309,duration:3.0,ease:'power2.out',onUpdate:()=>{document.getElementById('f41').textContent=Math.round(v.n).toLocaleString('en-US');}},0.3);
             tl.from('.od',{scale:0,duration:0.25,stagger:0.06,ease:'back.out(2)'},0.2);`,
      };

    case 's20': // Financial Times Broadsheet: $25.92B Total Revenue Bar Draw
      return {
        bg: '#FFF1E5', dark: false,
        html: `<div style="position:relative;z-index:12;height:100%;display:flex;flex-direction:column;justify-content:center;padding:110px 120px;gap:36px;">
          <div style="border-top:5px solid #0B1F3A;padding-top:20px;display:flex;justify-content:space-between;align-items:baseline;">
            <span class="serif" style="font-size:54px;font-weight:700;color:#0B1F3A;">2024 Corporate Revenue</span>
            <span id="r25" class="serif" style="font-size:72px;font-weight:700;color:#990F3D;">$0.00B</span>
          </div>
          <div style="display:flex;align-items:flex-end;justify-content:space-around;height:420px;border-bottom:4px solid #0B1F3A;padding-bottom:10px;">
            ${[['Franchised (60.6%)',15.72,330,'#0D7680'],['Company-Op (37.7%)',9.78,205,'#990F3D'],['Other (1.6%)',0.42,20,'#64748B']].map(([l,val,h,c])=>`<div style="text-align:center;"><div class="serif" style="font-size:38px;font-weight:700;color:${c};margin-bottom:12px;">$${val.toFixed(2)}B</div><div class="b20" style="width:240px;height:${h}px;background:${c};transform-origin:bottom;"></div><div style="font-size:22px;font-weight:800;color:#0B1F3A;margin-top:14px;">${l}</div></div>`).join('')}
          </div>
        </div>`,
        js: `const o={n:0};tl.to(o,{n:25.92,duration:2.8,ease:'power2.out',onUpdate:()=>{document.getElementById('r25').textContent='$'+o.n.toFixed(2)+'B';}},0.3);
             tl.from('.b20',{scaleY:0,duration:1.4,stagger:0.55,ease:'power3.out'},0.45);`,
      };

    case 's21': // Rent ($10.02B) vs Royalties ($5.61B) Dramatic Tower Comparison
      return {
        bg: '#FFF1E5', dark: false,
        html: `<div style="position:relative;z-index:12;height:100%;display:grid;grid-template-columns:1fr 1fr;gap:48px;align-items:center;padding:120px 120px;">
          <div style="display:flex;align-items:flex-end;justify-content:center;gap:64px;height:520px;border-bottom:5px solid #0B1F3A;">
            <div style="text-align:center;"><div class="serif" style="font-size:42px;font-weight:700;color:#0D7680;">$10.02B</div><div id="rt1" style="width:190px;height:380px;background:#0D7680;transform-origin:bottom;"></div><div style="font-size:24px;font-weight:800;margin-top:12px;color:#0B1F3A;">RENT (63.7%)</div></div>
            <div style="text-align:center;"><div class="serif" style="font-size:42px;font-weight:700;color:#D97706;">$5.61B</div><div id="rt2" style="width:190px;height:212px;background:#F5B73B;transform-origin:bottom;"></div><div style="font-size:24px;font-weight:800;margin-top:12px;color:#0B1F3A;">ROYALTIES (35.7%)</div></div>
          </div>
          <div>
            <div class="mono" style="font-size:15px;color:#990F3D;font-weight:800;">FRANCHISED REVENUE ($15.72B)</div>
            <div class="serif" style="font-size:62px;font-weight:700;color:#0B1F3A;margin-top:12px;line-height:1.12;">Rent brings in nearly <span style="color:#0D7680;">2× more</span> than royalties.</div>
            <div style="font-size:22px;color:#475569;margin-top:18px;">Plus ~$92M (0.6%) in initial fees &amp; other franchised revenues.</div>
          </div>
        </div>`,
        js: `tl.from('#rt1',{scaleY:0,duration:1.8,ease:'power3.out'},0.35);tl.from('#rt2',{scaleY:0,duration:1.4,ease:'power3.out'},1.2);`,
      };

    case 's22': // Revenue ≠ Profit Waterfall Bridge ($25.92B -> $11.71B -> $8.22B)
      return {
        bg: '#0B1F3A', dark: true,
        html: `<div style="position:relative;z-index:12;height:100%;display:flex;flex-direction:column;justify-content:center;padding:110px 120px;gap:34px;">
          <div style="text-align:center;"><div class="mono" style="font-size:16px;color:#F5B73B;letter-spacing:0.18em;">2024 INCOME STATEMENT · FORM 10-K</div><div class="serif" style="font-size:60px;font-weight:700;color:#FFFFFF;margin-top:8px;">Revenue Is <i style="color:#E85D4A;">Not</i> Profit</div></div>
          <div style="display:flex;align-items:flex-end;justify-content:center;gap:56px;height:400px;border-bottom:4px solid #F8FAFC;">
            ${[['Total Revenue',25.92,340,'#3B82F6'],['Operating Income',11.71,195,'#14B8A6'],['Net Income',8.22,138,'#F5B73B']].map(([l,v,h,c])=>`<div style="text-align:center;"><div class="serif" style="font-size:44px;font-weight:700;color:${c};margin-bottom:10px;">$${v.toFixed(2)}B</div><div class="wf" style="width:240px;height:${h}px;background:${c};transform-origin:bottom;"></div><div style="font-size:22px;font-weight:700;color:#FFFFFF;margin-top:12px;">${l}</div></div>`).join('')}
          </div>
        </div>`,
        js: `tl.from('.wf',{scaleY:0,duration:1.3,stagger:0.9,ease:'power3.out'},0.4);`,
      };

    case 's23': // Global World Map with Drawing Great-Circle Flight Arcs
      return {
        bg: '#0B1F3A', dark: true,
        html: `<svg viewBox="0 0 1920 1080" style="position:absolute;inset:0;width:100%;height:100%;">
          <rect width="1920" height="1080" fill="#0B1F3A"/>
          <g fill="#17385E" stroke="#14B8A6" stroke-width="2.5">
            <path d="M180,260 L440,210 L540,320 L480,480 L360,520 L250,460 Z"/><path d="M440,540 L570,580 L610,720 L520,860 L450,780 L420,640 Z"/>
            <path d="M840,240 L1060,220 L1100,340 L980,380 L860,350 Z"/><path d="M860,420 L1080,410 L1170,590 L1060,800 L960,760 L890,580 Z"/>
            <path d="M1110,220 L1620,240 L1700,440 L1540,560 L1320,540 L1150,420 Z"/><path d="M1480,680 L1690,670 L1730,800 L1560,830 L1470,760 Z"/>
          </g>
          ${['M380,350 Q660,150 940,300','M380,350 Q880,120 1360,390','M380,350 Q420,520 515,680','M1360,390 Q1540,540 1600,740'].map(d=>`<path class="ga" d="${d}" fill="none" stroke="#F5B73B" stroke-width="6" stroke-dasharray="1400" stroke-dashoffset="1400" stroke-linecap="round"/>`).join('')}
          ${[[380,350,'CHICAGO HQ'],[515,680,'LATAM'],[940,300,'EUROPE'],[1360,390,'ASIA'],[1600,740,'OCEANIA']].map(([x,y,l])=>`<g class="gp" transform="translate(${x},${y})"><circle r="12" fill="#14B8A6" stroke="#FFFFFF" stroke-width="3"/><text y="-20" text-anchor="middle" font-size="16" font-weight="800" fill="#FFFFFF">${l}</text></g>`).join('')}
        </svg>
        <div style="position:absolute;top:110px;left:96px;"><div class="serif" style="font-size:58px;font-weight:700;color:#FFFFFF;">Expanding to <span style="color:#F5B73B;">100+ Markets</span></div></div>`,
        js: `tl.from('.gp',{scale:0,transformOrigin:'center center',duration:0.45,stagger:0.35,ease:'back.out(2)'},0.25);tl.to('.ga',{strokeDashoffset:0,duration:1.8,stagger:0.6,ease:'power2.inOut'},0.6);`,
      };

    case 's24': // Regional Menu Cards + Live 19,417 Dev. Licensed Counter
      return {
        bg: '#EEF5FB', dark: false,
        html: `<div style="position:relative;z-index:12;height:100%;display:flex;flex-direction:column;justify-content:center;padding:110px 104px;gap:42px;">
          <div style="display:flex;justify-content:space-between;align-items:baseline;">
            <div class="serif" style="font-size:54px;font-weight:700;color:#0B1F3A;">Local Partners. Global Playbook.</div>
            <div id="d19" class="serif" style="font-size:66px;font-weight:700;color:#0D9488;">0</div>
          </div>
          <div style="display:grid;grid-template-columns:repeat(4,1fr);gap:24px;">
            ${[['JAPAN','Teriyaki Burger','#E85D4A'],['INDIA','McSpicy Paneer','#F5B73B'],['EUROPE','McCafé Bakery','#14B8A6'],['GLOBAL','Core Fries & Big Mac','#0B1F3A']].map(([c,m,col])=>`<div class="mc" style="background:#FFFFFF;border-top:10px solid ${col};border-radius:16px;padding:34px 24px;text-align:center;box-shadow:0 18px 40px rgba(11,31,58,0.09);"><div class="mono" style="font-size:16px;color:${col};font-weight:800;">${c}</div><div class="serif" style="font-size:32px;font-weight:700;color:#0B1F3A;margin-top:12px;">${m}</div></div>`).join('')}
          </div>
        </div>`,
        js: `const v={n:0};tl.to(v,{n:19417,duration:2.8,ease:'power2.out',onUpdate:()=>{document.getElementById('d19').textContent=Math.round(v.n).toLocaleString('en-US')+' Stores';}},0.3);
             tl.from('.mc',{y:46,opacity:0,duration:0.5,stagger:0.55,ease:'back.out(1.4)'},0.5);`,
      };

    case 's25': // Aerial Highway Exit Convergence Tracking Shot
      return {
        bg: '#1E293B', dark: true,
        html: `<svg id="hw-cam" viewBox="0 0 1920 1080" style="position:absolute;inset:0;width:100%;height:100%;">
          <rect width="1920" height="1080" fill="#1E293B"/>
          <rect x="0" y="420" width="1920" height="190" fill="#334155"/><line x1="0" y1="515" x2="1920" y2="515" stroke="#F5B73B" stroke-width="5" stroke-dasharray="40 30"/>
          <path d="M540,610 Q740,700 880,790" fill="none" stroke="#334155" stroke-width="110"/>
          ${storeSvg('hw-st', 1120, 825, 0.92, true)}
          <g id="hw-c1" transform="translate(-140,460)"><rect width="110" height="28" rx="8" fill="#14B8A6"/></g>
          <g id="hw-c2" transform="translate(-140,540)"><rect width="110" height="28" rx="8" fill="#F5B73B"/></g>
          <g id="hw-c3" transform="translate(2040,460)"><rect width="110" height="28" rx="8" fill="#E85D4A"/></g>
        </svg>
        <div style="position:absolute;top:120px;left:96px;"><div class="serif" style="font-size:60px;font-weight:700;color:#FFFFFF;">Disciplined <span style="color:#F5B73B;">Site Selection</span></div></div>`,
        js: `tl.fromTo('#hw-c1',{x:-140},{x:2050,duration:4.5,ease:'none'},0);tl.fromTo('#hw-c2',{x:-140},{x:2050,duration:5.5,ease:'none'},0.6);tl.fromTo('#hw-c3',{x:2050},{x:-160,duration:5.0,ease:'none'},0.3);
             tl.to('#hw-cam',{scale:1.08,transformOrigin:'1120px 720px',duration:${dur},ease:'none'},0);`,
      };

    case 's26': // Dual Line Inflation-Hedge Chart Drawing Live!
      return {
        bg: '#0B1F3A', dark: true,
        html: `<svg viewBox="0 0 1920 1080" style="position:absolute;inset:0;width:100%;height:100%;">
          <rect width="1920" height="1080" fill="#0B1F3A"/>
          <g transform="translate(260,210)">
            <rect width="1400" height="580" rx="18" fill="#143258" stroke="#1E4678" stroke-width="4"/>
            ${[120,240,360,480].map(y=>`<line x1="80" y1="${y}" x2="1320" y2="${y}" stroke="rgba(255,255,255,0.10)" stroke-width="2"/>`).join('')}
            <path id="il-p" d="M120,440 L420,380 L720,300 L1020,220 L1280,140" fill="none" stroke="#F5B73B" stroke-width="10" stroke-dasharray="1400" stroke-dashoffset="1400" stroke-linecap="round"/>
            <path id="il-r" d="M120,470 L420,410 L720,335 L1020,255 L1280,175" fill="none" stroke="#14B8A6" stroke-width="10" stroke-dasharray="1400" stroke-dashoffset="1400" stroke-linecap="round"/>
            <text x="1280" y="120" text-anchor="end" font-size="26" font-weight="800" fill="#F5B73B">MENU PRICES ↑</text>
            <text x="1280" y="292" text-anchor="end" font-size="26" font-weight="800" fill="#14B8A6">RENT REVENUE ↑</text>
          </g>
        </svg>
        <div style="position:absolute;top:110px;left:0;right:0;text-align:center;"><div class="serif" style="font-size:56px;font-weight:700;color:#FFFFFF;">Built-In <span style="color:#F5B73B;">Inflation Hedge</span></div></div>`,
        js: `tl.to('#il-p',{strokeDashoffset:0,duration:2.8,ease:'power2.out'},0.4);tl.to('#il-r',{strokeDashoffset:0,duration:2.8,ease:'power2.out'},0.9);`,
      };

    case 's27': // Global Supply Chain Truck Moving Across Hubs!
      return {
        bg: '#EEF5FB', dark: false,
        html: `<svg viewBox="0 0 1920 1080" style="position:absolute;inset:0;width:100%;height:100%;">
          <rect width="1920" height="1080" fill="#EEF5FB"/><rect x="0" y="700" width="1920" height="10" fill="#0B1F3A"/>
          ${[['FARM',240],['PLANT',760],['WAREHOUSE',1260],['STORE',1680]].map(([l,x])=>`<rect x="${x-90}" y="530" width="180" height="170" rx="14" fill="#FFFFFF" stroke="#0B1F3A" stroke-width="6"/><text x="${x}" y="625" text-anchor="middle" font-size="24" font-weight="900" fill="#0B1F3A">${l}</text>`).join('')}
          <g id="sc-tr" transform="translate(-220,600)"><rect width="150" height="72" rx="10" fill="#0D9488"/><path d="M150 22 L195 22 L212 50 L212 72 L150 72 Z" fill="#F5B73B"/><circle cx="36" cy="78" r="16" fill="#0B1F3A"/><circle cx="122" cy="78" r="16" fill="#0B1F3A"/><circle cx="185" cy="78" r="16" fill="#0B1F3A"/></g>
        </svg>
        <div style="position:absolute;top:120px;left:0;right:0;text-align:center;"><div class="serif" style="font-size:58px;font-weight:700;color:#0B1F3A;">Unmatched <span style="color:#0D9488;">Supply Chain Scale</span></div></div>`,
        js: `tl.fromTo('#sc-tr',{x:-220},{x:2050,duration:6.5,ease:'none'},0.2);`,
      };

    case 's28': // Risk Balance Scale Tilting!
      return {
        bg: '#1A2433', dark: true,
        html: `<svg viewBox="0 0 1920 1080" style="position:absolute;inset:0;width:100%;height:100%;">
          <rect width="1920" height="1080" fill="#1A2433"/>
          <polygon points="960,650 880,820 1040,820" fill="#F5B73B"/>
          <g id="beam" style="transform-origin:960px 650px;">
            <rect x="400" y="636" width="1120" height="26" rx="10" fill="#FFFFFF"/>
            <rect x="370" y="510" width="280" height="126" rx="14" fill="#14B8A6"/><text x="510" y="582" text-anchor="middle" font-size="30" font-weight="900" fill="#0B1F3A">BRAND MOAT</text>
            <rect x="1270" y="510" width="280" height="126" rx="14" fill="#E85D4A"/><text x="1410" y="566" text-anchor="middle" font-size="26" font-weight="900" fill="#FFFFFF">COSTS &amp;</text><text x="1410" y="602" text-anchor="middle" font-size="26" font-weight="900" fill="#FFFFFF">WAGE RISKS</text>
          </g>
        </svg>
        <div style="position:absolute;top:120px;left:0;right:0;text-align:center;"><div class="serif" style="font-size:60px;font-weight:700;color:#FFFFFF;">Even Giants Face <span style="color:#E85D4A;">Real Risks</span></div></div>`,
        js: `tl.to('#beam',{rotation:8,svgOrigin:'960 650',duration:1.4,yoyo:true,repeat:4,ease:'sine.inOut'},0.3);`,
      };

    case 's29': // Lesson 1 Split: Product vs Asset Engine
      return {
        bg: '#0B1F3A', dark: true,
        html: `<div style="position:relative;z-index:12;height:100%;display:grid;grid-template-columns:1fr 1fr;align-items:center;padding:80px 104px;gap:48px;">
          <div id="l1-a" style="background:rgba(255,255,255,0.07);border:3px solid #E85D4A;border-radius:24px;padding:64px 48px;text-align:center;"><div style="font-size:78px;">🍔</div><div class="serif" style="font-size:52px;font-weight:700;color:#FFFFFF;margin-top:16px;">The Product</div><div style="font-size:24px;color:#FCA5A5;margin-top:12px;">Brings people in the door</div></div>
          <div id="l1-b" style="background:#F5B73B;border-radius:24px;padding:64px 48px;text-align:center;"><div style="font-size:78px;">🏢</div><div class="serif" style="font-size:52px;font-weight:700;color:#0B1F3A;margin-top:16px;">The Asset</div><div style="font-size:24px;color:#0B1F3A;font-weight:700;margin-top:12px;">Builds lasting wealth</div></div>
        </div>`,
        js: `tl.from('#l1-a',{x:-90,opacity:0,duration:0.65,ease:'back.out(1.4)'},0.25);tl.from('#l1-b',{x:90,opacity:0,duration:0.65,ease:'back.out(1.4)'},1.8);`,
      };

    case 's30': // Lesson 2 Rotating Flywheel Loop!
      return {
        bg: '#0A2B26', dark: true,
        html: `<svg viewBox="0 0 1920 1080" style="position:absolute;inset:0;width:100%;height:100%;">
          <rect width="1920" height="1080" fill="#0A2B26"/>
          <g id="fw" style="transform-origin:960px 540px;">
            <circle cx="960" cy="540" r="245" fill="none" stroke="#14B8A6" stroke-width="18" stroke-dasharray="28 18"/>
            ${[['OWN LAND',960,295],['LEASE',1205,540],['SALES',960,785],['RENT',715,540]].map(([t,x,y])=>`<circle cx="${x}" cy="${y}" r="76" fill="#0B1F3A" stroke="#F5B73B" stroke-width="6"/><text x="${x}" y="${y+8}" text-anchor="middle" font-size="22" font-weight="900" fill="#F5B73B">${t}</text>`).join('')}
          </g>
          <text x="960" y="550" text-anchor="middle" font-family="Georgia,serif" font-size="40" font-weight="700" fill="#FFFFFF">COMPOUNDS</text>
        </svg>`,
        js: `tl.to('#fw',{rotation:180,svgOrigin:'960 540',duration:${dur},ease:'none'},0);`,
      };

    case 's31': // Lesson 3 Win-Win Dual Synchronized Bars
      return {
        bg: '#EEF5FB', dark: false,
        html: `<div style="position:relative;z-index:12;height:100%;display:flex;flex-direction:column;justify-content:center;align-items:center;gap:42px;padding:80px 140px;">
          <div class="serif" style="font-size:60px;font-weight:700;color:#0B1F3A;">Lesson 3: <span style="color:#0D9488;">Aligned Incentives</span></div>
          <div style="display:flex;align-items:flex-end;gap:90px;height:360px;border-bottom:5px solid #0B1F3A;">
            <div style="text-align:center;"><div id="ww1" style="width:220px;height:290px;background:#14B8A6;border-radius:16px 16px 0 0;transform-origin:bottom;"></div><div style="font-size:26px;font-weight:800;color:#0B1F3A;margin-top:12px;">Franchisee Sales ↑</div></div>
            <div style="text-align:center;"><div id="ww2" style="width:220px;height:290px;background:#F5B73B;border-radius:16px 16px 0 0;transform-origin:bottom;"></div><div style="font-size:26px;font-weight:800;color:#0B1F3A;margin-top:12px;">Corporate Rent ↑</div></div>
          </div>
        </div>`,
        js: `tl.from('#ww1,#ww2',{scaleY:0,duration:2.6,ease:'power2.out'},0.4);`,
      };

    default: // s32 Business Decode Flagship Branded Outro!
      return {
        bg: '#0B1F3A', dark: true,
        html: `<svg viewBox="0 0 1920 1080" style="position:absolute;inset:0;width:100%;height:100%;">
          <rect width="1920" height="1080" fill="#0B1F3A"/>
          <circle id="or1" cx="960" cy="540" r="320" fill="none" stroke="#14B8A6" stroke-width="3" stroke-dasharray="16 14" opacity="0.35"/>
          <circle id="or2" cx="960" cy="540" r="440" fill="none" stroke="#F5B73B" stroke-width="2" stroke-dasharray="8 20" opacity="0.28"/>
        </svg>
        <div style="position:relative;z-index:12;height:100%;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:28px;text-align:center;">
          <div id="ob" style="background:#F5B73B;color:#0B1F3A;padding:18px 48px;font-size:68px;font-weight:900;letter-spacing:0.06em;border-radius:10px;">BUSINESS DECODE</div>
          <div id="os" class="serif" style="font-size:40px;font-style:italic;color:#FFFFFF;">Where we decode the business behind everything.</div>
          <div id="oc" style="background:#14B8A6;color:#0B1F3A;padding:16px 40px;font-size:26px;font-weight:900;border-radius:999px;margin-top:8px;">Subscribe for Episode 02 →</div>
        </div>`,
        js: `tl.to('#or1',{rotation:90,svgOrigin:'960 540',duration:${dur},ease:'none'},0);tl.to('#or2',{rotation:-60,svgOrigin:'960 540',duration:${dur},ease:'none'},0);
             tl.from('#ob',{scale:0.75,opacity:0,duration:0.65,ease:'back.out(1.7)'},0.25);tl.from('#os',{y:24,opacity:0,duration:0.6},0.9);
             tl.from('#oc',{scale:0.8,opacity:0,duration:0.5,ease:'back.out(1.7)'},1.6);tl.to('#oc',{scale:1.06,duration:0.75,yoyo:true,repeat:8,ease:'sine.inOut'},2.4);`,
      };
  }
}

function buildHtml(sc) {
  const spec = getScene(sc);
  const cues = buildPhraseCues(sc);
  return `<!DOCTYPE html><html lang="en"><head><meta charset="UTF-8"/><style>${CSS}</style><script src="assets/gsap.min.js"></script></head>
<body style="background:${spec.bg};">
<div id="root" data-composition-id="scene" data-start="0" data-duration="${sc.duration}" data-width="${W}" data-height="${H}" style="background:${spec.bg};">
  <div class="prog"><div class="prog-f" id="pr"></div></div>
  <div class="hud"><span class="ch-pill">${sc.chapter}</span><span class="wm" style="color:${spec.dark ? '#F8FAFC' : '#0B1F3A'};">BUSINESS DECODE</span></div>
  ${spec.html}
  <div class="sub"><div class="sub-in" id="cap-box"><span id="cap-tx">${cues[0]?.text || ''}</span></div></div>
</div>
<script>
const tl = gsap.timeline({ paused: true });
tl.fromTo('#pr',{width:'${((sc.startTime / 300) * 100).toFixed(2)}%'},{width:'${((sc.endTime / 300) * 100).toFixed(2)}%',duration:${sc.duration},ease:'none'},0);
${spec.js}
${captionAnimJs(cues)}
tl.set({},{},${sc.duration});
window.__timelines = { scene: tl };
tl.progress(0);
</script>
</body></html>`;
}

async function renderScene(sc) {
  const outMp4 = path.join(scenesOutDir, `${sc.id}.mp4`);
  if (fs.existsSync(outMp4) && fs.statSync(outMp4).size > 100000 && process.env.FORCE_REBUILD !== '1') return;
  const dir = path.join(tmpDir, sc.id);
  fs.rmSync(dir, { recursive: true, force: true });
  fs.mkdirSync(path.join(dir, 'assets'), { recursive: true });
  fs.copyFileSync(gsapSrc, path.join(dir, 'assets', 'gsap.min.js'));
  fs.writeFileSync(path.join(dir, 'index.html'), buildHtml(sc), 'utf8');
  console.log(`Rendering v2 ${sc.id} (${sc.title} · ${sc.duration}s)...`);
  await execFileAsync(process.execPath, [hyperframesBin, 'render', dir, '--output', outMp4, '--fps', '30', '--quality', 'high', '--low-memory-mode'], { maxBuffer: 25 * 1024 * 1024 });
}

async function main() {
  const tl = JSON.parse(fs.readFileSync(path.join(workRoot, 'timeline.json'), 'utf8'));
  for (const sc of tl.scenes) await renderScene(sc);
  const listPath = path.join(v2Root, 'concat_list.txt');
  fs.writeFileSync(listPath, tl.scenes.map(s => `file '${path.join(scenesOutDir, s.id + '.mp4').replace(/\\/g, '/')}'`).join('\n'), 'utf8');
  console.log(`Stitching 32 unique interactive scenes + 300.00s audio -> ${finalMp4}...`);
  await execFileAsync('ffmpeg', [
    '-y', '-f', 'concat', '-safe', '0', '-i', listPath,
    '-i', path.join(workRoot, 'master_audio.wav'),
    '-map', '0:v:0', '-map', '1:a:0', '-t', '300',
    '-c:v', 'libx264', '-preset', 'fast', '-crf', '20', '-pix_fmt', 'yuv420p', '-r', '30',
    '-af', 'loudnorm=I=-14:TP=-1.5:LRA=9', '-c:a', 'aac', '-b:a', '192k', '-ar', '44100', '-movflags', '+faststart',
    finalMp4,
  ], { maxBuffer: 25 * 1024 * 1024 });
  console.log('BD_5MIN_V2_INTERACTIVE_SUCCESS ->', finalMp4);
}

main().catch((e) => { console.error(e.stderr || e.message || e); process.exit(1); });
