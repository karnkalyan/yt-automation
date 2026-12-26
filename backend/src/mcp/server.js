import { fileURLToPath } from 'url';
import path from 'path';
import { z } from 'zod';
import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import { StreamableHTTPServerTransport } from '@modelcontextprotocol/sdk/server/streamableHttp.js';
import { prisma, serializeBigInt } from '../config/db.js';
import { env } from '../config/env.js';
import { syncYouTubeAccount } from '../services/syncService.js';
import {
  generateVideoOptimization,
  applyOptimizationToYouTube,
  generateViralVideoScript,
} from '../services/aiOptimizerService.js';
import { replyToComment } from '../services/youtubeService.js';
import { syncSocialAccount, publishSocialPostLive } from '../services/socialService.js';
import { resolveDateRange } from '../services/snapshotService.js';
import {
  listAvailableVideoSkills,
  autoDetectEngineAndSkill,
} from '../services/externalSkillsService.js';
import { enqueueMotionRenderJob, listMotionJobsForUser } from '../services/motionQueueService.js';
import { runAutonomousAiVideoEdit } from '../services/aiVideoEditorSkill.js';
import {
  autoFillVideoMetadata,
  createScheduledUploads,
  executeScheduledUpload,
} from '../services/smartUploaderService.js';
import { logger } from '../utils/logger.js';

function textResult(data) {
  return {
    content: [
      {
        type: 'text',
        text: typeof data === 'string' ? data : JSON.stringify(serializeBigInt(data), null, 2),
      },
    ],
  };
}

