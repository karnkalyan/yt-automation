import fs from 'fs';
import { google } from 'googleapis';
import { prisma } from '../config/db.js';
import { createOAuth2Client } from '../config/google.js';
import { decryptToken, encryptToken } from '../utils/crypto.js';
import { logger } from '../utils/logger.js';
import { AppError } from '../middlewares/errorHandler.js';

const TOKEN_REFRESH_BUFFER_MS = 5 * 60 * 1000; // Refresh if expiring within 5 minutes

export async function getAuthorizedClient(youtubeAccountId) {
  const account = await prisma.youTubeAccount.findUnique({
    where: { id: youtubeAccountId },
  });

  if (!account) {
    throw new AppError('YouTube account not found.', 404);
  }

  const accessToken = decryptToken(account.encryptedAccessToken);
  const refreshToken = decryptToken(account.encryptedRefreshToken);

  if (!refreshToken) {
    throw new AppError(
      'Missing Google refresh token. Please reconnect your YouTube account.',
      401
    );
  }

  const oauth2Client = createOAuth2Client();
  oauth2Client.setCredentials({
    access_token: accessToken,
    refresh_token: refreshToken,
    expiry_date: account.tokenExpiry ? account.tokenExpiry.getTime() : 0,
  });

  const isExpiredOrExpiring =
    !account.tokenExpiry ||
    account.tokenExpiry.getTime() - Date.now() <= TOKEN_REFRESH_BUFFER_MS;

  if (isExpiredOrExpiring) {
    try {
      const { credentials } = await oauth2Client.refreshAccessToken();
      oauth2Client.setCredentials(credentials);

      const newAccessToken = credentials.access_token || accessToken;
      const newRefreshToken = credentials.refresh_token || refreshToken;
      const newExpiry = credentials.expiry_date
        ? new Date(credentials.expiry_date)
        : new Date(Date.now() + 3500 * 1000);

      await prisma.youTubeAccount.update({
        where: { id: account.id },
        data: {
          encryptedAccessToken: encryptToken(newAccessToken),
          encryptedRefreshToken: encryptToken(newRefreshToken),
          tokenExpiry: newExpiry,
        },
      });

      logger.info(`Refreshed Google OAuth access token for channel ${account.channelId}`);
    } catch (err) {
      logger.error(`Failed to refresh OAuth token for channel ${account.channelId}`, err.message);
      throw new AppError(
        'Google OAuth token expired and could not be refreshed. Please sign in again.',
        401
      );
    }
  }

  return { oauth2Client, account };
}

export async function fetchMyChannel(oauth2Client) {
  const youtube = google.youtube({ version: 'v3', auth: oauth2Client });
  const response = await youtube.channels.list({
    part: ['snippet', 'statistics', 'contentDetails'],
    mine: true,
  });

  const channel = response.data.items?.[0];
  if (!channel) {
    throw new AppError('No YouTube channel found for this Google account.', 404);
  }

  return {
    channelId: channel.id,
    channelTitle: channel.snippet?.title || 'Untitled Channel',
    customUrl: channel.snippet?.customUrl || null,
    thumbnailUrl:
      channel.snippet?.thumbnails?.high?.url ||
      channel.snippet?.thumbnails?.default?.url ||
      null,
    subscriberCount: BigInt(channel.statistics?.subscriberCount || 0),
    totalViews: BigInt(channel.statistics?.viewCount || 0),
    videoCount: Number(channel.statistics?.videoCount || 0),
    uploadsPlaylistId: channel.contentDetails?.relatedPlaylists?.uploads || null,
  };
}

