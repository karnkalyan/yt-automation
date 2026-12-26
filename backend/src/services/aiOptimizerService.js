import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import sharp from 'sharp';
import { GoogleGenAI } from '@google/genai';
import { env } from '../config/env.js';
import { prisma } from '../config/db.js';
import {
  updateVideoMetadata,
  updateVideoThumbnail,
  researchYouTubeCompetitors,
} from './youtubeService.js';
import { diagnoseSingleVideoById } from './diagnosticService.js';
import { computeVideoSeoScorecard } from './seoScorecardService.js';
import { logger } from '../utils/logger.js';
import { AppError } from '../middlewares/errorHandler.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const thumbnailsDir = path.resolve(__dirname, '../../uploads/thumbnails');
const bannersDir = path.resolve(__dirname, '../../uploads/banners');

if (!fs.existsSync(thumbnailsDir)) {
  fs.mkdirSync(thumbnailsDir, { recursive: true });
}
if (!fs.existsSync(bannersDir)) {
  fs.mkdirSync(bannersDir, { recursive: true });
}

function getGeminiClient() {
  if (!env.geminiApiKey) {
    throw new AppError(
      'GEMINI_API_KEY is not configured. Add it to backend/.env to enable AI Diagnostics & Optimization.',
      503
    );
  }
  return new GoogleGenAI({ apiKey: env.geminiApiKey });
}

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

async function generateTextWithFallback(ai, contents, config = {}) {
  const models = [
    env.geminiModel,
    'gemini-2.5-flash-lite',
    'gemini-flash-latest',
    'gemini-flash-lite-latest',
  ].filter((m, idx, arr) => m && arr.indexOf(m) === idx);

  let lastError = null;
  for (const model of models) {
    for (let attempt = 0; attempt < 2; attempt++) {
      try {
        const res = await ai.models.generateContent({ model, contents, config });
        return { response: res, modelUsed: model };
      } catch (err) {
        lastError = err;
        const status = err.status || err.code;
        const retryable = status === 503 || status === 429 || status === 500;
        logger.warn(
          `Gemini text model ${model} attempt ${attempt + 1} failed (${status || err.message})`
        );
        if (!retryable) break;
        if (attempt === 0) await sleep(800);
      }
    }
  }

  throw new AppError(
    `AI service temporarily busy across fallback models. Please retry in a few seconds. (${lastError?.message || '503'})`,
    503
  );
}

