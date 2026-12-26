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

const SPECS_PATH = path.join(BACKEND_ROOT, 'src', 'data', 'bd5x10minSpecs.json');
const BASE_OUT = path.join(BACKEND_ROOT, 'uploads', 'shorts');
const HF_BIN = path.join(BACKEND_ROOT, 'node_modules', 'hyperframes', 'bin', 'hyperframes.mjs');
const GSAP_JS = path.join(BACKEND_ROOT, 'node_modules', 'hyperframes', 'dist', 'vendor', 'npm', 'gsap@3.15.0', 'dist', 'gsap.min.js');
const BD_ACCOUNT_ID = 'cmxzpavdg0p14i24ckphn2ir0'; // Business Decode Youtube

function esc(s) {
  return String(s || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function splitCaptionChunks(text, voiceStart, voiceEnd) {
  const words = String(text || '').trim().split(/\s+/).filter(Boolean);
  if (!words.length) return [];
  const chunks = [];
  for (let i = 0; i < words.length; i += 6) {
    chunks.push(words.slice(i, i + 6).join(' '));
  }
  const dur = Math.max(2, (voiceEnd || 14) - (voiceStart || 0.35));
  const per = dur / chunks.length;
  return chunks.map((txt, idx) => ({
    txt,
    t0: Math.round(((voiceStart || 0.35) - Math.floor((voiceStart || 0) / 15) * 15 + idx * per) * 100) / 100,
    t1: Math.round(((voiceStart || 0.35) - Math.floor((voiceStart || 0) / 15) * 15 + (idx + 1) * per) * 100) / 100,
  }));
}

function buildSceneVisual(sc, v, idx) {
  const th = v.theme;
  const isLight = v.styleId === 'ae_kinetic' || v.styleId === 'vox_paper';
  const cardBg = isLight ? '#FFFFFF' : th.card;
  const subText = th.muted;
  const ink = th.text;

  // Style-specific grid / backdrop pattern
  const bgDecor =
    v.styleId === 'ae_kinetic'
      ? `<div style="position:absolute;inset:0;background:radial-gradient(circle at 80% 18%, ${th.accent}18, transparent 45%), radial-gradient(circle at 18% 82%, ${th.secondary}14, transparent 45%);"></div>`
      : v.styleId === 'vox_paper'
        ? `<div style="position:absolute;inset:0;background-image:radial-gradient(${th.accent}22 1px, transparent 1px);background-size:28px 28px;opacity:0.45;"></div>`
        : v.styleId === 'neon_cyber'
          ? `<div style="position:absolute;inset:0;background-image:linear-gradient(${th.accent}14 1px, transparent 1px), linear-gradient(90deg, ${th.accent}14 1px, transparent 1px);background-size:48px 48px;"></div>`
          : v.styleId === 'apple_keynote'
            ? `<div style="position:absolute;inset:0;background:radial-gradient(circle at 50% 45%, ${th.accent}1a, transparent 60%);"></div>`
            : `<div style="position:absolute;inset:0;background:radial-gradient(circle at 75% 25%, ${th.secondary}22, transparent 50%), radial-gradient(circle at 20% 80%, ${th.accent}18, transparent 45%);"></div>`;

  let bodyHtml = '';
  let animJs = '';

  switch (sc.type) {
    case 'hook_flip':
      bodyHtml = `
        <div style="display:flex;align-items:center;justify-content:center;gap:64px;height:100%;">
          <div id="hf-a" style="width:430px;padding:48px 36px;border-radius:24px;background:${cardBg};border:3px solid ${th.accent};text-align:center;box-shadow:0 24px 60px rgba(0,0,0,0.22);">
            <div style="font-size:18px;letter-spacing:3px;color:${subText};font-weight:700;">SURFACE VIEW</div>
            <div style="font-size:74px;font-weight:900;color:${th.accent};margin-top:16px;">${esc(sc.bigA)}</div>
          </div>
          <div id="hf-arrow" style="font-size:56px;font-weight:900;color:${th.secondary};">→</div>
          <div id="hf-b" style="width:430px;padding:48px 36px;border-radius:24px;background:${cardBg};border:3px solid ${th.secondary};text-align:center;box-shadow:0 24px 60px rgba(0,0,0,0.22);">
            <div style="font-size:18px;letter-spacing:3px;color:${subText};font-weight:700;">REALITY</div>
            <div style="font-size:70px;font-weight:900;color:${th.secondary};margin-top:16px;">${esc(sc.bigB)}</div>
          </div>
        </div>`;
      animJs = `
        tl.from('#hf-a', {x:-80, opacity:0, duration:0.8, ease:'back.out(1.4)'}, 0.2)
          .from('#hf-arrow', {scale:0, opacity:0, duration:0.5, ease:'back.out(1.7)'}, 0.9)
          .from('#hf-b', {x:80, opacity:0, duration:0.8, ease:'back.out(1.4)'}, 1.2)
          .to('#hf-b', {scale:1.05, duration:1.2, yoyo:true, repeat:3, ease:'sine.inOut'}, 3.0);`;
      break;

    case 'metric_hero':
      bodyHtml = `
        <div style="display:flex;flex-direction:column;align-items:center;justify-content:center;height:100%;text-align:center;">
          <div id="mh-ring" style="padding:56px 90px;border-radius:28px;background:${cardBg};border:3px solid ${th.accent};box-shadow:0 28px 70px rgba(0,0,0,0.25);">
            <div style="font-size:20px;font-weight:700;letter-spacing:3px;color:${th.secondary};text-transform:uppercase;">${esc(sc.title)}</div>
            <div id="mh-val" style="font-size:112px;font-weight:900;color:${th.accent};margin:14px 0;line-height:1;">${esc(sc.value)}</div>
            <div style="font-size:26px;color:${subText};max-width:760px;">${esc(sc.sub)}</div>
          </div>
        </div>`;
      animJs = `
        tl.from('#mh-ring', {scale:0.84, opacity:0, duration:0.9, ease:'power3.out'}, 0.2)
          .from('#mh-val', {y:30, opacity:0, duration:0.7, ease:'back.out(1.4)'}, 0.6)
          .to('#mh-ring', {y:-10, duration:2.5, yoyo:true, repeat:2, ease:'sine.inOut'}, 2.0);`;
      break;

    case 'donut_stat': {
      const pct = Math.max(5, Math.min(98, Number(sc.pct || 70)));
      const circ = 2 * Math.PI * 150;
      const offset = circ * (1 - pct / 100);
      bodyHtml = `
        <div style="display:flex;align-items:center;justify-content:center;gap:90px;height:100%;">
          <svg width="420" height="420" viewBox="0 0 420 420" style="overflow:visible;">
            <circle cx="210" cy="210" r="150" fill="none" stroke="${th.muted}33" stroke-width="34"/>
            <circle id="dn-arc" cx="210" cy="210" r="150" fill="none" stroke="${th.secondary}" stroke-width="34"
              stroke-dasharray="${circ.toFixed(1)}" stroke-dashoffset="${circ.toFixed(1)}" stroke-linecap="round"
              transform="rotate(-90 210 210)"/>
            <text x="210" y="215" text-anchor="middle" font-size="68" font-weight="900" fill="${ink}">${pct}%</text>
            <text x="210" y="255" text-anchor="middle" font-size="20" font-weight="700" fill="${subText}">${esc(sc.label)}</text>
          </svg>
          <div id="dn-card" style="width:460px;padding:40px;border-radius:22px;background:${cardBg};border:2px solid ${th.accent};">
            <div style="font-size:18px;font-weight:700;color:${th.secondary};letter-spacing:2px;">KEY METRIC</div>
            <div style="font-size:64px;font-weight:900;color:${th.accent};margin:12px 0;">${esc(sc.big)}</div>
            <div style="font-size:24px;color:${ink};font-weight:600;">${esc(sc.title)}</div>
          </div>
        </div>`;
      animJs = `
        tl.to('#dn-arc', {strokeDashoffset:${offset.toFixed(1)}, duration:1.8, ease:'power2.out'}, 0.3)
          .from('#dn-card', {x:60, opacity:0, duration:0.8, ease:'power3.out'}, 0.6)
          .to('#dn-card', {y:-8, duration:2.2, yoyo:true, repeat:2, ease:'sine.inOut'}, 2.5);`;
      break;
    }

    case 'timeline_4': {
      const pts = (sc.pts || []).slice(0, 4);
      bodyHtml = `
        <div style="display:flex;flex-direction:column;justify-content:center;height:100%;padding:0 110px;">
          <svg viewBox="0 0 1400 320" style="width:100%;height:320px;overflow:visible;">
            <line id="tl-line" x1="120" y1="130" x2="1280" y2="130" stroke="${th.accent}" stroke-width="6" stroke-dasharray="1200" stroke-dashoffset="1200"/>
            ${pts.map((p, k) => {
              const cx = 180 + k * 340;
              return `
                <g class="tl-node" style="opacity:0;">
                  <circle cx="${cx}" cy="130" r="32" fill="${cardBg}" stroke="${k % 2 === 0 ? th.accent : th.secondary}" stroke-width="6"/>
                  <text x="${cx}" y="70" text-anchor="middle" font-size="30" font-weight="900" fill="${th.accent}">${esc(p[0])}</text>
                  <text x="${cx}" y="205" text-anchor="middle" font-size="26" font-weight="700" fill="${ink}">${esc(p[1])}</text>
                </g>`;
            }).join('')}
          </svg>
        </div>`;
      animJs = `
        tl.to('#tl-line', {strokeDashoffset:0, duration:1.8, ease:'power2.inOut'}, 0.2)
          .to('.tl-node', {opacity:1, y:-6, stagger:0.45, duration:0.6, ease:'back.out(1.6)'}, 0.4);`;
      break;
    }

    case 'comparison_bars':
    case 'bar_compare': {
      const lL = sc.leftLabel || sc.aLabel || 'Before';
      const lV = sc.leftVal || sc.aVal || 'Legacy';
      const rL = sc.rightLabel || sc.bLabel || 'After';
      const rV = sc.rightVal || sc.bVal || 'New';
      bodyHtml = `
        <div style="display:flex;align-items:flex-end;justify-content:center;gap:120px;height:100%;padding-bottom:110px;">
          <div style="display:flex;flex-direction:column;align-items:center;gap:16px;">
            <div style="font-size:34px;font-weight:900;color:${th.accent};">${esc(lV)}</div>
            <div id="cb-1" style="width:240px;height:280px;border-radius:18px 18px 0 0;background:${th.accent};transform-origin:bottom;"></div>
            <div style="font-size:26px;font-weight:700;color:${ink};">${esc(lL)}</div>
          </div>
          <div style="display:flex;flex-direction:column;align-items:center;gap:16px;">
            <div style="font-size:34px;font-weight:900;color:${th.secondary};">${esc(rV)}</div>
            <div id="cb-2" style="width:240px;height:360px;border-radius:18px 18px 0 0;background:${th.secondary};transform-origin:bottom;"></div>
            <div style="font-size:26px;font-weight:700;color:${ink};">${esc(rL)}</div>
          </div>
        </div>`;
      animJs = `
        tl.from('#cb-1', {scaleY:0, duration:1.0, ease:'power3.out'}, 0.3)
          .from('#cb-2', {scaleY:0, duration:1.2, ease:'power3.out'}, 0.8);`;
      break;
    }

    case 'waterfall_3': {
      const bars = (sc.bars || [['Step 1', '100', 100], ['Step 2', '60', 60], ['Step 3', '40', 40]]).slice(0, 3);
      bodyHtml = `
        <div style="display:flex;align-items:flex-end;justify-content:center;gap:90px;height:100%;padding-bottom:110px;">
          ${bars.map((b, k) => {
            const h = Math.max(80, Math.round((Number(b[2] || 50) / 100) * 340));
            const col = k === 0 ? th.secondary : k === 1 ? th.accent : th.danger;
            return `
              <div style="display:flex;flex-direction:column;align-items:center;gap:14px;">
                <div style="font-size:38px;font-weight:900;color:${col};">${esc(b[1])}</div>
                <div class="wf-b" style="width:220px;height:${h}px;border-radius:16px 16px 0 0;background:${col};transform-origin:bottom;"></div>
                <div style="font-size:24px;font-weight:700;color:${ink};">${esc(b[0])}</div>
              </div>`;
          }).join('')}
        </div>`;
      animJs = `tl.from('.wf-b', {scaleY:0, stagger:0.4, duration:0.9, ease:'power3.out'}, 0.3);`;
      break;
    }

    case 'flywheel_4': {
      const nodes = (sc.nodes || ['INPUT', 'VALUE', 'SCALE', 'REPEAT']).slice(0, 4);
      bodyHtml = `
        <div style="display:flex;align-items:center;justify-content:center;height:100%;">
          <svg viewBox="0 0 600 600" width="500" height="500" style="overflow:visible;">
            <g id="fw-ring">
              <circle cx="300" cy="300" r="200" fill="none" stroke="${th.secondary}" stroke-width="10" stroke-dasharray="28 18"/>
            </g>
            <circle cx="300" cy="300" r="95" fill="${cardBg}" stroke="${th.accent}" stroke-width="4"/>
            <text x="300" y="308" text-anchor="middle" font-size="22" font-weight="900" fill="${th.accent}">COMPOUNDS</text>
            ${nodes.map((n, k) => {
              const ang = (k * 90 - 90) * Math.PI / 180;
              const x = Math.round(300 + 200 * Math.cos(ang));
              const y = Math.round(300 + 200 * Math.sin(ang));
              return `
                <g class="fw-n">
                  <rect x="${x - 86}" y="${y - 28}" width="172" height="56" rx="14" fill="${cardBg}" stroke="${th.accent}" stroke-width="3"/>
                  <text x="${x}" y="${y + 7}" text-anchor="middle" font-size="18" font-weight="800" fill="${ink}">${esc(n)}</text>
                </g>`;
            }).join('')}
          </svg>
        </div>`;
      animJs = `
        tl.to('#fw-ring', {rotation:360, svgOrigin:'300 300', duration:12, ease:'none'}, 0)
          .from('.fw-n', {scale:0.7, opacity:0, stagger:0.25, duration:0.6, ease:'back.out(1.6)'}, 0.2);`;
      break;
    }

    case 'contract_stamp':
      bodyHtml = `
        <div style="display:flex;align-items:center;justify-content:center;height:100%;">
          <div id="cs-doc" style="width:660px;padding:44px;border-radius:20px;background:${cardBg};border:3px solid ${th.accent};position:relative;box-shadow:0 24px 60px rgba(0,0,0,0.24);">
            <div style="font-size:20px;font-weight:800;letter-spacing:3px;color:${th.secondary};border-bottom:2px solid ${th.muted}33;padding-bottom:14px;">DEAL TERMS &amp; DECISION</div>
            <div style="display:grid;grid-template-columns:1fr 1fr;gap:20px;margin-top:24px;font-size:24px;">
              <div><span style="color:${subText};font-size:15px;display:block;">KEY TERM</span><strong style="color:${ink};">${esc(sc.fee)}</strong></div>
              <div><span style="color:${subText};font-size:15px;display:block;">SCOPE</span><strong style="color:${ink};">${esc(sc.term)}</strong></div>
              <div><span style="color:${subText};font-size:15px;display:block;">STRUCTURE</span><strong style="color:${ink};">${esc(sc.royal)}</strong></div>
            </div>
            <div id="cs-stamp" style="position:absolute;right:40px;bottom:34px;border:5px solid ${th.danger};color:${th.danger};padding:10px 26px;font-size:32px;font-weight:900;border-radius:10px;transform:rotate(-10deg) scale(1.6);opacity:0;">${esc(sc.stamp)}</div>
          </div>
        </div>`;
      animJs = `
        tl.from('#cs-doc', {y:40, opacity:0, duration:0.7, ease:'power3.out'}, 0.2)
          .to('#cs-stamp', {scale:1, opacity:1, duration:0.4, ease:'back.out(2.2)'}, 1.4);`;
      break;

    case 'outro_brand':
      bodyHtml = `
        <div style="display:flex;flex-direction:column;align-items:center;justify-content:center;height:100%;text-align:center;">
          <div id="ob-logo" style="padding:26px 56px;border-radius:20px;border:3px solid ${th.accent};background:${cardBg};">
            <div style="font-size:74px;font-weight:900;letter-spacing:4px;color:${th.accent};">${esc(sc.title)}</div>
          </div>
          <div id="ob-sub" style="font-size:32px;color:${ink};margin-top:26px;font-weight:600;">${esc(sc.sub)}</div>
          <div id="ob-cta" style="margin-top:34px;padding:16px 40px;border-radius:999px;background:${th.secondary};color:#FFFFFF;font-size:24px;font-weight:800;">SUBSCRIBE FOR DAILY BREAKDOWNS</div>
        </div>`;
      animJs = `
        tl.from('#ob-logo', {scale:0.8, opacity:0, duration:0.8, ease:'back.out(1.6)'}, 0.2)
          .from('#ob-sub', {y:20, opacity:0, duration:0.7}, 0.8)
          .from('#ob-cta', {scale:0.9, opacity:0, duration:0.6}, 1.4);`;
      break;

    case 'storefront_chars':
      bodyHtml = `
        <div style="display:flex;align-items:center;justify-content:center;gap:80px;height:100%;">
          <svg id="sf-svg" width="520" height="360" viewBox="0 0 520 360" style="overflow:visible;">
            <rect x="60" y="110" width="400" height="200" rx="18" fill="${cardBg}" stroke="${th.accent}" stroke-width="5"/>
            <path d="M40,120 L260,30 L480,120 Z" fill="${th.accent}" stroke="${th.secondary}" stroke-width="4"/>
            <rect x="115" y="160" width="110" height="90" rx="8" fill="${th.secondary}33" stroke="${th.secondary}" stroke-width="3"/>
            <rect x="295" y="160" width="110" height="90" rx="8" fill="${th.secondary}33" stroke="${th.secondary}" stroke-width="3"/>
            <rect x="225" y="210" width="70" height="100" rx="6" fill="${th.accent}"/>
            <line x1="20" y1="312" x2="500" y2="312" stroke="${th.muted}" stroke-width="4"/>
          </svg>
          <div id="sf-info" style="max-width:520px;padding:36px 42px;border-radius:22px;background:${cardBg};border:2px solid ${th.secondary};">
            <div style="display:inline-block;padding:6px 14px;border-radius:8px;background:${th.secondary};color:#FFFFFF;font-size:16px;font-weight:900;letter-spacing:2px;">${esc(sc.badge)}</div>
            <div style="font-size:38px;font-weight:900;color:${ink};margin-top:16px;">${esc(sc.title)}</div>
            <div style="font-size:22px;color:${subText};margin-top:12px;line-height:1.45;">${esc(sc.narration)}</div>
          </div>
        </div>`;
      animJs = `
        tl.from('#sf-svg', {y:40, opacity:0, duration:0.8, ease:'back.out(1.4)'}, 0.2)
          .from('#sf-info', {x:50, opacity:0, duration:0.8, ease:'power3.out'}, 0.5)
          .to('#sf-svg', {y:-8, duration:2.4, yoyo:true, repeat:2, ease:'sine.inOut'}, 2.0);`;
      break;

    case 'conveyor_speed':
      bodyHtml = `
        <div style="display:flex;flex-direction:column;align-items:center;justify-content:center;height:100%;gap:28px;">
          <svg width="980" height="290" viewBox="0 0 980 290" style="overflow:visible;">
            <g id="cv-g1"><circle cx="150" cy="80" r="46" fill="none" stroke="${th.accent}" stroke-width="10" stroke-dasharray="18 10"/><circle cx="150" cy="80" r="14" fill="${th.accent}"/></g>
            <g id="cv-g2"><circle cx="240" cy="110" r="34" fill="none" stroke="${th.secondary}" stroke-width="8" stroke-dasharray="14 8"/><circle cx="240" cy="110" r="10" fill="${th.secondary}"/></g>
            <rect x="80" y="190" width="820" height="44" rx="22" fill="${cardBg}" stroke="${th.accent}" stroke-width="4"/>
            <g id="cv-boxes">
              <rect x="140" y="132" width="76" height="54" rx="8" fill="${th.secondary}" stroke="${th.accent}" stroke-width="3"/>
              <rect x="340" y="132" width="76" height="54" rx="8" fill="${th.accent}" stroke="${th.secondary}" stroke-width="3"/>
              <rect x="540" y="132" width="76" height="54" rx="8" fill="${th.secondary}" stroke="${th.accent}" stroke-width="3"/>
            </g>
            <text x="680" y="90" font-size="36" font-weight="900" fill="${th.accent}">${esc(sc.badge)}</text>
          </svg>
          <div id="cv-cap" style="max-width:920px;text-align:center;font-size:26px;font-weight:700;color:${ink};padding:18px 32px;border-radius:16px;background:${cardBg};border:1px solid ${th.muted}44;">${esc(sc.narration)}</div>
        </div>`;
      animJs = `
        tl.to('#cv-g1', {rotation:360, svgOrigin:'150 80', duration:10, ease:'none'}, 0)
          .to('#cv-g2', {rotation:-360, svgOrigin:'240 110', duration:10, ease:'none'}, 0)
          .to('#cv-boxes', {x:220, duration:11, ease:'none'}, 0.2)
          .from('#cv-cap', {y:20, opacity:0, duration:0.7}, 0.4);`;
      break;

    case 'dual_pipes':
      bodyHtml = `
        <div style="display:flex;align-items:center;justify-content:center;height:100%;">
          <svg width="1120" height="420" viewBox="0 0 1120 420" style="overflow:visible;">
            <rect x="40" y="130" width="240" height="160" rx="20" fill="${cardBg}" stroke="${th.accent}" stroke-width="4"/>
            <text x="160" y="218" text-anchor="middle" font-size="24" font-weight="900" fill="${ink}">OPERATIONS</text>
            <rect x="840" y="130" width="240" height="160" rx="20" fill="${cardBg}" stroke="${th.secondary}" stroke-width="4"/>
            <text x="960" y="218" text-anchor="middle" font-size="24" font-weight="900" fill="${ink}">OUTCOME</text>
            <path id="dp-t" d="M280,175 C460,65 660,65 840,175" fill="none" stroke="${th.secondary}" stroke-width="10" stroke-dasharray="700" stroke-dashoffset="700"/>
            <path id="dp-b" d="M280,245 C460,355 660,355 840,245" fill="none" stroke="${th.accent}" stroke-width="10" stroke-dasharray="700" stroke-dashoffset="700"/>
            <text x="560" y="65" text-anchor="middle" font-size="24" font-weight="900" fill="${th.secondary}">${esc(sc.top)}</text>
            <text x="560" y="375" text-anchor="middle" font-size="24" font-weight="900" fill="${th.accent}">${esc(sc.bot)}</text>
          </svg>
        </div>`;
      animJs = `
        tl.to('#dp-t', {strokeDashoffset:0, duration:1.8, ease:'power2.out'}, 0.3)
          .to('#dp-b', {strokeDashoffset:0, duration:1.8, ease:'power2.out'}, 0.7);`;
      break;

    case 'margin_squeeze':
      bodyHtml = `
        <div style="display:flex;align-items:center;justify-content:center;gap:36px;height:100%;">
          <div id="ms-a" style="padding:32px 38px;border-radius:18px;background:${th.danger};color:#FFFFFF;font-size:28px;font-weight:900;">${esc(sc.a)} →</div>
          <div id="ms-mid" style="padding:46px 52px;border-radius:24px;background:${cardBg};border:4px solid ${th.accent};color:${th.accent};font-size:40px;font-weight:900;">${esc(sc.mid)}</div>
          <div id="ms-b" style="padding:32px 38px;border-radius:18px;background:${th.secondary};color:#FFFFFF;font-size:28px;font-weight:900;">← ${esc(sc.b)}</div>
        </div>`;
      animJs = `
        tl.from('#ms-mid', {scale:0.75, opacity:0, duration:0.7, ease:'back.out(1.6)'}, 0.2)
          .from('#ms-a', {x:-90, opacity:0, duration:0.8, ease:'power3.out'}, 0.6)
          .from('#ms-b', {x:90, opacity:0, duration:0.8, ease:'power3.out'}, 0.6)
          .to('#ms-mid', {scale:0.94, duration:1.0, yoyo:true, repeat:3, ease:'sine.inOut'}, 1.8);`;
      break;

    case 'hub_tree': {
      const chs = (sc.children || ['Unit 1', 'Unit 2', 'Unit 3', 'Unit 4']).slice(0, 4);
      bodyHtml = `
        <div style="display:flex;align-items:center;justify-content:center;height:100%;">
          <svg width="1120" height="430" viewBox="0 0 1120 430" style="overflow:visible;">
            <rect x="400" y="30" width="320" height="78" rx="16" fill="${th.accent}"/>
            <text x="560" y="78" text-anchor="middle" font-size="26" font-weight="900" fill="#0F172A">${esc(sc.root)}</text>
            ${chs.map((c, k) => {
              const cx = 140 + k * 280;
              return `
                <path class="ht-l" d="M560,108 L560,185 L${cx},185 L${cx},265" fill="none" stroke="${th.secondary}" stroke-width="5" stroke-dasharray="600" stroke-dashoffset="600"/>
                <g class="ht-n" style="opacity:0;">
                  <rect x="${cx - 110}" y="265" width="220" height="84" rx="16" fill="${cardBg}" stroke="${th.accent}" stroke-width="3"/>
                  <text x="${cx}" y="315" text-anchor="middle" font-size="22" font-weight="800" fill="${ink}">${esc(c)}</text>
                </g>`;
            }).join('')}
          </svg>
        </div>`;
      animJs = `
        tl.to('.ht-l', {strokeDashoffset:0, stagger:0.25, duration:1.0, ease:'power2.out'}, 0.3)
          .to('.ht-n', {opacity:1, y:-6, stagger:0.25, duration:0.55, ease:'back.out(1.6)'}, 0.8);`;
      break;
    }

    case 'lesson_card':
      bodyHtml = `
        <div style="display:flex;align-items:center;justify-content:center;height:100%;">
          <div id="lc-box" style="width:980px;padding:52px 60px;border-radius:26px;background:${cardBg};border-left:12px solid ${th.accent};border-top:2px solid ${th.muted}44;border-right:2px solid ${th.muted}44;border-bottom:2px solid ${th.muted}44;box-shadow:0 28px 70px rgba(0,0,0,0.22);">
            <div style="font-size:22px;font-weight:900;letter-spacing:3px;color:${th.secondary};">KEY LESSON ${esc(sc.num)}</div>
            <div style="font-size:48px;font-weight:900;color:${ink};margin:16px 0 20px;">${esc(sc.title)}</div>
            <div style="font-size:28px;color:${subText};line-height:1.45;">${esc(sc.body || sc.narration)}</div>
          </div>
        </div>`;
      animJs = `
        tl.from('#lc-box', {y:45, opacity:0, duration:0.85, ease:'power3.out'}, 0.2)
          .to('#lc-box', {y:-6, duration:2.5, yoyo:true, repeat:2, ease:'sine.inOut'}, 2.0);`;
      break;

    default: {
      const items = (sc.items || sc.children || [sc.a, sc.mid, sc.b].filter(Boolean)).slice(0, 4);
      bodyHtml = `
        <div style="display:flex;flex-direction:column;align-items:center;justify-content:center;height:100%;gap:26px;padding:0 140px;">
          <div id="df-card" style="width:100%;max-width:1080px;padding:40px 48px;border-radius:24px;background:${cardBg};border:2px solid ${th.accent};box-shadow:0 24px 60px rgba(0,0,0,0.2);">
            <div style="font-size:18px;font-weight:800;letter-spacing:3px;color:${th.secondary};margin-bottom:14px;">${esc(sc.chapter)}</div>
            <div style="font-size:40px;font-weight:900;color:${ink};margin-bottom:24px;">${esc(sc.title)}</div>
            <div style="display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:18px;">
              ${items.map((it, k) => `
                <div class="df-it" style="padding:18px 22px;border-radius:14px;border:1px solid ${th.muted}44;background:${th.bg}66;display:flex;align-items:center;gap:14px;">
                  <span style="width:32px;height:32px;border-radius:50%;background:${k % 2 === 0 ? th.accent : th.secondary};color:#0F172A;font-weight:900;display:inline-flex;align-items:center;justify-content:center;font-size:16px;">${k + 1}</span>
                  <span style="font-size:22px;font-weight:700;color:${ink};">${esc(it)}</span>
                </div>`).join('')}
            </div>
          </div>
        </div>`;
      animJs = `
        tl.from('#df-card', {y:32, opacity:0, duration:0.75, ease:'power3.out'}, 0.2)
          .from('.df-it', {x:-24, opacity:0, stagger:0.3, duration:0.55, ease:'power2.out'}, 0.6);`;
      break;
    }
  }

  return { bgDecor, bodyHtml, animJs };
}

function buildSceneHtml(sc, v, idx, totalScenes) {
  const th = v.theme;
  const { bgDecor, bodyHtml, animJs } = buildSceneVisual(sc, v, idx);
  const captions = splitCaptionChunks(sc.narration, sc.voiceStart, sc.voiceEnd);
  const progressPct = (((idx + 1) / totalScenes) * 100).toFixed(2);
  const fontHeading = v.styleId === 'ae_kinetic' ? 'Impact, "Arial Black", sans-serif' : 'Georgia, "Times New Roman", serif';
  const capAnimJs = captions
    .map((c) => `tl.set('#cap-pill', { textContent: ${JSON.stringify(c.txt)} }, ${c.t0});`)
    .join('\n  ');

  return `<!DOCTYPE html>
<html>
<head>
<meta charset="utf-8"/>
<style>
  * { box-sizing: border-box; margin: 0; padding: 0; }
  html, body { width: 1920px; height: 1080px; overflow: hidden; background: ${th.bg}; color: ${th.text}; font-family: "Segoe UI", Arial, sans-serif; }
</style>
<script src="gsap.min.js"></script>
</head>
<body style="background:${th.bg};">
<div id="root" data-composition-id="scene" data-start="0" data-duration="15" data-width="1920" data-height="1080" style="position:relative;width:1920px;height:1080px;overflow:hidden;background:${th.bg};">
  ${bgDecor}
  <div style="position:absolute;top:0;left:0;height:6px;width:${progressPct}%;background:${th.accent};"></div>
  <div style="position:absolute;top:34px;left:56px;right:56px;display:flex;justify-content:space-between;align-items:center;z-index:20;">
    <div style="padding:8px 18px;border-radius:8px;background:${th.accent};color:#0F172A;font-size:16px;font-weight:900;letter-spacing:2px;">${esc(sc.chapter)}</div>
    <div style="font-size:16px;font-weight:800;letter-spacing:3px;color:${th.muted};">BUSINESS DECODE</div>
  </div>
  <div style="position:absolute;top:92px;left:0;right:0;text-align:center;z-index:15;">
    <div style="font-family:${fontHeading};font-size:48px;font-weight:800;color:${th.text};letter-spacing:0.5px;">${esc(sc.title)}</div>
  </div>
  <div style="position:absolute;inset:150px 40px 130px 40px;z-index:10;">
    ${bodyHtml}
  </div>
  <div id="cap-wrap" style="position:absolute;bottom:42px;left:160px;right:160px;text-align:center;z-index:30;">
    <div id="cap-pill" style="display:inline-block;padding:12px 28px;border-radius:12px;background:rgba(15,23,42,0.88);border-left:5px solid ${th.accent};color:#F8FAFC;font-size:28px;font-weight:700;box-shadow:0 10px 30px rgba(0,0,0,0.3);">${esc(captions[0]?.txt || '')}</div>
  </div>
</div>
<script>
  const tl = gsap.timeline({ paused: true });
  ${animJs}
  ${capAnimJs}
  tl.set({}, {}, 15);
  window.__timelines = { scene: tl };
  tl.progress(0);
</script>
</body>
</html>`;
}

function renderThumbnailForVideo(v, outJpg) {
  const th = v.theme;
  const heroNum = v.thumbText.match(/\$[\d.]+M|\€[\d.]+B|33%|\$[\d.]+B/)?.[0] || '100%';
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

async function processVideo(v) {
  const workDir = path.join(BASE_OUT, v.slug);
  const scenesDir = path.join(workDir, 'scenes');
  fs.mkdirSync(scenesDir, { recursive: true });

  const timelinePath = path.join(workDir, 'timeline.json');
  const timelineData = fs.existsSync(timelinePath) ? JSON.parse(fs.readFileSync(timelinePath, 'utf8')) : v;
  const masterAudio = path.join(workDir, 'master_audio.wav');
  const finalMp4 = path.join(BASE_OUT, `${v.slug}-1080p.mp4`);
  const thumbJpg = path.join(workDir, 'thumbnail-1280x720.jpg');
  const qaJpg = path.join(workDir, 'qa_16scenes.jpg');

  // 1. Render any uncached scenes (40 x 15s = 600s)
  const sceneFiles = [];
  for (let i = 0; i < timelineData.scenes.length; i++) {
    const sc = timelineData.scenes[i];
    const sceneMp4 = path.join(scenesDir, `${sc.id}.mp4`);
    sceneFiles.push(sceneMp4);
    if (fs.existsSync(sceneMp4) && fs.statSync(sceneMp4).size > 20000) {
      continue;
    }
    const hfDir = path.join(workDir, `hf_${sc.id}`);
    fs.mkdirSync(hfDir, { recursive: true });
    fs.copyFileSync(GSAP_JS, path.join(hfDir, 'gsap.min.js'));
    fs.writeFileSync(path.join(hfDir, 'index.html'), buildSceneHtml(sc, v, i, timelineData.scenes.length), 'utf8');
    console.log(`Rendering [${v.slug}] ${sc.id} (${sc.type})...`);
    execFileSync('node', [HF_BIN, 'render', hfDir, '--output', sceneMp4, '--fps', '30', '--quality', 'high', '--low-memory-mode'], { stdio: 'inherit' });
  }

  // 2. Concatenate all 40 scenes + mux 600.00s audio
  const concatTxt = path.join(workDir, 'concat.txt');
  fs.writeFileSync(concatTxt, sceneFiles.map((f) => `file '${f.replace(/\\/g, '/')}'`).join('\n'), 'utf8');
  execFileSync(FFMPEG_BIN, [
    '-y', '-v', 'error',
    '-f', 'concat', '-safe', '0', '-i', concatTxt,
    '-i', masterAudio,
    '-map', '0:v', '-map', '1:a',
    '-c:v', 'libx264', '-preset', 'medium', '-crf', '18', '-pix_fmt', 'yuv420p', '-r', '30',
    '-c:a', 'aac', '-b:a', '192k', '-ar', '44100',
    '-t', '600',
    finalMp4,
  ], { stdio: 'inherit' });

  // 3. Extract 16-panel QA contact sheet across 10 minutes
  const pickIdx = [0, 2, 5, 7, 10, 12, 15, 17, 20, 22, 25, 27, 30, 33, 36, 39];
  const qaFrames = [];
  for (let k = 0; k < pickIdx.length; k++) {
    const fOut = path.join(workDir, `qa_f_${k}.jpg`);
    execFileSync(FFMPEG_BIN, ['-y', '-v', 'error', '-ss', '6', '-i', sceneFiles[pickIdx[k]], '-frames:v', '1', '-vf', 'scale=480:270', '-q:v', '3', fOut], { stdio: 'inherit' });
    qaFrames.push(fOut);
  }
  execFileSync(FFMPEG_BIN, ['-y', '-v', 'error', '-i', path.join(workDir, 'qa_f_%d.jpg'), '-filter_complex', 'tile=4x4', qaJpg], { stdio: 'inherit' });
  for (const f of qaFrames) fs.unlinkSync(f);

  // 4. Generate 1280x720 thumbnail
  if (!fs.existsSync(thumbJpg)) {
    renderThumbnailForVideo(v, thumbJpg);
  }

  console.log('VIDEO_READY:', finalMp4, '| QA:', qaJpg, '| THUMB:', thumbJpg);
  return { finalMp4, thumbJpg, qaJpg, timelineData };
}

async function scheduleUpload(v, finalMp4, thumbJpg, timelineData) {
  const chapters = [];
  let lastCh = '';
  for (const sc of timelineData.scenes) {
    if (sc.chapter !== lastCh) {
      lastCh = sc.chapter;
      const m = Math.floor(sc.startTime / 60);
      const s = sc.startTime % 60;
      const label = `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
      chapters.push(`${label} ${sc.title}`);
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
      snippet: {
        title: v.title,
        description,
        tags: v.tags,
        categoryId: '27',
      },
      status: {
        privacyStatus: 'private',
        publishAt,
        selfDeclaredMadeForKids: false,
        containsSyntheticMedia: false,
        embeddable: true,
      },
      paidProductPlacementDetails: {
        hasPaidProductPlacement: false,
      },
    },
    media: {
      body: fs.createReadStream(finalMp4),
    },
  });

  const videoId = up.data.id;
  try {
    await updateVideoThumbnail(BD_ACCOUNT_ID, videoId, thumbJpg);
  } catch (e) {
    console.warn('Thumb warning:', e.message);
  }

  await prisma.video.upsert({
    where: { videoId },
    update: { title: v.title, description, tags: v.tags, privacyStatus: 'private' },
    create: {
      youtubeAccountId: BD_ACCOUNT_ID,
      videoId,
      title: v.title,
      description,
      tags: v.tags,
      categoryId: '27',
      privacyStatus: 'private',
      publishedAt: publishDate,
      duration: 'PT10M',
    },
  });

  console.log('SCHEDULED_YOUTUBE:', { videoId, title: v.title, publishAt, studioUrl: `https://studio.youtube.com/video/${videoId}/edit` });
}

const args = process.argv.slice(2);
const idxArg = args.includes('--index') ? Number(args[args.indexOf('--index') + 1]) : null;
const doUpload = args.includes('--upload');
const specs = JSON.parse(fs.readFileSync(SPECS_PATH, 'utf8'));

for (let i = 0; i < specs.length; i++) {
  if (idxArg !== null && i !== idxArg) continue;
  const res = await processVideo(specs[i]);
  if (doUpload) {
    await scheduleUpload(specs[i], res.finalMp4, res.thumbJpg, res.timelineData);
  }
}

await prisma.$disconnect();
