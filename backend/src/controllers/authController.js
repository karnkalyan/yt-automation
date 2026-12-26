import jwt from 'jsonwebtoken';
import { google } from 'googleapis';
import { prisma, serializeBigInt } from '../config/db.js';
import { env } from '../config/env.js';
import { createOAuth2Client, generateAuthUrl } from '../config/google.js';
import { encryptToken, generateMcpApiKey, hashPassword, verifyPassword } from '../utils/crypto.js';
import { signUserJwt } from '../middlewares/auth.js';
import { fetchMyChannel } from '../services/youtubeService.js';
import { syncYouTubeAccount } from '../services/syncService.js';
import { logger } from '../utils/logger.js';
import { AppError } from '../middlewares/errorHandler.js';

function sanitizeUserForClient(user) {
  if (!user) return null;
  const { passwordHash, ...safe } = user;
  return serializeBigInt({
    ...safe,
    hasPassword: Boolean(passwordHash),
  });
}

export async function getAuthSetupStatus(_req, res) {
  const userCount = await prisma.user.count();
  res.json({
    hasUsers: userCount > 0,
    googleOAuthConfigured: Boolean(env.googleClientId && env.googleClientSecret),
    metaOAuthConfigured: Boolean(env.metaAppId && env.metaAppSecret),
    tiktokOAuthConfigured: Boolean(env.tiktokClientKey && env.tiktokClientSecret),
  });
}

export async function registerWithEmail(req, res) {
  const email = String(req.body?.email || '').trim().toLowerCase();
  const password = String(req.body?.password || '');
  const name = String(req.body?.name || '').trim();

  if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    throw new AppError('Please enter a valid email address.', 400);
  }
  if (password.length < 6) {
    throw new AppError('Password must be at least 6 characters long.', 400);
  }

  const existing = await prisma.user.findUnique({ where: { email } });
  if (existing) {
    throw new AppError('An account with this email already exists. Please sign in.', 409);
  }

  // First registered account automatically becomes verified ADMIN; all others require Admin verification
  const existingUserCount = await prisma.user.count();
  const isFirstUser = existingUserCount === 0;
  const role = isFirstUser ? 'ADMIN' : 'USER';
  const isVerified = isFirstUser;

  const user = await prisma.user.create({
    data: {
      email,
      name: name || email.split('@')[0],
      passwordHash: hashPassword(password),
      role,
      isVerified,
      mcpApiKey: generateMcpApiKey(),
    },
    include: {
      youtubeAccounts: true,
      socialAccounts: true,
    },
  });

  if (!user.isVerified) {
    return res.status(201).json({
      pendingVerification: true,
      user: { id: user.id, email: user.email, name: user.name, isVerified: false },
      message: 'Registration submitted. Your account is pending Admin verification before you can sign in.',
    });
  }

  const token = signUserJwt(user);
  res.status(201).json({
    token,
    pendingVerification: false,
    user: sanitizeUserForClient(user),
    message: 'Admin account created and verified.',
  });
}

export async function loginWithEmail(req, res) {
  const email = String(req.body?.email || '').trim().toLowerCase();
  const password = String(req.body?.password || '');

  if (!email || !password) {
    throw new AppError('Email and password are required.', 400);
  }

  const user = await prisma.user.findUnique({
    where: { email },
    include: {
      youtubeAccounts: true,
      socialAccounts: true,
    },
  });

  if (!user || !user.passwordHash) {
    throw new AppError(
      user && !user.passwordHash
        ? 'This account has no password set yet. Sign in with Google or ask an Admin to set access.'
        : 'Invalid email or password.',
      401
    );
  }

  if (!verifyPassword(password, user.passwordHash)) {
    throw new AppError('Invalid email or password.', 401);
  }

  if (!user.isVerified && user.role !== 'ADMIN') {
    return res.status(403).json({
      error: 'Your account is not verified yet. Only admin-verified users can access the studio.',
      code: 'NOT_VERIFIED',
    });
  }

  const token = signUserJwt(user);
  res.json({
    token,
    user: sanitizeUserForClient(user),
  });
}

export async function changePassword(req, res) {
  const currentPassword = String(req.body?.currentPassword || '');
  const newPassword = String(req.body?.newPassword || '');

  if (newPassword.length < 6) {
    throw new AppError('New password must be at least 6 characters long.', 400);
  }

  const dbUser = await prisma.user.findUnique({ where: { id: req.user.id } });
  if (!dbUser) throw new AppError('User not found.', 404);

  if (dbUser.passwordHash) {
    if (!currentPassword || !verifyPassword(currentPassword, dbUser.passwordHash)) {
      throw new AppError('Current password is incorrect.', 400);
    }
  }

  await prisma.user.update({
    where: { id: req.user.id },
    data: { passwordHash: hashPassword(newPassword) },
  });

  res.json({ message: 'Password updated successfully.' });
}

export function initiateGoogleAuth(req, res) {
  const linkToken = typeof req.query.linkToken === 'string' ? req.query.linkToken.trim() : '';
  if (!env.googleClientId || !env.googleClientSecret) {
    const targetPath = linkToken ? '/admin' : '/login';
    return res.redirect(
      `${env.frontendUrl}${targetPath}?error=${encodeURIComponent(
        'Google/YouTube OAuth is not configured yet. Add your Google Client ID & Secret in Admin -> Integrations first.'
      )}`
    );
  }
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

  // Use existing logged-in user when linking an extra channel; otherwise require verified user
  const totalUsers = linkedUser ? 1 : await prisma.user.count();
  const isFirst = totalUsers === 0;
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
        role: isFirst ? 'ADMIN' : 'USER',
        isVerified: isFirst,
        mcpApiKey: generateMcpApiKey(),
      },
    }));

  if (!linkedUser && !user.isVerified && user.role !== 'ADMIN') {
    return res.redirect(
      `${env.frontendUrl}/login?error=${encodeURIComponent(
        'Account not verified. Only admin-verified users can access the studio.'
      )}`
    );
  }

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
