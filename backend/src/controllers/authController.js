import jwt from 'jsonwebtoken';
import { google } from 'googleapis';
import { prisma, serializeBigInt } from '../config/db.js';
import { env } from '../config/env.js';
import { createOAuth2Client, generateAuthUrl } from '../config/google.js';
import { encryptToken, generateMcpApiKey } from '../utils/crypto.js';
import { signUserJwt } from '../middlewares/auth.js';
import { fetchMyChannel } from '../services/youtubeService.js';
import { syncYouTubeAccount } from '../services/syncService.js';
import { logger } from '../utils/logger.js';
import { AppError } from '../middlewares/errorHandler.js';

export function initiateGoogleAuth(req, res) {
  const linkToken = typeof req.query.linkToken === 'string' ? req.query.linkToken.trim() : '';
  let state = '';
  let forceSelect = false;

  if (linkToken) {
    try {
      const payload = jwt.verify(linkToken, env.jwtSecret);
      if (payload?.sub) {
        state = jwt.sign({ linkUserId: payload.sub }, env.jwtSecret, { expiresIn: '15m' });
        forceSelect = true;
      }
    } catch {
      // Ignore invalid linkToken and fall back to normal login
    }
  }

  const url = generateAuthUrl(state, forceSelect);
  res.redirect(url);
}

export async function handleGoogleCallback(req, res) {
  const { code, error, state } = req.query;

  if (error) {
    return res.redirect(
      `${env.frontendUrl}/login?error=${encodeURIComponent(String(error))}`
    );
  }

  if (!code || typeof code !== 'string') {
    throw new AppError('Missing OAuth authorization code.', 400);
  }

  // Check if this callback is linking an additional YouTube channel to an existing logged-in user
  let linkedUser = null;
  if (state && typeof state === 'string') {
    try {
      const statePayload = jwt.verify(state, env.jwtSecret);
      if (statePayload?.linkUserId) {
        linkedUser = await prisma.user.findUnique({
          where: { id: statePayload.linkUserId },
        });
      }
    } catch {
      // ignore invalid state
    }
  }

  const oauth2Client = createOAuth2Client();
  const { tokens } = await oauth2Client.getToken(code);
  oauth2Client.setCredentials(tokens);

  // Fetch authenticated Google user profile
  const oauth2 = google.oauth2({ version: 'v2', auth: oauth2Client });
  const userInfoRes = await oauth2.userinfo.get();
  const profile = userInfoRes.data;

  if (!profile.email && !linkedUser) {
    throw new AppError('Google account did not return an email address.', 400);
  }

  // Use existing logged-in user when linking an extra channel; otherwise upsert user by Google email
  const user =
    linkedUser ||
    (await prisma.user.upsert({
      where: { email: profile.email },
      update: {
        name: profile.name || undefined,
        avatarUrl: profile.picture || undefined,
      },
      create: {
        email: profile.email,
        name: profile.name || profile.email.split('@')[0],
        avatarUrl: profile.picture || null,
        mcpApiKey: generateMcpApiKey(),
      },
    }));

  // Fetch user's YouTube channel
  let ytAccount = null;
  try {
    const channelData = await fetchMyChannel(oauth2Client);
    const existingAccount = await prisma.youTubeAccount.findUnique({
      where: { channelId: channelData.channelId },
    });

    const encryptedAccessToken = encryptToken(tokens.access_token || '');
    const encryptedRefreshToken = tokens.refresh_token
      ? encryptToken(tokens.refresh_token)
      : existingAccount?.encryptedRefreshToken || '';

    const tokenExpiry = tokens.expiry_date
      ? new Date(tokens.expiry_date)
      : new Date(Date.now() + 3500 * 1000);

    ytAccount = await prisma.youTubeAccount.upsert({
      where: { channelId: channelData.channelId },
      update: {
        userId: user.id,
        channelTitle: channelData.channelTitle,
        customUrl: channelData.customUrl,
        thumbnailUrl: channelData.thumbnailUrl,
        subscriberCount: channelData.subscriberCount,
        totalViews: channelData.totalViews,
        videoCount: channelData.videoCount,
        uploadsPlaylistId: channelData.uploadsPlaylistId,
        encryptedAccessToken,
        ...(encryptedRefreshToken ? { encryptedRefreshToken } : {}),
        tokenExpiry,
      },
      create: {
        userId: user.id,
        channelId: channelData.channelId,
        channelTitle: channelData.channelTitle,
        customUrl: channelData.customUrl,
        thumbnailUrl: channelData.thumbnailUrl,
        subscriberCount: channelData.subscriberCount,
        totalViews: channelData.totalViews,
        videoCount: channelData.videoCount,
        uploadsPlaylistId: channelData.uploadsPlaylistId,
        encryptedAccessToken,
        encryptedRefreshToken,
        tokenExpiry,
      },
    });

    // Trigger initial full YouTube data sync in the background
    syncYouTubeAccount(ytAccount.id).catch((syncErr) => {
      logger.error(`Initial sync failed for ${ytAccount.channelId}: ${syncErr.message}`);
    });
  } catch (channelErr) {
    logger.warn(`User ${user.email} signed in without a YouTube channel: ${channelErr.message}`);
  }

  const jwtToken = signUserJwt(user);
  res.redirect(`${env.frontendUrl}/auth/callback?token=${encodeURIComponent(jwtToken)}`);
}

export async function getCurrentUser(req, res) {
  res.json({
    user: serializeBigInt(req.user),
  });
}

export async function rotateMcpApiKey(req, res) {
  const newKey = generateMcpApiKey();
  const updated = await prisma.user.update({
    where: { id: req.user.id },
    data: { mcpApiKey: newKey },
    select: { id: true, email: true, mcpApiKey: true },
  });

  res.json({
    message: 'MCP API key rotated successfully.',
    mcpApiKey: updated.mcpApiKey,
  });
}
