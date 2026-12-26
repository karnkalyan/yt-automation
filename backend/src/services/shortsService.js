import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { execFile } from 'child_process';
import { promisify } from 'util';
import { GoogleGenAI } from '@google/genai';
import { env } from '../config/env.js';
import { prisma } from '../config/db.js';
import { uploadVideoToYouTube } from './youtubeService.js';
import { AppError } from '../middlewares/errorHandler.js';
import { logger } from '../utils/logger.js';

const execFileAsync = promisify(execFile);
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const shortsDir = path.resolve(__dirname, '../../uploads/shorts');

if (!fs.existsSync(shortsDir)) {
  fs.mkdirSync(shortsDir, { recursive: true });
}

const YT_DLP_STRATEGIES = [
  { name: 'android', args: ['--extractor-args', 'youtube:player_client=android,web'] },
  { name: 'ios', args: ['--extractor-args', 'youtube:player_client=ios,mweb'] },
  { name: 'tv_embedded', args: ['--extractor-args', 'youtube:player_client=tv_embedded'] },
  { name: 'web_safari', args: ['--extractor-args', 'youtube:player_client=web_safari'] },
  { name: 'default', args: [] },
];

function getYtDlpAuthArgs() {
  const configured = String(process.env.YTDLP_COOKIES_FILE || '').trim();
  const defaultPath = path.resolve(process.cwd(), 'cookies.txt');
  const cookiePath = configured ? path.resolve(configured) : defaultPath;
  if (fs.existsSync(cookiePath) && fs.statSync(cookiePath).size > 0) {
    return ['--cookies', cookiePath];
  }
  const browser = String(process.env.YTDLP_COOKIES_FROM_BROWSER || '').trim();
  if (/^(chrome|edge|firefox|brave|opera|vivaldi|chromium)(:[a-z0-9_\-. ]+)?$/i.test(browser)) {
    return ['--cookies-from-browser', browser];
  }
  return [];
}

async function runYtDlpDownloadWithFallback({ targetUrl, outPath, sectionRange = null, maxHeight = 1080, timeout = 180000 }) {
  const authArgs = getYtDlpAuthArgs();
  const formatCandidates = [
    `bestvideo[height<=${maxHeight}][ext=mp4]+bestaudio[ext=m4a]/best[height<=${maxHeight}][ext=mp4]/best[ext=mp4]/best`,
    `best[height<=${maxHeight}]/best`,
  ];
  let lastErr = null;

  for (const strat of YT_DLP_STRATEGIES) {
    for (const fmt of formatCandidates) {
      if (fs.existsSync(outPath)) {
        try { fs.unlinkSync(outPath); } catch {}
      }
      const args = [
        '-f', fmt,
        '--merge-output-format', 'mp4',
        '--no-playlist',
        '--no-warnings',
        '--geo-bypass',
        '--no-check-certificates',
        '--retries', '2',
        '--fragment-retries', '2',
        ...authArgs,
        ...strat.args,
        ...(sectionRange ? ['--download-sections', sectionRange, '--force-keyframes-at-cuts'] : []),
        '-o', outPath,
        targetUrl,
      ];
      try {
        await execFileAsync('yt-dlp', args, { timeout, maxBuffer: 15 * 1024 * 1024 });
        if (fs.existsSync(outPath) && fs.statSync(outPath).size > 20 * 1024) {
          return outPath;
        }
      } catch (err) {
        lastErr = err;
        const msg = String(err.stderr || err.message || '');
        logger.warn(`yt-dlp [${strat.name}] failed: ${msg.slice(0, 140)}`);
        // If it's a permanent non-403 error (e.g. private video), stop retrying formats for this client
        if (/private video|video unavailable|removed by the uploader/i.test(msg)) {
          break;
        }
      }
    }
  }
  throw lastErr || new Error('All yt-dlp download strategies failed.');
}

/**
 * Downloads an existing YouTube, TikTok, Facebook, or Instagram video into a temporary MP4 file
 * so FFmpeg can cut a 9:16 clip directly without requiring the user to upload a local file.
 */
