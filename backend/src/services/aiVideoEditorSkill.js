import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import { execFile } from 'child_process';
import { promisify } from 'util';
import { fileURLToPath } from 'url';
import { GoogleGenAI } from '@google/genai';
import { prisma } from '../config/db.js';
import { env } from '../config/env.js';
import {
  analyzeMediaIntelligence,
  ensureProceduralSfxFile,
} from './editorMediaService.js';
import { computeTimelineDuration } from './editorRenderService.js';
import {
  EDITOR_STYLE_PRESETS,
  resolveEditorStylePreset,
  buildEnhancedEditorPrompt,
} from './editorStylePresets.js';
import { logger } from '../utils/logger.js';

const execFileAsync = promisify(execFile);
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const beatAnalyzerPy = path.resolve(__dirname, '../../scripts/analyze_audio_beats.py');

function uid(prefix = 'id') {
  return `${prefix}_${crypto.randomBytes(4).toString('hex')}`;
}

function fmtMMSS(sec) {
  const s = Math.max(0, Math.round(Number(sec) || 0));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

export const AI_VIDEO_EDITOR_SKILL_META = {
  id: 'ai_video_editor',
  name: 'Autonomous AI Video Editor (Audio-Beat, Multi-Layer & Footage-Aware)',
  shortName: 'AI Auto-Editor',
  category: 'editing',
  description:
    'Analyzes ANY uploaded music track with librosa (BPM, beats, drops, energy sections) and video footage (silences/scenes/speech) to build dynamic multi-layer edits with beat-synced speed ramps, floating PiP & split-screens, screen-blend double-exposure, editorial mattes, B&W + warm film grading, Adjustment Layers, SFX & exact mute/no-text rules.',
  styleTags: ['Beat-Synced', 'Speed Ramps', 'PiP & Double-Exp', 'B&W + Film LUT', 'Exact Audio Control'],
  previewPalette: ['#2B0D3A', '#4A1B7A', '#E11D72'],
};

export async function analyzeAudioLyricsAndMoodCached(asset) {
  if (!asset || !asset.filePath || !fs.existsSync(asset.filePath)) return null;
  const cached = asset.analysisJson?.lyricMoodSegments;
  if (Array.isArray(cached) && cached.length > 0) return cached;
  if (!env.geminiApiKey) return null;

  try {
    // Compress a lightweight 24kbps mono MP3 copy so inline base64 stays tiny & fast (<1.2 MB even for 6 min!)
    const tmpAudio = path.join(path.dirname(asset.filePath), `_lyric_scan_${asset.id}.mp3`);
    await execFileAsync(
      'ffmpeg',
      ['-y', '-i', asset.filePath, '-ac', '1', '-ar', '16000', '-b:a', '24k', '-t', '380', tmpAudio],
      { timeout: 30000 }
    );
    if (!fs.existsSync(tmpAudio)) return null;
    const b64 = fs.readFileSync(tmpAudio).toString('base64');
    try { fs.unlinkSync(tmpAudio); } catch { /* ignore */ }

    const exactDur = Number(asset.durationSec || 180);
    const ai = new GoogleGenAI({ apiKey: env.geminiApiKey });
    const promptText = `Listen carefully to this audio track (EXACT TOTAL DURATION: ${exactDur.toFixed(1)} seconds — DO NOT treat MM:SS as decimal/hundreds! Every start/end MUST be strictly between 0 and ${exactDur.toFixed(1)} seconds!) and map its timestamps to exact lyrics/speech meaning & visual scene moods for video editing.
Return STRICT JSON ONLY — an array of 6 to 16 chronological segments covering 0 to ${exactDur.toFixed(1)} seconds:
[
  {
    "start": 0,
    "end": 18,
    "mood": "intro|scenic|romantic|emotional|joyful|dance|climax|outro",
    "lyricCue": "short summary of what is sung/said or instrumental feel (max 10 words)",
    "visualHint": "drone_aerial|portrait_ready|couple_walk|intimate_smile|dance_party|sunset_run|finale_heart"
  }
]`;
    const candidateModels = [...new Set([env.geminiModel, 'gemini-2.5-flash', 'gemini-2.0-flash', 'gemini-2.5-pro'].filter(Boolean))];
    let parsed = null;
    let lastErr = null;
    for (const model of candidateModels) {
      try {
        const resp = await ai.models.generateContent({
          model,
          contents: [
            { inlineData: { mimeType: 'audio/mp3', data: b64 } },
            { text: promptText },
          ],
          config: { responseMimeType: 'application/json', temperature: 0.25 },
        });
        const candidate = JSON.parse(String(resp?.text || '[]'));
        if (Array.isArray(candidate) && candidate.length > 0) {
          parsed = candidate;
          break;
        }
      } catch (mErr) {
        lastErr = mErr;
        logger.warn(`Audio lyric/mood model ${model} failed (${asset.name}): ${mErr.message?.slice(0, 120)}`);
      }
    }
    if (!parsed && lastErr) throw lastErr;
    if (Array.isArray(parsed) && parsed.length > 0) {
      let cleaned = parsed
        .filter((s) => Number.isFinite(Number(s.start)) && Number.isFinite(Number(s.end)) && Number(s.end) > Number(s.start))
        .map((s) => ({
          start: Math.max(0, Number(s.start)),
          end: Math.max(0, Number(s.end)),
          mood: String(s.mood || 'romantic').toLowerCase(),
          lyricCue: String(s.lyricCue || '').trim().slice(0, 90),
          visualHint: String(s.visualHint || 'couple_walk').toLowerCase(),
        }));
      if (cleaned.length > 0) {
        // Safety clamp: rescale chronologically if model ever treated MM:SS as hundreds (e.g. 602 instead of 362s)
        const maxEnd = Math.max(...cleaned.map((s) => s.end));
        if (exactDur > 5 && maxEnd > exactDur + 5) {
          const scale = exactDur / maxEnd;
          cleaned = cleaned
            .map((s) => ({
              ...s,
              start: Number((s.start * scale).toFixed(2)),
              end: Number(Math.min(exactDur, s.end * scale).toFixed(2)),
            }))
            .filter((s) => s.end > s.start + 0.25);
        }
        const nextAnalysis = { ...(asset.analysisJson || {}), lyricMoodSegments: cleaned };
        await prisma.mediaAsset.update({ where: { id: asset.id }, data: { analysisJson: nextAnalysis } }).catch(() => {});
        asset.analysisJson = nextAnalysis;
        return cleaned;
      }
    }
  } catch (err) {
    logger.warn(`Audio lyric/mood scan skipped (${asset.name}): ${err.message?.slice(0, 140)}`);
  }
  return null;
}

function getLyricMoodAtSongTime(lyricSegments = [], songTimeSec = 0) {
  if (!Array.isArray(lyricSegments) || !lyricSegments.length) return null;
  for (const seg of lyricSegments) {
    if (songTimeSec >= seg.start && songTimeSec < seg.end) return seg;
  }
  return null;
}

function pickBestAssetForMood(lyricSeg, sectionKind, pool = [], usedCounts = new Map(), fallbackIdx = 0) {
  if (!pool.length) return null;
  const moodMap = {
    intro: /drone|aerial|wide|landscape|mountain|city|opening|establishing/,
    scenic: /drone|aerial|lake|forest|mountain|boat|bridge|garden|river|mustard|path|travel/,
    portrait_ready: /adjust|sherwani|dupatta|car|balcony|arch|groom|bride|smile|waving/,
    romantic: /walk|bridge|boat|smile|meeting|bench|umbrella|corridor|courtyard|veranda|hand|kiss/,
    emotional: /kiss|embrac|stair|bench|dupatta|courtyard|close|mirror|sunset|sad|tears/,
    joyful: /smil|wav|laugh|blossom|run|jog|garden|meadow|friends|family|group/,
    dance: /danc|party|run|jog|jump|celebrat|crowd|dj|concert|firework/,
    climax: /danc|sunset|embrac|firework|heart|ribbon|kiss|run/,
    outro: /golden|ribbon|heart|finale|sunset|firework|outro|closing/,
  };
  const key = lyricSeg?.mood || (sectionKind === 'drop' ? 'dance' : sectionKind === 'intro' ? 'intro' : sectionKind === 'outro' ? 'outro' : 'romantic');
  const rx = moodMap[key] || moodMap.romantic;
  const matches = pool.filter((a) => rx.test(String(a.name || '').toLowerCase()));
  const candidates = matches.length > 0 ? matches : pool;
  // Pick the least-used matching clip so footage stays fresh & matched to audio lyrics!
  let best = candidates[fallbackIdx % candidates.length];
  let bestCount = usedCounts.get(best.id) || 0;
  for (const c of candidates) {
    const cnt = usedCounts.get(c.id) || 0;
    if (cnt < bestCount) {
      best = c;
      bestCount = cnt;
    }
  }
  usedCounts.set(best.id, bestCount + 1);
  return best;
}

/**
 * Runs real librosa beat, BPM, drop & energy-section analysis on ANY audio asset
 * and caches the result inside asset.analysisJson.audioBeats in Postgres.
 */
export async function analyzeAudioBeatsCached(asset) {
  if (!asset || !asset.filePath || !fs.existsSync(asset.filePath)) return null;
  const cached = asset.analysisJson?.audioBeats;
  if (cached && cached.bpm && Array.isArray(cached.sections) && cached.sections.length > 0) {
    return cached;
  }
  if (!fs.existsSync(beatAnalyzerPy)) return null;
  try {
    const pythonBin = process.env.PYTHON_BIN || (process.platform === 'win32' ? 'python' : 'python3');
    const { stdout } = await execFileAsync(
      pythonBin,
      [beatAnalyzerPy, '--in', asset.filePath],
      { timeout: 65000, maxBuffer: 8 * 1024 * 1024 }
    );
    const jsonLine = String(stdout || '').trim().split(/\r?\n/).pop();
    const parsed = JSON.parse(jsonLine || '{}');
    if (parsed && parsed.bpm && Array.isArray(parsed.sections)) {
      const nextAnalysis = { ...(asset.analysisJson || {}), audioBeats: parsed };
      await prisma.mediaAsset.update({
        where: { id: asset.id },
        data: { analysisJson: nextAnalysis },
      }).catch(() => {});
      asset.analysisJson = nextAnalysis;
      return parsed;
    }
  } catch (err) {
    logger.warn(`Audio beat analyzer fallback (${asset.name}): ${err.message?.slice(0, 140)}`);
  }
  return null;
}

/**
 * Group word-level timestamps into punchy 2-4 word caption phrases aligned to a placed timeline clip.
 */
function buildWordCaptionsForSegment({ words = [], inSec, outSec, timelineStartSec, speed = 1, trackId }) {
  const safeSpeed = Math.max(0.25, Math.min(4, Number(speed) || 1));
  const segWords = (words || []).filter((w) => w.end > inSec && w.start < outSec);
  if (!segWords.length) return [];

  const captions = [];
  const chunkSize = 3;
  for (let i = 0; i < segWords.length; i += chunkSize) {
    const chunk = segWords.slice(i, i + chunkSize);
    const relStart = Math.max(0, (chunk[0].start - inSec) / safeSpeed);
    const relEnd = Math.max(relStart + 0.25, (chunk[chunk.length - 1].end - inSec) / safeSpeed);
    const dur = Math.min((outSec - inSec) / safeSpeed - relStart, Math.max(0.3, relEnd - relStart));
    if (dur < 0.15) continue;

    captions.push({
      id: uid('cap'),
      trackId,
      kind: 'CAPTION',
      name: chunk.map((w) => w.word).join(' '),
      text: chunk.map((w) => w.word).join(' '),
      startSec: Math.round((timelineStartSec + relStart) * 100) / 100,
      durationSec: Math.round(dur * 100) / 100,
      textStyle: {
        fontFamily: 'Arial',
        fontSize: 58,
        color: '#FFFFFF',
        strokeColor: '#12081A',
        bgColor: '#2B0D3A',
        bgOpacity: 0.78,
        posX: 50,
        posY: 82,
        animation: 'pop',
      },
    });
  }
  return captions;
}

function findAssetMentionedInPrompt(promptLow, candidates = [], priorityTokens = []) {
  if (!candidates.length) return null;
  for (const tok of priorityTokens) {
    if (promptLow.includes(tok)) {
      const hit = candidates.find((a) => String(a.name || '').toLowerCase().includes(tok));
      if (hit) return hit;
    }
  }
  let best = null;
  let bestScore = 0;
  for (const a of candidates) {
    const tokens = String(a.name || '')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, ' ')
      .split(/\s+/)
      .filter((t) => t.length >= 4 && !['kbps', '1080p', '720p', 'video', 'audio', 'clip', 'mp4', 'mp3', 'wav'].includes(t));
    let score = 0;
    for (const t of tokens) {
      if (promptLow.includes(t)) score += t.length;
    }
    if (score > bestScore) {
      bestScore = score;
      best = a;
    }
  }
  return bestScore >= 4 ? best : null;
}

