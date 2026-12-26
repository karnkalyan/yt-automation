import { prisma, serializeBigInt } from '../config/db.js';
import { env } from '../config/env.js';
import { encryptToken } from '../utils/crypto.js';
import {
  buildMetaOAuthUrl,
  handleMetaOAuthCallback,
  buildTikTokOAuthUrl,
  handleTikTokOAuthCallback,
  syncSocialAccount,
  publishSocialPostLive,
  updateLiveSocialPostCaption,
  generateCrossPlatformAdaptations,
  diagnoseSocialPostMetrics,
  computeSocialPostScorecard,
  syncCommentsForSocialAccount,
  replyToSocialCommentLive,
  optimizeSocialPostWithAi,
  syncConversationsForSocialAccount,
  sendSocialMessageLive,
  draftSocialMessageAiReply,
  generateSocialAccountAudit,
  bulkOptimizeSocialAccountPosts,
  generateSocialNextTopicIdeas,
  generateSocialScriptPackage,
} from '../services/socialService.js';
import { generateAiCommentReply } from '../services/aiOptimizerService.js';
import { AppError } from '../middlewares/errorHandler.js';

export async function getUnifiedOverview(req, res) {
  const [ytAccounts, socialAccounts, socialPosts] = await Promise.all([
    prisma.youTubeAccount.findMany({
      where: { userId: req.user.id },
      include: { _count: { select: { videos: true } } },
    }),
    prisma.socialAccount.findMany({
      where: { userId: req.user.id },
      include: { _count: { select: { posts: true } } },
      orderBy: { createdAt: 'desc' },
    }),
    prisma.socialPost.findMany({
      where: { socialAccount: { userId: req.user.id } },
      include: {
        socialAccount: { select: { id: true, platform: true, accountName: true, handle: true } },
      },
      orderBy: { createdAt: 'desc' },
      take: 30,
    }),
  ]);

  const ytFollowers = ytAccounts.reduce((s, a) => s + Number(a.subscriberCount || 0), 0);
  const ytViews = ytAccounts.reduce((s, a) => s + Number(a.totalViews || 0), 0);
  const ytPosts = ytAccounts.reduce((s, a) => s + Number(a._count?.videos || a.videoCount || 0), 0);

  const byPlatform = {
    YOUTUBE: { connected: ytAccounts.length, followers: ytFollowers, views: ytViews, posts: ytPosts },
    INSTAGRAM: { connected: 0, followers: 0, views: 0, posts: 0 },
    FACEBOOK: { connected: 0, followers: 0, views: 0, posts: 0 },
    TIKTOK: { connected: 0, followers: 0, views: 0, posts: 0 },
  };

  for (const acc of socialAccounts) {
    const bucket = byPlatform[acc.platform];
    if (bucket) {
      bucket.connected += 1;
      bucket.followers += Number(acc.followerCount || 0);
      bucket.views += Number(acc.totalViews || 0);
      bucket.posts += Number(acc._count?.posts || acc.postCount || 0);
    }
  }

  res.json(
    serializeBigInt({
      platforms: byPlatform,
      accounts: socialAccounts.map((a) => ({
        id: a.id,
        platform: a.platform,
        accountId: a.accountId,
        accountName: a.accountName,
        handle: a.handle,
        avatarUrl: a.avatarUrl,
        followerCount: a.followerCount,
        totalViews: a.totalViews,
        postCount: a.postCount,
        lastSyncedAt: a.lastSyncedAt,
      })),
      recentPosts: socialPosts,
      oauthConfig: {
        metaConfigured: Boolean(env.metaAppId && env.metaAppSecret),
        tiktokConfigured: Boolean(env.tiktokClientKey && env.tiktokClientSecret),
      },
    })
  );
}

export function initiateMetaOAuth(req, res) {
  const url = buildMetaOAuthUrl(req.user.id);
  res.json({ url });
}

