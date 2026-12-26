import { prisma } from '../config/db.js';
import { computeVideoSeoScorecard } from './seoScorecardService.js';
import { computeSocialPostScorecard } from './socialService.js';

export function utcDayStart(date = new Date()) {
  const d = new Date(date);
  return new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate(), 0, 0, 0, 0));
}

/**
 * Records or updates today's UTC MetricSnapshot for a YouTube channel (with per-video view/like map).
 */
export async function recordYouTubeMetricSnapshot(youtubeAccountId) {
  const account = await prisma.youTubeAccount.findUnique({
    where: { id: youtubeAccountId },
  });
  if (!account) return null;

  const activeVideos = await prisma.video.findMany({
    where: { youtubeAccountId, isDeleted: false },
    select: {
      id: true,
      videoId: true,
      title: true,
      description: true,
      tags: true,
      viewCount: true,
      likeCount: true,
      commentCount: true,
      averageViewPercentage: true,
      ctr: true,
      diagnosisStatus: true,
    },
  });

  const sumVideoViews = activeVideos.reduce((s, v) => s + Number(v.viewCount || 0), 0);
  const totalLikes = activeVideos.reduce((s, v) => s + Number(v.likeCount || 0), 0);
  const totalComments = activeVideos.reduce((s, v) => s + Number(v.commentCount || 0), 0);
  const scores = activeVideos.map((v) => computeVideoSeoScorecard(v).overallScore);
  const avgSeoScore = scores.length
    ? Number((scores.reduce((a, b) => a + b, 0) / scores.length).toFixed(1))
    : 0;
  const apvs = activeVideos
    .filter((v) => Number(v.averageViewPercentage || 0) > 0)
    .map((v) => Number(v.averageViewPercentage));
  const avgEngagement = apvs.length
    ? Number((apvs.reduce((a, b) => a + b, 0) / apvs.length).toFixed(1))
    : 0;
  const healthyCount = activeVideos.filter((v) => v.diagnosisStatus === 'HEALTHY').length;

  const videoMetrics = {};
  for (const v of activeVideos) {
    videoMetrics[v.videoId] = {
      id: v.id,
      title: v.title,
      views: Number(v.viewCount || 0),
      likes: Number(v.likeCount || 0),
      comments: Number(v.commentCount || 0),
      apv: Number(v.averageViewPercentage || 0),
    };
  }

  const effectiveTotalViews = BigInt(
    Math.max(Number(account.totalViews || 0), sumVideoViews)
  );
  const snapshotDate = utcDayStart(new Date());

  return prisma.metricSnapshot.upsert({
    where: {
      platform_accountId_snapshotDate: {
        platform: 'YOUTUBE',
        accountId: account.id,
        snapshotDate,
      },
    },
    update: {
      accountName: account.channelTitle,
      followers: account.subscriberCount,
      totalViews: effectiveTotalViews,
      totalLikes: BigInt(totalLikes),
      totalComments: BigInt(totalComments),
      contentCount: activeVideos.length,
      avgSeoScore,
      avgEngagement,
      healthyCount,
      videoMetrics,
    },
    create: {
      userId: account.userId,
      platform: 'YOUTUBE',
      accountId: account.id,
      accountName: account.channelTitle,
      snapshotDate,
      followers: account.subscriberCount,
      totalViews: effectiveTotalViews,
      totalLikes: BigInt(totalLikes),
      totalComments: BigInt(totalComments),
      contentCount: activeVideos.length,
      avgSeoScore,
      avgEngagement,
      healthyCount,
      videoMetrics,
    },
  });
}

/**
 * Records or updates today's UTC MetricSnapshot for a connected SocialAccount (Facebook, Instagram, TikTok).
 */
