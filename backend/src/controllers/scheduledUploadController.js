import path from 'path';
import { prisma, serializeBigInt } from '../config/db.js';
import { AppError } from '../middlewares/errorHandler.js';
import {
  autoFillVideoMetadata,
  createScheduledUploads,
  executeScheduledUpload,
  processDueScheduledUploads,
  SCHEDULED_UPLOADS_DIR,
} from '../services/smartUploaderService.js';

export async function handleAutoFillMetadata(req, res) {
  const file = req.file || null;
  const { mediaUrl, projectId, renderJobId, userTitle, regenerateField } = req.body || {};

  const result = await autoFillVideoMetadata({
    userId: req.user.id,
    filePath: file?.path || null,
    mediaUrl: mediaUrl || (file ? `/uploads/scheduled/${path.basename(file.path)}` : null),
    projectId: projectId || null,
    renderJobId: renderJobId || null,
    userTitle: userTitle || file?.originalname || '',
    regenerateField: regenerateField || 'all',
  });

  res.json({
    ...result,
    uploadedFileUrl: file ? `/uploads/scheduled/${path.basename(file.path)}` : mediaUrl || null,
    uploadedFilePath: file?.path || null,
  });
}

export async function handleCreateScheduledUploads(req, res) {
  const mediaFile = req.files?.media?.[0] || null;
  const thumbFile = req.files?.thumbnail?.[0] || null;

  let body = req.body || {};
  let targets = body.targets;
  if (typeof targets === 'string') {
    try {
      targets = JSON.parse(targets);
    } catch {
      throw new AppError('Invalid targets JSON payload.', 400);
    }
  }

  if (!Array.isArray(targets) || targets.length === 0) {
    throw new AppError('Select at least one target platform and account.', 400);
  }

  const mediaUrl = mediaFile
    ? `/uploads/scheduled/${path.basename(mediaFile.path)}`
    : body.mediaUrl || null;
  const thumbnailUrl = thumbFile
    ? `/uploads/scheduled/${path.basename(thumbFile.path)}`
    : body.thumbnailUrl || null;

  const result = await createScheduledUploads({
    userId: req.user.id,
    targets,
    mediaPath: mediaFile?.path || null,
    mediaUrl,
    thumbnailPath: thumbFile?.path || null,
    thumbnailUrl,
    mediaType: body.mediaType || 'VIDEO',
    projectId: body.projectId || null,
    renderJobId: body.renderJobId || null,
    publishNow: body.publishNow === true || body.publishNow === 'true',
    defaultScheduledAt: body.scheduledAt || null,
    defaultTimezone: body.timezone || 'UTC',
  });

  res.status(201).json(serializeBigInt(result));
}

export async function handleListScheduledUploads(req, res) {
  const { status = 'ALL', platform = 'ALL', search = '' } = req.query;
  const where = {
    userId: req.user.id,
    ...(status && status !== 'ALL' ? { status: String(status).toLowerCase() } : {}),
    ...(platform && platform !== 'ALL' ? { platform: String(platform).toUpperCase() } : {}),
    ...(search
      ? {
          OR: [
            { title: { contains: String(search) } },
            { accountName: { contains: String(search) } },
          ],
        }
      : {}),
  };

  const uploads = await prisma.scheduledUpload.findMany({
    where,
    orderBy: [{ scheduledAt: 'asc' }, { createdAt: 'desc' }],
    take: 200,
  });

  res.json({ uploads: serializeBigInt(uploads) });
}

export async function handleUpdateScheduledUpload(req, res) {
  const existing = await prisma.scheduledUpload.findFirst({
    where: { id: req.params.id, userId: req.user.id },
  });
  if (!existing) throw new AppError('Scheduled upload not found.', 404);
  if (existing.status === 'published') {
    throw new AppError('Published uploads cannot be rescheduled.', 400);
  }

  const b = req.body || {};
  const updated = await prisma.scheduledUpload.update({
    where: { id: existing.id },
    data: {
      ...(b.title !== undefined ? { title: String(b.title).slice(0, 490) } : {}),
      ...(b.description !== undefined ? { description: String(b.description) } : {}),
      ...(b.tags !== undefined ? { tagsJson: Array.isArray(b.tags) ? b.tags : [] } : {}),
      ...(b.hashtags !== undefined ? { hashtagsJson: Array.isArray(b.hashtags) ? b.hashtags : [] } : {}),
      ...(b.visibility !== undefined ? { visibility: String(b.visibility).toLowerCase() } : {}),
      ...(b.category !== undefined ? { category: String(b.category) } : {}),
      ...(b.timezone !== undefined ? { timezone: String(b.timezone) } : {}),
      ...(b.platformOptions !== undefined ? { platformOptionsJson: b.platformOptions } : {}),
      ...(b.scheduledAt !== undefined ? { scheduledAt: new Date(b.scheduledAt), status: 'scheduled' } : {}),
    },
  });

  res.json({ upload: serializeBigInt(updated) });
}

export async function handlePublishScheduledNow(req, res) {
  const existing = await prisma.scheduledUpload.findFirst({
    where: { id: req.params.id, userId: req.user.id },
  });
  if (!existing) throw new AppError('Scheduled upload not found.', 404);
  const result = await executeScheduledUpload(existing.id);
  res.json({ upload: serializeBigInt(result) });
}

export async function handleCancelScheduledUpload(req, res) {
  const existing = await prisma.scheduledUpload.findFirst({
    where: { id: req.params.id, userId: req.user.id },
  });
  if (!existing) throw new AppError('Scheduled upload not found.', 404);
  const updated = await prisma.scheduledUpload.update({
    where: { id: existing.id },
    data: { status: 'cancelled' },
  });
  res.json({ upload: serializeBigInt(updated) });
}

export async function handleDeleteScheduledUpload(req, res) {
  const existing = await prisma.scheduledUpload.findFirst({
    where: { id: req.params.id, userId: req.user.id },
  });
  if (!existing) throw new AppError('Scheduled upload not found.', 404);
  await prisma.scheduledUpload.delete({ where: { id: existing.id } });
  res.json({ deleted: true, id: existing.id });
}

export async function handleProcessDueScheduledUploads(_req, res) {
  const summary = await processDueScheduledUploads();
  res.json(summary);
}

export function getScheduledUploadsDir() {
  return SCHEDULED_UPLOADS_DIR;
}
