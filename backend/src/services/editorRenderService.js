import fs from 'fs';
import path from 'path';
import { spawn } from 'child_process';
import { prisma } from '../config/db.js';
import {
  EDITOR_EXPORT_DIR,
  EDITOR_THUMB_DIR,
  getFfmpegBin,
  generateThumbnail,
  ensureProceduralSfxFile,
} from './editorMediaService.js';
import { logger } from '../utils/logger.js';

const XFADE_MAP = {
  none: null,
  cross_dissolve: 'fade',
  dip_black: 'fadeblack',
  dip_white: 'fadewhite',
  slide: 'slideleft',
  slide_left: 'slideleft',
  slide_right: 'slideright',
  wipe: 'wipeleft',
  wipe_left: 'wipeleft',
  wipe_right: 'wiperight',
  zoom_blur: 'zoomin',
  whip_pan: 'smoothleft',
  glitch: 'pixelize',
  flash: 'fadewhite',
  circle_open: 'circleopen',
};

const LUT_PRESETS = {
  none: { brightness: 0, contrast: 0, saturation: 0, temperature: 0, tint: 0, vignette: 0 },
  cinematic: { brightness: -0.02, contrast: 0.14, saturation: 0.08, temperature: -0.04, tint: 0.02, vignette: 0.35 },
  teal_orange: { brightness: 0, contrast: 0.16, saturation: 0.18, temperature: 0.12, tint: -0.08, vignette: 0.3 },
  moody: { brightness: -0.06, contrast: 0.22, saturation: -0.18, temperature: -0.08, tint: 0.04, vignette: 0.5 },
  vibrant: { brightness: 0.03, contrast: 0.1, saturation: 0.32, temperature: 0.05, tint: 0, vignette: 0.12 },
  warm_film: { brightness: 0.02, contrast: 0.08, saturation: 0.05, temperature: 0.2, tint: 0.05, vignette: 0.28 },
  cool_tech: { brightness: 0, contrast: 0.12, saturation: 0.06, temperature: -0.22, tint: -0.04, vignette: 0.2 },
  bw_noir: { brightness: -0.02, contrast: 0.3, saturation: -1.0, temperature: 0, tint: 0, vignette: 0.48 },
};

function clamp(v, min, max) {
  return Math.max(min, Math.min(max, Number(v) || 0));
}

function buildAtempoChain(speed) {
  const parts = [];
  let rem = clamp(speed, 0.15, 8.0);
  while (rem > 2.0) {
    parts.push('atempo=2.0');
    rem /= 2.0;
  }
  while (rem < 0.5) {
    parts.push('atempo=0.5');
    rem /= 0.5;
  }
  if (Math.abs(rem - 1.0) > 0.01) {
    parts.push(`atempo=${rem.toFixed(4)}`);
  }
  return parts;
}

function evalSpeedCurveAt(points = [], pos = 0) {
  const pts = [...(points || [])].sort((a, b) => a.pos - b.pos);
  if (!pts.length) return 1;
  const p = clamp(pos, 0, 1);
  if (p <= pts[0].pos) return clamp(pts[0].speed, 0.15, 8.0);
  if (p >= pts[pts.length - 1].pos) return clamp(pts[pts.length - 1].speed, 0.15, 8.0);
  for (let i = 0; i < pts.length - 1; i++) {
    const a = pts[i];
    const b = pts[i + 1];
    if (p >= a.pos && p <= b.pos) {
      const t = (p - a.pos) / Math.max(0.0001, b.pos - a.pos);
      const st = (1 - Math.cos(t * Math.PI)) / 2;
      return clamp(a.speed + (b.speed - a.speed) * st, 0.15, 8.0);
    }
  }
  return 1;
}

function hexToAssColor(hex = '#FFFFFF', alpha01 = 1) {
  const clean = String(hex || '#FFFFFF').replace('#', '').trim();
  const full = clean.length === 3 ? clean.split('').map((c) => c + c).join('') : clean.padEnd(6, 'F').slice(0, 6);
  const r = full.slice(0, 2).toUpperCase();
  const g = full.slice(2, 4).toUpperCase();
  const b = full.slice(4, 6).toUpperCase();
  const aByte = Math.round((1 - clamp(alpha01, 0, 1)) * 255)
    .toString(16)
    .padStart(2, '0')
    .toUpperCase();
  return `&H${aByte}${b}${g}${r}`;
}

function formatAssTime(sec) {
  const s = Math.max(0, Number(sec) || 0);
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const r = s % 60;
  const whole = Math.floor(r);
  const cs = Math.min(99, Math.round((r - whole) * 100));
  return `${h}:${String(m).padStart(2, '0')}:${String(whole).padStart(2, '0')}.${String(cs).padStart(2, '0')}`;
}

function escapeAssText(text) {
  return String(text || '')
    .replace(/\\/g, '\\\\')
    .replace(/\{/g, '\\{')
    .replace(/\}/g, '\\}')
    .replace(/\r?\n/g, '\\N');
}

function buildAssSubtitlesFile(textClips, width, height, outPath) {
  if (!textClips.length) return null;

  const header = `[Script Info]
ScriptType: v4.00+
PlayResX: ${width}
PlayResY: ${height}
ScaledBorderAndShadow: yes

[V4+ Styles]
Format: Name, Fontname, Fontsize, PrimaryColour, SecondaryColour, OutlineColour, BackColour, Bold, Italic, Underline, StrikeOut, ScaleX, ScaleY, Spacing, Angle, BorderStyle, Outline, Shadow, Alignment, MarginL, MarginR, MarginV, Encoding
Style: Default,Arial,54,&H00FFFFFF,&H0000FFFF,&H00121212,&H90000000,-1,0,0,0,100,100,0,0,1,3,1,2,40,40,60,1
Style: Boxed,Arial,54,&H00FFFFFF,&H0000FFFF,&H00000000,&HB0121018,-1,0,0,0,100,100,0,0,3,12,0,2,40,40,60,1

[Events]
Format: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text
`;

  const lines = [header];
  for (const clip of textClips) {
    const startSec = Math.max(0, Number(clip.startSec) || 0);
    const dur = Math.max(0.15, Number(clip.durationSec) || 2);
    const endSec = startSec + dur;
    const style = clip.textStyle || {};
    const fontName = String(style.fontFamily || 'Arial').replace(/,/g, '');
    const fontSize = Math.round(clamp(style.fontSize || (height > width ? 58 : 52), 18, 160));
    const primary = hexToAssColor(style.color || '#FFFFFF', 1);
    const outline = hexToAssColor(style.strokeColor || '#09090B', 1);
    const bgAlpha = style.bgOpacity !== undefined ? Number(style.bgOpacity) : style.bgColor ? 0.78 : 0;
    const back = hexToAssColor(style.bgColor || '#141418', bgAlpha);
    const useBox = Boolean(style.bgColor && bgAlpha > 0.05);
    const px = Math.round((clamp(style.posX ?? 50, 5, 95) / 100) * width);
    const py = Math.round((clamp(style.posY ?? 82, 5, 95) / 100) * height);

    const anim = style.animation || 'pop';
    const italicTag = style.fontStyle === 'italic' ? '\\i1' : '';
    let animTags = `\\fn${fontName}\\fs${fontSize}${italicTag}\\1c${primary}\\3c${outline}\\4c${back}\\an5\\pos(${px},${py})`;
    if (anim === 'pop' || anim === 'elastic_bounce' || anim === 'word_slam' || anim === 'overshoot_stamp') {
      animTags += `\\fscx76\\fscy76\\t(0,150,\\fscx110\\fscy110)\\t(150,280,\\fscx100\\fscy100)`;
    } else if (anim === 'fade' || anim === 'blur_reveal') {
      animTags += `\\blur10\\t(0,260,\\blur0)\\fad(220,180)`;
    } else if (anim === 'slide_up' || anim === 'letter_wave' || anim === 'lower_third' || anim === 'char_popup') {
      animTags += `\\move(${px},${py + 46},${px},${py},0,240)\\fad(160,120)`;
    } else if (anim === 'mask_reveal' || anim === 'highlight_swipe') {
      animTags += `\\clip(0,${Math.max(0, py - fontSize)},0,${py + fontSize})\\t(0,320,\\clip(0,${Math.max(0, py - fontSize)},${width},${py + fontSize}))`;
    } else if (anim === 'split_curtain') {
      animTags += `\\clip(0,${py},${width},${py})\\t(0,300,\\clip(0,${Math.max(0, py - fontSize)},${width},${py + fontSize}))`;
    } else if (anim === 'outline_solid') {
      animTags += `\\1a&HFF&\\bord4\\t(0,340,\\1a&H00&\\bord2)`;
    } else if (anim === 'tracking_expand') {
      animTags += `\\fsp16\\t(0,340,\\fsp2)\\fad(160,120)`;
    } else if (anim === 'flip_3d' || anim === 'word_slot_flip') {
      animTags += `\\frx78\\t(0,280,\\frx0)\\fad(120,120)`;
    } else if (anim === 'glitch_split') {
      animTags += `\\fax0.35\\t(0,90,\\fax-0.25)\\t(90,180,\\fax0)\\fad(80,80)`;
    } else {
      animTags += `\\fad(100,100)`;
    }

    const txt = escapeAssText(clip.text || clip.name || '');
    if (!txt) continue;
    lines.push(
      `Dialogue: 0,${formatAssTime(startSec)},${formatAssTime(endSec)},${useBox ? 'Boxed' : 'Default'},,0,0,0,,{${animTags}}${txt}`
    );
  }

  fs.writeFileSync(outPath, lines.join('\n'), 'utf8');
  return outPath;
}

