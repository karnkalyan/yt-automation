import fs from 'fs';
import path from 'path';
import { execFileSync, spawnSync } from 'child_process';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const BACKEND_ROOT = path.resolve(__dirname, '..');
const STUDY_DIR = path.join(BACKEND_ROOT, 'uploads', 'shorts', 'tiktok_hamro_study');
const WORK_DIR = path.join(BACKEND_ROOT, 'uploads', 'shorts', 'hamro-replica-build');
const OUTPUT_SILENT = path.join(WORK_DIR, 'silent.mp4');
const FINAL_OUTPUT = path.join(BACKEND_ROOT, 'uploads', 'shorts', 'hamro-sikshya-ai-free-replica-916.mp4');
const ORIG_AUDIO = path.join(STUDY_DIR, 'orig_audio.wav');
const HYPERFRAMES_BIN = path.join(BACKEND_ROOT, 'node_modules', 'hyperframes', 'bin', 'hyperframes.mjs');
const GSAP_SRC = path.join(BACKEND_ROOT, 'node_modules', 'hyperframes', 'dist', 'vendor', 'npm', 'gsap@3.15.0', 'dist', 'gsap.min.js');
const V2_FONTS = path.join(BACKEND_ROOT, 'uploads', 'shorts', 'kashtrix-promo-v2', 'fonts');
const WIN_DEVA_FONT = [
  '/usr/share/fonts/truetype/noto/NotoSansDevanagari-Regular.ttf',
  '/usr/share/fonts/opentype/noto/NotoSansDevanagari-Regular.ttf',
  'C:/Windows/Fonts/NotoSansDevanagari-VariableFont_wdth,wght.ttf',
].find((p) => fs.existsSync(p)) || '';

const DURATION = 68.76;

// Ensure clean build dirs
fs.rmSync(WORK_DIR, { recursive: true, force: true });
fs.mkdirSync(path.join(WORK_DIR, 'assets', 'fonts'), { recursive: true });
fs.mkdirSync(path.join(WORK_DIR, 'assets', 'img'), { recursive: true });

// Copy GSAP + assets + fonts locally (zero external network dependency!)
fs.copyFileSync(GSAP_SRC, path.join(WORK_DIR, 'assets', 'gsap.min.js'));
fs.copyFileSync(path.join(STUDY_DIR, 'crop_logo_clean.png'), path.join(WORK_DIR, 'assets', 'img', 'logo.png'));
fs.copyFileSync(path.join(STUDY_DIR, 'crop_qr.png'), path.join(WORK_DIR, 'assets', 'img', 'qr.png'));
fs.copyFileSync(path.join(STUDY_DIR, 'crop_app_screen.png'), path.join(WORK_DIR, 'assets', 'img', 'app_screen.png'));

if (fs.existsSync(WIN_DEVA_FONT)) {
  fs.copyFileSync(WIN_DEVA_FONT, path.join(WORK_DIR, 'assets', 'fonts', 'NotoSansDevanagari.ttf'));
}
if (fs.existsSync(V2_FONTS)) {
  for (const f of fs.readdirSync(V2_FONTS)) {
    fs.copyFileSync(path.join(V2_FONTS, f), path.join(WORK_DIR, 'assets', 'fonts', f));
  }
}

// Inline font CSS fix (v2 fonts.css uses url(assets/fonts/f_XX.woff2))
const fontsCssRaw = fs.existsSync(path.join(V2_FONTS, 'fonts.css'))
  ? fs.readFileSync(path.join(V2_FONTS, 'fonts.css'), 'utf8')
  : '';

// Exact Nepali subtitles mapped directly from reference video cap_0.jpg & cap_1.jpg
const CAPTIONS = [
  { t: 0.00, e: 1.85, parts: [['सबैका लागि ', 'w'], ['फ्री AI', 'a']] },
  { t: 1.85, e: 3.65, parts: [['बजारमा ', 'w'], ['दश हजारसम्म', 'a'], [' तिरेर', 'w']] },
  { t: 3.65, e: 5.55, parts: [['सिक्नुपर्ने ', 'a'], ['AI course अहिले', 'w']] },
  { t: 5.55, e: 7.45, parts: [['बिल्कुलै FREE', 'a'], [' अनि एक', 'w']] },
  { t: 7.45, e: 9.00, parts: [['हजार जनाभन्दा बढीले ', 'w'], ['आवेदन', 'a']] },
  { t: 9.00, e: 10.10, parts: [['दिइसक्नुभयो', 'a']] },
  { t: 10.10, e: 11.85, parts: [['हाम्रो ', 'w'], ['शिक्षाको ', 'a'], ['AI for', 'w']] },
  { t: 11.85, e: 13.75, parts: [['Everyone ', 'w'], ['सत्र वटा भिडियो', 'a']] },
  { t: 13.75, e: 15.65, parts: [['लेसन ', 'w'], ['चार घण्टाभन्दा बढीको', 'a']] },
  { t: 15.65, e: 17.73, parts: [['कन्टेन्ट पूरै ', 'w'], ['नेपालीमा Certificate', 'a'], [' सहित', 'w']] },
  { t: 17.73, e: 20.15, parts: [['ChatGPT Claude ', 'w'], ['Gemini Google', 'a']] },
  { t: 20.15, e: 22.55, parts: [['Flow ElevenLabs ', 'w'], ['Canva र', 'a']] },
  { t: 22.55, e: 24.80, parts: [['Cloudflare सबै ', 'w'], ['एउटै कोर्समा', 'a']] },
  { t: 24.80, e: 26.85, parts: [['Prompt लेख्ने ', 'w'], ['RACE framework', 'a']] },
  { t: 26.85, e: 28.85, parts: [['Logo र Social ', 'a'], ['media design', 'w']] },
  { t: 28.85, e: 31.10, parts: [['AI video र नेपाली ', 'w'], ['voiceover CV र', 'a']] },
  { t: 31.10, e: 33.15, parts: [['Google Sheets ', 'a'], ['का काम', 'w']] },
  { t: 33.15, e: 35.13, parts: [['अनि आफ्नै Website ', 'w'], ['बनाएर publish', 'a'], [' गर्नुहुनेछ', 'w']] },
  { t: 35.13, e: 37.35, parts: [['बजारमा यही ', 'a'], ['skills online', 'w']] },
  { t: 37.35, e: 39.65, parts: [['सिक्न पच्चीस सय ', 'w'], ['देखि दश हजारसम्म', 'a']] },
  { t: 39.65, e: 42.20, parts: [['लाग्छ तर डिसेम्बर ', 'w'], ['एकतीस सम्म निःशुल्क', 'a']] },
  { t: 42.20, e: 44.30, parts: [['एक हजार ', 'a'], ['जनाभन्दा बढीले', 'w']] },
  { t: 44.30, e: 46.50, parts: [['आफ्नो ठाउँ ', 'w'], ['पक्का गरिसक्नुभयो', 'a']] },
  { t: 46.50, e: 49.40, parts: [['अब हजुरहरूले पनि ', 'w'], ['आवेदन दिन सक्नुहुन्छ', 'a']] },
  { t: 49.40, e: 52.00, parts: [['एप र वेबसाइट दुवैमा ', 'w'], ['डिसेम्बर एकतीस सम्म', 'a']] },
  { t: 52.00, e: 54.93, parts: [['कोर्स खुल्छ ', 'w'], ['जनवरी एक बाट', 'a']] },
  { t: 54.93, e: 56.60, parts: [['स्क्रिनको ', 'w'], ['QR Code स्क्यान', 'a']] },
  { t: 56.60, e: 58.30, parts: [['गरेर आजै ', 'w'], ['आवेदन दिनुहोस्', 'a']] },
  { t: 58.30, e: 60.75, parts: [['समस्या भए ', 'w'], ['हामीलाई TikTok', 'a']] },
  { t: 60.75, e: 63.00, parts: [['मा message वा ', 'w'], ['comment गर्नुहोस्', 'a']] },
  { t: 63.00, e: 65.80, parts: [['वा स्क्रिनमा देखाइएको ', 'w'], ['WhatsApp नम्बरमा सिधै', 'a']] },
  { t: 65.80, e: 68.76, parts: [['message गर्नुहोस् · ', 'w'], ['साथीलाई पनि ट्याग', 'a'], [' गर्नुहोस्', 'w']] },
];