export async function fetchChannelVideos(youtubeAccountId, maxVideos = 100) {
  const { oauth2Client, account } = await getAuthorizedClient(youtubeAccountId);
  const youtube = google.youtube({ version: 'v3', auth: oauth2Client });

  let uploadsPlaylistId = account.uploadsPlaylistId;
  if (!uploadsPlaylistId) {
    const channelData = await fetchMyChannel(oauth2Client);
    uploadsPlaylistId = channelData.uploadsPlaylistId;
  }

  if (!uploadsPlaylistId) {
    return [];
  }

  const videoIds = [];
  let pageToken = undefined;

  while (videoIds.length < maxVideos) {
    const playlistRes = await youtube.playlistItems.list({
      part: ['contentDetails'],
      playlistId: uploadsPlaylistId,
      maxResults: Math.min(50, maxVideos - videoIds.length),
      pageToken,
    });

    const items = playlistRes.data.items || [];
    for (const item of items) {
      const vid = item.contentDetails?.videoId;
      if (vid) videoIds.push(vid);
    }

    pageToken = playlistRes.data.nextPageToken;
    if (!pageToken || items.length === 0) break;
  }

  if (videoIds.length === 0) return [];

  const detailedVideos = [];
  for (let i = 0; i < videoIds.length; i += 50) {
    const batch = videoIds.slice(i, i + 50);
    const videosRes = await youtube.videos.list({
      part: ['snippet', 'contentDetails', 'statistics', 'status'],
      id: batch,
    });

    for (const v of videosRes.data.items || []) {
      detailedVideos.push({
        videoId: v.id,
        title: v.snippet?.title || '',
        description: v.snippet?.description || '',
        tags: v.snippet?.tags || [],
        categoryId: v.snippet?.categoryId || '22',
        privacyStatus: v.status?.privacyStatus || 'public',
        publishedAt: v.snippet?.publishedAt ? new Date(v.snippet.publishedAt) : null,
        duration: v.contentDetails?.duration || null,
        viewCount: BigInt(v.statistics?.viewCount || 0),
        likeCount: BigInt(v.statistics?.likeCount || 0),
        commentCount: BigInt(v.statistics?.commentCount || 0),
        thumbnailUrl:
          v.snippet?.thumbnails?.maxres?.url ||
          v.snippet?.thumbnails?.high?.url ||
          v.snippet?.thumbnails?.medium?.url ||
          v.snippet?.thumbnails?.default?.url ||
          null,
      });
    }
  }

  return detailedVideos;
}

/**
 * Verifies exact live existence & fresh stats for a list of YouTube videoIds.
 * Any ID missing from YouTube's videos.list response (or with uploadStatus 'deleted'/'rejected')
 * has been permanently deleted from YouTube and must be reconciled out of active views.
 */
export async function verifyVideoIdsExistence(youtubeAccountId, videoIds = []) {
  const uniqueIds = [...new Set((videoIds || []).filter(Boolean))];
  if (uniqueIds.length === 0) return { aliveMap: new Map(), deletedIds: [] };

  const { oauth2Client } = await getAuthorizedClient(youtubeAccountId);
  const youtube = google.youtube({ version: 'v3', auth: oauth2Client });
  const aliveMap = new Map();

  for (let i = 0; i < uniqueIds.length; i += 50) {
    const batch = uniqueIds.slice(i, i + 50);
    const videosRes = await youtube.videos.list({
      part: ['snippet', 'contentDetails', 'statistics', 'status'],
      id: batch,
    });

    for (const v of videosRes.data.items || []) {
      const uploadStatus = String(v.status?.uploadStatus || '').toLowerCase();
      if (uploadStatus === 'deleted' || uploadStatus === 'rejected') {
        continue;
      }
      aliveMap.set(v.id, {
        videoId: v.id,
        title: v.snippet?.title || '',
        description: v.snippet?.description || '',
        tags: v.snippet?.tags || [],
        categoryId: v.snippet?.categoryId || '22',
        privacyStatus: v.status?.privacyStatus || 'public',
        publishedAt: v.snippet?.publishedAt ? new Date(v.snippet.publishedAt) : null,
        duration: v.contentDetails?.duration || null,
        viewCount: BigInt(v.statistics?.viewCount || 0),
        likeCount: BigInt(v.statistics?.likeCount || 0),
        commentCount: BigInt(v.statistics?.commentCount || 0),
        thumbnailUrl:
          v.snippet?.thumbnails?.maxres?.url ||
          v.snippet?.thumbnails?.high?.url ||
          v.snippet?.thumbnails?.medium?.url ||
          v.snippet?.thumbnails?.default?.url ||
          null,
      });
    }
  }

  const deletedIds = uniqueIds.filter((id) => !aliveMap.has(id));
  return { aliveMap, deletedIds };
}

