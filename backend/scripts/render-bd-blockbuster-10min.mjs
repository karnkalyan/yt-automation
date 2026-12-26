import fs from 'fs';
import path from 'path';
import { execFileSync } from 'child_process';
import { google } from 'googleapis';
import { prisma } from '../src/config/db.js';
import { getAuthorizedClient, updateVideoThumbnail } from '../src/services/youtubeService.js';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const BACKEND_ROOT = path.resolve(__dirname, '..');
const FFMPEG_BIN = process.env.FFMPEG_BIN || (process.platform === 'win32' ? 'ffmpeg.exe' : 'ffmpeg');

const OUT_DIR = path.join(BACKEND_ROOT, 'uploads', 'shorts', 'bd-blockbuster-10min-pro');
const FINAL_MP4 = path.join(BACKEND_ROOT, 'uploads', 'shorts', 'bd-blockbuster-10min-pro-1080p.mp4');
const HF_BIN = path.join(BACKEND_ROOT, 'node_modules', 'hyperframes', 'bin', 'hyperframes.mjs');
const GSAP_JS = path.join(BACKEND_ROOT, 'node_modules', 'hyperframes', 'dist', 'vendor', 'npm', 'gsap@3.15.0', 'dist', 'gsap.min.js');
const BD_ACCOUNT_ID = 'cmxzpavdg0p14i24ckphn2ir0';

