import fs from 'fs';
import path from 'path';
import { execFileSync } from 'child_process';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const BACKEND_ROOT = path.resolve(__dirname, '..');
const FFMPEG_BIN = process.env.FFMPEG_BIN || (process.platform === 'win32' ? 'ffmpeg.exe' : 'ffmpeg');
const FFPROBE_BIN = process.env.FFPROBE_BIN || (process.platform === 'win32' ? 'ffprobe.exe' : 'ffprobe');

const OUT_DIR = path.join(BACKEND_ROOT, 'uploads', 'shorts', 'bd-costco-10min');
const FINAL_MP4 = path.join(BACKEND_ROOT, 'uploads', 'shorts', 'business-decode-costco-10min-1080p.mp4');
const THUMB_JPG = path.join(OUT_DIR, 'thumbnail-1280x720.jpg');
const HF_BIN = path.join(BACKEND_ROOT, 'node_modules', 'hyperframes', 'bin', 'hyperframes.mjs');
const GSAP_JS = path.join(BACKEND_ROOT, 'node_modules', 'hyperframes', 'dist', 'vendor', 'npm', 'gsap@3.15.0', 'dist', 'gsap.min.js');

function esc(s) {
  return String(s || '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

// ============================================================================
// AUTHENTIC VECTOR LOGOS & REUSABLE COSTCO DOCUMENTARY SVG ASSETS
// ============================================================================
function costcoLogo(id, x, y, scale = 1) {
  return `<g id="${id}" transform="translate(${x},${y}) scale(${scale})">
    <rect x="-225" y="-80" width="450" height="160" rx="22" fill="#FFFFFF" stroke="#CBD5E1" stroke-width="4"/>
    <text x="0" y="-2" text-anchor="middle" font-family="'Arial Black',Impact,sans-serif" font-style="italic" font-weight="900" font-size="76" letter-spacing="3" fill="#E31837">COSTCO</text>
    <rect x="-176" y="14" width="352" height="6" rx="3" fill="#005DAA"/>
    <rect x="-176" y="25" width="352" height="4" rx="2" fill="#005DAA"/>
    <text x="0" y="58" text-anchor="middle" font-family="Arial,sans-serif" font-weight="900" font-size="25" letter-spacing="11" fill="#005DAA">WHOLESALE</text>
  </g>`;
}

function bdLogo(id, x, y, scale = 1) {
  return `<g id="${id}" transform="translate(${x},${y}) scale(${scale})">
    <rect x="-250" y="-58" width="500" height="116" rx="24" fill="#13243B"/>
    <rect x="-230" y="-38" width="76" height="76" rx="16" fill="#E31837"/>
    <text x="-192" y="15" text-anchor="middle" font-family="Impact,sans-serif" font-size="44" fill="#FFFFFF">BD</text>
    <text x="42" y="-2" text-anchor="middle" font-family="Arial,sans-serif" font-weight="900" font-size="36" letter-spacing="3" fill="#FFFFFF">BUSINESS DECODE</text>
    <text x="42" y="28" text-anchor="middle" font-family="Arial,sans-serif" font-weight="700" font-size="15" letter-spacing="5" fill="#F59E0B">HOW EMPIRES ACTUALLY WORK</text>
  </g>`;
}

function memberCard(id, x, y, tier = 'gold', scale = 1) {
  const exec = tier === 'executive';
  const fill = exec ? '#0F172A' : '#FFFFFF';
  const stroke = exec ? '#F59E0B' : '#005DAA';
  const header = exec ? '#1E293B' : '#005DAA';
  const textCol = exec ? '#FFFFFF' : '#13243B';
  return `<g id="${id}" transform="translate(${x},${y}) scale(${scale})">
    <rect x="-180" y="-110" width="360" height="220" rx="18" fill="${fill}" stroke="${stroke}" stroke-width="5"/>
    <rect x="-180" y="-110" width="360" height="48" rx="14" fill="${header}"/>
    <text x="-154" y="-78" font-family="'Arial Black',sans-serif" font-style="italic" font-size="26" fill="${exec ? '#F59E0B' : '#FFFFFF'}">COSTCO</text>
    <text x="154" y="-79" text-anchor="end" font-size="14" font-weight="800" fill="#E2E8F0">${exec ? 'EXECUTIVE · $130/YR' : 'GOLD STAR · $65/YR'}</text>
    <rect x="-154" y="-42" width="78" height="94" rx="10" fill="#CBD5E1"/>
    <circle cx="-115" cy="-12" r="18" fill="#64748B"/>
    <path d="M-139 38 C-135 14,-95 14,-91 38 Z" fill="#475569"/>
    <text x="-58" y="-12" font-size="20" font-weight="900" fill="${textCol}">ANNUAL MEMBER</text>
    <text x="-58" y="15" font-size="15" font-weight="700" fill="${exec ? '#94A3B8' : '#475569'}">VALID · 890 CLUBS</text>
    <rect x="-58" y="34" width="200" height="26" rx="6" fill="${exec ? '#F59E0B' : '#E31837'}"/>
    <text x="42" y="52" text-anchor="middle" font-size="13" font-weight="900" fill="#FFFFFF">${exec ? '2% ANNUAL REWARD' : 'SCAN TO ENTER WAREHOUSE'}</text>
  </g>`;
}

function flatChar(id, x, y, suit = '#183153', tie = '#E31837', scale = 1, pointing = false, flip = false, label = '') {
  const rArm = pointing ? -64 : 14;
  const sx = flip ? -scale : scale;
  return `<g id="${id}" transform="translate(${x},${y})">
    <g transform="scale(${sx},${scale})">
      <ellipse cx="0" cy="4" rx="46" ry="9" fill="rgba(19,36,59,0.13)"/>
      <path d="M-24 -112 L-21 -6 L-4 -6 L-2 -112 Z" fill="#1E293B"/>
      <path d="M2 -112 L4 -6 L21 -6 L24 -112 Z" fill="#1E293B"/>
      <g class="c-up">
        <g class="c-al" transform="translate(-38,-202) rotate(16)"><rect x="-10" y="0" width="20" height="78" rx="9" fill="${suit}"/><circle cx="0" cy="82" r="10" fill="#F4C7A1"/></g>
        <path d="M-40 -210 C-42 -218,42 -218,40 -210 L32 -110 L-32 -110 Z" fill="${suit}"/>
        <polygon points="-14,-214 14,-214 0,-160" fill="#FFFFFF"/>
        <polygon points="-5,-204 5,-204 7,-152 0,-140 -7,-152" fill="${tie}"/>
        <g class="c-ar" transform="translate(38,-202) rotate(${rArm})"><rect x="-10" y="0" width="20" height="78" rx="9" fill="${suit}"/><circle cx="0" cy="82" r="10" fill="#F4C7A1"/></g>
        <rect x="-10" y="-238" width="20" height="28" rx="6" fill="#F4C7A1"/>
        <ellipse cx="0" cy="-262" rx="28" ry="33" fill="#F4C7A1"/>
        <path d="M-28 -266 C-30 -304,30 -304,28 -266 C18 -285,-16 -287,-28 -266 Z" fill="#1E293B"/>
        <ellipse class="c-eye" cx="-9" cy="-262" rx="3.2" ry="4.1" fill="#0F172A"/>
        <ellipse class="c-eye" cx="9" cy="-262" rx="3.2" ry="4.1" fill="#0F172A"/>
        <ellipse class="c-mouth" cx="0" cy="-244" rx="7" ry="3" fill="#8D5A44"/>
      </g>
    </g>
    ${label ? `<rect x="-82" y="16" width="164" height="28" rx="14" fill="#13243B"/><text x="0" y="35" text-anchor="middle" font-size="14" font-weight="800" fill="#FFFFFF">${esc(label)}</text>` : ''}
  </g>`;
}

function shoppingCart(id, x, y, scale = 1, filled = true) {
  return `<g id="${id}" transform="translate(${x},${y}) scale(${scale})">
    ${filled ? `
      <rect x="-56" y="-92" width="48" height="42" rx="5" fill="#D97706" stroke="#92400E" stroke-width="3"/>
      <rect x="-4" y="-102" width="52" height="52" rx="5" fill="#005DAA" stroke="#1E3A8A" stroke-width="3"/>
      <rect x="-32" y="-128" width="54" height="34" rx="5" fill="#E31837"/>
    ` : ''}
    <polygon points="-76,-54 66,-54 52,8 -62,8" fill="rgba(226,232,240,0.8)" stroke="#334155" stroke-width="6" stroke-linejoin="round"/>
    <line x1="-68" y1="-22" x2="58" y2="-22" stroke="#475569" stroke-width="3"/>
    <line x1="-22" y1="-54" x2="-18" y2="8" stroke="#475569" stroke-width="3"/>
    <line x1="22" y1="-54" x2="18" y2="8" stroke="#475569" stroke-width="3"/>
    <path d="M-76 -54 L-94 -76 L-112 -76" fill="none" stroke="#E31837" stroke-width="8" stroke-linecap="round"/>
    <circle cx="-44" cy="24" r="14" fill="#1E293B"/><circle cx="-44" cy="24" r="5" fill="#94A3B8"/>
    <circle cx="38" cy="24" r="14" fill="#1E293B"/><circle cx="38" cy="24" r="5" fill="#94A3B8"/>
  </g>`;
}

function stickyNote(id, x, y, title, l1, l2 = '', color = 'yellow', rot = -3) {
  const bg = color === 'mint' ? '#BBF7D0' : color === 'coral' ? '#FECACA' : color === 'sky' ? '#BAE6FD' : '#FEF08A';
  return `<g id="${id}" transform="translate(${x},${y}) rotate(${rot})">
    <rect x="-148" y="-92" width="296" height="184" rx="10" fill="${bg}" stroke="rgba(19,36,59,0.18)" stroke-width="3"/>
    <circle cx="0" cy="-70" r="10" fill="#E31837"/>
    <text x="0" y="-26" text-anchor="middle" font-size="21" font-weight="900" fill="#13243B">${esc(title)}</text>
    <text x="0" y="14" text-anchor="middle" font-size="18" font-weight="700" fill="#334155">${esc(l1)}</text>
    ${l2 ? `<text x="0" y="44" text-anchor="middle" font-size="17" font-weight="700" fill="#475569">${esc(l2)}</text>` : ''}
  </g>`;
}

function palletStack(id, x, y, scale = 1) {
  return `<g id="${id}" transform="translate(${x},${y}) scale(${scale})">
    <rect x="-80" y="28" width="160" height="18" rx="3" fill="#92400E"/>
    <rect x="-72" y="-36" width="68" height="62" rx="4" fill="#D97706" stroke="#78350F" stroke-width="3"/>
    <rect x="4" y="-36" width="68" height="62" rx="4" fill="#F59E0B" stroke="#78350F" stroke-width="3"/>
    <rect x="-56" y="-96" width="112" height="58" rx="4" fill="#005DAA" stroke="#1E3A8A" stroke-width="3"/>
    <text x="0" y="-60" text-anchor="middle" font-size="18" font-weight="900" fill="#FFFFFF">BULK PALLET</text>
  </g>`;
}

function warehouseExterior(id, x, y, scale = 1) {
  return `<g id="${id}" transform="translate(${x},${y}) scale(${scale})">
    <rect x="-460" y="-180" width="920" height="360" rx="14" fill="#E2E8F0" stroke="#94A3B8" stroke-width="5"/>
    <rect x="-470" y="-204" width="940" height="34" rx="8" fill="#005DAA"/>
    <rect x="-460" y="-170" width="920" height="14" fill="#E31837"/>
    <text x="0" y="-96" text-anchor="middle" font-family="'Arial Black',sans-serif" font-style="italic" font-size="64" fill="#E31837">COSTCO</text>
    <text x="0" y="-62" text-anchor="middle" font-size="22" font-weight="900" letter-spacing="10" fill="#005DAA">WHOLESALE</text>
    <!-- Entrance Portal -->
    <rect x="-150" y="-24" width="300" height="204" rx="8" fill="#1E293B"/>
    <rect id="door-l" x="-146" y="-20" width="144" height="198" fill="#38BDF8" opacity="0.82" stroke="#0284C7" stroke-width="3"/>
    <rect id="door-r" x="2" y="-20" width="144" height="198" fill="#38BDF8" opacity="0.82" stroke="#0284C7" stroke-width="3"/>
    <!-- Left/Right display racks -->
    <rect x="-400" y="20" width="190" height="160" rx="6" fill="#CBD5E1"/>
    <rect x="210" y="20" width="190" height="160" rx="6" fill="#CBD5E1"/>
  </g>`;
}

const FLYWHEEL_8 = [
  'Low Prices', 'Customer Value', 'More Visits', 'High Volume',
  'Efficiency', 'Member Value', '90%+ Renewals', 'Sustainable Model'
];

function buildFlywheelSvg(activeIdx, pctLabel) {
  const nodesHtml = FLYWHEEL_8.map((lbl, i) => {
    const rad = ((i * 360) / 8 - 90) * (Math.PI / 180);
    const nx = Math.round(960 + Math.cos(rad) * 320);
    const ny = Math.round(535 + Math.sin(rad) * 285);
    const active = i <= activeIdx;
    const focus = i === activeIdx;
    const bg = focus ? '#E31837' : active ? '#005DAA' : '#FFFFFF';
    const col = focus || active ? '#FFFFFF' : '#13243B';
    return `<g class="fw-node" transform="translate(${nx},${ny})">
      <rect x="-118" y="-34" width="236" height="68" rx="18" fill="${bg}" stroke="${focus ? '#F59E0B' : '#005DAA'}" stroke-width="${focus ? 6 : 4}"/>
      <text x="0" y="7" text-anchor="middle" font-size="18" font-weight="900" fill="${col}">${i + 1}. ${esc(lbl)}</text>
    </g>`;
  }).join('');

  return `<svg viewBox="0 0 1920 1080" style="position:absolute;inset:0;width:100%;height:100%;">
    <circle cx="960" cy="535" r="305" fill="none" stroke="#CBD5E1" stroke-width="18"/>
    <circle id="fw-ring" cx="960" cy="535" r="305" fill="none" stroke="#005DAA" stroke-width="12" stroke-dasharray="120 72"/>
    <circle cx="960" cy="535" r="126" fill="#13243B"/>
    <text x="960" y="520" text-anchor="middle" font-family="'Arial Black',sans-serif" font-style="italic" font-size="36" fill="#E31837">COSTCO</text>
    <text x="960" y="556" text-anchor="middle" font-size="22" font-weight="900" fill="#F59E0B">FLYWHEEL</text>
    <text x="960" y="586" text-anchor="middle" font-size="16" font-weight="800" fill="#CBD5E1">${esc(pctLabel)}</text>
    ${nodesHtml}
  </svg>`;
}

function buildWaterfallSvg(stepCount) {
  const items = [
    { lbl: 'Total Revenue', val: '$254.45B', h: 390, col: '#005DAA', sub: 'Net Sales + Fees' },
    { lbl: 'Merch. Costs', val: '-$222.36B', h: 340, col: '#E31837', sub: '87.4% of Rev' },
    { lbl: 'Gross Margin', val: '$32.10B', h: 120, col: '#0284C7', sub: '12.6% Combined' },
    { lbl: 'SG&A OpEx', val: '-$22.81B', h: 98, col: '#F59E0B', sub: 'Wages & Clubs' },
    { lbl: 'Operating Inc.', val: '$9.29B', h: 74, col: '#0D9488', sub: '3.65% Margin' },
    { lbl: 'Taxes & Other', val: '-$1.92B', h: 42, col: '#64748B', sub: 'Net Interest/Tax' },
    { lbl: 'Net Income', val: '$7.37B', h: 64, col: '#10B981', sub: '~2.9% Net Margin' },
  ];
  const bars = items.map((it, idx) => {
    const bx = 185 + idx * 224;
    const shown = idx < stepCount;
    const op = shown ? 1 : 0.16;
    return `<g class="wf-bar" opacity="${op}" transform="translate(${bx}, 725)">
      <rect class="wf-rect" x="0" y="${-it.h}" width="154" height="${it.h}" rx="12" fill="${it.col}"/>
      <text x="77" y="${-it.h - 18}" text-anchor="middle" font-size="25" font-weight="900" fill="#13243B">${it.val}</text>
      <text x="77" y="34" text-anchor="middle" font-size="19" font-weight="900" fill="#13243B">${it.lbl}</text>
      <text x="77" y="58" text-anchor="middle" font-size="15" font-weight="700" fill="#64748B">${it.sub}</text>
    </g>`;
  }).join('');

  return `<svg viewBox="0 0 1920 1080" style="position:absolute;inset:0;width:100%;height:100%;">
    <rect x="110" y="210" width="1700" height="635" rx="26" fill="#FFFFFF" stroke="#CBD5E1" stroke-width="4"/>
    <line x1="160" y1="725" x2="1760" y2="725" stroke="#94A3B8" stroke-width="4"/>
    ${bars}
    <text x="960" y="822" text-anchor="middle" font-size="18" font-weight="800" fill="#475569">VERIFIED SOURCE: COSTCO WHOLESALE FORM 10-K (FY 2024, ENDED SEPT 1, 2024)</text>
  </svg>`;
}

// ============================================================================
// SCENE RENDERER — ALL 63 UNIQUE SHOTS ACROSS 13 DISTINCT VISUAL WORLDS
// ============================================================================
function renderSceneVisual(sc) {
  const dur = sc.duration;
  const charAnim = `
    tl.to('.c-up', {y:-4, duration:1.3, yoyo:true, repeat:Math.max(2, Math.floor(${dur}/2.6)), ease:'sine.inOut'}, 0);
    tl.to('.c-ar', {rotation:-74, duration:0.85, yoyo:true, repeat:Math.max(2, Math.floor(${dur}/1.8)), ease:'sine.inOut'}, 0.2);
    tl.to('.c-eye', {scaleY:0.1, duration:0.08, yoyo:true, repeat:1, repeatDelay:2.2}, 0.9);
    tl.to('.c-mouth', {scaleY:2.1, duration:0.16, yoyo:true, repeat:Math.max(4, Math.floor(${dur}*3)), ease:'sine.inOut'}, 0.12);`;

  const kw0 = (sc.kw && sc.kw[0]) || sc.title;
  const kw1 = (sc.kw && sc.kw[1]) || '';

  switch (sc.type) {
    // ── SCENE 01: HOOK ──────────────────────────────────────────────────────
    case 'warehouse_hook':
      return {
        bg: '#F4F8FB',
        hideHud: true,
        html: `<svg viewBox="0 0 1920 1080" style="position:absolute;inset:0;width:100%;height:100%;">
          <rect x="0" y="750" width="1920" height="330" fill="#CBD5E1"/>
          <ellipse cx="320" cy="170" rx="140" ry="44" fill="#FFFFFF" opacity="0.9"/>
          <ellipse cx="1560" cy="145" rx="170" ry="50" fill="#FFFFFF" opacity="0.9"/>
          ${warehouseExterior('wh-main', 960, 560, 1.08)}
          ${flatChar('sh-1', 420, 825, '#2563EB', '#F59E0B', 0.96, true, false, 'SHOPPER')}
          ${shoppingCart('cart-1', 590, 775, 1.05, true)}
          ${shoppingCart('cart-2', 1420, 775, 0.96, true)}
          <g id="hook-banner" transform="translate(960,155)">
            <rect x="-390" y="-56" width="780" height="112" rx="22" fill="#13243B"/>
            <text x="0" y="18" text-anchor="middle" font-family="Impact,sans-serif" font-size="72" letter-spacing="4" fill="#F59E0B">PAY TO SHOP?</text>
          </g>
        </svg>`,
        js: `
          tl.from('#wh-main', {scale:0.88, opacity:0, duration:0.7, ease:'power3.out'}, 0)
            .from('#hook-banner', {y:-90, scale:1.3, opacity:0, duration:0.45, ease:'back.out(1.7)'}, 0.12)
            .to('#sh-1', {x:'+=170', duration:${dur}, ease:'power1.inOut'}, 0.2)
            .to('#cart-1', {x:'+=170', duration:${dur}, ease:'power1.inOut'}, 0.2)
            .to('#cart-2', {x:'-=110', duration:${dur}, ease:'power1.inOut'}, 0.2)
            ${charAnim}`
      };

    case 'card_scan_reveal':
      return {
        bg: '#EFF6FF',
        hideHud: true,
        html: `<svg viewBox="0 0 1920 1080" style="position:absolute;inset:0;width:100%;height:100%;">
          ${warehouseExterior('wh-open', 960, 520, 1.12)}
          <rect id="scan-beam" x="780" y="340" width="360" height="12" rx="6" fill="#10B981" opacity="0"/>
          ${memberCard('mc-hero', 520, 560, 'gold', 1.25)}
          ${costcoLogo('cl-rev', 1390, 540, 0.92)}
          <g id="kw-pill" transform="translate(960,135)">
            <rect x="-500" y="-44" width="1000" height="88" rx="20" fill="#005DAA"/>
            <text x="0" y="14" text-anchor="middle" font-family="Impact,sans-serif" font-size="46" letter-spacing="3" fill="#FFFFFF">ANNUAL MEMBERSHIP · SCAN TO ENTER</text>
          </g>
        </svg>`,
        js: `
          tl.from('#mc-hero', {x:-360, rotation:-18, opacity:0, duration:0.65, ease:'back.out(1.5)'}, 0.1)
            .to('#scan-beam', {opacity:1, y:'+=180', duration:0.45, yoyo:true, repeat:2}, 0.7)
            .to('#door-l', {x:-130, duration:0.9, ease:'power2.out'}, 1.0)
            .to('#door-r', {x:130, duration:0.9, ease:'power2.out'}, 1.0)
            .from('#cl-rev', {scale:0.4, opacity:0, duration:0.6, ease:'back.out(1.7)'}, 1.15)
            .from('#kw-pill', {y:-60, opacity:0, duration:0.45}, 0.1)`
      };

    case 'costco_secret_slam':
      return {
        bg: '#FBF8F1',
        hideHud: true,
        html: `<svg viewBox="0 0 1920 1080" style="position:absolute;inset:0;width:100%;height:100%;">
          <circle cx="960" cy="510" r="420" fill="#E0F2FE"/>
          <circle id="sec-ring" cx="960" cy="510" r="360" fill="none" stroke="#005DAA" stroke-width="10" stroke-dasharray="105 60"/>
          ${costcoLogo('cl-top', 960, 290, 1.12)}
          <g id="sec-slam" transform="translate(960,575)">
            <rect x="-460" y="-72" width="920" height="144" rx="24" fill="#13243B"/>
            <text x="0" y="22" text-anchor="middle" font-family="Impact,sans-serif" font-size="78" letter-spacing="4" fill="#F59E0B">THE BUSINESS SECRET</text>
          </g>
          <g id="sec-sub" transform="translate(960,745)">
            <rect x="-480" y="-36" width="960" height="72" rx="36" fill="#FFFFFF" stroke="#E31837" stroke-width="4"/>
            <text x="0" y="10" text-anchor="middle" font-size="27" font-weight="900" fill="#13243B">IT'S NOT JUST WHAT IT SELLS — IT'S THE SYSTEM</text>
          </g>
        </svg>`,
        js: `
          tl.to('#sec-ring', {rotation:360, svgOrigin:'960 510', duration:${dur}, ease:'none'}, 0)
            .from('#cl-top', {y:-80, opacity:0, duration:0.5, ease:'back.out(1.5)'}, 0.1)
            .from('#sec-slam', {scale:1.9, opacity:0, duration:0.45, ease:'power4.out'}, 0.35)
            .from('#sec-sub', {y:45, opacity:0, duration:0.5}, 0.75)`
      };

    // ── SCENE 02: ORIGIN ────────────────────────────────────────────────────
    case 'origin_price_club':
      return {
        bg: '#FBF8F1',
        html: `<svg viewBox="0 0 1920 1080" style="position:absolute;inset:0;width:100%;height:100%;">
          <g id="news-paper" transform="translate(960,545)">
            <rect x="-560" y="-265" width="1120" height="530" rx="18" fill="#FFFDF7" stroke="#13243B" stroke-width="6"/>
            <rect x="-520" y="-228" width="1040" height="76" rx="8" fill="#13243B"/>
            <text x="0" y="-176" text-anchor="middle" font-family="Georgia,serif" font-weight="900" font-size="42" letter-spacing="4" fill="#F59E0B">SAN DIEGO CHRONICLE · JULY 1976</text>
            <text x="0" y="-82" text-anchor="middle" font-family="Impact,sans-serif" font-size="60" fill="#E31837">SOL PRICE OPENS "PRICE CLUB"</text>
            <text x="0" y="-22" text-anchor="middle" font-size="28" font-weight="800" fill="#334155">Bulk Warehouse Retail — Strictly For Paying Members</text>
            <rect x="-480" y="34" width="450" height="186" rx="12" fill="#EFF6FF" stroke="#005DAA" stroke-width="3"/>
            <text x="-255" y="102" text-anchor="middle" font-size="26" font-weight="900" fill="#005DAA">OLD RETAIL RULE</text>
            <text x="-255" y="148" text-anchor="middle" font-size="22" font-weight="700" fill="#475569">Free Entry · High Markups</text>
            <text x="-255" y="184" text-anchor="middle" font-size="22" font-weight="700" fill="#475569">Fancy Displays &amp; Ads</text>
            <rect x="30" y="34" width="450" height="186" rx="12" fill="#FEF2F2" stroke="#E31837" stroke-width="3"/>
            <text x="255" y="102" text-anchor="middle" font-size="26" font-weight="900" fill="#E31837">WAREHOUSE CLUB RULE</text>
            <text x="255" y="148" text-anchor="middle" font-size="22" font-weight="700" fill="#13243B">Annual Membership Fee</text>
            <text x="255" y="184" text-anchor="middle" font-size="22" font-weight="700" fill="#13243B">Bulk Pallets · Rock-Bottom Prices</text>
          </g>
        </svg>`,
        js: `
          tl.from('#news-paper', {scale:0.65, rotation:-6, opacity:0, duration:0.75, ease:'back.out(1.4)'}, 0.1)
            .to('#news-paper', {scale:1.03, duration:${dur}-1, ease:'none'}, 0.9)`
      };

    case 'founders_seattle':
      return {
        bg: '#F4F8FB',
        html: `<svg viewBox="0 0 1920 1080" style="position:absolute;inset:0;width:100%;height:100%;">
          <rect x="140" y="245" width="1640" height="600" rx="28" fill="#FFFFFF" stroke="#CBD5E1" stroke-width="4"/>
          ${flatChar('f-jim', 520, 770, '#1E3A5F', '#E31837', 1.15, true, false, 'JIM SINEGAL')}
          ${flatChar('f-jeff', 1400, 770, '#0F172A', '#005DAA', 1.15, true, true, 'JEFFREY BROTMAN')}
          <g id="bp-card" transform="translate(960,520)">
            <rect x="-260" y="-190" width="520" height="380" rx="20" fill="#EFF6FF" stroke="#005DAA" stroke-width="5"/>
            <text x="0" y="-128" text-anchor="middle" font-size="24" font-weight="900" fill="#005DAA">SEATTLE · SEPTEMBER 1983</text>
            ${costcoLogo('cl-sm', 0, -24, 0.72)}
            <text x="0" y="88" text-anchor="middle" font-size="26" font-weight="900" fill="#13243B">FIRST COSTCO WAREHOUSE</text>
            <text x="0" y="128" text-anchor="middle" font-size="20" font-weight="700" fill="#475569">Fastest Retailer to Reach $3B in Sales</text>
          </g>
        </svg>`,
        js: `
          tl.from('#f-jim', {x:-120, opacity:0, duration:0.6}, 0.1)
            .from('#f-jeff', {x:120, opacity:0, duration:0.6}, 0.15)
            .from('#bp-card', {scale:0.7, opacity:0, duration:0.65, ease:'back.out(1.6)'}, 0.35)
            ${charAnim}`
      };

    case 'warehouse_construction':
      return {
        bg: '#EFF6FF',
        html: `<svg viewBox="0 0 1920 1080" style="position:absolute;inset:0;width:100%;height:100%;">
          <rect x="0" y="760" width="1920" height="320" fill="#CBD5E1"/>
          <g id="rack-l" transform="translate(460,550)">
            <rect x="-180" y="-210" width="14" height="420" fill="#E31837"/>
            <rect x="166" y="-210" width="14" height="420" fill="#E31837"/>
            <rect x="-180" y="-90" width="360" height="14" fill="#F59E0B"/>
            <rect x="-180" y="60" width="360" height="14" fill="#F59E0B"/>
            ${palletStack('p1', 0, -135, 0.82)}
            ${palletStack('p2', 0, 15, 0.82)}
            ${palletStack('p3', 0, 165, 0.82)}
          </g>
          <g id="rack-r" transform="translate(1460,550)">
            <rect x="-180" y="-210" width="14" height="420" fill="#005DAA"/>
            <rect x="166" y="-210" width="14" height="420" fill="#005DAA"/>
            <rect x="-180" y="-90" width="360" height="14" fill="#F59E0B"/>
            <rect x="-180" y="60" width="360" height="14" fill="#F59E0B"/>
            ${palletStack('p4', 0, -135, 0.82)}
            ${palletStack('p5', 0, 15, 0.82)}
            ${palletStack('p6', 0, 165, 0.82)}
          </g>
          <g id="center-spec" transform="translate(960,530)">
            <rect x="-250" y="-200" width="500" height="400" rx="24" fill="#FFFFFF" stroke="#13243B" stroke-width="5"/>
            <text x="0" y="-128" text-anchor="middle" font-size="28" font-weight="900" fill="#E31837">ZERO RETAIL FRILLS</text>
            <text x="0" y="-54" text-anchor="middle" font-size="24" font-weight="800" fill="#13243B">✓ Bare Concrete Floors</text>
            <text x="0" y="10" text-anchor="middle" font-size="24" font-weight="800" fill="#13243B">✓ Industrial Steel Racks</text>
            <text x="0" y="74" text-anchor="middle" font-size="24" font-weight="800" fill="#13243B">✓ No Traditional Ad Spend</text>
            <text x="0" y="138" text-anchor="middle" font-size="24" font-weight="900" fill="#10B981">→ Savings Pass To Members</text>
          </g>
        </svg>`,
        js: `
          tl.from('#rack-l', {y:160, opacity:0, duration:0.65, ease:'power3.out'}, 0.1)
            .from('#rack-r', {y:160, opacity:0, duration:0.65, ease:'power3.out'}, 0.25)
            .from('#center-spec', {scale:0.75, opacity:0, duration:0.6, ease:'back.out(1.6)'}, 0.4)`
      };

    case 'hotdog_legend':
      return {
        bg: '#FEFCE8',
        html: `<svg viewBox="0 0 1920 1080" style="position:absolute;inset:0;width:100%;height:100%;">
          <circle cx="960" cy="540" r="360" fill="#FEF08A" opacity="0.6"/>
          <g id="hd-card" transform="translate(960,535)">
            <rect x="-540" y="-235" width="1080" height="470" rx="30" fill="#FFFFFF" stroke="#E31837" stroke-width="8"/>
            <!-- Hot Dog Vector -->
            <g transform="translate(-280,-10)">
              <rect x="-150" y="-44" width="300" height="88" rx="44" fill="#F59E0B" stroke="#B45309" stroke-width="5"/>
              <rect x="-170" y="-22" width="340" height="44" rx="22" fill="#B91C1C"/>
              <path d="M-135 0 Q-105 -16,-75 0 T-15 0 T45 0 T105 0 T135 0" fill="none" stroke="#FDE047" stroke-width="10" stroke-linecap="round"/>
              <text x="0" y="110" text-anchor="middle" font-size="24" font-weight="900" fill="#13243B">1/4 LB HOT DOG + SODA</text>
            </g>
            <g transform="translate(220,-10)">
              <text x="0" y="-58" text-anchor="middle" font-size="26" font-weight="900" fill="#005DAA">FROZEN SINCE 1985</text>
              <text x="0" y="48" text-anchor="middle" font-family="Impact,sans-serif" font-size="138" fill="#E31837">$1.50</text>
              <rect x="-210" y="84" width="420" height="48" rx="24" fill="#13243B"/>
              <text x="0" y="116" text-anchor="middle" font-size="21" font-weight="900" fill="#F59E0B">DAILY SYMBOL OF MEMBER TRUST</text>
            </g>
          </g>
        </svg>`,
        js: `
          tl.from('#hd-card', {scale:0.72, opacity:0, duration:0.65, ease:'back.out(1.6)'}, 0.1)
            .to('#hd-card', {scale:1.03, duration:${dur}-1, ease:'none'}, 0.9)`
      };

    case 'timeline_origin': {
      const pts = sc.pts || [['1976', 'Price Club'], ['1983', '1st Costco'], ['1993', 'Merger'], ['1995', 'Kirkland'], ['2024', '890 Clubs']];
      const items = pts.map((p, i) => {
        const px = 270 + i * 345;
        return `<g class="tl-pt" transform="translate(${px},560)">
          <circle cx="0" cy="0" r="26" fill="${i === 2 ? '#E31837' : '#005DAA'}" stroke="#FFFFFF" stroke-width="6"/>
          <rect x="-125" y="-145" width="250" height="92" rx="18" fill="#FFFFFF" stroke="#005DAA" stroke-width="4"/>
          <text x="0" y="-98" text-anchor="middle" font-family="Impact,sans-serif" font-size="40" fill="#E31837">${esc(p[0])}</text>
          <text x="0" y="-66" text-anchor="middle" font-size="21" font-weight="900" fill="#13243B">${esc(p[1])}</text>
        </g>`;
      }).join('');
      return {
        bg: '#FBF8F1',
        html: `<svg viewBox="0 0 1920 1080" style="position:absolute;inset:0;width:100%;height:100%;">
          <line id="tl-line" x1="220" y1="560" x2="1700" y2="560" stroke="#13243B" stroke-width="10" stroke-linecap="round"/>
          ${items}
          ${stickyNote('sn-orig', 960, 765, '1993 MERGER MILESTONE', 'Costco + Price Club unite', '1995: Kirkland Signature debuts', 'yellow', 0)}
        </svg>`,
        js: `
          tl.from('#tl-line', {scaleX:0, transformOrigin:'left center', duration:0.9, ease:'power2.out'}, 0.1)
            .from('.tl-pt', {y:60, opacity:0, stagger:0.18, duration:0.5, ease:'back.out(1.6)'}, 0.25)
            .from('#sn-orig', {scale:0.6, opacity:0, duration:0.5, ease:'back.out(1.6)'}, 1.3)`
      };
    }

    case 'global_map_890':
      return {
        bg: '#EFF6FF',
        html: `<svg viewBox="0 0 1920 1080" style="position:absolute;inset:0;width:100%;height:100%;">
          <rect x="130" y="230" width="1660" height="620" rx="28" fill="#FFFFFF" stroke="#CBD5E1" stroke-width="4"/>
          <!-- Stylized Global Continents -->
          <path d="M290 420 Q410 320, 580 370 Q620 460, 520 560 Q400 570, 320 500 Z" fill="#DBEAFE" stroke="#005DAA" stroke-width="3"/>
          <path d="M840 340 Q1000 310, 1120 380 Q1070 460, 880 460 Z" fill="#DBEAFE" stroke="#005DAA" stroke-width="3"/>
          <path d="M1150 360 Q1410 330, 1580 430 Q1530 560, 1280 540 Q1160 470, 1150 360 Z" fill="#DBEAFE" stroke="#005DAA" stroke-width="3"/>
          <path d="M1390 610 Q1540 590, 1590 675 Q1480 735, 1380 680 Z" fill="#DBEAFE" stroke="#005DAA" stroke-width="3"/>
          <!-- Pulsing Warehouse Pins -->
          <g class="mp-pin" transform="translate(460,445)"><circle r="20" fill="#E31837"/><text y="6" text-anchor="middle" font-size="14" font-weight="900" fill="#FFF">US</text></g>
          <g class="mp-pin" transform="translate(495,380)"><circle r="18" fill="#005DAA"/><text y="5" text-anchor="middle" font-size="13" font-weight="900" fill="#FFF">CA</text></g>
          <g class="mp-pin" transform="translate(950,395)"><circle r="16" fill="#005DAA"/><text y="5" text-anchor="middle" font-size="12" font-weight="900" fill="#FFF">EU</text></g>
          <g class="mp-pin" transform="translate(1480,445)"><circle r="18" fill="#E31837"/><text y="5" text-anchor="middle" font-size="13" font-weight="900" fill="#FFF">JP</text></g>
          <g class="mp-pin" transform="translate(1490,665)"><circle r="16" fill="#005DAA"/><text y="5" text-anchor="middle" font-size="12" font-weight="900" fill="#FFF">AU</text></g>
          <!-- Verified FY2024 Breakdown -->
          <g id="map-stat" transform="translate(960,720)">
            <rect x="-660" y="-75" width="1320" height="150" rx="22" fill="#13243B"/>
            <text x="-430" y="-12" text-anchor="middle" font-family="Impact,sans-serif" font-size="60" fill="#F59E0B">890 CLUBS</text>
            <text x="-430" y="34" text-anchor="middle" font-size="20" font-weight="800" fill="#CBD5E1">FY 2024 FORM 10-K</text>
            <text x="200" y="-12" text-anchor="middle" font-size="30" font-weight="900" fill="#FFFFFF">614 U.S. &amp; PR · 108 Canada · 168 International</text>
            <text x="200" y="34" text-anchor="middle" font-size="22" font-weight="700" fill="#38BDF8">14 Global Markets · North America, Europe &amp; Asia-Pacific</text>
          </g>
        </svg>`,
        js: `
          tl.from('.mp-pin', {scale:0, stagger:0.15, duration:0.45, ease:'back.out(2)'}, 0.2)
            .from('#map-stat', {y:70, opacity:0, duration:0.6, ease:'power3.out'}, 0.5)`
      };

    // ── SCENE 03: MEMBERSHIP FEES ───────────────────────────────────────────
    case 'member_signup':
      return {
        bg: '#F4F8FB',
        html: `<svg viewBox="0 0 1920 1080" style="position:absolute;inset:0;width:100%;height:100%;">
          <rect x="140" y="240" width="1640" height="600" rx="28" fill="#FFFFFF" stroke="#CBD5E1" stroke-width="4"/>
          ${flatChar('m-shop', 470, 775, '#2563EB', '#F59E0B', 1.12, true, false, 'NEW MEMBER')}
          ${flatChar('m-desk', 1450, 775, '#E31837', '#FFFFFF', 1.12, true, true, 'MEMBERSHIP DESK')}
          ${memberCard('mc-pass', 960, 505, 'gold', 1.2)}
          <g id="q-tag" transform="translate(960,720)">
            <rect x="-340" y="-42" width="680" height="84" rx="42" fill="#FEF2F2" stroke="#E31837" stroke-width="4"/>
            <text x="0" y="10" text-anchor="middle" font-size="27" font-weight="900" fill="#E31837">WHY CHARGE JUST TO WALK INSIDE?</text>
          </g>
        </svg>`,
        js: `
          tl.from('#mc-pass', {x:-240, rotation:-10, opacity:0, duration:0.7, ease:'back.out(1.6)'}, 0.2)
            .from('#q-tag', {scale:0.7, opacity:0, duration:0.5}, 0.7)
            ${charAnim}`
      };

    case 'two_streams_flow':
      return {
        bg: '#FBF8F1',
        html: `<svg viewBox="0 0 1920 1080" style="position:absolute;inset:0;width:100%;height:100%;">
          <!-- CUSTOMER TOP -->
          <g id="ts-top" transform="translate(960,295)">
            <rect x="-240" y="-46" width="480" height="92" rx="22" fill="#13243B"/>
            <text x="0" y="12" text-anchor="middle" font-size="32" font-weight="900" fill="#FFFFFF">COSTCO CUSTOMER</text>
          </g>
          <!-- ARROWS -->
          <path id="arr-l" d="M840 341 C650 385, 560 420, 560 475" fill="none" stroke="#005DAA" stroke-width="10" stroke-dasharray="18 10"/>
          <path id="arr-r" d="M1080 341 C1270 385, 1360 420, 1360 475" fill="none" stroke="#E31837" stroke-width="10" stroke-dasharray="18 10"/>
          <!-- STREAM 1 & 2 -->
          <g id="st-1" transform="translate(560,565)">
            <rect x="-280" y="-85" width="560" height="170" rx="24" fill="#FFFFFF" stroke="#005DAA" stroke-width="6"/>
            <text x="0" y="-24" text-anchor="middle" font-size="22" font-weight="900" fill="#005DAA">STREAM 01 · RECURRING</text>
            <text x="0" y="22" text-anchor="middle" font-family="Impact,sans-serif" font-size="40" fill="#13243B">MEMBERSHIP FEES</text>
            <text x="0" y="60" text-anchor="middle" font-size="20" font-weight="700" fill="#475569">Annual Upfront Commitment</text>
          </g>
          <g id="st-2" transform="translate(1360,565)">
            <rect x="-280" y="-85" width="560" height="170" rx="24" fill="#FFFFFF" stroke="#E31837" stroke-width="6"/>
            <text x="0" y="-24" text-anchor="middle" font-size="22" font-weight="900" fill="#E31837">STREAM 02 · HIGH VOLUME</text>
            <text x="0" y="22" text-anchor="middle" font-family="Impact,sans-serif" font-size="40" fill="#13243B">MERCHANDISE SALES</text>
            <text x="0" y="60" text-anchor="middle" font-size="20" font-weight="700" fill="#475569">Bulk Everyday Essentials</text>
          </g>
          <!-- CONVERGE TO COSTCO -->
          <path d="M560 652 C560 725, 760 740, 860 755" fill="none" stroke="#005DAA" stroke-width="10"/>
          <path d="M1360 652 C1360 725, 1160 740, 1060 755" fill="none" stroke="#E31837" stroke-width="10"/>
          <g id="ts-bot" transform="translate(960,785)">
            <rect x="-320" y="-48" width="640" height="96" rx="22" fill="#10B981"/>
            <text x="0" y="13" text-anchor="middle" font-family="Impact,sans-serif" font-size="40" letter-spacing="2" fill="#FFFFFF">COSTCO BUSINESS ENGINE</text>
          </g>
          <circle id="tok-1" cx="560" cy="430" r="18" fill="#F59E0B"/>
          <circle id="tok-2" cx="1360" cy="430" r="18" fill="#10B981"/>
        </svg>`,
        js: `
          tl.from('#ts-top', {y:-50, opacity:0, duration:0.45}, 0.1)
            .from('#st-1', {x:-120, opacity:0, duration:0.55, ease:'back.out(1.4)'}, 0.35)
            .from('#st-2', {x:120, opacity:0, duration:0.55, ease:'back.out(1.4)'}, 0.5)
            .from('#ts-bot', {y:50, opacity:0, duration:0.55}, 0.75)
            .to('#tok-1, #tok-2', {y:280, duration:1.5, repeat:Math.max(1, Math.floor(${dur}/1.8)), ease:'power1.inOut'}, 0.8)`
      };

    case 'fee_tiers_2024':
      return {
        bg: '#EFF6FF',
        html: `<svg viewBox="0 0 1920 1080" style="position:absolute;inset:0;width:100%;height:100%;">
          <g id="card-g" transform="translate(590,515)">
            ${memberCard('mg1', 0, -40, 'gold', 1.25)}
            <rect x="-220" y="128" width="440" height="118" rx="20" fill="#FFFFFF" stroke="#005DAA" stroke-width="4"/>
            <text x="0" y="176" text-anchor="middle" font-size="24" font-weight="900" fill="#005DAA">GOLD STAR (SEPT 2024)</text>
            <text x="0" y="220" text-anchor="middle" font-family="Impact,sans-serif" font-size="48" fill="#13243B">$65 / YEAR</text>
          </g>
          <g id="card-e" transform="translate(1330,515)">
            ${memberCard('me1', 0, -40, 'executive', 1.25)}
            <rect x="-220" y="128" width="440" height="118" rx="20" fill="#13243B" stroke="#F59E0B" stroke-width="4"/>
            <text x="0" y="176" text-anchor="middle" font-size="24" font-weight="900" fill="#F59E0B">EXECUTIVE (+2% REWARD)</text>
            <text x="0" y="220" text-anchor="middle" font-family="Impact,sans-serif" font-size="48" fill="#FFFFFF">$130 / YEAR</text>
          </g>
        </svg>`,
        js: `
          tl.from('#card-g', {x:-180, opacity:0, duration:0.6, ease:'back.out(1.5)'}, 0.15)
            .from('#card-e', {x:180, opacity:0, duration:0.6, ease:'back.out(1.5)'}, 0.35)`
      };

    case 'revenue_vs_profit_box':
    case 'incentive_alignment':
    case 'not_loss_leader_note':
    case 'moat_culture_discipline':
    case 'employee_wages_retention':
      return {
        bg: '#FBF8F1',
        html: `<svg viewBox="0 0 1920 1080" style="position:absolute;inset:0;width:100%;height:100%;">
          <rect x="130" y="235" width="1660" height="600" rx="28" fill="#FFFFFF" stroke="#CBD5E1" stroke-width="4"/>
          ${flatChar('an-c', 410, 775, '#13243B', '#E31837', 1.12, true, false, 'ANALYST')}
          ${stickyNote('sn-a', 960, 415, kw0, sc.title, 'Verified Operational Principle', 'yellow', -2)}
          ${stickyNote('sn-b', 1430, 465, kw1 || 'KEY INSIGHT', sc.badge || 'STRATEGIC EDGE', 'Built Into Every Club', 'mint', 2)}
          <g id="box-sum" transform="translate(1180,700)">
            <rect x="-470" y="-76" width="940" height="152" rx="22" fill="#EFF6FF" stroke="#005DAA" stroke-width="4"/>
            <text x="0" y="-16" text-anchor="middle" font-size="27" font-weight="900" fill="#005DAA">${esc(sc.title)}</text>
            <text x="0" y="34" text-anchor="middle" font-size="22" font-weight="700" fill="#334155">Disciplined structure compounds long-term member trust.</text>
          </g>
        </svg>`,
        js: `
          tl.from('#sn-a', {scale:0.5, rotation:-12, opacity:0, duration:0.55, ease:'back.out(1.7)'}, 0.2)
            .from('#sn-b', {scale:0.5, rotation:12, opacity:0, duration:0.55, ease:'back.out(1.7)'}, 0.5)
            .from('#box-sum', {y:50, opacity:0, duration:0.55}, 0.8)
            ${charAnim}`
      };

    // ── SCENE 04: LOW MARKUP ────────────────────────────────────────────────
    case 'split_retail_compare':
    case 'price_tag_battle':
      return {
        bg: '#F4F8FB',
        html: `<svg viewBox="0 0 1920 1080" style="position:absolute;inset:0;width:100%;height:100%;">
          <g transform="translate(960,248)">
            <rect x="-340" y="-28" width="680" height="56" rx="28" fill="#FEF08A" stroke="#CA8A04" stroke-width="3"/>
            <text x="0" y="9" text-anchor="middle" font-size="22" font-weight="900" fill="#854D0E">ILLUSTRATIVE EXAMPLE · SUPPLIER COST: $80</text>
          </g>
          <!-- LEFT: TRADITIONAL RETAIL -->
          <g id="sp-left" transform="translate(530,565)">
            <rect x="-360" y="-235" width="720" height="470" rx="26" fill="#FFFFFF" stroke="#EF4444" stroke-width="6"/>
            <rect x="-360" y="-235" width="720" height="72" rx="22" fill="#EF4444"/>
            <text x="0" y="-187" text-anchor="middle" font-size="30" font-weight="900" fill="#FFFFFF">TRADITIONAL RETAILER</text>
            <text x="0" y="-95" text-anchor="middle" font-size="24" font-weight="800" fill="#475569">Supplier Cost: $80 · +50% Markup</text>
            <text x="0" y="42" text-anchor="middle" font-family="Impact,sans-serif" font-size="132" fill="#DC2626">$120</text>
            <text x="0" y="128" text-anchor="middle" font-size="24" font-weight="800" fill="#991B1B">+$40 Shelf Markup To Cover Ads &amp; Rent</text>
          </g>
          <!-- RIGHT: WAREHOUSE CLUB -->
          <g id="sp-right" transform="translate(1390,565)">
            <rect x="-360" y="-235" width="720" height="470" rx="26" fill="#FFFFFF" stroke="#005DAA" stroke-width="6"/>
            <rect x="-360" y="-235" width="720" height="72" rx="22" fill="#005DAA"/>
            <text x="0" y="-187" text-anchor="middle" font-size="30" font-weight="900" fill="#FFFFFF">WAREHOUSE CLUB MODEL</text>
            <text x="0" y="-95" text-anchor="middle" font-size="24" font-weight="800" fill="#475569">Supplier Cost: $80 · +12.5% Markup</text>
            <text x="0" y="42" text-anchor="middle" font-family="Impact,sans-serif" font-size="132" fill="#10B981">$90</text>
            <text x="0" y="128" text-anchor="middle" font-size="24" font-weight="900" fill="#047857">+$10 Thin Margin · Instant Member Savings</text>
          </g>
          <g id="vs-b" transform="translate(960,565)">
            <circle r="54" fill="#13243B"/><text y="16" text-anchor="middle" font-family="Impact,sans-serif" font-size="44" fill="#F59E0B">VS</text>
          </g>
        </svg>`,
        js: `
          tl.from('#sp-left', {x:-160, opacity:0, duration:0.6, ease:'power3.out'}, 0.15)
            .from('#sp-right', {x:160, opacity:0, duration:0.6, ease:'power3.out'}, 0.35)
            .from('#vs-b', {scale:0, rotation:-180, duration:0.45, ease:'back.out(2)'}, 0.55)`
      };

    case 'gross_margin_10k':
    case 'warehouse_scale_per_club':
    case 'revenue_not_profit_slam':
      return {
        bg: '#F0FDF4',
        html: `<svg viewBox="0 0 1920 1080" style="position:absolute;inset:0;width:100%;height:100%;">
          <circle cx="960" cy="540" r="390" fill="#DCFCE7" opacity="0.7"/>
          <g id="hero-m" transform="translate(960,535)">
            <rect x="-620" y="-235" width="1240" height="470" rx="30" fill="#FFFFFF" stroke="#005DAA" stroke-width="6"/>
            <rect x="-250" y="-195" width="500" height="50" rx="25" fill="#13243B"/>
            <text x="0" y="-161" text-anchor="middle" font-size="21" font-weight="900" fill="#F59E0B">${esc(kw0)}</text>
            <text x="0" y="28" text-anchor="middle" font-family="Impact,sans-serif" font-size="144" fill="#E31837">${esc(sc.big || sc.title)}</text>
            <text x="0" y="128" text-anchor="middle" font-size="27" font-weight="800" fill="#334155">${esc(sc.sub || sc.title)}</text>
          </g>
        </svg>`,
        js: `
          tl.from('#hero-m', {scale:0.75, opacity:0, duration:0.65, ease:'back.out(1.6)'}, 0.15)
            .to('#hero-m', {scale:1.03, duration:${dur}-1, ease:'none'}, 0.9)`
      };

    case 'trust_meter_pricing':
      return {
        bg: '#EFF6FF',
        html: `<svg viewBox="0 0 1920 1080" style="position:absolute;inset:0;width:100%;height:100%;">
          <rect x="150" y="245" width="1620" height="585" rx="28" fill="#FFFFFF" stroke="#CBD5E1" stroke-width="4"/>
          <text x="960" y="328" text-anchor="middle" font-size="34" font-weight="900" fill="#13243B">SELF-IMPOSED MARKUP DISCIPLINE → MEMBER TRUST</text>
          <rect x="260" y="420" width="1400" height="72" rx="36" fill="#E2E8F0"/>
          <rect id="tm-fill" x="260" y="420" width="1310" height="72" rx="36" fill="#10B981"/>
          <text x="960" y="468" text-anchor="middle" font-size="28" font-weight="900" fill="#FFFFFF">MEMBER PRICE TRUST: 92.9% US &amp; CANADA RENEWAL</text>
          ${stickyNote('tm-n1', 540, 675, 'DISCIPLINED CAP', 'Refuse excess markups', 'Even when suppliers cut cost', 'yellow', -2)}
          ${stickyNote('tm-n2', 1380, 675, 'INSTANT SAVINGS', 'Pass drops to shelves', 'Shoppers stop price-checking', 'mint', 2)}
        </svg>`,
        js: `
          tl.from('#tm-fill', {scaleX:0, transformOrigin:'left center', duration:1.1, ease:'power3.out'}, 0.25)
            .from('#tm-n1, #tm-n2', {y:50, opacity:0, stagger:0.25, duration:0.55}, 0.55)`
      };

    // ── SCENE 05: SUPPLY CHAIN & HIGH VOLUME ────────────────────────────────
    case 'supply_chain_6step': {
      const steps = ['1. SUPPLIER', '2. BULK BUY', '3. TRUCK', '4. PALLET', '5. CART', '6. CHECKOUT'];
      const boxes = steps.map((st, i) => {
        const bx = 260 + i * 280;
        return `<g class="sc-nd" transform="translate(${bx},490)">
          <rect x="-112" y="-76" width="224" height="152" rx="20" fill="${i % 2 === 0 ? '#005DAA' : '#13243B'}"/>
          <text x="0" y="8" text-anchor="middle" font-size="24" font-weight="900" fill="#FFFFFF">${st}</text>
          ${i < 5 ? `<polygon points="120,-14 152,0 120,14" fill="#E31837"/>` : ''}
        </g>`;
      }).join('');
      return {
        bg: '#EFF6FF',
        html: `<svg viewBox="0 0 1920 1080" style="position:absolute;inset:0;width:100%;height:100%;">
          <rect x="90" y="250" width="1740" height="575" rx="28" fill="#FFFFFF" stroke="#CBD5E1" stroke-width="4"/>
          ${boxes}
          <g id="trk-mv" transform="translate(300,725)">
            <rect x="-90" y="-44" width="140" height="68" rx="8" fill="#005DAA"/>
            <rect x="52" y="-22" width="52" height="46" rx="8" fill="#E31837"/>
            <circle cx="-50" cy="30" r="16" fill="#13243B"/><circle cx="72" cy="30" r="16" fill="#13243B"/>
            <text x="-20" y="-2" text-anchor="middle" font-size="16" font-weight="900" fill="#FFFFFF">BULK FREIGHT</text>
          </g>
        </svg>`,
        js: `
          tl.from('.sc-nd', {y:50, opacity:0, stagger:0.14, duration:0.45, ease:'back.out(1.6)'}, 0.15)
            .to('#trk-mv', {x:1540, duration:${dur}-0.5, ease:'power1.inOut'}, 0.3)`
      };
    }

    case 'sku_focus_compare':
    case 'volume_math_hypo': {
      const isVol = sc.type === 'volume_math_hypo';
      return {
        bg: '#FBF8F1',
        html: `<svg viewBox="0 0 1920 1080" style="position:absolute;inset:0;width:100%;height:100%;">
          ${isVol ? `<g transform="translate(960,248)"><rect x="-320" y="-26" width="640" height="52" rx="26" fill="#FEF08A" stroke="#CA8A04" stroke-width="3"/><text x="0" y="8" text-anchor="middle" font-size="21" font-weight="900" fill="#854D0E">HYPOTHETICAL VOLUME ILLUSTRATION</text></g>` : ''}
          <g id="cb-l" transform="translate(530,565)">
            <rect x="-360" y="-225" width="720" height="450" rx="26" fill="#FFFFFF" stroke="#94A3B8" stroke-width="5"/>
            <text x="0" y="-145" text-anchor="middle" font-size="28" font-weight="900" fill="#475569">${isVol ? 'HIGH MARGIN · LOW VOLUME' : 'TYPICAL SUPERMARKET'}</text>
            <text x="0" y="-20" text-anchor="middle" font-family="Impact,sans-serif" font-size="96" fill="#64748B">${isVol ? '$160,000' : '30,000+ SKUs'}</text>
            <text x="0" y="74" text-anchor="middle" font-size="24" font-weight="800" fill="#475569">${isVol ? '4,000 Units × $40 Margin' : '12 Brands Per Category · Slow Stock'}</text>
          </g>
          <g id="cb-r" transform="translate(1390,565)">
            <rect x="-360" y="-225" width="720" height="450" rx="26" fill="#FFFFFF" stroke="#005DAA" stroke-width="6"/>
            <text x="0" y="-145" text-anchor="middle" font-size="28" font-weight="900" fill="#005DAA">${isVol ? 'THIN MARGIN · MASSIVE VOLUME' : 'COSTCO WAREHOUSE (10-K)'}</text>
            <text x="0" y="-20" text-anchor="middle" font-family="Impact,sans-serif" font-size="96" fill="#10B981">${isVol ? '$500,000' : '< 4,000 SKUs'}</text>
            <text x="0" y="74" text-anchor="middle" font-size="24" font-weight="900" fill="#047857">${isVol ? '50,000 Units × $10 Margin (>3× Profit!)' : 'Curated Winners · Huge Supplier Discounts'}</text>
          </g>
        </svg>`,
        js: `
          tl.from('#cb-l', {x:-140, opacity:0, duration:0.6, ease:'power3.out'}, 0.15)
            .from('#cb-r', {x:140, opacity:0, duration:0.6, ease:'back.out(1.5)'}, 0.4)`
      };
    }

    case 'forklift_pallets':
    case 'inventory_turnover':
      return {
        bg: '#EFF6FF',
        html: `<svg viewBox="0 0 1920 1080" style="position:absolute;inset:0;width:100%;height:100%;">
          <rect x="0" y="760" width="1920" height="320" fill="#CBD5E1"/>
          <g id="fl-group" transform="translate(460,670)">
            <rect x="-110" y="-120" width="160" height="110" rx="14" fill="#F59E0B" stroke="#B45309" stroke-width="5"/>
            <rect x="52" y="-180" width="16" height="200" fill="#334155"/>
            <rect x="68" y="4" width="140" height="14" fill="#334155"/>
            <circle cx="-65" cy="18" r="26" fill="#13243B"/><circle cx="22" cy="18" r="26" fill="#13243B"/>
            ${palletStack('fl-p', 155, -42, 0.85)}
          </g>
          ${stickyNote('fl-n', 1420, 480, kw0, sc.title, 'Zero Repacking · Fast Cash Turn', 'yellow', 2)}
        </svg>`,
        js: `
          tl.to('#fl-group', {x:880, duration:${dur}-0.8, ease:'power2.inOut'}, 0.2)
            .from('#fl-n', {scale:0.6, opacity:0, duration:0.55, ease:'back.out(1.6)'}, 0.45)`
      };

    // ── SCENE 06: DARK CINEMATIC FINANCIAL SPOTLIGHT (INTENTIONAL CONTRAST!) ─
    case 'dark_card_spotlight':
      return {
        bg: '#0B1526',
        dark: true,
        html: `<svg viewBox="0 0 1920 1080" style="position:absolute;inset:0;width:100%;height:100%;">
          <radialGradient id="spg" cx="50%" cy="50%" r="50%"><stop offset="0%" stop-color="#1E3A8A" stop-opacity="0.55"/><stop offset="100%" stop-color="#0B1526" stop-opacity="0"/></radialGradient>
          <circle cx="960" cy="540" r="560" fill="url(#spg)"/>
          <circle id="dk-ring" cx="960" cy="540" r="350" fill="none" stroke="#F59E0B" stroke-width="6" stroke-dasharray="90 55" opacity="0.7"/>
          ${memberCard('dk-mc', 960, 505, 'executive', 1.48)}
          <g id="dk-cap" transform="translate(960,760)">
            <rect x="-420" y="-42" width="840" height="84" rx="42" fill="rgba(255,255,255,0.08)" stroke="#F59E0B" stroke-width="3"/>
            <text x="0" y="10" text-anchor="middle" font-size="27" font-weight="900" fill="#F59E0B">INSIDE COSTCO'S AUDITED FY 2024 FORM 10-K</text>
          </g>
        </svg>`,
        js: `
          tl.to('#dk-ring', {rotation:360, svgOrigin:'960 540', duration:${dur}, ease:'none'}, 0)
            .from('#dk-mc', {scale:0.45, rotation:-16, opacity:0, duration:0.85, ease:'back.out(1.6)'}, 0.15)
            .from('#dk-cap', {y:45, opacity:0, duration:0.55}, 0.7)`
      };

    case 'dark_10k_dashboard':
      return {
        bg: '#0B1526',
        dark: true,
        html: `<svg viewBox="0 0 1920 1080" style="position:absolute;inset:0;width:100%;height:100%;">
          <g id="dk-c1" transform="translate(540,520)">
            <rect x="-350" y="-215" width="700" height="430" rx="28" fill="#13243B" stroke="#38BDF8" stroke-width="4"/>
            <text x="0" y="-128" text-anchor="middle" font-size="24" font-weight="900" fill="#38BDF8">FY 2024 NET MERCHANDISE SALES</text>
            <text x="0" y="16" text-anchor="middle" font-family="Impact,sans-serif" font-size="112" fill="#FFFFFF">$249.6B</text>
            <text x="0" y="112" text-anchor="middle" font-size="24" font-weight="700" fill="#94A3B8">$249,625 Million · 98.1% of Total Revenue</text>
          </g>
          <g id="dk-c2" transform="translate(1380,520)">
            <rect x="-350" y="-215" width="700" height="430" rx="28" fill="#13243B" stroke="#F59E0B" stroke-width="5"/>
            <text x="0" y="-128" text-anchor="middle" font-size="24" font-weight="900" fill="#F59E0B">FY 2024 MEMBERSHIP FEES</text>
            <text x="0" y="16" text-anchor="middle" font-family="Impact,sans-serif" font-size="112" fill="#F59E0B">$4.83B</text>
            <text x="0" y="112" text-anchor="middle" font-size="24" font-weight="700" fill="#E2E8F0">$4,828 Million · Only 1.9% of Total Revenue</text>
          </g>
          <text x="960" y="820" text-anchor="middle" font-size="20" font-weight="800" fill="#94A3B8">SOURCE: COSTCO WHOLESALE FORM 10-K (52 WEEKS ENDED SEPT 1, 2024)</text>
        </svg>`,
        js: `
          tl.from('#dk-c1', {x:-120, opacity:0, duration:0.6, ease:'power3.out'}, 0.15)
            .from('#dk-c2', {x:120, opacity:0, duration:0.6, ease:'back.out(1.6)'}, 0.45)`
      };

    case 'dark_profit_comparison':
      return {
        bg: '#0B1526',
        dark: true,
        html: `<svg viewBox="0 0 1920 1080" style="position:absolute;inset:0;width:100%;height:100%;">
          <rect x="160" y="235" width="1600" height="590" rx="28" fill="#13243B" stroke="#334155" stroke-width="4"/>
          <g transform="translate(360,710)">
            <rect class="dp-b" x="0" y="-235" width="260" height="235" rx="16" fill="#F59E0B"/>
            <text x="130" y="-256" text-anchor="middle" font-family="Impact,sans-serif" font-size="56" fill="#F59E0B">$4.83B</text>
            <text x="130" y="42" text-anchor="middle" font-size="23" font-weight="900" fill="#FFFFFF">MEMBERSHIP FEES</text>
          </g>
          <g transform="translate(830,710)">
            <rect class="dp-b" x="0" y="-420" width="260" height="420" rx="16" fill="#38BDF8"/>
            <text x="130" y="-442" text-anchor="middle" font-family="Impact,sans-serif" font-size="56" fill="#38BDF8">$9.29B</text>
            <text x="130" y="42" text-anchor="middle" font-size="23" font-weight="900" fill="#FFFFFF">OPERATING INCOME</text>
          </g>
          <g transform="translate(1300,710)">
            <rect class="dp-b" x="0" y="-340" width="260" height="340" rx="16" fill="#10B981"/>
            <text x="130" y="-362" text-anchor="middle" font-family="Impact,sans-serif" font-size="56" fill="#10B981">$7.37B</text>
            <text x="130" y="42" text-anchor="middle" font-size="23" font-weight="900" fill="#FFFFFF">NET INCOME</text>
          </g>
          <text x="960" y="800" text-anchor="middle" font-size="22" font-weight="900" fill="#F59E0B">FEES ($4.83B) = 52.0% OF OPERATING INCOME ($9.29B) · FY 2024 FORM 10-K</text>
        </svg>`,
        js: `tl.from('.dp-b', {scaleY:0, transformOrigin:'bottom center', stagger:0.25, duration:0.75, ease:'power3.out'}, 0.2)`
      };

    case 'dark_nuance_callout':
    case 'dark_cardholders_137m':
      return {
        bg: '#0B1526',
        dark: true,
        html: `<svg viewBox="0 0 1920 1080" style="position:absolute;inset:0;width:100%;height:100%;">
          <g id="dn-box" transform="translate(960,535)">
            <rect x="-640" y="-225" width="1280" height="450" rx="30" fill="#13243B" stroke="#F59E0B" stroke-width="5"/>
            <text x="0" y="-135" text-anchor="middle" font-size="25" font-weight="900" fill="#38BDF8">${esc(kw0)}</text>
            <text x="0" y="18" text-anchor="middle" font-family="Impact,sans-serif" font-size="${sc.big ? 128 : 66}" fill="#FFFFFF">${esc(sc.big || 'HIGH-MARGIN PROFIT ANCHOR')}</text>
            <text x="0" y="120" text-anchor="middle" font-size="26" font-weight="700" fill="#CBD5E1">${esc(sc.sub || 'Not 100% pure profit — clubs carry SG&A — yet fees carry ~0% merchandise cost')}</text>
          </g>
        </svg>`,
        js: `tl.from('#dn-box', {scale:0.78, opacity:0, duration:0.65, ease:'back.out(1.5)'}, 0.15)`
      };

    case 'dark_renewal_gauges':
      return {
        bg: '#0B1526',
        dark: true,
        html: `<svg viewBox="0 0 1920 1080" style="position:absolute;inset:0;width:100%;height:100%;">
          <g transform="translate(610,530)">
            <circle r="200" fill="none" stroke="#1E293B" stroke-width="34"/>
            <circle id="rg-1" r="200" fill="none" stroke="#10B981" stroke-width="34" stroke-dasharray="1167 1256" transform="rotate(-90)"/>
            <text y="18" text-anchor="middle" font-family="Impact,sans-serif" font-size="96" fill="#FFFFFF">92.9%</text>
            <text y="76" text-anchor="middle" font-size="24" font-weight="900" fill="#10B981">U.S. &amp; CANADA RENEWAL</text>
          </g>
          <g transform="translate(1310,530)">
            <circle r="200" fill="none" stroke="#1E293B" stroke-width="34"/>
            <circle id="rg-2" r="200" fill="none" stroke="#F59E0B" stroke-width="34" stroke-dasharray="1137 1256" transform="rotate(-90)"/>
            <text y="18" text-anchor="middle" font-family="Impact,sans-serif" font-size="96" fill="#FFFFFF">90.5%</text>
            <text y="76" text-anchor="middle" font-size="24" font-weight="900" fill="#F59E0B">WORLDWIDE RENEWAL</text>
          </g>
          <text x="960" y="825" text-anchor="middle" font-size="21" font-weight="800" fill="#94A3B8">VERIFIED FY 2024 FORM 10-K RETENTION METRICS</text>
        </svg>`,
        js: `
          tl.from('#rg-1', {strokeDashoffset:1256, duration:1.2, ease:'power3.out'}, 0.2)
            .from('#rg-2', {strokeDashoffset:1256, duration:1.2, ease:'power3.out'}, 0.45)`
      };

    // ── SCENE 07: PSYCHOLOGY ────────────────────────────────────────────────
    case 'family_sunk_cost':
    case 'treasure_hunt_aisle':
      return {
        bg: '#FBF8F1',
        html: `<svg viewBox="0 0 1920 1080" style="position:absolute;inset:0;width:100%;height:100%;">
          <rect x="130" y="240" width="1660" height="595" rx="28" fill="#FFFFFF" stroke="#CBD5E1" stroke-width="4"/>
          ${flatChar('fam-1', 420, 775, '#0D9488', '#F43F5E', 1.08, true, false, 'MEMBER FAMILY')}
          ${shoppingCart('fam-c', 650, 735, 1.15, true)}
          ${stickyNote('ps-1', 1240, 445, kw0, sc.title, 'Behavioral Driver', 'yellow', -2)}
          ${stickyNote('ps-2', 1430, 675, kw1, 'Every Visit Feels Rewarding', 'Zero Buyer Remorse', 'mint', 2)}
        </svg>`,
        js: `
          tl.from('#ps-1', {scale:0.5, opacity:0, duration:0.55, ease:'back.out(1.7)'}, 0.2)
            .from('#ps-2', {scale:0.5, opacity:0, duration:0.55, ease:'back.out(1.7)'}, 0.55)
            .to('#fam-c', {x:'+=70', duration:${dur}-0.8, ease:'sine.inOut'}, 0.3)
            ${charAnim}`
      };

    case 'calendar_12months': {
      const mos = ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC'];
      const grid = mos.map((m, i) => {
        const cx = 370 + (i % 6) * 235;
        const cy = 415 + Math.floor(i / 6) * 235;
        return `<g class="cal-m" transform="translate(${cx},${cy})">
          <rect x="-94" y="-82" width="188" height="164" rx="18" fill="#FFFFFF" stroke="#005DAA" stroke-width="4"/>
          <rect x="-94" y="-82" width="188" height="44" rx="14" fill="#005DAA"/>
          <text x="0" y="-52" text-anchor="middle" font-size="22" font-weight="900" fill="#FFFFFF">${m}</text>
          <text x="0" y="28" text-anchor="middle" font-size="42" font-weight="900" fill="#10B981">✓</text>
          <text x="0" y="64" text-anchor="middle" font-size="16" font-weight="800" fill="#475569">CLUB TRIP</text>
        </g>`;
      }).join('');
      return {
        bg: '#EFF6FF',
        html: `<svg viewBox="0 0 1920 1080" style="position:absolute;inset:0;width:100%;height:100%;">${grid}</svg>`,
        js: `tl.from('.cal-m', {scale:0.5, opacity:0, stagger:0.09, duration:0.4, ease:'back.out(1.6)'}, 0.15)`
      };
    }

    case 'savings_receipt_calc':
      return {
        bg: '#F0FDF4',
        html: `<svg viewBox="0 0 1920 1080" style="position:absolute;inset:0;width:100%;height:100%;">
          <g id="rcpt-card" transform="translate(650,535)">
            <rect x="-320" y="-265" width="640" height="530" rx="18" fill="#FFFFFF" stroke="#13243B" stroke-width="5"/>
            <text x="0" y="-200" text-anchor="middle" font-family="Courier,monospace" font-size="28" font-weight="900" fill="#13243B">ILLUSTRATIVE SAVINGS RECEIPT</text>
            <line x1="-260" y1="-175" x2="260" y2="-175" stroke="#94A3B8" stroke-dasharray="10 6" stroke-width="3"/>
            <text x="-240" y="-110" font-family="Courier,monospace" font-size="25" font-weight="800" fill="#334155">15 Annual Bulk Trips</text><text x="240" y="-110" text-anchor="end" font-family="Courier,monospace" font-size="25" font-weight="900" fill="#10B981">~$20/trip</text>
            <text x="-240" y="-42" font-family="Courier,monospace" font-size="25" font-weight="800" fill="#334155">Illustrative Savings</text><text x="240" y="-42" text-anchor="end" font-family="Courier,monospace" font-size="27" font-weight="900" fill="#10B981">+$300.00</text>
            <text x="-240" y="28" font-family="Courier,monospace" font-size="25" font-weight="800" fill="#334155">Gold Star Fee</text><text x="240" y="28" text-anchor="end" font-family="Courier,monospace" font-size="27" font-weight="900" fill="#E31837">-$65.00</text>
            <line x1="-260" y1="68" x2="260" y2="68" stroke="#13243B" stroke-width="4"/>
            <text x="-240" y="138" font-family="Courier,monospace" font-size="28" font-weight="900" fill="#13243B">NET HOUSEHOLD WIN</text><text x="240" y="138" text-anchor="end" font-family="Impact,sans-serif" font-size="46" fill="#10B981">+$235</text>
            <text x="0" y="218" text-anchor="middle" font-size="18" font-weight="800" fill="#64748B">*ILLUSTRATIVE HOUSEHOLD EXAMPLE ONLY</text>
          </g>
          ${stickyNote('rc-n', 1390, 520, 'NO-BRAINER RENEWAL', 'Fee feels paid back', 'Within first 3-4 trips', 'yellow', 2)}
        </svg>`,
        js: `
          tl.from('#rcpt-card', {y:120, opacity:0, duration:0.65, ease:'power3.out'}, 0.15)
            .from('#rc-n', {scale:0.6, opacity:0, duration:0.5, ease:'back.out(1.7)'}, 0.65)`
      };

    case 'sticky_psychology_board':
      return {
        bg: '#FBF8F1',
        html: `<svg viewBox="0 0 1920 1080" style="position:absolute;inset:0;width:100%;height:100%;">
          ${stickyNote('sb-1', 420, 520, '1. SUNK-COST ANCHOR', 'Already paid $65/$130', 'Shop Costco first to win', 'yellow', -3)}
          ${stickyNote('sb-2', 960, 520, '2. TREASURE HUNT', '~25% rotating stock', 'New surprises every aisle', 'mint', 1)}
          ${stickyNote('sb-3', 1500, 520, '3. ZERO FRICTION', 'Easy returns + low gas', 'Members feel like insiders', 'sky', 3)}
        </svg>`,
        js: `tl.from('#sb-1, #sb-2, #sb-3', {scale:0.5, y:70, opacity:0, stagger:0.25, duration:0.55, ease:'back.out(1.6)'}, 0.15)`
      };

    // ── SCENE 08: 8-NODE FLYWHEEL ───────────────────────────────────────────
    case 'flywheel_intro':
    case 'flywheel_stage': {
      const idx = sc.active || 0;
      const pct = `MOMENTUM: ${Math.round(((idx + 1) / 8) * 100)}%`;
      return {
        bg: '#EFF6FF',
        html: buildFlywheelSvg(idx, pct),
        js: `
          tl.to('#fw-ring', {rotation:360, svgOrigin:'960 535', duration:${dur}, ease:'none'}, 0)
            .from('.fw-node', {scale:0.75, opacity:0, stagger:0.08, duration:0.45, ease:'back.out(1.5)'}, 0.1)`
      };
    }

    // ── SCENE 09: FINANCIAL WATERFALL ───────────────────────────────────────
    case 'receipt_to_statement':
      return {
        bg: '#FBF8F1',
        html: buildWaterfallSvg(1),
        js: `tl.from('.wf-bar', {y:40, opacity:0, stagger:0.08, duration:0.55}, 0.15)`
      };
    case 'waterfall_step1':
      return {
        bg: '#FBF8F1',
        html: buildWaterfallSvg(3),
        js: `tl.from('.wf-rect', {scaleY:0, transformOrigin:'bottom center', stagger:0.12, duration:0.65, ease:'power3.out'}, 0.15)`
      };
    case 'waterfall_step2':
      return {
        bg: '#FBF8F1',
        html: buildWaterfallSvg(5),
        js: `tl.from('.wf-rect', {scaleY:0, transformOrigin:'bottom center', stagger:0.1, duration:0.6, ease:'power3.out'}, 0.15)`
      };
    case 'waterfall_step3':
      return {
        bg: '#F0FDF4',
        html: buildWaterfallSvg(7),
        js: `tl.from('.wf-rect', {scaleY:0, transformOrigin:'bottom center', stagger:0.09, duration:0.6, ease:'power3.out'}, 0.15)`
      };

    // ── SCENE 10: COMPETITIVE MOAT ──────────────────────────────────────────
    case 'competitor_matrix':
    case 'sams_amazon_contrast':
      return {
        bg: '#F4F8FB',
        html: `<svg viewBox="0 0 1920 1080" style="position:absolute;inset:0;width:100%;height:100%;">
          <rect x="130" y="235" width="1660" height="600" rx="26" fill="#FFFFFF" stroke="#CBD5E1" stroke-width="4"/>
          <g class="cm-col" transform="translate(360,535)">
            <rect x="-185" y="-235" width="370" height="470" rx="22" fill="#EFF6FF" stroke="#005DAA" stroke-width="6"/>
            <text x="0" y="-175" text-anchor="middle" font-family="'Arial Black',sans-serif" font-style="italic" font-size="34" fill="#E31837">COSTCO</text>
            <text x="0" y="-95" text-anchor="middle" font-size="22" font-weight="900" fill="#13243B">SKUs: &lt; 4,000</text>
            <text x="0" y="-25" text-anchor="middle" font-size="22" font-weight="900" fill="#005DAA">Fee: $65 / $130</text>
            <text x="0" y="45" text-anchor="middle" font-size="22" font-weight="900" fill="#10B981">Renewal: 92.9% US</text>
            <text x="0" y="125" text-anchor="middle" font-size="20" font-weight="800" fill="#334155">Curated Bulk Value</text>
          </g>
          <g class="cm-col" transform="translate(760,535)">
            <rect x="-185" y="-235" width="370" height="470" rx="22" fill="#F8FAFC" stroke="#94A3B8" stroke-width="4"/>
            <text x="0" y="-175" text-anchor="middle" font-size="28" font-weight="900" fill="#334155">SUPERMARKETS</text>
            <text x="0" y="-95" text-anchor="middle" font-size="22" font-weight="800" fill="#475569">SKUs: 30,000+</text>
            <text x="0" y="-25" text-anchor="middle" font-size="22" font-weight="800" fill="#475569">Fee: Free Entry</text>
            <text x="0" y="45" text-anchor="middle" font-size="22" font-weight="800" fill="#EF4444">Higher Markups</text>
            <text x="0" y="125" text-anchor="middle" font-size="20" font-weight="700" fill="#64748B">Wide Brand Choice</text>
          </g>
          <g class="cm-col" transform="translate(1160,535)">
            <rect x="-185" y="-235" width="370" height="470" rx="22" fill="#F8FAFC" stroke="#0284C7" stroke-width="4"/>
            <text x="0" y="-175" text-anchor="middle" font-size="28" font-weight="900" fill="#0284C7">SAM'S CLUB</text>
            <text x="0" y="-95" text-anchor="middle" font-size="22" font-weight="800" fill="#475569">Walmart-Backed</text>
            <text x="0" y="-25" text-anchor="middle" font-size="22" font-weight="800" fill="#475569">Warehouse Rival</text>
            <text x="0" y="45" text-anchor="middle" font-size="22" font-weight="800" fill="#0284C7">Scan &amp; Go Tech</text>
            <text x="0" y="125" text-anchor="middle" font-size="20" font-weight="700" fill="#64748B">Strong US Footprint</text>
          </g>
          <g class="cm-col" transform="translate(1560,535)">
            <rect x="-185" y="-235" width="370" height="470" rx="22" fill="#FFFBEB" stroke="#F59E0B" stroke-width="4"/>
            <text x="0" y="-175" text-anchor="middle" font-size="28" font-weight="900" fill="#D97706">AMAZON PRIME</text>
            <text x="0" y="-95" text-anchor="middle" font-size="22" font-weight="800" fill="#475569">Millions of SKUs</text>
            <text x="0" y="-25" text-anchor="middle" font-size="22" font-weight="800" fill="#475569">Annual Subscription</text>
            <text x="0" y="45" text-anchor="middle" font-size="22" font-weight="800" fill="#D97706">Fast Doorstep Ship</text>
            <text x="0" y="125" text-anchor="middle" font-size="20" font-weight="700" fill="#64748B">Higher Parcel Cost</text>
          </g>
        </svg>`,
        js: `tl.from('.cm-col', {y:60, opacity:0, stagger:0.15, duration:0.55, ease:'back.out(1.4)'}, 0.15)`
      };

    case 'kirkland_engine':
    case 'supplier_leverage_scale':
      return {
        bg: '#FBF8F1',
        html: `<svg viewBox="0 0 1920 1080" style="position:absolute;inset:0;width:100%;height:100%;">
          <g id="ks-card" transform="translate(960,535)">
            <rect x="-640" y="-235" width="1280" height="470" rx="28" fill="#FFFFFF" stroke="#E31837" stroke-width="6"/>
            <rect x="-320" y="-185" width="640" height="84" rx="16" fill="#13243B"/>
            <text x="0" y="-130" text-anchor="middle" font-family="Impact,sans-serif" font-size="46" letter-spacing="4" fill="#FFFFFF">${sc.type === 'kirkland_engine' ? 'KIRKLAND SIGNATURE' : 'CONCENTRATED BUYING POWER'}</text>
            <text x="0" y="10" text-anchor="middle" font-family="Impact,sans-serif" font-size="88" fill="#E31837">${sc.type === 'kirkland_engine' ? '~1/3 OF NET SALES' : '1 SLOT · 890 CLUBS'}</text>
            <text x="0" y="112" text-anchor="middle" font-size="26" font-weight="800" fill="#334155">${sc.type === 'kirkland_engine' ? 'Launched 1995 · National-Brand Quality · Fierce Bargaining Leverage' : 'Suppliers Compete Hard For Single-SKU Bulk Placement'}</text>
          </g>
        </svg>`,
        js: `tl.from('#ks-card', {scale:0.76, opacity:0, duration:0.65, ease:'back.out(1.5)'}, 0.15)`
      };

    // ── SCENE 11: RISKS & CHALLENGES ────────────────────────────────────────
    case 'risk_inflation_squeeze':
    case 'risk_supply_disruption':
    case 'risk_ecommerce_shift':
    case 'risk_renewal_stress':
    case 'risk_international_scale':
      return {
        bg: '#FEF2F2',
        html: `<svg viewBox="0 0 1920 1080" style="position:absolute;inset:0;width:100%;height:100%;">
          <g id="rk-panel" transform="translate(960,535)">
            <rect x="-660" y="-240" width="1320" height="480" rx="28" fill="#FFFFFF" stroke="#EF4444" stroke-width="6"/>
            <rect x="-260" y="-198" width="520" height="52" rx="26" fill="${sc.type === 'risk_renewal_stress' ? '#FEF08A' : '#FEE2E2'}"/>
            <text x="0" y="-164" text-anchor="middle" font-size="22" font-weight="900" fill="${sc.type === 'risk_renewal_stress' ? '#854D0E' : '#B91C1C'}">${esc(sc.badge || 'STRATEGIC RISK')}</text>
            <text x="0" y="-50" text-anchor="middle" font-family="Impact,sans-serif" font-size="68" fill="#13243B">${esc(sc.title)}</text>
            <rect id="rk-bar-bg" x="-500" y="25" width="1000" height="54" rx="27" fill="#E2E8F0"/>
            <rect id="rk-bar" x="-500" y="25" width="${sc.type === 'risk_renewal_stress' ? 855 : 740}" height="54" rx="27" fill="#EF4444"/>
            <text x="0" y="146" text-anchor="middle" font-size="25" font-weight="800" fill="#475569">${sc.type === 'risk_renewal_stress' ? 'HYPOTHETICAL TEST: 90.5% → 85.5% renewal dip rapidly squeezes operating cushion' : 'Thin ~2.9% net margins require relentless execution across all 890 warehouses'}</text>
          </g>
        </svg>`,
        js: `
          tl.from('#rk-panel', {y:60, opacity:0, duration:0.6, ease:'power3.out'}, 0.15)
            .from('#rk-bar', {scaleX:0, transformOrigin:'left center', duration:1.0, ease:'power2.out'}, 0.45)`
      };

    // ── SCENE 12: FINAL LESSONS ─────────────────────────────────────────────
    case 'shopper_renews_loop':
      return {
        bg: '#F0FDF4',
        html: `<svg viewBox="0 0 1920 1080" style="position:absolute;inset:0;width:100%;height:100%;">
          ${warehouseExterior('wh-end', 960, 520, 1.02)}
          ${flatChar('sh-end', 500, 795, '#2563EB', '#10B981', 1.06, true, false, 'LOYAL MEMBER')}
          ${memberCard('mc-ren', 1360, 520, 'executive', 1.15)}
          <g id="ren-pill" transform="translate(1360,720)">
            <rect x="-240" y="-38" width="480" height="76" rx="38" fill="#10B981"/>
            <text x="0" y="12" text-anchor="middle" font-size="28" font-weight="900" fill="#FFFFFF">YEAR 2 · HAPPILY RENEWED ✓</text>
          </g>
        </svg>`,
        js: `
          tl.to('#door-l', {x:-120, duration:0.9, ease:'power2.out'}, 0.4)
            .to('#door-r', {x:120, duration:0.9, ease:'power2.out'}, 0.4)
            .from('#mc-ren', {scale:0.6, opacity:0, duration:0.6, ease:'back.out(1.6)'}, 0.3)
            .from('#ren-pill', {y:40, opacity:0, duration:0.5}, 0.8)
            ${charAnim}`
      };

    case 'lessons_cards_1_3':
      return {
        bg: '#FBF8F1',
        html: `<svg viewBox="0 0 1920 1080" style="position:absolute;inset:0;width:100%;height:100%;">
          <g class="lc-c" transform="translate(380,535)">
            <rect x="-220" y="-210" width="440" height="420" rx="26" fill="#FFFFFF" stroke="#005DAA" stroke-width="5"/>
            <text x="0" y="-120" text-anchor="middle" font-family="Impact,sans-serif" font-size="72" fill="#005DAA">01</text>
            <text x="0" y="-30" text-anchor="middle" font-size="28" font-weight="900" fill="#13243B">DESIGN THE MODEL</text>
            <text x="0" y="45" text-anchor="middle" font-size="22" font-weight="700" fill="#475569">Architecture beats</text>
            <text x="0" y="80" text-anchor="middle" font-size="22" font-weight="700" fill="#475569">flashy marketing</text>
          </g>
          <g class="lc-c" transform="translate(960,535)">
            <rect x="-220" y="-210" width="440" height="420" rx="26" fill="#FFFFFF" stroke="#E31837" stroke-width="5"/>
            <text x="0" y="-120" text-anchor="middle" font-family="Impact,sans-serif" font-size="72" fill="#E31837">02</text>
            <text x="0" y="-30" text-anchor="middle" font-size="28" font-weight="900" fill="#13243B">ALIGN INCENTIVES</text>
            <text x="0" y="45" text-anchor="middle" font-size="22" font-weight="700" fill="#475569">Act as your customer's</text>
            <text x="0" y="80" text-anchor="middle" font-size="22" font-weight="700" fill="#475569">fiercest buying agent</text>
          </g>
          <g class="lc-c" transform="translate(1540,535)">
            <rect x="-220" y="-210" width="440" height="420" rx="26" fill="#FFFFFF" stroke="#10B981" stroke-width="5"/>
            <text x="0" y="-120" text-anchor="middle" font-family="Impact,sans-serif" font-size="72" fill="#10B981">03</text>
            <text x="0" y="-30" text-anchor="middle" font-size="28" font-weight="900" fill="#13243B">CURATED FOCUS</text>
            <text x="0" y="45" text-anchor="middle" font-size="22" font-weight="700" fill="#475569">Fewer than 4,000 SKUs</text>
            <text x="0" y="80" text-anchor="middle" font-size="22" font-weight="700" fill="#475569">beats bloated shelves</text>
          </g>
        </svg>`,
        js: `tl.from('.lc-c', {y:70, opacity:0, stagger:0.22, duration:0.55, ease:'back.out(1.5)'}, 0.15)`
      };

    case 'lessons_cards_4_5':
      return {
        bg: '#EFF6FF',
        html: `<svg viewBox="0 0 1920 1080" style="position:absolute;inset:0;width:100%;height:100%;">
          <g class="lc-2" transform="translate(560,535)">
            <rect x="-340" y="-210" width="680" height="420" rx="26" fill="#FFFFFF" stroke="#F59E0B" stroke-width="6"/>
            <text x="0" y="-115" text-anchor="middle" font-family="Impact,sans-serif" font-size="76" fill="#F59E0B">04</text>
            <text x="0" y="-20" text-anchor="middle" font-size="32" font-weight="900" fill="#13243B">TRUST COMPOUNDS</text>
            <text x="0" y="55" text-anchor="middle" font-size="24" font-weight="700" fill="#475569">Recurring fees only survive when</text>
            <text x="0" y="95" text-anchor="middle" font-size="24" font-weight="700" fill="#475569">customers win on every single visit</text>
          </g>
          <g class="lc-2" transform="translate(1360,535)">
            <rect x="-340" y="-210" width="680" height="420" rx="26" fill="#13243B" stroke="#10B981" stroke-width="6"/>
            <text x="0" y="-115" text-anchor="middle" font-family="Impact,sans-serif" font-size="76" fill="#10B981">05</text>
            <text x="0" y="-20" text-anchor="middle" font-size="32" font-weight="900" fill="#FFFFFF">MARGIN IS A CHOICE</text>
            <text x="0" y="55" text-anchor="middle" font-size="24" font-weight="700" fill="#CBD5E1">Intentionally thin margins create</text>
            <text x="0" y="95" text-anchor="middle" font-size="24" font-weight="700" fill="#CBD5E1">the hardest moat rivals can never copy</text>
          </g>
        </svg>`,
        js: `tl.from('.lc-2', {scale:0.78, opacity:0, stagger:0.28, duration:0.6, ease:'back.out(1.5)'}, 0.15)`
      };

    case 'final_thesis_quote':
      return {
        bg: '#FBF8F1',
        html: `<svg viewBox="0 0 1920 1080" style="position:absolute;inset:0;width:100%;height:100%;">
          ${costcoLogo('ft-cl', 960, 320, 1.05)}
          <g id="ft-q" transform="translate(960,610)">
            <rect x="-640" y="-145" width="1280" height="290" rx="28" fill="#13243B"/>
            <text x="0" y="-34" text-anchor="middle" font-family="Impact,sans-serif" font-size="60" letter-spacing="2" fill="#F59E0B">A $254.45 BILLION TRUST MACHINE</text>
            <text x="0" y="42" text-anchor="middle" font-size="28" font-weight="800" fill="#FFFFFF">Customers gladly pay to enter — because Costco fiercely protects their wallet.</text>
          </g>
        </svg>`,
        js: `
          tl.from('#ft-cl', {y:-50, opacity:0, duration:0.55}, 0.1)
            .from('#ft-q', {scale:0.8, opacity:0, duration:0.65, ease:'back.out(1.5)'}, 0.35)`
      };

    // ── SCENE 13: BUSINESS DECODE OUTRO ─────────────────────────────────────
    case 'flywheel_to_outro':
      return {
        bg: '#EFF6FF',
        hideHud: true,
        html: `<svg viewBox="0 0 1920 1080" style="position:absolute;inset:0;width:100%;height:100%;">
          <circle id="out-r" cx="960" cy="430" r="290" fill="none" stroke="#005DAA" stroke-width="10" stroke-dasharray="100 60"/>
          ${bdLogo('bd-out', 960, 430, 1.25)}
          <g id="poll-row" transform="translate(960,725)">
            <rect x="-560" y="-50" width="340" height="100" rx="22" fill="#FFFFFF" stroke="#005DAA" stroke-width="4"/>
            <text x="-390" y="10" text-anchor="middle" font-size="28" font-weight="900" fill="#13243B">IKEA LOGISTICS?</text>
            <rect x="-170" y="-50" width="340" height="100" rx="22" fill="#FFFFFF" stroke="#F59E0B" stroke-width="4"/>
            <text x="0" y="10" text-anchor="middle" font-size="28" font-weight="900" fill="#13243B">AMAZON PRIME?</text>
            <rect x="220" y="-50" width="340" height="100" rx="22" fill="#FFFFFF" stroke="#E31837" stroke-width="4"/>
            <text x="390" y="10" text-anchor="middle" font-size="28" font-weight="900" fill="#13243B">ALDI GROCERY?</text>
          </g>
        </svg>`,
        js: `
          tl.to('#out-r', {rotation:360, svgOrigin:'960 430', duration:${dur}, ease:'none'}, 0)
            .from('#bd-out', {scale:0.65, opacity:0, duration:0.65, ease:'back.out(1.6)'}, 0.15)
            .from('#poll-row', {y:60, opacity:0, duration:0.55}, 0.6)`
      };

    case 'outro_endscreen':
    default:
      return {
        bg: '#FBF8F1',
        hideHud: true,
        html: `<svg viewBox="0 0 1920 1080" style="position:absolute;inset:0;width:100%;height:100%;">
          ${bdLogo('bd-es', 960, 195, 1.08)}
          <!-- Clean YouTube End-Screen Safe Boxes -->
          <g id="es-l" transform="translate(500,565)">
            <rect x="-320" y="-180" width="640" height="360" rx="24" fill="#FFFFFF" stroke="#005DAA" stroke-width="6" stroke-dasharray="18 10"/>
            <text x="0" y="-16" text-anchor="middle" font-size="24" font-weight="900" fill="#005DAA">WATCH NEXT</text>
            <text x="0" y="34" text-anchor="middle" font-size="28" font-weight="900" fill="#13243B">McDonald's $10B Rent Empire</text>
          </g>
          <g id="es-r" transform="translate(1420,565)">
            <rect x="-320" y="-180" width="640" height="360" rx="24" fill="#FFFFFF" stroke="#E31837" stroke-width="6" stroke-dasharray="18 10"/>
            <text x="0" y="-16" text-anchor="middle" font-size="24" font-weight="900" fill="#E31837">PLAYLIST</text>
            <text x="0" y="34" text-anchor="middle" font-size="28" font-weight="900" fill="#13243B">Business Model Breakdowns</text>
          </g>
          <g id="es-sub" transform="translate(960,565)">
            <circle r="102" fill="#E31837"/>
            <text y="12" text-anchor="middle" font-family="Impact,sans-serif" font-size="34" fill="#FFFFFF">SUBSCRIBE</text>
          </g>
        </svg>`,
        js: `
          tl.from('#bd-es', {y:-40, opacity:0, duration:0.5}, 0.1)
            .from('#es-l, #es-r', {scale:0.85, opacity:0, stagger:0.2, duration:0.55}, 0.3)
            .from('#es-sub', {scale:0, duration:0.5, ease:'back.out(1.8)'}, 0.5)`
      };
  }
}

function splitCaptionChunks(text, voiceStart, voiceEnd, sceneStart) {
  const words = String(text || '').trim().split(/\s+/).filter(Boolean);
  const chunks = [];
  for (let i = 0; i < words.length; i += 8) chunks.push(words.slice(i, i + 8).join(' '));
  const dur = Math.max(1.0, voiceEnd - voiceStart);
  const off = Math.max(0, voiceStart - sceneStart);
  const per = dur / chunks.length;
  return chunks.map((txt, idx) => ({
    txt,
    t0: Math.round((off + idx * per) * 100) / 100,
    t1: Math.round((off + (idx + 1) * per) * 100) / 100,
  }));
}

function buildSceneHtml(sc) {
  const vis = renderSceneVisual(sc);
  const dur = (sc.durationInFrames / 30).toFixed(4);
  const isDark = Boolean(vis.dark);
  const titleColor = isDark ? '#FFFFFF' : '#13243B';
  const pillBg = isDark ? 'rgba(255,255,255,0.12)' : '#13243B';
  const pillText = isDark ? '#F59E0B' : '#FFFFFF';
  const caps = splitCaptionChunks(sc.narration, sc.voice_start, sc.voice_end, sc.start);

  const capHtml = caps.map((c, idx) =>
    `<div id="cap-${idx}" style="position:absolute;left:50%;bottom:44px;transform:translateX(-50%);max-width:1460px;padding:15px 34px;border-radius:18px;background:rgba(19,36,59,0.92);color:#FFFFFF;font-family:Arial,sans-serif;font-size:31px;font-weight:800;line-height:1.28;text-align:center;opacity:0;box-shadow:0 10px 28px rgba(0,0,0,0.22);">${esc(c.txt)}</div>`
  ).join('');

  const capJs = caps.map((c, idx) => `
    tl.to('#cap-${idx}', {opacity:1, duration:0.14}, ${c.t0.toFixed(2)});
    tl.to('#cap-${idx}', {opacity:0, duration:0.14}, ${Math.max(c.t0 + 0.16, c.t1 - 0.14).toFixed(2)});`
  ).join('');

  return `<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8"/>
  <style>
    * { box-sizing: border-box; margin: 0; padding: 0; }
    html, body { width: 1920px; height: 1080px; overflow: hidden; background: ${vis.bg}; font-family: Arial, Helvetica, sans-serif; }
    svg { overflow: visible; }
  </style>
  <script src="./gsap.min.js"></script>
</head>
<body>
  <div id="root" data-composition-id="scene" data-start="0" data-duration="${dur}" data-width="1920" data-height="1080" style="position:relative;width:1920px;height:1080px;overflow:hidden;background:${vis.bg};">
    <div id="cam" style="position:absolute;inset:0;width:1920px;height:1080px;">
      ${vis.html}
    </div>
    ${vis.hideHud ? '' : `
      <div style="position:absolute;top:40px;left:64px;display:flex;align-items:center;gap:18px;">
        <div style="padding:10px 22px;border-radius:999px;background:${pillBg};color:${pillText};font-size:18px;font-weight:900;letter-spacing:2px;">${esc(sc.ch)}</div>
        <div style="font-size:34px;font-weight:900;color:${titleColor};letter-spacing:-0.4px;">${esc(sc.title)}</div>
      </div>
      <div style="position:absolute;top:44px;right:64px;padding:8px 18px;border-radius:999px;background:${isDark ? 'rgba(245,158,11,0.18)' : '#FFFFFF'};border:2px solid ${isDark ? '#F59E0B' : '#CBD5E1'};color:${isDark ? '#F59E0B' : '#13243B'};font-size:16px;font-weight:900;letter-spacing:2px;">BUSINESS DECODE</div>
    `}
    ${capHtml}
  </div>
  <script>
    const tl = gsap.timeline({ paused: true });
    tl.to('#cam', { scale: 1.018, duration: ${dur}, ease: 'none' }, 0);
    ${vis.js || ''}
    ${capJs}
    tl.set({}, {}, ${dur});
    tl.progress(0);
    window.__timelines = { scene: tl };
  </script>
</body>
</html>`;
}

function renderOneScene(sc, outMp4) {
  const hfDir = path.join(OUT_DIR, `hf_${sc.id}`);
  fs.mkdirSync(hfDir, { recursive: true });
  fs.copyFileSync(GSAP_JS, path.join(hfDir, 'gsap.min.js'));
  fs.writeFileSync(path.join(hfDir, 'index.html'), buildSceneHtml(sc), 'utf8');
  const rawMp4 = path.join(OUT_DIR, `raw_${sc.id}.mp4`);

  execFileSync('node', [
    HF_BIN, 'render', hfDir,
    '--output', rawMp4,
    '--fps', '30',
    '--quality', 'high',
    '--low-memory-mode',
  ], { stdio: 'inherit', timeout: 240000 });

  // Normalize strictly to exact integer durationInFrames @ 30fps, yuv420p (zero cumulative drift!)
  execFileSync(FFMPEG_BIN, [
    '-y', '-i', rawMp4,
    '-vf', `fps=30,scale=1920:1080:flags=lanczos,tpad=stop_mode=clone:stop_duration=1`,
    '-frames:v', String(sc.durationInFrames),
    '-c:v', 'libx264', '-preset', 'medium', '-crf', '18', '-pix_fmt', 'yuv420p', '-an',
    outMp4,
  ], { stdio: 'pipe', timeout: 120000 });

  fs.rmSync(hfDir, { recursive: true, force: true });
  if (fs.existsSync(rawMp4)) fs.rmSync(rawMp4, { force: true });
}

function renderThumbnail() {
  const hfDir = path.join(OUT_DIR, 'hf_thumb');
  const rawThumbMp4 = path.join(OUT_DIR, 'thumb_raw.mp4');
  fs.mkdirSync(hfDir, { recursive: true });
  fs.copyFileSync(GSAP_JS, path.join(hfDir, 'gsap.min.js'));
  const html = `<!DOCTYPE html>
<html>
<head><meta charset="utf-8"/><style>*{margin:0;padding:0;box-sizing:border-box;}html,body{width:1920px;height:1080px;overflow:hidden;background:#FBF8F1;font-family:Arial,sans-serif;}</style>
<script src="./gsap.min.js"></script></head>
<body>
  <div id="root" data-composition-id="scene" data-start="0" data-duration="0.2" data-width="1920" data-height="1080" style="position:relative;width:1920px;height:1080px;background:linear-gradient(135deg,#EFF6FF 0%,#FBF8F1 55%,#FEF08A 100%);">
    <svg viewBox="0 0 1920 1080" style="width:1920px;height:1080px;">
      <circle cx="1410" cy="540" r="460" fill="#005DAA" opacity="0.12"/>
      ${costcoLogo('th-cl', 520, 265, 1.38)}
      <text x="520" y="560" text-anchor="middle" font-family="Impact,sans-serif" font-size="168" fill="#13243B">THE $4.8B</text>
      <rect x="110" y="610" width="820" height="162" rx="28" fill="#E31837"/>
      <text x="520" y="738" text-anchor="middle" font-family="Impact,sans-serif" font-size="136" letter-spacing="4" fill="#FFFFFF">CARD SECRET</text>
      <text x="520" y="875" text-anchor="middle" font-size="44" font-weight="900" fill="#005DAA">92.9% RENEW EVERY YEAR</text>
      ${memberCard('th-mc', 1410, 470, 'executive', 1.82)}
      <g transform="translate(1410,835)">
        <rect x="-280" y="-54" width="560" height="108" rx="54" fill="#13243B"/>
        <text x="0" y="18" text-anchor="middle" font-family="Impact,sans-serif" font-size="52" letter-spacing="3" fill="#F59E0B">BUSINESS DECODE</text>
      </g>
    </svg>
  </div>
  <script>
    const tl = gsap.timeline({paused:true});
    tl.set({},{},0.2); tl.progress(0);
    window.__timelines = { scene: tl };
  </script>
</body></html>`;
  fs.writeFileSync(path.join(hfDir, 'index.html'), html, 'utf8');
  execFileSync('node', [HF_BIN, 'render', hfDir, '--output', rawThumbMp4, '--fps', '30', '--quality', 'high', '--low-memory-mode'], { stdio: 'inherit', timeout: 120000 });
  execFileSync(FFMPEG_BIN, ['-y', '-i', rawThumbMp4, '-vframes', '1', '-vf', 'scale=1280:720:flags=lanczos', '-q:v', '2', THUMB_JPG], { stdio: 'pipe' });
  fs.rmSync(hfDir, { recursive: true, force: true });
  if (fs.existsSync(rawThumbMp4)) fs.rmSync(rawThumbMp4, { force: true });
  console.log('Rendered custom 1280x720 thumbnail ->', THUMB_JPG);
}

function main() {
  const args = process.argv.slice(2);
  const isPreview = args.includes('--preview');
  const isThumbOnly = args.includes('--thumbnail');

  if (isThumbOnly) {
    renderThumbnail();
    return;
  }

  const timeline = JSON.parse(fs.readFileSync(path.join(OUT_DIR, 'timeline.json'), 'utf8'));
  const clipsDir = path.join(OUT_DIR, 'clips');
  fs.mkdirSync(clipsDir, { recursive: true });

  if (isPreview) {
    const previewIds = ['s01', 's02', 's16', 's28', 's39', 's45', 's58', 's63'];
    const selected = timeline.scenes.filter((s) => previewIds.includes(s.id));
    const pngs = [];
    for (const sc of selected) {
      const clipPath = path.join(clipsDir, `${sc.id}.mp4`);
      console.log(`[PREVIEW] Rendering ${sc.id} (${sc.type}) · ${sc.durationInFrames}f...`);
      renderOneScene(sc, clipPath);
      const pngPath = path.join(OUT_DIR, `prev_${sc.id}.png`);
      execFileSync(FFMPEG_BIN, ['-y', '-ss', String((sc.duration * 0.62).toFixed(2)), '-i', clipPath, '-vframes', '1', pngPath], { stdio: 'pipe' });
      pngs.push(pngPath);
    }
    // Build 4x2 preview QA sheet
    const inp = pngs.flatMap((p) => ['-i', p]);
    const fc = pngs.map((_, i) => `[${i}:v]scale=480:270[v${i}]`).join(';') +
      `;${pngs.map((_, i) => `[v${i}]`).join('')}xstack=inputs=8:layout=0_0|480_0|960_0|1440_0|0_270|480_270|960_270|1440_270[out]`;
    execFileSync(FFMPEG_BIN, ['-y', ...inp, '-filter_complex', fc, '-map', '[out]', '-q:v', '3', path.join(OUT_DIR, 'qa_preview_8.jpg')], { stdio: 'pipe' });
    for (const p of pngs) if (fs.existsSync(p)) fs.rmSync(p, { force: true });
    renderThumbnail();
    console.log('PREVIEW QA COMPLETE ->', path.join(OUT_DIR, 'qa_preview_8.jpg'));
    return;
  }

  // FULL 63-SCENE RENDER (skip already rendered & verified exact-frame clips)
  const listLines = [];
  for (let i = 0; i < timeline.scenes.length; i++) {
    const sc = timeline.scenes[i];
    const clipPath = path.join(clipsDir, `${sc.id}.mp4`);
    let ok = false;
    if (fs.existsSync(clipPath) && fs.statSync(clipPath).size > 20000) {
      try {
        const fcOut = execFileSync(FFPROBE_BIN, [
          '-v', 'error', '-select_streams', 'v:0', '-count_packets',
          '-show_entries', 'stream=nb_read_packets', '-of', 'csv=p=0', clipPath
        ], { encoding: 'utf8' }).trim();
        if (Number(fcOut) === sc.durationInFrames) ok = true;
      } catch {}
    }
    if (!ok) {
      console.log(`[${i + 1}/${timeline.scenes.length}] Rendering ${sc.id} (${sc.type}) · ${sc.durationInFrames}f...`);
      renderOneScene(sc, clipPath);
    } else {
      console.log(`[${i + 1}/${timeline.scenes.length}] Cached exact clip ${sc.id} (${sc.durationInFrames}f)`);
    }
    listLines.push(`file '${clipPath.replace(/\\/g, '/')}'`);
  }

  const concatTxt = path.join(OUT_DIR, 'concat.txt');
  fs.writeFileSync(concatTxt, listLines.join('\n'), 'utf8');

  console.log('Concatenating all 63 clips & muxing master_audio.wav ->', FINAL_MP4);
  execFileSync(FFMPEG_BIN, [
    '-y',
    '-f', 'concat', '-safe', '0', '-i', concatTxt,
    '-i', path.join(OUT_DIR, 'master_audio.wav'),
    '-c:v', 'copy',
    '-c:a', 'aac', '-b:a', '192k', '-ar', '44100',
    '-movflags', '+faststart',
    '-shortest',
    FINAL_MP4,
  ], { stdio: 'inherit', timeout: 300000 });

  // Extract 16-scene final QA contact sheet across the full 10-minute timeline
  const sampleTimes = [4, 15, 38, 82, 132, 188, 248, 278, 315, 362, 405, 456, 505, 552, 578, 594];
  const pngs = [];
  sampleTimes.forEach((sec, idx) => {
    const p = path.join(OUT_DIR, `qa_f${idx}.png`);
    execFileSync(FFMPEG_BIN, ['-y', '-ss', String(sec), '-i', FINAL_MP4, '-vframes', '1', p], { stdio: 'pipe' });
    pngs.push(p);
  });
  const inp = pngs.flatMap((p) => ['-i', p]);
  const fc = pngs.map((_, i) => `[${i}:v]scale=480:270[v${i}]`).join(';') +
    `;${pngs.map((_, i) => `[v${i}]`).join('')}xstack=inputs=16:layout=0_0|480_0|960_0|1440_0|0_270|480_270|960_270|1440_270|0_540|480_540|960_540|1440_540|0_810|480_810|960_810|1440_810[out]`;
  execFileSync(FFMPEG_BIN, ['-y', ...inp, '-filter_complex', fc, '-map', '[out]', '-q:v', '3', path.join(OUT_DIR, 'qa_16scenes.jpg')], { stdio: 'pipe' });
  for (const p of pngs) if (fs.existsSync(p)) fs.rmSync(p, { force: true });

  if (!fs.existsSync(THUMB_JPG)) renderThumbnail();
  console.log('FULL 10-MINUTE RENDER & 16-PANEL QA COMPLETE ->', FINAL_MP4);
}

main();
