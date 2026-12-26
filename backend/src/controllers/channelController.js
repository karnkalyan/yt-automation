import { prisma, serializeBigInt } from '../config/db.js';
import { syncYouTubeAccount } from '../services/syncService.js';
import { ensureReachReportingJob } from '../services/analyticsService.js';
import { computeChannelBaselines } from '../services/diagnosticService.js';
import {
  fetchChannelBranding,
  updateChannelBranding,
  uploadAndSetChannelBanner,
} from '../services/youtubeService.js';
import {
  generateChannelBrandingOptimization,
  generateChannelNextVideoIdeas,
  generateViralVideoScript,
  generateChannelBannerImage,
  resolveBannerFilePath,
} from '../services/aiOptimizerService.js';
import { AppError } from '../middlewares/errorHandler.js';

async function assertAccountOwnership(userId, accountId) {
  const account = await prisma.youTubeAccount.findFirst({
    where: { id: accountId, userId },
  });
  if (!account) {
    throw new AppError('YouTube account not found or access denied.', 404);
  }
  return account;
}

export async function listChannels(req, res) {
  const accounts = await prisma.youTubeAccount.findMany({
    where: { userId: req.user.id },
    orderBy: { createdAt: 'asc' },
    select: {
      id: true,
      channelId: true,
      channelTitle: true,
      customUrl: true,
      thumbnailUrl: true,
      subscriberCount: true,
      totalViews: true,
      videoCount: true,
      lastSyncedAt: true,
      _count: {
        select: {
          videos: { where: { isDeleted: false } },
          automationRules: true,
          uploadJobs: true,
        },
      },
    },
  });

  res.json({ channels: serializeBigInt(accounts) });
}

export async function getChannelOverview(req, res) {
  const account = await assertAccountOwnership(req.user.id, req.params.accountId);

  const [videos, recentOptimizations, pendingUploads, unansweredComments] = await Promise.all([
    prisma.video.findMany({
      where: { youtubeAccountId: account.id, isDeleted: false },
      orderBy: { publishedAt: 'desc' },
      include: {
        optimizationLogs: {
          where: { appliedToYouTube: true },
          orderBy: { appliedAt: 'desc' },
          take: 1,
          select: { id: true, oldTitle: true, newTitle: true, appliedAt: true },
        },
      },
    }),
    prisma.videoOptimizationLog.count({
      where: {
        video: { youtubeAccountId: account.id },
        appliedToYouTube: true,
      },
    }),
    prisma.uploadJob.count({
      where: {
        youtubeAccountId: account.id,
        status: 'PENDING',
      },
    }),
    prisma.comment.count({
      where: {
        video: { youtubeAccountId: account.id },
        isReplied: false,
      },
    }),
  ]);

  const baselines = computeChannelBaselines(videos);

  const diagnosisBreakdown = {
    HEALTHY: 0,
    PACKAGING_ISSUE: 0,
    HOOK_ISSUE: 0,
    BOTH_OFF: 0,
    STUCK_LOW_IMPRESSIONS: 0,
  };

  for (const v of videos) {
    if (v.diagnosisStatus && diagnosisBreakdown[v.diagnosisStatus] !== undefined) {
      diagnosisBreakdown[v.diagnosisStatus]++;
    }
  }

  const stuckCount =
    diagnosisBreakdown.PACKAGING_ISSUE +
    diagnosisBreakdown.HOOK_ISSUE +
    diagnosisBreakdown.BOTH_OFF +
    diagnosisBreakdown.STUCK_LOW_IMPRESSIONS;

  const recentVideosChart = videos.slice(0, 12).reverse().map((v) => ({
    id: v.id,
    title: v.title.length > 24 ? `${v.title.slice(0, 24)}...` : v.title,
    views: Number(v.viewCount),
    apv: Number(v.averageViewPercentage.toFixed(1)),
    ctr: v.ctr !== null ? Number(v.ctr) : null,
    status: v.diagnosisStatus,
  }));

  res.json(
    serializeBigInt({
      channel: {
        id: account.id,
        channelId: account.channelId,
        channelTitle: account.channelTitle,
        customUrl: account.customUrl,
        thumbnailUrl: account.thumbnailUrl,
        subscriberCount: account.subscriberCount,
        totalViews: account.totalViews,
        videoCount: account.videoCount,
        lastSyncedAt: account.lastSyncedAt,
      },
      kpis: {
        totalVideosSynced: videos.length,
        avgCtr: baselines.avgCtr,
        avgApv: baselines.avgApv,
        avgViews: baselines.avgViews,
        stuckVideosCount: stuckCount,
        appliedOptimizations: recentOptimizations,
        pendingUploads,
        unansweredComments,
      },
      diagnosisBreakdown,
      recentVideosChart,
      priorityStuckVideos: videos
        .filter((v) => v.diagnosisStatus && v.diagnosisStatus !== 'HEALTHY')
        .slice(0, 6),
    })
  );
}