function buildClipColorFilters(filters = {}) {
  const f = filters || {};
  const lut = LUT_PRESETS[f.lut || 'none'] || LUT_PRESETS.none;
  const lutStrength = clamp(f.lutIntensity ?? 0.8, 0, 1);

  const brightness = clamp((Number(f.brightness || 0) / 100) * 0.5 + (Number(f.exposure || 0) / 100) * 0.35 + lut.brightness * lutStrength, -0.8, 0.8);
  const contrast = clamp(1 + (Number(f.contrast || 0) / 100) + lut.contrast * lutStrength, 0.2, 2.5);
  const saturation = clamp(1 + (Number(f.saturation || 0) / 100) + lut.saturation * lutStrength, 0, 3.0);
  const temperature = clamp((Number(f.temperature || 0) / 100) * 0.4 + lut.temperature * lutStrength, -0.6, 0.6);
  const tint = clamp((Number(f.tint || 0) / 100) * 0.35 + lut.tint * lutStrength, -0.5, 0.5);
  const highlights = clamp((Number(f.highlights || 0) / 100) * 0.25, -0.35, 0.35);
  const shadows = clamp((Number(f.shadows || 0) / 100) * 0.25, -0.35, 0.35);
  const sharpness = clamp(Number(f.sharpness || 0) / 100, 0, 1);
  const vignette = clamp((Number(f.vignette || 0) / 100) + lut.vignette * lutStrength, 0, 1);

  const chain = [];
  if (
    Math.abs(brightness) > 0.005 ||
    Math.abs(contrast - 1) > 0.01 ||
    Math.abs(saturation - 1) > 0.01
  ) {
    chain.push(`eq=brightness=${brightness.toFixed(3)}:contrast=${contrast.toFixed(3)}:saturation=${saturation.toFixed(3)}`);
  }

  const wheels = f.colorWheels || {};
  const wLift = wheels.lift || { r: 0, g: 0, b: 0 };
  const wGamma = wheels.gamma || { r: 0, g: 0, b: 0 };
  const wGain = wheels.gain || { r: 0, g: 0, b: 0 };
  const hasWheels =
    Math.abs(wLift.r || 0) + Math.abs(wLift.g || 0) + Math.abs(wLift.b || 0) +
    Math.abs(wGamma.r || 0) + Math.abs(wGamma.g || 0) + Math.abs(wGamma.b || 0) +
    Math.abs(wGain.r || 0) + Math.abs(wGain.g || 0) + Math.abs(wGain.b || 0) > 0.01;

  if (
    hasWheels ||
    Math.abs(temperature) > 0.01 ||
    Math.abs(tint) > 0.01 ||
    Math.abs(highlights) > 0.01 ||
    Math.abs(shadows) > 0.01
  ) {
    const rs = clamp(shadows + temperature * 0.3 + Number(wLift.r || 0) * 0.5, -0.75, 0.75);
    const gs = clamp(shadows + tint * 0.3 + Number(wLift.g || 0) * 0.5, -0.75, 0.75);
    const bs = clamp(shadows - temperature * 0.3 + Number(wLift.b || 0) * 0.5, -0.75, 0.75);
    const rm = clamp(temperature * 0.45 + Number(wGamma.r || 0) * 0.5, -0.75, 0.75);
    const gm = clamp(tint * 0.45 + Number(wGamma.g || 0) * 0.5, -0.75, 0.75);
    const bm = clamp(-temperature * 0.45 + Number(wGamma.b || 0) * 0.5, -0.75, 0.75);
    const rh = clamp(highlights + temperature * 0.25 + Number(wGain.r || 0) * 0.5, -0.75, 0.75);
    const gh = clamp(highlights + tint * 0.25 + Number(wGain.g || 0) * 0.5, -0.75, 0.75);
    const bh = clamp(highlights - temperature * 0.25 + Number(wGain.b || 0) * 0.5, -0.75, 0.75);
    chain.push(
      `colorbalance=rs=${rs.toFixed(3)}:gs=${gs.toFixed(3)}:bs=${bs.toFixed(3)}:rm=${rm.toFixed(3)}:gm=${gm.toFixed(3)}:bm=${bm.toFixed(3)}:rh=${rh.toFixed(3)}:gh=${gh.toFixed(3)}:bh=${bh.toFixed(3)}`
    );
  }

  if (sharpness > 0.05) {
    const amount = (sharpness * 1.6).toFixed(2);
    chain.push(`unsharp=5:5:${amount}:5:5:0.0`);
  }

  if (vignette > 0.05) {
    const angle = (0.3 + vignette * 0.75).toFixed(2);
    chain.push(`vignette=angle=${angle}`);
  }

  return chain;
}

