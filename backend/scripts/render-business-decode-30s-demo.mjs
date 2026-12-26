#!/usr/bin/env node
/**
 * Business Decode — 30-Second Documentary Animation System Demo (1920x1080 @ 30fps)
 * Inspired directly by the 20 reference frames in backend/external-skill/business-documentry-animation-skill/
 * Bright flat-editorial corporate vector animation:
 *   Shot 1 (00–07s): Modern Office Strategy (checklist, rotating gears, gesturing presenter, window skyline)
 *   Shot 2 (07–15s): Automated Factory Floor (moving conveyor belt boxes, articulated robot arm, worker, profit monitor)
 *   Shot 3 (15–22s): Global Supply Chain & World Map (animated route arcs, moving delivery truck, pulsing hubs)
 *   Shot 4 (22–30s): Revenue Growth Chart & Business Decode Brand Close (drawn line graph, KPI boxes, presenter)
 *
 * Output: backend/uploads/shorts/business-decode-30s-demo-1080p.mp4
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
const workRoot = path.resolve(backendRoot, 'uploads/shorts/business-decode-30s-demo');
const scenesOutDir = path.join(workRoot, 'scenes');
const tmpDir = path.join(workRoot, '_hf_tmp');
const finalMp4 = path.resolve(backendRoot, 'uploads/shorts/business-decode-30s-demo-1080p.mp4');
const hyperframesBin = path.resolve(backendRoot, 'node_modules/hyperframes/bin/hyperframes.mjs');
const gsapSrc = path.resolve(backendRoot, 'node_modules/hyperframes/dist/vendor/npm/gsap@3.15.0/dist/gsap.min.js');

fs.mkdirSync(scenesOutDir, { recursive: true });
fs.mkdirSync(tmpDir, { recursive: true });

const W = 1920;
const H = 1080;

// Editorial corporate vector character — proper tailored shoulders, lapels, tie & articulated pointing arm!
// Origin (x, y) is BOTTOM OF FEET on the ground line. Total height ≈ 290px * scale.
function corpChar(role, id, x, y, scale = 1, pointing = false) {
  const map = {
    exec: { suit: '#1E3A5F', shirt: '#FFFFFF', tie: '#E85D4A', pants: '#152840', skin: '#F1C59E', hair: '#2A1F1B', hat: false },
    worker: { suit: '#0F9D8A', shirt: '#E2E8F0', tie: '#0F9D8A', pants: '#1E293B', skin: '#E5B187', hair: '#1F2937', hat: true },
    analyst: { suit: '#2B6CB0', shirt: '#FFFFFF', tie: '#F59E0B', pants: '#1A365D', skin: '#EDBD96', hair: '#3B2820', hat: false },
  };
  const c = map[role] || map.exec;
  const rArm = pointing ? -58 : 12;
  return `
  <g id="${id}" transform="translate(${x},${y}) scale(${scale})">
    <ellipse cx="0" cy="4" rx="46" ry="9" fill="rgba(18,52,88,0.16)"/>
    <!-- Legs -->
    <path d="M-26 -110 L-24 -6 L-6 -6 L-2 -110 Z" fill="${c.pants}"/>
    <path d="M2 -110 L6 -6 L24 -6 L26 -110 Z" fill="${c.pants}"/>
    <path d="M-28 -8 L-4 -8 L-4 2 L-32 2 Z" fill="#0F172A"/>
    <path d="M4 -8 L28 -8 L32 2 L4 2 Z" fill="#0F172A"/>
    <g class="char-upper">
      <!-- Left Arm -->
      <g class="arm-l" transform="translate(-38, -198) rotate(14)">
        <rect x="-10" y="0" width="20" height="78" rx="9" fill="${c.suit}"/>
        <circle cx="0" cy="82" r="10" fill="${c.skin}"/>
      </g>
      <!-- Tailored Torso -->
      <path d="M-40 -206 C-42 -214, 42 -214, 40 -206 L32 -106 L-32 -106 Z" fill="${c.suit}"/>
      <polygon points="-14,-210 14,-210 0,-156" fill="${c.shirt}"/>
      <polygon points="-5,-200 5,-200 7,-148 0,-138 -7,-148" fill="${c.tie}"/>
      <!-- Right Articulated Arm -->
      <g class="arm-r" transform="translate(38, -198) rotate(${rArm})">
        <rect x="-10" y="0" width="20" height="78" rx="9" fill="${c.suit}"/>
        <circle cx="0" cy="82" r="10" fill="${c.skin}"/>
      </g>
      <!-- Neck & Head -->
      <rect x="-10" y="-232" width="20" height="26" rx="6" fill="${c.skin}"/>
      <ellipse cx="0" cy="-254" rx="28" ry="33" fill="${c.skin}"/>
      ${c.hat
        ? `<path d="M-32 -266 C-32 -302, 32 -302, 32 -266 Z" fill="#F59E0B"/><rect x="-36" y="-268" width="72" height="9" rx="4" fill="#D97706"/>`
        : `<path d="M-28 -256 C-30 -296, 30 -296, 28 -256 C18 -276, -16 -278, -28 -256 Z" fill="${c.hair}"/>`
      }
      <ellipse class="char-eye" cx="-9" cy="-254" rx="3.2" ry="4" fill="#1E293B"/>
      <ellipse class="char-eye" cx="9" cy="-254" rx="3.2" ry="4" fill="#1E293B"/>
      <path d="M-8 -237 Q0 -231 8 -237" fill="none" stroke="#8D5A44" stroke-width="2.8" stroke-linecap="round"/>
    </g>
  </g>`;
}

// Reusable crisp SVG gear
function svgGear(id, cx, cy, r, teeth = 8, color = '#6495C6') {
  let d = '';
  for (let i = 0; i < teeth; i++) {
    const a1 = (i / teeth) * Math.PI * 2;
    const a2 = a1 + (Math.PI / teeth) * 0.45;
    const a3 = a1 + (Math.PI / teeth) * 1.0;
    const a4 = a1 + (Math.PI / teeth) * 1.45;
    const R = r * 1.24;
    const pts = [
      [cx + Math.cos(a1) * r, cy + Math.sin(a1) * r],
      [cx + Math.cos(a2) * R, cy + Math.sin(a2) * R],
      [cx + Math.cos(a3) * R, cy + Math.sin(a3) * R],
      [cx + Math.cos(a4) * r, cy + Math.sin(a4) * r],
    ];
    d += (i === 0 ? `M${pts[0][0].toFixed(1)},${pts[0][1].toFixed(1)} ` : `L${pts[0][0].toFixed(1)},${pts[0][1].toFixed(1)} `) +
      `L${pts[1][0].toFixed(1)},${pts[1][1].toFixed(1)} L${pts[2][0].toFixed(1)},${pts[2][1].toFixed(1)} L${pts[3][0].toFixed(1)},${pts[3][1].toFixed(1)} `;
  }
  d += 'Z';
  return `<g id="${id}" style="transform-origin:${cx}px ${cy}px;"><path d="${d}" fill="${color}"/><circle cx="${cx}" cy="${cy}" r="${(r * 0.42).toFixed(1)}" fill="#EEF5FB"/></g>`;
}

const BASE_CSS = `
* { box-sizing: border-box; margin: 0; padding: 0; }
html, body { width: ${W}px; height: ${H}px; overflow: hidden; -webkit-font-smoothing: antialiased; font-family: 'Segoe UI', Arial, sans-serif; }
#root { position: relative; width: ${W}px; height: ${H}px; overflow: hidden; background: #EEF5FB; }
.hud-top {
  position: absolute; top: 34px; left: 68px; right: 68px;
  display: flex; justify-content: space-between; align-items: center; z-index: 40;
}
.bd-tag {
  background: #123458; color: #FFFFFF; padding: 8px 18px; border-radius: 6px;
  font-size: 14px; font-weight: 800; letter-spacing: 0.14em;
}
.hud-lbl { font-size: 15px; font-weight: 700; color: #3B6088; letter-spacing: 0.08em; text-transform: uppercase; }
.sub-wrap {
  position: absolute; bottom: 34px; left: 0; right: 0;
  display: flex; justify-content: center; z-index: 50;
}
.sub-pill {
  background: rgba(18, 52, 88, 0.92); color: #FFFFFF;
  border-left: 5px solid #F59E0B; padding: 13px 30px;
  font-size: 25px; font-weight: 600; border-radius: 4px;
}
.prog { position: absolute; top: 0; left: 0; right: 0; height: 5px; background: rgba(18,52,88,0.12); z-index: 60; }
.prog-fill { height: 100%; width: 0%; background: #F59E0B; }
`;

function getShotSpec(sh) {
  const dur = Number(sh.duration);
  const idle = `
    tl.to('.char-upper', { y: -4, duration: 1.5, yoyo: true, repeat: ${Math.max(1, Math.floor(dur / 1.6))}, ease: 'sine.inOut' }, 0.2);
    tl.to('.char-eye', { scaleY: 0.12, transformOrigin: 'center center', duration: 0.1, yoyo: true, repeat: 1, repeatDelay: 2.6 }, 1.2);`;

  switch (sh.id) {
    // =========================================================
    // SHOT 1 (00–07s): MODERN BOARDROOM / OFFICE STRATEGY
    // =========================================================
    case 'shot_01':
      return {
        bg: '#EEF5FB',
        html: `
          <svg viewBox="0 0 1920 1080" style="position:absolute;inset:0;width:100%;height:100%;">
            <!-- Soft office wall & bright sky window -->
            <rect width="1920" height="1080" fill="#EEF5FB"/>
            <rect x="0" y="845" width="1920" height="235" fill="#DCE8F2"/>
            <line x1="0" y1="845" x2="1920" y2="845" stroke="#B6CBE0" stroke-width="4"/>
            <!-- Large modern office window -->
            <rect x="110" y="130" width="460" height="430" rx="10" fill="#CBE4F5" stroke="#FFFFFF" stroke-width="14"/>
            <rect x="110" y="420" width="110" height="140" fill="#A9CBE4"/>
            <rect x="240" y="340" width="130" height="220" fill="#9BC0DC"/>
            <rect x="390" y="390" width="120" height="170" fill="#A9CBE4"/>
            <line x1="340" y1="130" x2="340" y2="560" stroke="#FFFFFF" stroke-width="10"/>
            <line x1="110" y1="345" x2="570" y2="345" stroke="#FFFFFF" stroke-width="10"/>
            <!-- Rotating blueprint gears behind clipboard -->
            ${svgGear('g1', 1295, 290, 68, 9, '#9DC3E6')}
            ${svgGear('g2', 1425, 360, 44, 7, '#6FA8DC')}
            <!-- Giant Checklist Clipboard -->
            <g id="sh1-board" transform="translate(800, 175)">
              <rect x="0" y="24" width="430" height="530" rx="26" fill="#FFFFFF" stroke="#123458" stroke-width="12"/>
              <rect x="130" y="0" width="170" height="52" rx="14" fill="#123458"/>
              <circle cx="215" cy="24" r="10" fill="#EEF5FB"/>
              ${[135, 245, 355].map((y, i) => `
                <rect x="48" y="${y}" width="54" height="54" rx="10" fill="#EEF5FB" stroke="#123458" stroke-width="6"/>
                <path class="chk-mark" d="M60 ${y+28} L74 ${y+42} L96 ${y+14}" fill="none" stroke="#0F9D8A" stroke-width="8" stroke-linecap="round" stroke-linejoin="round" stroke-dasharray="60" stroke-dashoffset="60"/>
                <rect x="128" y="${y+10}" width="248" height="16" rx="8" fill="#123458"/>
                <rect x="128" y="${y+36}" width="170" height="12" rx="6" fill="#94B3D1"/>`).join('')}
            </g>
            <!-- Mini rising strategy chart -->
            <g id="sh1-chart" transform="translate(1310, 440)">
              <rect width="470" height="310" rx="16" fill="#FFFFFF" stroke="#C5D8EA" stroke-width="4"/>
              ${[0,1,2,3].map((i)=>`<rect class="sh1-bar" x="${60+i*92}" y="${255-(i+1)*44}" width="56" height="${(i+1)*44}" rx="6" fill="${i===3?'#0F9D8A':'#3B82F6'}" style="transform-origin:${88+i*92}px 255px;"/>`).join('')}
              <path id="sh1-arrow" d="M55 215 L150 170 L250 130 L385 52" fill="none" stroke="#123458" stroke-width="7" stroke-linecap="round" stroke-dasharray="420" stroke-dashoffset="420"/>
              <polygon points="385,38 412,48 392,72" fill="#123458"/>
            </g>
            <!-- Potted office plant -->
            <g transform="translate(195, 845)">
              <path d="M-28 0 L-36 -70 L36 -70 L28 0 Z" fill="#C97B4B"/>
              <ellipse cx="-18" cy="-115" rx="22" ry="48" fill="#2E8B57" transform="rotate(-24 -18 -115)"/>
              <ellipse cx="18" cy="-115" rx="22" ry="48" fill="#3FA36C" transform="rotate(24 18 -115)"/>
              <ellipse cx="0" cy="-145" rx="20" ry="56" fill="#227046"/>
            </g>
            <!-- Grounded Presenting Executive -->
            ${corpChar('exec', 'sh1-exec', 560, 845, 1.55, true)}
          </svg>`,
        script: `
          tl.to('#g1', { rotation: 180, svgOrigin: '1295 290', duration: ${dur}, ease: 'none' }, 0);
          tl.to('#g2', { rotation: -240, svgOrigin: '1425 360', duration: ${dur}, ease: 'none' }, 0);
          tl.from('#sh1-exec', { x: -90, opacity: 0, duration: 0.65, ease: 'power3.out' }, 0.1);
          tl.to('#sh1-exec .arm-r', { rotation: -70, duration: 0.8, yoyo: true, repeat: 2, ease: 'sine.inOut' }, 0.9);
          tl.from('#sh1-board', { y: 60, opacity: 0, duration: 0.65, ease: 'back.out(1.4)' }, 0.2);
          tl.to('.chk-mark', { strokeDashoffset: 0, duration: 0.45, stagger: 0.65, ease: 'power2.out' }, 0.9);
          tl.from('.sh1-bar', { scaleY: 0, duration: 0.65, stagger: 0.22, ease: 'back.out(1.4)' }, 1.4);
          tl.to('#sh1-arrow', { strokeDashoffset: 0, duration: 1.1, ease: 'power2.out' }, 2.2);
          ${idle}`,
      };

    // =========================================================
    // SHOT 2 (07–15s): AUTOMATED FACTORY FLOOR (REAL MOTION!)
    // =========================================================
    case 'shot_02':
      return {
        bg: '#E8F0F4',
        html: `
          <svg viewBox="0 0 1920 1080" style="position:absolute;inset:0;width:100%;height:100%;">
            <rect width="1920" height="1080" fill="#E8F0F4"/>
            <!-- Factory back wall windows -->
            ${[120, 620, 1120, 1560].map(x=>`<rect x="${x}" y="110" width="240" height="290" fill="#D2E3EE" stroke="#FFFFFF" stroke-width="10"/>`).join('')}
            <!-- Solid factory floor -->
            <rect x="0" y="830" width="1920" height="250" fill="#23374D"/>
            <rect x="0" y="820" width="1920" height="14" fill="#3B5B7C"/>
            <!-- Wall Profit Monitor -->
            <g transform="translate(1280, 180)">
              <rect width="460" height="270" rx="14" fill="#FFFFFF" stroke="#123458" stroke-width="8"/>
              <text x="36" y="54" font-family="Segoe UI, sans-serif" font-size="24" font-weight="800" fill="#123458">PRODUCTION OUTPUT</text>
              ${[0,1,2,3,4,5].map(i=>`<rect class="fac-bar" x="${42+i*64}" y="${225-(i+1)*24}" width="42" height="${(i+1)*24}" rx="4" fill="#0F9D8A" style="transform-origin:${63+i*64}px 225px;"/>`).join('')}
            </g>
            <!-- Overhead rotating gears -->
            ${svgGear('fg1', 280, 210, 56, 8, '#7CA5C9')}
            ${svgGear('fg2', 392, 265, 38, 7, '#4F81B0')}
            <!-- Articulated Industrial Robotic Arm -->
            <g transform="translate(880, 620)">
              <rect x="-56" y="-20" width="112" height="44" rx="8" fill="#123458"/>
              <g id="rob-arm1" style="transform-origin:0px 0px;">
                <rect x="-18" y="-190" width="36" height="196" rx="12" fill="#F59E0B" stroke="#123458" stroke-width="5"/>
                <circle cx="0" cy="0" r="22" fill="#123458"/>
                <g id="rob-arm2" transform="translate(0, -180)" style="transform-origin:0px 0px;">
                  <rect x="-14" y="-16" width="175" height="28" rx="10" fill="#F59E0B" stroke="#123458" stroke-width="5"/>
                  <circle cx="0" cy="-2" r="18" fill="#123458"/>
                  <path d="M160 -20 L185 -20 L195 16 M160 16 L185 16 L195 -20" fill="none" stroke="#123458" stroke-width="6" stroke-linecap="round"/>
                </g>
              </g>
            </g>
            <!-- Conveyor Belt Structure -->
            <rect x="0" y="655" width="1920" height="46" fill="#123458"/>
            <rect x="140" y="701" width="26" height="122" fill="#3B5B7C"/>
            <rect x="940" y="701" width="26" height="122" fill="#3B5B7C"/>
            <rect x="1720" y="701" width="26" height="122" fill="#3B5B7C"/>
            <!-- Spinning rollers -->
            ${Array.from({length:16},(_,i)=>`<circle class="roller" cx="${70+i*120}" cy="678" r="13" fill="#6FA8DC" stroke="#FFFFFF" stroke-width="3"/>`).join('')}
            <!-- Moving product boxes on conveyor belt! -->
            <g id="box-1" transform="translate(-140, 560)"><rect width="128" height="94" rx="8" fill="#D98E4A" stroke="#7C4718" stroke-width="4"/><rect x="48" y="0" width="32" height="94" fill="#F5C089" opacity="0.55"/></g>
            <g id="box-2" transform="translate(-140, 560)"><rect width="128" height="94" rx="8" fill="#3B82F6" stroke="#123458" stroke-width="4"/><rect x="48" y="0" width="32" height="94" fill="#93C5FD" opacity="0.55"/></g>
            <g id="box-3" transform="translate(-140, 560)"><rect width="128" height="94" rx="8" fill="#D98E4A" stroke="#7C4718" stroke-width="4"/><rect x="48" y="0" width="32" height="94" fill="#F5C089" opacity="0.55"/></g>
            <!-- Grounded Factory Worker with hard hat (clearly in front on floor!) -->
            ${corpChar('worker', 'sh2-wrk', 280, 910, 1.38, true)}
          </svg>`,
        script: `
          tl.to('#fg1', { rotation: 210, svgOrigin: '280 210', duration: ${dur}, ease: 'none' }, 0);
          tl.to('#fg2', { rotation: -270, svgOrigin: '392 265', duration: ${dur}, ease: 'none' }, 0);
          tl.to('#rob-arm1', { rotation: -18, transformOrigin: '0px 0px', duration: 1.4, yoyo: true, repeat: 4, ease: 'sine.inOut' }, 0.2);
          tl.to('#rob-arm2', { rotation: 26, transformOrigin: '0px 0px', duration: 1.4, yoyo: true, repeat: 4, ease: 'sine.inOut' }, 0.2);
          tl.fromTo('#box-1', { x: -160 }, { x: 2050, duration: 6.2, ease: 'none' }, 0.0);
          tl.fromTo('#box-2', { x: -160 }, { x: 2050, duration: 6.2, ease: 'none' }, 2.1);
          tl.fromTo('#box-3', { x: -160 }, { x: 2050, duration: 6.2, ease: 'none' }, 4.2);
          tl.from('.fac-bar', { scaleY: 0, duration: 0.7, stagger: 0.25, ease: 'back.out(1.4)' }, 0.5);
          tl.from('#sh2-wrk', { x: -70, opacity: 0, duration: 0.6 }, 0.25);
          ${idle}`,
      };

    // =========================================================
    // SHOT 3 (15–22s): GLOBAL SUPPLY CHAIN & WORLD MAP
    // =========================================================
    case 'shot_03':
      return {
        bg: '#F4F8FB',
        html: `
          <svg viewBox="0 0 1920 1080" style="position:absolute;inset:0;width:100%;height:100%;">
            <rect width="1920" height="1080" fill="#F4F8FB"/>
            <!-- Soft blue stylized world map -->
            <g fill="#C8DFEE" stroke="#FFFFFF" stroke-width="4">
              <path d="M160,230 L470,175 L560,310 L480,490 L340,515 L220,440 Z"/>
              <path d="M430,540 L570,580 L615,760 L505,890 L440,800 L405,660 Z"/>
              <path d="M850,210 L1100,190 L1140,340 L980,385 L870,350 Z"/>
              <path d="M880,425 L1120,415 L1210,630 L1090,835 L970,790 L905,590 Z"/>
              <path d="M1140,200 L1690,220 L1780,440 L1600,565 L1360,540 L1180,410 Z"/>
              <path d="M1500,680 L1720,670 L1765,820 L1585,845 L1490,770 Z"/>
            </g>
            <!-- Animated curved shipping arcs -->
            ${[
              ['M380,350 Q660,140 960,295', '#123458'],
              ['M960,295 Q1220,160 1440,390', '#0F9D8A'],
              ['M380,350 Q410,560 510,690', '#F59E0B'],
              ['M1440,390 Q1580,550 1620,745', '#E85D4A'],
            ].map(([d,col])=>`<path class="map-arc" d="${d}" fill="none" stroke="${col}" stroke-width="6" stroke-dasharray="14 10" stroke-linecap="round"/>`).join('')}
            <!-- Hub nodes -->
            ${[[380,350,'NORTH AMERICA'],[960,295,'EUROPE HUB'],[1440,390,'ASIA FACTORY'],[510,690,'LATAM'],[1620,745,'OCEANIA']].map(([cx,cy,lbl])=>`
              <g class="hub-dot" transform="translate(${cx},${cy})">
                <circle class="hub-ping" r="24" fill="#F59E0B" opacity="0.32"/>
                <circle r="11" fill="#123458" stroke="#FFFFFF" stroke-width="4"/>
                <rect x="-78" y="-44" width="156" height="26" rx="13" fill="#123458"/>
                <text y="-26" text-anchor="middle" font-family="Segoe UI, sans-serif" font-size="13" font-weight="800" fill="#FFFFFF">${lbl}</text>
              </g>`).join('')}
            <!-- Ground Highway & Moving Blue Delivery Truck -->
            <rect x="0" y="885" width="1920" height="8" fill="#123458"/>
            <g id="sh3-truck" transform="translate(-260, 770)">
              <rect x="0" y="18" width="170" height="84" rx="10" fill="#123458"/>
              <rect x="24" y="38" width="122" height="44" rx="6" fill="#3B82F6"/>
              <path d="M170 42 L222 42 L242 74 L242 102 L170 102 Z" fill="#F59E0B"/>
              <polygon points="180,50 214,50 226,72 180,72" fill="#E2F1FA"/>
              <circle cx="42" cy="108" r="18" fill="#0F172A" stroke="#FFFFFF" stroke-width="4"/>
              <circle cx="142" cy="108" r="18" fill="#0F172A" stroke="#FFFFFF" stroke-width="4"/>
              <circle cx="212" cy="108" r="18" fill="#0F172A" stroke="#FFFFFF" stroke-width="4"/>
            </g>
          </svg>`,
        script: `
          tl.from('.hub-dot', { scale: 0, opacity: 0, transformOrigin: 'center center', duration: 0.45, stagger: 0.35, ease: 'back.out(2)' }, 0.25);
          tl.to('.hub-ping', { scale: 1.8, opacity: 0, transformOrigin: 'center center', duration: 1.3, repeat: 5, ease: 'power1.out' }, 0.6);
          tl.from('.map-arc', { opacity: 0, duration: 0.9, stagger: 0.45 }, 0.65);
          tl.fromTo('#sh3-truck', { x: -280 }, { x: 2040, duration: ${dur * 0.95}, ease: 'none' }, 0.1);`,
      };

    // =========================================================
    // SHOT 4 (22–30s): REVENUE CHART + BUSINESS DECODE OUTRO
    // =========================================================
    default:
      return {
        bg: '#F8FAFC',
        html: `
          <svg viewBox="0 0 1920 1080" style="position:absolute;inset:0;width:100%;height:100%;">
            <rect width="1920" height="1080" fill="#F8FAFC"/>
            <rect x="0" y="845" width="1920" height="235" fill="#E6EEF6"/>
            <!-- Clean Sales Revenue Chart Card -->
            <g id="sh4-card" transform="translate(560, 155)">
              <rect width="1180" height="630" rx="22" fill="#FFFFFF" stroke="#D2E0EE" stroke-width="4"/>
              <text x="58" y="76" font-family="Segoe UI, sans-serif" font-size="38" font-weight="800" fill="#123458">Revenue Growth (Illustrative Demo)</text>
              ${[150, 250, 350, 450].map(y=>`<line x1="80" y1="${y}" x2="1100" y2="${y}" stroke="#E2ECF5" stroke-width="3"/>`).join('')}
              <line x1="80" y1="510" x2="1100" y2="510" stroke="#123458" stroke-width="5"/>
              <!-- Rising bars -->
              ${[120, 165, 220, 290, 365].map((h,i)=>`<rect class="sh4-bar" x="${135+i*190}" y="${510-h}" width="92" height="${h}" rx="10" fill="${i===4?'#0F9D8A':'#3B82F6'}" style="transform-origin:${181+i*190}px 510px;"/>`).join('')}
              <!-- Smoothly drawn line graph over bars -->
              <path id="sh4-line" d="M181,390 L371,345 L561,290 L751,220 L941,145" fill="none" stroke="#F59E0B" stroke-width="9" stroke-linecap="round" stroke-linejoin="round" stroke-dasharray="1050" stroke-dashoffset="1050"/>
              ${[[181,390,'2020'],[371,345,'2021'],[561,290,'2022'],[751,220,'2023'],[941,145,'2024']].map(([cx,cy,yr])=>`
                <circle class="sh4-pt" cx="${cx}" cy="${cy}" r="14" fill="#FFFFFF" stroke="#123458" stroke-width="6"/>
                <text x="${cx}" y="558" text-anchor="middle" font-family="Segoe UI, sans-serif" font-size="24" font-weight="700" fill="#475569">${yr}</text>`).join('')}
            </g>
            ${corpChar('analyst', 'sh4-an', 310, 845, 1.5, true)}
          </svg>
          <!-- Clean end brand card fades in smoothly at 5.2s -->
          <div id="sh4-end" style="position:absolute;inset:0;background:#123458;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:22px;opacity:0;z-index:45;">
            <div style="background:#F59E0B;color:#123458;padding:14px 40px;font-size:56px;font-weight:900;letter-spacing:0.06em;border-radius:8px;">BUSINESS DECODE</div>
            <div style="font-size:30px;color:#E2F1FA;font-weight:500;">Original 2D Documentary Animation System · 1080p Demo Verified</div>
          </div>`,
        script: `
          tl.from('#sh4-an', { x: -80, opacity: 0, duration: 0.6 }, 0.15);
          tl.from('#sh4-card', { y: 40, opacity: 0, duration: 0.6, ease: 'power3.out' }, 0.2);
          tl.from('.sh4-bar', { scaleY: 0, duration: 0.7, stagger: 0.22, ease: 'back.out(1.4)' }, 0.6);
          tl.to('#sh4-line', { strokeDashoffset: 0, duration: 1.8, ease: 'power2.out' }, 1.0);
          tl.from('.sh4-pt', { scale: 0, transformOrigin: 'center center', duration: 0.35, stagger: 0.3, ease: 'back.out(2)' }, 1.1);
          tl.to('#sh4-end', { opacity: 1, duration: 0.55, ease: 'power2.inOut' }, 5.2);
          ${idle}`,
      };
  }
}

function buildHtml(sh, totalDur) {
  const dur = Number(sh.duration);
  const spec = getShotSpec(sh);
  return `<!DOCTYPE html>
<html lang="en">
<head><meta charset="UTF-8"/><style>${BASE_CSS}</style><script src="assets/gsap.min.js"></script></head>
<body style="background:${spec.bg};">
<div id="root" data-composition-id="scene" data-start="0" data-duration="${dur}" data-width="${W}" data-height="${H}" style="background:${spec.bg};">
  <div class="prog"><div class="prog-fill" id="prog"></div></div>
  <div class="hud-top"><span class="bd-tag">BUSINESS DECODE</span><span class="hud-lbl">${sh.title}</span></div>
  ${spec.html}
  <div class="sub-wrap"><div class="sub-pill">${sh.subtitle}</div></div>
</div>
<script>
const tl = gsap.timeline({ paused: true });
tl.fromTo('#prog', { width: '${((sh.start / totalDur) * 100).toFixed(2)}%' }, { width: '${((sh.end / totalDur) * 100).toFixed(2)}%', duration: ${dur}, ease: 'none' }, 0);
${spec.script}
tl.set({}, {}, ${dur});
window.__timelines = { scene: tl };
tl.progress(0);
</script>
</body></html>`;
}

async function renderOne(sh, totalDur) {
  const scDir = path.join(tmpDir, sh.id);
  fs.rmSync(scDir, { recursive: true, force: true });
  fs.mkdirSync(path.join(scDir, 'assets'), { recursive: true });
  fs.copyFileSync(gsapSrc, path.join(scDir, 'assets', 'gsap.min.js'));
  fs.writeFileSync(path.join(scDir, 'index.html'), buildHtml(sh, totalDur), 'utf8');
  const outMp4 = path.join(scenesOutDir, `${sh.id}.mp4`);
  if (fs.existsSync(outMp4) && fs.statSync(outMp4).size > 100000 && sh.id !== 'shot_02') {
    console.log(`  CACHED ${sh.id}.mp4`);
    return;
  }
  console.log(`Rendering 30s demo ${sh.id} (${sh.title}, ${sh.duration}s)...`);
  await execFileAsync(process.execPath, [hyperframesBin, 'render', scDir, '--output', outMp4, '--fps', '30', '--quality', 'high', '--low-memory-mode'], { maxBuffer: 25 * 1024 * 1024 });
  console.log(`  DONE ${sh.id}.mp4`);
}

async function main() {
  const tl = JSON.parse(fs.readFileSync(path.join(workRoot, 'timeline.json'), 'utf8'));
  for (const sh of tl.shots) await renderOne(sh, tl.totalDuration);

  const inputs = [];
  const filters = [];
  const trDur = 0.30;
  tl.shots.forEach((sh, i) => {
    inputs.push('-i', path.join(scenesOutDir, `${sh.id}.mp4`));
    const pad = i < tl.shots.length - 1 ? `,tpad=stop_mode=clone:stop_duration=${trDur}` : '';
    filters.push(`[${i}:v]fps=30,setsar=1,format=yuv420p,settb=1/30${pad}[v${i}]`);
  });
  inputs.push('-i', path.join(workRoot, 'master_audio.wav'));

  let cur = '[v0]';
  let off = Number(tl.shots[0].duration);
  const trs = ['smoothleft', 'wipeleft', 'fade'];
  for (let i = 1; i < tl.shots.length; i++) {
    const out = i === tl.shots.length - 1 ? '[vout]' : `[vx${i}]`;
    filters.push(`${cur}[v${i}]xfade=transition=${trs[i - 1]}:duration=${trDur}:offset=${off.toFixed(3)}${out}`);
    cur = out;
    off += Number(tl.shots[i].duration);
  }

  await execFileAsync('ffmpeg', [
    '-y', ...inputs, '-filter_complex', filters.join(';'),
    '-map', '[vout]', '-map', `${tl.shots.length}:a`,
    '-t', '30', '-c:v', 'libx264', '-preset', 'fast', '-crf', '19', '-pix_fmt', 'yuv420p', '-r', '30',
    '-af', 'loudnorm=I=-14:TP=-1.5:LRA=9', '-c:a', 'aac', '-b:a', '192k', '-ar', '44100', '-movflags', '+faststart',
    finalMp4,
  ], { maxBuffer: 25 * 1024 * 1024 });
  console.log('DEMO_30S_SUCCESS ->', finalMp4);
}

main().catch((e) => { console.error(e.stderr || e.message || e); process.exit(1); });