export async function triggerChannelSync(req, res) {
  const account = await assertAccountOwnership(req.user.id, req.params.accountId);
  const maxVideos = Math.min(Number(req.body?.maxVideos || 150), 250);
  const result = await syncYouTubeAccount(account.id, { maxVideos });

  res.json(
    serializeBigInt({
      message: `Synced ${result.videosSynced} active video(s)${result.deletedVideosRemoved ? ` and removed ${result.deletedVideosRemoved} deleted video(s)` : ''}.`,
      ...result,
    })
  );
}

export async function enableReachReporting(req, res) {
  const account = await assertAccountOwnership(req.user.id, req.params.accountId);
  const job = await ensureReachReportingJob(account.id);

  res.json({
    message: 'YouTube Reporting API reach job is active for impressions & CTR.',
    job,
  });
}

export async function getChannelBranding(req, res) {
  const account = await assertAccountOwnership(req.user.id, req.params.accountId);
  const [branding, videos] = await Promise.all([
    fetchChannelBranding(account.id),
    prisma.video.findMany({
      where: { youtubeAccountId: account.id },
      orderBy: { averageViewPercentage: 'desc' },
      select: { id: true, videoId: true, title: true, viewCount: true, averageViewPercentage: true, privacyStatus: true },
    }),
  ]);

  res.json(serializeBigInt({ branding, videos }));
}

export async function optimizeChannelBrandingAi(req, res) {
  const account = await assertAccountOwnership(req.user.id, req.params.accountId);
  const currentBranding = await fetchChannelBranding(account.id);
  const optimization = await generateChannelBrandingOptimization(account.id, currentBranding);

  res.json({ currentBranding, optimization });
}

export async function saveChannelBrandingLive(req, res) {
  const account = await assertAccountOwnership(req.user.id, req.params.accountId);
  const { description, keywords, country, unsubscribedTrailer } = req.body || {};

  const updated = await updateChannelBranding(account.id, {
    description,
    keywords,
    country,
    unsubscribedTrailer,
  });

  res.json({
    message: 'YouTube Channel About Description, Keywords & Trailer updated LIVE on YouTube!',
    ...updated,
  });
}

export async function suggestChannelTopics(req, res) {
  const account = await assertAccountOwnership(req.user.id, req.params.accountId);
  const {
    aspectRatio = '16:9',
    targetDuration = '2m 30s - 3m 30s',
    productionType = 'mixed',
    excludeTitles = [],
    refreshNonce = '',
  } = req.body || {};
  const result = await generateChannelNextVideoIdeas(account.id, {
    aspectRatio,
    targetDuration,
    productionType,
    excludeTitles: Array.isArray(excludeTitles) ? excludeTitles.slice(-40) : [],
    refreshNonce: String(refreshNonce || Date.now()),
  });

  res.json(result);
}

export async function generateChannelScript(req, res) {
  const account = await assertAccountOwnership(req.user.id, req.params.accountId);
  const { topic, targetDuration, aspectRatio, style } = req.body || {};
  const script = await generateViralVideoScript(account.id, {
    topic,
    targetDuration,
    aspectRatio,
    style,
  });

  res.json({ script });
}

export async function generateBannerPreview(req, res) {
  const account = await assertAccountOwnership(req.user.id, req.params.accountId);
  const { tagline, prompt } = req.body || {};
  const banner = await generateChannelBannerImage(account.id, {
    channelTitle: account.channelTitle,
    tagline,
    prompt,
  });

  res.json({
    message: '2560×1440 AI Banner generated! Preview below and click Apply Live to YouTube.',
    banner,
  });
}

export async function applyGeneratedBannerLive(req, res) {
  const account = await assertAccountOwnership(req.user.id, req.params.accountId);
  const { publicUrl } = req.body || {};
  const filePath = resolveBannerFilePath(publicUrl);
  const result = await uploadAndSetChannelBanner(account.id, filePath);

  res.json({
    message: 'Channel Banner updated LIVE on YouTube!',
    ...result,
  });
}

export async function uploadCustomBannerLive(req, res) {
  const account = await assertAccountOwnership(req.user.id, req.params.accountId);
  if (!req.file?.path) {
    throw new AppError('Please upload a JPEG, PNG, or WEBP banner image.', 400);
  }
  const result = await uploadAndSetChannelBanner(account.id, req.file.path);

  res.json({
    message: 'Custom Channel Banner uploaded & set LIVE on YouTube!',
    ...result,
  });
}
