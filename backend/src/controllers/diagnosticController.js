import { prisma, serializeBigInt } from '../config/db.js';
import {
  diagnoseChannelVideos,
  importImpressionsCsv,
  computeChannelBaselines,
} from '../services/diagnosticService.js';
import {
  generateVideoOptimization,
  applyOptimizationToYouTube,
  oneClickFullOptimizeAndApply,
  generateThumbnailImage,
  applyGeneratedThumbnailToYouTube,
  generateChannelRevivalPlan,
  fixAllStuckVideos,
  executeChannelRevivalActions,
} from '../services/aiOptimizerService.js';
import { runAiKeywordAudit, autoFixChecklistItem } from '../services/seoScorecardService.js';
import { updateVideoThumbnail } from '../services/youtubeService.js';
import { AppError } from '../middlewares/errorHandler.js';

async function assertAccount(userId, accountId) {
  const account = await prisma.youTubeAccount.findFirst({
    where: { id: accountId, userId },
  });
  if (!account) throw new AppError('YouTube account not found.', 404);
  return account;
}

export async function getDiagnosticsReport(req, res) {
  const account = await assertAccount(req.user.id, req.params.accountId);

  const videos = await prisma.video.findMany({
    where: { youtubeAccountId: account.id },
    orderBy: { publishedAt: 'desc' },
  });

  const baselines = computeChannelBaselines(videos);

  const matrix = {
    HEALTHY: [],
    PACKAGING_ISSUE: [],
    HOOK_ISSUE: [],
    BOTH_OFF: [],
    STUCK_LOW_IMPRESSIONS: [],
  };

  for (const v of videos) {
    const key = v.diagnosisStatus || 'HEALTHY';
    if (matrix[key]) matrix[key].push(v);
  }

  res.json(
    serializeBigInt({
      accountId: account.id,
      channelTitle: account.channelTitle,
      baselines,
      counts: {
        HEALTHY: matrix.HEALTHY.length,
        PACKAGING_ISSUE: matrix.PACKAGING_ISSUE.length,
        HOOK_ISSUE: matrix.HOOK_ISSUE.length,
        BOTH_OFF: matrix.BOTH_OFF.length,
        STUCK_LOW_IMPRESSIONS: matrix.STUCK_LOW_IMPRESSIONS.length,
      },
      matrix,
    })
  );
}

export async function runChannelDiagnostics(req, res) {
  const account = await assertAccount(req.user.id, req.params.accountId);
  const report = await diagnoseChannelVideos(account.id);

  res.json({
    message: 'Diagnostic engine completed analysis.',
    ...report,
  });
}

export async function importStudioCsv(req, res) {
  const account = await assertAccount(req.user.id, req.params.accountId);
  const csvText = req.file ? req.file.buffer.toString('utf8') : req.body?.csvText;

  if (!csvText) {
    throw new AppError('Provide either a CSV file upload or csvText in request body.', 400);
  }

  const result = await importImpressionsCsv(account.id, csvText);
  res.json({
    message: `Imported impressions/CTR for ${result.updatedCount} videos and re-ran diagnostics.`,
    ...result,
  });
}

export async function optimizeVideoWithAi(req, res) {
  const video = await prisma.video.findFirst({
    where: { id: req.params.videoId, youtubeAccount: { userId: req.user.id } },
  });
  if (!video) throw new AppError('Video not found.', 404);

  const result = await generateVideoOptimization(video.id);
  res.json(result);
}

export async function applyAiOptimization(req, res) {
  const video = await prisma.video.findFirst({
    where: { id: req.params.videoId, youtubeAccount: { userId: req.user.id } },
  });
  if (!video) throw new AppError('Video not found.', 404);

  const { title, description, tags, suggestedThumbnailPrompt, logId } = req.body;
  const result = await applyOptimizationToYouTube(video.id, {
    title,
    description,
    tags,
    suggestedThumbnailPrompt,
    logId,
  });

  res.json(
    serializeBigInt({
      message: 'Optimization applied directly to YouTube and logged.',
      ...result,
    })
  );
}

