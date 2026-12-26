import { prisma } from '../config/db.js';
import { AppError } from '../middlewares/errorHandler.js';

const KPI_STANDARDS = {
  MIN_HEALTHY_CTR: 4.0, // 4% CTR benchmark
  MIN_HIGH_APV: 45.0, // 45% Average Percentage Viewed benchmark
  LOW_APV_THRESHOLD: 35.0, // < 35% APV signals hook / pacing drop-off
  STUCK_HOURS_MIN: 24,
  MIN_IMPRESSIONS_FLOOR: 500,
  MIN_VIEWS_FLOOR: 100,
};

function parseIsoDurationToSeconds(isoDuration) {
  if (!isoDuration || typeof isoDuration !== 'string') return 0;
  const match = isoDuration.match(/PT(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?/);
  if (!match) return 0;
  const hours = Number(match[1] || 0);
  const minutes = Number(match[2] || 0);
  const seconds = Number(match[3] || 0);
  return hours * 3600 + minutes * 60 + seconds;
}

function runSeoAudit(video) {
  const issues = [];
  const title = (video.title || '').trim();
  const description = (video.description || '').trim();
  const tags = Array.isArray(video.tags) ? video.tags : [];

  const first40 = title.slice(0, 40).toLowerCase();
  const primaryTag = tags[0] ? String(tags[0]).toLowerCase() : null;

  if (title.length < 25 || title.length > 75) {
    issues.push(
      `Title length is ${title.length} chars (optimal is 40–65 chars for mobile truncation safety).`
    );
  }

  if (primaryTag && !first40.includes(primaryTag.split(' ')[0])) {
    issues.push(
      `Primary keyword ("${tags[0]}") is missing from the first 40 characters of the title.`
    );
  } else if (!primaryTag) {
    issues.push('No tags defined—missing primary search keyword signal.');
  }

  if (tags.length < 8) {
    issues.push(`Only ${tags.length} tags configured (recommend 12–15 high-intent tags).`);
  }

  if (description.length < 250) {
    issues.push(
      `Description is too short (${description.length} chars). Add a 2-line keyword-rich intro, chapters, and hashtags.`
    );
  }

  if (!/\d{1,2}:\d{2}/.test(description)) {
    issues.push('No timestamp chapters detected in description.');
  }

  if (!/#\w+/.test(description)) {
    issues.push('No hashtags (#topic) found in description.');
  }

  return issues;
}

function analyzeHookRetention(video) {
  const curve = Array.isArray(video.audienceWatchRatio) ? video.audienceWatchRatio : [];
  const durationSec = parseIsoDurationToSeconds(video.duration);

  if (curve.length === 0 || durationSec <= 0) {
    return 'Check the first 15–30 seconds in YouTube Studio retention graph for early drop-off or mismatched title/thumbnail promise.';
  }

  // Find retention near 30 seconds (or 10% elapsed for shorter videos)
  const targetRatio = Math.min(0.2, 30 / durationSec);
  const earlyPoint =
    curve.find((pt) => pt.elapsedVideoTimeRatio >= targetRatio) || curve[Math.min(3, curve.length - 1)];

  if (earlyPoint) {
    const pct = Math.round(earlyPoint.audienceWatchRatio * 100);
    const tsSec = Math.round(earlyPoint.elapsedVideoTimeRatio * durationSec);
    return `Retention drops to ~${pct}% by ${tsSec}s. Cut intro fluff, deliver the title's payoff immediately within the first 15 seconds, and add a pattern interrupt before ${tsSec}s.`;
  }

  return 'Inspect the first 30 seconds for slow pacing or clickbait mismatch.';
}

export function computeChannelBaselines(videos) {
  const published = videos.filter((v) => v.privacyStatus === 'public');
  const pool = published.length > 0 ? published : videos;

  const viewsList = pool.map((v) => Number(v.viewCount || 0));
  const avgViews =
    viewsList.length > 0 ? viewsList.reduce((a, b) => a + b, 0) / viewsList.length : 0;

  const apvList = pool.filter((v) => v.averageViewPercentage > 0).map((v) => v.averageViewPercentage);
  const avgApv = apvList.length > 0 ? apvList.reduce((a, b) => a + b, 0) / apvList.length : 0;

  const ctrList = pool.filter((v) => v.ctr !== null && v.ctr !== undefined && Number(v.ctr) > 0).map((v) => Number(v.ctr));
  const avgCtr = ctrList.length > 0 ? ctrList.reduce((a, b) => a + b, 0) / ctrList.length : 0;

  const impList = pool
    .filter((v) => v.impressions !== null && v.impressions !== undefined)
    .map((v) => Number(v.impressions));
  const avgImpressions =
    impList.length > 0 ? impList.reduce((a, b) => a + b, 0) / impList.length : 0;

  return {
    avgViews: Number(avgViews.toFixed(1)),
    avgApv: Number(avgApv.toFixed(2)),
    avgCtr: Number(avgCtr.toFixed(2)),
    avgImpressions: Number(avgImpressions.toFixed(1)),
  };
}

export function evaluateSingleVideo(video, baselines) {
  const views = Number(video.viewCount || 0);
  const impressions = video.impressions !== null && video.impressions !== undefined
    ? Number(video.impressions)
    : null;
  const ctr = video.ctr !== null && video.ctr !== undefined ? Number(video.ctr) : null;
  const apv = Number(video.averageViewPercentage || 0);

  const hoursSincePublish = video.publishedAt
    ? (Date.now() - new Date(video.publishedAt).getTime()) / (1000 * 60 * 60)
    : 999;

  const seoIssues = runSeoAudit(video);

  // 5. STUCK_LOW_IMPRESSIONS check (after 24h+ of publish)
  const lowImpressionsByMetric =
    impressions !== null &&
    impressions < Math.max(KPI_STANDARDS.MIN_IMPRESSIONS_FLOOR, baselines.avgImpressions * 0.25);
  const lowViewsFallback =
    impressions === null &&
    views < Math.max(KPI_STANDARDS.MIN_VIEWS_FLOOR, baselines.avgViews * 0.2);

  if (hoursSincePublish >= KPI_STANDARDS.STUCK_HOURS_MIN && (lowImpressionsByMetric || lowViewsFallback)) {
    const auditText =
      seoIssues.length > 0
        ? `SEO Audit Findings: ${seoIssues.join(' ')}`
        : 'SEO metadata looks structurally present—consider targeting a higher-demand search topic or refreshing title/thumbnail to re-trigger Browse/Suggested distribution.';

    return {
      diagnosisStatus: 'STUCK_LOW_IMPRESSIONS',
      diagnosisSummary: `Stuck with minimal reach after ${Math.round(hoursSincePublish)}h (${
        impressions !== null ? `${impressions.toLocaleString()} impressions` : `${views.toLocaleString()} views`
      } vs channel avg ${
        impressions !== null
          ? `${Math.round(baselines.avgImpressions).toLocaleString()} impressions`
          : `${Math.round(baselines.avgViews).toLocaleString()} views`
      }). ${auditText}`,
      seoIssues,
    };
  }

  // Determine CTR & APV buckets against both channel averages and 2026 KPI standards
  const ctrThreshold = Math.max(KPI_STANDARDS.MIN_HEALTHY_CTR, baselines.avgCtr);
  const hasRealCtr = ctr !== null;
  const isLowCtr = hasRealCtr
    ? ctr < KPI_STANDARDS.MIN_HEALTHY_CTR || ctr < baselines.avgCtr
    : views < baselines.avgViews * 0.75; // fallback proxy when CTR hasn't been imported yet

  const isHighApv = apv >= KPI_STANDARDS.MIN_HIGH_APV;
  const isLowApv = apv > 0 && apv < KPI_STANDARDS.LOW_APV_THRESHOLD;

  const ctrLabel = hasRealCtr ? `${ctr.toFixed(2)}% CTR` : 'CTR not imported (using view velocity proxy)';
  const apvLabel = `${apv.toFixed(1)}% APV`;

  // 2. LOW CTR + HIGH APV -> PACKAGING_ISSUE
  if (isLowCtr && (isHighApv || apv >= baselines.avgApv)) {
    return {
      diagnosisStatus: 'PACKAGING_ISSUE',
      diagnosisSummary: `Packaging Issue (${ctrLabel} vs ${ctrThreshold.toFixed(1)}% target, strong ${apvLabel}). Viewers who click stay and watch, meaning the content is strong but the Title & Thumbnail are failing to earn clicks. Run AI Title/Keyword/Thumbnail rewrite immediately.`,
      seoIssues,
    };
  }

  // 3. HIGH CTR + LOW APV -> HOOK_ISSUE
  if (!isLowCtr && isLowApv) {
    const hookAdvice = analyzeHookRetention(video);
    return {
      diagnosisStatus: 'HOOK_ISSUE',
      diagnosisSummary: `Hook / Retention Issue (${ctrLabel}, weak ${apvLabel} < 35%). Packaging earns clicks, but the Title/Thumbnail oversold the video or the first 15–30 seconds lost viewers. ${hookAdvice}`,
      seoIssues,
    };
  }

  // 4. LOW CTR + LOW APV -> BOTH_OFF
  if (isLowCtr && isLowApv) {
    return {
      diagnosisStatus: 'BOTH_OFF',
      diagnosisSummary: `Both Packaging & Retention Off (${ctrLabel}, ${apvLabel}). Weak topic positioning combined with early drop-off. Reposition completely with a sharper keyword angle, new title/thumbnail, and trim the intro via YouTube Studio Editor.`,
      seoIssues,
    };
  }

  // 1. HIGH CTR + HIGH APV (or solid middle performance) -> HEALTHY
  return {
    diagnosisStatus: 'HEALTHY',
    diagnosisSummary: `Healthy Performer (${ctrLabel}, ${apvLabel}). Outperforming or matching channel benchmarks (avg ${baselines.avgCtr}% CTR, ${baselines.avgApv}% APV). Flag this topic & format to double down on in upcoming uploads.`,
    seoIssues,
  };
}

export async function diagnoseChannelVideos(youtubeAccountId) {
  const videos = await prisma.video.findMany({
    where: { youtubeAccountId, isDeleted: false },
    orderBy: { publishedAt: 'desc' },
  });

  const baselines = computeChannelBaselines(videos);
  const counts = {
    HEALTHY: 0,
    PACKAGING_ISSUE: 0,
    HOOK_ISSUE: 0,
    BOTH_OFF: 0,
    STUCK_LOW_IMPRESSIONS: 0,
  };

  for (const video of videos) {
    const result = evaluateSingleVideo(video, baselines);
    counts[result.diagnosisStatus] = (counts[result.diagnosisStatus] || 0) + 1;

    await prisma.video.update({
      where: { id: video.id },
      data: {
        diagnosisStatus: result.diagnosisStatus,
        diagnosisSummary: result.diagnosisSummary,
      },
    });
  }

  return {
    totalAnalyzed: videos.length,
    baselines,
    breakdown: counts,
  };
}

export async function diagnoseSingleVideoById(videoDbId) {
  const video = await prisma.video.findUnique({ where: { id: videoDbId } });
  if (!video) throw new AppError('Video not found.', 404);

  const channelVideos = await prisma.video.findMany({
    where: { youtubeAccountId: video.youtubeAccountId, isDeleted: false },
  });
  const baselines = computeChannelBaselines(channelVideos);
  const result = evaluateSingleVideo(video, baselines);

  const updated = await prisma.video.update({
    where: { id: video.id },
    data: {
      diagnosisStatus: result.diagnosisStatus,
      diagnosisSummary: result.diagnosisSummary,
    },
  });

  return { video: updated, baselines, seoIssues: result.seoIssues };
}

/**
 * Parses YouTube Studio CSV export or simple `videoId,impressions,ctr` CSV
 * and updates matching Video records, then re-runs diagnostics.
 */
export async function importImpressionsCsv(youtubeAccountId, csvText) {
  const lines = String(csvText || '')
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);

  if (lines.length < 2) {
    throw new AppError('CSV must contain a header row and at least one data row.', 400);
  }

  const parseCsvRow = (row) => {
    const cols = [];
    let current = '';
    let inQuotes = false;
    for (let i = 0; i < row.length; i++) {
      const ch = row[i];
      if (ch === '"') {
        inQuotes = !inQuotes;
      } else if (ch === ',' && !inQuotes) {
        cols.push(current.trim());
        current = '';
      } else {
        current += ch;
      }
    }
    cols.push(current.trim());
    return cols;
  };

  const headers = parseCsvRow(lines[0]).map((h) => h.toLowerCase());
  const videoIdIdx = headers.findIndex((h) =>
    ['content', 'video id', 'videoid', 'video_id', 'id'].includes(h)
  );
  const impIdx = headers.findIndex((h) =>
    ['impressions', 'video_thumbnail_impressions'].includes(h)
  );
  const ctrIdx = headers.findIndex((h) =>
    [
      'impressions click-through rate (%)',
      'ctr',
      'click-through rate',
      'video_thumbnail_impressions_ctr',
    ].includes(h)
  );

  if (videoIdIdx === -1 || (impIdx === -1 && ctrIdx === -1)) {
    throw new AppError(
      'CSV headers must include Content/videoId and Impressions or CTR columns.',
      400
    );
  }

  let updatedCount = 0;
  for (let i = 1; i < lines.length; i++) {
    const cols = parseCsvRow(lines[i]);
    const ytVideoId = cols[videoIdIdx];
    if (!ytVideoId || ytVideoId.toLowerCase() === 'total') continue;

    const impressionsVal = impIdx !== -1 ? Number(String(cols[impIdx]).replace(/,/g, '')) : null;
    const ctrRaw = ctrIdx !== -1 ? Number(String(cols[ctrIdx]).replace(/[%,]/g, '')) : null;

    const existing = await prisma.video.findFirst({
      where: { youtubeAccountId, videoId: ytVideoId },
    });
    if (!existing) continue;

    await prisma.video.update({
      where: { id: existing.id },
      data: {
        ...(Number.isFinite(impressionsVal) ? { impressions: BigInt(Math.round(impressionsVal)) } : {}),
        ...(Number.isFinite(ctrRaw) ? { ctr: Number(ctrRaw.toFixed(2)) } : {}),
      },
    });
    updatedCount++;
  }

  const diagnosisReport = await diagnoseChannelVideos(youtubeAccountId);
  return { updatedCount, diagnosisReport };
}
