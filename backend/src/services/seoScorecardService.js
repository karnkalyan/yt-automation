import { GoogleGenAI } from '@google/genai';
import { env } from '../config/env.js';
import { prisma } from '../config/db.js';
import { updateVideoMetadata } from './youtubeService.js';
import { AppError } from '../middlewares/errorHandler.js';
import { logger } from '../utils/logger.js';

const POWER_WORDS = [
  'how', 'why', 'secret', 'finally', 'never', 'stop', 'real', 'truth',
  'first', 'new', 'best', 'worst', 'guide', 'explained', 'actually',
  'changed', 'future', 'vs', 'insane', 'scariest', 'dead', 'warning',
];

const GENERIC_DEAD_TAGS = new Set([
  'video', 'youtube', 'viral', 'trending', 'shorts', 'new', '2025', '2026',
  'tech', 'ai', 'fun', 'cool', 'best', 'top', 'subscribe', 'like', 'watch',
]);

function normalizeText(str) {
  return String(str || '').toLowerCase();
}

function tokenize(str) {
  return normalizeText(str)
    .replace(/[^a-z0-9\s]/g, ' ')
    .split(/\s+/)
    .filter((w) => w.length >= 3);
}

/**
 * Deterministic Kashtrix 0-100 Video SEO & Growth Scorecard + Keyword Classifier.
 * Computes immediately from real MySQL + YouTube Analytics v2 data.
 */
