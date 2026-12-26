import { prisma, serializeBigInt } from '../config/db.js';
import {
  executeAutomationRule,
  processDueUploadJobs,
} from '../services/automationService.js';
import { AppError } from '../middlewares/errorHandler.js';

export async function listRules(req, res) {
  const { accountId } = req.query;
  const rules = await prisma.automationRule.findMany({
    where: {
      youtubeAccount: { userId: req.user.id },
      ...(accountId ? { youtubeAccountId: String(accountId) } : {}),
    },
    orderBy: { createdAt: 'desc' },
  });

  res.json({ rules });
}

export async function createRule(req, res) {
  const {
    youtubeAccountId,
    name,
    triggerType,
    conditionKeyword,
    minHoursAfterPublish = 24,
    actionType,
    actionPayload = {},
    isActive = true,
  } = req.body;

  const account = await prisma.youTubeAccount.findFirst({
    where: { id: youtubeAccountId, userId: req.user.id },
  });
  if (!account) throw new AppError('YouTube account not found.', 404);

  if (!name || !triggerType || !actionType) {
    throw new AppError('name, triggerType, and actionType are required.', 400);
  }

  const rule = await prisma.automationRule.create({
    data: {
      youtubeAccountId: account.id,
      name,
      triggerType,
      conditionKeyword: conditionKeyword || null,
      minHoursAfterPublish: Number(minHoursAfterPublish) || 24,
      actionType,
      actionPayload,
      isActive: Boolean(isActive),
    },
  });

  res.status(201).json({ rule });
}

export async function updateRule(req, res) {
  const existing = await prisma.automationRule.findFirst({
    where: { id: req.params.id, youtubeAccount: { userId: req.user.id } },
  });
  if (!existing) throw new AppError('Automation rule not found.', 404);

  const {
    name,
    triggerType,
    conditionKeyword,
    minHoursAfterPublish,
    actionType,
    actionPayload,
    isActive,
  } = req.body;

  const rule = await prisma.automationRule.update({
    where: { id: existing.id },
    data: {
      ...(name !== undefined ? { name } : {}),
      ...(triggerType !== undefined ? { triggerType } : {}),
      ...(conditionKeyword !== undefined ? { conditionKeyword } : {}),
      ...(minHoursAfterPublish !== undefined
        ? { minHoursAfterPublish: Number(minHoursAfterPublish) }
        : {}),
      ...(actionType !== undefined ? { actionType } : {}),
      ...(actionPayload !== undefined ? { actionPayload } : {}),
      ...(isActive !== undefined ? { isActive: Boolean(isActive) } : {}),
    },
  });

  res.json({ rule });
}

export async function deleteRule(req, res) {
  const existing = await prisma.automationRule.findFirst({
    where: { id: req.params.id, youtubeAccount: { userId: req.user.id } },
  });
  if (!existing) throw new AppError('Automation rule not found.', 404);

  await prisma.automationRule.delete({ where: { id: existing.id } });
  res.json({ message: 'Automation rule deleted.' });
}

export async function runRuleNow(req, res) {
  const existing = await prisma.automationRule.findFirst({
    where: { id: req.params.id, youtubeAccount: { userId: req.user.id } },
  });
  if (!existing) throw new AppError('Automation rule not found.', 404);

  const result = await executeAutomationRule(existing);
  res.json({ message: 'Automation rule executed.', result });
}

export async function listUploadJobs(req, res) {
  const { accountId } = req.query;
  const jobs = await prisma.uploadJob.findMany({
    where: {
      youtubeAccount: { userId: req.user.id },
      ...(accountId ? { youtubeAccountId: String(accountId) } : {}),
    },
    orderBy: { scheduledAt: 'desc' },
  });

  res.json({ jobs: serializeBigInt(jobs) });
}

export async function createUploadJob(req, res) {
  const { youtubeAccountId, title, description = '', tags, privacyStatus = 'private', scheduledAt } =
    req.body;

  const account = await prisma.youTubeAccount.findFirst({
    where: { id: youtubeAccountId, userId: req.user.id },
  });
  if (!account) throw new AppError('YouTube account not found.', 404);

  const videoFile = req.files?.video?.[0];
  const thumbnailFile = req.files?.thumbnail?.[0];

  if (!videoFile) {
    throw new AppError('A video file is required to schedule an upload.', 400);
  }
  if (!title) {
    throw new AppError('Video title is required.', 400);
  }

  let parsedTags = [];
  if (Array.isArray(tags)) {
    parsedTags = tags;
  } else if (typeof tags === 'string' && tags.trim()) {
    try {
      const maybeJson = JSON.parse(tags);
      parsedTags = Array.isArray(maybeJson) ? maybeJson : [tags];
    } catch {
      parsedTags = tags
        .split(',')
        .map((t) => t.trim())
        .filter(Boolean);
    }
  }

  const job = await prisma.uploadJob.create({
    data: {
      youtubeAccountId: account.id,
      localFilePath: videoFile.path,
      thumbnailPath: thumbnailFile?.path || null,
      title,
      description,
      tags: parsedTags,
      privacyStatus,
      scheduledAt: scheduledAt ? new Date(scheduledAt) : new Date(),
      status: 'PENDING',
    },
  });

  res.status(201).json({ message: 'Upload job scheduled.', job });
}

export async function deleteUploadJob(req, res) {
  const existing = await prisma.uploadJob.findFirst({
    where: { id: req.params.id, youtubeAccount: { userId: req.user.id } },
  });
  if (!existing) throw new AppError('Upload job not found.', 404);

  await prisma.uploadJob.delete({ where: { id: existing.id } });
  res.json({ message: 'Upload job removed.' });
}

export async function triggerUploadQueue(req, res) {
  const { accountId } = req.body || {};
  if (accountId) {
    const account = await prisma.youTubeAccount.findFirst({
      where: { id: accountId, userId: req.user.id },
    });
    if (!account) throw new AppError('YouTube account not found.', 404);
  }

  const result = await processDueUploadJobs(accountId || null);
  res.json({ message: 'Upload queue processed.', ...result });
}
