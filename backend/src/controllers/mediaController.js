import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI } from '@google/genai';
import { env } from '../config/env.js';
import { AppError } from '../middlewares/errorHandler.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const uploadsRoot = path.resolve(__dirname, '../../uploads');

const VIDEO_EXTS = new Set(['.mp4', '.mov', '.webm', '.mkv']);
const IMAGE_EXTS = new Set(['.jpg', '.jpeg', '.png', '.webp', '.gif', '.svg']);

function classifyFile(relPosixPath, ext) {
  const lower = relPosixPath.toLowerCase();
  if (VIDEO_EXTS.has(ext)) {
    if (lower.startsWith('shorts/hyperframes-')) return 'MOTION_VIDEO';
    if (lower.startsWith('shorts/short-') || lower.startsWith('shorts/clip-')) return 'SHORT_CLIP';
    return 'VIDEO';
  }
  if (IMAGE_EXTS.has(ext)) {
    if (lower.includes('banner')) return 'BANNER';
    if (lower.startsWith('shorts/thumb-') || lower.includes('thumb')) return 'THUMBNAIL';
    return 'UPLOADED_IMAGE';
  }
  return 'OTHER';
}

function scanUploadsDir(dir, baseDir, out = []) {
  if (!fs.existsSync(dir)) return out;
  const entries = fs.readdirSync(dir, { withFileTypes: true });
  for (const entry of entries) {
    // Skip temporary active HyperFrames build directories (hf-*)
    if (entry.isDirectory()) {
      if (entry.name.startsWith('hf-')) continue;
      scanUploadsDir(path.join(dir, entry.name), baseDir, out);
      continue;
    }
    const ext = path.extname(entry.name).toLowerCase();
    if (!VIDEO_EXTS.has(ext) && !IMAGE_EXTS.has(ext)) continue;

    const absPath = path.join(dir, entry.name);
    let stat;
    try {
      stat = fs.statSync(absPath);
    } catch {
      continue;
    }
    const relPath = path.relative(baseDir, absPath).split(path.sep).join('/');
    const category = classifyFile(relPath, ext);
    const kind = VIDEO_EXTS.has(ext) ? 'VIDEO' : 'IMAGE';

    // Try pairing generated video with its extracted poster thumbnail if present
    let posterUrl = null;
    if (kind === 'VIDEO') {
      const folder = path.posix.dirname(relPath);
      if (folder === 'shorts' && fs.existsSync(path.join(uploadsRoot, 'shorts', 'render-jobs.json'))) {
        // Attach matched thumbnail later via job index map
      }
    }

    out.push({
      id: Buffer.from(relPath).toString('base64url'),
      fileName: entry.name,
      relPath,
      url: `/uploads/${relPath}`,
      kind,
      category,
      ext: ext.replace('.', '').toUpperCase(),
      sizeBytes: stat.size,
      sizeMB: Number((stat.size / (1024 * 1024)).toFixed(2)),
      createdAt: stat.birthtime.toISOString(),
      updatedAt: stat.mtime.toISOString(),
      posterUrl,
    });
  }
  return out;
}

