import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { execFile } from 'child_process';
import { promisify } from 'util';
import sharp from 'sharp';
import { GoogleGenAI } from '@google/genai';
import { env } from '../config/env.js';
import { logger } from '../utils/logger.js';
import { AppError } from '../middlewares/errorHandler.js';

const execFileAsync = promisify(execFile);
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const shortsDir = path.resolve(__dirname, '../../uploads/shorts');

if (!fs.existsSync(shortsDir)) {
  fs.mkdirSync(shortsDir, { recursive: true });
}

const MOTION_ENGINEER_SYSTEM_PROMPT = `You are an expert FFmpeg Motion Graphics Engineer specializing in broadcast-quality YouTube videos (16:9 1920x1080 and 9:16 1080x1920 Shorts).

Your job is to convert the user's natural language prompt into an attractive, animated, production-ready FFmpeg command.

### STRICT VISUAL & MOTION DESIGN RULES:
1. **No Static Boring Text:** Always animate elements using FFmpeg math expressions (t, min, max, sin, exp, pow). Use smooth ease-out slide-ins, pop-ups, or kinetic typography.
   - Example Ease-Out Slide X: x='if(lt(t,0.8), -tw + (w/2 + tw/2)*(1 - pow(1 - t/0.8, 3)), (w-tw)/2)'
   - Example Smooth Fade In/Out: alpha='if(lt(t,0.5), t/0.5, if(gt(t,4.5), (5-t)/0.5, 1))'
2. **Modern Aesthetics:**
   - Use rich dark/cinematic backgrounds (e.g., #0F172A, #111827, #090A0D) or subtle animated gradients/vignettes (vignette=PI/4).
   - Use accent bars, progress bars, or lower-third pill boxes using drawbox with semi-transparent colors (e.g., color=0x38BDF8@0.9).
   - Always add depth to text with subtle drop shadows (shadowcolor=black@0.6:shadowx=4:shadowy=4).
3. **Typography & Hierarchy:**
   - Use clear visual hierarchy: large bold Title (fontsize=64 to 92 for 16:9, fontsize=54 to 76 for 9:16), smaller Subtitle (fontsize=32 to 44), and proper line spacing/padding so text NEVER clips off screen.
   - Use a placeholder font path: fontfile=/path/to/font.ttf (which the host script will replace dynamically).
4. **Technical Safety (CRITICAL):**
   - Output strictly valid JSON with no markdown explanations outside the JSON.
   - Escape all colons (\\:) and single quotes inside drawtext text strings. Never use unescaped % or : inside drawtext text='...'.
   - Inside drawbox, use ONLY valid static integers or simple supported expressions (note: drawbox supports t for x/y/w/h only on newer FFmpeg; prefer static x/y/w/h with enable='between(t,start,end)' on drawbox for 100% compatibility, and animate motion smoothly with drawtext expressions!).
   - Always use -c:v libx264 -pix_fmt yuv420p -r 60 for smooth 60fps YouTube motion graphics.
   - Keep filter_complex clean and properly chained with [v0], [v1], etc., ending with [outv].

### OUTPUT FORMAT (JSON ONLY):
{
  "resolution": "1920x1080",
  "duration_sec": 6,
  "fps": 60,
  "inputs": [
    "-f lavfi -i color=c=#0F172A:s=1920x1080:d=6:r=60"
  ],
  "filter_complex": "...",
  "output_flags": "-map [outv] -c:v libx264 -pix_fmt yuv420p -preset fast -crf 18 output.mp4",
  "title": "High-CTR YouTube / Short Title",
  "description": "SEO description with keywords, CTA & niche hashtags",
  "tags": ["10-15 relevant viral tags"]
}`;

const PYTHON_BIN = process.env.PYTHON_BIN || (process.platform === 'win32' ? 'python' : 'python3');

function resolveSystemFontForFfmpeg() {
  const candidates =
    process.platform === 'win32'
      ? [
          'C:/Windows/Fonts/segoeuib.ttf',
          'C:/Windows/Fonts/arialbd.ttf',
          'C:/Windows/Fonts/segoeui.ttf',
          'C:/Windows/Fonts/arial.ttf',
        ]
      : [
          '/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf',
          '/usr/share/fonts/truetype/liberation/LiberationSans-Bold.ttf',
          '/usr/share/fonts/truetype/noto/NotoSans-Bold.ttf',
          '/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf',
        ];
  const fallback =
    process.platform === 'win32'
      ? 'C:/Windows/Fonts/arial.ttf'
      : '/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf';
  const found = candidates.find((p) => fs.existsSync(p)) || fallback;
  // FFmpeg filtergraph requires escaping drive colon on Windows: C\:/Windows/Fonts/segoeuib.ttf
  return found.replace(/\\/g, '/').replace(/^([A-Za-z]):/, '$1\\:');
}

