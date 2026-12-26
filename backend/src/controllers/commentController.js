import { prisma, serializeBigInt } from '../config/db.js';
import { fetchVideoComments, replyToComment } from '../services/youtubeService.js';
import { generateAiCommentReply } from '../services/aiOptimizerService.js';
import { AppError } from '../middlewares/errorHandler.js';

export async function listComments(req, res) {
  const { accountId, videoId, isReplied, search } = req.query;

  const where = {
    video: {
      youtubeAccount: { userId: req.user.id },
      ...(accountId ? { youtubeAccountId: String(accountId) } : {}),
    },
    ...(videoId ? { videoId: String(videoId) } : {}),
    ...(isReplied === 'true' ? { isReplied: true } : {}),
    ...(isReplied === 'false' ? { isReplied: false } : {}),
    ...(search ? { text: { contains: String(search) } } : {}),
  };

  const comments = await prisma.comment.findMany({
    where,
    include: {
      video: {
        select: { id: true, videoId: true, title: true, thumbnailUrl: true },
      },
    },
    orderBy: { publishedAt: 'desc' },
    take: 100,
  });

  res.json({ comments: serializeBigInt(comments) });
}

export async function postCommentReply(req, res) {
  const { text } = req.body;
  if (!text || !String(text).trim()) {
    throw new AppError('Reply text is required.', 400);
  }

  const comment = await prisma.comment.findFirst({
    where: {
      id: req.params.id,
      video: { youtubeAccount: { userId: req.user.id } },
    },
    include: { video: true },
  });

  if (!comment) {
    throw new AppError('Comment not found.', 404);
  }

  const ytReply = await replyToComment(
    comment.video.youtubeAccountId,
    comment.commentId,
    String(text).trim()
  );

  const updated = await prisma.comment.update({
    where: { id: comment.id },
    data: {
      isReplied: true,
      replyCount: { increment: 1 },
    },
  });

  res.json({
    message: 'Reply posted to YouTube successfully.',
    comment: updated,
    youtubeReplyId: ytReply.id,
  });
}

export async function generateCommentReplyDraft(req, res) {
  const comment = await prisma.comment.findFirst({
    where: {
      id: req.params.id,
      video: { youtubeAccount: { userId: req.user.id } },
    },
    include: { video: true },
  });

  if (!comment) {
    throw new AppError('Comment not found.', 404);
  }

  const tone = req.body?.tone || 'friendly, appreciative, and concise';
  const draft = await generateAiCommentReply(comment.video.title, comment.text, tone);

  res.json({ draft });
}

export async function syncVideoCommentsNow(req, res) {
  const video = await prisma.video.findFirst({
    where: {
      id: req.params.videoId,
      youtubeAccount: { userId: req.user.id },
    },
  });

  if (!video) {
    throw new AppError('Video not found.', 404);
  }

  const comments = await fetchVideoComments(video.youtubeAccountId, video.videoId, 50);
  let synced = 0;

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
    synced++;
  }

  res.json({ message: `Synced ${synced} comments from YouTube.`, synced });
}
