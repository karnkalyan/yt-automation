import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { execFile } from 'child_process';
import { promisify } from 'util';
import { logger } from '../utils/logger.js';
import { generateAndRenderHyperframesVideo } from './hyperframesService.js';
import {
  generateAndRenderInfographicVideo,
  generateAndRenderMotionGraphics,
} from './motionGraphicsService.js';
import {
  renderVerticalShortWithFfmpeg,
  downloadSourceVideoToTemp,
  renderMultiClipsFromYouTubeUrl,
  generateShortsMetadataForRelatedVideo,
  generateSocialReelMetadata,
} from './shortsService.js';
import { prisma } from '../config/db.js';
import { autoDetectEngineAndSkill } from './externalSkillsService.js';

const execFileAsync = promisify(execFile);
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const backendRoot = path.resolve(__dirname, '../..');
const shortsDir = path.resolve(backendRoot, 'uploads/shorts');
const storePath = path.join(shortsDir, 'render-jobs.json');

if (!fs.existsSync(shortsDir)) {
  fs.mkdirSync(shortsDir, { recursive: true });
}

let jobs = [];
let workerRunning = false;

function loadStore() {
  try {
    if (!fs.existsSync(storePath)) return;
    const raw = fs.readFileSync(storePath, 'utf8').replace(/^\uFEFF/, '');
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed)) {
      let hasResumable = false;
      jobs = parsed.map((j) => {
        if (j.status === 'QUEUED') {
          hasResumable = true;
          return j;
        }
        if (j.status === 'PROCESSING') {
          const resumes = Number(j.autoResumeCount || 0);
          if (resumes < 1) {
            hasResumable = true;
            return {
              ...j,
              status: 'QUEUED',
              progressPct: 4,
              stage: 'QUEUED',
              stageMessage: 'Resuming automatically after server reload...',
              error: null,
              autoResumeCount: resumes + 1,
              updatedAt: new Date().toISOString(),
            };
          }
          return {
            ...j,
            status: 'FAILED',
            stage: 'INTERRUPTED',
            stageMessage: 'Server restarted while rendering — click Restart Render to try again.',
            error: 'Server restarted during render.',
            updatedAt: new Date().toISOString(),
          };
        }
        return j;
      });
      saveStore();
      if (hasResumable) {
        setTimeout(() => triggerQueueWorker(), 1200);
      }
    }
  } catch (err) {
    logger.warn(`Failed to load motion render queue store: ${err.message}`);
  }
}

function saveStore() {
  try {
    // Keep up to 40 most recent jobs
    const trimmed = jobs.slice(0, 40);
    jobs = trimmed;
    fs.writeFileSync(storePath, JSON.stringify(trimmed, null, 2), 'utf8');
  } catch (err) {
    logger.warn(`Failed to save motion render queue store: ${err.message}`);
  }
}

loadStore();

async function extractVideoPosterThumbnail(mp4PublicUrl, jobId) {
  try {
    const fileName = path.basename(String(mp4PublicUrl || ''));
    const mp4Path = path.join(shortsDir, fileName);
    if (!fs.existsSync(mp4Path)) return null;

    const thumbName = `thumb-${jobId}.jpg`;
    const thumbPath = path.join(shortsDir, thumbName);
    // Grab a frame ~2.4s in (after opening animation settles); fallback to 0.5s for short clips
    try {
      await execFileAsync(
        'ffmpeg',
        ['-y', '-ss', '2.4', '-i', mp4Path, '-vframes', '1', '-q:v', '3', thumbPath],
        { timeout: 20000 }
      );
    } catch {
      await execFileAsync(
        'ffmpeg',
        ['-y', '-ss', '0.5', '-i', mp4Path, '-vframes', '1', '-q:v', '3', thumbPath],
        { timeout: 20000 }
      );
    }
    if (fs.existsSync(thumbPath) && fs.statSync(thumbPath).size > 500) {
      return `/uploads/shorts/${thumbName}`;
    }
    return null;
  } catch (err) {
    logger.warn(`Poster thumbnail extraction failed for ${jobId}: ${err.message}`);
    return null;
  }
}

function updateJob(jobId, patch) {
  const idx = jobs.findIndex((j) => j.id === jobId);
  if (idx === -1) return null;
  jobs[idx] = {
    ...jobs[idx],
    ...patch,
    updatedAt: new Date().toISOString(),
  };
  saveStore();
  return jobs[idx];
}