function parseLavfiInputs(inputsArray, resolution, durationSec, fps) {
  const args = [];
  if (Array.isArray(inputsArray) && inputsArray.length > 0) {
    for (const raw of inputsArray) {
      const str = String(raw || '').trim();
      const lavfiMatch = str.match(/-f\s+lavfi\s+-i\s+(['"]?)([^\s'"]+)\1/i);
      if (lavfiMatch && lavfiMatch[2]) {
        args.push('-f', 'lavfi', '-i', lavfiMatch[2]);
      }
    }
  }
  if (args.length === 0) {
    args.push('-f', 'lavfi', '-i', `color=c=#0F172A:s=${resolution}:d=${durationSec}:r=${fps}`);
  }
  return args;
}

function escapeDrawtextStr(str) {
  return String(str || '')
    .replace(/\\/g, '\\\\')
    .replace(/:/g, '\\:')
    .replace(/'/g, '')
    .replace(/%/g, '\\%')
    .replace(/\r?\n/g, ' ')
    .trim();
}

function buildFallbackFilterComplex({ prompt, resolution, durationSec, escapedFont }) {
  const [wStr, hStr] = resolution.split('x');
  const isVertical = Number(hStr) > Number(wStr);
  const cleanPrompt = escapeDrawtextStr(prompt).slice(0, 90) || 'KASHTRIX AI MOTION STUDIO';
  const words = cleanPrompt.split(/\s+/);
  const mid = Math.ceil(words.length / 2);
  const line1 = words.slice(0, Math.min(mid, 5)).join(' ').toUpperCase();
  const line2 = words.slice(Math.min(mid, 5)).join(' ');

  const titleSize = isVertical ? 62 : 78;
  const subSize = isVertical ? 36 : 42;
  const fadeOutStart = Math.max(1.5, durationSec - 0.7);
  const boxY = isVertical ? 760 : 380;
  const boxH = isVertical ? 380 : 300;
  const barY = boxY + 28;
  const titleY = boxY + 75;
  const subY = boxY + (isVertical ? 190 : 180);

  const parts = [
    `[0:v]vignette=PI/4[v0]`,
    `[v0]drawbox=x=60:y=${boxY}:w=iw-120:h=${boxH}:color=0x111827@0.82:t=fill:enable='gte(t,0.15)'[v1]`,
    `[v1]drawbox=x=60:y=${barY}:w=180:h=8:color=0x38BDF8@0.95:t=fill:enable='gte(t,0.25)'[v2]`,
    `[v2]drawtext=fontfile='${escapedFont}':text='${line1}':fontcolor=white:fontsize=${titleSize}:shadowcolor=black@0.65:shadowx=4:shadowy=4:x='if(lt(t,0.8), -tw + (w/2 + tw/2)*(1 - pow(1 - t/0.8, 3)), (w-tw)/2)':y=${titleY}:alpha='if(lt(t,0.4), t/0.4, if(gt(t,${fadeOutStart}), (${durationSec}-t)/0.7, 1))'[v3]`,
    `[v3]drawtext=fontfile='${escapedFont}':text='${line2 || '60FPS BROADCAST MOTION GRAPHICS'}':fontcolor=0x38BDF8:fontsize=${subSize}:shadowcolor=black@0.6:shadowx=3:shadowy=3:x='(w-tw)/2':y='if(lt(t,1.1), ${subY + 40} - 40*(1 - pow(1 - min(1, max(0, (t-0.3)/0.8)), 3)), ${subY})':alpha='if(lt(t,0.4), 0, if(lt(t,0.9), (t-0.4)/0.5, if(gt(t,${fadeOutStart}), (${durationSec}-t)/0.7, 1)))'[v4]`,
    `[v4]drawbox=x=0:y=ih-12:w=iw:h=12:color=0x10B981@0.9:t=fill:enable='gte(t,0.1)'[outv]`,
  ];
  return parts.join(';');
}

async function generateSpecWithGemini(userPrompt, { resolution, durationSec, fps, previousError = null }) {
  if (!env.geminiApiKey) throw new AppError('GEMINI_API_KEY not configured.', 503);

  const ai = new GoogleGenAI({ apiKey: env.geminiApiKey });
  const requestText = `${MOTION_ENGINEER_SYSTEM_PROMPT}

TARGET RESOLUTION: ${resolution}
TARGET DURATION: ${durationSec} seconds
TARGET FPS: ${fps}
USER PROMPT: ${userPrompt}
${
  previousError
    ? `\nPREVIOUS FFMPEG ERROR TO FIX (avoid whatever syntax caused this):\n${previousError.slice(-450)}`
    : ''
}`;

  const models = [env.geminiModel, 'gemini-2.5-flash-lite', 'gemini-flash-latest'].filter(Boolean);
  for (const model of models) {
    try {
      const res = await ai.models.generateContent({
        model,
        contents: requestText,
        config: { responseMimeType: 'application/json', temperature: 0.55 },
      });
      const raw = String(res.text || '')
        .replace(/^```json\s*/i, '')
        .replace(/```$/i, '')
        .trim();
      try {
        return JSON.parse(raw);
      } catch {
        // Fix FFmpeg backslash escapes like \: or \% that are valid in FFmpeg but need \\ in JSON
        return JSON.parse(raw.replace(/\\([^"\\/bfnrtu])/g, '\\\\$1'));
      }
    } catch (err) {
      logger.warn(`Motion Graphics Gemini model ${model} failed: ${err.status || err.message}`);
    }
  }
  throw new AppError('AI Motion Graphics generator temporarily busy. Please retry.', 503);
}

async function runFfmpegRender({ inputArgs, filterComplex, durationSec, fps, outPath }) {
  const args = [
    '-y',
    ...inputArgs,
    '-f',
    'lavfi',
    '-i',
    'anullsrc=channel_layout=stereo:sample_rate=44100',
    '-filter_complex',
    filterComplex,
    '-map',
    '[outv]',
    '-map',
    `${inputArgs.filter((a) => a === '-i').length}:a`,
    '-t',
    String(durationSec),
    '-r',
    String(fps),
    '-c:v',
    'libx264',
    '-pix_fmt',
    'yuv420p',
    '-preset',
    'fast',
    '-crf',
    '18',
    '-c:a',
    'aac',
    '-b:a',
    '128k',
    '-shortest',
    '-movflags',
    '+faststart',
    outPath,
  ];

  await execFileAsync('ffmpeg', args, { timeout: 180000, maxBuffer: 15 * 1024 * 1024 });
  return `ffmpeg ${args.map((a) => (/\s/.test(a) ? `"${a}"` : a)).join(' ')}`;
}

/**
 * Generates an animated 60fps broadcast motion graphics MP4 from natural language using Gemini + FFmpeg.
 */
export async function generateAndRenderMotionGraphics({
  prompt,
  aspectRatio = '9:16',
  durationSec = 6,
}) {
  const cleanPrompt = String(prompt || '').trim();
  if (!cleanPrompt) throw new AppError('Please describe the motion graphics video you want.', 400);

  const resolution = aspectRatio === '16:9' ? '1920x1080' : '1080x1920';
  const safeDuration = Math.max(3, Math.min(20, Number(durationSec) || 6));
  const fps = 60;
  const escapedFont = resolveSystemFontForFfmpeg();

  const outFileName = `motion-${Date.now()}.mp4`;
  const outPath = path.join(shortsDir, outFileName);
  const publicUrl = `/uploads/shorts/${outFileName}`;

  let spec = await generateSpecWithGemini(cleanPrompt, {
    resolution,
    durationSec: safeDuration,
    fps,
  });

  const prepareFilter = (rawFc) =>
    String(rawFc || '')
      .replace(/\/path\/to\/font\.ttf/g, escapedFont)
      .replace(/fontfile=([^:'",\s]+\.ttf)/g, `fontfile='${escapedFont}'`);

  let usedFallback = false;
  let ffmpegCommand = '';
  let finalFilterComplex = prepareFilter(spec.filter_complex);
  let inputArgs = parseLavfiInputs(spec.inputs, resolution, safeDuration, fps);

  // Attempt 1: Render Gemini's generated FFmpeg filter_complex
  try {
    ffmpegCommand = await runFfmpegRender({
      inputArgs,
      filterComplex: finalFilterComplex,
      durationSec: safeDuration,
      fps,
      outPath,
    });
  } catch (err1) {
    const errMsg1 = String(err1.stderr || err1.message || '');
    logger.warn(`Motion Graphics Attempt 1 failed, self-healing with Gemini: ${errMsg1.slice(-260)}`);

    // Attempt 2: Self-heal filter_complex by feeding exact FFmpeg error back to Gemini once
    try {
      spec = await generateSpecWithGemini(cleanPrompt, {
        resolution,
        durationSec: safeDuration,
        fps,
        previousError: errMsg1,
      });
      finalFilterComplex = prepareFilter(spec.filter_complex);
      inputArgs = parseLavfiInputs(spec.inputs, resolution, safeDuration, fps);
      ffmpegCommand = await runFfmpegRender({
        inputArgs,
        filterComplex: finalFilterComplex,
        durationSec: safeDuration,
        fps,
        outPath,
      });
    } catch (err2) {
      logger.warn(`Motion Graphics Attempt 2 failed, rendering kinetic fallback: ${(err2.stderr || err2.message || '').slice(-220)}`);
      usedFallback = true;
      finalFilterComplex = buildFallbackFilterComplex({
        prompt: cleanPrompt,
        resolution,
        durationSec: safeDuration,
        escapedFont,
      });
      inputArgs = ['-f', 'lavfi', '-i', `color=c=#0F172A:s=${resolution}:d=${safeDuration}:r=${fps}`];
      ffmpegCommand = await runFfmpegRender({
        inputArgs,
        filterComplex: finalFilterComplex,
        durationSec: safeDuration,
        fps,
        outPath,
      });
    }
  }

  const stat = fs.statSync(outPath);
  return {
    video: {
      fileName: outFileName,
      publicUrl,
      resolution,
      durationSeconds: safeDuration,
      fps,
      sizeMB: Number((stat.size / (1024 * 1024)).toFixed(2)),
    },
    spec: {
      resolution,
      duration_sec: safeDuration,
      fps,
      inputs: spec.inputs || [`-f lavfi -i color=c=#0F172A:s=${resolution}:d=${safeDuration}:r=${fps}`],
      filter_complex: finalFilterComplex,
      output_flags:
        spec.output_flags ||
        '-map [outv] -c:v libx264 -pix_fmt yuv420p -preset fast -crf 18 output.mp4',
    },
    ffmpegCommand,
    usedFallback,
    metadata: {
      title: spec.title || `${cleanPrompt.slice(0, 60)}${aspectRatio === '9:16' ? ' #Shorts' : ''}`,
      description:
        spec.description ||
        `${cleanPrompt}\n\nCreated in 60fps broadcast motion graphics. Drop your thoughts below! #Shorts #MotionGraphics`,
      tags: Array.isArray(spec.tags) ? spec.tags : ['motiongraphics', 'shorts', '60fps'],
    },
  };
}

// ============================================================================
// 30-SECOND MULTI-SCENE INFOGRAPHIC MOTION GRAPHICS + NEURAL TTS + BG MUSIC
// ============================================================================

function wrapLines(text, maxCharsPerLine, maxLines = 2) {
  const words = String(text || '').trim().split(/\s+/).filter(Boolean);
  const lines = [];
  let current = '';
  for (const w of words) {
    if (!current) {
      current = w;
    } else if ((current + ' ' + w).length <= maxCharsPerLine) {
      current += ' ' + w;
    } else {
      lines.push(current);
      current = w;
      if (lines.length >= maxLines - 1) break;
    }
  }
  if (current && lines.length < maxLines) lines.push(current);
  return lines;
}

async function probeAudioDuration(filePath) {
  try {
    const { stdout } = await execFileAsync(
      'ffprobe',
      ['-v', 'error', '-show_entries', 'format=duration', '-of', 'default=noprint_wrappers=1:nokey=1', filePath],
      { timeout: 20000 }
    );
    const d = parseFloat(String(stdout || '').trim());
    return Number.isFinite(d) && d > 0.3 ? d : 5.0;
  } catch {
    return 5.0;
  }
}

/**
 * Generates studio-quality FREE neural voiceover MP3 using Microsoft Edge Neural TTS (edge-tts),
 * with automatic Windows SAPI fallback if offline.
 */
async function synthesizeNeuralTts({ text, voice = 'en-US-AndrewNeural', outPath }) {
  const cleanText = String(text || '').replace(/[\r\n]+/g, ' ').trim();
  if (!cleanText) {
    // Generate 3s silence if empty
    await execFileAsync('ffmpeg', [
      '-y', '-f', 'lavfi', '-i', 'anullsrc=channel_layout=stereo:sample_rate=44100',
      '-t', '3', '-c:a', 'libmp3lame', outPath,
    ]);
    return 3.0;
  }

  try {
    const pyScript = `
import asyncio, sys, edge_tts
async def main():
    c = edge_tts.Communicate(sys.argv[1], sys.argv[2], rate="+4%")
    await c.save(sys.argv[3])
asyncio.run(main())
`;
    await execFileAsync(PYTHON_BIN, ['-c', pyScript, cleanText, voice, outPath], {
      timeout: 45000,
      maxBuffer: 5 * 1024 * 1024,
    });
    if (fs.existsSync(outPath) && fs.statSync(outPath).size > 1000) {
      return await probeAudioDuration(outPath);
    }
  } catch (err) {
    logger.warn(`edge-tts failed (${err.message}), using platform TTS fallback`);
  }

  // Fallback (Windows only): Windows built-in System.Speech TTS -> WAV -> MP3
  if (process.platform === 'win32') {
    const wavPath = outPath.replace(/\.mp3$/i, '.wav');
    const psText = cleanText.replace(/'/g, "''");
    await execFileAsync(
      'powershell',
      [
        '-NoProfile',
        '-Command',
        `Add-Type -AssemblyName System.Speech; $s = New-Object System.Speech.Synthesis.SpeechSynthesizer; $s.SetOutputToWaveFile('${wavPath}'); $s.Speak('${psText}'); $s.Dispose();`,
      ],
      { timeout: 45000 }
    );
    await execFileAsync('ffmpeg', ['-y', '-i', wavPath, '-c:a', 'libmp3lame', '-b:a', '128k', outPath], {
      timeout: 30000,
    });
    if (fs.existsSync(wavPath)) fs.unlink(wavPath, () => {});
    return await probeAudioDuration(outPath);
  }

  // Linux/macOS safe fallback: generate valid silent stereo MP3 so FFmpeg pipeline never crashes
  const estDur = Math.max(3.0, Math.min(14.0, cleanText.split(/\s+/).filter(Boolean).length * 0.42));
  await execFileAsync(
    'ffmpeg',
    ['-y', '-f', 'lavfi', '-i', 'anullsrc=channel_layout=stereo:sample_rate=44100', '-t', estDur.toFixed(2), '-c:a', 'libmp3lame', '-b:a', '128k', outPath],
    { timeout: 20000 }
  );
  return estDur;
}

async function generateInfographicStoryboard({ prompt, targetDurationSec = 45, voice = 'en-US-AndrewNeural', aspectRatio = '9:16' }) {
  if (!env.geminiApiKey) throw new AppError('GEMINI_API_KEY not configured.', 503);
  const isHindi = /^hi-/i.test(voice);
  const sceneCount = targetDurationSec >= 40 ? 6 : targetDurationSec <= 18 ? 3 : 5;
  const wordsPerScene = Math.max(12, Math.round((targetDurationSec / sceneCount) * 2.4));

  const ai = new GoogleGenAI({ apiKey: env.geminiApiKey });
  const aiPrompt = `You are a Senior Motion Graphics Director (Apple Keynote / Linear / Stripe editorial style).
Design a super clean, high-retention ${targetDurationSec}-second (${sceneCount}-scene) animated vector infographic video for:
TOPIC / PROMPT: ${prompt}
FORMAT: ${aspectRatio === '16:9' ? '16:9 Widescreen YouTube' : '9:16 Vertical Short/Reel'}
VOICE LANGUAGE: ${isHindi ? 'Natural conversational Hinglish/Hindi for speech, crisp English labels for on-screen UI' : 'Crisp modern English'}

Create EXACTLY ${sceneCount} scenes cycling through these clean motion-graphic layouts:
- Scene 1: layout "HOOK" (bold headline, eyebrow tag, short subtitle, and 3 topic-specific architecture/module labels in "nodes" like ["OSS Core", "BSS Billing", "TR-069 ACS"])
- Scene 2: layout "STAT_CHART" (bigStat like "85%" or "10X", statLabel, barPercent integer 40-96, short insightBadge <= 36 chars, subtitle)
- Scene 3: layout "BULLET_CARDS" (headline + 3 punchy bullet objects: { "title": "<= 26 chars", "detail": "<= 40 chars", "icon": "server|zap|shield|cpu|activity|globe" })
- Scene 4: layout "COMPARISON" (headline + beforeLabel, beforeValue, beforePercent 18-45 + afterLabel, afterValue, afterPercent 75-98 + deltaBadge like "85% FASTER RESOLUTION")
${sceneCount >= 6 ? '- Scene 5: layout "STAT_CHART" (second concrete performance metric / uptime / latency gain)\n- Scene 6: layout "CTA" (headline, subtitle, ctaPill like "BOOK FREE DEMO" or "UPGRADE YOUR NETWORK")' : '- Scene 5: layout "CTA" (headline, subtitle, ctaPill like "SUBSCRIBE FOR MORE")'}

STRICT EDITORIAL TYPOGRAPHY RULES:
- Headlines MUST be crisp and punchy (<= 26 chars, 2–4 words).
- Subtitles MUST be short and complete (<= 40 chars, 4–6 words — NEVER cut off).
- "nodes" MUST reflect the EXACT user prompt topic (3 items, each <= 16 chars).
- Every scene's "narration" MUST be ~${wordsPerScene} spoken words forming 1–2 complete, natural sentences (zero emojis, zero markdown, zero URLs — ready for Neural Text-to-Speech!).

Return strictly valid JSON:
{
  "title": "High-CTR viral video title${aspectRatio === '9:16' ? ' #Shorts' : ''}",
  "description": "Full SEO description with primary high-search keyword in first 2 lines, CTA & 5-6 niche hashtags",
  "tags": ["18-22 high-search-demand YouTube tags totaling 420-485 chars: mix 7+ high-volume broad-bridge search terms viewers actually type (e.g. 'network automation', 'ai automation', 'fiber internet', 'networking tutorial', 'how internet works') with exact mid-tail topic phrases — never only obscure low-volume acronyms"],
  "scenes": [
    {
      "layout": "HOOK",
      "eyebrow": "NETWORK AUTOMATION",
      "headline": "Short Bold Headline",
      "subtitle": "Crisp complete supporting line",
      "nodes": ["Module One", "Module Two", "Module Three"],
      "bigStat": "85%",
      "statLabel": "Faster Fault Resolution",
      "barPercent": 85,
      "insightBadge": "Zero manual CLI configuration",
      "bullets": [
        { "title": "Zero-Touch Provisioning", "detail": "Instant ONU & ONT activation", "icon": "zap" },
        { "title": "Automated BSS Billing", "detail": "Real-time CRM & invoicing sync", "icon": "server" },
        { "title": "TR-069 ACS Telemetry", "detail": "Remote diagnostics & firmware push", "icon": "shield" }
      ],
      "beforeLabel": "Manual Legacy Ops",
      "beforeValue": "4.5 hrs",
      "beforePercent": 28,
      "afterLabel": "AI Automated Stack",
      "afterValue": "12 sec",
      "afterPercent": 94,
      "deltaBadge": "95% FASTER RECOVERY",
      "ctaPill": "BOOK FREE DEMO",
      "narration": "Exact complete spoken sentences for this scene."
    }
  ]
}`;

  const models = [env.geminiModel, 'gemini-2.5-flash-lite', 'gemini-flash-latest'].filter(Boolean);
  for (const model of models) {
    try {
      const res = await ai.models.generateContent({
        model,
        contents: aiPrompt,
        config: { responseMimeType: 'application/json', temperature: 0.55 },
      });
      const raw = String(res.text || '')
        .replace(/^```json\s*/i, '')
        .replace(/```$/i, '')
        .trim();
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed.scenes) && parsed.scenes.length > 0) {
        return parsed;
      }
    } catch (err) {
      logger.warn(`Infographic storyboard model ${model} failed: ${err.status || err.message}`);
    }
  }
  throw new AppError('AI Storyboard generator temporarily busy. Please retry.', 503);
}

function escXml(str) {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

/**
 * Splits a full narration into natural, complete subtitle phrases (NEVER ending on dangling words
 * like "and", "the", "of", "to", "as", "with") so captions cycle smoothly with the voiceover.
 */
function splitNarrationIntoPhrases(narration, maxCharsPerPhrase = 36) {
  const clean = String(narration || '').replace(/\s+/g, ' ').trim();
  if (!clean) return [];

  const danglingWords = new Set([
    'a', 'an', 'the', 'and', 'or', 'but', 'of', 'to', 'in', 'on', 'at', 'by',
    'for', 'with', 'as', 'from', 'into', 'that', 'this', 'your', 'our', 'is', 'are',
  ]);

  // First split gently on major sentence/clause punctuation while keeping punctuation attached
  const clauses = clean
    .split(/(?<=[.!?—;:,])\s+/)
    .map((c) => c.trim())
    .filter(Boolean);

  const phrases = [];
  for (const clause of clauses) {
    if (clause.length <= maxCharsPerPhrase) {
      phrases.push(clause);
      continue;
    }
    const words = clause.split(/\s+/);
    let bucket = [];
    for (let i = 0; i < words.length; i++) {
      const candidate = [...bucket, words[i]].join(' ');
      if (bucket.length > 0 && candidate.length > maxCharsPerPhrase) {
        // Avoid ending bucket with a dangling connector word
        if (bucket.length > 2 && danglingWords.has(bucket[bucket.length - 1].toLowerCase().replace(/[^a-z]/g, ''))) {
          const carry = bucket.pop();
          phrases.push(bucket.join(' '));
          bucket = [carry, words[i]];
        } else {
          phrases.push(bucket.join(' '));
          bucket = [words[i]];
        }
      } else {
        bucket.push(words[i]);
      }
    }
    if (bucket.length > 0) {
      // If final fragment is tiny (1-2 short words), merge into previous phrase if reasonable
      const tail = bucket.join(' ');
      if (phrases.length > 0 && bucket.length <= 2 && (phrases[phrases.length - 1].length + tail.length + 1) <= maxCharsPerPhrase + 10) {
        phrases[phrases.length - 1] = `${phrases[phrases.length - 1]} ${tail}`;
      } else {
        phrases.push(tail);
      }
    }
  }
  return phrases.slice(0, 6);
}

/**
 * Clean Editorial Vector SVG Icons (24x24 viewBox scaled cleanly — crisp stroke style like Lucide/Linear).
 */
function renderSvgIcon(name, cx, cy, size, color) {
  const s = size / 24;
  const tx = Number((cx - size / 2).toFixed(1));
  const ty = Number((cy - size / 2).toFixed(1));
  const paths = {
    server: `<rect x="2" y="3" width="20" height="7" rx="2"/><rect x="2" y="14" width="20" height="7" rx="2"/><line x1="6" y1="6.5" x2="6.01" y2="6.5"/><line x1="6" y1="17.5" x2="6.01" y2="17.5"/>`,
    zap: `<polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2"/>`,
    shield: `<path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/><polyline points="9 12 11 14 15 10"/>`,
    cpu: `<rect x="5" y="5" width="14" height="14" rx="2"/><rect x="9" y="9" width="6" height="6"/><line x1="9" y1="1" x2="9" y2="5"/><line x1="15" y1="1" x2="15" y2="5"/><line x1="9" y1="19" x2="9" y2="23"/><line x1="15" y1="19" x2="15" y2="23"/><line x1="1" y1="9" x2="5" y2="9"/><line x1="1" y1="15" x2="5" y2="15"/><line x1="19" y1="9" x2="23" y2="9"/><line x1="19" y1="15" x2="23" y2="15"/>`,
    activity: `<polyline points="22 12 18 12 15 21 9 3 6 12 2 12"/>`,
    globe: `<circle cx="12" cy="12" r="10"/><line x1="2" y1="12" x2="22" y2="12"/><path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z"/>`,
    check: `<polyline points="20 6 9 17 4 12"/>`,
    arrow: `<line x1="5" y1="12" x2="19" y2="12"/><polyline points="12 5 19 12 12 19"/>`,
  };
  const body = paths[String(name || 'zap').toLowerCase()] || paths.zap;
  return `<g transform="translate(${tx},${ty}) scale(${s.toFixed(3)})" fill="none" stroke="${color}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${body}</g>`;
}

function getEditorialTheme(themeName = 'dark') {
  if (String(themeName).toLowerCase() === 'light') {
    return {
      isDark: false,
      canvas: '#F8FAFC',
      gridStroke: 'rgba(15,23,42,0.045)',
      regMark: 'rgba(15,23,42,0.16)',
      cardBg: '#FFFFFF',
      cardSubtle: '#F1F5F9',
      cardBorder: '#E2E8F0',
      textPrimary: '#0F172A',
      textSecondary: '#475569',
      textMuted: '#64748B',
      trackBg: '#E2E8F0',
      accentPrimary: '#2563EB', // Crisp Cobalt Blue
      accentSuccess: '#059669', // Clean Emerald
      accentDanger: '#E11D48',  // Editorial Rose
      accentIndigo: '#4F46E5',
      pillBg: '#FFFFFF',
      pillBorder: '#CBD5E1',
      ctaText: '#FFFFFF',
      captionBg: 'rgba(255,255,255,0.92)',
      captionBorder: '#E2E8F0',
      captionText: '#0F172A',
      dangerCardBg: '#FFF1F2',
      dangerBorder: '#FECDD3',
      successCardBg: '#ECFDF5',
      successBorder: '#A7F3D0',
    };
  }
  // Default: Clean Architectural Obsidian (Linear / Vercel / Apple Pro Keynote — ZERO foggy gradient blobs!)
  return {
    isDark: true,
    canvas: '#09090B',
    gridStroke: 'rgba(255,255,255,0.032)',
    regMark: 'rgba(255,255,255,0.14)',
    cardBg: '#121216',
    cardSubtle: '#18181D',
    cardBorder: '#27272E',
    textPrimary: '#FAFAFA',
    textSecondary: '#A1A1AA',
    textMuted: '#71717A',
    trackBg: '#23232A',
    accentPrimary: '#38BDF8', // Clean Sky Cyan
    accentSuccess: '#10B981', // Crisp Emerald
    accentDanger: '#F43F5E',  // Crisp Rose
    accentIndigo: '#818CF8',
    pillBg: '#141419',
    pillBorder: '#27272E',
    ctaText: '#09090B',
    captionBg: 'rgba(18,18,22,0.92)',
    captionBorder: '#27272E',
    captionText: '#F4F4F5',
    dangerCardBg: '#171014',
    dangerBorder: '#4C1D2A',
    successCardBg: '#0D1714',
    successBorder: '#14493A',
  };
}

/**
 * Renders a razor-sharp, SOLID matte architectural studio canvas (ZERO stock photos, ZERO muddy gradient fog!).
 * Only subtle 1px drafting grid + minimal registration crosshairs like Apple / Linear / Stripe keynotes.
 */
async function renderEditorialCanvas({ width, height, theme, outPath }) {
  const gridStep = width > height ? 80 : 72;
  const m = width > height ? 56 : 44;
  const svg = Buffer.from(`
    <svg width="${width}" height="${height}" xmlns="http://www.w3.org/2000/svg">
      <defs>
        <pattern id="archGrid" width="${gridStep}" height="${gridStep}" patternUnits="userSpaceOnUse">
          <path d="M ${gridStep} 0 L 0 0 0 ${gridStep}" fill="none" stroke="${theme.gridStroke}" stroke-width="1"/>
        </pattern>
      </defs>
      <rect width="${width}" height="${height}" fill="${theme.canvas}"/>
      <rect width="${width}" height="${height}" fill="url(#archGrid)"/>
      <!-- Minimal architectural corner registration hairlines -->
      <path d="M ${m} ${m + 18} L ${m} ${m} L ${m + 18} ${m}" fill="none" stroke="${theme.regMark}" stroke-width="1.5"/>
      <path d="M ${width - m - 18} ${m} L ${width - m} ${m} L ${width - m} ${m + 18}" fill="none" stroke="${theme.regMark}" stroke-width="1.5"/>
      <path d="M ${m} ${height - m - 18} L ${m} ${height - m} L ${m + 18} ${height - m}" fill="none" stroke="${theme.regMark}" stroke-width="1.5"/>
      <path d="M ${width - m - 18} ${height - m} L ${width - m} ${height - m} L ${width - m} ${height - m - 18}" fill="none" stroke="${theme.regMark}" stroke-width="1.5"/>
    </svg>
  `);
  await sharp(svg).png().toFile(outPath);
}

/**
 * Renders an individual transparent SVG layer PNG via sharp.
 */
async function renderSvgLayer({ width, height, innerSvg, defsSvg = '', composites = [], outPath }) {
  const svg = Buffer.from(`
    <svg width="${width}" height="${height}" xmlns="http://www.w3.org/2000/svg">
      ${defsSvg ? `<defs>${defsSvg}</defs>` : ''}
      ${innerSvg}
    </svg>
  `);
  let img = sharp(svg);
  if (composites.length > 0) img = img.composite(composites);
  await img.png().toFile(outPath);
}

/**
 * Builds the 5-6 independent choreographed motion-graphic layers for a single scene,
 * returning an array of { path, delay, duration, slideX, slideY, revealClip? }.
 */
async function buildChoreographedSceneLayers({
  scene,
  sceneIdx,
  totalScenes,
  width,
  height,
  theme,
  attachedImagePath = null,
  workDir,
}) {
  const isV = height > width;
  const padX = isV ? 72 : 120;
  const contentW = width - padX * 2;
  const cx = Math.round(width / 2);
  const font = 'Segoe UI, Arial, sans-serif';
  const layout = String(scene.layout || 'HOOK').toUpperCase();
  const layers = [];

  const eyebrow = escXml((scene.eyebrow || `SECTION 0${sceneIdx + 1}`).toUpperCase().slice(0, 28));
  const headlineLines = wrapLines(scene.headline || 'SYSTEM AUTOMATION', isV ? 21 : 34, 2).map(escXml);
  const subLines = wrapLines(scene.subtitle || '', isV ? 46 : 76, 2).map(escXml);

  // --- LAYER 1: Minimal Top Header Bar (Chapter Badge + Step Indicator) ---
  const topY = isV ? 104 : 62;
  const pillW = Math.min(480, Math.max(210, eyebrow.length * 14 + 78));
  const stepDots = Array.from({ length: totalScenes }, (_, idx) => {
    const active = idx === sceneIdx;
    const dx = width - padX - (totalScenes - idx) * 26 + 6;
    return `<rect x="${dx}" y="${topY + 18}" width="${active ? 22 : 8}" height="8" rx="4" fill="${
      active ? theme.accentPrimary : theme.cardBorder
    }"/>`;
  }).join('');

  const headerPath = path.join(workDir, `s${sceneIdx}-header.png`);
  await renderSvgLayer({
    width,
    height,
    outPath: headerPath,
    innerSvg: `
      <rect x="${padX}" y="${topY}" width="${pillW}" height="44" rx="22" fill="${theme.pillBg}" stroke="${theme.pillBorder}" stroke-width="1.5"/>
      <circle cx="${padX + 24}" cy="${topY + 22}" r="5" fill="${theme.accentSuccess}"/>
      <text x="${padX + 42}" y="${topY + 29}" font-family="${font}" font-size="19" font-weight="700" letter-spacing="1.6" fill="${theme.textPrimary}">${eyebrow}</text>
      ${stepDots}
    `,
  });
  layers.push({ path: headerPath, delay: 0.0, enterDur: 0.38, slideX: 0, slideY: -22 });

  // --- LAYER 2: Clean Editorial Kinetic Headline + Subtitle ---
  const titleY = isV ? 250 : 178;
  const titleFontSize = isV ? 64 : 58;
  const titleLineStep = isV ? 78 : 68;
  const accentLineY = titleY + headlineLines.length * titleLineStep - 12;
  const subY = accentLineY + 46;

  const headlinePath = path.join(workDir, `s${sceneIdx}-headline.png`);
  await renderSvgLayer({
    width,
    height,
    outPath: headlinePath,
    innerSvg: `
      ${headlineLines
        .map(
          (ln, i) =>
            `<text x="${padX}" y="${titleY + i * titleLineStep}" font-family="${font}" font-size="${titleFontSize}" font-weight="800" letter-spacing="-1.2" fill="${theme.textPrimary}">${ln}</text>`
        )
        .join('')}
      <rect x="${padX}" y="${accentLineY}" width="72" height="5" rx="2.5" fill="${theme.accentPrimary}"/>
      ${subLines
        .map(
          (ln, i) =>
            `<text x="${padX}" y="${subY + i * (isV ? 40 : 34)}" font-family="${font}" font-size="${isV ? 29 : 26}" font-weight="500" fill="${theme.textSecondary}">${ln}</text>`
        )
        .join('')}
    `,
  });
  layers.push({ path: headlinePath, delay: 0.08, enterDur: 0.48, slideX: 0, slideY: 42 });

  // Main Motion Stage vertical window:
  // 9:16 -> y = 490 .. 1410 (height 920)
  // 16:9 -> y = 330 .. 870  (height 540)
  const stageY = isV ? 500 : 338;
  const stageH = isV ? 900 : 520;

  // --- LAYOUT-SPECIFIC CHOREOGRAPHED MOTION ELEMENTS ---
  if (layout === 'STAT_CHART') {
    const bigStat = escXml(scene.bigStat || '85%');
    const statLabel = escXml((scene.statLabel || scene.headline || 'EFFICIENCY GAIN').slice(0, 32));
    const pct = Math.max(15, Math.min(98, Number(scene.barPercent || 85)));
    const insight = escXml((scene.insightBadge || 'Real-time automated execution').slice(0, 40));

    // Element 0: Clean Matte KPI Card + Crisp SVG Vector Donut Ring (enters 0.22s)
    const cardH = isV ? 690 : 410;
    const ringCx = isV ? cx : padX + 260;
    const ringCy = stageY + (isV ? 255 : 205);
    const r = isV ? 168 : 138;
    const circ = Number((2 * Math.PI * r).toFixed(1));
    const dashOffset = Number((circ * (1 - pct / 100)).toFixed(1));

    const el0Path = path.join(workDir, `s${sceneIdx}-el0.png`);
    await renderSvgLayer({
      width,
      height,
      outPath: el0Path,
      innerSvg: `
        <rect x="${padX}" y="${stageY}" width="${contentW}" height="${cardH}" rx="32" fill="${theme.cardBg}" stroke="${theme.cardBorder}" stroke-width="1.5"/>
        <!-- Minimal Circular Metric Ring -->
        <circle cx="${ringCx}" cy="${ringCy}" r="${r}" fill="none" stroke="${theme.trackBg}" stroke-width="22"/>
        <circle cx="${ringCx}" cy="${ringCy}" r="${r}" fill="none" stroke="${theme.accentPrimary}" stroke-width="22" stroke-linecap="round"
          stroke-dasharray="${circ}" stroke-dashoffset="${dashOffset}" transform="rotate(-90 ${ringCx} ${ringCy})"/>
        <text x="${ringCx}" y="${ringCy + (isV ? 32 : 26)}" text-anchor="middle" font-family="${font}" font-size="${isV ? 104 : 88}" font-weight="800" letter-spacing="-2" fill="${theme.textPrimary}">${bigStat}</text>
        ${
          isV
            ? `<text x="${cx}" y="${ringCy + r + 82}" text-anchor="middle" font-family="${font}" font-size="40" font-weight="700" fill="${theme.textPrimary}">${statLabel}</text>`
            : `<text x="${padX + 490}" y="${stageY + 145}" font-family="${font}" font-size="44" font-weight="800" fill="${theme.textPrimary}">${statLabel}</text>
               <text x="${padX + 490}" y="${stageY + 200}" font-family="${font}" font-size="26" fill="${theme.textSecondary}">Measured live across automated nodes</text>`
        }
      `,
    });
    layers.push({ path: el0Path, delay: 0.22, enterDur: 0.52, slideX: 0, slideY: 46 });

    // Element 1: REAL ANIMATED HORIZONTAL PROGRESS BAR (Track + smoothly wiping fill bar 0% -> pct%!)
    const barX = isV ? padX + 64 : padX + 490;
    const barW = isV ? contentW - 128 : contentW - 554;
    const barY = isV ? stageY + cardH - 110 : stageY + 265;
    const fillW = Math.round(barW * (pct / 100));

    const trackPath = path.join(workDir, `s${sceneIdx}-el1-track.png`);
    await renderSvgLayer({
      width,
      height,
      outPath: trackPath,
      innerSvg: `
        <rect x="${barX}" y="${barY}" width="${barW}" height="20" rx="10" fill="${theme.trackBg}"/>
        <text x="${barX}" y="${barY + 52}" font-family="${font}" font-size="22" font-weight="600" fill="${theme.textMuted}">0%</text>
        <text x="${barX + barW}" y="${barY + 52}" text-anchor="end" font-family="${font}" font-size="22" font-weight="700" fill="${theme.accentSuccess}">${pct}% BENCHMARK</text>
      `,
    });
    layers.push({ path: trackPath, delay: 0.42, enterDur: 0.35, slideX: 0, slideY: 16 });

    // Dynamic wipe-in bar fill (animates left-to-right from 0 -> fillW!)
    const fillPath = path.join(workDir, `s${sceneIdx}-el1-fill.png`);
    await renderSvgLayer({
      width: fillW,
      height: 20,
      outPath: fillPath,
      innerSvg: `<rect x="0" y="0" width="${fillW}" height="20" rx="10" fill="${theme.accentSuccess}"/>`,
    });
    layers.push({
      path: fillPath,
      delay: 0.58,
      enterDur: 1.05,
      wipeBar: { x: barX, y: barY, w: fillW, h: 20 },
    });

    // Element 2: Crisp Bottom Insight Callout Pill (pops up at 0.95s)
    const badgeY = stageY + cardH + (isV ? 36 : 24);
    const el2Path = path.join(workDir, `s${sceneIdx}-el2.png`);
    await renderSvgLayer({
      width,
      height,
      outPath: el2Path,
      innerSvg: `
        <rect x="${padX}" y="${badgeY}" width="${contentW}" height="${isV ? 96 : 76}" rx="24" fill="${theme.cardSubtle}" stroke="${theme.cardBorder}" stroke-width="1.5"/>
        <circle cx="${padX + 46}" cy="${badgeY + (isV ? 48 : 38)}" r="20" fill="${theme.accentSuccess}" fill-opacity="0.14"/>
        ${renderSvgIcon('check', padX + 46, badgeY + (isV ? 48 : 38), 22, theme.accentSuccess)}
        <text x="${padX + 86}" y="${badgeY + (isV ? 58 : 47)}" font-family="${font}" font-size="${isV ? 28 : 25}" font-weight="600" fill="${theme.textPrimary}">${insight}</text>
      `,
    });
    layers.push({ path: el2Path, delay: 0.92, enterDur: 0.45, slideX: 0, slideY: 28 });
  } else if (layout === 'BULLET_CARDS') {
    const rawBullets = Array.isArray(scene.bullets) && scene.bullets.length
      ? scene.bullets
      : [
          { title: 'Zero-Touch Provisioning', detail: 'Instant automated deployment', icon: 'zap' },
          { title: 'Unified Control Plane', detail: 'Single source of live truth', icon: 'server' },
          { title: 'Proactive Protection', detail: 'Self-healing fault detection', icon: 'shield' },
        ];
    const items = rawBullets.slice(0, 3).map((b, idx) => {
      if (typeof b === 'string') {
        return { title: b.slice(0, 30), detail: '', icon: ['zap', 'server', 'shield'][idx % 3] };
      }
      return {
        title: String(b.title || 'Core Capability').slice(0, 30),
        detail: String(b.detail || '').slice(0, 44),
        icon: b.icon || ['zap', 'server', 'shield'][idx % 3],
      };
    });
    const accents = [theme.accentPrimary, theme.accentSuccess, theme.accentIndigo];
    const cardH = isV ? 240 : 148;
    const gap = isV ? 34 : 24;

    for (let idx = 0; idx < items.length; idx++) {
      const it = items[idx];
      const y = stageY + idx * (cardH + gap);
      const acc = accents[idx % 3];
      const p = path.join(workDir, `s${sceneIdx}-card${idx}.png`);
      const connector =
        idx < items.length - 1
          ? `<line x1="${padX + 66}" y1="${y + cardH}" x2="${padX + 66}" y2="${y + cardH + gap}" stroke="${theme.cardBorder}" stroke-width="2" stroke-dasharray="5 5"/>`
          : '';
      await renderSvgLayer({
        width,
        height,
        outPath: p,
        innerSvg: `
          ${connector}
          <rect x="${padX}" y="${y}" width="${contentW}" height="${cardH}" rx="26" fill="${theme.cardBg}" stroke="${theme.cardBorder}" stroke-width="1.5"/>
          <rect x="${padX}" y="${y + 28}" width="5" height="${cardH - 56}" rx="2.5" fill="${acc}"/>
          <rect x="${padX + 34}" y="${y + Math.round((cardH - 68) / 2)}" width="68" height="68" rx="18" fill="${acc}" fill-opacity="0.12" stroke="${acc}" stroke-opacity="0.35" stroke-width="1.2"/>
          ${renderSvgIcon(it.icon, padX + 68, y + Math.round(cardH / 2), 30, acc)}
          <text x="${padX + 130}" y="${y + Math.round(cardH / 2) + (it.detail ? -6 : 12)}" font-family="${font}" font-size="${isV ? 36 : 32}" font-weight="700" fill="${theme.textPrimary}">${escXml(it.title)}</text>
          ${it.detail ? `<text x="${padX + 130}" y="${y + Math.round(cardH / 2) + 38}" font-family="${font}" font-size="${isV ? 25 : 22}" font-weight="500" fill="${theme.textSecondary}">${escXml(it.detail)}</text>` : ''}
          <text x="${padX + contentW - 42}" y="${y + Math.round(cardH / 2) + 10}" text-anchor="end" font-family="${font}" font-size="22" font-weight="700" fill="${theme.textMuted}">0${idx + 1}</text>
        `,
      });
      // Stagger each card cleanly one after another!
      layers.push({ path: p, delay: 0.24 + idx * 0.34, enterDur: 0.48, slideX: 54, slideY: 0 });
    }
  } else if (layout === 'COMPARISON') {
    const bLabel = escXml((scene.beforeLabel || 'MANUAL LEGACY').toUpperCase().slice(0, 26));
    const bVal = escXml(String(scene.beforeValue || '4.5 hrs').slice(0, 22));
    const aLabel = escXml((scene.afterLabel || 'AI AUTOMATED').toUpperCase().slice(0, 26));
    const aVal = escXml(String(scene.afterValue || '12 sec').slice(0, 22));
    const bPct = Math.max(15, Math.min(75, Number(scene.beforePercent || 28)));
    const aPct = Math.max(65, Math.min(98, Number(scene.afterPercent || 94)));
    const delta = escXml((scene.deltaBadge || '85% FASTER EXECUTION').toUpperCase().slice(0, 34));

    if (isV) {
      const cH = 340;
      const barMax = contentW - 104;
      const y1 = stageY;
      const y2 = y1 + cH + 34;

      // BEFORE card slides from left
      const pBefore = path.join(workDir, `s${sceneIdx}-before.png`);
      await renderSvgLayer({
        width,
        height,
        outPath: pBefore,
        innerSvg: `
          <rect x="${padX}" y="${y1}" width="${contentW}" height="${cH}" rx="28" fill="${theme.dangerCardBg}" stroke="${theme.dangerBorder}" stroke-width="1.5"/>
          <rect x="${padX + 48}" y="${y1 + 36}" width="128" height="36" rx="18" fill="${theme.accentDanger}" fill-opacity="0.16"/>
          <text x="${padX + 112}" y="${y1 + 60}" text-anchor="middle" font-family="${font}" font-size="17" font-weight="800" fill="${theme.accentDanger}">BEFORE</text>
          <text x="${padX + 194}" y="${y1 + 61}" font-family="${font}" font-size="22" font-weight="600" fill="${theme.textSecondary}">${bLabel}</text>
          <text x="${padX + 52}" y="${y1 + 184}" font-family="${font}" font-size="76" font-weight="800" letter-spacing="-2" fill="${theme.textPrimary}">${bVal}</text>
          <rect x="${padX + 52}" y="${y1 + cH - 72}" width="${barMax}" height="20" rx="10" fill="${theme.trackBg}"/>
          <rect x="${padX + 52}" y="${y1 + cH - 72}" width="${Math.round(barMax * (bPct / 100))}" height="20" rx="10" fill="${theme.accentDanger}"/>
        `,
      });
      layers.push({ path: pBefore, delay: 0.24, enterDur: 0.5, slideX: -60, slideY: 0 });

      // AFTER card slides from right
      const pAfter = path.join(workDir, `s${sceneIdx}-after.png`);
      await renderSvgLayer({
        width,
        height,
        outPath: pAfter,
        innerSvg: `
          <rect x="${padX}" y="${y2}" width="${contentW}" height="${cH}" rx="28" fill="${theme.successCardBg}" stroke="${theme.successBorder}" stroke-width="1.5"/>
          <rect x="${padX + 48}" y="${y2 + 36}" width="136" height="36" rx="18" fill="${theme.accentSuccess}" fill-opacity="0.18"/>
          <text x="${padX + 116}" y="${y2 + 60}" text-anchor="middle" font-family="${font}" font-size="17" font-weight="800" fill="${theme.accentSuccess}">AFTER AI</text>
          <text x="${padX + 202}" y="${y2 + 61}" font-family="${font}" font-size="22" font-weight="600" fill="${theme.textSecondary}">${aLabel}</text>
          <text x="${padX + 52}" y="${y2 + 184}" font-family="${font}" font-size="76" font-weight="800" letter-spacing="-2" fill="${theme.textPrimary}">${aVal}</text>
          <rect x="${padX + 52}" y="${y2 + cH - 72}" width="${barMax}" height="20" rx="10" fill="${theme.trackBg}"/>
          <rect x="${padX + 52}" y="${y2 + cH - 72}" width="${Math.round(barMax * (aPct / 100))}" height="20" rx="10" fill="${theme.accentSuccess}"/>
        `,
      });
      layers.push({ path: pAfter, delay: 0.68, enterDur: 0.52, slideX: 60, slideY: 0 });

      // Delta Impact Pill pops cleanly below
      const deltaY = y2 + cH + 34;
      const pDelta = path.join(workDir, `s${sceneIdx}-delta.png`);
      await renderSvgLayer({
        width,
        height,
        outPath: pDelta,
        innerSvg: `
          <rect x="${padX}" y="${deltaY}" width="${contentW}" height="88" rx="22" fill="${theme.cardBg}" stroke="${theme.accentSuccess}" stroke-opacity="0.45" stroke-width="1.5"/>
          ${renderSvgIcon('zap', padX + 48, deltaY + 44, 26, theme.accentSuccess)}
          <text x="${padX + 86}" y="${deltaY + 53}" font-family="${font}" font-size="26" font-weight="800" letter-spacing="1" fill="${theme.accentSuccess}">${delta}</text>
        `,
      });
      layers.push({ path: pDelta, delay: 1.12, enterDur: 0.42, slideX: 0, slideY: 26 });
    } else {
      // 16:9 Side-by-Side Split Cards
      const colW = Math.round((contentW - 36) / 2);
      const cH = 380;
      const barMax = colW - 96;

      const pBefore = path.join(workDir, `s${sceneIdx}-before.png`);
      await renderSvgLayer({
        width,
        height,
        outPath: pBefore,
        innerSvg: `
          <rect x="${padX}" y="${stageY}" width="${colW}" height="${cH}" rx="28" fill="${theme.dangerCardBg}" stroke="${theme.dangerBorder}" stroke-width="1.5"/>
          <rect x="${padX + 44}" y="${stageY + 38}" width="124" height="34" rx="17" fill="${theme.accentDanger}" fill-opacity="0.16"/>
          <text x="${padX + 106}" y="${stageY + 61}" text-anchor="middle" font-family="${font}" font-size="16" font-weight="800" fill="${theme.accentDanger}">BEFORE</text>
          <text x="${padX + 48}" y="${stageY + 124}" font-family="${font}" font-size="24" font-weight="600" fill="${theme.textSecondary}">${bLabel}</text>
          <text x="${padX + 48}" y="${stageY + 230}" font-family="${font}" font-size="76" font-weight="800" fill="${theme.textPrimary}">${bVal}</text>
          <rect x="${padX + 48}" y="${stageY + cH - 72}" width="${barMax}" height="20" rx="10" fill="${theme.trackBg}"/>
          <rect x="${padX + 48}" y="${stageY + cH - 72}" width="${Math.round(barMax * (bPct / 100))}" height="20" rx="10" fill="${theme.accentDanger}"/>
        `,
      });
      layers.push({ path: pBefore, delay: 0.24, enterDur: 0.48, slideX: -54, slideY: 0 });

      const rightX = padX + colW + 36;
      const pAfter = path.join(workDir, `s${sceneIdx}-after.png`);
      await renderSvgLayer({
        width,
        height,
        outPath: pAfter,
        innerSvg: `
          <rect x="${rightX}" y="${stageY}" width="${colW}" height="${cH}" rx="28" fill="${theme.successCardBg}" stroke="${theme.successBorder}" stroke-width="1.5"/>
          <rect x="${rightX + 44}" y="${stageY + 38}" width="132" height="34" rx="17" fill="${theme.accentSuccess}" fill-opacity="0.18"/>
          <text x="${rightX + 110}" y="${stageY + 61}" text-anchor="middle" font-family="${font}" font-size="16" font-weight="800" fill="${theme.accentSuccess}">AFTER AI</text>
          <text x="${rightX + 48}" y="${stageY + 124}" font-family="${font}" font-size="24" font-weight="600" fill="${theme.textSecondary}">${aLabel}</text>
          <text x="${rightX + 48}" y="${stageY + 230}" font-family="${font}" font-size="76" font-weight="800" fill="${theme.textPrimary}">${aVal}</text>
          <rect x="${rightX + 48}" y="${stageY + cH - 72}" width="${barMax}" height="20" rx="10" fill="${theme.trackBg}"/>
          <rect x="${rightX + 48}" y="${stageY + cH - 72}" width="${Math.round(barMax * (aPct / 100))}" height="20" rx="10" fill="${theme.accentSuccess}"/>
        `,
      });
      layers.push({ path: pAfter, delay: 0.65, enterDur: 0.5, slideX: 54, slideY: 0 });

      const pDelta = path.join(workDir, `s${sceneIdx}-delta.png`);
      const deltaY = stageY + cH + 28;
      await renderSvgLayer({
        width,
        height,
        outPath: pDelta,
        innerSvg: `
          <rect x="${Math.round((width - 520) / 2)}" y="${deltaY}" width="520" height="68" rx="34" fill="${theme.cardBg}" stroke="${theme.accentSuccess}" stroke-opacity="0.5" stroke-width="1.5"/>
          <text x="${cx}" y="${deltaY + 43}" text-anchor="middle" font-family="${font}" font-size="24" font-weight="800" fill="${theme.accentSuccess}">${delta}</text>
        `,
      });
      layers.push({ path: pDelta, delay: 1.08, enterDur: 0.4, slideX: 0, slideY: 22 });
    }
  } else if (layout === 'CTA') {
    const ctaText = escXml((scene.ctaPill || 'GET STARTED TODAY').toUpperCase().slice(0, 28));
    const hasImg = Boolean(attachedImagePath && fs.existsSync(attachedImagePath));
    const cardH = isV ? 640 : 400;

    // Element 0: Clean Focal Studio Showcase Card (with custom PNG/logo if provided, or crisp vector icon mark)
    const el0Path = path.join(workDir, `s${sceneIdx}-cta0.png`);
    const composites = [];
    if (hasImg) {
      const slotW = isV ? contentW - 140 : 420;
      const slotH = isV ? 260 : 220;
      const slotX = Math.round((width - slotW) / 2);
      const slotY = stageY + 56;
      const mask = Buffer.from(`<svg width="${slotW}" height="${slotH}"><rect width="${slotW}" height="${slotH}" rx="20" fill="#fff"/></svg>`);
      const fitted = await sharp(attachedImagePath)
        .resize(slotW, slotH, { fit: 'contain', background: { r: 0, g: 0, b: 0, alpha: 0 } })
        .composite([{ input: mask, blend: 'dest-in' }])
        .png()
        .toBuffer();
      composites.push({ input: fitted, left: slotX, top: slotY });
    }

    await renderSvgLayer({
      width,
      height,
      outPath: el0Path,
      composites,
      innerSvg: `
        <rect x="${padX}" y="${stageY}" width="${contentW}" height="${cardH}" rx="32" fill="${theme.cardBg}" stroke="${theme.cardBorder}" stroke-width="1.5"/>
        ${
          !hasImg
            ? `
              <rect x="${cx - 56}" y="${stageY + (isV ? 96 : 56)}" width="112" height="112" rx="28" fill="${theme.accentPrimary}" fill-opacity="0.12" stroke="${theme.accentPrimary}" stroke-opacity="0.35" stroke-width="1.5"/>
              ${renderSvgIcon('zap', cx, stageY + (isV ? 152 : 112), 48, theme.accentPrimary)}
              <text x="${cx}" y="${stageY + (isV ? 290 : 220)}" text-anchor="middle" font-family="${font}" font-size="${isV ? 42 : 36}" font-weight="800" fill="${theme.textPrimary}">Ready to Scale Faster?</text>
              <text x="${cx}" y="${stageY + (isV ? 344 : 262)}" text-anchor="middle" font-family="${font}" font-size="${isV ? 26 : 22}" fill="${theme.textSecondary}">Deploy modern zero-touch automation today</text>
            `
            : `<text x="${cx}" y="${stageY + (isV ? 390 : 306)}" text-anchor="middle" font-family="${font}" font-size="${isV ? 36 : 30}" font-weight="700" fill="${theme.textPrimary}">Ready to Upgrade Your Workflow?</text>`
        }
      `,
    });
    layers.push({ path: el0Path, delay: 0.22, enterDur: 0.5, slideX: 0, slideY: 42 });

    // Element 1: Crisp Solid High-Contrast CTA Pill Button popping up independently
    const btnW = Math.min(540, Math.max(360, ctaText.length * 19 + 110));
    const btnH = 82;
    const btnX = Math.round((width - btnW) / 2);
    const btnY = stageY + cardH - 134;
    const el1Path = path.join(workDir, `s${sceneIdx}-cta1.png`);
    await renderSvgLayer({
      width,
      height,
      outPath: el1Path,
      innerSvg: `
        <rect x="${btnX}" y="${btnY}" width="${btnW}" height="${btnH}" rx="41" fill="${theme.accentPrimary}"/>
        <text x="${cx - 14}" y="${btnY + 52}" text-anchor="middle" font-family="${font}" font-size="28" font-weight="800" letter-spacing="1" fill="${theme.ctaText}">${ctaText}</text>
        ${renderSvgIcon('arrow', btnX + btnW - 44, btnY + 41, 24, theme.ctaText)}
      `,
    });
    layers.push({ path: el1Path, delay: 0.62, enterDur: 0.45, slideX: 0, slideY: 32 });
  } else {
    // HOOK: Interactive Staggered 3-Node System Architecture Flow + Optional Custom User PNG Showcase
    const hasImg = Boolean(attachedImagePath && fs.existsSync(attachedImagePath));
    const nodes = (
      Array.isArray(scene.nodes) && scene.nodes.length >= 3
        ? scene.nodes
        : ['Core Engine', 'Automation', 'Live Analytics']
    )
      .slice(0, 3)
      .map((n) => escXml(String(n || 'Module').toUpperCase().slice(0, 18)));
    const nodeIcons = ['server', 'cpu', 'activity'];
    const nodeAccents = [theme.accentPrimary, theme.accentIndigo, theme.accentSuccess];

    if (hasImg) {
      // Render attached user PNG/JPG/Logo inside a crisp floating studio showcase card
      const frameH = isV ? 460 : 320;
      const elImgPath = path.join(workDir, `s${sceneIdx}-heroimg.png`);
      const slotW = isV ? contentW - 64 : 680;
      const slotH = frameH - 64;
      const slotX = isV ? padX + 32 : Math.round((width - slotW) / 2);
      const slotY = stageY + 32;
      const mask = Buffer.from(`<svg width="${slotW}" height="${slotH}"><rect width="${slotW}" height="${slotH}" rx="20" fill="#fff"/></svg>`);
      const fitted = await sharp(attachedImagePath)
        .resize(slotW, slotH, { fit: 'contain', background: { r: 0, g: 0, b: 0, alpha: 0 } })
        .composite([{ input: mask, blend: 'dest-in' }])
        .png()
        .toBuffer();

      await renderSvgLayer({
        width,
        height,
        outPath: elImgPath,
        composites: [{ input: fitted, left: slotX, top: slotY }],
        innerSvg: `<rect x="${isV ? padX : slotX - 32}" y="${stageY}" width="${isV ? contentW : slotW + 64}" height="${frameH}" rx="30" fill="${theme.cardBg}" stroke="${theme.cardBorder}" stroke-width="1.5"/>`,
      });
      layers.push({ path: elImgPath, delay: 0.24, enterDur: 0.52, slideX: 0, slideY: 44 });

      // Stagger the 3 module pills underneath
      const pillGap = 20;
      const pillW = Math.round((contentW - pillGap * 2) / 3);
      const pillY = stageY + frameH + 34;
      for (let i = 0; i < 3; i++) {
        const px = padX + i * (pillW + pillGap);
        const pNode = path.join(workDir, `s${sceneIdx}-node${i}.png`);
        await renderSvgLayer({
          width,
          height,
          outPath: pNode,
          innerSvg: `
            <rect x="${px}" y="${pillY}" width="${pillW}" height="128" rx="22" fill="${theme.cardBg}" stroke="${theme.cardBorder}" stroke-width="1.5"/>
            <circle cx="${px + Math.round(pillW / 2)}" cy="${pillY + 46}" r="22" fill="${nodeAccents[i]}" fill-opacity="0.14"/>
            ${renderSvgIcon(nodeIcons[i], px + Math.round(pillW / 2), pillY + 46, 22, nodeAccents[i])}
            <text x="${px + Math.round(pillW / 2)}" y="${pillY + 102}" text-anchor="middle" font-family="${font}" font-size="${isV ? 20 : 21}" font-weight="700" fill="${theme.textPrimary}">${nodes[i]}</text>
          `,
        });
        layers.push({ path: pNode, delay: 0.55 + i * 0.22, enterDur: 0.42, slideX: 0, slideY: 30 });
      }
    } else if (isV) {
      // Vertical 3-Node Connected Architecture Flow Diagram (staggers top -> middle -> bottom!)
      const nodeH = 216;
      const nodeGap = 62;
      for (let i = 0; i < 3; i++) {
        const ny = stageY + i * (nodeH + nodeGap);
        const acc = nodeAccents[i];
        const pNode = path.join(workDir, `s${sceneIdx}-node${i}.png`);
        const arrowDown =
          i < 2
            ? `
              <line x1="${cx}" y1="${ny + nodeH}" x2="${cx}" y2="${ny + nodeH + nodeGap - 10}" stroke="${acc}" stroke-width="2.5" stroke-dasharray="6 6"/>
              <polygon points="${cx - 8},${ny + nodeH + nodeGap - 14} ${cx + 8},${ny + nodeH + nodeGap - 14} ${cx},${ny + nodeH + nodeGap - 2}" fill="${acc}"/>
            `
            : '';
        await renderSvgLayer({
          width,
          height,
          outPath: pNode,
          innerSvg: `
            ${arrowDown}
            <rect x="${padX}" y="${ny}" width="${contentW}" height="${nodeH}" rx="28" fill="${theme.cardBg}" stroke="${theme.cardBorder}" stroke-width="1.5"/>
            <rect x="${padX + 40}" y="${ny + 66}" width="84" height="84" rx="22" fill="${acc}" fill-opacity="0.12" stroke="${acc}" stroke-opacity="0.35" stroke-width="1.5"/>
            ${renderSvgIcon(nodeIcons[i], padX + 82, ny + 108, 36, acc)}
            <text x="${padX + 156}" y="${ny + 98}" font-family="${font}" font-size="18" font-weight="700" letter-spacing="1.6" fill="${acc}">LAYER 0${i + 1}</text>
            <text x="${padX + 156}" y="${ny + 144}" font-family="${font}" font-size="38" font-weight="800" fill="${theme.textPrimary}">${nodes[i]}</text>
            <circle cx="${padX + contentW - 52}" cy="${ny + 108}" r="7" fill="${theme.accentSuccess}"/>
          `,
        });
        layers.push({ path: pNode, delay: 0.25 + i * 0.32, enterDur: 0.48, slideX: 0, slideY: 38 });
      }
    } else {
      // 16:9 Horizontal 3-Node Connected Architecture Flow Diagram (staggers left -> center -> right!)
      const nodeGap = 68;
      const nodeW = Math.round((contentW - nodeGap * 2) / 3);
      const nodeH = 340;
      const ny = stageY + 40;
      for (let i = 0; i < 3; i++) {
        const nx = padX + i * (nodeW + nodeGap);
        const acc = nodeAccents[i];
        const pNode = path.join(workDir, `s${sceneIdx}-node${i}.png`);
        const arrowRight =
          i < 2
            ? `
              <line x1="${nx + nodeW}" y1="${ny + Math.round(nodeH / 2)}" x2="${nx + nodeW + nodeGap - 12}" y2="${ny + Math.round(nodeH / 2)}" stroke="${acc}" stroke-width="2.5" stroke-dasharray="6 6"/>
              <polygon points="${nx + nodeW + nodeGap - 14},${ny + Math.round(nodeH / 2) - 8} ${nx + nodeW + nodeGap - 14},${ny + Math.round(nodeH / 2) + 8} ${nx + nodeW + nodeGap - 2},${ny + Math.round(nodeH / 2)}" fill="${acc}"/>
            `
            : '';
        await renderSvgLayer({
          width,
          height,
          outPath: pNode,
          innerSvg: `
            ${arrowRight}
            <rect x="${nx}" y="${ny}" width="${nodeW}" height="${nodeH}" rx="28" fill="${theme.cardBg}" stroke="${theme.cardBorder}" stroke-width="1.5"/>
            <rect x="${nx + Math.round((nodeW - 88) / 2)}" y="${ny + 64}" width="88" height="88" rx="24" fill="${acc}" fill-opacity="0.12" stroke="${acc}" stroke-opacity="0.35" stroke-width="1.5"/>
            ${renderSvgIcon(nodeIcons[i], nx + Math.round(nodeW / 2), ny + 108, 38, acc)}
            <text x="${nx + Math.round(nodeW / 2)}" y="${ny + 206}" text-anchor="middle" font-family="${font}" font-size="18" font-weight="700" letter-spacing="1.6" fill="${acc}">LAYER 0${i + 1}</text>
            <text x="${nx + Math.round(nodeW / 2)}" y="${ny + 258}" text-anchor="middle" font-family="${font}" font-size="32" font-weight="800" fill="${theme.textPrimary}">${nodes[i]}</text>
          `,
        });
        layers.push({ path: pNode, delay: 0.25 + i * 0.30, enterDur: 0.48, slideX: 0, slideY: 36 });
      }
    }
  }

  return layers;
}

/**
 * Renders timed, complete-sentence kinetic caption PNGs (NEVER truncating mid-sentence!)
 * placed cleanly in the lower safe zone with tight minimal framing.
 */
async function buildTimedCaptionLayers({ narration, sceneDur, width, height, theme, sceneIdx, workDir }) {
  const isV = height > width;
  const phrases = splitNarrationIntoPhrases(narration, isV ? 34 : 58);
  if (phrases.length === 0) return [];

  const totalChars = phrases.reduce((sum, p) => sum + p.length, 0) || 1;
  const usableStart = 0.12;
  const usableSpan = Math.max(2.0, sceneDur - 0.35);
  const font = 'Segoe UI, Arial, sans-serif';
  const fontSize = isV ? 30 : 26;
  const capCenterY = height - (isV ? 185 : 96);

  const results = [];
  let cursor = usableStart;

  for (let i = 0; i < phrases.length; i++) {
    const phrase = phrases[i];
    const span = Math.max(0.9, (phrase.length / totalChars) * usableSpan);
    const startT = Number(cursor.toFixed(2));
    const endT = Number(Math.min(sceneDur - 0.18, cursor + span).toFixed(2));
    cursor = endT;

    const cleanTxt = escXml(phrase);
    const pillW = Math.min(width - (isV ? 120 : 220), Math.max(280, Math.round(phrase.length * (isV ? 16.5 : 14.5) + 72)));
    const pillH = isV ? 74 : 62;
    const pillX = Math.round((width - pillW) / 2);
    const pillY = Math.round(capCenterY - pillH / 2);

    const p = path.join(workDir, `s${sceneIdx}-cap${i}.png`);
    await renderSvgLayer({
      width,
      height,
      outPath: p,
      innerSvg: `
        <rect x="${pillX}" y="${pillY}" width="${pillW}" height="${pillH}" rx="${Math.round(pillH / 2)}" fill="${theme.captionBg}" stroke="${theme.captionBorder}" stroke-width="1.2"/>
        <text x="${Math.round(width / 2)}" y="${capCenterY + Math.round(fontSize * 0.35)}" text-anchor="middle" font-family="${font}" font-size="${fontSize}" font-weight="600" fill="${theme.captionText}">${cleanTxt}</text>
      `,
    });
    results.push({ path: p, startT, endT });
  }
  return results;
}

/**
 * Generates a Senior-Designer Broadcast Motion Graphics Infographic Video (15–60s, 60fps):
 * - ZERO ugly stock photos, ZERO muddy gradient blobs — clean architectural matte Dark or Light studio canvas
 * - True multi-layer staggered 60fps choreography (quartic ease-out + animated bar wipe fills + crisp SVG icons)
 * - Synced phrase-by-phrase full-sentence captions (zero cutoffs or dangling words)
 * - Smooth editorial cross-dissolve scene transitions (xfade)
 * - Optional user-attached PNG/JPG/WebP/Logo composited cleanly inside floating showcase frames
 * - Free Microsoft Edge Neural TTS voiceover + optional subtle ambient synth bed
 */
export async function generateAndRenderInfographicVideo({
  prompt,
  aspectRatio = '9:16',
  targetDurationSec = 45,
  voice = 'en-US-AndrewNeural',
  includeBgMusic = true,
  theme: themeMode = 'dark',
  attachedImagePaths = [],
}) {
  const cleanPrompt = String(prompt || '').trim();
  if (!cleanPrompt) throw new AppError('Please describe your infographic video topic.', 400);

  const width = aspectRatio === '16:9' ? 1920 : 1080;
  const height = aspectRatio === '16:9' ? 1080 : 1920;
  const resolution = `${width}x${height}`;
  const fps = 60;
  const safeTargetDur = Math.max(15, Math.min(60, Number(targetDurationSec) || 45));
  const theme = getEditorialTheme(themeMode);

  const storyboard = await generateInfographicStoryboard({
    prompt: cleanPrompt,
    targetDurationSec: safeTargetDur,
    voice,
    aspectRatio,
  });

  const jobId = `info-${Date.now()}`;
  const workDir = path.join(shortsDir, jobId);
  fs.mkdirSync(workDir, { recursive: true });

  const outFileName = `infographic-${Date.now()}.mp4`;
  const outPath = path.join(shortsDir, outFileName);
  const publicUrl = `/uploads/shorts/${outFileName}`;

  try {
    const scenes = storyboard.scenes || [];
    const sceneFiles = [];
    const sceneDurations = [];
    const sceneManifest = [];

    // Render shared razor-sharp matte studio canvas once for all scenes
    const bgFile = path.join(workDir, 'editorial-canvas.png');
    await renderEditorialCanvas({ width, height, theme, outPath: bgFile });

    for (let i = 0; i < scenes.length; i++) {
      const sc = scenes[i];
      const audioFile = path.join(workDir, `scene-${i}.mp3`);
      const videoFile = path.join(workDir, `scene-${i}.mp4`);

      const attachedImg =
        attachedImagePaths.length > 0 ? attachedImagePaths[i % attachedImagePaths.length] : null;

      // 1. Synthesize Neural TTS + build choreographed motion layers in parallel
      const [speechDur, layers] = await Promise.all([
        synthesizeNeuralTts({
          text: sc.narration || sc.headline || '',
          voice,
          outPath: audioFile,
        }),
        buildChoreographedSceneLayers({
          scene: sc,
          sceneIdx: i,
          totalScenes: scenes.length,
          width,
          height,
          theme,
          attachedImagePath: attachedImg,
          workDir,
        }),
      ]);

      const sceneDur = Number(Math.max(4.6, speechDur + 0.55).toFixed(2));
      const fadeOutStart = Math.max(0.8, sceneDur - 0.32).toFixed(2);
      const sceneStartFrac = (i / scenes.length).toFixed(4);
      const sceneSpanFrac = (1 / scenes.length).toFixed(4);
      sceneDurations.push(sceneDur);

      // 2. Render synced multi-phrase captions for the exact measured speech duration
      const captionLayers = await buildTimedCaptionLayers({
        narration: sc.narration || sc.headline || '',
        sceneDur,
        width,
        height,
        theme,
        sceneIdx: i,
        workDir,
      });

      // 3. Build multi-layer 60fps FFmpeg filtergraph with silky quartic ease-out choreography
      const ffmpegInputs = [
        '-loop', '1', '-r', String(fps), '-t', String(sceneDur), '-i', bgFile,
      ];
      const filterParts = [];
      let prevStream = '0:v';
      let inputIdx = 1;

      for (let li = 0; li < layers.length; li++) {
        const ly = layers[li];
        ffmpegInputs.push('-loop', '1', '-r', String(fps), '-t', String(sceneDur), '-i', ly.path);
        const curIn = inputIdx++;
        const lbl = `l${li}`;
        const outLbl = `v${li}`;
        const d0 = Number(ly.delay || 0).toFixed(2);
        const dur = Math.max(0.2, Number(ly.enterDur || 0.45)).toFixed(2);

        if (ly.wipeBar) {
          // Real animated progress bar fill: slides smoothly into clipped viewport from 0 -> w!
          const { x, y, w, h } = ly.wipeBar;
          filterParts.push(
            `color=c=black@0:s=${w}x${h}:d=${sceneDur}:r=${fps},format=rgba[wb_bg${li}]`,
            `[${curIn}:v]format=rgba,fade=t=out:st=${fadeOutStart}:d=0.3:alpha=1[wb_bar${li}]`,
            `[wb_bg${li}][wb_bar${li}]overlay=x='if(lt(t,${d0}), -${w}, if(lt(t,${(Number(d0) + Number(dur)).toFixed(2)}), -${w}*pow(1-(t-${d0})/${dur}, 3), 0))':y=0[wb_anim${li}]`,
            `[${prevStream}][wb_anim${li}]overlay=x=${x}:y=${y}:enable='gte(t,${d0})'[${outLbl}]`
          );
        } else {
          const sx = Number(ly.slideX || 0);
          const sy = Number(ly.slideY || 0);
          const endT = (Number(d0) + Number(dur)).toFixed(2);
          const xExpr =
            sx === 0
              ? '0'
              : `'if(lt(t,${d0}), ${sx}, if(lt(t,${endT}), ${sx}*pow(1-(t-${d0})/${dur}, 4), 0))'`;
          const yExpr =
            sy === 0
              ? '0'
              : `'if(lt(t,${d0}), ${sy}, if(lt(t,${endT}), ${sy}*pow(1-(t-${d0})/${dur}, 4), 0))'`;
          filterParts.push(
            `[${curIn}:v]format=rgba,fade=t=in:st=${d0}:d=0.28:alpha=1,fade=t=out:st=${fadeOutStart}:d=0.3:alpha=1[${lbl}]`,
            `[${prevStream}][${lbl}]overlay=x=${xExpr}:y=${yExpr}:enable='gte(t,${d0})'[${outLbl}]`
          );
        }
        prevStream = outLbl;
      }

      // Timed Phrase-by-Phrase Captions (complete natural sentences, zero cutoffs!)
      for (let ci = 0; ci < captionLayers.length; ci++) {
        const cap = captionLayers[ci];
        ffmpegInputs.push('-loop', '1', '-r', String(fps), '-t', String(sceneDur), '-i', cap.path);
        const curIn = inputIdx++;
        const cLbl = `c${ci}`;
        const outLbl = `vc${ci}`;
        const fadeOutCap = Math.max(cap.startT + 0.25, cap.endT - 0.16).toFixed(2);
        filterParts.push(
          `[${curIn}:v]format=rgba,fade=t=in:st=${cap.startT}:d=0.16:alpha=1,fade=t=out:st=${fadeOutCap}:d=0.16:alpha=1[${cLbl}]`,
          `[${prevStream}][${cLbl}]overlay=x=0:y=0:enable='between(t,${cap.startT},${cap.endT})'[${outLbl}]`
        );
        prevStream = outLbl;
      }

      // Ultra-clean 6px bottom progress bar gliding continuously across total video
      const barHex = theme.accentPrimary;
      ffmpegInputs.push('-f', 'lavfi', '-i', `color=c=${barHex}:s=${width}x6:d=${sceneDur}:r=${fps}`);
      const progIdx = inputIdx++;
      filterParts.push(
        `[${prevStream}][${progIdx}:v]overlay=x='-W + W*(${sceneStartFrac} + ${sceneSpanFrac}*(t/${sceneDur}))':y=H-6[outv]`
      );

      // Voiceover Audio
      ffmpegInputs.push('-i', audioFile);
      const audIdx = inputIdx++;
      filterParts.push(`[${audIdx}:a]apad=pad_dur=0.6,aresample=44100[outa]`);

      await execFileAsync(
        'ffmpeg',
        [
          '-y',
          ...ffmpegInputs,
          '-filter_complex',
          filterParts.join(';'),
          '-map', '[outv]',
          '-map', '[outa]',
          '-t', String(sceneDur),
          '-r', String(fps),
          '-c:v', 'libx264',
          '-pix_fmt', 'yuv420p',
          '-preset', 'veryfast',
          '-crf', '18',
          '-c:a', 'aac',
          '-b:a', '160k',
          '-ac', '2',
          '-ar', '44100',
          videoFile,
        ],
        { timeout: 240000, maxBuffer: 20 * 1024 * 1024 }
      );

      sceneFiles.push(videoFile);
      sceneManifest.push({
        sceneIndex: i + 1,
        layout: sc.layout,
        usedCustomImage: Boolean(attachedImg),
        headline: sc.headline,
        narration: sc.narration,
        durationSeconds: sceneDur,
      });
    }

    // 4. Seamless editorial scene concatenation with silky xfade dissolve transitions
    const mergedPath = path.join(workDir, 'merged.mp4');
    const totalRawDur = sceneDurations.reduce((a, b) => a + b, 0);
    const transDur = 0.28;
    let finalDur = totalRawDur;

    if (sceneFiles.length > 1) {
      const mergeInputs = sceneFiles.flatMap((f) => ['-i', f]);
      const vChains = [];
      const aChains = [];
      let prevV = '0:v';
      let prevA = '0:a';
      let offset = sceneDurations[0] - transDur;

      for (let i = 1; i < sceneFiles.length; i++) {
        const nextV = i === sceneFiles.length - 1 ? 'vfinal' : `xfv${i}`;
        const nextA = i === sceneFiles.length - 1 ? 'afinal' : `xfa${i}`;
        vChains.push(
          `[${prevV}][${i}:v]xfade=transition=fade:duration=${transDur}:offset=${offset.toFixed(2)}[${nextV}]`
        );
        aChains.push(
          `[${prevA}][${i}:a]acrossfade=d=${transDur}:c1=tri:c2=tri[${nextA}]`
        );
        prevV = nextV;
        prevA = nextA;
        offset += sceneDurations[i] - transDur;
      }
      finalDur = Number(Math.max(4, totalRawDur - transDur * (sceneFiles.length - 1)).toFixed(2));

      await execFileAsync(
        'ffmpeg',
        [
          '-y',
          ...mergeInputs,
          '-filter_complex',
          [...vChains, ...aChains].join(';'),
          '-map', '[vfinal]',
          '-map', '[afinal]',
          '-c:v', 'libx264',
          '-pix_fmt', 'yuv420p',
          '-preset', 'veryfast',
          '-crf', '18',
          '-c:a', 'aac',
          '-b:a', '192k',
          mergedPath,
        ],
        { timeout: 240000, maxBuffer: 20 * 1024 * 1024 }
      );
    } else {
      fs.copyFileSync(sceneFiles[0], mergedPath);
    }

    // 5. Mix clean copyright-free subtle ambient synth bed underneath Neural TTS voiceover
    if (includeBgMusic) {
      const fadeOutAt = Math.max(1, finalDur - 1.5).toFixed(2);
      const synthExpr =
        '0.18*sin(2*PI*110*t)*(0.85+0.15*sin(2*PI*0.35*t))+0.14*sin(2*PI*164.81*t)+0.09*sin(2*PI*220*t)+0.06*sin(2*PI*277.18*t)';
      await execFileAsync(
        'ffmpeg',
        [
          '-y',
          '-i', mergedPath,
          '-f', 'lavfi', '-i', `aevalsrc=${synthExpr}:s=44100:d=${finalDur}`,
          '-filter_complex',
          `[1:a]lowpass=f=540,aecho=0.8:0.7:55:0.25,volume=0.11,afade=t=in:st=0:d=1.2,afade=t=out:st=${fadeOutAt}:d=1.5[bgm];[0:a]volume=1.18[vox];[vox][bgm]amix=inputs=2:duration=first:dropout_transition=2[finala]`,
          '-map', '0:v',
          '-map', '[finala]',
          '-c:v', 'copy',
          '-c:a', 'aac',
          '-b:a', '192k',
          '-movflags', '+faststart',
          outPath,
        ],
        { timeout: 120000 }
      );
    } else {
      fs.copyFileSync(mergedPath, outPath);
    }

    const stat = fs.statSync(outPath);
    return {
      video: {
        fileName: outFileName,
        publicUrl,
        resolution,
        durationSeconds: Math.round(finalDur),
        fps,
        sizeMB: Number((stat.size / (1024 * 1024)).toFixed(2)),
      },
      voice,
      theme: theme.isDark ? 'dark' : 'light',
      includeBgMusic,
      attachedImagesCount: attachedImagePaths.length,
      scenes: sceneManifest,
      metadata: {
        title:
          storyboard.title ||
          `${cleanPrompt.slice(0, 60)}${aspectRatio === '9:16' ? ' #Shorts' : ''}`,
        description: storyboard.description || cleanPrompt,
        tags: Array.isArray(storyboard.tags) ? storyboard.tags : ['infographic', 'shorts', 'ai'],
      },
    };
  } finally {
    try {
      fs.rmSync(workDir, { recursive: true, force: true, maxRetries: 3, retryDelay: 200 });
    } catch {
      // ignore transient Windows handle lock
    }
  }
}
