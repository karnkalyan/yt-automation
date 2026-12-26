import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { execFile } from 'child_process';
import { promisify } from 'util';
import { GoogleGenAI } from '@google/genai';
import { env } from '../config/env.js';
import { logger } from '../utils/logger.js';

const execFileAsync = promisify(execFile);
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

export const EDITOR_UPLOAD_DIR = path.resolve(__dirname, '../../uploads/editor');
export const EDITOR_THUMB_DIR = path.resolve(__dirname, '../../uploads/editor/thumbs');
export const EDITOR_SFX_DIR = path.resolve(__dirname, '../../uploads/editor/sfx');
export const EDITOR_EXPORT_DIR = path.resolve(__dirname, '../../uploads/exports');

for (const d of [EDITOR_UPLOAD_DIR, EDITOR_THUMB_DIR, EDITOR_SFX_DIR, EDITOR_EXPORT_DIR]) {
  fs.mkdirSync(d, { recursive: true });
}

const FFMPEG_BIN = process.platform === 'win32' ? 'ffmpeg.exe' : 'ffmpeg';
const FFPROBE_BIN = process.platform === 'win32' ? 'ffprobe.exe' : 'ffprobe';

export function getFfmpegBin() {
  return FFMPEG_BIN;
}

/**
 * Probe exact media metadata using ffprobe (zero hardcoding).
 */
export async function probeMediaFile(filePath) {
  const { stdout } = await execFileAsync(
    FFPROBE_BIN,
    [
      '-v', 'quiet',
      '-print_format', 'json',
      '-show_format',
      '-show_streams',
      filePath,
    ],
    { timeout: 30000, maxBuffer: 8 * 1024 * 1024 }
  );

  const info = JSON.parse(stdout || '{}');
  const streams = Array.isArray(info.streams) ? info.streams : [];
  const vStream = streams.find((s) => s.codec_type === 'video');
  const aStream = streams.find((s) => s.codec_type === 'audio');
  const fmt = info.format || {};

  let fps = 30;
  if (vStream?.avg_frame_rate && vStream.avg_frame_rate !== '0/0') {
    const [num, den] = String(vStream.avg_frame_rate).split('/').map(Number);
    if (num > 0 && den > 0) fps = Math.round((num / den) * 100) / 100;
  }

  const durationSec = Number(fmt.duration || vStream?.duration || aStream?.duration || 0) || 0;
  const stat = fs.existsSync(filePath) ? fs.statSync(filePath) : { size: 0 };

  return {
    durationSec: Math.round(durationSec * 1000) / 1000,
    width: Number(vStream?.width || 0),
    height: Number(vStream?.height || 0),
    fps: Math.min(120, Math.max(1, fps)),
    hasAudio: Boolean(aStream),
    hasVideo: Boolean(vStream),
    sizeBytes: stat.size || Number(fmt.size || 0),
    codec: vStream?.codec_name || aStream?.codec_name || 'unknown',
  };
}

/**
 * Extract a JPEG thumbnail at a real timestamp from a video or image.
 */
export async function generateThumbnail(filePath, outFileName, timestampSec = 0.5) {
  const outPath = path.join(EDITOR_THUMB_DIR, outFileName);
  try {
    await execFileAsync(
      FFMPEG_BIN,
      [
        '-y',
        '-ss', String(Math.max(0, Number(timestampSec) || 0)),
        '-i', filePath,
        '-frames:v', '1',
        '-vf', 'scale=480:-2',
        '-q:v', '4',
        outPath,
      ],
      { timeout: 25000, maxBuffer: 4 * 1024 * 1024 }
    );
    if (fs.existsSync(outPath)) {
      return { filePath: outPath, publicUrl: `/uploads/editor/thumbs/${outFileName}` };
    }
  } catch (err) {
    logger.warn(`Thumbnail extraction fallback for ${filePath}: ${err.message}`);
  }
  return null;
}

/**
 * Extract real audio waveform peak amplitudes [0..1] via FFmpeg PCM downsampling.
 */