export async function oneClickFixVideo(req, res) {
  const video = await prisma.video.findFirst({
    where: { id: req.params.videoId, youtubeAccount: { userId: req.user.id } },
  });
  if (!video) throw new AppError('Video not found.', 404);

  const result = await oneClickFullOptimizeAndApply(video.id);

  res.json(serializeBigInt(result));
}

export async function generateAndApplyThumbnail(req, res) {
  const video = await prisma.video.findFirst({
    where: { id: req.params.videoId, youtubeAccount: { userId: req.user.id } },
  });
  if (!video) throw new AppError('Video not found.', 404);

  const { textOverlay, imageGenerationPrompt, applyToYouTube = false } = req.body || {};
  const thumbnail = await generateThumbnailImage(video, {
    textOverlay,
    imageGenerationPrompt,
  });

  let thumbnailAppliedToYouTube = false;
  let thumbnailWarning = null;

  if (applyToYouTube) {
    try {
      const ytThumbRes = await updateVideoThumbnail(
        video.youtubeAccountId,
        video.videoId,
        thumbnail.filePath
      );
      const liveThumbUrl =
        ytThumbRes.items?.[0]?.high?.url ||
        ytThumbRes.items?.[0]?.medium?.url ||
        ytThumbRes.items?.[0]?.default?.url ||
        thumbnail.publicUrl;

      await prisma.video.update({
        where: { id: video.id },
        data: { thumbnailUrl: liveThumbUrl },
      });
      thumbnailAppliedToYouTube = true;
    } catch (err) {
      thumbnailWarning = err.message;
    }
  }

  res.json(
    serializeBigInt({
      message: thumbnailAppliedToYouTube
        ? 'Thumbnail generated and applied live to YouTube!'
        : 'Thumbnail generated! Preview it and click "Apply to YouTube" if you like it.',
      thumbnail,
      thumbnailAppliedToYouTube,
      thumbnailWarning,
    })
  );
}

export async function applyPreviewedThumbnail(req, res) {
  const video = await prisma.video.findFirst({
    where: { id: req.params.videoId, youtubeAccount: { userId: req.user.id } },
  });
  if (!video) throw new AppError('Video not found.', 404);

  const { publicUrl } = req.body || {};
  const result = await applyGeneratedThumbnailToYouTube(video.id, publicUrl);

  res.json(
    serializeBigInt({
      message: 'Generated thumbnail applied live to YouTube!',
      ...result,
    })
  );
}

export async function runChannelRevivalAudit(req, res) {
  const account = await assertAccount(req.user.id, req.params.accountId);
  const result = await generateChannelRevivalPlan(account.id);
  res.json(serializeBigInt(result));
}

export async function applyChannelRevivalPlan(req, res) {
  const account = await assertAccount(req.user.id, req.params.accountId);
  const { actions = [] } = req.body || {};
  const result = await executeChannelRevivalActions(account.id, actions);
  res.json(serializeBigInt(result));
}

export async function batchFixAllStuck(req, res) {
  const account = await assertAccount(req.user.id, req.params.accountId);
  const result = await fixAllStuckVideos(account.id);
  res.json(serializeBigInt(result));
}

export async function runVideoKeywordAudit(req, res) {
  const video = await prisma.video.findFirst({
    where: { id: req.params.videoId, youtubeAccount: { userId: req.user.id } },
  });
  if (!video) throw new AppError('Video not found.', 404);

  const result = await runAiKeywordAudit(video.id);
  res.json(serializeBigInt(result));
}

export async function fixSingleChecklistItem(req, res) {
  const video = await prisma.video.findFirst({
    where: { id: req.params.videoId, youtubeAccount: { userId: req.user.id } },
  });
  if (!video) throw new AppError('Video not found.', 404);

  const { checkId } = req.body || {};
  if (!checkId) throw new AppError('checkId is required.', 400);

  const result = await autoFixChecklistItem(video.id, checkId);
  res.json(serializeBigInt(result));
}
