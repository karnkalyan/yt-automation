import fs from 'fs';
import path from 'path';
import { execFileSync } from 'child_process';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const BACKEND_ROOT = path.resolve(__dirname, '..');
const FFMPEG_BIN = process.env.FFMPEG_BIN || (process.platform === 'win32' ? 'ffmpeg.exe' : 'ffmpeg');

const OUT_DIR = path.join(BACKEND_ROOT, 'uploads', 'shorts', 'bd-blockbuster-30s-sample');
const FINAL_MP4 = path.join(BACKEND_ROOT, 'uploads', 'shorts', 'bd-blockbuster-30s-sample-1080p.mp4');
const QA_JPG = path.join(OUT_DIR, 'qa_8frames.jpg');
const HF_BIN = path.join(BACKEND_ROOT, 'node_modules', 'hyperframes', 'bin', 'hyperframes.mjs');
const GSAP_JS = path.join(BACKEND_ROOT, 'node_modules', 'hyperframes', 'dist', 'vendor', 'npm', 'gsap@3.15.0', 'dist', 'gsap.min.js');

function esc(s) {
  return String(s || '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

// Expressive 2D Editorial Character (grounded feet, blinking eyes, gesturing arms)
function flatChar(id, x, y, suit = '#1D3557', tie = '#E63946', scale = 1, pointing = false) {
  const rArm = pointing ? -65 : 14;
  return `<g id="${id}" transform="translate(${x},${y}) scale(${scale})">
    <ellipse cx="0" cy="4" rx="50" ry="10" fill="rgba(24,49,83,0.12)"/>
    <path d="M-26 -115 L-22 -6 L-4 -6 L-2 -115 Z" fill="#1E293B"/>
    <path d="M2 -115 L4 -6 L22 -6 L26 -115 Z" fill="#1E293B"/>
    <g class="c-up">
      <g class="c-al" transform="translate(-40,-206) rotate(16)"><rect x="-11" y="0" width="22" height="82" rx="10" fill="${suit}"/><circle cx="0" cy="86" r="11" fill="#F4C7A1"/></g>
      <path d="M-42 -214 C-44 -222,44 -222,42 -214 L34 -112 L-34 -112 Z" fill="${suit}"/>
      <polygon points="-15,-218 15,-218 0,-162" fill="#FFFFFF"/>
      <polygon points="-6,-208 6,-208 8,-154 0,-142 -8,-154" fill="${tie}"/>
      <g class="c-ar" transform="translate(40,-206) rotate(${rArm})"><rect x="-11" y="0" width="22" height="82" rx="10" fill="${suit}"/><circle cx="0" cy="86" r="11" fill="#F4C7A1"/></g>
      <rect x="-11" y="-242" width="22" height="28" rx="6" fill="#F4C7A1"/>
      <ellipse cx="0" cy="-266" rx="30" ry="35" fill="#F4C7A1"/>
      <path d="M-30 -270 C-32 -310,32 -310,30 -270 C20 -290,-18 -292,-30 -270 Z" fill="#1E293B"/>
      <ellipse class="c-eye" cx="-10" cy="-266" rx="3.4" ry="4.4" fill="#0F172A"/>
      <ellipse class="c-eye" cx="10" cy="-266" rx="3.4" ry="4.4" fill="#0F172A"/>
      <path d="M-9 -248 Q0 -240 9 -248" fill="none" stroke="#8D5A44" stroke-width="3" stroke-linecap="round"/>
    </g>
  </g>`;
}

// Custom Blockbuster Blue & Gold Torn-Ticket SVG Logo
function blockbusterLogo(id, x, y, scale = 1) {
  return `<g id="${id}" transform="translate(${x},${y}) scale(${scale})">
    <polygon points="-180,-62 180,-62 192,-24 180,20 190,62 -180,62 -192,22 -180,-22" fill="#0D3B8E" stroke="#F6C324" stroke-width="8"/>
    <text x="0" y="16" text-anchor="middle" font-family="Impact,Arial Black,sans-serif" font-size="46" letter-spacing="2" fill="#F6C324">BLOCKBUSTER</text>
  </g>`;
}

// Custom Netflix Red Envelope & 'N' Logo SVG
function netflixEnvelope(id, x, y, scale = 1) {
  return `<g id="${id}" transform="translate(${x},${y}) scale(${scale})">
    <rect x="-150" y="-85" width="300" height="170" rx="16" fill="#E50914" stroke="#B20710" stroke-width="5"/>
    <polyline points="-150,-85 0,20 150,-85" fill="none" stroke="#FFFFFF" stroke-width="6" opacity="0.85"/>
    <circle cx="0" cy="24" r="34" fill="#FFFFFF"/>
    <text x="0" y="40" text-anchor="middle" font-family="Impact,Arial Black,sans-serif" font-size="46" fill="#E50914">N</text>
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

function sceneVisual(sc) {
  const dur = sc.duration;
  const charAnim = `
    tl.to('.c-up', {y:-4, duration:1.4, yoyo:true, repeat:Math.max(1, Math.floor(${dur}/3)), ease:'sine.inOut'}, 0);
    tl.to('.c-ar', {rotation:-75, duration:0.9, yoyo:true, repeat:Math.max(1, Math.floor(${dur}/2)), ease:'sine.inOut'}, 0.25);
    tl.to('.c-eye', {scaleY:0.1, duration:0.08, yoyo:true, repeat:1, repeatDelay:2.2}, 1.0);`;

  if (sc.id === 's01') {
    // Bright Sunlit Office + Circular Editorial Spotlight (matching Ref Image 2 & 4)
    return {
      bg: '#F4F8FB',
      html: `
        <svg viewBox="0 0 1920 1080" style="position:absolute;inset:0;width:100%;height:100%;">
          <circle cx="960" cy="520" r="410" fill="#E0F2FE"/>
          <circle id="ring-o" cx="960" cy="520" r="350" fill="none" stroke="#FFFFFF" stroke-width="46"/>
          <circle id="ring-d" cx="960" cy="520" r="350" fill="none" stroke="#1E3A5F" stroke-width="6" stroke-dasharray="140 80"/>
          <circle cx="560" cy="310" r="36" fill="#FB7185"/>
          <circle cx="1370" cy="650" r="44" fill="#EF4444"/>
          <rect x="1340" y="340" width="44" height="44" rx="8" fill="#0D9488"/>
          <rect x="660" y="260" width="600" height="400" rx="22" fill="#FFFFFF" stroke="#CBD5E1" stroke-width="4"/>
          <rect x="700" y="295" width="220" height="230" rx="10" fill="#BAE6FD"/>
          <rect x="680" y="555" width="560" height="24" rx="6" fill="#334155"/>
          ${flatChar('reed', 860, 560, '#FFFFFF', '#E50914', 0.85, true)}
          ${netflixEnvelope('nf-env', 1170, 415, 0.72)}
          <g id="offer-pill" transform="translate(1170,535)">
            <rect x="-115" y="-32" width="230" height="64" rx="32" fill="#0F172A"/>
            <text x="0" y="10" text-anchor="middle" font-size="30" font-weight="900" fill="#F6C324">$50M OFFER</text>
          </g>
        </svg>`,
      js: `${charAnim}
        tl.to('#ring-d', {rotation:360, svgOrigin:'960 520', duration:${dur}, ease:'none'}, 0)
          .from('#nf-env', {scale:0.4, opacity:0, duration:0.65, ease:'back.out(1.7)'}, 0.2)
          .from('#offer-pill', {y:28, opacity:0, duration:0.55, ease:'back.out(1.6)'}, 0.65);`,
    };
  }

  if (sc.id === 's02') {
    // Warm Cream Clipboard + Gears + Blockbuster Logo + REJECTED Stamp (matching Ref Image 1)
    return {
      bg: '#FBF8F1',
      html: `
        <svg viewBox="0 0 1920 1080" style="position:absolute;inset:0;width:100%;height:100%;">
          <g id="g-big"><circle cx="1440" cy="280" r="68" fill="none" stroke="#CBD5E1" stroke-width="22" stroke-dasharray="28 16"/><circle cx="1440" cy="280" r="24" fill="#CBD5E1"/></g>
          <g id="g-sm"><circle cx="1310" cy="250" r="42" fill="none" stroke="#94A3B8" stroke-width="16" stroke-dasharray="18 12"/><circle cx="1310" cy="250" r="14" fill="#94A3B8"/></g>
          ${flatChar('ceo', 350, 790, '#183153', '#F6C324', 1.12, true)}
          ${blockbusterLogo('bb-logo', 950, 295, 1.0)}
          <g id="clip-board" transform="translate(650,395)">
            <rect x="0" y="0" width="600" height="390" rx="26" fill="#FFFFFF" stroke="#183153" stroke-width="10"/>
            <rect x="210" y="-26" width="180" height="46" rx="14" fill="#183153"/>
            <text x="54" y="96" font-size="34" font-weight="900" fill="#183153">9,000+ Retail Stores</text>
            <text x="54" y="172" font-size="38" font-weight="900" fill="#E63946">$800M / yr Late Fees</text>
            <text x="54" y="246" font-size="30" font-weight="700" fill="#475569">Netflix Pitch: $50M Online</text>
            <g id="stamp-rej" transform="translate(440,305) rotate(-11)">
              <rect x="-125" y="-40" width="250" height="80" rx="12" fill="none" stroke="#DC2626" stroke-width="8"/>
              <text x="0" y="12" text-anchor="middle" font-size="38" font-weight="900" fill="#DC2626">REJECTED</text>
            </g>
          </g>
        </svg>`,
      js: `${charAnim}
        tl.to('#g-big', {rotation:360, svgOrigin:'1440 280', duration:${dur}, ease:'none'}, 0)
          .to('#g-sm', {rotation:-360, svgOrigin:'1310 250', duration:${dur}, ease:'none'}, 0)
          .from('#bb-logo', {y:-50, opacity:0, duration:0.65, ease:'back.out(1.6)'}, 0.1)
          .from('#clip-board', {y:45, opacity:0, duration:0.65, ease:'power3.out'}, 0.3)
          .from('#stamp-rej', {scale:1.9, opacity:0, duration:0.35, ease:'back.out(2.4)'}, 1.0);`,
    };
  }

  if (sc.id === 's03') {
    // Crisp White Analytical Growth Chart + Netflix Red Mailers Conveyor (matching Ref Image 7 & 11)
    return {
      bg: '#FFFFFF',
      html: `
        <svg viewBox="0 0 1920 1080" style="position:absolute;inset:0;width:100%;height:100%;">
          ${flatChar('anal', 320, 790, '#EA580C', '#1E293B', 1.1, true)}
          <g id="chart-card">
            <rect x="620" y="210" width="1060" height="440" rx="24" fill="#F8FAFC" stroke="#E2E8F0" stroke-width="4"/>
            <line x1="700" y1="560" x2="1600" y2="560" stroke="#94A3B8" stroke-width="4"/>
            <path id="grow-line" d="M720,520 L920,475 L1120,410 L1320,315 L1560,245" fill="none" stroke="#10B981" stroke-width="12" stroke-linecap="round" stroke-dasharray="1200" stroke-dashoffset="1200"/>
            <text x="740" y="275" font-size="34" font-weight="900" fill="#183153">Netflix Subscription Flywheel</text>
          </g>
          <g id="mailers">
            ${netflixEnvelope('nf-m1', 840, 770, 0.42)}
            ${netflixEnvelope('nf-m2', 1120, 770, 0.42)}
            ${netflixEnvelope('nf-m3', 1400, 770, 0.42)}
          </g>
          <rect x="650" y="695" width="320" height="62" rx="14" fill="#ECFDF5" stroke="#10B981" stroke-width="3"/>
          <text x="810" y="736" text-anchor="middle" font-size="28" font-weight="900" fill="#059669">0% LATE FEES</text>
        </svg>`,
      js: `${charAnim}
        tl.to('#grow-line', {strokeDashoffset:0, duration:1.8, ease:'power2.out'}, 0.25)
          .to('#mailers', {x:160, duration:${dur}, ease:'none'}, 0.2);`,
    };
  }

  // s04: Warm Cream World Map + -91% Crash & Business Decode Outro (matching Ref Image 9 & 10)
  return {
    bg: '#FBF8F1',
    html: `
      <svg viewBox="0 0 1920 1080" style="position:absolute;inset:0;width:100%;height:100%;">
        <ellipse cx="960" cy="460" rx="680" ry="260" fill="#E0F2FE" opacity="0.7"/>
        <path id="crash-line" d="M340,320 L620,350 L860,490 L1140,680" fill="none" stroke="#DC2626" stroke-width="14" stroke-linecap="round" stroke-dasharray="1000" stroke-dashoffset="1000"/>
        ${blockbusterLogo('bb-end', 560, 290, 0.72)}
        <g id="crash-card" transform="translate(1260,420)">
          <rect x="-240" y="-120" width="480" height="240" rx="26" fill="#FFFFFF" stroke="#DC2626" stroke-width="6"/>
          <text x="0" y="-25" text-anchor="middle" font-size="76" font-weight="900" fill="#DC2626">-91% STOCK</text>
          <text x="0" y="45" text-anchor="middle" font-size="30" font-weight="800" fill="#183153">Sept 2010 · Chapter 11</text>
        </g>
        <g id="bd-lock" transform="translate(960,775)">
          <rect x="-240" y="-42" width="480" height="84" rx="42" fill="#183153"/>
          <text x="0" y="11" text-anchor="middle" font-size="30" font-weight="900" letter-spacing="3" fill="#F6C324">BUSINESS DECODE</text>
        </g>
      </svg>`,
    js: `
      tl.to('#crash-line', {strokeDashoffset:0, duration:1.5, ease:'power2.out'}, 0.2)
        .to('#bb-end', {rotation:14, y:36, opacity:0.65, duration:1.2, ease:'power2.in'}, 0.5)
        .from('#crash-card', {scale:0.8, opacity:0, duration:0.65, ease:'back.out(1.6)'}, 0.6)
        .from('#bd-lock', {y:30, opacity:0, duration:0.6, ease:'back.out(1.5)'}, 1.3);`,
  };
}

function buildHtml(sc, idx, total) {
  const vis = sceneVisual(sc);
  const caps = splitCaptionChunks(sc.narration, sc.voiceStart, sc.voiceEnd, sc.startTime);
  const capJs = caps.map((c) => `tl.set('#cap-pill', { textContent: ${JSON.stringify(c.txt)} }, ${c.t0});`).join('\n  ');
  const prog = (((idx + 1) / total) * 100).toFixed(1);

  return `<!DOCTYPE html><html><head><meta charset="utf-8"/><style>*{box-sizing:border-box;margin:0;padding:0;}html,body{width:1920px;height:1080px;overflow:hidden;background:${vis.bg};font-family:"Segoe UI",Arial,sans-serif;}</style><script src="gsap.min.js"></script></head>
<body style="background:${vis.bg};">
<div id="root" data-composition-id="scene" data-start="0" data-duration="${sc.duration}" data-width="1920" data-height="1080" style="position:relative;width:1920px;height:1080px;overflow:hidden;background:${vis.bg};">
  <div style="position:absolute;top:0;left:0;height:6px;width:${prog}%;background:#0D3B8E;z-index:25;"></div>
  <div style="position:absolute;top:28px;left:52px;right:52px;display:flex;justify-content:space-between;align-items:center;z-index:20;">
    <div style="padding:8px 18px;border-radius:8px;background:#0D3B8E;color:#F6C324;font-size:16px;font-weight:900;letter-spacing:2px;">${esc(sc.chapter)}</div>
    <div style="font-size:16px;font-weight:800;letter-spacing:3px;color:#475569;">BUSINESS DECODE</div>
  </div>
  <div style="position:absolute;top:76px;left:60px;right:60px;text-align:center;z-index:15;">
    <div style="font-family:Georgia,serif;font-size:46px;font-weight:800;color:#0F172A;">${esc(sc.title)}</div>
  </div>
  ${vis.html}
  <div style="position:absolute;bottom:34px;left:160px;right:160px;text-align:center;z-index:30;">
    <div id="cap-pill" style="display:inline-block;padding:12px 28px;border-radius:12px;background:#0F172A;border-left:5px solid #F6C324;color:#FFFFFF;font-size:28px;font-weight:700;box-shadow:0 10px 25px rgba(15,23,42,0.18);">${esc(caps[0]?.txt || '')}</div>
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

const tl = JSON.parse(fs.readFileSync(path.join(OUT_DIR, 'timeline.json'), 'utf8'));
const scenesDir = path.join(OUT_DIR, 'scenes');
fs.mkdirSync(scenesDir, { recursive: true });

const sceneFiles = [];
for (let i = 0; i < tl.scenes.length; i++) {
  const sc = tl.scenes[i];
  const outMp4 = path.join(scenesDir, `${sc.id}.mp4`);
  sceneFiles.push(outMp4);
  const hfDir = path.join(OUT_DIR, `hf_${sc.id}`);
  fs.rmSync(hfDir, { recursive: true, force: true });
  fs.mkdirSync(hfDir, { recursive: true });
  fs.copyFileSync(GSAP_JS, path.join(hfDir, 'gsap.min.js'));
  fs.writeFileSync(path.join(hfDir, 'index.html'), buildHtml(sc, i, tl.scenes.length), 'utf8');
  console.log(`Rendering 30s sample ${sc.id} (${sc.duration}s)...`);
  execFileSync('node', [HF_BIN, 'render', hfDir, '--output', outMp4, '--fps', '30', '--quality', 'high', '--low-memory-mode'], { stdio: 'inherit' });
  fs.rmSync(hfDir, { recursive: true, force: true });
}

const concatTxt = path.join(OUT_DIR, 'concat.txt');
fs.writeFileSync(concatTxt, sceneFiles.map((f) => `file '${f.replace(/\\/g, '/')}'`).join('\n'), 'utf8');
execFileSync(FFMPEG_BIN, [
  '-y', '-v', 'error', '-f', 'concat', '-safe', '0', '-i', concatTxt,
  '-i', path.join(OUT_DIR, 'master_audio.wav'),
  '-map', '0:v', '-map', '1:a',
  '-c:v', 'libx264', '-preset', 'medium', '-crf', '18', '-pix_fmt', 'yuv420p', '-r', '30',
  '-c:a', 'aac', '-b:a', '192k', '-ar', '44100', '-shortest', FINAL_MP4,
], { stdio: 'inherit' });

// 8-panel QA sheet (2 frames per scene: start & mid)
const qaImgs = [];
for (let i = 0; i < sceneFiles.length; i++) {
  for (const ts of ['1.5', '4.5']) {
    const f = path.join(OUT_DIR, `qa_${i}_${ts}.jpg`);
    execFileSync(FFMPEG_BIN, ['-y', '-v', 'error', '-ss', ts, '-i', sceneFiles[i], '-frames:v', '1', '-vf', 'scale=480:270', '-q:v', '3', f], { stdio: 'inherit' });
    qaImgs.push(f);
  }
}
execFileSync(FFMPEG_BIN, ['-y', '-v', 'error', '-i', path.join(OUT_DIR, 'qa_%d_%s.jpg').replace('%d_%s', '*'), '-filter_complex', 'tile=4x2', QA_JPG], { stdio: 'ignore' });
// Fallback explicit glob via PowerShell or numbered list:
for (let k = 0; k < qaImgs.length; k++) {
  fs.renameSync(qaImgs[k], path.join(OUT_DIR, `q_${k}.jpg`));
}
execFileSync(FFMPEG_BIN, ['-y', '-v', 'error', '-i', path.join(OUT_DIR, 'q_%d.jpg'), '-filter_complex', 'tile=4x2', QA_JPG], { stdio: 'inherit' });
for (let k = 0; k < qaImgs.length; k++) fs.unlinkSync(path.join(OUT_DIR, `q_${k}.jpg`));

console.log('SAMPLE_30S_SUCCESS:', FINAL_MP4, '| DUR:', tl.totalDuration, '| QA:', QA_JPG);