export async function extractAudioWaveform(filePath, bars = 96) {
  try {
    const { stdout } = await execFileAsync(
      FFMPEG_BIN,
      [
        '-v', 'error',
        '-i', filePath,
        '-vn',
        '-ac', '1',
        '-ar', '4000',
        '-f', 's16le',
        'pipe:1',
      ],
      { timeout: 30000, maxBuffer: 32 * 1024 * 1024, encoding: 'buffer' }
    );

    const buf = Buffer.isBuffer(stdout) ? stdout : Buffer.from(stdout || '');
    const sampleCount = Math.floor(buf.length / 2);
    if (sampleCount < 4) return Array(bars).fill(0.05);

    const step = Math.max(1, Math.floor(sampleCount / bars));
    const peaks = [];
    let maxPeak = 0.0001;

    for (let i = 0; i < bars; i++) {
      const start = i * step;
      const end = Math.min(sampleCount, start + step);
      let sumSq = 0;
      let count = 0;
      for (let j = start; j < end; j++) {
        const val = buf.readInt16LE(j * 2) / 32768;
        sumSq += val * val;
        count++;
      }
      const rms = count > 0 ? Math.sqrt(sumSq / count) : 0;
      if (rms > maxPeak) maxPeak = rms;
      peaks.push(rms);
    }

    return peaks.map((p) => Math.max(0.04, Math.min(1, Math.round((p / maxPeak) * 100) / 100)));
  } catch {
    return Array(bars).fill(0.05);
  }
}

/**
 * Detect exact silence intervals using FFmpeg silencedetect filter.
 */
export async function detectSilences(filePath, { noiseDb = -30, minDurationSec = 0.45 } = {}) {
  try {
    const { stderr } = await execFileAsync(
      FFMPEG_BIN,
      [
        '-i', filePath,
        '-af', `silencedetect=noise=${noiseDb}dB:d=${minDurationSec}`,
        '-f', 'null',
        '-',
      ],
      { timeout: 60000, maxBuffer: 12 * 1024 * 1024 }
    );

    const text = String(stderr || '');
    const silences = [];
    let currentStart = null;
    for (const line of text.split(/\r?\n/)) {
      const mStart = line.match(/silence_start:\s*([0-9.]+)/);
      if (mStart) {
        currentStart = parseFloat(mStart[1]);
      }
      const mEnd = line.match(/silence_end:\s*([0-9.]+)\s*\|\s*silence_duration:\s*([0-9.]+)/);
      if (mEnd && currentStart !== null) {
        silences.push({
          start: Math.round(currentStart * 100) / 100,
          end: Math.round(parseFloat(mEnd[1]) * 100) / 100,
          duration: Math.round(parseFloat(mEnd[2]) * 100) / 100,
        });
        currentStart = null;
      }
    }
    return silences;
  } catch {
    return [];
  }
}

/**
 * Detect exact visual scene changes using FFmpeg scene score threshold.
 */
export async function detectSceneChanges(filePath, threshold = 0.25) {
  try {
    const { stderr } = await execFileAsync(
      FFMPEG_BIN,
      [
        '-i', filePath,
        '-vf', `select='gt(scene,${threshold})',showinfo`,
        '-f', 'null',
        '-',
      ],
      { timeout: 60000, maxBuffer: 12 * 1024 * 1024 }
    );

    const cuts = [];
    for (const line of String(stderr || '').split(/\r?\n/)) {
      const m = line.match(/pts_time:([0-9.]+)/);
      if (m) {
        const t = Math.round(parseFloat(m[1]) * 100) / 100;
        if (cuts.length === 0 || t - cuts[cuts.length - 1] >= 0.4) {
          cuts.push(t);
        }
      }
    }
    return cuts.slice(0, 60);
  } catch {
    return [];
  }
}

/**
 * Sample N real visual keyframes from a video as base64 JPEGs for multimodal visual intelligence.
 */
