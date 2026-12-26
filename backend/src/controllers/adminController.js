import { prisma, serializeBigInt } from '../config/db.js';
import { generateMcpApiKey, hashPassword } from '../utils/crypto.js';
import {
  getAdminIntegrationsView,
  updateIntegrationProvider,
  resetIntegrationProvider,
} from '../services/integrationConfigService.js';
import { AppError } from '../middlewares/errorHandler.js';

export async function listIntegrations(req, res) {
  const [integrations, ytAccounts, socialAccounts] = await Promise.all([
    getAdminIntegrationsView(),
    prisma.youTubeAccount.findMany({
      where: { userId: req.user.id },
      select: {
        id: true,
        channelId: true,
        channelTitle: true,
        customUrl: true,
        thumbnailUrl: true,
        subscriberCount: true,
        videoCount: true,
        lastSyncedAt: true,
      },
      orderBy: { createdAt: 'desc' },
    }),
    prisma.socialAccount.findMany({
      where: { userId: req.user.id },
      select: {
        id: true,
        platform: true,
        accountId: true,
        accountName: true,
        handle: true,
        avatarUrl: true,
        followerCount: true,
        postCount: true,
        lastSyncedAt: true,
      },
      orderBy: { createdAt: 'desc' },
    }),
  ]);

  res.json(
    serializeBigInt({
      integrations,
      connectedAccounts: {
        youtube: ytAccounts,
        social: socialAccounts,
      },
    })
  );
}

export async function saveIntegration(req, res) {
  const { provider } = req.params;
  const integrations = await updateIntegrationProvider(provider, req.body || {}, req.user.id);
  res.json({
    message: `${String(provider).toUpperCase()} integration saved and activated live.`,
    integrations,
  });
}

export async function resetIntegration(req, res) {
  const { provider } = req.params;
  const integrations = await resetIntegrationProvider(provider);
  res.json({
    message: `${String(provider).toUpperCase()} integration reset to .env default.`,
    integrations,
  });
}

export async function listUsers(_req, res) {
  const users = await prisma.user.findMany({
    select: {
      id: true,
      email: true,
      name: true,
      role: true,
      isVerified: true,
      createdAt: true,
      _count: {
        select: {
          youtubeAccounts: true,
          socialAccounts: true,
        },
      },
    },
    orderBy: [{ isVerified: 'asc' }, { createdAt: 'asc' }],
  });
  res.json({ users });
}

export async function verifyUserAccess(req, res) {
  const { id } = req.params;
  const isVerified = req.body?.isVerified !== undefined ? Boolean(req.body.isVerified) : true;
  if (id === req.user.id && !isVerified) {
    throw new AppError('You cannot unverify your own admin account.', 400);
  }

  const updated = await prisma.user.update({
    where: { id },
    data: { isVerified },
    select: { id: true, email: true, name: true, role: true, isVerified: true },
  });
  res.json({
    message: isVerified ? `${updated.email} verified for access.` : `${updated.email} access revoked.`,
    user: updated,
  });
}

export async function createVerifiedUser(req, res) {
  const email = String(req.body?.email || '').trim().toLowerCase();
  const password = String(req.body?.password || '');
  const name = String(req.body?.name || '').trim();
  const role = String(req.body?.role || 'USER').toUpperCase() === 'ADMIN' ? 'ADMIN' : 'USER';

  if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    throw new AppError('Valid email is required.', 400);
  }
  if (password.length < 6) {
    throw new AppError('Password must be at least 6 characters.', 400);
  }

  const existing = await prisma.user.findUnique({ where: { email } });
  if (existing) {
    throw new AppError('A user with this email already exists.', 409);
  }

  const user = await prisma.user.create({
    data: {
      email,
      name: name || email.split('@')[0],
      passwordHash: hashPassword(password),
      role,
      isVerified: true,
      mcpApiKey: generateMcpApiKey(),
    },
    select: { id: true, email: true, name: true, role: true, isVerified: true },
  });

  res.status(201).json({ message: `Verified user ${user.email} created.`, user });
}

export async function updateUserRole(req, res) {
  const { id } = req.params;
  const role = String(req.body?.role || '').toUpperCase();
  if (!['ADMIN', 'USER'].includes(role)) {
    throw new AppError('Role must be ADMIN or USER.', 400);
  }
  if (id === req.user.id && role !== 'ADMIN') {
    throw new AppError('You cannot remove your own ADMIN role.', 400);
  }

  const updated = await prisma.user.update({
    where: { id },
    data: { role },
    select: { id: true, email: true, name: true, role: true },
  });
  res.json({ message: 'User role updated.', user: updated });
}
