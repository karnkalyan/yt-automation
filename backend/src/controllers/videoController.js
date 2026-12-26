import { prisma, serializeBigInt } from '../config/db.js';
import {
  updateVideoMetadata,
  updateVideoThumbnail,
  deleteVideoFromYouTube,
} from '../services/youtubeService.js';
import { diagnoseSingleVideoById } from '../services/diagnosticService.js';
import { computeVideoSeoScorecard } from '../services/seoScorecardService.js';
import { AppError } from '../middlewares/errorHandler.js';

async function getOwnedVideo(userId, videoDbId) {
  const video = await prisma.video.findFirst({
    where: {
      id: videoDbId,
      youtubeAccount: { userId },
    },
    include: {
      youtubeAccount: {
        select: { id: true, channelId: true, channelTitle: true },
      },
    },
  });

  if (!video) {
    throw new AppError('Video not found or access denied.', 404);
  }
  return video;
}

export async function listVideos(req, res) {
  const { accountId, diagnosisStatus, search, sortBy = 'publishedAt', includeDeleted = 'false' } = req.query;

  const where = {
    youtubeAccount: { userId: req.user.id },
    ...(includeDeleted === 'true' ? {} : { isDeleted: false }),
    ...(accountId ? { youtubeAccountId: String(accountId) } : {}),
    ...(diagnosisStatus && diagnosisStatus !== 'ALL'
      ? { diagnosisStatus: String(diagnosisStatus) }
      : {}),
    ...(search
      ? {
          title: { contains: String(search) },
        }
      : {}),
  };

  const allowedSorts = {
    publishedAt: { publishedAt: 'desc' },
    viewCount: { viewCount: 'desc' },
    ctr: { ctr: 'desc' },
    averageViewPercentage: { averageViewPercentage: 'desc' },
  };

  const videos = await prisma.video.findMany({
    where,
    orderBy: allowedSorts[sortBy] || { publishedAt: 'desc' },
    include: {
      _count: {
        select: { comments: true, optimizationLogs: true },
      },
      optimizationLogs: {
        where: { appliedToYouTube: true },
        orderBy: { appliedAt: 'desc' },
        take: 1,
        select: { id: true, oldTitle: true, newTitle: true, appliedAt: true },
      },
    },
  });

  res.json({ videos: serializeBigInt(videos) });
}

export async function getVideoDetail(req, res) {
  const video = await getOwnedVideo(req.user.id, req.params.id);

  const [optimizationLogs, comments] = await Promise.all([
    prisma.videoOptimizationLog.findMany({
      where: { videoId: video.id },
      orderBy: { createdAt: 'desc' },
      take: 15,
    }),
    prisma.comment.findMany({
      where: { videoId: video.id },
      orderBy: { publishedAt: 'desc' },
      take: 25,
    }),
  ]);

  const seoScorecard = computeVideoSeoScorecard(video);

  res.json(
    serializeBigInt({
      video,
      seoScorecard,
      optimizationLogs,
      comments,
    })
  );
}

export async function updateVideoOnYouTube(req, res) {
  const video = await getOwnedVideo(req.user.id, req.params.id);
  const { title, description, tags, privacyStatus, categoryId } = req.body;

  const parsedTags = Array.isArray(tags)
    ? tags
    : typeof tags === 'string'
      ? tags
          .split(',')
          .map((t) => t.trim())
          .filter(Boolean)
      : video.tags || [];

  await updateVideoMetadata(video.youtubeAccountId, video.videoId, {
    title: title ?? video.title,
    description: description ?? video.description,
    tags: parsedTags,
    categoryId: categoryId || video.categoryId || '22',
    privacyStatus: privacyStatus || video.privacyStatus,
  });

  const updatedVideo = await prisma.video.update({
    where: { id: video.id },
    data: {
      title: title ?? video.title,
      description: description ?? video.description,
      tags: parsedTags,
      ...(privacyStatus ? { privacyStatus } : {}),
    },
  });

  await prisma.videoOptimizationLog.create({
    data: {
      videoId: video.id,
      oldTitle: video.title,
      newTitle: updatedVideo.title,
      oldTags: video.tags || [],
      newTags: parsedTags,
      oldDescription: video.description || '',
      newDescription: updatedVideo.description || '',
      appliedToYouTube: true,
      appliedAt: new Date(),
    },
  });

  res.json(
    serializeBigInt({
      message: 'Video metadata updated on YouTube successfully.',
      video: updatedVideo,
    })
  );
}

export async function swapVideoThumbnail(req, res) {
  const video = await getOwnedVideo(req.user.id, req.params.id);

  if (!req.file?.path) {
    throw new AppError('Please upload a JPEG, PNG, or WEBP thumbnail image.', 400);
  }

  const ytRes = await updateVideoThumbnail(
    video.youtubeAccountId,
    video.videoId,
    req.file.path
  );

  const newThumbUrl =
    ytRes.items?.[0]?.high?.url ||
    ytRes.items?.[0]?.medium?.url ||
    ytRes.items?.[0]?.default?.url ||
    video.thumbnailUrl;

  const updated = await prisma.video.update({
    where: { id: video.id },
    data: { thumbnailUrl: newThumbUrl },
  });

  res.json(
    serializeBigInt({
      message: 'Thumbnail updated live on YouTube.',
      video: updated,
    })
  );
}

export async function overrideVideoMetrics(req, res) {
  const video = await getOwnedVideo(req.user.id, req.params.id);
  const { impressions, ctr } = req.body;

  await prisma.video.update({
    where: { id: video.id },
    data: {
      ...(impressions !== undefined && impressions !== null
        ? { impressions: BigInt(Math.round(Number(impressions))) }
        : {}),
      ...(ctr !== undefined && ctr !== null ? { ctr: Number(Number(ctr).toFixed(2)) } : {}),
    },
  });

  const diagnosis = await diagnoseSingleVideoById(video.id);

  res.json(
    serializeBigInt({
      message: 'Impressions & CTR updated and video re-diagnosed.',
      ...diagnosis,
    })
  );
}

export async function removeVideoFromYouTube(req, res) {
  const video = await getOwnedVideo(req.user.id, req.params.id);
  try {
    await deleteVideoFromYouTube(video.youtubeAccountId, video.videoId);
  } catch (err) {
    // If already deleted on YouTube (404), still reconcile locally!
    if (err?.statusCode !== 404 && !String(err?.message || '').includes('not found')) {
      throw err;
    }
  }
  await prisma.video.update({
    where: { id: video.id },
    data: { isDeleted: true, deletedAt: new Date() },
  });

  res.json({
    message: `Video "${video.title}" removed from YouTube and archived from active lists.`,
    deletedVideoId: video.videoId,
  });
}
