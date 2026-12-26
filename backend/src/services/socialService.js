import jwt from 'jsonwebtoken';
import { GoogleGenAI } from '@google/genai';
import { prisma } from '../config/db.js';
import { env } from '../config/env.js';
import { encryptToken, decryptToken } from '../utils/crypto.js';
import { logger } from '../utils/logger.js';
import { AppError } from '../middlewares/errorHandler.js';

const META_GRAPH = 'https://graph.facebook.com/v21.0';
const TIKTOK_API = 'https://open.tiktokapis.com/v2';

// ============================================================================
// OAUTH URL GENERATORS & CALLBACKS (META FB/IG + TIKTOK v2)
// ============================================================================

export function buildMetaOAuthUrl(userId) {
  if (!env.metaAppId || !env.metaAppSecret) {
    throw new AppError(
      'META_APP_ID and META_APP_SECRET are not set in backend/.env. Add your Meta App credentials or use Quick Token Connect.',
      400
    );
  }
  const state = jwt.sign({ userId, provider: 'meta' }, env.jwtSecret, { expiresIn: '15m' });
  const scopes =
    process.env.META_SCOPES ||
    [
      'public_profile',
      'pages_show_list',
      'pages_read_engagement',
      'pages_read_user_content',
      'pages_manage_posts',
      'pages_messaging',
      'pages_manage_metadata',
      'read_insights',
      'instagram_basic',
      'instagram_content_publish',
      'instagram_manage_comments',
      'instagram_manage_insights',
      'instagram_manage_messages',
      'business_management',
    ].join(',');

  return `https://www.facebook.com/v21.0/dialog/oauth?client_id=${encodeURIComponent(
    env.metaAppId
  )}&redirect_uri=${encodeURIComponent(env.metaRedirectUri)}&state=${encodeURIComponent(
    state
  )}&scope=${encodeURIComponent(scopes)}`;
}

export async function handleMetaOAuthCallback(code, state) {
  const payload = jwt.verify(state, env.jwtSecret);
  const userId = payload?.userId;
  if (!userId) throw new AppError('Invalid OAuth state.', 400);

  // 1. Exchange code for short-lived user token
  const tokenRes = await fetch(
    `${META_GRAPH}/oauth/access_token?client_id=${encodeURIComponent(
      env.metaAppId
    )}&redirect_uri=${encodeURIComponent(env.metaRedirectUri)}&client_secret=${encodeURIComponent(
      env.metaAppSecret
    )}&code=${encodeURIComponent(code)}`
  );
  const tokenData = await tokenRes.json();
  if (!tokenRes.ok || !tokenData.access_token) {
    throw new AppError(tokenData.error?.message || 'Meta OAuth token exchange failed.', 400);
  }

  // 2. Exchange for long-lived 60-day token
  const longRes = await fetch(
    `${META_GRAPH}/oauth/access_token?grant_type=fb_exchange_token&client_id=${encodeURIComponent(
      env.metaAppId
    )}&client_secret=${encodeURIComponent(env.metaAppSecret)}&fb_exchange_token=${encodeURIComponent(
      tokenData.access_token
    )}`
  );
  const longData = await longRes.json();
  const userAccessToken = longData.access_token || tokenData.access_token;
  const expiry = new Date(Date.now() + (longData.expires_in || 5184000) * 1000);

  // 3. Fetch user's Facebook Pages + linked Instagram Business Accounts
  const pagesRes = await fetch(
    `${META_GRAPH}/me/accounts?fields=id,name,access_token,fan_count,picture{url},instagram_business_account{id,username,name,profile_picture_url,followers_count,media_count}&access_token=${encodeURIComponent(
      userAccessToken
    )}`
  );
  const pagesJson = await pagesRes.json();
  const pages = pagesJson.data || [];

  const connected = [];
  for (const page of pages) {
    const pageToken = page.access_token || userAccessToken;
    const fbAcc = await prisma.socialAccount.upsert({
      where: { platform_accountId: { platform: 'FACEBOOK', accountId: page.id } },
      update: {
        userId,
        accountName: page.name,
        avatarUrl: page.picture?.data?.url || null,
        followerCount: BigInt(page.fan_count || 0),
        encryptedAccessToken: encryptToken(pageToken),
        tokenExpiry: expiry,
      },
      create: {
        userId,
        platform: 'FACEBOOK',
        accountId: page.id,
        accountName: page.name,
        avatarUrl: page.picture?.data?.url || null,
        followerCount: BigInt(page.fan_count || 0),
        encryptedAccessToken: encryptToken(pageToken),
        tokenExpiry: expiry,
      },
    });
    connected.push(fbAcc);

    const ig = page.instagram_business_account;
    if (ig?.id) {
      const igAcc = await prisma.socialAccount.upsert({
        where: { platform_accountId: { platform: 'INSTAGRAM', accountId: ig.id } },
        update: {
          userId,
          accountName: ig.name || ig.username || page.name,
          handle: ig.username ? `@${ig.username}` : null,
          avatarUrl: ig.profile_picture_url || null,
          metaPageId: page.id,
          followerCount: BigInt(ig.followers_count || 0),
          postCount: Number(ig.media_count || 0),
          encryptedAccessToken: encryptToken(pageToken),
          tokenExpiry: expiry,
        },
        create: {
          userId,
          platform: 'INSTAGRAM',
          accountId: ig.id,
          accountName: ig.name || ig.username || page.name,
          handle: ig.username ? `@${ig.username}` : null,
          avatarUrl: ig.profile_picture_url || null,
          metaPageId: page.id,
          followerCount: BigInt(ig.followers_count || 0),
          postCount: Number(ig.media_count || 0),
          encryptedAccessToken: encryptToken(pageToken),
          tokenExpiry: expiry,
        },
      });
      connected.push(igAcc);
    }
  }

  return connected;
}

export function buildTikTokOAuthUrl(userId) {
  if (!env.tiktokClientKey || !env.tiktokClientSecret) {
    throw new AppError(
      'TIKTOK_CLIENT_KEY and TIKTOK_CLIENT_SECRET are not set in backend/.env. Add your TikTok Developer credentials or use Quick Token Connect.',
      400
    );
  }
  const state = jwt.sign({ userId, provider: 'tiktok' }, env.jwtSecret, { expiresIn: '15m' });
  const scopes = 'user.info.basic,user.info.profile,user.info.stats,video.list,video.publish';
  return `https://www.tiktok.com/v2/auth/authorize/?client_key=${encodeURIComponent(
    env.tiktokClientKey
  )}&scope=${encodeURIComponent(scopes)}&response_type=code&redirect_uri=${encodeURIComponent(
    env.tiktokRedirectUri
  )}&state=${encodeURIComponent(state)}`;
}

export async function handleTikTokOAuthCallback(code, state) {
  const payload = jwt.verify(state, env.jwtSecret);
  const userId = payload?.userId;
  if (!userId) throw new AppError('Invalid TikTok OAuth state.', 400);

  const tokenRes = await fetch(`${TIKTOK_API}/oauth/token/`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      client_key: env.tiktokClientKey,
      client_secret: env.tiktokClientSecret,
      code,
      grant_type: 'authorization_code',
      redirect_uri: env.tiktokRedirectUri,
    }),
  });
  const tokenJson = await tokenRes.json();
  const accessToken = tokenJson.access_token;
  if (!accessToken) {
    throw new AppError(tokenJson.error_description || 'TikTok token exchange failed.', 400);
  }

  const profileRes = await fetch(
    `${TIKTOK_API}/user/info/?fields=open_id,display_name,username,avatar_url,follower_count,video_count`,
    { headers: { Authorization: `Bearer ${accessToken}` } }
  );
  const profileJson = await profileRes.json();
  const u = profileJson.data?.user || {};
  const openId = u.open_id || tokenJson.open_id;

  const account = await prisma.socialAccount.upsert({
    where: { platform_accountId: { platform: 'TIKTOK', accountId: openId } },
    update: {
      userId,
      accountName: u.display_name || u.username || 'TikTok Creator',
      handle: u.username ? `@${u.username}` : null,
      avatarUrl: u.avatar_url || null,
      followerCount: BigInt(u.follower_count || 0),
      postCount: Number(u.video_count || 0),
      encryptedAccessToken: encryptToken(accessToken),
      encryptedRefreshToken: tokenJson.refresh_token ? encryptToken(tokenJson.refresh_token) : null,
      tokenExpiry: new Date(Date.now() + (tokenJson.expires_in || 86400) * 1000),
    },
    create: {
      userId,
      platform: 'TIKTOK',
      accountId: openId,
      accountName: u.display_name || u.username || 'TikTok Creator',
      handle: u.username ? `@${u.username}` : null,
      avatarUrl: u.avatar_url || null,
      followerCount: BigInt(u.follower_count || 0),
      postCount: Number(u.video_count || 0),
      encryptedAccessToken: encryptToken(accessToken),
      encryptedRefreshToken: tokenJson.refresh_token ? encryptToken(tokenJson.refresh_token) : null,
      tokenExpiry: new Date(Date.now() + (tokenJson.expires_in || 86400) * 1000),
    },
  });

  return account;
}

// ============================================================================
// DIAGNOSTICS & SYNC FOR FACEBOOK, INSTAGRAM & TIKTOK
// ============================================================================

