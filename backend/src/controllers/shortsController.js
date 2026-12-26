import fs from 'fs';
import { google } from 'googleapis';
import { prisma } from '../config/db.js';
import {
  renderVerticalShortWithFfmpeg,
  downloadSourceVideoToTemp,
  renderMultiClipsFromYouTubeUrl,
  generateShortsMetadataForRelatedVideo,
  generateSocialReelMetadata,
  publishApprovedShortToYouTube,
} from '../services/shortsService.js';
import {
  generateAndRenderMotionGraphics,
  generateAndRenderInfographicVideo,
} from '../services/motionGraphicsService.js';
import { generateAndRenderHyperframesVideo } from '../services/hyperframesService.js';
import {
  listAvailableVideoSkills,
  autoDetectEngineAndSkill,
} from '../services/externalSkillsService.js';
import { analyzeUserIntentNLU } from '../services/nluIntentService.js';
import {
  resolveSkillAudioProfile,
  getMasterPromptForSkill,
  analyzeAndEnhanceSkillPrompt,
} from '../services/skillMasterPrompts.js';
import {
  enqueueMotionRenderJob,
  enqueueMultiClipJob,
  enqueueSingleShortJob,
  listMotionJobsForUser,
  getMotionJobForUser,
  deleteMotionJobForUser,
  retryMotionJobForUser,
} from '../services/motionQueueService.js';
import { getAuthorizedClient } from '../services/youtubeService.js';
import { AppError } from '../middlewares/errorHandler.js';

async function assertAccount(userId, accountId) {
  const account = await prisma.youTubeAccount.findFirst({
    where: { id: accountId, userId },
  });
  if (!account) throw new AppError('YouTube account not found.', 404);
  return account;
}

export async function createShortDraft(req, res) {
  const {
    platform = 'YOUTUBE',
    youtubeAccountId,
    socialAccountId,
    relatedVideoId,
    relatedPostId,
    startSeconds = 0,
    durationSeconds = 30,
    cropMode = 'blur-bg',
    asyncQueue = 'true',
  } = req.body || {};

  const uploadedPath = req.files?.video?.[0]?.path || null;
  const normalizedPlatform = String(platform || 'YOUTUBE').toUpperCase();
  let tempDownloadedPath = null;

  // Non-blocking background queue (default so clicking Render never stalls or times out!)
  if (asyncQueue === true || asyncQueue === 'true') {
    let label = '9:16 Short Cut';
    if (normalizedPlatform !== 'YOUTUBE' && socialAccountId) {
      const socialAcc = await prisma.socialAccount.findFirst({ where: { id: socialAccountId, userId: req.user.id } });
      if (!socialAcc) throw new AppError(`${normalizedPlatform} account not found.`, 404);
      if (!uploadedPath && !relatedPostId) throw new AppError('Select a video post OR upload a local MP4/MOV file.', 400);
      label = `${socialAcc.platform} Reel (${durationSeconds}s)`;
    } else {
      const account = await assertAccount(req.user.id, youtubeAccountId);
      if (!uploadedPath && !relatedVideoId) throw new AppError('Select a YouTube video OR upload a local MP4/MOV file.', 400);
      if (relatedVideoId) {
        const ytVid = await prisma.video.findFirst({ where: { id: relatedVideoId, youtubeAccountId: account.id } });
        if (ytVid) label = `Short Cut: ${ytVid.title.slice(0, 60)}`;
      }
    }
    const job = enqueueSingleShortJob({
      userId: req.user.id,
      platform: normalizedPlatform,
      youtubeAccountId: normalizedPlatform === 'YOUTUBE' ? youtubeAccountId : null,
      socialAccountId: normalizedPlatform !== 'YOUTUBE' ? socialAccountId : null,
      relatedVideoId: relatedVideoId || null,
      relatedPostId: relatedPostId || null,
      uploadedFilePath: uploadedPath,
      startSeconds,
      durationSeconds,
      cropMode,
      label,
    });
    return res.status(202).json({
      queued: true,
      message: `Added "${label}" to Render Queue — downloading & cutting in background!`,
      job,
    });
  }

  try {
    if (normalizedPlatform !== 'YOUTUBE' && socialAccountId) {
      const socialAcc = await prisma.socialAccount.findFirst({
        where: { id: socialAccountId, userId: req.user.id },
      });
      if (!socialAcc) throw new AppError(`${normalizedPlatform} account not found.`, 404);

      let sourcePath = uploadedPath;
      if (!sourcePath) {
        if (!relatedPostId) {
          throw new AppError(
            'Select an existing video post from the dropdown OR upload a local video file.',
            400
          );
        }
        const post = await prisma.socialPost.findFirst({
          where: { id: relatedPostId, socialAccountId: socialAcc.id },
        });
        if (!post) throw new AppError('Selected social post not found.', 404);

        const pageUrl =
          post.permalink ||
          (post.platform === 'TIKTOK' && post.externalPostId
            ? `https://www.tiktok.com/@${(socialAcc.handle || 'user').replace(/^@/, '')}/video/${post.externalPostId}`
            : post.platform === 'FACEBOOK' && post.externalPostId
              ? `https://www.facebook.com/watch/?v=${post.externalPostId}`
              : null);

        tempDownloadedPath = await downloadSourceVideoToTemp({
          directUrl: post.videoUrl || null,
          pageUrl,
        });
        sourcePath = tempDownloadedPath;
      }

      const [rendered, metadata] = await Promise.all([
        renderVerticalShortWithFfmpeg({
          inputFilePath: sourcePath,
          startSeconds,
          durationSeconds,
          cropMode,
        }),
        generateSocialReelMetadata(socialAcc.id, relatedPostId || null),
      ]);

      return res.status(201).json({
        message: `9:16 ${socialAcc.platform} Reel/Video rendered with FFmpeg & caption ready!`,
        platform: socialAcc.platform,
        short: rendered,
        metadata,
      });
    }

    const account = await assertAccount(req.user.id, youtubeAccountId);
    let sourcePath = uploadedPath;
    if (!sourcePath) {
      if (!relatedVideoId) {
        throw new AppError(
          'Select an existing YouTube video from the dropdown OR upload a local video file.',
          400
        );
      }
      const ytVideo = await prisma.video.findFirst({
        where: { id: relatedVideoId, youtubeAccountId: account.id },
      });
      if (!ytVideo) throw new AppError('Selected YouTube video not found.', 404);

      tempDownloadedPath = await downloadSourceVideoToTemp({
        pageUrl: `https://www.youtube.com/watch?v=${ytVideo.videoId}`,
      });
      sourcePath = tempDownloadedPath;
    }

    const [rendered, metadata] = await Promise.all([
      renderVerticalShortWithFfmpeg({
        inputFilePath: sourcePath,
        startSeconds,
        durationSeconds,
        cropMode,
      }),
      generateShortsMetadataForRelatedVideo(account.id, relatedVideoId || null),
    ]);

    res.status(201).json({
      message:
        '9:16 YouTube Short rendered with FFmpeg & SEO metadata ready! Preview and approve to upload.',
      platform: 'YOUTUBE',
      short: rendered,
      metadata,
    });
  } finally {
    if (tempDownloadedPath && fs.existsSync(tempDownloadedPath)) {
      fs.unlink(tempDownloadedPath, () => {});
    }
  }
}

