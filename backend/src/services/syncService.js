import { prisma } from '../config/db.js';
import {
  getAuthorizedClient,
  fetchMyChannel,
  fetchChannelVideos,
  fetchVideoComments,
  verifyVideoIdsExistence,
} from './youtubeService.js';
import {
  fetchBulkVideoAnalytics,
  fetchVideoTrafficSources,
  fetchVideoRetentionCurve,
  fetchReportingImpressionsAndCtr,
} from './analyticsService.js';
import { diagnoseChannelVideos } from './diagnosticService.js';
import { recordYouTubeMetricSnapshot } from './snapshotService.js';
import { logger } from '../utils/logger.js';

export async function syncYouTubeAccount(youtubeAccountId, options = {}) {
  const { maxVideos = 150, syncCommentsLimit = 10, syncDetailedAnalyticsLimit = 15 } = options;

  logger.info(`Starting full YouTube sync & reconciliation for account ${youtubeAccountId}`);
  const { oauth2Client } = await getAuthorizedClient(youtubeAccountId);

  // 1. Refresh channel profile & statistics
  const channelData = await fetchMyChannel(oauth2Client);

  // 2. Fetch live videos from YouTube Data API v3 (uploads playlist + fresh statistics)
  const videos = await fetchChannelVideos(youtubeAccountId, maxVideos);
  const fetchedIdSet = new Set(videos.map((v) => v.videoId));

  // 3. True Sync Reconciliation: check EVERY local DB video for this channel that wasn't in uploads playlist
  const existingDbVideos = await prisma.video.findMany({
    where: { youtubeAccountId, isDeleted: false },
    select: { id: true, videoId: true, title: true },
  });
  const missingFromPlaylistIds = existingDbVideos
    .map((v) => v.videoId)
    .filter((vid) => !fetchedIdSet.has(vid));

  let deletedReconciledCount = 0;
  let extraAliveVideos = [];
  if (missingFromPlaylistIds.length > 0) {
    try {
      const { aliveMap, deletedIds } = await verifyVideoIdsExistence(
        youtubeAccountId,
        missingFromPlaylistIds
      );
      extraAliveVideos = [...aliveMap.values()];

      if (deletedIds.length > 0) {
        const res = await prisma.video.updateMany({
          where: {
            youtubeAccountId,
            videoId: { in: deletedIds },
          },
          data: {
            isDeleted: true,
            deletedAt: new Date(),
          },
        });
        deletedReconciledCount = res.count;
        logger.info(
          `Reconciled ${deletedReconciledCount} deleted YouTube video(s) for ${channelData.channelTitle}: ${deletedIds.join(', ')}`
        );
      }
    } catch (err) {
      logger.warn(`Deleted-video verification check warning: ${err.message}`);
    }
  }

  const allLiveVideos = [...videos, ...extraAliveVideos];

  // 4. Fetch YouTube Analytics API v2 bulk metrics + Reporting API impressions/CTR
  let analyticsMap = new Map();
  try {
    analyticsMap = await fetchBulkVideoAnalytics(youtubeAccountId, 365);
  } catch (err) {
    logger.warn(`Bulk analytics fetch failed for ${youtubeAccountId}: ${err.message}`);
  }

  const reachMap = await fetchReportingImpressionsAndCtr(youtubeAccountId);

  // 5. Upsert all live videos into MySQL (clearing any old soft-delete flag if restored)
  const syncedVideos = [];
  for (let idx = 0; idx < allLiveVideos.length; idx++) {
    const v = allLiveVideos[idx];
    const analytics = analyticsMap.get(v.videoId);
    const reach = reachMap.get(v.videoId);

    let trafficSources = undefined;
    let audienceWatchRatio = undefined;

    if (idx < syncDetailedAnalyticsLimit) {
      [trafficSources, audienceWatchRatio] = await Promise.all([
        fetchVideoTrafficSources(youtubeAccountId, v.videoId, 365),
        fetchVideoRetentionCurve(youtubeAccountId, v.videoId, 365),
      ]);
    }

    const updatePayload = {
      title: v.title,
      description: v.description,
      tags: v.tags,
      categoryId: v.categoryId,
      privacyStatus: v.privacyStatus,
      publishedAt: v.publishedAt,
      duration: v.duration,
      viewCount: v.viewCount,
      likeCount: v.likeCount,
      commentCount: v.commentCount,
      thumbnailUrl: v.thumbnailUrl,
      isDeleted: false,
      deletedAt: null,
      ...(analytics
        ? {
            engagedViews: BigInt(Math.round(analytics.engagedViews)),
            estimatedMinutesWatched: analytics.estimatedMinutesWatched,
            averageViewDuration: analytics.averageViewDuration,
            averageViewPercentage: analytics.averageViewPercentage,
            subscribersGained: analytics.subscribersGained,
            shares: BigInt(Math.round(analytics.shares)),
          }
        : {}),
      ...(reach
        ? {
            impressions: reach.impressions,
            ctr: reach.ctr,
          }
        : {}),
      ...(trafficSources !== undefined ? { trafficSources } : {}),
      ...(audienceWatchRatio !== undefined ? { audienceWatchRatio } : {}),
    };

    const upserted = await prisma.video.upsert({
      where: { videoId: v.videoId },
      update: updatePayload,
      create: {
        youtubeAccountId,
        videoId: v.videoId,
        ...updatePayload,
      },
    });
    syncedVideos.push(upserted);
  }

  // 6. Update YouTubeAccount with single-source-of-truth counts & fresh lastSyncedAt
  const activeVideoSumViews = syncedVideos.reduce((s, v) => s + Number(v.viewCount || 0), 0);
  const authoritativeTotalViews = BigInt(
    Math.max(Number(channelData.totalViews || 0), activeVideoSumViews)
  );
  const updatedAccount = await prisma.youTubeAccount.update({
    where: { id: youtubeAccountId },
    data: {
      channelTitle: channelData.channelTitle,
      customUrl: channelData.customUrl,
      thumbnailUrl: channelData.thumbnailUrl,
      subscriberCount: channelData.subscriberCount,
      totalViews: authoritativeTotalViews,
      videoCount: Math.max(syncedVideos.length, Number(channelData.videoCount || 0)),
      uploadsPlaylistId: channelData.uploadsPlaylistId,
      lastSyncedAt: new Date(),
    },
  });

  // 7. Sync recent comments for latest active videos
  let commentsSynced = 0;
  for (const video of syncedVideos.slice(0, syncCommentsLimit)) {
    try {
      const comments = await fetchVideoComments(youtubeAccountId, video.videoId, 30);
      for (const c of comments) {
        await prisma.comment.upsert({
          where: { commentId: c.commentId },
          update: {
            authorName: c.authorName,
            authorAvatar: c.authorAvatar,
            text: c.text,
            likeCount: c.likeCount,
            replyCount: c.replyCount,
            isReplied: c.isReplied,
          },
          create: {
            videoId: video.id,
            commentId: c.commentId,
            authorName: c.authorName,
            authorAvatar: c.authorAvatar,
            text: c.text,
            likeCount: c.likeCount,
            publishedAt: c.publishedAt,
            replyCount: c.replyCount,
            isReplied: c.isReplied,
          },
        });
        commentsSynced++;
      }
    } catch (err) {
      logger.warn(`Comment sync failed for video ${video.videoId}: ${err.message}`);
    }
  }

  // 8. Run "Why Are Views Stuck?" Diagnostic Engine across active videos only
  const diagnosisReport = await diagnoseChannelVideos(youtubeAccountId);

  // 9. Record today's daily MetricSnapshot for day-over-day & date-range delta tracking!
  await recordYouTubeMetricSnapshot(youtubeAccountId).catch((err) =>
    logger.warn(`MetricSnapshot save skipped: ${err.message}`)
  );

  logger.info(
    `Completed sync for ${updatedAccount.channelTitle}: ${syncedVideos.length} active videos, ${deletedReconciledCount} deleted removed, ${commentsSynced} comments.`
  );

  return {
    account: updatedAccount,
    videosSynced: syncedVideos.length,
    deletedVideosRemoved: deletedReconciledCount,
    commentsSynced,
    lastSyncedAt: updatedAccount.lastSyncedAt,
    diagnosisReport,
  };
}