export async function metaOAuthCallback(req, res) {
  const { code, state, error } = req.query;
  if (error) {
    return res.redirect(`${env.frontendUrl}/social-hub?error=${encodeURIComponent(String(error))}`);
  }
  await handleMetaOAuthCallback(String(code), String(state));
  res.redirect(`${env.frontendUrl}/social-hub?connected=meta`);
}

export function initiateTikTokOAuth(req, res) {
  const url = buildTikTokOAuthUrl(req.user.id);
  res.json({ url });
}

export async function tiktokOAuthCallback(req, res) {
  const { code, state, error } = req.query;
  if (error) {
    return res.redirect(`${env.frontendUrl}/social-hub?error=${encodeURIComponent(String(error))}`);
  }
  await handleTikTokOAuthCallback(String(code), String(state));
  res.redirect(`${env.frontendUrl}/social-hub?connected=tiktok`);
}

export async function connectManualSocialAccount(req, res) {
  const { platform, accountId, accountName, handle, accessToken } = req.body || {};
  if (!['FACEBOOK', 'INSTAGRAM', 'TIKTOK'].includes(platform)) {
    throw new AppError('platform must be FACEBOOK, INSTAGRAM, or TIKTOK.', 400);
  }
  if (!accountId || !accountName || !accessToken) {
    throw new AppError('accountId, accountName, and accessToken are required.', 400);
  }

  const acc = await prisma.socialAccount.upsert({
    where: { platform_accountId: { platform, accountId: String(accountId).trim() } },
    update: {
      userId: req.user.id,
      accountName: String(accountName).trim(),
      handle: handle ? String(handle).trim() : null,
      encryptedAccessToken: encryptToken(String(accessToken).trim()),
    },
    create: {
      userId: req.user.id,
      platform,
      accountId: String(accountId).trim(),
      accountName: String(accountName).trim(),
      handle: handle ? String(handle).trim() : null,
      encryptedAccessToken: encryptToken(String(accessToken).trim()),
    },
  });

  res.status(201).json(
    serializeBigInt({
      message: `${platform} account "${acc.accountName}" connected & token encrypted.`,
      account: {
        id: acc.id,
        platform: acc.platform,
        accountId: acc.accountId,
        accountName: acc.accountName,
        handle: acc.handle,
      },
    })
  );
}

export async function disconnectSocialAccount(req, res) {
  const existing = await prisma.socialAccount.findFirst({
    where: { id: req.params.id, userId: req.user.id },
  });
  if (!existing) throw new AppError('Social account not found.', 404);
  await prisma.socialAccount.delete({ where: { id: existing.id } });
  res.json({ message: 'Social account disconnected.' });
}

export async function syncSingleSocialAccount(req, res) {
  const existing = await prisma.socialAccount.findFirst({
    where: { id: req.params.id, userId: req.user.id },
  });
  if (!existing) throw new AppError('Social account not found.', 404);
  const result = await syncSocialAccount(existing.id);
  const commentsSynced = await syncCommentsForSocialAccount(existing.id);
  const chatRes = await syncConversationsForSocialAccount(existing.id).catch((e) => ({
    syncedConversations: 0,
    syncedMessages: 0,
    note: e.message,
  }));
  res.json({
    message: `Synced ${result.syncedPosts} posts, ${commentsSynced} comments & ${chatRes.syncedConversations || 0} chats from ${result.platform}.`,
    commentsSynced,
    chatsSynced: chatRes.syncedConversations || 0,
    messagesSynced: chatRes.syncedMessages || 0,
    chatNote: chatRes.note || null,
    ...result,
  });
}

