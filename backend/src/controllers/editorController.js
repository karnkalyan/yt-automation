import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import { prisma, serializeBigInt } from '../config/db.js';
import { AppError } from '../middlewares/errorHandler.js';
import {
  EDITOR_UPLOAD_DIR,
  probeMediaFile,
  generateThumbnail,
  extractAudioWaveform,
  analyzeMediaIntelligence,
  listSfxLibraryKinds,
  ensureProceduralSfxFile,
} from '../services/editorMediaService.js';
import { renderEditorProject, computeTimelineDuration } from '../services/editorRenderService.js';
import {
  runAutonomousAiVideoEdit,
  enhanceProjectEditorPrompt,
  AI_VIDEO_EDITOR_SKILL_META,
} from '../services/aiVideoEditorSkill.js';
import { EDITOR_STYLE_PRESETS } from '../services/editorStylePresets.js';
import { EDITOR_AE_TEMPLATES, createPopulatedSampleMotionProject } from '../services/editorSampleTemplates.js';
import { logger } from '../utils/logger.js';

const UPLOADS_ROOT = path.resolve(EDITOR_UPLOAD_DIR, '..');
const LIBRARY_VIDEO_EXTS = new Set(['.mp4', '.mov', '.webm', '.mkv', '.m4v', '.avi']);
const LIBRARY_AUDIO_EXTS = new Set(['.mp3', '.wav', '.m4a', '.aac', '.ogg', '.flac', '.opus']);
const LIBRARY_IMAGE_EXTS = new Set(['.png', '.jpg', '.jpeg', '.webp', '.gif', '.svg', '.avif', '.jfif', '.bmp']);

const ASPECT_PRESETS = {
  '16:9': { width: 1920, height: 1080 },
  '9:16': { width: 1080, height: 1920 },
  '1:1': { width: 1080, height: 1080 },
  '4:5': { width: 1080, height: 1350 },
};

function createDefaultTimeline() {
  return {
    tracks: [
      { id: 'track_v1', name: 'Video 1', type: 'video', order: 0, muted: false, solo: false, locked: false, hidden: false },
      { id: 'track_v2', name: 'Video 2', type: 'video', order: 1, muted: false, solo: false, locked: false, hidden: false },
      { id: 'track_t1', name: 'Graphic 1', type: 'text', order: 2, muted: false, solo: false, locked: false, hidden: false },
      { id: 'track_a1', name: 'Audio 1', type: 'audio', order: 3, muted: false, solo: false, locked: false, hidden: false },
      { id: 'track_a2', name: 'Audio 2', type: 'audio', order: 4, muted: false, solo: false, locked: false, hidden: false },
    ],
    clips: [],
    settings: { snapToGrid: true, autoDucking: true, markInSec: null, markOutSec: null },
  };
}

function classifyMediaKind(mimeType = '', fileName = '', explicitKind = '') {
  if (explicitKind && ['VIDEO', 'AUDIO', 'IMAGE', 'SFX', 'LOGO', 'BGM'].includes(explicitKind.toUpperCase())) {
    return explicitKind.toUpperCase();
  }
  const m = String(mimeType).toLowerCase();
  const ext = path.extname(fileName).toLowerCase();
  if (m.startsWith('audio/') || LIBRARY_AUDIO_EXTS.has(ext)) {
    return 'AUDIO';
  }
  if (m.startsWith('image/') || LIBRARY_IMAGE_EXTS.has(ext)) {
    return 'IMAGE';
  }
  return 'VIDEO';
}

export async function listProjects(req, res) {
  const projects = await prisma.videoProject.findMany({
    where: { userId: req.user.id },
    include: {
      _count: { select: { mediaAssets: true, renderJobs: true, aiEdits: true } },
      renderJobs: { orderBy: { createdAt: 'desc' }, take: 1 },
    },
    orderBy: { updatedAt: 'desc' },
  });
  res.json({
    projects: serializeBigInt(projects),
    skill: AI_VIDEO_EDITOR_SKILL_META,
    aeTemplates: EDITOR_AE_TEMPLATES,
  });
}