export function diagnoseSocialPostMetrics({
  views = 0,
  likes = 0,
  comments = 0,
  shares = 0,
  reach = 0,
  followers = 0,
  caption = '',
  hashtags = null,
}) {
  const realReach = Math.max(Number(views || 0), Number(reach || 0));
  const interactions = Number(likes || 0) + Number(comments || 0) * 2 + Number(shares || 0) * 3;
  const text = String(caption || '');
  const captionTags = text.match(/#[a-zA-Z0-9_]+/g) || [];
  const hashtagCount = Math.max(
    captionTags.length,
    Array.isArray(hashtags) ? hashtags.filter(Boolean).length : 0
  );

  // Compute real engagement rate: against real views/reach when available, otherwise against real followers (never a fake likes*12 proxy)
  let engagementRate = 0;
  if (realReach > 0) {
    engagementRate = Number(Math.min(100, (interactions / realReach) * 100).toFixed(2));
  } else if (interactions > 0 && Number(followers || 0) > 0) {
    engagementRate = Number(
      Math.min(100, (interactions / Math.max(Number(followers), 1)) * 100).toFixed(2)
    );
  }

  if (realReach === 0) {
    return {
      engagementRate,
      diagnosisStatus: interactions >= 10 ? 'PACKAGING_ISSUE' : 'STUCK_LOW_IMPRESSIONS',
      diagnosisSummary:
        interactions > 0
          ? `Real reach not exposed by platform API (${likes} likes, ${comments} comments). Add a stronger hook line & 5–8 niche hashtags (found ${hashtagCount}) to boost organic discovery.`
          : `No recorded views/engagement yet. Strengthen the opening hook line, add 5–8 niche hashtags (found ${hashtagCount}), and post during peak audience hours.`,
    };
  }
  if (realReach < 100) {
    return {
      engagementRate,
      diagnosisStatus: 'STUCK_LOW_IMPRESSIONS',
      diagnosisSummary: `Low reach (${realReach} views/reach). Strengthen the opening hook line, use 5–8 niche hashtags (found ${hashtagCount}), and post when your audience is active.`,
    };
  }
  if (engagementRate >= 5) {
    return {
      engagementRate,
      diagnosisStatus: 'HEALTHY',
      diagnosisSummary: `Strong engagement (${engagementRate}% rate on ${realReach.toLocaleString()} views). Double down on this hook & format.`,
    };
  }
  if (engagementRate >= 2) {
    return {
      engagementRate,
      diagnosisStatus: 'PACKAGING_ISSUE',
      diagnosisSummary: `Moderate engagement (${engagementRate}% on ${realReach.toLocaleString()} views). Sharpen caption hook + add a direct question CTA to lift comments and shares.`,
    };
  }
  return {
    engagementRate,
    diagnosisStatus: 'HOOK_ISSUE',
    diagnosisSummary: `Low engagement (${engagementRate}% on ${realReach.toLocaleString()} views). Viewers scrolled past early — tighten the first 3 seconds and rewrite the caption with a stronger curiosity hook.`,
  };
}

export async function syncSocialAccount(socialAccountId) {
  const account = await prisma.socialAccount.findUnique({ where: { id: socialAccountId } });
  if (!account) throw new AppError('Social account not found.', 404);

  const token = decryptToken(account.encryptedAccessToken);
  if (!token) throw new AppError('Missing access token for social account.', 401);

  let syncedPosts = 0;

  const upsertSocialPost = async (externalPostId, data) => {
    const existing = await prisma.socialPost.findFirst({
      where: { socialAccountId: account.id, externalPostId },
    });
    if (existing) {
      await prisma.socialPost.update({ where: { id: existing.id }, data });
    } else {
      await prisma.socialPost.create({
        data: {
          socialAccountId: account.id,
          platform: account.platform,
          externalPostId,
          ...data,
        },
      });
    }
    syncedPosts++;
  };

  if (account.platform === 'FACEBOOK') {
    const seenIds = new Set();

    // Helper to fetch paginated Graph API collections safely without failing the whole sync
    const fetchFbCollection = async (initialUrl, maxItems = 500) => {
      const items = [];
      let nextUrl = initialUrl;
      while (nextUrl && items.length < maxItems) {
        try {
          const res = await fetch(nextUrl);
          const json = await res.json();
          if (!res.ok || !Array.isArray(json.data) || json.data.length === 0) break;
          items.push(...json.data);
          nextUrl = json.paging?.next || null;
        } catch {
          break;
        }
      }
      return items.slice(0, maxItems);
    };

    const pageFollowers = Number(account.followerCount || 0);

    // 1. Try /posts (works when pages_read_user_content is granted)
    const feedPosts = await fetchFbCollection(
      `${META_GRAPH}/${account.accountId}/posts?fields=id,message,story,created_time,shares,full_picture,permalink_url,reactions.summary(true),comments.summary(true)&limit=50&access_token=${encodeURIComponent(token)}`,
      500
    );

    for (const p of feedPosts) {
      if (!p.id || seenIds.has(p.id)) continue;
      seenIds.add(p.id);
      const likes = Number(p.reactions?.summary?.total_count || 0);
      const comments = Number(p.comments?.summary?.total_count || 0);
      const shares = Number(p.shares?.count || 0);
      const caption = p.message || p.story || '';
      const hashtags = caption.match(/#\w+/g) || [];
      const diag = diagnoseSocialPostMetrics({
        views: 0,
        reach: 0,
        likes,
        comments,
        shares,
        followers: pageFollowers,
        caption,
      });

      await upsertSocialPost(p.id, {
        mediaType: p.full_picture ? 'IMAGE' : 'TEXT',
        mediaUrl: p.full_picture || null,
        permalink: p.permalink_url || null,
        caption,
        hashtags,
        likes: BigInt(likes),
        comments: BigInt(comments),
        shares: BigInt(shares),
        engagementRate: diag.engagementRate,
        diagnosisStatus: diag.diagnosisStatus,
        diagnosisSummary: diag.diagnosisSummary,
        status: 'PUBLISHED',
        publishedAt: p.created_time ? new Date(p.created_time) : null,
      });
    }

    // 2. Fetch Page Video Reels (works with pages_read_engagement!)
    const reels = await fetchFbCollection(
      `${META_GRAPH}/${account.accountId}/video_reels?fields=id,description,created_time,permalink_url,source,views,post_views,picture,likes.summary(true),comments.summary(true)&limit=50&access_token=${encodeURIComponent(token)}`,
      500
    );

    for (const r of reels) {
      if (!r.id || seenIds.has(r.id)) continue;
      seenIds.add(r.id);
      const views = Math.max(Number(r.views || 0), Number(r.post_views || 0));
      const likes = Number(r.likes?.summary?.total_count || 0);
      const comments = Number(r.comments?.summary?.total_count || 0);
      const caption = r.description || 'Facebook Reel';
      const hashtags = caption.match(/#\w+/g) || [];
      const diag = diagnoseSocialPostMetrics({
        views,
        reach: views,
        likes,
        comments,
        shares: 0,
        followers: pageFollowers,
        caption,
      });

      await upsertSocialPost(r.id, {
        mediaType: 'REEL',
        mediaUrl: r.picture || null,
        videoUrl: r.source || null,
        permalink: r.permalink_url
          ? r.permalink_url.startsWith('http')
            ? r.permalink_url
            : `https://www.facebook.com${r.permalink_url}`
          : `https://www.facebook.com/reel/${r.id}`,
        caption,
        hashtags,
        views: BigInt(views),
        reach: BigInt(views),
        likes: BigInt(likes),
        comments: BigInt(comments),
        engagementRate: diag.engagementRate,
        diagnosisStatus: diag.diagnosisStatus,
        diagnosisSummary: diag.diagnosisSummary,
        status: 'PUBLISHED',
        publishedAt: r.created_time ? new Date(r.created_time) : null,
      });
    }

    // 3. Fetch All Page Videos (works with pages_read_engagement!)
    const videos = await fetchFbCollection(
      `${META_GRAPH}/${account.accountId}/videos?fields=id,title,description,created_time,permalink_url,source,views,post_views,picture,likes.summary(true),comments.summary(true)&limit=50&access_token=${encodeURIComponent(token)}`,
      500
    );

    for (const v of videos) {
      if (!v.id || seenIds.has(v.id)) continue;
      seenIds.add(v.id);
      const views = Math.max(Number(v.views || 0), Number(v.post_views || 0));
      const likes = Number(v.likes?.summary?.total_count || 0);
      const comments = Number(v.comments?.summary?.total_count || 0);
      const caption = [v.title, v.description].filter(Boolean).join('\n\n') || 'Facebook Video';
      const hashtags = caption.match(/#\w+/g) || [];
      const diag = diagnoseSocialPostMetrics({
        views,
        reach: views,
        likes,
        comments,
        shares: 0,
        followers: pageFollowers,
        caption,
      });

      await upsertSocialPost(v.id, {
        mediaType: 'VIDEO',
        mediaUrl: v.picture || null,
        videoUrl: v.source || null,
        permalink: v.permalink_url
          ? v.permalink_url.startsWith('http')
            ? v.permalink_url
            : `https://www.facebook.com${v.permalink_url}`
          : `https://www.facebook.com/${account.accountId}/videos/${v.id}`,
        caption,
        hashtags,
        views: BigInt(views),
        reach: BigInt(views),
        likes: BigInt(likes),
        comments: BigInt(comments),
        engagementRate: diag.engagementRate,
        diagnosisStatus: diag.diagnosisStatus,
        diagnosisSummary: diag.diagnosisSummary,
        status: 'PUBLISHED',
        publishedAt: v.created_time ? new Date(v.created_time) : null,
      });
    }

    // 4. Fetch All Uploaded Page Photos + real post_media_view insights where available
    const photos = await fetchFbCollection(
      `${META_GRAPH}/${account.accountId}/photos?type=uploaded&fields=id,name,page_story_id,created_time,images,link,likes.summary(true),comments.summary(true)&limit=50&access_token=${encodeURIComponent(token)}`,
      500
    );

    let photoInsightsAllowed = true;
    for (let i = 0; i < photos.length; i++) {
      const ph = photos[i];
      if (!ph.id || seenIds.has(ph.id)) continue;
      seenIds.add(ph.id);
      const likes = Number(ph.likes?.summary?.total_count || 0);
      const comments = Number(ph.comments?.summary?.total_count || 0);
      let views = 0;

      // Try real Meta v21 post_media_view metric on recent photos with page_story_id
      if (photoInsightsAllowed && ph.page_story_id && i < 20) {
        try {
          const insRes = await fetch(
            `${META_GRAPH}/${ph.page_story_id}/insights?metric=post_media_view&access_token=${encodeURIComponent(token)}`
          );
          if (insRes.ok) {
            const insJson = await insRes.json();
            const val = Number(insJson.data?.[0]?.values?.[0]?.value || 0);
            if (val > 0) views = val;
            else if (i >= 2 && (!insJson.data || insJson.data.length === 0)) {
              photoInsightsAllowed = false; // avoid unnecessary calls when read_insights isn't returning data
            }
          } else if (insRes.status === 400 || insRes.status === 403) {
            photoInsightsAllowed = false;
          }
        } catch {
          photoInsightsAllowed = false;
        }
      }

      const caption = ph.name || 'Facebook Photo Post';
      const hashtags = caption.match(/#\w+/g) || [];
      const imgUrl = ph.images?.[0]?.source || null;
      const diag = diagnoseSocialPostMetrics({
        views,
        reach: views,
        likes,
        comments,
        shares: 0,
        followers: pageFollowers,
        caption,
      });

      await upsertSocialPost(ph.id, {
        mediaType: 'IMAGE',
        mediaUrl: imgUrl,
        permalink: ph.link || `https://www.facebook.com/photo/?fbid=${ph.id}`,
        caption,
        hashtags,
        views: BigInt(views),
        reach: BigInt(views),
        likes: BigInt(likes),
        comments: BigInt(comments),
        engagementRate: diag.engagementRate,
        diagnosisStatus: diag.diagnosisStatus,
        diagnosisSummary: diag.diagnosisSummary,
        status: 'PUBLISHED',
        publishedAt: ph.created_time ? new Date(ph.created_time) : null,
      });
    }

    // Also refresh Page follower count
    try {
      const pageRes = await fetch(
        `${META_GRAPH}/${account.accountId}?fields=name,fan_count,followers_count,picture{url}&access_token=${encodeURIComponent(token)}`
      );
      const pageJson = await pageRes.json();
      if (pageRes.ok && pageJson.id) {
        await prisma.socialAccount.update({
          where: { id: account.id },
          data: {
            followerCount: BigInt(pageJson.followers_count ?? pageJson.fan_count ?? Number(account.followerCount)),
            ...(pageJson.picture?.data?.url ? { avatarUrl: pageJson.picture.data.url } : {}),
          },
        });
      }
    } catch {
      // ignore optional profile refresh
    }
  } else if (account.platform === 'INSTAGRAM') {
    let nextUrl = `${META_GRAPH}/${account.accountId}/media?fields=id,caption,media_type,media_product_type,media_url,thumbnail_url,permalink,timestamp,like_count,comments_count&limit=50&access_token=${encodeURIComponent(token)}`;
    const allMedia = [];
    while (nextUrl && allMedia.length < 500) {
      const res = await fetch(nextUrl);
      const json = await res.json();
      if (!res.ok) throw new AppError(json.error?.message || 'Instagram sync failed.', 400);
      if (!Array.isArray(json.data) || json.data.length === 0) break;
      allMedia.push(...json.data);
      nextUrl = json.paging?.next || null;
    }

    // Refresh Instagram profile followers & avatar
    try {
      const igRes = await fetch(
        `${META_GRAPH}/${account.accountId}?fields=id,username,name,profile_picture_url,followers_count,media_count&access_token=${encodeURIComponent(token)}`
      );
      const igJson = await igRes.json();
      if (igRes.ok && igJson.id) {
        await prisma.socialAccount.update({
          where: { id: account.id },
          data: {
            ...(igJson.name ? { accountName: igJson.name } : {}),
            ...(igJson.username ? { handle: `@${igJson.username}` } : {}),
            ...(igJson.profile_picture_url ? { avatarUrl: igJson.profile_picture_url } : {}),
            followerCount: BigInt(igJson.followers_count ?? Number(account.followerCount)),
          },
        });
      }
    } catch {
      // ignore optional IG profile refresh
    }

    let insightsAllowed = true;
    for (let i = 0; i < allMedia.length; i++) {
      const m = allMedia[i];
      const likes = Number(m.like_count || 0);
      const comments = Number(m.comments_count || 0);
      let views = 0;
      let reach = 0;
      let shares = 0;

      // Try real IG insights on top 15 items if permission is enabled
      if (insightsAllowed && i < 15) {
        try {
          const insRes = await fetch(
            `${META_GRAPH}/${m.id}/insights?metric=reach,views,shares&access_token=${encodeURIComponent(token)}`
          );
          if (insRes.ok) {
            const insJson = await insRes.json();
            for (const metric of insJson.data || []) {
              const val = Number(metric.values?.[0]?.value || 0);
              if (metric.name === 'views') views = val;
              if (metric.name === 'reach') reach = val;
              if (metric.name === 'shares') shares = val;
            }
          } else if (insRes.status === 400 || insRes.status === 403) {
            insightsAllowed = false;
          }
        } catch {
          insightsAllowed = false;
        }
      }

      const caption = m.caption || `${m.media_product_type || m.media_type || 'Instagram'} Post`;
      const hashtags = caption.match(/#\w+/g) || [];
      const diag = diagnoseSocialPostMetrics({
        views,
        reach,
        likes,
        comments,
        shares,
        followers: Number(account.followerCount || 0),
        caption,
      });

      const isIgVideo =
        m.media_type === 'VIDEO' || m.media_product_type === 'REELS' || m.media_product_type === 'REEL';
      await upsertSocialPost(m.id, {
        mediaType: m.media_product_type === 'REELS' ? 'REEL' : m.media_type || 'IMAGE',
        mediaUrl: m.thumbnail_url || m.media_url || null,
        videoUrl: isIgVideo ? m.media_url || null : null,
        permalink: m.permalink || null,
        caption,
        hashtags,
        views: BigInt(views),
        reach: BigInt(reach),
        likes: BigInt(likes),
        comments: BigInt(comments),
        shares: BigInt(shares),
        engagementRate: diag.engagementRate,
        diagnosisStatus: diag.diagnosisStatus,
        diagnosisSummary: diag.diagnosisSummary,
        status: 'PUBLISHED',
        publishedAt: m.timestamp ? new Date(m.timestamp) : null,
      });
    }
  } else if (account.platform === 'TIKTOK') {
  // Refresh TikTok profile info (display_name, username, avatar, follower_count, video_count)
    try {
      const uRes = await fetch(
        `${TIKTOK_API}/user/info/?fields=open_id,display_name,username,avatar_url,follower_count,likes_count,video_count`,
        { headers: { Authorization: `Bearer ${token}` } }
      );
      const uJson = await uRes.json();
      const u = uJson.data?.user;
      if (uRes.ok && u) {
        await prisma.socialAccount.update({
          where: { id: account.id },
          data: {
            ...(u.display_name ? { accountName: u.display_name } : {}),
            ...(u.username ? { handle: `@${u.username}` } : {}),
            ...(u.avatar_url ? { avatarUrl: u.avatar_url } : {}),
            followerCount: BigInt(u.follower_count ?? Number(account.followerCount)),
          },
        });
      }
    } catch {
      // ignore optional profile refresh
    }

    let cursor = undefined;
    let hasMore = true;
    const allVideos = [];
    const seenCursors = new Set();

    while (hasMore && allVideos.length < 1000) {
      const res = await fetch(
        `${TIKTOK_API}/video/list/?fields=id,title,video_description,cover_image_url,embed_link,share_url,create_time,view_count,like_count,comment_count,share_count`,
        {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${token}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({ max_count: 20, ...(cursor !== undefined ? { cursor } : {}) }),
        }
      );
      const json = await res.json();
      if (!res.ok || json.error?.code !== 'ok') {
        if (allVideos.length > 0) break;
        throw new AppError(json.error?.message || 'TikTok sync failed.', 400);
      }
      const batch = json.data?.videos || [];
      if (batch.length === 0) break;
      allVideos.push(...batch);
      hasMore = Boolean(json.data?.has_more);
      cursor = json.data?.cursor;
      if (!cursor || seenCursors.has(String(cursor))) break;
      seenCursors.add(String(cursor));
    }

    for (const v of allVideos) {
      const views = Number(v.view_count || 0);
      const likes = Number(v.like_count || 0);
      const comments = Number(v.comment_count || 0);
      const shares = Number(v.share_count || 0);
      const caption = v.video_description || v.title || 'TikTok Video';
      const hashtags = caption.match(/#\w+/g) || [];
      const diag = diagnoseSocialPostMetrics({ views, likes, comments, shares, caption });

      await upsertSocialPost(v.id, {
        mediaType: 'VIDEO',
        mediaUrl: v.cover_image_url || null,
        videoUrl: v.embed_link || `https://www.tiktok.com/embed/v2/${v.id}`,
        permalink: v.share_url || null,
        caption,
        hashtags,
        views: BigInt(views),
        likes: BigInt(likes),
        comments: BigInt(comments),
        shares: BigInt(shares),
        engagementRate: diag.engagementRate,
        diagnosisStatus: diag.diagnosisStatus,
        diagnosisSummary: diag.diagnosisSummary,
        status: 'PUBLISHED',
        publishedAt: v.create_time ? new Date(v.create_time * 1000) : null,
      });
    }
  }

  // Reconcile deleted remote posts if we got a live list from the platform API
  let deletedPostsRemoved = 0;
  if (syncedPosts.length > 0) {
    const liveExtIds = new Set(syncedPosts.map((p) => p.externalPostId).filter(Boolean));
    const existingRemotePosts = await prisma.socialPost.findMany({
      where: {
        socialAccountId: account.id,
        status: 'PUBLISHED',
        externalPostId: { not: null },
        isDeleted: false,
      },
      select: { id: true, externalPostId: true },
    });
    const staleIds = existingRemotePosts
      .filter((p) => p.externalPostId && !liveExtIds.has(p.externalPostId))
      .map((p) => p.id);
    if (staleIds.length > 0 && syncedPosts.length < 40) {
      const upd = await prisma.socialPost.updateMany({
        where: { id: { in: staleIds } },
        data: { isDeleted: true, deletedAt: new Date() },
      });
      deletedPostsRemoved = upd.count;
    }
  }

  const allAccountPosts = await prisma.socialPost.findMany({
    where: { socialAccountId: account.id, isDeleted: false },
    select: { views: true, reach: true },
  });
  const totalViewsSum = allAccountPosts.reduce(
    (sum, p) => sum + Number(p.views || p.reach || 0),
    0
  );

  await prisma.socialAccount.update({
    where: { id: account.id },
    data: {
      lastSyncedAt: new Date(),
      postCount: allAccountPosts.length,
      totalViews: BigInt(totalViewsSum),
    },
  });

  try {
    const { recordSocialMetricSnapshot } = await import('./snapshotService.js');
    await recordSocialMetricSnapshot(account.id);
  } catch (err) {
    logger.warn(`Social snapshot record warning: ${err.message}`);
  }

  return {
    syncedPosts,
    deletedPostsRemoved,
    platform: account.platform,
    accountName: account.accountName,
    lastSyncedAt: new Date(),
  };
}

// ============================================================================
// PUBLISHING & LIVE CAPTION UPDATES
// ============================================================================

export async function publishSocialPostLive(postDbId) {
  const post = await prisma.socialPost.findUnique({
    where: { id: postDbId },
    include: { socialAccount: true },
  });
  if (!post) throw new AppError('Social post not found.', 404);

  const account = post.socialAccount;
  const token = decryptToken(account.encryptedAccessToken);
  if (!token) throw new AppError('Missing access token.', 401);

  try {
    let externalPostId = null;

    if (account.platform === 'FACEBOOK') {
      const endpoint = post.mediaUrl && post.mediaType === 'IMAGE'
        ? `${META_GRAPH}/${account.accountId}/photos`
        : `${META_GRAPH}/${account.accountId}/feed`;

      const body =
        post.mediaUrl && post.mediaType === 'IMAGE'
          ? { url: post.mediaUrl, caption: post.caption, access_token: token }
          : { message: post.caption, ...(post.mediaUrl ? { link: post.mediaUrl } : {}), access_token: token };

      const res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error?.message || 'Facebook publish failed');
      externalPostId = json.post_id || json.id;
    } else if (account.platform === 'INSTAGRAM') {
      if (!post.mediaUrl) {
        throw new Error('Instagram publishing requires a public image or video mediaUrl.');
      }
      const isVideo = post.mediaType === 'VIDEO' || post.mediaType === 'REEL';
      const containerRes = await fetch(`${META_GRAPH}/${account.accountId}/media`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...(isVideo
            ? { media_type: 'REELS', video_url: post.mediaUrl }
            : { image_url: post.mediaUrl }),
          caption: post.caption,
          access_token: token,
        }),
      });
      const containerJson = await containerRes.json();
      if (!containerRes.ok || !containerJson.id) {
        throw new Error(containerJson.error?.message || 'Instagram container creation failed');
      }

      const publishRes = await fetch(`${META_GRAPH}/${account.accountId}/media_publish`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ creation_id: containerJson.id, access_token: token }),
      });
      const publishJson = await publishRes.json();
      if (!publishRes.ok || !publishJson.id) {
        throw new Error(publishJson.error?.message || 'Instagram publish failed');
      }
      externalPostId = publishJson.id;
    } else if (account.platform === 'TIKTOK') {
      if (!post.mediaUrl) {
        throw new Error('TikTok Content Posting API requires a public video mediaUrl.');
      }
      const res = await fetch(`${TIKTOK_API}/post/publish/video/init/`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json; charset=UTF-8',
        },
        body: JSON.stringify({
          post_info: {
            title: post.caption.slice(0, 150),
            privacy_level: 'PUBLIC_TO_EVERYONE',
          },
          source_info: {
            source: 'PULL_FROM_URL',
            video_url: post.mediaUrl,
          },
        }),
      });
      const json = await res.json();
      if (!res.ok || json.error?.code !== 'ok') {
        throw new Error(json.error?.message || 'TikTok publish failed');
      }
      externalPostId = json.data?.publish_id || null;
    }

    return await prisma.socialPost.update({
      where: { id: post.id },
      data: {
        externalPostId,
        status: 'PUBLISHED',
        publishedAt: new Date(),
        errorLog: null,
      },
    });
  } catch (err) {
    await prisma.socialPost.update({
      where: { id: post.id },
      data: { status: 'FAILED', errorLog: err.message },
    });
    throw new AppError(`${account.platform} publish failed: ${err.message}`, 400);
  }
}