export async function getPlatformWorkspaceOverview(req, res) {
  const platform = String(req.params.platform || '').toUpperCase();
  if (!['FACEBOOK', 'INSTAGRAM', 'TIKTOK'].includes(platform)) {
    throw new AppError('Invalid platform. Use facebook, instagram, or tiktok.', 400);
  }

  const accounts = await prisma.socialAccount.findMany({
    where: { userId: req.user.id, platform },
    orderBy: { createdAt: 'asc' },
  });

  const activeAccountId = req.query.accountId
    ? String(req.query.accountId)
    : accounts[0]?.id || null;

  const [posts, comments] = activeAccountId
    ? await Promise.all([
        prisma.socialPost.findMany({
          where: { socialAccountId: activeAccountId },
          orderBy: [{ createdAt: 'desc' }],
          include: { _count: { select: { socialComments: true } } },
        }),
        prisma.socialComment.findMany({
          where: { socialPost: { socialAccountId: activeAccountId } },
          include: { socialPost: { select: { id: true, caption: true, platform: true } } },
          orderBy: { publishedAt: 'desc' },
          take: 50,
        }),
      ])
    : [[], []];

  const activeAccount = accounts.find((a) => a.id === activeAccountId) || null;
  const totalViews = posts.reduce((s, p) => s + Number(p.views || p.reach || 0), 0);
  const totalLikes = posts.reduce((s, p) => s + Number(p.likes || 0), 0);
  const totalComments = posts.reduce((s, p) => s + Number(p.comments || 0), 0);
  const totalShares = posts.reduce((s, p) => s + Number(p.shares || 0), 0);
  const avgEng =
    posts.length > 0
      ? Number((posts.reduce((s, p) => s + Number(p.engagementRate || 0), 0) / posts.length).toFixed(2))
      : 0;

  const breakdown = {
    HEALTHY: 0,
    PACKAGING_ISSUE: 0,
    HOOK_ISSUE: 0,
    BOTH_OFF: 0,
    STUCK_LOW_IMPRESSIONS: 0,
  };
  const enrichedPosts = posts
    .map((p) => {
      if (p.diagnosisStatus && breakdown[p.diagnosisStatus] !== undefined) {
        breakdown[p.diagnosisStatus]++;
      }
      const sc = computeSocialPostScorecard(p);
      return {
        ...p,
        seoScore: sc.overallScore,
        seoGrade: sc.grade,
        hashtagCount: sc.hashtagSummary.total,
        rankingHashtagCount: sc.hashtagSummary.rankingCount,
        deadHashtagCount: sc.hashtagSummary.deadCount,
      };
    })
    .sort((a, b) => {
      // Keep DRAFT & SCHEDULED posts visible at the top, then sort published posts newest-first
      const aDraft = a.status === 'DRAFT' || a.status === 'SCHEDULED' ? 1 : 0;
      const bDraft = b.status === 'DRAFT' || b.status === 'SCHEDULED' ? 1 : 0;
      if (aDraft !== bDraft) return bDraft - aDraft;
      const aTime = new Date(a.publishedAt || a.createdAt).getTime();
      const bTime = new Date(b.publishedAt || b.createdAt).getTime();
      return bTime - aTime;
    });

  const avgSeoScore =
    enrichedPosts.length > 0
      ? Math.round(enrichedPosts.reduce((s, p) => s + p.seoScore, 0) / enrichedPosts.length)
      : 0;

  const stuckCount = posts.length - breakdown.HEALTHY;
  const unansweredComments = comments.filter((c) => !c.isReplied).length;

  res.json(
    serializeBigInt({
      platform,
      accounts: accounts.map((a) => ({
        id: a.id,
        platform: a.platform,
        accountId: a.accountId,
        accountName: a.accountName,
        handle: a.handle,
        avatarUrl: a.avatarUrl,
        followerCount: a.followerCount,
        totalViews: a.totalViews,
        postCount: a.postCount,
        lastSyncedAt: a.lastSyncedAt,
      })),
      activeAccount: activeAccount
        ? {
            id: activeAccount.id,
            platform: activeAccount.platform,
            accountId: activeAccount.accountId,
            accountName: activeAccount.accountName,
            handle: activeAccount.handle,
            avatarUrl: activeAccount.avatarUrl,
            followerCount: activeAccount.followerCount,
            lastSyncedAt: activeAccount.lastSyncedAt,
          }
        : null,
      kpis: {
        followers: Number(activeAccount?.followerCount || 0),
        totalViews,
        totalLikes,
        totalComments,
        totalShares,
        avgEngagementRate: avgEng,
        avgSeoScore,
        totalPosts: posts.length,
        stuckPostsCount: stuckCount,
        unansweredComments,
      },
      diagnosisBreakdown: breakdown,
      posts: enrichedPosts,
      comments,
    })
  );
}