export async function updateVideoMetadata(
  youtubeAccountId,
  youtubeVideoId,
  { title, description, tags, categoryId, privacyStatus }
) {
  const { oauth2Client } = await getAuthorizedClient(youtubeAccountId);
  const youtube = google.youtube({ version: 'v3', auth: oauth2Client });

  for (let attempt = 1; attempt <= 3; attempt++) {
    try {
      // Fetch existing snippet & status so partial updates preserve unchanged required fields
      const existingRes = await youtube.videos.list({
        part: ['snippet', 'status'],
        id: [youtubeVideoId],
      });

      const existing = existingRes.data.items?.[0];
      if (!existing) {
        throw new AppError(`YouTube video ${youtubeVideoId} not found.`, 404);
      }

      const nextSnippet = {
        title: title !== undefined ? title : existing.snippet.title,
        description: description !== undefined ? description : existing.snippet.description,
        tags: tags !== undefined ? tags : existing.snippet.tags || [],
        categoryId: categoryId || existing.snippet.categoryId || '22',
      };

      const parts = ['snippet'];
      const requestBody = {
        id: youtubeVideoId,
        snippet: nextSnippet,
      };

      if (privacyStatus) {
        parts.push('status');
        requestBody.status = {
          privacyStatus,
        };
      }

      const updateRes = await youtube.videos.update({
        part: parts,
        requestBody,
      });

      return updateRes.data;
    } catch (err) {
      const isConflict =
        err.code === 409 ||
        err.status === 409 ||
        String(err.message || '').toLowerCase().includes('conflicting update');

      if (isConflict && attempt < 3) {
        logger.warn(
          `YouTube 409 conflict on ${youtubeVideoId} (attempt ${attempt}), retrying in 1.5s...`
        );
        await new Promise((r) => setTimeout(r, 1500));
        continue;
      }
      throw err;
    }
  }
}

export async function deleteVideoFromYouTube(youtubeAccountId, youtubeVideoId) {
  const { oauth2Client } = await getAuthorizedClient(youtubeAccountId);
  const youtube = google.youtube({ version: 'v3', auth: oauth2Client });

  await youtube.videos.delete({ id: youtubeVideoId });
  logger.info(`Permanently deleted YouTube video ${youtubeVideoId}`);
  return { deleted: true, youtubeVideoId };
}

export async function updateVideoThumbnail(youtubeAccountId, youtubeVideoId, filePath) {
  if (!fs.existsSync(filePath)) {
    throw new AppError('Thumbnail file does not exist on disk.', 400);
  }

  const { oauth2Client } = await getAuthorizedClient(youtubeAccountId);
  const youtube = google.youtube({ version: 'v3', auth: oauth2Client });

  const response = await youtube.thumbnails.set({
    videoId: youtubeVideoId,
    media: {
      body: fs.createReadStream(filePath),
    },
  });

  return response.data;
}

export async function uploadVideoToYouTube(
  youtubeAccountId,
  {
    localFilePath,
    thumbnailPath,
    title,
    description,
    tags,
    categoryId = '22',
    privacyStatus = 'private',
    selfDeclaredMadeForKids = false,
    containsSyntheticMedia = false,
    hasPaidProductPlacement = false,
  }
) {
  if (!fs.existsSync(localFilePath)) {
    throw new AppError(`Video file not found at ${localFilePath}`, 400);
  }

  const { oauth2Client } = await getAuthorizedClient(youtubeAccountId);
  const youtube = google.youtube({ version: 'v3', auth: oauth2Client });

  const uploadRes = await youtube.videos.insert({
    part: ['snippet', 'status', 'paidProductPlacementDetails'],
    requestBody: {
      snippet: {
        title,
        description: description || '',
        tags: Array.isArray(tags) ? tags : [],
        categoryId,
      },
      status: {
        privacyStatus,
        selfDeclaredMadeForKids: Boolean(selfDeclaredMadeForKids),
        containsSyntheticMedia: Boolean(containsSyntheticMedia),
      },
      paidProductPlacementDetails: {
        hasPaidProductPlacement: Boolean(hasPaidProductPlacement),
      },
    },
    media: {
      body: fs.createReadStream(localFilePath),
    },
  });

  const uploadedVideoId = uploadRes.data.id;

  if (uploadedVideoId && thumbnailPath && fs.existsSync(thumbnailPath)) {
    try {
      await updateVideoThumbnail(youtubeAccountId, uploadedVideoId, thumbnailPath);
    } catch (thumbErr) {
      logger.warn(`Video ${uploadedVideoId} uploaded, but thumbnail failed: ${thumbErr.message}`);
    }
  }

  return uploadRes.data;
}