export async function updateLiveSocialPostCaption(postDbId, caption, hashtags = null) {
  const post = await prisma.socialPost.findUnique({
    where: { id: postDbId },
    include: { socialAccount: true },
  });
  if (!post) throw new AppError('Social post not found.', 404);

  let liveUpdated = false;
  let liveError = null;

  if (post.platform === 'FACEBOOK' && post.externalPostId && post.status === 'PUBLISHED') {
    const token = decryptToken(post.socialAccount.encryptedAccessToken);
    const isVideo = ['VIDEO', 'REEL', 'REELS'].includes(String(post.mediaType || '').toUpperCase());
    const payload = isVideo
      ? { description: caption, access_token: token }
      : { message: caption, access_token: token };
    try {
      const res = await fetch(`${META_GRAPH}/${post.externalPostId}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const json = await res.json().catch(() => ({}));
      if (res.ok) {
        liveUpdated = true;
      } else {
        liveError =
          json.error?.message ||
          'Facebook API rejected live edit (pages_manage_posts permission required on your Meta App).';
      }
    } catch (err) {
      liveError = err.message;
    }
  } else if (post.platform === 'INSTAGRAM') {
    liveError =
      'Instagram Graph API does not allow editing captions on already-published posts (only new uploads). Copy & paste directly into Instagram.';
  } else if (post.platform === 'TIKTOK') {
    liveError =
      'TikTok Open API v2 does not allow editing captions on already-published videos. Copy & paste directly into TikTok.';
  }

  const nextHashtags = Array.isArray(hashtags)
    ? hashtags
    : (String(caption || '').match(/#\w+/g) || []);

  const diag = diagnoseSocialPostMetrics({
    views: Number(post.views || 0),
    reach: Number(post.reach || 0),
    likes: Number(post.likes || 0),
    comments: Number(post.comments || 0),
    shares: Number(post.shares || 0),
    followers: Number(post.socialAccount?.followerCount || 0),
    caption,
    hashtags: nextHashtags,
  });

  const updated = await prisma.socialPost.update({
    where: { id: post.id },
    data: {
      caption,
      hashtags: nextHashtags,
      diagnosisStatus: diag.diagnosisStatus,
      diagnosisSummary: diag.diagnosisSummary,
    },
  });

  return { post: updated, liveUpdated, liveError };
}

export async function processDueSocialPosts() {
  const due = await prisma.socialPost.findMany({
    where: { status: 'SCHEDULED', scheduledAt: { lte: new Date() } },
    take: 5,
  });

  let published = 0;
  let failed = 0;
  for (const p of due) {
    try {
      await publishSocialPostLive(p.id);
      published++;
    } catch (err) {
      failed++;
      logger.error(`Scheduled SocialPost ${p.id} failed: ${err.message}`);
    }
  }
  return { totalDue: due.length, published, failed };
}

// ============================================================================
// AI CROSS-PLATFORM ADAPTER (YOUTUBE -> INSTAGRAM + FACEBOOK + TIKTOK)
// ============================================================================

export async function generateCrossPlatformAdaptations({ topic, sourceDescription = '', sourceUrl = '' }) {
  if (!env.geminiApiKey) throw new AppError('GEMINI_API_KEY not configured.', 503);
  const ai = new GoogleGenAI({ apiKey: env.geminiApiKey });

  const prompt = `You are Kashtrix's Multi-Platform Social Media Growth Strategist (2026).
Adapt this content into native, high-engagement posts for Instagram Reels, TikTok, and Facebook simultaneously.

TOPIC / TITLE: ${topic}
DETAILS: ${sourceDescription.slice(0, 1000)}
SOURCE LINK (if any): ${sourceUrl || 'None'}

Return strictly valid JSON:
{
  "instagram": {
    "caption": "Scroll-stopping Instagram Reels caption with hook first line, value bullets, comment CTA, and 8-12 relevant hashtags",
    "hashtags": ["8-12 Instagram hashtags without #"],
    "bestPostingTip": "1-sentence tip"
  },
  "tiktok": {
    "caption": "Punchy, curiosity-driven TikTok caption under 220 chars + 5 trending/niche hashtags",
    "hashtags": ["5 TikTok hashtags without #"],
    "bestPostingTip": "1-sentence tip"
  },
  "facebook": {
    "caption": "Conversational, share-worthy Facebook post with debate question + link CTA if provided + 3-4 hashtags",
    "hashtags": ["3-4 Facebook hashtags without #"],
    "bestPostingTip": "1-sentence tip"
  }
}`;

  const models = [
    env.geminiModel,
    'gemini-2.5-flash-lite',
    'gemini-flash-latest',
    'gemini-flash-lite-latest',
  ].filter((m, idx, arr) => m && arr.indexOf(m) === idx);

  let rawText = null;
  for (const model of models) {
    try {
      const res = await ai.models.generateContent({
        model,
        contents: prompt,
        config: { responseMimeType: 'application/json', temperature: 0.7 },
      });
      rawText = res.text;
      break;
    } catch (err) {
      logger.warn(`Cross-platform AI model ${model} failed: ${err.status || err.message}`);
    }
  }

  if (!rawText) throw new AppError('AI service temporarily busy. Please retry.', 503);
  try {
    return JSON.parse(rawText);
  } catch {
    return JSON.parse(String(rawText).replace(/^```json\s*/i, '').replace(/```$/i, '').trim());
  }
}

// ============================================================================
// SOCIAL POST 0-100 SCORECARD, AI OPTIMIZER & COMMENTS SYNC/REPLY
// ============================================================================

const DEAD_SOCIAL_HASHTAGS = new Set([
  'fyp', 'foryou', 'foryoupage', 'viral', 'trending', 'reels', 'explore',
  'explorepage', 'instagood', 'love', 'like', 'follow', 'new', 'video', '2026',
]);

export function computeSocialPostScorecard(post) {
  const caption = String(post.caption || '').trim();
  const first125 = caption.slice(0, 125);
  const rawTags = Array.isArray(post.hashtags) && post.hashtags.length > 0
    ? post.hashtags.map((h) => String(h).replace(/^#/, '').trim()).filter(Boolean)
    : (caption.match(/#([a-zA-Z0-9_]+)/g) || []).map((h) => h.slice(1));

  // 1. Hook Line Score (max 35)
  let hookScore = 0;
  const hasHook = first125.length >= 25;
  if (hasHook) hookScore += 20;
  if (/[?!:]|how|why|stop|never|secret|finally|watch|real|discover|still|cut/i.test(first125)) {
    hookScore += 15;
  }

  // 2. Caption & CTA Score (max 35)
  let captionScore = 0;
  const goodLen = caption.length >= 120;
  if (goodLen) captionScore += 20;
  else if (caption.length >= 50) captionScore += 10;
  const hasCta = /\?|comment|share|save|follow|link|watch|below|thoughts|drop|demo|dm/i.test(caption);
  if (hasCta) captionScore += 15;

  // 3. Hashtag Quality Score (max 30)
  const hashtagAnalysis = rawTags.map((tag) => {
    const low = tag.toLowerCase();
    const isDead = DEAD_SOCIAL_HASHTAGS.has(low) || low.length <= 3;
    const isNiche = low.length >= 6 && !isDead;
    const score = isDead ? 22 : isNiche ? 92 : 70;
    const status = isDead ? 'DEAD' : isNiche ? 'RANKING' : 'OPPORTUNITY';
    const reason = isDead
      ? 'Over-saturated generic hashtag — zero organic discovery on small/growing accounts.'
      : isNiche
        ? 'Specific niche hashtag with strong algorithmic categorization.'
        : 'Mid-tier hashtag — pair with more niche topic-specific hashtags.';
    return { hashtag: `#${tag}`, score, status, reason };
  });

  const deadCount = hashtagAnalysis.filter((h) => h.status === 'DEAD').length;
  const rankingCount = hashtagAnalysis.filter((h) => h.status === 'RANKING').length;
  const optimalTagCount = rawTags.length >= 4 && rawTags.length <= 12;

  let hashtagScore = 0;
  if (optimalTagCount) hashtagScore += 15;
  else if (rawTags.length >= 2) hashtagScore += 8;
  if (rawTags.length > 0 && deadCount === 0) hashtagScore += 15;
  else if (rawTags.length > 0) hashtagScore += Math.max(0, 12 - deadCount * 4);

  // Separate Audience Traction Score (0-100) so Actionable SEO reaches 90-100/100 when fully optimized
  const eng = Number(post.engagementRate || 0);
  let tractionScore = 0;
  if (eng >= 5) tractionScore = 100;
  else if (eng >= 3) tractionScore = 75;
  else if (eng >= 1.5) tractionScore = 45;
  else if (eng > 0) tractionScore = 25;

  const overallScore = Math.min(100, hookScore + captionScore + hashtagScore);
  const grade =
    overallScore >= 90 ? 'A+' : overallScore >= 80 ? 'A' : overallScore >= 65 ? 'B' : overallScore >= 50 ? 'C' : 'D';

  const statusOf = (s, max) => (s / max >= 0.75 ? 'GOOD' : s / max >= 0.45 ? 'WARN' : 'CRITICAL');

  return {
    overallScore,
    grade,
    tractionScore,
    pillars: [
      { key: 'hook', label: 'Opening Hook', score: hookScore, maxScore: 35, pct: Math.round((hookScore / 35) * 100), status: statusOf(hookScore, 35) },
      { key: 'caption', label: 'Caption & CTA', score: captionScore, maxScore: 35, pct: Math.round((captionScore / 35) * 100), status: statusOf(captionScore, 35) },
      { key: 'hashtags', label: 'Hashtags SEO', score: hashtagScore, maxScore: 30, pct: Math.round((hashtagScore / 30) * 100), status: statusOf(hashtagScore, 30) },
      { key: 'engagement', label: 'Audience Traction', score: tractionScore, maxScore: 100, pct: tractionScore, status: statusOf(tractionScore, 100) },
    ],
    checklist: [
      { id: 'hook', label: 'Strong Scroll-Stopping Hook in First 125 Chars', passed: hasHook && hookScore >= 30 },
      { id: 'len', label: 'Rich Context Caption (≥ 120 chars)', passed: goodLen },
      { id: 'cta', label: 'Comment / Save / Share CTA Included', passed: hasCta },
      { id: 'tag_count', label: 'Optimal Niche Hashtag Count (4–12)', passed: optimalTagCount },
      { id: 'zero_dead', label: 'Zero Dead Generic Hashtags (#fyp/#viral)', passed: deadCount === 0 && rawTags.length > 0 },
      { id: 'eng', label: 'Healthy Engagement Rate (≥ 3%)', passed: eng >= 3 },
    ],
    hashtagSummary: {
      total: rawTags.length,
      rankingCount,
      opportunityCount: hashtagAnalysis.filter((h) => h.status === 'OPPORTUNITY').length,
      deadCount,
    },
    hashtagAnalysis,
  };
}

export async function syncCommentsForSocialAccount(socialAccountId) {
  const account = await prisma.socialAccount.findUnique({
    where: { id: socialAccountId },
  });
  if (!account) return 0;
  if (account.platform === 'TIKTOK') return 0; // TikTok Open API v2 does not expose public comments read endpoint

  const token = decryptToken(account.encryptedAccessToken);
  if (!token) return 0;

  // Check ALL posts that have comments > 0 first, plus top 40 recent posts so zero comments are missed
  const posts = await prisma.socialPost.findMany({
    where: { socialAccountId: account.id, externalPostId: { not: null } },
    orderBy: [{ comments: 'desc' }, { publishedAt: 'desc' }],
    take: 80,
  });

  let synced = 0;
  for (const post of posts) {
    try {
      if (account.platform === 'FACEBOOK') {
        let nextUrl = `${META_GRAPH}/${post.externalPostId}/comments?fields=id,from,message,like_count,created_time&limit=50&access_token=${encodeURIComponent(token)}`;
        let fetched = 0;
        while (nextUrl && fetched < 200) {
          const res = await fetch(nextUrl);
          const json = await res.json();
          if (!res.ok || !Array.isArray(json.data) || json.data.length === 0) break;
          for (const c of json.data) {
            await prisma.socialComment.upsert({
              where: { externalCommentId: c.id },
              update: { text: c.message || '', likeCount: Number(c.like_count || 0) },
              create: {
                socialPostId: post.id,
                platform: 'FACEBOOK',
                externalCommentId: c.id,
                authorName: c.from?.name || 'Facebook User',
                text: c.message || '',
                likeCount: Number(c.like_count || 0),
                publishedAt: c.created_time ? new Date(c.created_time) : null,
              },
            });
            synced++;
            fetched++;
          }
          nextUrl = json.paging?.next || null;
        }
      } else if (account.platform === 'INSTAGRAM') {
        let nextUrl = `${META_GRAPH}/${post.externalPostId}/comments?fields=id,username,text,like_count,timestamp&limit=50&access_token=${encodeURIComponent(token)}`;
        let fetched = 0;
        while (nextUrl && fetched < 200) {
          const res = await fetch(nextUrl);
          const json = await res.json();
          if (!res.ok || !Array.isArray(json.data) || json.data.length === 0) break;
          for (const c of json.data) {
            await prisma.socialComment.upsert({
              where: { externalCommentId: c.id },
              update: { text: c.text || '', likeCount: Number(c.like_count || 0) },
              create: {
                socialPostId: post.id,
                platform: 'INSTAGRAM',
                externalCommentId: c.id,
                authorName: c.username ? `@${c.username}` : 'Instagram User',
                text: c.text || '',
                likeCount: Number(c.like_count || 0),
                publishedAt: c.timestamp ? new Date(c.timestamp) : null,
              },
            });
            synced++;
            fetched++;
          }
          nextUrl = json.paging?.next || null;
        }
      }
    } catch (err) {
      logger.warn(`Comment sync failed for ${account.platform} post ${post.externalPostId}: ${err.message}`);
    }
  }
  return synced;
}

// ============================================================================
// LIVE DIRECT MESSAGES / CHATS SYNC & REPLY (FACEBOOK MESSENGER + INSTAGRAM DM)
// ============================================================================

export async function syncConversationsForSocialAccount(socialAccountId) {
  const account = await prisma.socialAccount.findUnique({ where: { id: socialAccountId } });
  if (!account) throw new AppError('Social account not found.', 404);

  if (account.platform === 'TIKTOK') {
    return {
      syncedConversations: 0,
      syncedMessages: 0,
      permissionNeeded: false,
      note: 'TikTok Open API v2 does not expose Direct Messages / Chats to developer apps.',
    };
  }

  const token = decryptToken(account.encryptedAccessToken);
  if (!token) throw new AppError('Missing access token.', 401);

  const isIg = account.platform === 'INSTAGRAM';
  const targetPageId = isIg ? account.metaPageId || account.accountId : account.accountId;
  const platformQuery = isIg ? '&platform=instagram' : '';

  let nextUrl = `${META_GRAPH}/${targetPageId}/conversations?fields=id,updated_time,message_count,unread_count,participants,snippet,messages.limit(50){id,message,from,created_time,attachments}&limit=50${platformQuery}&access_token=${encodeURIComponent(
    token
  )}`;

  let syncedConversations = 0;
  let syncedMessages = 0;
  let permissionNeeded = false;
  let note = null;

  let pageLoops = 0;
  while (nextUrl && pageLoops < 10) {
    pageLoops++;
    const res = await fetch(nextUrl);
    const json = await res.json();

    if (!res.ok) {
      const msg = json.error?.message || 'Unable to fetch conversations.';
      if (res.status === 403 || json.error?.code === 200 || /permission|pages_messaging|instagram_manage_messages/i.test(msg)) {
        permissionNeeded = true;
        note = msg;
      } else {
        note = msg;
      }
      break;
    }

    const threads = json.data || [];
    if (threads.length === 0) break;

    for (const t of threads) {
      const participants = t.participants?.data || [];
      const other =
        participants.find(
          (p) => p.id !== account.accountId && p.id !== account.metaPageId
        ) || participants[0];

      const participantId = other?.id || null;
      const participantName =
        other?.name || other?.username || (isIg ? 'Instagram User' : 'Facebook User');

      const conv = await prisma.socialConversation.upsert({
        where: {
          socialAccountId_externalThreadId: {
            socialAccountId: account.id,
            externalThreadId: t.id,
          },
        },
        update: {
          participantId,
          participantName,
          snippet: t.snippet || null,
          messageCount: Number(t.message_count || t.messages?.data?.length || 0),
          unreadCount: Number(t.unread_count || 0),
          lastMessageAt: t.updated_time ? new Date(t.updated_time) : new Date(),
        },
        create: {
          socialAccountId: account.id,
          platform: account.platform,
          externalThreadId: t.id,
          participantId,
          participantName,
          snippet: t.snippet || null,
          messageCount: Number(t.message_count || t.messages?.data?.length || 0),
          unreadCount: Number(t.unread_count || 0),
          lastMessageAt: t.updated_time ? new Date(t.updated_time) : new Date(),
        },
      });
      syncedConversations++;

      const msgs = t.messages?.data || [];
      for (const m of msgs) {
        if (!m.id) continue;
        const senderId = m.from?.id || null;
        const senderName = m.from?.name || m.from?.username || 'User';
        const isFromPage =
          senderId === account.accountId ||
          (account.metaPageId && senderId === account.metaPageId) ||
          senderName === account.accountName;
        const text =
          m.message ||
          (m.attachments?.data?.length ? '[Attachment / Media]' : '');

        await prisma.socialMessage.upsert({
          where: { externalMessageId: m.id },
          update: {
            text,
            attachments: m.attachments?.data || undefined,
          },
          create: {
            conversationId: conv.id,
            externalMessageId: m.id,
            senderId,
            senderName,
            isFromPage: Boolean(isFromPage),
            text,
            attachments: m.attachments?.data || undefined,
            sentAt: m.created_time ? new Date(m.created_time) : new Date(),
          },
        });
        syncedMessages++;
      }
    }

    nextUrl = json.paging?.next || null;
  }

  return { syncedConversations, syncedMessages, permissionNeeded, note };
}

export async function sendSocialMessageLive(conversationId, text) {
  const conv = await prisma.socialConversation.findUnique({
    where: { id: conversationId },
    include: { socialAccount: true },
  });
  if (!conv) throw new AppError('Conversation not found.', 404);
  if (!conv.participantId) {
    throw new AppError('Recipient ID missing for this conversation.', 400);
  }

  const account = conv.socialAccount;
  const token = decryptToken(account.encryptedAccessToken);
  if (!token) throw new AppError('Missing access token.', 401);

  const sendPageId =
    account.platform === 'INSTAGRAM' ? account.metaPageId || account.accountId : account.accountId;

  const sendPayload = async (body) => {
    const res = await fetch(
      `${META_GRAPH}/${sendPageId}/messages?access_token=${encodeURIComponent(token)}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      }
    );
    const json = await res.json();
    return { ok: res.ok, json };
  };

  // 1. Standard 24h RESPONSE window
  let result = await sendPayload({
    recipient: { id: conv.participantId },
    messaging_type: 'RESPONSE',
    message: { text },
  });

  // 2. If outside 24h window, automatically fallback to Meta's 7-day HUMAN_AGENT tag
  const errMsg = result.json?.error?.message || '';
  if (!result.ok && (result.json?.error?.code === 10 || /outside of allowed window/i.test(errMsg))) {
    const retry = await sendPayload({
      recipient: { id: conv.participantId },
      messaging_type: 'MESSAGE_TAG',
      tag: 'HUMAN_AGENT',
      message: { text },
    });
    if (retry.ok) {
      result = retry;
    } else {
      throw new AppError(
        `Meta 24-hour messaging window expired for this thread (last activity: ${
          conv.lastMessageAt ? new Date(conv.lastMessageAt).toLocaleDateString() : 'older than 24h'
        }). Meta blocks third-party API messages after 24h (or 7 days with Human Agent). Send a fresh message from the customer to reopen live API replies, or copy the AI reply into Meta Business Suite.`,
        400
      );
    }
  }

  if (!result.ok) {
    throw new AppError(
      result.json?.error?.message || `Failed to send live ${account.platform} message.`,
      400
    );
  }

  const json = result.json;

  const extId = json.message_id || `sent_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
  const created = await prisma.socialMessage.create({
    data: {
      conversationId: conv.id,
      externalMessageId: extId,
      senderId: sendPageId,
      senderName: account.accountName,
      isFromPage: true,
      text,
      sentAt: new Date(),
    },
  });

  await prisma.socialConversation.update({
    where: { id: conv.id },
    data: {
      snippet: text.slice(0, 200),
      messageCount: { increment: 1 },
      unreadCount: 0,
      lastMessageAt: new Date(),
    },
  });

  return created;
}

export async function draftSocialMessageAiReply(conversationId) {
  const conv = await prisma.socialConversation.findUnique({
    where: { id: conversationId },
    include: {
      socialAccount: true,
      messages: { orderBy: { sentAt: 'desc' }, take: 10 },
    },
  });
  if (!conv) throw new AppError('Conversation not found.', 404);
  if (!env.geminiApiKey) throw new AppError('GEMINI_API_KEY not configured.', 503);

  const history = [...conv.messages]
    .reverse()
    .map((m) => `${m.isFromPage ? conv.socialAccount.accountName : m.senderName}: ${m.text}`)
    .join('\n');

  const ai = new GoogleGenAI({ apiKey: env.geminiApiKey });
  const prompt = `You are replying on behalf of "${conv.socialAccount.accountName}" on ${conv.platform} Direct Messages.
Write a natural, helpful, concise, friendly 1–3 sentence reply to the latest message from ${conv.participantName}. No markdown, no quotes, just the direct message text.

Recent Conversation:
${history || '(Empty conversation)'}`;

  const models = [env.geminiModel, 'gemini-2.5-flash-lite', 'gemini-flash-latest'].filter(Boolean);
  for (const model of models) {
    try {
      const res = await ai.models.generateContent({ model, contents: prompt });
      const draft = String(res.text || '').trim();
      if (draft) return draft;
    } catch (err) {
      logger.warn(`draftSocialMessageAiReply ${model} failed: ${err.status || err.message}`);
    }
  }
  throw new AppError('AI reply service temporarily busy. Please retry.', 503);
}

export async function replyToSocialCommentLive(commentDbId, replyText) {
  const comment = await prisma.socialComment.findUnique({
    where: { id: commentDbId },
    include: { socialPost: { include: { socialAccount: true } } },
  });
  if (!comment) throw new AppError('Social comment not found.', 404);

  const account = comment.socialPost.socialAccount;
  const token = decryptToken(account.encryptedAccessToken);

  if (account.platform === 'FACEBOOK') {
    const res = await fetch(`${META_GRAPH}/${comment.externalCommentId}/comments`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ message: replyText, access_token: token }),
    });
    const json = await res.json();
    if (!res.ok) throw new AppError(json.error?.message || 'Facebook comment reply failed.', 400);
  } else if (account.platform === 'INSTAGRAM') {
    const res = await fetch(`${META_GRAPH}/${comment.externalCommentId}/replies`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ message: replyText, access_token: token }),
    });
    const json = await res.json();
    if (!res.ok) throw new AppError(json.error?.message || 'Instagram comment reply failed.', 400);
  }

  return await prisma.socialComment.update({
    where: { id: comment.id },
    data: { isReplied: true },
  });
}