export async function getSocialPostDetail(req, res) {
  const post = await prisma.socialPost.findFirst({
    where: { id: req.params.id, socialAccount: { userId: req.user.id } },
    include: {
      socialAccount: {
        select: { id: true, platform: true, accountName: true, handle: true, avatarUrl: true },
      },
      socialComments: { orderBy: { publishedAt: 'desc' }, take: 30 },
    },
  });
  if (!post) throw new AppError('Social post not found.', 404);

  const scorecard = computeSocialPostScorecard(post);
  res.json(serializeBigInt({ post, scorecard, comments: post.socialComments }));
}

export async function optimizeSocialPost(req, res) {
  const existing = await prisma.socialPost.findFirst({
    where: { id: req.params.id, socialAccount: { userId: req.user.id } },
  });
  if (!existing) throw new AppError('Social post not found.', 404);

  const result = await optimizeSocialPostWithAi(existing.id);
  res.json(serializeBigInt(result));
}

export async function replyToSocialComment(req, res) {
  const { text } = req.body || {};
  if (!text || !String(text).trim()) throw new AppError('Reply text is required.', 400);

  const existing = await prisma.socialComment.findFirst({
    where: { id: req.params.id, socialPost: { socialAccount: { userId: req.user.id } } },
  });
  if (!existing) throw new AppError('Comment not found.', 404);

  const updated = await replyToSocialCommentLive(existing.id, String(text).trim());
  res.json({ message: 'Reply posted live!', comment: updated });
}

export async function draftSocialCommentAiReply(req, res) {
  const comment = await prisma.socialComment.findFirst({
    where: { id: req.params.id, socialPost: { socialAccount: { userId: req.user.id } } },
    include: { socialPost: true },
  });
  if (!comment) throw new AppError('Comment not found.', 404);

  const draft = await generateAiCommentReply(
    comment.socialPost.caption.slice(0, 120),
    comment.text,
    'engaging, concise social media tone'
  );
  res.json({ draft });
}

