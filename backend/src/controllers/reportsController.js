import { prisma, serializeBigInt } from '../config/db.js';
import { computeSocialPostScorecard } from '../services/socialService.js';
import { computeVideoSeoScorecard } from '../services/seoScorecardService.js';
import {
  resolveDateRange,
  recordYouTubeMetricSnapshot,
  recordSocialMetricSnapshot,
  utcDayStart,
} from '../services/snapshotService.js';

function pctDelta(current, previous) {
  const c = Number(current || 0);
  const p = Number(previous || 0);
  if (p <= 0) return c > 0 ? 100 : 0;
  return Number((((c - p) / p) * 100).toFixed(1));
}

export async function getReportsOverview(req, res) {
  const userId = req.user.id;

  // Support multi-platform (`platforms=YOUTUBE,INSTAGRAM`) or single legacy `platform=YOUTUBE`
  const rawPlatforms = String(req.query.platforms || req.query.platform || 'ALL').toUpperCase();
  const selectedPlatforms =
    rawPlatforms === 'ALL' || !rawPlatforms
      ? ['YOUTUBE', 'FACEBOOK', 'INSTAGRAM', 'TIKTOK']
      : rawPlatforms
          .split(',')
          .map((s) => s.trim())
          .filter((p) => ['YOUTUBE', 'FACEBOOK', 'INSTAGRAM', 'TIKTOK'].includes(p));

  const rawAccountIds = String(req.query.accountIds || req.query.accountId || '').trim();
  const selectedAccountIds = rawAccountIds
    ? rawAccountIds
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean)
    : [];

  const statusFilter = String(req.query.status || 'ALL').toUpperCase();
  const dateRange = resolveDateRange({
    range: req.query.range || '7d',
    startDate: req.query.startDate,
    endDate: req.query.endDate,
  });

  const [
    ytAccounts,
    ytVideosAll,
    ytLogsAll,
    uploadJobsAll,
    socialAccounts,
    socialPostsAll,
    socialConversationsCount,
    socialMessagesCount,
    snapshotsRaw,
  ] = await Promise.all([
    prisma.youTubeAccount.findMany({ where: { userId }, orderBy: { createdAt: 'asc' } }),
    prisma.video.findMany({
      where: { youtubeAccount: { userId }, isDeleted: false },
      include: { youtubeAccount: { select: { id: true, channelTitle: true, thumbnailUrl: true } } },
      orderBy: { publishedAt: 'desc' },
    }),
    prisma.videoOptimizationLog.findMany({
      where: { video: { youtubeAccount: { userId }, isDeleted: false } },
      include: {
        video: {
          select: {
            id: true,
            videoId: true,
            title: true,
            viewCount: true,
            averageViewPercentage: true,
            diagnosisStatus: true,
            youtubeAccountId: true,
            youtubeAccount: { select: { id: true, channelTitle: true } },
          },
        },
      },
      orderBy: { createdAt: 'desc' },
      take: 250,
    }),
    prisma.uploadJob.findMany({
      where: { youtubeAccount: { userId } },
      include: { youtubeAccount: { select: { id: true, channelTitle: true } } },
      orderBy: { createdAt: 'desc' },
      take: 80,
    }),
    prisma.socialAccount.findMany({ where: { userId }, orderBy: { createdAt: 'asc' } }),
    prisma.socialPost.findMany({
      where: { socialAccount: { userId }, isDeleted: false },
      include: { socialAccount: { select: { id: true, accountName: true, platform: true, avatarUrl: true } } },
      orderBy: { updatedAt: 'desc' },
    }),
    prisma.socialConversation.count({ where: { socialAccount: { userId } } }),
    prisma.socialMessage.count({ where: { conversation: { socialAccount: { userId } } } }),
    prisma.metricSnapshot.findMany({
      where: {
        userId,
        snapshotDate: {
          gte: new Date(dateRange.startDate.getTime() - 2 * 86400_000),
          lte: dateRange.endDate,
        },
      },
      orderBy: { snapshotDate: 'asc' },
    }),
  ]);

  // Ensure today's snapshot exists in DB for active accounts (non-blocking seed on first visit)
  const todayKey = utcDayStart(new Date()).toISOString().slice(0, 10);
  const hasTodayFor = new Set(
    snapshotsRaw
      .filter((s) => s.snapshotDate.toISOString().slice(0, 10) === todayKey)
      .map((s) => `${s.platform}:${s.accountId}`)
  );
  const missingSnaps = [];
  for (const a of ytAccounts) {
    if (!hasTodayFor.has(`YOUTUBE:${a.id}`)) missingSnaps.push(recordYouTubeMetricSnapshot(a.id).catch(() => null));
  }
  for (const a of socialAccounts) {
    if (!hasTodayFor.has(`${a.platform}:${a.id}`)) missingSnaps.push(recordSocialMetricSnapshot(a.id).catch(() => null));
  }
  let snapshots = snapshotsRaw;
  if (missingSnaps.length > 0) {
    const created = (await Promise.all(missingSnaps)).filter(Boolean);
    if (created.length > 0) snapshots = [...snapshotsRaw, ...created];
  }

  // Filter accounts by selected platforms & optional specific accountIds
  const matchAccount = (platform, id) => {
    if (!selectedPlatforms.includes(platform)) return false;
    if (selectedAccountIds.length > 0 && !selectedAccountIds.includes(id)) return false;
    return true;
  };

  const filteredYtAccounts = ytAccounts.filter((a) => matchAccount('YOUTUBE', a.id));
  const filteredYtIds = new Set(filteredYtAccounts.map((a) => a.id));

  const filteredSocialAccounts = socialAccounts.filter((a) => matchAccount(a.platform, a.id));
  const filteredSocialIds = new Set(filteredSocialAccounts.map((a) => a.id));

  const matchesStatus = (diag) => {
    if (statusFilter === 'ALL') return true;
    if (statusFilter === 'STUCK') return Boolean(diag && diag !== 'HEALTHY');
    return diag === statusFilter;
  };

  const filteredYtVideos = ytVideosAll.filter(
    (v) => filteredYtIds.has(v.youtubeAccountId) && matchesStatus(v.diagnosisStatus)
  );
  const filteredYtLogs = ytLogsAll.filter(
    (l) =>
      filteredYtIds.has(l.video?.youtubeAccountId) &&
      l.createdAt >= dateRange.startDate &&
      l.createdAt <= dateRange.endDate
  );
  const filteredUploadJobs = uploadJobsAll.filter(
    (j) =>
      filteredYtIds.has(j.youtubeAccountId) &&
      j.createdAt >= dateRange.startDate &&
      j.createdAt <= dateRange.endDate
  );

  const filteredSocialPosts = socialPostsAll.filter(
    (p) => filteredSocialIds.has(p.socialAccountId) && matchesStatus(p.diagnosisStatus)
  );

  // Score content
  const ytScored = filteredYtVideos.map((v) => {
    const sc = computeVideoSeoScorecard(v);
    return { video: v, seoScore: sc.overallScore, grade: sc.grade };
  });
  const socialScored = filteredSocialPosts.map((p) => {
    const sc = computeSocialPostScorecard(p);
    return { post: p, seoScore: sc.overallScore, grade: sc.grade };
  });

  // Single-source-of-truth totals (uses active non-deleted video sums & account stats!)
  const totalFollowers =
    filteredYtAccounts.reduce((s, a) => s + Number(a.subscriberCount || 0), 0) +
    filteredSocialAccounts.reduce((s, a) => s + Number(a.followerCount || 0), 0);

  const ytActiveViewsSum = filteredYtVideos.reduce((s, v) => s + Number(v.viewCount || 0), 0);
  const ytChannelTotalViews = filteredYtAccounts.reduce((s, a) => s + Number(a.totalViews || 0), 0);
  const effectiveYtViews =
    statusFilter === 'ALL'
      ? Math.max(ytActiveViewsSum, ytChannelTotalViews)
      : ytActiveViewsSum;
  const socialViewsSum = filteredSocialPosts.reduce(
    (s, p) => s + Number(p.views || p.reach || 0),
    0
  );
  const totalViews = effectiveYtViews + socialViewsSum;
  const totalContent = filteredYtVideos.length + filteredSocialPosts.length;

  const optimizedSocialPosts = socialScored.filter(
    ({ post, seoScore }) =>
      seoScore >= 80 ||
      (post.updatedAt &&
        post.createdAt &&
        post.updatedAt.getTime() - post.createdAt.getTime() > 60_000 &&
        seoScore >= 65)
  );
  const totalChangesApplied = filteredYtLogs.length + optimizedSocialPosts.length;
  const liveAppliedCount =
    filteredYtLogs.filter((l) => l.appliedToYouTube).length +
    optimizedSocialPosts.filter(
      ({ post }) => post.platform === 'FACEBOOK' && post.status === 'PUBLISHED'
    ).length;

  const allScores = [...ytScored.map((x) => x.seoScore), ...socialScored.map((x) => x.seoScore)];
  const avgSeoScore = allScores.length
    ? Math.round(allScores.reduce((s, n) => s + n, 0) / allScores.length)
    : 0;
  const highSeoCount = allScores.filter((s) => s >= 85).length;
  const healthyContentCount =
    filteredYtVideos.filter((v) => v.diagnosisStatus === 'HEALTHY').length +
    filteredSocialPosts.filter((p) => p.diagnosisStatus === 'HEALTHY').length;

  const engValues = [
    ...filteredYtVideos
      .filter((v) => Number(v.averageViewPercentage || 0) > 0)
      .map((v) => Number(v.averageViewPercentage)),
    ...filteredSocialPosts
      .filter((p) => Number(p.engagementRate || 0) > 0)
      .map((p) => Number(p.engagementRate)),
  ];
  const avgEngagement = engValues.length
    ? Number((engValues.reduce((a, b) => a + b, 0) / engValues.length).toFixed(1))
    : 0;

  // Compute true period & day-over-day deltas from MetricSnapshots
  const relevantSnaps = snapshots.filter((s) => matchAccount(s.platform, s.accountId));
  const snapsByDate = new Map();
  for (const s of relevantSnaps) {
    const key = s.snapshotDate.toISOString().slice(0, 10);
    if (!snapsByDate.has(key)) {
      snapsByDate.set(key, {
        date: key,
        views: 0,
        followers: 0,
        seoSum: 0,
        engSum: 0,
        count: 0,
        healthyCount: 0,
        videoMetrics: {},
      });
    }
    const bucket = snapsByDate.get(key);
    bucket.views += Number(s.totalViews || 0);
    bucket.followers += Number(s.followers || 0);
    bucket.seoSum += Number(s.avgSeoScore || 0);
    bucket.engSum += Number(s.avgEngagement || 0);
    bucket.healthyCount += Number(s.healthyCount || 0);
    bucket.count += 1;
    if (s.videoMetrics && typeof s.videoMetrics === 'object') {
      Object.assign(bucket.videoMetrics, s.videoMetrics);
    }
  }

  const orderedSnapDays = [...snapsByDate.values()].sort((a, b) => a.date.localeCompare(b.date));
  const latestDay = orderedSnapDays[orderedSnapDays.length - 1] || null;
  const baselineDay =
    orderedSnapDays.length >= 2
      ? orderedSnapDays[0]
      : latestDay;

  const viewsDelta =
    latestDay && baselineDay ? latestDay.views - baselineDay.views : 0;
  const followersDelta =
    latestDay && baselineDay ? latestDay.followers - baselineDay.followers : 0;
  const latestSeoAvg = latestDay && latestDay.count ? latestDay.seoSum / latestDay.count : avgSeoScore;
  const baseSeoAvg = baselineDay && baselineDay.count ? baselineDay.seoSum / baselineDay.count : avgSeoScore;
  const seoDelta = Number((latestSeoAvg - baseSeoAvg).toFixed(1));
  const latestEngAvg = latestDay && latestDay.count ? latestDay.engSum / latestDay.count : avgEngagement;
  const baseEngAvg = baselineDay && baselineDay.count ? baselineDay.engSum / baselineDay.count : avgEngagement;
  const engagementDelta = Number((latestEngAvg - baseEngAvg).toFixed(1));

  const deltas = {
    views: viewsDelta,
    viewsPct: pctDelta(latestDay?.views || totalViews, baselineDay?.views || totalViews),
    followers: followersDelta,
    followersPct: pctDelta(latestDay?.followers || totalFollowers, baselineDay?.followers || totalFollowers),
    seo: seoDelta,
    engagement: engagementDelta,
    comparedFrom: baselineDay?.date || todayKey,
    comparedTo: latestDay?.date || todayKey,
    snapshotDaysAvailable: orderedSnapDays.length,
  };

  // Time-series chart data: prefer real multi-day snapshots; if only 1 snapshot day exists yet, enrich from real content publish dates in range
  let timeSeries = [];
  if (orderedSnapDays.length >= 2) {
    timeSeries = orderedSnapDays.map((d) => ({
      date: d.date,
      label: new Date(`${d.date}T00:00:00Z`).toLocaleDateString('en-US', { month: 'short', day: 'numeric' }),
      views: d.views,
      followers: d.followers,
      avgSeo: d.count ? Math.round(d.seoSum / d.count) : 0,
      engagement: d.count ? Number((d.engSum / d.count).toFixed(1)) : 0,
    }));
  } else {
    const byPublishDay = new Map();
    for (const { video, seoScore } of ytScored) {
      const dt = video.publishedAt || video.updatedAt;
      if (!dt) continue;
      const key = new Date(dt).toISOString().slice(0, 10);
      if (!byPublishDay.has(key)) byPublishDay.set(key, { date: key, views: 0, seoSum: 0, engSum: 0, count: 0 });
      const b = byPublishDay.get(key);
      b.views += Number(video.viewCount || 0);
      b.seoSum += seoScore;
      b.engSum += Number(video.averageViewPercentage || 0);
      b.count += 1;
    }
    for (const { post, seoScore } of socialScored) {
      const dt = post.publishedAt || post.createdAt;
      if (!dt) continue;
      const key = new Date(dt).toISOString().slice(0, 10);
      if (!byPublishDay.has(key)) byPublishDay.set(key, { date: key, views: 0, seoSum: 0, engSum: 0, count: 0 });
      const b = byPublishDay.get(key);
      b.views += Number(post.views || post.reach || 0);
      b.seoSum += seoScore;
      b.engSum += Number(post.engagementRate || 0);
      b.count += 1;
    }
    timeSeries = [...byPublishDay.values()]
      .sort((a, b) => a.date.localeCompare(b.date))
      .slice(-14)
      .map((d) => ({
        date: d.date,
        label: new Date(`${d.date}T00:00:00Z`).toLocaleDateString('en-US', { month: 'short', day: 'numeric' }),
        views: d.views,
        followers: totalFollowers,
        avgSeo: d.count ? Math.round(d.seoSum / d.count) : avgSeoScore,
        engagement: d.count ? Number((d.engSum / d.count).toFixed(1)) : avgEngagement,
      }));
  }

  // Video-level delta insights, real-time momentum (GROWING / STALLED / DEAD / OVER_EDITED), & root-cause why views stopped
  const prevMap = baselineDay?.videoMetrics || {};
  const nowMs = Date.now();
  const logsByVideoId = new Map();
  for (const l of ytLogsAll) {
    const vid = l.video?.id;
    if (!vid) continue;
    if (!logsByVideoId.has(vid)) logsByVideoId.set(vid, []);
    logsByVideoId.get(vid).push(l);
  }

  const computeVideoMomentum = ({ curViews, prevViews, apv, seoScore, publishedAt, edits48h, totalEdits, title = '', channelDominantLang = 'en' }) => {
    const delta = curViews - prevViews;
    const deltaPct = prevViews > 0 ? Number(((delta / prevViews) * 100).toFixed(1)) : (curViews > 0 ? 100 : 0);
    const ageHours = publishedAt ? (nowMs - new Date(publishedAt).getTime()) / 3_600_000 : 999;
    const isShort = /#shorts?\b/i.test(title) || (apv === 0 && curViews >= 50);
    const isHindiTitle = /[\u0900-\u097F]|\b(kya|humari|baad|kaise|kyun|bachengi|kahani)\b/i.test(title);
    const langMismatch = channelDominantLang === 'en' && isHindiTitle;

    let momentumStatus = 'STALLED';
    let statusBadgeText = 'Stalled';
    let whyStuck = '';
    let recommendedAction = 'Monitor 48h';

    if (edits48h >= 3) {
      momentumStatus = 'OVER_EDITED';
      statusBadgeText = `Over-Edited (${edits48h}× in 48h)`;
      whyStuck = `Repeated title/tag edits (${edits48h}× in 48h) reset YouTube's test phase and freeze distribution.`;
      recommendedAction = 'Stop editing for 72 hours so the algorithm can push it';
    } else if (apv >= 55 && curViews < 150) {
      momentumStatus = 'HIDDEN_GEM';
      statusBadgeText = 'Hidden Gem (Huge Retention, Low CTR)';
      whyStuck = `People who click watch ${apv}% of the video, but very few click — only thumbnail/title CTR is holding it back.`;
      recommendedAction = `Upgrade thumbnail + title ONCE (${apv}% APV), then wait 72h`;
    } else if (delta >= 20 || (delta > 0 && deltaPct >= 10)) {
      momentumStatus = 'GROWING';
      statusBadgeText = apv > 0 && apv < 20 ? 'Top Driver · Low Retention' : 'Growing';
      whyStuck = apv > 0 && apv < 20
        ? `Strong clicks (+${delta.toLocaleString()} views), but ${apv}% APV shows early drop-off in the first 15s.`
        : `Active traction (+${delta.toLocaleString()} views, +${deltaPct}%). Keep packaging untouched.`;
      recommendedAction = apv > 0 && apv < 20
        ? 'Keep live; tighten 0–15s pacing in future uploads'
        : 'Leave untouched & let it run';
    } else if (apv >= 35 && curViews >= 300) {
      momentumStatus = 'GROWING';
      statusBadgeText = 'Healthy / Best Retention';
      whyStuck = `Strong ${apv}% retention with ${curViews.toLocaleString()} views — proven winning format for your channel.`;
      recommendedAction = 'Build sequel / spin-off using this exact format';
    } else if (langMismatch) {
      momentumStatus = 'STALLED';
      statusBadgeText = 'Stalled · Audience Language Split';
      whyStuck = 'Hindi/Hinglish topic on a primarily English channel splits subscriber signals and lowers Browse push.';
      recommendedAction = 'Keep Hindi stories on a separate channel or playlist';
    } else if (ageHours < 24) {
      momentumStatus = 'NEW_TESTING';
      statusBadgeText = 'New · Testing';
      whyStuck = 'Published within the last 24h — YouTube is still testing initial seed audience.';
      recommendedAction = 'Wait 24–48h before making any edits';
    } else if (delta <= 0) {
      momentumStatus = 'DEAD';
      statusBadgeText = 'Dead (0 new views)';
      if (apv > 0 && apv < 25) {
        whyStuck = `0 new views (${apv}% APV) — viewers clicked but dropped in first 15s, stopping Suggested push.`;
        recommendedAction = 'Cut tighter Short / strengthen 0–15s hook';
      } else if (seoScore < 80) {
        whyStuck = `0 new views & weak search packaging (SEO ${seoScore}/100) — lacks high-intent keywords.`;
        recommendedAction = 'Repackage title + thumbnail once, then wait 72h';
      } else if (isShort) {
        whyStuck = 'Slowed after initial Shorts feed seed — swipe-away rate in first 2s stopped next tier.';
        recommendedAction = 'Leave untouched; test tighter 0–2s visual hook next upload';
      } else {
        whyStuck = '0 new views in this window — flatlined in Search/Browse feeds.';
        recommendedAction = 'Swap thumbnail + test fresh curiosity angle once';
      }
    } else {
      momentumStatus = 'STALLED';
      statusBadgeText = 'Stalled / Slow';
      whyStuck = apv > 0 && apv < 25
        ? `Slow growth (+${delta} views) held back by low retention (${apv}% APV).`
        : `Slow trickle (+${delta} views) — needs stronger curiosity gap or thumbnail contrast.`;
      recommendedAction = 'A/B test thumbnail contrast or focus on top niche';
    }
    return { viewsDelta: delta, viewsDeltaPct: deltaPct, momentumStatus, statusBadgeText, whyStuck, recommendedAction };
  };

  // Detect dominant channel language across YouTube videos so we catch audience language splits automatically!
  const hindiVidCount = ytScored.filter(({ video }) => /[\u0900-\u097F]|\b(kya|humari|baad|kaise|kyun)\b/i.test(video.title || '')).length;
  const channelDominantLang = ytScored.length > 0 && hindiVidCount > ytScored.length / 2 ? 'hi' : 'en';

  const allContentItems = [
    ...ytScored.map(({ video, seoScore, grade }) => {
      const prevViews = Number(prevMap[video.videoId]?.views ?? video.viewCount ?? 0);
      const curViews = Number(video.viewCount || 0);
      const vLogs = logsByVideoId.get(video.id) || [];
      const edits48h = vLogs.filter((l) => nowMs - new Date(l.appliedAt || l.createdAt).getTime() <= 48 * 3_600_000).length;
      const latestLog = vLogs[0] || null;
      const apvVal = Number(video.averageViewPercentage || 0);
      const mom = computeVideoMomentum({
        curViews,
        prevViews,
        apv: apvVal,
        seoScore,
        publishedAt: video.publishedAt,
        edits48h,
        totalEdits: vLogs.length,
        title: video.title,
        channelDominantLang,
      });
      return {
        id: video.id,
        externalId: video.videoId,
        platform: 'YOUTUBE',
        accountId: video.youtubeAccountId,
        accountName: video.youtubeAccount?.channelTitle || 'YouTube',
        title: video.title,
        views: curViews,
        prevViews,
        viewsDelta: mom.viewsDelta,
        viewsDeltaPct: mom.viewsDeltaPct,
        momentumStatus: mom.momentumStatus,
        statusBadgeText: mom.statusBadgeText,
        whyStuck: mom.whyStuck,
        recommendedAction: mom.recommendedAction,
        edits48h,
        totalEdits: vLogs.length,
        lastTitleChange: latestLog && latestLog.oldTitle !== latestLog.newTitle
          ? `${latestLog.oldTitle} → ${latestLog.newTitle}`
          : null,
        lastEditedAt: latestLog ? (latestLog.appliedAt || latestLog.createdAt) : null,
        likes: Number(video.likeCount || 0),
        comments: Number(video.commentCount || 0),
        apv: apvVal,
        seoScore,
        grade,
        diagnosisStatus: video.diagnosisStatus || 'HEALTHY',
        publishedAt: video.publishedAt,
        link: `/videos/${video.id}`,
      };
    }),
    ...socialScored.map(({ post, seoScore, grade }) => {
      const key = post.externalPostId || post.id;
      const curViews = Number(post.views || post.reach || 0);
      const prevViews = Number(prevMap[key]?.views ?? curViews);
      const mom = computeVideoMomentum({
        curViews,
        prevViews,
        apv: Number(post.engagementRate || 0),
        seoScore,
        publishedAt: post.publishedAt || post.createdAt,
        edits48h: 0,
        totalEdits: 0,
      });
      return {
        id: post.id,
        externalId: post.externalPostId,
        platform: post.platform,
        accountId: post.socialAccountId,
        accountName: post.socialAccount?.accountName || post.platform,
        title: (post.caption || `${post.platform} Post`).slice(0, 90),
        views: curViews,
        prevViews,
        viewsDelta: mom.viewsDelta,
        viewsDeltaPct: mom.viewsDeltaPct,
        momentumStatus: mom.momentumStatus,
        whyStuck: mom.whyStuck,
        recommendedAction: mom.recommendedAction,
        edits48h: 0,
        totalEdits: 0,
        lastTitleChange: null,
        lastEditedAt: null,
        likes: Number(post.likes || 0),
        comments: Number(post.comments || 0),
        apv: Number(post.engagementRate || 0),
        seoScore,
        grade,
        diagnosisStatus: post.diagnosisStatus || 'HEALTHY',
        publishedAt: post.publishedAt || post.createdAt,
        link: `/social/posts/${post.id}`,
      };
    }),
  ];

  const momentumSummary = {
    growing: allContentItems.filter((c) => c.momentumStatus === 'GROWING').length,
    hiddenGems: allContentItems.filter((c) => c.momentumStatus === 'HIDDEN_GEM').length,
    stalled: allContentItems.filter((c) => c.momentumStatus === 'STALLED').length,
    dead: allContentItems.filter((c) => c.momentumStatus === 'DEAD').length,
    overEdited: allContentItems.filter((c) => c.momentumStatus === 'OVER_EDITED').length,
    newTesting: allContentItems.filter((c) => c.momentumStatus === 'NEW_TESTING').length,
  };

  // Dynamic AI Channel Playbook & Next-Move Predictions (computed strictly from live DB metrics!)
  const sortedByViews = [...allContentItems].sort((a, b) => b.views - a.views);
  const topPerformer = sortedByViews[0] || null;
  const bestRetentionItem = [...allContentItems].filter((c) => c.apv >= 30 && c.views >= 200).sort((a, b) => b.apv - a.apv)[0] || null;
  const hiddenGemItem = allContentItems.find((c) => c.momentumStatus === 'HIDDEN_GEM') || null;
  const overEditedItems = allContentItems.filter((c) => c.momentumStatus === 'OVER_EDITED');
  const langSplitItems = allContentItems.filter((c) => c.statusBadgeText?.includes('Language Split'));

  const doMoreList = [];
  if (topPerformer) {
    doMoreList.push(`Double down on your top traffic format ("${topPerformer.title.slice(0, 48)}..." — ${topPerformer.views.toLocaleString()} views).`);
  }
  if (bestRetentionItem) {
    doMoreList.push(`Replicate "${bestRetentionItem.title.slice(0, 44)}..." (${bestRetentionItem.apv}% APV) — your highest-retention proven template.`);
  }
  if (viewsDelta > 0) {
    doMoreList.push(`Momentum is positive (+${viewsDelta.toLocaleString()} views, +${deltas.viewsPct}%). Keep upload cadence steady without touching winning titles.`);
  }
  if (doMoreList.length === 0) doMoreList.push('Publish 2–3 focused videos in one consistent niche to build algorithmic topic authority.');

  const stopDoingList = [];
  if (overEditedItems.length > 0) {
    stopDoingList.push(`Stop re-editing "${overEditedItems[0].title.slice(0, 42)}..." (${overEditedItems[0].edits48h}× in 48h) — rapid title changes reset YouTube testing. Wait 72h.`);
  }
  if (langSplitItems.length > 0) {
    stopDoingList.push(`Avoid mixing languages on one channel ("${langSplitItems[0].title.slice(0, 38)}...") — split audience signals suppress Browse impressions.`);
  }
  if (allContentItems.some((c) => c.apv > 0 && c.apv < 18 && c.views >= 300)) {
    stopDoingList.push('Stop slow 0–15s intros on high-click topics — early drop-off (<18% APV) kills Suggested Video expansion.');
  }
  if (stopDoingList.length === 0) stopDoingList.push('No major self-sabotage patterns detected in this window.');

  const nextPredictions = [];
  if (hiddenGemItem) {
    nextPredictions.push(`🔥 Fastest Breakout Win: "${hiddenGemItem.title.slice(0, 44)}..." has ${hiddenGemItem.apv}% APV on only ${hiddenGemItem.views} views — upgrade thumbnail + title ONCE and wait 72h.`);
  }
  if (bestRetentionItem) {
    nextPredictions.push(`🎬 Next Upload Prediction: Create a sequel or spin-off to "${bestRetentionItem.title.slice(0, 44)}..." (${bestRetentionItem.apv}% APV) for highest projected watch-time.`);
  }
  const projected7dViews = viewsDelta > 0 ? Math.round(totalViews + (viewsDelta / Math.max(1, deltas.snapshotDaysAvailable || 1)) * 7) : totalViews;
  nextPredictions.push(`📈 7-Day View Trajectory: Projected ~${projected7dViews.toLocaleString()} total views if current velocity holds and over-edited videos are left untouched.`);

  const channelPlaybook = {
    doMore: doMoreList,
    stopDoing: stopDoingList,
    nextPredictions,
    projected7dViews,
  };

  const topGainers = [...allContentItems]
    .sort((a, b) => (b.viewsDelta !== a.viewsDelta ? b.viewsDelta - a.viewsDelta : b.views - a.views))
    .slice(0, 5);

  const underperforming = [...allContentItems]
    .filter((item) => item.diagnosisStatus !== 'HEALTHY' || item.seoScore < 70)
    .sort((a, b) => a.seoScore - b.seoScore || a.views - b.views)
    .slice(0, 5);

  const improvedInsights = [];
  const droppedInsights = [];
  if (viewsDelta > 0) improvedInsights.push(`+${viewsDelta.toLocaleString()} views gained (${deltas.viewsPct >= 0 ? '+' : ''}${deltas.viewsPct}%) across selected accounts.`);
  if (followersDelta > 0) improvedInsights.push(`+${followersDelta.toLocaleString()} new followers/subscribers recorded.`);
  if (highSeoCount > 0) improvedInsights.push(`${highSeoCount} of ${totalContent} active items scored ≥85/100 SEO Health.`);
  if (filteredYtLogs.length > 0) improvedInsights.push(`${filteredYtLogs.length} YouTube metadata optimizations logged in selected period.`);
  if (improvedInsights.length === 0 && totalContent > 0) {
    improvedInsights.push(`Tracking ${totalContent} live active items across ${filteredYtAccounts.length + filteredSocialAccounts.length} account(s). Daily snapshots will populate multi-day deltas automatically.`);
  }

  if (viewsDelta < 0) droppedInsights.push(`Views shifted ${viewsDelta.toLocaleString()} vs period baseline.`);
  if (underperforming.length > 0) droppedInsights.push(`${underperforming.length} content items flagged underperforming or below 70 SEO score.`);
  const lowImpCount = allContentItems.filter((c) => c.diagnosisStatus === 'STUCK_LOW_IMPRESSIONS').length;
  if (lowImpCount > 0) droppedInsights.push(`${lowImpCount} items stuck on Low Impressions — optimize title/hook or repackage.`);
  if (droppedInsights.length === 0) {
    droppedInsights.push('No major drops detected in selected window.');
  }

  // Platform Summary Buckets (always across all connected platforms so filter pills show counts)
  const platformSummary = ['YOUTUBE', 'FACEBOOK', 'INSTAGRAM', 'TIKTOK'].map((plat) => {
    if (plat === 'YOUTUBE') {
      const views = Math.max(
        ytAccounts.reduce((s, a) => s + Number(a.totalViews || 0), 0),
        ytVideosAll.reduce((s, v) => s + Number(v.viewCount || 0), 0)
      );
      const followers = ytAccounts.reduce((s, a) => s + Number(a.subscriberCount || 0), 0);
      const scores = ytVideosAll.map((v) => computeVideoSeoScorecard(v).overallScore);
      const avgSeo = scores.length ? Math.round(scores.reduce((a, b) => a + b, 0) / scores.length) : 0;
      return { platform: 'YOUTUBE', accounts: ytAccounts.length, followers, views, posts: ytVideosAll.length, changes: ytLogsAll.length, avgSeo };
    }
    const accs = socialAccounts.filter((a) => a.platform === plat);
    const psts = socialPostsAll.filter((p) => p.platform === plat);
    const scores = psts.map((p) => computeSocialPostScorecard(p).overallScore);
    const avgSeo = scores.length ? Math.round(scores.reduce((a, b) => a + b, 0) / scores.length) : 0;
    const views = psts.reduce((s, p) => s + Number(p.views || p.reach || 0), 0);
    const followers = accs.reduce((s, a) => s + Number(a.followerCount || 0), 0);
    const changes = scores.filter((sc) => sc >= 80).length;
    return { platform: plat, accounts: accs.length, followers, views, posts: psts.length, changes, avgSeo };
  });

  // Channel Growth Comparison & Account Leaderboard
  const accountLeaderboard = [
    ...filteredYtAccounts.map((acc) => {
      const vids = filteredYtVideos.filter((v) => v.youtubeAccountId === acc.id);
      const scores = vids.map((v) => computeVideoSeoScorecard(v).overallScore);
      const avgSeo = scores.length ? Math.round(scores.reduce((a, b) => a + b, 0) / scores.length) : 0;
      const accSnaps = relevantSnaps.filter((s) => s.platform === 'YOUTUBE' && s.accountId === acc.id);
      const vDelta = accSnaps.length >= 2
        ? Number(accSnaps[accSnaps.length - 1].totalViews) - Number(accSnaps[0].totalViews)
        : 0;
      const fDelta = accSnaps.length >= 2
        ? Number(accSnaps[accSnaps.length - 1].followers) - Number(accSnaps[0].followers)
        : 0;
      const views = Math.max(Number(acc.totalViews || 0), vids.reduce((s, v) => s + Number(v.viewCount || 0), 0));
      return {
        id: acc.id,
        platform: 'YOUTUBE',
        name: acc.channelTitle,
        avatarUrl: acc.thumbnailUrl,
        followers: Number(acc.subscriberCount || 0),
        followersDelta: fDelta,
        views,
        viewsDelta: vDelta,
        posts: vids.length,
        avgSeo,
        changes: filteredYtLogs.filter((l) => l.video?.youtubeAccountId === acc.id).length,
        lastSyncedAt: acc.lastSyncedAt,
      };
    }),
    ...filteredSocialAccounts.map((acc) => {
      const psts = filteredSocialPosts.filter((p) => p.socialAccountId === acc.id);
      const scores = psts.map((p) => computeSocialPostScorecard(p).overallScore);
      const avgSeo = scores.length ? Math.round(scores.reduce((a, b) => a + b, 0) / scores.length) : 0;
      const accSnaps = relevantSnaps.filter((s) => s.platform === acc.platform && s.accountId === acc.id);
      const vDelta = accSnaps.length >= 2
        ? Number(accSnaps[accSnaps.length - 1].totalViews) - Number(accSnaps[0].totalViews)
        : 0;
      const fDelta = accSnaps.length >= 2
        ? Number(accSnaps[accSnaps.length - 1].followers) - Number(accSnaps[0].followers)
        : 0;
      const views = psts.reduce((s, p) => s + Number(p.views || p.reach || 0), 0);
      return {
        id: acc.id,
        platform: acc.platform,
        name: acc.accountName,
        avatarUrl: acc.avatarUrl,
        followers: Number(acc.followerCount || 0),
        followersDelta: fDelta,
        views,
        viewsDelta: vDelta,
        posts: psts.length,
        avgSeo,
        changes: scores.filter((sc) => sc >= 80).length,
        lastSyncedAt: acc.lastSyncedAt,
      };
    }),
  ].sort((a, b) => b.views + b.followers * 2 - (a.views + a.followers * 2));

  // Available accounts catalog for filter dropdowns
  const availableAccounts = [
    ...ytAccounts.map((a) => ({
      id: a.id,
      platform: 'YOUTUBE',
      name: a.channelTitle,
      avatarUrl: a.thumbnailUrl,
      lastSyncedAt: a.lastSyncedAt,
    })),
    ...socialAccounts.map((a) => ({
      id: a.id,
      platform: a.platform,
      name: a.accountName,
      avatarUrl: a.avatarUrl,
      lastSyncedAt: a.lastSyncedAt,
    })),
  ];

  // Health Distribution for Donut chart
  const healthDistribution = [
    { name: 'Healthy', key: 'HEALTHY', value: allContentItems.filter((c) => c.diagnosisStatus === 'HEALTHY').length, color: '#10b981' },
    { name: 'Low Impressions', key: 'STUCK_LOW_IMPRESSIONS', value: allContentItems.filter((c) => c.diagnosisStatus === 'STUCK_LOW_IMPRESSIONS').length, color: '#f59e0b' },
    { name: 'Packaging Issue', key: 'PACKAGING_ISSUE', value: allContentItems.filter((c) => c.diagnosisStatus === 'PACKAGING_ISSUE').length, color: '#e11d72' },
    { name: 'Hook / Retention', key: 'HOOK_ISSUE', value: allContentItems.filter((c) => c.diagnosisStatus === 'HOOK_ISSUE').length, color: '#8b5cf6' },
    { name: 'Both Off', key: 'BOTH_OFF', value: allContentItems.filter((c) => c.diagnosisStatus === 'BOTH_OFF').length, color: '#ef4444' },
  ].filter((d) => d.value > 0);

  const diagnosedCount =
    filteredYtVideos.filter((v) => v.diagnosisStatus).length +
    filteredSocialPosts.filter((p) => p.diagnosisStatus).length;

  const optimizationFunnel = [
    { stage: 'Synced Active', count: totalContent, pct: 100 },
    { stage: 'Diagnosed', count: diagnosedCount, pct: totalContent ? Math.round((diagnosedCount / totalContent) * 100) : 0 },
    { stage: 'AI Optimized', count: Math.min(totalContent, totalChangesApplied), pct: totalContent ? Math.min(100, Math.round((totalChangesApplied / totalContent) * 100)) : 0 },
    { stage: 'High SEO (≥85)', count: highSeoCount, pct: totalContent ? Math.round((highSeoCount / totalContent) * 100) : 0 },
    { stage: 'Healthy / Growing', count: healthyContentCount, pct: totalContent ? Math.round((healthyContentCount / totalContent) * 100) : 0 },
  ];

  // Unified Before -> After Change History (deduplicates rapid identical no-op saves & attaches real view delta impact!)
  const contentById = new Map(allContentItems.map((c) => [c.id, c]));
  const seenNoOpKey = new Set();
  const dedupedYtLogs = filteredYtLogs.filter((log) => {
    const isSameTitle = String(log.oldTitle || '').trim() === String(log.newTitle || '').trim();
    if (!isSameTitle) return true;
    const bucketKey = `${log.video?.id}:${new Date(log.createdAt).toISOString().slice(0, 15)}`;
    if (seenNoOpKey.has(bucketKey)) return false;
    seenNoOpKey.add(bucketKey);
    return true;
  });

  const changeHistory = [
    ...dedupedYtLogs.map((log) => {
      const item = contentById.get(log.video?.id);
      const isSameTitle = String(log.oldTitle || '').trim() === String(log.newTitle || '').trim();
      return {
        id: `yt_${log.id}`,
        platform: 'YOUTUBE',
        accountId: log.video?.youtubeAccountId,
        accountName: log.video?.youtubeAccount?.channelTitle || 'YouTube Channel',
        actionType: isSameTitle ? 'TAGS_DESC_UPDATE' : 'TITLE_SEO_CHANGE',
        beforeText: log.oldTitle,
        afterText: isSameTitle ? `${log.newTitle} (Tags & Description updated)` : log.newTitle,
        details: `${Array.isArray(log.oldTags) ? log.oldTags.length : 0} → ${Array.isArray(log.newTags) ? log.newTags.length : 0} tags`,
        appliedLive: Boolean(log.appliedToYouTube),
        viewsAfter: Number(log.video?.viewCount || 0),
        viewsDelta: item?.viewsDelta ?? 0,
        momentumStatus: item?.momentumStatus || 'STALLED',
        apvAfter: Number(log.video?.averageViewPercentage || 0),
        diagnosisAfter: log.video?.diagnosisStatus || 'HEALTHY',
        timestamp: log.appliedAt || log.createdAt,
        targetLink: log.video?.id ? `/videos/${log.video.id}` : '/videos',
      };
    }),
    ...optimizedSocialPosts
      .filter(({ post }) => post.updatedAt >= dateRange.startDate && post.updatedAt <= dateRange.endDate)
      .slice(0, 80)
      .map(({ post, seoScore, grade }) => ({
        id: `soc_${post.id}`,
        platform: post.platform,
        accountId: post.socialAccountId,
        accountName: post.socialAccount?.accountName || post.platform,
        actionType: 'CAPTION_HASHTAG_SEO',
        beforeText: 'Original unoptimized caption / hashtags',
        afterText: (post.caption || '').slice(0, 120),
        details: `SEO ${seoScore}/100 (${grade}) · ${Array.isArray(post.hashtags) ? post.hashtags.length : 0} hashtags`,
        appliedLive: post.status === 'PUBLISHED',
        viewsAfter: Number(post.views || post.reach || 0),
        apvAfter: Number(post.engagementRate || 0),
        diagnosisAfter: post.diagnosisStatus || 'HEALTHY',
        timestamp: post.updatedAt,
        targetLink: `/social/posts/${post.id}`,
      })),
    ...filteredUploadJobs.map((job) => ({
      id: `up_${job.id}`,
      platform: 'YOUTUBE',
      accountId: job.youtubeAccountId,
      accountName: job.youtubeAccount?.channelTitle || 'YouTube Channel',
      actionType: 'VIDEO_UPLOAD',
      beforeText: `Scheduled upload (${job.privacyStatus})`,
      afterText: job.title,
      details: `Status: ${job.status}`,
      appliedLive: job.status === 'COMPLETED',
      viewsAfter: 0,
      apvAfter: 0,
      diagnosisAfter: job.status === 'COMPLETED' ? 'HEALTHY' : 'STUCK_LOW_IMPRESSIONS',
      timestamp: job.updatedAt || job.createdAt,
      targetLink: '/videos',
    })),
  ].sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime());

  const lastSyncedAt = [
    ...filteredYtAccounts.map((a) => a.lastSyncedAt),
    ...filteredSocialAccounts.map((a) => a.lastSyncedAt),
  ]
    .filter(Boolean)
    .sort((a, b) => new Date(b).getTime() - new Date(a).getTime())[0] || null;

  res.json(
    serializeBigInt({
      filters: {
        platforms: selectedPlatforms,
        accountIds: selectedAccountIds,
        status: statusFilter,
        range: dateRange.range,
        startDate: dateRange.startDate.toISOString(),
        endDate: dateRange.endDate.toISOString(),
        days: dateRange.days,
      },
      lastSyncedAt,
      momentumSummary,
      channelPlaybook,
      kpis: {
        totalAccounts: filteredYtAccounts.length + filteredSocialAccounts.length,
        totalFollowers,
        totalViews,
        totalContent,
        totalChangesApplied,
        liveAppliedCount,
        avgSeoScore,
        highSeoCount,
        healthyContentCount,
        avgEngagement,
        socialConversationsCount,
        socialMessagesCount,
      },
      deltas,
      performanceSummary: {
        improved: improvedInsights,
        dropped: droppedInsights,
        topGainers,
        underperforming,
      },
      timeSeries,
      platformSummary,
      accountLeaderboard,
      availableAccounts,
      healthDistribution,
      optimizationFunnel,
      changeHistory,
      activeContent: allContentItems,
    })
  );
}