export async function optimizeSocialPostWithAi(postDbId) {
  const post = await prisma.socialPost.findUnique({
    where: { id: postDbId },
    include: { socialAccount: true },
  });
  if (!post) throw new AppError('Social post not found.', 404);
  if (!env.geminiApiKey) throw new AppError('GEMINI_API_KEY not configured.', 503);

  const isPlaceholderCaption =
    !post.caption ||
    /^(REELS Post|FEED Post|VIDEO Post|IMAGE Post|Facebook Video|Facebook Reel|Facebook Photo Post|TikTok Video|Untitled Post)$/i.test(
      post.caption.trim()
    );

  // Fetch the ACTUAL image / video cover thumbnail so Gemini Vision inspects the real visual content
  let imagePart = null;
  if (post.mediaUrl && /^https?:\/\//i.test(post.mediaUrl)) {
    try {
      const imgRes = await fetch(post.mediaUrl, {
        headers: { 'User-Agent': 'Mozilla/5.0' },
      });
      if (imgRes.ok) {
        const contentType = (imgRes.headers.get('content-type') || 'image/jpeg').split(';')[0].trim();
        if (contentType.startsWith('image/')) {
          const buf = Buffer.from(await imgRes.arrayBuffer());
          if (buf.length > 0 && buf.length <= 6 * 1024 * 1024) {
            imagePart = {
              inlineData: {
                mimeType: contentType,
                data: buf.toString('base64'),
              },
            };
          }
        }
      }
    } catch (imgErr) {
      logger.warn(`Could not fetch post mediaUrl for vision analysis: ${imgErr.message}`);
    }
  }

  const ai = new GoogleGenAI({ apiKey: env.geminiApiKey });
  const prompt = `You are Kashtrix's ${post.platform} Multimodal Content & Growth Strategist (2026).
${
  imagePart
    ? 'CRITICAL: LOOK DIRECTLY AT THE ATTACHED IMAGE / VIDEO FRAME OF THIS EXACT POST first! Base your caption, tone, and hashtags STRICTLY on what is ACTUALLY visible in the image and the post\'s own caption.'
    : 'Base your caption strictly on the post\'s own caption and account context.'
}

STRICT ANTI-HALLUCINATION RULES:
- NEVER invent specific places, cities, temples, products, brands, or stories that are NOT clearly visible in the attached image or explicitly stated in the current caption!
- If the image shows a personal moment (e.g., a couple photo, family moment, selfie, friends, celebration, portrait, casual lifestyle), write a warm, authentic, relatable personal/lifestyle caption & matching hashtags — DO NOT turn it into fake travel clickbait or business promo!
- If the image shows a product, software, event, food, tech, or specific scene, describe and highlight THAT exact subject accurately.

ACCOUNT: ${post.socialAccount.accountName} (${post.socialAccount.handle || post.platform})
FORMAT: ${post.mediaType || 'POST'}
CURRENT CAPTION: ${isPlaceholderCaption ? '(No caption yet — rely directly on what you see in the attached image/video frame)' : post.caption}
VIEWS: ${Number(post.views)} | LIKES: ${Number(post.likes)} | COMMENTS: ${Number(post.comments)} | ENGAGEMENT: ${post.engagementRate}%

OPTIMIZATION RULES:
- First 125 chars MUST be an engaging, authentic opening hook fitting the actual visual subject (with a question or relatable hook).
- Caption must be >= 140 chars with a natural, fitting comment CTA (e.g. a genuine question for viewers/friends/followers).
- Include 6–8 relevant, specific hashtags (each >= 6 chars, ZERO generic dead tags like #fyp, #viral, #trending, #reels, #explore, #new, #video) that accurately match the REAL content in the image.

Return strictly valid JSON:
{
  "detectedVisualSubject": "1-sentence honest description of what is actually shown in the image/video",
  "optimizedCaption": "Full ready-to-publish ${post.platform} caption accurately matching the visual subject, ending with 6-8 relevant hashtags",
  "hashtags": ["6-8 relevant hashtags without #"],
  "hookImprovement": "1-sentence explanation of why this hook fits the visual & lifts engagement",
  "pinnedComment": "Suggested first comment to spark genuine replies"
}`;

  const contents = imagePart ? [imagePart, { text: prompt }] : prompt;

  const models = [env.geminiModel, 'gemini-2.5-flash-lite', 'gemini-flash-latest'].filter(Boolean);
  let rawText = null;
  for (const model of models) {
    try {
      const res = await ai.models.generateContent({
        model,
        contents,
        config: { responseMimeType: 'application/json', temperature: 0.6 },
      });
      rawText = res.text;
      break;
    } catch (err) {
      logger.warn(`optimizeSocialPostWithAi ${model} failed: ${err.status || err.message}`);
    }
  }
  if (!rawText) throw new AppError('AI service busy. Please retry.', 503);

  let parsed;
  try {
    parsed = JSON.parse(rawText);
  } catch {
    parsed = JSON.parse(String(rawText).replace(/^```json\s*/i, '').replace(/```$/i, '').trim());
  }

  const updateRes = await updateLiveSocialPostCaption(
    post.id,
    parsed.optimizedCaption || post.caption,
    parsed.hashtags
  );
  const scorecard = computeSocialPostScorecard(updateRes.post);

  return {
    message: updateRes.liveUpdated
      ? `Vision-Analyzed (${parsed.detectedVisualSubject || 'Media checked'}) & updated LIVE on ${post.platform}! Score: ${scorecard.overallScore}/100 (${scorecard.grade})`
      : `Vision-Analyzed (${parsed.detectedVisualSubject || 'Media checked'}) · Score: ${scorecard.overallScore}/100 (${scorecard.grade}) — Saved in Kashtrix (not pushed live: ${
          updateRes.liveError || 'Platform API does not allow post-publish caption edits.'
        })`,
    post: updateRes.post,
    scorecard,
    optimization: parsed,
    usedVision: Boolean(imagePart),
    liveUpdated: updateRes.liveUpdated,
    liveError: updateRes.liveError || null,
  };
}