export async function downloadSourceVideoToTemp({ directUrl = null, pageUrl = null }) {
  const outPath = path.join(shortsDir, `src-${Date.now()}.mp4`);

  // 1. Try direct MP4 stream first (Facebook Video source / Instagram Reel media_url)
  if (
    directUrl &&
    /^https?:\/\//i.test(directUrl) &&
    !directUrl.includes('/embed')
  ) {
    try {
      const res = await fetch(directUrl, { headers: { 'User-Agent': 'Mozilla/5.0' } });
      const ct = (res.headers.get('content-type') || '').toLowerCase();
      if (res.ok && (ct.includes('video') || ct.includes('octet-stream') || /\.mp4/i.test(directUrl))) {
        const buf = Buffer.from(await res.arrayBuffer());
        if (buf.length > 50 * 1024) {
          fs.writeFileSync(outPath, buf);
          return outPath;
        }
      }
    } catch (err) {
      logger.warn(`Direct MP4 download fallback to yt-dlp: ${err.message}`);
    }
  }

  // 2. Fallback to multi-client yt-dlp (bypasses HTTP 403 on YouTube, TikTok, FB, IG)
  const targetUrl = pageUrl || directUrl;
  if (!targetUrl) {
    throw new AppError(
      'No playable video URL found for this post. Please upload a local MP4/MOV file instead.',
      400
    );
  }

  try {
    await runYtDlpDownloadWithFallback({ targetUrl, outPath, maxHeight: 1080, timeout: 180000 });
  } catch (err) {
    logger.error('yt-dlp download failed across all strategies', err.stderr || err.message);
    throw new AppError(
      `Could not download source video automatically (${(err.stderr || err.message || '').slice(
        0,
        180
      )}). You can upload a local MP4/MOV file instead.`,
      400
    );
  }

  if (!fs.existsSync(outPath)) {
    throw new AppError('Downloaded source video file not found. Try uploading a local MP4.', 400);
  }
  return outPath;
}

/**
 * Fast partial download via yt-dlp --download-sections so long YouTube videos (20-120 min)
 * only download the exact 30-60s clip window instead of the entire multi-GB file!
 */
export async function downloadYouTubeClipSection({ pageUrl, startSeconds = 0, durationSeconds = 30 }) {
  const safeStart = Math.max(0, Math.floor(Number(startSeconds) || 0));
  const safeEnd = safeStart + Math.max(10, Math.min(60, Math.floor(Number(durationSeconds) || 30))) + 2;
  const outPath = path.join(shortsDir, `sec-${Date.now()}-${Math.random().toString(36).slice(2, 6)}.mp4`);

  await runYtDlpDownloadWithFallback({
    targetUrl: pageUrl,
    outPath,
    sectionRange: `*${safeStart}-${safeEnd}`,
    maxHeight: 1080,
    timeout: 120000,
  });

  if (!fs.existsSync(outPath)) {
    throw new AppError('Partial clip section download failed.', 400);
  }
  return outPath;
}

/**
 * Reads exact video duration in seconds via ffprobe.
 */
export async function getVideoDurationSeconds(filePath) {
  try {
    const { stdout } = await execFileAsync(
      'ffprobe',
      [
        '-v',
        'error',
        '-show_entries',
        'format=duration',
        '-of',
        'default=noprint_wrappers=1:nokey=1',
        filePath,
      ],
      { timeout: 30000 }
    );
    const val = parseFloat(String(stdout || '').trim());
    return Number.isFinite(val) && val > 0 ? Math.floor(val) : 0;
  } catch {
    return 0;
  }
}

/**
 * Fetches real title, description, duration, uploader & chapters for ANY YouTube URL via yt-dlp.
 */
export async function fetchYouTubeUrlMetadata(youtubeUrl) {
  try {
    const authArgs = getYtDlpAuthArgs();
    const { stdout } = await execFileAsync(
      'yt-dlp',
      ['--dump-single-json', '--no-warnings', '--no-playlist', '--skip-download', ...authArgs, youtubeUrl],
      { timeout: 60000, maxBuffer: 15 * 1024 * 1024 }
    );
    const info = JSON.parse(stdout);
    return {
      id: info.id || null,
      title: info.title || 'YouTube Video',
      description: String(info.description || '').slice(0, 1500),
      uploader: info.uploader || info.channel || '',
      duration: Math.floor(Number(info.duration || 0)),
      thumbnail: info.thumbnail || null,
      chapters: Array.isArray(info.chapters) ? info.chapters.slice(0, 20) : [],
      tags: Array.isArray(info.tags) ? info.tags.slice(0, 15) : [],
    };
  } catch (err) {
    logger.warn(`yt-dlp metadata fetch fallback: ${err.message}`);
    return {
      id: null,
      title: 'Viral Video Clip',
      description: '',
      uploader: '',
      duration: 0,
      thumbnail: null,
      chapters: [],
      tags: [],
    };
  }
}

/**
 * Downloads timestamped auto-subtitles / captions (VTT) via yt-dlp in ~1-2s
 * and formats them as `[12s] spoken line` so Gemini analyzes REAL speech & skips anchor intros / outros.
 */
