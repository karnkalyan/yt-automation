import fs from 'fs';
import path from 'path';
import { execFileSync } from 'child_process';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const BACKEND_ROOT = path.resolve(__dirname, '..');
const FFMPEG_BIN = process.env.FFMPEG_BIN || (process.platform === 'win32' ? 'ffmpeg.exe' : 'ffmpeg');
const FFPROBE_BIN = process.env.FFPROBE_BIN || (process.platform === 'win32' ? 'ffprobe.exe' : 'ffprobe');

const OUT_DIR = path.join(BACKEND_ROOT, 'uploads', 'shorts', 'bd-grocery-traps-10min');
const FINAL_MP4 = path.join(BACKEND_ROOT, 'uploads', 'shorts', 'business-decode-grocery-traps-1080p.mp4');
const THUMB_JPG = path.join(OUT_DIR, 'thumbnail-1280x720.jpg');
const HF_BIN = path.join(BACKEND_ROOT, 'node_modules', 'hyperframes', 'bin', 'hyperframes.mjs');
const GSAP_JS = path.join(BACKEND_ROOT, 'node_modules', 'hyperframes', 'dist', 'vendor', 'npm', 'gsap@3.15.0', 'dist', 'gsap.min.js');

function esc(s) {
  return String(s || '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

function storeBackdrop(id, warm = true) {
  const sky = warm ? '#FFFBEB' : '#EFF6FF';
  const floor = warm ? '#F3EFE6' : '#E2E8F0';
  return `<g id="${id}">
    <rect width="1920" height="760" fill="${sky}"/>
    <!-- Supermarket Overhead Aisle Banners & Ceiling Lights -->
    <g opacity="0.22">
      <rect x="180" y="135" width="320" height="22" rx="11" fill="#F59E0B"/>
      <rect x="800" y="135" width="320" height="22" rx="11" fill="#F59E0B"/>
      <rect x="1420" y="135" width="320" height="22" rx="11" fill="#F59E0B"/>
      <!-- Subtle Aisle Racks Silhouettes -->
      <rect x="140" y="340" width="220" height="410" rx="10" fill="#94A3B8"/>
      <rect x="1560" y="340" width="220" height="410" rx="10" fill="#94A3B8"/>
    </g>
    <rect x="0" y="750" width="1920" height="330" fill="${floor}"/>
    <line x1="0" y1="752" x2="1920" y2="752" stroke="#CBD5E1" stroke-width="5"/>
  </g>`;
}

function shopperChar(id, x, y, shirt = '#2563EB', mood = 'worried', scale = 1, flip = false, label = '') {
  const sx = flip ? -scale : scale;
  const mouth = mood === 'happy'
    ? 'M-10 -244 Q0 -232 10 -244'
    : mood === 'shocked'
      ? 'M-7 -242 A7 9 0 1 0 7 -242 A7 9 0 1 0 -7 -242'
      : 'M-10 -241 Q0 -247 10 -241';
  return `<g id="${id}" transform="translate(${x},${y})">
    <g transform="scale(${sx},${scale})">
      <ellipse cx="0" cy="4" rx="48" ry="9" fill="rgba(15,23,42,0.14)"/>
      <path d="M-24 -112 L-21 -6 L-4 -6 L-2 -112 Z" fill="#1E293B"/>
      <path d="M2 -112 L4 -6 L21 -6 L24 -112 Z" fill="#1E293B"/>
      <g class="c-up">
        <g class="c-al" transform="translate(-38,-202) rotate(18)"><rect x="-10" y="0" width="20" height="78" rx="9" fill="${shirt}"/><circle cx="0" cy="82" r="10" fill="#F4C7A1"/></g>
        <path d="M-40 -210 C-42 -218,42 -218,40 -210 L32 -110 L-32 -110 Z" fill="${shirt}"/>
        <g class="c-ar" transform="translate(38,-202) rotate(-54)"><rect x="-10" y="0" width="20" height="78" rx="9" fill="${shirt}"/><circle cx="0" cy="82" r="10" fill="#F4C7A1"/></g>
        <rect x="-10" y="-238" width="20" height="28" rx="6" fill="#F4C7A1"/>
        <ellipse cx="0" cy="-264" rx="30" ry="34" fill="#F4C7A1"/>
        <path d="M-30 -268 C-32 -308,32 -308,30 -268 C18 -286,-16 -288,-30 -268 Z" fill="#1E293B"/>
        <ellipse class="c-eye" cx="-10" cy="-264" rx="3.4" ry="4.3" fill="#0F172A"/>
        <ellipse class="c-eye" cx="10" cy="-264" rx="3.4" ry="4.3" fill="#0F172A"/>
        <path class="c-mouth" d="${mouth}" fill="${mood === 'shocked' ? '#7F1D1D' : 'none'}" stroke="#7F1D1D" stroke-width="4" stroke-linecap="round"/>
      </g>
    </g>
    ${label ? `<rect x="-86" y="16" width="172" height="30" rx="15" fill="#13243B"/><text x="0" y="36" text-anchor="middle" font-size="14" font-weight="900" fill="#FFFFFF">${esc(label)}</text>` : ''}
  </g>`;
}

function groceryCart(id, x, y, scale = 1, packed = true) {
  return `<g id="${id}" transform="translate(${x},${y}) scale(${scale})">
    ${packed ? `
      <rect x="-54" y="-94" width="46" height="44" rx="6" fill="#10B981" stroke="#047857" stroke-width="3"/>
      <rect x="-2" y="-104" width="50" height="54" rx="6" fill="#F59E0B" stroke="#B45309" stroke-width="3"/>
      <rect x="-28" y="-132" width="52" height="36" rx="6" fill="#EF4444"/>
    ` : ''}
    <polygon points="-76,-54 66,-54 52,8 -62,8" fill="rgba(226,232,240,0.85)" stroke="#334155" stroke-width="6" stroke-linejoin="round"/>
    <line x1="-68" y1="-22" x2="58" y2="-22" stroke="#475569" stroke-width="3"/>
    <line x1="-22" y1="-54" x2="-18" y2="8" stroke="#475569" stroke-width="3"/>
    <line x1="22" y1="-54" x2="18" y2="8" stroke="#475569" stroke-width="3"/>
    <path d="M-76 -54 L-94 -76 L-112 -76" fill="none" stroke="#E31837" stroke-width="8" stroke-linecap="round"/>
    <circle cx="-44" cy="24" r="14" fill="#1E293B"/><circle cx="38" cy="24" r="14" fill="#1E293B"/>
  </g>`;
}

function renderSceneVisual(sc) {
  const dur = sc.duration;
  const charAnim = `
    tl.to('.c-up', {y:-4, duration:1.3, yoyo:true, repeat:Math.max(2, Math.floor(${dur}/2.6)), ease:'sine.inOut'}, 0);
    tl.to('.c-ar', {rotation:-72, duration:0.9, yoyo:true, repeat:Math.max(2, Math.floor(${dur}/1.9)), ease:'sine.inOut'}, 0.2);
    tl.to('.c-eye', {scaleY:0.1, duration:0.08, yoyo:true, repeat:1, repeatDelay:2.1}, 0.8);`;

  switch (sc.type) {
    case 'grocery_entrance_hook':
    case 'five_items_vs_full_cart':
      return {
        bg: '#FFFBEB',
        hideHud: true,
        html: `<svg viewBox="0 0 1920 1080" style="position:absolute;inset:0;width:100%;height:100%;">
          ${storeBackdrop('g-bg1', true)}
          ${shopperChar('sh-g1', 470, 815, '#2563EB', 'shocked', 1.12, false, '4-ITEM LIST')}
          ${groceryCart('gc-1', 670, 765, 1.18, sc.type !== 'grocery_entrance_hook')}
          <g id="gr-hero" transform="translate(1320,515)">
            <rect x="-350" y="-185" width="700" height="370" rx="28" fill="#13243B" stroke="#F59E0B" stroke-width="6"/>
            <text x="0" y="-92" text-anchor="middle" font-size="25" font-weight="900" fill="#38BDF8">${sc.type === 'grocery_entrance_hook' ? 'QUIET RECEIPT MARKUP' : 'WALKED IN FOR MILK & EGGS'}</text>
            <text x="0" y="28" text-anchor="middle" font-family="Impact,sans-serif" font-size="138" fill="#F59E0B">${sc.type === 'grocery_entrance_hook' ? '+$38' : '$89.00'}</text>
            <text x="0" y="114" text-anchor="middle" font-size="25" font-weight="800" fill="#FFFFFF">${sc.type === 'grocery_entrance_hook' ? 'ADDED BEFORE YOU EVEN REACH DAIRY' : 'ILLUSTRATIVE TUESDAY EVENING TOTAL'}</text>
          </g>
        </svg>`,
        js: `
          tl.from('#gr-hero', {scale:0.75, opacity:0, duration:0.6, ease:'back.out(1.6)'}, 0.15)
            .to('#gc-1', {x:'+=75', duration:${dur}-0.5, ease:'power1.inOut'}, 0.2)
            ${charAnim}`
      };

    case 'supermarket_blueprint':
    case 'seven_traps_map':
      return {
        bg: '#0B1526',
        dark: true,
        html: `<svg viewBox="0 0 1920 1080" style="position:absolute;inset:0;width:100%;height:100%;">
          <g id="bp-g" transform="translate(960,520)">
            <rect x="-660" y="-220" width="1320" height="440" rx="28" fill="#13243B" stroke="#10B981" stroke-width="6"/>
            <text x="0" y="-115" text-anchor="middle" font-size="26" font-weight="900" fill="#38BDF8">BEHIND THE SUPERMARKET AISLES</text>
            <text x="0" y="14" text-anchor="middle" font-family="Impact,sans-serif" font-size="78" fill="#F59E0B">7 CALCULATED TRAPS</text>
            <text x="0" y="112" text-anchor="middle" font-size="28" font-weight="800" fill="#FFFFFF">Built to turn a 5-minute errand into a packed shopping cart</text>
          </g>
        </svg>`,
        js: `tl.from('#bp-g', {scale:0.8, opacity:0, duration:0.6, ease:'back.out(1.5)'}, 0.15)`
      };

    case 'fmi_margin_gauge':
    case 'pennies_on_dollar':
      return {
        bg: '#F0FDF4',
        html: `<svg viewBox="0 0 1920 1080" style="position:absolute;inset:0;width:100%;height:100%;">
          <g id="fmi-c" transform="translate(960,520)">
            <rect x="-660" y="-235" width="1320" height="470" rx="28" fill="#FFFFFF" stroke="#10B981" stroke-width="6"/>
            <text x="0" y="-135" text-anchor="middle" font-size="26" font-weight="900" fill="#047857">FMI — FOOD INDUSTRY ASSOCIATION BENCHMARK</text>
            <text x="0" y="20" text-anchor="middle" font-family="Impact,sans-serif" font-size="144" fill="#10B981">1.7%–2.1%</text>
            <text x="0" y="118" text-anchor="middle" font-size="28" font-weight="800" fill="#13243B">Average Supermarket Net Profit Margin (~2¢ Kept Per $1.00)</text>
          </g>
        </svg>`,
        js: `tl.from('#fmi-c', {scale:0.78, opacity:0, duration:0.6, ease:'back.out(1.5)'}, 0.15)`
      };

    case 'slotting_fee_diagram':
      return {
        bg: '#EFF6FF',
        html: `<svg viewBox="0 0 1920 1080" style="position:absolute;inset:0;width:100%;height:100%;">
          <g id="sl-1" transform="translate(520,520)">
            <rect x="-320" y="-190" width="640" height="380" rx="26" fill="#FFFFFF" stroke="#005DAA" stroke-width="5"/>
            <text x="0" y="-92" text-anchor="middle" font-size="26" font-weight="900" fill="#005DAA">PACKAGED FOOD BRANDS</text>
            <text x="0" y="16" text-anchor="middle" font-family="Impact,sans-serif" font-size="68" fill="#13243B">SLOTTING FEES</text>
            <text x="0" y="98" text-anchor="middle" font-size="23" font-weight="800" fill="#475569">Upfront allowances paid to rent prime shelf slots</text>
          </g>
          <polygon points="880,500 970,520 880,540" fill="#E31837"/>
          <g id="sl-2" transform="translate(1390,520)">
            <rect x="-340" y="-190" width="680" height="380" rx="26" fill="#13243B" stroke="#F59E0B" stroke-width="5"/>
            <text x="0" y="-92" text-anchor="middle" font-size="26" font-weight="900" fill="#F59E0B">SUPERMARKET CHAINS</text>
            <text x="0" y="16" text-anchor="middle" font-family="Impact,sans-serif" font-size="68" fill="#FFFFFF">EYE-LEVEL RENT</text>
            <text x="0" y="98" text-anchor="middle" font-size="23" font-weight="800" fill="#CBD5E1">Biggest brands win top center placement</text>
          </g>
        </svg>`,
        js: `tl.from('#sl-1, #sl-2', {y:50, opacity:0, stagger:0.25, duration:0.55}, 0.15)`
      };

    case 'floral_bakery_door':
    case 'decompression_pace_drop':
    case 'oversized_cart_scale':
      return {
        bg: '#FFFBEB',
        html: `<svg viewBox="0 0 1920 1080" style="position:absolute;inset:0;width:100%;height:100%;">
          ${storeBackdrop('g-dec', true)}
          ${shopperChar('sh-dec', 480, 815, '#0D9488', 'happy', 1.1, false, 'DECOMPRESSION ZONE')}
          ${groceryCart('gc-dec', 720, 765, 1.32, false)}
          <g id="dec-card" transform="translate(1340,515)">
            <rect x="-330" y="-195" width="660" height="390" rx="26" fill="#FFFFFF" stroke="#F59E0B" stroke-width="6"/>
            <text x="0" y="-102" text-anchor="middle" font-size="24" font-weight="900" fill="#B45309">TRAP 1 · FIRST 10 FEET INSIDE</text>
            <text x="0" y="12" text-anchor="middle" font-family="Impact,sans-serif" font-size="66" fill="#13243B">FLOWERS + BAKERY</text>
            <text x="0" y="98" text-anchor="middle" font-size="24" font-weight="800" fill="#475569">Slows walking stride &amp; deep carts feel empty</text>
          </g>
        </svg>`,
        js: `tl.from('#dec-card', {x:90, opacity:0, duration:0.6}, 0.2) ${charAnim}`
      };

    case 'dairy_back_corner_map':
    case 'perimeter_track_loop':
    case 'milk_walk_exposure':
      return {
        bg: '#F4F8FB',
        html: `<svg viewBox="0 0 1920 1080" style="position:absolute;inset:0;width:100%;height:100%;">
          <rect x="240" y="235" width="1440" height="600" rx="28" fill="#FFFFFF" stroke="#13243B" stroke-width="5"/>
          <!-- Back Corner Dairy -->
          <rect x="1310" y="265" width="330" height="145" rx="18" fill="#DBEAFE" stroke="#005DAA" stroke-width="5"/>
          <text x="1475" y="346" text-anchor="middle" font-family="Impact,sans-serif" font-size="38" fill="#005DAA">MILK &amp; EGGS (BACK)</text>
          <!-- Perimeter High Margin Zones -->
          <rect x="290" y="265" width="330" height="120" rx="16" fill="#FEF3C7" stroke="#F59E0B" stroke-width="4"/><text x="455" y="335" text-anchor="middle" font-size="24" font-weight="900" fill="#B45309">BAKERY &amp; DELI</text>
          <rect x="760" y="265" width="420" height="120" rx="16" fill="#FEE2E2" stroke="#EF4444" stroke-width="4"/><text x="970" y="335" text-anchor="middle" font-size="24" font-weight="900" fill="#B91C1C">MEAT &amp; PREPARED MEALS</text>
          <!-- Entrance & Checkout Bottom -->
          <rect x="290" y="685" width="280" height="110" rx="16" fill="#DCFCE7" stroke="#10B981" stroke-width="4"/><text x="430" y="750" text-anchor="middle" font-size="24" font-weight="900" fill="#047857">DOOR (PRODUCE)</text>
          <rect x="1290" y="685" width="340" height="110" rx="16" fill="#E2E8F0" stroke="#475569" stroke-width="4"/><text x="1460" y="750" text-anchor="middle" font-size="24" font-weight="900" fill="#13243B">CHECKOUT LANES</text>
          <!-- Forced Perimeter Loop Path -->
          <path id="walk-p" d="M430 680 L430 400 L1475 400 L1475 680" fill="none" stroke="#E31837" stroke-width="14" stroke-dasharray="26 16" stroke-linecap="round"/>
          <text x="960" y="570" text-anchor="middle" font-family="Impact,sans-serif" font-size="48" fill="#E31837">2× STORE WALK EXPOSURE FOR $4 MILK</text>
        </svg>`,
        js: `tl.from('#walk-p', {strokeDashoffset:400, duration:1.5, ease:'power2.out'}, 0.2)`
      };

    case 'shelf_vertical_zones':
    case 'stretch_stoop_zones':
    case 'kid_eye_level_cereal':
      return {
        bg: '#FBF8F1',
        html: `<svg viewBox="0 0 1920 1080" style="position:absolute;inset:0;width:100%;height:100%;">
          <rect x="260" y="220" width="1400" height="635" rx="26" fill="#FFFFFF" stroke="#13243B" stroke-width="5"/>
          <g class="sh-r" transform="translate(960,305)"><rect x="-610" y="-50" width="1220" height="100" rx="14" fill="#F1F5F9"/><text x="0" y="10" text-anchor="middle" font-size="27" font-weight="900" fill="#475569">TOP SHELF (60–72"): BULK LIGHTWEIGHT / SPECIALTY</text></g>
          <g class="sh-r" transform="translate(960,440)"><rect x="-610" y="-58" width="1220" height="116" rx="14" fill="#FEF2F2" stroke="#E31837" stroke-width="5"/><text x="0" y="10" text-anchor="middle" font-family="Impact,sans-serif" font-size="38" fill="#E31837">EYE LEVEL (48–60"): HIGHEST VELOCITY &amp; TOP SLOTTING BRANDS</text></g>
          <g class="sh-r" transform="translate(960,585)"><rect x="-610" y="-50" width="1220" height="100" rx="14" fill="#FEF3C7" stroke="#F59E0B" stroke-width="4"/><text x="0" y="10" text-anchor="middle" font-size="27" font-weight="900" fill="#B45309">KID CART LEVEL (30–36"): SUGARY CEREAL MASCOTS</text></g>
          <g class="sh-r" transform="translate(960,720)"><rect x="-610" y="-50" width="1220" height="100" rx="14" fill="#DCFCE7" stroke="#10B981" stroke-width="5"/><text x="0" y="10" text-anchor="middle" font-size="28" font-weight="900" fill="#047857">BOTTOM ("STRETCH &amp; STOOP"): STORE BRANDS (-30–40% LOWER COST)</text></g>
        </svg>`,
        js: `tl.from('.sh-r', {x:-90, opacity:0, stagger:0.18, duration:0.55, ease:'power3.out'}, 0.15)`
      };

    case 'endcap_illusion_spot':
    case 'ten_for_ten_math':
    case 'unit_price_fine_print':
      return {
        bg: '#0B1526',
        dark: true,
        html: `<svg viewBox="0 0 1920 1080" style="position:absolute;inset:0;width:100%;height:100%;">
          <g id="ec-card" transform="translate(960,520)">
            <rect x="-640" y="-235" width="1280" height="470" rx="28" fill="#13243B" stroke="#F59E0B" stroke-width="6"/>
            <rect x="-250" y="-190" width="500" height="58" rx="29" fill="#F59E0B"/>
            <text x="0" y="-152" text-anchor="middle" font-size="24" font-weight="900" fill="#0F172A">PROMO ANCHOR ILLUSION</text>
            <text x="0" y="18" text-anchor="middle" font-family="Impact,sans-serif" font-size="118" fill="#FFFFFF">${sc.type === 'ten_for_ten_math' ? '10 FOR $10 = $1 EACH' : sc.type === 'unit_price_fine_print' ? '16 OZ → 13.5 OZ' : 'END-CAP = PAID AD'}</text>
            <text x="0" y="120" text-anchor="middle" font-size="27" font-weight="800" fill="#38BDF8">${sc.type === 'unit_price_fine_print' ? 'Shrinkflation hides everywhere except tiny per-ounce unit price tags' : 'Big yellow tags trigger bulk loading even with zero per-unit savings'}</text>
          </g>
        </svg>`,
        js: `tl.from('#ec-card', {scale:0.78, opacity:0, duration:0.6, ease:'back.out(1.5)'}, 0.15)`
      };

    case 'slow_tempo_aisles':
    case 'tile_floor_clicks':
      return {
        bg: '#1E293B',
        dark: true,
        html: `<svg viewBox="0 0 1920 1080" style="position:absolute;inset:0;width:100%;height:100%;">
          <g id="mu-card" transform="translate(960,520)">
            <rect x="-640" y="-230" width="1280" height="460" rx="28" fill="#0F172A" stroke="#38BDF8" stroke-width="5"/>
            <text x="0" y="-120" text-anchor="middle" font-size="25" font-weight="900" fill="#38BDF8">SUBCONSCIOUS SENSORY PACING</text>
            <text x="0" y="16" text-anchor="middle" font-family="Impact,sans-serif" font-size="92" fill="#F59E0B">${sc.type === 'slow_tempo_aisles' ? '< 70 BPM AISLE MUSIC' : 'FAST WHEEL CLICKS'}</text>
            <text x="0" y="114" text-anchor="middle" font-size="27" font-weight="800" fill="#FFFFFF">${sc.type === 'slow_tempo_aisles' ? 'Slower ceiling beats slow footsteps — extending time inside aisles' : 'Smaller gourmet tiles trick wheels into clicking rapidly so you slow down'}</text>
          </g>
        </svg>`,
        js: `tl.from('#mu-card', {y:60, opacity:0, duration:0.6}, 0.15)`
      };

    case 'loss_leader_chicken':
    case 'illustrative_38_receipt':
      return {
        bg: '#FBF8F1',
        html: `<svg viewBox="0 0 1920 1080" style="position:absolute;inset:0;width:100%;height:100%;">
          <g id="gr-rc" transform="translate(660,525)">
            <rect x="-310" y="-245" width="620" height="490" rx="18" fill="#FFFFFF" stroke="#13243B" stroke-width="5"/>
            <text x="0" y="-182" text-anchor="middle" font-family="Courier,monospace" font-size="26" font-weight="900" fill="#13243B">QUICK ERRAND RECEIPT*</text>
            <line x1="-255" y1="-152" x2="255" y2="-152" stroke="#94A3B8" stroke-dasharray="10 6" stroke-width="3"/>
            <text x="-240" y="-92" font-family="Courier,monospace" font-size="24" font-weight="800" fill="#334155">Eye-Level Brand Swap</text><text x="240" y="-92" text-anchor="end" font-family="Courier,monospace" font-size="26" font-weight="900" fill="#E31837">+$9.00</text>
            <text x="-240" y="-34" font-family="Courier,monospace" font-size="24" font-weight="800" fill="#334155">Pre-Cut Fruit Tub</text><text x="240" y="-34" text-anchor="end" font-family="Courier,monospace" font-size="26" font-weight="900" fill="#E31837">+$11.00</text>
            <text x="-240" y="24" font-family="Courier,monospace" font-size="24" font-weight="800" fill="#334155">10-for-$10 Impulse</text><text x="240" y="24" text-anchor="end" font-family="Courier,monospace" font-size="26" font-weight="900" fill="#E31837">+$10.00</text>
            <text x="-240" y="82" font-family="Courier,monospace" font-size="24" font-weight="800" fill="#334155">Checkout Snacks</text><text x="240" y="82" text-anchor="end" font-family="Courier,monospace" font-size="26" font-weight="900" fill="#E31837">+$8.00</text>
            <line x1="-255" y1="115" x2="255" y2="115" stroke="#13243B" stroke-width="4"/>
            <text x="-240" y="174" font-family="Courier,monospace" font-size="27" font-weight="900" fill="#13243B">EXTRA SPEND</text><text x="240" y="178" text-anchor="end" font-family="Impact,sans-serif" font-size="50" fill="#E31837">+$38.00</text>
            <text x="0" y="220" text-anchor="middle" font-size="16" font-weight="800" fill="#64748B">*ILLUSTRATIVE SHOPPER BASKET EXAMPLE</text>
          </g>
          <g transform="translate(1400,525)">
            <rect x="-270" y="-175" width="540" height="350" rx="24" fill="#13243B" stroke="#F59E0B" stroke-width="5"/>
            <text x="0" y="-75" text-anchor="middle" font-size="24" font-weight="900" fill="#F59E0B">$5 CHICKEN DRAW</text>
            <text x="0" y="18" text-anchor="middle" font-family="Impact,sans-serif" font-size="78" fill="#FFFFFF">3× PRE-CUT</text>
            <text x="0" y="96" text-anchor="middle" font-size="19" font-weight="800" fill="#CBD5E1">Cheap hooks pull you toward</text>
            <text x="0" y="124" text-anchor="middle" font-size="19" font-weight="800" fill="#CBD5E1">high-margin convenience tubs</text>
          </g>
        </svg>`,
        js: `tl.from('#gr-rc', {y:100, opacity:0, duration:0.65, ease:'power3.out'}, 0.15)`
      };

    case 'checkout_impulse_lane':
    case 'loyalty_app_pricing':
      return {
        bg: '#FEF2F2',
        html: `<svg viewBox="0 0 1920 1080" style="position:absolute;inset:0;width:100%;height:100%;">
          <g id="ck-box" transform="translate(960,520)">
            <rect x="-640" y="-235" width="1280" height="470" rx="28" fill="#FFFFFF" stroke="#EF4444" stroke-width="6"/>
            <text x="0" y="-128" text-anchor="middle" font-size="26" font-weight="900" fill="#EF4444">DECISION FATIGUE AT THE REGISTER</text>
            <text x="0" y="8" text-anchor="middle" font-family="Impact,sans-serif" font-size="88" fill="#13243B">${sc.type === 'loyalty_app_pricing' ? 'DIGITAL-ONLY COUPONS' : 'WILLPOWER = ZERO'}</text>
            <text x="0" y="112" text-anchor="middle" font-size="27" font-weight="800" fill="#475569">${sc.type === 'loyalty_app_pricing' ? 'Busy non-app shoppers silently pay full sticker price at checkout' : 'After 60 choices in 30 minutes, narrow candy lanes catch tired brains'}</text>
          </g>
        </svg>`,
        js: `tl.from('#ck-box', {scale:0.78, opacity:0, duration:0.6, ease:'back.out(1.5)'}, 0.15)`
      };

    case 'counter_grocery_3rules':
      return {
        bg: '#F0FDF4',
        html: `<svg viewBox="0 0 1920 1080" style="position:absolute;inset:0;width:100%;height:100%;">
          <g class="gr-p" transform="translate(380,535)"><rect x="-220" y="-205" width="440" height="410" rx="26" fill="#FFFFFF" stroke="#10B981" stroke-width="5"/><text x="0" y="-108" text-anchor="middle" font-family="Impact,sans-serif" font-size="70" fill="#10B981">01</text><text x="0" y="-18" text-anchor="middle" font-size="27" font-weight="900" fill="#13243B">GRAB A BASKET</text><text x="0" y="48" text-anchor="middle" font-size="22" font-weight="700" fill="#475569">Skip giant carts for</text><text x="0" y="84" text-anchor="middle" font-size="22" font-weight="700" fill="#475569">short errands</text></g>
          <g class="gr-p" transform="translate(960,535)"><rect x="-220" y="-205" width="440" height="410" rx="26" fill="#FFFFFF" stroke="#005DAA" stroke-width="5"/><text x="0" y="-108" text-anchor="middle" font-family="Impact,sans-serif" font-size="70" fill="#005DAA">02</text><text x="0" y="-18" text-anchor="middle" font-size="27" font-weight="900" fill="#13243B">READ UNIT PRICE</text><text x="0" y="48" text-anchor="middle" font-size="22" font-weight="700" fill="#475569">Shop top/bottom shelves</text><text x="0" y="84" text-anchor="middle" font-size="22" font-weight="700" fill="#475569">by price per ounce</text></g>
          <g class="gr-p" transform="translate(1540,535)"><rect x="-220" y="-205" width="440" height="410" rx="26" fill="#FFFFFF" stroke="#F59E0B" stroke-width="5"/><text x="0" y="-108" text-anchor="middle" font-family="Impact,sans-serif" font-size="70" fill="#F59E0B">03</text><text x="0" y="-18" text-anchor="middle" font-size="27" font-weight="900" fill="#13243B">EAT BEFORE GOING</text><text x="0" y="48" text-anchor="middle" font-size="22" font-weight="700" fill="#475569">Never hit bakery smells</text><text x="0" y="84" text-anchor="middle" font-size="22" font-weight="700" fill="#475569">on an empty stomach</text></g>
        </svg>`,
        js: `tl.from('.gr-p', {y:60, opacity:0, stagger:0.2, duration:0.55, ease:'back.out(1.6)'}, 0.15)`
      };

    case 'grocery_comment_outro':
    default:
      return {
        bg: '#FBF8F1',
        hideHud: true,
        html: `<svg viewBox="0 0 1920 1080" style="position:absolute;inset:0;width:100%;height:100%;">
          <g transform="translate(960,185)">
            <rect x="-460" y="-56" width="920" height="112" rx="24" fill="#13243B"/>
            <text x="0" y="14" text-anchor="middle" font-family="Impact,sans-serif" font-size="48" letter-spacing="2" fill="#F59E0B">WHICH STORE TRAP CATCHES YOU MOST?</text>
          </g>
          <g id="es-l" transform="translate(500,565)">
            <rect x="-320" y="-180" width="640" height="360" rx="24" fill="#FFFFFF" stroke="#005DAA" stroke-width="6" stroke-dasharray="18 10"/>
            <text x="0" y="-18" text-anchor="middle" font-size="24" font-weight="900" fill="#005DAA">WATCH NEXT</text>
            <text x="0" y="34" text-anchor="middle" font-size="27" font-weight="900" fill="#13243B">7 Traps Airports Use To Drain Your Wallet</text>
          </g>
          <g id="es-r" transform="translate(1420,565)">
            <rect x="-320" y="-180" width="640" height="360" rx="24" fill="#FFFFFF" stroke="#E31837" stroke-width="6" stroke-dasharray="18 10"/>
            <text x="0" y="-18" text-anchor="middle" font-size="24" font-weight="900" fill="#E31837">COMMENT BELOW</text>
            <text x="0" y="34" text-anchor="middle" font-size="27" font-weight="900" fill="#13243B">Business Decode Consumer Psychology</text>
          </g>
          <g id="es-sub" transform="translate(960,565)"><circle r="102" fill="#E31837"/><text y="12" text-anchor="middle" font-family="Impact,sans-serif" font-size="34" fill="#FFFFFF">SUBSCRIBE</text></g>
        </svg>`,
        js: `tl.from('#es-l, #es-r', {scale:0.86, opacity:0, stagger:0.2, duration:0.55}, 0.25).from('#es-sub', {scale:0, duration:0.5, ease:'back.out(1.8)'}, 0.45)`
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
    `<div id="cap-${idx}" style="position:absolute;left:50%;bottom:44px;transform:translateX(-50%);max-width:1460px;padding:15px 34px;border-radius:18px;background:rgba(15,23,42,0.92);color:#FFFFFF;font-family:Arial,sans-serif;font-size:31px;font-weight:800;line-height:1.28;text-align:center;opacity:0;">${esc(c.txt)}</div>`
  ).join('');
  const capJs = caps.map((c, idx) => `
    tl.to('#cap-${idx}', {opacity:1, duration:0.14}, ${c.t0.toFixed(2)});
    tl.to('#cap-${idx}', {opacity:0, duration:0.14}, ${Math.max(c.t0 + 0.16, c.t1 - 0.14).toFixed(2)});`
  ).join('');

  return `<!DOCTYPE html><html><head><meta charset="utf-8"/>
<style>*{box-sizing:border-box;margin:0;padding:0;}html,body{width:1920px;height:1080px;overflow:hidden;background:${vis.bg};font-family:Arial,sans-serif;}svg{overflow:visible;}</style>
<script src="./gsap.min.js"></script></head><body>
<div id="root" data-composition-id="scene" data-start="0" data-duration="${dur}" data-width="1920" data-height="1080" style="position:relative;width:1920px;height:1080px;overflow:hidden;background:${vis.bg};">
<div id="cam" style="position:absolute;inset:0;width:1920px;height:1080px;">${vis.html}</div>
${vis.hideHud ? '' : `
  <div style="position:absolute;top:38px;left:64px;display:flex;align-items:center;gap:18px;">
    <div style="padding:10px 22px;border-radius:999px;background:${pillBg};color:${pillText};font-size:18px;font-weight:900;letter-spacing:2px;">${esc(sc.ch)}</div>
    <div style="font-size:34px;font-weight:900;color:${titleColor};">${esc(sc.title)}</div>
  </div>
  <div style="position:absolute;top:42px;right:64px;padding:8px 18px;border-radius:999px;background:${isDark ? 'rgba(245,158,11,0.18)' : '#FFFFFF'};border:2px solid ${isDark ? '#F59E0B' : '#CBD5E1'};color:${isDark ? '#F59E0B' : '#13243B'};font-size:16px;font-weight:900;letter-spacing:2px;">BUSINESS DECODE</div>
`}
${capHtml}
</div>
<script>const tl = gsap.timeline({paused:true}); tl.to('#cam',{scale:1.02,duration:${dur},ease:'none'},0); ${vis.js || ''} ${capJs} tl.set({},{},${dur}); tl.progress(0); window.__timelines={scene:tl};</script>
</body></html>`;
}

function renderOneScene(sc, outMp4) {
  const hfDir = path.join(OUT_DIR, `hf_${sc.id}`);
  fs.mkdirSync(hfDir, { recursive: true });
  fs.copyFileSync(GSAP_JS, path.join(hfDir, 'gsap.min.js'));
  fs.writeFileSync(path.join(hfDir, 'index.html'), buildSceneHtml(sc), 'utf8');
  const rawMp4 = path.join(OUT_DIR, `raw_${sc.id}.mp4`);
  execFileSync('node', [HF_BIN, 'render', hfDir, '--output', rawMp4, '--fps', '30', '--quality', 'high', '--low-memory-mode'], { stdio: 'inherit', timeout: 240000 });
  execFileSync(FFMPEG_BIN, ['-y', '-i', rawMp4, '-vf', 'fps=30,scale=1920:1080:flags=lanczos,tpad=stop_mode=clone:stop_duration=1', '-frames:v', String(sc.durationInFrames), '-c:v', 'libx264', '-preset', 'medium', '-crf', '18', '-pix_fmt', 'yuv420p', '-an', outMp4], { stdio: 'pipe', timeout: 120000 });
  fs.rmSync(hfDir, { recursive: true, force: true });
  if (fs.existsSync(rawMp4)) fs.rmSync(rawMp4, { force: true });
}

function renderThumbnail() {
  const hfDir = path.join(OUT_DIR, 'hf_thumb');
  const rawMp4 = path.join(OUT_DIR, 'thumb_raw.mp4');
  fs.mkdirSync(hfDir, { recursive: true });
  fs.copyFileSync(GSAP_JS, path.join(hfDir, 'gsap.min.js'));
  const html = `<!DOCTYPE html><html><head><meta charset="utf-8"/><style>*{margin:0;padding:0;box-sizing:border-box;}html,body{width:1920px;height:1080px;overflow:hidden;background:#13243B;font-family:Arial,sans-serif;}</style>
<script src="./gsap.min.js"></script></head><body>
<div id="root" data-composition-id="scene" data-start="0" data-duration="0.2" data-width="1920" data-height="1080" style="position:relative;width:1920px;height:1080px;">
<svg viewBox="0 0 1920 1080" style="width:1920px;height:1080px;">
  ${storeBackdrop('th-bg', false)}
  <rect width="1920" height="1080" fill="rgba(11,21,38,0.48)"/>
  <polygon points="1380,0 1050,940 1720,940" fill="#FDE047" opacity="0.16"/>
  ${shopperChar('th-sh', 1290, 915, '#2563EB', 'shocked', 1.44, true, '')}
  ${groceryCart('th-gc', 1565, 855, 1.45, true)}
  <g transform="translate(1595,385)"><circle r="126" fill="#EF4444" stroke="#FFFFFF" stroke-width="8"/><text y="24" text-anchor="middle" font-family="Impact,sans-serif" font-size="88" fill="#FFFFFF">+$38</text></g>
  <g transform="translate(560,330)"><rect x="-430" y="-110" width="860" height="185" rx="22" fill="#FFFFFF"/><text x="0" y="20" text-anchor="middle" font-family="Impact,sans-serif" font-size="146" letter-spacing="4" fill="#0F172A">THE AISLE</text></g>
  <g transform="translate(560,575)"><rect x="-350" y="-95" width="700" height="190" rx="24" fill="#E31837"/><text x="0" y="54" text-anchor="middle" font-family="Impact,sans-serif" font-size="164" letter-spacing="8" fill="#FFFFFF">TRAP</text></g>
  <g transform="translate(560,800)"><rect x="-340" y="-44" width="680" height="88" rx="44" fill="#0F172A" stroke="#F59E0B" stroke-width="4"/><text x="0" y="13" text-anchor="middle" font-size="34" font-weight="900" fill="#F59E0B">2% MARGIN · 7 HIDDEN TRICKS</text></g>
</svg></div><script>const tl=gsap.timeline({paused:true});tl.set({},{},0.2);tl.progress(0);window.__timelines={scene:tl};</script></body></html>`;
  fs.writeFileSync(path.join(hfDir, 'index.html'), html, 'utf8');
  execFileSync('node', [HF_BIN, 'render', hfDir, '--output', rawMp4, '--fps', '30', '--quality', 'high', '--low-memory-mode'], { stdio: 'inherit', timeout: 120000 });
  execFileSync(FFMPEG_BIN, ['-y', '-i', rawMp4, '-vframes', '1', '-vf', 'scale=1280:720:flags=lanczos', '-q:v', '2', THUMB_JPG], { stdio: 'pipe' });
  fs.rmSync(hfDir, { recursive: true, force: true });
  if (fs.existsSync(rawMp4)) fs.rmSync(rawMp4, { force: true });
}

function main() {
  const timeline = JSON.parse(fs.readFileSync(path.join(OUT_DIR, 'timeline.json'), 'utf8'));
  const clipsDir = path.join(OUT_DIR, 'clips');
  fs.mkdirSync(clipsDir, { recursive: true });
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
    }
    listLines.push(`file '${clipPath.replace(/\\/g, '/')}'`);
  }
  const concatTxt = path.join(OUT_DIR, 'concat.txt');
  fs.writeFileSync(concatTxt, listLines.join('\n'), 'utf8');
  execFileSync(FFMPEG_BIN, ['-y', '-f', 'concat', '-safe', '0', '-i', concatTxt, '-i', path.join(OUT_DIR, 'master_audio.wav'), '-c:v', 'copy', '-c:a', 'aac', '-b:a', '192k', '-ar', '44100', '-movflags', '+faststart', '-shortest', FINAL_MP4], { stdio: 'inherit', timeout: 300000 });

  const tot = timeline.totalDuration;
  const pngs = [];
  for (let i = 0; i < 16; i++) {
    const sec = Math.max(2, Math.min(tot - 3, (tot * (i + 0.5)) / 16));
    const p = path.join(OUT_DIR, `qa_f${i}.png`);
    execFileSync(FFMPEG_BIN, ['-y', '-ss', sec.toFixed(2), '-i', FINAL_MP4, '-vframes', '1', p], { stdio: 'pipe' });
    pngs.push(p);
  }
  const inp = pngs.flatMap((p) => ['-i', p]);
  const fc = pngs.map((_, i) => `[${i}:v]scale=480:270[v${i}]`).join(';') + `;${pngs.map((_, i) => `[v${i}]`).join('')}xstack=inputs=16:layout=0_0|480_0|960_0|1440_0|0_270|480_270|960_270|1440_270|0_540|480_540|960_540|1440_540|0_810|480_810|960_810|1440_810[out]`;
  execFileSync(FFMPEG_BIN, ['-y', ...inp, '-filter_complex', fc, '-map', '[out]', '-q:v', '3', path.join(OUT_DIR, 'qa_16scenes.jpg')], { stdio: 'pipe' });
  for (const p of pngs) if (fs.existsSync(p)) fs.rmSync(p, { force: true });
  renderThumbnail();
  console.log('FULL VIDEO 05 RENDER COMPLETE ->', FINAL_MP4);
}

main();
