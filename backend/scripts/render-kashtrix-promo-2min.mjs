#!/usr/bin/env node
/**
 * Renders the complete 2-minute Kashtrix Flagship Promotional Commercial (8 Acts)
 * in After Effects Kinetic Typography + Animated Studio UI + Swiss Grid + Fast Montage style
 * via HyperFrames + GSAP 3.15 + HTML5 Canvas 2D, then stitches all 8 acts seamlessly
 * with master_audio.wav into uploads/shorts/kashtrix-omni-channel-promo-2min.mp4!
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
const workRoot = path.resolve(backendRoot, 'uploads/shorts/kashtrix-promo-2min');
const scenesOutDir = path.join(workRoot, 'scenes');
const tmpDir = path.join(workRoot, '_hf_tmp');
const finalMp4 = path.resolve(backendRoot, 'uploads/shorts/kashtrix-omni-channel-promo-2min.mp4');
const hyperframesBin = path.resolve(backendRoot, 'node_modules/hyperframes/bin/hyperframes.mjs');
const gsapSrc = path.resolve(backendRoot, 'node_modules/hyperframes/dist/vendor/npm/gsap@3.15.0/dist/gsap.min.js');

fs.mkdirSync(scenesOutDir, { recursive: true });
fs.mkdirSync(tmpDir, { recursive: true });

const W = 1280;
const H = 720;

const HELPERS = `
function clamp01(x){ return Math.max(0, Math.min(1, x)); }
function easeOutCubic(x){ x=clamp01(x); return 1 - Math.pow(1 - x, 3); }
function easeInOutCubic(x){ x=clamp01(x); return x<0.5 ? 4*x*x*x : 1 - Math.pow(-2*x+2,3)/2; }
function easeSwiss(x){ x=clamp01(x); return x<0.5 ? 0.5*Math.pow(2*x,3.2) : 1 - 0.5*Math.pow(2*(1-x),2.4); }
function easeOutBack(x){ x=clamp01(x); const c1=1.70158, c3=c1+1; return 1 + c3*Math.pow(x-1,3) + c1*Math.pow(x-1,2); }
function prog(t, start, dur){ return clamp01((t - start) / Math.max(0.001, dur)); }
function drawRoundRect(ctx, x, y, w, h, r){
  r = Math.min(r, Math.max(0, w/2), Math.max(0, h/2));
  ctx.beginPath();
  ctx.moveTo(x+r, y);
  ctx.arcTo(x+w, y, x+w, y+h, r);
  ctx.arcTo(x+w, y+h, x, y+h, r);
  ctx.arcTo(x, y+h, x, y, r);
  ctx.arcTo(x, y, x+w, y, r);
  ctx.closePath();
}
function drawMaskedLine(ctx, text, x, y, p, font, color, align='left', lineH=100){
  const e = easeOutCubic(p);
  if(e <= 0.001) return;
  ctx.save();
  ctx.font = font;
  ctx.textAlign = align;
  ctx.textBaseline = 'alphabetic';
  const m = ctx.measureText(text);
  const pad = 26;
  const rx = align === 'center' ? x - m.width/2 - pad : align === 'right' ? x - m.width - pad : x - pad;
  ctx.beginPath();
  ctx.rect(rx, y - lineH * 0.92, m.width + pad * 2, lineH * 1.16);
  ctx.clip();
  ctx.fillStyle = color;
  ctx.globalAlpha = clamp01(p * 3.5);
  ctx.fillText(text, x, y + (1 - e) * lineH * 0.92);
  ctx.restore();
}
function drawSubtitleBar(ctx, lines, t, dur, darkTheme=true){
  // Clean editorial kinetic lower-third caption strip synced inside each act
  const idx = Math.min(lines.length - 1, Math.floor((t / Math.max(0.1, dur)) * lines.length));
  const segDur = dur / lines.length;
  const localT = t - idx * segDur;
  const line = lines[idx];
  if (!line) return;
  const ep = easeOutCubic(prog(localT, 0.0, 0.28));
  ctx.save();
  ctx.font = '700 22px Arial, sans-serif';
  const tw = ctx.measureText(line).width;
  const pw = Math.min(W - 140, tw + 44);
  const px = (W - pw) / 2;
  const py = H - 56 + (1 - ep) * 14;
  ctx.globalAlpha = ep * 0.96;
  drawRoundRect(ctx, px, py, pw, 40, 20);
  ctx.fillStyle = darkTheme ? 'rgba(10,11,16,0.84)' : 'rgba(17,18,20,0.88)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.16)';
  ctx.lineWidth = 1;
  ctx.stroke();
  ctx.fillStyle = '#F8F6F0';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(line, W / 2, py + 21);
  ctx.restore();
}
`;

function getActRenderBody(actId) {
  switch (actId) {
    // =========================================================================
    // ACT 01 — THE FAST HOOK (Warm Chalk Cream + Vermilion Overprint Bar)
    // =========================================================================
    case 'act_01':
      return `
        ctx.fillStyle = '#F4F1EA';
        ctx.fillRect(0, 0, W, H);
        const beat = Math.sin(t * (128 / 60) * Math.PI);
        const camS = 1 + easeOutCubic(t / DUR) * 0.04;
        ctx.save();
        ctx.translate(W/2, H/2); ctx.scale(camS, camS); ctx.translate(-W/2, -H/2);

        // 12-Col Architectural Swiss Grid
        ctx.strokeStyle = 'rgba(17,18,20,0.08)'; ctx.lineWidth = 1;
        for (let i = 1; i < 12; i++) {
          const gx = (W / 12) * i;
          ctx.beginPath(); ctx.moveTo(gx, 0); ctx.lineTo(gx, H * easeOutCubic(prog(t, i * 0.04, 0.6))); ctx.stroke();
        }
        [92, 360, 628].forEach((gy, i) => {
          ctx.beginPath(); ctx.moveTo(0, gy); ctx.lineTo(W * easeOutCubic(prog(t, 0.1 + i * 0.1, 0.6)), gy); ctx.stroke();
        });

        // Giant bleeding 01
        ctx.fillStyle = 'rgba(17,18,20,0.055)';
        ctx.font = '900 460px Impact, Arial Black, sans-serif';
        ctx.fillText('01', -26, 430);

        // Left Kinetic Stack + Sweeping Vermilion Color-Inversion Overprint!
        const drawStack = (ink) => {
          drawMaskedLine(ctx, 'AUTOMATE.', 76, 218, prog(t, 0.35, 0.5), '900 94px Arial Black, sans-serif', ink, 'left', 102);
          drawMaskedLine(ctx, 'EDIT FAST.', 76, 322, prog(t, 1.35, 0.5), '900 94px Arial Black, sans-serif', ink, 'left', 102);
          drawMaskedLine(ctx, 'AUTO-POST.', 76, 426, prog(t, 2.35, 0.5), '900 94px Arial Black, sans-serif', ink, 'left', 102);
          drawMaskedLine(ctx, 'Grow smarter.', 76, 534, prog(t, 3.35, 0.55), 'italic 700 74px Georgia, serif', ink === '#111214' ? '#E04F33' : '#FFFFFF', 'left', 92);
        };
        drawStack('#111214');

        // Animated Vermilion Overprint Bar cycling across rows on the beat!
        const barPhase = prog(t, 4.1, 1.1);
        if (barPhase > 0.01) {
          const cycleRow = Math.floor(((t - 4.1) / 2.2) % 3);
          const rowY = [132, 236, 340][Math.max(0, cycleRow)];
          const bw = 620 * easeInOutCubic(barPhase);
          ctx.save();
          ctx.fillStyle = '#E04F33';
          ctx.fillRect(60, rowY, bw, 102);
          ctx.beginPath(); ctx.rect(60, rowY, bw, 102); ctx.clip();
          drawStack('#F4F1EA');
          ctx.restore();
        }

        // Right Interactive Omni-Channel Hook Card (Dark Slate)
        const cp = easeOutCubic(prog(t, 0.7, 0.7));
        ctx.save();
        ctx.globalAlpha = cp;
        const rx = 720, ry = 116, rw = 500, rh = 472;
        drawRoundRect(ctx, rx, ry + (1 - cp) * 32, rw, rh, 18);
        ctx.fillStyle = '#111214'; ctx.fill();
        ctx.strokeStyle = 'rgba(224,79,51,0.4)'; ctx.lineWidth = 1.5; ctx.stroke();

        ctx.fillStyle = '#E5A93B';
        ctx.font = '700 13px "Courier New", monospace';
        ctx.fillText('OMNI-CHANNEL AUTOMATION SUITE', rx + 26, ry + 40);

        const plats = [
          { name: 'YouTube Optimization & SEO', tag: 'LIVE', color: '#EF4444', y: ry + 78, d: 1.0 },
          { name: 'Instagram Reels Auto-Post', tag: 'SYNC', color: '#EC4899', y: ry + 150, d: 1.8 },
          { name: 'Facebook Pages & Video', tag: 'AUTO', color: '#3B82F6', y: ry + 222, d: 2.6 },
          { name: 'TikTok Viral Shorts Engine', tag: '24/7', color: '#14B8A6', y: ry + 294, d: 3.4 },
        ];
        plats.forEach((pl, i) => {
          const pp = easeOutBack(prog(t, pl.d, 0.45));
          ctx.save();
          ctx.globalAlpha = clamp01(pp);
          drawRoundRect(ctx, rx + 26, pl.y + (1 - pp) * 18, rw - 52, 56, 10);
          ctx.fillStyle = '#1B1D24'; ctx.fill();
          ctx.fillStyle = pl.color;
          ctx.fillRect(rx + 26, pl.y + (1 - pp) * 18 + 10, 5, 36);
          ctx.fillStyle = '#F8F6F0';
          ctx.font = '700 19px Arial, sans-serif';
          ctx.fillText(pl.name, rx + 48, pl.y + (1 - pp) * 18 + 35);
          drawRoundRect(ctx, rx + rw - 98, pl.y + (1 - pp) * 18 + 15, 58, 26, 13);
          ctx.fillStyle = pl.color; ctx.fill();
          ctx.fillStyle = '#FFFFFF'; ctx.font = '800 11px "Courier New", monospace'; ctx.textAlign = 'center';
          ctx.fillText(pl.tag, rx + rw - 69, pl.y + (1 - pp) * 18 + 32);
          ctx.textAlign = 'left';
          ctx.restore();
        });

        // Live animated waveform pulse at bottom of card
        for (let b = 0; b < 24; b++) {
          const bh = 8 + Math.abs(Math.sin(t * 7.5 + b * 0.55)) * 48;
          ctx.fillStyle = b % 3 === 0 ? '#E04F33' : '#E5A93B';
          drawRoundRect(ctx, rx + 26 + b * 18.8, ry + rh - 24 - bh, 11, bh, 3);
          ctx.fill();
        }
        ctx.restore();

        // Top stamp
        ctx.fillStyle = '#111214'; ctx.font = '700 13px "Courier New", monospace';
        ctx.fillText('01 / STOP JUGGLING 10 DISCONNECTED TOOLS', 76, 62);
        ctx.restore();

        drawSubtitleBar(ctx, [
          'Are you looking for complete social media automation?',
          'Omni-channel growth, pro video editing & YouTube SEO — in one studio.',
          'Stop juggling ten disconnected tools.'
        ], t, DUR, false);
      `;

    // =========================================================================
    // ACT 02 — OMNI-CHANNEL COMMAND CENTER (Deep Carbon + Indigo & Emerald)
    // =========================================================================
    case 'act_02':
      return `
        ctx.fillStyle = '#0B0D14';
        ctx.fillRect(0, 0, W, H);

        // Subtle animated radial energy ring behind dashboard
        for (let i = 0; i < 3; i++) {
          const ph = ((t * 0.35 + i * 0.33) % 1);
          ctx.beginPath(); ctx.arc(W * 0.65, H * 0.45, 90 + ph * 460, 0, Math.PI * 2);
          ctx.strokeStyle = 'rgba(99,102,241,' + ((1 - ph) * 0.2).toFixed(2) + ')';
          ctx.lineWidth = 2; ctx.stroke();
        }

        // Top Brand Reveal Header
        drawMaskedLine(ctx, 'MEET KASHTRIX', 64, 86, prog(t, 0.1, 0.55), '900 54px Arial Black, sans-serif', '#FFFFFF', 'left', 62);
        drawMaskedLine(ctx, 'OMNI-CHANNEL OPERATING SYSTEM', 524, 82, prog(t, 0.45, 0.5), '700 16px "Courier New", monospace', '#818CF8', 'left', 26);
        ctx.fillStyle = '#6366F1';
        ctx.fillRect(64, 102, (W - 128) * easeOutCubic(prog(t, 0.25, 0.65)), 2);

        // Animated Kashtrix Unified App Frame
        const fp = easeOutCubic(prog(t, 0.35, 0.7));
        ctx.save();
        ctx.globalAlpha = fp;
        const fx = 64, fy = 122, fw = W - 128, fh = 524;
        drawRoundRect(ctx, fx, fy + (1 - fp) * 28, fw, fh, 16);
        ctx.fillStyle = '#121520'; ctx.fill();
        ctx.strokeStyle = 'rgba(148,163,184,0.22)'; ctx.lineWidth = 1.5; ctx.stroke();

        // Sidebar inside Dashboard Mockup
        ctx.fillStyle = '#0F121B';
        drawRoundRect(ctx, fx + 2, fy + 2, 224, fh - 4, 14); ctx.fill();
        ctx.fillStyle = '#6366F1';
        drawRoundRect(ctx, fx + 22, fy + 22, 30, 30, 8); ctx.fill();
        ctx.fillStyle = '#FFFFFF'; ctx.font = '900 18px Arial, sans-serif';
        ctx.fillText('Kashtrix', fx + 62, fy + 44);

        const navItems = ['Overview', 'Reports & Forecast', 'Videos & Diagnostics', 'Video Editor Studio', 'AI Motion Studio', 'Script & Flow Lab', 'Smart Uploader', 'MCP & Workflows'];
        const activeNav = Math.floor((t * 1.1) % navItems.length);
        navItems.forEach((n, i) => {
          const ny = fy + 82 + i * 48;
          if (i === activeNav) {
            drawRoundRect(ctx, fx + 14, ny - 16, 196, 36, 8);
            ctx.fillStyle = '#4F46E5'; ctx.fill();
          }
          ctx.fillStyle = i === activeNav ? '#FFFFFF' : '#94A3B8';
          ctx.font = i === activeNav ? '700 14px Arial, sans-serif' : '500 14px Arial, sans-serif';
          ctx.fillText(n, fx + 30, ny + 7);
        });

        // 4 Live Rolling KPI Cards
        const kpis = [
          { lbl: 'ACTIVE LIVE VIEWS', val: Math.round(easeOutCubic(prog(t, 0.6, 2.5)) * 185291).toLocaleString(), delta: '+18.4%', c: '#10B981' },
          { lbl: 'CONNECTED ACCOUNTS', val: '12 LIVE', delta: '4 PLATFORMS', c: '#6366F1' },
          { lbl: 'AVG SEO HEALTH', val: Math.round(easeOutCubic(prog(t, 0.8, 2.2)) * 96) + '/100', delta: 'OPTIMIZED', c: '#F59E0B' },
          { lbl: 'AUTO-POST QUEUE', val: '24/7', delta: 'ZERO GAPS', c: '#EC4899' },
        ];
        kpis.forEach((k, i) => {
          const kx = fx + 248 + i * 222;
          const ky = fy + 22;
          const kp = easeOutBack(prog(t, 0.55 + i * 0.16, 0.45));
          ctx.save();
          ctx.globalAlpha = clamp01(kp);
          drawRoundRect(ctx, kx, ky + (1 - kp) * 18, 206, 108, 12);
          ctx.fillStyle = '#181C2A'; ctx.fill();
          ctx.fillStyle = k.c; ctx.fillRect(kx, ky + (1 - kp) * 18 + 14, 4, 80);
          ctx.fillStyle = '#94A3B8'; ctx.font = '700 11px "Courier New", monospace';
          ctx.fillText(k.lbl, kx + 16, ky + (1 - kp) * 18 + 30);
          ctx.fillStyle = '#FFFFFF'; ctx.font = '900 30px Arial Black, sans-serif';
          ctx.fillText(k.val, kx + 16, ky + (1 - kp) * 18 + 70);
          ctx.fillStyle = k.c; ctx.font = '700 12px "Courier New", monospace';
          ctx.fillText('▲ ' + k.delta, kx + 16, ky + (1 - kp) * 18 + 94);
          ctx.restore();
        });

        // Live Animated Multi-Platform Traction Area Chart
        const cx = fx + 248, cy = fy + 150, cw = 872, ch = 266;
        drawRoundRect(ctx, cx, cy, cw, ch, 12);
        ctx.fillStyle = '#181C2A'; ctx.fill();
        ctx.fillStyle = '#E2E8F0'; ctx.font = '700 15px Arial, sans-serif';
        ctx.fillText('Unified Multi-Platform Reach & Traction (Live Sync)', cx + 22, cy + 32);

        const chartP = easeOutCubic(prog(t, 1.0, 2.8));
        // Grid lines
        ctx.strokeStyle = 'rgba(148,163,184,0.12)';
        for (let g = 0; g < 4; g++) {
          ctx.beginPath(); ctx.moveTo(cx + 22, cy + 68 + g * 48); ctx.lineTo(cx + cw - 22, cy + 68 + g * 48); ctx.stroke();
        }
        // Area curve
        const pts = 40;
        const maxPt = Math.max(1, Math.floor(pts * chartP));
        ctx.beginPath();
        for (let i = 0; i <= maxPt; i++) {
          const u = i / pts;
          const px = cx + 22 + u * (cw - 44);
          const py = cy + ch - 28 - Math.pow(u, 1.25) * 155 - Math.sin(u * 10 + t * 2) * 14;
          if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
        }
        ctx.strokeStyle = '#6366F1'; ctx.lineWidth = 4; ctx.stroke();
        ctx.lineTo(cx + 22 + (maxPt / pts) * (cw - 44), cy + ch - 24);
        ctx.lineTo(cx + 22, cy + ch - 24);
        ctx.closePath();
        ctx.fillStyle = 'rgba(99,102,241,0.22)'; ctx.fill();

        // Bottom Connected Platform Pills
        const pBadges = [
          { n: 'YOUTUBE STUDIO', c: '#EF4444' },
          { n: 'INSTAGRAM REELS', c: '#EC4899' },
          { n: 'FACEBOOK PAGES', c: '#3B82F6' },
          { n: 'TIKTOK CREATOR', c: '#14B8A6' },
        ];
        pBadges.forEach((pb, i) => {
          const bx = fx + 248 + i * 222;
          const by = fy + 436;
          const bp = easeOutCubic(prog(t, 2.0 + i * 0.25, 0.45));
          ctx.save(); ctx.globalAlpha = bp;
          drawRoundRect(ctx, bx, by, 206, 54, 10);
          ctx.fillStyle = '#181C2A'; ctx.fill();
          ctx.strokeStyle = pb.c; ctx.lineWidth = 1.5; ctx.stroke();
          ctx.beginPath(); ctx.arc(bx + 22, by + 27, 6, 0, Math.PI * 2); ctx.fillStyle = '#10B981'; ctx.fill();
          ctx.fillStyle = '#FFFFFF'; ctx.font = '700 13px Arial, sans-serif';
          ctx.fillText(pb.n, bx + 38, by + 32);
          ctx.restore();
        });
        ctx.restore();

        drawSubtitleBar(ctx, [
          'Meet Kashtrix — your unified omni-channel operating system.',
          'Connect YouTube, Instagram, Facebook & TikTok in one workspace.',
          'Sync live views, audience growth & health in a single click.'
        ], t, DUR, true);
      `;

    // =========================================================================
    // ACT 03 — YOUTUBE SEO & DIAGNOSTICS (Botanical Pine + Ochre Gold Bento)
    // =========================================================================
    case 'act_03':
      return `
        ctx.fillStyle = '#0A231C';
        ctx.fillRect(0, 0, W, H);

        // Oversized diagonal reverse-scrolling kinetic wall
        ctx.save();
        ctx.translate(W/2, H/2); ctx.rotate(-0.1);
        ctx.font = '900 128px Impact, Arial Black, sans-serif';
        const band = 'CTR × APV · SEO HEALTH · HIDDEN GEMS · ';
        for (let r = -3; r <= 3; r++) {
          const dir = r % 2 === 0 ? -1 : 1;
          const sh = ((t * 120 * dir) % 720) - 720;
          ctx.fillStyle = r % 2 === 0 ? 'rgba(229,169,59,0.08)' : 'rgba(248,246,240,0.05)';
          ctx.fillText(band + band + band, sh - 400, r * 134);
        }
        ctx.restore();

        ctx.fillStyle = '#E5A93B'; ctx.font = '700 14px "Courier New", monospace';
        ctx.fillText('03 / YOUTUBE SEO OPTIMIZATION & CTR × APV DIAGNOSTIC MATRIX', 64, 58);
        ctx.strokeStyle = 'rgba(248,246,240,0.2)';
        ctx.beginPath(); ctx.moveTo(64, 72); ctx.lineTo(64 + (W - 128) * easeOutCubic(prog(t, 0, 0.5)), 72); ctx.stroke();

        // Card A (Left): Animated Kashtrix SEO Radial Gauge 0 -> 98/100
        const pA = easeOutCubic(prog(t, 0.15, 0.65));
        ctx.save(); ctx.globalAlpha = pA;
        ctx.translate(64, 96 + (1 - pA) * 42);
        drawRoundRect(ctx, 0, 0, 360, 540, 18);
        ctx.fillStyle = '#11332A'; ctx.fill();
        ctx.strokeStyle = 'rgba(229,169,59,0.4)'; ctx.lineWidth = 1.5; ctx.stroke();

        const cx = 180, cy = 210, rad = 114;
        ctx.beginPath(); ctx.arc(cx, cy, rad, 0, Math.PI * 2);
        ctx.strokeStyle = 'rgba(248,246,240,0.12)'; ctx.lineWidth = 18; ctx.stroke();
        const gP = easeOutCubic(prog(t, 0.4, 2.5));
        ctx.beginPath(); ctx.arc(cx, cy, rad, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * 0.96 * gP);
        ctx.strokeStyle = '#E5A93B'; ctx.lineWidth = 18; ctx.lineCap = 'round'; ctx.stroke();
        ctx.fillStyle = '#F8F6F0'; ctx.font = '900 64px Arial Black, sans-serif'; ctx.textAlign = 'center';
        ctx.fillText(Math.round(gP * 98) + '/100', cx, cy + 18);
        ctx.fillStyle = '#E5A93B'; ctx.font = '700 13px "Courier New", monospace';
        ctx.fillText('KASHTRIX SEO SCORE', cx, cy + 54);
        ctx.textAlign = 'left';

        const bullets = ['✓ High-CTR Title Angles (3×)', '✓ Keyword-First Descriptions', '✓ 20+ High-Volume Tags', '✓ 72h Over-Edit Guardrail'];
        bullets.forEach((b, i) => {
          const bp = easeOutCubic(prog(t, 1.2 + i * 0.45, 0.4));
          ctx.save(); ctx.globalAlpha = bp;
          ctx.fillStyle = '#F8F6F0'; ctx.font = '700 17px Arial, sans-serif';
          ctx.fillText(b, 28, 384 + i * 36);
          ctx.restore();
        });
        ctx.restore();

        // Card B (Top-Right): Live CTR × APV Quadrant Scatter Matrix + Hidden Gem Callout
        const pB = easeOutCubic(prog(t, 0.35, 0.65));
        ctx.save(); ctx.globalAlpha = pB;
        ctx.translate(450, 96 + (1 - pB) * 42);
        drawRoundRect(ctx, 0, 0, 766, 280, 18);
        ctx.fillStyle = '#F8F6F0'; ctx.fill();

        ctx.fillStyle = '#0A231C'; ctx.font = '900 28px Arial Black, sans-serif';
        ctx.fillText('CTR × APV DIAGNOSTIC MATRIX', 28, 46);
        // Quadrant grid
        ctx.strokeStyle = 'rgba(10,35,28,0.22)'; ctx.lineWidth = 1.5;
        ctx.beginPath(); ctx.moveTo(28, 165); ctx.lineTo(420, 165); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(224, 72); ctx.lineTo(224, 254); ctx.stroke();
        // Plot video dots
        const dots = [
          { x: 110, y: 215, c: '#94A3B8', r: 8 },
          { x: 155, y: 110, c: '#E04F33', r: 14, gem: true },
          { x: 320, y: 108, c: '#10B981', r: 12 },
          { x: 350, y: 210, c: '#F59E0B', r: 9 },
        ];
        dots.forEach((d, i) => {
          const dp = easeOutBack(prog(t, 0.9 + i * 0.25, 0.4));
          ctx.beginPath(); ctx.arc(d.x, d.y, d.r * dp, 0, Math.PI * 2);
          ctx.fillStyle = d.c; ctx.fill();
          if (d.gem) {
            const pulse = 1 + Math.sin(t * 6) * 0.25;
            ctx.beginPath(); ctx.arc(d.x, d.y, d.r * 1.8 * pulse, 0, Math.PI * 2);
            ctx.strokeStyle = '#E04F33'; ctx.lineWidth = 2; ctx.stroke();
          }
        });
        // Hidden Gem Alert Card on right half of Card B
        const snapped = t > 3.2;
        drawRoundRect(ctx, 448, 76, 290, 176, 12);
        ctx.fillStyle = snapped ? '#0A231C' : '#E7E5DF'; ctx.fill();
        ctx.fillStyle = snapped ? '#E5A93B' : '#0A231C';
        ctx.font = '800 13px "Courier New", monospace';
        ctx.fillText('● HIDDEN GEM DETECTED', 468, 108);
        ctx.fillStyle = snapped ? '#FFFFFF' : '#0A231C';
        ctx.font = '900 42px Arial Black, sans-serif';
        ctx.fillText('84.1% APV', 468, 162);
        ctx.fillStyle = snapped ? '#94A3B8' : '#52525B';
        ctx.font = '600 14px Arial, sans-serif';
        ctx.fillText('Upgrade title + thumb ONCE,', 468, 198);
        ctx.fillText('then hold 72h for breakout push.', 468, 220);
        ctx.restore();

        // Card C (Bottom-Right): Animated Before → After Live SEO Optimizer
        const pC = easeOutCubic(prog(t, 0.6, 0.65));
        ctx.save(); ctx.globalAlpha = pC;
        ctx.translate(450, 400 + (1 - pC) * 42);
        drawRoundRect(ctx, 0, 0, 766, 236, 18);
        ctx.fillStyle = '#111214'; ctx.fill();
        ctx.strokeStyle = 'rgba(248,246,240,0.16)'; ctx.lineWidth = 1.5; ctx.stroke();

        ctx.fillStyle = '#94A3B8'; ctx.font = '700 12px "Courier New", monospace';
        ctx.fillText('BEFORE (LOW IMPRESSIONS)', 28, 38);
        ctx.fillStyle = '#71717A'; ctx.font = '600 22px Arial, sans-serif';
        ctx.fillText('My New Video Upload #video', 28, 72);
        ctx.fillStyle = '#E04F33'; ctx.fillRect(28, 63, 300 * easeSwiss(prog(t, 4.2, 0.6)), 3);

        ctx.fillStyle = '#10B981'; ctx.font = '700 12px "Courier New", monospace';
        ctx.fillText('AFTER · 1-CLICK AI SEO UPGRADE', 28, 124);
        drawMaskedLine(ctx, 'Why Autonomous AI Agents Stopped Asking Permission', 28, 162, prog(t, 4.7, 0.65), '800 22px Arial, sans-serif', '#FFFFFF', 'left', 32);

        const tags = ['#AIAutomation', '#ViralShorts', '#YouTubeSEO', '#Kashtrix', '#2026Tech'];
        tags.forEach((tg, i) => {
          const tp = easeOutCubic(prog(t, 5.4 + i * 0.18, 0.35));
          ctx.save(); ctx.globalAlpha = tp;
          drawRoundRect(ctx, 28 + i * 142, 182, 132, 30, 15);
          ctx.fillStyle = '#1E293B'; ctx.fill();
          ctx.fillStyle = '#E5A93B'; ctx.font = '700 12px "Courier New", monospace'; ctx.textAlign = 'center';
          ctx.fillText(tg, 28 + i * 142 + 66, 201);
          ctx.restore();
        });
        ctx.restore();

        drawSubtitleBar(ctx, [
          'Never guess why a video stalls — run live CTR × APV diagnostics.',
          'Spot hidden gems & protect channels from over-editing penalties.',
          'Generate high-ranking SEO titles, descriptions & tags in one click.'
        ], t, DUR, true);
      `;

    // =========================================================================
    // ACT 04 — PRO VIDEO EDITOR STUDIO + SPEED CURVES + COLOR WHEELS
    // =========================================================================
    case 'act_04':
      return `
        ctx.fillStyle = '#090B12';
        ctx.fillRect(0, 0, W, H);

        ctx.fillStyle = '#818CF8'; ctx.font = '700 14px "Courier New", monospace';
        ctx.fillText('04 / PREMIERE-STYLE VIDEO EDITOR STUDIO · MULTI-TRACK · SPEED CURVES · COLOR WHEELS', 56, 46);
        ctx.fillStyle = '#4F46E5'; ctx.fillRect(56, 58, (W - 112) * easeOutCubic(prog(t, 0, 0.5)), 2);

        // TOP-LEFT: Program Monitor + Live Stereo VU Meter
        const pM = easeOutCubic(prog(t, 0.1, 0.55));
        ctx.save(); ctx.globalAlpha = pM;
        drawRoundRect(ctx, 56, 76, 580, 326, 14);
        ctx.fillStyle = '#121520'; ctx.fill();
        ctx.strokeStyle = 'rgba(129,140,248,0.35)'; ctx.lineWidth = 1.5; ctx.stroke();

        // Animated preview inside monitor
        drawRoundRect(ctx, 74, 96, 504, 286, 8);
        ctx.fillStyle = '#05070D'; ctx.fill();
        // Kinetic wave + glowing title inside monitor
        for (let i = 0; i < 3; i++) {
          const ph = ((t * 0.5 + i * 0.33) % 1);
          ctx.beginPath(); ctx.arc(326, 232, 30 + ph * 165, 0, Math.PI * 2);
          ctx.strokeStyle = i % 2 === 0 ? 'rgba(99,102,241,' + ((1-ph)*0.55).toFixed(2) + ')' : 'rgba(6,182,212,' + ((1-ph)*0.55).toFixed(2) + ')';
          ctx.lineWidth = 2.5; ctx.stroke();
        }
        ctx.fillStyle = '#FFFFFF'; ctx.font = '900 44px Arial Black, sans-serif'; ctx.textAlign = 'center';
        ctx.fillText('AI AUTO-EDIT', 326, 224);
        drawRoundRect(ctx, 196, 250, 260, 38, 8);
        ctx.fillStyle = '#4F46E5'; ctx.fill();
        ctx.fillStyle = '#FFFFFF'; ctx.font = '800 18px Arial, sans-serif';
        ctx.fillText('SYNCED WORD CAPTIONS', 326, 275);
        ctx.textAlign = 'left';

        // Stereo VU Meter bars
        for (let ch = 0; ch < 2; ch++) {
          const lvl = Math.round(8 + Math.abs(Math.sin(t * 14 + ch * 1.4)) * 9);
          for (let seg = 0; seg < 16; seg++) {
            ctx.fillStyle = seg < lvl ? (seg > 12 ? '#F43F5E' : seg > 9 ? '#FACC15' : '#10B981') : '#1E293B';
            ctx.fillRect(592 + ch * 14, 368 - seg * 16, 10, 12);
          }
        }
        ctx.restore();

        // TOP-RIGHT: Interactive Speed Ramp Curve Graph + 3 Rotating RGB Color Wheels!
        const pR = easeOutCubic(prog(t, 0.3, 0.55));
        ctx.save(); ctx.globalAlpha = pR;
        // Speed Curve Card
        drawRoundRect(ctx, 656, 76, 568, 166, 14);
        ctx.fillStyle = '#121520'; ctx.fill();
        ctx.strokeStyle = 'rgba(6,182,212,0.38)'; ctx.lineWidth = 1.5; ctx.stroke();
        ctx.fillStyle = '#38BDF8'; ctx.font = '700 12px "Courier New", monospace';
        ctx.fillText('SPEED RAMP CURVE · HERO SLO-MO (2.6× → 0.3× → 2.4×)', 676, 102);

        const curvePts = [
          { x: 676, y: 174 }, { x: 790, y: 118 }, { x: 930, y: 218 }, { x: 1080, y: 210 }, { x: 1200, y: 126 }
        ];
        ctx.strokeStyle = '#6366F1'; ctx.lineWidth = 4;
        ctx.beginPath();
        curvePts.forEach((pt, i) => { if (i === 0) ctx.moveTo(pt.x, pt.y); else ctx.lineTo(pt.x, pt.y); });
        ctx.stroke();
        curvePts.forEach((pt) => {
          ctx.beginPath(); ctx.arc(pt.x, pt.y, 7, 0, Math.PI * 2);
          ctx.fillStyle = '#FFFFFF'; ctx.fill();
          ctx.strokeStyle = '#4F46E5'; ctx.lineWidth = 3; ctx.stroke();
        });
        // Scrubbing red speed playhead
        const spX = 676 + ((t * 0.25) % 1) * 524;
        ctx.strokeStyle = '#F43F5E'; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.moveTo(spX, 110); ctx.lineTo(spX, 232); ctx.stroke();

        // 3 RGB Color Wheels Card
        drawRoundRect(ctx, 656, 256, 568, 146, 14);
        ctx.fillStyle = '#121520'; ctx.fill();
        ctx.strokeStyle = 'rgba(255,255,255,0.14)'; ctx.lineWidth = 1.5; ctx.stroke();
        ctx.fillStyle = '#E2E8F0'; ctx.font = '700 12px "Courier New", monospace';
        ctx.fillText('RGB COLOR WHEELS · ADJUSTMENT LAYER GRADE', 676, 282);

        ['SHADOWS', 'MIDTONES', 'HIGHLIGHTS'].forEach((lbl, i) => {
          const wx = 758 + i * 180, wy = 342, wr = 38;
          const colors = ['#EF4444', '#F59E0B', '#22C55E', '#06B6D4', '#3B82F6', '#A855F7'];
          colors.forEach((c, ci) => {
            const a0 = (ci / 6) * Math.PI * 2 + t * 0.4;
            const a1 = ((ci + 1) / 6) * Math.PI * 2 + t * 0.4;
            ctx.beginPath(); ctx.moveTo(wx, wy); ctx.arc(wx, wy, wr, a0, a1); ctx.closePath();
            ctx.fillStyle = c; ctx.fill();
          });
          ctx.beginPath(); ctx.arc(wx, wy, wr * 0.58, 0, Math.PI * 2);
          ctx.fillStyle = 'rgba(15,18,28,0.78)'; ctx.fill();
          // Moving color puck
          const px = wx + Math.cos(t * 2 + i * 2) * 14;
          const py = wy + Math.sin(t * 2 + i * 2) * 14;
          ctx.beginPath(); ctx.arc(px, py, 6, 0, Math.PI * 2);
          ctx.fillStyle = '#FFFFFF'; ctx.fill();
          ctx.fillStyle = '#94A3B8'; ctx.font = '700 10px "Courier New", monospace'; ctx.textAlign = 'center';
          ctx.fillText(lbl, wx, wy + 52);
          ctx.textAlign = 'left';
        });
        ctx.restore();

        // BOTTOM FULL-WIDTH: 5-Track Pro NLE Multi-Track Timeline with Cross-Dissolve Bridge & Playhead
        const tx = 56, ty = 420, tw = W - 112, th = 228;
        drawRoundRect(ctx, tx, ty, tw, th, 14);
        ctx.fillStyle = '#121520'; ctx.fill();
        ctx.strokeStyle = 'rgba(255,255,255,0.14)'; ctx.lineWidth = 1.5; ctx.stroke();

        const lanes = [
          { code: 'T1', label: 'Captions', color: '#D97706', clips: [{ x: 0.04, w: 0.28, n: 'KINETIC TITLE' }, { x: 0.36, w: 0.32, n: 'WORD CAPTIONS' }, { x: 0.72, w: 0.24, n: 'CTA LOWER 3RD' }] },
          { code: 'V2', label: 'Adj Layer', color: '#7C3AED', clips: [{ x: 0.22, w: 0.52, n: 'ADJUSTMENT LAYER · TEAL & ORANGE' }] },
          { code: 'V1', label: 'Video 1', color: '#2563EB', clips: [{ x: 0.0, w: 0.34, n: 'CLIP 01 · 0.5× SLO-MO' }, { x: 0.34, w: 0.34, n: 'CLIP 02 · ⚡ RAMP' }, { x: 0.68, w: 0.32, n: 'CLIP 03 · 2× FAST' }] },
          { code: 'A1', label: 'Audio 1', color: '#059669', clips: [{ x: 0.0, w: 0.98, n: 'STUDIO BEAT + AUTO-DUCKED SFX WAVEFORM' }] },
        ];
        lanes.forEach((ln, i) => {
          const ly = ty + 20 + i * 48;
          ctx.fillStyle = '#1E293B'; ctx.fillRect(tx + 12, ly, 108, 38);
          ctx.fillStyle = '#E2E8F0'; ctx.font = '700 12px "Courier New", monospace';
          ctx.fillText(ln.code + ' ' + ln.label, tx + 20, ly + 23);

          ln.clips.forEach((cl) => {
            const cx = tx + 132 + cl.x * (tw - 148);
            const cw = cl.w * (tw - 148) - 4;
            drawRoundRect(ctx, cx, ly + 2, cw, 34, 6);
            ctx.fillStyle = ln.color; ctx.fill();
            ctx.fillStyle = '#FFFFFF'; ctx.font = '700 11px Arial, sans-serif';
            ctx.fillText(cl.n, cx + 10, ly + 23);
          });
        });
        // Cross Dissolve bridge badges on V1
        [0.34, 0.68].forEach((pos) => {
          const bx = tx + 132 + pos * (tw - 148) - 36;
          drawRoundRect(ctx, bx, ty + 122, 72, 22, 4);
          ctx.fillStyle = '#09090B'; ctx.fill();
          ctx.strokeStyle = '#38BDF8'; ctx.lineWidth = 1.2; ctx.stroke();
          ctx.fillStyle = '#38BDF8'; ctx.font = '800 9px "Courier New", monospace'; ctx.textAlign = 'center';
          ctx.fillText('DISSOLVE', bx + 36, ty + 136);
          ctx.textAlign = 'left';
        });

        // Scrubbing red playhead
        const headX = tx + 132 + clamp01(t / DUR) * (tw - 148);
        ctx.strokeStyle = '#F43F5E'; ctx.lineWidth = 2.5;
        ctx.beginPath(); ctx.moveTo(headX, ty + 8); ctx.lineTo(headX, ty + th - 10); ctx.stroke();

        drawSubtitleBar(ctx, [
          'Built-in Premiere-style Video Editor Studio — unlimited tracks.',
          'Zero-gap cross dissolves, RGB color wheels & adjustment layers.',
          'Smooth optical slow-mo, speed ramp curves & AI auto-editing.'
        ], t, DUR, true);
      `;

    // =========================================================================
    // ACT 05 — AI MOTION STUDIO · 72 VISUAL SKILLS & VIRAL CLIPPER (Ochre + Carbon)
    // =========================================================================
    case 'act_05':
      return `
        ctx.fillStyle = '#111214';
        ctx.fillRect(0, 0, W, H);

        // Morphing Ochre Gold Left Color-Block Panel
        const mP = easeInOutCubic(prog(t, 0, 0.85));
        const leftW = 80 + mP * 380;
        ctx.fillStyle = '#E5A93B';
        drawRoundRect(ctx, 0, 0, leftW, H, (1 - mP) * 160); ctx.fill();

        ctx.save();
        ctx.beginPath(); ctx.rect(0, 0, leftW, H); ctx.clip();
        ctx.fillStyle = 'rgba(17,18,20,0.08)';
        for (let i = -2; i < 10; i++) {
          const x = i * 90 + ((t * 65) % 90);
          ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x + 32, 0); ctx.lineTo(x - 88, H); ctx.lineTo(x - 120, H); ctx.closePath(); ctx.fill();
        }
        drawMaskedLine(ctx, '72', 42, 236, prog(t, 0.25, 0.55), '900 200px Impact, Arial Black, sans-serif', '#111214', 'left', 210);
        drawMaskedLine(ctx, 'VISUAL', 48, 322, prog(t, 0.5, 0.5), '900 72px Arial Black, sans-serif', '#111214', 'left', 78);
        drawMaskedLine(ctx, 'SKILLS.', 48, 400, prog(t, 0.72, 0.5), 'italic 700 74px Georgia, serif', '#FFFFFF', 'left', 82);

        // Rotating studio registration seal
        ctx.save();
        ctx.translate(356, 540); ctx.rotate(t * 0.85);
        ctx.strokeStyle = '#111214'; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.arc(0, 0, 56, 0, Math.PI * 2); ctx.stroke();
        ctx.setLineDash([8, 8]); ctx.beginPath(); ctx.arc(0, 0, 40, 0, Math.PI * 2); ctx.stroke();
        ctx.setLineDash([]);
        ctx.restore();
        ctx.restore();

        // Right Side: Sliding 72-Skill Cards + Live Tilted 9:16 Viral Clipper Smartphone!
        ctx.fillStyle = '#E5A93B'; ctx.font = '700 14px "Courier New", monospace';
        ctx.fillText('05 / ONE PROMPT → FULL ANIMATED FILMS OR VIRAL 9:16 SHORTS', 506, 62);

        const skillCards = [
          { title: 'AE Kinetic Typography', tag: 'AFTER EFFECTS', c: '#E04F33' },
          { title: '3D Physical Glass WebGL', tag: 'THREE.JS PBR', c: '#38BDF8' },
          { title: 'Zurich Swiss Grid Motion', tag: 'SWISS 12-COL', c: '#E30613' },
          { title: 'Indian Shadow-Puppet Studio', tag: 'THOLU BOMMALATA', c: '#F59E0B' },
          { title: 'YouTube URL Multi-Clipper', tag: 'AUTO 9:16 SHORTS', c: '#10B981' },
        ];
        skillCards.forEach((sc, i) => {
          const sp = easeOutBack(prog(t, 0.45 + i * 0.35, 0.5));
          const sy = 104 + i * 102;
          ctx.save(); ctx.globalAlpha = clamp01(sp);
          drawRoundRect(ctx, 506 + (1 - sp) * 48, sy, 410, 84, 14);
          ctx.fillStyle = '#181A22'; ctx.fill();
          ctx.fillStyle = sc.c; ctx.fillRect(506 + (1 - sp) * 48, sy + 14, 6, 56);
          ctx.fillStyle = sc.c; ctx.font = '800 11px "Courier New", monospace';
          ctx.fillText(sc.tag, 530 + (1 - sp) * 48, sy + 30);
          ctx.fillStyle = '#F8F6F0'; ctx.font = '800 22px Arial, sans-serif';
          ctx.fillText(sc.title, 530 + (1 - sp) * 48, sy + 62);
          ctx.restore();
        });

        // Floating 9:16 Smartphone Mockup showing live Viral Clipper Output
        const phP = easeOutBack(prog(t, 1.2, 0.7));
        ctx.save();
        ctx.globalAlpha = clamp01(phP);
        ctx.translate(1082, 366 + (1 - phP) * 60);
        ctx.rotate(0.04 + Math.sin(t * 2) * 0.015);
        drawRoundRect(ctx, -126, -240, 252, 480, 32);
        ctx.fillStyle = '#27272A'; ctx.fill();
        drawRoundRect(ctx, -114, -228, 228, 456, 24);
        ctx.fillStyle = '#09090B'; ctx.fill();
        ctx.fillStyle = '#E04F33'; ctx.font = '800 12px "Courier New", monospace'; ctx.textAlign = 'center';
        ctx.fillText('9:16 AUTO VIRAL CLIP', 0, -172);
        ctx.fillStyle = '#FACC15'; ctx.font = '900 34px Impact, sans-serif';
        ctx.fillText('3X FASTER', 0, -96);
        ctx.fillStyle = '#FFFFFF'; ctx.fillText('GROWTH.', 0, -52);
        // Live sparkline inside phone
        ctx.strokeStyle = '#10B981'; ctx.lineWidth = 4;
        ctx.beginPath();
        for (let i = 0; i <= 28; i++) {
          const u = i / 28;
          const x = -88 + u * 176;
          const y = 84 - Math.pow(u, 1.3) * 95 - Math.sin(u * 8 + t * 4) * 8;
          if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
        }
        ctx.stroke();
        drawRoundRect(ctx, -84, 132, 168, 46, 23);
        ctx.fillStyle = '#E04F33'; ctx.fill();
        ctx.fillStyle = '#FFFFFF'; ctx.font = '800 14px Arial, sans-serif';
        ctx.fillText('EXPORT 60FPS ✓', 0, 160);
        ctx.restore();

        drawSubtitleBar(ctx, [
          'Generate animated motion films from one prompt with 72 skills.',
          'AE kinetic type, 3D WebGL glass, Swiss grid & puppet theatre.',
          'Or paste any YouTube URL to auto-clip viral 9:16 shorts.'
        ], t, DUR, true);
      `;

    // =========================================================================
    // ACT 06 — SCRIPT LAB & SMART AUTO-POSTER (Zurich Swiss Grid Spread)
    // =========================================================================
    case 'act_06':
      return `
        ctx.fillStyle = '#EAE9E5';
        ctx.fillRect(0, 0, W, H);

        // White right spread wiping in
        const sp = easeSwiss(prog(t, 0, 0.55));
        ctx.fillStyle = '#FFFFFF';
        ctx.fillRect(468, 44, 764 * sp, H - 114);

        // Left Program Rail: Giant flush-left 06 + AI Script & Viral Hook Card
        drawMaskedLine(ctx, '06', 44, 198, prog(t, 0.1, 0.5), '900 180px Arial Black, sans-serif', '#111111', 'left', 190);
        ctx.fillStyle = '#E30613'; ctx.fillRect(52, 220, 360 * easeSwiss(prog(t, 0.25, 0.5)), 4);
        drawMaskedLine(ctx, 'Script Lab', 52, 278, prog(t, 0.35, 0.45), '900 44px Arial Black, sans-serif', '#111111', 'left', 52);
        drawMaskedLine(ctx, '+ Auto-Poster', 52, 326, prog(t, 0.55, 0.45), 'italic 700 42px Georgia, serif', '#0052FF', 'left', 50);

        // Live Viral Hook Generator Box bottom-left
        drawRoundRect(ctx, 52, 364, 376, 260, 12);
        ctx.fillStyle = '#111111'; ctx.fill();
        ctx.fillStyle = '#E30613'; ctx.font = '800 12px "Courier New", monospace';
        ctx.fillText('● CHANNEL-TUNED VIRAL HOOK · 96/100', 74, 396);
        const hookLines = ['"What happens when AI agents', 'run your entire media studio', 'automatically 24/7?"'];
        const fullHook = hookLines.join(' ');
        const chars = Math.floor(easeOutCubic(prog(t, 1.0, 2.6)) * fullHook.length);
        ctx.fillStyle = '#FFFFFF'; ctx.font = '700 19px Arial, sans-serif';
        let rem = chars;
        hookLines.forEach((hl, hi) => {
          const take = Math.max(0, Math.min(hl.length, rem));
          if (take > 0) ctx.fillText(hl.slice(0, take), 74, 442 + hi * 30);
          rem -= hl.length + 1;
        });
        drawRoundRect(ctx, 74, 548, 332, 46, 8);
        ctx.fillStyle = '#0052FF'; ctx.fill();
        ctx.fillStyle = '#FFFFFF'; ctx.font = '800 14px Arial, sans-serif'; ctx.textAlign = 'center';
        ctx.fillText('AI AUTO-FILL METADATA & SCHEDULE →', 240, 576);
        ctx.textAlign = 'left';

        // Right Spread: 7-Day Multi-Platform Publishing Calendar Snapping on the Beat!
        ctx.fillStyle = '#111111'; ctx.font = '900 26px Arial Black, sans-serif';
        ctx.fillText('SMART OMNI-CHANNEL SCHEDULER', 506, 98);
        ctx.fillStyle = '#525252'; ctx.font = '600 13px "Courier New", monospace';
        ctx.fillText('AUTO-POSTING ACROSS YOUTUBE · INSTAGRAM · FACEBOOK · TIKTOK', 506, 124);

        const days = ['MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT', 'SUN'];
        const slots = [
          { day: 0, row: 0, plat: 'YT SHORT', c: '#E30613', d: 0.9 },
          { day: 1, row: 1, plat: 'IG REEL', c: '#EC4899', d: 1.4 },
          { day: 2, row: 0, plat: 'FB VIDEO', c: '#0052FF', d: 1.9 },
          { day: 3, row: 2, plat: 'TIKTOK', c: '#0D9488', d: 2.4 },
          { day: 4, row: 0, plat: 'YT 16:9', c: '#E30613', d: 2.9 },
          { day: 5, row: 1, plat: 'IG + FB', c: '#4F46E5', d: 3.4 },
          { day: 6, row: 2, plat: 'ALL 4 ✓', c: '#15803D', d: 3.9 },
        ];
        days.forEach((d, i) => {
          const dx = 506 + i * 98;
          ctx.fillStyle = '#111111'; ctx.font = '800 13px "Courier New", monospace';
          ctx.fillText(d, dx + 26, 168);
          ctx.strokeStyle = '#E2E0DA'; ctx.lineWidth = 1;
          ctx.strokeRect(dx, 180, 92, 340);
        });
        slots.forEach((sl) => {
          const p = easeSwiss(prog(t, sl.d, 0.4));
          if (p <= 0) return;
          const sx = 508 + sl.day * 98;
          const sy = 192 + sl.row * 108;
          drawRoundRect(ctx, sx, sy, 88 * p, 92, 8);
          ctx.fillStyle = sl.c; ctx.fill();
          if (p > 0.6) {
            ctx.fillStyle = '#FFFFFF'; ctx.font = '800 11px Arial, sans-serif';
            ctx.fillText(sl.plat, sx + 8, sy + 36);
            ctx.font = '600 10px "Courier New", monospace';
            ctx.fillText('18:00 ✓', sx + 8, sy + 64);
          }
        });

        // Bottom live status bar on right spread
        drawRoundRect(ctx, 506, 542, 686, 52, 10);
        ctx.fillStyle = '#F4F1EA'; ctx.fill();
        ctx.fillStyle = '#15803D'; ctx.font = '800 14px "Courier New", monospace';
        ctx.fillText('● LIVE SCHEDULER ACTIVE · ZERO MISSED UPLOADS · AI SEO LOCKED', 526, 573);

        drawSubtitleBar(ctx, [
          'Script & Flow Lab writes channel-tuned viral hooks & prompts.',
          'Smart Uploader auto-fills SEO titles, descriptions & viral tags.',
          'Auto-post across YouTube, Instagram, Facebook & TikTok on schedule.'
        ], t, DUR, false);
      `;

    // =========================================================================
    // ACT 07 — LIVE REPORTS, FORECASTS, AI COMMENTS & MCP WORKFLOWS
    // =========================================================================
    case 'act_07':
      return `
        ctx.fillStyle = '#0B1120';
        ctx.fillRect(0, 0, W, H);

        ctx.fillStyle = '#10B981'; ctx.font = '700 14px "Courier New", monospace';
        ctx.fillText('07 / LIVE ANALYTICS · 7-DAY FORECASTS · AI COMMENTS · MCP AUTOMATION', 56, 52);
        ctx.fillStyle = '#10B981'; ctx.fillRect(56, 66, (W - 112) * easeOutCubic(prog(t, 0, 0.5)), 2);

        // LEFT HALF: Live Channel Action Report + 7-Day Growth Forecast Bars
        drawRoundRect(ctx, 56, 88, 570, 550, 16);
        ctx.fillStyle = '#121B2F'; ctx.fill();
        ctx.strokeStyle = 'rgba(16,185,129,0.35)'; ctx.lineWidth = 1.5; ctx.stroke();

        ctx.fillStyle = '#FFFFFF'; ctx.font = '900 24px Arial Black, sans-serif';
        ctx.fillText('CHANNEL ACTION REPORT', 82, 130);

        const insights = [
          { title: 'DO MORE · PROVEN WINNERS', desc: 'Replicate 42.2% APV format for highest reach', c: '#10B981', d: 0.4 },
          { title: 'STOP DOING · OVER-EDIT GUARD', desc: 'Pause title edits 72h after push to preserve CTR', c: '#F43F5E', d: 1.0 },
          { title: '7-DAY VIEW FORECAST', desc: 'Projected ~191,318 views (+14.8% velocity)', c: '#38BDF8', d: 1.6 },
        ];
        insights.forEach((ins, i) => {
          const ip = easeOutCubic(prog(t, ins.d, 0.5));
          const iy = 152 + i * 86;
          ctx.save(); ctx.globalAlpha = ip;
          drawRoundRect(ctx, 82, iy + (1 - ip) * 18, 518, 72, 10);
          ctx.fillStyle = '#1B2742'; ctx.fill();
          ctx.fillStyle = ins.c; ctx.fillRect(82, iy + (1 - ip) * 18 + 10, 5, 52);
          ctx.fillStyle = ins.c; ctx.font = '800 12px "Courier New", monospace';
          ctx.fillText(ins.title, 102, iy + (1 - ip) * 18 + 28);
          ctx.fillStyle = '#E2E8F0'; ctx.font = '600 15px Arial, sans-serif';
          ctx.fillText(ins.desc, 102, iy + (1 - ip) * 18 + 54);
          ctx.restore();
        });

        // 7-Day Forecast Bar Chart rising smoothly
        const bars = [42, 58, 66, 82, 95, 118, 148];
        bars.forEach((bh, i) => {
          const bp = easeOutCubic(prog(t, 2.0 + i * 0.14, 0.55));
          const bx = 92 + i * 72;
          const curH = bh * bp;
          drawRoundRect(ctx, bx, 600 - curH, 48, curH, 6);
          ctx.fillStyle = i === 6 ? '#10B981' : '#3B82F6'; ctx.fill();
          ctx.fillStyle = '#94A3B8'; ctx.font = '700 11px "Courier New", monospace'; ctx.textAlign = 'center';
          ctx.fillText('D' + (i + 1), bx + 24, 622);
          ctx.textAlign = 'left';
        });

        // RIGHT TOP: AI Comment Triage & Smart Replies
        drawRoundRect(ctx, 648, 88, 576, 260, 16);
        ctx.fillStyle = '#121B2F'; ctx.fill();
        ctx.strokeStyle = 'rgba(139,92,246,0.35)'; ctx.lineWidth = 1.5; ctx.stroke();
        ctx.fillStyle = '#A78BFA'; ctx.font = '800 13px "Courier New", monospace';
        ctx.fillText('AI COMMENT TRIAGE · CREATOR VOICE', 674, 122);

        drawRoundRect(ctx, 674, 140, 524, 72, 10);
        ctx.fillStyle = '#1B2742'; ctx.fill();
        ctx.fillStyle = '#94A3B8'; ctx.font = '700 11px Arial, sans-serif';
        ctx.fillText('@viewer_tech · 2m ago', 692, 162);
        ctx.fillStyle = '#FFFFFF'; ctx.font = '600 16px Arial, sans-serif';
        ctx.fillText('"Which tool made those smooth kinetic transitions?"', 692, 192);

        const rp = easeOutBack(prog(t, 2.8, 0.55));
        ctx.save(); ctx.globalAlpha = clamp01(rp);
        drawRoundRect(ctx, 710, 228 + (1 - rp) * 18, 488, 92, 10);
        ctx.fillStyle = '#4F46E5'; ctx.fill();
        ctx.fillStyle = '#E0E7FF'; ctx.font = '800 11px "Courier New", monospace';
        ctx.fillText('✦ KASHTRIX AI REPLY · SENT IN 1 CLICK', 728, 252 + (1 - rp) * 18);
        ctx.fillStyle = '#FFFFFF'; ctx.font = '600 15px Arial, sans-serif';
        ctx.fillText('"All edited & animated inside Kashtrix Studio —', 728, 278 + (1 - rp) * 18);
        ctx.fillText('link pinned in the description!"', 728, 300 + (1 - rp) * 18);
        ctx.restore();

        // RIGHT BOTTOM: Live MCP Server & Automation Workflow Node Graph
        drawRoundRect(ctx, 648, 368, 576, 270, 16);
        ctx.fillStyle = '#121B2F'; ctx.fill();
        ctx.strokeStyle = 'rgba(56,189,248,0.35)'; ctx.lineWidth = 1.5; ctx.stroke();
        ctx.fillStyle = '#38BDF8'; ctx.font = '800 13px "Courier New", monospace';
        ctx.fillText('MCP SERVER & AUTONOMOUS WORKFLOWS', 674, 402);

        const nodes = [
          { x: 726, y: 500, lbl: 'SYNC DB', c: '#38BDF8' },
          { x: 866, y: 500, lbl: 'AI SEO', c: '#A78BFA' },
          { x: 1006, y: 500, lbl: 'RENDER', c: '#F59E0B' },
          { x: 1146, y: 500, lbl: 'PUBLISH', c: '#10B981' },
        ];
        // Animated connectors + traveling data packet pulse!
        ctx.strokeStyle = 'rgba(148,163,184,0.35)'; ctx.lineWidth = 3;
        ctx.beginPath(); ctx.moveTo(726, 500); ctx.lineTo(1146, 500); ctx.stroke();
        const pulseX = 726 + ((t * 0.45) % 1) * 420;
        ctx.beginPath(); ctx.arc(pulseX, 500, 9, 0, Math.PI * 2);
        ctx.fillStyle = '#10B981'; ctx.fill();

        nodes.forEach((nd) => {
          drawRoundRect(ctx, nd.x - 52, nd.y - 38, 104, 76, 12);
          ctx.fillStyle = '#1B2742'; ctx.fill();
          ctx.strokeStyle = nd.c; ctx.lineWidth = 2; ctx.stroke();
          ctx.fillStyle = '#FFFFFF'; ctx.font = '800 13px "Courier New", monospace'; ctx.textAlign = 'center';
          ctx.fillText(nd.lbl, nd.x, nd.y + 5);
          ctx.textAlign = 'left';
        });

        drawSubtitleBar(ctx, [
          'Live reconciliation, daily snapshot deltas & 7-day growth forecasts.',
          'AI Comment Triage keeps your audience engaged in your voice.',
          'Connect MCP workflows to run your entire media stack on autopilot.'
        ], t, DUR, true);
      `;

    // =========================================================================
    // ACT 08 — FAST MONTAGE FINALE & HERO CTA (Rapid Flash Cuts -> Iris Reveal)
    // =========================================================================
    case 'act_08':
    default:
      return `
        // Part 1 (0 - 3.3s): Ultra-Fast Beat-Synced 0.65s Flash Montage Recap!
        if (t < 3.35) {
          const words = [
            { w: 'AUTOMATE.', bg: '#0A0A0C', fg: '#F8F6F0', acc: '#E04F33' },
            { w: 'OPTIMIZE.', bg: '#E04F33', fg: '#0A0A0C', acc: '#F8F6F0' },
            { w: 'EDIT.', bg: '#0A231C', fg: '#E5A93B', acc: '#F8F6F0' },
            { w: 'PUBLISH.', bg: '#F4F1EA', fg: '#111214', acc: '#0052FF' },
            { w: 'SCALE.', bg: '#0A0A0C', fg: '#FACC15', acc: '#E04F33' },
          ];
          const idx = Math.min(4, Math.floor(t / 0.67));
          const lt = t - idx * 0.67;
          const item = words[idx];
          // 2-frame impact inversion flash on cut
          const inv = lt < 0.06;
          ctx.fillStyle = inv ? item.acc : item.bg;
          ctx.fillRect(0, 0, W, H);

          // Perspective speed tunnel lines
          ctx.strokeStyle = inv ? 'rgba(0,0,0,0.25)' : 'rgba(255,255,255,0.14)';
          ctx.lineWidth = 2;
          for (let i = 0; i < 6; i++) {
            const p = ((lt * 2.2 + i / 6) % 1);
            const s = 0.2 + p * 1.1;
            ctx.strokeRect(W/2 - (W*s)/2, H/2 - (H*s)/2, W*s, H*s);
          }

          const sc = lt < 0.15 ? 1.24 - (lt / 0.15) * 0.24 : 1.0;
          ctx.save();
          ctx.translate(W/2, H/2);
          ctx.scale(sc, sc);
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillStyle = inv ? '#FFFFFF' : item.fg;
          ctx.font = '900 156px Impact, Arial Black, sans-serif';
          ctx.fillText(item.w, 0, 0);
          ctx.restore();

          // Corner index tag
          ctx.fillStyle = item.acc; ctx.font = '800 16px "Courier New", monospace';
          ctx.fillText('0' + (idx + 1) + ' // KASHTRIX ENGINE', 64, 62);
        } else {
          // Part 2 (3.35s -> END): Heroic Geometric Iris Reveal -> KASHTRIX Brand Lockup & CTA!
          const ft = t - 3.35;
          ctx.fillStyle = '#0A0A0C';
          ctx.fillRect(0, 0, W, H);

          // Expanding glowing orbital & architectural rings
          for (let i = 0; i < 4; i++) {
            const ph = ((ft * 0.38 + i * 0.25) % 1);
            ctx.beginPath(); ctx.arc(W/2, H/2, 90 + ph * 560, 0, Math.PI * 2);
            ctx.strokeStyle = i % 2 === 0 ? 'rgba(224,79,51,' + ((1-ph)*0.32).toFixed(2) + ')' : 'rgba(229,169,59,' + ((1-ph)*0.26).toFixed(2) + ')';
            ctx.lineWidth = 2.5; ctx.stroke();
          }

          // Animated trim-path architectural outer frame
          const bP = easeOutCubic(prog(ft, 0.1, 0.9));
          ctx.strokeStyle = 'rgba(248,246,240,0.22)'; ctx.lineWidth = 1.5;
          ctx.strokeRect(64, 58, (W - 128) * bP, H - 116);

          // Hollow Outline -> Solid Fill Snap Brand Lockup "KASHTRIX"
          const snapped = ft >= 0.85;
          const punch = snapped && ft < 1.15 ? 1 + Math.sin((ft - 0.85)/0.3 * Math.PI) * 0.08 : 1;
          ctx.save();
          ctx.translate(W/2, 286);
          ctx.scale(punch, punch);
          ctx.textAlign = 'center';
          ctx.font = '900 144px Arial Black, Impact, sans-serif';
          if (snapped) {
            ctx.fillStyle = '#F8F6F0';
            ctx.fillText('KASHTRIX', 0, 0);
          } else {
            ctx.strokeStyle = '#E5A93B'; ctx.lineWidth = 3.5;
            ctx.strokeText('KASHTRIX', 0, 0);
          }
          ctx.restore();

          // Vermilion accent divider
          const lP = easeSwiss(prog(ft, 1.0, 0.6));
          ctx.fillStyle = '#E04F33';
          ctx.fillRect(W/2 - 280 * lP, 330, 560 * lP, 5);

          // Subtitle lockup
          drawMaskedLine(ctx, 'Omni-Channel Social Media & AI Video Studio', W/2, 396, prog(ft, 1.15, 0.6), 'italic 700 38px Georgia, serif', '#E5A93B', 'center', 48);

          // Platform Suite Strip
          const sp = easeOutCubic(prog(ft, 1.6, 0.6));
          ctx.save(); ctx.globalAlpha = sp; ctx.textAlign = 'center';
          ctx.fillStyle = '#94A3B8'; ctx.font = '700 15px "Courier New", monospace';
          ctx.fillText('YOUTUBE   ·   INSTAGRAM   ·   FACEBOOK   ·   TIKTOK   ·   72 AI SKILLS   ·   PRO EDITOR', W/2, 456);
          ctx.restore();

          // Pulsing Hero CTA Pill
          const ctaP = easeOutBack(prog(ft, 2.0, 0.6));
          const ctaPulse = 1 + Math.sin(ft * 4) * 0.02;
          ctx.save();
          ctx.globalAlpha = clamp01(ctaP);
          ctx.translate(W/2, 548 + (1 - ctaP) * 32);
          ctx.scale(ctaPulse, ctaPulse);
          drawRoundRect(ctx, -210, -34, 420, 68, 34);
          ctx.fillStyle = '#E04F33'; ctx.fill();
          ctx.fillStyle = '#FFFFFF'; ctx.textAlign = 'center'; ctx.font = '900 22px Arial Black, sans-serif';
          ctx.fillText('POWER YOUR STUDIO TODAY  →', 0, 8);
          ctx.restore();

          // Bottom equalizer bars
          for (let b = 0; b < 32; b++) {
            const bh = 6 + Math.abs(Math.sin(ft * 6 + b * 0.45)) * 28;
            ctx.fillStyle = b % 2 === 0 ? 'rgba(224,79,51,0.55)' : 'rgba(229,169,59,0.55)';
            ctx.fillRect(108 + b * 33.5, H - 74 - bh, 18, bh);
          }
        }
      `;
  }
}

function buildActHtml(act) {
  const dur = Number(act.sceneDuration || 14);
  const body = getActRenderBody(act.id);
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8" />
<style>
  html, body { margin:0; padding:0; width:${W}px; height:${H}px; overflow:hidden; background:#000; }
  #root { position:relative; width:${W}px; height:${H}px; overflow:hidden; }
  canvas { display:block; width:${W}px; height:${H}px; }
</style>
<script src="assets/gsap.min.js"></script>
</head>
<body>
<div id="root" data-composition-id="scene" data-start="0" data-duration="${dur}" data-width="${W}" data-height="${H}">
  <canvas id="c" width="${W}" height="${H}"></canvas>
</div>
<script>
${HELPERS}
const canvas = document.getElementById('c');
const ctx = canvas.getContext('2d');
const W = ${W}, H = ${H}, DUR = ${dur};

function renderFrame(t) {
  ctx.save();
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ${body}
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

async function renderOneAct(act) {
  const actWorkDir = path.join(tmpDir, act.id);
  const assetsDir = path.join(actWorkDir, 'assets');
  fs.mkdirSync(assetsDir, { recursive: true });
  fs.copyFileSync(gsapSrc, path.join(assetsDir, 'gsap.min.js'));
  fs.writeFileSync(path.join(actWorkDir, 'index.html'), buildActHtml(act), 'utf8');

  const outMp4 = path.join(scenesOutDir, `${act.id}.mp4`);
  console.log(`Rendering ${act.id} (${act.title}, ${act.sceneDuration}s)...`);
  await execFileAsync(
    process.execPath,
    [hyperframesBin, 'render', actWorkDir, '--output', outMp4, '--fps', '30', '--quality', 'high'],
    { maxBuffer: 25 * 1024 * 1024 }
  );
  console.log(`  DONE ${act.id}.mp4`);
  return outMp4;
}

async function stitchAll(timeline) {
  const acts = timeline.acts;
  const masterWav = path.join(workRoot, 'master_audio.wav');
  const inputs = [];
  const filters = [];
  const transitions = ['wipeleft', 'smoothleft', 'circleopen', 'wipeleft', 'smoothleft', 'fade', 'circleopen'];
  const trDur = 0.42;

  acts.forEach((act, i) => {
    const mp4 = path.join(scenesOutDir, `${act.id}.mp4`);
    inputs.push('-i', mp4);
    // Tail-pad every outgoing act by trDur so xfade blends cleanly right at exact act cut without shortening duration!
    const pad = i < acts.length - 1 ? `,tpad=stop_mode=clone:stop_duration=${trDur.toFixed(3)}` : '';
    filters.push(`[${i}:v]fps=30,setsar=1,format=yuv420p,settb=1/30${pad}[v${i}]`);
  });

  // Add master audio as last input
  const audioIdx = acts.length;
  inputs.push('-i', masterWav);

  let curLabel = '[v0]';
  let curDur = Number(acts[0].sceneDuration);
  for (let i = 1; i < acts.length; i++) {
    const tr = transitions[(i - 1) % transitions.length];
    const outLbl = i === acts.length - 1 ? '[vout]' : `[vx${i}]`;
    filters.push(`${curLabel}[v${i}]xfade=transition=${tr}:duration=${trDur.toFixed(3)}:offset=${curDur.toFixed(3)}${outLbl}`);
    curLabel = outLbl;
    curDur += Number(acts[i].sceneDuration);
  }

  console.log(`Stitching ${acts.length} acts + master_audio.wav -> ${finalMp4} (${timeline.totalDuration}s)...`);
  await execFileAsync(
    'ffmpeg',
    [
      '-y',
      ...inputs,
      '-filter_complex', filters.join(';'),
      '-map', '[vout]',
      '-map', `${audioIdx}:a`,
      '-t', String(timeline.totalDuration),
      '-c:v', 'libx264', '-preset', 'fast', '-crf', '19', '-pix_fmt', 'yuv420p', '-r', '30',
      '-af', 'loudnorm=I=-14:TP=-1.5:LRA=9',
      '-c:a', 'aac', '-b:a', '192k', '-ar', '44100',
      '-movflags', '+faststart',
      finalMp4,
    ],
    { maxBuffer: 25 * 1024 * 1024 }
  );

  // Extract hero poster thumbnail
  const thumbOut = path.resolve(backendRoot, 'uploads/shorts/kashtrix-omni-channel-promo-2min.jpg');
  await execFileAsync('ffmpeg', ['-y', '-ss', '4.5', '-i', finalMp4, '-frames:v', '1', '-q:v', '2', thumbOut]);
  console.log('KASHTRIX_2MIN_PROMO_SUCCESS ->', finalMp4);
}

async function main() {
  const tlPath = path.join(workRoot, 'timeline.json');
  const timeline = JSON.parse(fs.readFileSync(tlPath, 'utf8'));
  const mode = process.argv[2] || 'all';

  if (mode === 'batch1') {
    for (const act of timeline.acts.slice(0, 4)) await renderOneAct(act);
  } else if (mode === 'batch2') {
    for (const act of timeline.acts.slice(4, 8)) await renderOneAct(act);
  } else if (mode === 'fix3') {
    for (const id of ['act_01', 'act_03', 'act_06']) {
      const act = timeline.acts.find((a) => a.id === id);
      if (act) await renderOneAct(act);
    }
    await stitchAll(timeline);
  } else if (mode === 'stitch') {
    await stitchAll(timeline);
  } else {
    for (const act of timeline.acts) await renderOneAct(act);
    await stitchAll(timeline);
  }
}

main().catch((err) => {
  console.error('PROMO_RENDER_FAILED:', err.stderr || err.message || err);
  process.exit(1);
});