export async function approveAndUploadShort(req, res) {
  const {
    youtubeAccountId,
    fileName,
    title,
    description,
    tags,
    privacyStatus = 'public',
    userConfirmed,
  } = req.body || {};

  if (!userConfirmed) {
    throw new AppError('Explicit user permission (userConfirmed: true) is required before uploading.', 400);
  }

  const account = await assertAccount(req.user.id, youtubeAccountId);
  const parsedTags = Array.isArray(tags)
    ? tags
    : typeof tags === 'string'
      ? tags
          .split(',')
          .map((t) => t.trim())
          .filter(Boolean)
      : [];

  const result = await publishApprovedShortToYouTube(account.id, {
    fileName,
    title,
    description,
    tags: parsedTags,
    privacyStatus,
  });

  res.json({
    message: 'YouTube Short uploaded live to YouTube!',
    ...result,
  });
}

export async function createMultiClipsFromUrl(req, res) {
  const {
    youtubeUrl,
    clipCount = 3,
    clipDurationSeconds = 30,
    cropMode = 'blur-bg',
    platform = 'YOUTUBE',
    youtubeAccountId = null,
    socialAccountId = null,
    asyncQueue = true,
  } = req.body || {};

  const normalizedPlatform = String(platform || 'YOUTUBE').toUpperCase();

  if (normalizedPlatform === 'YOUTUBE' && youtubeAccountId) {
    await assertAccount(req.user.id, youtubeAccountId);
  } else if (normalizedPlatform !== 'YOUTUBE' && socialAccountId) {
    const sAcc = await prisma.socialAccount.findFirst({
      where: { id: socialAccountId, userId: req.user.id },
    });
    if (!sAcc) throw new AppError(`${normalizedPlatform} account not found.`, 404);
  }

  if (asyncQueue === true || asyncQueue === 'true') {
    const job = enqueueMultiClipJob({
      userId: req.user.id,
      youtubeUrl,
      clipCount,
      clipDurationSeconds,
      cropMode,
      platform: normalizedPlatform,
      youtubeAccountId,
      socialAccountId,
    });
    return res.status(202).json({
      queued: true,
      message: `Queued ${clipCount} viral 9:16 clips from YouTube URL — processing in background!`,
      job,
    });
  }

  const result = await renderMultiClipsFromYouTubeUrl({
    youtubeUrl,
    clipCount,
    clipDurationSeconds,
    cropMode,
    platform: normalizedPlatform,
    youtubeAccountId,
    socialAccountId,
  });

  res.status(201).json({
    message: `Generated ${result.clips.length} vertical 9:16 clips with FFmpeg & viral SEO metadata!`,
    ...result,
  });
}

