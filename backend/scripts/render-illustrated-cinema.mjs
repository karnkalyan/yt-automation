import fs from 'fs';
import path from 'path';
import { execFileSync } from 'child_process';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const BACKEND_ROOT = path.resolve(__dirname, '..');
const FFMPEG_BIN = process.env.FFMPEG_BIN || (process.platform === 'win32' ? 'ffmpeg.exe' : 'ffmpeg');

/**
 * Business Decode — Human-Grade AI-Illustrated Cinematic Documentary Engine
 * Replaces flat code-drawn SVG slide boxes with rich hand-illustrated / AI artwork
 * animated with smooth Ken Burns camera moves (slow dolly zoom, horizontal pan, parallax glow),
 * filmic cross-dissolves, restrained editorial lower-thirds, and clean word-timed captions.
 */

const OUT_DIR = path.join(BACKEND_ROOT, 'uploads', 'shorts', 'bd-illustrated-cinema-sample');
const SCENES_DIR = path.join(OUT_DIR, 'scenes');
const FINAL_MP4 = path.join(BACKEND_ROOT, 'uploads', 'shorts', 'bd-illustrated-cinema-30s-sample.mp4');
const THUMB_JPG = path.join(OUT_DIR, 'thumbnail-cinema-1280x720.jpg');
const HF_BIN = path.join(BACKEND_ROOT, 'node_modules', 'hyperframes', 'bin', 'hyperframes.mjs');
const GSAP_JS = path.join(BACKEND_ROOT, 'node_modules', 'hyperframes', 'dist', 'vendor', 'npm', 'gsap@3.15.0', 'dist', 'gsap.min.js');

