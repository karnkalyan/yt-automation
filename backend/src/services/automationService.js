import { prisma } from '../config/db.js';
import {
  replyToComment,
  updateVideoMetadata,
  uploadVideoToYouTube,
} from './youtubeService.js';
import {
  generateVideoOptimization,
  applyOptimizationToYouTube,
  generateAiCommentReply,
} from './aiOptimizerService.js';
import { logger } from '../utils/logger.js';

export async function executeAutomationRule(rule) {
  const results = {
    ruleId: rule.id,
    name: rule.name,
    triggerType: rule.triggerType,
    actionType: rule.actionType,
    actionsTaken: 0,
    details: [],
  };

  if (rule.triggerType === 'NEW_COMMENT') {
    const comments = await prisma.comment.findMany({
      where: {
        isReplied: false,
        video: { youtubeAccountId: rule.youtubeAccountId },
      },
      include: { video: true },
      orderBy: { publishedAt: 'desc' },
      take: 20,
    });

    const keyword = (rule.conditionKeyword || '').trim().toLowerCase();

    for (const comment of comments) {
      if (keyword && !comment.text.toLowerCase().includes(keyword)) {
        continue;
      }

      if (rule.actionType === 'AUTO_REPLY') {
        const payload = rule.actionPayload || {};
        let replyText = payload.replyTemplate || '';

        if (payload.useAi || !replyText) {
          replyText = await generateAiCommentReply(
            comment.video.title,
            comment.text,
            payload.tone || 'friendly and engaging'
          );
        }

        if (replyText) {
          await replyToComment(rule.youtubeAccountId, comment.commentId, replyText);
          await prisma.comment.update({
            where: { id: comment.id },
            data: {
              isReplied: true,
              replyCount: { increment: 1 },
            },
          });
          results.actionsTaken++;
          results.details.push({
            commentId: comment.commentId,
            replyText,
          });
        }
      }
    }
  } else if (rule.triggerType === 'STUCK_VIDEO_ALERT') {
    const cutoffDate = new Date(
      Date.now() - (rule.minHoursAfterPublish || 24) * 60 * 60 * 1000
    );

    const stuckVideos = await prisma.video.findMany({
      where: {
        youtubeAccountId: rule.youtubeAccountId,
        diagnosisStatus: {
          in: ['PACKAGING_ISSUE', 'STUCK_LOW_IMPRESSIONS', 'BOTH_OFF'],
        },
        publishedAt: { lte: cutoffDate },
      },
      take: 5,
    });

    for (const video of stuckVideos) {
      if (rule.actionType === 'AI_REWRITE_METADATA') {
        const autoApply = Boolean(rule.actionPayload?.autoApply);
        const generated = await generateVideoOptimization(video.id);

        if (autoApply && generated.optimization?.titleOptions?.[0]?.title) {
          await applyOptimizationToYouTube(video.id, {
            title: generated.optimization.titleOptions[0].title,
            description: generated.optimization.seoDescription,
            tags: generated.optimization.tags,
            logId: generated.logId,
          });
        }

        results.actionsTaken++;
        results.details.push({
          videoId: video.videoId,
          autoApplied: autoApply,
          logId: generated.logId,
        });
      } else if (rule.actionType === 'SET_PRIVACY') {
        const privacyStatus = rule.actionPayload?.privacyStatus || 'unlisted';
        await updateVideoMetadata(rule.youtubeAccountId, video.videoId, { privacyStatus });
        await prisma.video.update({
          where: { id: video.id },
          data: { privacyStatus },
        });
        results.actionsTaken++;
        results.details.push({
          videoId: video.videoId,
          privacyStatus,
        });
      }
    }
  } else if (rule.triggerType === 'SCHEDULED_UPLOAD') {
    const processed = await processDueUploadJobs(rule.youtubeAccountId);
    results.actionsTaken = processed.completed;
    results.details.push(processed);
  }

  await prisma.automationRule.update({
    where: { id: rule.id },
    data: { lastRunAt: new Date() },
  });

  return results;
}

export async function runAllActiveAutomationRules() {
  const rules = await prisma.automationRule.findMany({
    where: { isActive: true },
  });

  const summary = [];
  for (const rule of rules) {
    try {
      const res = await executeAutomationRule(rule);
      summary.push(res);
    } catch (err) {
      logger.error(`Automation rule "${rule.name}" (${rule.id}) failed: ${err.message}`);
      summary.push({ ruleId: rule.id, name: rule.name, error: err.message });
    }
  }
  return summary;
}

export async function processDueUploadJobs(youtubeAccountId = null) {
  const dueJobs = await prisma.uploadJob.findMany({
    where: {
      status: 'PENDING',
      scheduledAt: { lte: new Date() },
      ...(youtubeAccountId ? { youtubeAccountId } : {}),
    },
    orderBy: { scheduledAt: 'asc' },
    take: 5,
  });

  let completed = 0;
  let failed = 0;

  for (const job of dueJobs) {
    await prisma.uploadJob.update({
      where: { id: job.id },
      data: { status: 'UPLOADING', errorLog: null },
    });

    try {
      const uploaded = await uploadVideoToYouTube(job.youtubeAccountId, {
        localFilePath: job.localFilePath,
        thumbnailPath: job.thumbnailPath,
        title: job.title,
        description: job.description,
        tags: Array.isArray(job.tags) ? job.tags : [],
        privacyStatus: job.privacyStatus || 'private',
      });

      await prisma.uploadJob.update({
        where: { id: job.id },
        data: {
          status: 'COMPLETED',
          youtubeVideoId: uploaded.id,
        },
      });
      completed++;
      logger.info(`UploadJob ${job.id} completed -> YouTube video ${uploaded.id}`);
    } catch (err) {
      await prisma.uploadJob.update({
        where: { id: job.id },
        data: {
          status: 'FAILED',
          errorLog: err.message || 'Unknown upload error',
        },
      });
      failed++;
      logger.error(`UploadJob ${job.id} failed: ${err.message}`);
    }
  }

  return { totalDue: dueJobs.length, completed, failed };
}