export async function generateSocialNextTopicIdeas(
  socialAccountId,
  { aspectRatio = '9:16', targetDuration = '30-45 seconds (Vertical Reel / TikTok)', productionType = 'mixed' } = {}
) {
  const account = await prisma.socialAccount.findUnique({
    where: { id: socialAccountId },
    include: { posts: { orderBy: [{ views: 'desc' }, { publishedAt: 'desc' }], take: 12 } },
  });
  if (!account) throw new AppError('Social account not found.', 404);
  if (!env.geminiApiKey) throw new AppError('GEMINI_API_KEY not configured.', 503);

  const postContext = account.posts.map((p) => ({
    caption: (p.caption || '').slice(0, 120),
    mediaType: p.mediaType,
    views: Number(p.views || 0),
    likes: Number(p.likes || 0),
  }));

  const modeHint =
    productionType === 'motion_graphics'
      ? 'ALL 6 ideas MUST be "renderMode": "KASHTRIX_STUDIO" (3D Motion Graphics, Split-Horizon Kinetic Reels, Real-UI SaaS Demos, Apple Light 3D, Bauhaus Craft Paper, or Chrome Eclipse Viral Hooks).'
      : productionType === 'faceless_external'
        ? 'ALL 6 ideas MUST be "renderMode": "KASHTRIX_STUDIO" using External Storytelling Skills (faceless_deep_dive, faceless_night_file, faceless_inside_out, faceless_stick_story, faceless_paper_atlas, faceless_tall_tale, modern_2d_character, or viral_india_hindi).'
        : productionType === 'cinematic_flow'
          ? 'ALL 6 ideas MUST be "renderMode": "GOOGLE_FLOW" (cinematic AI character/live-action reels for Google Flow / Veo 3).'
          : 'Make Ideas #1-#4 "renderMode": "KASHTRIX_STUDIO" (renderable locally as Motion Graphics, 3D/2D Explainers, Kinetic Reels, or Faceless External Skills) and Ideas #5-#6 "renderMode": "GOOGLE_FLOW" (cinematic live-action AI film reels).';

  const ai = new GoogleGenAI({ apiKey: env.geminiApiKey });
  const prompt = `You are Kashtrix's ${account.platform} Viral Content Strategist, Motion Graphics Director & Google Flow AI Agent Architect (2026).
Analyze this ${account.platform} account's real posts and generate 6 HIGH-ENGAGEMENT next video/reel topic ideas.

ACCOUNT: ${account.accountName} (${account.handle || account.platform}) · Followers: ${Number(account.followersCount || 0)}
PLATFORM: ${account.platform} | FORMAT: ${aspectRatio} | DURATION: ${targetDuration}
PRODUCTION MIX: ${modeHint}
AVAILABLE KASHTRIX STUDIO SKILLS: apple_light_3d | threejs_3d | real_ui_launch | flat_cartoon | kinetic_3d_type | split_horizon_kinetic | tactile_paper_craft | chrome_eclipse_viral | glass_prompt_ui | newspaper_editorial | editorial_pastel | generative_canvas | faceless_deep_dive | faceless_night_file | faceless_inside_out | faceless_stick_story | faceless_paper_atlas | faceless_tall_tale | modern_2d_character | viral_india_hindi

RECENT POSTS:
${JSON.stringify(postContext, null, 2)}

Return strictly valid JSON:
{
  "channelNicheSummary": "1 crisp sentence describing this account's niche & winning angle",
  "ideas": [
    {
      "title": "Scroll-Stopping Hook Title (<= 60 chars)",
      "topic": "Clear 1-sentence topic brief for Script Lab",
      "renderMode": "KASHTRIX_STUDIO | GOOGLE_FLOW",
      "recommendedSkill": "exact Kashtrix skill id from list above",
      "recommendedDurationSec": 45,
      "angle": "Motion Reel | 3D Explainer | Faceless Story | 2D Character | Myth Buster | Cinematic Trailer",
      "recommendedDuration": "${targetDuration}",
      "recommendedAspectRatio": "${aspectRatio}",
      "recommendedStyle": "Exact visual & pacing style for ${account.platform}",
      "estimatedSearchScore": 84,
      "whyItWillRank": "1-2 sentences tying this idea to this account's audience & ${account.platform} reach",
      "highVolumeKeywords": ["5 high-reach niche keywords / hashtags without #"],
      "kashtrixStudioPrompt": "Direct production-ready 3-5 sentence prompt to render this reel live in Kashtrix Motion Graphics Studio",
      "googleFlowAgentPrompt": "Complete structured multi-line Google Flow / Veo 3 AI Agent prompt ([FORMAT], [VISUAL STYLE BIBLE], [0-3s HOOK SHOT], [SCENE SEQUENCE], [CAMERA & LIGHTING], [AUDIO/SFX]) ready to paste directly into Google Flow."
    }
  ]
}`;

  const models = [env.geminiModel, 'gemini-2.5-flash-lite', 'gemini-flash-latest'].filter(Boolean);
  let rawText = null;
  for (const model of models) {
    try {
      const res = await ai.models.generateContent({
        model,
        contents: prompt,
        config: { responseMimeType: 'application/json', temperature: 0.72 },
      });
      rawText = res.text;
      break;
    } catch (err) {
      logger.warn(`generateSocialNextTopicIdeas ${model} failed: ${err.status || err.message}`);
    }
  }
  if (!rawText) throw new AppError('AI Topic Suggestions service busy. Please retry.', 503);

  let parsed;
  try {
    parsed = JSON.parse(rawText);
  } catch {
    parsed = JSON.parse(String(rawText).replace(/^```json\s*/i, '').replace(/```$/i, '').trim());
  }
  return {
    channelTitle: account.accountName,
    channelNicheSummary: parsed.channelNicheSummary || `${account.accountName} (${account.platform})`,
    ideas: Array.isArray(parsed.ideas) ? parsed.ideas.slice(0, 6) : [],
  };
}

