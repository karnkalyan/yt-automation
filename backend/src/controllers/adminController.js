import { prisma, serializeBigInt } from '../config/db.js';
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
      createdAt: true,
      _count: {
        select: {
          youtubeAccounts: true,
          socialAccounts: true,
        },
      },
    },
    orderBy: { createdAt: 'asc' },
  });
  res.json({ users });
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