export async function createProject(req, res) {
  const {
    title = 'Untitled Video Project',
    description = '',
    aspectRatio = '16:9',
    fps = 30,
    width,
    height,
    resolutionQuality = '1080p',
  } = req.body || {};

  const preset = ASPECT_PRESETS[aspectRatio] || ASPECT_PRESETS['16:9'];
  const scaleMul = resolutionQuality === '4k' ? 2 : resolutionQuality === '720p' ? 0.6667 : 1;
  const finalW = Math.round(((Number(width) || preset.width * scaleMul) / 2)) * 2;
  const finalH = Math.round(((Number(height) || preset.height * scaleMul) / 2)) * 2;

  const project = await prisma.videoProject.create({
    data: {
      userId: req.user.id,
      title: String(title).trim().slice(0, 250) || 'Untitled Video Project',
      description: description ? String(description) : null,
      aspectRatio: String(aspectRatio),
      width: Math.max(320, Math.min(3840, finalW)),
      height: Math.max(320, Math.min(3840, finalH)),
      fps: [24, 30, 60].includes(Number(fps)) ? Number(fps) : 30,
      durationSec: 0,
      timelineJson: createDefaultTimeline(),
      status: 'DRAFT',
    },
    include: { mediaAssets: true, renderJobs: true, aiEdits: true },
  });

  res.status(201).json({ project: serializeBigInt(project) });
}

export async function getProject(req, res) {
  const project = await prisma.videoProject.findFirst({
    where: { id: req.params.id, userId: req.user.id },
    include: {
      mediaAssets: { orderBy: { createdAt: 'asc' } },
      renderJobs: { orderBy: { createdAt: 'desc' }, take: 10 },
      aiEdits: { orderBy: { createdAt: 'desc' }, take: 15 },
    },
  });
  if (!project) throw new AppError('Video project not found.', 404);
  res.json({
    project: serializeBigInt(project),
    sfxLibrary: listSfxLibraryKinds(),
    aeTemplates: EDITOR_AE_TEMPLATES,
  });
}

export async function updateProject(req, res) {
  const existing = await prisma.videoProject.findFirst({
    where: { id: req.params.id, userId: req.user.id },
  });
  if (!existing) throw new AppError('Video project not found.', 404);

  const b = req.body || {};
  const nextTimeline = b.timelineJson !== undefined ? b.timelineJson : existing.timelineJson;
  const computedDur =
    b.durationSec !== undefined
      ? Number(b.durationSec)
      : computeTimelineDuration(nextTimeline);

  const updated = await prisma.videoProject.update({
    where: { id: existing.id },
    data: {
      ...(b.title !== undefined ? { title: String(b.title).trim().slice(0, 250) } : {}),
      ...(b.description !== undefined ? { description: String(b.description) } : {}),
      ...(b.aspectRatio !== undefined ? { aspectRatio: String(b.aspectRatio) } : {}),
      ...(b.width !== undefined ? { width: Math.max(320, Math.min(3840, Number(b.width))) } : {}),
      ...(b.height !== undefined ? { height: Math.max(320, Math.min(3840, Number(b.height))) } : {}),
      ...(b.fps !== undefined ? { fps: [24, 30, 60].includes(Number(b.fps)) ? Number(b.fps) : 30 } : {}),
      ...(b.timelineJson !== undefined ? { timelineJson: nextTimeline } : {}),
      durationSec: Math.max(0, Number(computedDur) || 0),
    },
    include: {
      mediaAssets: { orderBy: { createdAt: 'asc' } },
      renderJobs: { orderBy: { createdAt: 'desc' }, take: 5 },
      aiEdits: { orderBy: { createdAt: 'desc' }, take: 10 },
    },
  });

  res.json({ project: serializeBigInt(updated) });
}

export async function duplicateProject(req, res) {
  const existing = await prisma.videoProject.findFirst({
    where: { id: req.params.id, userId: req.user.id },
  });
  if (!existing) throw new AppError('Video project not found.', 404);

  const copy = await prisma.videoProject.create({
    data: {
      userId: req.user.id,
      title: `${existing.title} (Copy)`.slice(0, 250),
      description: existing.description,
      aspectRatio: existing.aspectRatio,
      width: existing.width,
      height: existing.height,
      fps: existing.fps,
      durationSec: existing.durationSec,
      timelineJson: existing.timelineJson,
      thumbnailUrl: existing.thumbnailUrl,
      status: 'DRAFT',
    },
  });
  res.status(201).json({ project: serializeBigInt(copy) });
}

