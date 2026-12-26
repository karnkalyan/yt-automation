import { Router } from 'express';
import { prisma } from '../config/db.js';
import { requireAuth } from '../middlewares/auth.js';
import { asyncHandler, AppError } from '../middlewares/errorHandler.js';
import {
  YT_SKILLS_CATALOG,
  getHookFormulasCatalog,
  runFullYtChannelAudit,
  lintTitleAndThumb,
  scoreHook,
  runSeoQueryTest,
  analyzeRetentionSeries,
  parseRetentionCsvText,
  generateValidatedChapters,
  analyzeViralOutliers,
  triageComments,
  findShortsMoments,
  detectDeadAir,
} from '../services/ytSkillsService.js';

const router = Router();
router.use(requireAuth);

// GET /api/yt-skills/catalog
router.get('/catalog', (_req, res) => {
  res.json({
    skills: YT_SKILLS_CATALOG,
    hookFormulas: getHookFormulasCatalog(),
  });
});

// GET /api/yt-skills/audit/:accountId
router.get(
  '/audit/:accountId',
  asyncHandler(async (req, res) => {
    const audit = await runFullYtChannelAudit(req.user.id, req.params.accountId);
    res.json(audit);
  })
);

// POST /api/yt-skills/title-lint
router.post(
  '/title-lint',
  asyncHandler(async (req, res) => {
    const { title, thumb, titles } = req.body || {};
    if (Array.isArray(titles) && titles.length > 0) {
      const results = titles
        .map((t) => String(t || '').trim())
        .filter(Boolean)
        .slice(0, 30)
        .map((t) => lintTitleAndThumb(t, thumb || null))
        .sort((a, b) => b.score - a.score);
      return res.json({ results });
    }
    const result = lintTitleAndThumb(title || '', thumb || null);
    res.json({ result, results: [result] });
  })
);

// POST /api/yt-skills/hook-score
router.post(
  '/hook-score',
  asyncHandler(async (req, res) => {
    const { hook, hooks } = req.body || {};
    if (Array.isArray(hooks) && hooks.length > 0) {
      const results = hooks
        .map((h) => String(h || '').trim())
        .filter(Boolean)
        .slice(0, 20)
        .map((h) => scoreHook(h))
        .sort((a, b) => b.verdict - a.verdict);
      return res.json({ results, winner: results[0] || null });
    }
    const result = scoreHook(hook || '');
    res.json({ result, results: [result], winner: result });
  })
);

// POST /api/yt-skills/seo-test
router.post(
  '/seo-test',
  asyncHandler(async (req, res) => {
    const { title, description, tags, queries } = req.body || {};
    const report = runSeoQueryTest({ title, description, tags, queries });
    res.json(report);
  })
);

// POST /api/yt-skills/retention-analyze
router.post(
  '/retention-analyze',
  asyncHandler(async (req, res) => {
    const { videoId, csvText, durationSec, transcriptText } = req.body || {};
    let rows = [];
    let dur = durationSec ? Number(durationSec) : null;

    if (videoId) {
      const video = await prisma.video.findFirst({
        where: {
          id: videoId,
          youtubeAccount: { userId: req.user.id },
        },
        select: { title: true, duration: true, audienceWatchRatio: true },
      });
      if (!video) throw new AppError('Video not found.', 404);
      if (!Array.isArray(video.audienceWatchRatio) || video.audienceWatchRatio.length < 6) {
        return res.json({
          ok: false,
          videoTitle: video.title,
          error: 'No synced retention curve available for this video yet. Export Audience Retention CSV from YouTube Studio and paste it below.',
        });
      }
      rows = video.audienceWatchRatio.map((pt) => [
        Number(pt.elapsedVideoTimeRatio || 0) * 100,
        Number(pt.audienceWatchRatio || 0) * 100,
      ]);
      if (!dur && video.duration) {
        const m = video.duration.match(/PT(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?/);
        if (m) dur = Number(m[1] || 0) * 3600 + Number(m[2] || 0) * 60 + Number(m[3] || 0);
      }
    } else if (csvText) {
      rows = parseRetentionCsvText(csvText);
    }

    const result = analyzeRetentionSeries({ rows, durationSec: dur, transcriptText: transcriptText || '' });
    res.json(result);
  })
);

// POST /api/yt-skills/chapters
router.post(
  '/chapters',
  asyncHandler(async (req, res) => {
    const { transcriptText, target } = req.body || {};
    const result = generateValidatedChapters(transcriptText || '', target || 7);
    res.json(result);
  })
);

// POST /api/yt-skills/comment-triage
router.post(
  '/comment-triage',
  asyncHandler(async (req, res) => {
    const { accountId, commentsText } = req.body || {};
    if (accountId) {
      const account = await prisma.youTubeAccount.findFirst({
        where: { id: accountId, userId: req.user.id },
      });
      if (!account) throw new AppError('YouTube account not found.', 404);
      const dbComments = await prisma.comment.findMany({
        where: { video: { youtubeAccountId: account.id, isDeleted: false } },
        orderBy: { publishedAt: 'desc' },
        take: 100,
        include: { video: { select: { title: true } } },
      });
      return res.json(
        triageComments(
          dbComments.map((c) => ({
            id: c.id,
            authorName: c.authorName,
            text: c.text,
            likeCount: c.likeCount,
            videoTitle: c.video?.title || '',
            isReplied: c.isReplied,
          }))
        )
      );
    }

    const lines = String(commentsText || '')
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter(Boolean)
      .map((text, idx) => ({ id: `p-${idx}`, authorName: `Viewer ${idx + 1}`, text, likeCount: 0 }));
    res.json(triageComments(lines));
  })
);

// POST /api/yt-skills/viral-swipe
router.post(
  '/viral-swipe',
  asyncHandler(async (req, res) => {
    const { videos, minMultiple, accountId } = req.body || {};
    let list = Array.isArray(videos) ? videos : [];

    if (!list.length && accountId) {
      const account = await prisma.youTubeAccount.findFirst({
        where: { id: accountId, userId: req.user.id },
      });
      if (!account) throw new AppError('YouTube account not found.', 404);
      const dbVideos = await prisma.video.findMany({
        where: { youtubeAccountId: account.id, isDeleted: false },
        orderBy: { publishedAt: 'desc' },
        take: 100,
      });
      list = dbVideos.map((v) => ({
        id: v.id,
        channel: account.channelTitle,
        title: v.title,
        views: Number(v.viewCount || 0),
        url: `https://www.youtube.com/watch?v=${v.videoId}`,
      }));
    }

    res.json(analyzeViralOutliers(list, Number(minMultiple) || 1.5));
  })
);

// POST /api/yt-skills/shorts-finder
router.post(
  '/shorts-finder',
  asyncHandler(async (req, res) => {
    const { transcriptText } = req.body || {};
    res.json(findShortsMoments(transcriptText || ''));
  })
);

// POST /api/yt-skills/dead-air
router.post(
  '/dead-air',
  asyncHandler(async (req, res) => {
    const { transcriptText, minGapSec } = req.body || {};
    res.json(detectDeadAir(transcriptText || '', Number(minGapSec) || 0.9));
  })
);

export default router;