function loadJobPosterMap() {
  const map = new Map();
  try {
    const jobsPath = path.join(uploadsRoot, 'shorts', 'render-jobs.json');
    if (!fs.existsSync(jobsPath)) return map;
    const jobs = JSON.parse(fs.readFileSync(jobsPath, 'utf8'));
    if (!Array.isArray(jobs)) return map;

    for (const j of jobs) {
      // 1. Motion Graphics videos
      const motionFile = j?.result?.video?.fileName;
      if (motionFile) {
        map.set(motionFile, {
          posterUrl: j?.thumbnailUrl || null,
          title: j?.result?.metadata?.title || j?.promptPreview || motionFile,
          description: j?.result?.metadata?.description || '',
          tags: Array.isArray(j?.result?.metadata?.tags) ? j.result.metadata.tags : [],
          skill: j?.detectedSkill?.skillShortName || j?.theme || null,
          resolution: j?.result?.video?.resolution || null,
          durationSeconds: j?.result?.video?.durationSeconds || j?.durationSec || null,
        });
      }

      // 2. Single Short Cut jobs (short-XXXX.mp4)
      const shortFile = j?.result?.short?.fileName;
      if (shortFile) {
        map.set(shortFile, {
          posterUrl: j?.thumbnailUrl || null,
          title: j?.result?.metadata?.title || j?.promptPreview || shortFile,
          description: j?.result?.metadata?.description || '',
          tags: Array.isArray(j?.result?.metadata?.tags) ? j.result.metadata.tags : [],
          skill: j?.detectedSkill?.skillShortName || 'Quick Trim',
          resolution: j?.result?.short?.resolution || '1080x1920',
          durationSeconds: j?.result?.short?.durationSeconds || j?.durationSec || null,
        });
      }

      // 3. Multi-Clip jobs (clips[])
      if (Array.isArray(j?.result?.clips)) {
        for (const clip of j.result.clips) {
          if (!clip?.fileName) continue;
          map.set(clip.fileName, {
            posterUrl: j?.thumbnailUrl || null,
            title: clip.title || clip.fileName,
            description: clip.description || '',
            tags: Array.isArray(clip.tags) ? clip.tags : [],
            skill: `Viral Clip #${clip.clipIndex || ''}`.trim(),
            resolution: clip.resolution || '1080x1920',
            durationSeconds: clip.durationSeconds || null,
          });
        }
      }
    }
  } catch {
    // ignore corrupted store
  }
  return map;
}