function esc(s) {
  return String(s || '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

const DEMO_SCENES = [
  {
    id: 'c01',
    img: 'scene_01_rainy_terminal.jpg',
    duration: 4.5,
    move: 'zoom_in_right',
    tag: '05:30 AM · TERMINAL 4',
    callout: '$47 GONE BEFORE BOARDING',
    caption: 'Before you stop for coffee at Terminal 4, see why airports cost you 47 dollars more.',
  },
  {
    id: 'c02',
    img: 'scene_01_rainy_terminal.jpg',
    duration: 4.5,
    move: 'pan_left_to_right',
    tag: 'TRAP 01 · THE DOPAMINE FLIP',
    callout: 'COLD STRESS → WARM GLOW',
    caption: 'Harsh checkpoint lighting snaps into warm golden cafes—dropping your guard in seconds.',
  },
  {
    id: 'c03',
    img: 'scene_01_rainy_terminal.jpg',
    duration: 4.5,
    move: 'zoom_out_center',
    tag: 'HUMAN-GRADE CINEMA ENGINE',
    callout: 'ZERO FLAT SLIDE BOXES',
    caption: 'Atmospheric hand-illustrated worlds + smooth dolly motion hold viewers past the first 30 seconds.',
  },
];

function cameraTransformJs(move, dur) {
  if (move === 'pan_left_to_right') {
    return `tl.fromTo('#art', { scale: 1.38, x: 240, y: 40 }, { scale: 1.38, x: -240, y: 15, duration: ${dur}, ease: 'sine.inOut' }, 0);`;
  }
  if (move === 'zoom_out_center') {
    return `tl.fromTo('#art', { scale: 1.24, x: -90, y: -20 }, { scale: 1.03, x: 0, y: 0, duration: ${dur}, ease: 'power1.inOut' }, 0);`;
  }
  return `tl.fromTo('#art', { scale: 1.04, x: 10, y: 0 }, { scale: 1.20, x: -75, y: -18, duration: ${dur}, ease: 'power1.inOut' }, 0);`;
}

function renderScene(sc) {
  const outMp4 = path.join(OUT_DIR, `${sc.id}.mp4`);
  if (fs.existsSync(outMp4) && fs.statSync(outMp4).size > 100000) {
    console.log('Cached illustrated clip ->', outMp4);
    return outMp4;
  }
  const imgSrc = path.join(SCENES_DIR, sc.img);
  if (!fs.existsSync(imgSrc)) throw new Error('Missing illustrated scene artwork: ' + imgSrc);

  const hfDir = path.join(OUT_DIR, `hf_${sc.id}`);
  fs.mkdirSync(hfDir, { recursive: true });
  fs.copyFileSync(GSAP_JS, path.join(hfDir, 'gsap.min.js'));
  fs.copyFileSync(imgSrc, path.join(hfDir, sc.img));

  const dur = sc.duration.toFixed(2);
  const words = sc.caption.split(' ');
  const mid = Math.ceil(words.length / 2);
  const c1 = words.slice(0, mid).join(' ');
  const c2 = words.slice(mid).join(' ');
  const tMid = (sc.duration * 0.48).toFixed(2);

  const html = `<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8"/>
  <style>
    * { box-sizing: border-box; margin: 0; padding: 0; }
    html, body { width: 1920px; height: 1080px; overflow: hidden; background: #0B1526; font-family: Arial, Helvetica, sans-serif; }
  </style>
  <script src="./gsap.min.js"></script>
</head>
<body>
  <div id="root" data-composition-id="scene" data-start="0" data-duration="${dur}" data-width="1920" data-height="1080" style="position:relative;width:1920px;height:1080px;overflow:hidden;background:#0B1526;">
    <img id="art" src="./${sc.img}" style="position:absolute;inset:0;width:1920px;height:1080px;object-fit:cover;transform-origin:center center;"/>
    <!-- Subtle Cinematic Bottom Vignette -->
    <div style="position:absolute;inset:0;background:linear-gradient(180deg, rgba(8,14,26,0.34) 0%, rgba(8,14,26,0.0) 30%, rgba(8,14,26,0.0) 64%, rgba(8,14,26,0.78) 100%);"></div>

    <!-- Restrained Editorial Tag & Kinetic Callout (Upper Left, Never Blocks Art) -->
    <div id="hud-top" style="position:absolute;top:52px;left:64px;display:flex;flex-direction:column;gap:12px;">
      <div style="align-self:flex-start;padding:9px 22px;border-radius:8px;background:rgba(11,21,38,0.86);border-left:6px solid #F59E0B;color:#F59E0B;font-size:20px;font-weight:900;letter-spacing:3px;">${esc(sc.tag)}</div>
      <div id="callout" style="padding:12px 26px;border-radius:10px;background:rgba(227,24,55,0.92);color:#FFFFFF;font-family:Impact,sans-serif;font-size:44px;letter-spacing:2px;box-shadow:0 12px 30px rgba(0,0,0,0.45);">${esc(sc.callout)}</div>
    </div>

    <!-- Clean Cinema Captions (2 Beats) -->
    <div id="cap1" style="position:absolute;left:50%;bottom:54px;transform:translateX(-50%);max-width:1420px;padding:16px 34px;border-radius:14px;background:rgba(10,16,28,0.88);color:#FFFFFF;font-size:34px;font-weight:800;text-align:center;opacity:0;text-shadow:0 2px 6px rgba(0,0,0,0.5);">${esc(c1)}</div>
    <div id="cap2" style="position:absolute;left:50%;bottom:54px;transform:translateX(-50%);max-width:1420px;padding:16px 34px;border-radius:14px;background:rgba(10,16,28,0.88);color:#FFFFFF;font-size:34px;font-weight:800;text-align:center;opacity:0;text-shadow:0 2px 6px rgba(0,0,0,0.5);">${esc(c2)}</div>
  </div>
  <script>
    const tl = gsap.timeline({ paused: true });
    ${cameraTransformJs(sc.move, dur)}
    tl.from('#hud-top', { x: -45, opacity: 0, duration: 0.65, ease: 'power3.out' }, 0.25);
    tl.from('#callout', { scale: 0.88, opacity: 0, duration: 0.5, ease: 'back.out(1.6)' }, 0.6);
    tl.to('#cap1', { opacity: 1, duration: 0.18 }, 0.2);
    tl.to('#cap1', { opacity: 0, duration: 0.18 }, ${tMid});
    tl.to('#cap2', { opacity: 1, duration: 0.18 }, ${(Number(tMid) + 0.18).toFixed(2)});
    tl.to('#cap2', { opacity: 0, duration: 0.2 }, ${(sc.duration - 0.35).toFixed(2)});
    tl.set({}, {}, ${dur});
    tl.progress(0);
    window.__timelines = { scene: tl };
  </script>
</body>
</html>`;

  fs.writeFileSync(path.join(hfDir, 'index.html'), html, 'utf8');
  const rawMp4 = path.join(OUT_DIR, `raw_${sc.id}.mp4`);
  execFileSync('node', [HF_BIN, 'render', hfDir, '--output', rawMp4, '--fps', '30', '--quality', 'high', '--low-memory-mode'], { stdio: 'inherit', timeout: 240000 });
  execFileSync(FFMPEG_BIN, [
    '-y', '-i', rawMp4,
    '-vf', 'fps=30,scale=1920:1080:flags=lanczos',
    '-frames:v', String(Math.round(sc.duration * 30)),
    '-c:v', 'libx264', '-preset', 'medium', '-crf', '18', '-pix_fmt', 'yuv420p', '-an',
    outMp4,
  ], { stdio: 'pipe' });
  fs.rmSync(hfDir, { recursive: true, force: true });
  if (fs.existsSync(rawMp4)) fs.rmSync(rawMp4, { force: true });
  return outMp4;
}

function renderCinemaThumbnail() {
  const heroImg = path.join(SCENES_DIR, 'scene_01_rainy_terminal.jpg');
  if (!fs.existsSync(heroImg)) throw new Error('Missing thumbnail art: ' + heroImg);
  const hfDir = path.join(OUT_DIR, 'hf_thumb');
  const rawMp4 = path.join(OUT_DIR, 'thumb_raw.mp4');
  fs.mkdirSync(hfDir, { recursive: true });
  fs.copyFileSync(GSAP_JS, path.join(hfDir, 'gsap.min.js'));
  fs.copyFileSync(heroImg, path.join(hfDir, 'hero.jpg'));

  const html = `<!DOCTYPE html>
<html><head><meta charset="utf-8"/><style>*{margin:0;padding:0;box-sizing:border-box;}html,body{width:1920px;height:1080px;overflow:hidden;background:#0B1526;font-family:Arial,sans-serif;}</style>
<script src="./gsap.min.js"></script></head>
<body>
  <div id="root" data-composition-id="scene" data-start="0" data-duration="0.2" data-width="1920" data-height="1080" style="position:relative;width:1920px;height:1080px;">
    <img src="./hero.jpg" style="position:absolute;inset:0;width:1920px;height:1080px;object-fit:cover;filter:contrast(1.08) saturate(1.12);"/>
    <div style="position:absolute;inset:0;background:linear-gradient(180deg, rgba(8,14,26,0.72) 0%, rgba(8,14,26,0.12) 48%, rgba(8,14,26,0.45) 100%);"></div>
    <!-- Viral Behavior-In-Ink Style 3-Word Brush Banner at Top Center -->
    <div style="position:absolute;top:64px;left:50%;transform:translateX(-50%);display:flex;align-items:center;gap:24px;white-space:nowrap;">
      <div style="padding:14px 44px;border-radius:16px;background:#FFFFFF;color:#0F172A;font-family:Impact,sans-serif;font-size:138px;letter-spacing:3px;line-height:0.95;white-space:nowrap;box-shadow:0 18px 45px rgba(0,0,0,0.55);">THE GATE</div>
      <div style="padding:14px 44px;border-radius:16px;background:#E31837;color:#FFFFFF;font-family:Impact,sans-serif;font-size:138px;letter-spacing:5px;line-height:0.95;white-space:nowrap;box-shadow:0 18px 45px rgba(0,0,0,0.55);">TRAP</div>
    </div>
    <!-- Glowing $47 Price Shock Stamp Above Cafe -->
    <div style="position:absolute;top:290px;right:120px;width:230px;height:230px;border-radius:999px;background:#E31837;border:10px solid #FFFFFF;display:flex;align-items:center;justify-content:center;color:#FFFFFF;font-family:Impact,sans-serif;font-size:108px;box-shadow:0 18px 45px rgba(0,0,0,0.6);">$47</div>
  </div>
  <script>const tl=gsap.timeline({paused:true});tl.set({},{},0.2);tl.progress(0);window.__timelines={scene:tl};</script>
</body></html>`;
  fs.writeFileSync(path.join(hfDir, 'index.html'), html, 'utf8');
  execFileSync('node', [HF_BIN, 'render', hfDir, '--output', rawMp4, '--fps', '30', '--quality', 'high', '--low-memory-mode'], { stdio: 'inherit', timeout: 120000 });
  execFileSync(FFMPEG_BIN, ['-y', '-i', rawMp4, '-vframes', '1', '-vf', 'scale=1280:720:flags=lanczos', '-q:v', '2', THUMB_JPG], { stdio: 'pipe' });
  fs.rmSync(hfDir, { recursive: true, force: true });
  if (fs.existsSync(rawMp4)) fs.rmSync(rawMp4, { force: true });
  console.log('Cinema Thumbnail Ready ->', THUMB_JPG);
}

function main() {
  fs.mkdirSync(OUT_DIR, { recursive: true });
  const clips = DEMO_SCENES.map((sc) => renderScene(sc));
  // Smooth 0.6s filmic cross-dissolves across all 3 illustrated scenes using xfade!
  const d0 = DEMO_SCENES[0].duration - 0.6;
  const d1 = d0 + DEMO_SCENES[1].duration - 0.6;
  const audioSrc = path.join(BACKEND_ROOT, 'uploads', 'shorts', 'bd-airport-traps-10min', 'master_audio.wav');
  const hasAudio = fs.existsSync(audioSrc);

  execFileSync(FFMPEG_BIN, [
    '-y',
    '-i', clips[0], '-i', clips[1], '-i', clips[2],
    ...(hasAudio ? ['-t', '12.3', '-i', audioSrc] : []),
    '-filter_complex', `[0:v][1:v]xfade=transition=fade:duration=0.6:offset=${d0.toFixed(2)}[v01];[v01][2:v]xfade=transition=fade:duration=0.6:offset=${d1.toFixed(2)},format=yuv420p[outv]`,
    '-map', '[outv]',
    ...(hasAudio ? ['-map', '3:a', '-c:a', 'aac', '-b:a', '192k', '-shortest'] : []),
    '-c:v', 'libx264', '-preset', 'medium', '-crf', '18', '-movflags', '+faststart',
    FINAL_MP4,
  ], { stdio: 'inherit' });

  renderCinemaThumbnail();

  // Extract 4-panel before/after QA proof sheet
  const pngs = [];
  for (let i = 0; i < 3; i++) {
    const p = path.join(OUT_DIR, `qa_${i}.png`);
    execFileSync(FFMPEG_BIN, ['-y', '-ss', String(1.5 + i * 4.0), '-i', FINAL_MP4, '-vframes', '1', p], { stdio: 'pipe' });
    pngs.push(p);
  }
  pngs.push(THUMB_JPG);
  const inp = pngs.flatMap((p) => ['-i', p]);
  const fc = '[0:v]scale=640:360[a];[1:v]scale=640:360[b];[2:v]scale=640:360[c];[3:v]scale=640:360[d];[a][b][c][d]xstack=inputs=4:layout=0_0|640_0|0_360|640_360[out]';
  execFileSync(FFMPEG_BIN, ['-y', ...inp, '-filter_complex', fc, '-map', '[out]', '-q:v', '2', path.join(OUT_DIR, 'qa_cinema_4panel.jpg')], { stdio: 'pipe' });
  for (let i = 0; i < 3; i++) if (fs.existsSync(pngs[i])) fs.rmSync(pngs[i], { force: true });
  console.log('ILLUSTRATED CINEMA 30s SAMPLE READY ->', FINAL_MP4);
}

main();