export function enqueueMotionRenderJob({
  userId,
  prompt,
  aspectRatio = '16:9',
  durationSec = 45,
  mode = 'auto',
  voice = 'en-US-AndrewNeural',
  includeBgMusic = true,
  theme = 'auto',
  skill = '',
  websiteUrl = '',
  attachedImagePaths = [],
}) {
  const detected = autoDetectEngineAndSkill({
    prompt,
    durationSec,
    voice,
    aspectRatio,
    requestedEngine: mode,
    requestedSkill: skill || theme || 'auto',
    websiteUrl,
  });

  const jobId = `mg-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
  const now = new Date().toISOString();
  const job = {
    id: jobId,
    userId,
    status: 'QUEUED',
    progressPct: 3,
    stage: 'QUEUED',
    stageMessage: `Queued · ${detected.skillShortName} (${detected.engine})`,
    prompt: String(prompt || '').trim(),
    promptPreview: String(prompt || '').trim().slice(0, 140),
    aspectRatio,
    durationSec: Number(durationSec) || 45,
    mode: detected.engine,
    requestedMode: mode,
    voice: detected.resolvedVoice || voice,
    includeBgMusic: Boolean(includeBgMusic),
    theme: detected.skillId,
    websiteUrl: String(websiteUrl || '').trim(),
    attachedImagePaths: Array.isArray(attachedImagePaths) ? attachedImagePaths : [],
    detectedSkill: detected,
    artDirectionName: null,
    scenePreviews: [],
    thumbnailUrl: null,
    result: null,
    error: null,
    createdAt: now,
    startedAt: null,
    completedAt: null,
    updatedAt: now,
  };

  jobs.unshift(job);
  saveStore();
  triggerQueueWorker();
  return sanitizeJobForClient(job);
}

export function enqueueMultiClipJob({
  userId,
  youtubeUrl,
  clipCount = 3,
  clipDurationSeconds = 30,
  cropMode = 'blur-bg',
  platform = 'YOUTUBE',
  youtubeAccountId = null,
  socialAccountId = null,
}) {
  const jobId = `clip-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
  const now = new Date().toISOString();
  const job = {
    id: jobId,
    userId,
    jobType: 'MULTI_CLIP',
    status: 'QUEUED',
    progressPct: 4,
    stage: 'QUEUED',
    stageMessage: `Queued ${clipCount} viral 9:16 clips from YouTube URL...`,
    promptPreview: `Multi-Clip (${clipCount}×${clipDurationSeconds}s): ${String(youtubeUrl || '').trim()}`,
    aspectRatio: '9:16',
    durationSec: Number(clipDurationSeconds) || 30,
    mode: 'kashtrix-clipper',
    theme: 'multi-clip',
    detectedSkill: {
      skillShortName: `Auto Clips (${clipCount}×${clipDurationSeconds}s)`,
      source: 'kashtrix',
    },
    payload: {
      youtubeUrl,
      clipCount: Number(clipCount) || 3,
      clipDurationSeconds: Number(clipDurationSeconds) || 30,
      cropMode,
      platform,
      youtubeAccountId,
      socialAccountId,
    },
    thumbnailUrl: null,
    result: null,
    error: null,
    createdAt: now,
    startedAt: null,
    completedAt: null,
    updatedAt: now,
  };
  jobs.unshift(job);
  saveStore();
  triggerQueueWorker();
  return sanitizeJobForClient(job);
}