export async function createOrCrossPost(req, res) {
  const { accountIds = [], caption, mediaUrl, mediaType = 'VIDEO', scheduledAt, publishNow = false } =
    req.body || {};

  if (!Array.isArray(accountIds) || accountIds.length === 0) {
    throw new AppError('Select at least one connected social account.', 400);
  }
  if (!caption || !String(caption).trim()) {
    throw new AppError('Caption / post text is required.', 400);
  }

  const accounts = await prisma.socialAccount.findMany({
    where: { id: { in: accountIds }, userId: req.user.id },
  });
  if (accounts.length === 0) throw new AppError('No valid connected social accounts found.', 404);

  const createdPosts = [];
  for (const acc of accounts) {
    const hashtags = String(caption).match(/#\w+/g) || [];
    const diag = diagnoseSocialPostMetrics({ views: 0, likes: 0, comments: 0, shares: 0, caption });

    const post = await prisma.socialPost.create({
      data: {
        socialAccountId: acc.id,
        platform: acc.platform,
        mediaType,
        mediaUrl: mediaUrl || null,
        caption: String(caption).trim(),
        hashtags,
        diagnosisStatus: diag.diagnosisStatus,
        diagnosisSummary: diag.diagnosisSummary,
        status: scheduledAt ? 'SCHEDULED' : 'DRAFT',
        scheduledAt: scheduledAt ? new Date(scheduledAt) : null,
      },
    });

    if (publishNow && !scheduledAt) {
      try {
        const published = await publishSocialPostLive(post.id);
        createdPosts.push(published);
      } catch (err) {
        createdPosts.push({ ...post, status: 'FAILED', errorLog: err.message });
      }
    } else {
      createdPosts.push(post);
    }
  }

  res.status(201).json(
    serializeBigInt({
      message: publishNow
        ? `Processed live publish for ${createdPosts.length} platform(s).`
        : scheduledAt
          ? `Scheduled post across ${createdPosts.length} platform(s).`
          : `Saved draft across ${createdPosts.length} platform(s).`,
      posts: createdPosts,
    })
  );
}

export async function updateSocialPost(req, res) {
  const existing = await prisma.socialPost.findFirst({
    where: { id: req.params.id, socialAccount: { userId: req.user.id } },
  });
  if (!existing) throw new AppError('Social post not found.', 404);

  const { caption, hashtags } = req.body || {};
  const result = await updateLiveSocialPostCaption(existing.id, caption ?? existing.caption, hashtags);
  res.json(
    serializeBigInt({
      message: result.liveUpdated
        ? `Updated caption LIVE on ${existing.platform} & synced database!`
        : `Saved in Kashtrix Studio (not updated live on ${existing.platform}: ${
            result.liveError || 'API edit unsupported'
          })`,
      ...result,
    })
  );
}

export async function aiAdaptCrossPlatform(req, res) {
  const { topic, sourceDescription, sourceUrl, youtubeVideoId } = req.body || {};

  let finalTopic = topic;
  let finalDesc = sourceDescription || '';
  let finalUrl = sourceUrl || '';

  if (youtubeVideoId) {
    const video = await prisma.video.findFirst({
      where: { id: youtubeVideoId, youtubeAccount: { userId: req.user.id } },
    });
    if (video) {
      finalTopic = finalTopic || video.title;
      finalDesc = finalDesc || video.description || '';
      finalUrl = finalUrl || `https://www.youtube.com/watch?v=${video.videoId}`;
    }
  }

  if (!finalTopic) throw new AppError('Provide a topic or select a YouTube video to adapt.', 400);

  const adaptations = await generateCrossPlatformAdaptations({
    topic: finalTopic,
    sourceDescription: finalDesc,
    sourceUrl: finalUrl,
  });

  res.json({ topic: finalTopic, sourceUrl: finalUrl, adaptations });
}

// ============================================================================
// DIRECT MESSAGES / CHATS INBOX CONTROLLERS
// ============================================================================

export async function listSocialConversations(req, res) {
  const platform = req.query.platform ? String(req.query.platform).toUpperCase() : null;
  const accountId = req.query.accountId ? String(req.query.accountId) : null;

  const whereAccount = { userId: req.user.id };
  if (platform && ['FACEBOOK', 'INSTAGRAM', 'TIKTOK'].includes(platform)) {
    whereAccount.platform = platform;
  }
  if (accountId) {
    whereAccount.id = accountId;
  }

  const accounts = await prisma.socialAccount.findMany({
    where: whereAccount,
    select: { id: true, platform: true, accountName: true, handle: true, avatarUrl: true },
  });
  const accIds = accounts.map((a) => a.id);

  const conversations = accIds.length
    ? await prisma.socialConversation.findMany({
        where: { socialAccountId: { in: accIds } },
        orderBy: { lastMessageAt: 'desc' },
        include: {
          socialAccount: { select: { id: true, platform: true, accountName: true, handle: true } },
          _count: { select: { messages: true } },
        },
        take: 100,
      })
    : [];

  res.json(
    serializeBigInt({
      conversations,
      totalUnread: conversations.reduce((s, c) => s + Number(c.unreadCount || 0), 0),
    })
  );
}

export async function getConversationMessages(req, res) {
  const conv = await prisma.socialConversation.findFirst({
    where: { id: req.params.id, socialAccount: { userId: req.user.id } },
    include: {
      socialAccount: { select: { id: true, platform: true, accountName: true, handle: true, avatarUrl: true } },
      messages: { orderBy: { sentAt: 'asc' }, take: 200 },
    },
  });
  if (!conv) throw new AppError('Conversation not found.', 404);
  res.json(serializeBigInt({ conversation: conv, messages: conv.messages }));
}

export async function syncAccountChats(req, res) {
  const existing = await prisma.socialAccount.findFirst({
    where: { id: req.params.id, userId: req.user.id },
  });
  if (!existing) throw new AppError('Social account not found.', 404);
  const result = await syncConversationsForSocialAccount(existing.id);
  res.json({
    message: result.permissionNeeded
      ? `Permission needed: ${result.note}`
      : result.note && result.syncedConversations === 0
        ? result.note
        : `Synced ${result.syncedConversations} chat(s) & ${result.syncedMessages} message(s).`,
    ...result,
  });
}

export async function sendSocialChatReply(req, res) {
  const { text } = req.body || {};
  if (!text || !String(text).trim()) throw new AppError('Message text is required.', 400);

  const conv = await prisma.socialConversation.findFirst({
    where: { id: req.params.id, socialAccount: { userId: req.user.id } },
  });
  if (!conv) throw new AppError('Conversation not found.', 404);

  const message = await sendSocialMessageLive(conv.id, String(text).trim());
  res.status(201).json({ message: 'Message sent live!', data: message });
}

export async function draftSocialChatAiReply(req, res) {
  const conv = await prisma.socialConversation.findFirst({
    where: { id: req.params.id, socialAccount: { userId: req.user.id } },
  });
  if (!conv) throw new AppError('Conversation not found.', 404);

  const draft = await draftSocialMessageAiReply(conv.id);
  res.json({ draft });
}

export async function runSocialAccountAudit(req, res) {
  const existing = await prisma.socialAccount.findFirst({
    where: { id: req.params.id, userId: req.user.id },
  });
  if (!existing) throw new AppError('Social account not found.', 404);

  const result = await generateSocialAccountAudit(existing.id);
  res.json(serializeBigInt(result));
}

export async function bulkOptimizeSocialPosts(req, res) {
  const existing = await prisma.socialAccount.findFirst({
    where: { id: req.params.id, userId: req.user.id },
  });
  if (!existing) throw new AppError('Social account not found.', 404);

  const { postIds = null, category = 'ALL', maxCount = 15 } = req.body || {};
  const result = await bulkOptimizeSocialAccountPosts(existing.id, {
    postIds,
    category,
    maxCount,
  });
  res.json(serializeBigInt(result));
}

export async function suggestSocialTopics(req, res) {
  const existing = await prisma.socialAccount.findFirst({
    where: { id: req.params.id, userId: req.user.id },
  });
  if (!existing) throw new AppError('Social account not found.', 404);

  const {
    aspectRatio = '9:16',
    targetDuration = '30-45 seconds (Vertical Reel / TikTok)',
    productionType = 'mixed',
  } = req.body || {};
  const result = await generateSocialNextTopicIdeas(existing.id, {
    aspectRatio,
    targetDuration,
    productionType,
  });
  res.json({ platform: existing.platform, ...result });
}

export async function generateSocialScript(req, res) {
  const existing = await prisma.socialAccount.findFirst({
    where: { id: req.params.id, userId: req.user.id },
  });
  if (!existing) throw new AppError('Social account not found.', 404);

  const { topic, targetDuration, aspectRatio, style } = req.body || {};
  if (!topic || !String(topic).trim()) {
    throw new AppError('Please provide a topic or idea.', 400);
  }
  const script = await generateSocialScriptPackage(existing.id, {
    topic: String(topic).trim(),
    targetDuration,
    aspectRatio,
    style,
  });
  res.json({ platform: existing.platform, accountName: existing.accountName, script });
}