export async function fetchVideoComments(youtubeAccountId, youtubeVideoId, maxResults = 50) {
  const { oauth2Client } = await getAuthorizedClient(youtubeAccountId);
  const youtube = google.youtube({ version: 'v3', auth: oauth2Client });

  try {
    const res = await youtube.commentThreads.list({
      part: ['snippet', 'replies'],
      videoId: youtubeVideoId,
      maxResults: Math.min(maxResults, 100),
      order: 'time',
      textFormat: 'plainText',
    });

    return (res.data.items || []).map((thread) => {
      const top = thread.snippet?.topLevelComment;
      const topSnippet = top?.snippet || {};
      const replyCount = thread.snippet?.totalReplyCount || 0;
      return {
        commentId: top?.id || thread.id,
        authorName: topSnippet.authorDisplayName || 'Unknown',
        authorAvatar: topSnippet.authorProfileImageUrl || null,
        text: topSnippet.textDisplay || topSnippet.textOriginal || '',
        likeCount: Number(topSnippet.likeCount || 0),
        publishedAt: topSnippet.publishedAt ? new Date(topSnippet.publishedAt) : null,
        replyCount,
        isReplied: replyCount > 0,
      };
    });
  } catch (err) {
    // Comments may be disabled on some videos
    if (err.code === 403 && String(err.message).toLowerCase().includes('disabled')) {
      return [];
    }
    throw err;
  }
}

export async function replyToComment(youtubeAccountId, parentCommentId, text) {
  const { oauth2Client } = await getAuthorizedClient(youtubeAccountId);
  const youtube = google.youtube({ version: 'v3', auth: oauth2Client });

  const res = await youtube.comments.insert({
    part: ['snippet'],
    requestBody: {
      snippet: {
        parentId: parentCommentId,
        textOriginal: text,
      },
    },
  });

  return res.data;
}

/**
 * Fetches REAL top-performing YouTube competitor videos for a topic via YouTube Data API v3
 * so AI optimization is grounded in actual viral titles, tags, and view counts (zero guessing).
 */
export async function researchYouTubeCompetitors(youtubeAccountId, query, maxResults = 8) {
  try {
    const { oauth2Client } = await getAuthorizedClient(youtubeAccountId);
    const youtube = google.youtube({ version: 'v3', auth: oauth2Client });

    const searchRes = await youtube.search.list({
      part: ['snippet'],
      q: query,
      type: ['video'],
      order: 'viewCount',
      maxResults: Math.min(maxResults, 10),
      relevanceLanguage: 'en',
    });

    const ids = (searchRes.data.items || [])
      .map((item) => item.id?.videoId)
      .filter(Boolean);

    if (ids.length === 0) return [];

    const videosRes = await youtube.videos.list({
      part: ['snippet', 'statistics'],
      id: ids,
    });

    return (videosRes.data.items || []).map((v) => ({
      videoId: v.id,
      title: v.snippet?.title || '',
      channelTitle: v.snippet?.channelTitle || '',
      views: Number(v.statistics?.viewCount || 0),
      likes: Number(v.statistics?.likeCount || 0),
      tags: (v.snippet?.tags || []).slice(0, 12),
      publishedAt: v.snippet?.publishedAt || null,
    }));
  } catch (err) {
    logger.warn(`Live YouTube competitor search failed for "${query}": ${err.message}`);
    return [];
  }
}

/**
 * Fetches live Channel Branding Settings (About Description, Channel Keywords, Country, Trailer)
 * directly from YouTube Data API v3.
 */