export const MCP_TOOLS_CATALOG = [
  {
    name: 'get_channel_overview',
    category: 'Channels & Sync',
    description: 'List all connected YouTube channels & Social accounts (Facebook, Instagram, TikTok) with live KPIs, lastSyncedAt, and diagnostic breakdown.',
    params: [],
  },
  {
    name: 'get_channel_performance_report',
    category: 'Analytics & Reports',
    description: 'Get per-channel / multi-platform performance deltas (day-over-day & date-range: today, 24h, 3d, 7d, 30d, custom), top gainers, and underperforming content.',
    params: ['platforms?', 'accountIds?', 'range?', 'startDate?', 'endDate?'],
  },
  {
    name: 'sync_channel_data',
    category: 'Channels & Sync',
    description: 'Trigger a live YouTube sync with deleted-video reconciliation, fresh view counts, comment sync, diagnostic matrix, and MetricSnapshot.',
    params: ['accountId?', 'maxVideos?'],
  },
  {
    name: 'sync_social_account',
    category: 'Channels & Sync',
    description: 'Trigger live sync for a connected Facebook, Instagram, or TikTok account with deleted-post reconciliation and daily snapshot recording.',
    params: ['socialAccountId'],
  },
  {
    name: 'list_stuck_videos',
    category: 'Diagnostics & SEO',
    description: 'List active (non-deleted) YouTube videos diagnosed as stuck/underperforming or filtered by health status and channel.',
    params: ['status?', 'accountId?', 'limit?'],
  },
  {
    name: 'generate_ai_video_optimization',
    category: 'Diagnostics & SEO',
    description: 'Run Gemini SEO optimization to generate 3 high-CTR titles, SEO description, 15+ tags, and thumbnail concepts for a video.',
    params: ['videoId'],
  },
  {
    name: 'apply_video_metadata_update',
    category: 'Diagnostics & SEO',
    description: 'Apply updated title, description, and tags directly to YouTube and log the before/after change in VideoOptimizationLog.',
    params: ['videoId', 'title?', 'description?', 'tags?', 'logId?'],
  },
  {
    name: 'get_change_history',
    category: 'Analytics & Reports',
    description: 'Retrieve before-and-after metadata optimizations and upload history across YouTube and social channels.',
    params: ['platform?', 'limit?'],
  },
  {
    name: 'list_unanswered_comments',
    category: 'Engagement',
    description: 'List recent unanswered YouTube comments across active videos.',
    params: ['limit?'],
  },
  {
    name: 'reply_to_youtube_comment',
    category: 'Engagement',
    description: 'Post a live reply directly to a YouTube comment.',
    params: ['commentId', 'replyText'],
  },
  {
    name: 'list_saved_scripts',
    category: 'Script Lab',
    description: 'List saved scripts from Script Lab with optional status, channel, or keyword search filters.',
    params: ['status?', 'search?', 'limit?'],
  },
  {
    name: 'generate_viral_script',
    category: 'Script Lab',
    description: 'Generate high-retention hooks, full spoken script, scene breakdown, and Flow prompt for a channel, optionally saving it to Script Lab.',
    params: ['accountId', 'topic', 'format?', 'duration?', 'saveToLibrary?'],
  },
  {
    name: 'manage_saved_script',
    category: 'Script Lab',
    description: 'Update status/title/scriptText, duplicate, or delete a saved Script Lab entry.',
    params: ['scriptId', 'action', 'title?', 'status?', 'scriptText?'],
  },
  {
    name: 'list_automation_rules',
    category: 'Upload & Automation',
    description: 'List automation rules and scheduled upload jobs across channels.',
    params: [],
  },
  {
    name: 'cross_post_content',
    category: 'Upload & Automation',
    description: 'Create or publish a multi-platform post across one or multiple connected social accounts (Facebook, Instagram, TikTok).',
    params: ['socialAccountIds', 'caption', 'mediaType?', 'mediaUrl?', 'hashtags?', 'publishNow?'],
  },
  {
    name: 'list_video_skills_and_detect',
    category: 'Video Studio & Skills',
    description: 'List all installed Kashtrix & external animation skills and optionally auto-detect the best matching skill for a video prompt.',
    params: ['prompt?', 'aspectRatio?', 'durationSec?'],
  },
  {
    name: 'queue_dynamic_video_render',
    category: 'Video Studio & Skills',
    description: 'Enqueue a prompt-driven dynamic video render job using free local neural TTS (zero paid voice APIs) and auto-detected or chosen animation skill.',
    params: ['prompt', 'theme?', 'aspectRatio?', 'durationSec?', 'voice?'],
  },
  {
    name: 'list_video_render_jobs',
    category: 'Video Studio & Skills',
    description: 'Inspect live progress, status, and output video URLs for queued/completed Video Studio render jobs.',
    params: ['limit?'],
  },
  {
    name: 'list_or_create_editor_project',
    category: 'Video Editor Studio',
    description: 'List existing non-linear Video Editor projects or create a new multi-track project with custom aspect ratio & FPS.',
    params: ['action', 'title?', 'aspectRatio?', 'fps?'],
  },
  {
    name: 'trigger_ai_auto_edit',
    category: 'Video Editor Studio',
    description: 'Run the autonomous footage & audio-aware AI Video Editor Skill on a project to trim silences, arrange cuts, add transitions, SFX, audio ducking, and word captions.',
    params: ['projectId', 'prompt?'],
  },
  {
    name: 'check_editor_render_status',
    category: 'Video Editor Studio',
    description: 'Check FFmpeg export render job progress, resolution, and output MP4 URL for a Video Editor project.',
    params: ['projectId?', 'renderJobId?'],
  },
  {
    name: 'auto_fill_video_metadata',
    category: 'Smart Uploader & Scheduler',
    description: 'Analyze an uploaded or exported video to AI auto-fill SEO Title, Description, Tags, Hashtags, and platform-specific YouTube/Facebook/Instagram/TikTok fields.',
    params: ['projectId?', 'renderJobId?', 'mediaUrl?', 'userTitle?'],
  },
  {
    name: 'schedule_multi_platform_upload',
    category: 'Smart Uploader & Scheduler',
    description: 'Create scheduled multi-platform uploads (unified or staggered per-platform times & timezones) or publish immediately.',
    params: ['targets', 'mediaUrl', 'publishNow?', 'timezone?'],
  },
  {
    name: 'manage_scheduled_uploads',
    category: 'Smart Uploader & Scheduler',
    description: 'List, reschedule, publish now, or cancel scheduled multi-platform upload jobs.',
    params: ['action', 'uploadId?', 'scheduledAt?', 'status?'],
  },
];