export async function listMotionSkills(req, res) {
  const catalog = listAvailableVideoSkills();
  const enrich = (s) => ({
    ...s,
    audioProfile: resolveSkillAudioProfile(s.id, ''),
  });
  res.json({
    ...catalog,
    externalSkills: (catalog.externalSkills || []).map(enrich),
    builtInSkills: (catalog.builtInSkills || []).map(enrich),
  });
}

export async function getSkillMasterPrompt(req, res) {
  const skillId = String(req.params.skillId || 'ae_kinetic_ad').trim();
  const data = getMasterPromptForSkill(skillId);
  res.json(data);
}

export async function enhanceSkillPrompt(req, res) {
  const {
    prompt = '',
    skillId = 'auto',
    durationSec = 45,
    aspectRatio = '16:9',
    voice = 'auto',
    referenceUrl = '',
    websiteUrl = '',
  } = req.body || {};

  const resolvedRefUrl = String(referenceUrl || websiteUrl || '').trim();

  // NLU human natural-language intent detection first (understands English, Hindi, Hinglish, casual speech!)
  const nluDet = await analyzeUserIntentNLU({
    prompt,
    durationSec,
    voice,
    aspectRatio,
    requestedSkill: skillId || 'auto',
    websiteUrl: resolvedRefUrl,
  });
  const resolvedSkillId =
    skillId && skillId !== 'auto' ? skillId : nluDet.skillId || 'ae_kinetic_ad';

  const result = await analyzeAndEnhanceSkillPrompt({
    prompt,
    skillId: resolvedSkillId,
    durationSec,
    aspectRatio,
    voice: voice && voice !== 'auto' ? voice : nluDet.recommendedVoice || voice,
    referenceUrl: resolvedRefUrl,
    nluIntent: nluDet.nluIntent || null,
  });
  res.json({
    ...result,
    nluPowered: Boolean(nluDet.nluPowered),
    nluIntent: nluDet.nluIntent || null,
  });
}

export async function detectMotionSkill(req, res) {
  const {
    prompt = '',
    durationSec = 45,
    voice = 'en-US-AndrewNeural',
    aspectRatio = '16:9',
    mode = 'auto',
    theme = 'auto',
    skill = '',
    websiteUrl = '',
  } = req.body || {};

  const detection = await analyzeUserIntentNLU({
    prompt,
    durationSec,
    voice,
    aspectRatio,
    requestedEngine: mode,
    requestedSkill: skill || theme || 'auto',
    websiteUrl,
  });

  res.json({
    ...detection,
    audioProfile: resolveSkillAudioProfile(detection.skillId || theme, prompt),
  });
}

export async function listMotionJobs(req, res) {
  const jobs = listMotionJobsForUser(req.user.id);
  res.json({ jobs });
}

export async function getMotionJob(req, res) {
  const job = getMotionJobForUser(req.user.id, req.params.jobId);
  if (!job) throw new AppError('Render job not found.', 404);
  res.json({ job });
}

export async function removeMotionJob(req, res) {
  const ok = deleteMotionJobForUser(req.user.id, req.params.jobId);
  if (!ok) throw new AppError('Job not found or currently rendering.', 400);
  res.json({ message: 'Render job removed.' });
}

export async function retryMotionJob(req, res) {
  const job = retryMotionJobForUser(req.user.id, req.params.jobId);
  if (!job) throw new AppError('Render job not found.', 404);
  res.status(202).json({
    queued: true,
    message: `Restarted "${job.detectedSkill?.skillShortName || job.theme}" in background Render Queue!`,
    job,
  });
}