function escapeFfmpegPath(p) {
  return String(p || '')
    .replace(/\\/g, '/')
    .replace(/:/g, '\\:')
    .replace(/'/g, "\\'");
}

/**
 * Compute total timeline duration from tracks/clips.
 */
export function computeTimelineDuration(timeline) {
  const clips = Array.isArray(timeline?.clips) ? timeline.clips : [];
  let maxEnd = 0;
  for (const c of clips) {
    const end = (Number(c.startSec) || 0) + Math.max(0.1, Number(c.durationSec) || 0);
    if (end > maxEnd) maxEnd = end;
  }
  return Math.round(maxEnd * 100) / 100;
}

/**
 * Render a VideoProject's non-destructive JSON timeline into a production H.264/AAC MP4
 * with live MySQL RenderJob progress tracking.
 */
export async function renderEditorProject({ renderJobId, projectId, userId, markInSec = null, markOutSec = null }) {
  const job = await prisma.renderJob.findFirst({
    where: { id: renderJobId, userId },
  });
  if (!job) throw new Error('RenderJob not found.');

  const project = await prisma.videoProject.findFirst({
    where: { id: projectId, userId },
  });
  if (!project) throw new Error('VideoProject not found.');

  const updateJob = async (patch) => {
    await prisma.renderJob.update({
      where: { id: renderJobId },
      data: patch,
    });
  };

  await updateJob({
    status: 'RENDERING',
    progressPct: 5,
    stageMessage: 'Resolving timeline tracks, media assets & transitions...',
    startedAt: new Date(),
  });

  const timeline = project.timelineJson || { tracks: [], clips: [] };
  const tracks = Array.isArray(timeline.tracks) ? timeline.tracks : [];
  const allClips = Array.isArray(timeline.clips) ? timeline.clips : [];

  const width = Math.max(320, Number(project.width) || 1920);
  const height = Math.max(320, Number(project.height) || 1080);
  const fps = clamp(project.fps || 30, 15, 60);

  const trackMap = new Map(tracks.map((t) => [t.id, t]));
  const soloVideoTracks = new Set(tracks.filter((t) => t.type === 'video' && t.solo).map((t) => t.id));
  const soloAudioTracks = new Set(tracks.filter((t) => t.type === 'audio' && t.solo).map((t) => t.id));

  const isTrackVisible = (tId) => {
    const t = trackMap.get(tId);
    if (!t) return true;
    if (t.hidden) return false;
    if (t.type === 'video' && soloVideoTracks.size > 0 && !soloVideoTracks.has(t.id)) return false;
    return true;
  };
  const isTrackAudible = (tId) => {
    const t = trackMap.get(tId);
    if (!t) return true;
    if (t.muted) return false;
    if (t.type === 'audio' && soloAudioTracks.size > 0 && !soloAudioTracks.has(t.id)) return false;
    return true;
  };

  // Load all referenced MediaAssets
  const assetIds = [...new Set(allClips.map((c) => c.assetId).filter(Boolean))];
  const assets = assetIds.length
    ? await prisma.mediaAsset.findMany({ where: { id: { in: assetIds } } })
    : [];
  const assetMap = new Map(assets.map((a) => [a.id, a]));

  // Resolve file path for each clip (supports DB MediaAsset OR procedural SFX kinds)
  const resolveClipFile = async (clip) => {
    if (clip.assetId && assetMap.has(clip.assetId)) {
      const a = assetMap.get(clip.assetId);
      if (a.filePath && fs.existsSync(a.filePath)) {
        return { filePath: a.filePath, asset: a };
      }
    }
    if (clip.sfxKind) {
      const sfx = await ensureProceduralSfxFile(clip.sfxKind);
      return { filePath: sfx.filePath, asset: { hasAudio: true, hasVideo: false, kind: 'SFX' } };
    }
    if (clip.mediaUrl && clip.mediaUrl.startsWith('/uploads/')) {
      const localPath = path.resolve(EDITOR_EXPORT_DIR, '..', clip.mediaUrl.replace(/^\/uploads\//, ''));
      if (fs.existsSync(localPath)) {
        return { filePath: localPath, asset: { hasAudio: true, hasVideo: clip.kind !== 'AUDIO', kind: clip.kind || 'VIDEO' } };
      }
    }
    return null;
  };

  const visualClips = [];
  const audioClips = [];
  const textClips = [];
  const adjustmentClips = [];
  const graphicClips = [];

  for (const clip of allClips) {
    const track = trackMap.get(clip.trackId);
    const tType = track?.type || (clip.kind === 'TEXT' || clip.kind === 'CAPTION' ? 'text' : clip.kind === 'AUDIO' || clip.kind === 'SFX' || clip.kind === 'BGM' ? 'audio' : 'video');

    if (clip.kind === 'ADJUSTMENT') {
      if (isTrackVisible(clip.trackId)) adjustmentClips.push(clip);
      continue;
    }

    if (clip.kind === 'GRAPHIC') {
      if (isTrackVisible(clip.trackId)) {
        graphicClips.push(clip);
        if (clip.text) textClips.push(clip);
      }
      continue;
    }

    if (clip.kind === 'MOTION_BG') {
      if (isTrackVisible(clip.trackId)) {
        visualClips.push({ ...clip, _filePath: null, _asset: { kind: 'MOTION_BG', hasAudio: false, hasVideo: true }, _trackOrder: track?.order ?? 0 });
      }
      continue;
    }

    if (tType === 'text' || clip.kind === 'TEXT' || clip.kind === 'CAPTION') {
      if (isTrackVisible(clip.trackId)) textClips.push(clip);
      continue;
    }

    const resolved = await resolveClipFile(clip);
    if (!resolved) continue;

    if (tType === 'video') {
      if (isTrackVisible(clip.trackId)) {
        visualClips.push({ ...clip, _filePath: resolved.filePath, _asset: resolved.asset, _trackOrder: track?.order ?? 0 });
      }
      // Include embedded video audio unless muted or detached
      if (
        resolved.asset?.hasAudio &&
        clip.kind !== 'IMAGE' &&
        clip.kind !== 'LOGO' &&
        !clip.audioDetached &&
        !clip.muted &&
        isTrackAudible(clip.trackId)
      ) {
        audioClips.push({ ...clip, _filePath: resolved.filePath, _asset: resolved.asset, _isBgm: false, _isSpeech: true });
      }
    } else if (tType === 'audio') {
      if (!clip.muted && isTrackAudible(clip.trackId)) {
        const isBgm = Boolean(track?.duckUnderSpeech || clip.kind === 'BGM' || /music|bgm/i.test(track?.name || ''));
        const isSpeech = !isBgm && clip.kind !== 'SFX' && !/sfx|effect/i.test(track?.name || '');
        audioClips.push({ ...clip, _filePath: resolved.filePath, _asset: resolved.asset, _isBgm: isBgm, _isSpeech: isSpeech });
      }
    }
  }

  const totalDuration = Math.max(1, computeTimelineDuration({ clips: [...visualClips, ...audioClips, ...textClips, ...adjustmentClips, ...graphicClips] }));
  const rangeIn = markInSec !== null && markInSec !== undefined && Number(markInSec) >= 0 ? clamp(markInSec, 0, Math.max(0, totalDuration - 0.1)) : 0;
  const rangeOut = markOutSec !== null && markOutSec !== undefined && Number(markOutSec) > rangeIn + 0.1 ? clamp(markOutSec, rangeIn + 0.1, totalDuration) : totalDuration;
  const exportDuration = Math.max(0.2, rangeOut - rangeIn);

  // Identify speech intervals for automatic BGM audio ducking
  const speechWindows = audioClips
    .filter((a) => a._isSpeech)
    .map((a) => ({
      start: Math.max(0, Number(a.startSec) || 0),
      end: Math.max(0, (Number(a.startSec) || 0) + Math.max(0.1, Number(a.durationSec) || 1)),
    }));

  // Build FFmpeg command inputs & filter_complex
  const inputs = [];
  const filterParts = [];

  // Input 0: clean black canvas of totalDuration
  inputs.push('-f', 'lavfi', '-i', `color=c=black:s=${width}x${height}:d=${totalDuration.toFixed(3)}:r=${fps}`);
  let currentVideoLabel = '[0:v]';

  // Separate primary video track (lowest order) vs overlay tracks
  const videoTracksOrdered = tracks
    .filter((t) => t.type === 'video' && isTrackVisible(t.id))
    .sort((a, b) => (a.order ?? 0) - (b.order ?? 0));
  const primaryTrackId = videoTracksOrdered[0]?.id || visualClips[0]?.trackId || null;

  const primaryClips = visualClips
    .filter((c) => c.trackId === primaryTrackId)
    .sort((a, b) => (Number(a.startSec) || 0) - (Number(b.startSec) || 0));
  const overlayClips = visualClips
    .filter((c) => c.trackId !== primaryTrackId)
    .sort((a, b) => (a._trackOrder - b._trackOrder) || (Number(a.startSec) || 0) - (Number(b.startSec) || 0));

  let inputIndex = 1;
  let stepIdx = 0;

  // Helper: build filter chain for one visual clip (supports VIDEO, IMAGE, LOGO, MOTION_BG, Speed Curves & Smooth Slo-Mo!)
  const prepareVisualClipStream = (clip, idx, isPrimary, tailPadSec = 0) => {
    const inSec = Math.max(0, Number(clip.inSec) || 0);
    const dur = Math.max(0.1, Number(clip.durationSec) || 2);
    const paddedDur = dur + Math.max(0, Number(tailPadSec) || 0);
    const speed = clamp(clip.speed || 1, 0.15, 8.0);
    const hasSpeedCurve =
      Boolean(clip.speedCurve?.enabled) &&
      Array.isArray(clip.speedCurve?.points) &&
      clip.speedCurve.points.length >= 2;
    const isMotionBg = clip.kind === 'MOTION_BG';
    const isStill = !isMotionBg && (clip.kind === 'IMAGE' || clip.kind === 'LOGO' || /\.(png|jpe?g|webp|gif)$/i.test(clip._filePath || ''));

    // Compute exact total source span needed for constant speed OR speed ramp curve
    let rampSegments = [];
    let sourceReadDur = dur * speed;
    if (hasSpeedCurve && !isStill && !isMotionBg) {
      const N = 8;
      const segTimelineDur = dur / N;
      let cursorSrc = 0;
      for (let s = 0; s < N; s++) {
        const segSpd = evalSpeedCurveAt(clip.speedCurve.points, (s + 0.5) / N);
        const segSrcDur = Math.max(0.04, segTimelineDur * segSpd);
        rampSegments.push({ srcStart: cursorSrc, srcDur: segSrcDur, speed: segSpd });
        cursorSrc += segSrcDur;
      }
      sourceReadDur = Math.max(0.2, cursorSrc);
    }

    if (isMotionBg) {
      const bgHex = String(clip.motionBgStyle?.bgColor || '#111214').replace('#', '0x');
      inputs.push('-f', 'lavfi', '-i', `color=c=${bgHex}:s=${width}x${height}:d=${paddedDur.toFixed(3)}:r=${fps}`);
    } else if (isStill) {
      inputs.push('-loop', '1', '-t', paddedDur.toFixed(3), '-i', clip._filePath);
    } else {
      inputs.push('-ss', inSec.toFixed(3), '-t', sourceReadDur.toFixed(3), '-i', clip._filePath);
    }

    const tr = clip.transform || {};
    const scalePct = clamp(tr.scale ?? 100, 10, 300) / 100;
    const targetW = Math.max(16, Math.round((width * scalePct) / 2) * 2);
    const targetH = Math.max(16, Math.round((height * scalePct) / 2) * 2);

    let streamInLabel = `[${idx}:v]`;
    const vFilters = [];

    // Multi-segment Speed Ramp Curve via split -> trim -> setpts -> concat!
    if (rampSegments.length > 0) {
      const splitOuts = rampSegments.map((_, si) => `[vr_${idx}_${si}]`).join('');
      filterParts.push(`[${idx}:v]setpts=PTS-STARTPTS,split=${rampSegments.length}${splitOuts}`);
      const segFinals = [];
      rampSegments.forEach((seg, si) => {
        const segOut = `[vrs_${idx}_${si}]`;
        const smoothF = clip.smoothSloMo && seg.speed < 0.85 ? `,minterpolate=fps=${fps}:mi_mode=blend` : `,fps=${fps}`;
        filterParts.push(
          `[vr_${idx}_${si}]trim=start=${seg.srcStart.toFixed(3)}:duration=${seg.srcDur.toFixed(3)},setpts=(PTS-STARTPTS)/${seg.speed.toFixed(4)}${smoothF}${segOut}`
        );
        segFinals.push(segOut);
      });
      const rampOut = `[vramp_${idx}]`;
      filterParts.push(`${segFinals.join('')}concat=n=${rampSegments.length}:v=1:a=0${rampOut}`);
      streamInLabel = rampOut;
      vFilters.push('setpts=PTS-STARTPTS');
    } else if (!isStill && !isMotionBg && Math.abs(speed - 1) > 0.01) {
      vFilters.push(`setpts=(PTS-STARTPTS)/${speed.toFixed(4)}`);
      if (clip.smoothSloMo && speed < 0.92) {
        vFilters.push(`minterpolate=fps=${fps}:mi_mode=blend`);
      }
    } else {
      vFilters.push('setpts=PTS-STARTPTS');
    }
    if (!isStill && !isMotionBg && clip.reverse) {
      vFilters.push('reverse');
    }
    if (clip.freezeFrame && !isStill && !isMotionBg) {
      vFilters.push(`tpad=stop_mode=clone:stop_duration=${dur.toFixed(2)}`);
    }

    // Procedural After Effects graphic geometry baked onto MOTION_BG canvas
    if (isMotionBg) {
      const mbs = clip.motionBgStyle || {};
      const acc = String(mbs.accentColor || '#E04F33').replace('#', '0x');
      const sec = String(mbs.secondaryColor || '#111214').replace('#', '0x');
      const pat = mbs.pattern || 'swiss_grid';
      if (pat === 'swiss_grid' || pat === 'split_panels') {
        vFilters.push(`drawbox=x=0:y=${Math.round(height * 0.14)}:w=${width}:h=2:color=${acc}@0.28:t=fill`);
        vFilters.push(`drawbox=x=0:y=${Math.round(height * 0.86)}:w=${width}:h=2:color=${acc}@0.28:t=fill`);
        vFilters.push(`drawbox=x=${Math.round(width * 0.5)}:y=0:w=2:h=${height}:color=${sec}@0.14:t=fill`);
        vFilters.push(`drawbox=x=0:y=${Math.round(height * 0.14)}:w='min(${width},t*${Math.round(width * 0.8)})':h=4:color=${acc}@0.85:t=fill`);
      } else if (pat === 'signal_equalizer') {
        for (let b = 0; b < 8; b++) {
          const bx = Math.round(width * (0.1 + b * 0.105));
          const bw = Math.round(width * 0.045);
          const bh = Math.round(height * (0.08 + (b % 3) * 0.05));
          vFilters.push(`drawbox=x=${bx}:y=${height - bh - 40}:w=${bw}:h=${bh}:color=${b % 2 === 0 ? acc : sec}@0.35:t=fill`);
        }
      } else {
        vFilters.push(`drawbox=x=${Math.round(width * 0.06)}:y=${Math.round(height * 0.08)}:w=${Math.round(width * 0.88)}:h=3:color=${acc}@0.45:t=fill`);
        vFilters.push(`drawbox=x=${Math.round(width * 0.06)}:y=${Math.round(height * 0.92)}:w=${Math.round(width * 0.88)}:h=3:color=${sec}@0.35:t=fill`);
      }
    }

    // Optional crop (percentages 0..45)
    const crop = tr.crop || {};
    if (!isMotionBg && ((crop.left || 0) > 0 || (crop.right || 0) > 0 || (crop.top || 0) > 0 || (crop.bottom || 0) > 0)) {
      const cw = clamp(1 - (Number(crop.left || 0) + Number(crop.right || 0)) / 100, 0.1, 1);
      const ch = clamp(1 - (Number(crop.top || 0) + Number(crop.bottom || 0)) / 100, 0.1, 1);
      const cx = clamp(Number(crop.left || 0) / 100, 0, 0.9);
      const cy = clamp(Number(crop.top || 0) / 100, 0, 0.9);
      vFilters.push(`crop=iw*${cw.toFixed(3)}:ih*${ch.toFixed(3)}:iw*${cx.toFixed(3)}:ih*${cy.toFixed(3)}`);
    }

    if (isPrimary) {
      if (!isMotionBg) {
        // Fit cleanly into canvas with padding (no distortion) or scale-fill for zoom keyframes
        const kf = Array.isArray(clip.keyframes) ? clip.keyframes : [];
        const scaleKf = kf.filter((k) => k.property === 'scale');
        if (scaleKf.length >= 2) {
          const s0 = clamp(scaleKf[0].value ?? 100, 100, 140) / 100;
          const s1 = clamp(scaleKf[scaleKf.length - 1].value ?? 106, 100, 140) / 100;
          const maxS = Math.max(s0, s1);
          const overscanW = Math.round((width * maxS) / 2) * 2;
          const overscanH = Math.round((height * maxS) / 2) * 2;
          vFilters.push(`scale=${overscanW}:${overscanH}:force_original_aspect_ratio=increase,crop=${overscanW}:${overscanH}`);
          vFilters.push(`crop=${width}:${height}:x='(iw-ow)/2':y='(ih-oh)/2'`);
        } else {
          vFilters.push(`scale=${width}:${height}:force_original_aspect_ratio=decrease,pad=${width}:${height}:(ow-iw)/2:(oh-ih)/2:black`);
        }
      }
    } else {
      vFilters.push(`scale=${targetW}:${targetH}:force_original_aspect_ratio=decrease`);
    }

    if (tr.flipH) vFilters.push('hflip');
    if (tr.flipV) vFilters.push('vflip');
    if (tr.rotation && Math.abs(Number(tr.rotation)) > 0.5) {
      const rad = ((Number(tr.rotation) * Math.PI) / 180).toFixed(4);
      vFilters.push(`format=rgba,rotate=${rad}:c=none:ow=rotw(${rad}):oh=roth(${rad})`);
    }

    // Color grading + LUT
    vFilters.push(...buildClipColorFilters(clip.filters));

    // Optional Chroma Key (green screen removal)
    if (clip.chromaKey?.enabled) {
      const ckColor = String(clip.chromaKey.color || '0x00FF00').replace('#', '0x');
      const sim = clamp(clip.chromaKey.similarity ?? 0.25, 0.01, 0.8).toFixed(2);
      const blend = clamp(clip.chromaKey.blend ?? 0.1, 0.0, 0.5).toFixed(2);
      vFilters.push(`format=rgba,colorkey=${ckColor}:${sim}:${blend}`);
    }

    // Pad tail of outgoing video clips so xfade never shortens the timeline or leaves blank gaps!
    if (!isStill && !isMotionBg && tailPadSec > 0.01) {
      vFilters.push(`tpad=stop_mode=clone:stop_duration=${tailPadSec.toFixed(3)}`);
    }

    const opacity = clamp(tr.opacity ?? 100, 0, 100) / 100;
    if (isPrimary) {
      // Uniform yuv420p + consistent timebase guarantees rock-solid xfade with ZERO blank frames!
      vFilters.push(`fps=${fps}`, 'setsar=1', 'format=yuv420p', `settb=1/${fps}`);
    } else {
      if (opacity < 0.99) {
        vFilters.push(`format=rgba,colorchannelmixer=aa=${opacity.toFixed(2)}`);
      } else {
        vFilters.push('format=yuva420p');
      }
      vFilters.push(`fps=${fps}`, 'setsar=1');
    }

    const label = `[vclip_${idx}]`;
    filterParts.push(`${streamInLabel}${vFilters.join(',')}${label}`);
    return { label, dur, paddedDur, tailPadSec, startSec: Math.max(0, Number(clip.startSec) || 0), clip };
  };

  // Process Primary Track clips — ALWAYS composite EVERY clip across the ENTIRE timeline duration!
  // Outgoing clips participating in an xfade get tail-padded by trDur so xfade blends smoothly
  // RIGHT AT THE CUT POINT with ZERO timeline shortening and ZERO blank black gaps!
  if (primaryClips.length > 0) {
    // Pre-compute required xfade tail pad for each clip i when clip i+1 transitions in
    const xfadeInfo = primaryClips.map((c, i) => {
      if (i >= primaryClips.length - 1) return { hasNextXfade: false, trDur: 0, xfadeName: null };
      const next = primaryClips[i + 1];
      const curStart = Math.max(0, Number(c.startSec) || 0);
      const curDur = Math.max(0.1, Number(c.durationSec) || 2);
      const nextStart = Math.max(0, Number(next.startSec) || 0);
      const nextDur = Math.max(0.1, Number(next.durationSec) || 2);
      const gap = nextStart - (curStart + curDur);
      const trType = next.transitionIn?.type || c.transitionOut?.type || 'none';
      const xfadeName = XFADE_MAP[trType];
      if (!xfadeName || gap > 0.25) return { hasNextXfade: false, trDur: 0, xfadeName: null };
      const trDur = clamp(
        next.transitionIn?.durationSec || c.transitionOut?.durationSec || 0.45,
        0.15,
        Math.min(1.5, Math.min(curDur, nextDur) * 0.45)
      );
      return { hasNextXfade: true, trDur, xfadeName };
    });

    const preparedPrimary = primaryClips.map((c, i) => {
      const curIdx = inputIndex++;
      return prepareVisualClipStream(c, curIdx, true, xfadeInfo[i].hasNextXfade ? xfadeInfo[i].trDur : 0);
    });

    // Partition primary clips into contiguous xfade groups
    const groups = [];
    let curGroup = [{ prep: preparedPrimary[0], idx: 0 }];
    for (let i = 1; i < preparedPrimary.length; i++) {
      if (xfadeInfo[i - 1].hasNextXfade) {
        curGroup.push({ prep: preparedPrimary[i], idx: i });
      } else {
        groups.push(curGroup);
        curGroup = [{ prep: preparedPrimary[i], idx: i }];
      }
    }
    groups.push(curGroup);

    for (const grp of groups) {
      let grpLabel = grp[0].prep.label;
      let grpDur = grp[0].prep.dur; // logical unpadded duration so next xfade lands EXACTLY at cut!
      const grpStart = grp[0].prep.startSec;

      for (let i = 1; i < grp.length; i++) {
        const prevIdx = grp[i - 1].idx;
        const curr = grp[i].prep;
        const { trDur, xfadeName } = xfadeInfo[prevIdx];
        const offset = Math.max(0.05, grpDur);
        const outLabel = `[vseq_${stepIdx++}]`;
        filterParts.push(
          `${grpLabel}${curr.label}xfade=transition=${xfadeName || 'fade'}:duration=${trDur.toFixed(3)}:offset=${offset.toFixed(3)}${outLabel}`
        );
        grpLabel = outLabel;
        grpDur = offset + curr.dur;
      }

      const shifted = `[vgrp_${stepIdx++}]`;
      filterParts.push(`${grpLabel}setpts=PTS-STARTPTS+${grpStart.toFixed(3)}/TB${shifted}`);
      const baseOut = `[vbase_${stepIdx++}]`;
      filterParts.push(
        `${currentVideoLabel}${shifted}overlay=0:0:enable='between(t,${grpStart.toFixed(3)},${(grpStart + grpDur + 0.05).toFixed(3)})':eof_action=pass${baseOut}`
      );
      currentVideoLabel = baseOut;
    }
  }

  // Composite unlimited upper video/overlay/PiP/image/logo tracks
  for (const clip of overlayClips) {
    const curIdx = inputIndex++;
    const prep = prepareVisualClipStream(clip, curIdx, false);
    const tr = clip.transform || {};
    const posX = Math.round(((clamp(tr.posX ?? 50, 0, 100) / 100) * width));
    const posY = Math.round(((clamp(tr.posY ?? 50, 0, 100) / 100) * height));
    const shifted = `[vovshift_${stepIdx++}]`;
    filterParts.push(`${prep.label}setpts=PTS-STARTPTS+${prep.startSec.toFixed(3)}/TB${shifted}`);
    const outLabel = `[vov_${stepIdx++}]`;
    filterParts.push(
      `${currentVideoLabel}${shifted}overlay=x=${posX}-w/2:y=${posY}-h/2:enable='between(t,${prep.startSec.toFixed(3)},${(prep.startSec + prep.dur).toFixed(3)})':eof_action=pass${outLabel}`
    );
    currentVideoLabel = outLabel;
  }

  // Apply Adobe Premiere Adjustment Layers (color grades / LUTs / Color Wheels across their time window)
  for (const adj of adjustmentClips) {
    const adjFilters = buildClipColorFilters(adj.filters);
    if (!adjFilters.length) continue;
    const s = Math.max(0, Number(adj.startSec) || 0).toFixed(3);
    const e = (Math.max(0, Number(adj.startSec) || 0) + Math.max(0.1, Number(adj.durationSec) || 2)).toFixed(3);
    const splitA = `[vadja_${stepIdx++}]`;
    const splitB = `[vadjb_${stepIdx++}]`;
    const graded = `[vadjg_${stepIdx++}]`;
    const merged = `[vadjm_${stepIdx++}]`;
    filterParts.push(`${currentVideoLabel}split=2${splitA}${splitB}`);
    filterParts.push(`${splitB}${adjFilters.join(',')}${graded}`);
    filterParts.push(`${splitA}${graded}overlay=0:0:enable='between(t,${s},${e})':eof_action=pass${merged}`);
    currentVideoLabel = merged;
  }

  // Render Graphic shape plates (Lower Third bars, Highlight boxes, Progress bars)
  for (const g of graphicClips) {
    const gs = g.graphicStyle || {};
    const s = Math.max(0, Number(g.startSec) || 0).toFixed(3);
    const e = (Math.max(0, Number(g.startSec) || 0) + Math.max(0.1, Number(g.durationSec) || 2)).toFixed(3);
    const gw = Math.round((clamp(gs.widthPct ?? 46, 8, 96) / 100) * width);
    const gh = Math.round((clamp(gs.heightPct ?? 12, 3, 60) / 100) * height);
    const gx = Math.round((clamp(gs.posX ?? 50, 5, 95) / 100) * width - gw / 2);
    const gy = Math.round((clamp(gs.posY ?? 82, 5, 95) / 100) * height - gh / 2);
    const fillHex = String(gs.fillColor || '#4F46E5').replace('#', '0x');
    const alpha = clamp(gs.opacity ?? 0.9, 0.1, 1).toFixed(2);
    const outG = `[vgr_${stepIdx++}]`;
    filterParts.push(
      `${currentVideoLabel}drawbox=x=${Math.max(0, gx)}:y=${Math.max(0, gy)}:w=${gw}:h=${gh}:color=${fillHex}@${alpha}:t=fill:enable='between(t,${s},${e})'${outG}`
    );
    currentVideoLabel = outG;
  }

  // Render Text / Captions / Graphics tracks via ASS subtitle burn-in
  const assPath = path.join(EDITOR_THUMB_DIR, `render_${renderJobId}.ass`);
  const generatedAss = buildAssSubtitlesFile(textClips, width, height, assPath);
  if (generatedAss) {
    const outSub = `[vsub_${stepIdx++}]`;
    filterParts.push(`${currentVideoLabel}subtitles='${escapeFfmpegPath(generatedAss)}'${outSub}`);
    currentVideoLabel = outSub;
  }

  // Apply Mark In / Mark Out export range + Final format normalize for H.264
  if (rangeIn > 0.01 || rangeOut < totalDuration - 0.05) {
    filterParts.push(
      `${currentVideoLabel}trim=start=${rangeIn.toFixed(3)}:end=${rangeOut.toFixed(3)},setpts=PTS-STARTPTS,format=yuv420p[vout]`
    );
  } else {
    filterParts.push(`${currentVideoLabel}format=yuv420p[vout]`);
  }

  // Build Unlimited Audio Track Mix (volume, fade in/out, normalize, noise reduction, adelay, automatic BGM ducking)
  const audioMixLabels = [];
  for (const aClip of audioClips) {
    const curIdx = inputIndex++;
    const inSec = Math.max(0, Number(aClip.inSec) || 0);
    const dur = Math.max(0.1, Number(aClip.durationSec) || 2);
    const hasCurve =
      Boolean(aClip.speedCurve?.enabled) &&
      Array.isArray(aClip.speedCurve?.points) &&
      aClip.speedCurve.points.length >= 2;
    let speed = clamp(aClip.speed || 1, 0.15, 8.0);
    if (hasCurve) {
      let sum = 0;
      for (let i = 0; i < 16; i++) sum += evalSpeedCurveAt(aClip.speedCurve.points, (i + 0.5) / 16);
      speed = clamp(sum / 16, 0.15, 8.0);
    }
    const sourceReadDur = dur * speed;

    inputs.push('-ss', inSec.toFixed(3), '-t', sourceReadDur.toFixed(3), '-i', aClip._filePath);

    const aFilters = ['aresample=44100', 'aformat=channel_layouts=stereo'];
    aFilters.push(...buildAtempoChain(speed));
    if (aClip.reverse) aFilters.push('areverse');

    const audioCfg = aClip.audio || {};
    if (audioCfg.noiseReduction) {
      aFilters.push('afftdn=nf=-25');
    }
    if (audioCfg.normalize) {
      aFilters.push('loudnorm=I=-16:TP=-1.5:LRA=11');
    }

    const baseVol = clamp(audioCfg.volume ?? (aClip._isBgm ? 45 : 100), 0, 200) / 100;

    // Real automatic Audio Ducking under speech for BGM tracks!
    if (aClip._isBgm && speechWindows.length > 0 && audioCfg.duckUnderSpeech !== false) {
      const startOffset = Math.max(0, Number(aClip.startSec) || 0);
      const duckExprParts = speechWindows.slice(0, 18).map((w) => {
        const relS = Math.max(0, w.start - startOffset).toFixed(2);
        const relE = Math.max(0, w.end - startOffset).toFixed(2);
        return `between(t,${relS},${relE})`;
      });
      const duckVol = (baseVol * 0.28).toFixed(3);
      aFilters.push(`volume='if(${duckExprParts.join('+')},${duckVol},${baseVol.toFixed(3)})':eval=frame`);
    } else if (Math.abs(baseVol - 1.0) > 0.01) {
      aFilters.push(`volume=${baseVol.toFixed(3)}`);
    }

    const fadeIn = clamp(audioCfg.fadeInSec || 0, 0, dur * 0.45);
    const fadeOut = clamp(audioCfg.fadeOutSec || 0, 0, dur * 0.45);
    if (fadeIn > 0.02) {
      aFilters.push(`afade=t=in:st=0:d=${fadeIn.toFixed(2)}`);
    }
    if (fadeOut > 0.02) {
      aFilters.push(`afade=t=out:st=${Math.max(0, dur - fadeOut).toFixed(2)}:d=${fadeOut.toFixed(2)}`);
    }

    const delayMs = Math.round(Math.max(0, Number(aClip.startSec) || 0) * 1000);
    if (delayMs > 0) {
      aFilters.push(`adelay=${delayMs}|${delayMs}`);
    }

    const aLabel = `[aclip_${curIdx}]`;
    filterParts.push(`[${curIdx}:a]${aFilters.join(',')}${aLabel}`);
    audioMixLabels.push(aLabel);
  }

  let hasOutputAudio = false;
  if (audioMixLabels.length === 1) {
    filterParts.push(
      `${audioMixLabels[0]}apad=whole_dur=${totalDuration.toFixed(3)},atrim=start=${rangeIn.toFixed(3)}:end=${rangeOut.toFixed(3)},asetpts=PTS-STARTPTS[aout]`
    );
    hasOutputAudio = true;
  } else if (audioMixLabels.length > 1) {
    filterParts.push(
      `${audioMixLabels.join('')}amix=inputs=${audioMixLabels.length}:duration=longest:dropout_transition=0:normalize=0,alimiter=limit=0.95,apad=whole_dur=${totalDuration.toFixed(3)},atrim=start=${rangeIn.toFixed(3)}:end=${rangeOut.toFixed(3)},asetpts=PTS-STARTPTS[aout]`
    );
    hasOutputAudio = true;
  }

  const outFileName = `kashtrix-edit-${projectId.slice(-8)}-${Date.now()}.mp4`;
  const outFilePath = path.join(EDITOR_EXPORT_DIR, outFileName);
  const outPublicUrl = `/uploads/exports/${outFileName}`;
  const filterScriptPath = path.join(EDITOR_EXPORT_DIR, `_fg_${renderJobId}.txt`);

  const runFfmpegWithProgress = (args, progressStart = 15, progressSpan = 80, totalDur = totalDuration, labelPrefix = 'Encoding') =>
    new Promise((resolve, reject) => {
      const child = spawn(getFfmpegBin(), args, { windowsHide: true });
      let stderrBuf = '';
      let lastPct = progressStart;

      child.stderr.on('data', (chunk) => {
        const s = chunk.toString();
        stderrBuf = (stderrBuf + s).slice(-4000);
        const m = s.match(/time=(\d+):(\d+):(\d+(?:\.\d+)?)/);
        if (m) {
          const curSec = Number(m[1]) * 3600 + Number(m[2]) * 60 + Number(m[3]);
          const pct = Math.min(progressStart + progressSpan, Math.max(progressStart + 1, Math.round(progressStart + (curSec / Math.max(0.5, totalDur)) * progressSpan)));
          if (pct >= lastPct + 4) {
            lastPct = pct;
            updateJob({
              progressPct: pct,
              stageMessage: `${labelPrefix} ${curSec.toFixed(1)}s / ${totalDur.toFixed(1)}s...`,
            }).catch(() => {});
          }
        }
      });

      child.on('error', (err) => reject(err));
      child.on('close', (code) => {
        if (code === 0) resolve();
        else reject(new Error(`FFmpeg render exited ${code}: ${stderrBuf.slice(-450)}`));
      });
    });

  // Check if command line would exceed Windows CreateProcess 32KB limit (e.g. 100+ clip wedding montages!)
  const estCmdLen = inputs.join(' ').length;
  const needsChunkedRender = visualClips.length > 28 || estCmdLen > 14000 || audioClips.length > 24;

  await updateJob({
    progressPct: 12,
    stageMessage: needsChunkedRender
      ? `Preparing chunked HD render (${visualClips.length} video, ${audioClips.length} audio clips)...`
      : `Rendering ${width}×${height} @ ${fps}fps (${visualClips.length} video, ${audioClips.length} audio, ${textClips.length} text clips)...`,
  });

  const tempFilesToClean = [filterScriptPath];

  try {
    if (!needsChunkedRender) {
      // FAST SINGLE-PASS PATH using -filter_complex_script (immune to filtergraph ENAMETOOLONG!)
      fs.writeFileSync(filterScriptPath, filterParts.join(';\n'), 'utf8');
      const ffmpegArgs = [
        '-y',
        ...inputs,
        '-filter_complex_script', filterScriptPath,
        '-map', '[vout]',
        ...(hasOutputAudio ? ['-map', '[aout]'] : ['-an']),
        '-t', exportDuration.toFixed(3),
        '-c:v', 'libx264',
        '-preset', 'fast',
        '-crf', '20',
        '-pix_fmt', 'yuv420p',
        '-r', String(fps),
        ...(hasOutputAudio ? ['-c:a', 'aac', '-b:a', '192k', '-ar', '44100'] : []),
        '-movflags', '+faststart',
        outFilePath,
      ];
      await runFfmpegWithProgress(ffmpegArgs, 15, 79, exportDuration, 'Encoding timeline');
    } else {
      // CHUNKED SCALABLE RENDER PATH (handles 100–500+ clips on Windows with ZERO ENAMETOOLONG!)
      const chunkDir = path.join(EDITOR_EXPORT_DIR, `_chunks_${renderJobId}`);
      fs.mkdirSync(chunkDir, { recursive: true });
      tempFilesToClean.push(chunkDir);

      // Sort main Video 1 clips (keep overlays applied cleanly per overlapping chunk)
      const mainTrackClips = visualClips
        .filter((c) => !c._isOverlay)
        .sort((a, b) => (Number(a.startSec) || 0) - (Number(b.startSec) || 0));
      const baseList = mainTrackClips.length > 0 ? mainTrackClips : [...visualClips].sort((a, b) => (Number(a.startSec) || 0) - (Number(b.startSec) || 0));

      const chunkSize = 10;
      const chunkPaths = [];
      const totalChunks = Math.ceil(baseList.length / chunkSize);

      for (let ci = 0; ci < totalChunks; ci++) {
        const slice = baseList.slice(ci * chunkSize, (ci + 1) * chunkSize);
        const cInputs = [];
        const cFilter = [];
        const cLabels = [];
        let cIdx = 0;

        for (let si = 0; si < slice.length; si++) {
          const vClip = slice[si];
          const dur = Math.max(0.25, Number(vClip.durationSec) || 2.0);
          const inSec = Math.max(0, Number(vClip.inSec) || 0);
          const outSec = Math.max(inSec + 0.2, Number(vClip.outSec) || (inSec + dur));
          const speed = clamp(vClip.speed || 1, 0.25, 4.0);
          const fl = vClip.filters || {};
          const lut = LUT_PRESETS[fl.lut] || LUT_PRESETS.none;
          const lutInt = clamp(fl.lutIntensity ?? 0.55, 0, 1);

          const isImage = vClip.kind === 'IMAGE' || vClip.kind === 'LOGO';
          if (isImage) {
            cInputs.push('-loop', '1', '-t', dur.toFixed(3), '-i', vClip._filePath);
          } else {
            cInputs.push('-ss', inSec.toFixed(3), '-t', Math.max(0.25, (outSec - inSec) + 0.15).toFixed(3), '-i', vClip._filePath);
          }

          const vf = [
            `scale=${width}:${height}:force_original_aspect_ratio=increase`,
            `crop=${width}:${height}`,
            `fps=${fps}`,
            'format=yuv420p',
          ];
          if (!isImage && Math.abs(speed - 1.0) > 0.02) {
            vf.push(`setpts=${(1 / speed).toFixed(4)}*PTS`);
          }
          const bri = clamp((Number(fl.brightness || 0) / 100) * 0.4 + lut.brightness * lutInt, -0.5, 0.5);
          const con = clamp(1 + (Number(fl.contrast || 0) / 100) * 0.6 + lut.contrast * lutInt, 0.4, 2.2);
          const sat = clamp(1 + (Number(fl.saturation || 0) / 100) * 1.0 + lut.saturation * lutInt, 0, 2.5);
          if (Math.abs(bri) > 0.01 || Math.abs(con - 1) > 0.01 || Math.abs(sat - 1) > 0.01) {
            vf.push(`eq=brightness=${bri.toFixed(3)}:contrast=${con.toFixed(3)}:saturation=${sat.toFixed(3)}`);
          }
          vf.push(`trim=duration=${dur.toFixed(3)}`, 'setpts=PTS-STARTPTS', 'setsar=1');

          const lbl = `[cv${si}]`;
          cFilter.push(`[${cIdx}:v]${vf.join(',')}${lbl}`);
          cLabels.push(lbl);
          cIdx++;
        }

        cFilter.push(`${cLabels.join('')}concat=n=${cLabels.length}:v=1:a=0[cvout]`);
        const cFgPath = path.join(chunkDir, `fg_${ci}.txt`);
        const cOutPath = path.join(chunkDir, `chunk_${String(ci).padStart(3, '0')}.mp4`);
        fs.writeFileSync(cFgPath, cFilter.join(';\n'), 'utf8');

        const pStart = 14 + Math.round((ci / Math.max(1, totalChunks)) * 58);
        await updateJob({
          progressPct: pStart,
          stageMessage: `Rendering video chunk ${ci + 1} / ${totalChunks}...`,
        });

        await runFfmpegWithProgress(
          [
            '-y', ...cInputs,
            '-filter_complex_script', cFgPath,
            '-map', '[cvout]',
            '-an',
            '-c:v', 'libx264', '-preset', 'ultrafast', '-crf', '18',
            '-pix_fmt', 'yuv420p', '-r', String(fps),
            cOutPath,
          ],
          pStart,
          Math.max(1, Math.floor(58 / Math.max(1, totalChunks))),
          slice.reduce((s, x) => s + (Number(x.durationSec) || 2), 0),
          `Chunk ${ci + 1}/${totalChunks}`
        );
        chunkPaths.push(cOutPath);
      }

      // Concat video chunks losslessly
      const concatTxt = path.join(chunkDir, 'concat.txt');
      fs.writeFileSync(concatTxt, chunkPaths.map((cp) => `file '${cp.replace(/\\/g, '/')}'`).join('\n'), 'utf8');
      const stitchedVideoPath = path.join(chunkDir, 'video_stitched.mp4');
      await updateJob({ progressPct: 74, stageMessage: 'Joining rendered video chunks...' });
      await runFfmpegWithProgress(
        ['-y', '-f', 'concat', '-safe', '0', '-i', concatTxt, '-c', 'copy', stitchedVideoPath],
        74, 4, totalDuration, 'Joining video'
      );

      // Mix audio clips cleanly in batches (<= 16 inputs per batch -> zero ENAMETOOLONG!)
      const batchMixPaths = [];
      const aBatchSize = 14;
      const aTotalBatches = Math.ceil(audioClips.length / aBatchSize);

      for (let bi = 0; bi < aTotalBatches; bi++) {
        const aSlice = audioClips.slice(bi * aBatchSize, (bi + 1) * aBatchSize);
        const aInputs = [];
        const aFilter = [];
        const aLabels = [];
        let aIdx = 0;
        for (let ai = 0; ai < aSlice.length; ai++) {
          const ac = aSlice[ai];
          if (!ac._filePath || !fs.existsSync(ac._filePath)) continue;
          const inS = Math.max(0, Number(ac.inSec) || 0);
          const dur = Math.max(0.1, Number(ac.durationSec) || 1);
          const delayMs = Math.max(0, Math.round((Number(ac.startSec) || 0) * 1000));
          const vol = clamp((ac.audio?.volume ?? (ac._isBgm ? 70 : 100)), 0, 200) / 100;
          aInputs.push('-ss', inS.toFixed(3), '-t', dur.toFixed(3), '-i', ac._filePath);
          const af = ['aformat=sample_rates=44100:channel_layouts=stereo', `volume=${vol.toFixed(3)}`];
          const fadeIn = clamp(ac.audio?.fadeInSec || 0, 0, dur * 0.4);
          const fadeOut = clamp(ac.audio?.fadeOutSec || 0, 0, dur * 0.4);
          if (fadeIn > 0.02) af.push(`afade=t=in:st=0:d=${fadeIn.toFixed(2)}`);
          if (fadeOut > 0.02) af.push(`afade=t=out:st=${Math.max(0, dur - fadeOut).toFixed(2)}:d=${fadeOut.toFixed(2)}`);
          if (delayMs > 0) af.push(`adelay=${delayMs}|${delayMs}`);
          const lbl = `[ab${ai}]`;
          aFilter.push(`[${aIdx}:a]${af.join(',')}${lbl}`);
          aLabels.push(lbl);
          aIdx++;
        }
        if (aLabels.length === 0) continue;
        const bOut = path.join(chunkDir, `audio_batch_${bi}.wav`);
        const bFg = path.join(chunkDir, `afg_${bi}.txt`);
        if (aLabels.length === 1) {
          aFilter.push(`${aLabels[0]}apad=whole_dur=${totalDuration.toFixed(3)},atrim=0:${totalDuration.toFixed(3)}[aout]`);
        } else {
          aFilter.push(`${aLabels.join('')}amix=inputs=${aLabels.length}:duration=longest:dropout_transition=0:normalize=0,apad=whole_dur=${totalDuration.toFixed(3)},atrim=0:${totalDuration.toFixed(3)}[aout]`);
        }
        fs.writeFileSync(bFg, aFilter.join(';\n'), 'utf8');
        await runFfmpegWithProgress(
          ['-y', ...aInputs, '-filter_complex_script', bFg, '-map', '[aout]', '-c:a', 'pcm_s16le', '-ar', '44100', '-ac', '2', bOut],
          78 + bi * 3, 3, totalDuration, `Mixing audio batch ${bi + 1}/${aTotalBatches}`
        );
        batchMixPaths.push(bOut);
      }

      // Final mux (stitched video + mixed audio batches trimmed to exact In/Out range!)
      await updateJob({ progressPct: 88, stageMessage: 'Finalizing HD MP4 export...' });
      if (batchMixPaths.length > 0) {
        const muxInputs = ['-i', stitchedVideoPath, ...batchMixPaths.flatMap((bp) => ['-i', bp])];
        const muxFgPath = path.join(chunkDir, 'mux_fg.txt');
        const muxFilter = batchMixPaths.length === 1
          ? `[1:a]atrim=start=${rangeIn.toFixed(3)}:end=${rangeOut.toFixed(3)},asetpts=PTS-STARTPTS,alimiter=limit=0.95[aout]`
          : `${batchMixPaths.map((_, i) => `[${i + 1}:a]`).join('')}amix=inputs=${batchMixPaths.length}:duration=longest:normalize=0,atrim=start=${rangeIn.toFixed(3)}:end=${rangeOut.toFixed(3)},asetpts=PTS-STARTPTS,alimiter=limit=0.95[aout]`;
        fs.writeFileSync(muxFgPath, muxFilter, 'utf8');
        await runFfmpegWithProgress(
          [
            '-y', ...muxInputs,
            '-filter_complex_script', muxFgPath,
            '-map', '0:v:0', '-map', '[aout]',
            '-ss', rangeIn.toFixed(3), '-t', exportDuration.toFixed(3),
            '-c:v', 'libx264', '-preset', 'fast', '-crf', '20', '-pix_fmt', 'yuv420p',
            '-c:a', 'aac', '-b:a', '192k', '-ar', '44100',
            '-movflags', '+faststart',
            outFilePath,
          ],
          88, 9, exportDuration, 'Finalizing MP4'
        );
      } else {
        await runFfmpegWithProgress(
          [
            '-y', '-i', stitchedVideoPath,
            '-ss', rangeIn.toFixed(3), '-t', exportDuration.toFixed(3),
            '-c:v', 'libx264', '-preset', 'fast', '-crf', '20', '-pix_fmt', 'yuv420p', '-an',
            '-movflags', '+faststart', outFilePath,
          ],
          88, 9, exportDuration, 'Finalizing MP4'
        );
      }
    }

    for (const tf of tempFilesToClean) {
      try {
        if (fs.existsSync(tf)) fs.rmSync(tf, { recursive: true, force: true });
      } catch { /* ignore */ }
    }
    if (generatedAss && fs.existsSync(generatedAss)) {
      fs.unlinkSync(generatedAss);
    }

    const stat = fs.statSync(outFilePath);
    const thumb = await generateThumbnail(
      outFilePath,
      `export_${renderJobId}.jpg`,
      Math.min(1.5, totalDuration * 0.25)
    );

    await prisma.videoProject.update({
      where: { id: projectId },
      data: {
        durationSec: totalDuration,
        lastExportUrl: outPublicUrl,
        ...(thumb?.publicUrl ? { thumbnailUrl: thumb.publicUrl } : {}),
        status: 'RENDERED',
      },
    });

    const completed = await prisma.renderJob.update({
      where: { id: renderJobId },
      data: {
        status: 'COMPLETED',
        progressPct: 100,
        stageMessage: 'Render complete! Ready to preview, download, or send to Uploader.',
        outputPath: outFilePath,
        outputUrl: outPublicUrl,
        fileSizeBytes: BigInt(stat.size),
        completedAt: new Date(),
      },
    });

    return completed;
  } catch (err) {
    for (const tf of tempFilesToClean) {
      try {
        if (fs.existsSync(tf)) fs.rmSync(tf, { recursive: true, force: true });
      } catch { /* ignore */ }
    }
    if (generatedAss && fs.existsSync(generatedAss)) {
      try { fs.unlinkSync(generatedAss); } catch { /* ignore */ }
    }
    logger.error(`Editor render job ${renderJobId} failed`, err.message);
    await updateJob({
      status: 'FAILED',
      stageMessage: 'Render failed',
      errorMessage: err.message.slice(0, 1500),
      completedAt: new Date(),
    });
    throw err;
  }
}