export async function deleteProject(req, res) {
  const existing = await prisma.videoProject.findFirst({
    where: { id: req.params.id, userId: req.user.id },
  });
  if (!existing) throw new AppError('Video project not found.', 404);
  await prisma.videoProject.delete({ where: { id: existing.id } });
  res.json({ deleted: true, id: existing.id });
}

export async function uploadProjectMedia(req, res) {
  const projectId = req.params.id || req.body?.projectId || null;
  if (projectId) {
    const project = await prisma.videoProject.findFirst({
      where: { id: projectId, userId: req.user.id },
    });
    if (!project) throw new AppError('Target project not found.', 404);
  }

  const files = req.files || (req.file ? [req.file] : []);
  if (!files.length) throw new AppError('Please upload at least one media file.', 400);

  const explicitKind = req.body?.kind || '';
  const createdAssets = [];

  for (const file of files) {
    const kind = classifyMediaKind(file.mimetype, file.originalname, explicitKind);
    const filePath = file.path;
    const publicUrl = `/uploads/editor/${path.basename(filePath)}`;

    let meta = { durationSec: kind === 'IMAGE' || kind === 'LOGO' ? 5 : 0, width: 0, height: 0, fps: 30, hasAudio: kind === 'AUDIO' || kind === 'BGM' || kind === 'SFX', sizeBytes: file.size };
    try {
      const probed = await probeMediaFile(filePath);
      meta = {
        ...probed,
        durationSec:
          kind === 'IMAGE' || kind === 'LOGO'
            ? 5
            : Math.max(0.1, Number(probed.durationSec || 0)),
      };
    } catch (err) {
      logger.warn(`ffprobe fallback for ${file.originalname}: ${err.message}`);
    }

    let thumbnailUrl = kind === 'IMAGE' || kind === 'LOGO' ? publicUrl : null;
    if (kind === 'VIDEO') {
      const thumb = await generateThumbnail(
        filePath,
        `asset_${Date.now()}_${crypto.randomBytes(3).toString('hex')}.jpg`,
        Math.min(1.0, (meta.durationSec || 1) * 0.25)
      );
      if (thumb) thumbnailUrl = thumb.publicUrl;
    }

    let waveformJson = null;
    if (meta.hasAudio || kind === 'AUDIO' || kind === 'BGM' || kind === 'SFX') {
      waveformJson = await extractAudioWaveform(filePath, 72);
    }

    const asset = await prisma.mediaAsset.create({
      data: {
        userId: req.user.id,
        projectId,
        name: file.originalname.slice(0, 250),
        kind,
        mimeType: file.mimetype || 'application/octet-stream',
        filePath,
        publicUrl,
        thumbnailUrl,
        durationSec: Number(meta.durationSec || 0),
        width: Number(meta.width || 0),
        height: Number(meta.height || 0),
        fps: Number(meta.fps || 30),
        sizeBytes: BigInt(meta.sizeBytes || file.size || 0),
        hasAudio: Boolean(meta.hasAudio),
        waveformJson,
      },
    });
    createdAssets.push(asset);
  }

  // Update project thumbnail if not yet set
  if (projectId && createdAssets.some((a) => a.thumbnailUrl)) {
    const firstThumb = createdAssets.find((a) => a.thumbnailUrl)?.thumbnailUrl;
    await prisma.videoProject.updateMany({
      where: { id: projectId, userId: req.user.id, thumbnailUrl: null },
      data: { thumbnailUrl: firstThumb },
    });
  }

  res.status(201).json({ assets: serializeBigInt(createdAssets) });
}

export async function listMediaAssets(req, res) {
  const { projectId } = req.query;
  const assets = await prisma.mediaAsset.findMany({
    where: {
      userId: req.user.id,
      ...(projectId ? { projectId: String(projectId) } : {}),
    },
    orderBy: { createdAt: 'desc' },
  });
  res.json({ assets: serializeBigInt(assets), sfxLibrary: listSfxLibraryKinds() });
}

