import fs from 'fs';
import path from 'path';
import { execFileSync } from 'child_process';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const BACKEND_ROOT = path.resolve(__dirname, '..');
const FFMPEG_BIN = process.env.FFMPEG_BIN || (process.platform === 'win32' ? 'ffmpeg.exe' : 'ffmpeg');
const FFPROBE_BIN = process.env.FFPROBE_BIN || (process.platform === 'win32' ? 'ffprobe.exe' : 'ffprobe');

const OUT_DIR = path.join(BACKEND_ROOT, 'uploads', 'shorts', 'bd-airport-traps-10min');
const FINAL_MP4 = path.join(BACKEND_ROOT, 'uploads', 'shorts', 'business-decode-airport-traps-10min-1080p.mp4');
const THUMB_JPG = path.join(OUT_DIR, 'thumbnail-1280x720.jpg');
const HF_BIN = path.join(BACKEND_ROOT, 'node_modules', 'hyperframes', 'bin', 'hyperframes.mjs');
const GSAP_JS = path.join(BACKEND_ROOT, 'node_modules', 'hyperframes', 'dist', 'vendor', 'npm', 'gsap@3.15.0', 'dist', 'gsap.min.js');

function esc(s) {
  return String(s || '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

// ============================================================================
// ATMOSPHERIC AIRPORT ENVIRONMENT LAYERS & EXPRESSIVE CHARACTER RIGS
// ============================================================================
function airportWindowBackdrop(id, warmMode = false) {
  const skyTop = warmMode ? '#FDE68A' : '#1E3A5F';
  const skyBot = warmMode ? '#FFFBEB' : '#64748B';
  const floor = warmMode ? '#F5F0E6' : '#E2E8F0';
  const beam = warmMode ? '#F59E0B' : '#38BDF8';
  return `<g id="${id}">
    <defs>
      <linearGradient id="sky-${id}" x1="0%" y1="0%" x2="0%" y2="100%">
        <stop offset="0%" stop-color="${skyTop}"/>
        <stop offset="100%" stop-color="${skyBot}"/>
      </linearGradient>
    </defs>
    <!-- Dawn/Twilight Tarmac Sky Outside Glass -->
    <rect x="0" y="0" width="1920" height="760" fill="url(#sky-${id})"/>
    <!-- Silhouette Airliner & Jet Bridge -->
    <g opacity="0.34" transform="translate(1320,470)">
      <path d="M-240 20 L180 20 L250 -10 L180 -18 L-150 -18 L-210 -85 L-245 -85 L-215 -18 L-270 -8 Z" fill="#0F172A"/>
      <rect x="-120" y="20" width="90" height="14" rx="4" fill="#0F172A"/>
      <rect x="240" y="-120" width="380" height="160" fill="#1E293B"/>
    </g>
    <!-- Tarmac Lights -->
    <circle cx="320" cy="645" r="7" fill="${beam}" opacity="0.75"/>
    <circle cx="520" cy="645" r="7" fill="${beam}" opacity="0.75"/>
    <circle cx="720" cy="645" r="7" fill="${beam}" opacity="0.75"/>
    <circle cx="920" cy="645" r="7" fill="${beam}" opacity="0.75"/>
    <!-- Window Mullions -->
    <line x1="380" y1="0" x2="380" y2="760" stroke="rgba(15,23,42,0.16)" stroke-width="10"/>
    <line x1="960" y1="0" x2="960" y2="760" stroke="rgba(15,23,42,0.16)" stroke-width="10"/>
    <line x1="1540" y1="0" x2="1540" y2="760" stroke="rgba(15,23,42,0.16)" stroke-width="10"/>
    <line x1="0" y1="260" x2="1920" y2="260" stroke="rgba(15,23,42,0.12)" stroke-width="8"/>
    <!-- Reflective Concourse Terrazzo Floor -->
    <rect x="0" y="750" width="1920" height="330" fill="${floor}"/>
    <line x1="0" y1="752" x2="1920" y2="752" stroke="#94A3B8" stroke-width="5"/>
  </g>`;
}

function travelerChar(id, x, y, coat = '#2563EB', mood = 'worried', scale = 1, flip = false, withSuitcase = true, label = '') {
  const sx = flip ? -scale : scale;
  const mouthPath = mood === 'happy'
    ? 'M-10 -244 Q0 -232 10 -244'
    : mood === 'shocked'
      ? 'M-7 -242 A7 9 0 1 0 7 -242 A7 9 0 1 0 -7 -242'
      : 'M-10 -241 Q0 -247 10 -241';
  return `<g id="${id}" transform="translate(${x},${y})">
    <g transform="scale(${sx},${scale})">
      <ellipse cx="0" cy="4" rx="52" ry="10" fill="rgba(15,23,42,0.18)"/>
      ${withSuitcase ? `
        <g transform="translate(-88,-136)">
          <rect x="-26" y="-85" width="4" height="88" fill="#475569"/>
          <rect x="2" y="-85" width="4" height="88" fill="#475569"/>
          <rect x="-32" y="0" width="64" height="122" rx="12" fill="#0F172A" stroke="#38BDF8" stroke-width="3"/>
          <circle cx="-18" cy="128" r="10" fill="#334155"/><circle cx="18" cy="128" r="10" fill="#334155"/>
        </g>` : ''}
      <!-- Legs -->
      <path d="M-24 -112 L-21 -6 L-4 -6 L-2 -112 Z" fill="#1E293B"/>
      <path d="M2 -112 L4 -6 L21 -6 L24 -112 Z" fill="#1E293B"/>
      <g class="c-up">
        <g class="c-al" transform="translate(-38,-202) rotate(22)"><rect x="-10" y="0" width="20" height="78" rx="9" fill="${coat}"/><circle cx="0" cy="82" r="10" fill="#F4C7A1"/></g>
        <path d="M-40 -210 C-42 -218,42 -218,40 -210 L32 -110 L-32 -110 Z" fill="${coat}"/>
        <polygon points="-14,-214 14,-214 0,-164" fill="#FFFFFF"/>
        <g class="c-ar" transform="translate(38,-202) rotate(-52)"><rect x="-10" y="0" width="20" height="78" rx="9" fill="${coat}"/><circle cx="0" cy="82" r="10" fill="#F4C7A1"/></g>
        <rect x="-10" y="-238" width="20" height="28" rx="6" fill="#F4C7A1"/>
        <ellipse cx="0" cy="-264" rx="30" ry="34" fill="#F4C7A1"/>
        <path d="M-30 -268 C-32 -308,32 -308,30 -268 C18 -286,-16 -288,-30 -268 Z" fill="#1E293B"/>
        <!-- Expressive Brows -->
        <line x1="-17" y1="-275" x2="-5" y2="${mood === 'worried' ? '-279' : '-274'}" stroke="#0F172A" stroke-width="3.5" stroke-linecap="round"/>
        <line x1="5" y1="${mood === 'worried' ? '-279' : '-274'}" x2="17" y2="-275" stroke="#0F172A" stroke-width="3.5" stroke-linecap="round"/>
        <ellipse class="c-eye" cx="-10" cy="-264" rx="3.5" ry="4.4" fill="#0F172A"/>
        <ellipse class="c-eye" cx="10" cy="-264" rx="3.5" ry="4.4" fill="#0F172A"/>
        <path class="c-mouth" d="${mouthPath}" fill="${mood === 'shocked' ? '#7F1D1D' : 'none'}" stroke="#7F1D1D" stroke-width="4" stroke-linecap="round"/>
      </g>
    </g>
    ${label ? `<rect x="-86" y="16" width="172" height="30" rx="15" fill="#0F172A"/><text x="0" y="36" text-anchor="middle" font-size="14" font-weight="900" fill="#FFFFFF">${esc(label)}</text>` : ''}
  </g>`;
}

function gateSign(id, x, y, code, statusText, accent = '#F59E0B') {
  return `<g id="${id}" transform="translate(${x},${y})">
    <rect x="-195" y="-54" width="390" height="108" rx="14" fill="#0F172A" stroke="${accent}" stroke-width="5"/>
    <text x="-165" y="14" font-family="Impact,sans-serif" font-size="48" fill="${accent}">${esc(code)}</text>
    <text x="168" y="-6" text-anchor="end" font-size="18" font-weight="900" fill="#FFFFFF">${esc(statusText)}</text>
    <text x="168" y="24" text-anchor="end" font-size="14" font-weight="700" fill="#94A3B8">BOARDING INFO</text>
  </g>`;
}

function receiptCard(id, x, y, title, rows, totalStr, footnote = '*Illustrative traveler example') {
  const rowSvg = rows.map((r, i) => `
    <text x="-235" y="${-88 + i * 54}" font-family="Courier,monospace" font-size="24" font-weight="800" fill="#334155">${esc(r[0])}</text>
    <text x="235" y="${-88 + i * 54}" text-anchor="end" font-family="Courier,monospace" font-size="26" font-weight="900" fill="#DC2626">${esc(r[1])}</text>
  `).join('');
  return `<g id="${id}" transform="translate(${x},${y})">
    <rect x="-295" y="-235" width="590" height="470" rx="16" fill="#FFFFFF" stroke="#0F172A" stroke-width="5"/>
    <text x="0" y="-175" text-anchor="middle" font-family="Courier,monospace" font-size="26" font-weight="900" fill="#0F172A">${esc(title)}</text>
    <line x1="-245" y1="-148" x2="245" y2="-148" stroke="#94A3B8" stroke-dasharray="10 6" stroke-width="3"/>
    ${rowSvg}
    <line x1="-245" y1="120" x2="245" y2="120" stroke="#0F172A" stroke-width="4"/>
    <text x="-235" y="178" font-family="Courier,monospace" font-size="26" font-weight="900" fill="#0F172A">TOTAL</text>
    <text x="235" y="182" text-anchor="end" font-family="Impact,sans-serif" font-size="50" fill="#DC2626">${esc(totalStr)}</text>
    <text x="0" y="218" text-anchor="middle" font-size="16" font-weight="800" fill="#64748B">${esc(footnote)}</text>
  </g>`;
}

// ============================================================================
// SCENE VISUAL COMPOSITOR — ATMOSPHERIC WORLD FOR EVERY BEAT
// ============================================================================
function renderSceneVisual(sc) {
  const dur = sc.duration;
  const charAnim = `
    tl.to('.c-up', {y:-4, duration:1.3, yoyo:true, repeat:Math.max(2, Math.floor(${dur}/2.6)), ease:'sine.inOut'}, 0);
    tl.to('.c-ar', {rotation:-72, duration:0.9, yoyo:true, repeat:Math.max(2, Math.floor(${dur}/1.9)), ease:'sine.inOut'}, 0.2);
    tl.to('.c-eye', {scaleY:0.1, duration:0.08, yoyo:true, repeat:1, repeatDelay:2.1}, 0.8);`;

  switch (sc.type) {
    // ── ACT 01: HOOK ────────────────────────────────────────────────────────
    case 'dawn_terminal_hook':
      return {
        bg: '#1E3A5F',
        dark: true,
        hideHud: true,
        html: `<svg viewBox="0 0 1920 1080" style="position:absolute;inset:0;width:100%;height:100%;">
          ${airportWindowBackdrop('bg-h1', false)}
          ${gateSign('gs-1', 1520, 210, 'T4', 'TERMINAL 4 · 05:30 AM')}
          ${travelerChar('tr-1', 500, 815, '#2563EB', 'shocked', 1.12, false, true, 'BEFORE BOARDING')}
          <!-- Giant $47 Coffee & Water Trap Card -->
          <g id="trap-47" transform="translate(1240,510)">
            <rect x="-360" y="-175" width="720" height="350" rx="26" fill="rgba(15,23,42,0.92)" stroke="#F59E0B" stroke-width="5"/>
            <text x="0" y="-92" text-anchor="middle" font-size="25" font-weight="900" letter-spacing="3" fill="#38BDF8">WHY AIRPORTS COST YOU EXTRA</text>
            <text x="0" y="34" text-anchor="middle" font-family="Impact,sans-serif" font-size="148" fill="#F59E0B">+$47</text>
            <text x="0" y="116" text-anchor="middle" font-size="27" font-weight="900" fill="#FFFFFF">UNLESS YOU SKIP THIS TRAP</text>
          </g>
        </svg>`,
        js: `
          tl.from('#trap-47', {scale:0.75, opacity:0, duration:0.55, ease:'back.out(1.6)'}, 0.1)
            .to('#tr-1', {x:'+=70', duration:${dur}, ease:'power1.inOut'}, 0.2)
            ${charAnim}`
      };

    case 'rainy_tarmac_scene':
      return {
        bg: '#1E3A5F',
        dark: true,
        hideHud: true,
        html: `<svg viewBox="0 0 1920 1080" style="position:absolute;inset:0;width:100%;height:100%;">
          ${airportWindowBackdrop('bg-h2', false)}
          <!-- Rain Streaks Outside Window -->
          <g stroke="rgba(226,232,240,0.4)" stroke-width="3">
            <line x1="220" y1="90" x2="185" y2="210"/><line x1="490" y1="140" x2="455" y2="260"/>
            <line x1="810" y1="75" x2="775" y2="195"/><line x1="1180" y1="130" x2="1145" y2="250"/>
            <line x1="1640" y1="110" x2="1605" y2="230"/>
          </g>
          ${travelerChar('tr-2', 640, 815, '#1D4ED8', 'worried', 1.15, false, true, '05:30 AM TRAVELER')}
          <!-- $9 Water Bottle Spotlight -->
          <g id="bot-9" transform="translate(1320,515)">
            <rect x="-320" y="-190" width="640" height="380" rx="26" fill="rgba(255,255,255,0.95)" stroke="#EF4444" stroke-width="6"/>
            <!-- Water Bottle SVG -->
            <rect x="-210" y="-90" width="76" height="195" rx="18" fill="#BAE6FD" stroke="#0284C7" stroke-width="5"/>
            <rect x="-190" y="-120" width="36" height="32" rx="6" fill="#0284C7"/>
            <text x="80" y="-50" text-anchor="middle" font-size="24" font-weight="900" fill="#475569">PAST SECURITY WATER</text>
            <text x="80" y="62" text-anchor="middle" font-family="Impact,sans-serif" font-size="132" fill="#DC2626">$9.00</text>
            <text x="80" y="130" text-anchor="middle" font-size="20" font-weight="800" fill="#64748B">*ILLUSTRATIVE EXAMPLE</text>
          </g>
        </svg>`,
        js: `
          tl.from('#bot-9', {x:120, opacity:0, duration:0.6, ease:'back.out(1.5)'}, 0.2)
            ${charAnim}`
      };

    case 'terminal_blueprint_reveal':
      return {
        bg: '#0B1526',
        dark: true,
        html: `<svg viewBox="0 0 1920 1080" style="position:absolute;inset:0;width:100%;height:100%;">
          <rect width="1920" height="1080" fill="#0B1526"/>
          <!-- Blueprint grid -->
          <g stroke="rgba(56,189,248,0.12)" stroke-width="2">
            <line x1="0" y1="300" x2="1920" y2="300"/><line x1="0" y1="540" x2="1920" y2="540"/><line x1="0" y1="780" x2="1920" y2="780"/>
            <line x1="480" y1="180" x2="480" y2="900"/><line x1="960" y1="180" x2="960" y2="900"/><line x1="1440" y1="180" x2="1440" y2="900"/>
          </g>
          <g id="bp-cas" transform="translate(960,520)">
            <rect x="-660" y="-210" width="1320" height="420" rx="28" fill="#13243B" stroke="#F59E0B" stroke-width="6"/>
            <text x="0" y="-110" text-anchor="middle" font-size="26" font-weight="900" letter-spacing="4" fill="#38BDF8">ARCHITECTURAL SECRET</text>
            <text x="0" y="18" text-anchor="middle" font-family="Impact,sans-serif" font-size="78" fill="#F59E0B">PSYCHOLOGICAL CASINOS</text>
            <text x="0" y="114" text-anchor="middle" font-size="29" font-weight="800" fill="#FFFFFF">Designed to make spending feel automatic between Curb &amp; Gate</text>
          </g>
        </svg>`,
        js: `tl.from('#bp-cas', {scale:0.78, opacity:0, duration:0.65, ease:'back.out(1.6)'}, 0.15)`
      };

    // ── ACT 02: VERIFIED ACI DATA ───────────────────────────────────────────
    case 'aci_revenue_split':
      return {
        bg: '#F4F8FB',
        html: `<svg viewBox="0 0 1920 1080" style="position:absolute;inset:0;width:100%;height:100%;">
          ${airportWindowBackdrop('bg-aci', true)}
          <g id="aci-c" transform="translate(960,520)">
            <rect x="-660" y="-235" width="1320" height="470" rx="28" fill="#FFFFFF" stroke="#005DAA" stroke-width="5"/>
            <g transform="translate(-310,0)">
              <circle r="155" fill="none" stroke="#E2E8F0" stroke-width="46"/>
              <circle id="aci-arc" r="155" fill="none" stroke="#EF4444" stroke-width="46" stroke-dasharray="389 974" transform="rotate(-90)"/>
              <text y="16" text-anchor="middle" font-family="Impact,sans-serif" font-size="68" fill="#0F172A">36–40%</text>
            </g>
            <g transform="translate(220,-10)">
              <text x="0" y="-85" text-anchor="middle" font-size="24" font-weight="900" fill="#005DAA">AIRPORTS COUNCIL INTERNATIONAL</text>
              <text x="0" y="-12" text-anchor="middle" font-family="Impact,sans-serif" font-size="54" fill="#0F172A">NON-AERONAUTICAL</text>
              <text x="0" y="54" text-anchor="middle" font-family="Impact,sans-serif" font-size="54" fill="#EF4444">PASSENGER SPEND</text>
              <text x="0" y="128" text-anchor="middle" font-size="22" font-weight="800" fill="#475569">Up to ~46–50% at major commercial hubs</text>
            </g>
          </g>
        </svg>`,
        js: `
          tl.from('#aci-c', {y:60, opacity:0, duration:0.6}, 0.15)
            .from('#aci-arc', {strokeDashoffset:974, duration:1.1, ease:'power3.out'}, 0.35)`
      };

    case 'aci_breakdown_bars': {
      const slices = [
        { l: 'Car Parking', p: '24.1%', w: 482, col: '#EF4444' },
        { l: 'Retail / Duty-Free', p: '23.1%', w: 462, col: '#005DAA' },
        { l: 'Property & Rent', p: '15.8%', w: 316, col: '#F59E0B' },
        { l: 'Food & Beverage', p: '6.3%', w: 126, col: '#10B981' },
      ];
      const rows = slices.map((s, i) => `
        <g transform="translate(460,${340 + i * 118})">
          <text x="-20" y="10" text-anchor="end" font-size="26" font-weight="900" fill="#0F172A">${s.l}</text>
          <rect x="0" y="-24" width="900" height="48" rx="14" fill="#E2E8F0"/>
          <rect class="aci-b" x="0" y="-24" width="${s.w * 1.7}" height="48" rx="14" fill="${s.col}"/>
          <text x="${s.w * 1.7 + 22}" y="11" font-family="Impact,sans-serif" font-size="36" fill="${s.col}">${s.p}</text>
        </g>`).join('');
      return {
        bg: '#FBF8F1',
        html: `<svg viewBox="0 0 1920 1080" style="position:absolute;inset:0;width:100%;height:100%;">
          <rect x="130" y="235" width="1660" height="600" rx="28" fill="#FFFFFF" stroke="#CBD5E1" stroke-width="4"/>
          ${rows}
          <text x="960" y="805" text-anchor="middle" font-size="19" font-weight="800" fill="#64748B">SOURCE: ACI WORLD GLOBAL NON-AERONAUTICAL REVENUE MIX (+30.7% OTHER: ADS, LOUNGES, RENTALS)</text>
        </svg>`,
        js: `tl.from('.aci-b', {scaleX:0, transformOrigin:'left center', stagger:0.22, duration:0.7, ease:'power3.out'}, 0.2)`
      };
    }

    case 'mag_contract_vault':
    case 'mag_squeeze_breakdown':
      return {
        bg: sc.type === 'mag_squeeze_breakdown' ? '#0B1526' : '#EFF6FF',
        dark: sc.type === 'mag_squeeze_breakdown',
        html: `<svg viewBox="0 0 1920 1080" style="position:absolute;inset:0;width:100%;height:100%;">
          <g id="mag-c" transform="translate(960,520)">
            <rect x="-640" y="-230" width="1280" height="460" rx="28" fill="${sc.type === 'mag_squeeze_breakdown' ? '#13243B' : '#FFFFFF'}" stroke="#F59E0B" stroke-width="6"/>
            <text x="0" y="-128" text-anchor="middle" font-size="25" font-weight="900" fill="#F59E0B">AIRPORT CONCESSION CONTRACT MECHANISM</text>
            <text x="0" y="-22" text-anchor="middle" font-family="Impact,sans-serif" font-size="76" fill="${sc.type === 'mag_squeeze_breakdown' ? '#FFFFFF' : '#0F172A'}">MINIMUM ANNUAL GUARANTEE</text>
            <text x="0" y="54" text-anchor="middle" font-size="28" font-weight="800" fill="${sc.type === 'mag_squeeze_breakdown' ? '#38BDF8' : '#005DAA'}">Fixed Minimum Floor + % of Gross Revenue + Security Logistics</text>
            <text x="0" y="128" text-anchor="middle" font-size="23" font-weight="700" fill="${sc.type === 'mag_squeeze_breakdown' ? '#CBD5E1' : '#475569'}">Operators charge higher prices just to stay profitable inside secure zones</text>
          </g>
        </svg>`,
        js: `tl.from('#mag-c', {scale:0.8, opacity:0, duration:0.6, ease:'back.out(1.5)'}, 0.15)`
      };

    case 'loop_4step_overview':
      return {
        bg: '#F4F8FB',
        html: `<svg viewBox="0 0 1920 1080" style="position:absolute;inset:0;width:100%;height:100%;">
          ${airportWindowBackdrop('bg-lp', true)}
          <g class="lp-s" transform="translate(330,520)"><rect x="-175" y="-140" width="350" height="280" rx="22" fill="#FFFFFF" stroke="#EF4444" stroke-width="5"/><text x="0" y="-30" text-anchor="middle" font-family="Impact,sans-serif" font-size="46" fill="#EF4444">1. ORDEAL</text><text x="0" y="34" text-anchor="middle" font-size="22" font-weight="800" fill="#334155">Checkpoint Stress</text></g>
          <g class="lp-s" transform="translate(750,520)"><rect x="-175" y="-140" width="350" height="280" rx="22" fill="#FFFFFF" stroke="#F59E0B" stroke-width="5"/><text x="0" y="-30" text-anchor="middle" font-family="Impact,sans-serif" font-size="46" fill="#F59E0B">2. RELEASE</text><text x="0" y="34" text-anchor="middle" font-size="22" font-weight="800" fill="#334155">2700K Warm Relief</text></g>
          <g class="lp-s" transform="translate(1170,520)"><rect x="-175" y="-140" width="350" height="280" rx="22" fill="#FFFFFF" stroke="#005DAA" stroke-width="5"/><text x="0" y="-30" text-anchor="middle" font-family="Impact,sans-serif" font-size="46" fill="#005DAA">3. MAZE</text><text x="0" y="34" text-anchor="middle" font-size="22" font-weight="800" fill="#334155">Curved Gruen Path</text></g>
          <g class="lp-s" transform="translate(1590,520)"><rect x="-175" y="-140" width="350" height="280" rx="22" fill="#0F172A" stroke="#10B981" stroke-width="5"/><text x="0" y="-30" text-anchor="middle" font-family="Impact,sans-serif" font-size="46" fill="#10B981">4. YIELD</text><text x="0" y="34" text-anchor="middle" font-size="22" font-weight="800" fill="#FFFFFF">Unplanned Spend</text></g>
        </svg>`,
        js: `tl.from('.lp-s', {y:60, opacity:0, stagger:0.22, duration:0.55, ease:'back.out(1.6)'}, 0.15)`
      };

    // ── ACT 03: TRAP 1 SECURITY STRESS TO 2700K WARM REBOUND ────────────────
    case 'tsa_harsh_lights':
    case 'autonomy_drain_meter':
      return {
        bg: '#E0F2FE',
        html: `<svg viewBox="0 0 1920 1080" style="position:absolute;inset:0;width:100%;height:100%;">
          <!-- Harsh 6000K Fluorescent Overhead Beams -->
          <rect x="0" y="0" width="1920" height="1080" fill="#EFF6FF"/>
          <rect x="260" y="135" width="420" height="24" rx="12" fill="#FFFFFF" stroke="#38BDF8" stroke-width="4"/>
          <rect x="1240" y="135" width="420" height="24" rx="12" fill="#FFFFFF" stroke="#38BDF8" stroke-width="4"/>
          <rect x="0" y="750" width="1920" height="330" fill="#CBD5E1"/>
          <!-- X-Ray Scanner Tunnel -->
          <g transform="translate(1240,595)">
            <rect x="-320" y="10" width="640" height="135" rx="12" fill="#334155"/>
            <rect x="-150" y="-120" width="300" height="145" rx="14" fill="#1E293B" stroke="#38BDF8" stroke-width="5"/>
            <text x="0" y="-42" text-anchor="middle" font-size="24" font-weight="900" fill="#38BDF8">SECURITY LANE</text>
            <rect id="tray-mv" x="-260" y="-22" width="110" height="36" rx="6" fill="#94A3B8"/>
          </g>
          ${travelerChar('tr-sec', 470, 775, '#475569', 'worried', 1.12, false, false, 'HIGH CORTISOL')}
        </svg>`,
        js: `
          tl.to('#tray-mv', {x:260, duration:${dur}-0.5, ease:'linear'}, 0.2)
            ${charAnim}`
      };

    case 'warm_2700k_transition':
    case 'treat_mindset_coffee':
    case 'budget_guard_drop':
      return {
        bg: '#FFFBEB',
        html: `<svg viewBox="0 0 1920 1080" style="position:absolute;inset:0;width:100%;height:100%;">
          ${airportWindowBackdrop('bg-warm', true)}
          <!-- Warm 2700K Cafe Spotlights -->
          <polygon points="960,160 660,760 1260,760" fill="#FDE047" opacity="0.22"/>
          <polygon points="1450,160 1180,760 1720,760" fill="#FDE047" opacity="0.20"/>
          ${travelerChar('tr-w', 520, 815, '#2563EB', 'happy', 1.12, false, true, 'DOPAMINE REBOUND')}
          <g id="w-card" transform="translate(1320,515)">
            <rect x="-340" y="-190" width="680" height="380" rx="28" fill="#FFFFFF" stroke="#F59E0B" stroke-width="6"/>
            <text x="0" y="-102" text-anchor="middle" font-size="24" font-weight="900" fill="#B45309">2,700K AMBER SPOTLIGHT SHIFT</text>
            <text x="0" y="10" text-anchor="middle" font-family="Impact,sans-serif" font-size="78" fill="#0F172A">"I EARNED THIS"</text>
            <text x="0" y="96" text-anchor="middle" font-size="25" font-weight="800" fill="#475569">Mehrabian-Russell shift drops price guard</text>
          </g>
        </svg>`,
        js: `
          tl.from('#w-card', {y:50, opacity:0, duration:0.6, ease:'back.out(1.5)'}, 0.2)
            ${charAnim}`
      };

    // ── ACT 04: TRAP 2 CURVED GRUEN TRANSFER ────────────────────────────────
    case 'straight_vs_curved_hall':
    case 'duty_free_chute':
    case 'gruen_transfer_diagram':
    case 'retail_exposure_40pct':
    case 'right_hand_bias_aisle':
      return {
        bg: '#FBF8F1',
        html: `<svg viewBox="0 0 1920 1080" style="position:absolute;inset:0;width:100%;height:100%;">
          <g transform="translate(460,520)">
            <rect x="-320" y="-220" width="640" height="440" rx="26" fill="#FFFFFF" stroke="#94A3B8" stroke-width="5"/>
            <text x="0" y="-155" text-anchor="middle" font-size="26" font-weight="900" fill="#475569">STRAIGHT CORRIDOR (IGNORED)</text>
            <line x1="-220" y1="20" x2="220" y2="20" stroke="#005DAA" stroke-width="18" stroke-linecap="round"/>
            <polygon points="220,0 265,20 220,40" fill="#005DAA"/>
            <text x="0" y="130" text-anchor="middle" font-size="23" font-weight="800" fill="#64748B">Fast Goal-Oriented Walking → Walk Straight Past Shops</text>
          </g>
          <g id="cv-box" transform="translate(1390,520)">
            <rect x="-390" y="-220" width="780" height="440" rx="26" fill="#FFFFFF" stroke="#E31837" stroke-width="6"/>
            <text x="0" y="-155" text-anchor="middle" font-size="26" font-weight="900" fill="#E31837">CURVED DUTY-FREE CHUTE (GRUEN TRANSFER)</text>
            <path d="M-290 60 C-180 -90, -40 -90, 0 20 C40 120, 180 120, 290 -30" fill="none" stroke="#F59E0B" stroke-width="24" stroke-linecap="round"/>
            <circle cx="-120" cy="-35" r="24" fill="#E31837"/><text x="-120" y="-28" text-anchor="middle" font-size="14" font-weight="900" fill="#FFF">SHOP</text>
            <circle cx="120" cy="65" r="24" fill="#005DAA"/><text x="120" y="72" text-anchor="middle" font-size="14" font-weight="900" fill="#FFF">BAR</text>
            <text x="0" y="148" text-anchor="middle" font-size="25" font-weight="900" fill="#0F172A">UP TO +40% MORE STOREFRONT EXPOSURE</text>
          </g>
        </svg>`,
        js: `tl.from('#cv-box', {x:120, opacity:0, duration:0.65, ease:'back.out(1.5)'}, 0.2)`
      };

    // ── ACT 05: DELETED CLOCKS & GOLDEN HOUR ────────────────────────────────
    case 'missing_clocks_wall':
    case 'non_place_psychology':
    case 'golden_hour_window':
    case 'dwell_spend_correlation':
      return {
        bg: '#0B1526',
        dark: true,
        html: `<svg viewBox="0 0 1920 1080" style="position:absolute;inset:0;width:100%;height:100%;">
          ${airportWindowBackdrop('bg-tm', false)}
          <g id="no-clk" transform="translate(560,520)">
            <circle r="185" fill="rgba(15,23,42,0.88)" stroke="#F59E0B" stroke-width="8" stroke-dasharray="22 14"/>
            <line x1="-110" y1="-110" x2="110" y2="110" stroke="#EF4444" stroke-width="14" stroke-linecap="round"/>
            <text y="16" text-anchor="middle" font-family="Impact,sans-serif" font-size="48" fill="#FFFFFF">ZERO CLOCKS</text>
          </g>
          <g id="gh-card" transform="translate(1320,520)">
            <rect x="-350" y="-195" width="700" height="390" rx="26" fill="rgba(15,23,42,0.94)" stroke="#38BDF8" stroke-width="5"/>
            <text x="0" y="-110" text-anchor="middle" font-size="24" font-weight="900" fill="#38BDF8">THE POST-SECURITY "GOLDEN HOUR"</text>
            <text x="0" y="16" text-anchor="middle" font-family="Impact,sans-serif" font-size="78" fill="#F59E0B">+10% DWELL TIME</text>
            <text x="0" y="96" text-anchor="middle" font-size="32" font-weight="900" fill="#10B981">≈ +5% RETAIL SPEND</text>
            <text x="0" y="148" text-anchor="middle" font-size="20" font-weight="700" fill="#CBD5E1">Late gate displays keep flyers lingering in retail plazas</text>
          </g>
        </svg>`,
        js: `
          tl.from('#no-clk', {scale:0.5, opacity:0, duration:0.6, ease:'back.out(1.6)'}, 0.15)
            .from('#gh-card', {x:110, opacity:0, duration:0.6, ease:'power3.out'}, 0.4)`
      };

    // ── ACT 06: CAPTIVE WATER & $47 ILLUSTRATIVE RECEIPT ────────────────────
    case 'liquid_ban_monopoly':
    case 'illustrative_47_receipt':
    case 'fountain_hidden_trick':
      return {
        bg: '#0B1526',
        dark: true,
        html: `<svg viewBox="0 0 1920 1080" style="position:absolute;inset:0;width:100%;height:100%;">
          <radialGradient id="rc-g" cx="50%" cy="50%" r="55%"><stop offset="0%" stop-color="#1E3A8A" stop-opacity="0.5"/><stop offset="100%" stop-color="#0B1526" stop-opacity="0"/></radialGradient>
          <rect width="1920" height="1080" fill="url(#rc-g)"/>
          ${receiptCard('rc-47', 650, 525, 'TERMINAL CONCOURSE RECEIPT*', [['1x Smart Water (700ml)', '$9.00'], ['1x Pre-Pack Sandwich', '$18.00'], ['1x Iced Oat Latte', '$7.00'], ['1x Trail Snack Bag', '$13.00']], '$47.00', '*ILLUSTRATIVE MORNING TRAVELER EXAMPLE')}
          <g id="wal-note" transform="translate(1390,525)">
            <rect x="-270" y="-175" width="540" height="350" rx="24" fill="#13243B" stroke="#F59E0B" stroke-width="5"/>
            <text x="0" y="-85" text-anchor="middle" font-size="25" font-weight="900" fill="#F59E0B">WALLED CAPTIVE ISLAND</text>
            <text x="0" y="10" text-anchor="middle" font-family="Impact,sans-serif" font-size="88" fill="#FFFFFF">3× PRICE</text>
            <text x="0" y="96" text-anchor="middle" font-size="23" font-weight="800" fill="#CBD5E1">Outside $1 water is dumped at TSA</text>
            <text x="0" y="134" text-anchor="middle" font-size="23" font-weight="800" fill="#38BDF8">Refill fountains hide near restrooms</text>
          </g>
        </svg>`,
        js: `
          tl.from('#rc-47', {y:110, opacity:0, duration:0.65, ease:'power3.out'}, 0.15)
            .from('#wal-note', {scale:0.75, opacity:0, duration:0.6, ease:'back.out(1.6)'}, 0.45)`
      };

    // ── ACT 07: EXPENSE ACCOUNTS & ANCHORING ────────────────────────────────
    case 'business_vs_leisure_flyer':
    case 'anchor_decoy_menu':
    case 'duty_free_illusion':
    case 'vacation_mode_wallet':
      return {
        bg: '#F4F8FB',
        html: `<svg viewBox="0 0 1920 1080" style="position:absolute;inset:0;width:100%;height:100%;">
          ${airportWindowBackdrop('bg-anc', true)}
          ${travelerChar('anc-b', 430, 815, '#0F172A', 'happy', 1.12, false, true, 'EXPENSE CARD')}
          ${travelerChar('anc-l', 1490, 815, '#2563EB', 'worried', 1.12, true, true, 'VACATION WALLET')}
          <g id="anc-mid" transform="translate(960,515)">
            <rect x="-320" y="-200" width="640" height="400" rx="26" fill="#FFFFFF" stroke="#005DAA" stroke-width="5"/>
            <text x="0" y="-120" text-anchor="middle" font-size="24" font-weight="900" fill="#005DAA">PRICE ANCHORING EFFECT</text>
            <text x="0" y="-18" text-anchor="middle" font-family="Impact,sans-serif" font-size="68" fill="#13243B">$300 COLOGNE</text>
            <text x="0" y="54" text-anchor="middle" font-size="28" font-weight="900" fill="#E31837">makes a $22 pillow look "cheap"</text>
            <text x="0" y="130" text-anchor="middle" font-size="22" font-weight="700" fill="#475569">Mental accounting switches off inside terminals</text>
          </g>
        </svg>`,
        js: `
          tl.from('#anc-mid', {scale:0.75, opacity:0, duration:0.6, ease:'back.out(1.5)'}, 0.2)
            ${charAnim}`
      };

    // ── ACT 08: PARKING 24.1% & MOVING WALKWAYS ─────────────────────────────
    case 'parking_24pct_giant':
    case 'curb_drop_economics':
      return {
        bg: '#EFF6FF',
        html: `<svg viewBox="0 0 1920 1080" style="position:absolute;inset:0;width:100%;height:100%;">
          <g id="pk-l" transform="translate(530,535)">
            <rect x="-350" y="-215" width="700" height="430" rx="26" fill="#FFFFFF" stroke="#005DAA" stroke-width="5"/>
            <text x="0" y="-125" text-anchor="middle" font-size="26" font-weight="900" fill="#005DAA">BUDGET FLIGHT TICKET*</text>
            <text x="0" y="18" text-anchor="middle" font-family="Impact,sans-serif" font-size="136" fill="#10B981">$99</text>
            <text x="0" y="122" text-anchor="middle" font-size="24" font-weight="800" fill="#475569">Airlines fight fiercely for seat share</text>
          </g>
          <g id="pk-r" transform="translate(1390,535)">
            <rect x="-350" y="-215" width="700" height="430" rx="26" fill="#FFFFFF" stroke="#EF4444" stroke-width="6"/>
            <text x="0" y="-125" text-anchor="middle" font-size="26" font-weight="900" fill="#EF4444">4-DAY TERMINAL GARAGE*</text>
            <text x="0" y="18" text-anchor="middle" font-family="Impact,sans-serif" font-size="136" fill="#DC2626">$140</text>
            <text x="0" y="122" text-anchor="middle" font-size="24" font-weight="900" fill="#13243B">ACI #1 Non-Aero Slice: 24.1% Parking</text>
          </g>
        </svg>`,
        js: `
          tl.from('#pk-l', {x:-140, opacity:0, duration:0.6}, 0.15)
            .from('#pk-r', {x:140, opacity:0, duration:0.6, ease:'back.out(1.5)'}, 0.4)`
      };

    case 'walkway_cafe_spill':
    case 'sparse_seating_trick':
      return {
        bg: '#FBF8F1',
        html: `<svg viewBox="0 0 1920 1080" style="position:absolute;inset:0;width:100%;height:100%;">
          ${airportWindowBackdrop('bg-wk', true)}
          <!-- Moving Walkway Belt -->
          <rect x="140" y="705" width="960" height="58" rx="12" fill="#334155" stroke="#0F172A" stroke-width="4"/>
          <path d="M220 734 L1020 734" stroke="#F59E0B" stroke-width="6" stroke-dasharray="28 22"/>
          ${travelerChar('wk-tr', 340, 725, '#2563EB', 'worried', 0.96, false, true, 'END OF WALKWAY')}
          <!-- Glowing Cafe Booth -->
          <g transform="translate(1430,570)">
            <rect x="-280" y="-175" width="560" height="350" rx="24" fill="#FFFFFF" stroke="#F59E0B" stroke-width="6"/>
            <text x="0" y="-92" text-anchor="middle" font-size="26" font-weight="900" fill="#B45309">CAFE WITH OUTLETS</text>
            <text x="0" y="8" text-anchor="middle" font-family="Impact,sans-serif" font-size="68" fill="#13243B">$14 BOOTH SEAT</text>
            <text x="0" y="92" text-anchor="middle" font-size="22" font-weight="800" fill="#475569">Tight gate rows push tired flyers inside</text>
          </g>
        </svg>`,
        js: `
          tl.to('#wk-tr', {x:760, duration:${dur}-0.5, ease:'power1.inOut'}, 0.2)
            ${charAnim}`
      };

    // ── ACT 09: FX KIOSKS, FOMO & 7 TRAPS SUMMARY ───────────────────────────
    case 'fx_kiosk_spread':
    case 'lounge_pass_fomo':
      return {
        bg: '#FEF2F2',
        html: `<svg viewBox="0 0 1920 1080" style="position:absolute;inset:0;width:100%;height:100%;">
          <g id="fx-box" transform="translate(960,535)">
            <rect x="-640" y="-235" width="1280" height="470" rx="28" fill="#FFFFFF" stroke="#EF4444" stroke-width="6"/>
            <text x="0" y="-135" text-anchor="middle" font-size="26" font-weight="900" fill="#EF4444">${sc.type === 'fx_kiosk_spread' ? 'ZERO COMMISSION ILLUSION' : 'FOMO GATE UPSELL'}</text>
            <text x="0" y="-6" text-anchor="middle" font-family="Impact,sans-serif" font-size="88" fill="#13243B">${sc.type === 'fx_kiosk_spread' ? '7%–12% HIDDEN SPREAD' : '$59 LOUNGE PASS'}</text>
            <text x="0" y="102" text-anchor="middle" font-size="28" font-weight="800" fill="#475569">${sc.type === 'fx_kiosk_spread' ? 'Airport FX kiosks bury steep spreads inside exchange rates' : 'Panic upsells hit when boarding gates get loud and crowded'}</text>
          </g>
        </svg>`,
        js: `tl.from('#fx-box', {scale:0.78, opacity:0, duration:0.6, ease:'back.out(1.5)'}, 0.15)`
      };

    case 'seven_traps_summary_grid': {
      const traps = ['1. Lighting Flip', '2. Curved Maze', '3. Zero Clocks', '4. Captive Water', '5. Anchor Decoys', '6. Parking + Walkways', '7. FX & FOMO'];
      const pills = traps.map((t, i) => {
        const px = 380 + (i % 4) * 385;
        const py = 435 + Math.floor(i / 4) * 210;
        return `<g class="tp-g" transform="translate(${i >= 4 ? px + 190 : px},${py})">
          <rect x="-175" y="-68" width="350" height="136" rx="20" fill="#FFFFFF" stroke="#005DAA" stroke-width="4"/>
          <text x="0" y="10" text-anchor="middle" font-size="24" font-weight="900" fill="#13243B">${t}</text>
        </g>`;
      }).join('');
      return {
        bg: '#EFF6FF',
        html: `<svg viewBox="0 0 1920 1080" style="position:absolute;inset:0;width:100%;height:100%;">${pills}</svg>`,
        js: `tl.from('.tp-g', {y:50, opacity:0, stagger:0.11, duration:0.45, ease:'back.out(1.6)'}, 0.15)`
      };
    }

    // ── ACT 10: COUNTER-PLAYBOOK & OUTRO ────────────────────────────────────
    case 'counter_playbook_1_3':
    case 'empty_bottle_and_snacks':
    case 'offsite_transit_and_lounge':
      return {
        bg: '#F0FDF4',
        html: `<svg viewBox="0 0 1920 1080" style="position:absolute;inset:0;width:100%;height:100%;">
          <g class="pb-c" transform="translate(380,535)">
            <rect x="-220" y="-205" width="440" height="410" rx="26" fill="#FFFFFF" stroke="#10B981" stroke-width="5"/>
            <text x="0" y="-110" text-anchor="middle" font-family="Impact,sans-serif" font-size="70" fill="#10B981">01</text>
            <text x="0" y="-20" text-anchor="middle" font-size="28" font-weight="900" fill="#13243B">EMPTY BOTTLE</text>
            <text x="0" y="45" text-anchor="middle" font-size="22" font-weight="700" fill="#475569">Fill free after TSA</text>
            <text x="0" y="82" text-anchor="middle" font-size="22" font-weight="700" fill="#475569">+ Pack solid snacks</text>
          </g>
          <g class="pb-c" transform="translate(960,535)">
            <rect x="-220" y="-205" width="440" height="410" rx="26" fill="#FFFFFF" stroke="#005DAA" stroke-width="5"/>
            <text x="0" y="-110" text-anchor="middle" font-family="Impact,sans-serif" font-size="70" fill="#005DAA">02</text>
            <text x="0" y="-20" text-anchor="middle" font-size="28" font-weight="900" fill="#13243B">USE AIRLINE APP</text>
            <text x="0" y="45" text-anchor="middle" font-size="22" font-weight="700" fill="#475569">Skip retail plazas &amp;</text>
            <text x="0" y="82" text-anchor="middle" font-size="22" font-weight="700" fill="#475569">delayed terminal boards</text>
          </g>
          <g class="pb-c" transform="translate(1540,535)">
            <rect x="-220" y="-205" width="440" height="410" rx="26" fill="#FFFFFF" stroke="#F59E0B" stroke-width="5"/>
            <text x="0" y="-110" text-anchor="middle" font-family="Impact,sans-serif" font-size="70" fill="#F59E0B">03</text>
            <text x="0" y="-20" text-anchor="middle" font-size="28" font-weight="900" fill="#13243B">RAIL &amp; LOCAL ATM</text>
            <text x="0" y="45" text-anchor="middle" font-size="22" font-weight="700" fill="#475569">Beat 24.1% parking &amp;</text>
            <text x="0" y="82" text-anchor="middle" font-size="22" font-weight="700" fill="#475569">avoid FX kiosk spreads</text>
          </g>
        </svg>`,
        js: `tl.from('.pb-c', {y:60, opacity:0, stagger:0.2, duration:0.55, ease:'back.out(1.6)'}, 0.15)`
      };

    case 'happy_traveler_boarding':
      return {
        bg: '#F0FDF4',
        html: `<svg viewBox="0 0 1920 1080" style="position:absolute;inset:0;width:100%;height:100%;">
          ${airportWindowBackdrop('bg-hap', true)}
          ${travelerChar('tr-win', 560, 815, '#10B981', 'happy', 1.15, false, true, 'SMART FLYER')}
          <g id="win-b" transform="translate(1320,520)">
            <rect x="-350" y="-185" width="700" height="370" rx="28" fill="#13243B" stroke="#10B981" stroke-width="6"/>
            <text x="0" y="-82" text-anchor="middle" font-size="26" font-weight="900" fill="#38BDF8">5 MINUTES OF PREP</text>
            <text x="0" y="34" text-anchor="middle" font-family="Impact,sans-serif" font-size="112" fill="#10B981">+$47 SAVED</text>
            <text x="0" y="114" text-anchor="middle" font-size="24" font-weight="800" fill="#FFFFFF">Every trip — without feeling deprived</text>
          </g>
        </svg>`,
        js: `
          tl.from('#win-b', {scale:0.75, opacity:0, duration:0.6, ease:'back.out(1.6)'}, 0.2)
            ${charAnim}`
      };

    case 'bd_comment_question_outro':
    default:
      return {
        bg: '#FBF8F1',
        hideHud: true,
        html: `<svg viewBox="0 0 1920 1080" style="position:absolute;inset:0;width:100%;height:100%;">
          <g transform="translate(960,185)">
            <rect x="-460" y="-56" width="920" height="112" rx="24" fill="#13243B"/>
            <text x="0" y="14" text-anchor="middle" font-family="Impact,sans-serif" font-size="48" letter-spacing="2" fill="#F59E0B">WHAT WAS YOUR WORST AIRPORT RECEIPT?</text>
          </g>
          <g id="es-l" transform="translate(500,565)">
            <rect x="-320" y="-180" width="640" height="360" rx="24" fill="#FFFFFF" stroke="#005DAA" stroke-width="6" stroke-dasharray="18 10"/>
            <text x="0" y="-18" text-anchor="middle" font-size="24" font-weight="900" fill="#005DAA">WATCH NEXT</text>
            <text x="0" y="34" text-anchor="middle" font-size="27" font-weight="900" fill="#13243B">Why Costco Charges $65 Before You Shop</text>
          </g>
          <g id="es-r" transform="translate(1420,565)">
            <rect x="-320" y="-180" width="640" height="360" rx="24" fill="#FFFFFF" stroke="#E31837" stroke-width="6" stroke-dasharray="18 10"/>
            <text x="0" y="-18" text-anchor="middle" font-size="24" font-weight="900" fill="#E31837">COMMENT BELOW</text>
            <text x="0" y="34" text-anchor="middle" font-size="27" font-weight="900" fill="#13243B">Business Decode Psychology</text>
          </g>
          <g id="es-sub" transform="translate(960,565)">
            <circle r="102" fill="#E31837"/><text y="12" text-anchor="middle" font-family="Impact,sans-serif" font-size="34" fill="#FFFFFF">SUBSCRIBE</text>
          </g>
        </svg>`,
        js: `
          tl.from('#es-l, #es-r', {scale:0.86, opacity:0, stagger:0.2, duration:0.55}, 0.25)
            .from('#es-sub', {scale:0, duration:0.5, ease:'back.out(1.8)'}, 0.45)`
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
  const pillBg = isDark ? 'rgba(255,255,255,0.14)' : '#13243B';
  const pillText = isDark ? '#F59E0B' : '#FFFFFF';
  const caps = splitCaptionChunks(sc.narration, sc.voice_start, sc.voice_end, sc.start);

  const capHtml = caps.map((c, idx) =>
    `<div id="cap-${idx}" style="position:absolute;left:50%;bottom:44px;transform:translateX(-50%);max-width:1460px;padding:15px 34px;border-radius:18px;background:rgba(15,23,42,0.92);color:#FFFFFF;font-family:Arial,sans-serif;font-size:31px;font-weight:800;line-height:1.28;text-align:center;opacity:0;box-shadow:0 10px 28px rgba(0,0,0,0.25);">${esc(c.txt)}</div>`
  ).join('');

  const capJs = caps.map((c, idx) => `
    tl.to('#cap-${idx}', {opacity:1, duration:0.14}, ${c.t0.toFixed(2)});
    tl.to('#cap-${idx}', {opacity:0, duration:0.14}, ${Math.max(c.t0 + 0.16, c.t1 - 0.14).toFixed(2)});`
  ).join('');

  return `<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8"/>
  <style>*{box-sizing:border-box;margin:0;padding:0;}html,body{width:1920px;height:1080px;overflow:hidden;background:${vis.bg};font-family:Arial,Helvetica,sans-serif;}svg{overflow:visible;}</style>
  <script src="./gsap.min.js"></script>
</head>
<body>
  <div id="root" data-composition-id="scene" data-start="0" data-duration="${dur}" data-width="1920" data-height="1080" style="position:relative;width:1920px;height:1080px;overflow:hidden;background:${vis.bg};">
    <div id="cam" style="position:absolute;inset:0;width:1920px;height:1080px;">${vis.html}</div>
    ${vis.hideHud ? '' : `
      <div style="position:absolute;top:38px;left:64px;display:flex;align-items:center;gap:18px;">
        <div style="padding:10px 22px;border-radius:999px;background:${pillBg};color:${pillText};font-size:18px;font-weight:900;letter-spacing:2px;">${esc(sc.ch)}</div>
        <div style="font-size:34px;font-weight:900;color:${titleColor};text-shadow:${isDark ? '0 2px 10px rgba(0,0,0,0.6)' : 'none'};">${esc(sc.title)}</div>
      </div>
      <div style="position:absolute;top:42px;right:64px;padding:8px 18px;border-radius:999px;background:${isDark ? 'rgba(245,158,11,0.18)' : '#FFFFFF'};border:2px solid ${isDark ? '#F59E0B' : '#CBD5E1'};color:${isDark ? '#F59E0B' : '#13243B'};font-size:16px;font-weight:900;letter-spacing:2px;">BUSINESS DECODE</div>
    `}
    ${capHtml}
  </div>
  <script>
    const tl = gsap.timeline({ paused: true });
    tl.to('#cam', { scale: 1.02, duration: ${dur}, ease: 'none' }, 0);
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

  execFileSync('node', [HF_BIN, 'render', hfDir, '--output', rawMp4, '--fps', '30', '--quality', 'high', '--low-memory-mode'], { stdio: 'inherit', timeout: 240000 });
  execFileSync(FFMPEG_BIN, [
    '-y', '-i', rawMp4,
    '-vf', 'fps=30,scale=1920:1080:flags=lanczos,tpad=stop_mode=clone:stop_duration=1',
    '-frames:v', String(sc.durationInFrames),
    '-c:v', 'libx264', '-preset', 'medium', '-crf', '18', '-pix_fmt', 'yuv420p', '-an',
    outMp4,
  ], { stdio: 'pipe', timeout: 120000 });

  fs.rmSync(hfDir, { recursive: true, force: true });
  if (fs.existsSync(rawMp4)) fs.rmSync(rawMp4, { force: true });
}

function renderThumbnail() {
  const hfDir = path.join(OUT_DIR, 'hf_thumb');
  const rawMp4 = path.join(OUT_DIR, 'thumb_raw.mp4');
  fs.mkdirSync(hfDir, { recursive: true });
  fs.copyFileSync(GSAP_JS, path.join(hfDir, 'gsap.min.js'));
  const html = `<!DOCTYPE html>
<html><head><meta charset="utf-8"/><style>*{margin:0;padding:0;box-sizing:border-box;}html,body{width:1920px;height:1080px;overflow:hidden;background:#0F172A;font-family:Arial,sans-serif;}</style>
<script src="./gsap.min.js"></script></head>
<body>
  <div id="root" data-composition-id="scene" data-start="0" data-duration="0.2" data-width="1920" data-height="1080" style="position:relative;width:1920px;height:1080px;">
    <svg viewBox="0 0 1920 1080" style="width:1920px;height:1080px;">
      ${airportWindowBackdrop('th-bg', false)}
      <rect width="1920" height="1080" fill="rgba(11,21,38,0.46)"/>
      <polygon points="1350,0 1040,940 1660,940" fill="#FDE047" opacity="0.16"/>
      <g stroke="rgba(226,232,240,0.42)" stroke-width="3">
        <line x1="180" y1="60" x2="145" y2="180"/><line x1="420" y1="150" x2="385" y2="270"/><line x1="690" y1="80" x2="655" y2="200"/>
        <line x1="1080" y1="110" x2="1045" y2="230"/><line x1="1460" y1="70" x2="1425" y2="190"/><line x1="1760" y1="140" x2="1725" y2="260"/>
      </g>
      <!-- Moody Traveler Holding Overpriced $9 Water & $47 Coffee -->
      ${travelerChar('th-tr', 1350, 915, '#2563EB', 'shocked', 1.48, true, true, '')}
      <!-- Glowing Price Shock Callout -->
      <g transform="translate(1590,410)">
        <circle r="118" fill="#EF4444" stroke="#FFFFFF" stroke-width="8"/>
        <text y="28" text-anchor="middle" font-family="Impact,sans-serif" font-size="112" fill="#FFFFFF">$47</text>
      </g>
      <!-- High-Contrast Brush-Style Headline (3 WORDS ONLY: THE GATE TRAP) -->
      <g transform="translate(560,330)">
        <rect x="-430" y="-110" width="860" height="185" rx="22" fill="#FFFFFF"/>
        <text x="0" y="20" text-anchor="middle" font-family="Impact,sans-serif" font-size="152" letter-spacing="4" fill="#0F172A">THE GATE</text>
      </g>
      <g transform="translate(560,575)">
        <rect x="-350" y="-95" width="700" height="190" rx="24" fill="#E31837"/>
        <text x="0" y="54" text-anchor="middle" font-family="Impact,sans-serif" font-size="164" letter-spacing="8" fill="#FFFFFF">TRAP</text>
      </g>
      <g transform="translate(560,800)">
        <rect x="-340" y="-44" width="680" height="88" rx="44" fill="#0F172A" stroke="#F59E0B" stroke-width="4"/>
        <text x="0" y="13" text-anchor="middle" font-size="34" font-weight="900" fill="#F59E0B">3× MARKUP INSIDE TERMINAL</text>
      </g>
    </svg>
  </div>
  <script>const tl = gsap.timeline({paused:true}); tl.set({},{},0.2); tl.progress(0); window.__timelines = { scene: tl };</script>
</body></html>`;
  fs.writeFileSync(path.join(hfDir, 'index.html'), html, 'utf8');
  execFileSync('node', [HF_BIN, 'render', hfDir, '--output', rawMp4, '--fps', '30', '--quality', 'high', '--low-memory-mode'], { stdio: 'inherit', timeout: 120000 });
  execFileSync(FFMPEG_BIN, ['-y', '-i', rawMp4, '-vframes', '1', '-vf', 'scale=1280:720:flags=lanczos', '-q:v', '2', THUMB_JPG], { stdio: 'pipe' });
  fs.rmSync(hfDir, { recursive: true, force: true });
  if (fs.existsSync(rawMp4)) fs.rmSync(rawMp4, { force: true });
  console.log('Rendered thumbnail ->', THUMB_JPG);
}

function main() {
  const args = process.argv.slice(2);
  const isPreview = args.includes('--preview');
  const timeline = JSON.parse(fs.readFileSync(path.join(OUT_DIR, 'timeline.json'), 'utf8'));
  const clipsDir = path.join(OUT_DIR, 'clips');
  fs.mkdirSync(clipsDir, { recursive: true });

  if (isPreview) {
    const previewIds = ['a01', 'a05', 'a10', 'a15', 'a23', 'a30', 'a38', 'a41'];
    const selected = timeline.scenes.filter((s) => previewIds.includes(s.id));
    const pngs = [];
    for (const sc of selected) {
      const clipPath = path.join(clipsDir, `${sc.id}.mp4`);
      renderOneScene(sc, clipPath);
      const p = path.join(OUT_DIR, `prev_${sc.id}.png`);
      execFileSync(FFMPEG_BIN, ['-y', '-ss', String((sc.duration * 0.62).toFixed(2)), '-i', clipPath, '-vframes', '1', p], { stdio: 'pipe' });
      pngs.push(p);
    }
    const inp = pngs.flatMap((p) => ['-i', p]);
    const fc = pngs.map((_, i) => `[${i}:v]scale=480:270[v${i}]`).join(';') +
      `;${pngs.map((_, i) => `[v${i}]`).join('')}xstack=inputs=8:layout=0_0|480_0|960_0|1440_0|0_270|480_270|960_270|1440_270[out]`;
    execFileSync(FFMPEG_BIN, ['-y', ...inp, '-filter_complex', fc, '-map', '[out]', '-q:v', '3', path.join(OUT_DIR, 'qa_preview_8.jpg')], { stdio: 'pipe' });
    for (const p of pngs) if (fs.existsSync(p)) fs.rmSync(p, { force: true });
    renderThumbnail();
    console.log('PREVIEW QA READY ->', path.join(OUT_DIR, 'qa_preview_8.jpg'));
    return;
  }

  const listLines = [];
  for (let i = 0; i < timeline.scenes.length; i++) {
    const sc = timeline.scenes[i];
    const clipPath = path.join(clipsDir, `${sc.id}.mp4`);
    let ok = false;
    if (fs.existsSync(clipPath) && fs.statSync(clipPath).size > 20000) {
      try {
        const fcOut = execFileSync(FFPROBE_BIN, ['-v', 'error', '-select_streams', 'v:0', '-count_packets', '-show_entries', 'stream=nb_read_packets', '-of', 'csv=p=0', clipPath], { encoding: 'utf8' }).trim();
        if (Number(fcOut) === sc.durationInFrames) ok = true;
      } catch {}
    }
    if (!ok) {
      console.log(`[${i + 1}/${timeline.scenes.length}] Rendering ${sc.id} (${sc.type}) · ${sc.durationInFrames}f...`);
      renderOneScene(sc, clipPath);
    } else {
      console.log(`[${i + 1}/${timeline.scenes.length}] Cached exact clip ${sc.id}`);
    }
    listLines.push(`file '${clipPath.replace(/\\/g, '/')}'`);
  }

  const concatTxt = path.join(OUT_DIR, 'concat.txt');
  fs.writeFileSync(concatTxt, listLines.join('\n'), 'utf8');
  execFileSync(FFMPEG_BIN, [
    '-y', '-f', 'concat', '-safe', '0', '-i', concatTxt,
    '-i', path.join(OUT_DIR, 'master_audio.wav'),
    '-c:v', 'copy', '-c:a', 'aac', '-b:a', '192k', '-ar', '44100', '-movflags', '+faststart', '-shortest',
    FINAL_MP4,
  ], { stdio: 'inherit', timeout: 300000 });

  const sampleTimes = [4, 15, 36, 65, 96, 128, 162, 195, 228, 260, 295, 330, 368, 412, 460, 502];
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
  renderThumbnail();
  console.log('FULL VIDEO 04 RENDER COMPLETE ->', FINAL_MP4);
}

main();