export async function recordSocialMetricSnapshot(socialAccountId) {
  const account = await prisma.socialAccount.findUnique({
    where: { id: socialAccountId },
  });
  if (!account) return null;

  const activePosts = await prisma.socialPost.findMany({
    where: { socialAccountId, isDeleted: false },
    select: {
      id: true,
      externalPostId: true,
      caption: true,
      hashtags: true,
      views: true,
      reach: true,
      likes: true,
      comments: true,
      shares: true,
      engagementRate: true,
      diagnosisStatus: true,
      platform: true,
    },
  });

  const totalViews = activePosts.reduce((s, p) => s + Number(p.views || p.reach || 0), 0);
  const totalLikes = activePosts.reduce((s, p) => s + Number(p.likes || 0), 0);
  const totalComments = activePosts.reduce((s, p) => s + Number(p.comments || 0), 0);
  const scores = activePosts.map((p) => computeSocialPostScorecard(p).overallScore);
  const avgSeoScore = scores.length
    ? Number((scores.reduce((a, b) => a + b, 0) / scores.length).toFixed(1))
    : 0;
  const engs = activePosts
    .filter((p) => Number(p.engagementRate || 0) > 0)
    .map((p) => Number(p.engagementRate));
  const avgEngagement = engs.length
    ? Number((engs.reduce((a, b) => a + b, 0) / engs.length).toFixed(1))
    : 0;
  const healthyCount = activePosts.filter((p) => p.diagnosisStatus === 'HEALTHY').length;

  const videoMetrics = {};
  for (const p of activePosts.slice(0, 120)) {
    const key = p.externalPostId || p.id;
    videoMetrics[key] = {
      id: p.id,
      title: (p.caption || `${account.platform} Post`).slice(0, 80),
      views: Number(p.views || p.reach || 0),
      likes: Number(p.likes || 0),
      comments: Number(p.comments || 0),
    };
  }

  const snapshotDate = utcDayStart(new Date());
  return prisma.metricSnapshot.upsert({
    where: {
      platform_accountId_snapshotDate: {
        platform: account.platform,
        accountId: account.id,
        snapshotDate,
      },
    },
    update: {
      accountName: account.accountName,
      followers: account.followerCount,
      totalViews: BigInt(Math.max(Number(account.totalViews || 0), totalViews)),
      totalLikes: BigInt(totalLikes),
      totalComments: BigInt(totalComments),
      contentCount: activePosts.length,
      avgSeoScore,
      avgEngagement,
      healthyCount,
      videoMetrics,
    },
    create: {
      userId: account.userId,
      platform: account.platform,
      accountId: account.id,
      accountName: account.accountName,
      snapshotDate,
      followers: account.followerCount,
      totalViews: BigInt(Math.max(Number(account.totalViews || 0), totalViews)),
      totalLikes: BigInt(totalLikes),
      totalComments: BigInt(totalComments),
      contentCount: activePosts.length,
      avgSeoScore,
      avgEngagement,
      healthyCount,
      videoMetrics,
    },
  });
}

/**
 * Resolves a range preset ('today' | '24h' | '3d' | '7d' | '30d' | 'custom') into { startDate, endDate, days }.
 */
export function resolveDateRange({ range = '7d', startDate, endDate } = {}) {
  const now = new Date();
  const end = endDate ? new Date(endDate) : now;
  if (Number.isNaN(end.getTime())) {
    return resolveDateRange({ range: '7d' });
  }
  // Include full end day
  const endBound = new Date(
    Date.UTC(end.getUTCFullYear(), end.getUTCMonth(), end.getUTCDate(), 23, 59, 59, 999)
  );

  let start;
  const r = String(range || '7d').toLowerCase();
  if (r === 'custom' && startDate) {
    start = new Date(startDate);
    if (Number.isNaN(start.getTime())) start = new Date(endBound.getTime() - 7 * 86400_000);
  } else if (r === 'today') {
    start = utcDayStart(now);
  } else if (r === '24h' || r === '1d') {
    start = new Date(now.getTime() - 24 * 3600_000);
  } else if (r === '3d') {
    start = new Date(now.getTime() - 3 * 86400_000);
  } else if (r === '30d' || r === 'month') {
    start = new Date(now.getTime() - 30 * 86400_000);
  } else {
    start = new Date(now.getTime() - 7 * 86400_000);
  }

  const days = Math.max(1, Math.ceil((endBound.getTime() - start.getTime()) / 86400_000));
  return { range: r, startDate: start, endDate: endBound, days };
}