export async function deleteMediaAsset(req, res) {
  const asset = await prisma.mediaAsset.findFirst({
    where: { id: req.params.assetId, userId: req.user.id },
  });
  if (!asset) throw new AppError('Media asset not found.', 404);
  if (asset.filePath && fs.existsSync(asset.filePath)) {
    try { fs.unlinkSync(asset.filePath); } catch { /* ignore */ }
  }
  await prisma.mediaAsset.delete({ where: { id: asset.id } });
  res.json({ deleted: true, id: asset.id });
}

export async function analyzeMediaAsset(req, res) {
  const asset = await prisma.mediaAsset.findFirst({
    where: { id: req.params.assetId, userId: req.user.id },
  });
  if (!asset) throw new AppError('Media asset not found.', 404);

  const analysis = await analyzeMediaIntelligence(asset.filePath, {
    durationSec: asset.durationSec,
    width: asset.width,
    height: asset.height,
    fps: asset.fps,
    hasAudio: asset.hasAudio,
    hasVideo: asset.kind === 'VIDEO' || asset.kind === 'IMAGE',
  });

  const updated = await prisma.mediaAsset.update({
    where: { id: asset.id },
    data: { analysisJson: analysis },
  });
  res.json({ asset: serializeBigInt(updated), analysis });
}

export async function listSfxLibrary(_req, res) {
  const items = listSfxLibraryKinds();
  // Ensure all procedural WAV files exist so users can preview them immediately in browser
  await Promise.all(items.map((item) => ensureProceduralSfxFile(item.id)));
  res.json({ sfx: items });
}

export async function listEditorStylePresets(_req, res) {
  res.json({
    presets: EDITOR_STYLE_PRESETS.map((p) => ({
      id: p.id,
      label: p.label,
      shortDesc: p.shortDesc,
      badge: p.badge,
      defaultPromptHint: p.defaultPromptHint,
    })),
  });
}

export async function enhanceEditorPrompt(req, res) {
  const { prompt = '', stylePresetId = '' } = req.body || {};
  const result = await enhanceProjectEditorPrompt({
    projectId: req.params.id,
    userId: req.user.id,
    prompt: String(prompt || ''),
    stylePresetId: String(stylePresetId || ''),
  });
  res.json(result);
}

export async function triggerAiAutoEdit(req, res) {
  const { prompt, stylePresetId = '' } = req.body || {};
  const result = await runAutonomousAiVideoEdit({
    projectId: req.params.id,
    userId: req.user.id,
    stylePresetId: String(stylePresetId || ''),
    prompt:
      prompt && String(prompt).trim()
        ? String(prompt).trim()
        : 'Create a tight, engaging edit honoring my audio track, transitions, subtle SFX, color grading, and pacing.',
  });

  res.json({
    project: serializeBigInt(result.project),
    historyEntry: serializeBigInt(result.historyEntry),
    analysisSummary: result.analysisSummary,
    changesSummary: result.changesSummary,
  });
}

