import { google } from 'googleapis';
import { getAuthorizedClient } from './youtubeService.js';
import { logger } from '../utils/logger.js';

function formatDateYMD(date) {
  return date.toISOString().slice(0, 10);
}

/**
 * Fetches YouTube Analytics API v2 metrics for all videos in a date range.
 * Pulls: views, engagedViews, estimatedMinutesWatched, averageViewDuration,
 * averageViewPercentage, subscribersGained, likes, comments, shares.
 */
export async function fetchBulkVideoAnalytics(youtubeAccountId, daysBack = 365) {
  const { oauth2Client } = await getAuthorizedClient(youtubeAccountId);
  const ytAnalytics = google.youtubeAnalytics({ version: 'v2', auth: oauth2Client });

  const endDate = formatDateYMD(new Date());
  const startDate = formatDateYMD(new Date(Date.now() - daysBack * 24 * 60 * 60 * 1000));

  const primaryMetrics =
    'views,engagedViews,estimatedMinutesWatched,averageViewDuration,averageViewPercentage,subscribersGained,likes,comments,shares';
  const fallbackMetrics =
    'views,estimatedMinutesWatched,averageViewDuration,averageViewPercentage,subscribersGained,likes,comments,shares';

  let response;
  try {
    response = await ytAnalytics.reports.query({
      ids: 'channel==MINE',
      startDate,
      endDate,
      dimensions: 'video',
      metrics: primaryMetrics,
      maxResults: 200,
      sort: '-views',
    });
  } catch (err) {
    logger.warn(
      `Analytics query with engagedViews failed (${err.message}); retrying with standard metrics.`
    );
    response = await ytAnalytics.reports.query({
      ids: 'channel==MINE',
      startDate,
      endDate,
      dimensions: 'video',
      metrics: fallbackMetrics,
      maxResults: 200,
      sort: '-views',
    });
  }

  const headers = (response.data.columnHeaders || []).map((h) => h.name);
  const rows = response.data.rows || [];
  const metricsByVideoId = new Map();

  for (const row of rows) {
    const record = {};
    headers.forEach((name, idx) => {
      record[name] = row[idx];
    });
    if (record.video) {
      metricsByVideoId.set(record.video, {
        views: Number(record.views || 0),
        engagedViews: Number(record.engagedViews ?? record.views ?? 0),
        estimatedMinutesWatched: Number(record.estimatedMinutesWatched || 0),
        averageViewDuration: Number(record.averageViewDuration || 0),
        averageViewPercentage: Number(record.averageViewPercentage || 0),
        subscribersGained: Number(record.subscribersGained || 0),
        likes: Number(record.likes || 0),
        comments: Number(record.comments || 0),
        shares: Number(record.shares || 0),
      });
    }
  }

  return metricsByVideoId;
}

/**
 * Fetches traffic sources breakdown for a specific video.
 */
export async function fetchVideoTrafficSources(youtubeAccountId, youtubeVideoId, daysBack = 365) {
  const { oauth2Client } = await getAuthorizedClient(youtubeAccountId);
  const ytAnalytics = google.youtubeAnalytics({ version: 'v2', auth: oauth2Client });

  const endDate = formatDateYMD(new Date());
  const startDate = formatDateYMD(new Date(Date.now() - daysBack * 24 * 60 * 60 * 1000));

  try {
    const res = await ytAnalytics.reports.query({
      ids: 'channel==MINE',
      startDate,
      endDate,
      dimensions: 'insightTrafficSourceType',
      metrics: 'views,estimatedMinutesWatched',
      filters: `video==${youtubeVideoId}`,
      sort: '-views',
    });

    const rows = res.data.rows || [];
    return rows.map(([source, views, minutes]) => ({
      source,
      views: Number(views || 0),
      estimatedMinutesWatched: Number(minutes || 0),
    }));
  } catch (err) {
    logger.warn(`Could not fetch traffic sources for ${youtubeVideoId}: ${err.message}`);
    return [];
  }
}

/**
 * Fetches audienceWatchRatio retention curve for a specific video.
 */
