import crypto from 'crypto';
import { GoogleGenAI } from '@google/genai';
import { env } from '../config/env.js';
import { logger } from '../utils/logger.js';
import {
  listAvailableVideoSkills,
  autoDetectEngineAndSkill,
  getSkillDefinition,
} from './externalSkillsService.js';

const NLU_CACHE = new Map();
const NLU_CACHE_TTL_MS = 5 * 60 * 1000;
const NLU_CACHE_MAX = 120;

function makeCacheKey(obj) {
  return crypto.createHash('sha1').update(JSON.stringify(obj)).digest('hex');
}

function getCached(key) {
  const entry = NLU_CACHE.get(key);
  if (!entry) return null;
  if (Date.now() - entry.at > NLU_CACHE_TTL_MS) {
    NLU_CACHE.delete(key);
    return null;
  }
  return entry.data;
}

function setCached(key, data) {
  if (NLU_CACHE.size >= NLU_CACHE_MAX) {
    const oldestKey = NLU_CACHE.keys().next().value;
    if (oldestKey) NLU_CACHE.delete(oldestKey);
  }
  NLU_CACHE.set(key, { at: Date.now(), data });
}

function buildCompactSkillsIndex() {
  const { externalSkills = [], builtInSkills = [] } = listAvailableVideoSkills();
  return [...builtInSkills, ...externalSkills]
    .map((s) => `${s.id} | ${s.shortName} | ${s.uiCategory} | ${String(s.description || '').slice(0, 95)}`)
    .join('\n');
}

/**
 * Human-level Natural Language Understanding (NLU) Intent Analyzer.
 * Understands ANY natural phrasing (English, Hindi, Hinglish, casual, misspelled, vague 1-liner,
 * or full script) and produces a 100% prompt-driven creative & technical blueprint — zero hardcoded locks!
 */