async function fetchYouTubeTranscriptWithTimestamps(youtubeUrl, maxChars = 6500) {
  const tmpPrefix = path.join(shortsDir, `subs-${Date.now()}-${Math.floor(Math.random() * 1000)}`);
  try {
    const authArgs = getYtDlpAuthArgs();
    await execFileAsync(
      'yt-dlp',
      [
        '--skip-download',
        '--write-auto-sub',
        '--write-sub',
        '--sub-lang',
        'en,hi,en-US,en-GB',
        '--sub-format',
        'vtt',
        '--no-warnings',
        '--no-playlist',
        '-o',
        tmpPrefix,
        ...authArgs,
        youtubeUrl,
      ],
      { timeout: 35000, maxBuffer: 8 * 1024 * 1024 }
    );

    const dirFiles = fs.readdirSync(shortsDir);
    const base = path.basename(tmpPrefix);
    const vttFile = dirFiles.find((f) => f.startsWith(base) && f.endsWith('.vtt'));
    if (!vttFile) return '';

    const rawVtt = fs.readFileSync(path.join(shortsDir, vttFile), 'utf8');
    // Parse VTT cues into deduplicated `[XXs] text` lines
    const lines = rawVtt.split(/\r?\n/);
    const entries = [];
    let currentSec = null;
    let lastText = '';

    for (const line of lines) {
      const timeMatch = line.match(/^(?:(\d{1,2}):)?(\d{2}):(\d{2})\.\d{3}\s+-->/);
      if (timeMatch) {
        const hrs = Number(timeMatch[1] || 0);
        const mins = Number(timeMatch[2] || 0);
        const secs = Number(timeMatch[3] || 0);
        currentSec = hrs * 3600 + mins * 60 + secs;
        continue;
      }
      if (currentSec === null) continue;
      const clean = line
        .replace(/<[^>]+>/g, '')
        .replace(/&amp;/g, '&')
        .replace(/&gt;/g, '>')
        .replace(/&lt;/g, '<')
        .trim();
      if (!clean || /^(WEBVTT|Kind:|Language:|\d+)$/i.test(clean)) continue;
      if (clean === lastText || lastText.endsWith(clean)) continue;
      lastText = clean;
      if (entries.length === 0 || currentSec - entries[entries.length - 1].sec >= 4) {
        entries.push({ sec: currentSec, text: clean });
      } else {
        entries[entries.length - 1].text += ` ${clean}`;
      }
    }

    let out = '';
    for (const e of entries) {
      const row = `[${e.sec}s] ${e.text}\n`;
      if (out.length + row.length > maxChars) break;
      out += row;
    }
    return out.trim();
  } catch (err) {
    logger.warn(`Transcript fetch skipped (${err.message?.slice(0, 120)})`);
    return '';
  } finally {
    try {
      const base = path.basename(tmpPrefix);
      for (const f of fs.readdirSync(shortsDir)) {
        if (f.startsWith(base)) fs.unlink(path.join(shortsDir, f), () => {});
      }
    } catch {
      // ignore cleanup error
    }
  }
}

/**
 * Detects major visual scene cut timestamps via FFmpeg when a local source file is available.
 */
async function detectSceneCutsForFile(filePath, maxCuts = 40) {
  try {
    const { stderr } = await execFileAsync(
      'ffmpeg',
      [
        '-i',
        filePath,
        '-vf',
        "select='gt(scene,0.32)',showinfo",
        '-f',
        'null',
        '-',
      ],
      { timeout: 35000, maxBuffer: 10 * 1024 * 1024 }
    );
    const cuts = [];
    const re = /pts_time:(\d+(?:\.\d+)?)/g;
    let m;
    while ((m = re.exec(stderr)) !== null) {
      const t = Math.round(Number(m[1]));
      if (cuts.length === 0 || t - cuts[cuts.length - 1] >= 4) {
        cuts.push(t);
      }
      if (cuts.length >= maxCuts) break;
    }
    return cuts;
  } catch {
    return [];
  }
}

/**
 * Uses Gemini to plan N distinct viral clip segments + original Titles, SEO Descriptions & 15 Viral Tags
 * for ANY YouTube URL, then cuts all N 1080x1920 9:16 vertical clips with FFmpeg in one pass.
 */