export async function extractSampleKeyframesBase64(filePath, durationSec, count = 4) {
  const frames = [];
  const safeDur = Math.max(0.5, Number(durationSec) || 1);
  const tmpId = `kf_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;

  for (let i = 0; i < count; i++) {
    const ts = Math.min(safeDur - 0.1, Math.max(0.1, ((i + 0.5) / count) * safeDur));
    const tmpOut = path.join(EDITOR_THUMB_DIR, `${tmpId}_${i}.jpg`);
    try {
      await execFileAsync(
        FFMPEG_BIN,
        [
          '-y',
          '-ss', String(ts.toFixed(2)),
          '-i', filePath,
          '-frames:v', '1',
          '-vf', 'scale=512:-2',
          '-q:v', '6',
          tmpOut,
        ],
        { timeout: 15000 }
      );
      if (fs.existsSync(tmpOut)) {
        const data = fs.readFileSync(tmpOut).toString('base64');
        frames.push({ timestampSec: Math.round(ts * 100) / 100, mimeType: 'image/jpeg', data });
        fs.unlinkSync(tmpOut);
      }
    } catch {
      if (fs.existsSync(tmpOut)) fs.unlinkSync(tmpOut);
    }
  }
  return frames;
}

/**
 * Extract compact 16kHz mono MP3 audio for speech-to-text transcription (capped at ~180s for speed).
 */
async function extractAudioForTranscription(filePath, maxSec = 180) {
  const tmpMp3 = path.join(EDITOR_THUMB_DIR, `stt_${Date.now()}_${Math.random().toString(36).slice(2, 7)}.mp3`);
  try {
    await execFileAsync(
      FFMPEG_BIN,
      [
        '-y',
        '-i', filePath,
        '-t', String(maxSec),
        '-vn',
        '-ac', '1',
        '-ar', '16000',
        '-b:a', '48k',
        tmpMp3,
      ],
      { timeout: 45000 }
    );
    if (fs.existsSync(tmpMp3)) {
      const stat = fs.statSync(tmpMp3);
      if (stat.size > 0 && stat.size < 14 * 1024 * 1024) {
        const b64 = fs.readFileSync(tmpMp3).toString('base64');
        fs.unlinkSync(tmpMp3);
        return b64;
      }
      fs.unlinkSync(tmpMp3);
    }
  } catch {
    if (fs.existsSync(tmpMp3)) fs.unlinkSync(tmpMp3);
  }
  return null;
}

/**
 * Run full local FFmpeg + Gemini multimodal audio/visual analysis on an uploaded clip.
 * Zero paid voice APIs, zero hardcoded transcripts.
 */
export async function analyzeMediaIntelligence(filePath, meta = {}) {
  const probed = meta.durationSec ? meta : await probeMediaFile(filePath);
  const durationSec = Math.max(0.1, Number(probed.durationSec || 0));
  const hasAudio = Boolean(probed.hasAudio);
  const hasVideo = Boolean(probed.hasVideo);

  const [silences, sceneChanges] = await Promise.all([
    hasAudio ? detectSilences(filePath) : Promise.resolve([]),
    hasVideo ? detectSceneChanges(filePath) : Promise.resolve([]),
  ]);

  // Compute active non-silent speech/action windows from real silences
  const activeSegments = [];
  let cursor = 0;
  for (const s of silences) {
    if (s.start - cursor >= 0.25) {
      activeSegments.push({
        start: Math.round(cursor * 100) / 100,
        end: Math.round(s.start * 100) / 100,
      });
    }
    cursor = Math.max(cursor, s.end);
  }
  if (durationSec - cursor >= 0.25) {
    activeSegments.push({
      start: Math.round(cursor * 100) / 100,
      end: Math.round(durationSec * 100) / 100,
    });
  }
  if (activeSegments.length === 0) {
    activeSegments.push({ start: 0, end: Math.round(durationSec * 100) / 100 });
  }

  let transcript = '';
  let words = [];
  let visualSummary = '';
  let keyMoments = [];
  let detectedLanguage = 'en';
  let fillers = [];

  if (env.geminiApiKey) {
    try {
      const ai = new GoogleGenAI({ apiKey: env.geminiApiKey });
      const parts = [];

      const [audioB64, frames] = await Promise.all([
        hasAudio ? extractAudioForTranscription(filePath, Math.min(180, Math.ceil(durationSec) + 2)) : Promise.resolve(null),
        hasVideo ? extractSampleKeyframesBase64(filePath, durationSec, 4) : Promise.resolve([]),
      ]);

      if (audioB64) {
        parts.push({ inlineData: { mimeType: 'audio/mp3', data: audioB64 } });
      }
      for (const f of frames) {
        parts.push({ inlineData: { mimeType: f.mimeType, data: f.data } });
      }

      if (parts.length > 0) {
        parts.push({
          text: `Analyze this real uploaded media clip (duration: ${durationSec.toFixed(2)}s, hasAudio: ${hasAudio}, hasVideo: ${hasVideo}, detected silences: ${JSON.stringify(silences.slice(0, 15))}, scene changes: ${JSON.stringify(sceneChanges.slice(0, 15))}).
Return STRICT JSON ONLY with this schema:
{
  "language": "en or hi or etc",
  "visualSummary": "concise factual description of what is actually shown on screen",
  "transcript": "verbatim spoken transcript from the audio (empty string if no speech)",
  "words": [{"word": "string", "start": 0.0, "end": 0.4}],
  "fillers": [{"text": "um/uh/long stumble", "start": 1.2, "end": 1.6}],
  "keyMoments": [{"start": 0.0, "end": 3.0, "label": "hook/reveal/cta/peak", "energy": 0.9, "reason": "why this moment matters"}]
}
Ensure all timestamps are strictly within [0, ${durationSec.toFixed(2)}]. If there is no speech, return empty transcript and words array.`,
        });

        const resp = await ai.models.generateContent({
          model: env.geminiModel,
          contents: [{ role: 'user', parts }],
          config: { responseMimeType: 'application/json', temperature: 0.2 },
        });

        const raw = resp?.text || '{}';
        const parsed = JSON.parse(raw.replace(/^```json\s*/i, '').replace(/```\s*$/i, '').trim());
        transcript = String(parsed.transcript || '');
        visualSummary = String(parsed.visualSummary || '');
        detectedLanguage = String(parsed.language || 'en');
        words = Array.isArray(parsed.words)
          ? parsed.words
              .map((w) => ({
                word: String(w.word || '').trim(),
                start: Math.max(0, Math.min(durationSec, Number(w.start) || 0)),
                end: Math.max(0, Math.min(durationSec, Number(w.end) || 0)),
              }))
              .filter((w) => w.word && w.end >= w.start)
          : [];
        fillers = Array.isArray(parsed.fillers) ? parsed.fillers : [];
        keyMoments = Array.isArray(parsed.keyMoments) ? parsed.keyMoments : [];
      }
    } catch (err) {
      logger.warn(`Multimodal clip analysis fallback for ${filePath}: ${err.message}`);
    }
  }

  return {
    durationSec,
    width: probed.width || 0,
    height: probed.height || 0,
    fps: probed.fps || 30,
    hasAudio,
    hasVideo,
    silences,
    activeSegments,
    sceneChanges,
    language: detectedLanguage,
    visualSummary,
    transcript,
    words,
    fillers,
    keyMoments,
    analyzedAt: new Date().toISOString(),
  };
}

/**
 * Local procedural FFmpeg sound effects synthesizer (zero external/paid SFX APIs).
 * Produces crisp, real WAV SFX files ready for browser playback & FFmpeg timeline mixing.
 */
const SFX_RECIPES = {
  whoosh: {
    duration: 0.45,
    filter: 'anoisesrc=d=0.45:c=pink:a=0.75,bandpass=f=950:w=650,afade=t=in:st=0:d=0.16,afade=t=out:st=0.22:d=0.23,volume=1.5',
    label: 'Transition Whoosh',
  },
  swoosh: {
    duration: 0.35,
    filter: 'anoisesrc=d=0.35:c=white:a=0.6,bandpass=f=1600:w=900,afade=t=in:st=0:d=0.08,afade=t=out:st=0.16:d=0.19,volume=1.3',
    label: 'Fast Whip Swoosh',
  },
  pop: {
    duration: 0.16,
    filter: "aevalsrc='0.7*sin(2*PI*(240+520*exp(-22*t))*t)*exp(-24*t)':d=0.16:s=44100,afade=t=out:st=0.08:d=0.08",
    label: 'Callout Pop',
  },
  click: {
    duration: 0.08,
    filter: "aevalsrc='0.65*sin(2*PI*1650*t)*exp(-65*t)':d=0.08:s=44100",
    label: 'UI Tactile Click',
  },
  riser: {
    duration: 1.4,
    filter: "aevalsrc='0.45*sin(2*PI*(180+900*pow(t/1.4,2))*t)*(t/1.4)':d=1.4:s=44100,afade=t=in:st=0:d=0.9,afade=t=out:st=1.22:d=0.18",
    label: 'Cinematic Riser',
  },
  impact: {
    duration: 0.65,
    filter: "aevalsrc='0.85*sin(2*PI*(110*exp(-5*t)+38)*t)*exp(-5.5*t)':d=0.65:s=44100,afade=t=out:st=0.35:d=0.3",
    label: 'Sub Bass Impact',
  },
  chime: {
    duration: 0.55,
    filter: "aevalsrc='0.45*sin(2*PI*880*t)*exp(-6*t)+0.3*sin(2*PI*1320*t)*exp(-7*t)':d=0.55:s=44100,afade=t=out:st=0.35:d=0.2",
    label: 'Highlight Chime',
  },
};

export function listSfxLibraryKinds() {
  return Object.entries(SFX_RECIPES).map(([id, r]) => ({
    id,
    label: r.label,
    durationSec: r.duration,
    publicUrl: `/uploads/editor/sfx/sfx_${id}.wav`,
  }));
}

export async function ensureProceduralSfxFile(kind = 'whoosh') {
  const safeKind = SFX_RECIPES[kind] ? kind : 'whoosh';
  const recipe = SFX_RECIPES[safeKind];
  const fileName = `sfx_${safeKind}.wav`;
  const filePath = path.join(EDITOR_SFX_DIR, fileName);

  if (!fs.existsSync(filePath)) {
    await execFileAsync(
      FFMPEG_BIN,
      [
        '-y',
        '-f', 'lavfi',
        '-i', recipe.filter,
        '-ar', '44100',
        '-ac', '2',
        '-c:a', 'pcm_s16le',
        filePath,
      ],
      { timeout: 20000 }
    );
  }

  return {
    id: safeKind,
    label: recipe.label,
    fileName,
    filePath,
    publicUrl: `/uploads/editor/sfx/${fileName}`,
    durationSec: recipe.duration,
  };
}