export async function generateAutoCaptions(req, res) {
  const project = await prisma.videoProject.findFirst({
    where: { id: req.params.id, userId: req.user.id },
    include: { mediaAssets: true },
  });
  if (!project) throw new AppError('Video project not found.', 404);

  const timeline = project.timelineJson || createDefaultTimeline();
  const tracks = Array.isArray(timeline.tracks) ? [...timeline.tracks] : [];
  const clips = Array.isArray(timeline.clips) ? [...timeline.clips] : [];

  let capTrack = tracks.find((t) => t.type === 'text');
  if (!capTrack) {
    capTrack = { id: 'track_t1', name: 'Kinetic Captions', type: 'text', order: tracks.length, muted: false, solo: false, locked: false, hidden: false };
    tracks.push(capTrack);
  }

  const assetMap = new Map(project.mediaAssets.map((a) => [a.id, a]));
  const videoAndAudioClips = clips.filter((c) => c.assetId && assetMap.has(c.assetId));

  // Remove old auto-generated captions before inserting fresh synced ones
  const nonCaptionClips = clips.filter((c) => c.kind !== 'CAPTION');
  const newCaptions = [];

  for (const clip of videoAndAudioClips) {
    let asset = assetMap.get(clip.assetId);
    if (!asset?.hasAudio) continue;
    let analysis = asset.analysisJson;
    if (!analysis || !analysis.analyzedAt) {
      analysis = await analyzeMediaIntelligence(asset.filePath, {
        durationSec: asset.durationSec,
        hasAudio: asset.hasAudio,
        hasVideo: asset.kind === 'VIDEO',
      });
      await prisma.mediaAsset.update({ where: { id: asset.id }, data: { analysisJson: analysis } });
      asset = { ...asset, analysisJson: analysis };
      assetMap.set(asset.id, asset);
    }

    const words = Array.isArray(analysis.words) ? analysis.words : [];
    const inSec = Number(clip.inSec || 0);
    const outSec = Number(clip.outSec || inSec + (clip.durationSec || 2));
    const speed = Math.max(0.25, Number(clip.speed || 1));
    const segWords = words.filter((w) => w.end > inSec && w.start < outSec);

    for (let i = 0; i < segWords.length; i += 3) {
      const chunk = segWords.slice(i, i + 3);
      const relStart = Math.max(0, (chunk[0].start - inSec) / speed);
      const relEnd = Math.max(relStart + 0.3, (chunk[chunk.length - 1].end - inSec) / speed);
      const dur = Math.min(clip.durationSec - relStart, Math.max(0.3, relEnd - relStart));
      if (dur < 0.15) continue;
      newCaptions.push({
        id: `cap_${crypto.randomBytes(4).toString('hex')}`,
        trackId: capTrack.id,
        kind: 'CAPTION',
        name: chunk.map((w) => w.word).join(' '),
        text: chunk.map((w) => w.word).join(' '),
        startSec: Math.round(((Number(clip.startSec) || 0) + relStart) * 100) / 100,
        durationSec: Math.round(dur * 100) / 100,
        textStyle: {
          fontFamily: 'Arial',
          fontSize: 58,
          color: '#FFFFFF',
          strokeColor: '#12081A',
          bgColor: '#2B0D3A',
          bgOpacity: 0.78,
          posX: 50,
          posY: 82,
          animation: 'pop',
        },
      });
    }
  }

  const nextTimeline = { ...timeline, tracks, clips: [...nonCaptionClips, ...newCaptions] };
  const updated = await prisma.videoProject.update({
    where: { id: project.id },
    data: { timelineJson: nextTimeline },
  });

  res.json({
    project: serializeBigInt(updated),
    captionsGenerated: newCaptions.length,
  });
}

export async function startProjectRender(req, res) {
  const project = await prisma.videoProject.findFirst({
    where: { id: req.params.id, userId: req.user.id },
  });
  if (!project) throw new AppError('Video project not found.', 404);

  const clips = project.timelineJson?.clips || [];
  if (!clips.length) {
    throw new AppError('Add at least one clip to the timeline before exporting.', 400);
  }

  const renderJob = await prisma.renderJob.create({
    data: {
      userId: req.user.id,
      projectId: project.id,
      status: 'QUEUED',
      progressPct: 0,
      stageMessage: 'Queued for HD video export...',
      outputFormat: 'mp4',
      resolution: `${project.width}x${project.height}`,
      fps: project.fps,
    },
  });

  const reqIn = req.body?.markInSec ?? project.timelineJson?.settings?.markInSec ?? null;
  const reqOut = req.body?.markOutSec ?? project.timelineJson?.settings?.markOutSec ?? null;

  // Run non-blocking FFmpeg render in background so UI polls live progress cleanly
  setImmediate(() => {
    renderEditorProject({
      renderJobId: renderJob.id,
      projectId: project.id,
      userId: req.user.id,
      markInSec: reqIn,
      markOutSec: reqOut,
    }).catch((err) => {
      logger.error(`Background render ${renderJob.id} failed`, err.message);
    });
  });

  res.status(202).json({ renderJob: serializeBigInt(renderJob) });
}