export async function generateSocialScriptPackage(
  socialAccountId,
  { topic, targetDuration = '30–45 seconds (Reel / TikTok)', aspectRatio = '9:16', style = 'Fast-paced high-retention vertical social video' }
) {
  const account = await prisma.socialAccount.findUnique({
    where: { id: socialAccountId },
    include: { posts: { orderBy: { publishedAt: 'desc' }, take: 5 } },
  });
  if (!account) throw new AppError('Social account not found.', 404);
  if (!env.geminiApiKey) throw new AppError('GEMINI_API_KEY not configured.', 503);

  const sampleCaptions = account.posts
    .map((p) => (p.caption || '').slice(0, 140))
    .filter((c) => c.length > 25)
    .join('\n- ');

  const ai = new GoogleGenAI({ apiKey: env.geminiApiKey });
  const prompt = `You are Kashtrix's Senior ${account.platform} Viral Scriptwriter & Google Flow (Veo 3) AI Agent Director (2026).
Create a complete, ready-to-shoot ${account.platform} production package strictly for this ${account.platform} account (DO NOT mention YouTube unless asked).

PLATFORM: ${account.platform}
ACCOUNT: ${account.accountName} (${account.handle || account.platform})
RECENT ACCOUNT NICHE CONTEXT:
- ${sampleCaptions || account.accountName}
TOPIC: ${topic}
TARGET DURATION: ${targetDuration}
ASPECT RATIO: ${aspectRatio}
VISUAL STYLE: ${style}

Return strictly valid JSON matching this exact structure:
{
  "titleOptions": ["3 punchy ${account.platform} hook headlines / reel titles"],
  "hookFirst15Seconds": {
    "visualDirection": "Exact 0-3s scroll-stopping visual",
    "spokenHook": "Exact spoken opening line (0-15s)"
  },
  "visualStyleBible": "Consistent lighting, color palette, lens, pacing and framing rules for ${aspectRatio}",
  "recommendedSkill": "Best matching Kashtrix Motion Studio skill id from: apple_light_3d | threejs_3d | real_ui_launch | flat_cartoon | kinetic_3d_type | split_horizon_kinetic | tactile_paper_craft | chrome_eclipse_viral | glass_prompt_ui | newspaper_editorial | editorial_pastel | generative_canvas | faceless_deep_dive | faceless_night_file | faceless_inside_out | faceless_stick_story | faceless_paper_atlas | faceless_tall_tale | modern_2d_character | viral_india_hindi",
  "recommendedDurationSec": 45,
  "kashtrixStudioPrompt": "Direct 4-5 sentence Motion Graphics / Infographic / Faceless Reel prompt so the user can render this script live in Kashtrix Motion Studio in 1 click.",
  "masterAgentPrompt": "Single structured Google Flow / Veo 3 AI Agent Master Brief ([PROJECT], [ASPECT RATIO], [VISUAL STYLE BIBLE], [SCENE-BY-SCENE VEO PROMPTS], [VOICEOVER & AUDIO/SFX]) ready to paste directly into Google Flow.",
  "scriptSections": [
    {
      "timestamp": "00:00 - 00:06",
      "sectionName": "Scene 1 — Scroll-Stop Hook",
      "spokenScript": "Exact spoken narration / dialogue",
      "retentionBeat": "On-screen text or edit pattern interrupt",
      "googleFlowPrompt": "Complete self-contained 50-80 word Google Flow / Veo 3 scene prompt (${aspectRatio}) including subject, camera motion, lighting, color grade, and SFX."
    }
  ],
  "seoDescription": "Complete ${account.platform} caption with hook, value bullets, comment CTA & 6-8 high-reach niche hashtags",
  "tags": ["12-16 high-reach niche keywords / hashtags without #"],
  "thumbnailTextOverlay": "MAX 2-3 WORDS IN CAPS",
  "thumbnailImagePrompt": "High-contrast ${aspectRatio} cover frame prompt for ${account.platform}",
  "pinnedComment": "Engagement-driving first comment to pin"
}`;

  const models = [env.geminiModel, 'gemini-2.5-flash-lite', 'gemini-flash-latest'].filter(Boolean);
  let rawText = null;
  for (const model of models) {
    try {
      const res = await ai.models.generateContent({
        model,
        contents: prompt,
        config: { responseMimeType: 'application/json', temperature: 0.7 },
      });
      rawText = res.text;
      break;
    } catch (err) {
      logger.warn(`generateSocialScriptPackage ${model} failed: ${err.status || err.message}`);
    }
  }
  if (!rawText) throw new AppError('AI Script service busy. Please retry.', 503);

  try {
    return JSON.parse(rawText);
  } catch {
    return JSON.parse(String(rawText).replace(/^```json\s*/i, '').replace(/```$/i, '').trim());
  }
}

