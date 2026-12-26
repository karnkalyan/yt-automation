#!/usr/bin/env node
/**
 * Renders 4 complete, studio-grade After Effects / Motion Graphics / 3D WebGL
 * template packs (16 unique animated MP4 scenes + poster thumbnails) via HyperFrames
 * into backend/uploads/editor-templates/<packId>/scene_01..04.mp4.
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
const outRoot = path.resolve(backendRoot, 'uploads/editor-templates');
const tmpRoot = path.resolve(outRoot, '_build_tmp');
const hyperframesBin = path.resolve(backendRoot, 'node_modules/hyperframes/bin/hyperframes.mjs');
const gsapSrc = path.resolve(backendRoot, 'node_modules/hyperframes/dist/vendor/npm/gsap@3.15.0/dist/gsap.min.js');
const threeModSrc = path.resolve(backendRoot, 'node_modules/three/build/three.module.js');
const threeCoreSrc = path.resolve(backendRoot, 'node_modules/three/build/three.core.js');

fs.mkdirSync(outRoot, { recursive: true });
fs.mkdirSync(tmpRoot, { recursive: true });

// Shared deterministic easing & typography canvas helpers embedded into every Canvas2D scene
const CANVAS_HELPERS = `
function clamp01(x){ return Math.max(0, Math.min(1, x)); }
function easeOutCubic(x){ x=clamp01(x); return 1 - Math.pow(1 - x, 3); }
function easeInOutCubic(x){ x=clamp01(x); return x<0.5 ? 4*x*x*x : 1 - Math.pow(-2*x+2,3)/2; }
function easeSwiss(x){
  // cubic-bezier(.7, 0, .2, 1) approximation
  x = clamp01(x);
  return x < 0.5 ? 0.5 * Math.pow(2 * x, 3.2) : 1 - 0.5 * Math.pow(2 * (1 - x), 2.4);
}
function easeOutBack(x){
  x = clamp01(x);
  const c1 = 1.70158, c3 = c1 + 1;
  return 1 + c3 * Math.pow(x - 1, 3) + c1 * Math.pow(x - 1, 2);
}
function prog(t, start, dur){ return clamp01((t - start) / Math.max(0.001, dur)); }
function drawMaskedLine(ctx, text, x, y, p, font, color, align='left', lineH=110){
  const e = easeOutCubic(p);
  if(e <= 0.001) return;
  ctx.save();
  ctx.font = font;
  ctx.textAlign = align;
  ctx.textBaseline = 'alphabetic';
  const m = ctx.measureText(text);
  const pad = 28;
  const rx = align === 'center' ? x - m.width/2 - pad : align === 'right' ? x - m.width - pad : x - pad;
  ctx.beginPath();
  ctx.rect(rx, y - lineH * 0.92, m.width + pad * 2, lineH * 1.15);
  ctx.clip();
  ctx.fillStyle = color;
  ctx.globalAlpha = clamp01(p * 3.5);
  ctx.fillText(text, x, y + (1 - e) * lineH * 0.92);
  ctx.restore();
}
function drawRoundRect(ctx, x, y, w, h, r){
  r = Math.min(r, w/2, h/2);
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}
`;

function buildCanvas2dHtml({ width, height, duration, renderBody }) {
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8" />
<style>
  html, body { margin:0; padding:0; width:${width}px; height:${height}px; overflow:hidden; background:#000; }
  #root { position:relative; width:${width}px; height:${height}px; overflow:hidden; }
  canvas { display:block; width:${width}px; height:${height}px; }
</style>
<script src="assets/gsap.min.js"></script>
</head>
<body>
<div id="root" data-composition-id="scene" data-start="0" data-duration="${duration}" data-width="${width}" data-height="${height}">
  <canvas id="c" width="${width}" height="${height}"></canvas>
</div>
<script>
${CANVAS_HELPERS}
const canvas = document.getElementById('c');
const ctx = canvas.getContext('2d');
const W = ${width}, H = ${height}, DUR = ${duration};

function renderFrame(t) {
  ctx.save();
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ${renderBody}
  ctx.restore();
}

const state = { t: 0 };
const tl = gsap.timeline({ paused: true });
tl.to(state, { t: DUR, duration: DUR, ease: 'none', onUpdate: () => renderFrame(state.t) });
window.__timelines = { scene: tl };
renderFrame(0);
</script>
</body>
</html>`;
}

function buildThreeGlassHtml({ width, height, duration, sceneMode }) {
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8" />
<style>
  html, body { margin:0; padding:0; width:${width}px; height:${height}px; overflow:hidden; background:#04060b; }
  #root { position:relative; width:${width}px; height:${height}px; overflow:hidden; }
  #gl { position:absolute; inset:0; width:${width}px; height:${height}px; display:block; }
  #hud { position:absolute; inset:0; width:${width}px; height:${height}px; display:block; pointer-events:none; }
</style>
<script src="assets/gsap.min.js"></script>
<script type="importmap">
{
  "imports": {
    "three": "./assets/three.module.js"
  }
}
</script>
</head>
<body>
<div id="root" data-composition-id="scene" data-start="0" data-duration="${duration}" data-width="${width}" data-height="${height}">
  <canvas id="gl" width="${width}" height="${height}"></canvas>
  <canvas id="hud" width="${width}" height="${height}"></canvas>
</div>
<script type="module">
import * as THREE from 'three';
${CANVAS_HELPERS}

const W = ${width}, H = ${height}, DUR = ${duration}, MODE = ${JSON.stringify(sceneMode)};
const glCanvas = document.getElementById('gl');
const hudCanvas = document.getElementById('hud');
const hctx = hudCanvas.getContext('2d');

const renderer = new THREE.WebGLRenderer({ canvas: glCanvas, antialias: true, preserveDrawingBuffer: true });
renderer.setSize(W, H, false);
renderer.setPixelRatio(1);
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.18;

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x04060c);
scene.fog = new THREE.FogExp2(0x04060c, 0.042);

const camera = new THREE.PerspectiveCamera(36, W / H, 0.1, 100);
camera.position.set(0, 1.8, 7.6);

// Studio strip-light environment (no messy HDRI clutter!)
const pmrem = new THREE.PMREMGenerator(renderer);
const envScene = new THREE.Scene();
envScene.background = new THREE.Color(0x03050a);
const mkStrip = (w, h, color, x, y, z, rx=0, ry=0) => {
  const m = new THREE.Mesh(
    new THREE.PlaneGeometry(w, h),
    new THREE.MeshBasicMaterial({ color, side: THREE.DoubleSide })
  );
  m.position.set(x, y, z);
  m.rotation.set(rx, ry, 0);
  envScene.add(m);
  return m;
};
mkStrip(16, 1.4, 0xffffff, 0, 8, -5, Math.PI/3, 0);
mkStrip(1.6, 12, 0x7dd3fc, -9, 2, -2, 0, Math.PI/2.4);
mkStrip(1.6, 12, 0xa78bfa, 9, 2, -2, 0, -Math.PI/2.4);
mkStrip(14, 1.0, 0x38bdf8, 0, -4, -6, -Math.PI/6, 0);
const envRT = pmrem.fromScene(envScene, 0.03);
scene.environment = envRT.texture;

// Dynamic sweeping studio key light + rim lights
const sweepLight = new THREE.PointLight(0xffffff, 42, 26, 1.6);
scene.add(sweepLight);
const cyanRim = new THREE.PointLight(0x38bdf8, 32, 22, 1.6);
cyanRim.position.set(-5.5, 2.5, -3.2);
scene.add(cyanRim);
const indigoRim = new THREE.PointLight(0x818cf8, 28, 22, 1.6);
indigoRim.position.set(5.5, 2.2, -2.8);
scene.add(indigoRim);
scene.add(new THREE.AmbientLight(0x1e293b, 0.65));

// Dark glossy floor with radial grid rings
const floorGeo = new THREE.PlaneGeometry(42, 42);
const floorMat = new THREE.MeshStandardMaterial({
  color: 0x060912,
  metalness: 0.72,
  roughness: 0.16,
});
const floor = new THREE.Mesh(floorGeo, floorMat);
floor.rotation.x = -Math.PI / 2;
floor.position.y = -2.15;
scene.add(floor);

// Caustic light rings on floor
const causticRings = [];
for (let i = 0; i < 4; i++) {
  const rg = new THREE.RingGeometry(1.0 + i * 0.6, 1.04 + i * 0.6, 96);
  const rm = new THREE.MeshBasicMaterial({
    color: i % 2 === 0 ? 0x38bdf8 : 0x818cf8,
    transparent: true,
    opacity: 0.25,
    side: THREE.DoubleSide,
  });
  const mesh = new THREE.Mesh(rg, rm);
  mesh.rotation.x = -Math.PI / 2;
  mesh.position.y = -2.13 + i * 0.002;
  scene.add(mesh);
  causticRings.push(mesh);
}

// Hero 3D Machined Glass & Brushed Titanium Assembly
const assembly = new THREE.Group();
scene.add(assembly);

const glassMat = new THREE.MeshPhysicalMaterial({
  color: 0xe0f2fe,
  metalness: 0.08,
  roughness: 0.05,
  transmission: 0.88,
  thickness: 1.4,
  ior: 1.52,
  clearcoat: 1.0,
  clearcoatRoughness: 0.04,
  envMapIntensity: 2.2,
});
const frostedMat = new THREE.MeshPhysicalMaterial({
  color: 0xcbd5e1,
  metalness: 0.15,
  roughness: 0.32,
  transmission: 0.55,
  thickness: 1.0,
  ior: 1.45,
  envMapIntensity: 1.6,
});
const titaniumMat = new THREE.MeshStandardMaterial({
  color: 0x94a3b8,
  metalness: 0.94,
  roughness: 0.22,
  envMapIntensity: 1.8,
});
const darkMetalMat = new THREE.MeshStandardMaterial({
  color: 0x1e293b,
  metalness: 0.88,
  roughness: 0.28,
  envMapIntensity: 1.4,
});
const coreGlowMat = new THREE.MeshStandardMaterial({
  color: 0x38bdf8,
  emissive: 0x0ea5e9,
  emissiveIntensity: 3.4,
  metalness: 0.2,
  roughness: 0.15,
});
const accentGlowMat = new THREE.MeshStandardMaterial({
  color: 0xa78bfa,
  emissive: 0x6366f1,
  emissiveIntensity: 2.6,
  metalness: 0.2,
  roughness: 0.2,
});

// 7 Concentric Explodable Parts along local Z axis
const parts = [];
// Part 0: Glowing Energy Core Octahedron
const core = new THREE.Mesh(new THREE.OctahedronGeometry(0.62, 1), coreGlowMat);
assembly.add(core); parts.push({ mesh: core, zOff: 0 });

// Part 1: Inner Precision Frosted Lens Shell
const innerShell = new THREE.Mesh(new THREE.TorusGeometry(0.95, 0.11, 32, 96), accentGlowMat);
assembly.add(innerShell); parts.push({ mesh: innerShell, zOff: -0.55 });

// Part 2: Main Optical Clear Glass Torus Lens
const mainLens = new THREE.Mesh(new THREE.TorusGeometry(1.45, 0.34, 48, 120), glassMat);
assembly.add(mainLens); parts.push({ mesh: mainLens, zOff: 0.0 });

// Part 3: Front Machined Titanium Bezel
const frontRing = new THREE.Mesh(new THREE.TorusGeometry(1.62, 0.08, 24, 96), titaniumMat);
frontRing.position.z = 0.28;
assembly.add(frontRing); parts.push({ mesh: frontRing, zOff: 1.35 });

// Part 4: Back Dark Anodized Chassis Ring
const backRing = new THREE.Mesh(new THREE.TorusGeometry(1.56, 0.12, 24, 96), darkMetalMat);
backRing.position.z = -0.28;
assembly.add(backRing); parts.push({ mesh: backRing, zOff: -1.45 });

// Part 5: Front Frosted Glass Cap Disk
const frontGlass = new THREE.Mesh(new THREE.CylinderGeometry(1.25, 1.25, 0.08, 64), frostedMat);
frontGlass.rotation.x = Math.PI / 2;
frontGlass.position.z = 0.42;
assembly.add(frontGlass); parts.push({ mesh: frontGlass, zOff: 2.35 });

// Part 6: Outer Orbital Gimbal Ring + 8 Micro Titanium Pins
const gimbal = new THREE.Group();
const gimbalRing = new THREE.Mesh(new THREE.TorusGeometry(2.1, 0.045, 20, 120), titaniumMat);
gimbal.add(gimbalRing);
for (let i = 0; i < 8; i++) {
  const a = (i / 8) * Math.PI * 2;
  const pin = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.26, 12), i % 2 === 0 ? coreGlowMat : titaniumMat);
  pin.position.set(Math.cos(a) * 2.1, Math.sin(a) * 2.1, 0);
  pin.rotation.z = a + Math.PI / 2;
  gimbal.add(pin);
}
assembly.add(gimbal); parts.push({ mesh: gimbal, zOff: -2.2 });

function drawGlassHudCard(x, y, w, h, kicker, value, accentHex, p) {
  const e = easeOutCubic(p);
  if (e <= 0.01) return;
  hctx.save();
  hctx.globalAlpha = e;
  hctx.translate(x, y + (1 - e) * 24);
  drawRoundRect(hctx, 0, 0, w, h, 12);
  hctx.fillStyle = 'rgba(15, 23, 42, 0.72)';
  hctx.fill();
  hctx.strokeStyle = 'rgba(255,255,255,0.18)';
  hctx.lineWidth = 1.2;
  hctx.stroke();
  // Top accent hairline
  hctx.fillStyle = accentHex;
  hctx.fillRect(14, 0, (w - 28) * e, 2.5);
  hctx.fillStyle = '#94a3b8';
  hctx.font = '600 12px "Courier New", monospace';
  hctx.fillText(kicker, 18, 28);
  hctx.fillStyle = '#f8fafc';
  hctx.font = '700 28px Arial, sans-serif';
  hctx.fillText(value, 18, 64);
  hctx.restore();
}

function renderFrame(t) {
  const n = t / DUR;
  // Continuous studio light sweep
  const sweepAng = -1.2 + n * 2.8;
  sweepLight.position.set(Math.sin(sweepAng) * 7.5, 4.2 + Math.cos(n * Math.PI * 2) * 0.8, Math.cos(sweepAng) * 6.5);

  let explode = 0;
  let shock = 0;

  if (MODE === 'sweep') {
    camera.position.set(Math.sin(n * 0.85 - 0.4) * 6.8, 1.4 - n * 0.3, 6.4 - n * 0.8);
    camera.lookAt(0, 0.1, 0);
    assembly.rotation.set(0.18 + Math.sin(t * 0.9) * 0.08, -0.5 + n * 1.15, Math.sin(t * 0.6) * 0.06);
    gimbal.rotation.z = t * 0.55;
    core.rotation.set(t * 1.1, t * 1.4, 0);
  } else if (MODE === 'explode') {
    // Smooth 40-deg exploded view -> hover -> sharp beat snap at t=3.0s!
    if (t < 1.6) explode = easeOutCubic(t / 1.6);
    else if (t < 2.65) explode = 1.0 + Math.sin((t - 1.6) * 3) * 0.03;
    else if (t < 3.0) explode = 1.0 - Math.pow((t - 2.65) / 0.35, 3);
    else { explode = 0; shock = prog(t, 3.0, 0.95); }

    const camA = 0.55 + n * 0.8;
    camera.position.set(Math.sin(camA) * 7.8, 2.2 - n * 0.4, Math.cos(camA) * 7.8);
    camera.lookAt(0, 0, 0);
    assembly.rotation.set(0.28, -0.65 + n * 0.45, 0.15);
    gimbal.rotation.z = t * 0.9;
    core.rotation.set(t * 1.8, t * 2.1, 0);
  } else if (MODE === 'macro') {
    explode = 0.32 + Math.sin(n * Math.PI) * 0.18;
    const camA = -0.35 + n * 0.95;
    camera.position.set(Math.sin(camA) * 4.4 - 0.8, 0.8 + Math.sin(n * Math.PI) * 0.5, Math.cos(camA) * 4.4);
    camera.lookAt(0.4, 0.0, 0);
    assembly.rotation.set(0.22, t * 0.45, 0.1);
    gimbal.rotation.z = -t * 0.8;
    core.rotation.set(t * 2.0, t * 1.5, 0);
  } else {
    // Low-angle monumental pull-back finale
    camera.position.set(Math.sin(n * 0.5) * 2.2, -0.8 + n * 1.6, 4.8 + easeOutCubic(n) * 3.8);
    camera.lookAt(0, 0.25, 0);
    assembly.rotation.set(0.12, n * 0.95, 0);
    gimbal.rotation.z = t * 0.65;
    core.rotation.set(t * 1.4, t * 1.8, 0);
    shock = (t * 0.55) % 1;
  }

  // Apply exploded offsets along Z axis
  parts.forEach((p, idx) => {
    const baseZ = idx === 3 ? 0.28 : idx === 4 ? -0.28 : idx === 5 ? 0.42 : 0;
    p.mesh.position.z = baseZ + p.zOff * explode;
    if (idx > 0 && idx < 6) p.mesh.rotation.z = explode * (idx % 2 === 0 ? 0.6 : -0.6);
  });

  // Floor caustic ripples
  causticRings.forEach((r, idx) => {
    const ph = ((t * 0.45 + idx * 0.25 + shock * 0.8) % 1);
    const sc = 0.7 + ph * 3.1;
    r.scale.set(sc, sc, 1);
    r.material.opacity = (1 - ph) * (shock > 0 ? 0.55 : 0.28);
  });

  renderer.render(scene, camera);

  // 2D Frosted-Glass Studio Typography & Telemetry Overlay
  hctx.clearRect(0, 0, W, H);
  hctx.save();
  // Subtle top technical hairline
  hctx.strokeStyle = 'rgba(148,163,184,0.22)';
  hctx.lineWidth = 1;
  hctx.beginPath(); hctx.moveTo(56, 46); hctx.lineTo(W - 56, 46); hctx.stroke();
  hctx.fillStyle = 'rgba(148,163,184,0.75)';
  hctx.font = '600 13px "Courier New", monospace';
  hctx.fillText('KASHTRIX OPTICAL ENGINE · REALTIME 3D PBR', 56, 36);
  hctx.textAlign = 'right';
  hctx.fillText('FR ' + String(Math.round(t * 30)).padStart(3, '0') + ' · 10-BIT HDR', W - 56, 36);
  hctx.textAlign = 'left';

  if (MODE === 'sweep') {
    // Ultra-thin wide-tracked upper-third title with diagonal glint sweep
    const tp = easeOutCubic(prog(t, 0.35, 1.1));
    hctx.save();
    hctx.globalAlpha = tp;
    hctx.textAlign = 'center';
    hctx.font = '300 58px Arial, sans-serif';
    hctx.fillStyle = '#e2e8f0';
    hctx.fillText('P R E C I S I O N   O P T I C S', W / 2, 134 + (1 - tp) * 18);
    // Synchronized glint highlight bar across text
    const gx = W * 0.2 + n * W * 0.65;
    const grad = hctx.createLinearGradient(gx - 90, 0, gx + 90, 0);
    grad.addColorStop(0, 'rgba(56,189,248,0)');
    grad.addColorStop(0.5, 'rgba(255,255,255,0.95)');
    grad.addColorStop(1, 'rgba(56,189,248,0)');
    hctx.fillStyle = grad;
    hctx.fillText('P R E C I S I O N   O P T I C S', W / 2, 134 + (1 - tp) * 18);
    hctx.font = '600 13px "Courier New", monospace';
    hctx.fillStyle = '#38bdf8';
    hctx.fillText('DARK-FIELD DISPERSION  ·  MACHINED TITANIUM', W / 2, 166);
    hctx.restore();
  } else if (MODE === 'explode') {
    drawGlassHudCard(56, H - 144, 280, 92, '01 / ARCHITECTURE', explode > 0.15 ? '7 LAYERS' : 'LOCKED', '#38bdf8', prog(t, 0.3, 0.7));
    drawGlassHudCard(W - 336, H - 144, 280, 92, '02 / AXIS OFFSET', (explode * 40).toFixed(1) + '°', '#818cf8', prog(t, 0.6, 0.7));
  } else if (MODE === 'macro') {
    drawGlassHudCard(W - 340, 118, 284, 88, 'FRAME PIPELINE', '4K · 60FPS', '#38bdf8', prog(t, 0.25, 0.6));
    drawGlassHudCard(W - 340, 224, 284, 88, 'COLOR GAMUT', '10-BIT HDR', '#818cf8', prog(t, 0.65, 0.6));
    drawGlassHudCard(W - 340, 330, 284, 88, 'OPTICAL LATENCY', '0.2 MS', '#10b981', prog(t, 1.05, 0.6));
    // Crisp 1px leader lines pointing toward core
    const lp = easeOutCubic(prog(t, 0.5, 0.8));
    hctx.strokeStyle = 'rgba(56,189,248,0.55)';
    hctx.lineWidth = 1.2;
    hctx.beginPath();
    hctx.moveTo(W - 340, 162);
    hctx.lineTo(W - 340 - 150 * lp, 162);
    hctx.lineTo(W - 340 - 210 * lp, 240);
    hctx.stroke();
  } else {
    // Finale frosted glass slab
    const fp = easeOutCubic(prog(t, 0.6, 0.9));
    hctx.save();
    hctx.globalAlpha = fp;
    const sw = 540, sh = 112, sx = (W - sw) / 2, sy = H - 168 + (1 - fp) * 24;
    drawRoundRect(hctx, sx, sy, sw, sh, 16);
    hctx.fillStyle = 'rgba(10, 15, 28, 0.74)';
    hctx.fill();
    hctx.strokeStyle = 'rgba(255,255,255,0.22)';
    hctx.lineWidth = 1.2;
    hctx.stroke();
    hctx.fillStyle = '#38bdf8';
    hctx.fillRect(sx + 24, sy, (sw - 48) * fp, 2.5);
    hctx.textAlign = 'center';
    hctx.fillStyle = '#f8fafc';
    hctx.font = '300 38px Arial, sans-serif';
    hctx.fillText('K A S H T R I X   P R O', W / 2, sy + 56);
    hctx.fillStyle = '#94a3b8';
    hctx.font = '600 13px "Courier New", monospace';
    hctx.fillText('ENGINEERED FOR STUDIO MOTION  ·  READY TO LAUNCH', W / 2, sy + 88);
    hctx.restore();
  }
  hctx.restore();
}

const state = { t: 0 };
const tl = gsap.timeline({ paused: true });
tl.to(state, { t: DUR, duration: DUR, ease: 'none', onUpdate: () => renderFrame(state.t) });
window.__timelines = { scene: tl };
renderFrame(0);
</script>
</body>
</html>`;
}

// ---------------------------------------------------------------------------
// 4 COMPLETE STUDIO-GRADE MOTION GRAPHICS PACKS (16 UNIQUE ANIMATED SCENES)
// ---------------------------------------------------------------------------
const PACKS = [
  // =========================================================================
  // PACK 1: AFTER EFFECTS KINETIC TYPOGRAPHY COMMERCIAL (16:9 · 1280×720)
  // =========================================================================
  {
    id: 'kinetic_typography_ae',
    width: 1280,
    height: 720,
    scenes: [
      {
        name: 'scene_01',
        duration: 4,
        type: 'canvas2d',
        renderBody: `
          // Architectural Paper + 12-Col Swiss Grid + Asymmetric Giant Numeral + Live Vermilion Overprint Clip-Path!
          ctx.fillStyle = '#F4F1EA';
          ctx.fillRect(0, 0, W, H);
          const camScale = 1 + easeOutCubic(t / DUR) * 0.045;
          ctx.translate(W/2, H/2); ctx.scale(camScale, camScale); ctx.translate(-W/2, -H/2);

          // 12-column grid lines drawing progressively
          ctx.strokeStyle = 'rgba(17,18,20,0.08)';
          ctx.lineWidth = 1;
          for (let i = 1; i < 12; i++) {
            const gx = (W / 12) * i;
            const gp = easeOutCubic(prog(t, i * 0.03, 0.5));
            ctx.beginPath(); ctx.moveTo(gx, 0); ctx.lineTo(gx, H * gp); ctx.stroke();
          }
          [110, 360, 610].forEach((gy, i) => {
            const gp = easeOutCubic(prog(t, 0.08 + i * 0.08, 0.55));
            ctx.beginPath(); ctx.moveTo(0, gy); ctx.lineTo(W * gp, gy); ctx.stroke();
          });

          // Giant bleeding numeral "01" flush-left
          const nP = easeOutCubic(prog(t, 0.0, 0.65));
          ctx.save();
          ctx.fillStyle = 'rgba(17,18,20,0.06)';
          ctx.font = '900 440px Impact, Arial Black, sans-serif';
          ctx.fillText('01', -24, 410 + (1 - nP) * 90);
          ctx.restore();

          // Left Asymmetric Kinetic Typography Stack (drawn twice: black base + white clipped inside sweeping red bar!)
          const drawStack = (inkColor) => {
            drawMaskedLine(ctx, 'MAKE', 88, 228, prog(t, 0.12, 0.45), '900 108px Arial Black, Impact, sans-serif', inkColor, 'left', 112);
            drawMaskedLine(ctx, 'EVERY', 88, 336, prog(t, 0.34, 0.45), '900 108px Arial Black, Impact, sans-serif', inkColor, 'left', 112);
            drawMaskedLine(ctx, 'FRAME', 88, 444, prog(t, 0.56, 0.45), '900 108px Arial Black, Impact, sans-serif', inkColor, 'left', 112);
            drawMaskedLine(ctx, 'MOVE.', 88, 552, prog(t, 0.78, 0.45), 'italic 700 108px Georgia, serif', inkColor === '#111214' ? '#E04F33' : '#FFFFFF', 'left', 112);
          };
          drawStack('#111214');

          // Sweeping Vermilion Signal Bar with LIVE Color-Inversion Overprint!
          const barP = easeInOutCubic(prog(t, 1.35, 1.15));
          if (barP > 0.005) {
            const bx = 64;
            const bw = 610 * barP;
            const by = 248 + Math.sin(t * 2.2) * 8;
            const bh = 112;
            ctx.save();
            ctx.fillStyle = '#E04F33';
            ctx.fillRect(bx, by, bw, bh);
            ctx.beginPath(); ctx.rect(bx, by, bw, bh); ctx.clip();
            drawStack('#F4F1EA');
            ctx.restore();
          }

          // Right Side: Live Animated Motion-Path Curve + Keyframe Diamonds + Velocity Handles
          const rx = 740, ry = 160, rw = 460, rh = 380;
          const boxP = easeOutCubic(prog(t, 0.4, 0.6));
          ctx.save();
          ctx.globalAlpha = boxP;
          drawRoundRect(ctx, rx, ry, rw, rh, 14);
          ctx.fillStyle = '#111214';
          ctx.fill();
          // Grid inside card
          ctx.strokeStyle = 'rgba(244,241,234,0.12)';
          ctx.lineWidth = 1;
          for (let i = 1; i < 6; i++) {
            ctx.beginPath(); ctx.moveTo(rx + (rw/6)*i, ry + 48); ctx.lineTo(rx + (rw/6)*i, ry + rh - 44); ctx.stroke();
          }
          ctx.fillStyle = '#E5A93B';
          ctx.font = '700 13px "Courier New", monospace';
          ctx.fillText('MOTION PATH · CUBIC-BEZIER(.7, 0, .2, 1)', rx + 22, ry + 32);

          // Animated SVG-like bezier path drawing progressively
          const cp = easeInOutCubic(prog(t, 0.65, 2.2));
          const p0 = { x: rx + 36, y: ry + rh - 76 };
          const c1 = { x: rx + 190, y: ry + rh - 76 };
          const c2 = { x: rx + 210, y: ry + 96 };
          const p1 = { x: rx + rw - 38, y: ry + 96 };
          ctx.strokeStyle = '#E04F33';
          ctx.lineWidth = 4;
          ctx.beginPath();
          const steps = 60;
          const maxS = Math.max(1, Math.floor(steps * cp));
          for (let s = 0; s <= maxS; s++) {
            const u = s / steps;
            const mu = 1 - u;
            const px = mu*mu*mu*p0.x + 3*mu*mu*u*c1.x + 3*mu*u*u*c2.x + u*u*u*p1.x;
            const py = mu*mu*mu*p0.y + 3*mu*mu*u*c1.y + 3*mu*u*u*c2.y + u*u*u*p1.y;
            if (s === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
          }
          ctx.stroke();

          // Tangent handle lines + golden circles
          ctx.strokeStyle = '#E5A93B';
          ctx.lineWidth = 1.5;
          ctx.beginPath(); ctx.moveTo(p0.x, p0.y); ctx.lineTo(c1.x, c1.y); ctx.stroke();
          ctx.beginPath(); ctx.moveTo(p1.x, p1.y); ctx.lineTo(c2.x, c2.y); ctx.stroke();
          [c1, c2].forEach(pt => {
            ctx.beginPath(); ctx.arc(pt.x, pt.y, 5, 0, Math.PI*2); ctx.fillStyle='#E5A93B'; ctx.fill();
          });
          // Moving playhead puck along curve
          const u = cp, mu = 1 - u;
          const hx = mu*mu*mu*p0.x + 3*mu*mu*u*c1.x + 3*mu*u*u*c2.x + u*u*u*p1.x;
          const hy = mu*mu*mu*p0.y + 3*mu*mu*u*c1.y + 3*mu*u*u*c2.y + u*u*u*p1.y;
          ctx.beginPath(); ctx.arc(hx, hy, 10, 0, Math.PI*2); ctx.fillStyle='#F4F1EA'; ctx.fill();
          ctx.beginPath(); ctx.arc(hx, hy, 5, 0, Math.PI*2); ctx.fillStyle='#E04F33'; ctx.fill();

          // Bottom telemetry footer inside card
          ctx.fillStyle = '#94a3b8';
          ctx.font = '600 13px "Courier New", monospace';
          ctx.fillText('VELOCITY: ' + Math.round(Math.sin(cp * Math.PI) * 1420 + 120) + ' PX/S', rx + 22, ry + rh - 18);
          ctx.textAlign = 'right';
          ctx.fillStyle = '#E5A93B';
          ctx.fillText('FR ' + String(Math.round(t * 30)).padStart(3, '0') + ' / 120', rx + rw - 22, ry + rh - 18);
          ctx.restore();

          // Top / Bottom Technical Stamps
          ctx.fillStyle = '#111214';
          ctx.font = '700 13px "Courier New", monospace';
          ctx.fillText('01 / AFTER EFFECTS KINETIC SYSTEM', 88, 72);
          ctx.fillStyle = '#52525B';
          ctx.fillText('X:' + String(Math.round(hx)).padStart(4,'0') + '  ·  Y:' + String(Math.round(hy)).padStart(4,'0') + '  ·  60FPS MASTER', 88, 660);
        `,
      },
      {
        name: 'scene_02',
        duration: 4,
        type: 'canvas2d',
        renderBody: `
          // Deep Botanical Pine + Oversized Diagonal Kinetic Marquee + 3-Card Animated Studio Bento Grid!
          ctx.fillStyle = '#0A231C';
          ctx.fillRect(0, 0, W, H);

          // Reverse-scrolling diagonal oversized kinetic wall behind cards
          ctx.save();
          ctx.translate(W/2, H/2);
          ctx.rotate(-0.11);
          ctx.font = '900 132px Impact, Arial Black, sans-serif';
          const band = 'KINETIC · PRECISION · MOTION · DESIGN · ';
          for (let r = -3; r <= 3; r++) {
            const dir = r % 2 === 0 ? -1 : 1;
            const shift = ((t * 140 * dir) % 720) - 720;
            ctx.fillStyle = r % 2 === 0 ? 'rgba(229,169,59,0.08)' : 'rgba(248,246,240,0.05)';
            ctx.fillText(band + band + band, shift - 400, r * 138);
          }
          ctx.restore();

          // Header row
          ctx.fillStyle = '#E5A93B';
          ctx.font = '700 14px "Courier New", monospace';
          ctx.fillText('02 / MODULAR BENTO MOTION CHOREOGRAPHY', 72, 68);
          ctx.strokeStyle = 'rgba(248,246,240,0.18)';
          ctx.beginPath(); ctx.moveTo(72, 84); ctx.lineTo(72 + (W - 144) * easeOutCubic(prog(t, 0, 0.5)), 84); ctx.stroke();

          // CARD A (Left): Animated Circular Progress Dial 0 -> 99.8%
          const pA = easeOutCubic(prog(t, 0.12, 0.65));
          ctx.save();
          ctx.globalAlpha = pA;
          ctx.translate(72, 118 + (1 - pA) * 56);
          drawRoundRect(ctx, 0, 0, 355, 520, 18);
          ctx.fillStyle = '#11332A';
          ctx.fill();
          ctx.strokeStyle = 'rgba(229,169,59,0.35)';
          ctx.lineWidth = 1.5;
          ctx.stroke();

          const cx = 177, cy = 228, rad = 112;
          ctx.beginPath(); ctx.arc(cx, cy, rad, 0, Math.PI*2);
          ctx.strokeStyle = 'rgba(248,246,240,0.12)'; ctx.lineWidth = 16; ctx.stroke();

          const gaugeP = easeOutCubic(prog(t, 0.35, 2.2));
          ctx.beginPath();
          ctx.arc(cx, cy, rad, -Math.PI/2, -Math.PI/2 + Math.PI * 2 * 0.94 * gaugeP);
          ctx.strokeStyle = '#E5A93B'; ctx.lineWidth = 16; ctx.lineCap = 'round'; ctx.stroke();

          ctx.fillStyle = '#F8F6F0';
          ctx.font = '900 58px Arial Black, sans-serif';
          ctx.textAlign = 'center';
          ctx.fillText((gaugeP * 99.8).toFixed(1) + '%', cx, cy + 20);
          ctx.fillStyle = '#E5A93B';
          ctx.font = '700 13px "Courier New", monospace';
          ctx.fillText('FRAME ACCURACY', cx, cy + 52);

          ctx.textAlign = 'left';
          ctx.fillStyle = '#F8F6F0';
          ctx.font = '700 22px Arial, sans-serif';
          ctx.fillText('Zero Dropped Frames', 28, 424);
          ctx.fillStyle = 'rgba(248,246,240,0.68)';
          ctx.font = '400 16px Arial, sans-serif';
          ctx.fillText('Deterministic vector clock locked', 28, 456);
          ctx.fillText('to 30 / 60fps studio timelines.', 28, 480);
          ctx.restore();

          // CARD B (Top-Right): High-Contrast Editorial Italic Pull-Quote + Outline->Solid Badge
          const pB = easeOutCubic(prog(t, 0.32, 0.65));
          ctx.save();
          ctx.globalAlpha = pB;
          ctx.translate(454, 118 + (1 - pB) * 56);
          drawRoundRect(ctx, 0, 0, 754, 246, 18);
          ctx.fillStyle = '#F8F6F0';
          ctx.fill();
          drawMaskedLine(ctx, 'Design that', 38, 108, prog(t, 0.5, 0.5), 'italic 700 66px Georgia, serif', '#0A231C', 'left', 74);
          drawMaskedLine(ctx, 'actually moves.', 38, 182, prog(t, 0.72, 0.5), '900 68px Arial Black, sans-serif', '#E04F33', 'left', 76);

          // Hollow outline -> solid fill snap pill at top right of card B
          const snapped = t > 1.55;
          const snapScale = snapped && t < 1.8 ? 1 + Math.sin((t - 1.55) / 0.25 * Math.PI) * 0.08 : 1;
          ctx.save();
          ctx.translate(612, 52);
          ctx.scale(snapScale, snapScale);
          drawRoundRect(ctx, -104, -22, 208, 44, 22);
          if (snapped) { ctx.fillStyle = '#0A231C'; ctx.fill(); }
          else { ctx.strokeStyle = '#0A231C'; ctx.lineWidth = 2; ctx.stroke(); }
          ctx.fillStyle = snapped ? '#E5A93B' : '#0A231C';
          ctx.font = '800 13px "Courier New", monospace';
          ctx.textAlign = 'center';
          ctx.fillText('OUTLINE → SOLID', 0, 5);
          ctx.restore();
          ctx.restore();

          // CARD C (Bottom-Right): Live 20-Bar Studio Audio/Motion Equalizer + Stat Counters
          const pC = easeOutCubic(prog(t, 0.52, 0.65));
          ctx.save();
          ctx.globalAlpha = pC;
          ctx.translate(454, 388 + (1 - pC) * 56);
          drawRoundRect(ctx, 0, 0, 754, 250, 18);
          ctx.fillStyle = '#111214';
          ctx.fill();
          ctx.strokeStyle = 'rgba(248,246,240,0.14)';
          ctx.lineWidth = 1.5;
          ctx.stroke();

          ctx.fillStyle = '#E5A93B';
          ctx.font = '700 13px "Courier New", monospace';
          ctx.fillText('REALTIME BEAT-LOCKED SPECTRUM', 30, 38);

          for (let b = 0; b < 22; b++) {
            const amp = 0.18 + 0.82 * Math.abs(Math.sin(t * 6.4 + b * 0.52) * Math.cos(t * 2.8 - b * 0.25));
            const bh = 18 + amp * 136 * easeOutCubic(prog(t, 0.6 + b * 0.02, 0.4));
            const bx = 30 + b * 31.5;
            ctx.fillStyle = b % 4 === 0 ? '#E04F33' : b % 2 === 0 ? '#E5A93B' : '#34D399';
            drawRoundRect(ctx, bx, 214 - bh, 20, bh, 4);
            ctx.fill();
          }
          ctx.restore();
        `,
      },
      {
        name: 'scene_03',
        duration: 4,
        type: 'canvas2d',
        renderBody: `
          // Carbon Black + Mechanical 3-Row Word-Slot Flip + Live After Effects Timeline & Speed Graph!
          ctx.fillStyle = '#0D0E12';
          ctx.fillRect(0, 0, W, H);

          // Subtle diagonal vermilion speed slash
          ctx.save();
          ctx.fillStyle = 'rgba(224,79,51,0.09)';
          ctx.beginPath();
          ctx.moveTo(W * 0.56, 0); ctx.lineTo(W * 0.68, 0); ctx.lineTo(W * 0.44, H); ctx.lineTo(W * 0.32, H);
          ctx.closePath(); ctx.fill();
          ctx.restore();

          // Left Column: 3-Row Mechanical Word-Slot Flip inside Masked 1px Apertures
          const slots = [
            { words: ['CONCEPT', 'DESIGN', 'CRAFT'], y: 150, accent: '#F8F6F0', delay: 0.1 },
            { words: ['KEYFRAME', 'ANIMATE', 'MORPH'], y: 315, accent: '#E5A93B', delay: 0.35 },
            { words: ['RENDER', 'EXPORT', 'LAUNCH'], y: 480, accent: '#E04F33', delay: 0.6 },
          ];
          slots.forEach((slot, si) => {
            const boxH = 124;
            const sx = 68, sw = 540;
            // Frame border
            ctx.strokeStyle = 'rgba(248,246,240,0.22)';
            ctx.lineWidth = 1.5;
            ctx.strokeRect(sx, slot.y, sw, boxH);
            // Active index pill
            ctx.fillStyle = slot.accent;
            ctx.fillRect(sx, slot.y, 10, boxH);

            // Calculate smooth stepped slot scroll (0 -> 1 -> 2)
            const localT = Math.max(0, t - slot.delay);
            const idxF = localT < 1.1 ? easeInOutCubic(localT / 0.85) : 1 + easeInOutCubic((localT - 1.35) / 0.85);

            ctx.save();
            ctx.beginPath(); ctx.rect(sx + 16, slot.y + 4, sw - 24, boxH - 8); ctx.clip();
            ctx.font = '900 74px Arial Black, Impact, sans-serif';
            ctx.textBaseline = 'middle';
            slot.words.forEach((w, wi) => {
              const wy = slot.y + boxH / 2 + (wi - idxF) * 124;
              ctx.fillStyle = wi === 2 ? slot.accent : '#F8F6F0';
              ctx.fillText(w, sx + 32, wy);
            });
            ctx.restore();
          });

          // Right Column: Live Multi-Track After Effects Keyframe Timeline + Scrubbing Playhead
          const tx = 656, ty = 112, tw = 560, th = 508;
          drawRoundRect(ctx, tx, ty, tw, th, 16);
          ctx.fillStyle = '#15171E';
          ctx.fill();
          ctx.strokeStyle = 'rgba(248,246,240,0.16)';
          ctx.lineWidth = 1.5;
          ctx.stroke();

          ctx.fillStyle = '#94A3B8';
          ctx.font = '700 13px "Courier New", monospace';
          ctx.fillText('AE GRAPH COMPOSITOR · LIVE KEYFRAMES', tx + 24, ty + 34);

          const trackRows = [
            { label: 'SCALE X/Y', color: '#E04F33', y: ty + 88, amp: 24, freq: 2.1 },
            { label: 'MASK PATH', color: '#E5A93B', y: ty + 184, amp: 28, freq: 1.6 },
            { label: 'TRACKING', color: '#38BDF8', y: ty + 280, amp: 22, freq: 2.8 },
            { label: 'COLOR LUT', color: '#34D399', y: ty + 376, amp: 20, freq: 1.9 },
          ];
          const playP = clamp01(t / DUR);
          const headX = tx + 136 + playP * (tw - 166);

          trackRows.forEach((tr, idx) => {
            ctx.fillStyle = 'rgba(255,255,255,0.04)';
            drawRoundRect(ctx, tx + 20, tr.y - 26, tw - 40, 74, 8);
            ctx.fill();
            ctx.fillStyle = '#E2E8F0';
            ctx.font = '700 12px "Courier New", monospace';
            ctx.fillText(tr.label, tx + 32, tr.y + 15);

            // Animated spline curve per track
            ctx.strokeStyle = tr.color;
            ctx.lineWidth = 3;
            ctx.beginPath();
            for (let x = 0; x <= tw - 166; x += 6) {
              const u = x / (tw - 166);
              const vy = tr.y + 10 + Math.sin(u * Math.PI * 2 * tr.freq + t * 1.4 + idx) * tr.amp;
              if (x === 0) ctx.moveTo(tx + 136 + x, vy); else ctx.lineTo(tx + 136 + x, vy);
            }
            ctx.stroke();

            // Keyframe diamonds
            [0.15, 0.48, 0.82].forEach((ku) => {
              const kx = tx + 136 + ku * (tw - 166);
              const ky = tr.y + 10 + Math.sin(ku * Math.PI * 2 * tr.freq + t * 1.4 + idx) * tr.amp;
              ctx.save();
              ctx.translate(kx, ky);
              ctx.rotate(Math.PI / 4);
              ctx.fillStyle = '#F8F6F0';
              ctx.fillRect(-5, -5, 10, 10);
              ctx.restore();
            });
          });

          // Live scrubbing red playhead line across all tracks
          ctx.strokeStyle = '#E04F33';
          ctx.lineWidth = 2.5;
          ctx.beginPath(); ctx.moveTo(headX, ty + 54); ctx.lineTo(headX, ty + th - 26); ctx.stroke();
          ctx.fillStyle = '#E04F33';
          ctx.beginPath(); ctx.moveTo(headX - 8, ty + 50); ctx.lineTo(headX + 8, ty + 50); ctx.lineTo(headX, ty + 62); ctx.closePath(); ctx.fill();

          ctx.fillStyle = '#F8F6F0';
          ctx.font = '700 14px "Courier New", monospace';
          ctx.fillText('TC  00:00:' + String(Math.floor(8 + t)).padStart(2,'0') + ':' + String(Math.floor((t%1)*30)).padStart(2,'0'), tx + 24, ty + th - 18);
        `,
      },
      {
        name: 'scene_04',
        duration: 4,
        type: 'canvas2d',
        renderBody: `
          // Morphing Ochre Pill Wipe -> Split Editorial Hero Lockup + Knife-Slice Reveal + Rotating Registration Seal!
          ctx.fillStyle = '#111214';
          ctx.fillRect(0, 0, W, H);

          // Expanding Ochre Gold morphing capsule expanding into left color-block column
          const morphP = easeInOutCubic(prog(t, 0.0, 0.95));
          const leftW = 90 + morphP * 440;
          ctx.fillStyle = '#E5A93B';
          drawRoundRect(ctx, 0, 0, leftW, H, (1 - morphP) * 180);
          ctx.fill();

          // Diagonal geometric speed bars inside Ochre panel
          ctx.save();
          ctx.beginPath(); ctx.rect(0, 0, leftW, H); ctx.clip();
          ctx.fillStyle = 'rgba(17,18,20,0.08)';
          for (let i = -2; i < 10; i++) {
            const x = i * 95 + ((t * 70) % 95);
            ctx.beginPath();
            ctx.moveTo(x, 0); ctx.lineTo(x + 36, 0); ctx.lineTo(x - 84, H); ctx.lineTo(x - 120, H);
            ctx.closePath(); ctx.fill();
          }
          // Vertical bold editorial text inside left panel
          ctx.save();
          ctx.translate(150, H - 80);
          ctx.rotate(-Math.PI / 2);
          ctx.fillStyle = '#111214';
          ctx.font = '900 72px Arial Black, sans-serif';
          ctx.fillText('STUDIO EDITION', 0, 0);
          ctx.restore();

          // Rotating geometric compass seal at top-left of Ochre panel
          ctx.save();
          ctx.translate(390, 146);
          ctx.rotate(t * 0.9);
          ctx.strokeStyle = '#111214';
          ctx.lineWidth = 2;
          ctx.beginPath(); ctx.arc(0, 0, 56, 0, Math.PI * 2); ctx.stroke();
          ctx.setLineDash([8, 8]);
          ctx.beginPath(); ctx.arc(0, 0, 42, 0, Math.PI * 2); ctx.stroke();
          ctx.setLineDash([]);
          for (let k = 0; k < 4; k++) {
            const a = (k * Math.PI) / 2;
            ctx.beginPath(); ctx.moveTo(Math.cos(a)*20, Math.sin(a)*20); ctx.lineTo(Math.cos(a)*68, Math.sin(a)*68); ctx.stroke();
          }
          ctx.restore();
          ctx.restore();

          // Right Hero Panel: Knife-Slice Split Reveal Typography + Animated Trim-Path Frame
          const rx = 590;
          const borderP = easeOutCubic(prog(t, 0.35, 1.1));
          ctx.strokeStyle = 'rgba(248,246,240,0.22)';
          ctx.lineWidth = 1.5;
          ctx.strokeRect(rx, 86, (W - rx - 66) * borderP, H - 172);

          // Top small stamp
          ctx.fillStyle = '#E04F33';
          ctx.font = '700 14px "Courier New", monospace';
          ctx.fillText('04 / READY FOR 4K PRODUCTION', rx + 36, 140);

          // Knife-slice offset reveal for "BUILT FOR" / "CREATORS"
          const s1 = easeOutBack(prog(t, 0.45, 0.65));
          const s2 = easeOutBack(prog(t, 0.72, 0.65));
          drawMaskedLine(ctx, 'BUILT FOR', rx + 36, 304, s1, '900 92px Arial Black, sans-serif', '#F8F6F0', 'left', 98);
          drawMaskedLine(ctx, 'CREATORS.', rx + 36, 408, s2, 'italic 700 94px Georgia, serif', '#E5A93B', 'left', 102);

          // Red signal knife-line sweeping cleanly between text and CTA
          const knP = easeSwiss(prog(t, 1.05, 0.65));
          ctx.fillStyle = '#E04F33';
          ctx.fillRect(rx + 36, 456, 510 * knP, 5);

          // Animated CTA button pill
          const ctaP = easeOutBack(prog(t, 1.35, 0.55));
          ctx.save();
          ctx.globalAlpha = clamp01(ctaP);
          ctx.translate(rx + 36, 502 + (1 - ctaP) * 28);
          drawRoundRect(ctx, 0, 0, 290, 58, 29);
          ctx.fillStyle = '#E04F33';
          ctx.fill();
          ctx.fillStyle = '#F8F6F0';
          ctx.font = '800 18px Arial, sans-serif';
          ctx.fillText('KASHTRIX STUDIO  →', 42, 35);
          ctx.restore();
        `,
      },
    ],
  },

  // =========================================================================
  // PACK 2: ZURICH SWISS INTERNATIONAL GRID MOTION (16:9 · 1280×720)
  // Follows lemo-opuscar/styles/swiss-motion/STYLE.md strictly!
  // =========================================================================
  {
    id: 'swiss_editorial_ae',
    width: 1280,
    height: 720,
    scenes: [
      {
        name: 'scene_01',
        duration: 4,
        type: 'canvas2d',
        renderBody: `
          // Swiss Modular Spread: #EAE9E5 page, #FFFFFF right artifact, #111111 ink, ONE signal red #E30613
          ctx.fillStyle = '#EAE9E5';
          ctx.fillRect(0, 0, W, H);

          // Right paper spread wipes in smoothly
          const spreadP = easeSwiss(prog(t, 0.0, 0.55));
          ctx.fillStyle = '#FFFFFF';
          ctx.fillRect(460, 48, 772 * spreadP, H - 96);

          // Fine 1px grey grid lines on artifact paper
          ctx.strokeStyle = '#E2E0DA';
          ctx.lineWidth = 1;
          for (let c = 0; c <= 8; c++) {
            const x = 496 + c * 88;
            ctx.beginPath(); ctx.moveTo(x, 84); ctx.lineTo(x, 84 + 552 * spreadP); ctx.stroke();
          }
          for (let r = 0; r <= 6; r++) {
            const y = 84 + r * 92;
            ctx.beginPath(); ctx.moveTo(496, y); ctx.lineTo(496 + 704 * spreadP, y); ctx.stroke();
          }

          // Left Program Rail: Giant optically flush-left numeral "01" + tiny Swiss notes
          drawMaskedLine(ctx, '01', 42, 232, prog(t, 0.1, 0.55), '900 220px Arial Black, sans-serif', '#111111', 'left', 230);
          ctx.fillStyle = '#111111';
          ctx.fillRect(54, 266, 340 * easeSwiss(prog(t, 0.25, 0.5)), 2);
          drawMaskedLine(ctx, 'system / grid', 54, 326, prog(t, 0.35, 0.45), '800 44px Arial, sans-serif', '#111111', 'left', 52);
          drawMaskedLine(ctx, '12 columns · 24px baseline', 54, 368, prog(t, 0.5, 0.45), '500 18px "Courier New", monospace', '#525252', 'left', 26);

          // Spec table bottom-left
          const notes = ['RULE 01 — SNAP TO BEAT', 'RULE 02 — ZERO BOUNCE', 'RULE 03 — ONE EXCEPTION'];
          notes.forEach((txt, i) => {
            const np = easeSwiss(prog(t, 0.75 + i * 0.25, 0.4));
            ctx.save(); ctx.globalAlpha = np;
            ctx.fillStyle = '#111111'; ctx.fillRect(54, 514 + i * 44, 340, 1);
            ctx.font = '600 14px "Courier New", monospace';
            ctx.fillText(txt, 54, 540 + i * 44);
            ctx.restore();
          });

          // Right Artifact: Modular black bars snapping on exact 120 BPM beats (every 0.5s)
          const bars = [
            { col: 0, row: 0, w: 5, beat: 0.5, light: false },
            { col: 2, row: 1, w: 6, beat: 1.0, light: false },
            { col: 0, row: 2, w: 4, beat: 1.5, light: true },
            { col: 3, row: 3, w: 5, beat: 2.0, light: false },
            { col: 1, row: 4, w: 6, beat: 2.5, light: false },
            { col: 0, row: 5, w: 3, beat: 3.0, light: true },
          ];
          bars.forEach((b) => {
            const bp = easeSwiss(prog(t, b.beat - 0.22, 0.24));
            if (bp <= 0) return;
            const bx = 496 + b.col * 88;
            const by = 84 + b.row * 92 + 12;
            ctx.fillStyle = b.light ? '#CFCBC2' : '#111111';
            ctx.fillRect(bx, by, b.w * 88 * bp, 68);
          });

          // THE EXCEPTION: One saturated Signal Red square gliding linearly OFF-GRID!
          const exP = prog(t, 1.1, 2.5);
          const exX = 496 + exP * 540;
          const exY = 236 + Math.sin(exP * Math.PI) * 140;
          ctx.fillStyle = '#E30613';
          ctx.fillRect(exX, exY, 88, 88);
          ctx.fillStyle = '#111111';
          ctx.font = '700 12px "Courier New", monospace';
          ctx.fillText('OFF-GRID · X:' + Math.round(exX) + ' Y:' + Math.round(exY), exX, exY - 8);
        `,
      },
      {
        name: 'scene_02',
        duration: 4,
        type: 'canvas2d',
        renderBody: `
          // 90° Matrix Camera Rotation: Horizontal Musical Score Transforms into Vertical Architectural Towers!
          ctx.fillStyle = '#EAE9E5';
          ctx.fillRect(0, 0, W, H);

          const rotP = easeSwiss(prog(t, 0.75, 1.15));
          const angle = -rotP * (Math.PI / 2);
          const scale = 1 - Math.sin(rotP * Math.PI) * 0.14;

          ctx.save();
          ctx.translate(450, H / 2);
          ctx.rotate(angle);
          ctx.scale(scale, scale);

          // Square Zurich Poster Canvas
          ctx.fillStyle = '#FFFFFF';
          ctx.fillRect(-276, -276, 552, 552);
          ctx.strokeStyle = '#DCD9D0'; ctx.lineWidth = 1;
          for (let i = -3; i <= 3; i++) {
            ctx.beginPath(); ctx.moveTo(i * 78, -276); ctx.lineTo(i * 78, 276); ctx.stroke();
            ctx.beginPath(); ctx.moveTo(-276, i * 78); ctx.lineTo(276, i * 78); ctx.stroke();
          }

          const scoreBars = [
            { y: -220, w: 420, x: -240, c: '#111111', d: 0.05 },
            { y: -135, w: 320, x: -160, c: '#111111', d: 0.15 },
            { y: -50,  w: 480, x: -240, c: '#E30613', d: 0.25 },
            { y: 35,   w: 280, x: -240, c: '#CFCBC2', d: 0.35 },
            { y: 120,  w: 390, x: -150, c: '#111111', d: 0.45 },
            { y: 205,  w: 210, x: -240, c: '#111111', d: 0.55 },
          ];
          scoreBars.forEach((b) => {
            const p = easeSwiss(prog(t, b.d, 0.45));
            ctx.fillStyle = b.c;
            ctx.fillRect(b.x, b.y - 26, b.w * p, 54);
          });
          ctx.restore();

          // After rotation settles, crisp Swiss editorial captions snap in on right column
          drawMaskedLine(ctx, '02', 810, 178, prog(t, 1.5, 0.45), '900 132px Arial Black, sans-serif', '#111111', 'left', 140);
          ctx.fillStyle = '#E30613';
          ctx.fillRect(816, 206, 390 * easeSwiss(prog(t, 1.75, 0.45)), 4);
          drawMaskedLine(ctx, 'rotate 90°', 816, 286, prog(t, 1.9, 0.45), '900 58px Arial Black, sans-serif', '#111111', 'left', 66);
          drawMaskedLine(ctx, 'same score, new structure.', 816, 342, prog(t, 2.15, 0.45), '500 22px Arial, sans-serif', '#525252', 'left', 32);

          ctx.fillStyle = '#111111';
          ctx.font = '700 13px "Courier New", monospace';
          ctx.fillText('ANGLE: ' + Math.round(rotP * 90) + '°  ·  LOCKED MATRIX', 816, 628);
        `,
      },
      {
        name: 'scene_03',
        duration: 4,
        type: 'canvas2d',
        renderBody: `
          // Knife-Cut Deletion & Dynamic Grid Re-Flow!
          ctx.fillStyle = '#EAE9E5';
          ctx.fillRect(0, 0, W, H);
          ctx.fillStyle = '#FFFFFF';
          ctx.fillRect(64, 52, W - 128, H - 104);

          const knifeP = easeSwiss(prog(t, 0.9, 0.45));
          const collapseP = easeSwiss(prog(t, 1.45, 0.55));
          const reflowP = easeSwiss(prog(t, 1.9, 0.6));

          const rows = [
            { label: '01  PRECISION', w: 820, cut: false },
            { label: '02  HIERARCHY', w: 940, cut: false },
            { label: '03  CLUTTER (DELETE)', w: 760, cut: true },
            { label: '04  CLARITY', w: 880, cut: false },
            { label: '05  RHYTHM', w: 690, cut: false },
          ];

          rows.forEach((row, i) => {
            const enter = easeSwiss(prog(t, i * 0.1, 0.45));
            let y = 112 + i * 108;
            if (i > 2) y -= 108 * reflowP;
            const h = row.cut ? 82 * (1 - collapseP) : 82;
            const cy = y + 41;
            if (h > 1) {
              ctx.save();
              ctx.fillStyle = row.cut ? '#27272A' : (i === 3 ? '#E30613' : '#111111');
              ctx.fillRect(112, cy - h / 2, row.w * enter, h);
              ctx.beginPath(); ctx.rect(112, cy - h / 2, row.w * enter, h); ctx.clip();
              ctx.fillStyle = '#FFFFFF';
              ctx.font = '900 38px Arial Black, sans-serif';
              ctx.textBaseline = 'middle';
              ctx.fillText(row.label, 142, cy + 2);
              ctx.restore();
            }
          });

          // Razor-thin Signal Red Knife-Cut Line slicing row 3
          if (knifeP > 0 && collapseP < 0.98) {
            ctx.fillStyle = '#E30613';
            ctx.fillRect(72, 112 + 2 * 108 + 39, (W - 144) * knifeP, 4);
          }

          ctx.fillStyle = '#525252';
          ctx.font = '700 13px "Courier New", monospace';
          ctx.fillText(reflowP > 0.5 ? 'RE-FLOW COMPLETE · 4 ACTIVE MODULES' : 'KNIFE CUT · REMOVING EXCESS', 112, H - 72);
        `,
      },
      {
        name: 'scene_04',
        duration: 4,
        type: 'canvas2d',
        renderBody: `
          // Camera Pull-Out from Single Swiss Poster into a 3x3 Wall of 9 Rhythmic Artifacts!
          ctx.fillStyle = '#EAE9E5';
          ctx.fillRect(0, 0, W, H);

          const pullP = easeInOutCubic(prog(t, 0.35, 1.8));
          const camScale = 2.6 - pullP * 1.68;

          ctx.save();
          ctx.translate(W / 2, H / 2);
          ctx.scale(camScale, camScale);

          const cw = 320, ch = 195, gap = 28;
          for (let r = 0; r < 3; r++) {
            for (let c = 0; c < 3; c++) {
              const idx = r * 3 + c;
              const x = (c - 1) * (cw + gap) - cw / 2;
              const y = (r - 1) * (ch + gap) - ch / 2;
              const isHero = r === 1 && c === 1;

              ctx.fillStyle = isHero ? '#111111' : '#FFFFFF';
              ctx.fillRect(x, y, cw, ch);
              ctx.strokeStyle = '#CFCBC2';
              ctx.lineWidth = 1.5;
              ctx.strokeRect(x, y, cw, ch);

              const beatWave = 0.5 + 0.5 * Math.sin(t * 4.2 + idx * 0.7);
              if (isHero) {
                ctx.fillStyle = '#E30613';
                ctx.fillRect(x + 22, y + 22, 108, 12);
                ctx.fillStyle = '#FFFFFF';
                ctx.font = '900 42px Arial Black, sans-serif';
                ctx.fillText('SYSTEM', x + 22, y + 98);
                ctx.fillText('IN MOTION', x + 22, y + 144);
                ctx.fillStyle = '#A3A3A3';
                ctx.font = '600 11px "Courier New", monospace';
                ctx.fillText('KASHTRIX SWISS EDITION · 2026', x + 22, y + 174);
              } else {
                // Distinct algorithmic Swiss poster layout per cell
                ctx.fillStyle = idx % 3 === 0 ? '#E30613' : '#111111';
                const bW = 80 + beatWave * 160;
                ctx.fillRect(x + 20, y + 22, bW, 28);
                ctx.fillStyle = '#111111';
                ctx.fillRect(x + 20, y + 66, cw - 40 - beatWave * 90, 18);
                ctx.fillStyle = '#D4D0C8';
                ctx.fillRect(x + 20, y + 98, 140 + (idx * 23) % 110, 22);
                ctx.fillStyle = '#111111';
                ctx.font = '900 34px Arial Black, sans-serif';
                ctx.fillText('0' + (idx + 1), x + cw - 68, y + ch - 22);
              }
            }
          }
          ctx.restore();
        `,
      },
    ],
  },

  // =========================================================================
  // PACK 3: REAL 3D PHYSICAL GLASS & TITANIUM LAUNCH (Three.js WebGL · 16:9)
  // Follows lemo-opuscar/styles/glass-product/STYLE.md strictly!
  // =========================================================================
  {
    id: 'tech_launch_ae',
    width: 1280,
    height: 720,
    scenes: [
      { name: 'scene_01', duration: 4, type: 'three', sceneMode: 'sweep' },
      { name: 'scene_02', duration: 4, type: 'three', sceneMode: 'explode' },
      { name: 'scene_03', duration: 4, type: 'three', sceneMode: 'macro' },
      { name: 'scene_04', duration: 4, type: 'three', sceneMode: 'finale' },
    ],
  },

  // =========================================================================
  // PACK 4: VIRAL 9:16 VERTICAL KINETIC TYPOGRAPHY REEL (720×1280 · 12s)
  // =========================================================================
  {
    id: 'viral_reel_typography',
    width: 720,
    height: 1280,
    scenes: [
      {
        name: 'scene_01',
        duration: 3,
        type: 'canvas2d',
        renderBody: `
          // High-Impact Vertical Hook: Crimson Protagonist Rail + Giant Bleeding Numeral + Kinetic Saw-Tooth Cards!
          ctx.fillStyle = '#0A0A0C';
          ctx.fillRect(0, 0, W, H);

          // Perspective architectural window grid background
          ctx.strokeStyle = 'rgba(242,239,232,0.08)';
          ctx.lineWidth = 1.5;
          for (let i = 0; i < 8; i++) {
            const p = ((t * 0.5 + i / 8) % 1);
            const s = 0.15 + p * 1.15;
            ctx.strokeRect(W/2 - (W*s)/2, H/2 - (H*s)/2, W*s, H*s);
          }

          // Crimson Left Protagonist Rail slamming in 3 frames!
          const railP = easeOutCubic(prog(t, 0, 0.14));
          ctx.fillStyle = '#D4162B';
          ctx.fillRect(0, 0, 108 * railP, H);
          ctx.save();
          ctx.translate(64, H - 80);
          ctx.rotate(-Math.PI / 2);
          ctx.fillStyle = '#0A0A0C';
          ctx.font = '900 32px Arial Black, sans-serif';
          ctx.fillText('01 // VIRAL KINETIC HOOK', 0, 0);
          ctx.restore();

          // Giant bleeding numeral "01"
          ctx.fillStyle = 'rgba(242,239,232,0.07)';
          ctx.font = '900 420px Impact, sans-serif';
          ctx.fillText('01', 110, 420);

          // 3-Stage Staggered Vertical Kinetic Hook Slam
          const lines = [
            { txt: 'STOP', y: 490, c: '#F2EFE8', s: 0.12 },
            { txt: 'SCROLLING.', y: 618, c: '#FACC15', s: 0.45 },
            { txt: 'WATCH THIS', y: 746, c: '#D4162B', s: 0.85 },
          ];
          lines.forEach((ln) => {
            const lp = prog(t, ln.s, 0.25);
            if (lp <= 0) return;
            const sc = lp < 0.5 ? 1.14 - lp * 0.28 : 1.0;
            const jit = lp < 0.35 ? Math.sin(t * 140) * 6 : 0;
            ctx.save();
            ctx.translate(148 + jit, ln.y);
            ctx.scale(sc, sc);
            ctx.fillStyle = ln.c;
            ctx.font = '900 92px Impact, Arial Black, sans-serif';
            ctx.fillText(ln.txt, 0, 0);
            ctx.restore();
          });

          // Bottom dynamic accent rule + timer
          ctx.fillStyle = '#D4162B';
          ctx.fillRect(148, 820, 490 * easeOutCubic(prog(t, 0.9, 0.6)), 6);
          ctx.fillStyle = '#94A3B8';
          ctx.font = '700 18px "Courier New", monospace';
          ctx.fillText('RETENTION ENGINE · 9:16 VERTICAL', 148, 868);
        `,
      },
      {
        name: 'scene_02',
        duration: 3,
        type: 'canvas2d',
        renderBody: `
          // Warm Cream Vertical Bento: Animated Floating Smartphone Mockup + Highlight Swipe + Radial Retention Gauge!
          ctx.fillStyle = '#F6F3EB';
          ctx.fillRect(0, 0, W, H);

          // Subtle cream dot matrix
          ctx.fillStyle = 'rgba(17,18,20,0.08)';
          for (let x = 40; x < W; x += 48) {
            for (let y = 40; y < H; y += 48) {
              ctx.fillRect(x, y, 2, 2);
            }
          }

          // Top Floating Smartphone Mockup with Live Animated Chart Inside
          const phP = easeOutBack(prog(t, 0.05, 0.65));
          ctx.save();
          ctx.translate(W / 2, 330 + (1 - phP) * 90);
          ctx.rotate(-0.04 + Math.sin(t * 2) * 0.015);
          drawRoundRect(ctx, -195, -245, 390, 490, 36);
          ctx.fillStyle = '#111214';
          ctx.fill();
          drawRoundRect(ctx, -180, -230, 360, 460, 26);
          ctx.fillStyle = '#18181B';
          ctx.fill();
          // Dynamic notch
          drawRoundRect(ctx, -46, -216, 92, 22, 11);
          ctx.fillStyle = '#09090B';
          ctx.fill();

          // Live upward retention curve inside phone screen
          ctx.fillStyle = '#E04F33';
          ctx.font = '700 15px "Courier New", monospace';
          ctx.fillText('LIVE RETENTION CURVE', -146, -152);
          ctx.strokeStyle = '#10B981';
          ctx.lineWidth = 5;
          ctx.beginPath();
          const cp = easeOutCubic(prog(t, 0.25, 1.5));
          for (let i = 0; i <= Math.floor(40 * cp); i++) {
            const u = i / 40;
            const px = -146 + u * 292;
            const py = 54 - Math.pow(u, 1.4) * 145 - Math.sin(u * 9 + t * 3) * 12;
            if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
          }
          ctx.stroke();
          // Bottom metric pills inside phone
          drawRoundRect(ctx, -146, 108, 136, 76, 12);
          ctx.fillStyle = '#27272A'; ctx.fill();
          ctx.fillStyle = '#10B981'; ctx.font = '900 32px Arial Black, sans-serif';
          ctx.fillText('+' + Math.round(cp * 312) + '%', -132, 156);
          drawRoundRect(ctx, 10, 108, 136, 76, 12);
          ctx.fillStyle = '#E04F33'; ctx.fill();
          ctx.fillStyle = '#FFFFFF'; ctx.font = '900 32px Arial Black, sans-serif';
          ctx.fillText('94%', 36, 156);
          ctx.restore();

          // Middle Coral Highlight-Swipe Kinetic Typography Bars
          const h1 = easeOutCubic(prog(t, 0.55, 0.45));
          const h2 = easeOutCubic(prog(t, 0.85, 0.45));
          ctx.fillStyle = '#E04F33';
          ctx.fillRect(62, 668, 596 * h1, 88);
          drawMaskedLine(ctx, '3X FASTER EDITS', 92, 732, h1, '900 54px Arial Black, sans-serif', '#FFFFFF', 'left', 70);
          ctx.fillStyle = '#111214';
          ctx.fillRect(62, 774, 540 * h2, 84);
          drawMaskedLine(ctx, 'ZERO SLIDE DECKS', 92, 834, h2, '900 48px Arial Black, sans-serif', '#FACC15', 'left', 66);

          // Bottom Radial APV Dial
          const gp = easeOutCubic(prog(t, 0.9, 1.4));
          const gx = 162, gy = 1040, gr = 82;
          ctx.beginPath(); ctx.arc(gx, gy, gr, 0, Math.PI*2);
          ctx.strokeStyle = 'rgba(17,18,20,0.12)'; ctx.lineWidth = 14; ctx.stroke();
          ctx.beginPath(); ctx.arc(gx, gy, gr, -Math.PI/2, -Math.PI/2 + Math.PI * 2 * 0.94 * gp);
          ctx.strokeStyle = '#E04F33'; ctx.lineWidth = 14; ctx.lineCap = 'round'; ctx.stroke();
          ctx.fillStyle = '#111214'; ctx.font = '900 38px Arial Black, sans-serif'; ctx.textAlign = 'center';
          ctx.fillText(Math.round(gp * 94) + '%', gx, gy + 14);
          ctx.textAlign = 'left';
          ctx.font = '800 32px Arial, sans-serif';
          ctx.fillText('AVG VIEW DURATION', 280, 1028);
          ctx.fillStyle = '#52525B'; ctx.font = '600 20px "Courier New", monospace';
          ctx.fillText('REAL MOTION · ZERO FLUFF', 280, 1068);
        `,
      },
      {
        name: 'scene_03',
        duration: 3,
        type: 'canvas2d',
        renderBody: `
          // One-Point Perspective Tunnel Rush + Bold Vertical Stacked Kinetic Wall + 18-Bar Equalizer!
          ctx.fillStyle = '#0A0A0C';
          ctx.fillRect(0, 0, W, H);

          // Accelerating one-point perspective geometric corridor
          const vx = W / 2, vy = H * 0.44;
          for (let i = 0; i < 14; i++) {
            const z = ((1 - ((t * 0.9 + i / 14) % 1)) * 10);
            const k = 1 / (z * 0.34 + 0.08);
            const rw = 160 * k, rh = 240 * k;
            ctx.strokeStyle = i % 3 === 0 ? 'rgba(212,22,43,0.65)' : 'rgba(242,239,232,0.22)';
            ctx.lineWidth = Math.max(1, k * 0.55);
            ctx.strokeRect(vx - rw / 2, vy - rh / 2, rw, rh);
          }
          // Perspective corner rails
          ctx.strokeStyle = 'rgba(212,22,43,0.5)'; ctx.lineWidth = 2;
          [[0,0],[W,0],[0,H],[W,H]].forEach(([cx,cy]) => {
            ctx.beginPath(); ctx.moveTo(vx, vy); ctx.lineTo(cx, cy); ctx.stroke();
          });

          // Stacked High-Contrast Kinetic Type with Chromatic Offset
          const stack = ['DESIGN', 'ANIMATE', 'DOMINATE'];
          stack.forEach((word, i) => {
            const wp = easeOutBack(prog(t, 0.1 + i * 0.25, 0.45));
            const wy = 400 + i * 140;
            ctx.save();
            ctx.globalAlpha = clamp01(wp);
            ctx.translate(W / 2, wy + (1 - wp) * 44);
            ctx.textAlign = 'center';
            ctx.font = '900 102px Impact, Arial Black, sans-serif';
            // Subtle chromatic offset
            ctx.fillStyle = 'rgba(56,189,248,0.55)'; ctx.fillText(word, -4, 0);
            ctx.fillStyle = 'rgba(212,22,43,0.65)'; ctx.fillText(word, 4, 0);
            ctx.fillStyle = i === 1 ? '#FACC15' : '#F2EFE8'; ctx.fillText(word, 0, 0);
            ctx.restore();
          });

          // Bottom 18-Bar Beat Equalizer
          for (let b = 0; b < 18; b++) {
            const amp = 0.2 + 0.8 * Math.abs(Math.sin(t * 9.5 + b * 0.55));
            const bh = 28 + amp * 190;
            ctx.fillStyle = b % 3 === 0 ? '#D4162B' : '#FACC15';
            drawRoundRect(ctx, 48 + b * 35, H - 90 - bh, 22, bh, 4);
            ctx.fill();
          }
        `,
      },
      {
        name: 'scene_04',
        duration: 3,
        type: 'canvas2d',
        renderBody: `
          // 3-Frame Red/Black Impact Accent -> Hollow Outline-to-Solid CTA Lockup!
          const invertFlash = t < 0.12;
          ctx.fillStyle = invertFlash ? '#D4162B' : '#0D0E12';
          ctx.fillRect(0, 0, W, H);

          // Pulsing geometric concentric rings
          for (let i = 0; i < 4; i++) {
            const ph = ((t * 0.65 + i * 0.25) % 1);
            ctx.beginPath();
            ctx.arc(W / 2, H * 0.46, 80 + ph * 420, 0, Math.PI * 2);
            ctx.strokeStyle = i % 2 === 0 ? 'rgba(250,204,21,' + ((1-ph)*0.35).toFixed(2) + ')' : 'rgba(212,22,43,' + ((1-ph)*0.35).toFixed(2) + ')';
            ctx.lineWidth = 3;
            ctx.stroke();
          }

          // Giant Outline -> Solid Fill Snap Typography
          const snapped = t >= 0.72;
          const punch = snapped && t < 0.98 ? 1 + Math.sin((t - 0.72)/0.26 * Math.PI) * 0.09 : 1;
          ctx.save();
          ctx.translate(W / 2, H * 0.44);
          ctx.scale(punch, punch);
          ctx.textAlign = 'center';
          ctx.font = '900 118px Impact, Arial Black, sans-serif';
          if (snapped) {
            ctx.fillStyle = '#F2EFE8';
            ctx.fillText('CREATE', 0, -24);
            ctx.fillStyle = '#FACC15';
            ctx.fillText('NOW.', 0, 96);
          } else {
            ctx.strokeStyle = '#F2EFE8'; ctx.lineWidth = 3.5;
            ctx.strokeText('CREATE', 0, -24);
            ctx.strokeStyle = '#FACC15';
            ctx.strokeText('NOW.', 0, 96);
          }
          ctx.restore();

          // Rounded Crimson CTA Pill popping in cleanly
          const ctaP = easeOutBack(prog(t, 0.95, 0.5));
          ctx.save();
          ctx.globalAlpha = clamp01(ctaP);
          ctx.translate(W / 2, H * 0.72 + (1 - ctaP) * 40);
          drawRoundRect(ctx, -220, -44, 440, 88, 44);
          ctx.fillStyle = '#D4162B';
          ctx.fill();
          ctx.fillStyle = '#FFFFFF';
          ctx.textAlign = 'center';
          ctx.font = '900 28px Arial Black, sans-serif';
          ctx.fillText('KASHTRIX STUDIO  →', 0, 10);
          ctx.restore();
        `,
      },
    ],
  },
];

async function renderScene(pack, scene) {
  const packOutDir = path.join(outRoot, pack.id);
  fs.mkdirSync(packOutDir, { recursive: true });
  const outMp4 = path.join(packOutDir, `${scene.name}.mp4`);
  const outThumb = path.join(packOutDir, `${scene.name}.jpg`);

  const workDir = path.join(tmpRoot, `${pack.id}_${scene.name}`);
  const assetsDir = path.join(workDir, 'assets');
  fs.mkdirSync(assetsDir, { recursive: true });

  fs.copyFileSync(gsapSrc, path.join(assetsDir, 'gsap.min.js'));
  if (scene.type === 'three') {
    fs.copyFileSync(threeModSrc, path.join(assetsDir, 'three.module.js'));
    fs.copyFileSync(threeCoreSrc, path.join(assetsDir, 'three.core.js'));
  }

  const html =
    scene.type === 'three'
      ? buildThreeGlassHtml({
          width: pack.width,
          height: pack.height,
          duration: scene.duration,
          sceneMode: scene.sceneMode,
        })
      : buildCanvas2dHtml({
          width: pack.width,
          height: pack.height,
          duration: scene.duration,
          renderBody: scene.renderBody,
        });

  fs.writeFileSync(path.join(workDir, 'index.html'), html, 'utf8');

  console.log(`Rendering ${pack.id}/${scene.name} (${pack.width}x${pack.height}, ${scene.duration}s)...`);
  await execFileAsync(
    process.execPath,
    [hyperframesBin, 'render', workDir, '--output', outMp4, '--fps', '30', '--quality', 'high'],
    { maxBuffer: 25 * 1024 * 1024 }
  );

  // Extract crisp mid-scene poster thumbnail
  await execFileAsync('ffmpeg', [
    '-y',
    '-ss',
    String((scene.duration * 0.55).toFixed(2)),
    '-i',
    outMp4,
    '-frames:v',
    '1',
    '-q:v',
    '3',
    outThumb,
  ]);
  console.log(`  OK -> ${path.relative(outRoot, outMp4)}`);
}

async function main() {
  const filterPack = process.argv[2] || '';
  for (const pack of PACKS) {
    if (filterPack && pack.id !== filterPack) continue;
    for (const scene of pack.scenes) {
      await renderScene(pack, scene);
    }
  }
  console.log('ALL_AE_PACKS_RENDERED_SUCCESS');
}

main().catch((err) => {
  console.error('RENDER_PACKS_FAILED:', err.stderr || err.message || err);
  process.exit(1);
});