// Clean crisp SVG logos for the 7 AI tools
const LOGOS = {
  chatgpt: `<svg viewBox="0 0 64 64" width="100%" height="100%" fill="none" stroke="#111827" stroke-width="3.6" stroke-linejoin="round" stroke-linecap="round">
    <path d="M32 10c6 0 11 4.2 12 10 5.6 1 10 5.9 10 12 0 5.4-3.6 10-8.6 11.4-.9 5.5-5.7 9.6-11.4 9.6-4.7 0-8.8-2.8-10.7-6.8-5.7-.9-10.3-5.8-10.3-11.8 0-4.9 3-9.1 7.2-10.9C21 17.5 25.9 10 32 10z"/>
    <path d="M24 27l8-5 8 5v10l-8 5-8-5V27z"/>
    <path d="M32 10v12M48 22l-8 5M48 42l-8-5M32 54V42M16 42l8-5M16 22l8 5"/>
  </svg>`,
  claude: `<svg viewBox="0 0 64 64" width="100%" height="100%">
    <g transform="translate(32,32)" stroke="#D97757" stroke-width="4.4" stroke-linecap="round">
      <line x1="0" y1="-22" x2="0" y2="-6"/>
      <line x1="11" y1="-19" x2="3" y2="-5"/>
      <line x1="19" y1="-11" x2="5" y2="-3"/>
      <line x1="22" y1="0" x2="6" y2="0"/>
      <line x1="19" y1="11" x2="5" y2="3"/>
      <line x1="11" y1="19" x2="3" y2="5"/>
      <line x1="0" y1="22" x2="0" y2="6"/>
      <line x1="-11" y1="19" x2="-3" y2="5"/>
      <line x1="-19" y1="11" x2="-5" y2="3"/>
      <line x1="-22" y1="0" x2="-6" y2="0"/>
      <line x1="-19" y1="-11" x2="-5" y2="-3"/>
      <line x1="-11" y1="-19" x2="-3" y2="-5"/>
    </g>
    <circle cx="32" cy="32" r="5" fill="#D97757"/>
  </svg>`,
  gemini: `<svg viewBox="0 0 64 64" width="100%" height="100%">
    <defs>
      <linearGradient id="gemG" x1="0%" y1="0%" x2="100%" y2="100%">
        <stop offset="0%" stop-color="#4285F4"/>
        <stop offset="40%" stop-color="#34A853"/>
        <stop offset="72%" stop-color="#FBBC05"/>
        <stop offset="100%" stop-color="#EA4335"/>
      </linearGradient>
    </defs>
    <path d="M32 6C34 22 42 30 58 32C42 34 34 42 32 58C30 42 22 34 6 32C22 30 30 22 32 6Z" fill="url(#gemG)"/>
  </svg>`,
  flow: `<svg viewBox="0 0 64 64" width="100%" height="100%">
    <defs>
      <linearGradient id="flG" x1="0%" y1="0%" x2="100%" y2="100%">
        <stop offset="0%" stop-color="#3B82F6"/>
        <stop offset="50%" stop-color="#8B5CF6"/>
        <stop offset="100%" stop-color="#F97316"/>
      </linearGradient>
    </defs>
    <rect x="6" y="6" width="52" height="52" rx="14" fill="#0F172A"/>
    <rect x="13" y="13" width="38" height="38" rx="9" fill="none" stroke="url(#flG)" stroke-width="5"/>
    <rect x="20" y="20" width="24" height="24" rx="5" fill="#FFFFFF"/>
  </svg>`,
  elevenlabs: `<svg viewBox="0 0 64 64" width="100%" height="100%">
    <rect x="6" y="6" width="52" height="52" rx="14" fill="#0A0A0A"/>
    <rect x="22" y="16" width="7" height="32" rx="2" fill="#FFFFFF"/>
    <rect x="35" y="16" width="7" height="32" rx="2" fill="#FFFFFF"/>
  </svg>`,
  canva: `<svg viewBox="0 0 64 64" width="100%" height="100%">
    <defs>
      <linearGradient id="cvG" x1="0%" y1="0%" x2="100%" y2="100%">
        <stop offset="0%" stop-color="#00C4CC"/>
        <stop offset="100%" stop-color="#2684FF"/>
      </linearGradient>
    </defs>
    <circle cx="32" cy="32" r="26" fill="url(#cvG)"/>
    <text x="32" y="38" text-anchor="middle" font-family="Caveat, Poppins, sans-serif" font-weight="700" font-size="22" fill="#FFFFFF">Canva</text>
  </svg>`,
  cloudflare: `<svg viewBox="0 0 64 64" width="100%" height="100%">
    <path d="M46 43H16c-5 0-9-3.8-9-8.5 0-4.4 3.4-8.1 7.9-8.5C16.5 19.6 22.3 15 29.2 15c7.5 0 13.7 5.5 14.6 12.6 1-.3 2-.4 3.1-.4 5.5 0 10.1 3.6 10.1 8 0 4.3-4.9 7.8-11 7.8z" fill="#F38020"/>
    <path d="M45 43h9c2.8 0 5-2 5-4.5s-2.2-4.5-5-4.5c-1 0-1.9.3-2.7.7-.8-2.9-3.5-5-6.8-5-3.9 0-7 3-7 6.8" fill="#FAAE40"/>
  </svg>`,
};

// Build 10x10 colorful seat dots for Scene 7 (exact palette matching ref sheet_01.jpg!)
const DOT_COLORS = ['#0D9488', '#0F766E', '#F59E0B', '#3B82F6', '#F97316', '#10B981', '#8B5CF6', '#14B8A6'];
const seatDotsHtml = Array.from({ length: 100 }, (_, i) => {
  const row = Math.floor(i / 10);
  const col = i % 10;
  // Exact pulsing "तपाईं?" seat sits around row 4 col 6
  if (row === 4 && col === 6) {
    return `<div class="seat-dot seat-you" id="seat-you"><span>तपाईं?</span><div class="seat-ping"></div></div>`;
  }
  const color = DOT_COLORS[(i * 7 + row * 3 + col * 5) % DOT_COLORS.length];
  return `<div class="seat-dot" style="background:${color};"></div>`;
}).join('');

// Build persistent header progress dots HTML
const makeHeader = (activeIdx) => `
  <div class="top-bar">
    <div class="top-brand">
      <div class="hs-mini">HS</div>
      <span class="top-title">AI FOR EVERYONE · FREE</span>
    </div>
    <div class="top-dots">
      ${Array.from({ length: 8 }, (_, i) =>
        `<span class="tdot ${i === activeIdx ? 'active' : i < activeIdx ? 'done' : ''}"></span>`
      ).join('')}
    </div>
  </div>
`;