function esc(s) {
  return String(s || '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

// ============================================================================
// AUTHENTIC BRAND VECTOR LOGOS (Netflix 3D Ribbon 'N' + Wordmark, Blockbuster Ticket)
// ============================================================================
function netflixRibbonN(id, x, y, scale = 1) {
  // Authentic 3-bar folded red ribbon 'N' with darker side legs & bright center ribbon + shadow
  return `<g id="${id}" transform="translate(${x},${y}) scale(${scale})">
    <defs>
      <filter id="nfsh-${id}" x="-20%" y="-20%" width="140%" height="140%">
        <feDropShadow dx="0" dy="6" stdDeviation="6" flood-color="#000000" flood-opacity="0.28"/>
      </filter>
    </defs>
    <rect x="-78" y="-92" width="156" height="184" rx="22" fill="#141414" filter="url(#nfsh-${id})"/>
    <path d="M-44,64 L-44,-64 L-16,-64 L-16,64 Z" fill="#B20710"/>
    <path d="M16,64 L16,-64 L44,-64 L44,64 Z" fill="#B20710"/>
    <path d="M-44,-64 L-16,-64 L44,64 L16,64 Z" fill="#E50914" filter="url(#nfsh-${id})"/>
  </g>`;
}

function netflixWordmark(id, x, y, scale = 1) {
  return `<g id="${id}" transform="translate(${x},${y}) scale(${scale})">
    <text x="0" y="0" text-anchor="middle" font-family="Impact,'Arial Black',sans-serif" font-size="68" letter-spacing="4" fill="#E50914">NETFLIX</text>
  </g>`;
}

function netflixEnvelope(id, x, y, scale = 1) {
  return `<g id="${id}" transform="translate(${x},${y}) scale(${scale})">
    <rect x="-140" y="-80" width="280" height="160" rx="14" fill="#E50914" stroke="#B20710" stroke-width="4"/>
    <polyline points="-140,-80 0,16 140,-80" fill="none" stroke="#FFFFFF" stroke-width="5" opacity="0.88"/>
    <rect x="-92" y="20" width="184" height="42" rx="8" fill="#FFFFFF"/>
    <text x="0" y="51" text-anchor="middle" font-family="Impact,'Arial Black',sans-serif" font-size="30" letter-spacing="2" fill="#E50914">NETFLIX</text>
  </g>`;
}

function blockbusterTicket(id, x, y, scale = 1) {
  return `<g id="${id}" transform="translate(${x},${y}) scale(${scale})">
    <polygon points="-182,-64 182,-64 194,-24 182,18 192,64 -182,64 -194,20 -182,-22" fill="#0D3B8E" stroke="#F6C324" stroke-width="8"/>
    <text x="0" y="16" text-anchor="middle" font-family="Impact,'Arial Black',sans-serif" font-size="45" letter-spacing="2" fill="#F6C324">BLOCKBUSTER</text>
  </g>`;
}

// Articulated 2D Editorial Character (grounded feet, blinking eyes, speaking mouth, gesturing arm)
function flatChar(id, x, y, suit = '#183153', tie = '#E50914', scale = 1, pointing = false, flip = false, label = '') {
  const rArm = pointing ? -64 : 14;
  const sx = flip ? -scale : scale;
  return `<g id="${id}" transform="translate(${x},${y})">
    <g transform="scale(${sx},${scale})">
      <ellipse cx="0" cy="4" rx="48" ry="9" fill="rgba(24,49,83,0.12)"/>
      <path d="M-25 -112 L-22 -6 L-4 -6 L-2 -112 Z" fill="#1E293B"/>
      <path d="M2 -112 L4 -6 L22 -6 L25 -112 Z" fill="#1E293B"/>
      <g class="c-up">
        <g class="c-al" transform="translate(-39,-202) rotate(16)"><rect x="-10" y="0" width="20" height="80" rx="9" fill="${suit}"/><circle cx="0" cy="84" r="10" fill="#F4C7A1"/></g>
        <path d="M-41 -210 C-43 -218,43 -218,41 -210 L33 -110 L-33 -110 Z" fill="${suit}"/>
        <polygon points="-14,-214 14,-214 0,-160" fill="#FFFFFF"/>
        <polygon points="-5,-204 5,-204 7,-152 0,-140 -7,-152" fill="${tie}"/>
        <g class="c-ar" transform="translate(39,-202) rotate(${rArm})"><rect x="-10" y="0" width="20" height="80" rx="9" fill="${suit}"/><circle cx="0" cy="84" r="10" fill="#F4C7A1"/></g>
        <rect x="-10" y="-238" width="20" height="28" rx="6" fill="#F4C7A1"/>
        <ellipse cx="0" cy="-262" rx="29" ry="34" fill="#F4C7A1"/>
        <path d="M-29 -266 C-31 -306,31 -306,29 -266 C19 -286,-17 -288,-29 -266 Z" fill="#1E293B"/>
        <ellipse class="c-eye" cx="-9" cy="-262" rx="3.3" ry="4.2" fill="#0F172A"/>
        <ellipse class="c-eye" cx="9" cy="-262" rx="3.3" ry="4.2" fill="#0F172A"/>
        <ellipse class="c-mouth" cx="0" cy="-244" rx="7" ry="3" fill="#8D5A44"/>
      </g>
    </g>
    ${label ? `<rect x="-76" y="16" width="152" height="28" rx="14" fill="#183153"/><text x="0" y="35" text-anchor="middle" font-size="14" font-weight="800" fill="#FFFFFF">${esc(label)}</text>` : ''}
  </g>`;
}

function splitCaptionChunks(text, voiceStart, voiceEnd, sceneStart) {
  const words = String(text || '').trim().split(/\s+/).filter(Boolean);
  const chunks = [];
  for (let i = 0; i < words.length; i += 6) chunks.push(words.slice(i, i + 6).join(' '));
  const dur = Math.max(1.2, voiceEnd - voiceStart);
  const off = Math.max(0, voiceStart - sceneStart);
  const per = dur / chunks.length;
  return chunks.map((txt, idx) => ({
    txt,
    t0: Math.round((off + idx * per) * 100) / 100,
    t1: Math.round((off + (idx + 1) * per) * 100) / 100,
  }));
}

function renderSceneVisual(sc) {
  const dur = sc.duration;
  const charAnim = `
    tl.to('.c-up', {y:-4, duration:1.3, yoyo:true, repeat:Math.max(2, Math.floor(${dur}/2.6)), ease:'sine.inOut'}, 0);
    tl.to('.c-ar', {rotation:-76, duration:0.85, yoyo:true, repeat:Math.max(2, Math.floor(${dur}/1.8)), ease:'sine.inOut'}, 0.2);
    tl.to('.c-eye', {scaleY:0.1, duration:0.08, yoyo:true, repeat:1, repeatDelay:2.3}, 1.0);
    tl.to('.c-mouth', {scaleY:2.2, duration:0.16, yoyo:true, repeat:Math.max(4, Math.floor(${dur}*3)), ease:'sine.inOut'}, 0.15);`;

  switch (sc.type) {
    case 'bold_intro':
      // FAST BOLD INTRO SLAM (0-4s): Rapid kinetic typography + Netflix 3D Ribbon N vs Blockbuster Ticket
      return {
        bg: '#FBF8F1',
        hideHud: true,
        html: `
          <svg viewBox="0 0 1920 1080" style="position:absolute;inset:0;width:100%;height:100%;">
            <circle id="in-bg1" cx="960" cy="520" r="460" fill="#E0F2FE"/>
            <circle id="in-ring" cx="960" cy="520" r="390" fill="none" stroke="#0D3B8E" stroke-width="8" stroke-dasharray="110 70"/>
            <g id="in-pill" transform="translate(960,155)">
              <rect x="-195" y="-32" width="390" height="64" rx="32" fill="#0D3B8E"/>
              <text x="0" y="10" text-anchor="middle" font-size="26" font-weight="900" letter-spacing="4" fill="#F6C324">BUSINESS DECODE</text>
            </g>
            ${blockbusterTicket('in-bb', 520, 460, 1.15)}
            <g id="in-vs" transform="translate(960,460)">
              <circle cx="0" cy="0" r="64" fill="#183153"/>
              <text x="0" y="18" text-anchor="middle" font-family="Impact,sans-serif" font-size="50" fill="#F6C324">VS</text>
            </g>
            ${netflixRibbonN('in-nf', 1360, 425, 1.18)}
            ${netflixWordmark('in-nfw', 1360, 595, 0.72)}
            <g id="in-slam" transform="translate(960,760)">
              <rect x="-380" y="-60" width="760" height="120" rx="22" fill="#E50914"/>
              <text x="0" y="22" text-anchor="middle" font-family="Impact,sans-serif" font-size="78" letter-spacing="3" fill="#FFFFFF">THE $50M MISTAKE</text>
            </g>
          </svg>`,
        js: `
          tl.from('#in-bg1', {scale:0.2, opacity:0, duration:0.45, ease:'power4.out'}, 0)
            .to('#in-ring', {rotation:360, svgOrigin:'960 520', duration:${dur}, ease:'none'}, 0)
            .from('#in-pill', {y:-50, opacity:0, duration:0.35, ease:'back.out(1.8)'}, 0.1)
            .from('#in-bb', {x:-320, rotation:-12, opacity:0, duration:0.42, ease:'power4.out'}, 0.25)
            .from('#in-nf, #in-nfw', {x:320, opacity:0, duration:0.42, ease:'power4.out'}, 0.32)
            .from('#in-vs', {scale:0, rotation:-180, duration:0.35, ease:'back.out(2.2)'}, 0.5)
            .from('#in-slam', {scale:2.1, opacity:0, duration:0.35, ease:'power4.out'}, 0.55)
            .to('#in-slam', {scale:1.04, duration:0.35, yoyo:true, repeat:2, ease:'sine.inOut'}, 1.2);`,
      };

    case 'spotlight_office':
      return {
        bg: '#F4F8FB',
        html: `
          <svg viewBox="0 0 1920 1080" style="position:absolute;inset:0;width:100%;height:100%;">
            <circle cx="960" cy="520" r="395" fill="#E0F2FE"/>
            <circle cx="960" cy="520" r="335" fill="none" stroke="#FFFFFF" stroke-width="42"/>
            <circle id="sp-r" cx="960" cy="520" r="335" fill="none" stroke="#183153" stroke-width="6" stroke-dasharray="140 85"/>
            <circle cx="565" cy="315" r="34" fill="#FB7185"/>
            <circle cx="1360" cy="655" r="40" fill="#E50914"/>
            <rect x="1335" y="335" width="42" height="42" rx="8" fill="#0D9488"/>
            <rect x="665" y="265" width="590" height="385" rx="22" fill="#FFFFFF" stroke="#CBD5E1" stroke-width="4"/>
            <rect x="705" y="300" width="215" height="215" rx="10" fill="#BAE6FD"/>
            <rect x="685" y="545" width="550" height="24" rx="6" fill="#334155"/>
            ${flatChar('sp-c', 865, 550, '#183153', '#E50914', 0.82, true)}
            ${netflixRibbonN('sp-nf', 1140, 415, 0.78)}
          </svg>`,
        js: `${charAnim}
          tl.to('#sp-r', {rotation:360, svgOrigin:'960 520', duration:${dur}, ease:'none'}, 0)
            .from('#sp-nf', {scale:0.4, opacity:0, duration:0.6, ease:'back.out(1.7)'}, 0.25);`,
      };

    case 'netflix_vs_bb':
      return {
        bg: '#FBF8F1',
        html: `
          <svg viewBox="0 0 1920 1080" style="position:absolute;inset:0;width:100%;height:100%;">
            <rect x="140" y="210" width="740" height="620" rx="28" fill="#EFF6FF" stroke="#0D3B8E" stroke-width="5"/>
            <rect x="1040" y="210" width="740" height="620" rx="28" fill="#FEF2F2" stroke="#E50914" stroke-width="5"/>
            ${blockbusterTicket('vb-bb', 510, 355, 1.05)}
            ${flatChar('vb-c1', 510, 745, '#0D3B8E', '#F6C324', 0.95, true, false, 'BLOCKBUSTER')}
            ${netflixRibbonN('vb-nf', 1410, 315, 0.88)}
            ${netflixWordmark('vb-nfw', 1410, 428, 0.62)}
            ${flatChar('vb-c2', 1410, 765, '#18181B', '#E50914', 0.92, true, true, 'NETFLIX')}
          </svg>`,
        js: `${charAnim}
          tl.from('#vb-bb', {y:-40, opacity:0, duration:0.6, ease:'back.out(1.6)'}, 0.15)
            .from('#vb-nf, #vb-nfw', {y:-40, opacity:0, duration:0.6, ease:'back.out(1.6)'}, 0.35);`,
      };

    case 'netflix_showcase':
      return {
        bg: '#FFFFFF',
        html: `
          <svg viewBox="0 0 1920 1080" style="position:absolute;inset:0;width:100%;height:100%;">
            <circle id="ns-r1" cx="960" cy="495" r="320" fill="none" stroke="#FECACA" stroke-width="6"/>
            <circle id="ns-r2" cx="960" cy="495" r="240" fill="none" stroke="#FCA5A5" stroke-width="6" stroke-dasharray="60 30"/>
            ${flatChar('ns-c', 330, 790, '#18181B', '#E50914', 1.05, true, false, 'NETFLIX')}
            ${netflixRibbonN('ns-n', 960, 405, 1.35)}
            ${netflixWordmark('ns-w', 960, 585, 0.95)}
            <g id="ns-card" transform="translate(960,715)">
              <rect x="-270" y="-44" width="540" height="88" rx="18" fill="#FEF2F2" stroke="#E50914" stroke-width="4"/>
              <text x="0" y="12" text-anchor="middle" font-size="38" font-weight="900" fill="#B20710">${esc(sc.big || 'NETFLIX')}</text>
            </g>
          </svg>`,
        js: `${charAnim}
          tl.to('#ns-r2', {rotation:360, svgOrigin:'960 495', duration:${dur}, ease:'none'}, 0)
            .from('#ns-n', {scale:0.5, opacity:0, duration:0.6, ease:'back.out(1.7)'}, 0.15)
            .from('#ns-card', {y:30, opacity:0, duration:0.55}, 0.5);`,
      };

    case 'storefront_bright':
      return {
        bg: '#FBF8F1',
        html: `
          <svg viewBox="0 0 1920 1080" style="position:absolute;inset:0;width:100%;height:100%;">
            <ellipse cx="960" cy="805" rx="760" ry="30" fill="#E2E8F0"/>
            ${flatChar('sf-c', 340, 795, '#0D3B8E', '#F6C324', 1.08, true, false, sc.badge || 'STORE')}
            <g id="sf-bld">
              <rect x="660" y="340" width="760" height="450" rx="20" fill="#FFFFFF" stroke="#0D3B8E" stroke-width="8"/>
              <rect x="640" y="250" width="800" height="105" rx="14" fill="#0D3B8E" stroke="#F6C324" stroke-width="6"/>
              <text x="1040" y="318" text-anchor="middle" font-family="Impact,sans-serif" font-size="54" letter-spacing="4" fill="#F6C324">BLOCKBUSTER VIDEO</text>
              <rect x="720" y="420" width="220" height="190" rx="12" fill="#BAE6FD" stroke="#0D3B8E" stroke-width="4"/>
              <rect x="1140" y="420" width="220" height="190" rx="12" fill="#BAE6FD" stroke="#0D3B8E" stroke-width="4"/>
              <rect x="980" y="520" width="120" height="270" rx="8" fill="#F6C324" stroke="#0D3B8E" stroke-width="4"/>
            </g>
          </svg>`,
        js: `${charAnim} tl.from('#sf-bld', {y:50, opacity:0, duration:0.75, ease:'back.out(1.4)'}, 0.15);`,
      };

    case 'clipboard_gears':
      return {
        bg: '#FBF8F1',
        html: `
          <svg viewBox="0 0 1920 1080" style="position:absolute;inset:0;width:100%;height:100%;">
            <g id="cg-g1"><circle cx="1480" cy="300" r="66" fill="none" stroke="#CBD5E1" stroke-width="22" stroke-dasharray="26 16"/><circle cx="1480" cy="300" r="22" fill="#CBD5E1"/></g>
            <g id="cg-g2"><circle cx="1355" cy="270" r="40" fill="none" stroke="#94A3B8" stroke-width="15" stroke-dasharray="16 10"/><circle cx="1355" cy="270" r="14" fill="#94A3B8"/></g>
            ${flatChar('cg-c', 360, 795, '#183153', '#F6C324', 1.1, true, false, sc.badge || 'STRATEGY')}
            <g id="cg-b" transform="translate(660,245)">
              <rect x="0" y="0" width="620" height="530" rx="28" fill="#FFFFFF" stroke="#183153" stroke-width="10"/>
              <rect x="215" y="-26" width="190" height="48" rx="14" fill="#183153"/>
              <rect x="62" y="88" width="46" height="46" rx="10" fill="#ECFDF5" stroke="#10B981" stroke-width="5"/>
              <polyline class="cg-chk" points="72,112 83,124 102,98" fill="none" stroke="#10B981" stroke-width="7" stroke-linecap="round"/>
              <text x="132" y="122" font-size="28" font-weight="800" fill="#183153">${esc(sc.badge || 'KEY INSIGHT')}</text>
              <rect x="62" y="195" width="46" height="46" rx="10" fill="#EFF6FF" stroke="#0D3B8E" stroke-width="5"/>
              <polyline class="cg-chk" points="72,219 83,231 102,205" fill="none" stroke="#0D3B8E" stroke-width="7" stroke-linecap="round"/>
              <text x="132" y="229" font-size="26" font-weight="700" fill="#334155">${esc(sc.title)}</text>
              <rect x="62" y="310" width="496" height="150" rx="16" fill="#F8FAFC" stroke="#E2E8F0" stroke-width="3"/>
              <text x="90" y="368" font-size="22" font-weight="700" fill="#475569">${esc(sc.narration.slice(0, 44))}...</text>
              <text x="90" y="418" font-size="22" font-weight="700" fill="#0D3B8E">${esc(sc.ch)}</text>
            </g>
          </svg>`,
        js: `${charAnim}
          tl.to('#cg-g1', {rotation:360, svgOrigin:'1480 300', duration:${dur}, ease:'none'}, 0)
            .to('#cg-g2', {rotation:-360, svgOrigin:'1355 270', duration:${dur}, ease:'none'}, 0)
            .from('#cg-b', {y:45, opacity:0, duration:0.65, ease:'power3.out'}, 0.15)
            .from('.cg-chk', {scale:0, stagger:0.35, duration:0.35, ease:'back.out(2)'}, 0.55);`,
      };

    case 'office_team':
      return {
        bg: '#F4F8FB',
        html: `
          <svg viewBox="0 0 1920 1080" style="position:absolute;inset:0;width:100%;height:100%;">
            <rect x="260" y="210" width="240" height="310" rx="10" fill="#FFFFFF" stroke="#CBD5E1" stroke-width="6"/>
            <line x1="380" y1="210" x2="380" y2="520" stroke="#CBD5E1" stroke-width="4"/>
            <line x1="260" y1="365" x2="500" y2="365" stroke="#CBD5E1" stroke-width="4"/>
            <rect x="750" y="220" width="420" height="230" rx="18" fill="#FEF08A" stroke="#F59E0B" stroke-width="5"/>
            <text x="960" y="325" text-anchor="middle" font-size="40" font-weight="900" fill="#183153">${esc(sc.badge || 'HQ')}</text>
            <text x="960" y="385" text-anchor="middle" font-size="24" font-weight="700" fill="#475569">${esc(sc.title)}</text>
            ${flatChar('ot-1', 420, 785, '#0D9488', '#F6C324', 0.9, false)}
            ${flatChar('ot-2', 960, 785, '#6D28D9', '#F6C324', 1.0, true)}
            ${flatChar('ot-3', 1500, 785, '#EA580C', '#183153', 0.9, false, true)}
            <rect x="240" y="750" width="1440" height="34" rx="12" fill="#0D9488"/>
          </svg>`,
        js: `${charAnim} tl.from('#ot-2', {y:30, opacity:0, duration:0.6}, 0.15);`,
      };

    case 'supply_chain':
      return {
        bg: '#EFF6FF',
        html: `
          <svg viewBox="0 0 1920 1080" style="position:absolute;inset:0;width:100%;height:100%;">
            <rect x="160" y="230" width="1600" height="540" rx="30" fill="#FFFFFF" stroke="#BFDBFE" stroke-width="4"/>
            <g id="sc-n1"><rect x="250" y="380" width="240" height="170" rx="18" fill="#DBEAFE" stroke="#1D4ED8" stroke-width="5"/><text x="370" y="475" text-anchor="middle" font-size="26" font-weight="900" fill="#1E3A8A">STUDIOS / HQ</text></g>
            <path id="sc-a1" d="M490,465 L760,465" stroke="#10B981" stroke-width="12" stroke-dasharray="300" stroke-dashoffset="300"/>
            <g id="sc-n2"><rect x="760" y="380" width="280" height="170" rx="18" fill="#FEF3C7" stroke="#D97706" stroke-width="5"/><text x="900" y="475" text-anchor="middle" font-size="26" font-weight="900" fill="#92400E">DISTRIBUTION</text></g>
            <path id="sc-a2" d="M1040,465 L1310,465" stroke="#2563EB" stroke-width="12" stroke-dasharray="300" stroke-dashoffset="300"/>
            <g id="sc-n3"><rect x="1310" y="380" width="280" height="170" rx="18" fill="#FEF2F2" stroke="#E50914" stroke-width="5"/><text x="1450" y="475" text-anchor="middle" font-size="26" font-weight="900" fill="#991B1B">HOMES</text></g>
            <text x="960" y="315" text-anchor="middle" font-size="34" font-weight="900" fill="#183153">${esc(sc.badge || 'SUPPLY CHAIN')}</text>
          </svg>`,
        js: `tl.to('#sc-a1', {strokeDashoffset:0, duration:1.0}, 0.2).to('#sc-a2', {strokeDashoffset:0, duration:1.0}, 0.7);`,
      };

    case 'world_map_bright':
      return {
        bg: '#FBF8F1',
        html: `
          <svg viewBox="0 0 1920 1080" style="position:absolute;inset:0;width:100%;height:100%;">
            <ellipse cx="960" cy="490" rx="700" ry="270" fill="#DBEAFE" opacity="0.72"/>
            <path id="wm-arc1" d="M420,450 Q720,250 1020,420" fill="none" stroke="#0D3B8E" stroke-width="8" stroke-dasharray="700" stroke-dashoffset="700"/>
            <path id="wm-arc2" d="M1020,420 Q1280,290 1500,460" fill="none" stroke="#E50914" stroke-width="8" stroke-dasharray="700" stroke-dashoffset="700"/>
            ${flatChar('wm-c', 420, 795, '#183153', '#0D9488', 1.0, true)}
            <g id="wm-card" transform="translate(1180,555)">
              <rect x="-270" y="-110" width="540" height="220" rx="24" fill="#FFFFFF" stroke="#0D3B8E" stroke-width="6"/>
              <text x="0" y="-12" text-anchor="middle" font-size="60" font-weight="900" fill="#0D3B8E">${esc(sc.big || 'GLOBAL')}</text>
              <text x="0" y="48" text-anchor="middle" font-size="24" font-weight="700" fill="#475569">${esc(sc.sub || sc.title)}</text>
            </g>
          </svg>`,
        js: `${charAnim} tl.to('#wm-arc1', {strokeDashoffset:0, duration:1.2}, 0.2).to('#wm-arc2', {strokeDashoffset:0, duration:1.2}, 0.6).from('#wm-card', {scale:0.85, opacity:0, duration:0.6}, 0.4);`,
      };

    case 'dvd_conveyor':
      return {
        bg: '#FFFFFF',
        html: `
          <svg viewBox="0 0 1920 1080" style="position:absolute;inset:0;width:100%;height:100%;">
            <g id="dc-g1"><circle cx="1520" cy="275" r="56" fill="none" stroke="#CBD5E1" stroke-width="18" stroke-dasharray="22 14"/><circle cx="1520" cy="275" r="18" fill="#CBD5E1"/></g>
            ${flatChar('dc-c', 300, 795, '#18181B', '#E50914', 1.05, true, false, sc.badge || 'MAIL HUB')}
            <rect x="540" y="545" width="1180" height="62" rx="31" fill="#F1F5F9" stroke="#183153" stroke-width="6"/>
            <g id="dc-mail">
              ${netflixEnvelope('dc-m1', 720, 455, 0.62)}
              ${netflixEnvelope('dc-m2', 1080, 455, 0.62)}
              ${netflixEnvelope('dc-m3', 1440, 455, 0.62)}
            </g>
          </svg>`,
        js: `${charAnim} tl.to('#dc-g1', {rotation:360, svgOrigin:'1520 275', duration:${dur}, ease:'none'}, 0).to('#dc-mail', {x:200, duration:${dur}, ease:'none'}, 0.1);`,
      };

    case 'growth_chart_bright':
      return {
        bg: '#FFFFFF',
        html: `
          <svg viewBox="0 0 1920 1080" style="position:absolute;inset:0;width:100%;height:100%;">
            ${flatChar('gc-c', 290, 795, '#EA580C', '#183153', 1.05, true)}
            <rect x="580" y="210" width="1140" height="430" rx="26" fill="#F8FAFC" stroke="#CBD5E1" stroke-width="4"/>
            <line x1="660" y1="560" x2="1640" y2="560" stroke="#94A3B8" stroke-width="4"/>
            <path id="gc-line" d="M680,520 L920,465 L1160,390 L1400,295 L1610,235" fill="none" stroke="#10B981" stroke-width="12" stroke-linecap="round" stroke-dasharray="1300" stroke-dashoffset="1300"/>
            <g transform="translate(810,735)">
              <rect x="-185" y="-36" width="370" height="72" rx="16" fill="#ECFDF5" stroke="#10B981" stroke-width="4"/>
              <text x="0" y="11" text-anchor="middle" font-size="30" font-weight="900" fill="#059669">${esc(sc.big || 'GROWTH')}</text>
            </g>
            <g id="gc-m" transform="translate(1340,735)">${netflixEnvelope('gc-nf', 0, 0, 0.44)}</g>
          </svg>`,
        js: `${charAnim} tl.to('#gc-line', {strokeDashoffset:0, duration:1.7, ease:'power2.out'}, 0.2).to('#gc-m', {x:1460, duration:${dur}, ease:'none'}, 0.2);`,
      };

    case 'crash_preview':
      // FIXED: Blockbuster ticket placed cleanly at y=475 (far below title — ZERO overlap!)
      return {
        bg: '#FBF8F1',
        html: `
          <svg viewBox="0 0 1920 1080" style="position:absolute;inset:0;width:100%;height:100%;">
            <ellipse cx="960" cy="510" rx="680" ry="260" fill="#FEE2E2" opacity="0.62"/>
            <path id="cr-line" d="M320,330 L600,365 L860,515 L1120,700" fill="none" stroke="#DC2626" stroke-width="14" stroke-linecap="round" stroke-dasharray="1050" stroke-dashoffset="1050"/>
            ${blockbusterTicket('cr-bb', 520, 485, 0.72)}
            <g id="cr-card" transform="translate(1310,490)">
              <rect x="-260" y="-125" width="520" height="250" rx="26" fill="#FFFFFF" stroke="#DC2626" stroke-width="6"/>
              <text x="0" y="-18" text-anchor="middle" font-size="68" font-weight="900" fill="#DC2626">${esc(sc.big || '-91%')}</text>
              <text x="0" y="52" text-anchor="middle" font-size="24" font-weight="700" fill="#183153">${esc(sc.sub || sc.title)}</text>
            </g>
          </svg>`,
        js: `tl.to('#cr-line', {strokeDashoffset:0, duration:1.5, ease:'power2.out'}, 0.2).to('#cr-bb', {rotation:14, y:525, opacity:0.65, duration:1.1}, 0.5).from('#cr-card', {scale:0.82, opacity:0, duration:0.6, ease:'back.out(1.6)'}, 0.45);`,
      };

    case 'character_dialogue':
      return {
        bg: '#F4F8FB',
        html: `
          <svg viewBox="0 0 1920 1080" style="position:absolute;inset:0;width:100%;height:100%;">
            <rect x="240" y="230" width="1440" height="560" rx="30" fill="#FFFFFF" stroke="#CBD5E1" stroke-width="4"/>
            ${flatChar('cd-l', 540, 760, '#183153', '#E50914', 1.05, true, false, sc.left || 'SPEAKER 1')}
            ${flatChar('cd-r', 1380, 760, '#0D9488', '#F6C324', 1.05, true, true, sc.right || 'SPEAKER 2')}
            <g id="cd-bub" transform="translate(960,415)">
              <rect x="-290" y="-85" width="580" height="170" rx="26" fill="#EFF6FF" stroke="#0D3B8E" stroke-width="5"/>
              <text x="0" y="10" text-anchor="middle" font-size="32" font-weight="900" fill="#183153">"${esc(sc.quote || sc.title)}"</text>
            </g>
          </svg>`,
        js: `${charAnim} tl.from('#cd-bub', {scale:0.7, opacity:0, duration:0.6, ease:'back.out(1.7)'}, 0.35);`,
      };

    case 'stamp_decision':
      return {
        bg: '#FBF8F1',
        html: `
          <svg viewBox="0 0 1920 1080" style="position:absolute;inset:0;width:100%;height:100%;">
            ${flatChar('sd-c', 330, 795, '#183153', '#E50914', 1.08, true)}
            <g id="sd-doc" transform="translate(650,245)">
              <rect x="0" y="0" width="840" height="490" rx="26" fill="#FFFFFF" stroke="#183153" stroke-width="8"/>
              <text x="64" y="95" font-size="24" font-weight="900" fill="#0D3B8E">EXECUTIVE RECORD</text>
              <text x="64" y="185" font-size="40" font-weight="900" fill="#183153">${esc(sc.line1 || sc.title)}</text>
              <text x="64" y="265" font-size="28" font-weight="700" fill="#475569">${esc(sc.line2 || '')}</text>
              <g id="sd-st" transform="translate(600,380) rotate(-10)">
                <rect x="-155" y="-48" width="310" height="96" rx="14" fill="none" stroke="#DC2626" stroke-width="9"/>
                <text x="0" y="14" text-anchor="middle" font-size="42" font-weight="900" fill="#DC2626">${esc(sc.stamp || 'DECIDED')}</text>
              </g>
            </g>
          </svg>`,
        js: `${charAnim} tl.from('#sd-doc', {y:40, opacity:0, duration:0.6}, 0.15).from('#sd-st', {scale:2.0, opacity:0, duration:0.35, ease:'back.out(2.3)'}, 0.7);`,
      };

    case 'donut_bright': {
      const pct = Math.max(5, Math.min(98, Number(sc.pct || 70)));
      const circ = 2 * Math.PI * 150;
      const off = circ * (1 - pct / 100);
      return {
        bg: '#FFFFFF',
        html: `
          <svg viewBox="0 0 1920 1080" style="position:absolute;inset:0;width:100%;height:100%;">
            ${flatChar('db-c', 290, 795, '#183153', '#0D9488', 1.05, true)}
            <circle cx="780" cy="495" r="150" fill="none" stroke="#E2E8F0" stroke-width="34"/>
            <circle id="db-arc" cx="780" cy="495" r="150" fill="none" stroke="#E50914" stroke-width="34" stroke-dasharray="${circ.toFixed(1)}" stroke-dashoffset="${circ.toFixed(1)}" stroke-linecap="round" transform="rotate(-90 780 495)"/>
            <text x="780" y="512" text-anchor="middle" font-size="64" font-weight="900" fill="#183153">${pct}%</text>
            <g id="db-b" transform="translate(1060,360)">
              <rect x="0" y="0" width="540" height="270" rx="24" fill="#FBF8F1" stroke="#0D3B8E" stroke-width="5"/>
              <text x="270" y="110" text-anchor="middle" font-size="56" font-weight="900" fill="#E50914">${esc(sc.big || '70%')}</text>
              <text x="270" y="185" text-anchor="middle" font-size="26" font-weight="700" fill="#183153">${esc(sc.label || sc.title)}</text>
            </g>
          </svg>`,
        js: `${charAnim} tl.to('#db-arc', {strokeDashoffset:${off.toFixed(1)}, duration:1.5, ease:'power2.out'}, 0.2).from('#db-b', {x:45, opacity:0, duration:0.65}, 0.4);`,
      };
    }

    case 'cash_pipes_bright':
      return {
        bg: '#F0FDF4',
        html: `
          <svg viewBox="0 0 1920 1080" style="position:absolute;inset:0;width:100%;height:100%;">
            ${flatChar('cp-c', 260, 795, '#0D9488', '#F6C324', 1.0, true)}
            <rect x="490" y="405" width="270" height="175" rx="22" fill="#FFFFFF" stroke="#0D3B8E" stroke-width="5"/><text x="625" y="502" text-anchor="middle" font-size="26" font-weight="900" fill="#183153">REVENUE IN</text>
            <rect x="1370" y="405" width="270" height="175" rx="22" fill="#FFFFFF" stroke="#10B981" stroke-width="5"/><text x="1505" y="502" text-anchor="middle" font-size="26" font-weight="900" fill="#059669">COST / PROFIT</text>
            <path id="cp-t" d="M760,455 C960,305 1170,305 1370,455" fill="none" stroke="#10B981" stroke-width="12" stroke-dasharray="800" stroke-dashoffset="800"/>
            <path id="cp-b" d="M760,530 C960,680 1170,680 1370,530" fill="none" stroke="#E50914" stroke-width="12" stroke-dasharray="800" stroke-dashoffset="800"/>
            <text x="1065" y="305" text-anchor="middle" font-size="26" font-weight="900" fill="#059669">${esc(sc.top || 'INFLOW')}</text>
            <text x="1065" y="695" text-anchor="middle" font-size="26" font-weight="900" fill="#DC2626">${esc(sc.bot || 'OUTFLOW')}</text>
          </svg>`,
        js: `${charAnim} tl.to('#cp-t', {strokeDashoffset:0, duration:1.4}, 0.2).to('#cp-b', {strokeDashoffset:0, duration:1.4}, 0.55);`,
      };

    case 'compare_bars_bright':
      return {
        bg: '#FFFFFF',
        html: `
          <svg viewBox="0 0 1920 1080" style="position:absolute;inset:0;width:100%;height:100%;">
            ${flatChar('cbb-c', 300, 795, '#183153', '#F6C324', 1.05, true)}
            <line x1="580" y1="740" x2="1620" y2="740" stroke="#94A3B8" stroke-width="4"/>
            <rect id="cbb-1" x="720" y="460" width="260" height="280" rx="18" fill="#0D3B8E" style="transform-origin:850px 740px;"/>
            <text x="850" y="425" text-anchor="middle" font-size="32" font-weight="900" fill="#0D3B8E">${esc(sc.aV || '')}</text>
            <text x="850" y="790" text-anchor="middle" font-size="26" font-weight="800" fill="#183153">${esc(sc.aL || '')}</text>
            <rect id="cbb-2" x="1180" y="340" width="260" height="400" rx="18" fill="#E50914" style="transform-origin:1310px 740px;"/>
            <text x="1310" y="305" text-anchor="middle" font-size="32" font-weight="900" fill="#E50914">${esc(sc.bV || '')}</text>
            <text x="1310" y="790" text-anchor="middle" font-size="26" font-weight="800" fill="#183153">${esc(sc.bL || '')}</text>
          </svg>`,
        js: `${charAnim} tl.from('#cbb-1', {scaleY:0, duration:0.9, ease:'power3.out'}, 0.2).from('#cbb-2', {scaleY:0, duration:1.0, ease:'power3.out'}, 0.5);`,
      };

    case 'timeline_bright': {
      const pts = (sc.pts || []).slice(0, 4);
      return {
        bg: '#FBF8F1',
        html: `
          <svg viewBox="0 0 1920 1080" style="position:absolute;inset:0;width:100%;height:100%;">
            <line id="tb-l" x1="260" y1="430" x2="1660" y2="430" stroke="#0D3B8E" stroke-width="8" stroke-dasharray="1500" stroke-dashoffset="1500"/>
            ${pts.map((p, k) => {
              const cx = 340 + k * 410;
              return `<g class="tb-n" style="opacity:0;"><circle cx="${cx}" cy="430" r="36" fill="#FFFFFF" stroke="${k % 2 === 0 ? '#0D3B8E' : '#E50914'}" stroke-width="7"/><text x="${cx}" y="355" text-anchor="middle" font-size="34" font-weight="900" fill="#0D3B8E">${esc(p[0])}</text><text x="${cx}" y="520" text-anchor="middle" font-size="28" font-weight="800" fill="#183153">${esc(p[1])}</text></g>`;
            }).join('')}
            ${flatChar('tb-c', 960, 825, '#183153', '#F6C324', 0.9, true)}
          </svg>`,
        js: `${charAnim} tl.to('#tb-l', {strokeDashoffset:0, duration:1.4}, 0.15).to('.tb-n', {opacity:1, y:-6, stagger:0.35, duration:0.5}, 0.3);`,
      };
    }

    case 'flywheel_bright': {
      const nodes = (sc.nodes || ['FLAT FEE', 'NO DUE DATE', 'QUEUE', 'SCALE']).slice(0, 4);
      return {
        bg: '#F4F8FB',
        html: `
          <svg viewBox="0 0 1920 1080" style="position:absolute;inset:0;width:100%;height:100%;">
            ${flatChar('fw-c', 330, 795, '#18181B', '#E50914', 1.05, true)}
            <g id="fw-r"><circle cx="1140" cy="500" r="215" fill="none" stroke="#E50914" stroke-width="12" stroke-dasharray="32 18"/></g>
            <circle cx="1140" cy="500" r="95" fill="#FFFFFF" stroke="#0D3B8E" stroke-width="6"/>
            <text x="1140" y="508" text-anchor="middle" font-size="22" font-weight="900" fill="#0D3B8E">COMPOUNDS</text>
            ${nodes.map((n, k) => {
              const a = (k * 90 - 90) * Math.PI / 180;
              const x = Math.round(1140 + 215 * Math.cos(a));
              const y = Math.round(500 + 215 * Math.sin(a));
              return `<g class="fw-n"><rect x="${x - 95}" y="${y - 28}" width="190" height="56" rx="14" fill="#FFFFFF" stroke="#0D3B8E" stroke-width="4"/><text x="${x}" y="${y + 7}" text-anchor="middle" font-size="18" font-weight="900" fill="#183153">${esc(n)}</text></g>`;
            }).join('')}
          </svg>`,
        js: `${charAnim} tl.to('#fw-r', {rotation:360, svgOrigin:'1140 500', duration:${dur}, ease:'none'}, 0).from('.fw-n', {scale:0.7, opacity:0, stagger:0.2, duration:0.5}, 0.2);`,
      };
    }

    case 'margin_squeeze_bright':
      return {
        bg: '#FEF2F2',
        html: `
          <svg viewBox="0 0 1920 1080" style="position:absolute;inset:0;width:100%;height:100%;">
            <g id="ms-l" transform="translate(420,490)"><rect x="-185" y="-65" width="370" height="130" rx="20" fill="#0D3B8E"/><text x="0" y="10" text-anchor="middle" font-size="28" font-weight="900" fill="#FFFFFF">${esc(sc.a || '')} →</text></g>
            <g id="ms-m" transform="translate(960,490)"><rect x="-195" y="-85" width="390" height="170" rx="24" fill="#FFFFFF" stroke="#DC2626" stroke-width="7"/><text x="0" y="14" text-anchor="middle" font-size="40" font-weight="900" fill="#DC2626">${esc(sc.mid || '')}</text></g>
            <g id="ms-r" transform="translate(1500,490)"><rect x="-185" y="-65" width="370" height="130" rx="20" fill="#E50914"/><text x="0" y="10" text-anchor="middle" font-size="28" font-weight="900" fill="#FFFFFF">← ${esc(sc.b || '')}</text></g>
          </svg>`,
        js: `tl.from('#ms-m', {scale:0.75, opacity:0, duration:0.6}, 0.15).from('#ms-l', {x:-120, opacity:0, duration:0.7}, 0.45).from('#ms-r', {x:120, opacity:0, duration:0.7}, 0.45);`,
      };

    case 'lesson_bright':
      return {
        bg: '#FBF8F1',
        html: `
          <svg viewBox="0 0 1920 1080" style="position:absolute;inset:0;width:100%;height:100%;">
            ${flatChar('lb-c', 310, 795, '#183153', '#F6C324', 1.08, true, false, `LESSON ${sc.num}`)}
            <g id="lb-card" transform="translate(590,260)">
              <rect x="0" y="0" width="1060" height="440" rx="28" fill="#FFFFFF" stroke="#0D3B8E" stroke-width="6"/>
              <rect x="0" y="0" width="22" height="440" rx="10" fill="#F6C324"/>
              <text x="68" y="95" font-size="26" font-weight="900" letter-spacing="3" fill="#E50914">BUSINESS LESSON ${esc(sc.num || '01')}</text>
              <text x="68" y="185" font-size="46" font-weight="900" fill="#183153">${esc(sc.title)}</text>
              <text x="68" y="280" font-size="28" font-weight="600" fill="#475569">${esc(sc.body || '')}</text>
            </g>
          </svg>`,
        js: `${charAnim} tl.from('#lb-card', {y:40, opacity:0, duration:0.7, ease:'power3.out'}, 0.15);`,
      };

    case 'outro_bright':
      return {
        bg: '#FBF8F1',
        html: `
          <svg viewBox="0 0 1920 1080" style="position:absolute;inset:0;width:100%;height:100%;">
            <g id="ob-card" transform="translate(960,460)">
              <rect x="-380" y="-120" width="760" height="240" rx="30" fill="#183153" stroke="#F6C324" stroke-width="8"/>
              <text x="0" y="18" text-anchor="middle" font-family="Impact,sans-serif" font-size="78" letter-spacing="5" fill="#F6C324">BUSINESS DECODE</text>
            </g>
            <g id="ob-cta" transform="translate(960,675)">
              <rect x="-280" y="-40" width="560" height="80" rx="40" fill="#E50914"/>
              <text x="0" y="12" text-anchor="middle" font-size="28" font-weight="900" fill="#FFFFFF">SUBSCRIBE FOR DAILY BREAKDOWNS</text>
            </g>
          </svg>`,
        js: `tl.from('#ob-card', {scale:0.8, opacity:0, duration:0.7, ease:'back.out(1.6)'}, 0.15).from('#ob-cta', {y:25, opacity:0, duration:0.6}, 0.65);`,
      };

    default: // metric_card
      return {
        bg: '#FBF8F1',
        html: `
          <svg viewBox="0 0 1920 1080" style="position:absolute;inset:0;width:100%;height:100%;">
            ${flatChar('mc-c', 330, 795, '#183153', '#E50914', 1.08, true)}
            <g id="mc-box" transform="translate(610,255)">
              <rect x="0" y="0" width="1020" height="430" rx="28" fill="#FFFFFF" stroke="#0D3B8E" stroke-width="6"/>
              <text x="510" y="95" text-anchor="middle" font-size="26" font-weight="800" fill="#0D9488">${esc(sc.title)}</text>
              <text x="510" y="255" text-anchor="middle" font-size="108" font-weight="900" fill="#0D3B8E">${esc(sc.big || '$50M')}</text>
              <text x="510" y="345" text-anchor="middle" font-size="26" font-weight="600" fill="#475569">${esc(sc.sub || '')}</text>
            </g>
          </svg>`,
        js: `${charAnim} tl.from('#mc-box', {scale:0.86, opacity:0, duration:0.7, ease:'back.out(1.5)'}, 0.15);`,
      };
  }
}

function buildHtml(sc, idx, total) {
  const vis = renderSceneVisual(sc);
  const caps = splitCaptionChunks(sc.narration, sc.voiceStart, sc.voiceEnd, sc.startTime);
  const capJs = caps.map((c) => `tl.set('#cap-pill', { textContent: ${JSON.stringify(c.txt)} }, ${c.t0});`).join('\n  ');
  const prog = (((idx + 1) / total) * 100).toFixed(2);

  return `<!DOCTYPE html><html><head><meta charset="utf-8"/><style>*{box-sizing:border-box;margin:0;padding:0;}html,body{width:1920px;height:1080px;overflow:hidden;background:${vis.bg};font-family:"Segoe UI",Arial,sans-serif;}</style><script src="gsap.min.js"></script></head>
<body style="background:${vis.bg};">
<div id="root" data-composition-id="scene" data-start="0" data-duration="${sc.duration}" data-width="1920" data-height="1080" style="position:relative;width:1920px;height:1080px;overflow:hidden;background:${vis.bg};">
  <div style="position:absolute;top:0;left:0;height:6px;width:${prog}%;background:#0D3B8E;z-index:25;"></div>
  ${vis.hideHud ? '' : `
  <div style="position:absolute;top:28px;left:52px;right:52px;display:flex;justify-content:space-between;align-items:center;z-index:20;">
    <div style="padding:8px 18px;border-radius:8px;background:#0D3B8E;color:#F6C324;font-size:16px;font-weight:900;letter-spacing:2px;">${esc(sc.ch)}</div>
    <div style="font-size:16px;font-weight:800;letter-spacing:3px;color:#475569;">BUSINESS DECODE</div>
  </div>
  <div style="position:absolute;top:76px;left:60px;right:60px;text-align:center;z-index:15;">
    <div style="font-family:Georgia,serif;font-size:46px;font-weight:800;color:#0F172A;">${esc(sc.title)}</div>
  </div>`}
  ${vis.html}
  <div style="position:absolute;bottom:34px;left:160px;right:160px;text-align:center;z-index:30;">
    <div id="cap-pill" style="display:inline-block;padding:12px 28px;border-radius:12px;background:#0F172A;border-left:5px solid #F6C324;color:#FFFFFF;font-size:28px;font-weight:700;">${esc(caps[0]?.txt || '')}</div>
  </div>
</div>
<script>
  const tl = gsap.timeline({ paused: true });
  ${vis.js}
  ${capJs}
  tl.set({}, {}, ${sc.duration});
  window.__timelines = { scene: tl };
  tl.progress(0);
</script>
</body></html>`;
}

const args = process.argv.slice(2);
const previewOnly = args.includes('--preview');
const doUpload = args.includes('--upload');

const tl = JSON.parse(fs.readFileSync(path.join(OUT_DIR, 'timeline.json'), 'utf8'));
const scenesDir = path.join(OUT_DIR, 'scenes');
fs.mkdirSync(scenesDir, { recursive: true });

const limit = previewOnly ? 4 : tl.scenes.length;
const sceneFiles = [];

for (let i = 0; i < limit; i++) {
  const sc = tl.scenes[i];
  const outMp4 = path.join(scenesDir, `${sc.id}.mp4`);
  sceneFiles.push(outMp4);
  if (fs.existsSync(outMp4) && fs.statSync(outMp4).size > 20000) continue;

  const hfDir = path.join(OUT_DIR, `hf_${sc.id}`);
  fs.rmSync(hfDir, { recursive: true, force: true });
  fs.mkdirSync(hfDir, { recursive: true });
  fs.copyFileSync(GSAP_JS, path.join(hfDir, 'gsap.min.js'));
  fs.writeFileSync(path.join(hfDir, 'index.html'), buildHtml(sc, i, tl.scenes.length), 'utf8');
  console.log(`Rendering [${sc.id}/${tl.scenes.length}] (${sc.type} · ${sc.duration}s)...`);
  execFileSync('node', [HF_BIN, 'render', hfDir, '--output', outMp4, '--fps', '30', '--quality', 'high', '--low-memory-mode'], { stdio: 'inherit' });
  fs.rmSync(hfDir, { recursive: true, force: true });
}

if (previewOnly) {
  // Build 4-panel preview QA sheet (s00 bold intro + s01 + s02 + s03)
  const qaPreview = path.join(OUT_DIR, 'qa_preview_4.jpg');
  for (let i = 0; i < 4; i++) {
    execFileSync(FFMPEG_BIN, ['-y', '-v', 'error', '-ss', '2.2', '-i', sceneFiles[i], '-frames:v', '1', '-vf', 'scale=640:360', '-q:v', '2', path.join(OUT_DIR, `qp_${i}.jpg`)], { stdio: 'inherit' });
  }
  execFileSync(FFMPEG_BIN, ['-y', '-v', 'error', '-i', path.join(OUT_DIR, 'qp_%d.jpg'), '-filter_complex', 'tile=2x2', qaPreview], { stdio: 'inherit' });
  for (let i = 0; i < 4; i++) fs.unlinkSync(path.join(OUT_DIR, `qp_${i}.jpg`));
  console.log('PREVIEW_QA_READY:', qaPreview);
} else {
  const concatTxt = path.join(OUT_DIR, 'concat.txt');
  fs.writeFileSync(concatTxt, sceneFiles.map((f) => `file '${f.replace(/\\/g, '/')}'`).join('\n'), 'utf8');
  execFileSync(FFMPEG_BIN, [
    '-y', '-v', 'error', '-f', 'concat', '-safe', '0', '-i', concatTxt,
    '-i', path.join(OUT_DIR, 'master_audio.wav'),
    '-map', '0:v', '-map', '1:a',
    '-c:v', 'libx264', '-preset', 'medium', '-crf', '18', '-pix_fmt', 'yuv420p', '-r', '30',
    '-c:a', 'aac', '-b:a', '192k', '-ar', '44100', '-shortest', FINAL_MP4,
  ], { stdio: 'inherit' });

  // 16-panel QA contact sheet across all 56 scenes
  const qaFull = path.join(OUT_DIR, 'qa_16scenes.jpg');
  const picks = [0, 2, 5, 8, 12, 16, 20, 23, 27, 30, 34, 38, 42, 46, 48, 55];
  for (let k = 0; k < picks.length; k++) {
    execFileSync(FFMPEG_BIN, ['-y', '-v', 'error', '-ss', '2.5', '-i', sceneFiles[picks[k]], '-frames:v', '1', '-vf', 'scale=480:270', '-q:v', '3', path.join(OUT_DIR, `qf_${k}.jpg`)], { stdio: 'inherit' });
  }
  execFileSync(FFMPEG_BIN, ['-y', '-v', 'error', '-i', path.join(OUT_DIR, 'qf_%d.jpg'), '-filter_complex', 'tile=4x4', qaFull], { stdio: 'inherit' });
  for (let k = 0; k < picks.length; k++) fs.unlinkSync(path.join(OUT_DIR, `qf_${k}.jpg`));
  console.log('FULL_10MIN_READY:', FINAL_MP4, '| DUR:', tl.totalDuration, '| QA:', qaFull);

  if (doUpload) {
    // Schedule for tomorrow 14:00 UTC on Business Decode Youtube
    const chapters = [];
    let lastCh = '';
    for (const sc of tl.scenes) {
      if (sc.ch !== lastCh) {
        lastCh = sc.ch;
        const t = Math.floor(sc.startTime);
        chapters.push(`${String(Math.floor(t / 60)).padStart(2, '0')}:${String(t % 60).padStart(2, '0')} ${sc.title}`);
      }
    }
    const title = 'Why Blockbuster Turned Down Netflix for $50M in 2000';
    const description = `In 2000, Blockbuster CEO John Antioco passed on buying Netflix for $50 million while earning ~$800M a year in late fees. Ten years later, Blockbuster filed for Chapter 11 bankruptcy.\n\nChapters:\n${chapters.join('\n')}\n\nVerified Sources:\n• Blockbuster 2000–2010 SEC filings & Chapter 11 petition (Sept 23, 2010)\n• Netflix 1997 founding, 2002 Nasdaq IPO, and 2007 streaming launch\n• Historical ~$800M/yr late-fee revenue and 2004–2007 Total Access board battle\n\n#BusinessDecode #Blockbuster #Netflix #BusinessDocumentary #Finance`;
    const tags = [
      'blockbuster netflix 50 million', 'why blockbuster went bankrupt', 'reed hastings blockbuster',
      'john antioco blockbuster', 'netflix business model', 'blockbuster late fees',
      'business decode', 'animated business documentary', 'company failure documentary',
      'streaming vs dvd', 'carl icahn blockbuster', 'blockbuster 2010 bankruptcy',
      'business strategy explained', 'disruption case study', 'corporate history',
    ];
    const publishDate = new Date(Date.now() + 24 * 3600 * 1000);
    publishDate.setUTCHours(14, 0, 0, 0);
    const { oauth2Client } = await getAuthorizedClient(BD_ACCOUNT_ID);
    const youtube = google.youtube({ version: 'v3', auth: oauth2Client });
    const up = await youtube.videos.insert({
      part: ['snippet', 'status', 'paidProductPlacementDetails'],
      requestBody: {
        snippet: { title, description, tags, categoryId: '27' },
        status: { privacyStatus: 'private', publishAt: publishDate.toISOString(), selfDeclaredMadeForKids: false, containsSyntheticMedia: false, embeddable: true },
        paidProductPlacementDetails: { hasPaidProductPlacement: false },
      },
      media: { body: fs.createReadStream(FINAL_MP4) },
    });
    console.log('UPLOADED_10MIN_PRO:', { videoId: up.data.id, publishAt: publishDate.toISOString(), studioUrl: `https://studio.youtube.com/video/${up.data.id}/edit` });
    await prisma.video.upsert({
      where: { videoId: up.data.id },
      update: { title, description, tags, privacyStatus: 'private' },
      create: {
        youtubeAccountId: BD_ACCOUNT_ID, videoId: up.data.id, title, description, tags,
        categoryId: '27', privacyStatus: 'private', publishedAt: publishDate, duration: `PT${Math.round(tl.totalDuration)}S`,
      },
    });
  }
}

await prisma.$disconnect();
