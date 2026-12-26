#!/usr/bin/env node
/**
 * Generates crisp 1280x720 YouTube Thumbnail for Business Decode 5-Minute Documentary
 * Uses existing HyperFrames headless renderer (1 frame!) -> youtube-thumbnail-1280x720.jpg
 */
import fs from 'fs';
import path from 'path';
import { execFile } from 'child_process';
import { promisify } from 'util';
import { fileURLToPath } from 'url';

const execFileAsync = promisify(execFile);
const __dirname = path.dirname(fileURLToPath(import.meta.url));
const backendRoot = path.resolve(__dirname, '..');
const workRoot = path.resolve(backendRoot, 'uploads/shorts/business-decode-5min-mcd');
const thumbDir = path.join(workRoot, '_thumb_build');
const outMp4 = path.join(thumbDir, 't.mp4');
const outJpg = path.join(workRoot, 'youtube-thumbnail-1280x720.jpg');
const hyperframesBin = path.resolve(backendRoot, 'node_modules/hyperframes/bin/hyperframes.mjs');

fs.rmSync(thumbDir, { recursive: true, force: true });
fs.mkdirSync(thumbDir, { recursive: true });

const html = `<!DOCTYPE html>
<html><head><meta charset="UTF-8"/>
<style>
*{box-sizing:border-box;margin:0;padding:0;}
html,body,#root{width:1280px;height:720px;overflow:hidden;background:#0B1F3A;font-family:'Segoe UI',Arial,sans-serif;}
</style></head>
<body>
<div id="root" data-composition-id="thumb" data-start="0" data-duration="0.2" data-width="1280" data-height="720" data-no-timeline="true">
  <div style="position:absolute;inset:0;background:radial-gradient(circle at 76% 42%,rgba(245,183,59,0.28),transparent 46%),radial-gradient(circle at 18% 82%,rgba(20,184,166,0.22),transparent 42%),#0B1F3A;"></div>
  <div style="position:relative;z-index:10;height:100%;display:grid;grid-template-columns:1.05fr 0.95fr;align-items:center;padding:48px 56px;">
    <div style="display:flex;flex-direction:column;gap:18px;">
      <div style="display:inline-flex;align-self:flex-start;background:#14B8A6;color:#0B1F3A;font-weight:900;font-size:20px;padding:8px 20px;border-radius:6px;letter-spacing:0.1em;">BUSINESS DECODE</div>
      <div style="font-size:108px;font-weight:900;color:#FFFFFF;line-height:0.94;letter-spacing:-0.03em;">NOT<br/><span style="color:#F5B73B;">BURGERS.</span></div>
      <div style="display:inline-flex;align-self:flex-start;background:#F5B73B;color:#0B1F3A;font-size:38px;font-weight:900;padding:12px 28px;border-radius:10px;box-shadow:0 16px 36px rgba(0,0,0,0.4);">$10B+ IN RENT</div>
      <div style="font-size:24px;color:#CBD5E1;font-weight:600;">The Real Estate Empire Behind McDonald’s</div>
    </div>
    <svg viewBox="0 0 560 540" style="width:100%;height:540px;">
      <polygon points="280,260 530,375 280,490 30,375" fill="#14B8A6" stroke="#F5B73B" stroke-width="10"/>
      <polygon points="280,285 480,375 280,465 80,375" fill="#0D9488" opacity="0.65"/>
      <g transform="translate(280,350) scale(1.18)">
        <path d="M-58 -152 C-58 -238,-5 -238,0 -152 C5 -238,58 -238,58 -152" fill="none" stroke="#F5B73B" stroke-width="22" stroke-linecap="round"/>
        <rect x="-156" y="-128" width="312" height="128" rx="8" fill="#FFFFFF" stroke="#0B1F3A" stroke-width="6"/>
        <rect x="-172" y="-154" width="344" height="34" rx="6" fill="#C0392B" stroke="#0B1F3A" stroke-width="6"/>
        <rect x="-172" y="-134" width="344" height="9" fill="#F5B73B"/>
        <rect x="-126" y="-98" width="90" height="66" rx="4" fill="#FFE9A8" stroke="#0B1F3A" stroke-width="5"/>
        <rect x="36" y="-98" width="90" height="66" rx="4" fill="#FFE9A8" stroke="#0B1F3A" stroke-width="5"/>
        <rect x="-22" y="-84" width="44" height="84" rx="4" fill="#F5B73B" stroke="#0B1F3A" stroke-width="5"/>
      </g>
    </svg>
  </div>
</div>
</body></html>`;

fs.writeFileSync(path.join(thumbDir, 'index.html'), html, 'utf8');
await execFileAsync(process.execPath, [hyperframesBin, 'render', thumbDir, '--output', outMp4, '--fps', '10', '--quality', 'high', '--low-memory-mode']);
await execFileAsync('ffmpeg', ['-y', '-i', outMp4, '-frames:v', '1', '-q:v', '2', outJpg]);
console.log('THUMBNAIL_OK ->', outJpg);
