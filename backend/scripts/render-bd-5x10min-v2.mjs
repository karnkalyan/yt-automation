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

const BASE_OUT = path.join(BACKEND_ROOT, 'uploads', 'shorts');
const HF_BIN = path.join(BACKEND_ROOT, 'node_modules', 'hyperframes', 'bin', 'hyperframes.mjs');
const GSAP_JS = path.join(BACKEND_ROOT, 'node_modules', 'hyperframes', 'dist', 'vendor', 'npm', 'gsap@3.15.0', 'dist', 'gsap.min.js');
const BD_ACCOUNT_ID = 'cmxzpavdg0p14i24ckphn2ir0';

const SLUGS_V2 = [
  'bd-10min-01-blockbuster-netflix-v2',
  'bd-10min-02-costco-hotdog-v2',
  'bd-10min-03-ikea-nonprofit-v2',
  'bd-10min-04-rolex-monopoly-v2',
  'bd-10min-05-kodak-1975-v2',
];

function esc(s) {
  return String(s || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

// 1. Articulated 2D Corporate Character (from business-decode-30s-demo)
function corpChar(role, id, x, y, scale = 1, pointing = false, label = '') {
  const m = {
    exec: { suit: '#1E3A5F', tie: '#E85D4A', skin: '#EBC098', hair: '#3B2F2F' },
    founder: { suit: '#0B1F3A', tie: '#F5B73B', skin: '#F1C59E', hair: '#2A1F1B' },
    analyst: { suit: '#0D9488', tie: '#F5B73B', skin: '#E5B187', hair: '#1F2937' },
  }[role] || { suit: '#1E3A5F', tie: '#F5B73B', skin: '#F1C59E', hair: '#2A1F1B' };
  const rArm = pointing ? -58 : 12;
  return `<g id="${id}" transform="translate(${x},${y}) scale(${scale})">
    <ellipse cx="0" cy="4" rx="46" ry="9" fill="rgba(11,31,58,0.18)"/>
    <path d="M-26 -110 L-24 -6 L-6 -6 L-2 -110 Z" fill="#0F172A"/>
    <path d="M2 -110 L6 -6 L24 -6 L26 -110 Z" fill="#0F172A"/>
    <g class="c-up">
      <g class="c-al" transform="translate(-38,-198) rotate(14)"><rect x="-10" y="0" width="20" height="78" rx="9" fill="${m.suit}"/><circle cx="0" cy="82" r="10" fill="${m.skin}"/></g>
      <path d="M-40 -206 C-42 -214,42 -214,40 -206 L32 -106 L-32 -106 Z" fill="${m.suit}"/>
      <polygon points="-14,-210 14,-210 0,-156" fill="#FFFFFF"/>
      <polygon points="-5,-200 5,-200 7,-148 0,-138 -7,-148" fill="${m.tie}"/>
      <g class="c-ar" transform="translate(38,-198) rotate(${rArm})"><rect x="-10" y="0" width="20" height="78" rx="9" fill="${m.suit}"/><circle cx="0" cy="82" r="10" fill="${m.skin}"/></g>
      <rect x="-10" y="-232" width="20" height="26" rx="6" fill="${m.skin}"/>
      <ellipse cx="0" cy="-254" rx="28" ry="33" fill="${m.skin}"/>
      <path d="M-28 -256 C-30 -296,30 -296,28 -256 C18 -276,-16 -278,-28 -256 Z" fill="${m.hair}"/>
      <ellipse class="c-eye" cx="-9" cy="-254" rx="3.2" ry="4" fill="#0F172A"/>
      <ellipse class="c-eye" cx="9" cy="-254" rx="3.2" ry="4" fill="#0F172A"/>
      <path d="M-8 -237 Q0 -231 8 -237" fill="none" stroke="#8D5A44" stroke-width="2.8" stroke-linecap="round"/>
    </g>
    ${label ? `<rect x="-78" y="14" width="156" height="26" rx="13" fill="#0F172A"/><text x="0" y="32" text-anchor="middle" font-size="13" font-weight="800" fill="#F8FAFC">${esc(label)}</text>` : ''}
  </g>`;
}

// 2. Bright Stick-Figure Explainer Character (for IKEA / Stick-Figure style)
function stickChar(id, x, y, color = '#18181B', accent = '#0058A3', scale = 1, label = '') {
  return `<g id="${id}" transform="translate(${x},${y}) scale(${scale})">
    <ellipse cx="0" cy="4" rx="38" ry="7" fill="rgba(0,0,0,0.12)"/>
    <line x1="0" y1="-105" x2="-22" y2="-4" stroke="${color}" stroke-width="9" stroke-linecap="round"/>
    <line x1="0" y1="-105" x2="22" y2="-4" stroke="${color}" stroke-width="9" stroke-linecap="round"/>
    <g class="c-up">
      <line x1="0" y1="-195" x2="0" y2="-105" stroke="${color}" stroke-width="10" stroke-linecap="round"/>
      <g class="c-al" transform="translate(0,-180) rotate(28)"><line x1="0" y1="0" x2="-48" y2="48" stroke="${color}" stroke-width="8" stroke-linecap="round"/><circle cx="-50" cy="50" r="8" fill="${accent}"/></g>
      <g class="c-ar" transform="translate(0,-180) rotate(-35)"><line x1="0" y1="0" x2="54" y2="-28" stroke="${color}" stroke-width="8" stroke-linecap="round"/><circle cx="56" cy="-30" r="8" fill="${accent}"/></g>
      <circle cx="0" cy="-232" r="34" fill="#FFFFFF" stroke="${color}" stroke-width="8"/>
      <ellipse class="c-eye" cx="-10" cy="-236" rx="3.5" ry="4.5" fill="${color}"/>
      <ellipse class="c-eye" cx="10" cy="-236" rx="3.5" ry="4.5" fill="${color}"/>
      <path d="M-11 -218 Q0 -210 11 -218" fill="none" stroke="${color}" stroke-width="3.5" stroke-linecap="round"/>
    </g>
    ${label ? `<rect x="-70" y="14" width="140" height="26" rx="13" fill="${accent}"/><text x="0" y="32" text-anchor="middle" font-size="13" font-weight="800" fill="#FFFFFF">${esc(label)}</text>` : ''}
  </g>`;
}

// 3. Kurzgesagt / Cartoon 3D Bean Character (for Rolex / Kodak)
function beanChar(id, x, y, bodyCol = '#38BDF8', accent = '#F59E0B', scale = 1, label = '') {
  return `<g id="${id}" transform="translate(${x},${y}) scale(${scale})">
    <ellipse cx="0" cy="6" rx="46" ry="9" fill="rgba(0,0,0,0.28)"/>
    <rect x="-24" y="-85" width="18" height="80" rx="9" fill="${bodyCol}"/>
    <rect x="6" y="-85" width="18" height="80" rx="9" fill="${bodyCol}"/>
    <g class="c-up">
      <rect x="-42" y="-210" width="84" height="135" rx="42" fill="${bodyCol}" stroke="${accent}" stroke-width="4"/>
      <g class="c-ar" transform="translate(42,-165) rotate(-32)"><rect x="0" y="-9" width="64" height="18" rx="9" fill="${accent}"/></g>
      <circle class="c-eye" cx="-14" cy="-168" r="6" fill="#0F172A"/>
      <circle class="c-eye" cx="14" cy="-168" r="6" fill="#0F172A"/>
      <circle cx="-16" cy="-170" r="2" fill="#FFFFFF"/>
      <circle cx="12" cy="-170" r="2" fill="#FFFFFF"/>
      <path d="M-12 -145 Q0 -135 12 -145" fill="none" stroke="#0F172A" stroke-width="3.5" stroke-linecap="round"/>
    </g>
    ${label ? `<rect x="-74" y="16" width="148" height="26" rx="13" fill="${accent}"/><text x="0" y="34" text-anchor="middle" font-size="13" font-weight="900" fill="#0F172A">${esc(label)}</text>` : ''}
  </g>`;
}

function renderSkillChar(styleId, id, x, y, th, label = '') {
  if (styleId === 'vox_paper') return stickChar(id, x, y, '#18181B', th.accent, 0.95, label);
  if (styleId === 'apple_keynote' || styleId === 'neon_cyber') return beanChar(id, x, y, th.accent, th.secondary, 0.95, label);
  if (styleId === 'ae_kinetic') return corpChar('analyst', id, x, y, 0.95, true, label);
  return corpChar('founder', id, x, y, 0.95, true, label);
}

function splitCaptionChunks(text, voiceStart, voiceEnd, sceneStart) {
  const words = String(text || '').trim().split(/\s+/).filter(Boolean);
  if (!words.length) return [];
  const chunks = [];
  for (let i = 0; i < words.length; i += 6) chunks.push(words.slice(i, i + 6).join(' '));
  const dur = Math.max(1.2, (voiceEnd || 6) - (voiceStart || 0.12));
  const offset = Math.max(0, (voiceStart || 0.12) - (sceneStart || 0));
  const per = dur / chunks.length;
  return chunks.map((txt, idx) => ({
    txt,
    t0: Math.round((offset + idx * per) * 100) / 100,
    t1: Math.round((offset + (idx + 1) * per) * 100) / 100,
  }));
}

function buildSceneVisual(sc, v, idx) {
  const th = v.theme;
  const isLight = v.styleId === 'ae_kinetic' || v.styleId === 'vox_paper';
  const cardBg = isLight ? '#FFFFFF' : th.card;
  const ink = th.text;
  const subText = th.muted;
  const dur = sc.duration;

  // Distinct skill backdrop
  const bgDecor =
    v.styleId === 'ae_kinetic'
      ? `<div style="position:absolute;inset:0;background:radial-gradient(circle at 82% 18%, ${th.accent}1a, transparent 42%), radial-gradient(circle at 18% 82%, ${th.secondary}16, transparent 42%);"></div>`
      : v.styleId === 'vox_paper'
        ? `<div style="position:absolute;inset:0;background-image:radial-gradient(${th.accent}24 1.5px, transparent 1.5px);background-size:26px 26px;opacity:0.5;"></div>`
        : v.styleId === 'apple_keynote'
          ? `<div style="position:absolute;inset:0;background:radial-gradient(circle at 50% 45%, #312E8166, transparent 65%), radial-gradient(circle at 20% 20%, ${th.accent}18, transparent 45%);"></div>`
          : v.styleId === 'neon_cyber'
            ? `<div style="position:absolute;inset:0;background-image:linear-gradient(${th.accent}18 1px, transparent 1px), linear-gradient(90deg, ${th.accent}18 1px, transparent 1px);background-size:44px 44px;"></div>`
            : `<div style="position:absolute;inset:0;background:radial-gradient(circle at 75% 25%, ${th.secondary}22, transparent 50%), radial-gradient(circle at 20% 80%, ${th.accent}18, transparent 45%);"></div>`;

  // Kinetic headline words for AE Kinetic style
  const titleWords = String(sc.title || '').split(/\s+/);
  const titleHtml =
    v.styleId === 'ae_kinetic'
      ? titleWords.map((w, k) => `<span class="kw" style="display:inline-block;margin:0 8px;color:${k % 3 === 1 ? th.accent : ink};">${esc(w)}</span>`).join('')
      : esc(sc.title);

  let bodyHtml = '';
  let animJs = `
    tl.to('.c-up', {y:-4, duration:1.5, yoyo:true, repeat:Math.max(2, Math.floor(${dur}/3)), ease:'sine.inOut'}, 0);
    tl.to('.c-ar', {rotation:-72, duration:0.9, yoyo:true, repeat:Math.max(2, Math.floor(${dur}/2)), ease:'sine.inOut'}, 0.3);
    tl.to('.c-eye', {scaleY:0.1, duration:0.08, yoyo:true, repeat:1, repeatDelay:2.4}, 1.2);`;

  if (v.styleId === 'ae_kinetic') {
    animJs += `tl.from('.kw', {y:36, opacity:0, scale:0.85, stagger:0.08, duration:0.45, ease:'back.out(1.7)'}, 0.05);`;
  }

  switch (sc.type) {
    case 'hook_flip':
      bodyHtml = `
        <svg viewBox="0 0 1800 720" style="width:100%;height:100%;overflow:visible;">
          ${renderSkillChar(v.styleId, 'ch-l', 230, 560, th, 'ASSUMPTION')}
          ${renderSkillChar(v.styleId, 'ch-r', 1570, 560, th, 'REALITY')}
          <g id="hf-a"><rect x="420" y="150" width="380" height="240" rx="22" fill="${cardBg}" stroke="${th.accent}" stroke-width="5"/><text x="610" y="215" text-anchor="middle" font-size="18" font-weight="800" fill="${subText}">SURFACE</text><text x="610" y="305" text-anchor="middle" font-size="68" font-weight="900" fill="${th.accent}">${esc(sc.bigA)}</text></g>
          <text id="hf-arr" x="900" y="285" text-anchor="middle" font-size="56" font-weight="900" fill="${th.secondary}">→</text>
          <g id="hf-b"><rect x="1000" y="150" width="380" height="240" rx="22" fill="${cardBg}" stroke="${th.secondary}" stroke-width="5"/><text x="1190" y="215" text-anchor="middle" font-size="18" font-weight="800" fill="${subText}">REALITY</text><text x="1190" y="305" text-anchor="middle" font-size="62" font-weight="900" fill="${th.secondary}">${esc(sc.bigB)}</text></g>
        </svg>`;
      animJs += `
        tl.from('#hf-a', {x:-60, opacity:0, duration:0.65, ease:'back.out(1.4)'}, 0.1)
          .from('#hf-arr', {scale:0, opacity:0, duration:0.4, ease:'back.out(1.8)'}, 0.5)
          .from('#hf-b', {x:60, opacity:0, duration:0.65, ease:'back.out(1.4)'}, 0.7);`;
      break;

    case 'metric_hero':
      bodyHtml = `
        <svg viewBox="0 0 1800 720" style="width:100%;height:100%;overflow:visible;">
          ${renderSkillChar(v.styleId, 'ch-m', 300, 560, th, 'DATA CHECK')}
          <g id="mh-card">
            <rect x="540" y="110" width="960" height="360" rx="28" fill="${cardBg}" stroke="${th.accent}" stroke-width="5"/>
            <text x="1020" y="175" text-anchor="middle" font-size="22" font-weight="800" fill="${th.secondary}">${esc(sc.title)}</text>
            <text x="1020" y="320" text-anchor="middle" font-size="112" font-weight="900" fill="${th.accent}">${esc(sc.value)}</text>
            <text x="1020" y="405" text-anchor="middle" font-size="26" font-weight="600" fill="${subText}">${esc(sc.sub)}</text>
          </g>
        </svg>`;
      animJs += `tl.from('#mh-card', {scale:0.86, opacity:0, duration:0.7, ease:'back.out(1.4)'}, 0.15);`;
      break;

    case 'donut_stat': {
      const pct = Math.max(5, Math.min(98, Number(sc.pct || 70)));
      const circ = 2 * Math.PI * 150;
      const offset = circ * (1 - pct / 100);
      bodyHtml = `
        <svg viewBox="0 0 1800 720" style="width:100%;height:100%;overflow:visible;">
          ${renderSkillChar(v.styleId, 'ch-d', 260, 560, th, 'SHARE')}
          <circle cx="720" cy="300" r="150" fill="none" stroke="${th.muted}33" stroke-width="34"/>
          <circle id="dn-arc" cx="720" cy="300" r="150" fill="none" stroke="${th.secondary}" stroke-width="34"
            stroke-dasharray="${circ.toFixed(1)}" stroke-dashoffset="${circ.toFixed(1)}" stroke-linecap="round" transform="rotate(-90 720 300)"/>
          <text x="720" y="315" text-anchor="middle" font-size="68" font-weight="900" fill="${ink}">${pct}%</text>
          <text x="720" y="355" text-anchor="middle" font-size="20" font-weight="700" fill="${subText}">${esc(sc.label)}</text>
          <g id="dn-box"><rect x="1010" y="160" width="520" height="260" rx="24" fill="${cardBg}" stroke="${th.accent}" stroke-width="4"/><text x="1270" y="255" text-anchor="middle" font-size="64" font-weight="900" fill="${th.accent}">${esc(sc.big)}</text><text x="1270" y="325" text-anchor="middle" font-size="26" font-weight="700" fill="${ink}">${esc(sc.title)}</text></g>
        </svg>`;
      animJs += `tl.to('#dn-arc', {strokeDashoffset:${offset.toFixed(1)}, duration:1.5, ease:'power2.out'}, 0.2).from('#dn-box', {x:50, opacity:0, duration:0.7}, 0.4);`;
      break;
    }

    case 'timeline_4': {
      const pts = (sc.pts || []).slice(0, 4);
      bodyHtml = `
        <svg viewBox="0 0 1800 720" style="width:100%;height:100%;overflow:visible;">
          <line id="tl-l" x1="220" y1="260" x2="1580" y2="260" stroke="${th.accent}" stroke-width="8" stroke-dasharray="1400" stroke-dashoffset="1400"/>
          ${pts.map((p, k) => {
            const cx = 300 + k * 400;
            return `<g class="tl-n" style="opacity:0;"><circle cx="${cx}" cy="260" r="36" fill="${cardBg}" stroke="${k % 2 === 0 ? th.accent : th.secondary}" stroke-width="6"/><text x="${cx}" y="190" text-anchor="middle" font-size="34" font-weight="900" fill="${th.accent}">${esc(p[0])}</text><text x="${cx}" y="345" text-anchor="middle" font-size="28" font-weight="700" fill="${ink}">${esc(p[1])}</text></g>`;
          }).join('')}
          ${renderSkillChar(v.styleId, 'ch-t', 900, 620, th, 'TIMELINE')}
        </svg>`;
      animJs += `tl.to('#tl-l', {strokeDashoffset:0, duration:1.4, ease:'power2.out'}, 0.15).to('.tl-n', {opacity:1, y:-6, stagger:0.35, duration:0.5, ease:'back.out(1.6)'}, 0.3);`;
      break;
    }

    case 'comparison_bars':
    case 'bar_compare': {
      const lL = sc.leftLabel || sc.aLabel || 'Before';
      const lV = sc.leftVal || sc.aVal || 'Legacy';
      const rL = sc.rightLabel || sc.bLabel || 'After';
      const rV = sc.rightVal || sc.bVal || 'New';
      bodyHtml = `
        <svg viewBox="0 0 1800 720" style="width:100%;height:100%;overflow:visible;">
          ${renderSkillChar(v.styleId, 'ch-c', 260, 560, th, 'COMPARE')}
          <line x1="520" y1="520" x2="1520" y2="520" stroke="${th.muted}" stroke-width="4"/>
          <rect id="cb-1" x="660" y="250" width="240" height="270" rx="16" fill="${th.accent}" style="transform-origin:780px 520px;"/>
          <text x="780" y="220" text-anchor="middle" font-size="34" font-weight="900" fill="${th.accent}">${esc(lV)}</text>
          <text x="780" y="565" text-anchor="middle" font-size="26" font-weight="700" fill="${ink}">${esc(lL)}</text>
          <rect id="cb-2" x="1120" y="160" width="240" height="360" rx="16" fill="${th.secondary}" style="transform-origin:1240px 520px;"/>
          <text x="1240" y="130" text-anchor="middle" font-size="34" font-weight="900" fill="${th.secondary}">${esc(rV)}</text>
          <text x="1240" y="565" text-anchor="middle" font-size="26" font-weight="700" fill="${ink}">${esc(rL)}</text>
        </svg>`;
      animJs += `tl.from('#cb-1', {scaleY:0, duration:0.9, ease:'power3.out'}, 0.2).from('#cb-2', {scaleY:0, duration:1.0, ease:'power3.out'}, 0.55);`;
      break;
    }

    case 'waterfall_3': {
      const bars = (sc.bars || [['Step 1', '100', 100], ['Step 2', '60', 60], ['Step 3', '40', 40]]).slice(0, 3);
      bodyHtml = `
        <svg viewBox="0 0 1800 720" style="width:100%;height:100%;overflow:visible;">
          ${renderSkillChar(v.styleId, 'ch-w', 240, 560, th, 'BREAKDOWN')}
          <line x1="480" y1="520" x2="1580" y2="520" stroke="${th.muted}" stroke-width="4"/>
          ${bars.map((b, k) => {
            const h = Math.max(80, Math.round((Number(b[2] || 50) / 100) * 340));
            const x = 580 + k * 330;
            const y = 520 - h;
            const col = k === 0 ? th.secondary : k === 1 ? th.accent : th.danger;
            return `<rect class="wf-b" x="${x}" y="${y}" width="210" height="${h}" rx="16" fill="${col}" style="transform-origin:${x + 105}px 520px;"/><text x="${x + 105}" y="${y - 20}" text-anchor="middle" font-size="36" font-weight="900" fill="${col}">${esc(b[1])}</text><text x="${x + 105}" y="565" text-anchor="middle" font-size="24" font-weight="700" fill="${ink}">${esc(b[0])}</text>`;
          }).join('')}
        </svg>`;
      animJs += `tl.from('.wf-b', {scaleY:0, stagger:0.35, duration:0.85, ease:'power3.out'}, 0.2);`;
      break;
    }

    case 'flywheel_4': {
      const nodes = (sc.nodes || ['INPUT', 'VALUE', 'SCALE', 'REPEAT']).slice(0, 4);
      bodyHtml = `
        <svg viewBox="0 0 1800 720" style="width:100%;height:100%;overflow:visible;">
          ${renderSkillChar(v.styleId, 'ch-f', 300, 560, th, 'FLYWHEEL')}
          <g id="fw-r"><circle cx="1050" cy="340" r="210" fill="none" stroke="${th.secondary}" stroke-width="12" stroke-dasharray="30 18"/></g>
          <circle cx="1050" cy="340" r="95" fill="${cardBg}" stroke="${th.accent}" stroke-width="5"/>
          <text x="1050" y="348" text-anchor="middle" font-size="22" font-weight="900" fill="${th.accent}">COMPOUNDS</text>
          ${nodes.map((n, k) => {
            const ang = (k * 90 - 90) * Math.PI / 180;
            const x = Math.round(1050 + 210 * Math.cos(ang));
            const y = Math.round(340 + 210 * Math.sin(ang));
            return `<g class="fw-n"><rect x="${x - 90}" y="${y - 28}" width="180" height="56" rx="14" fill="${cardBg}" stroke="${th.accent}" stroke-width="3"/><text x="${x}" y="${y + 7}" text-anchor="middle" font-size="18" font-weight="800" fill="${ink}">${esc(n)}</text></g>`;
          }).join('')}
        </svg>`;
      animJs += `tl.to('#fw-r', {rotation:360, svgOrigin:'1050 340', duration:${dur}, ease:'none'}, 0).from('.fw-n', {scale:0.7, opacity:0, stagger:0.2, duration:0.5}, 0.2);`;
      break;
    }

    case 'storefront_chars':
      bodyHtml = `
        <svg viewBox="0 0 1800 720" style="width:100%;height:100%;overflow:visible;">
          ${renderSkillChar(v.styleId, 'ch-sf', 280, 560, th, sc.badge)}
          <g id="sf-bld">
            <rect x="640" y="210" width="440" height="260" rx="18" fill="${cardBg}" stroke="${th.accent}" stroke-width="5"/>
            <path d="M610,220 L860,115 L1110,220 Z" fill="${th.accent}" stroke="${th.secondary}" stroke-width="4"/>
            <rect x="700" y="270" width="120" height="100" rx="8" fill="${th.secondary}33" stroke="${th.secondary}" stroke-width="3"/>
            <rect x="900" y="270" width="120" height="100" rx="8" fill="${th.secondary}33" stroke="${th.secondary}" stroke-width="3"/>
            <rect x="820" y="340" width="80" height="130" rx="6" fill="${th.accent}"/>
            <line x1="580" y1="472" x2="1140" y2="472" stroke="${th.muted}" stroke-width="4"/>
          </g>
          <g id="sf-note"><rect x="1180" y="180" width="480" height="240" rx="22" fill="${cardBg}" stroke="${th.secondary}" stroke-width="4"/><text x="1420" y="260" text-anchor="middle" font-size="34" font-weight="900" fill="${ink}">${esc(sc.title)}</text><text x="1420" y="330" text-anchor="middle" font-size="22" font-weight="600" fill="${subText}">${esc(sc.badge)}</text></g>
        </svg>`;
      animJs += `tl.from('#sf-bld', {y:40, opacity:0, duration:0.75, ease:'back.out(1.4)'}, 0.15).from('#sf-note', {x:50, opacity:0, duration:0.7}, 0.45);`;
      break;

    case 'conveyor_speed':
      bodyHtml = `
        <svg viewBox="0 0 1800 720" style="width:100%;height:100%;overflow:visible;">
          ${renderSkillChar(v.styleId, 'ch-cv', 250, 560, th, sc.badge)}
          <g id="cv-g1"><circle cx="660" cy="180" r="52" fill="none" stroke="${th.accent}" stroke-width="12" stroke-dasharray="20 12"/><circle cx="660" cy="180" r="16" fill="${th.accent}"/></g>
          <g id="cv-g2"><circle cx="765" cy="215" r="38" fill="none" stroke="${th.secondary}" stroke-width="10" stroke-dasharray="16 10"/><circle cx="765" cy="215" r="12" fill="${th.secondary}"/></g>
          <rect x="560" y="340" width="980" height="54" rx="27" fill="${cardBg}" stroke="${th.accent}" stroke-width="4"/>
          <g id="cv-boxes">
            <rect x="640" y="270" width="90" height="66" rx="10" fill="${th.secondary}" stroke="${th.accent}" stroke-width="3"/>
            <rect x="860" y="270" width="90" height="66" rx="10" fill="${th.accent}" stroke="${th.secondary}" stroke-width="3"/>
            <rect x="1080" y="270" width="90" height="66" rx="10" fill="${th.secondary}" stroke="${th.accent}" stroke-width="3"/>
          </g>
        </svg>`;
      animJs += `tl.to('#cv-g1', {rotation:360, svgOrigin:'660 180', duration:${dur}, ease:'none'}, 0).to('#cv-g2', {rotation:-360, svgOrigin:'765 215', duration:${dur}, ease:'none'}, 0).to('#cv-boxes', {x:260, duration:${dur}, ease:'none'}, 0.1);`;
      break;

    case 'dual_pipes':
      bodyHtml = `
        <svg viewBox="0 0 1800 720" style="width:100%;height:100%;overflow:visible;">
          ${renderSkillChar(v.styleId, 'ch-dp', 220, 560, th, 'CASH FLOW')}
          <rect x="460" y="230" width="260" height="170" rx="20" fill="${cardBg}" stroke="${th.accent}" stroke-width="4"/><text x="590" y="325" text-anchor="middle" font-size="24" font-weight="900" fill="${ink}">OPERATIONS</text>
          <rect x="1340" y="230" width="260" height="170" rx="20" fill="${cardBg}" stroke="${th.secondary}" stroke-width="4"/><text x="1470" y="325" text-anchor="middle" font-size="24" font-weight="900" fill="${ink}">OUTCOME</text>
          <path id="dp-t" d="M720,275 C920,135 1140,135 1340,275" fill="none" stroke="${th.secondary}" stroke-width="12" stroke-dasharray="800" stroke-dashoffset="800"/>
          <path id="dp-b" d="M720,355 C920,495 1140,495 1340,355" fill="none" stroke="${th.accent}" stroke-width="12" stroke-dasharray="800" stroke-dashoffset="800"/>
          <text x="1030" y="135" text-anchor="middle" font-size="26" font-weight="900" fill="${th.secondary}">${esc(sc.top)}</text>
          <text x="1030" y="510" text-anchor="middle" font-size="26" font-weight="900" fill="${th.accent}">${esc(sc.bot)}</text>
        </svg>`;
      animJs += `tl.to('#dp-t', {strokeDashoffset:0, duration:1.5, ease:'power2.out'}, 0.2).to('#dp-b', {strokeDashoffset:0, duration:1.5, ease:'power2.out'}, 0.5);`;
      break;

    case 'contract_stamp':
      bodyHtml = `
        <svg viewBox="0 0 1800 720" style="width:100%;height:100%;overflow:visible;">
          ${renderSkillChar(v.styleId, 'ch-cs', 290, 560, th, 'DECISION')}
          <g id="cs-doc">
            <rect x="600" y="130" width="760" height="400" rx="24" fill="${cardBg}" stroke="${th.accent}" stroke-width="5"/>
            <text x="660" y="200" font-size="22" font-weight="900" fill="${th.secondary}">DEAL TERMS &amp; DECISION</text>
            <text x="660" y="280" font-size="30" font-weight="800" fill="${ink}">${esc(sc.fee)} · ${esc(sc.term)}</text>
            <text x="660" y="340" font-size="26" font-weight="600" fill="${subText}">${esc(sc.royal)}</text>
            <g id="cs-st" transform="translate(1150,410) rotate(-10)"><rect x="-130" y="-42" width="260" height="84" rx="12" fill="none" stroke="${th.danger}" stroke-width="6"/><text x="0" y="12" text-anchor="middle" font-size="34" font-weight="900" fill="${th.danger}">${esc(sc.stamp)}</text></g>
          </g>
        </svg>`;
      animJs += `tl.from('#cs-doc', {y:40, opacity:0, duration:0.65}, 0.15).from('#cs-st', {scale:1.7, opacity:0, duration:0.35, ease:'back.out(2.2)'}, 0.85);`;
      break;

    case 'outro_brand':
      bodyHtml = `
        <div style="display:flex;flex-direction:column;align-items:center;justify-content:center;height:100%;text-align:center;">
          <div id="ob-logo" style="padding:26px 56px;border-radius:20px;border:4px solid ${th.accent};background:${cardBg};"><div style="font-size:74px;font-weight:900;letter-spacing:4px;color:${th.accent};">${esc(sc.title)}</div></div>
          <div id="ob-sub" style="font-size:32px;color:${ink};margin-top:26px;font-weight:600;">${esc(sc.sub)}</div>
          <div id="ob-cta" style="margin-top:34px;padding:16px 40px;border-radius:999px;background:${th.secondary};color:#FFFFFF;font-size:24px;font-weight:800;">SUBSCRIBE FOR DAILY BREAKDOWNS</div>
        </div>`;
      animJs += `tl.from('#ob-logo', {scale:0.8, opacity:0, duration:0.7, ease:'back.out(1.6)'}, 0.15).from('#ob-sub', {y:20, opacity:0, duration:0.6}, 0.6).from('#ob-cta', {scale:0.9, opacity:0, duration:0.5}, 1.0);`;
      break;

    default: {
      const items = (sc.items || sc.children || [sc.a, sc.mid, sc.b].filter(Boolean)).slice(0, 4);
      bodyHtml = `
        <svg viewBox="0 0 1800 720" style="width:100%;height:100%;overflow:visible;">
          ${renderSkillChar(v.styleId, 'ch-df', 260, 560, th, sc.chapter)}
          <g id="df-card">
            <rect x="520" y="130" width="1060" height="400" rx="26" fill="${cardBg}" stroke="${th.accent}" stroke-width="4"/>
            <text x="580" y="205" font-size="34" font-weight="900" fill="${ink}">${esc(sc.title)}</text>
            ${items.map((it, k) => {
              const col = k % 2;
              const row = Math.floor(k / 2);
              const bx = 580 + col * 480;
              const by = 250 + row * 120;
              return `<g class="df-it"><rect x="${bx}" y="${by}" width="440" height="90" rx="16" fill="${th.bg}" stroke="${th.secondary}" stroke-width="2"/><circle cx="${bx + 42}" cy="${by + 45}" r="20" fill="${k % 2 === 0 ? th.accent : th.secondary}"/><text x="${bx + 42}" y="${by + 52}" text-anchor="middle" font-size="18" font-weight="900" fill="#0F172A">${k + 1}</text><text x="${bx + 82}" y="${by + 53}" font-size="22" font-weight="700" fill="${ink}">${esc(it)}</text></g>`;
            }).join('')}
          </g>
        </svg>`;
      animJs += `tl.from('#df-card', {y:30, opacity:0, duration:0.65}, 0.15).from('.df-it', {x:-20, opacity:0, stagger:0.22, duration:0.45}, 0.45);`;
      break;
    }
  }

  return { bgDecor, bodyHtml, animJs, titleHtml };
}

function buildSceneHtml(sc, v, idx, totalScenes) {
  const th = v.theme;
  const { bgDecor, bodyHtml, animJs, titleHtml } = buildSceneVisual(sc, v, idx);
  const captions = splitCaptionChunks(sc.narration, sc.voiceStart, sc.voiceEnd, sc.startTime);
  const progressPct = (((idx + 1) / totalScenes) * 100).toFixed(2);
  const fontHeading = v.styleId === 'ae_kinetic' ? 'Impact, "Arial Black", sans-serif' : 'Georgia, "Times New Roman", serif';
  const capAnimJs = captions.map((c) => `tl.set('#cap-pill', { textContent: ${JSON.stringify(c.txt)} }, ${c.t0});`).join('\n  ');

  return `<!DOCTYPE html><html><head><meta charset="utf-8"/><style>*{box-sizing:border-box;margin:0;padding:0;}html,body{width:1920px;height:1080px;overflow:hidden;background:${th.bg};color:${th.text};font-family:"Segoe UI",Arial,sans-serif;}</style><script src="gsap.min.js"></script></head>
<body style="background:${th.bg};">
<div id="root" data-composition-id="scene" data-start="0" data-duration="${sc.duration}" data-width="1920" data-height="1080" style="position:relative;width:1920px;height:1080px;overflow:hidden;background:${th.bg};">
  ${bgDecor}
  <div style="position:absolute;top:0;left:0;height:6px;width:${progressPct}%;background:${th.accent};"></div>
  <div style="position:absolute;top:32px;left:56px;right:56px;display:flex;justify-content:space-between;align-items:center;z-index:20;">
    <div style="padding:8px 18px;border-radius:8px;background:${th.accent};color:#0F172A;font-size:16px;font-weight:900;letter-spacing:2px;">${esc(sc.chapter)}</div>
    <div style="font-size:16px;font-weight:800;letter-spacing:3px;color:${th.muted};">BUSINESS DECODE</div>
  </div>
  <div style="position:absolute;top:88px;left:60px;right:60px;text-align:center;z-index:15;">
    <div style="font-family:${fontHeading};font-size:48px;font-weight:800;color:${th.text};">${titleHtml}</div>
  </div>
  <div style="position:absolute;inset:150px 40px 130px 40px;z-index:10;">${bodyHtml}</div>
  <div style="position:absolute;bottom:38px;left:160px;right:160px;text-align:center;z-index:30;">
    <div id="cap-pill" style="display:inline-block;padding:12px 28px;border-radius:12px;background:rgba(15,23,42,0.9);border-left:5px solid ${th.accent};color:#F8FAFC;font-size:28px;font-weight:700;">${esc(captions[0]?.txt || '')}</div>
  </div>
</div>
<script>
  const tl = gsap.timeline({ paused: true });
  ${animJs}
  ${capAnimJs}
  tl.set({}, {}, ${sc.duration});
  window.__timelines = { scene: tl };
  tl.progress(0);
</script>
</body></html>`;
}

function renderThumbnailForVideo(v, outJpg) {
  const th = v.theme;
  const heroNum = v.thumbText.match(/\$[\d.]+M|\€[\d.]+B|33%|\$[\d.]+B/)?.[0] || 'CASE';
  const srcHtml = `<!DOCTYPE html><html><body style="margin:0;width:1280px;height:720px;background:${th.bg};font-family:'Segoe UI',Arial,sans-serif;">
  <div id="root" data-composition-id="th" data-start="0" data-duration="1" data-width="1280" data-height="720" style="width:1280px;height:720px;background:${th.bg};display:flex;align-items:center;justify-content:space-between;padding:70px 80px;box-sizing:border-box;">
    <div style="max-width:740px;">
      <div style="display:inline-block;padding:10px 22px;border-radius:8px;background:${th.secondary};color:#FFFFFF;font-size:22px;font-weight:900;letter-spacing:2px;margin-bottom:28px;">BUSINESS DECODE</div>
      <div style="font-size:96px;font-weight:900;line-height:0.98;color:${th.accent};letter-spacing:-1px;">${esc(v.thumbText)}</div>
      <div style="font-size:32px;font-weight:700;color:${th.text};margin-top:26px;">${esc(v.thumbSub)}</div>
    </div>
    <svg width="340" height="340" viewBox="0 0 340 340">
      <rect x="16" y="16" width="308" height="308" rx="34" fill="${th.card}" stroke="${th.accent}" stroke-width="6"/>
      <path d="M55,250 L125,175 L185,205 L275,95" fill="none" stroke="${th.secondary}" stroke-width="14" stroke-linecap="round" stroke-linejoin="round"/>
      <circle cx="275" cy="95" r="14" fill="${th.accent}"/>
      <text x="170" y="295" text-anchor="middle" font-size="30" font-weight="900" fill="${th.accent}">${esc(heroNum)}</text>
    </svg>
  </div></body></html>`;
  const tmpDir = path.join(BASE_OUT, v.slug, 'thumb_hf');
  fs.mkdirSync(tmpDir, { recursive: true });
  fs.writeFileSync(path.join(tmpDir, 'index.html'), srcHtml, 'utf8');
  const tmpMp4 = path.join(tmpDir, 'thumb.mp4');
  execFileSync('node', [HF_BIN, 'render', tmpDir, '--output', tmpMp4, '--fps', '1', '--quality', 'high'], { stdio: 'inherit' });
  execFileSync(FFMPEG_BIN, ['-y', '-v', 'error', '-i', tmpMp4, '-frames:v', '1', '-q:v', '2', outJpg], { stdio: 'inherit' });
}

async function processVideo(slug) {
  const workDir = path.join(BASE_OUT, slug);
  const scenesDir = path.join(workDir, 'scenes');
  fs.mkdirSync(scenesDir, { recursive: true });

  const v = JSON.parse(fs.readFileSync(path.join(workDir, 'timeline.json'), 'utf8'));
  const masterAudio = path.join(workDir, 'master_audio.wav');
  const finalMp4 = path.join(BASE_OUT, `${slug}-1080p.mp4`);
  const thumbJpg = path.join(workDir, 'thumbnail-1280x720.jpg');
  const qaJpg = path.join(workDir, 'qa_16scenes.jpg');

  const sceneFiles = [];
  for (let i = 0; i < v.scenes.length; i++) {
    const sc = v.scenes[i];
    const sceneMp4 = path.join(scenesDir, `${sc.id}.mp4`);
    sceneFiles.push(sceneMp4);
    if (fs.existsSync(sceneMp4) && fs.statSync(sceneMp4).size > 20000) continue;

    const hfDir = path.join(workDir, `hf_${sc.id}`);
    fs.mkdirSync(hfDir, { recursive: true });
    fs.copyFileSync(GSAP_JS, path.join(hfDir, 'gsap.min.js'));
    fs.writeFileSync(path.join(hfDir, 'index.html'), buildSceneHtml(sc, v, i, v.scenes.length), 'utf8');
    console.log(`Rendering [${slug}] ${sc.id} (${sc.type} · ${sc.duration}s)...`);
    execFileSync('node', [HF_BIN, 'render', hfDir, '--output', sceneMp4, '--fps', '30', '--quality', 'high', '--low-memory-mode'], { stdio: 'inherit' });
    fs.rmSync(hfDir, { recursive: true, force: true });
  }

  const concatTxt = path.join(workDir, 'concat.txt');
  fs.writeFileSync(concatTxt, sceneFiles.map((f) => `file '${f.replace(/\\/g, '/')}'`).join('\n'), 'utf8');
  execFileSync(FFMPEG_BIN, [
    '-y', '-v', 'error', '-f', 'concat', '-safe', '0', '-i', concatTxt, '-i', masterAudio,
    '-map', '0:v', '-map', '1:a',
    '-c:v', 'libx264', '-preset', 'medium', '-crf', '18', '-pix_fmt', 'yuv420p', '-r', '30',
    '-c:a', 'aac', '-b:a', '192k', '-ar', '44100', '-shortest', finalMp4,
  ], { stdio: 'inherit' });

  const pickIdx = [0, 2, 5, 7, 10, 12, 15, 17, 20, 22, 25, 27, 30, 33, 36, 39];
  const qaFrames = [];
  for (let k = 0; k < pickIdx.length; k++) {
    const fOut = path.join(workDir, `qa_f_${k}.jpg`);
    execFileSync(FFMPEG_BIN, ['-y', '-v', 'error', '-ss', '2', '-i', sceneFiles[pickIdx[k]], '-frames:v', '1', '-vf', 'scale=480:270', '-q:v', '3', fOut], { stdio: 'inherit' });
    qaFrames.push(fOut);
  }
  execFileSync(FFMPEG_BIN, ['-y', '-v', 'error', '-i', path.join(workDir, 'qa_f_%d.jpg'), '-filter_complex', 'tile=4x4', qaJpg], { stdio: 'inherit' });
  for (const f of qaFrames) fs.unlinkSync(f);

  if (!fs.existsSync(thumbJpg)) renderThumbnailForVideo(v, thumbJpg);
  console.log('V2_READY:', finalMp4, '| DUR:', v.totalDuration, '| QA:', qaJpg);
  return { v, finalMp4, thumbJpg, qaJpg };
}

async function scheduleUpload({ v, finalMp4, thumbJpg }) {
  const chapters = [];
  let lastCh = '';
  for (const sc of v.scenes) {
    if (sc.chapter !== lastCh) {
      lastCh = sc.chapter;
      const t = Math.floor(sc.startTime);
      const m = Math.floor(t / 60);
      const s = t % 60;
      chapters.push(`${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')} ${sc.title}`);
    }
  }
  const description = `${v.summary}\n\nChapters:\n${chapters.join('\n')}\n\nVerified Sources:\n${v.sources.map((s) => `• ${s}`).join('\n')}\n\n#BusinessDecode #BusinessDocumentary #Finance #Strategy`;
  const publishDate = new Date(Date.now() + v.dayOffset * 24 * 3600 * 1000);
  publishDate.setUTCHours(14, 0, 0, 0);
  const publishAt = publishDate.toISOString();

  const { oauth2Client } = await getAuthorizedClient(BD_ACCOUNT_ID);
  const youtube = google.youtube({ version: 'v3', auth: oauth2Client });
  const up = await youtube.videos.insert({
    part: ['snippet', 'status', 'paidProductPlacementDetails'],
    requestBody: {
      snippet: { title: v.title, description, tags: v.tags, categoryId: '27' },
      status: { privacyStatus: 'private', publishAt, selfDeclaredMadeForKids: false, containsSyntheticMedia: false, embeddable: true },
      paidProductPlacementDetails: { hasPaidProductPlacement: false },
    },
    media: { body: fs.createReadStream(finalMp4) },
  });

  const videoId = up.data.id;
  try { await updateVideoThumbnail(BD_ACCOUNT_ID, videoId, thumbJpg); } catch (e) { console.warn('Thumb warning:', e.message); }

  await prisma.video.upsert({
    where: { videoId },
    update: { title: v.title, description, tags: v.tags, privacyStatus: 'private' },
    create: {
      youtubeAccountId: BD_ACCOUNT_ID, videoId, title: v.title, description, tags: v.tags,
      categoryId: '27', privacyStatus: 'private', publishedAt: publishDate, duration: `PT${Math.round(v.totalDuration)}S`,
    },
  });
  console.log('SCHEDULED_V2:', { videoId, title: v.title, publishAt, studioUrl: `https://studio.youtube.com/video/${videoId}/edit` });
}

const args = process.argv.slice(2);
const idxArg = args.includes('--index') ? Number(args[args.indexOf('--index') + 1]) : null;
const doUpload = args.includes('--upload');

for (let i = 0; i < SLUGS_V2.length; i++) {
  if (idxArg !== null && i !== idxArg) continue;
  const out = await processVideo(SLUGS_V2[i]);
  if (doUpload) await scheduleUpload(out);
}
await prisma.$disconnect();