export function enqueueSingleShortJob({
  userId,
  platform = 'YOUTUBE',
  youtubeAccountId = null,
  socialAccountId = null,
  relatedVideoId = null,
  relatedPostId = null,
  uploadedFilePath = null,
  startSeconds = 0,
  durationSeconds = 30,
  cropMode = 'blur-bg',
  label = '9:16 Short Cut',
}) {
  const jobId = `cut-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
  const now = new Date().toISOString();
  const job = {
    id: jobId,
    userId,
    jobType: 'SINGLE_SHORT',
    status: 'QUEUED',
    progressPct: 4,
    stage: 'QUEUED',
    stageMessage: `Queued 9:16 video trim (${durationSeconds}s)...`,
    promptPreview: String(label || '9:16 Short Cut').slice(0, 120),
    aspectRatio: '9:16',
    durationSec: Number(durationSeconds) || 30,
    mode: 'kashtrix-trim',
    theme: 'single-short',
    detectedSkill: {
      skillShortName: `Quick Trim (${durationSeconds}s)`,
      source: 'kashtrix',
    },
    payload: {
      platform,
      youtubeAccountId,
      socialAccountId,
      relatedVideoId,
      relatedPostId,
      uploadedFilePath,
      startSeconds: Number(startSeconds) || 0,
      durationSeconds: Number(durationSeconds) || 30,
      cropMode,
    },
    thumbnailUrl: null,
    result: null,
    error: null,
    createdAt: now,
    startedAt: null,
    completedAt: null,
    updatedAt: now,
  };
  jobs.unshift(job);
  saveStore();
  triggerQueueWorker();
  return sanitizeJobForClient(job);
}

function sanitizeJobForClient(job) {
  if (!job) return null;
  const { attachedImagePaths, payload, ...pub } = job;
  return {
    ...pub,
    jobType: pub.jobType || 'MOTION',
    attachedImagesCount: Array.isArray(attachedImagePaths) ? attachedImagePaths.length : 0,
  };
}

export function listMotionJobsForUser(userId) {
  return jobs
    .filter((j) => j.userId === userId)
    .slice(0, 25)
    .map(sanitizeJobForClient);
}

export function getMotionJobForUser(userId, jobId) {
  const job = jobs.find((j) => j.id === jobId && j.userId === userId);
  return sanitizeJobForClient(job);
}

export function deleteMotionJobForUser(userId, jobId) {
  const idx = jobs.findIndex((j) => j.id === jobId && j.userId === userId);
  if (idx === -1) return false;
  if (jobs[idx].status === 'PROCESSING') return false;
  jobs.splice(idx, 1);
  saveStore();
  return true;
}

export function retryMotionJobForUser(userId, jobId) {
  const idx = jobs.findIndex((j) => j.id === jobId && j.userId === userId);
  if (idx === -1) return null;
  if (jobs[idx].status === 'PROCESSING' || jobs[idx].status === 'QUEUED') {
    return sanitizeJobForClient(jobs[idx]);
  }

  // Re-run with fresh skill detection & clean state
  const existing = jobs[idx];
  const updated = {
    ...existing,
    status: 'QUEUED',
    progressPct: 3,
    stage: 'QUEUED',
    stageMessage: `Re-queued · ${existing.detectedSkill?.skillShortName || existing.theme || 'Render'}`,
    error: null,
    result: null,
    thumbnailUrl: null,
    scenePreviews: [],
    autoResumeCount: 0,
    startedAt: null,
    completedAt: null,
    updatedAt: new Date().toISOString(),
  };
  jobs[idx] = updated;
  saveStore();
  triggerQueueWorker();
  return sanitizeJobForClient(updated);
}

async function runSingleJob(job) {
  const jobId = job.id;
  const jobType = job.jobType || 'MOTION';

  if (jobType === 'MULTI_CLIP') {
    updateJob(jobId, {
      status: 'PROCESSING',
      startedAt: new Date().toISOString(),
      progressPct: 18,
      stage: 'DOWNLOADING',
      stageMessage: 'Fetching video details & extracting clip segments...',
    });
    try {
      const p = job.payload || {};
      const result = await renderMultiClipsFromYouTubeUrl({
        youtubeUrl: p.youtubeUrl,
        clipCount: p.clipCount,
        clipDurationSeconds: p.clipDurationSeconds,
        cropMode: p.cropMode,
        platform: p.platform,
        youtubeAccountId: p.youtubeAccountId,
        socialAccountId: p.socialAccountId,
      });
      const firstClipUrl = result?.clips?.[0]?.publicUrl || null;
      const thumbnailUrl = firstClipUrl
        ? await extractVideoPosterThumbnail(firstClipUrl, jobId)
        : result?.sourceVideo?.thumbnail || null;
      updateJob(jobId, {
        status: 'COMPLETED',
        progressPct: 100,
        stage: 'COMPLETED',
        stageMessage: `Ready · Generated ${result.clips?.length || 0} viral 9:16 clips!`,
        thumbnailUrl,
        result: {
          jobType: 'MULTI_CLIP',
          message: `Generated ${result.clips?.length || 0} vertical 9:16 clips with viral SEO metadata!`,
          ...result,
        },
        completedAt: new Date().toISOString(),
      });
    } catch (err) {
      logger.error(`Multi-clip job ${jobId} FAILED: ${err.message}`);
      updateJob(jobId, {
        status: 'FAILED',
        stage: 'FAILED',
        stageMessage: `Failed: ${err.message}`,
        error: err.message,
        completedAt: new Date().toISOString(),
      });
    }
    return;
  }

  if (jobType === 'SINGLE_SHORT') {
    const p = job.payload || {};
    let tempDownloadedPath = null;
    updateJob(jobId, {
      status: 'PROCESSING',
      startedAt: new Date().toISOString(),
      progressPct: 15,
      stage: 'DOWNLOADING',
      stageMessage: p.uploadedFilePath
        ? 'Reading uploaded video file...'
        : 'Fetching source video...',
    });
    try {
      let sourcePath = p.uploadedFilePath || null;
      let rendered;
      let metadata;

      if (String(p.platform || 'YOUTUBE').toUpperCase() !== 'YOUTUBE' && p.socialAccountId) {
        const socialAcc = await prisma.socialAccount.findUnique({ where: { id: p.socialAccountId } });
        if (!sourcePath) {
          const post = await prisma.socialPost.findUnique({ where: { id: p.relatedPostId } });
          if (!post) throw new Error('Selected social post not found.');
          const pageUrl =
            post.permalink ||
            (post.platform === 'TIKTOK' && post.externalPostId
              ? `https://www.tiktok.com/@${(socialAcc?.handle || 'user').replace(/^@/, '')}/video/${post.externalPostId}`
              : post.platform === 'FACEBOOK' && post.externalPostId
                ? `https://www.facebook.com/watch/?v=${post.externalPostId}`
                : null);
          tempDownloadedPath = await downloadSourceVideoToTemp({
            directUrl: post.videoUrl || null,
            pageUrl,
          });
          sourcePath = tempDownloadedPath;
        }
        updateJob(jobId, { progressPct: 62, stage: 'RENDERING_VIDEO', stageMessage: 'Trimming & framing 9:16 vertical clip...' });
        [rendered, metadata] = await Promise.all([
          renderVerticalShortWithFfmpeg({ inputFilePath: sourcePath, startSeconds: p.startSeconds, durationSeconds: p.durationSeconds, cropMode: p.cropMode }),
          generateSocialReelMetadata(p.socialAccountId, p.relatedPostId || null),
        ]);
      } else {
        if (!sourcePath) {
          const ytVideo = await prisma.video.findUnique({ where: { id: p.relatedVideoId } });
          if (!ytVideo) throw new Error('Selected YouTube video not found.');
          tempDownloadedPath = await downloadSourceVideoToTemp({
            pageUrl: `https://www.youtube.com/watch?v=${ytVideo.videoId}`,
          });
          sourcePath = tempDownloadedPath;
        }
        updateJob(jobId, { progressPct: 62, stage: 'RENDERING_VIDEO', stageMessage: 'Trimming 9:16 Short & generating SEO...' });
        [rendered, metadata] = await Promise.all([
          renderVerticalShortWithFfmpeg({ inputFilePath: sourcePath, startSeconds: p.startSeconds, durationSeconds: p.durationSeconds, cropMode: p.cropMode }),
          generateShortsMetadataForRelatedVideo(p.youtubeAccountId, p.relatedVideoId || null),
        ]);
      }

      const thumbnailUrl = await extractVideoPosterThumbnail(rendered.publicUrl, jobId);
      updateJob(jobId, {
        status: 'COMPLETED',
        progressPct: 100,
        stage: 'COMPLETED',
        stageMessage: `Ready · 9:16 Short (${rendered.durationSeconds}s · ${rendered.sizeMB} MB)`,
        thumbnailUrl,
        result: {
          jobType: 'SINGLE_SHORT',
          message: '9:16 Short ready with SEO metadata!',
          platform: p.platform || 'YOUTUBE',
          short: rendered,
          metadata,
        },
        completedAt: new Date().toISOString(),
      });
    } catch (err) {
      logger.error(`Single short job ${jobId} FAILED: ${err.message}`);
      updateJob(jobId, {
        status: 'FAILED',
        stage: 'FAILED',
        stageMessage: `Failed: ${err.message}`,
        error: err.message,
        completedAt: new Date().toISOString(),
      });
    } finally {
      if (tempDownloadedPath && fs.existsSync(tempDownloadedPath)) {
        fs.unlink(tempDownloadedPath, () => {});
      }
    }
    return;
  }

  updateJob(jobId, {
    status: 'PROCESSING',
    startedAt: new Date().toISOString(),
    progressPct: 6,
    stage: 'STARTING',
    stageMessage: `Starting ${job.detectedSkill.skillShortName} studio render...`,
  });

  // Gentle smooth progress ticker while Chromium + FFmpeg renders frames
  let renderTicker = null;
  const startRenderTicker = () => {
    if (renderTicker) return;
    renderTicker = setInterval(() => {
      const cur = jobs.find((j) => j.id === jobId);
      if (!cur || cur.status !== 'PROCESSING') {
        clearInterval(renderTicker);
        renderTicker = null;
        return;
      }
      if (cur.progressPct >= 75 && cur.progressPct < 93) {
        updateJob(jobId, {
          progressPct: Math.min(93, cur.progressPct + 2),
        });
      }
    }, 3500);
  };

  try {
    let result = null;
    if (job.mode === 'hyperframes') {
      result = await generateAndRenderHyperframesVideo({
        prompt: job.prompt,
        aspectRatio: job.aspectRatio,
        targetDurationSec: job.durationSec,
        voice: job.voice,
        includeBgMusic: job.includeBgMusic,
        theme: job.theme,
        websiteUrl: job.websiteUrl,
        attachedImagePaths: job.attachedImagePaths || [],
        onProgress: ({ pct, stage, message, artDirectionName, scenePreviews }) => {
          const patch = {
            progressPct: Math.max(6, Math.min(94, Number(pct) || 10)),
            stage: stage || 'PROCESSING',
            stageMessage: message || 'Rendering...',
          };
          if (artDirectionName) patch.artDirectionName = artDirectionName;
          if (Array.isArray(scenePreviews)) patch.scenePreviews = scenePreviews;
          updateJob(jobId, patch);
          if (stage === 'RENDERING_VIDEO') startRenderTicker();
        },
      });
    } else if (job.mode === 'infographic') {
      updateJob(jobId, {
        progressPct: 28,
        stage: 'VOICEOVER',
        stageMessage: 'Generating voiceover & 60fps animated infographic scenes...',
      });
      const isLight =
        job.theme === 'apple_light_3d' ||
        job.theme === 'editorial_pastel' ||
        job.theme === 'swiss_editorial';
      result = await generateAndRenderInfographicVideo({
        prompt: job.prompt,
        aspectRatio: job.aspectRatio,
        targetDurationSec: job.durationSec,
        voice: job.voice,
        includeBgMusic: job.includeBgMusic,
        theme: isLight ? 'light' : 'dark',
        attachedImagePaths: job.attachedImagePaths || [],
      });
    } else {
      updateJob(jobId, {
        progressPct: 35,
        stage: 'RENDERING_VIDEO',
        stageMessage: 'Compiling & rendering 60fps Quick Intro...',
      });
      result = await generateAndRenderMotionGraphics({
        prompt: job.prompt,
        aspectRatio: job.aspectRatio,
        durationSec: job.durationSec,
      });
    }

    if (renderTicker) {
      clearInterval(renderTicker);
      renderTicker = null;
    }

    updateJob(jobId, {
      progressPct: 96,
      stage: 'EXTRACTING_THUMB',
      stageMessage: 'Extracting HD preview thumbnail & finalizing MP4...',
    });

    const thumbnailUrl = await extractVideoPosterThumbnail(result?.video?.publicUrl, jobId);

    const enrichedResult = {
      message: `Rendered ${result.video.durationSeconds}s Film via "${job.detectedSkill.skillShortName}" (${result.video.sizeMB} MB)!`,
      mode: job.mode,
      detectedEngine: job.mode,
      detectedSkill: job.detectedSkill,
      thumbnailUrl,
      ...result,
    };

    updateJob(jobId, {
      status: 'COMPLETED',
      progressPct: 100,
      stage: 'COMPLETED',
      stageMessage: `Ready · ${result.video.resolution} · ${result.video.durationSeconds}s · ${result.video.sizeMB} MB`,
      artDirectionName: result.artDirectionName || job.artDirectionName,
      thumbnailUrl,
      result: enrichedResult,
      completedAt: new Date().toISOString(),
    });
    logger.info(`Background motion render job ${jobId} COMPLETED (${result.video.fileName}).`);
  } catch (err) {
    if (renderTicker) {
      clearInterval(renderTicker);
      renderTicker = null;
    }
    logger.error(`Background motion render job ${jobId} FAILED: ${err.message}`);
    updateJob(jobId, {
      status: 'FAILED',
      stage: 'FAILED',
      stageMessage: `Failed: ${err.message}`,
      error: err.message,
      completedAt: new Date().toISOString(),
    });
  }
}

async function triggerQueueWorker() {
  if (workerRunning) return;
  workerRunning = true;
  try {
    while (true) {
      // Pick oldest QUEUED job (FIFO)
      const nextJob = [...jobs].reverse().find((j) => j.status === 'QUEUED');
      if (!nextJob) break;
      await runSingleJob(nextJob);
    }
  } finally {
    workerRunning = false;
  }
}
