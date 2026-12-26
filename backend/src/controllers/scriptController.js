import { prisma, serializeBigInt } from '../config/db.js';
import { AppError } from '../middlewares/errorHandler.js';

export async function listSavedScripts(req, res) {
  const { search = '', status = 'ALL', accountId = '', platform = 'ALL' } = req.query;
  const where = {
    userId: req.user.id,
    ...(status && status !== 'ALL' ? { status: String(status).toUpperCase() } : {}),
    ...(accountId ? { youtubeAccountId: String(accountId) } : {}),
    ...(platform && platform !== 'ALL' ? { platform: String(platform).toUpperCase() } : {}),
    ...(search
      ? {
          OR: [
            { title: { contains: String(search) } },
            { topic: { contains: String(search) } },
          ],
        }
      : {}),
  };

  const scripts = await prisma.savedScript.findMany({
    where,
    orderBy: { updatedAt: 'desc' },
  });

  res.json({ scripts: serializeBigInt(scripts) });
}

export async function getSavedScript(req, res) {
  const script = await prisma.savedScript.findFirst({
    where: { id: req.params.id, userId: req.user.id },
  });
  if (!script) throw new AppError('Saved script not found.', 404);
  res.json({ script: serializeBigInt(script) });
}

export async function createSavedScript(req, res) {
  const {
    youtubeAccountId,
    channelTitle,
    platform = 'YOUTUBE',
    title,
    topic,
    format = '16:9',
    duration = '2m 30s',
    hookScore = 88,
    status = 'DRAFT',
    hooks = [],
    scriptText = '',
    scenes = [],
    flowPrompt = '',
    tags = [],
    description = '',
  } = req.body || {};

  if (!title && !topic) {
    throw new AppError('Script title or topic is required.', 400);
  }

  let resolvedChannelTitle = channelTitle || null;
  if (youtubeAccountId && !resolvedChannelTitle) {
    const acc = await prisma.youTubeAccount.findFirst({
      where: { id: String(youtubeAccountId), userId: req.user.id },
      select: { channelTitle: true },
    });
    if (acc) resolvedChannelTitle = acc.channelTitle;
  }

  const created = await prisma.savedScript.create({
    data: {
      userId: req.user.id,
      youtubeAccountId: youtubeAccountId ? String(youtubeAccountId) : null,
      channelTitle: resolvedChannelTitle,
      platform: String(platform || 'YOUTUBE').toUpperCase(),
      title: String(title || topic).slice(0, 490),
      topic: String(topic || title),
      format: String(format || '16:9'),
      duration: String(duration || '2m 30s'),
      hookScore: Math.max(1, Math.min(100, Number(hookScore) || 85)),
      status: String(status || 'DRAFT').toUpperCase(),
      hooks: Array.isArray(hooks) ? hooks : [],
      scriptText: String(scriptText || ''),
      scenes: Array.isArray(scenes) ? scenes : [],
      flowPrompt: flowPrompt ? String(flowPrompt) : null,
      tags: Array.isArray(tags) ? tags : [],
      description: description ? String(description) : null,
    },
  });

  res.status(201).json({ script: serializeBigInt(created) });
}

export async function updateSavedScript(req, res) {
  const existing = await prisma.savedScript.findFirst({
    where: { id: req.params.id, userId: req.user.id },
  });
  if (!existing) throw new AppError('Saved script not found.', 404);

  const b = req.body || {};
  const updated = await prisma.savedScript.update({
    where: { id: existing.id },
    data: {
      ...(b.title !== undefined ? { title: String(b.title).slice(0, 490) } : {}),
      ...(b.topic !== undefined ? { topic: String(b.topic) } : {}),
      ...(b.format !== undefined ? { format: String(b.format) } : {}),
      ...(b.duration !== undefined ? { duration: String(b.duration) } : {}),
      ...(b.hookScore !== undefined ? { hookScore: Math.max(1, Math.min(100, Number(b.hookScore) || 85)) } : {}),
      ...(b.status !== undefined ? { status: String(b.status).toUpperCase() } : {}),
      ...(b.hooks !== undefined ? { hooks: b.hooks } : {}),
      ...(b.scriptText !== undefined ? { scriptText: String(b.scriptText) } : {}),
      ...(b.scenes !== undefined ? { scenes: b.scenes } : {}),
      ...(b.flowPrompt !== undefined ? { flowPrompt: String(b.flowPrompt) } : {}),
      ...(b.tags !== undefined ? { tags: b.tags } : {}),
      ...(b.description !== undefined ? { description: String(b.description) } : {}),
    },
  });

  res.json({ script: serializeBigInt(updated) });
}

export async function duplicateSavedScript(req, res) {
  const existing = await prisma.savedScript.findFirst({
    where: { id: req.params.id, userId: req.user.id },
  });
  if (!existing) throw new AppError('Saved script not found.', 404);

  const copy = await prisma.savedScript.create({
    data: {
      userId: req.user.id,
      youtubeAccountId: existing.youtubeAccountId,
      channelTitle: existing.channelTitle,
      platform: existing.platform,
      title: `${existing.title} (Copy)`.slice(0, 490),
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

  res.status(201).json({ script: serializeBigInt(copy) });
}

export async function deleteSavedScript(req, res) {
  const existing = await prisma.savedScript.findFirst({
    where: { id: req.params.id, userId: req.user.id },
  });
  if (!existing) throw new AppError('Saved script not found.', 404);

  await prisma.savedScript.delete({ where: { id: existing.id } });
  res.json({ message: 'Script deleted.', id: existing.id });
}