export async function renderMultiClipsFromYouTubeUrl({
  youtubeUrl,
  clipCount = 3,
  clipDurationSeconds = 30,
  cropMode = 'blur-bg',
  platform = 'YOUTUBE',
  youtubeAccountId = null,
  socialAccountId = null,
}) {
  const urlStr = String(youtubeUrl || '').trim();
  if (!/^https?:\/\/(www\.|m\.)?(youtube\.com|youtu\.be)\//i.test(urlStr)) {
    throw new AppError('Please paste a valid YouTube video URL (youtube.com or youtu.be).', 400);
  }

  const count = Math.max(1, Math.min(8, Number(clipCount) || 3));
  const targetClipDur = Math.max(10, Math.min(58, Number(clipDurationSeconds) || 30));

  // Resolve target owner brand name (user's own channel / social account)
  let ownerName = 'Creator';
  let ownerHandle = '';
  if (platform === 'YOUTUBE' && youtubeAccountId) {
    const ytAcc = await prisma.youTubeAccount.findUnique({ where: { id: youtubeAccountId } });
    if (ytAcc) {
      ownerName = ytAcc.channelTitle;
      ownerHandle = ytAcc.customUrl
        ? ytAcc.customUrl.startsWith('@')
          ? ytAcc.customUrl
          : `@${ytAcc.customUrl}`
        : '';
    }
  } else if (socialAccountId) {
    const sAcc = await prisma.socialAccount.findUnique({ where: { id: socialAccountId } });
    if (sAcc) {
      ownerName = sAcc.accountName;
      ownerHandle = sAcc.handle || '';
    }
  }

  // 1. Fetch YouTube metadata + timestamped transcript in parallel (~2s) so Gemini analyzes REAL scenes & speech!
  const [sourceMeta, transcriptWithTimes] = await Promise.all([
    fetchYouTubeUrlMetadata(urlStr),
    fetchYouTubeTranscriptWithTimestamps(urlStr),
  ]);
  const isLongVideo = Number(sourceMeta.duration || 0) > 180;
  let tempSourcePath = null;
  let sceneCuts = [];

  try {
    let totalDuration = Math.max(Number(sourceMeta.duration || 0), targetClipDur);
    if (!isLongVideo) {
      tempSourcePath = await downloadSourceVideoToTemp({ pageUrl: urlStr });
      const [probedDuration, detectedCuts] = await Promise.all([
        getVideoDurationSeconds(tempSourcePath),
        detectSceneCutsForFile(tempSourcePath),
      ]);
      totalDuration = Math.max(probedDuration || sourceMeta.duration || targetClipDur, targetClipDur);
      sceneCuts = detectedCuts;
    }

    // Compute default evenly-spaced non-overlapping timestamps INSIDE the main content body
    // (skipping the opening intro bumper and final ~25s YouTube end-screen/outro!)
    const effectiveClipDur = Math.min(targetClipDur, Math.max(10, totalDuration));
    const outroMargin =
      totalDuration > effectiveClipDur + 30
        ? Math.min(25, Math.max(15, Math.round(totalDuration * 0.1)))
        : 0;
    const minStart = totalDuration > effectiveClipDur + 45 ? 6 : 0;
    const maxStart = Math.max(minStart, totalDuration - effectiveClipDur - outroMargin);
    const defaultStarts = Array.from({ length: count }, (_, idx) => {
      if (maxStart <= minStart) return minStart;
      if (count === 1) return Math.round(minStart + (maxStart - minStart) * 0.25);
      // Spread across 15%..85% of safe content range so we never hit 0s intro or end-screen outro
      const frac = 0.12 + (0.76 * idx) / (count - 1);
      return Math.round(minStart + (maxStart - minStart) * frac);
    });

    // 2. Ask Gemini to generate N unique, high-CTR viral clip packages (own Title, Description & 15 Viral Tags)
    let plannedClips = null;
    if (env.geminiApiKey) {
      const ai = new GoogleGenAI({ apiKey: env.geminiApiKey });
      const chaptersText = sourceMeta.chapters.length
        ? sourceMeta.chapters
          .map((c) => `${Math.floor(c.start_time)}s: ${c.title}`)
          .join(', ')
        : 'No chapters provided';

      const prompt = `You are Kashtrix's Viral Short-Form Clipping Strategist (2026).
A creator ("${ownerName}" ${ownerHandle ? `(${ownerHandle})` : ''}) is clipping a YouTube video into ${count} standalone ${effectiveClipDur}-second 9:16 ${platform} Shorts/Reels.

SOURCE VIDEO TITLE: ${sourceMeta.title}
SOURCE VIDEO DURATION: ${totalDuration} seconds
SOURCE CHAPTERS: ${chaptersText}
${sceneCuts.length ? `DETECTED VISUAL SCENE CUTS (sec): ${JSON.stringify(sceneCuts)}\n` : ''}${transcriptWithTimes ? `TIMESTAMPED TRANSCRIPT (analyze actual spoken moments before picking timestamps):\n${transcriptWithTimes}\n` : `SOURCE DESCRIPTION: ${sourceMeta.description.slice(0, 900)}\n`}FALLBACK ANCHOR TIMES (only if transcript is empty): ${JSON.stringify(defaultStarts)}

Generate EXACTLY ${count} distinct, high-retention clip packages by analyzing the transcript & scenes above.
RULES:
- Each clip MUST have a unique startSeconds between ${minStart} and ${maxStart} (non-overlapping, distinct moments).
- ANALYZE THE TRANSCRIPT/SCENES FIRST: Pick the ${count} strongest self-contained action/story/revelation moments where an exciting hook begins right at startSeconds.
- STRICTLY SKIP: opening host/anchor greetings ("welcome back", "today we are", sponsor/intro chatter), channel logo bumpers, AND closing outro/end-screen segments ("subscribe", "watch next", "thanks for watching").
- NEVER pick timestamps in the final ${outroMargin} seconds (YouTube end-screen/outro) or opening logo/anchor intro.
- Write ORIGINAL, high-CTR curiosity titles (<= 60 chars, include #Shorts for YouTube, concrete number/hook, zero filler).
- Write "hookBanner": a 3-to-5 word ALL-CAPS visual hook banner to display in the first 3 seconds (e.g. "WAIT FOR THE GLITCH").
- Write "commentQuestion": a short 1-sentence question asking viewers to debate in the comments (proven driver of replay + Shorts shelf push).
- Write ORIGINAL SEO descriptions (>= 220 chars) tailored to "${ownerName}" including the comment question, viral keywords, and 5–8 niche hashtags (ZERO generic dead tags like #fyp/#viral).
- Provide 12–15 high-intent viral keywords/tags per clip related directly to the video's content.

Return strictly valid JSON:
{
  "clips": [
    {
      "startSeconds": 0,
      "viralAngle": "1-sentence explanation of the hook/angle of this clip",
      "hookBanner": "WAIT FOR THIS SECRET",
      "commentQuestion": "Did you spot what happened at 0:12? Comment below!",
      "title": "High-CTR viral title #Shorts",
      "description": "Complete original SEO description + CTA + hashtags",
      "tags": ["12-15 high-intent viral keywords"]
    }
  ]
}`;

      const models = [env.geminiModel, 'gemini-2.5-flash-lite', 'gemini-flash-latest'].filter(Boolean);
      for (const model of models) {
        try {
          const res = await ai.models.generateContent({
            model,
            contents: prompt,
            config: { responseMimeType: 'application/json', temperature: 0.7 },
          });
          const raw = res.text;
          const parsed = JSON.parse(
            String(raw).replace(/^```json\s*/i, '').replace(/```$/i, '').trim()
          );
          if (Array.isArray(parsed.clips) && parsed.clips.length > 0) {
            plannedClips = parsed.clips.slice(0, count);
            break;
          }
        } catch (err) {
          logger.warn(`Multi-clip Gemini model ${model} failed: ${err.status || err.message}`);
        }
      }
    }

    // Fallback plan if Gemini is busy
    if (!plannedClips || plannedClips.length < count) {
      const existing = plannedClips || [];
      while (existing.length < count) {
        const idx = existing.length;
        existing.push({
          startSeconds: defaultStarts[idx] ?? 0,
          viralAngle: `Key highlight segment #${idx + 1} from "${sourceMeta.title}"`,
          title: `${sourceMeta.title.slice(0, 52)} (Part ${idx + 1}) #Shorts`,
          description: `Watch Part ${idx + 1} breaking down ${sourceMeta.title}. What do you think about this moment? Drop your thoughts in the comments! #Shorts`,
          tags: [...(sourceMeta.tags || []).slice(0, 10), 'shorts', 'highlights', 'clips'],
        });
      }
      plannedClips = existing;
    }

    // 3. Cut all N 9:16 vertical clips via FFmpeg (using fast partial section download for long videos!)
    const renderedClips = [];
    for (let i = 0; i < plannedClips.length; i++) {
      const plan = plannedClips[i];
      const safeStart = Math.max(
        0,
        Math.min(maxStart, Number.isFinite(Number(plan.startSeconds)) ? Number(plan.startSeconds) : defaultStarts[i])
      );

      let clipSourceFile = tempSourcePath;
      let clipSeekStart = safeStart;
      let tempSectionPath = null;

      if (isLongVideo) {
        tempSectionPath = await downloadYouTubeClipSection({
          pageUrl: urlStr,
          startSeconds: safeStart,
          durationSeconds: effectiveClipDur,
        });
        clipSourceFile = tempSectionPath;
        clipSeekStart = 0;
      }

      try {
        const rendered = await renderVerticalShortWithFfmpeg({
          inputFilePath: clipSourceFile,
          startSeconds: clipSeekStart,
          durationSeconds: effectiveClipDur,
          cropMode,
          hookBanner: plan.hookBanner || '',
        });

        // Space multi-clip releases at least 24h apart so YouTube Shorts never throttles sibling uploads
        const suggestedPublishAt = new Date(Date.now() + (i + 1) * 24 * 3600 * 1000).toISOString();

        renderedClips.push({
          clipIndex: i + 1,
          ...rendered,
          startSeconds: safeStart,
          viralAngle: plan.viralAngle || `Highlight #${i + 1}`,
          hookBanner: String(plan.hookBanner || ''),
          commentQuestion: String(plan.commentQuestion || ''),
          suggestedPublishAt,
          recommendedSpacingHours: 24,
          title: String(plan.title || `${sourceMeta.title.slice(0, 55)} #Shorts`),
          description: String(plan.description || ''),
          tags: Array.isArray(plan.tags) ? plan.tags.map((t) => String(t).trim()).filter(Boolean) : [],
        });
      } finally {
        if (tempSectionPath && fs.existsSync(tempSectionPath)) {
          fs.unlink(tempSectionPath, () => { });
        }
      }
    }

    return {
      sourceVideo: {
        url: urlStr,
        title: sourceMeta.title,
        uploader: sourceMeta.uploader,
        durationSeconds: totalDuration,
        thumbnail: sourceMeta.thumbnail,
      },
      clips: renderedClips,
    };
  } finally {
    if (tempSourcePath && fs.existsSync(tempSourcePath)) {
      fs.unlink(tempSourcePath, () => { });
    }
  }
}