export async function listLibraryMedia(req, res) {
  const projectId = req.query.projectId ? String(req.query.projectId) : null;
  const existingUrls = new Set();
  if (projectId) {
    const existing = await prisma.mediaAsset.findMany({
      where: { userId: req.user.id, projectId },
      select: { publicUrl: true, filePath: true },
    });
    for (const a of existing) {
      if (a.publicUrl) existingUrls.add(a.publicUrl);
      if (a.filePath) existingUrls.add(path.resolve(a.filePath));
    }
  }

  const found = [];
  const walk = (dir) => {
    if (!fs.existsSync(dir)) return;
    let entries = [];
    try {
      entries = fs.readdirSync(dir, { withFileTypes: true });
    } catch {
      return;
    }
    for (const entry of entries) {
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) {
        if (entry.name.startsWith('hf-') || entry.name === 'skill-previews' || entry.name === 'sfx') continue;
        walk(full);
        continue;
      }
      const ext = path.extname(entry.name).toLowerCase();
      const isVid = LIBRARY_VIDEO_EXTS.has(ext);
      const isAud = LIBRARY_AUDIO_EXTS.has(ext);
      const isImg = LIBRARY_IMAGE_EXTS.has(ext);
      if (!isVid && !isAud && !isImg) continue;
      if (/^asset_\d+_|^export_/.test(entry.name) && full.includes(`${path.sep}thumbnails${path.sep}`)) continue;

      let stat;
      try {
        stat = fs.statSync(full);
      } catch {
        continue;
      }
      if (!stat.size) continue;

      const relPath = path.relative(UPLOADS_ROOT, full).split(path.sep).join('/');
      const publicUrl = `/uploads/${relPath}`;
      const folder = relPath.split('/')[0] || 'uploads';
      const kind = isVid ? 'VIDEO' : isAud ? 'AUDIO' : 'IMAGE';
      found.push({
        relPath,
        name: entry.name,
        kind,
        folder,
        publicUrl,
        thumbnailUrl: isImg ? publicUrl : null,
        sizeBytes: stat.size,
        sizeMB: Number((stat.size / (1024 * 1024)).toFixed(2)),
        updatedAt: stat.mtime.toISOString(),
        alreadyInProject: existingUrls.has(publicUrl) || existingUrls.has(path.resolve(full)),
      });
    }
  };

  walk(UPLOADS_ROOT);
  found.sort((a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime());

  res.json({
    total: found.length,
    items: found,
  });
}