/**
 * GET /api/reports/export.csv
 * Exports active (non-deleted) cross-platform content & optimization performance as CSV.
 */
export async function exportReportsCsv(req, res) {
  const userId = req.user.id;
  const [ytAccounts, socialAccounts] = await Promise.all([
    prisma.youTubeAccount.findMany({ where: { userId } }),
    prisma.socialAccount.findMany({ where: { userId } }),
  ]);

  const ytIds = ytAccounts.map((a) => a.id);
  const socialIds = socialAccounts.map((a) => a.id);

  const [videos, posts] = await Promise.all([
    ytIds.length
      ? prisma.video.findMany({
          where: { youtubeAccountId: { in: ytIds }, isDeleted: false },
          include: { youtubeAccount: { select: { channelTitle: true } } },
          orderBy: { viewCount: 'desc' },
        })
      : [],
    socialIds.length
      ? prisma.socialPost.findMany({
          where: { socialAccountId: { in: socialIds }, isDeleted: false },
          include: { socialAccount: { select: { accountName: true } } },
          orderBy: { publishedAt: 'desc' },
        })
      : [],
  ]);

  const esc = (v) => `"${String(v ?? '').replace(/"/g, '""').replace(/\r?\n/g, ' ')}"`;
  const lines = [
    ['Platform', 'Account', 'Title / Caption', 'Views', 'Likes', 'Comments', 'SEO Score', 'Diagnosis', 'Published At'].join(','),
  ];

  for (const v of videos) {
    const score = computeVideoSeoScorecard(v).overallScore;
    lines.push(
      [
        esc('YOUTUBE'),
        esc(v.youtubeAccount?.channelTitle || 'YouTube'),
        esc(v.title),
        Number(v.viewCount || 0),
        Number(v.likeCount || 0),
        Number(v.commentCount || 0),
        score,
        esc(v.diagnosisStatus || 'HEALTHY'),
        esc(v.publishedAt ? new Date(v.publishedAt).toISOString() : ''),
      ].join(',')
    );
  }

  for (const p of posts) {
    const score = computeSocialPostScorecard(p).overallScore;
    lines.push(
      [
        esc(p.platform),
        esc(p.socialAccount?.accountName || p.platform),
        esc((p.caption || '').slice(0, 120)),
        Number(p.views || p.reach || 0),
        Number(p.likes || 0),
        Number(p.comments || 0),
        score,
        esc(p.diagnosisStatus || 'HEALTHY'),
        esc(p.publishedAt ? new Date(p.publishedAt).toISOString() : ''),
      ].join(',')
    );
  }

  res.setHeader('Content-Type', 'text/csv; charset=utf-8');
  res.setHeader('Content-Disposition', 'attachment; filename="kashtrix-analytics-report.csv"');
  res.send(lines.join('\n'));
}