export function computeVideoSeoScorecard(video) {
  const title = (video.title || '').trim();
  const description = (video.description || '').trim();
  const tags = Array.isArray(video.tags)
    ? video.tags.map((t) => String(t).trim()).filter(Boolean)
    : [];

  const titleLower = normalizeText(title);
  const first40Title = titleLower.slice(0, 40);
  const descLower = normalizeText(description);
  const first2LinesDesc = description.split(/\r?\n/).slice(0, 2).join(' ').toLowerCase();

  const primaryKeyword = tags[0] || title.split(/[:|\-—]/)[0].trim();
  const primaryTokens = tokenize(primaryKeyword).slice(0, 2);

  // 1. Title SEO Score (max 35)
  let titleScore = 0;
  const titleLenOk = title.length >= 35 && title.length <= 68;
  if (titleLenOk) titleScore += 12;
  else if (title.length >= 20 && title.length <= 80) titleScore += 6;

  const primaryInFirst40 =
    primaryTokens.length > 0 && primaryTokens.some((tok) => first40Title.includes(tok));
  if (primaryInFirst40) titleScore += 12;

  const hasPowerWord = POWER_WORDS.some((pw) => titleLower.includes(pw));
  if (hasPowerWord) titleScore += 7;

  const notAllCaps = title.length > 0 && title !== title.toUpperCase();
  if (notAllCaps) titleScore += 4;

  // 2. Description Depth Score (max 35)
  let descScore = 0;
  const descLenOk = description.length >= 300;
  if (descLenOk) descScore += 10;
  else if (description.length >= 120) descScore += 5;

  const keywordInTopDesc =
    primaryTokens.length > 0 && primaryTokens.some((tok) => first2LinesDesc.includes(tok));
  if (keywordInTopDesc) descScore += 10;

  const hasChapters = /\b\d{1,2}:\d{2}\b/.test(description);
  if (hasChapters) descScore += 8;

  const hashtags = description.match(/#[a-zA-Z0-9_]+/g) || [];
  const hasGoodHashtags = hashtags.length >= 3 && hashtags.length <= 8;
  if (hasGoodHashtags) descScore += 7;
  else if (hashtags.length > 0) descScore += 3;

  // 3. Tags & Keyword Alignment Score (max 30)
  let tagsScore = 0;
  const tagChars = tags.join(',').length;
  if (tags.length >= 10 && tags.length <= 20) tagsScore += 10;
  else if (tags.length >= 5) tagsScore += 5;

  if (tagChars >= 220 && tagChars <= 500) tagsScore += 8;
  else if (tagChars >= 100) tagsScore += 4;

  // Classify every existing tag as RANKING, OPPORTUNITY, or DEAD
  const keywordAnalysis = tags.map((tag) => {
    const tagLower = normalizeText(tag);
    const words = tagLower.split(/\s+/).filter(Boolean);
    const tokMatchesTitle = tokenize(tag).filter((w) => titleLower.includes(w)).length;
    const tokMatchesDesc = tokenize(tag).filter((w) => descLower.includes(w)).length;
    const inTitle = titleLower.includes(tagLower) || tokMatchesTitle >= 2;
    const inDesc = descLower.includes(tagLower) || tokMatchesDesc >= 2;
    const isGeneric =
      GENERIC_DEAD_TAGS.has(tagLower) || (words.length === 1 && tagLower.length <= 4);
    const isLongTail = words.length >= 2 && words.length <= 5;

    let score = 40;
    if (isLongTail) score += 20;
    if (inTitle) score += 22;
    if (inDesc) score += 16;
    if (isGeneric) score -= 35;
    if (words.length > 7) score -= 15;
    score = Math.max(5, Math.min(98, score));

    let status = 'OPPORTUNITY';
    let reason = 'Good niche phrase, reinforce it in Title or top 2 lines of Description.';
    if (score >= 70) {
      status = 'RANKING';
      reason = 'Strong long-tail alignment across Title, Description & Tags.';
    } else if (score < 45 || isGeneric) {
      status = 'DEAD';
      reason = isGeneric
        ? 'Too broad/generic — impossible to rank on a growing channel. Replace with a 2–4 word niche phrase.'
        : 'Disconnected from Title & Description — zero SEO reinforcement.';
    }

    return {
      keyword: tag,
      score,
      status,
      inTitle,
      inDescription: inDesc,
      wordCount: words.length,
      searchVolume: isGeneric ? 'HIGH' : isLongTail ? 'MEDIUM' : 'LOW',
      competition: isGeneric ? 'HIGH' : isLongTail ? 'LOW' : 'MEDIUM',
      reason,
    };
  });

  const rankingKeywordsCount = keywordAnalysis.filter((k) => k.status === 'RANKING').length;
  const opportunityKeywordsCount = keywordAnalysis.filter((k) => k.status === 'OPPORTUNITY').length;
  const deadKeywordsCount = keywordAnalysis.filter((k) => k.status === 'DEAD').length;

  if (tags.length > 0) {
    const healthyRatio = (rankingKeywordsCount + opportunityKeywordsCount * 0.7) / tags.length;
    const deadPenalty = Math.min(6, deadKeywordsCount * 2);
    tagsScore += Math.max(0, Math.round(healthyRatio * 12) - deadPenalty);
  }
  tagsScore = Math.min(30, tagsScore);

  // Controllable SEO Score (0-100): Title 35 + Description 35 + Tags 30
  const overallScore = Math.min(100, titleScore + descScore + tagsScore);

  // Separate Live Audience Performance Score (0-100): Packaging 35 + Retention 40 + Engagement 25
  let packagingScore = 18;
  if (video.ctr !== null && video.ctr !== undefined) {
    if (video.ctr >= 6) packagingScore = 35;
    else if (video.ctr >= 4) packagingScore = 28;
    else if (video.ctr >= 2.5) packagingScore = 18;
    else packagingScore = 8;
  } else if (video.diagnosisStatus === 'HEALTHY') {
    packagingScore = 28;
  } else if (['PACKAGING_ISSUE', 'BOTH_OFF'].includes(video.diagnosisStatus)) {
    packagingScore = 10;
  }

  const apv = Number(video.averageViewPercentage || 0);
  let retentionScore = 0;
  if (apv >= 50) retentionScore = 40;
  else if (apv >= 40) retentionScore = 32;
  else if (apv >= 30) retentionScore = 22;
  else if (apv >= 18) retentionScore = 12;
  else if (apv > 0) retentionScore = 5;

  const views = Number(video.viewCount || 0);
  const likes = Number(video.likeCount || 0);
  const comments = Number(video.commentCount || 0);
  const likeRatio = views > 0 ? (likes / views) * 100 : 0;
  const commentRatio = views > 0 ? (comments / views) * 100 : 0;

  let engagementScore = 0;
  if (likeRatio >= 4) engagementScore += 15;
  else if (likeRatio >= 2) engagementScore += 10;
  else if (likeRatio >= 0.5) engagementScore += 5;

  if (commentRatio >= 0.4) engagementScore += 10;
  else if (commentRatio >= 0.1) engagementScore += 5;

  const performanceScore = Math.min(100, packagingScore + retentionScore + engagementScore);

  const grade =
    overallScore >= 90 ? 'A+' : overallScore >= 80 ? 'A' : overallScore >= 70 ? 'B' : overallScore >= 55 ? 'C' : overallScore >= 40 ? 'D' : 'F';

  const statusOf = (score, max) => {
    const pct = (score / max) * 100;
    if (pct >= 80) return 'GOOD';
    if (pct >= 50) return 'WARN';
    return 'CRITICAL';
  };

  const pillars = [
    {
      key: 'title',
      label: 'Title SEO',
      score: titleScore,
      maxScore: 35,
      pct: Math.round((titleScore / 35) * 100),
      status: statusOf(titleScore, 35),
      detail: `${title.length} chars · ${primaryInFirst40 ? 'Keyword front-loaded' : 'Missing front-loaded keyword'}`,
    },
    {
      key: 'description',
      label: 'Description',
      score: descScore,
      maxScore: 35,
      pct: Math.round((descScore / 35) * 100),
      status: statusOf(descScore, 35),
      detail: `${description.length} chars · ${hasChapters ? 'Chapters ✓' : 'No chapters'} · ${hashtags.length} hashtags`,
    },
    {
      key: 'tags',
      label: 'Tags & Keywords',
      score: tagsScore,
      maxScore: 30,
      pct: Math.round((tagsScore / 30) * 100),
      status: statusOf(tagsScore, 30),
      detail: `${tags.length} tags (${tagChars} chars) · ${deadKeywordsCount} dead`,
    },
    {
      key: 'packaging',
      label: 'Packaging / CTR',
      score: packagingScore,
      maxScore: 35,
      pct: Math.round((packagingScore / 35) * 100),
      status: statusOf(packagingScore, 35),
      detail: video.ctr !== null && video.ctr !== undefined ? `${video.ctr}% CTR` : 'CTR pending CSV/Reporting',
    },
    {
      key: 'retention',
      label: 'Hook & Retention',
      score: retentionScore,
      maxScore: 40,
      pct: Math.round((retentionScore / 40) * 100),
      status: statusOf(retentionScore, 40),
      detail: `${apv.toFixed(1)}% APV · ${Math.round(video.averageViewDuration || 0)}s avg watch`,
    },
    {
      key: 'engagement',
      label: 'Engagement',
      score: engagementScore,
      maxScore: 25,
      pct: Math.round((engagementScore / 25) * 100),
      status: statusOf(engagementScore, 25),
      detail: `${likeRatio.toFixed(2)}% likes · ${comments} comments`,
    },
  ];

  const checklist = [
    { id: 'title_len', label: 'Optimal Title Length (35–68 chars)', passed: titleLenOk, part: 'title' },
    { id: 'kw_title', label: 'Primary Keyword in First 40 Chars of Title', passed: primaryInFirst40, part: 'title' },
    { id: 'power_word', label: 'Curiosity / Power Word in Title', passed: hasPowerWord, part: 'title' },
    { id: 'desc_len', label: 'SEO Description ≥ 300 Characters', passed: descLenOk, part: 'description' },
    { id: 'kw_desc', label: 'Primary Keyword in First 2 Lines of Description', passed: keywordInTopDesc, part: 'description' },
    { id: 'chapters', label: 'Timestamp Chapters (00:00) Included', passed: hasChapters, part: 'description' },
    { id: 'hashtags', label: '3–8 Relevant Hashtags Added', passed: hasGoodHashtags, part: 'description' },
    { id: 'tag_count', label: '10–20 High-Intent Tags Configured', passed: tags.length >= 10, part: 'tags' },
    { id: 'dead_tags', label: 'Zero Dead / Generic Wasted Tags', passed: deadKeywordsCount === 0 && tags.length > 0, part: 'tags' },
    { id: 'apv_ok', label: 'Audience Retention (APV ≥ 35%)', passed: apv >= 35, part: 'retention' },
    { id: 'engagement_ok', label: 'Healthy Like Ratio (≥ 2%)', passed: likeRatio >= 2, part: 'engagement' },
  ];

  const failingSeoChecks = checklist
    .filter((c) => !c.passed && ['title', 'description', 'tags'].includes(c.part))
    .map((c) => c.label);

  return {
    overallScore,
    performanceScore,
    grade,
    primaryKeyword,
    pillars,
    checklist,
    failingSeoChecks,
    deadKeywords: keywordAnalysis.filter((k) => k.status === 'DEAD').map((k) => k.keyword),
    keywordSummary: {
      total: tags.length,
      rankingKeywordsCount,
      opportunityKeywordsCount,
      deadKeywordsCount,
      totalTagChars: tagChars,
    },
    keywordAnalysis,
  };
}

/**
 * Deep AI Keyword & Dead-Keyword Audit using Gemini (with automatic 503 fallback).
 * Evaluates every existing tag's search volume, competition, ranking potential,
 * flags dead keywords, and returns 10 high-opportunity replacement keywords.
 */
export async function runAiKeywordAudit(videoDbId) {
  const video = await prisma.video.findUnique({
    where: { id: videoDbId },
    include: { youtubeAccount: true },
  });
  if (!video) throw new AppError('Video not found.', 404);
  if (!env.geminiApiKey) throw new AppError('GEMINI_API_KEY is not configured.', 503);

  const ai = new GoogleGenAI({ apiKey: env.geminiApiKey });
  const baseScorecard = computeVideoSeoScorecard(video);

  const prompt = `You are Kashtrix - YT Automation's Senior YouTube SEO & Keyword Ranking Specialist (2026).
Audit EVERY existing keyword/tag on this video and identify which ones are RANKING, OPPORTUNITY, or DEAD keywords, then suggest 10 high-search-volume, low-competition replacement keywords.

VIDEO:
- Channel: ${video.youtubeAccount.channelTitle}
- Title: ${video.title}
- Description: ${(video.description || '').slice(0, 1000)}
- Current Tags: ${JSON.stringify(video.tags || [])}
- Views: ${Number(video.viewCount)} | APV: ${video.averageViewPercentage}%

Return strictly valid JSON:
{
  "auditedExistingKeywords": [
    {
      "keyword": "exact existing tag",
      "status": "RANKING | OPPORTUNITY | DEAD",
      "score": 0-100,
      "searchVolume": "HIGH | MEDIUM | LOW",
      "competition": "LOW | MEDIUM | HIGH",
      "reason": "1-sentence explanation of why it ranks or is dead"
    }
  ],
  "replacementKeywords": [
    {
      "keyword": "high-intent 2-4 word YouTube search phrase",
      "score": 75-98,
      "searchVolume": "HIGH | MEDIUM",
      "competition": "LOW | MEDIUM",
      "reason": "Why this keyword can rank and bring Search + Suggested traffic"
    }
  ],
  "recommendedTitle": "Optimized high-CTR title (<65 chars) using the #1 ranking keyword",
  "recommendedDescription": "Complete SEO description with 2-line keyword hook, chapters template, CTA, and 4-5 hashtags",
  "winningTagsSet": ["15 best combined tags with all dead keywords removed"]
}`;

  const models = [
    env.geminiModel,
    'gemini-2.5-flash-lite',
    'gemini-flash-latest',
    'gemini-flash-lite-latest',
  ].filter((m, idx, arr) => m && arr.indexOf(m) === idx);

  let rawText = null;
  let lastErr = null;
  for (const model of models) {
    try {
      const res = await ai.models.generateContent({
        model,
        contents: prompt,
        config: { responseMimeType: 'application/json', temperature: 0.5 },
      });
      rawText = res.text;
      break;
    } catch (err) {
      lastErr = err;
      logger.warn(`AI keyword audit model ${model} failed: ${err.status || err.message}`);
    }
  }

  if (!rawText) {
    throw new AppError(`AI keyword audit temporarily unavailable: ${lastErr?.message}`, 503);
  }

  let parsed;
  try {
    parsed = JSON.parse(rawText);
  } catch {
    parsed = JSON.parse(
      String(rawText).replace(/^```json\s*/i, '').replace(/```$/i, '').trim()
    );
  }

  return {
    baseScorecard,
    aiKeywordAudit: parsed,
  };
}

/**
 * Targeted Auto-Fix for any single unhealthy checklist item (title, description, or tags).
 * Automatically repairs the exact failing condition and pushes live to YouTube.
 */
export async function autoFixChecklistItem(videoDbId, checkId) {
  const video = await prisma.video.findUnique({
    where: { id: videoDbId },
    include: { youtubeAccount: true },
  });
  if (!video) throw new AppError('Video not found.', 404);
  if (!env.geminiApiKey) throw new AppError('GEMINI_API_KEY is not configured.', 503);

  const beforeCard = computeVideoSeoScorecard(video);
  const check = beforeCard.checklist.find((c) => c.id === checkId);
  if (!check) throw new AppError(`Unknown checklist item: ${checkId}`, 400);
  if (!['title', 'description', 'tags'].includes(check.part)) {
    throw new AppError(
      'Retention & Engagement metrics are viewer-driven; optimize your Title, Description, Tags, and first-30s hook to improve them.',
      400
    );
  }

  const ai = new GoogleGenAI({ apiKey: env.geminiApiKey });
  const realHandle = video.youtubeAccount.customUrl
    ? video.youtubeAccount.customUrl.startsWith('@')
      ? video.youtubeAccount.customUrl
      : `@${video.youtubeAccount.customUrl}`
    : '';
  const realUrl = realHandle
    ? `https://www.youtube.com/${realHandle}`
    : `https://www.youtube.com/channel/${video.youtubeAccount.channelId}`;

  const prompt = `You are Kashtrix - YT Automation's precision YouTube SEO fixer.
Fix ONLY the "${check.part.toUpperCase()}" of this YouTube video so that the failing check "${check.label}" PASSES 100% while keeping all other checks passing.

VIDEO DATA:
- Channel: ${video.youtubeAccount.channelTitle} (Exact Handle: ${realHandle || 'N/A'}, Exact URL: ${realUrl} — NEVER guess or shorten this handle)
- Current Title: ${video.title}
- Current Description: ${video.description || ''}
- Current Tags: ${JSON.stringify(video.tags || [])}
- Primary Keyword: ${beforeCard.primaryKeyword}
- Dead Keywords to eliminate: ${JSON.stringify(beforeCard.deadKeywords)}

STRICT REQUIREMENTS FOR "${check.part}":
- If "title": 40-65 chars, front-load primary keyword in first 40 chars, include a curiosity/power word (How, Why, Real, Finally, First, Secret, Insane, New), NOT all caps.
- If "description": >= 400 chars, primary keyword in first 2 lines, include Timestamp Chapters (00:00 ...), natural CTA for ${video.youtubeAccount.channelTitle}, and 4-5 relevant #Hashtags at the end.
- If "tags": EXACTLY 15 specific 2-4 word high-intent phrases (260-480 total chars), ZERO 1-word generic tags, and every phrase must align naturally with the video's title & description.

Return strictly valid JSON:
{
  "title": "updated title (or existing if part !== title)",
  "description": "updated description (or existing if part !== description)",
  "tags": ["updated 15 tags (or existing if part !== tags)"],
  "fixSummary": "1-sentence summary of what was fixed"
}`;

  const models = [
    env.geminiModel,
    'gemini-2.5-flash-lite',
    'gemini-flash-latest',
    'gemini-flash-lite-latest',
  ].filter((m, idx, arr) => m && arr.indexOf(m) === idx);

  let rawText = null;
  for (const model of models) {
    try {
      const res = await ai.models.generateContent({
        model,
        contents: prompt,
        config: { responseMimeType: 'application/json', temperature: 0.45 },
      });
      rawText = res.text;
      break;
    } catch (err) {
      logger.warn(`autoFixChecklistItem ${model} failed: ${err.status || err.message}`);
    }
  }

  if (!rawText) throw new AppError('AI service busy. Please retry in a few seconds.', 503);

  let parsed;
  try {
    parsed = JSON.parse(rawText);
  } catch {
    parsed = JSON.parse(String(rawText).replace(/^```json\s*/i, '').replace(/```$/i, '').trim());
  }

  const nextTitle = check.part === 'title' && parsed.title ? parsed.title : video.title;
  const nextDescription =
    check.part === 'description' && parsed.description ? parsed.description : video.description;
  const nextTags =
    check.part === 'tags' && Array.isArray(parsed.tags) && parsed.tags.length > 0
      ? parsed.tags
      : video.tags || [];

  await updateVideoMetadata(video.youtubeAccountId, video.videoId, {
    title: nextTitle,
    description: nextDescription,
    tags: nextTags,
    categoryId: video.categoryId || '22',
  });

  const updatedVideo = await prisma.video.update({
    where: { id: video.id },
    data: {
      title: nextTitle,
      description: nextDescription,
      tags: nextTags,
    },
  });

  await prisma.videoOptimizationLog.create({
    data: {
      videoId: video.id,
      oldTitle: video.title,
      newTitle: nextTitle,
      oldTags: video.tags || [],
      newTags: nextTags,
      oldDescription: video.description || '',
      newDescription: nextDescription,
      appliedToYouTube: true,
      appliedAt: new Date(),
    },
  });

  const afterCard = computeVideoSeoScorecard(updatedVideo);

  return {
    message: `Auto-Fixed "${check.label}" live on YouTube! SEO Score: ${beforeCard.overallScore} → ${afterCard.overallScore}/100`,
    fixSummary: parsed.fixSummary || `Updated ${check.part} live on YouTube.`,
    video: updatedVideo,
    seoScorecard: afterCard,
  };
}