export async function listAllMedia(req, res) {
  const categoryFilter = String(req.query.category || 'ALL').toUpperCase();
  const q = String(req.query.q || '').trim().toLowerCase();

  const items = scanUploadsDir(uploadsRoot, uploadsRoot);
  const jobMap = loadJobPosterMap();

  const enriched = items
    .map((item) => {
      const meta = jobMap.get(item.fileName);
      if (meta) {
        return {
          ...item,
          posterUrl: meta.posterUrl || item.posterUrl,
          title: meta.title || item.fileName,
          description: meta.description || '',
          tags: Array.isArray(meta.tags) ? meta.tags : [],
          skill: meta.skill || null,
          resolution: meta.resolution || null,
          durationSeconds: meta.durationSeconds || null,
        };
      }
      return {
        ...item,
        title: item.fileName,
        description: '',
        tags: [],
      };
    })
    .sort((a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime());

  const stats = {
    totalFiles: enriched.length,
    videos: enriched.filter((i) => i.kind === 'VIDEO').length,
    motionVideos: enriched.filter((i) => i.category === 'MOTION_VIDEO').length,
    shorts: enriched.filter((i) => i.category === 'SHORT_CLIP').length,
    thumbnails: enriched.filter((i) => i.category === 'THUMBNAIL').length,
    banners: enriched.filter((i) => i.category === 'BANNER').length,
    images: enriched.filter((i) => i.category === 'UPLOADED_IMAGE').length,
    totalSizeMB: Number(enriched.reduce((sum, i) => sum + i.sizeMB, 0).toFixed(2)),
  };

  const filtered = enriched.filter((item) => {
    if (categoryFilter === 'VIDEO' && item.kind !== 'VIDEO') return false;
    if (categoryFilter === 'IMAGE' && item.kind !== 'IMAGE') return false;
    if (
      ['MOTION_VIDEO', 'SHORT_CLIP', 'THUMBNAIL', 'BANNER', 'UPLOADED_IMAGE'].includes(categoryFilter) &&
      item.category !== categoryFilter
    ) {
      return false;
    }
    if (q) {
      const hay = `${item.title} ${item.fileName} ${item.skill || ''} ${item.category}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });

  res.json({ stats, items: filtered });
}

export async function deleteMediaFile(req, res) {
  const { relPath } = req.body || {};
  if (!relPath || typeof relPath !== 'string') {
    throw new AppError('relPath is required.', 400);
  }
  const safeAbs = path.resolve(uploadsRoot, relPath);
  if (!safeAbs.startsWith(uploadsRoot + path.sep)) {
    throw new AppError('Invalid file path.', 403);
  }
  if (!fs.existsSync(safeAbs)) {
    throw new AppError('Media file not found.', 404);
  }
  fs.unlinkSync(safeAbs);
  res.json({ message: 'Media file deleted.', relPath });
}

export async function generateMediaSeoSuggestions(req, res) {
  const { title = '', description = '', platform = 'YOUTUBE', skill = '' } = req.body || {};
  if (!env.geminiApiKey) throw new AppError('GEMINI_API_KEY not configured.', 503);

  const ai = new GoogleGenAI({ apiKey: env.geminiApiKey });
  const plat = String(platform || 'YOUTUBE').toUpperCase();
  const prompt = `You are Kashtrix's #1 Viral ${plat} SEO Strategist (2026).
Based on this video's topic/draft, generate MULTIPLE distinct, highest-ranking SEO metadata options so the creator can pick the strongest winning combination!

CURRENT DRAFT:
- Platform: ${plat}
- Title/Topic: ${title || 'Untitled short video'}
- Existing Description: ${String(description || '').slice(0, 600)}
- Style/Context: ${skill || 'Viral high-retention content'}

RULES:
- NEVER repeat the current title verbatim — create 3 genuinely DIFFERENT high-CTR viral angles (Curiosity Gap, Search-Keyword First, Bold Payoff).
- For YOUTUBE Shorts, keep titles <= 62 chars and include #Shorts where helpful.
- Generate 2 distinct SEO Descriptions (strong keyword-first hook in first 2 lines, engagement CTA, 5 targeted niche hashtags).
- Generate 18-22 HIGH-SEARCH-DEMAND tags/keywords totaling ~430-485 chars (mix broad high-volume terms + exact mid-tail queries — zero dead filler tags).

Return strictly valid JSON:
{
  "titleOptions": [
    { "title": "High-CTR SEO title", "angle": "Curiosity | Search SEO | Bold Hook", "seoScore": 92 }
  ],
  "descriptionOptions": [
    { "label": "Search-Optimized", "description": "Full ready-to-paste description with hashtags" },
    { "label": "Short & Viral Hook", "description": "Punchy high-retention caption with hashtags" }
  ],
  "tags": ["18-22 high-search-demand tags totaling 420-485 chars"],
  "keywordHighlights": [
    { "tag": "keyword", "estScore": 84 }
  ]
}`;

  const models = [env.geminiModel, 'gemini-2.5-flash', 'gemini-flash-latest'].filter(Boolean);
  let rawText = null;
  for (const model of models) {
    try {
      const r = await ai.models.generateContent({
        model,
        contents: prompt,
        config: { responseMimeType: 'application/json', temperature: 0.72 },
      });
      rawText = r.text;
      break;
    } catch {
      // try next model
    }
  }
  if (!rawText) throw new AppError('AI SEO generator temporarily busy. Please retry.', 503);

  const cleaned = String(rawText).replace(/^```(?:json)?\s*/i, '').replace(/```\s*$/i, '').trim();
  const s = cleaned.indexOf('{');
  const e = cleaned.lastIndexOf('}');
  const parsed = JSON.parse(
    (s !== -1 && e > s ? cleaned.slice(s, e + 1) : cleaned).replace(/,\s*([}\]])/g, '$1')
  );

  res.json({
    platform: plat,
    titleOptions: Array.isArray(parsed.titleOptions) ? parsed.titleOptions.slice(0, 4) : [],
    descriptionOptions: Array.isArray(parsed.descriptionOptions) ? parsed.descriptionOptions.slice(0, 2) : [],
    tags: Array.isArray(parsed.tags) ? parsed.tags : [],
    keywordHighlights: Array.isArray(parsed.keywordHighlights) ? parsed.keywordHighlights.slice(0, 8) : [],
  });
}