/**
 * Uses FFmpeg to convert any uploaded video clip into a 1080x1920 (9:16) YouTube Short.
 * Supports two clean modes:
 * - 'center': sharp 9:16 center crop (ideal for fast-paced action/gameplay/cinematics)
 * - 'blur-bg': keeps full 16:9 frame centered over a blurred 9:16 background (zero horizontal cropping)
 */
export async function renderVerticalShortWithFfmpeg({
  inputFilePath,
  startSeconds = 0,
  durationSeconds = 30,
  cropMode = 'blur-bg',
  hookBanner = '',
}) {
  if (!inputFilePath || !fs.existsSync(inputFilePath)) {
    throw new AppError('Source video file not found for FFmpeg rendering.', 400);
  }

  const safeStart = Math.max(0, Number(startSeconds) || 0);
  const safeDuration = Math.max(5, Math.min(58, Number(durationSeconds) || 30));

  const outFileName = `short-${Date.now()}.mp4`;
  const outputFilePath = path.join(shortsDir, outFileName);
  const publicUrl = `/uploads/shorts/${outFileName}`;

  const cleanHook = String(hookBanner || '').replace(/[:'\\]/g, '').trim().slice(0, 38);
  const hookOverlay = cleanHook
    ? `,drawtext=text='${cleanHook}':expansion=none:fontcolor=black:fontsize=46:box=1:boxcolor=0xF59E0B@0.96:boxborderw=22:x=(w-text_w)/2:y=195:enable='between(t,0,3.2)'`
    : '';

  const filterComplex =
    cropMode === 'center'
      ? `scale=1080:1920:force_original_aspect_ratio=increase,crop=1080:1920,setsar=1,setpts=PTS-STARTPTS${hookOverlay}`
      : `[0:v]scale=1080:1920:force_original_aspect_ratio=increase,crop=1080:1920,boxblur=20:10,setpts=PTS-STARTPTS[bg];[0:v]scale=1080:-2:force_original_aspect_ratio=decrease,setpts=PTS-STARTPTS[fg];[bg][fg]overlay=(W-w)/2:(H-h)/2,setsar=1${hookOverlay}[outv]`;

  const args = [
    '-y',
    '-ss',
    String(safeStart),
    '-t',
    String(safeDuration),
    '-i',
    inputFilePath,
    ...(cropMode === 'center'
      ? ['-vf', filterComplex, '-map', '0:v:0', '-map', '0:a:0?']
      : ['-filter_complex', filterComplex, '-map', '[outv]', '-map', '0:a:0?']),
    '-t',
    String(safeDuration),
    '-c:v',
    'libx264',
    '-preset',
    'veryfast',
    '-crf',
    '23',
    '-pix_fmt',
    'yuv420p',
    '-r',
    '30',
    '-af',
    'asetpts=PTS-STARTPTS',
    '-c:a',
    'aac',
    '-b:a',
    '128k',
    '-shortest',
    '-movflags',
    '+faststart',
    outputFilePath,
  ];

  try {
    await execFileAsync('ffmpeg', args, { timeout: 180000, maxBuffer: 10 * 1024 * 1024 });
  } catch (err) {
    logger.error('FFmpeg short rendering failed', err.stderr || err.message);
    throw new AppError(
      `FFmpeg failed to render vertical Short: ${(err.stderr || err.message || '').slice(-220)}`,
      500
    );
  }

  const stat = fs.statSync(outputFilePath);
  return {
    fileName: outFileName,
    filePath: outputFilePath,
    publicUrl,
    durationSeconds: safeDuration,
    startSeconds: safeStart,
    cropMode,
    sizeMB: Number((stat.size / (1024 * 1024)).toFixed(2)),
  };
}

/**
 * Generates viral YouTube Shorts metadata (Title, SEO Description linking to the Related Long Video,
 * and 15 Shorts tags) using Gemini with automatic model fallback.
 */
export async function generateShortsMetadataForRelatedVideo(youtubeAccountId, relatedVideoDbId) {
  const account = await prisma.youTubeAccount.findUnique({ where: { id: youtubeAccountId } });
  if (!account) throw new AppError('YouTube account not found.', 404);

  const relatedVideo = relatedVideoDbId
    ? await prisma.video.findFirst({
      where: { id: relatedVideoDbId, youtubeAccountId },
    })
    : null;

  const realHandle = account.customUrl
    ? account.customUrl.startsWith('@')
      ? account.customUrl
      : `@${account.customUrl}`
    : '';
  const channelUrl = realHandle
    ? `https://www.youtube.com/${realHandle}`
    : `https://www.youtube.com/channel/${account.channelId}`;
  const relatedUrl = relatedVideo
    ? `https://www.youtube.com/watch?v=${relatedVideo.videoId}`
    : channelUrl;

  if (!env.geminiApiKey) {
    return {
      title: relatedVideo
        ? `${relatedVideo.title.slice(0, 50)} #Shorts`
        : `${account.channelTitle} Highlight #Shorts`,
      description: `Watch the full video here: ${relatedUrl}\n\nSubscribe to ${account.channelTitle}: ${channelUrl}\n\n#Shorts #YouTubeShorts`,
      tags: ['youtube shorts', 'shorts', account.channelTitle.toLowerCase()],
      relatedVideoUrl: relatedUrl,
    };
  }

  const ai = new GoogleGenAI({ apiKey: env.geminiApiKey });
  const prompt = `You are Kashtrix - YT Automation's YouTube Shorts Growth Strategist (2026).
Create high-retention YouTube Shorts metadata for a 9:16 clip promoting this related long-form video.

CHANNEL: ${account.channelTitle} (Exact Handle: ${realHandle || 'N/A'}, Exact URL: ${channelUrl})
RELATED LONG VIDEO: ${relatedVideo ? `"${relatedVideo.title}" (${relatedUrl})` : 'General channel highlight'}
RELATED DESCRIPTION: ${relatedVideo ? (relatedVideo.description || '').slice(0, 600) : 'N/A'}

Return strictly valid JSON:
{
  "title": "Punchy curiosity YouTube Shorts title under 62 chars ending with #Shorts",
  "description": "Short, high-converting Shorts description that starts with a 1-line hook, includes 'Watch the full video here: ${relatedUrl}', subscribe CTA for ${account.channelTitle} (${channelUrl}), and 4-5 hashtags including #Shorts",
  "tags": ["15 specific 2-4 word YouTube Shorts tags"]
}`;

  const models = [
    env.geminiModel,
    'gemini-2.5-flash-lite',
    'gemini-flash-latest',
    'gemini-flash-lite-latest',
  ].filter((m, idx, arr) => m && arr.indexOf(m) === idx);

  let rawText = null;
  for (const model of models) {
    try {
      const res = await ai.models.generateContent({
        model,
        contents: prompt,
        config: { responseMimeType: 'application/json', temperature: 0.65 },
      });
      rawText = res.text;
      break;
    } catch (err) {
      logger.warn(`Shorts metadata model ${model} failed: ${err.status || err.message}`);
    }
  }

  if (!rawText) {
    throw new AppError('AI metadata generator temporarily busy. Please retry.', 503);
  }

  let parsed;
  try {
    parsed = JSON.parse(rawText);
  } catch {
    parsed = JSON.parse(String(rawText).replace(/^```json\s*/i, '').replace(/```$/i, '').trim());
  }

  // Enforce exact real channel handle
  let safeDesc = String(parsed.description || '');
  if (realHandle) {
    safeDesc = safeDesc
      .replace(/https?:\/\/(?:www\.)?youtube\.com\/@[a-zA-Z0-9._-]+/gi, channelUrl)
      .replace(/(^|[\s(:])@[a-zA-Z0-9._-]{3,}/g, `$1${realHandle}`);
  }

  return {
    title: parsed.title || `${relatedVideo?.title || account.channelTitle} #Shorts`,
    description: safeDesc,
    tags: Array.isArray(parsed.tags) ? parsed.tags : [],
    relatedVideoUrl: relatedUrl,
    relatedVideoId: relatedVideo?.videoId || null,
  };
}

/**
 * Generates native vertical Reel / TikTok caption & niche hashtags for Instagram, Facebook, or TikTok.
 */
export async function generateSocialReelMetadata(socialAccountId, relatedPostId = null) {
  const account = await prisma.socialAccount.findUnique({ where: { id: socialAccountId } });
  if (!account) throw new AppError('Social account not found.', 404);

  const relatedPost = relatedPostId
    ? await prisma.socialPost.findFirst({
      where: { id: relatedPostId, socialAccountId: account.id },
    })
    : null;

  if (!env.geminiApiKey) {
    return {
      title: `${account.accountName} ${account.platform} Reel`,
      description: relatedPost?.caption || `New vertical video from ${account.accountName}`,
      tags: [account.accountName.replace(/\s+/g, '')],
    };
  }

  const ai = new GoogleGenAI({ apiKey: env.geminiApiKey });
  const prompt = `You are Kashtrix's ${account.platform} Short-Form Growth Strategist (2026).
Write a scroll-stopping caption and 8 niche hashtags for a brand-new 9:16 vertical ${account.platform} Reel/Video (DO NOT mention YouTube).

PLATFORM: ${account.platform}
ACCOUNT: ${account.accountName} (${account.handle || account.platform})
REFERENCE POST CONTEXT: ${relatedPost?.caption ? relatedPost.caption.slice(0, 500) : 'General vertical reel matching this brand niche'}

Return strictly valid JSON:
{
  "title": "Short punchy cover headline (max 55 chars)",
  "description": "Full ready-to-publish ${account.platform} caption starting with a strong curiosity hook, value summary, comment CTA, and 6-8 specific niche hashtags (ZERO generic dead tags like #fyp/#viral/#reels)",
  "tags": ["6-8 niche hashtags without #"]
}`;

  const models = [env.geminiModel, 'gemini-2.5-flash-lite', 'gemini-flash-latest'].filter(Boolean);
  let rawText = null;
  for (const model of models) {
    try {
      const res = await ai.models.generateContent({
        model,
        contents: prompt,
        config: { responseMimeType: 'application/json', temperature: 0.7 },
      });
      rawText = res.text;
      break;
    } catch (err) {
      logger.warn(`generateSocialReelMetadata ${model} failed: ${err.status || err.message}`);
    }
  }

  if (!rawText) {
    return {
      title: `${account.accountName} Reel`,
      description: relatedPost?.caption || `Watch this new clip from ${account.accountName}!`,
      tags: [],
    };
  }

  let parsed;
  try {
    parsed = JSON.parse(rawText);
  } catch {
    parsed = JSON.parse(String(rawText).replace(/^```json\s*/i, '').replace(/```$/i, '').trim());
  }

  return {
    title: parsed.title || `${account.accountName} Reel`,
    description: parsed.description || '',
    tags: Array.isArray(parsed.tags) ? parsed.tags : [],
  };
}

/**
 * Publishes an already-rendered & user-approved Short MP4 directly to YouTube.
 */
export async function publishApprovedShortToYouTube(
  youtubeAccountId,
  { fileName, title, description, tags, privacyStatus = 'public' }
) {
  const safeBase = path.basename(String(fileName || ''));
  if (!safeBase || !safeBase.endsWith('.mp4')) {
    throw new AppError('Invalid rendered Short file reference.', 400);
  }

  const filePath = path.join(shortsDir, safeBase);
  if (!fs.existsSync(filePath)) {
    throw new AppError('Rendered Short file not found. Please render again.', 404);
  }

  const uploaded = await uploadVideoToYouTube(youtubeAccountId, {
    localFilePath: filePath,
    title,
    description,
    tags: Array.isArray(tags) ? tags : [],
    privacyStatus,
  });

  return {
    youtubeVideoId: uploaded.id,
    youtubeShortsUrl: `https://www.youtube.com/shorts/${uploaded.id}`,
    title: uploaded.snippet?.title || title,
    privacyStatus: uploaded.status?.privacyStatus || privacyStatus,
  };
}