export function createUserMcpServer(user) {
  const server = new McpServer({
    name: 'kashtrix-growth-studio-mcp',
    version: '2.8.0',
  });

  server.tool(
    'get_channel_overview',
    'Get all connected YouTube channels & Social accounts (Facebook, Instagram, TikTok) with live KPIs, lastSyncedAt, and diagnostic health summary.',
    {},
    async () => {
      const [accounts, socialAccounts] = await Promise.all([
        prisma.youTubeAccount.findMany({
          where: { userId: user.id },
          include: {
            videos: {
              where: { isDeleted: false },
              select: { diagnosisStatus: true, viewCount: true, averageViewPercentage: true, ctr: true },
            },
          },
        }),
        prisma.socialAccount.findMany({
          where: { userId: user.id },
          select: {
            id: true,
            platform: true,
            accountName: true,
            handle: true,
            followerCount: true,
            totalViews: true,
            postCount: true,
            lastSyncedAt: true,
          },
        }),
      ]);

      const channels = accounts.map((acc) => {
        const breakdown = {
          HEALTHY: 0,
          PACKAGING_ISSUE: 0,
          HOOK_ISSUE: 0,
          BOTH_OFF: 0,
          STUCK_LOW_IMPRESSIONS: 0,
        };
        let activeViewsSum = 0;
        for (const v of acc.videos) {
          activeViewsSum += Number(v.viewCount || 0);
          if (v.diagnosisStatus && breakdown[v.diagnosisStatus] !== undefined) {
            breakdown[v.diagnosisStatus]++;
          }
        }
        return {
          accountId: acc.id,
          channelId: acc.channelId,
          channelTitle: acc.channelTitle,
          subscriberCount: acc.subscriberCount,
          totalViews: Math.max(Number(acc.totalViews || 0), activeViewsSum),
          activeVideosCount: acc.videos.length,
          lastSyncedAt: acc.lastSyncedAt,
          diagnosisBreakdown: breakdown,
        };
      });

      return textResult({
        user: { email: user.email, name: user.name },
        youtubeChannels: channels,
        socialAccounts,
      });
    }
  );

  server.tool(
    'get_channel_performance_report',
    'Get date-range & day-over-day performance deltas, top gainers, and underperforming content for specific platforms or channels.',
    {
      platforms: z.array(z.enum(['YOUTUBE', 'FACEBOOK', 'INSTAGRAM', 'TIKTOK'])).optional(),
      accountIds: z.array(z.string()).optional(),
      range: z.enum(['today', '24h', '3d', '7d', '30d', 'custom']).optional().default('7d'),
      startDate: z.string().optional(),
      endDate: z.string().optional(),
    },
    async ({ platforms, accountIds, range, startDate, endDate }) => {
      const dr = resolveDateRange({ range, startDate, endDate });
      const platList = platforms?.length ? platforms : ['YOUTUBE', 'FACEBOOK', 'INSTAGRAM', 'TIKTOK'];
      const snaps = await prisma.metricSnapshot.findMany({
        where: {
          userId: user.id,
          platform: { in: platList },
          ...(accountIds?.length ? { accountId: { in: accountIds } } : {}),
          snapshotDate: { gte: new Date(dr.startDate.getTime() - 2 * 86400_000), lte: dr.endDate },
        },
        orderBy: { snapshotDate: 'asc' },
      });

      const byAccount = new Map();
      for (const s of snaps) {
        const key = `${s.platform}:${s.accountId}`;
        if (!byAccount.has(key)) byAccount.set(key, []);
        byAccount.get(key).push(s);
      }

      const accountDeltas = [...byAccount.values()].map((list) => {
        const first = list[0];
        const last = list[list.length - 1];
        return {
          platform: last.platform,
          accountId: last.accountId,
          accountName: last.accountName,
          fromDate: first.snapshotDate.toISOString().slice(0, 10),
          toDate: last.snapshotDate.toISOString().slice(0, 10),
          viewsCurrent: Number(last.totalViews),
          viewsDelta: Number(last.totalViews) - Number(first.totalViews),
          followersCurrent: Number(last.followers),
          followersDelta: Number(last.followers) - Number(first.followers),
          avgSeoScore: last.avgSeoScore,
          avgEngagement: last.avgEngagement,
          contentCount: last.contentCount,
        };
      });

      return textResult({
        range: dr.range,
        startDate: dr.startDate.toISOString(),
        endDate: dr.endDate.toISOString(),
        accountDeltas,
      });
    }
  );

  server.tool(
    'sync_channel_data',
    'Trigger a live YouTube sync with deleted-video reconciliation, fresh view counts, comments, diagnostics, and MetricSnapshot.',
    {
      accountId: z.string().optional().describe('Optional YouTubeAccount DB ID; defaults to first connected channel.'),
      maxVideos: z.number().int().min(10).max(250).optional().default(150),
    },
    async ({ accountId, maxVideos }) => {
      const account = await prisma.youTubeAccount.findFirst({
        where: { userId: user.id, ...(accountId ? { id: accountId } : {}) },
      });
      if (!account) {
        return textResult({ error: 'No connected YouTube account found for this user.' });
      }

      const result = await syncYouTubeAccount(account.id, { maxVideos });
      return textResult({
        message: `Synced ${account.channelTitle}`,
        videosSynced: result.videosSynced,
        deletedVideosRemoved: result.deletedVideosRemoved,
        commentsSynced: result.commentsSynced,
        lastSyncedAt: result.lastSyncedAt,
        diagnosisReport: result.diagnosisReport,
      });
    }
  );

  server.tool(
    'sync_social_account',
    'Trigger a live sync for a connected Facebook, Instagram, or TikTok account.',
    {
      socialAccountId: z.string().describe('SocialAccount DB ID to sync.'),
    },
    async ({ socialAccountId }) => {
      const acc = await prisma.socialAccount.findFirst({
        where: { id: socialAccountId, userId: user.id },
      });
      if (!acc) return textResult({ error: 'Social account not found.' });
      const res = await syncSocialAccount(acc.id);
      return textResult({
        message: `Synced ${acc.platform} account ${acc.accountName}`,
        postsSynced: res.syncedPosts.length,
        deletedPostsRemoved: res.deletedPostsRemoved || 0,
        lastSyncedAt: res.lastSyncedAt,
      });
    }
  );

  server.tool(
    'list_stuck_videos',
    'List active (non-deleted) YouTube videos diagnosed as stuck or underperforming.',
    {
      status: z
        .enum(['ALL_STUCK', 'PACKAGING_ISSUE', 'HOOK_ISSUE', 'BOTH_OFF', 'STUCK_LOW_IMPRESSIONS', 'HEALTHY'])
        .optional()
        .default('ALL_STUCK'),
      accountId: z.string().optional(),
      limit: z.number().int().min(1).max(50).optional().default(15),
    },
    async ({ status, accountId, limit }) => {
      const statusFilter =
        status === 'ALL_STUCK'
          ? { in: ['PACKAGING_ISSUE', 'HOOK_ISSUE', 'BOTH_OFF', 'STUCK_LOW_IMPRESSIONS'] }
          : status;

      const videos = await prisma.video.findMany({
        where: {
          isDeleted: false,
          youtubeAccount: { userId: user.id },
          ...(accountId ? { youtubeAccountId: accountId } : {}),
          diagnosisStatus: statusFilter,
        },
        orderBy: { publishedAt: 'desc' },
        take: limit,
        select: {
          id: true,
          videoId: true,
          title: true,
          viewCount: true,
          impressions: true,
          ctr: true,
          averageViewPercentage: true,
          averageViewDuration: true,
          subscribersGained: true,
          diagnosisStatus: true,
          diagnosisSummary: true,
          publishedAt: true,
        },
      });

      return textResult({ count: videos.length, videos });
    }
  );

  server.tool(
    'generate_ai_video_optimization',
    'Use Gemini AI to generate 3 high-CTR titles, SEO description, 15 tags, and 2 thumbnail concepts for a video.',
    {
      videoId: z.string().describe('Either the internal DB video ID or the YouTube 11-char videoId.'),
    },
    async ({ videoId }) => {
      const video = await prisma.video.findFirst({
        where: {
          isDeleted: false,
          youtubeAccount: { userId: user.id },
          OR: [{ id: videoId }, { videoId }],
        },
      });
      if (!video) {
        return textResult({ error: `Video ${videoId} not found.` });
      }
      const result = await generateVideoOptimization(video.id);
      return textResult(result);
    }
  );

  server.tool(
    'apply_video_metadata_update',
    'Apply updated title, description, and/or tags directly to YouTube and record in VideoOptimizationLog.',
    {
      videoId: z.string().describe('Internal DB video ID or YouTube videoId.'),
      title: z.string().optional(),
      description: z.string().optional(),
      tags: z.array(z.string()).optional(),
      logId: z.string().optional(),
    },
    async ({ videoId, title, description, tags, logId }) => {
      const video = await prisma.video.findFirst({
        where: {
          isDeleted: false,
          youtubeAccount: { userId: user.id },
          OR: [{ id: videoId }, { videoId }],
        },
      });
      if (!video) return textResult({ error: `Video ${videoId} not found.` });

      const result = await applyOptimizationToYouTube(video.id, { title, description, tags, logId });
      return textResult({
        message: 'Metadata updated live on YouTube.',
        youtubeVideoId: video.videoId,
        newTitle: result.video.title,
        optimizationLogId: result.optimizationLog.id,
      });
    }
  );

  server.tool(
    'get_change_history',
    'Get recent before/after metadata change history across YouTube videos.',
    {
      limit: z.number().int().min(1).max(100).optional().default(25),
    },
    async ({ limit }) => {
      const logs = await prisma.videoOptimizationLog.findMany({
        where: { video: { youtubeAccount: { userId: user.id }, isDeleted: false } },
        include: { video: { select: { title: true, videoId: true, viewCount: true } } },
        orderBy: { createdAt: 'desc' },
        take: limit,
      });
      return textResult({ count: logs.length, logs });
    }
  );

  server.tool(
    'list_unanswered_comments',
    'List recent unanswered YouTube comments across the user channels.',
    {
      limit: z.number().int().min(1).max(50).optional().default(20),
    },
    async ({ limit }) => {
      const comments = await prisma.comment.findMany({
        where: {
          isReplied: false,
          video: { youtubeAccount: { userId: user.id }, isDeleted: false },
        },
        include: { video: { select: { id: true, videoId: true, title: true } } },
        orderBy: { publishedAt: 'desc' },
        take: limit,
      });
      return textResult({ count: comments.length, comments });
    }
  );

  server.tool(
    'reply_to_youtube_comment',
    'Post a reply directly to a YouTube comment.',
    {
      commentId: z.string().describe('Internal Comment DB ID or YouTube commentId.'),
      replyText: z.string().min(1),
    },
    async ({ commentId, replyText }) => {
      const comment = await prisma.comment.findFirst({
        where: {
          video: { youtubeAccount: { userId: user.id } },
          OR: [{ id: commentId }, { commentId }],
        },
        include: { video: true },
      });
      if (!comment) return textResult({ error: `Comment ${commentId} not found.` });

      const ytReply = await replyToComment(comment.video.youtubeAccountId, comment.commentId, replyText);
      await prisma.comment.update({
        where: { id: comment.id },
        data: { isReplied: true, replyCount: { increment: 1 } },
      });
      return textResult({ message: 'Reply posted to YouTube.', youtubeReplyId: ytReply.id });
    }
  );

  server.tool(
    'list_saved_scripts',
    'List saved scripts in Script Lab with optional status or search query.',
    {
      status: z.enum(['ALL', 'DRAFT', 'READY', 'IN_PRODUCTION', 'PUBLISHED']).optional().default('ALL'),
      search: z.string().optional(),
      limit: z.number().int().min(1).max(50).optional().default(20),
    },
    async ({ status, search, limit }) => {
      const scripts = await prisma.savedScript.findMany({
        where: {
          userId: user.id,
          ...(status !== 'ALL' ? { status } : {}),
          ...(search ? { OR: [{ title: { contains: search } }, { topic: { contains: search } }] } : {}),
        },
        orderBy: { updatedAt: 'desc' },
        take: limit,
      });
      return textResult({ count: scripts.length, scripts });
    }
  );

  server.tool(
    'generate_viral_script',
    'Generate hooks, spoken script, scenes, and Flow prompt for a channel and optionally save it to Script Lab.',
    {
      accountId: z.string().optional(),
      topic: z.string().min(3),
      format: z.enum(['16:9', '9:16']).optional().default('16:9'),
      duration: z.string().optional().default('2m 30s'),
      saveToLibrary: z.boolean().optional().default(true),
    },
    async ({ accountId, topic, format, duration, saveToLibrary }) => {
      const account = await prisma.youTubeAccount.findFirst({
        where: { userId: user.id, ...(accountId ? { id: accountId } : {}) },
      });
      if (!account) return textResult({ error: 'No connected YouTube channel found.' });

      const generated = await generateViralVideoScript(account.id, {
        topic,
        targetDuration: duration,
        aspectRatio: format,
      });

      let saved = null;
      if (saveToLibrary) {
        saved = await prisma.savedScript.create({
          data: {
            userId: user.id,
            youtubeAccountId: account.id,
            channelTitle: account.channelTitle,
            title: generated.title || topic,
            topic,
            format,
            duration,
            hookScore: Number(generated.hookScore || 88),
            status: 'READY',
            hooks: generated.hooks || generated.hookOptions || [],
            scriptText: generated.fullSpokenScript || generated.script || JSON.stringify(generated.scenes || []),
            scenes: generated.scenes || [],
            flowPrompt: generated.masterFlowPrompt || generated.googleFlowPrompt || null,
            tags: generated.tags || [],
            description: generated.description || null,
          },
        });
      }
      return textResult({ generated, savedScriptId: saved?.id || null });
    }
  );

  server.tool(
    'manage_saved_script',
    'Update, duplicate, or delete a saved Script Lab entry.',
    {
      scriptId: z.string(),
      action: z.enum(['update', 'duplicate', 'delete']),
      title: z.string().optional(),
      status: z.enum(['DRAFT', 'READY', 'IN_PRODUCTION', 'PUBLISHED']).optional(),
      scriptText: z.string().optional(),
    },
    async ({ scriptId, action, title, status, scriptText }) => {
      const existing = await prisma.savedScript.findFirst({
        where: { id: scriptId, userId: user.id },
      });
      if (!existing) return textResult({ error: 'Saved script not found.' });

      if (action === 'delete') {
        await prisma.savedScript.delete({ where: { id: existing.id } });
        return textResult({ deleted: true, scriptId: existing.id });
      }
      if (action === 'duplicate') {
        const copy = await prisma.savedScript.create({
          data: {
            userId: user.id,
            youtubeAccountId: existing.youtubeAccountId,
            channelTitle: existing.channelTitle,
            platform: existing.platform,
            title: `${existing.title} (Copy)`,
            topic: existing.topic,
            format: existing.format,
            duration: existing.duration,
            hookScore: existing.hookScore,
            status: 'DRAFT',
            hooks: existing.hooks || [],
            scriptText: existing.scriptText,
            scenes: existing.scenes || [],
            flowPrompt: existing.flowPrompt,
            tags: existing.tags || [],
            description: existing.description,
          },
        });
        return textResult({ duplicated: true, script: copy });
      }
      const updated = await prisma.savedScript.update({
        where: { id: existing.id },
        data: {
          ...(title ? { title } : {}),
          ...(status ? { status } : {}),
          ...(scriptText ? { scriptText } : {}),
        },
      });
      return textResult({ updated: true, script: updated });
    }
  );

  server.tool(
    'list_automation_rules',
    'List active and inactive automation rules and scheduled upload jobs.',
    {},
    async () => {
      const [rules, uploadJobs] = await Promise.all([
        prisma.automationRule.findMany({
          where: { youtubeAccount: { userId: user.id } },
          orderBy: { createdAt: 'desc' },
        }),
        prisma.uploadJob.findMany({
          where: { youtubeAccount: { userId: user.id } },
          orderBy: { scheduledAt: 'desc' },
          take: 25,
        }),
      ]);
      return textResult({ rules, uploadJobs });
    }
  );

  server.tool(
    'cross_post_content',
    'Create or publish a cross-platform social post across one or multiple connected social accounts.',
    {
      socialAccountIds: z.array(z.string()).min(1),
      caption: z.string().min(1),
      mediaType: z.enum(['VIDEO', 'REEL', 'IMAGE', 'TEXT']).optional().default('VIDEO'),
      mediaUrl: z.string().optional(),
      hashtags: z.array(z.string()).optional(),
      publishNow: z.boolean().optional().default(false),
    },
    async ({ socialAccountIds, caption, mediaType, mediaUrl, hashtags, publishNow }) => {
      const owned = await prisma.socialAccount.findMany({
        where: { userId: user.id, id: { in: socialAccountIds } },
      });
      const results = [];
      for (const acc of owned) {
        try {
          const post = await prisma.socialPost.create({
            data: {
              socialAccountId: acc.id,
              platform: acc.platform,
              mediaType,
              mediaUrl: mediaUrl || null,
              caption,
              hashtags: hashtags || [],
              status: publishNow ? 'SCHEDULED' : 'DRAFT',
            },
          });
          if (publishNow) {
            await publishSocialPostLive(post.id);
          }
          results.push({ accountId: acc.id, platform: acc.platform, ok: true, postId: post.id });
        } catch (err) {
          results.push({ accountId: acc.id, platform: acc.platform, ok: false, error: err.message });
        }
      }
      return textResult({ count: results.length, results });
    }
  );

  server.tool(
    'list_video_skills_and_detect',
    'List all installed animation skills and optionally auto-detect the best matching skill for a prompt.',
    {
      prompt: z.string().optional(),
      aspectRatio: z.enum(['16:9', '9:16']).optional().default('16:9'),
      durationSec: z.number().int().min(6).max(180).optional().default(45),
    },
    async ({ prompt, aspectRatio, durationSec }) => {
      const catalog = listAvailableVideoSkills();
      const detection = prompt
        ? autoDetectEngineAndSkill({ prompt, aspectRatio, durationSec })
        : null;
      return textResult({
        totalSkills: catalog.totalSkills,
        externalSkills: catalog.externalSkills,
        builtInSkills: catalog.builtInSkills,
        autoDetected: detection,
      });
    }
  );

  server.tool(
    'queue_dynamic_video_render',
    'Queue a prompt-driven dynamic video render job using free local neural TTS and auto-detected or selected animation skill.',
    {
      prompt: z.string().min(5),
      theme: z.string().optional().default('auto'),
      aspectRatio: z.enum(['16:9', '9:16']).optional().default('9:16'),
      durationSec: z.number().int().min(10).max(150).optional().default(30),
      voice: z.string().optional().default('auto'),
    },
    async ({ prompt, theme, aspectRatio, durationSec, voice }) => {
      const job = enqueueMotionRenderJob({
        prompt,
        mode: 'auto',
        theme,
        aspectRatio,
        durationSec,
        voice,
        includeBgMusic: true,
        userId: user.id,
      });
      return textResult({ queued: true, job });
    }
  );

  server.tool(
    'list_video_render_jobs',
    'List recent Video Studio render jobs with live progress and output URLs.',
    {
      limit: z.number().int().min(1).max(30).optional().default(12),
    },
    async ({ limit }) => {
      const jobs = listMotionJobsForUser(user.id).slice(0, limit);
      return textResult({ count: jobs.length, jobs });
    }
  );

  server.tool(
    'list_or_create_editor_project',
    'List user Video Editor projects or create a new NLE project.',
    {
      action: z.enum(['list', 'create']).default('list'),
      title: z.string().optional(),
      aspectRatio: z.enum(['16:9', '9:16', '1:1', '4:5']).optional().default('16:9'),
      fps: z.number().int().optional().default(30),
    },
    async ({ action, title, aspectRatio, fps }) => {
      if (action === 'create') {
        const dims = { '16:9': [1920, 1080], '9:16': [1080, 1920], '1:1': [1080, 1080], '4:5': [1080, 1350] }[aspectRatio] || [1920, 1080];
        const created = await prisma.videoProject.create({
          data: {
            userId: user.id,
            title: title || 'Untitled AI Edit Project',
            aspectRatio,
            width: dims[0],
            height: dims[1],
            fps: [24, 30, 60].includes(fps) ? fps : 30,
            timelineJson: {
              tracks: [
                { id: 'track_v1', name: 'Main Video', type: 'video', order: 0 },
                { id: 'track_t1', name: 'Titles & Captions', type: 'text', order: 1 },
                { id: 'track_a1', name: 'Dialogue / SFX', type: 'audio', order: 2 },
                { id: 'track_a2', name: 'Background Music', type: 'audio', order: 3, duckUnderSpeech: true },
              ],
              clips: [],
            },
          },
        });
        return textResult({ created: true, project: created });
      }
      const projects = await prisma.videoProject.findMany({
        where: { userId: user.id },
        include: { _count: { select: { mediaAssets: true, renderJobs: true } } },
        orderBy: { updatedAt: 'desc' },
        take: 25,
      });
      return textResult({ count: projects.length, projects });
    }
  );

  server.tool(
    'trigger_ai_auto_edit',
    'Run the Autonomous AI Video Editing Skill on a project to analyze footage/audio and assemble a non-destructive timeline edit.',
    {
      projectId: z.string(),
      prompt: z.string().optional().default('Create a tight, engaging edit removing silences with dynamic transitions, subtle SFX, audio ducking, and word-level captions.'),
    },
    async ({ projectId, prompt }) => {
      const result = await runAutonomousAiVideoEdit({ projectId, userId: user.id, prompt });
      return textResult({
        projectId: result.project.id,
        durationSec: result.project.durationSec,
        analysisSummary: result.analysisSummary,
        changesSummary: result.changesSummary,
      });
    }
  );

  server.tool(
    'check_editor_render_status',
    'Check live FFmpeg render job status and output MP4 URL.',
    {
      projectId: z.string().optional(),
      renderJobId: z.string().optional(),
    },
    async ({ projectId, renderJobId }) => {
      const jobs = await prisma.renderJob.findMany({
        where: {
          userId: user.id,
          ...(renderJobId ? { id: renderJobId } : {}),
          ...(projectId ? { projectId } : {}),
        },
        orderBy: { createdAt: 'desc' },
        take: 10,
      });
      return textResult({ count: jobs.length, jobs });
    }
  );

  server.tool(
    'auto_fill_video_metadata',
    'Analyze a video file or Editor project to auto-fill SEO Title, Description, Tags, Hashtags & platform-specific fields.',
    {
      projectId: z.string().optional(),
      renderJobId: z.string().optional(),
      mediaUrl: z.string().optional(),
      userTitle: z.string().optional(),
    },
    async ({ projectId, renderJobId, mediaUrl, userTitle }) => {
      const result = await autoFillVideoMetadata({
        userId: user.id,
        projectId,
        renderJobId,
        mediaUrl,
        userTitle,
      });
      return textResult(result);
    }
  );

  server.tool(
    'schedule_multi_platform_upload',
    'Schedule a video upload across multiple platforms/accounts with optional staggered times and timezone.',
    {
      targets: z.array(
        z.object({
          platform: z.enum(['YOUTUBE', 'FACEBOOK', 'INSTAGRAM', 'TIKTOK']),
          accountId: z.string(),
          accountName: z.string().optional(),
          title: z.string(),
          description: z.string().optional(),
          tags: z.array(z.string()).optional(),
          hashtags: z.array(z.string()).optional(),
          visibility: z.string().optional(),
          scheduledAt: z.string().optional(),
          timezone: z.string().optional(),
        })
      ).min(1),
      mediaUrl: z.string().optional(),
      publishNow: z.boolean().optional().default(false),
      timezone: z.string().optional().default('UTC'),
    },
    async ({ targets, mediaUrl, publishNow, timezone }) => {
      const res = await createScheduledUploads({
        userId: user.id,
        targets,
        mediaUrl,
        publishNow,
        defaultTimezone: timezone,
      });
      return textResult(res);
    }
  );

  server.tool(
    'manage_scheduled_uploads',
    'List, reschedule, publish now, or cancel scheduled multi-platform upload jobs.',
    {
      action: z.enum(['list', 'reschedule', 'publish_now', 'cancel']).default('list'),
      uploadId: z.string().optional(),
      scheduledAt: z.string().optional(),
      status: z.string().optional(),
    },
    async ({ action, uploadId, scheduledAt, status }) => {
      if (action === 'list') {
        const uploads = await prisma.scheduledUpload.findMany({
          where: {
            userId: user.id,
            ...(status && status !== 'ALL' ? { status: status.toLowerCase() } : {}),
          },
          orderBy: { scheduledAt: 'asc' },
          take: 50,
        });
        return textResult({ count: uploads.length, uploads });
      }
      if (!uploadId) return textResult({ error: 'uploadId is required for this action.' });
      const existing = await prisma.scheduledUpload.findFirst({ where: { id: uploadId, userId: user.id } });
      if (!existing) return textResult({ error: 'Scheduled upload not found.' });

      if (action === 'cancel') {
        const updated = await prisma.scheduledUpload.update({
          where: { id: existing.id },
          data: { status: 'cancelled' },
        });
        return textResult({ cancelled: true, upload: updated });
      }
      if (action === 'reschedule' && scheduledAt) {
        const updated = await prisma.scheduledUpload.update({
          where: { id: existing.id },
          data: { scheduledAt: new Date(scheduledAt), status: 'scheduled' },
        });
        return textResult({ rescheduled: true, upload: updated });
      }
      if (action === 'publish_now') {
        const published = await executeScheduledUpload(existing.id);
        return textResult({ executed: true, upload: published });
      }
      return textResult({ error: 'Invalid parameters.' });
    }
  );

  return server;
}