/**
 * Parses ALL natural-language editing instructions (English, Hindi & Hinglish) into
 * hard, enforceable editing intents — works for ANY project, song, or topic!
 */
export function parseEditorPromptIntents(prompt = '', assets = [], stylePresetId = '') {
  const low = String(prompt || '').toLowerCase();
  const videoAssets = assets.filter((a) => a.kind === 'VIDEO' || a.kind === 'IMAGE');
  const audioAssets = assets.filter((a) => a.kind === 'BGM' || a.kind === 'AUDIO');

  const keepFirstVideoAudioOnly =
    /(first|1st|opening|bollywood|pehla|pehle|starting)\s*(?:video|clip|comedy|title)?.*?(?:sound|audio|chhor|chhod|keep|rehne|only|except|baaki|baki|rest)/i.test(low) ||
    /(extract|remove|mute|hata|hta|delete).{0,40}(audio|sound).{0,45}(except|chhor|chhod|keep|only\s+(?:first|1st|opening|bollywood)|bollywood|opening)/i.test(low) ||
    /(?:video\s*1|first\s*video|baki|baaki|rest).{0,40}(?:mute|remove|hata|hta|extract).{0,30}(?:audio|sound)/i.test(low) ||
    /(?:sirf|only)\s+(?:first|1st|opening|bollywood)\s*(?:video|clip)?\s*(?:ka|ki)?\s*(?:audio|sound)/i.test(low);

  const muteAllVideos =
    !keepFirstVideoAudioOnly &&
    /(mute|remove|extract|hata|hta)\s+(?:all\s+)?(?:video|videos|clip|clips)\s*(?:audio|sound)/i.test(low);

  const removeTextOverlays =
    /(don'?t|do not|no|without|remove|clear|hata|hta|nahi|mat)\s+.{0,35}(text|caption|captions|graphic|graphics|overlay|overlays|title)/i.test(low) ||
    /(already|pehle se).{0,35}(text|title).{0,35}(video|hai|remove|hata|hta)/i.test(low) ||
    /graphic\s*1.{0,40}(hata|hta|remove|nahi|mat|clear|no)/i.test(low) ||
    /(text|caption|graphic).{0,25}(hata|hta|remove|delete|mat\s+lagao|mat\s+use)/i.test(low);

  const useFullAudioDuration =
    /(full\s*(?:length|duration|song|audio|track)|based\s+on\s+audio\s*(?:length|duration)|audio\s*(?:length|duration|lenght)|complete\s+based\s+on\s+audio|song\s*(?:length|duration)|pura\s*(?:gana|gaana|song|audio)|complete\s+video|highlights\s+complete)/i.test(low);

  const preset = resolveEditorStylePreset(stylePresetId, prompt);
  const isMontageStyle =
    preset.id !== 'minimal_documentary' ||
    /(montage|wedding|highlights|hilights|highlight|shaadi|shadi|pre.?wedding|tribute|cinematic|beat|speed\s*ramp|pip|split|music\s*video)/i.test(low);

  const includeBwMoments =
    /(black\s*(?:and|&|\/)\s*white|b\s*&\s*w|\bbw\b|monochrome|noir)/i.test(low) || preset.bwProbability > 0;
  const includePip =
    /(pip|picture\s*in\s*picture|split\s*screen|double\s*exposure|layer|overlay)/i.test(low) || preset.pipFrequency > 0;
  const includeSpeedRamps =
    /(fast\s*slow|slow\s*fast|speed\s*ramp|very\s*fast|slow.?mo|beat|beats|motion|curve)/i.test(low) || preset.speedRampOnDrop;
  const includeColorGrade =
    /(color\s*grad|colour\s*grad|cinematic|filter|warm|lut|grade)/i.test(low) || preset.baseLut !== 'none';
  const includeSfx =
    /(sfx|sound\s*effect|whoosh|riser|impact|chime|transition\s*sound)/i.test(low) || isMontageStyle;

  const mentionedBgm = findAssetMentionedInPrompt(low, audioAssets);
  const longestAudio = audioAssets.length
    ? [...audioAssets].sort((a, b) => (Number(b.durationSec) || 0) - (Number(a.durationSec) || 0))[0]
    : null;
  const targetBgmAsset = mentionedBgm || longestAudio || null;

  const mentionedOpening = findAssetMentionedInPrompt(low, videoAssets, ['bollywood', 'opening', 'title', 'comedy', 'intro']);
  const openingClipAsset = keepFirstVideoAudioOnly ? (mentionedOpening || videoAssets[0] || null) : (mentionedOpening || null);

  return {
    preset,
    keepFirstVideoAudioOnly,
    muteAllVideos,
    removeTextOverlays: removeTextOverlays || !preset.allowTextByDefault,
    useFullAudioDuration: Boolean(useFullAudioDuration || (isMontageStyle && targetBgmAsset && Number(targetBgmAsset.durationSec) > 35)),
    isMontageStyle,
    includeBwMoments,
    includePip,
    includeSpeedRamps,
    includeColorGrade,
    includeSfx,
    targetBgmAsset,
    openingClipAsset,
  };
}

/**
 * Generates an After-Effects-style speed curve array compatible with BOTH
 * EditorPreviewCanvas.jsx AND FFmpeg minterpolate render pipeline!
 */
function buildSpeedCurveForSection(sectionKind, intensity = 'cinematic', variant = 0) {
  if (intensity === 'none') return [];
  if (sectionKind === 'drop') {
    if (intensity === 'extreme') {
      return variant % 2 === 0
        ? [
            { pos: 0.0, speed: 2.35 },
            { pos: 0.25, speed: 1.4 },
            { pos: 0.5, speed: 0.45 },
            { pos: 0.78, speed: 1.15 },
            { pos: 1.0, speed: 2.15 },
          ]
        : [
            { pos: 0.0, speed: 0.52 },
            { pos: 0.35, speed: 2.2 },
            { pos: 0.65, speed: 0.5 },
            { pos: 1.0, speed: 1.9 },
          ];
    }
    return variant % 2 === 0
      ? [
          { pos: 0.0, speed: 1.8 },
          { pos: 0.3, speed: 0.52 },
          { pos: 0.72, speed: 0.58 },
          { pos: 1.0, speed: 1.7 },
        ]
      : [
          { pos: 0.0, speed: 0.58 },
          { pos: 0.45, speed: 1.75 },
          { pos: 1.0, speed: 0.6 },
        ];
  }
  if (sectionKind === 'build') {
    return [
      { pos: 0.0, speed: 0.85 },
      { pos: 0.6, speed: 1.25 },
      { pos: 1.0, speed: 1.85 },
    ];
  }
  if (sectionKind === 'calm' || sectionKind === 'intro') {
    return [
      { pos: 0.0, speed: 0.82 },
      { pos: 0.5, speed: 0.68 },
      { pos: 1.0, speed: 0.8 },
    ];
  }
  return [];
}

function getSectionAtSongTime(sections = [], songTimeSec = 0) {
  for (const s of sections) {
    if (songTimeSec >= s.start && songTimeSec < s.end) return s;
  }
  return { kind: 'groove', avgEnergy: 0.55 };
}

function findNextBeatDuration(beatTimes = [], songTimeSec = 0, targetDur = 4.0, minDur = 1.1, maxDur = 8.5) {
  const desiredEnd = songTimeSec + targetDur;
  if (!Array.isArray(beatTimes) || beatTimes.length === 0) return targetDur;
  let bestT = null;
  let bestDiff = Infinity;
  for (const bt of beatTimes) {
    const d = bt - songTimeSec;
    if (d < minDur || d > maxDur) continue;
    const diff = Math.abs(bt - desiredEnd);
    if (diff < bestDiff) {
      bestDiff = diff;
      bestT = bt;
    }
  }
  return bestT != null ? Math.max(minDur, bestT - songTimeSec) : targetDur;
}

function averageCurveSpeed(pts = [], fallback = 1) {
  if (!Array.isArray(pts) || pts.length < 2) return fallback;
  const sorted = [...pts].sort((a, b) => a.pos - b.pos);
  let sum = 0;
  const N = 20;
  for (let i = 0; i < N; i++) {
    const u = (i + 0.5) / N;
    let s = fallback;
    if (u <= sorted[0].pos) s = sorted[0].speed;
    else if (u >= sorted[sorted.length - 1].pos) s = sorted[sorted.length - 1].speed;
    else {
      for (let j = 0; j < sorted.length - 1; j++) {
        if (u >= sorted[j].pos && u <= sorted[j + 1].pos) {
          const t = (u - sorted[j].pos) / Math.max(0.0001, sorted[j + 1].pos - sorted[j].pos);
          s = sorted[j].speed + (sorted[j + 1].speed - sorted[j].speed) * t;
          break;
        }
      }
    }
    sum += s;
  }
  return Math.max(0.25, Math.min(3.5, sum / N));
}

/**
 * Neutral clip-order bucket so any footage (wedding, travel, party, product) flows logically
 * from establishing shots -> portraits/details -> action/movement -> high-energy -> finale.
 */
function classifyGenericStoryBucket(name = '') {
  const n = String(name || '').toLowerCase();
  if (/opening|title|intro|comedy|hook/.test(n)) return 0;
  if (/drone|aerial|wide|landscape|city|mountain|establishing/.test(n)) return 1;
  if (/detail|close|adjusting|getting\s*ready|car|arch|product|flower|ring/.test(n)) return 2;
  if (/walk|bridge|forest|boat|garden|river|street|corridor|path|travel/.test(n)) return 3;
  if (/stand|smile|bench|stair|courtyard|kiss|embrace|couple|portrait/.test(n)) return 4;
  if (/dance|danc|run|jump|party|jog|sunset|celebrat|crowd|concert/.test(n)) return 5;
  if (/golden|ribbon|heart|finale|outro|closing|end|firework/.test(n)) return 6;
  return 3;
}

/**
 * Builds a REAL AUDIO-BEAT-DRIVEN, MULTI-LAYER (Video 1 + PiP / Double-Exposure / Adjustment Video 2)
 * Cinema Montage synced to librosa BPM, beats, energy sections & drops!
 * Zero hardcoded clip sequences — works dynamically on ANY footage & ANY song!
 */
async function buildBeatSyncedMontageTimeline({
  assets,
  intents,
  audioBeats,
  existingTimeline,
}) {
  const preset = intents.preset;
  const videoAssets = assets.filter((a) => a.kind === 'VIDEO' || a.kind === 'IMAGE');
  const opening = intents.openingClipAsset || null;
  const bodyVideos = opening ? videoAssets.filter((a) => a.id !== opening.id) : [...videoAssets];
  const bgm = intents.targetBgmAsset || null;

  const bpm = Number(audioBeats?.bpm || 120);
  const beatDur = 60 / Math.max(60, Math.min(200, bpm));
  const beatTimes = Array.isArray(audioBeats?.beatTimes) ? audioBeats.beatTimes : [];
  const strongBeats = Array.isArray(audioBeats?.strongBeatTimes) ? audioBeats.strongBeatTimes : beatTimes;
  const dropTimes = Array.isArray(audioBeats?.dropTimes) ? audioBeats.dropTimes : [];
  const sections = Array.isArray(audioBeats?.sections) ? audioBeats.sections : [];

  const vTrackId = 'track_v1';
  const ovTrackId = 'track_v2';
  const capTrackId = 'track_t1';
  const sfxTrackId = 'track_a_sfx';
  const bgmTrackId = 'track_a_bgm';

  const tracks = [
    { id: vTrackId, name: 'Video 1 (Main)', type: 'video', order: 0, muted: false, solo: false, locked: false, hidden: false },
    { id: ovTrackId, name: 'Video 2 (PiP · FX)', type: 'video', order: 1, muted: false, solo: false, locked: false, hidden: false },
    { id: capTrackId, name: 'Graphic 1', type: 'text', order: 2, muted: false, solo: false, locked: false, hidden: false },
    { id: sfxTrackId, name: 'Audio 1 (SFX)', type: 'audio', order: 3, muted: false, solo: false, locked: false, hidden: false },
    { id: bgmTrackId, name: 'Audio 2 (Music)', type: 'audio', order: 4, muted: false, solo: false, locked: false, hidden: false, duckUnderSpeech: false },
  ];

  const [whooshSfx, riserSfx, chimeSfx, impactSfx, popSfx] = await Promise.all([
    ensureProceduralSfxFile('whoosh'),
    ensureProceduralSfxFile('riser'),
    ensureProceduralSfxFile('chime'),
    ensureProceduralSfxFile('impact'),
    ensureProceduralSfxFile('pop'),
  ]);

  const clips = [];
  let cursor = 0;
  let bgmStartSec = 0;

  // 1) Optional Opening Clip (kept unmuted when keepFirstVideoAudioOnly!)
  if (opening) {
    const openDur = Math.max(1, Number(opening.durationSec || 6));
    clips.push({
      id: uid('clip'),
      trackId: vTrackId,
      assetId: opening.id,
      kind: opening.kind === 'IMAGE' ? 'IMAGE' : 'VIDEO',
      name: opening.name,
      mediaUrl: opening.publicUrl,
      thumbnailUrl: opening.thumbnailUrl,
      startSec: 0,
      inSec: 0,
      outSec: Math.round(openDur * 100) / 100,
      durationSec: Math.round(openDur * 100) / 100,
      sourceDurationSec: openDur,
      speed: 1,
      reverse: false,
      freezeFrame: false,
      muted: Boolean(intents.muteAllVideos),
      audioDetached: Boolean(intents.muteAllVideos),
      transform: { scale: 100, posX: 50, posY: 50, rotation: 0, opacity: 100, flipH: false, flipV: false, blendMode: 'normal', crop: { top: 0, right: 0, bottom: 0, left: 0 } },
      filters: {
        brightness: 0, contrast: 5, saturation: 6, exposure: 0, temperature: 3, tint: 0,
        highlights: 0, shadows: 0, sharpness: 6, vignette: 6,
        lut: intents.includeColorGrade ? preset.baseLut : 'none',
        lutIntensity: intents.includeColorGrade ? 0.35 : 0,
      },
      transitionIn: { type: 'none', durationSec: 0, easing: 'ease-out' },
      transitionOut: { type: 'dip_black', durationSec: 0.45, easing: 'ease-in-out' },
      audio: { volume: intents.muteAllVideos ? 0 : 100, fadeInSec: 0.08, fadeOutSec: 0.25, normalize: true, noiseReduction: false },
      keyframes: [],
    });
    cursor = openDur;
    bgmStartSec = Math.max(0, Math.round((openDur - 0.35) * 100) / 100);
  }

  const fullBgmDur = bgm ? Math.max(10, Number(audioBeats?.durationSec || bgm.durationSec || 120)) : 0;
  const overrideCap = preset.targetDurationOverrideSec ? Math.max(20, Number(preset.targetDurationOverrideSec)) : 0;
  const effectiveBgmDur = overrideCap > 0 && fullBgmDur > overrideCap ? overrideCap : fullBgmDur;
  const targetEndSec = effectiveBgmDur > 0
    ? Math.round((bgmStartSec + effectiveBgmDur) * 100) / 100
    : Math.round((cursor + bodyVideos.reduce((s, a) => s + Number(a.durationSec || 4), 0)) * 100) / 100;

  const lyricSegments = bgm?.analysisJson?.lyricMoodSegments || [];
  const usedCounts = new Map();

  // Story-bucket pools so we pull dynamic action shots for drops & calm shots for intros/bridges!
  const sortedBody = [...bodyVideos].sort((a, b) => classifyGenericStoryBucket(a.name) - classifyGenericStoryBucket(b.name));
  const actionPool = sortedBody.filter((a) => classifyGenericStoryBucket(a.name) >= 5);
  const calmPool = sortedBody.filter((a) => classifyGenericStoryBucket(a.name) <= 3);
  const finaleAssets = sortedBody.filter((a) => classifyGenericStoryBucket(a.name) === 6);
  const mainPool = sortedBody.filter((a) => classifyGenericStoryBucket(a.name) !== 6);
  const pool = mainPool.length > 0 ? mainPool : sortedBody;

  let stats = {
    speedRampedCount: 0,
    pipWindowCount: 0,
    splitDualCount: 0,
    doubleExpCount: 0,
    matteFrameCount: 0,
    bwCount: 0,
    adjLayerCount: 0,
    sfxCount: 0,
  };

  // Risers right before every real librosa energy drop!
  if (intents.includeSfx && opening) {
    clips.push({
      id: uid('sfx'),
      trackId: sfxTrackId,
      kind: 'SFX',
      sfxKind: riserSfx.id,
      name: `Song Intro · ${riserSfx.label}`,
      mediaUrl: riserSfx.publicUrl,
      startSec: Math.max(0, Math.round((bgmStartSec - 0.9) * 100) / 100),
      inSec: 0,
      outSec: riserSfx.durationSec,
      durationSec: riserSfx.durationSec,
      audio: { volume: 46, fadeInSec: 0.1, fadeOutSec: 0.25 },
    });
    stats.sfxCount++;
  }
  if (intents.includeSfx) {
    for (const dt of dropTimes.slice(0, 8)) {
      const absDrop = bgmStartSec + dt;
      if (absDrop > cursor + 1.5 && absDrop < targetEndSec - 2) {
        clips.push({
          id: uid('sfx'),
          trackId: sfxTrackId,
          kind: 'SFX',
          sfxKind: riserSfx.id,
          name: `Pre-Drop Riser (${Math.round(absDrop)}s)`,
          mediaUrl: riserSfx.publicUrl,
          startSec: Math.max(0, Math.round((absDrop - riserSfx.durationSec) * 100) / 100),
          inSec: 0,
          outSec: riserSfx.durationSec,
          durationSec: riserSfx.durationSec,
          audio: { volume: 42, fadeInSec: 0.12, fadeOutSec: 0.12 },
        });
        clips.push({
          id: uid('sfx'),
          trackId: sfxTrackId,
          kind: 'SFX',
          sfxKind: impactSfx.id,
          name: `Beat Drop Hit (${Math.round(absDrop)}s)`,
          mediaUrl: impactSfx.publicUrl,
          startSec: Math.round(absDrop * 100) / 100,
          inSec: 0,
          outSec: impactSfx.durationSec,
          durationSec: impactSfx.durationSec,
          audio: { volume: 58, fadeInSec: 0.01, fadeOutSec: 0.2 },
        });
        stats.sfxCount += 2;
      }
    }
  }

  // Place Premiere Adjustment Layer Color-Grade overlays on Video 2 across real musical drop sections!
  if (intents.includeColorGrade) {
    for (const sec of sections) {
      if (sec.kind === 'drop' && sec.end - sec.start >= 4) {
        const st = bgmStartSec + sec.start;
        const dur = Math.min(sec.end - sec.start, Math.max(0, targetEndSec - st));
        if (dur >= 3 && stats.adjLayerCount < 6) {
          clips.push({
            id: uid('adj'),
            trackId: ovTrackId,
            kind: 'ADJUSTMENT',
            name: `Drop Grade · ${preset.altLut.replace('_', ' ')}`,
            startSec: Math.round(st * 100) / 100,
            durationSec: Math.round(dur * 100) / 100,
            inSec: 0,
            outSec: Math.round(dur * 100) / 100,
            transform: { scale: 100, posX: 50, posY: 50, rotation: 0, opacity: 100, flipH: false, flipV: false, blendMode: 'normal', crop: { top: 0, right: 0, bottom: 0, left: 0 } },
            filters: {
              brightness: 3, contrast: 14, saturation: 12, exposure: 2,
              temperature: 6, tint: 0, highlights: 5, shadows: -5,
              sharpness: 16, vignette: 18,
              lut: preset.altLut || 'cinematic',
              lutIntensity: 0.45,
            },
          });
          stats.adjLayerCount++;
        }
      }
    }
  }

  let poolCursor = 0;
  let actionCursor = 0;
  let clipIndex = 0;
  let lastOverlayEnd = 0;
  const finaleReserve = finaleAssets.reduce((s, a) => s + Math.min(Number(a.durationSec || 7.9), 7.5), 0);
  const mainTargetEnd = finaleAssets.length > 0 && (targetEndSec - cursor) > finaleReserve + 20
    ? targetEndSec - finaleReserve
    : targetEndSec;

  while (cursor < mainTargetEnd - 0.5 && pool.length > 0) {
    const songTime = Math.max(0, cursor - bgmStartSec);
    const section = getSectionAtSongTime(sections, songTime);
    const remaining = mainTargetEnd - cursor;

    // Pick footage matched to music energy! (Action/dance clips on drops, scenic/portrait on calm!)
    const isDrop = section.kind === 'drop';
    const isBuild = section.kind === 'build';
    const isCalm = section.kind === 'calm' || section.kind === 'intro' || section.kind === 'outro';

    const lyricSeg = getLyricMoodAtSongTime(lyricSegments, songTime);
    const asset = pickBestAssetForMood(lyricSeg, section.kind, pool, usedCounts, clipIndex) || pool[poolCursor++ % pool.length];
    clipIndex++;

    const rawDur = Math.max(1.5, Number(asset.durationSec || 7.93));

    // Beat-snapped target duration based on real librosa BPM + musical section!
    const beatRange = isDrop ? preset.dropClipBeats : isBuild ? [3, 5] : isCalm ? preset.calmClipBeats : preset.grooveClipBeats;
    const desiredBeats = beatRange[clipIndex % beatRange.length];
    const roughTargetDur = Math.max(1.3, Math.min(isDrop ? 3.8 : 8.2, desiredBeats * beatDur));
    const snappedDur = findNextBeatDuration(
      isDrop ? beatTimes : strongBeats,
      songTime,
      roughTargetDur,
      isDrop ? 1.15 : 2.2,
      isDrop ? 4.4 : 8.8
    );
    const durSec = Math.min(remaining, Math.max(0.9, snappedDur));

    // Real Speed Curve Ramps on Drop & Build sections (fast -> slow-mo -> very fast!)
    let speedCurve = [];
    let avgSpeed = 1.0;
    if (intents.includeSpeedRamps && (isDrop || isBuild || (isCalm && clipIndex % 3 === 0))) {
      speedCurve = buildSpeedCurveForSection(section.kind, preset.speedRampIntensity, clipIndex);
      if (speedCurve.length >= 2) {
        avgSpeed = averageCurveSpeed(speedCurve, 1.0);
        if (isDrop || isBuild) stats.speedRampedCount++;
      }
    } else if (isCalm) {
      avgSpeed = preset.calmSpeedRange[0];
    } else {
      avgSpeed = preset.grooveSpeedRange[clipIndex % 2 === 0 ? 0 : 1];
    }

    // Ensure source outSec stays strictly inside rawDur (avoiding freeze frames!)
    const neededSource = durSec * avgSpeed;
    const inSec = neededSource < rawDur - 0.6 && clipIndex > pool.length
      ? Math.round(Math.min(rawDur - neededSource - 0.2, ((clipIndex * 1.1) % Math.max(0.5, rawDur - neededSource))) * 100) / 100
      : 0;
    const outSec = Math.round(Math.min(rawDur, inSec + neededSource) * 100) / 100;
    const effectiveSpeed = Math.max(0.45, Math.min(2.6, (outSec - inSec) / Math.max(0.4, durSec)));

    // Only apply B&W on emotional/calm moments (or high-energy noir style)
    const useBW = Boolean(
      intents.includeBwMoments &&
      ((preset.bwProbability >= 0.4 && clipIndex % 2 === 0) ||
        (isCalm && clipIndex % 7 === 0) ||
        (isDrop && clipIndex % 13 === 0))
    );
    if (useBW) stats.bwCount++;

    // Editorial Matte Window (Matrix Films / Khanna Photography style — crisp scaled inset, zero face crop!)
    const useMatteFrame = Boolean(
      !isDrop &&
      intents.includePip &&
      preset.matteFrameFreq > 0 &&
      clipIndex % Math.max(5, Math.round(1 / preset.matteFrameFreq)) === 0
    );
    if (useMatteFrame) stats.matteFrameCount++;

    // Gentle face-safe scale (NEVER crop heads/faces!)
    const baseScale = useMatteFrame ? 84 : 100;
    const kbMax = useMatteFrame ? 86 : Math.min(105, preset.maxKenBurnsScale || 104);
    const keyframes = [];
    if (!isDrop) {
      keyframes.push({ id: uid('kf'), timeSec: 0, property: 'scale', value: clipIndex % 2 === 0 ? baseScale : kbMax });
      keyframes.push({ id: uid('kf'), timeSec: Math.round(durSec * 100) / 100, property: 'scale', value: clipIndex % 2 === 0 ? kbMax : baseScale });
    } else {
      // Subtle punch zoom synced to drop beat!
      keyframes.push({ id: uid('kf'), timeSec: 0, property: 'scale', value: 100 });
      keyframes.push({ id: uid('kf'), timeSec: Math.round(durSec * 0.45 * 100) / 100, property: 'scale', value: 106 });
      keyframes.push({ id: uid('kf'), timeSec: Math.round(durSec * 100) / 100, property: 'scale', value: 101 });
    }

    const trList = isDrop ? preset.dropTransitions : isCalm ? preset.calmTransitions : preset.grooveTransitions;
    const trType = clipIndex === 1 ? 'cross_dissolve' : trList[clipIndex % trList.length];
    const trDur = isDrop ? 0.28 : trType === 'dip_black' ? 0.55 : 0.45;

    clips.push({
      id: uid('clip'),
      trackId: vTrackId,
      assetId: asset.id,
      kind: asset.kind === 'IMAGE' ? 'IMAGE' : 'VIDEO',
      name: `${asset.name}${isDrop ? ' ⚡' : ''}${useMatteFrame ? ' [Matte]' : ''}`,
      mediaUrl: asset.publicUrl,
      thumbnailUrl: asset.thumbnailUrl,
      startSec: Math.round(cursor * 100) / 100,
      inSec,
      outSec,
      durationSec: Math.round(durSec * 100) / 100,
      sourceDurationSec: rawDur,
      speed: Math.round(effectiveSpeed * 100) / 100,
      speedCurve: speedCurve.length >= 2 ? speedCurve : undefined,
      opticalFlow: isCalm || (isDrop && speedCurve.length >= 2),
      reverse: false,
      freezeFrame: false,
      muted: true,
      audioDetached: true,
      transform: {
        scale: baseScale,
        posX: 50,
        posY: 50,
        rotation: 0,
        opacity: 100,
        flipH: false,
        flipV: false,
        blendMode: 'normal',
        crop: { top: 0, right: 0, bottom: 0, left: 0 },
      },
      filters: useBW
        ? {
            brightness: 2, contrast: 20, saturation: -100, exposure: 0, temperature: 0,
            tint: 0, highlights: 6, shadows: -8, sharpness: 14, vignette: 24,
            lut: 'bw_noir', lutIntensity: 0.92,
          }
        : {
            brightness: isDrop ? 4 : 2,
            contrast: isDrop ? 13 : 9,
            saturation: isDrop ? 14 : 10,
            exposure: 0,
            temperature: preset.baseLut === 'teal_orange' ? -6 : 8,
            tint: 0,
            highlights: -3,
            shadows: 6,
            sharpness: 12,
            vignette: useMatteFrame ? 6 : 15,
            lut: clipIndex % 2 === 0 ? preset.baseLut : preset.altLut,
            lutIntensity: preset.lutIntensity,
          },
      transitionIn: { type: trType, durationSec: trDur, easing: isDrop ? 'ease-in-out' : 'ease-out' },
      transitionOut: { type: 'none', durationSec: 0, easing: 'ease-out' },
      audio: { volume: 0, fadeInSec: 0, fadeOutSec: 0, normalize: false, noiseReduction: false },
      keyframes,
    });

    // ================= MULTI-LAYER Video 2 COMPOSITING (PiP / Split-Screen / Double-Exposure!) =================
    const canLayerV2 = intents.includePip && cursor >= lastOverlayEnd + 3.5 && durSec >= 2.2 && pool.length >= 3;
    if (canLayerV2) {
      const altAsset = pool[(poolCursor + 5) % pool.length];
      if (altAsset && altAsset.id !== asset.id) {
        const altDur = Math.min(durSec, Number(altAsset.durationSec || durSec));
        const roll = (clipIndex * 37) % 100;

        if (roll < Math.round(preset.pipFrequency * 55)) {
          // Floating Center PiP Window (exact Matrix Films ref2 frame 11 effect!)
          clips.push({
            id: uid('pip'),
            trackId: ovTrackId,
            assetId: altAsset.id,
            kind: 'VIDEO',
            name: `PiP Window · ${altAsset.name}`,
            mediaUrl: altAsset.publicUrl,
            thumbnailUrl: altAsset.thumbnailUrl,
            startSec: Math.round((cursor + 0.15) * 100) / 100,
            inSec: 0,
            outSec: Math.round(Math.max(1.2, altDur - 0.2) * 100) / 100,
            durationSec: Math.round(Math.max(1.2, altDur - 0.2) * 100) / 100,
            sourceDurationSec: Number(altAsset.durationSec || altDur),
            speed: 0.95,
            muted: true,
            audioDetached: true,
            transform: {
              scale: 58, posX: 50, posY: 50, rotation: 0, opacity: 100,
              flipH: false, flipV: false, blendMode: 'normal',
              crop: { top: 0, right: 0, bottom: 0, left: 0 },
            },
            filters: {
              brightness: 4, contrast: 12, saturation: 12, exposure: 0, temperature: 8,
              tint: 0, highlights: 0, shadows: 0, sharpness: 14, vignette: 8,
              lut: preset.baseLut, lutIntensity: 0.55,
            },
            transitionIn: { type: 'cross_dissolve', durationSec: 0.4, easing: 'ease-out' },
            transitionOut: { type: 'cross_dissolve', durationSec: 0.35, easing: 'ease-in' },
            audio: { volume: 0, fadeInSec: 0, fadeOutSec: 0 },
            keyframes: [
              { id: uid('kf'), timeSec: 0, property: 'scale', value: 52 },
              { id: uid('kf'), timeSec: Math.round(Math.max(1.2, altDur - 0.2) * 100) / 100, property: 'scale', value: 62 },
            ],
          });
          lastOverlayEnd = cursor + altDur;
          stats.pipWindowCount++;
        } else if (roll < Math.round((preset.pipFrequency * 55) + (preset.doubleExposureFreq * 100))) {
          // Dreamy Screen-Blend Double-Exposure Overlay (exact ref4 frame 7 & ref2 frame 9!)
          clips.push({
            id: uid('dexp'),
            trackId: ovTrackId,
            assetId: altAsset.id,
            kind: 'VIDEO',
            name: `Double-Exp · ${altAsset.name}`,
            mediaUrl: altAsset.publicUrl,
            thumbnailUrl: altAsset.thumbnailUrl,
            startSec: Math.round(cursor * 100) / 100,
            inSec: 0,
            outSec: Math.round(altDur * 100) / 100,
            durationSec: Math.round(altDur * 100) / 100,
            sourceDurationSec: Number(altAsset.durationSec || altDur),
            speed: 0.85,
            muted: true,
            audioDetached: true,
            transform: {
              scale: 100, posX: 50, posY: 50, rotation: 0, opacity: 38,
              flipH: false, flipV: false, blendMode: 'screen',
              crop: { top: 0, right: 0, bottom: 0, left: 0 },
            },
            filters: {
              brightness: 8, contrast: 16, saturation: -20, exposure: 6, temperature: 12,
              tint: 0, highlights: 10, shadows: -10, sharpness: 6, vignette: 18,
              lut: 'warm_film', lutIntensity: 0.65,
            },
            transitionIn: { type: 'cross_dissolve', durationSec: 0.5, easing: 'ease-out' },
            transitionOut: { type: 'cross_dissolve', durationSec: 0.5, easing: 'ease-in' },
            audio: { volume: 0, fadeInSec: 0, fadeOutSec: 0 },
            keyframes: [],
          });
          lastOverlayEnd = cursor + altDur;
          stats.doubleExpCount++;
        } else if (clipIndex % 6 === 0 && isCalm) {
          // Dual Side-by-Side Split-Screen PiP (exact Matrix Films ref2 frame 2!)
          clips.push({
            id: uid('split'),
            trackId: ovTrackId,
            assetId: altAsset.id,
            kind: 'VIDEO',
            name: `Split-Screen · ${altAsset.name}`,
            mediaUrl: altAsset.publicUrl,
            thumbnailUrl: altAsset.thumbnailUrl,
            startSec: Math.round((cursor + 0.1) * 100) / 100,
            inSec: 0,
            outSec: Math.round(Math.max(1.2, altDur - 0.15) * 100) / 100,
            durationSec: Math.round(Math.max(1.2, altDur - 0.15) * 100) / 100,
            sourceDurationSec: Number(altAsset.durationSec || altDur),
            speed: 0.9,
            muted: true,
            audioDetached: true,
            transform: {
              scale: 46, posX: 74, posY: 50, rotation: 0, opacity: 100,
              flipH: false, flipV: false, blendMode: 'normal',
              crop: { top: 0, right: 0, bottom: 0, left: 0 },
            },
            filters: {
              brightness: 3, contrast: 10, saturation: 10, exposure: 0, temperature: 6,
              tint: 0, highlights: 0, shadows: 0, sharpness: 12, vignette: 10,
              lut: preset.baseLut, lutIntensity: 0.5,
            },
            transitionIn: { type: 'slide', durationSec: 0.4, easing: 'ease-out' },
            transitionOut: { type: 'cross_dissolve', durationSec: 0.35, easing: 'ease-in' },
            audio: { volume: 0, fadeInSec: 0, fadeOutSec: 0 },
            keyframes: [],
          });
          lastOverlayEnd = cursor + altDur;
          stats.splitDualCount++;
        }
      }
    }

    // Contextual Beat-Cut SFX on whip/flash/zoom hits (non-spammy!)
    if (intents.includeSfx && (trType === 'whip_pan' || trType === 'flash' || trType === 'zoom_blur') && stats.sfxCount < 28) {
      const sfxObj = trType === 'flash' ? popSfx : whooshSfx;
      clips.push({
        id: uid('sfx'),
        trackId: sfxTrackId,
        kind: 'SFX',
        sfxKind: sfxObj.id,
        name: `Beat Cut · ${sfxObj.label}`,
        mediaUrl: sfxObj.publicUrl,
        startSec: Math.max(0, Math.round((cursor - 0.14) * 100) / 100),
        inSec: 0,
        outSec: sfxObj.durationSec,
        durationSec: sfxObj.durationSec,
        audio: { volume: isDrop ? 36 : 24, fadeInSec: 0.02, fadeOutSec: 0.1 },
      });
      stats.sfxCount++;
    }

    cursor += durSec;
  }

  // Grand Finale Clips synced to Song Outro
  for (let fi = 0; fi < finaleAssets.length; fi++) {
    const asset = finaleAssets[fi];
    const remaining = Math.max(0.8, targetEndSec - cursor);
    const rawDur = Math.max(1.5, Number(asset.durationSec || 7.93));
    const speed = rawDur > remaining ? Math.min(1.3, rawDur / remaining) : 0.8;
    const durSec = Math.min(remaining, Math.max(1.2, rawDur / speed));
    clips.push({
      id: uid('clip'),
      trackId: vTrackId,
      assetId: asset.id,
      kind: asset.kind === 'IMAGE' ? 'IMAGE' : 'VIDEO',
      name: `${asset.name} (Finale)`,
      mediaUrl: asset.publicUrl,
      thumbnailUrl: asset.thumbnailUrl,
      startSec: Math.round(cursor * 100) / 100,
      inSec: 0,
      outSec: Math.round(Math.min(rawDur, durSec * speed) * 100) / 100,
      durationSec: Math.round(durSec * 100) / 100,
      sourceDurationSec: rawDur,
      speed: Math.round(speed * 100) / 100,
      muted: true,
      audioDetached: true,
      transform: { scale: 100, posX: 50, posY: 50, rotation: 0, opacity: 100, flipH: false, flipV: false, blendMode: 'normal', crop: { top: 0, right: 0, bottom: 0, left: 0 } },
      filters: {
        brightness: 4, contrast: 11, saturation: 13, exposure: 0, temperature: 10,
        tint: 0, highlights: 4, shadows: 4, sharpness: 14, vignette: 16,
        lut: preset.baseLut, lutIntensity: 0.62,
      },
      transitionIn: { type: 'cross_dissolve', durationSec: 0.7, easing: 'ease-out' },
      transitionOut: { type: fi === finaleAssets.length - 1 ? 'dip_black' : 'none', durationSec: fi === finaleAssets.length - 1 ? 1.4 : 0, easing: 'ease-in-out' },
      audio: { volume: 0, fadeInSec: 0, fadeOutSec: 0 },
      keyframes: [{ id: uid('kf'), timeSec: 0, property: 'scale', value: 100 }, { id: uid('kf'), timeSec: Math.round(durSec * 100) / 100, property: 'scale', value: 104 }],
    });
    if (intents.includeSfx && fi === 0) {
      clips.push({
        id: uid('sfx'),
        trackId: sfxTrackId,
        kind: 'SFX',
        sfxKind: chimeSfx.id,
        name: `Finale · ${chimeSfx.label}`,
        mediaUrl: chimeSfx.publicUrl,
        startSec: Math.max(0, Math.round(cursor * 100) / 100),
        inSec: 0,
        outSec: chimeSfx.durationSec,
        durationSec: chimeSfx.durationSec,
        audio: { volume: 42, fadeInSec: 0.04, fadeOutSec: 0.4 },
      });
      stats.sfxCount++;
    }
    cursor += durSec;
  }

  // FULL-LENGTH (or Teaser-capped) Song Track on Audio 2
  if (bgm) {
    clips.push({
      id: uid('bgm'),
      trackId: bgmTrackId,
      assetId: bgm.id,
      kind: 'BGM',
      name: bgm.name,
      mediaUrl: bgm.publicUrl,
      startSec: bgmStartSec,
      inSec: 0,
      outSec: Math.round(effectiveBgmDur * 100) / 100,
      durationSec: Math.round(effectiveBgmDur * 100) / 100,
      sourceDurationSec: fullBgmDur,
      audio: {
        volume: 86,
        fadeInSec: 0.9,
        fadeOutSec: 2.8,
        duckUnderSpeech: false,
        normalize: true,
        noiseReduction: false,
      },
    });
  }

  const finalTimeline = {
    tracks,
    clips,
    settings: {
      ...(existingTimeline?.settings || {}),
      snapToGrid: true,
      autoDucking: false,
      stylePresetId: preset.id,
      detectedBpm: bpm,
    },
  };
  const finalDur = computeTimelineDuration(finalTimeline);
  const vClips = clips.filter((c) => c.trackId === vTrackId);
  const mutedCount = vClips.filter((c) => c.muted).length;

  return {
    timeline: finalTimeline,
    stats,
    changesSummary:
      `[${preset.label} · ${Math.round(bpm)} BPM · ${dropTimes.length} Drop(s)] Built ${fmtMMSS(finalDur)} (${finalDur.toFixed(1)}s) beat-synced multi-layer montage: ` +
      (opening ? `kept audio on "${opening.name}" (${Number(opening.durationSec || 0).toFixed(1)}s), ` : '') +
      `muted ${mutedCount}/${vClips.length} Video 1 clips, full "${bgm?.name || 'Music'}" (${fmtMMSS(fullBgmDur)}), ` +
      `${stats.speedRampedCount} speed-ramp curves (fast→slow→fast), ${stats.pipWindowCount} PiP window(s), ${stats.splitDualCount} split-screen(s), ${stats.doubleExpCount} screen double-exposure(s), ${stats.matteFrameCount} matte frame(s), ${stats.bwCount} B&W shift(s), ${stats.adjLayerCount} Adjustment Layer(s), ${stats.sfxCount} beat SFX cues & 0 duplicate text overlays.`,
  };
}

/**
 * HARD POST-PROCESSOR: Guarantees user-specified mute, remove-text & opening audio rules
 * are physically applied to the saved timeline JSON even after Gemini edits!
 */
function enforceUserIntentsOnTimeline(timeline, intents, prevTextCount = 0) {
  const tracks = Array.isArray(timeline.tracks) ? timeline.tracks : [];
  let clips = Array.isArray(timeline.clips) ? timeline.clips : [];

  const textTrackIds = new Set(tracks.filter((t) => t.type === 'text').map((t) => t.id));
  const videoTrackIds = new Set(tracks.filter((t) => t.type === 'video').map((t) => t.id));

  let removedTextClips = 0;
  if (intents.removeTextOverlays) {
    const before = clips.length;
    clips = clips.filter((c) => !textTrackIds.has(c.trackId) && !['TEXT', 'CAPTION', 'GRAPHIC'].includes(c.kind));
    removedTextClips = before - clips.length;
  }

  let mutedVideoCount = 0;
  let keptAudioClipName = '';
  const mainVideoClips = clips
    .filter((c) => videoTrackIds.has(c.trackId) && c.trackId === 'track_v1' && (c.kind === 'VIDEO' || c.kind === 'IMAGE'))
    .sort((a, b) => (Number(a.startSec) || 0) - (Number(b.startSec) || 0));

  if (intents.keepFirstVideoAudioOnly && mainVideoClips.length > 0) {
    mainVideoClips.forEach((c, idx) => {
      if (idx === 0) {
        c.muted = false;
        c.audioDetached = false;
        c.audio = { ...(c.audio || {}), volume: 100 };
        keptAudioClipName = c.name;
      } else {
        c.muted = true;
        c.audioDetached = true;
        c.audio = { ...(c.audio || {}), volume: 0 };
        mutedVideoCount++;
      }
    });
  } else if (intents.muteAllVideos) {
    mainVideoClips.forEach((c) => {
      c.muted = true;
      c.audioDetached = true;
      c.audio = { ...(c.audio || {}), volume: 0 };
      mutedVideoCount++;
    });
  }

  return {
    timeline: { ...timeline, tracks, clips },
    audit: {
      removedTextClips: removedTextClips + prevTextCount,
      mutedVideoCount,
      keptAudioClipName,
      videoClipCount: mainVideoClips.length,
    },
  };
}

/**
 * Enhances a user's raw /editor prompt using real detected audio beats/drops + chosen style preset
 * + uploaded media count (zero hardcoding, works for ANY video project!).
 */
export async function enhanceProjectEditorPrompt({
  projectId,
  userId,
  prompt = '',
  stylePresetId = '',
}) {
  const project = await prisma.videoProject.findFirst({
    where: { id: projectId, userId },
    include: { mediaAssets: { orderBy: { createdAt: 'asc' } } },
  });
  if (!project) throw new Error('Video project not found.');

  const assets = project.mediaAssets || [];
  const intents = parseEditorPromptIntents(prompt, assets, stylePresetId);
  const audioBeats = intents.targetBgmAsset ? await analyzeAudioBeatsCached(intents.targetBgmAsset) : null;
  const videoCount = assets.filter((a) => a.kind === 'VIDEO' || a.kind === 'IMAGE').length;

  const enhancedPrompt = buildEnhancedEditorPrompt({
    rawPrompt: prompt,
    preset: intents.preset,
    audioBeats,
    videoCount,
    bgmName: intents.targetBgmAsset?.name || '',
    intents,
  });

  return {
    preset: intents.preset,
    audioBeats: audioBeats
      ? {
          bpm: audioBeats.bpm,
          durationSec: audioBeats.durationSec,
          beatCount: audioBeats.beatCount,
          dropTimes: audioBeats.dropTimes,
          sectionCount: audioBeats.sections?.length || 0,
        }
      : null,
    enhancedPrompt,
    presets: EDITOR_STYLE_PRESETS.map((p) => ({
      id: p.id,
      label: p.label,
      shortDesc: p.shortDesc,
      badge: p.badge,
    })),
  };
}

/**
 * Deterministic fallback assembler built 100% from real analyzed audio beats / silences / scenes.
 */
async function buildDeterministicTimeline({ assets, prompt, existingTimeline, intents, audioBeats }) {
  if (intents.isMontageStyle && (intents.targetBgmAsset || intents.preset.id !== 'minimal_documentary')) {
    return buildBeatSyncedMontageTimeline({ assets, intents, audioBeats, existingTimeline });
  }

  const videoAssets = assets.filter((a) => a.kind === 'VIDEO' || a.kind === 'IMAGE');
  const bgmAssets = assets.filter((a) => a.kind === 'BGM' || a.kind === 'AUDIO');

  const vTrackId = 'track_v1';
  const ovTrackId = 'track_v2';
  const capTrackId = 'track_t1';
  const sfxTrackId = 'track_a_sfx';
  const bgmTrackId = 'track_a_bgm';

  const tracks = [
    { id: vTrackId, name: 'Main Video', type: 'video', order: 0, muted: false, solo: false, locked: false, hidden: false },
    { id: ovTrackId, name: 'Video 2 (Overlays)', type: 'video', order: 1, muted: false, solo: false, locked: false, hidden: false },
    { id: capTrackId, name: 'Graphic 1', type: 'text', order: 2, muted: false, solo: false, locked: false, hidden: false },
    { id: sfxTrackId, name: 'SFX & Accents', type: 'audio', order: 3, muted: false, solo: false, locked: false, hidden: false },
    { id: bgmTrackId, name: 'Background Music', type: 'audio', order: 4, muted: false, solo: false, locked: false, hidden: false, duckUnderSpeech: !intents.keepFirstVideoAudioOnly },
  ];

  const clips = [];
  let cursor = 0;
  let totalSilencesTrimmed = 0;
  let totalSecondsRemoved = 0;
  const [whooshSfx] = await Promise.all([ensureProceduralSfxFile('whoosh')]);

  for (let idx = 0; idx < videoAssets.length; idx++) {
    const asset = videoAssets[idx];
    const analysis = asset.analysisJson || {};
    const rawDur = Math.max(1, Number(asset.durationSec || analysis.durationSec || 4));
    totalSilencesTrimmed += (analysis.silences || []).length;
    const segments = Array.isArray(analysis.activeSegments) && analysis.activeSegments.length > 0
      ? analysis.activeSegments
      : [{ start: 0, end: rawDur }];

    for (let sIdx = 0; sIdx < segments.length; sIdx++) {
      const seg = segments[sIdx];
      const segDur = Math.max(0.4, (Number(seg.end) || rawDur) - (Number(seg.start) || 0));
      const isHook = clips.filter((c) => c.trackId === vTrackId).length === 0;
      const shouldMute = intents.muteAllVideos || (intents.keepFirstVideoAudioOnly && !isHook);

      clips.push({
        id: uid('clip'),
        trackId: vTrackId,
        assetId: asset.id,
        kind: asset.kind === 'IMAGE' ? 'IMAGE' : 'VIDEO',
        name: asset.name,
        mediaUrl: asset.publicUrl,
        thumbnailUrl: asset.thumbnailUrl,
        startSec: Math.round(cursor * 100) / 100,
        inSec: Math.round((Number(seg.start) || 0) * 100) / 100,
        outSec: Math.round(((Number(seg.start) || 0) + segDur) * 100) / 100,
        durationSec: Math.round(segDur * 100) / 100,
        sourceDurationSec: rawDur,
        speed: 1,
        muted: shouldMute,
        audioDetached: shouldMute,
        transform: { scale: 100, posX: 50, posY: 50, rotation: 0, opacity: 100, flipH: false, flipV: false, blendMode: 'normal', crop: { top: 0, right: 0, bottom: 0, left: 0 } },
        filters: { brightness: 2, contrast: 6, saturation: 6, exposure: 0, temperature: 0, tint: 0, highlights: 0, shadows: 0, sharpness: 10, vignette: 6, lut: intents.preset.baseLut, lutIntensity: intents.preset.lutIntensity },
        transitionIn: { type: isHook ? 'none' : 'cross_dissolve', durationSec: isHook ? 0 : 0.35, easing: 'ease-out' },
        transitionOut: { type: 'none', durationSec: 0, easing: 'ease-out' },
        audio: { volume: shouldMute ? 0 : 100, fadeInSec: 0.05, fadeOutSec: 0.05, normalize: !shouldMute, noiseReduction: !shouldMute },
        keyframes: [],
      });

      if (!isHook && intents.includeSfx) {
        clips.push({
          id: uid('sfx'),
          trackId: sfxTrackId,
          kind: 'SFX',
          sfxKind: 'whoosh',
          name: whooshSfx.label,
          mediaUrl: whooshSfx.publicUrl,
          startSec: Math.max(0, Math.round((cursor - 0.12) * 100) / 100),
          inSec: 0,
          outSec: whooshSfx.durationSec,
          durationSec: whooshSfx.durationSec,
          audio: { volume: 36, fadeInSec: 0.02, fadeOutSec: 0.06 },
        });
      }

      if (!intents.removeTextOverlays) {
        clips.push(...buildWordCaptionsForSegment({
          words: analysis.words || [],
          inSec: Number(seg.start) || 0,
          outSec: (Number(seg.start) || 0) + segDur,
          timelineStartSec: cursor,
          speed: 1,
          trackId: capTrackId,
        }));
      }
      cursor += segDur;
    }
    const usedDur = segments.reduce((s, seg) => s + Math.max(0, seg.end - seg.start), 0);
    totalSecondsRemoved += Math.max(0, rawDur - usedDur);
  }

  if (bgmAssets.length > 0 && cursor > 0.5) {
    const bgm = intents.targetBgmAsset || bgmAssets[0];
    const bgmDur = intents.useFullAudioDuration
      ? Math.max(1, Number(bgm.durationSec || cursor))
      : Math.min(cursor, Math.max(1, Number(bgm.durationSec || cursor)));
    clips.push({
      id: uid('bgm'),
      trackId: bgmTrackId,
      assetId: bgm.id,
      kind: 'BGM',
      name: bgm.name,
      mediaUrl: bgm.publicUrl,
      startSec: 0,
      inSec: 0,
      outSec: Math.round(bgmDur * 100) / 100,
      durationSec: Math.round(bgmDur * 100) / 100,
      sourceDurationSec: Number(bgm.durationSec || bgmDur),
      audio: { volume: 38, fadeInSec: 0.6, fadeOutSec: 1.2, duckUnderSpeech: true },
    });
  }

  const finalDur = computeTimelineDuration({ clips });
  return {
    timeline: { tracks, clips, settings: { ...(existingTimeline?.settings || {}), snapToGrid: true, autoDucking: true } },
    changesSummary: `Analyzed ${assets.length} asset(s), trimmed ${totalSilencesTrimmed} silence(s) (~${totalSecondsRemoved.toFixed(1)}s removed), arranged ${clips.filter((c) => c.trackId === vTrackId).length} clean cuts (${finalDur.toFixed(1)}s).`,
  };
}

/**
 * Execute Autonomous AI Auto-Edit on ANY VideoProject (wedding, travel, gym, talking-head, product!).
 */
export async function runAutonomousAiVideoEdit({
  projectId,
  userId,
  prompt = 'Create a dynamic beat-synced edit honoring my audio track, transitions, color grading & pacing.',
  stylePresetId = '',
}) {
  const project = await prisma.videoProject.findFirst({
    where: { id: projectId, userId },
    include: { mediaAssets: { orderBy: { createdAt: 'asc' } } },
  });
  if (!project) throw new Error('Video project not found.');

  const timelineAssetIds = (project.timelineJson?.clips || []).map((c) => c.assetId).filter(Boolean);
  const extraAssets = timelineAssetIds.length
    ? await prisma.mediaAsset.findMany({ where: { userId, id: { in: timelineAssetIds } } })
    : [];

  const assetById = new Map();
  for (const a of [...project.mediaAssets, ...extraAssets]) assetById.set(a.id, a);
  const assets = [...assetById.values()];
  if (assets.length === 0) {
    throw new Error('Upload at least one video or audio clip to this project before running AI Auto-Edit.');
  }

  // Ensure media intelligence is cached (skip expensive re-scan if already analyzed!)
  const analyzedAssets = [];
  for (const asset of assets) {
    let analysis = asset.analysisJson;
    if (!analysis || !analysis.analyzedAt) {
      analysis = await analyzeMediaIntelligence(asset.filePath, {
        durationSec: asset.durationSec,
        width: asset.width,
        height: asset.height,
        fps: asset.fps,
        hasAudio: asset.hasAudio,
        hasVideo: asset.kind === 'VIDEO' || asset.kind === 'IMAGE',
      });
      await prisma.mediaAsset.update({ where: { id: asset.id }, data: { analysisJson: analysis } });
    }
    analyzedAssets.push({ ...asset, analysisJson: analysis });
  }

  const beforeTimeline = project.timelineJson || { tracks: [], clips: [] };
  const prevTextCount = (beforeTimeline.clips || []).filter((c) =>
    ['TEXT', 'CAPTION', 'GRAPHIC'].includes(c.kind) || c.trackId === 'track_t1'
  ).length;

  // Parse hard intents & resolve reference-informed style preset
  const intents = parseEditorPromptIntents(prompt, analyzedAssets, stylePresetId);

  // REAL librosa beat/tempo/drop/section analysis + Gemini audio lyric/mood transcription!
  const audioBeats = intents.targetBgmAsset
    ? await analyzeAudioBeatsCached(intents.targetBgmAsset)
    : null;
  const lyricSegments = intents.targetBgmAsset
    ? await analyzeAudioLyricsAndMoodCached(intents.targetBgmAsset)
    : null;

  // Build real audio-synced multi-layer timeline!
  const result = await buildDeterministicTimeline({
    assets: analyzedAssets,
    prompt,
    existingTimeline: beforeTimeline,
    intents,
    audioBeats,
  });

  // Hard enforcement gate (mute rest, remove duplicate text, opening audio)
  const enforced = enforceUserIntentsOnTimeline(result.timeline, intents, prevTextCount);
  const finalTimeline = enforced.timeline;
  const durationSec = computeTimelineDuration(finalTimeline);

  const analysisSummary = {
    assetsAnalyzed: analyzedAssets.length,
    stylePreset: intents.preset.id,
    detectedBpm: audioBeats?.bpm || null,
    detectedDrops: audioBeats?.dropTimes || [],
    lyricMoodSegmentsCount: Array.isArray(lyricSegments) ? lyricSegments.length : 0,
    lyricMoodPreview: Array.isArray(lyricSegments) ? lyricSegments.slice(0, 6) : [],
    finalDurationSec: durationSec,
    clipsPlaced: finalTimeline.clips.length,
    intentsApplied: {
      keepFirstVideoAudioOnly: intents.keepFirstVideoAudioOnly,
      removeTextOverlays: intents.removeTextOverlays,
      useFullAudioDuration: intents.useFullAudioDuration,
      mutedVideoClips: enforced.audit.mutedVideoCount,
      removedTextClips: enforced.audit.removedTextClips,
      bgmUsed: intents.targetBgmAsset?.name || null,
    },
    ...(result.stats || {}),
  };

  const [updatedProject, historyEntry] = await Promise.all([
    prisma.videoProject.update({
      where: { id: projectId },
      data: { timelineJson: finalTimeline, durationSec, status: 'AI_EDITED' },
    }),
    prisma.aiEditHistory.create({
      data: {
        userId,
        projectId,
        prompt,
        skillId: 'ai_video_editor',
        analysisSummary,
        changesSummary: result.changesSummary,
        beforeTimelineJson: beforeTimeline,
        afterTimelineJson: finalTimeline,
      },
    }),
  ]);

  return {
    project: updatedProject,
    historyEntry,
    analysisSummary,
    changesSummary: result.changesSummary,
  };
}