// ============================================================================
// FULL ACCOUNT AI AUDIT & 1-CLICK BULK POST OPTIMIZER (IG / FB / TIKTOK)
// ============================================================================

export async function generateSocialAccountAudit(socialAccountId) {
  const account = await prisma.socialAccount.findUnique({
    where: { id: socialAccountId },
    include: {
      posts: {
        orderBy: { publishedAt: 'desc' },
        take: 40,
      },
    },
  });
  if (!account) throw new AppError('Social account not found.', 404);
  if (!env.geminiApiKey) throw new AppError('GEMINI_API_KEY not configured.', 503);

  const posts = account.posts || [];
  const scored = posts.map((p) => {
    const sc = computeSocialPostScorecard(p);
    return {
      id: p.id,
      mediaType: p.mediaType,
      captionPreview: (p.caption || '').slice(0, 110),
      views: Number(p.views || p.reach || 0),
      likes: Number(p.likes || 0),
      comments: Number(p.comments || 0),
      shares: Number(p.shares || 0),
      engagementRate: p.engagementRate,
      seoScore: sc.overallScore,
      hashtags: sc.hashtagSummary.total,
      deadHashtags: sc.hashtagSummary.deadCount,
      diagnosisStatus: p.diagnosisStatus,
    };
  });

  const formatCounts = { VIDEO_REEL: 0, IMAGE: 0, CAROUSEL: 0, TEXT: 0 };
  for (const p of posts) {
    const mt = String(p.mediaType || '').toUpperCase();
    if (['VIDEO', 'REEL', 'REELS'].includes(mt)) formatCounts.VIDEO_REEL++;
    else if (['IMAGE', 'PHOTO'].includes(mt)) formatCounts.IMAGE++;
    else if (mt.includes('CAROUSEL')) formatCounts.CAROUSEL++;
    else formatCounts.TEXT++;
  }

  const avgSeo =
    scored.length > 0
      ? Math.round(scored.reduce((s, x) => s + x.seoScore, 0) / scored.length)
      : 0;

  const ai = new GoogleGenAI({ apiKey: env.geminiApiKey });
  const prompt = `You are Kashtrix's Senior ${account.platform} Growth Strategist & Algorithm Auditor (2026).
Audit this REAL ${account.platform} account and provide an actionable revival & viral growth plan.

ACCOUNT: ${account.accountName} (${account.handle || account.platform})
FOLLOWERS: ${Number(account.followerCount || 0)}
TOTAL SYNCED POSTS: ${posts.length}
FORMAT MIX: Videos/Reels=${formatCounts.VIDEO_REEL}, Images=${formatCounts.IMAGE}, Carousels=${formatCounts.CAROUSEL}, Text=${formatCounts.TEXT}
AVG KASHTRIX SEO SCORE: ${avgSeo}/100

RECENT POSTS DATA (JSON):
${JSON.stringify(scored.slice(0, 20))}

Return strictly valid JSON:
{
  "accountHealthScore": 0-100,
  "verdict": "Sharp 1-2 sentence executive diagnosis of why this ${account.platform} account is stuck or growing",
  "whyGrowthStalled": ["3-5 concrete data-backed reasons referencing actual posts/formats"],
  "winningFormat": {
    "format": "Best performing format/angle to double down on",
    "evidence": "Specific data observation from the account"
  },
  "immediateActionPlan": ["5 concrete, prioritized actions to execute this week"],
  "next5ContentBlueprints": [
    {
      "title": "Post/Reel concept title",
      "format": "REEL / CAROUSEL / IMAGE / VIDEO",
      "hook": "Exact first 3 seconds or opening caption hook line",
      "cta": "Exact comment/save/DM CTA"
    }
  ]
}`;

  const models = [env.geminiModel, 'gemini-2.5-flash-lite', 'gemini-flash-latest'].filter(Boolean);
  let rawText = null;
  for (const model of models) {
    try {
      const res = await ai.models.generateContent({
        model,
        contents: prompt,
        config: { responseMimeType: 'application/json', temperature: 0.6 },
      });
      rawText = res.text;
      break;
    } catch (err) {
      logger.warn(`generateSocialAccountAudit ${model} failed: ${err.status || err.message}`);
    }
  }
  if (!rawText) throw new AppError('AI Audit service busy. Please retry.', 503);

  let audit;
  try {
    audit = JSON.parse(rawText);
  } catch {
    audit = JSON.parse(String(rawText).replace(/^```json\s*/i, '').replace(/```$/i, '').trim());
  }

  return {
    account: {
      id: account.id,
      platform: account.platform,
      accountName: account.accountName,
      handle: account.handle,
      followers: Number(account.followerCount || 0),
    },
    stats: { totalPosts: posts.length, avgSeo, formatCounts },
    audit,
  };
}