/**
 * Express route handler for Streamable HTTP MCP transport authenticated via `X-MCP-API-Key`.
 */
export async function handleMcpHttpRequest(req, res) {
  try {
    const server = createUserMcpServer(req.user);
    const transport = new StreamableHTTPServerTransport({
      sessionIdGenerator: undefined,
    });

    res.on('close', () => {
      transport.close().catch(() => {});
      server.close().catch(() => {});
    });

    await server.connect(transport);
    await transport.handleRequest(req, res, req.body);
  } catch (err) {
    logger.error('MCP HTTP request error', err.message);
    if (!res.headersSent) {
      res.status(500).json({ error: 'MCP server error', details: err.message });
    }
  }
}

async function startStdioMcpServer() {
  const apiKey = env.mcpApiKey;
  if (!apiKey) {
    logger.error('MCP_API_KEY environment variable is required to run MCP server over stdio.');
    process.exit(1);
  }

  const user = await prisma.user.findUnique({
    where: { mcpApiKey: apiKey },
  });
  if (!user) {
    logger.error('Invalid MCP_API_KEY.');
    process.exit(1);
  }

  const server = createUserMcpServer(user);
  const transport = new StdioServerTransport();
  await server.connect(transport);
}

const isDirectRun =
  process.argv[1] && path.resolve(process.argv[1]) === path.resolve(fileURLToPath(import.meta.url));

if (isDirectRun) {
  startStdioMcpServer().catch((err) => {
    logger.error('Failed to start stdio MCP server', err.message);
    process.exit(1);
  });
}