export async function importLibraryMedia(req, res) {
  const projectId = req.params.id;
  const project = await prisma.videoProject.findFirst({
    where: { id: projectId, userId: req.user.id },
  });
  if (!project) throw new AppError('Target project not found.', 404);

  const { relPaths = [], importAll = false } = req.body || {};

  let targets = [];
  if (importAll) {
    const walk = (dir) => {
      if (!fs.existsSync(dir)) return;
      for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
        const full = path.join(dir, entry.name);
        if (entry.isDirectory()) {
          if (entry.name.startsWith('hf-') || entry.name === 'skill-previews' || entry.name === 'sfx') continue;
          walk(full);
          continue;
        }
        const ext = path.extname(entry.name).toLowerCase();
        if (!LIBRARY_VIDEO_EXTS.has(ext) && !LIBRARY_AUDIO_EXTS.has(ext) && !LIBRARY_IMAGE_EXTS.has(ext)) continue;
        if (/^asset_\d+_|^export_/.test(entry.name) && full.includes(`${path.sep}thumbnails${path.sep}`)) continue;
        targets.push(path.relative(UPLOADS_ROOT, full).split(path.sep).join('/'));
      }
    };
    walk(UPLOADS_ROOT);
  } else if (Array.isArray(relPaths)) {
    targets = relPaths.filter((p) => typeof p === 'string' && p.trim());
  }

  if (!targets.length) throw new AppError('No media files selected to import.', 400);

  const existing = await prisma.mediaAsset.findMany({
    where: { userId: req.user.id, projectId },
    select: { publicUrl: true, filePath: true },
  });
  const existingSet = new Set([
    ...existing.map((e) => e.publicUrl).filter(Boolean),
    ...existing.map((e) => (e.filePath ? path.resolve(e.filePath) : null)).filter(Boolean),
  ]);

  const createdAssets = [];
  let skipped = 0;

  for (const relPath of targets.slice(0, 80)) {
    const absPath = path.resolve(UPLOADS_ROOT, relPath);
    if (!absPath.startsWith(UPLOADS_ROOT + path.sep) || !fs.existsSync(absPath)) continue;
    const normalizedRel = path.relative(UPLOADS_ROOT, absPath).split(path.sep).join('/');
    const publicUrl = `/uploads/${normalizedRel}`;
    if (existingSet.has(publicUrl) || existingSet.has(absPath)) {
      skipped++;
      continue;
    }

    const fileName = path.basename(absPath);
    const ext = path.extname(fileName).toLowerCase();
    const kind = classifyMediaKind('', fileName, '');
    const stat = fs.statSync(absPath);

    let meta = {
      durationSec: kind === 'IMAGE' ? 5 : 4,
      width: 0,
      height: 0,
      fps: 30,
      hasAudio: kind === 'AUDIO',
      sizeBytes: stat.size,
    };
    try {
      const probed = await probeMediaFile(absPath);
      meta = {
        ...probed,
        durationSec: kind === 'IMAGE' ? 5 : Math.max(0.2, Number(probed.durationSec || 4)),
      };
    } catch (err) {
      logger.warn(`ffprobe fallback on library import ${fileName}: ${err.message}`);
    }

    let thumbnailUrl = kind === 'IMAGE' ? publicUrl : null;
    if (kind === 'VIDEO') {
      const thumb = await generateThumbnail(
        absPath,
        `asset_${Date.now()}_${crypto.randomBytes(3).toString('hex')}.jpg`,
        Math.min(1.0, (meta.durationSec || 1) * 0.25)
      );
      if (thumb) thumbnailUrl = thumb.publicUrl;
    }

    let waveformJson = null;
    if (meta.hasAudio || kind === 'AUDIO') {
      waveformJson = await extractAudioWaveform(absPath, 72);
    }

    const mimeType =
      kind === 'VIDEO'
        ? `video/${ext.replace('.', '') || 'mp4'}`
        : kind === 'AUDIO'
          ? `audio/${ext.replace('.', '') || 'mpeg'}`
          : `image/${ext.replace('.', '') || 'jpeg'}`;

    const asset = await prisma.mediaAsset.create({
      data: {
        userId: req.user.id,
        projectId,
        name: fileName.slice(0, 250),
        kind,
        mimeType,
        filePath: absPath,
        publicUrl,
        thumbnailUrl,
        durationSec: Number(meta.durationSec || 0),
        width: Number(meta.width || 0),
        height: Number(meta.height || 0),
        fps: Number(meta.fps || 30),
        sizeBytes: BigInt(meta.sizeBytes || stat.size || 0),
        hasAudio: Boolean(meta.hasAudio),
        waveformJson,
      },
    });
    existingSet.add(publicUrl);
    createdAssets.push(asset);
  }

  if (createdAssets.some((a) => a.thumbnailUrl)) {
    const firstThumb = createdAssets.find((a) => a.thumbnailUrl)?.thumbnailUrl;
    await prisma.videoProject.updateMany({
      where: { id: projectId, userId: req.user.id, thumbnailUrl: null },
      data: { thumbnailUrl: firstThumb },
    });
  }

  res.status(201).json({
    assets: serializeBigInt(createdAssets),
    importedCount: createdAssets.length,
    skippedCount: skipped,
  });
}

export async function createSampleMotionProject(req, res) {
  const templateId = String(req.body?.templateId || 'kinetic_typography_ae');
  const { project, template } = await createPopulatedSampleMotionProject({
    prisma,
    userId: req.user.id,
    templateId,
  });

  res.status(201).json({ project: serializeBigInt(project), template });
}

export async function getRenderJobStatus(req, res) {
  const job = await prisma.renderJob.findFirst({
    where: { id: req.params.jobId, userId: req.user.id },
    include: { project: { select: { id: true, title: true, aspectRatio: true, width: true, height: true, durationSec: true } } },
  });
  if (!job) throw new AppError('Render job not found.', 404);
  res.json({ renderJob: serializeBigInt(job) });
}

export function getEditorUploadDir() {
  return EDITOR_UPLOAD_DIR;
}