export async function fetchVideoRetentionCurve(youtubeAccountId, youtubeVideoId, daysBack = 365) {
  const { oauth2Client } = await getAuthorizedClient(youtubeAccountId);
  const ytAnalytics = google.youtubeAnalytics({ version: 'v2', auth: oauth2Client });

  const endDate = formatDateYMD(new Date());
  const startDate = formatDateYMD(new Date(Date.now() - daysBack * 24 * 60 * 60 * 1000));

  try {
    const res = await ytAnalytics.reports.query({
      ids: 'channel==MINE',
      startDate,
      endDate,
      dimensions: 'elapsedVideoTimeRatio',
      metrics: 'audienceWatchRatio',
      filters: `video==${youtubeVideoId}`,
    });

    const rows = res.data.rows || [];
    return rows.map(([elapsedRatio, watchRatio]) => ({
      elapsedVideoTimeRatio: Number(elapsedRatio),
      audienceWatchRatio: Number(watchRatio),
    }));
  } catch (err) {
    logger.warn(`Could not fetch retention curve for ${youtubeVideoId}: ${err.message}`);
    return [];
  }
}

/**
 * YouTube Reporting API hook for `video_thumbnail_impressions` & `video_thumbnail_impressions_ctr`
 * via the `channel_reach_basic_a1` bulk report.
 */
export async function ensureReachReportingJob(youtubeAccountId) {
  const { oauth2Client } = await getAuthorizedClient(youtubeAccountId);
  const reporting = google.youtubereporting({ version: 'v1', auth: oauth2Client });

  const jobsRes = await reporting.jobs.list({});
  const existing = (jobsRes.data.jobs || []).find(
    (j) => j.reportTypeId === 'channel_reach_basic_a1'
  );
  if (existing) return existing;

  const created = await reporting.jobs.create({
    requestBody: {
      reportTypeId: 'channel_reach_basic_a1',
      name: 'YT Automation Reach & CTR Report',
    },
  });
  return created.data;
}

export async function fetchReportingImpressionsAndCtr(youtubeAccountId) {
  const reachMap = new Map();
  try {
    const { oauth2Client } = await getAuthorizedClient(youtubeAccountId);
    const reporting = google.youtubereporting({ version: 'v1', auth: oauth2Client });

    const jobsRes = await reporting.jobs.list({});
    const reachJob = (jobsRes.data.jobs || []).find(
      (j) => j.reportTypeId === 'channel_reach_basic_a1'
    );

    if (!reachJob) {
      return reachMap;
    }

    const reportsRes = await reporting.jobs.reports.list({
      jobId: reachJob.id,
      pageSize: 5,
    });

    const latestReport = reportsRes.data.reports?.[0];
    if (!latestReport?.downloadUrl) {
      return reachMap;
    }

    const downloadRes = await oauth2Client.request({
      url: latestReport.downloadUrl,
      responseType: 'text',
    });

    const lines = String(downloadRes.data || '')
      .split(/\r?\n/)
      .filter((line) => line.trim().length > 0);
    if (lines.length < 2) return reachMap;

    const headers = lines[0].split(',').map((h) => h.trim());
    const videoIdIdx = headers.indexOf('video_id');
    const impIdx = headers.indexOf('video_thumbnail_impressions');
    const ctrIdx = headers.indexOf('video_thumbnail_impressions_ctr');

    if (videoIdIdx === -1 || impIdx === -1 || ctrIdx === -1) {
      return reachMap;
    }

    // Aggregate across rows for the same video_id (weighted CTR by impressions)
    const accumulator = new Map();
    for (let i = 1; i < lines.length; i++) {
      const cols = lines[i].split(',');
      const vid = cols[videoIdIdx]?.trim();
      const impressions = Number(cols[impIdx] || 0);
      const rawCtr = Number(cols[ctrIdx] || 0);
      if (!vid) continue;

      const prev = accumulator.get(vid) || { impressions: 0, weightedCtrSum: 0 };
      prev.impressions += impressions;
      prev.weightedCtrSum += impressions * (rawCtr <= 1 ? rawCtr * 100 : rawCtr);
      accumulator.set(vid, prev);
    }

    for (const [vid, agg] of accumulator.entries()) {
      reachMap.set(vid, {
        impressions: BigInt(Math.round(agg.impressions)),
        ctr:
          agg.impressions > 0
            ? Number((agg.weightedCtrSum / agg.impressions).toFixed(2))
            : 0,
      });
    }
  } catch (err) {
    logger.debug(`Reporting API reach data not available yet: ${err.message}`);
  }

  return reachMap;
}