export async function fetchChannelBranding(youtubeAccountId) {
  const { oauth2Client, account } = await getAuthorizedClient(youtubeAccountId);
  const youtube = google.youtube({ version: 'v3', auth: oauth2Client });

  const res = await youtube.channels.list({
    part: ['snippet', 'brandingSettings', 'statistics'],
    id: [account.channelId],
  });

  const ch = res.data.items?.[0];
  if (!ch) throw new AppError('YouTube channel not found.', 404);

  const channelSettings = ch.brandingSettings?.channel || {};
  const rawBanner = ch.brandingSettings?.image?.bannerExternalUrl || null;
  const formattedBanner =
    rawBanner && !rawBanner.includes('=w')
      ? `${rawBanner}=w2120-fcrop64=1,00005a57ffffa5a8-k-c0xffffffff-no-nd-rj`
      : rawBanner;

  return {
    channelId: ch.id,
    title: ch.snippet?.title || account.channelTitle,
    description: channelSettings.description ?? ch.snippet?.description ?? '',
    keywords: channelSettings.keywords || '',
    country: channelSettings.country || ch.snippet?.country || '',
    unsubscribedTrailer: channelSettings.unsubscribedTrailer || '',
    bannerExternalUrl: formattedBanner,
  };
}

/**
 * Updates Channel Branding Settings (About Description, Channel Keywords, Country, Trailer)
 * LIVE on YouTube via youtube.channels.update.
 */
export async function updateChannelBranding(
  youtubeAccountId,
  { description, keywords, country, unsubscribedTrailer }
) {
  const { oauth2Client, account } = await getAuthorizedClient(youtubeAccountId);
  const youtube = google.youtube({ version: 'v3', auth: oauth2Client });

  const existing = await fetchChannelBranding(youtubeAccountId);

  const nextChannelSettings = {
    title: existing.title,
    description: description !== undefined ? description : existing.description,
    keywords: keywords !== undefined ? keywords : existing.keywords,
    ...(country !== undefined ? { country } : existing.country ? { country: existing.country } : {}),
    ...(unsubscribedTrailer !== undefined
      ? { unsubscribedTrailer }
      : existing.unsubscribedTrailer
        ? { unsubscribedTrailer: existing.unsubscribedTrailer }
        : {}),
  };

  const res = await youtube.channels.update({
    part: ['brandingSettings'],
    requestBody: {
      id: account.channelId,
      brandingSettings: {
        channel: nextChannelSettings,
      },
    },
  });

  return {
    channelId: account.channelId,
    brandingSettings: res.data.brandingSettings?.channel || nextChannelSettings,
  };
}

/**
 * Uploads a 2560x1440 banner image via youtube.channelBanners.insert and sets it
 * LIVE on the YouTube channel via youtube.channels.update (brandingSettings.image.bannerExternalUrl).
 */
export async function uploadAndSetChannelBanner(youtubeAccountId, filePath) {
  if (!fs.existsSync(filePath)) {
    throw new AppError('Banner image file does not exist on disk.', 400);
  }

  const { oauth2Client, account } = await getAuthorizedClient(youtubeAccountId);
  const youtube = google.youtube({ version: 'v3', auth: oauth2Client });

  const insertRes = await youtube.channelBanners.insert({
    media: {
      body: fs.createReadStream(filePath),
    },
  });

  const bannerExternalUrl = insertRes.data?.url;
  if (!bannerExternalUrl) {
    throw new AppError('YouTube did not return a bannerExternalUrl after upload.', 502);
  }

  const existing = await fetchChannelBranding(youtubeAccountId);

  await youtube.channels.update({
    part: ['brandingSettings'],
    requestBody: {
      id: account.channelId,
      brandingSettings: {
        channel: {
          title: existing.title,
          description: existing.description,
          keywords: existing.keywords,
          ...(existing.country ? { country: existing.country } : {}),
          ...(existing.unsubscribedTrailer
            ? { unsubscribedTrailer: existing.unsubscribedTrailer }
            : {}),
        },
        image: {
          bannerExternalUrl,
        },
      },
    },
  });

  logger.info(`Updated YouTube channel banner live for ${account.channelId}`);
  return { channelId: account.channelId, bannerExternalUrl };
}