export async function createMotionGraphicsVideo(req, res) {
  const {
    prompt,
    aspectRatio = '9:16',
    durationSec = 45,
    mode = 'auto',
    voice = 'en-US-AndrewNeural',
    includeBgMusic = true,
    theme = 'auto',
    skill = '',
    websiteUrl = '',
    asyncQueue = 'true',
  } = req.body || {};

  const attachedImagePaths = Array.isArray(req.files)
    ? req.files.map((f) => f.path).filter(Boolean)
    : [];

  if (!String(prompt || '').trim()) {
    throw new AppError('Please describe your video topic / motion graphics prompt.', 400);
  }

  // Non-blocking background queue mode (default for UI so button NEVER gets stuck!)
  if (asyncQueue === true || asyncQueue === 'true') {
    const job = enqueueMotionRenderJob({
      userId: req.user.id,
      prompt,
      aspectRatio,
      durationSec: Number(durationSec) || 45,
      mode,
      voice,
      includeBgMusic: includeBgMusic === true || includeBgMusic === 'true',
      theme,
      skill,
      websiteUrl,
      attachedImagePaths,
    });
    return res.status(202).json({
      queued: true,
      message: `Added to Render Queue (${job.detectedSkill.skillShortName}) — generating in background!`,
      job,
    });
  }

  const detected = autoDetectEngineAndSkill({
    prompt,
    durationSec,
    voice,
    aspectRatio,
    requestedEngine: mode,
    requestedSkill: skill || theme || 'auto',
    websiteUrl,
  });

  const resolvedMode = detected.engine;
  const resolvedSkill = detected.skillId;
  const resolvedVoice = detected.resolvedVoice || voice;

  if (resolvedMode === 'hyperframes') {
    const result = await generateAndRenderHyperframesVideo({
      prompt,
      aspectRatio,
      targetDurationSec: Number(durationSec) || 45,
      voice: resolvedVoice,
      includeBgMusic: includeBgMusic === true || includeBgMusic === 'true',
      theme: resolvedSkill,
      websiteUrl: String(websiteUrl || '').trim(),
      attachedImagePaths,
    });
    return res.status(201).json({
      message: `Rendered ${result.video.durationSeconds}s Dynamic Film via "${detected.skillShortName}" — ${result.artDirectionName} (${result.video.sizeMB} MB)!`,
      mode: 'hyperframes',
      detectedEngine: resolvedMode,
      detectedSkill: detected,
      ...result,
    });
  }

  if (resolvedMode === 'infographic') {
    const isLight = resolvedSkill === 'apple_light_3d' || resolvedSkill === 'editorial_pastel' || String(theme || '').toLowerCase() === 'light';
    const result = await generateAndRenderInfographicVideo({
      prompt,
      aspectRatio,
      targetDurationSec: Number(durationSec) || 45,
      voice: resolvedVoice,
      includeBgMusic: includeBgMusic === true || includeBgMusic === 'true',
      theme: isLight ? 'light' : 'dark',
      attachedImagePaths,
    });
    return res.status(201).json({
      message: `Rendered ${result.video.durationSeconds}s 60fps Editorial Vector Motion Video with Neural Voiceover (${result.video.sizeMB} MB)!`,
      mode: 'infographic',
      detectedEngine: resolvedMode,
      detectedSkill: detected,
      ...result,
    });
  }

  const result = await generateAndRenderMotionGraphics({
    prompt,
    aspectRatio,
    durationSec: Number(durationSec) || 6,
  });
  res.status(201).json({
    message: `Rendered 60fps ${result.video.resolution} Motion Graphics MP4 (${result.video.sizeMB} MB)!`,
    mode: 'intro',
    detectedEngine: resolvedMode,
    detectedSkill: detected,
    ...result,
  });
}

export async function getShortProcessingStatus(req, res) {
  const { accountId, youtubeVideoId } = req.params;
  const account = await assertAccount(req.user.id, accountId);
  const { oauth2Client } = await getAuthorizedClient(account.id);
  const youtube = google.youtube({ version: 'v3', auth: oauth2Client });

  const response = await youtube.videos.list({
    part: ['status', 'processingDetails'],
    id: [youtubeVideoId],
  });

  const item = response.data.items?.[0];
  if (!item) {
    return res.json({
      youtubeVideoId,
      uploadStatus: 'unknown',
      processingStatus: 'processing',
      progressPct: 10,
      timeLeftMs: null,
      ready: false,
    });
  }

  const uploadStatus = item.status?.uploadStatus || 'uploaded';
  const processingStatus = item.processingDetails?.processingStatus || 'processing';
  const progress = item.processingDetails?.processingProgress || {};
  const partsTotal = Number(progress.partsTotal || 0);
  const partsProcessed = Number(progress.partsProcessed || 0);
  const ready = uploadStatus === 'processed' || processingStatus === 'succeeded';
  const failed = uploadStatus === 'failed' || uploadStatus === 'rejected' || processingStatus === 'failed';

  const progressPct = ready
    ? 100
    : partsTotal > 0
      ? Math.min(98, Math.round((partsProcessed / partsTotal) * 100))
      : 35;

  res.json({
    youtubeVideoId,
    uploadStatus,
    processingStatus,
    privacyStatus: item.status?.privacyStatus || null,
    progressPct,
    timeLeftMs: progress.timeLeftMs ? Number(progress.timeLeftMs) : null,
    failureReason:
      item.status?.failureReason ||
      item.status?.rejectionReason ||
      item.processingDetails?.processingFailureReason ||
      null,
    ready,
    failed,
  });
}