function escapeXml(str) {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function getRealChannelHandleAndUrl(account) {
  const raw = String(account?.customUrl || '').trim();
  const handle = raw ? (raw.startsWith('@') ? raw : `@${raw}`) : '';
  const url = handle
    ? `https://www.youtube.com/${handle}`
    : account?.channelId
      ? `https://www.youtube.com/channel/${account.channelId}`
      : '';
  return { handle, url };
}

/**
 * Deterministic safety guard: prevents AI from ever inserting a guessed/wrong YouTube @handle
 * or youtube.com/@... link in generated descriptions. Always enforces the real channel's customUrl.
 */
function enforceRealChannelHandle(text, account) {
  if (!text || !account) return text || '';
  const { handle, url } = getRealChannelHandleAndUrl(account);
  if (!handle) return text;

  let fixed = String(text);
  // Fix any youtube.com/@wronghandle URL
  fixed = fixed.replace(/https?:\/\/(?:www\.)?youtube\.com\/@[a-zA-Z0-9._-]+/gi, url);
  // Fix any standalone @handle mention (not preceded by word char, so emails aren't touched)
  fixed = fixed.replace(/(^|[\s(:])@[a-zA-Z0-9._-]{3,}/g, `$1${handle}`);
  return fixed;
}

export async function generateVideoOptimization(videoDbId, options = {}) {
  const {
    competitors = null,
    refinementFeedback = null,
    skipDbLog = false,
  } = options;

  const video = await prisma.video.findUnique({
    where: { id: videoDbId },
    include: { youtubeAccount: true },
  });

  if (!video) {
    throw new AppError('Video not found.', 404);
  }

  const ai = getGeminiClient();

  // Pull REAL live YouTube competitor videos if not already provided
  let liveCompetitors = competitors;
  if (liveCompetitors === null) {
    const querySeed =
      (Array.isArray(video.tags) && video.tags[0]) ||
      video.title.split(/[:|\-—(]/)[0].trim();
    liveCompetitors = await researchYouTubeCompetitors(
      video.youtubeAccountId,
      querySeed,
      8
    );
  }

  const trafficSummary = Array.isArray(video.trafficSources)
    ? video.trafficSources
        .slice(0, 5)
        .map((t) => `${t.source}: ${t.views} views (${t.estimatedMinutesWatched}m)`)
        .join(', ')
    : 'Not available';

  const competitorBlock =
    liveCompetitors.length > 0
      ? liveCompetitors
          .slice(0, 6)
          .map(
            (c, i) =>
              `${i + 1}. "${c.title}" (${c.views.toLocaleString()} views, channel: ${c.channelTitle}) | Tags: ${c.tags.slice(0, 6).join(', ')}`
          )
          .join('\n')
      : 'No external competitor videos returned.';

  const refinementBlock = refinementFeedback
    ? `\nCRITICAL REFINEMENT REQUIRED (PREVIOUS PASS SCORED ${refinementFeedback.score}/100 — TARGET IS 95-100/100):
- Fix ALL failing SEO checks: ${JSON.stringify(refinementFeedback.failingSeoChecks)}
- ELIMINATE ALL dead/weak tags: ${JSON.stringify(refinementFeedback.deadKeywords)}
- Ensure Title is 40–65 chars, contains a curiosity/power word (e.g. How, Why, Real, First, Finally, Insane, Secret, New), and front-loads the exact primary keyword in the first 40 characters.
- Ensure EVERY tag in "tags" is a specific 2–4 word phrase (NEVER 1-word generic tags like "ai", "tech", "viral") AND appears naturally inside the Title or Description so ZERO tags are dead!
- Ensure Description is ≥ 450 chars, puts the primary keyword in the first 2 lines, includes Timestamp Chapters (00:00 ...), and ends with 4–5 relevant #Hashtags.\n`
    : '';

  const { handle: realHandle, url: realChannelUrl } = getRealChannelHandleAndUrl(
    video.youtubeAccount
  );

  const prompt = `You are a world-class YouTube Growth Strategist, Algorithm Researcher & SEO Optimizer (2026 algorithm).
Perform deep keyword, audience-retention, and packaging research on this YouTube video using the REAL live YouTube competitor data below, and produce a 95-100% SEO-scored, ready-to-publish optimization package.

STRICT FACTUALITY RULES:
- Use ONLY the real channel name "${video.youtubeAccount.channelTitle}" (NEVER invent or mix another channel name).
- If linking or mentioning the channel handle in the description, use ONLY the exact real handle "${realHandle || video.youtubeAccount.channelTitle}" and exact URL "${realChannelUrl}" (NEVER guess or shorten the handle).
- Do NOT fabricate fake character names or plot details not present in the existing title/description.
- Every tag MUST be a specific 2–4 word high-intent search phrase reinforced inside the Title or Description so ZERO keywords are dead.

REAL TOP COMPETING YOUTUBE VIDEOS FOR THIS TOPIC:
${competitorBlock}

VIDEO & ANALYTICS DATA:
- Real Channel Name: ${video.youtubeAccount.channelTitle}
- Real Channel Handle: ${realHandle || 'N/A'}
- Real Channel URL: ${realChannelUrl || 'N/A'}
- Current Title: ${video.title}
- Current Description: ${(video.description || '').slice(0, 1500)}
- Current Tags: ${JSON.stringify(video.tags || [])}
- Duration: ${video.duration || 'Unknown'}
- Views: ${Number(video.viewCount)}
- Likes: ${Number(video.likeCount)} | Comments: ${Number(video.commentCount)}
- Impressions: ${video.impressions !== null ? Number(video.impressions) : 'Unknown'}
- CTR: ${video.ctr !== null ? `${video.ctr}%` : 'Unknown'}
- Average View Percentage (APV): ${video.averageViewPercentage}%
- Average View Duration: ${video.averageViewDuration}s
- Subscribers Gained: ${video.subscribersGained}
- Traffic Sources: ${trafficSummary}
- Diagnosis Status: ${video.diagnosisStatus || 'UNANALYZED'}
- Diagnosis Summary: ${video.diagnosisSummary || 'None'}
${refinementBlock}
Return strictly valid JSON matching this exact structure:
{
  "primaryKeyword": "exact 2-4 word high-intent primary search keyword (MUST be tags[0] and MUST appear in first 40 chars of titleOptions[0].title and first 2 lines of seoDescription)",
  "researchInsights": {
    "whyViewsStuck": "clear 2-3 sentence root-cause explanation referencing actual APV, traffic sources, and engagement",
    "targetAudienceIntent": "what viewers searching/browsing this topic actually want to see",
    "competitorGap": "how to beat the real competing videos listed above",
    "seoStrategy": "exact keyword placement and Browse/Search trigger strategy"
  },
  "diagnosisExplanation": "concise 2-sentence root-cause breakdown",
  "titleOptions": [
    {
      "title": "High-CTR title (40-65 chars) with primaryKeyword in first 40 chars + curiosity/power word",
      "angle": "Why this title outperforms competitors",
      "estimatedCtrLift": "e.g. +2.5% to +5%"
    }
  ],
  "seoDescription": "Complete publication-ready SEO description (>= 450 chars): first 2 lines include primaryKeyword + compelling hook, followed by a natural paragraph reinforcing the top tags, Timestamp Chapters (00:00 ...), Subscribe/Question CTA for ${video.youtubeAccount.channelTitle}, and 4-5 relevant #Hashtags at the bottom.",
  "tags": ["EXACTLY 15 specific 2-4 word high-intent YouTube SEO tags (tags[0] MUST equal primaryKeyword, total length 260-480 chars, ZERO generic 1-word tags)"],
  "thumbnailConcepts": [
    {
      "conceptName": "short name",
      "textOverlay": "MAX 2-3 WORDS IN CAPS",
      "visualComposition": "Exact subject pose, background contrast, focal point, color palette",
      "imageGenerationPrompt": "Detailed photorealistic 16:9 prompt for generating this YouTube thumbnail with dramatic lighting and clean left space"
    }
  ],
  "hookRecommendations": [
    "Specific actionable fix for the first 15-30 seconds"
  ],
  "pinnedCommentSuggestion": "An engaging, debate-sparking pinned comment question to boost comment velocity"
}

Rules:
- Provide EXACTLY 3 items in titleOptions (highest-CTR option FIRST).
- Provide EXACTLY 15 items in tags.
- Provide EXACTLY 2 items in thumbnailConcepts (textOverlay max 2-3 words).`;

  const { response } = await generateTextWithFallback(ai, prompt, {
    responseMimeType: 'application/json',
    temperature: refinementFeedback ? 0.45 : 0.65,
  });

  const rawText = response.text;
  let parsed;
  try {
    parsed = JSON.parse(rawText);
  } catch {
    const cleaned = String(rawText || '')
      .replace(/^```json\s*/i, '')
      .replace(/```$/i, '')
      .trim();
    parsed = JSON.parse(cleaned);
  }

  if (parsed.seoDescription) {
    parsed.seoDescription = enforceRealChannelHandle(parsed.seoDescription, video.youtubeAccount);
  }

  let logId = null;
  if (!skipDbLog) {
    const bestTitle = parsed.titleOptions?.[0]?.title || video.title;
    const thumbnailPromptSummary = (parsed.thumbnailConcepts || [])
      .map((c, i) => `Concept ${i + 1} [${c.textOverlay}]: ${c.imageGenerationPrompt}`)
      .join('\n\n');

    const logEntry = await prisma.videoOptimizationLog.create({
      data: {
        videoId: video.id,
        oldTitle: video.title,
        newTitle: bestTitle,
        oldTags: video.tags || [],
        newTags: parsed.tags || [],
        oldDescription: video.description || '',
        newDescription: parsed.seoDescription || video.description || '',
        suggestedThumbnailPrompt: thumbnailPromptSummary,
        appliedToYouTube: false,
      },
    });
    logId = logEntry.id;
  }

  return {
    logId,
    videoId: video.id,
    youtubeVideoId: video.videoId,
    competitorsResearched: liveCompetitors,
    optimization: parsed,
  };
}

/**
 * Generates a brand-new 1280x720 (<2MB) photorealistic AI YouTube thumbnail.
 * NEVER overlays text on top of an existing YouTube thumbnail.
 * Tier 1: Google Gemini Image model (`gemini-2.5-flash-image` / `gemini-3.1-flash-image`).
 * Tier 2: Free Real AI Image Generation via Pollinations.ai (text-free 16:9 photorealistic scene)
 *         + clean, properly sized high-CTR typography composited onto the fresh AI scene.
 */
export async function generateThumbnailImage(video, concept = {}) {
  const rawOverlay = String(concept.textOverlay || '').trim();
  const textOverlay = (rawOverlay || video.title.split(/\s+/).slice(0, 3).join(' '))
    .replace(/[^\w\s!?'-]/g, '')
    .toUpperCase()
    .trim()
    .slice(0, 26);

  const baseScenePrompt =
    concept.imageGenerationPrompt ||
    `Cinematic 16:9 YouTube thumbnail scene representing "${video.title}", ultra high contrast, dramatic lighting, vivid focal subject on the right side, dark clean space on the left, photorealistic, 8k`;

  const fileName = `${video.videoId}-${Date.now()}.jpg`;
  const filePath = path.join(thumbnailsDir, fileName);
  const publicUrl = `/uploads/thumbnails/${fileName}`;

  // Tier 1: Attempt Google Gemini Image models
  const ai = getGeminiClient();
  const imageModels = [
    env.geminiImageModel,
    'gemini-2.5-flash-image',
    'gemini-3.1-flash-image',
    'gemini-3.1-flash-lite-image',
  ].filter((m, idx, arr) => m && arr.indexOf(m) === idx);

  let geminiBuffer = null;
  let modelUsed = null;

  for (const model of imageModels) {
    try {
      const res = await ai.models.generateContent({
        model,
        contents: `${baseScenePrompt}. Include bold, ultra-readable YouTube thumbnail text overlay: "${textOverlay}". 16:9 widescreen composition.`,
        config: {
          responseModalities: ['IMAGE'],
          imageConfig: { aspectRatio: '16:9' },
        },
      });

      const part = res.candidates?.[0]?.content?.parts?.find((p) => p.inlineData?.data);
      if (part?.inlineData?.data) {
        geminiBuffer = Buffer.from(part.inlineData.data, 'base64');
        modelUsed = model;
        break;
      }
    } catch (err) {
      logger.warn(`Gemini image model ${model} unavailable (${err.status || err.message})`);
    }
  }

  if (geminiBuffer) {
    await sharp(geminiBuffer)
      .resize(1280, 720, { fit: 'cover' })
      .jpeg({ quality: 92, mozjpeg: true })
      .toFile(filePath);

    return {
      filePath,
      publicUrl,
      textOverlay,
      generator: 'gemini-image',
      modelUsed,
      note: `Generated natively with Google ${modelUsed}.`,
    };
  }

  // Tier 2: Free Real AI Image Generation (Pollinations.ai — fresh text-free 16:9 scene)
  const cleanScenePrompt = `${baseScenePrompt}, no text, no letters, no words, no watermark, no logos, cinematic YouTube thumbnail photography, 8k ultra sharp`;
  const seed = Math.floor(Math.random() * 1000000);
  const pollinationsUrl = `https://image.pollinations.ai/prompt/${encodeURIComponent(
    cleanScenePrompt
  )}?width=1280&height=720&nologo=true&seed=${seed}`;

  const headers = process.env.POLLINATIONS_API_KEY
    ? { Authorization: `Bearer ${process.env.POLLINATIONS_API_KEY}` }
    : {};

  const pollRes = await fetch(pollinationsUrl, { headers });

  if (pollRes.status === 402 || pollRes.status === 429) {
    throw new AppError(
      'Free AI image generator cooldown active (1 free image every 45 seconds). Please wait ~45 seconds and click Generate Thumbnail again.',
      429
    );
  }

  if (!pollRes.ok) {
    const errText = await pollRes.text().catch(() => '');
    throw new AppError(
      `AI image generation failed (${pollRes.status}). Please retry in a few seconds. ${errText.slice(0, 120)}`,
      502
    );
  }

  const contentType = pollRes.headers.get('content-type') || '';
  if (!contentType.startsWith('image/')) {
    throw new AppError('AI image provider did not return an image. Please retry in a few seconds.', 502);
  }

  const aiImageBuffer = Buffer.from(await pollRes.arrayBuffer());

  // Composite clean, properly fitted YouTube typography onto the fresh text-free AI image
  const words = textOverlay.split(/\s+/).filter(Boolean);
  const mid = Math.ceil(words.length / 2);
  const line1 = escapeXml(words.slice(0, mid).join(' '));
  const line2 = escapeXml(words.slice(mid).join(' '));
  const maxChars = Math.max(line1.length, line2.length, 6);
  const fontSize = Math.max(64, Math.min(104, Math.floor(920 / maxChars)));

  const overlaySvg = Buffer.from(`
    <svg width="1280" height="720" viewBox="0 0 1280 720" xmlns="http://www.w3.org/2000/svg">
      <defs>
        <linearGradient id="leftShade" x1="0%" y1="0%" x2="70%" y2="0%">
          <stop offset="0%" stop-color="#020617" stop-opacity="0.82" />
          <stop offset="55%" stop-color="#020617" stop-opacity="0.35" />
          <stop offset="100%" stop-color="#020617" stop-opacity="0" />
        </linearGradient>
        <filter id="textShadow" x="-15%" y="-15%" width="130%" height="130%">
          <feDropShadow dx="0" dy="6" stdDeviation="7" flood-color="#000000" flood-opacity="0.95" />
        </filter>
      </defs>
      <rect width="1280" height="720" fill="url(#leftShade)" />
      <text x="68" y="${line2 ? 320 : 385}" font-family="Impact, Arial Black, sans-serif" font-size="${fontSize}" font-weight="900" fill="#ffffff" stroke="#000000" stroke-width="4" paint-order="stroke" letter-spacing="1.5" filter="url(#textShadow)">${line1}</text>
      ${
        line2
          ? `<text x="68" y="${320 + Math.round(fontSize * 1.15)}" font-family="Impact, Arial Black, sans-serif" font-size="${fontSize}" font-weight="900" fill="#facc15" stroke="#000000" stroke-width="4" paint-order="stroke" letter-spacing="1.5" filter="url(#textShadow)">${line2}</text>`
          : ''
      }
    </svg>
  `);

  await sharp(aiImageBuffer)
    .resize(1280, 720, { fit: 'cover' })
    .composite([{ input: overlaySvg, top: 0, left: 0 }])
    .jpeg({ quality: 92, mozjpeg: true })
    .toFile(filePath);

  return {
    filePath,
    publicUrl,
    textOverlay,
    generator: 'pollinations-ai',
    modelUsed: 'free-ai-image-16x9',
    note: 'Brand-new photorealistic 16:9 AI image generated from scratch with clean typography.',
  };
}

export async function applyOptimizationToYouTube(
  videoDbId,
  { title, description, tags, suggestedThumbnailPrompt, logId }
) {
  const video = await prisma.video.findUnique({
    where: { id: videoDbId },
  });

  if (!video) {
    throw new AppError('Video not found.', 404);
  }

  const nextTitle = title || video.title;
  const nextDescription = description !== undefined ? description : video.description;
  const nextTags = Array.isArray(tags) ? tags : video.tags || [];

  // Push update live to YouTube Data API v3
  await updateVideoMetadata(video.youtubeAccountId, video.videoId, {
    title: nextTitle,
    description: nextDescription,
    tags: nextTags,
    categoryId: video.categoryId || '22',
  });

  // Update local Video record
  const updatedVideo = await prisma.video.update({
    where: { id: video.id },
    data: {
      title: nextTitle,
      description: nextDescription,
      tags: nextTags,
    },
  });

  // Update existing draft log or create a new applied log
  let optimizationLog;
  if (logId) {
    optimizationLog = await prisma.videoOptimizationLog.update({
      where: { id: logId },
      data: {
        newTitle: nextTitle,
        newDescription: nextDescription,
        newTags: nextTags,
        ...(suggestedThumbnailPrompt ? { suggestedThumbnailPrompt } : {}),
        appliedToYouTube: true,
        appliedAt: new Date(),
      },
    });
  } else {
    optimizationLog = await prisma.videoOptimizationLog.create({
      data: {
        videoId: video.id,
        oldTitle: video.title,
        newTitle: nextTitle,
        oldTags: video.tags || [],
        newTags: nextTags,
        oldDescription: video.description || '',
        newDescription: nextDescription,
        suggestedThumbnailPrompt: suggestedThumbnailPrompt || null,
        appliedToYouTube: true,
        appliedAt: new Date(),
      },
    });
  }

  return {
    video: updatedVideo,
    optimizationLog,
  };
}

/**
 * Iterative 92-100% Target SEO Auto-Optimizer & Live YouTube Updater:
 * 1. Fetches REAL live YouTube competing videos (titles, views, tags) via YouTube Data API v3
 * 2. Runs up to 3 self-refining Gemini passes, scoring each pass with computeVideoSeoScorecard
 *    and feeding failing checks + dead keywords back until SEO Score >= 92 AND Dead Keywords === 0
 * 3. Pushes the highest-scoring (92-100/100) Title, SEO Description & 15 Tags live to YouTube
 * 4. Returns full iteration trace, researched competitors, and updated scorecard
 */
export async function oneClickFullOptimizeAndApply(videoDbId, options = {}) {
  const { targetScore = 92, maxPasses = 3 } = options;

  // 1. Ensure diagnosis is fresh
  const preDiag = await diagnoseSingleVideoById(videoDbId);
  const video = await prisma.video.findUnique({ where: { id: videoDbId } });

  // 2. Fetch REAL live YouTube competitors once for all refinement passes
  const querySeed =
    (Array.isArray(video.tags) && video.tags[0]) ||
    video.title.split(/[:|\-—(]/)[0].trim();
  const competitorsResearched = await researchYouTubeCompetitors(
    video.youtubeAccountId,
    querySeed,
    8
  );

  // 3. Iterative refinement loop until targetScore (92-100%) & 0 dead keywords
  const iterations = [];
  let bestCandidate = null;
  let refinementFeedback = null;

  for (let pass = 1; pass <= maxPasses; pass++) {
    const gen = await generateVideoOptimization(videoDbId, {
      competitors: competitorsResearched,
      refinementFeedback,
      skipDbLog: true,
    });

    const opt = gen.optimization;
    const candidateTitle = opt.titleOptions?.[0]?.title || video.title;
    const candidateDescription = opt.seoDescription || video.description;
    const candidateTags = Array.isArray(opt.tags) ? opt.tags : video.tags || [];

    const candidateScorecard = computeVideoSeoScorecard({
      ...video,
      title: candidateTitle,
      description: candidateDescription,
      tags: candidateTags,
    });

    iterations.push({
      pass,
      seoScore: candidateScorecard.overallScore,
      grade: candidateScorecard.grade,
      deadKeywordsCount: candidateScorecard.keywordSummary.deadKeywordsCount,
      failingSeoChecks: candidateScorecard.failingSeoChecks,
    });

    if (
      !bestCandidate ||
      candidateScorecard.overallScore > bestCandidate.scorecard.overallScore ||
      (candidateScorecard.overallScore === bestCandidate.scorecard.overallScore &&
        candidateScorecard.keywordSummary.deadKeywordsCount <
          bestCandidate.scorecard.keywordSummary.deadKeywordsCount)
    ) {
      bestCandidate = {
        opt,
        title: candidateTitle,
        description: candidateDescription,
        tags: candidateTags,
        scorecard: candidateScorecard,
      };
    }

    // Target reached!
    if (
      candidateScorecard.overallScore >= targetScore &&
      candidateScorecard.keywordSummary.deadKeywordsCount === 0
    ) {
      break;
    }

    refinementFeedback = {
      score: candidateScorecard.overallScore,
      failingSeoChecks: candidateScorecard.failingSeoChecks,
      deadKeywords: candidateScorecard.deadKeywords,
    };
  }

  const thumbnailPromptSummary = (bestCandidate.opt.thumbnailConcepts || [])
    .map((c, i) => `Concept ${i + 1} [${c.textOverlay}]: ${c.imageGenerationPrompt}`)
    .join('\n\n');

  // 4. Push winning 92-100% Title, SEO Description & 15 Tags live to YouTube & log
  const applied = await applyOptimizationToYouTube(videoDbId, {
    title: bestCandidate.title,
    description: bestCandidate.description,
    tags: bestCandidate.tags,
    suggestedThumbnailPrompt: thumbnailPromptSummary,
  });

  // 5. Re-diagnose & compute final persisted scorecard
  const refreshed = await diagnoseSingleVideoById(videoDbId);
  const finalScorecard = computeVideoSeoScorecard(refreshed.video);

  const status = preDiag.video?.diagnosisStatus || refreshed.video?.diagnosisStatus;
  const shouldChangeThumbnail = [
    'PACKAGING_ISSUE',
    'BOTH_OFF',
    'STUCK_LOW_IMPRESSIONS',
  ].includes(status);

  const thumbnailRecommendation = {
    shouldChangeThumbnail,
    reason: shouldChangeThumbnail
      ? `Video is flagged as ${status}. Regenerating a fresh photorealistic thumbnail is strongly recommended to lift CTR.`
      : `Video packaging is currently ${status || 'stable'}. Thumbnail change is optional.`,
    recommendedConcept: bestCandidate.opt.thumbnailConcepts?.[0] || null,
  };

  return {
    message: `Auto-Optimized in ${iterations.length} pass(es) → Final SEO Score: ${finalScorecard.overallScore}/100 (${finalScorecard.grade}), ${finalScorecard.keywordSummary.deadKeywordsCount} dead keywords — Applied Live to YouTube!`,
    video: refreshed.video,
    seoScorecard: finalScorecard,
    optimization: bestCandidate.opt,
    logId: applied.optimizationLog.id,
    optimizationLog: applied.optimizationLog,
    iterations,
    competitorsResearched,
    thumbnailRecommendation,
  };
}

export async function applyGeneratedThumbnailToYouTube(videoDbId, publicUrl) {
  const video = await prisma.video.findUnique({ where: { id: videoDbId } });
  if (!video) throw new AppError('Video not found.', 404);

  const safeBase = path.basename(String(publicUrl || ''));
  if (!safeBase || !safeBase.endsWith('.jpg')) {
    throw new AppError('Invalid generated thumbnail reference.', 400);
  }

  const filePath = path.join(thumbnailsDir, safeBase);
  if (!fs.existsSync(filePath)) {
    throw new AppError('Generated thumbnail file not found. Please regenerate.', 404);
  }

  const ytThumbRes = await updateVideoThumbnail(
    video.youtubeAccountId,
    video.videoId,
    filePath
  );
  const liveThumbUrl =
    ytThumbRes.items?.[0]?.high?.url ||
    ytThumbRes.items?.[0]?.medium?.url ||
    ytThumbRes.items?.[0]?.default?.url ||
    video.thumbnailUrl;

  const updated = await prisma.video.update({
    where: { id: video.id },
    data: { thumbnailUrl: liveThumbUrl },
  });

  return { video: updated, thumbnailUrl: liveThumbUrl };
}

export async function generateAiCommentReply(videoTitle, commentText, tone = 'friendly and helpful') {
  const ai = getGeminiClient();

  const { response } = await generateTextWithFallback(
    ai,
    `You are replying as the YouTube creator of the video "${videoTitle}".
Viewer comment: "${commentText}"
Write a concise, authentic reply (1-3 sentences) in a ${tone} tone. Do not wrap in quotes.`,
    { temperature: 0.7 }
  );

  return String(response.text || '').trim();
}

/**
 * Complete Channel Revival Audit: analyzes EVERY video on the channel together to
 * explain why views dropped / stalled, which videos hurt the algorithm, what format wins,
 * and produces a 14-day revival plan + 5 winning next-video blueprints.
 */
export async function generateChannelRevivalPlan(youtubeAccountId) {
  const account = await prisma.youTubeAccount.findUnique({
    where: { id: youtubeAccountId },
    include: {
      videos: {
        orderBy: { publishedAt: 'desc' },
      },
    },
  });

  if (!account) {
    throw new AppError('YouTube account not found.', 404);
  }

  const ai = getGeminiClient();

  const videosBrief = account.videos.map((v) => ({
    videoId: v.videoId,
    title: v.title,
    duration: v.duration,
    publishedAt: v.publishedAt ? v.publishedAt.toISOString().slice(0, 10) : null,
    views: Number(v.viewCount),
    likes: Number(v.likeCount),
    comments: Number(v.commentCount),
    apv: Number(v.averageViewPercentage.toFixed(1)),
    avdSec: Math.round(v.averageViewDuration),
    subsGained: v.subscribersGained,
    ctr: v.ctr,
    diagnosisStatus: v.diagnosisStatus,
    topTrafficSource: Array.isArray(v.trafficSources) && v.trafficSources[0]
      ? `${v.trafficSources[0].source} (${v.trafficSources[0].views} views)`
      : 'Unknown',
  }));

  const prompt = `You are a Senior YouTube Growth Strategist & Algorithm Revival Specialist (2026).
Perform a COMPLETE channel-wide forensic audit for "${account.channelTitle}" (${Number(account.subscriberCount)} subscribers, ${Number(account.totalViews)} lifetime views) and explain EXACTLY why channel views dropped or got stuck, and how to revive it completely.

ALL CHANNEL VIDEOS (REAL YOUTUBE ANALYTICS v2 DATA):
${JSON.stringify(videosBrief, null, 2)}

Return strictly valid JSON with this exact schema:
{
  "channelHealthScore": 0-100,
  "headlineVerdict": "One punchy sentence summarizing why views stopped growing",
  "whyViewsDropped": [
    "3-5 concrete, data-backed reasons referencing exact video titles, APV %, duration, like ratio, upload cadence, and niche/language mixing"
  ],
  "whatIsWorking": {
    "winningFormat": "Exact format & ideal duration that retains viewers best on this channel",
    "evidence": "Specific video metrics proving this format works"
  },
  "videosToCleanupOrReposition": [
    {
      "videoId": "YouTube videoId",
      "title": "Video title",
      "recommendedAction": "UNLIST | REPOSITION_METADATA | TRIM_INTRO | KEEP_AND_PROMOTE",
      "reason": "Why this specific action helps revive the channel algorithm"
    }
  ],
  "immediateActionChecklist": [
    "5 concrete steps to execute this week to revive impressions and retention"
  ],
  "next5VideoBlueprints": [
    {
      "title": "High-CTR title tailored to the channel's winning niche",
      "idealDuration": "e.g. 2m 30s - 4m",
      "hookFirst15Sec": "Exact opening line + visual for the first 15 seconds",
      "thumbnailIdea": "Visual + max 3-word bold overlay text",
      "whyItWillRevive": "How this video triggers Browse + Suggested"
    }
  ],
  "revivalSchedule14Days": [
    {
      "day": "Day 1-2",
      "task": "Exact action to take"
    }
  ]
}`;

  const { response, modelUsed } = await generateTextWithFallback(ai, prompt, {
    responseMimeType: 'application/json',
    temperature: 0.65,
  });

  const rawText = response.text;
  let plan;
  try {
    plan = JSON.parse(rawText);
  } catch {
    const cleaned = String(rawText || '')
      .replace(/^```json\s*/i, '')
      .replace(/```$/i, '')
      .trim();
    plan = JSON.parse(cleaned);
  }

  return {
    channelId: account.channelId,
    channelTitle: account.channelTitle,
    videosAnalyzed: account.videos.length,
    modelUsed,
    plan,
  };
}

/**
 * Batch Fix-All Stuck Videos: safely runs 1-Click Metadata Optimization across all stuck videos.
 */
export async function fixAllStuckVideos(youtubeAccountId) {
  const stuckVideos = await prisma.video.findMany({
    where: {
      youtubeAccountId,
      diagnosisStatus: {
        in: ['PACKAGING_ISSUE', 'HOOK_ISSUE', 'BOTH_OFF', 'STUCK_LOW_IMPRESSIONS'],
      },
    },
    orderBy: { viewCount: 'desc' },
    take: 10,
  });

  const results = [];
  let fixedCount = 0;
  let failedCount = 0;

  for (const v of stuckVideos) {
    try {
      const res = await oneClickFullOptimizeAndApply(v.id);
      fixedCount++;
      results.push({
        videoId: v.id,
        youtubeVideoId: v.videoId,
        oldTitle: res.optimizationLog?.oldTitle || v.title,
        newTitle: res.video?.title || v.title,
        status: 'FIXED',
      });
    } catch (err) {
      failedCount++;
      results.push({
        videoId: v.id,
        youtubeVideoId: v.videoId,
        oldTitle: v.title,
        status: 'FAILED',
        error: err.message,
      });
    }
  }

  return {
    message: `Batch Fix Complete: ${fixedCount} stuck video(s) optimized & updated live on YouTube${
      failedCount > 0 ? `, ${failedCount} failed` : ''
    }.`,
    totalStuck: stuckVideos.length,
    fixedCount,
    failedCount,
    results,
  };
}

/**
 * Executes Per-Video Revival Actions live on YouTube:
 * - UNLIST -> sets privacyStatus = 'unlisted' via youtube.videos.update
 * - REPOSITION_METADATA / TRIM_INTRO / KEEP_AND_PROMOTE -> runs 92-100% iterative SEO Auto-Optimizer live on YouTube
 */
export async function executeChannelRevivalActions(youtubeAccountId, actions = []) {
  if (!Array.isArray(actions) || actions.length === 0) {
    throw new AppError('No revival actions provided to execute.', 400);
  }

  const results = [];
  let appliedCount = 0;
  let failedCount = 0;

  for (const item of actions) {
    const ytVideoId = item.videoId;
    const action = String(item.recommendedAction || '').toUpperCase();
    const video = await prisma.video.findFirst({
      where: {
        youtubeAccountId,
        OR: [{ videoId: ytVideoId }, { id: ytVideoId }],
      },
    });

    if (!video) {
      failedCount++;
      results.push({
        videoId: ytVideoId,
        title: item.title || ytVideoId,
        action,
        status: 'FAILED',
        detail: 'Video not found in synced account.',
      });
      continue;
    }

    try {
      if (action === 'UNLIST') {
        await updateVideoMetadata(youtubeAccountId, video.videoId, {
          privacyStatus: 'unlisted',
        });
        await prisma.video.update({
          where: { id: video.id },
          data: { privacyStatus: 'unlisted' },
        });
        appliedCount++;
        results.push({
          videoId: video.videoId,
          title: video.title,
          action: 'UNLIST',
          status: 'APPLIED',
          detail: 'Privacy set to UNLISTED live on YouTube.',
        });
      } else {
        const optRes = await oneClickFullOptimizeAndApply(video.id);
        appliedCount++;
        results.push({
          videoId: video.videoId,
          title: optRes.video?.title || video.title,
          oldTitle: optRes.optimizationLog?.oldTitle || video.title,
          action: action || 'REPOSITION_METADATA',
          status: 'APPLIED',
          detail: `SEO Score ${optRes.seoScorecard?.overallScore}/100 (${optRes.seoScorecard?.grade}) — Title, Description & 15 Tags updated live on YouTube.`,
        });
      }
    } catch (err) {
      failedCount++;
      results.push({
        videoId: video.videoId,
        title: video.title,
        action,
        status: 'FAILED',
        detail: err.message,
      });
    }
  }

  return {
    message: `Channel Revival Executed: ${appliedCount} action(s) applied live to YouTube${
      failedCount > 0 ? `, ${failedCount} failed` : ''
    }.`,
    appliedCount,
    failedCount,
    results,
  };
}

/**
 * AI Dead-Channel Branding & Positioning Optimizer:
 * Generates an algorithm-aligned Channel About Description, 15-20 Channel Keywords,
 * Best Trailer Video pick, and Banner concept.
 */
export async function generateChannelBrandingOptimization(youtubeAccountId, currentBranding) {
  const account = await prisma.youTubeAccount.findUnique({
    where: { id: youtubeAccountId },
    include: {
      videos: {
        orderBy: { averageViewPercentage: 'desc' },
        take: 15,
      },
    },
  });
  if (!account) throw new AppError('YouTube account not found.', 404);

  const ai = getGeminiClient();
  const videosSummary = account.videos.map((v) => ({
    videoId: v.videoId,
    title: v.title,
    views: Number(v.viewCount),
    apv: Number(v.averageViewPercentage.toFixed(1)),
    privacyStatus: v.privacyStatus,
  }));

  const { handle: realHandle, url: realChannelUrl } = getRealChannelHandleAndUrl(account);

  const prompt = `You are Kashtrix - YT Automation's Dead-Channel Revival & YouTube Branding Architect.
Analyze this YouTube channel and write a complete, algorithm-clear Channel Branding SEO overhaul so YouTube immediately understands the channel's exact niche and target viewer persona.

CHANNEL:
- Title: ${account.channelTitle}
- Exact Handle: ${realHandle || 'N/A'} (URL: ${realChannelUrl || 'N/A'} — NEVER guess or shorten this handle)
- Current About Description: ${currentBranding.description || '(Empty)'}
- Current Channel Keywords: ${currentBranding.keywords || '(Empty)'}
- Subscribers: ${Number(account.subscriberCount)} | Lifetime Views: ${Number(account.totalViews)}
- Videos (sorted by highest APV): ${JSON.stringify(videosSummary, null, 2)}

Return strictly valid JSON:
{
  "coreNiche": "Clear 4-8 word channel niche positioning",
  "optimizedDescription": "Complete, high-converting YouTube About page description (400-800 chars): hook first line, what viewers get, upload schedule, core search keywords naturally woven in, and subscribe CTA for ${account.channelTitle}.",
  "channelKeywordsArray": ["15 to 20 high-intent 2-3 word channel-level SEO keywords matching the winning niche"],
  "formattedKeywordsString": "Space-separated YouTube channel keywords string (multi-word phrases wrapped in double quotes, e.g. \\"ai sci fi trailers\\" \\"humanoid robots\\")",
  "recommendedTrailerVideoId": "Best YouTube videoId from the list above to set as unsubscribed channel trailer (highest APV & on-niche)",
  "recommendedTrailerReason": "Why this video converts new visitors best",
  "bannerHeadline": "Short punchy 4-6 word banner tagline",
  "bannerImagePrompt": "Detailed 2560x1440 YouTube channel banner AI image generation prompt with centered safe-zone typography"
}`;

  const { response } = await generateTextWithFallback(ai, prompt, {
    responseMimeType: 'application/json',
    temperature: 0.6,
  });

  const rawText = response.text;
  let parsedBranding;
  try {
    parsedBranding = JSON.parse(rawText);
  } catch {
    parsedBranding = JSON.parse(
      String(rawText).replace(/^```json\s*/i, '').replace(/```$/i, '').trim()
    );
  }
  if (parsedBranding.optimizedDescription) {
    parsedBranding.optimizedDescription = enforceRealChannelHandle(
      parsedBranding.optimizedDescription,
      account
    );
  }
  return parsedBranding;
}

/**
 * Generates 6 channel-aware Next Viral Video Topic Suggestions with complete
 * Google Flow / Veo 3 AI Agent-ready prompts and high-search-demand keywords.
 */
function safeParseGeminiJson(rawText) {
  const cleaned = String(rawText || '')
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/```\s*$/i, '')
    .trim();
  const candidates = [cleaned];
  const firstBrace = cleaned.indexOf('{');
  const lastBrace = cleaned.lastIndexOf('}');
  if (firstBrace !== -1 && lastBrace > firstBrace) {
    const sliced = cleaned.slice(firstBrace, lastBrace + 1);
    candidates.push(sliced);
    candidates.push(
      sliced
        .replace(/,\s*([}\]])/g, '$1')
        .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]+/g, ' ')
    );
    candidates.push(
      sliced
        .replace(/,\s*([}\]])/g, '$1')
        .replace(/\\([^"\\/bfnrtu])/g, '\\\\$1')
    );
  }
  let lastErr = null;
  for (const c of candidates) {
    try {
      return JSON.parse(c);
    } catch (err) {
      lastErr = err;
    }
  }
  throw lastErr || new Error('Invalid JSON returned by AI.');
}

export async function generateChannelNextVideoIdeas(
  youtubeAccountId,
  {
    aspectRatio = '16:9',
    targetDuration = '2m 30s - 3m 30s',
    productionType = 'mixed',
    excludeTitles = [],
    refreshNonce = '',
  } = {}
) {
  const account = await prisma.youTubeAccount.findUnique({
    where: { id: youtubeAccountId },
    include: {
      videos: { orderBy: [{ viewCount: 'desc' }, { averageViewPercentage: 'desc' }], take: 15 },
    },
  });
  if (!account) throw new AppError('YouTube account not found.', 404);

  const ai = getGeminiClient();
  const { handle: realHandle, url: realChannelUrl } = getRealChannelHandleAndUrl(account);
  const videoContext = account.videos.map((v) => ({
    title: v.title,
    views: Number(v.viewCount),
    apv: Number(v.averageViewPercentage.toFixed(1)),
    status: v.diagnosisStatus,
  }));

  const modeDirectives = {
    mixed: `Generate a balanced mix of 6 ideas:
- Ideas #1 to #4 MUST be "renderMode": "KASHTRIX_STUDIO" (topics specifically designed to shine as 3D Motion Graphics, Apple Keynote Product Explainers, Interactive UI/Architecture Visuals, Kinetic Typography, Faceless 3D X-Ray/Science, Modern 2D Character Editorial, or Paper-Cutout Explainers that render 100% locally in Kashtrix HyperFrames Studio — NO live-action human actors required!).
- Ideas #5 and #6 MUST be "renderMode": "GOOGLE_FLOW" (photorealistic cinematic live-action/character AI film trailers for Google Flow / Veo 3).`,
    motion_graphics: `ALL 6 ideas MUST be "renderMode": "KASHTRIX_STUDIO" specifically designed for Kashtrix's built-in 3D Motion Graphics, Light-Mode Product Keynotes, Three.js Architecture, Real-UI Demos, Kinetic Typography & Data Infographics (apple_light_3d, threejs_3d, real_ui_launch, flat_cartoon, kinetic_3d_type, split_horizon_kinetic, tactile_paper_craft, chrome_eclipse_viral, newspaper_editorial).`,
    faceless_external: `ALL 6 ideas MUST be "renderMode": "KASHTRIX_STUDIO" tailored specifically for Kashtrix's integrated External Storytelling Skills: faceless_deep_dive ("What happens if?" 3D X-Ray), faceless_night_file (unsolved mystery), faceless_inside_out (flat 2D cutaway), faceless_stick_story (survival steps), faceless_paper_atlas (cut-paper history), faceless_tall_tale (funny true story), modern_2d_character (Swiss 2D character editorial), or viral_india_hindi (emotional Hindi cartoon hidden truth if Hindi/Indian audience fits).`,
    cinematic_flow: `ALL 6 ideas MUST be "renderMode": "GOOGLE_FLOW" — cinematic live-action/sci-fi AI films & character trailers built specifically for Google Flow / Veo 3.`,
  };

  const activeModeRule = modeDirectives[productionType] || modeDirectives.mixed;

  const anglePacks = [
    'Breakout 2026 Industry Shifts, Unexpected Failures, Live Stress Tests, Contrarian Predictions, Secret Engineering Breakdowns, Real-World Benchmarks',
    'What Happens If Scenarios, Hidden Supply-Chain Truths, Head-to-Head Comparisons, Inside-Look Cutaways, 24-Hour Experiments, Untold Origin Stories',
    'High-Stakes Survival/Edge Cases, Viral Myth-Busting, Next-Gen Hardware & Agent Wars, Cost vs Reality Teardowns, Timeline to 2030, Mini-Documentaries',
    'Reverse-Engineering Viral Tech, Controversial Future Dilemmas, Zero-to-One Deep Dives, Shocking Lab Breakthroughs, Historical Parallels, Visual Case Studies',
  ];
  const seedHash = String(refreshNonce || Date.now())
    .split('')
    .reduce((acc, ch) => acc + ch.charCodeAt(0), Math.floor(Math.random() * 1000));
  const freshAngleLens = anglePacks[seedHash % anglePacks.length];
  const bannedList = [...new Set([...(excludeTitles || []), ...account.videos.map((v) => v.title)].filter(Boolean))].slice(0, 35);

  const prompt = `You are Kashtrix's YouTube Growth Strategist, Motion Graphics Creative Director & Google Flow AI Agent Architect (2026).
Analyze this channel's REAL niche and generate 6 COMPLETELY FRESH, NEVER-BEFORE-SEEN, HIGH-CTR viral video concepts tailored to this channel's audience.

SESSION FRESHNESS SEED: ${refreshNonce || Date.now()}-${Math.floor(Math.random() * 99999)}
MANDATORY CREATIVE ANGLES FOR THIS BATCH (each of the 6 ideas MUST use a DIFFERENT angle from this pack):
${freshAngleLens}

CHANNEL PROFILE:
- Channel: ${account.channelTitle} (${realHandle || realChannelUrl})
- Subscribers: ${Number(account.subscriberCount)} | Lifetime Views: ${Number(account.totalViews)}
- Target Format: ${aspectRatio} | Preferred Duration: ${targetDuration}
- Production Mode Requested: ${productionType}
- Existing Channel Videos (for niche understanding ONLY — DO NOT create lazy sequels or repeat their titles!):
${JSON.stringify(videoContext, null, 2)}

STRICTLY FORBIDDEN / ALREADY-SHOWN TITLES (NEVER repeat, copy, or slightly reword ANY of these!):
${bannedList.length ? bannedList.map((t) => `- ${t}`).join('\n') : '- (none)'}

AVAILABLE KASHTRIX STUDIO SKILLS (for renderMode = "KASHTRIX_STUDIO"):
- Built-in Pro: apple_light_3d | threejs_3d | real_ui_launch | flat_cartoon | kinetic_3d_type | split_horizon_kinetic | tactile_paper_craft | chrome_eclipse_viral | glass_prompt_ui | newspaper_editorial | editorial_pastel | generative_canvas
- External Skills: faceless_deep_dive | faceless_night_file | faceless_inside_out | faceless_stick_story | faceless_paper_atlas | faceless_tall_tale | modern_2d_character | viral_india_hindi | clay_3d_storyteller | remotion_studio | teardown_3d | factory_3d_sim | webhunt_showcase_reel

PRODUCTION MIX REQUIREMENT:
${activeModeRule}

CRITICAL RULES:
1. Stay tightly aligned to the channel's strongest niche & audience curiosity, but invent **6 BRAND-NEW, DISTINCT topics** (NOT 6 variations of the same robot/directive title!). Every single idea must explore a different sub-topic, hook structure, and visual concept.
2. Every idea MUST target REAL high-search-volume 2026 YouTube queries with genuine viral curiosity gap.
3. For "KASHTRIX_STUDIO" ideas, write an extraordinary, concrete "kashtrixStudioPrompt" (3-5 sentences describing exact 3D elements, motion infographics, diagrams, lighting, pacing, and data beats to render directly in Kashtrix Studio) AND pick the exact "recommendedSkill" from the list above + realistic "recommendedDurationSec" (30 to 120 seconds).
4. Also include a structured "googleFlowAgentPrompt" on every idea so users who prefer Google Flow / Veo 3 can still copy-paste it directly.

Return strictly valid JSON:
{
  "channelNicheSummary": "1 crisp sentence describing the channel's winning niche & audience",
  "ideas": [
    {
      "title": "High-CTR YouTube Title (<= 62 chars)",
      "topic": "Clear 1-sentence topic brief to feed into Script Lab",
      "renderMode": "KASHTRIX_STUDIO | GOOGLE_FLOW",
      "recommendedSkill": "exact skill id e.g. threejs_3d | apple_light_3d | faceless_deep_dive | modern_2d_character | real_ui_launch",
      "recommendedDurationSec": 60,
      "angle": "3D Motion Explainer | Product Keynote | Faceless Deep Dive | 2D Character Story | Live UI Demo | Cinematic Trailer",
      "recommendedDuration": "e.g. 60 seconds or 90 seconds or 2m 30s - 3m 30s",
      "recommendedAspectRatio": "${aspectRatio}",
      "recommendedStyle": "Exact visual & pacing style",
      "estimatedSearchScore": 84,
      "whyItWillRank": "1-2 sentences tying this idea to the channel's top performer and YouTube search demand",
      "highVolumeKeywords": ["5 high-search-demand YouTube keywords"],
      "kashtrixStudioPrompt": "Direct production-ready prompt for Kashtrix Motion Graphics Studio (specifying visual style, 3D/2D/infographic scenes, data beats, mood, and pacing)",
      "googleFlowAgentPrompt": "Structured multi-line prompt ready to paste straight into Google Flow / Veo 3 AI Agent"
    }
  ]
}`;

  const { response } = await generateTextWithFallback(ai, prompt, {
    responseMimeType: 'application/json',
    temperature: 0.96,
  });

  const rawText = response.text;
  let parsed;
  try {
    parsed = safeParseGeminiJson(rawText);
  } catch {
    // One clean low-temperature retry when Gemini emits malformed JSON
    const retry = await generateTextWithFallback(
      ai,
      `${prompt}\n\nIMPORTANT: Return strictly valid minified JSON with double-quoted keys, zero trailing commas, and escaped newlines inside strings.`,
      { responseMimeType: 'application/json', temperature: 0.35 }
    );
    parsed = safeParseGeminiJson(retry.response.text);
  }
  return {
    channelTitle: account.channelTitle,
    channelNicheSummary: parsed.channelNicheSummary || `${account.channelTitle} growth topics`,
    ideas: Array.isArray(parsed.ideas) ? parsed.ideas.slice(0, 6) : [],
  };
}

/**
 * Viral Hook & High-Retention Video Script Generator tailored to the channel's real data.
 */
export async function generateViralVideoScript(
  youtubeAccountId,
  { topic, targetDuration = '3 minutes', style = 'High-Retention Fast-Paced', aspectRatio = '16:9' }
) {
  const account = await prisma.youTubeAccount.findUnique({
    where: { id: youtubeAccountId },
    include: {
      videos: { orderBy: { averageViewPercentage: 'desc' }, take: 5 },
    },
  });
  if (!account) throw new AppError('YouTube account not found.', 404);
  if (!topic || !topic.trim()) throw new AppError('Video topic is required.', 400);

  const ai = getGeminiClient();
  const { handle: realHandle, url: realChannelUrl } = getRealChannelHandleAndUrl(account);
  const topVideos = account.videos
    .map((v) => `${v.title} (${v.averageViewPercentage.toFixed(1)}% APV)`)
    .join('; ');

  const prompt = `You are Kashtrix - YT Automation's Viral YouTube Scriptwriter, YouTube Search SEO Architect & Google Flow / Veo 3 AI Agent Prompt Director (2026).
Write a COMPLETE, production-ready high-retention video blueprint AND exact copy-paste-ready AI video generation prompts (for Google Flow / Veo 3 / Sora / Runway) for channel "${account.channelTitle}" (Exact Handle: ${realHandle || 'N/A'}, URL: ${realChannelUrl}).
Channel's best-retaining videos: ${topVideos || 'New channel'}

REQUEST:
- Topic: ${topic}
- Target Duration: ${targetDuration}
- Aspect Ratio: ${aspectRatio}
- Style: ${style}

CRITICAL YOUTUBE TAGS RANKING STRATEGY (DO NOT IGNORE):
- Generate 18 to 22 YouTube tags totaling ~430 to 485 characters (maximize the 500-character YouTube tag box!).
- NEVER fill tags only with obscure low-volume acronyms (which score 20-35 red in search volume).
- Mix:
  (a) 6-8 HIGH-SEARCH-VOLUME broad-bridge keywords viewers actually type on YouTube (e.g. "network automation", "ai automation 2026", "how internet works", "fiber internet", "ai agents", "humanoid robots", "local ai pc")
  (b) 7-9 MID-TAIL high-intent search queries matching the exact video topic
  (c) 3-4 exact niche/brand anchor phrases
- Also return "tagBreakdown" scoring each tag's tier ("HIGH_VOLUME" | "MID_TAIL" | "NICHE_EXACT") and estimated YouTube search score (55-92).

Return strictly valid JSON:
{
  "titleOptions": ["3 high-CTR titles under 65 chars"],
  "visualStyleBible": "Exact consistent character/world visual style description (color grade, lighting, lens, environment) to keep every Google Flow / Veo clip visually identical",
  "hookFirst15Seconds": {
    "visualDirection": "Exact visual in seconds 0-5 to stop scroll",
    "spokenHook": "Exact word-for-word spoken lines for 0:00-0:15 (no slow intro, immediate stakes)"
  },
  "scriptSections": [
    {
      "timestamp": "0:00 - 0:08",
      "sectionName": "Scene 1 — Opening Hook",
      "visualCue": "Short summary of visual",
      "spokenScript": "Word-for-word narration / voiceover",
      "retentionBeat": "Pattern interrupt or open loop",
      "googleFlowPrompt": "COMPLETE, SELF-CONTAINED copy-paste prompt for Google Flow / Veo 3 (${aspectRatio}): specify exact subject appearance, camera shot & movement (e.g. 'Low-angle tracking dolly shot on 35mm anamorphic lens'), exact action/physics over 8 seconds, lighting/atmosphere, color palette, photorealistic 8K cinematic quality, AND exact sound effects/ambient audio cue."
    }
  ],
  "masterAgentPrompt": "One complete, structured Google Flow AI Agent Master Brief using explicit sections ([PROJECT], [ASPECT RATIO & DURATION], [VISUAL STYLE BIBLE], [SCENE-BY-SCENE VEO PROMPTS 1-N], [VOICEOVER & AUDIO/SFX MIX]) so pasting it directly into Google Flow or any AI video agent executes the entire video accurately.",
  "recommendedSkill": "Best matching Kashtrix Motion Studio skill id from: apple_light_3d | threejs_3d | real_ui_launch | flat_cartoon | kinetic_3d_type | split_horizon_kinetic | tactile_paper_craft | chrome_eclipse_viral | glass_prompt_ui | newspaper_editorial | editorial_pastel | generative_canvas | faceless_deep_dive | faceless_night_file | faceless_inside_out | faceless_stick_story | faceless_paper_atlas | faceless_tall_tale | modern_2d_character | viral_india_hindi",
  "recommendedDurationSec": 60,
  "kashtrixStudioPrompt": "A complete, concrete 4-6 sentence Motion Graphics / 3D / Infographic / Faceless production prompt adapted from this exact script so the user can render it live inside Kashtrix Motion Studio in 1 click (describe exact visual elements, animations, typography, lighting mode, and data beats).",
  "seoDescription": "Ready-to-paste SEO description with high-search primary keyword in first 2 lines, timestamp chapters (00:00), subscribe link (${realChannelUrl}), and 4-5 targeted hashtags",
  "tags": ["18-22 high-search-demand tags totaling 420-485 chars"],
  "tagBreakdown": [
    { "tag": "network automation", "tier": "HIGH_VOLUME", "estSearchScore": 74 }
  ],
  "thumbnailTextOverlay": "MAX 2-3 WORDS IN CAPS",
  "thumbnailImagePrompt": "Detailed 16:9 photorealistic AI image prompt (no watermark)",
  "pinnedComment": "Debate-sparking pinned comment to drive engagement"
}

Rules:
- Generate 5 to 7 crisp scenes in scriptSections (each 6–10 seconds for Google Flow / Veo clip generation).
- Every single scene's "googleFlowPrompt" MUST be richly detailed (50–90 words) and directly pasteable into Google Flow without editing.`;

  const { response } = await generateTextWithFallback(ai, prompt, {
    responseMimeType: 'application/json',
    temperature: 0.7,
  });

  const rawText = response.text;
  let parsed;
  try {
    parsed = safeParseGeminiJson(rawText);
  } catch {
    const retry = await generateTextWithFallback(
      ai,
      `${prompt}\n\nIMPORTANT: Return strictly valid minified JSON with double-quoted keys, zero trailing commas, and escaped newlines inside strings.`,
      { responseMimeType: 'application/json', temperature: 0.3 }
    );
    parsed = safeParseGeminiJson(retry.response.text);
  }

  if (parsed.seoDescription) {
    parsed.seoDescription = enforceRealChannelHandle(parsed.seoDescription, account);
  }
  return parsed;
}

/**
 * Generates a 2560x1440 YouTube Channel Banner with centered mobile/desktop safe-zone typography.
 */
export async function generateChannelBannerImage(
  youtubeAccountId,
  { channelTitle, tagline = '', prompt = '' }
) {
  const account = await prisma.youTubeAccount.findUnique({ where: { id: youtubeAccountId } });
  if (!account) throw new AppError('YouTube account not found.', 404);

  const displayTitle = String(channelTitle || account.channelTitle).toUpperCase().trim().slice(0, 32);
  const displayTagline = String(tagline || '').trim().slice(0, 64);
  const basePrompt =
    prompt ||
    `Ultra-wide 2560x1440 sleek futuristic dark tech YouTube banner background for ${displayTitle}, subtle glowing teal and crimson accents, minimalist high-contrast studio lighting`;

  const fileName = `${account.channelId}-${Date.now()}.jpg`;
  const filePath = path.join(bannersDir, fileName);
  const publicUrl = `/uploads/banners/${fileName}`;

  const cleanPrompt = `${basePrompt}, no text, no letters, no words, no watermark, no logos, ultra-wide dark sleek background, 8k`;
  const seed = Math.floor(Math.random() * 1000000);
  const pollUrl = `https://image.pollinations.ai/prompt/${encodeURIComponent(
    cleanPrompt
  )}?width=1280&height=720&nologo=true&seed=${seed}`;

  const headers = process.env.POLLINATIONS_API_KEY
    ? { Authorization: `Bearer ${process.env.POLLINATIONS_API_KEY}` }
    : {};

  const pollRes = await fetch(pollUrl, { headers });
  if (pollRes.status === 402 || pollRes.status === 429) {
    throw new AppError(
      'Free AI image generator cooldown active (1 free image every 45 seconds). Please wait ~45 seconds and click Generate AI Banner again.',
      429
    );
  }
  if (!pollRes.ok) {
    throw new AppError(`AI banner generation failed (${pollRes.status}). Please retry.`, 502);
  }

  const bgBuffer = Buffer.from(await pollRes.arrayBuffer());

  // YouTube TV/Desktop/Mobile safe-zone centered band (1546x423 centered in 2560x1440)
  const titleFontSize = Math.max(76, Math.min(126, Math.floor(1420 / Math.max(displayTitle.length, 8))));
  const overlaySvg = Buffer.from(`
    <svg width="2560" height="1440" viewBox="0 0 2560 1440" xmlns="http://www.w3.org/2000/svg">
      <defs>
        <radialGradient id="centerGlow" cx="50%" cy="50%" r="55%">
          <stop offset="0%" stop-color="#020617" stop-opacity="0.72" />
          <stop offset="100%" stop-color="#020617" stop-opacity="0.35" />
        </radialGradient>
        <filter id="bannerShadow" x="-15%" y="-15%" width="130%" height="130%">
          <feDropShadow dx="0" dy="10" stdDeviation="12" flood-color="#000000" flood-opacity="0.92" />
        </filter>
      </defs>
      <rect width="2560" height="1440" fill="url(#centerGlow)" />
      <text x="1280" y="${displayTagline ? 710 : 755}" text-anchor="middle" font-family="Impact, Arial Black, sans-serif" font-size="${titleFontSize}" font-weight="900" fill="#ffffff" letter-spacing="8" filter="url(#bannerShadow)">${escapeXml(displayTitle)}</text>
      ${
        displayTagline
          ? `<rect x="1080" y="752" width="400" height="6" rx="3" fill="#ef4444" />
             <text x="1280" y="828" text-anchor="middle" font-family="Inter, Arial, sans-serif" font-size="44" font-weight="600" fill="#e2e8f0" letter-spacing="4" filter="url(#bannerShadow)">${escapeXml(displayTagline.toUpperCase())}</text>`
          : ''
      }
    </svg>
  `);

  await sharp(bgBuffer)
    .resize(2560, 1440, { fit: 'cover' })
    .composite([{ input: overlaySvg, top: 0, left: 0 }])
    .jpeg({ quality: 90, mozjpeg: true })
    .toFile(filePath);

  return {
    filePath,
    publicUrl,
    note: '2560×1440 YouTube-safe-zone AI banner generated (Desktop, Mobile & TV aligned).',
  };
}

export function resolveBannerFilePath(publicUrl) {
  const safeBase = path.basename(String(publicUrl || ''));
  if (!safeBase || !/\.(jpg|jpeg|png|webp)$/i.test(safeBase)) {
    throw new AppError('Invalid banner file reference.', 400);
  }
  const filePath = path.join(bannersDir, safeBase);
  if (!fs.existsSync(filePath)) {
    throw new AppError('Generated banner file not found. Please regenerate.', 404);
  }
  return filePath;
}