export async function bulkOptimizeSocialAccountPosts(
  socialAccountId,
  { postIds = null, category = 'ALL', maxCount = 15 } = {}
) {
  const account = await prisma.socialAccount.findUnique({ where: { id: socialAccountId } });
  if (!account) throw new AppError('Social account not found.', 404);

  const allPosts = await prisma.socialPost.findMany({
    where: {
      socialAccountId: account.id,
      ...(Array.isArray(postIds) && postIds.length > 0 ? { id: { in: postIds } } : {}),
    },
    orderBy: { publishedAt: 'desc' },
  });

  const matchesCategory = (p) => {
    const mt = String(p.mediaType || '').toUpperCase();
    if (category === 'ALL') return true;
    if (category === 'VIDEO') return ['VIDEO', 'REEL', 'REELS'].includes(mt);
    if (category === 'IMAGE') return ['IMAGE', 'PHOTO'].includes(mt);
    if (category === 'CAROUSEL') return mt.includes('CAROUSEL');
    if (category === 'TEXT') return mt === 'TEXT';
    return true;
  };

  // Prioritize posts with SEO score < 90 unless explicit postIds were chosen
  const candidates = allPosts
    .filter(matchesCategory)
    .filter((p) => {
      if (Array.isArray(postIds) && postIds.length > 0) return true;
      return computeSocialPostScorecard(p).overallScore < 90;
    })
    .slice(0, Math.min(Number(maxCount || 15), 25));

  const results = [];
  let optimizedCount = 0;
  let liveUpdatedCount = 0;
  let failedCount = 0;

  for (const post of candidates) {
    try {
      const beforeScore = computeSocialPostScorecard(post).overallScore;
      const res = await optimizeSocialPostWithAi(post.id);
      optimizedCount++;
      if (res.liveUpdated) liveUpdatedCount++;
      results.push({
        id: post.id,
        mediaType: post.mediaType,
        beforeScore,
        afterScore: res.scorecard.overallScore,
        grade: res.scorecard.grade,
        liveUpdated: res.liveUpdated,
        captionPreview: (res.post.caption || '').slice(0, 100),
      });
    } catch (err) {
      failedCount++;
      results.push({
        id: post.id,
        mediaType: post.mediaType,
        error: err.message,
      });
    }
  }

  const platformApiNote =
    account.platform === 'INSTAGRAM'
      ? 'Note: Meta Instagram Graph API does not allow editing captions on already-published Instagram posts via API. All optimized captions & hashtags are saved here with 1-click Copy buttons.'
      : account.platform === 'TIKTOK'
        ? 'Note: TikTok Open API v2 does not allow editing published video captions via API. All optimized captions & hashtags are saved here with 1-click Copy buttons.'
        : `${liveUpdatedCount} post(s) updated LIVE directly on Facebook Page.`;

  return {
    message: `Bulk Optimized ${optimizedCount}/${candidates.length} ${account.platform} post(s)${
      liveUpdatedCount > 0 ? ` (${liveUpdatedCount} updated LIVE)` : ''
    }${failedCount > 0 ? ` · ${failedCount} failed` : ''}.`,
    platformApiNote,
    optimizedCount,
    liveUpdatedCount,
    failedCount,
    totalTargeted: candidates.length,
    results,
  };
}