export async function analyzeUserIntentNLU({
  prompt = '',
  websiteUrl = '',
  aspectRatio = '16:9',
  durationSec = 45,
  requestedEngine = 'auto',
  requestedSkill = 'auto',
  voice = 'auto',
  useLlm = true,
} = {}) {
  const rawPrompt = String(prompt || '').trim();
  const baseDet = autoDetectEngineAndSkill({
    prompt: rawPrompt,
    durationSec,
    voice,
    aspectRatio,
    requestedEngine,
    requestedSkill,
    websiteUrl,
  });

  const userPinnedSkill = Boolean(requestedSkill && requestedSkill !== 'auto');
  const wantsEchoHeuristic = /\b(echo|reverb)\b/i.test(rawPrompt);

  // Fast fallback when prompt is too short or Gemini key is unavailable
  if (!useLlm || !env.geminiApiKey || rawPrompt.length < 14) {
    return {
      ...baseDet,
      nluPowered: false,
      nluIntent: {
        understoodGoal: rawPrompt || 'Create an engaging animated video.',
        intentCategory: 'explainer_infographic',
        language: baseDet.forceHindi ? 'hi' : 'en',
        recommendedVoice: baseDet.recommendedVoice,
        brandsDetected: [],
        visualDirection: null,
        audioDirection: {
          wantsEcho: wantsEchoHeuristic,
          pacing: 'conversational',
          musicMood: 'clean modern underscore',
        },
        negativeConstraints: [],
        cleanCreativeBrief: rawPrompt,
      },
    };
  }

  const cacheKey = makeCacheKey({
    p: rawPrompt.slice(0, 1400),
    w: String(websiteUrl || '').trim(),
    ar: aspectRatio,
    d: Number(durationSec) || 45,
    rs: requestedSkill || 'auto',
    re: requestedEngine || 'auto',
  });
  const cached = getCached(cacheKey);
  if (cached) return cached;

  const skillsCatalogText = buildCompactSkillsIndex();
  const ai = new GoogleGenAI({ apiKey: env.geminiApiKey });

  const nluPrompt = `You are Kashtrix's Human Natural Language Understanding (NLU) & Creative Direction Engine.
Analyze what the user ACTUALLY wants in natural human terms — even if their prompt is casual, Hinglish, Hindi, misspelled, short, or conversational. NEVER default to generic dark tech templates or hardcoded assumptions!

USER RAW PROMPT:
"""
${rawPrompt.slice(0, 2400)}
"""
OPTIONAL WEBSITE/REFERENCE URL: ${websiteUrl || 'None'}
FORMAT: ${aspectRatio} | TARGET DURATION: ${durationSec}s | REQUESTED SKILL: ${requestedSkill || 'auto'}

AVAILABLE VIDEO SKILLS (id | shortName | category | description):
${skillsCatalogText}

TASK:
1. Understand the user's TRUE human intent (what story, product, comparison, emotion, or business breakdown they want, who the audience is, and what language/tone they naturally expect).
2. If REQUESTED SKILL is "auto", choose the SINGLE best matching \`recommendedSkillId\` from the list above based on true meaning (NOT blind keyword matching! E.g. if they want a colorful brand ad -> "ae_kinetic_ad" or "viral_tech_listicle"; if they want a business revenue breakdown -> "business_documentary_animation"; if they want a funny 2D/3D village or historical cartoon -> "cartoon_kit_3d"; if they want Indian mythology -> "indian_mythology_puppet"; if they want a Rick-and-Morty lab comedy -> "anima_science"; if they want a bright product explainer -> "editorial_pastel" or "apple_light_3d"). If REQUESTED SKILL is NOT "auto", keep \`recommendedSkillId\` set to "${requestedSkill}".
3. Detect ALL real brand names mentioned (e.g. "YouTube", "Instagram", "Facebook", "TikTok", "Netflix", "McDonald's", "Costco", "Google", "Apple", "Kashtrix", etc.) so our renderer uses their authentic vector logos & official brand colors.
4. Design a 100% PROMPT-DRIVEN \`visualDirection\` palette (NEVER force dark black backgrounds unless the topic is dark/noir/horror/sci-fi/night!). Pick crisp, modern, harmonious colors with high text contrast (>= 4.5:1) and clean Google/bundled fonts from: ["Poppins", "Outfit", "Montserrat", "Inter", "Playfair Display", "Archivo Black", "Space Mono", "Nunito", "Lato"].
5. Detect \`audioDirection.wantsEcho\`: MUST be \`false\` unless the user explicitly asks for echo/reverb!
6. Extract any \`negativeConstraints\` (things the user does NOT want, e.g. "no dark mode", "no overlapping text", "no static slides", "no echo").
7. Write \`cleanCreativeBrief\`: rewrite/enhance their raw request into a crystal-clear, well-structured, high-retention creative brief (keeping EVERY user fact, language, brand, and scene idea intact).

Return strictly valid JSON:
{
  "understoodGoal": "1 crisp sentence describing what the user truly wants",
  "intentCategory": "brand_promo | explainer_infographic | business_documentary | character_story | mythology_tale | product_launch | sci_fi_thriller | comedy_cartoon | educational_listicle | emotional_drama",
  "recommendedSkillId": "exact skill id from the catalog above",
  "confidence": 92,
  "reasoning": "1 short human sentence explaining why this skill & visual style best fits their intent",
  "language": "en | hi | hinglish | ne",
  "forceHindi": false,
  "recommendedVoice": "en-US-AndrewNeural | en-US-AvaNeural | hi-IN-MadhurNeural | hi-IN-SwaraNeural",
  "brandsDetected": ["Brand1", "Brand2"],
  "visualDirection": {
    "mood": "bright_editorial | vibrant_infographic | sunlit_storybook | warm_theatre | crisp_light_studio | dark_cinematic | pastel_modern",
    "canvasBg": "#hex",
    "canvasCss": "CSS color or clean subtle gradient",
    "cardBg": "#hex",
    "primaryText": "#hex (strict >= 4.5:1 contrast against canvasBg)",
    "accentColor": "#hex",
    "secondaryAccent": "#hex",
    "headingFont": "Poppins",
    "bodyFont": "Inter"
  },
  "audioDirection": {
    "wantsEcho": false,
    "pacing": "relaxed | conversational | energetic",
    "musicMood": "short description of matched background music"
  },
  "negativeConstraints": ["list of explicit user bans or quality guardrails"],
  "cleanCreativeBrief": "Enhanced, crystal-clear prompt brief preserving 100% of the user's intent"
}`;

  try {
    const models = [env.geminiModel, 'gemini-2.5-flash-lite', 'gemini-flash-latest'].filter(Boolean);
    let parsed = null;
    for (const model of models) {
      try {
        const res = await ai.models.generateContent({
          model,
          contents: nluPrompt,
          config: { responseMimeType: 'application/json', temperature: 0.35 },
        });
        const cleanJson = String(res.text || '')
          .replace(/^```json\s*/i, '')
          .replace(/```$/i, '')
          .trim();
        parsed = JSON.parse(cleanJson);
        if (parsed && parsed.recommendedSkillId) break;
      } catch (err) {
        logger.warn(`NLU model ${model} fallback: ${err.status || err.message?.slice(0, 120)}`);
      }
    }

    if (!parsed) {
      return { ...baseDet, nluPowered: false, nluIntent: null };
    }

    const chosenId = userPinnedSkill
      ? requestedSkill
      : getSkillDefinition(parsed.recommendedSkillId)?.id || baseDet.skillId;
    const chosenSpec = getSkillDefinition(chosenId) || getSkillDefinition(baseDet.skillId);

    const refinedDet = autoDetectEngineAndSkill({
      prompt: rawPrompt,
      durationSec,
      voice: voice && voice !== 'auto' ? voice : parsed.recommendedVoice || baseDet.recommendedVoice,
      aspectRatio,
      requestedEngine,
      requestedSkill: chosenId,
      websiteUrl,
    });

    const result = {
      ...refinedDet,
      skillId: chosenId,
      skillName: chosenSpec?.name || refinedDet.skillName,
      shortName: chosenSpec?.shortName || refinedDet.shortName,
      reason: parsed.reasoning || refinedDet.reason,
      forceHindi:
        typeof parsed.forceHindi === 'boolean'
          ? parsed.forceHindi
          : refinedDet.forceHindi || parsed.language === 'hi' || parsed.language === 'hinglish',
      recommendedVoice:
        voice && voice !== 'auto'
          ? voice
          : parsed.recommendedVoice || refinedDet.recommendedVoice,
      nluPowered: true,
      nluIntent: {
        understoodGoal: parsed.understoodGoal || rawPrompt,
        intentCategory: parsed.intentCategory || 'explainer_infographic',
        confidence: Number(parsed.confidence) || 90,
        language: parsed.language || (refinedDet.forceHindi ? 'hi' : 'en'),
        brandsDetected: Array.isArray(parsed.brandsDetected) ? parsed.brandsDetected.slice(0, 10) : [],
        visualDirection: parsed.visualDirection || null,
        audioDirection: {
          wantsEcho: Boolean(parsed.audioDirection?.wantsEcho && wantsEchoHeuristic),
          pacing: parsed.audioDirection?.pacing || 'conversational',
          musicMood: parsed.audioDirection?.musicMood || 'clean studio underscore',
        },
        negativeConstraints: Array.isArray(parsed.negativeConstraints)
          ? parsed.negativeConstraints.slice(0, 10)
          : [],
        cleanCreativeBrief: parsed.cleanCreativeBrief || rawPrompt,
      },
    };

    setCached(cacheKey, result);
    return result;
  } catch (err) {
    logger.warn(`NLU intent analysis failed cleanly, using heuristic detector: ${err.message}`);
    return { ...baseDet, nluPowered: false, nluIntent: null };
  }
}