// Build HTML
const html = `<!DOCTYPE html>
<html lang="ne">
<head>
<meta charset="UTF-8" />
<meta name="viewport" content="width=1080, height=1920, initial-scale=1.0" />
<title>HamroSikshya — AI for Everyone (FREE Replica)</title>
<style>
${fontsCssRaw}
@font-face {
  font-family: 'NotoDeva';
  src: url('assets/fonts/NotoSansDevanagari.ttf') format('truetype');
  font-weight: 100 900;
  font-display: swap;
}

* { box-sizing: border-box; margin: 0; padding: 0; }
html, body {
  width: 1080px;
  height: 1920px;
  overflow: hidden;
  background: #064E43;
  font-family: 'Poppins', 'NotoDeva', 'Inter', sans-serif;
  -webkit-font-smoothing: antialiased;
}

#root {
  position: relative;
  width: 1080px;
  height: 1920px;
  overflow: hidden;
  background: #064E43;
}

.scene {
  position: absolute;
  inset: 0;
  width: 1080px;
  height: 1920px;
  overflow: hidden;
  opacity: 0;
  visibility: hidden;
}

/* ====== EMERALD SUNBURST BG (S1 & S2) ====== */
.sunburst-bg {
  position: absolute;
  inset: 0;
  background: radial-gradient(circle at 50% 44%, #0E8A74 0%, #076353 45%, #044137 100%);
  overflow: hidden;
}
.sunburst-rays {
  position: absolute;
  top: 44%;
  left: 50%;
  width: 2800px;
  height: 2800px;
  margin-left: -1400px;
  margin-top: -1400px;
  background: repeating-conic-gradient(
    from 0deg,
    rgba(255, 255, 255, 0.09) 0deg 10deg,
    transparent 10deg 20deg
  );
}
.sunburst-vignette {
  position: absolute;
  inset: 0;
  background: radial-gradient(circle at 50% 45%, transparent 25%, rgba(2, 36, 31, 0.55) 100%);
}

/* ====== CREAM GRID BG (S3 - S10) ====== */
.cream-bg {
  position: absolute;
  inset: 0;
  background:
    linear-gradient(rgba(15, 118, 110, 0.055) 1px, transparent 1px),
    linear-gradient(90deg, rgba(15, 118, 110, 0.055) 1px, transparent 1px),
    radial-gradient(circle at 88% 8%, rgba(16, 185, 129, 0.14), transparent 36%),
    radial-gradient(circle at 12% 92%, rgba(245, 158, 11, 0.10), transparent 34%),
    #F3FAF7;
  background-size: 64px 64px, 64px 64px, 100% 100%, 100% 100%, 100% 100%;
}

/* ====== PERSISTENT TOP BAR (S3-S10) ====== */
.top-bar {
  position: absolute;
  top: 96px;
  left: 72px;
  right: 72px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  z-index: 20;
}
.top-brand {
  display: flex;
  align-items: center;
  gap: 16px;
}
.hs-mini {
  width: 50px;
  height: 50px;
  border-radius: 14px;
  background: linear-gradient(135deg, #0E7A65, #064E43);
  color: #fff;
  font-weight: 800;
  font-size: 20px;
  display: flex;
  align-items: center;
  justify-content: center;
  letter-spacing: -0.02em;
  box-shadow: 0 8px 20px rgba(6, 78, 67, 0.25);
}
.top-title {
  font-size: 22px;
  font-weight: 800;
  color: #064E43;
  letter-spacing: 0.06em;
}
.top-dots {
  display: flex;
  align-items: center;
  gap: 9px;
}
.tdot {
  width: 11px;
  height: 11px;
  border-radius: 999px;
  background: rgba(6, 78, 67, 0.18);
}
.tdot.done { background: #10B981; }
.tdot.active {
  width: 30px;
  background: #F59E0B;
}

/* ====== SECTION HEADERS ====== */
.sec-head {
  position: absolute;
  top: 210px;
  left: 72px;
  right: 72px;
  display: flex;
  align-items: center;
  gap: 24px;
  z-index: 15;
}
.sec-icon {
  width: 96px;
  height: 96px;
  border-radius: 26px;
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
  box-shadow: 0 18px 34px rgba(15, 23, 42, 0.14);
}
.sec-meta {
  display: flex;
  flex-direction: column;
  gap: 10px;
}
.sec-pill {
  display: inline-flex;
  align-self: flex-start;
  padding: 7px 20px;
  border-radius: 999px;
  font-size: 20px;
  font-weight: 800;
  letter-spacing: 0.08em;
  color: #FFFFFF;
  background: #064E43;
}
.sec-title {
  font-size: 62px;
  font-weight: 900;
  color: #063830;
  line-height: 1.1;
  font-family: 'NotoDeva', 'Poppins', sans-serif;
}
.sec-underline {
  position: absolute;
  top: 344px;
  left: 72px;
  right: 72px;
  height: 8px;
  border-radius: 999px;
  transform-origin: left center;
}

/* ====== SCENE 1: HOOK ====== */
.s1-wrap {
  position: relative;
  z-index: 10;
  width: 100%;
  height: 100%;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  padding-bottom: 120px;
  gap: 36px;
}
.logo-pill {
  background: #FFFFFF;
  border-radius: 28px;
  padding: 20px 38px;
  box-shadow: 0 24px 60px rgba(0, 0, 0, 0.25);
  display: flex;
  align-items: center;
  justify-content: center;
}
.logo-pill img {
  height: 86px;
  width: auto;
  display: block;
}
.s1-top-word {
  font-size: 86px;
  font-weight: 900;
  color: #FFFFFF;
  font-family: 'NotoDeva', 'Poppins', sans-serif;
  text-shadow: 0 12px 30px rgba(0, 0, 0, 0.28);
  letter-spacing: -0.01em;
}
.free-badge {
  background: linear-gradient(135deg, #FB923C 0%, #F59E0B 55%, #EA580C 100%);
  border: 10px solid #FFFFFF;
  border-radius: 40px;
  padding: 18px 86px;
  transform: rotate(-4deg);
  box-shadow: 0 28px 65px rgba(0, 0, 0, 0.34), 0 14px 0 #043A31;
}
.free-badge span {
  display: block;
  font-size: 162px;
  font-weight: 900;
  color: #FFFFFF;
  line-height: 1.02;
  letter-spacing: 0.02em;
  text-shadow: 0 10px 0 rgba(124, 45, 18, 0.35);
}
.s1-bottom-word {
  font-size: 98px;
  font-weight: 900;
  color: #FFFFFF;
  font-family: 'NotoDeva', 'Poppins', sans-serif;
  text-shadow: 0 14px 32px rgba(0, 0, 0, 0.28);
}
.bot-chip {
  width: 96px;
  height: 96px;
  border-radius: 28px;
  background: rgba(255, 255, 255, 0.16);
  border: 3px solid rgba(255, 255, 255, 0.42);
  display: flex;
  align-items: center;
  justify-content: center;
  margin-top: 10px;
}

/* ====== SCENE 2: PRICE STRIKE ====== */
.s2-wrap {
  position: relative;
  z-index: 10;
  width: 100%;
  height: 100%;
  display: flex;
  flex-direction: column;
  align-items: center;
  padding: 170px 60px 260px;
  gap: 44px;
}
.s2-tools-row {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 18px;
}
.mini-tool {
  width: 112px;
  height: 112px;
  background: #FFFFFF;
  border-radius: 28px;
  padding: 18px;
  box-shadow: 0 16px 32px rgba(0, 0, 0, 0.24);
  display: flex;
  align-items: center;
  justify-content: center;
}
.s2-sub {
  font-size: 52px;
  font-weight: 800;
  color: #E6FFFA;
  font-family: 'NotoDeva', 'Poppins', sans-serif;
  text-shadow: 0 8px 20px rgba(0, 0, 0, 0.22);
  margin-top: 36px;
}
.price-box {
  position: relative;
  background: #FFFFFF;
  border-radius: 40px;
  padding: 46px 76px;
  box-shadow: 0 32px 70px rgba(0, 0, 0, 0.30);
  min-width: 780px;
  text-align: center;
}
.price-num {
  font-size: 132px;
  font-weight: 900;
  color: #063830;
  letter-spacing: -0.03em;
  line-height: 1;
}
.strike-svg {
  position: absolute;
  inset: -12px -18px;
  width: calc(100% + 36px);
  height: calc(100% + 24px);
  pointer-events: none;
}
.s2-free-wrap {
  margin-top: 10px;
}
.social-proof-pill {
  margin-top: 26px;
  background: #FFFFFF;
  border-radius: 999px;
  padding: 20px 42px;
  display: flex;
  align-items: center;
  gap: 22px;
  box-shadow: 0 22px 46px rgba(0, 0, 0, 0.26);
}
.av-stack {
  display: flex;
  align-items: center;
}
.av-dot {
  width: 52px;
  height: 52px;
  border-radius: 50%;
  border: 4px solid #FFFFFF;
  margin-left: -14px;
  display: flex;
  align-items: center;
  justify-content: center;
  color: #FFFFFF;
  font-size: 22px;
  font-weight: 800;
}
.av-dot:first-child { margin-left: 0; }
.social-proof-text {
  font-size: 38px;
  font-weight: 800;
  color: #063830;
  font-family: 'NotoDeva', 'Poppins', sans-serif;
}

/* ====== SCENE 3: APP OVERVIEW ====== */
.s3-title-block {
  position: absolute;
  top: 196px;
  left: 72px;
  right: 72px;
  z-index: 15;
}
.s3-kicker {
  font-size: 24px;
  font-weight: 800;
  letter-spacing: 0.14em;
  color: #0E7A65;
  margin-bottom: 14px;
}
.s3-title-row {
  display: flex;
  align-items: center;
  gap: 24px;
}
.s3-icon-badge {
  width: 86px;
  height: 86px;
  border-radius: 24px;
  background: linear-gradient(135deg, #0D9488, #064E43);
  color: #FFFFFF;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 40px;
  box-shadow: 0 18px 34px rgba(6, 78, 67, 0.25);
}
.s3-main-title {
  font-size: 76px;
  font-weight: 900;
  color: #063830;
  letter-spacing: -0.025em;
}
.s3-stage {
  position: absolute;
  top: 410px;
  left: 64px;
  right: 64px;
  bottom: 300px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 38px;
  z-index: 12;
}
.phone-frame {
  width: 500px;
  height: 980px;
  background: #0B1220;
  border-radius: 62px;
  padding: 20px;
  box-shadow: 0 42px 86px rgba(6, 56, 48, 0.28), inset 0 0 0 4px #334155;
  transform: rotate(-3.5deg);
  flex-shrink: 0;
  position: relative;
}
.phone-notch {
  position: absolute;
  top: 30px;
  left: 50%;
  transform: translateX(-50%);
  width: 140px;
  height: 30px;
  border-radius: 999px;
  background: #020617;
  z-index: 5;
}
.phone-screen {
  width: 100%;
  height: 100%;
  border-radius: 44px;
  overflow: hidden;
  background: #FFFFFF;
  position: relative;
}
.phone-screen img {
  width: 100%;
  height: 100%;
  object-fit: contain;
  object-position: center center;
  background: #FFFFFF;
  display: block;
}
.stats-col {
  flex: 1;
  display: flex;
  flex-direction: column;
  gap: 28px;
}
.stat-tile {
  background: #FFFFFF;
  border-radius: 32px;
  padding: 32px 30px;
  border: 2px solid rgba(6, 78, 67, 0.08);
  box-shadow: 0 18px 40px rgba(6, 56, 48, 0.10);
  display: flex;
  flex-direction: column;
  gap: 8px;
}
.stat-icon {
  font-size: 38px;
  line-height: 1;
  margin-bottom: 6px;
}
.stat-big {
  font-size: 58px;
  font-weight: 900;
  color: #063830;
  line-height: 1.05;
  font-family: 'Poppins', 'NotoDeva', sans-serif;
}
.stat-label {
  font-size: 30px;
  font-weight: 700;
  color: #475569;
  font-family: 'NotoDeva', 'Poppins', sans-serif;
}

/* ====== SCENE 4: AI TOOLS GRID ====== */
.tools-grid {
  position: absolute;
  top: 455px;
  left: 72px;
  right: 72px;
  display: flex;
  flex-wrap: wrap;
  justify-content: center;
  gap: 44px 36px;
  z-index: 12;
}
.tool-card-wrap {
  width: 280px;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 20px;
}
.tool-card-box {
  width: 228px;
  height: 228px;
  border-radius: 48px;
  background: #FFFFFF;
  padding: 38px;
  border: 2px solid rgba(6, 78, 67, 0.08);
  box-shadow: 0 24px 48px rgba(6, 56, 48, 0.12);
  display: flex;
  align-items: center;
  justify-content: center;
}
.tool-name {
  font-size: 34px;
  font-weight: 800;
  color: #0F172A;
  text-align: center;
}

/* ====== SCENE 5: SYLLABUS ====== */
.syl-list {
  position: absolute;
  top: 425px;
  left: 72px;
  right: 72px;
  display: flex;
  flex-direction: column;
  gap: 32px;
  z-index: 12;
}
.syl-card {
  background: #FFFFFF;
  border-radius: 32px;
  padding: 34px 36px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 26px;
  box-shadow: 0 20px 44px rgba(6, 56, 48, 0.10);
  border: 2px solid rgba(15, 23, 42, 0.05);
  border-left-width: 14px;
}
.syl-left {
  display: flex;
  align-items: center;
  gap: 28px;
}
.syl-emoji {
  width: 86px;
  height: 86px;
  border-radius: 24px;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 42px;
  flex-shrink: 0;
}
.syl-title {
  font-size: 42px;
  font-weight: 900;
  color: #063830;
  font-family: 'Poppins', 'NotoDeva', sans-serif;
  line-height: 1.15;
}
.syl-desc {
  font-size: 27px;
  font-weight: 600;
  color: #475569;
  margin-top: 6px;
  font-family: 'Poppins', 'NotoDeva', sans-serif;
}
.syl-badge {
  min-width: 132px;
  padding: 16px 20px;
  border-radius: 22px;
  color: #FFFFFF;
  text-align: center;
  flex-shrink: 0;
  box-shadow: 0 12px 24px rgba(0, 0, 0, 0.12);
}
.syl-badge strong {
  display: block;
  font-size: 46px;
  font-weight: 900;
  line-height: 1;
}
.syl-badge span {
  display: block;
  font-size: 16px;
  font-weight: 800;
  letter-spacing: 0.08em;
  margin-top: 4px;
}

/* ====== SCENE 6: MARKET PRICE ====== */
.mkt-card {
  position: absolute;
  top: 520px;
  left: 72px;
  right: 72px;
  background: #FFFFFF;
  border-radius: 44px;
  padding: 72px 62px 76px;
  border: 2px solid rgba(6, 78, 67, 0.09);
  box-shadow: 0 34px 72px rgba(6, 56, 48, 0.13);
  z-index: 12;
  display: flex;
  flex-direction: column;
  gap: 54px;
}
.mkt-sub {
  font-size: 42px;
  font-weight: 700;
  color: #334155;
  text-align: center;
  font-family: 'NotoDeva', 'Poppins', sans-serif;
}
.mkt-bar-track {
  width: 100%;
  height: 54px;
  border-radius: 999px;
  background: #E2E8F0;
  overflow: hidden;
  padding: 6px;
}
.mkt-bar-fill {
  width: 100%;
  height: 100%;
  border-radius: 999px;
  background: linear-gradient(90deg, #F59E0B 0%, #F97316 55%, #EF4444 100%);
  transform-origin: left center;
}
.mkt-prices {
  position: relative;
  display: flex;
  justify-content: space-between;
  align-items: flex-end;
}
.mkt-pbox {
  display: flex;
  flex-direction: column;
  gap: 8px;
}
.mkt-pbox.right { text-align: right; }
.mkt-pval {
  font-size: 74px;
  font-weight: 900;
  color: #063830;
  line-height: 1;
}
.mkt-plbl {
  font-size: 32px;
  font-weight: 700;
  color: #64748B;
  font-family: 'NotoDeva', 'Poppins', sans-serif;
}
.mkt-strike {
  position: absolute;
  left: -14px;
  right: -14px;
  top: 6px;
  height: 76px;
  pointer-events: none;
}

/* ====== SCENE 7: 10x10 SEAT MATRIX ====== */
.matrix-wrap {
  position: absolute;
  top: 430px;
  left: 72px;
  right: 72px;
  background: #FFFFFF;
  border-radius: 44px;
  padding: 50px;
  border: 2px solid rgba(6, 78, 67, 0.08);
  box-shadow: 0 30px 64px rgba(6, 56, 48, 0.12);
  display: grid;
  grid-template-columns: repeat(10, 1fr);
  gap: 18px;
  z-index: 12;
}
.seat-dot {
  width: 100%;
  aspect-ratio: 1;
  border-radius: 50%;
  position: relative;
}
.seat-you {
  background: #F97316 !important;
  box-shadow: 0 0 0 8px rgba(249, 115, 22, 0.28);
  display: flex;
  align-items: center;
  justify-content: center;
  z-index: 4;
}
.seat-you span {
  font-size: 19px;
  font-weight: 900;
  color: #FFFFFF;
  font-family: 'NotoDeva', 'Poppins', sans-serif;
  transform: scale(1.1);
}
.seat-ping {
  position: absolute;
  inset: -12px;
  border-radius: 50%;
  border: 5px solid #F97316;
  opacity: 0.7;
}
.matrix-footer {
  position: absolute;
  top: 1380px;
  left: 72px;
  right: 72px;
  text-align: center;
  z-index: 12;
  display: flex;
  flex-direction: column;
  gap: 14px;
}
.matrix-f1 {
  font-size: 50px;
  font-weight: 900;
  color: #063830;
  font-family: 'NotoDeva', 'Poppins', sans-serif;
}
.matrix-f2 {
  font-size: 56px;
  font-weight: 900;
  color: #EA580C;
  font-family: 'NotoDeva', 'Poppins', sans-serif;
}

/* ====== SCENE 8: DATES ====== */
.dates-stage {
  position: absolute;
  top: 480px;
  left: 72px;
  right: 72px;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 34px;
  z-index: 12;
}
.cal-card {
  width: 396px;
  border-radius: 44px;
  overflow: hidden;
  background: #FFFFFF;
  box-shadow: 0 34px 68px rgba(6, 56, 48, 0.16);
  border: 3px solid rgba(15, 23, 42, 0.06);
  text-align: center;
}
.cal-top {
  padding: 28px;
  font-size: 46px;
  font-weight: 900;
  letter-spacing: 0.14em;
  color: #FFFFFF;
}
.cal-top.dec { background: #E11D48; }
.cal-top.jan { background: #0E7A65; }
.cal-day {
  font-size: 204px;
  font-weight: 900;
  color: #0F172A;
  line-height: 1.05;
  padding-top: 30px;
}
.cal-sub {
  font-size: 32px;
  font-weight: 800;
  padding: 14px 24px 48px;
  font-family: 'NotoDeva', 'Poppins', sans-serif;
}
.cal-sub.dec { color: #E11D48; }
.cal-sub.jan { color: #0E7A65; }
.cal-arrow {
  font-size: 76px;
  font-weight: 900;
  color: #063830;
}
.urgency-pill {
  position: absolute;
  top: 1120px;
  left: 50%;
  transform: translateX(-50%);
  background: #FFFBEB;
  border: 3px solid #F59E0B;
  border-radius: 999px;
  padding: 24px 58px;
  font-size: 46px;
  font-weight: 900;
  color: #B45309;
  font-family: 'NotoDeva', 'Poppins', sans-serif;
  box-shadow: 0 22px 46px rgba(245, 158, 11, 0.18);
  white-space: nowrap;
  z-index: 12;
}

/* ====== SCENE 9: QR REGISTER ====== */
.s9-wrap {
  position: relative;
  z-index: 12;
  width: 100%;
  height: 100%;
  display: flex;
  flex-direction: column;
  align-items: center;
  padding: 225px 72px 260px;
  gap: 36px;
}
.s9-title {
  font-size: 78px;
  font-weight: 900;
  color: #063830;
  letter-spacing: -0.025em;
  line-height: 1.05;
}
.s9-sub {
  font-size: 42px;
  font-weight: 800;
  color: #EA580C;
  margin-top: -18px;
}
.qr-card {
  position: relative;
  background: #FFFFFF;
  border-radius: 44px;
  padding: 36px 36px 28px;
  border: 6px solid #0E7A65;
  box-shadow: 0 36px 76px rgba(6, 56, 48, 0.18);
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 20px;
  overflow: hidden;
}
.qr-card img {
  width: 500px;
  height: 500px;
  display: block;
  object-fit: contain;
}
.qr-scan-line {
  position: absolute;
  left: 36px;
  right: 36px;
  top: 46px;
  height: 8px;
  border-radius: 999px;
  background: linear-gradient(90deg, transparent, #F59E0B, #EA580C, #F59E0B, transparent);
  box-shadow: 0 0 24px rgba(245, 158, 11, 0.85);
}
.qr-caption {
  font-size: 28px;
  font-weight: 900;
  color: #064E43;
  letter-spacing: 0.16em;
}
.s9-free-pill {
  background: linear-gradient(135deg, #0E7A65, #064E43);
  color: #FFFFFF;
  border-radius: 999px;
  padding: 24px 66px;
  font-size: 46px;
  font-weight: 900;
  font-family: 'NotoDeva', 'Poppins', sans-serif;
  box-shadow: 0 22px 46px rgba(6, 78, 67, 0.28);
}
.s9-notes {
  text-align: center;
  font-size: 32px;
  font-weight: 700;
  color: #334155;
  line-height: 1.55;
  font-family: 'NotoDeva', 'Poppins', sans-serif;
}

/* ====== SCENE 10: HELP & SUPPORT ====== */
.s10-stage {
  position: absolute;
  top: 410px;
  left: 72px;
  right: 72px;
  display: flex;
  flex-direction: column;
  gap: 38px;
  z-index: 12;
}
.s10-row2 {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 30px;
}
.help-card {
  background: #FFFFFF;
  border-radius: 34px;
  padding: 38px 28px;
  text-align: center;
  border: 2px solid rgba(6, 78, 67, 0.08);
  box-shadow: 0 20px 44px rgba(6, 56, 48, 0.10);
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 12px;
}
.help-icon {
  font-size: 56px;
  line-height: 1;
}
.help-title {
  font-size: 38px;
  font-weight: 900;
  color: #063830;
  font-family: 'NotoDeva', 'Poppins', sans-serif;
}
.help-sub {
  font-size: 28px;
  font-weight: 700;
  color: #0E7A65;
}
.wa-banner {
  background: linear-gradient(135deg, #22C55E 0%, #16A34A 100%);
  border-radius: 40px;
  padding: 46px 40px;
  text-align: center;
  color: #FFFFFF;
  box-shadow: 0 28px 60px rgba(22, 163, 74, 0.34);
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 14px;
}
.wa-top {
  display: flex;
  align-items: center;
  gap: 16px;
  font-size: 40px;
  font-weight: 800;
}
.wa-num {
  font-size: 74px;
  font-weight: 900;
  letter-spacing: -0.02em;
  line-height: 1.05;
}
.s10-bottom {
  display: grid;
  grid-template-columns: 380px 1fr;
  gap: 34px;
  align-items: center;
}
.s10-qr {
  background: #FFFFFF;
  border-radius: 34px;
  padding: 24px 24px 18px;
  border: 5px solid #0E7A65;
  box-shadow: 0 24px 50px rgba(6, 56, 48, 0.14);
  text-align: center;
}
.s10-qr img {
  width: 316px;
  height: 316px;
  display: block;
  margin: 0 auto 12px;
}
.s10-qr span {
  font-size: 21px;
  font-weight: 900;
  color: #064E43;
  letter-spacing: 0.12em;
}
.s10-check-card {
  background: #FFFFFF;
  border-radius: 34px;
  padding: 42px 36px;
  border: 2px solid rgba(6, 78, 67, 0.08);
  box-shadow: 0 20px 44px rgba(6, 56, 48, 0.10);
  display: flex;
  flex-direction: column;
  gap: 32px;
}
.chk-item {
  font-size: 42px;
  font-weight: 900;
  color: #063830;
  font-family: 'NotoDeva', 'Poppins', sans-serif;
  display: flex;
  align-items: center;
  gap: 18px;
}

/* ====== PERSISTENT BOTTOM NEPALI CAPTION PILL ====== */
.cap-host {
  position: absolute;
  bottom: 108px;
  left: 64px;
  right: 64px;
  display: flex;
  justify-content: center;
  z-index: 90;
  pointer-events: none;
}
.cap-pill {
  background: #063F36;
  border: 3px solid #128571;
  border-radius: 999px;
  padding: 18px 36px 18px 22px;
  display: flex;
  align-items: center;
  gap: 22px;
  box-shadow: 0 18px 42px rgba(2, 36, 31, 0.42);
  max-width: 960px;
}
.cap-avatar {
  width: 66px;
  height: 66px;
  border-radius: 20px;
  background: linear-gradient(135deg, #FB923C, #F59E0B);
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 36px;
  flex-shrink: 0;
  box-shadow: 0 8px 18px rgba(0, 0, 0, 0.2);
}
.cap-text {
  font-size: 38px;
  font-weight: 800;
  color: #FFFFFF;
  font-family: 'NotoDeva', 'Poppins', sans-serif;
  line-height: 1.25;
}
.cap-amber { color: #FBBF24; }
</style>
</head>
<body>
<div id="root" data-composition-id="hamro-sikshya-replica" data-width="1080" data-height="1920" data-duration="${DURATION}">

  <!-- SCENE 1: HOOK (0.00 - 2.33s) -->
  <section class="scene" id="sc1">
    <div class="sunburst-bg">
      <div class="sunburst-rays" id="rays1"></div>
      <div class="sunburst-vignette"></div>
    </div>
    <div class="s1-wrap">
      <div class="logo-pill" id="s1-logo"><img src="assets/img/logo.png" alt="HamroSikshya" /></div>
      <div class="s1-top-word" id="s1-w1">सबैका लागि</div>
      <div class="free-badge" id="s1-free"><span>FREE</span></div>
      <div class="s1-bottom-word" id="s1-w2">AI ट्रेनिङ</div>
      <div class="bot-chip" id="s1-bot">
        <svg viewBox="0 0 64 64" width="56" height="56" fill="none" stroke="#FFFFFF" stroke-width="4" stroke-linecap="round" stroke-linejoin="round">
          <rect x="14" y="20" width="36" height="28" rx="8"/>
          <line x1="32" y1="10" x2="32" y2="20"/>
          <circle cx="32" cy="8" r="3" fill="#FBBF24" stroke="none"/>
          <circle cx="24" cy="34" r="3" fill="#FFFFFF" stroke="none"/>
          <circle cx="40" cy="34" r="3" fill="#FFFFFF" stroke="none"/>
          <path d="M26 42h12"/>
        </svg>
      </div>
    </div>
  </section>

  <!-- SCENE 2: PRICE STRIKE (2.33 - 10.10s) -->
  <section class="scene" id="sc2">
    <div class="sunburst-bg">
      <div class="sunburst-rays" id="rays2"></div>
      <div class="sunburst-vignette"></div>
    </div>
    <div class="s2-wrap">
      <div class="s2-tools-row">
        <div class="mini-tool s2-t">${LOGOS.chatgpt}</div>
        <div class="mini-tool s2-t">${LOGOS.claude}</div>
        <div class="mini-tool s2-t">${LOGOS.gemini}</div>
        <div class="mini-tool s2-t">${LOGOS.flow}</div>
        <div class="mini-tool s2-t">${LOGOS.elevenlabs}</div>
        <div class="mini-tool s2-t">${LOGOS.canva}</div>
        <div class="mini-tool s2-t">${LOGOS.cloudflare}</div>
      </div>
      <div class="s2-sub" id="s2-sub">बजारमा AI Course को मूल्य</div>
      <div class="price-box" id="s2-pbox">
        <div class="price-num" id="s2-price-num">Rs 2,500</div>
        <svg class="strike-svg" viewBox="0 0 800 220" preserveAspectRatio="none">
          <path id="s2-strike-line" d="M 35 168 L 765 56" stroke="#EF4444" stroke-width="24" stroke-linecap="round" fill="none" stroke-dasharray="760" stroke-dashoffset="760"/>
        </svg>
      </div>
      <div class="s2-free-wrap" id="s2-free">
        <div class="free-badge" style="padding:14px 86px;"><span>FREE</span></div>
      </div>
      <div class="social-proof-pill" id="s2-proof">
        <div class="av-stack">
          <div class="av-dot" style="background:#0D9488;">R</div>
          <div class="av-dot" style="background:#F59E0B;">S</div>
          <div class="av-dot" style="background:#3B82F6;">A</div>
          <div class="av-dot" style="background:#E11D48;">P</div>
        </div>
        <div class="social-proof-text">1,000+ ले आवेदन दिइसके!</div>
      </div>
    </div>
  </section>

  <!-- SCENE 3: APP OVERVIEW (10.10 - 17.73s) -->
  <section class="scene" id="sc3">
    <div class="cream-bg"></div>
    ${makeHeader(0)}
    <div class="s3-title-block" id="s3-head">
      <div class="s3-kicker">HAMRO SIKSHYA APP</div>
      <div class="s3-title-row">
        <div class="s3-icon-badge">✨</div>
        <div class="s3-main-title">AI for Everyone</div>
      </div>
    </div>
    <div class="s3-stage">
      <div class="phone-frame" id="s3-phone">
        <div class="phone-notch"></div>
        <div class="phone-screen"><img src="assets/img/app_screen.png" alt="App Screen" /></div>
      </div>
      <div class="stats-col">
        <div class="stat-tile s3-stat"><div class="stat-icon">🎬</div><div class="stat-big">17</div><div class="stat-label">Video Lessons</div></div>
        <div class="stat-tile s3-stat"><div class="stat-icon">⏱️</div><div class="stat-big">4+ घण्टा</div><div class="stat-label">भिडियो कन्टेन्ट</div></div>
        <div class="stat-tile s3-stat"><div class="stat-icon">🇳🇵</div><div class="stat-big">नेपाली</div><div class="stat-label">भाषामा</div></div>
        <div class="stat-tile s3-stat"><div class="stat-icon">🏅</div><div class="stat-big">Certificate</div><div class="stat-label">आफ्नै नाममा</div></div>
      </div>
    </div>
  </section>

  <!-- SCENE 4: AI TOOLS GRID (17.73 - 24.80s) -->
  <section class="scene" id="sc4">
    <div class="cream-bg"></div>
    ${makeHeader(1)}
    <div class="sec-head" id="s4-head">
      <div class="sec-icon" style="background:linear-gradient(135deg,#FB923C,#EA580C);color:#fff;font-size:48px;">🛠️</div>
      <div class="sec-meta">
        <span class="sec-pill">TOOLS YOU WILL USE</span>
        <div class="sec-title">कुन कुन AI Tools?</div>
      </div>
    </div>
    <div class="sec-underline" id="s4-line" style="background:#F59E0B;"></div>
    <div class="tools-grid">
      <div class="tool-card-wrap s4-t"><div class="tool-card-box">${LOGOS.chatgpt}</div><div class="tool-name">ChatGPT</div></div>
      <div class="tool-card-wrap s4-t"><div class="tool-card-box">${LOGOS.claude}</div><div class="tool-name">Claude</div></div>
      <div class="tool-card-wrap s4-t"><div class="tool-card-box">${LOGOS.gemini}</div><div class="tool-name">Gemini</div></div>
      <div class="tool-card-wrap s4-t"><div class="tool-card-box">${LOGOS.flow}</div><div class="tool-name">Google Flow</div></div>
      <div class="tool-card-wrap s4-t"><div class="tool-card-box">${LOGOS.elevenlabs}</div><div class="tool-name">ElevenLabs</div></div>
      <div class="tool-card-wrap s4-t"><div class="tool-card-box">${LOGOS.canva}</div><div class="tool-name">Canva</div></div>
      <div class="tool-card-wrap s4-t"><div class="tool-card-box">${LOGOS.cloudflare}</div><div class="tool-name">Cloudflare</div></div>
    </div>
  </section>

  <!-- SCENE 5: SYLLABUS (24.80 - 35.13s) -->
  <section class="scene" id="sc5">
    <div class="cream-bg"></div>
    ${makeHeader(2)}
    <div class="sec-head" id="s5-head">
      <div class="sec-icon" style="background:linear-gradient(135deg,#0D9488,#064E43);color:#fff;font-size:46px;">📚</div>
      <div class="sec-meta">
        <span class="sec-pill">5 SECTIONS · 17 LESSONS</span>
        <div class="sec-title">के के सिकिन्छ?</div>
      </div>
    </div>
    <div class="sec-underline" id="s5-line" style="background:#0E7A65;"></div>
    <div class="syl-list">
      <div class="syl-card s5-c" style="border-left-color:#0D9488;">
        <div class="syl-left"><div class="syl-emoji" style="background:#CCFBF1;">💡</div><div><div class="syl-title">Prompting Basics</div><div class="syl-desc">RACE Framework · Custom Instructions</div></div></div>
        <div class="syl-badge" style="background:#0D9488;"><strong>2</strong><span>LESSONS</span></div>
      </div>
      <div class="syl-card s5-c" style="border-left-color:#F59E0B;">
        <div class="syl-left"><div class="syl-emoji" style="background:#FEF3C7;">🎨</div><div><div class="syl-title">Branding र Design</div><div class="syl-desc">Logo · Banner · Post · Canva</div></div></div>
        <div class="syl-badge" style="background:#F59E0B;"><strong>5</strong><span>LESSONS</span></div>
      </div>
      <div class="syl-card s5-c" style="border-left-color:#7C3AED;">
        <div class="syl-left"><div class="syl-emoji" style="background:#EDE9FE;">🎥</div><div><div class="syl-title">AI Video र Voice</div><div class="syl-desc">Google Flow · ElevenLabs · नेपाली Voiceover</div></div></div>
        <div class="syl-badge" style="background:#7C3AED;"><strong>3</strong><span>LESSONS</span></div>
      </div>
      <div class="syl-card s5-c" style="border-left-color:#2563EB;">
        <div class="syl-left"><div class="syl-emoji" style="background:#DBEAFE;">📊</div><div><div class="syl-title">AI for Productivity</div><div class="syl-desc">CV · Cover Letter · Sheets · Slides</div></div></div>
        <div class="syl-badge" style="background:#2563EB;"><strong>4</strong><span>LESSONS</span></div>
      </div>
      <div class="syl-card s5-c" style="border-left-color:#E11D48;">
        <div class="syl-left"><div class="syl-emoji" style="background:#FFE4E6;">🌐</div><div><div class="syl-title">Website बनाएर Publish</div><div class="syl-desc">Cloudflare · Domain · SEO</div></div></div>
        <div class="syl-badge" style="background:#E11D48;"><strong>3</strong><span>LESSONS</span></div>
      </div>
    </div>
  </section>

  <!-- SCENE 6: MARKET PRICE (35.13 - 42.20s) -->
  <section class="scene" id="sc6">
    <div class="cream-bg"></div>
    ${makeHeader(3)}
    <div class="sec-head" id="s6-head">
      <div class="sec-icon" style="background:linear-gradient(135deg,#F43F5E,#E11D48);color:#fff;font-size:48px;">💰</div>
      <div class="sec-meta">
        <span class="sec-pill" style="background:#E11D48;">MARKET PRICE</span>
        <div class="sec-title">बजारमा कति लाग्छ?</div>
      </div>
    </div>
    <div class="mkt-card" id="s6-card">
      <div class="mkt-sub">यही Skills अरू ठाउँमा Online सिक्न</div>
      <div class="mkt-bar-track"><div class="mkt-bar-fill" id="s6-bar"></div></div>
      <div class="mkt-prices">
        <div class="mkt-pbox"><div class="mkt-pval" id="s6-p1">Rs 2,500</div><div class="mkt-plbl">देखि</div></div>
        <div class="mkt-pbox right"><div class="mkt-pval" id="s6-p2">Rs 0</div><div class="mkt-plbl">सम्म</div></div>
        <svg class="mkt-strike" viewBox="0 0 820 80" preserveAspectRatio="none">
          <path id="s6-strike-line" d="M 10 42 L 810 42" stroke="#EF4444" stroke-width="14" stroke-linecap="round" fill="none" stroke-dasharray="820" stroke-dashoffset="820"/>
        </svg>
      </div>
    </div>
  </section>

  <!-- SCENE 7: 10x10 SEAT MATRIX (42.20 - 49.40s) -->
  <section class="scene" id="sc7">
    <div class="cream-bg"></div>
    ${makeHeader(4)}
    <div class="sec-head" id="s7-head">
      <div class="sec-icon" style="background:linear-gradient(135deg,#FBBF24,#EA580C);color:#fff;font-size:46px;">🙌</div>
      <div class="sec-meta">
        <span class="sec-pill" style="background:#EA580C;">अब हजुरको पालो</span>
        <div class="sec-title">तपाईंको ठाउँ बाँकी!</div>
      </div>
    </div>
    <div class="matrix-wrap" id="s7-matrix">${seatDotsHtml}</div>
    <div class="matrix-footer" id="s7-foot">
      <div class="matrix-f1">१,०००+ ले ठाउँ पक्का गरिसके</div>
      <div class="matrix-f2">अब हजुरहरूको पालो! 🙌</div>
    </div>
  </section>

  <!-- SCENE 8: IMPORTANT DATES (49.40 - 54.93s) -->
  <section class="scene" id="sc8">
    <div class="cream-bg"></div>
    ${makeHeader(5)}
    <div class="sec-head" id="s8-head">
      <div class="sec-icon" style="background:linear-gradient(135deg,#FB7185,#E11D48);color:#fff;font-size:46px;">📅</div>
      <div class="sec-meta">
        <span class="sec-pill" style="background:#E11D48;">IMPORTANT DATES</span>
        <div class="sec-title">ढिला नगर्नुहोस्!</div>
      </div>
    </div>
    <div class="dates-stage">
      <div class="cal-card" id="s8-dec">
        <div class="cal-top dec">DEC</div>
        <div class="cal-day">31</div>
        <div class="cal-sub dec">Free Registration<br/>अन्तिम दिन</div>
      </div>
      <div class="cal-arrow" id="s8-arrow">→</div>
      <div class="cal-card" id="s8-jan">
        <div class="cal-top jan">JAN</div>
        <div class="cal-day">1</div>
        <div class="cal-sub jan">कोर्स Access सुरु<br/>&nbsp;</div>
      </div>
    </div>
    <div class="urgency-pill" id="s8-urg">⌛ सीमित समय मात्र</div>
  </section>

  <!-- SCENE 9: QR REGISTER CTA (54.93 - 58.30s) -->
  <section class="scene" id="sc9">
    <div class="cream-bg"></div>
    ${makeHeader(6)}
    <div class="s9-wrap">
      <div class="logo-pill" id="s9-logo"><img src="assets/img/logo.png" alt="HamroSikshya" style="height:72px;" /></div>
      <div class="s9-title" id="s9-title">AI for Everyone</div>
      <div class="s9-sub" id="s9-sub">FREE Training + Certificate 🎓</div>
      <div class="qr-card" id="s9-qr">
        <img src="assets/img/qr.png" alt="Scan QR" />
        <div class="qr-scan-line" id="s9-scan"></div>
        <div class="qr-caption">SCAN ME · REGISTER</div>
      </div>
      <div class="s9-free-pill" id="s9-pill">⌛ Dec 31 सम्म FREE</div>
      <div class="s9-notes" id="s9-notes">Dec 31 पछि: शुल्क तिर्नुपर्छ<br/>समस्या भए WhatsApp गर्नुहोस्</div>
    </div>
  </section>

  <!-- SCENE 10: HELP & SUPPORT (58.30 - 68.76s) -->
  <section class="scene" id="sc10">
    <div class="cream-bg"></div>
    ${makeHeader(7)}
    <div class="sec-head" id="s10-head">
      <div class="sec-icon" style="background:linear-gradient(135deg,#0D9488,#064E43);color:#fff;font-size:46px;">🎧</div>
      <div class="sec-meta">
        <span class="sec-pill">HELP & SUPPORT</span>
        <div class="sec-title">समस्या भयो? सम्पर्क गर्नुहोस्</div>
      </div>
    </div>
    <div class="s10-stage">
      <div class="s10-row2">
        <div class="help-card" id="s10-c1">
          <div class="help-icon">🎵</div>
          <div class="help-title">TikTok मा Message</div>
          <div class="help-sub">@hamro.sikshya</div>
        </div>
        <div class="help-card" id="s10-c2">
          <div class="help-icon">💬</div>
          <div class="help-title">Comment गर्नुहोस्</div>
          <div class="help-sub">हामी reply गर्छौं</div>
        </div>
      </div>
      <div class="wa-banner" id="s10-wa">
        <div class="wa-top"><span>📞</span><span>WhatsApp Support</span></div>
        <div class="wa-num">+977 986-7894935</div>
      </div>
      <div class="s10-bottom">
        <div class="s10-qr" id="s10-qr">
          <img src="assets/img/qr.png" alt="QR" />
          <span>SCAN ME · REGISTER</span>
        </div>
        <div class="s10-check-card" id="s10-chk">
          <div class="chk-item">✅ आजै आवेदन</div>
          <div class="chk-item">⌛ Dec 31 सम्म FREE</div>
          <div class="chk-item">🙌 साथीलाई Tag</div>
        </div>
      </div>
    </div>
  </section>

  <!-- PERSISTENT BOTTOM NEPALI CAPTION PILL -->
  <div class="cap-host">
    <div class="cap-pill" id="cap-pill">
      <div class="cap-avatar">🧑‍🏫</div>
      <div class="cap-text" id="cap-text">सबैका लागि <span class="cap-amber">फ्री AI</span></div>
    </div>
  </div>
</div>

<script src="assets/gsap.min.js"></script>
<script>
const CAPTIONS = ${JSON.stringify(CAPTIONS)};
const tl = gsap.timeline({ paused: true });

// Helpers
function showScene(id, start, end) {
  tl.set(id, { autoAlpha: 1, zIndex: 5 }, start);
  if (end < ${DURATION}) {
    tl.set(id, { autoAlpha: 0, zIndex: 1 }, end);
  }
}

// Continuous smooth rotating sunburst rays
tl.to('#rays1', { rotation: 48, duration: 2.6, ease: 'none' }, 0);
tl.to('#rays2', { rotation: 110, duration: 8.0, ease: 'none' }, 2.33);

// === SCENE 1: 0.00 - 2.33s ===
showScene('#sc1', 0, 2.33);
tl.from('#s1-logo', { y: -60, scale: 0.72, opacity: 0, duration: 0.42, ease: 'back.out(1.7)' }, 0.02);
tl.from('#s1-w1', { y: 40, opacity: 0, duration: 0.36, ease: 'power3.out' }, 0.14);
tl.from('#s1-free', { scale: 0.35, rotation: -16, opacity: 0, duration: 0.45, ease: 'back.out(2.0)' }, 0.28);
tl.from('#s1-w2', { y: 50, opacity: 0, duration: 0.38, ease: 'power3.out' }, 0.48);
tl.from('#s1-bot', { scale: 0, rotation: -20, duration: 0.35, ease: 'back.out(1.8)' }, 0.65);
tl.to('#s1-free', { scale: 1.05, duration: 0.6, yoyo: true, repeat: 1, ease: 'sine.inOut' }, 0.9);

// === SCENE 2: 2.33 - 10.10s ===
showScene('#sc2', 2.33, 10.10);
tl.from('.s2-t', { scale: 0.3, y: -40, opacity: 0, duration: 0.35, stagger: 0.08, ease: 'back.out(1.8)' }, 2.40);
tl.from('#s2-sub', { y: 30, opacity: 0, duration: 0.38, ease: 'power3.out' }, 2.75);
tl.from('#s2-pbox', { scale: 0.75, opacity: 0, duration: 0.42, ease: 'back.out(1.6)' }, 2.95);
const p2Obj = { v: 2500 };
tl.to(p2Obj, {
  v: 10000,
  duration: 2.2,
  ease: 'power2.out',
  onUpdate: () => {
    const el = document.getElementById('s2-price-num');
    if (el) el.textContent = 'Rs ' + Math.round(p2Obj.v).toLocaleString('en-US');
  }
}, 3.05);
// Red slash strike at 5.75s
tl.to('#s2-strike-line', { strokeDashoffset: 0, duration: 0.42, ease: 'power3.inOut' }, 5.65);
// FREE badge slams in at 6.03s
tl.from('#s2-free', { scale: 2.1, rotation: 8, opacity: 0, duration: 0.46, ease: 'back.out(1.7)' }, 6.03);
tl.from('#s2-proof', { y: 60, scale: 0.85, opacity: 0, duration: 0.45, ease: 'back.out(1.6)' }, 7.05);
tl.to('#s2-free', { scale: 1.04, duration: 0.75, yoyo: true, repeat: 3, ease: 'sine.inOut' }, 6.6);

// === SCENE 3: 10.10 - 17.73s ===
showScene('#sc3', 10.10, 17.73);
tl.from('#s3-head', { y: -35, opacity: 0, duration: 0.45, ease: 'power3.out' }, 10.15);
tl.from('#s3-phone', { x: -160, rotation: -12, opacity: 0, duration: 0.65, ease: 'back.out(1.4)' }, 10.22);
tl.to('#s3-phone', { y: -16, rotation: -2.2, duration: 2.2, yoyo: true, repeat: 2, ease: 'sine.inOut' }, 11.0);
tl.from('.s3-stat', { x: 100, opacity: 0, scale: 0.9, duration: 0.45, stagger: 1.25, ease: 'back.out(1.5)' }, 11.15);

// === SCENE 4: 17.73 - 24.80s ===
showScene('#sc4', 17.73, 24.80);
tl.from('#s4-head', { y: -30, opacity: 0, duration: 0.42, ease: 'power3.out' }, 17.78);
tl.from('#s4-line', { scaleX: 0, duration: 0.48, ease: 'power3.out' }, 17.95);
tl.from('.s4-t', { y: 65, scale: 0.6, opacity: 0, duration: 0.46, stagger: 0.62, ease: 'back.out(1.8)' }, 18.20);

// === SCENE 5: 24.80 - 35.13s ===
showScene('#sc5', 24.80, 35.13);
tl.from('#s5-head', { y: -30, opacity: 0, duration: 0.42, ease: 'power3.out' }, 24.85);
tl.from('#s5-line', { scaleX: 0, duration: 0.48, ease: 'power3.out' }, 25.00);
const sylTimes = [25.15, 27.10, 29.10, 31.15, 33.15];
document.querySelectorAll('.s5-c').forEach((el, i) => {
  tl.from(el, { x: 160, opacity: 0, duration: 0.52, ease: 'back.out(1.35)' }, sylTimes[i]);
});

// === SCENE 6: 35.13 - 42.20s ===
showScene('#sc6', 35.13, 42.20);
tl.from('#s6-head', { y: -30, opacity: 0, duration: 0.42, ease: 'power3.out' }, 35.18);
tl.from('#s6-card', { scale: 0.88, y: 40, opacity: 0, duration: 0.48, ease: 'back.out(1.5)' }, 35.35);
tl.from('#s6-bar', { scaleX: 0, duration: 3.1, ease: 'power2.out' }, 35.75);
const p6Obj = { v: 0 };
tl.to(p6Obj, {
  v: 10000,
  duration: 3.1,
  ease: 'power2.out',
  onUpdate: () => {
    const el = document.getElementById('s6-p2');
    if (el) el.textContent = 'Rs ' + Math.round(p6Obj.v).toLocaleString('en-US');
  }
}, 35.75);
tl.to('#s6-strike-line', { strokeDashoffset: 0, duration: 0.65, ease: 'power3.inOut' }, 39.25);

// === SCENE 7: 42.20 - 49.40s ===
showScene('#sc7', 42.20, 49.40);
tl.from('#s7-head', { y: -30, opacity: 0, duration: 0.42, ease: 'power3.out' }, 42.25);
tl.from('#s7-matrix', { scale: 0.92, opacity: 0, duration: 0.4, ease: 'power3.out' }, 42.32);
tl.from('.seat-dot', {
  scale: 0,
  opacity: 0,
  duration: 0.28,
  stagger: { amount: 2.3, from: 'start' },
  ease: 'back.out(1.8)'
}, 42.45);
tl.to('#seat-you', { scale: 1.32, duration: 0.55, yoyo: true, repeat: 6, ease: 'sine.inOut' }, 44.5);
tl.to('.seat-ping', { scale: 1.65, opacity: 0, duration: 0.95, repeat: 4, ease: 'power2.out' }, 44.5);
tl.from('#s7-foot', { y: 50, opacity: 0, duration: 0.55, ease: 'back.out(1.4)' }, 45.2);

// === SCENE 8: 49.40 - 54.93s ===
showScene('#sc8', 49.40, 54.93);
tl.from('#s8-head', { y: -30, opacity: 0, duration: 0.42, ease: 'power3.out' }, 49.45);
tl.from('#s8-dec', { y: 90, rotation: -6, opacity: 0, duration: 0.52, ease: 'back.out(1.6)' }, 49.75);
tl.from('#s8-arrow', { scale: 0, opacity: 0, duration: 0.35, ease: 'back.out(2.0)' }, 51.45);
tl.from('#s8-jan', { y: 90, rotation: 6, opacity: 0, duration: 0.52, ease: 'back.out(1.6)' }, 51.75);
tl.from('#s8-urg', { scale: 0.7, y: 30, opacity: 0, duration: 0.45, ease: 'back.out(1.8)' }, 52.75);
tl.to('#s8-urg', { scale: 1.05, duration: 0.55, yoyo: true, repeat: 3, ease: 'sine.inOut' }, 53.2);

// === SCENE 9: 54.93 - 58.30s ===
showScene('#sc9', 54.93, 58.30);
tl.from('#s9-logo', { y: -35, scale: 0.85, opacity: 0, duration: 0.4, ease: 'back.out(1.6)' }, 54.98);
tl.from('#s9-title', { y: 30, opacity: 0, duration: 0.38, ease: 'power3.out' }, 55.10);
tl.from('#s9-sub', { y: 20, opacity: 0, duration: 0.35, ease: 'power3.out' }, 55.22);
tl.from('#s9-qr', { scale: 0.72, opacity: 0, duration: 0.48, ease: 'back.out(1.6)' }, 55.35);
tl.fromTo('#s9-scan', { y: 0 }, { y: 478, duration: 1.25, yoyo: true, repeat: 2, ease: 'sine.inOut' }, 55.55);
tl.from('#s9-pill', { y: 40, opacity: 0, duration: 0.4, ease: 'back.out(1.7)' }, 56.00);
tl.from('#s9-notes', { y: 24, opacity: 0, duration: 0.38, ease: 'power3.out' }, 56.35);

// === SCENE 10: 58.30 - 68.76s ===
showScene('#sc10', 58.30, 68.76);
tl.from('#s10-head', { y: -30, opacity: 0, duration: 0.42, ease: 'power3.out' }, 58.35);
tl.from('#s10-c1', { x: -80, opacity: 0, duration: 0.48, ease: 'back.out(1.5)' }, 58.75);
tl.from('#s10-c2', { x: 80, opacity: 0, duration: 0.48, ease: 'back.out(1.5)' }, 59.35);
tl.from('#s10-wa', { scale: 0.76, opacity: 0, duration: 0.55, ease: 'back.out(1.7)' }, 61.20);
tl.to('#s10-wa', { scale: 1.03, duration: 0.75, yoyo: true, repeat: 6, ease: 'sine.inOut' }, 62.00);
tl.from('#s10-qr', { y: 70, opacity: 0, duration: 0.5, ease: 'back.out(1.5)' }, 62.60);
tl.from('#s10-chk', { y: 70, opacity: 0, duration: 0.5, ease: 'back.out(1.5)' }, 63.30);

// === EXACT NEPALI CAPTIONS SYNCED TO ORIGINAL AUDIO ===
function renderCaptionAt(time) {
  const el = document.getElementById('cap-text');
  if (!el) return;
  let active = CAPTIONS[0];
  for (const c of CAPTIONS) {
    if (time >= c.t && time < c.e) { active = c; break; }
  }
  el.innerHTML = active.parts.map(([txt, cls]) =>
    cls === 'a' ? '<span class="cap-amber">' + txt + '</span>' : txt
  ).join('');
}
CAPTIONS.forEach((c) => {
  tl.call(() => renderCaptionAt(c.t + 0.05), null, c.t);
});
// Also hook tl onUpdate for random-access frame seeking in HyperFrames!
tl.eventCallback('onUpdate', () => renderCaptionAt(tl.time()));

// Expose for HyperFrames deterministic frame capture
window.__timelines = window.__timelines || {};
window.__timelines['hamro-sikshya-replica'] = tl;
window.__hfSeek = (t) => {
  tl.seek(t, false);
  renderCaptionAt(t);
};
</script>
</body>
</html>`;

fs.writeFileSync(path.join(WORK_DIR, 'index.html'), html, 'utf8');
console.log('Wrote direct index.html to', WORK_DIR);

// Run HyperFrames render (1080x1920 @ 30fps, clean single pass)
console.log('Rendering 1080x1920 @ 30fps via HyperFrames...');
const t0 = Date.now();
const r = spawnSync(process.execPath, [
  HYPERFRAMES_BIN,
  'render',
  WORK_DIR,
  '--output', OUTPUT_SILENT,
  '--fps', '30',
  '--quality', 'high',
  '--low-memory-mode',
], { stdio: 'inherit' });

if (r.status !== 0 || !fs.existsSync(OUTPUT_SILENT)) {
  console.error('HyperFrames render failed with status', r.status);
  process.exit(1);
}
console.log(`Silent HD render done in ${((Date.now() - t0) / 1000).toFixed(1)}s`);

// Mux exact original Nepali TikTok audio track losslessly!
console.log('Muxing exact original TikTok audio...');
execFileSync('ffmpeg', [
  '-y',
  '-i', OUTPUT_SILENT,
  '-i', ORIG_AUDIO,
  '-map', '0:v:0',
  '-map', '1:a:0',
  '-c:v', 'copy',
  '-c:a', 'aac',
  '-b:a', '192k',
  '-ar', '44100',
  '-shortest',
  '-movflags', '+faststart',
  FINAL_OUTPUT,
], { stdio: 'inherit' });

const stat = fs.statSync(FINAL_OUTPUT);
console.log(`\nFINAL REPLICA SAVED: ${FINAL_OUTPUT} (${(stat.size / (1024 * 1024)).toFixed(2)} MB)`);
