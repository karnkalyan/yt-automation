import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import {
  EXTRA_EXTERNAL_SKILL_SPECS,
  EXTRA_SKILL_CONSTITUTIONS,
} from './externalSkillsCatalogExtra.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const backendRoot = path.resolve(__dirname, '../..');
const externalSkillsRoot = path.resolve(backendRoot, 'external-skill/extracted');

/**
 * Strictly strips any paid voice API references (e.g., ElevenLabs) from imported external skill docs
 * so all Kashtrix voice pipelines exclusively use free/local neural TTS (Edge-TTS + local FFmpeg SFX).
 */
function stripPaidVoiceApis(text = '') {
  return String(text || '')
    .replace(/elevenlabs_api_key/gi, 'LOCAL_FREE_TTS')
    .replace(/eleven\s*labs/gi, 'Kashtrix Free Neural TTS (Edge-TTS)')
    .replace(/paid\s+voice\s+api/gi, 'free local neural TTS');
}

function readSnippetSafe(relPath, maxChars = 1600) {
  try {
    const abs = path.join(externalSkillsRoot, relPath);
    if (!fs.existsSync(abs)) return '';
    return stripPaidVoiceApis(fs.readFileSync(abs, 'utf8').slice(0, maxChars).trim());
  } catch {
    return '';
  }
}

function existingAssets(relPaths = []) {
  return relPaths
    .map((rel) => path.join(externalSkillsRoot, rel))
    .filter((abs) => fs.existsSync(abs));
}

export const RENDER_ENGINES = [
  {
    id: 'auto',
    name: 'Auto-Select Best Engine (Recommended)',
    shortName: 'Auto Engine',
    description: 'Automatically picks the best Kashtrix Studio render pipeline for your prompt & duration.',
  },
  {
    id: 'hyperframes',
    name: 'Kashtrix Cinema Engine (Dynamic 3D & Storytelling)',
    shortName: 'Kashtrix Cinema',
    description: 'Full dynamic motion graphics, 3D hardware, storytelling scenes, neural voiceover & dynamic sound design.',
  },
  {
    id: 'infographic',
    name: 'Kashtrix Fast Vector (60fps Infographics)',
    shortName: 'Fast Vector 60fps',
    description: 'Fast 60fps animated vector infographic video with neural voiceover.',
  },
  {
    id: 'intro',
    name: 'Kashtrix Quick Intro (5–15s Bumper)',
    shortName: 'Quick Intro',
    description: 'Ultra-fast 60fps 5–15 second channel bumper or animated title card.',
  },
];

const EXTERNAL_SKILL_SPECS = [
  {
    id: 'faceless_deep_dive',
    name: 'Faceless: Deep Dive 3D ("What Happens If?")',
    shortName: 'Deep Dive 3D',
    category: 'External · Faceless Shorts',
    source: 'external',
    packageName: 'faceless-shorts-skill',
    defaultAspectRatio: '9:16',
    defaultDurationSec: 40,
    recommendedVoice: 'en-US-AndrewNeural',
    description: 'Zack D. Films style 3D science & body X-ray explainer: sunlit real world → cyan X-ray cutaway → macro red interior.',
    docPaths: ['faceless-shorts-skill/faceless-shorts/styles/deep-dive/STYLE.md'],
    keywords: [
      'what happens if', 'what if you', 'deep dive', 'zack d', 'hold your breath',
      'inside the body', 'human body', 'x-ray', 'xray', 'organ', 'lungs', 'heart',
      'brain', 'blood vessel', 'stomach', 'skeleton', 'anatomy', 'biology', 'science experiment',
    ],
    fallbackDirective: `EXTERNAL SKILL — FACELESS DEEP DIVE 3D ("What happens if…?" science & body explainer):
- Move across 3 distinct visual worlds: (A) Warm sunlit real-world set, (B) Cyan glass X-ray cutaway (#4FD1E8) with glowing skeleton/internal structures, (C) Deep red macro interior (#B8283A) with subtle atmospheric depth.
- Use Three.js WebGL (KashtrixFX.createThreeUIFiberStage or custom THREE scene) + clean leader-line diagnostic labels, dark metric pills, and crisp warning signs (NO gore!).
- Always keep camera smoothly drifting/pushing in via GSAP timeline. Crisp 1-3 word bold captions with one yellow highlight word.`,
  },
  {
    id: 'faceless_night_file',
    name: 'Faceless: Night File 3D (Unsolved Mystery)',
    shortName: 'Night File 3D',
    category: 'External · Faceless Shorts',
    source: 'external',
    packageName: 'faceless-shorts-skill',
    defaultAspectRatio: '9:16',
    defaultDurationSec: 42,
    recommendedVoice: 'en-US-ChristopherNeural',
    description: 'Quiet uneasy 3D mystery/true-crime: dark rooms with ONE spotlight cone, red glowing subject, typewriter dates & evidence files.',
    docPaths: ['faceless-shorts-skill/faceless-shorts/styles/night-file/STYLE.md'],
    keywords: [
      'unsolved', 'mystery', 'true crime', 'disappeared', 'vanished', 'night file',
      'case file', 'fbi', 'detective', 'conspiracy', 'creepy', 'dark truth',
      'missing', 'db cooper', 'hijack', 'secret file', 'classified', 'investigation',
    ],
    fallbackDirective: `EXTERNAL SKILL — FACELESS NIGHT FILE 3D (Unsolved mystery & investigative documentary):
- Dark near-black canvas (#07080C) with ONE dramatic spotlight cone per scene; everything else falls into shadow.
- RED (#DC2626) is reserved EXCLUSIVELY for the subject silhouette glow and evidence markings (red hand-drawn SVG circle, UNSOLVED stamp, red string on case wall).
- Include monospace typewriter date stamps top-left (Space Mono / JetBrains Mono, e.g. "NOV 24, 1971 · CASE FILE"), tilted polaroid/case-file evidence cards, redacted black bars, and slow deliberate 3-5s camera pushes. No faces, no gore.`,
  },
  {
    id: 'faceless_inside_out',
    name: 'Faceless: Inside Out 2D (Flat Cutaway)',
    shortName: 'Inside Out 2D',
    category: 'External · Faceless Shorts',
    source: 'external',
    packageName: 'faceless-shorts-skill',
    defaultAspectRatio: '9:16',
    defaultDurationSec: 35,
    recommendedVoice: 'en-US-AndrewNeural',
    description: 'Flat 2D vector cutaway explainer: warm cream #F4F1EA canvas, cyan X-ray mode, myth-busted red X slams & yellow highlight keywords.',
    docPaths: ['faceless-shorts-skill/faceless-shorts/styles/inside-out/STYLE.md'],
    keywords: [
      'inside out', 'swallow', 'myth busted', 'cutaway', 'flat 2d explainer',
      'how does', 'digest', 'caffeine', 'sugar', 'sleep', 'energy drink',
      'fast food', 'microplastics', 'vitamin', 'health myth',
    ],
    fallbackDirective: `EXTERNAL SKILL — FACELESS INSIDE OUT 2D (Flat 2D cutaway science explainer):
- Strictly FLAT vector SVG shapes ONLY — ZERO gradients, ZERO neon glow, ZERO blur! Depth comes purely from flat darker/lighter shades.
- Exact palette: warm cream background #F4F1EA, deep ink #1A1A1E, organ pink #E57A8A, danger red #D62839, X-ray cyan #4FD1E8 (only for cutaway mode), highlight yellow #FFD43B.
- Fast energetic visual beats: hook question -> X-ray cutaway -> macro SVG mechanism -> Myth Busted giant Red X slam -> real twist payoff!`,
  },
  {
    id: 'faceless_stick_story',
    name: 'Faceless: Stick Story (Survival Steps)',
    shortName: 'Stick Story',
    category: 'External · Faceless Shorts',
    source: 'external',
    packageName: 'faceless-shorts-skill',
    defaultAspectRatio: '9:16',
    defaultDurationSec: 38,
    recommendedVoice: 'en-US-BrianNeural',
    description: 'Expressive black stick figures with big acting white eyes, day/night illustrated rooms & gold numbered survival step cards.',
    docPaths: ['faceless-shorts-skill/faceless-shorts/styles/stick-story/STYLE.md'],
    keywords: [
      'what would you do', 'survival', 'survive', 'stick figure', 'stick story',
      'power outage', 'earthquake', 'emergency', 'steps to survive', 'blackout',
      'life hack', 'escape', 'trapped', 'stranded', 'if you are ever',
    ],
    fallbackDirective: `EXTERNAL SKILL — FACELESS STICK STORY ("What would you do if…?" survival guide):
- Expressive custom SVG ink-black stick figures with BIG animated white eyes & eyebrows that react first on every beat (worried, shocked, determined, relieved). On night backgrounds, add a subtle crisp warm rim outline so black stick figures stand out cleanly.
- GOLD (#F59E0B) numbered step cards ("STEP 1", "STEP 2", "STEP 3") popping cleanly at top/upper-center; RED for danger X, GREEN for safe checkmark.
- Illustrated flat SVG room/environment scenes switching from tense night-blue problem scenes to bright daylight safe resolution.`,
  },
  {
    id: 'faceless_paper_atlas',
    name: 'Faceless: Paper Atlas (Cut-Paper History)',
    shortName: 'Paper Atlas',
    category: 'External · Faceless Shorts',
    source: 'external',
    packageName: 'faceless-shorts-skill',
    defaultAspectRatio: '9:16',
    defaultDurationSec: 42,
    recommendedVoice: 'en-GB-RyanNeural',
    description: 'Storybook cut-paper history on aged parchment: animated crimson map routes, gold era date ribbons & wax seals.',
    docPaths: ['faceless-shorts-skill/faceless-shorts/styles/paper-atlas/STYLE.md'],
    keywords: [
      'history', 'paper atlas', 'empire', 'ancient', 'century', '1666', '1800', '1900',
      'kingdom', 'dynasty', 'map', 'war', 'route', 'expedition', 'burned down',
      'colonial', 'roman', 'mughal', 'civilization', 'historical', 'origin of',
    ],
    fallbackDirective: `EXTERNAL SKILL — FACELESS PAPER ATLAS (Storybook cut-paper history documentary):
- Aged warm parchment canvas (#EFE4CE) with layered cut-paper SVG shapes (subtle crisp paper edge + soft drop shadow). Night eras use a deep navy parchment wash.
- CRIMSON (#B91C1C) exclusively for dashed animated map routes, targets, fire/markers, and the key accent word; GOLD (#D4AF37) exclusively for era date ribbons (e.g. "1666") and wax seals.
- Open with map geography -> animated dashed route drawing via stroke-dashoffset -> period cut-paper silhouettes & artifacts -> horizontal timeline bar -> Playfair Display / EB Garamond editorial typography.`,
  },
  {
    id: 'faceless_tall_tale',
    name: 'Faceless: Tall Tale 3D (Funny True Story)',
    shortName: 'Tall Tale 3D',
    category: 'External · Faceless Shorts',
    source: 'external',
    packageName: 'faceless-shorts-skill',
    defaultAspectRatio: '9:16',
    defaultDurationSec: 45,
    recommendedVoice: 'en-US-AndrewNeural',
    description: 'Cheeky funny true stories: bold ink-outlined 2D cartoon characters with smug/shock expressions in bright sunny stylized sets.',
    docPaths: ['faceless-shorts-skill/faceless-shorts/styles/tall-tale/STYLE.md'],
    keywords: [
      'funny true story', 'tall tale', 'loophole', 'craziest', 'insane true story',
      'bizarre', 'ridiculous', 'scam', 'con artist', 'outsmarted', 'cheated the system',
      'weird history', 'mailed', 'absurd', 'comedy story',
    ],
    fallbackDirective: `EXTERNAL SKILL — FACELESS TALL TALE (Playful cheeky true story):
- Bright sunny, saturated storybook world (midday sky, warm interiors, pink sunset twist) populated by bold ink-outlined 2D vector cartoon cutout characters (big round white heads, expressive smug/shock/laugh faces, hats/props).
- Open on the most absurd surprising hook, then rewind ("See...") and play out the clever loophole step-by-step with snappy reaction beats, rubber-stamp overlays ("BANNED", "LOOPHOLE"), and punchy comedic timing.`,
  },
  {
    id: 'modern_2d_character',
    name: 'Modern 2D Character Studio (Swiss Editorial)',
    shortName: 'Modern 2D Character',
    category: 'External · 2D Character Studio',
    source: 'external',
    packageName: 'modern-2d-character-studio',
    defaultAspectRatio: '16:9',
    defaultDurationSec: 45,
    recommendedVoice: 'en-US-AndrewNeural',
    description: 'Clean Swiss editorial matte off-white #F6F6F3 + deep charcoal #18181B + 1px hairlines + flat-vector 2D character scenes (Aarav/Meera).',
    docPaths: [
      'modern-2d-character-studio/modern-2d-character-studio/references/style-guide.md',
      'modern-2d-character-studio/modern-2d-character-studio/SKILL.md',
    ],
    assetPaths: [
      'modern-2d-character-studio/modern-2d-character-studio/characters/aarav_expression_sheet.png',
      'modern-2d-character-studio/modern-2d-character-studio/characters/meera_expression_sheet.png',
    ],
    keywords: [
      '2d character', 'character studio', 'aarav', 'meera', 'editorial character',
      'swiss editorial', 'flat vector character', 'startup story', 'founder story',
      'career', 'productivity story', 'developer life', 'office story', 'saas story',
    ],
    fallbackDirective: `EXTERNAL SKILL — MODERN 2D CHARACTER STUDIO (Swiss Editorial + Flat-Vector 2D Characters):
- Palette STRICTLY: Warm Paper White canvas #F6F6F3, Pure White cards #FFFFFF, Deep Charcoal ink #18181B, Warm Slate muted #6B6B68, Architectural Gray 1px hairlines #E0E0DC, Signal Terracotta accent #D94E2A, Technical Blue #0052FF, Forest Green #1F7A4C.
- ZERO neon glows, ZERO dark purple/cyan gradients, ZERO glassmorphism blur! Leave generous 35% clean negative space.
- Draw expressive clean flat-vector 2D SVG characters (uniform #18181B charcoal outlines, flat 2-tone cel shading, subtle breathing sway & blink via GSAP) alongside crisp Swiss-grid UI mockups, JetBrains Mono index tags ("01 / WORKFLOW"), and masked baseline text slides.`,
  },
  {
    id: 'viral_india_hindi',
    name: 'Viral India Hindi (9:16 Paper-Cutout Cartoon)',
    shortName: 'Viral India Hindi',
    category: 'External · Viral India Hindi',
    source: 'external',
    packageName: 'Viral_india_Skill_file',
    defaultAspectRatio: '9:16',
    defaultDurationSec: 52,
    recommendedVoice: 'hi-IN-MadhurNeural',
    forceHindi: true,
    description: 'Pure Devanagari Hindi 9:16 emotional "Hidden Truth" cartoon Short: flat geometric paper-cutout characters, warm day → night-blue mood shift & seamless loop.',
    docPaths: [
      'Viral_india_Skill_file/viral-india-skill-file/references/style-guide.md',
      'Viral_india_Skill_file/viral-india-skill-file/SKILL.md',
    ],
    assetPaths: [
      'Viral_india_Skill_file/viral-india-skill-file/characters/style_guide_sheet.png',
    ],
    keywords: [
      'shinchan', 'doraemon', 'nobita', 'hattori', 'ninja hattori', 'motu patlu',
      'tom and jerry', 'chhota bheem', 'hidden truth', 'hindi cartoon', 'viral india',
      'emotional hindi', 'devanagari', 'cartoon story', 'misae', 'hiroshi', 'shiro',
      'sad truth', 'hindi short', 'kya aapko pata hai', 'asli sach',
    ],
    fallbackDirective: `EXTERNAL SKILL — VIRAL INDIA HINDI PAPER-CUTOUT CARTOON (9:16 Emotional "Hidden Truth" Short):
- LANGUAGE: Spoken narration MUST be 100% natural emotional Hindi (Devanagari script, warm heartfelt storytelling, NO robotic English jargon!). End the final line as a seamless open loop that connects right back to Scene 1!
- VISUAL STYLE: Minimalist flat geometric 2D paper-cutout sticker-style cartoon illustration (clean bold outlines, crisp flat colors, eye-level open-floor room/park backgrounds with characters anchored cleanly on the floor above the bottom caption bar).
- MOOD ARC: Start in warm golden daylight/pastel tones (nostalgic childhood comedy), shift at the emotional twist into deep melancholic night-blue (#0F172A / #1E3A5F with soft moonlight glow), then land on a touching quiet payoff with comic callout bubbles and subtle heart/sparkle accents.`,
  },
];

const BUILT_IN_SKILL_SPECS = [
  {
    id: 'swiss_editorial',
    name: 'Swiss Editorial Boutique Studio',
    shortName: 'Swiss Editorial Studio',
    category: 'Built-In · Kashtrix Pro',
    source: 'built-in',
    defaultAspectRatio: '16:9',
    defaultDurationSec: 90,
    recommendedVoice: 'en-US-AndrewNeural',
    description: 'Boutique studio discipline: matte off-white #F6F6F3, 1px hairlines #E0E0DC, flat charcoal contrast section, masked baseline text reveals & zero neon.',
    keywords: [
      'swiss grid', 'editorial', 'boutique', 'hairline', 'off-white', '#f6f6f3',
      'no neon', 'brand film', 'brand promotional', 'simulcast',
      'voice agent', 'corporate film', 'architectural', 'minimalist brand', 'agency reel',
    ],
  },
  {
    id: 'viral_tech_listicle',
    name: 'Viral Tech Tools Listicle Reel (Fast Kinetic)',
    shortName: 'Viral Tech Listicle',
    category: 'Built-In · Kashtrix Pro',
    source: 'built-in',
    defaultAspectRatio: '9:16',
    defaultDurationSec: 55,
    recommendedVoice: 'hi-IN-MadhurNeural',
    description: 'High-retention Hinglish/English tech tools & Top-5 listicle Shorts: numbered pop badges, ReactBits RotatingText/FallingText/DecryptedText & rapid UI demos.',
    keywords: [
      '5 tools', 'top 5', 'top 3', 'paid ai tools', 'free ai tools', 'bhool jao',
      'google ke', 'best ai tools', 'secret tools', 'tools dekho', 'listicle',
      '5 minutes', 'ai hacks', 'free websites',
    ],
  },
  {
    id: 'apple_light_3d',
    name: 'Apple Keynote Light-Mode 3D Product Film',
    shortName: 'Apple Light 3D',
    category: 'Built-In · Kashtrix Pro',
    source: 'built-in',
    defaultAspectRatio: '16:9',
    defaultDurationSec: 60,
    recommendedVoice: 'en-US-AndrewNeural',
    description: 'Bright luminous white/silver studio canvas with 2x-supersampled Three.js 3D hardware (iPhone, Fold, Silicon Chip) & crisp spec matrices.',
    keywords: [
      'iphone', 'fold', 'foldable', 'apple', 'macbook', 'ipad', 'samsung', 'galaxy',
      'pixel', 'smartphone', 'gadget', 'hardware', 'keynote', 'light mode', 'product launch',
      'chip', 'processor', 'a20', 'm5', 'spec comparison', 'tech review',
    ],
  },
  {
    id: 'threejs_3d',
    name: 'ThreeUI 3D WebGL Physical Glass & Fiber',
    shortName: 'ThreeUI 3D WebGL',
    category: 'Built-In · Kashtrix Pro',
    source: 'built-in',
    defaultAspectRatio: '16:9',
    defaultDurationSec: 45,
    recommendedVoice: 'en-US-AndrewNeural',
    description: 'Dark cinematic Three.js PBR Physical Glass, Fiber Optic Highway, Voxel Matrix & 3D Tech Architecture HUD.',
    keywords: [
      '3d', 'threejs', 'three.js', 'webgl', 'fiber', 'olt', 'onu', 'oss', 'bss', 'acs',
      'tr-069', 'network', 'isp', 'telecom', 'server', 'cloud', 'voxel', 'hologram',
      'quantum', 'neural', 'ai agent', 'robotics', 'cybersecurity', 'datacenter',
    ],
  },
  {
    id: 'split_horizon_kinetic',
    name: 'Split-Horizon Mask & Word Pop-Up Wave',
    shortName: 'Split-Horizon Kinetic',
    category: 'Built-In · Kashtrix Pro',
    source: 'built-in',
    defaultAspectRatio: '9:16',
    defaultDurationSec: 30,
    recommendedVoice: 'en-US-AndrewNeural',
    description: 'Minimalist viral motion-designer typography with razor-thin split horizon line reveals and dynamic word-by-word pop-up waves.',
    keywords: [
      'kinetic text', 'word pop', 'split horizon', 'quote', 'manifesto', 'mindset',
      'motivation', 'copywriting', 'minimalist reel', 'typography reel', 'hook video',
    ],
  },
  {
    id: 'tactile_paper_craft',
    name: 'Tactile Craft-Paper & Bauhaus Explainer',
    shortName: 'Tactile Paper Craft',
    category: 'Built-In · Kashtrix Pro',
    source: 'built-in',
    defaultAspectRatio: '16:9',
    defaultDurationSec: 45,
    recommendedVoice: 'en-US-AndrewNeural',
    description: 'Warm craft-paper grain canvas, dashed blueprint cards, Bauhaus color dots & staggered 3x3 mosaic workflows.',
    keywords: [
      'craft paper', 'bauhaus', 'blueprint', 'workflow', 'strategy', 'plan', 'roadmap',
      'framework', 'business model', 'system design', 'ai workflow',
    ],
  },
  {
    id: 'chrome_eclipse_viral',
    name: 'Viral Chrome Eclipse & High-Contrast Hook',
    shortName: 'Chrome Eclipse',
    category: 'Built-In · Kashtrix Pro',
    source: 'built-in',
    defaultAspectRatio: '9:16',
    defaultDurationSec: 30,
    recommendedVoice: 'en-US-ChristopherNeural',
    description: 'Pure-black canvas with glowing amber solar eclipse ring, metallic chrome typography & explosive vermilion slam words.',
    keywords: [
      'eclipse', 'chrome', 'viral hook', 'bold announcement', 'teaser', 'trailer',
      'future warning', 'shocking ai', 'controversial', 'disrupt',
    ],
  },
  {
    id: 'glass_prompt_ui',
    name: 'Prompt-to-Result Glass UI Motion',
    shortName: 'Glass Prompt UI',
    category: 'Built-In · Kashtrix Pro',
    source: 'built-in',
    defaultAspectRatio: '16:9',
    defaultDurationSec: 35,
    recommendedVoice: 'en-US-EmmaNeural',
    description: 'Airy pastel mesh with live-typing frosted AI prompt bar, animated cursor click & sliding output preview cards.',
    keywords: [
      'prompt', 'chatgpt', 'gemini', 'claude', 'ai tool', 'how to prompt', 'ai demo',
      'generate with ai', 'no code', 'ai app',
    ],
  },
  {
    id: 'flat_cartoon',
    name: 'Flat Cartoon Explainer (Kurzgesagt Style)',
    shortName: 'Flat Cartoon',
    category: 'Built-In · Kashtrix Pro',
    source: 'built-in',
    defaultAspectRatio: '16:9',
    defaultDurationSec: 50,
    recommendedVoice: 'en-GB-RyanNeural',
    description: 'Warm illustrated flat vector world (space, planets, machines, characters, rockets) with bouncy Kurzgesagt motion.',
    keywords: [
      'kurzgesagt', 'cartoon', 'space', 'planet', 'universe', 'sun', 'black hole',
      'climate', 'earth', 'evolution', 'rocket', 'illustrated explainer', 'kids science',
    ],
  },
  {
    id: 'kinetic_3d_type',
    name: 'Kinetic 3D Typography & Swiss Poster',
    shortName: 'Kinetic 3D Type',
    category: 'Built-In · Kashtrix Pro',
    source: 'built-in',
    defaultAspectRatio: '16:9',
    defaultDurationSec: 30,
    recommendedVoice: 'en-US-AndrewNeural',
    description: 'Massive 3D-perspective typography slams, bold color-blocked full-bleed canvases & giant cropped numerals.',
    keywords: [
      '3d type', 'poster', 'swiss', 'bold typography', 'top 5', 'top 10', 'countdown',
      'stats', 'numbers', 'facts', 'fast paced',
    ],
  },
  {
    id: 'real_ui_launch',
    name: 'Real-UI Product Launch & SaaS Demo',
    shortName: 'Real-UI Launch',
    category: 'Built-In · Kashtrix Pro',
    source: 'built-in',
    defaultAspectRatio: '16:9',
    defaultDurationSec: 45,
    recommendedVoice: 'en-US-AndrewNeural',
    description: 'macOS browser chrome, live SaaS dashboard mockups, typing CLI terminals, moving mouse cursor clicks & toast alerts.',
    keywords: [
      'saas', 'website', 'app launch', 'dashboard', 'software', 'platform', 'crm',
      'billing', 'demo', 'terminal', 'cli', 'api', 'coding', 'local ai pc', 'ollama', 'deepseek',
    ],
  },
  {
    id: 'newspaper_editorial',
    name: 'Editorial Newspaper & Documentary Collage',
    shortName: 'Newspaper Editorial',
    category: 'Built-In · Kashtrix Pro',
    source: 'built-in',
    defaultAspectRatio: '16:9',
    defaultDurationSec: 45,
    recommendedVoice: 'en-GB-RyanNeural',
    description: 'Textured newsprint canvas, animated yellow highlighter sweeps, red-ink SVG circles & archival documentary clippings.',
    keywords: [
      'newspaper', 'documentary', 'article', 'headline', 'news', 'economy', 'finance',
      'stock market', 'wall street', 'crash', 'scandal', 'business case study', '1969', 'report',
    ],
  },
  {
    id: 'editorial_pastel',
    name: 'Editorial Pastel Motion (Studio Cards)',
    shortName: 'Editorial Pastel',
    category: 'Built-In · Kashtrix Pro',
    source: 'built-in',
    defaultAspectRatio: '16:9',
    defaultDurationSec: 45,
    recommendedVoice: 'en-US-EmmaNeural',
    description: 'Soft lavender-ice pastel studio canvas with pure white floating cards, animated speedometer dials & smooth growth curves.',
    keywords: [
      'pastel', 'clean ui', 'minimal studio', 'metrics', 'growth chart', 'speedometer',
      'analytics', 'marketing', 'brand', 'explainer',
    ],
  },
  {
    id: 'generative_canvas',
    name: 'Generative Canvas 2D & Data Art',
    shortName: 'Generative Canvas',
    category: 'Built-In · Kashtrix Pro',
    source: 'built-in',
    defaultAspectRatio: '16:9',
    defaultDurationSec: 40,
    recommendedVoice: 'en-US-AndrewNeural',
    description: 'Deterministic HTML5 Canvas particle constellations, glowing sine ribbons, orbital radars & live numeric counters.',
    keywords: [
      'generative', 'particles', 'audio wave', 'math', 'algorithm', 'data art',
      'crypto', 'blockchain', 'signal', 'physics', 'frequency',
    ],
  },
  {
    id: 'mascot_explainer_2d',
    name: '2D Mascot Host & Floating Cards Explainer',
    shortName: '2D Mascot Host',
    category: 'Built-In · 2D Storytelling',
    source: 'built-in',
    defaultAspectRatio: '9:16',
    defaultDurationSec: 35,
    recommendedVoice: 'en-US-AndrewNeural',
    styleTags: ['2D Mascot', 'Floating UI Cards', 'Orbital Nodes', '9:16 Viral'],
    previewPalette: ['#F7F3EB', '#E05A3B', '#18181B'],
    description: 'Cute animated 2D mascot host anchored at bottom center (blinking, lip-sync, pointing hand) while floating UI cards, phone mockups, arrows, or glowing orbital skill nodes animate overhead.',
    keywords: [
      'mascot', 'explainer reel', 'ai animated reel', 'floating cards', 'pointing character',
      'read and write', 'orbital nodes', 'claude skills', 'creator mascot', 'how to create',
    ],
  },
  {
    id: 'editorial_data_story',
    name: 'Editorial Charts, Block Grids & Prompt UI',
    shortName: 'Editorial Data UI',
    category: 'Built-In · Motion Graphics',
    source: 'built-in',
    defaultAspectRatio: '9:16',
    defaultDurationSec: 35,
    recommendedVoice: 'en-US-AndrewNeural',
    styleTags: ['Cream/Ice Canvas', 'Animated Charts', 'Prompt Bar', 'Serif + Sans'],
    previewPalette: ['#F5EFE6', '#C85A32', '#1C1917'],
    description: 'Warm ivory or soft ice-blue editorial canvas with giant step watermarks (01, 02), animated SVG bar charts & block-grid counters, hand-drawn ink icons, and floating prompt/CTA pill bars.',
    keywords: [
      'bar chart', 'data story', 'block grid', 'free tokens', 'prompt bar', 'install skill',
      'minimal explainer', 'what if your idea', 'plugins', 'editorial ui',
    ],
  },
  {
    id: 'ai_video_editor',
    name: 'Autonomous AI Video Editor (Footage & Audio-Aware)',
    shortName: 'AI Auto-Editor',
    category: 'Built-In · Kashtrix NLE Skill',
    source: 'built-in',
    defaultAspectRatio: '16:9',
    defaultDurationSec: 45,
    recommendedVoice: 'auto',
    styleTags: ['NLE Auto-Edit', 'Silence Trim', 'Dynamic SFX', 'Audio Ducking', 'Word Captions'],
    previewPalette: ['#2B0D3A', '#4A1B7A', '#E11D72'],
    description: 'Analyzes uploaded footage & audio with smart silence/scene detection + speech-to-text, trims dead air, sequences hook-first cuts, adds transitions, sound effects, audio ducking & animated word captions non-destructively.',
    keywords: [
      'edit footage', 'auto edit', 'video editor', 'trim silence', 'remove pauses',
      'jump cut', 'nle', 'timeline edit', 'audio ducking', 'raw clips',
    ],
  },
];

export const ALL_EXTERNAL_SKILL_SPECS = [...EXTERNAL_SKILL_SPECS, ...EXTRA_EXTERNAL_SKILL_SPECS];
export const ALL_SKILLS = [...ALL_EXTERNAL_SKILL_SPECS, ...BUILT_IN_SKILL_SPECS];

export const SKILL_VISUAL_CONSTITUTIONS = {
  ...EXTRA_SKILL_CONSTITUTIONS,
  mascot_explainer_2d: {
    canvasBg: '#F7F3EB',
    canvasCss: '#F7F3EB',
    primaryText: '#18181B',
    accentColor: '#E05A3B',
    secondaryAccent: '#16A34A',
    captionBg: 'rgba(24, 24, 27, 0.92)',
    captionText: '#FFFFFF',
    headingFont: 'Playfair Display',
    bodyFont: 'Inter',
    monoFont: 'JetBrains Mono',
    forbidGraphGrid: true,
    forbidDashboardCards: false,
    visualDevices: [
      'MASCOT_HOST_FLOATING_PHONE_REVEAL',
      'MASCOT_POINTING_TWO_NODE_ARROW',
      'DARK_ORBITAL_SKILL_CONSTELLATION',
      'RESULT_CARD_CHECKMARK_POPUP',
      'MASCOT_OUTRO_CTA',
    ],
    layoutDirective: '2D ILLUSTRATED MASCOT HOST + FLOATING CARDS EXPLAINER! Anchor an expressive bespoke 2D flat-vector mascot host (custom hat/glasses/outfit matching prompt, blinking eyes, lip-synced speaking mouth, animated pointing/gesturing hand) at the lower-center of the SVG canvas (y=68%..95%). In the upper-middle stage (y=16%..62%), animate crisp floating UI cards, phone mockups, dashed connector arrows, or glowing orbital skill nodes synced to the voiceover, topped with bold sans + italic accent serif headlines! Honor warm cream (#F7F3EB) for light prompts or deep obsidian (#0B0A0D) with amber orbital rings for dark prompts.',
  },
  editorial_data_story: {
    canvasBg: '#F5EFE6',
    canvasCss: '#F5EFE6',
    primaryText: '#1C1917',
    accentColor: '#C85A32',
    secondaryAccent: '#2563EB',
    captionBg: 'rgba(28, 25, 23, 0.92)',
    captionText: '#FFFFFF',
    headingFont: 'Playfair Display',
    bodyFont: 'Inter',
    monoFont: 'JetBrains Mono',
    forbidGraphGrid: true,
    forbidDashboardCards: false,
    visualDevices: [
      'WATERMARK_STEP_PROMPT_PILL',
      'ANIMATED_TERRACOTTA_BAR_CHART',
      'BLOCK_GRID_METRIC_COUNTER',
      'INK_LINE_ICON_KINETIC_HOOK',
      'CLEAN_CTA_CARD_OUTRO',
    ],
    layoutDirective: 'CLEAN EDITORIAL DATA & PROMPT UI MOTION! Warm matte ivory (#F5EFE6) or soft ice-blue (#EFF4FB) canvas with huge subtle watermark step numbers (01, 02), crisp Playfair italic serif + bold Inter sans typography, animated SVG bar charts / block-grid counters / minimal ink icons (rocket, checkmarks), and sleek floating rounded prompt or CTA pills.',
  },
  viral_india_hindi: {
    canvasBg: '#FEF3C7',
    canvasCss: 'linear-gradient(180deg, #FDE68A 0%, #FEF3C7 55%, #FFFBEB 100%)',
    primaryText: '#1C1917',
    accentColor: '#EA580C',
    secondaryAccent: '#1E3A8A',
    captionBg: 'rgba(28, 25, 23, 0.92)',
    captionText: '#FDE047',
    headingFont: 'Poppins',
    bodyFont: 'Nunito',
    monoFont: 'Space Mono',
    forbidGraphGrid: true,
    forbidDashboardCards: true,
    visualDevices: [
      'PAPER_CUTOUT_ROOM_HOOK',
      'EXPRESSIVE_CARTOON_CHARACTER_SCENE',
      'EMOTIONAL_NIGHT_REVEAL',
      'SPLIT_BEFORE_AFTER_STORY',
      'WARM_MORAL_OUTRO_CARD',
    ],
    sceneMoods: [
      { bg: 'linear-gradient(180deg, #7DD3FC 0%, #FEF3C7 70%, #F5D0A9 100%)', ink: '#1C1917' },
      { bg: 'linear-gradient(180deg, #FDE68A 0%, #FED7AA 65%, #FDBA74 100%)', ink: '#1C1917' },
      { bg: 'linear-gradient(180deg, #0F172A 0%, #1E3A5F 60%, #1E293B 100%)', ink: '#F8FAFC' },
      { bg: 'linear-gradient(180deg, #1E1B4B 0%, #312E81 65%, #0F172A 100%)', ink: '#F8FAFC' },
      { bg: 'linear-gradient(180deg, #0F172A 0%, #1E293B 100%)', ink: '#FEF08A' },
    ],
    layoutDirective: 'FULL-SCREEN ILLUSTRATED PAPER-CUTOUT STORY SCENE! Draw a LARGE expressive flat geometric cartoon character + open room/park floor environment filling 65-75% of the frame (floor horizon at y=68%). ZERO graph-paper grids, ZERO SaaS metric cards, ZERO tiny boxes at the top, ZERO KPI charts!',
  },
  modern_2d_character: {
    canvasBg: '#161920',
    canvasCss: '#161920',
    primaryText: '#F4F4F0',
    accentColor: '#C83E2B',
    secondaryAccent: '#E5A93B',
    captionBg: 'rgba(17, 17, 18, 0.94)',
    captionText: '#F4F4F0',
    headingFont: 'Montserrat',
    bodyFont: 'Inter',
    monoFont: 'JetBrains Mono',
    forbidGraphGrid: true,
    forbidDashboardCards: true,
    visualDevices: [
      'ANIMATED_SVG_SPLIT_ROOM_CALL',
      'CLIP_PATH_ARCHITECTURAL_SCENE_REVEAL',
      'ILLUSTRATED_CORRIDOR_OR_STAIRWELL_STAGE',
      'PERSPECTIVE_DOOR_AND_SHADOW_MOTION',
      'RIGGED_CHARACTER_CLOSEUP_EXPRESSION_MORPH',
    ],
    layoutDirective: 'TRUE 100% ANIMATED 2D VECTOR SVG STORYTELLING (NEVER static PNG stickers on a plain white box!). Draw FULL-BLEED illustrated SVG environments matching the story (dim night apartment, elevator corridor with sliding clip-path doors, stairwell with railing, perspective hallway door with light slit & shadows) AND build RIGGED ANIMATED SVG CHARACTERS with separate <g> layers for head, moving pupils, blinking eyelids, 3-state mouth lip-sync, and arms holding phones/props! Use clip-path scene wipes and zero white dashboard boxes!',
  },
  faceless_deep_dive: {
    canvasBg: '#050B14',
    canvasCss: 'radial-gradient(circle at 50% 40%, #0C253D 0%, #050B14 75%)',
    primaryText: '#F8FAFC',
    accentColor: '#4FD1E8',
    secondaryAccent: '#B8283A',
    captionBg: 'rgba(5, 11, 20, 0.9)',
    captionText: '#FACC15',
    headingFont: 'Archivo Black',
    bodyFont: 'Inter',
    monoFont: 'Space Mono',
    forbidGraphGrid: true,
    forbidDashboardCards: true,
    visualDevices: [
      'XRAY_CUTAWAY_ANATOMY',
      '3D_INTERNAL_MECHANISM_ZOOM',
      'CRIMSON_DANGER_IMPACT_STAGE',
      'LEADER_LINE_SCIENTIFIC_DIAGRAM',
      'RESOLUTION_HEALING_REVEAL',
    ],
    sceneMoods: [
      { bg: 'linear-gradient(180deg, #1E293B 0%, #0F172A 100%)', ink: '#F8FAFC' },
      { bg: 'radial-gradient(circle at 50% 45%, #083344 0%, #04101A 80%)', ink: '#ECFEFF' },
      { bg: 'radial-gradient(circle at 50% 50%, #450A0A 0%, #1C0508 85%)', ink: '#FEF2F2' },
      { bg: 'radial-gradient(circle at 50% 45%, #083344 0%, #04101A 80%)', ink: '#ECFEFF' },
    ],
    layoutDirective: 'DARK 3D X-RAY SCIENCE EXPLAINER (Zack D. Films style)! Full-bleed atmospheric 3D / cyan X-ray cutaway SVG anatomy filling the center frame with leader-line callout pills. ZERO white background, ZERO graph-paper grids, ZERO corporate cards!',
  },
  faceless_night_file: {
    canvasBg: '#07080C',
    canvasCss: 'radial-gradient(circle at 50% 20%, #18181B 0%, #07080C 70%)',
    primaryText: '#F5F5F4',
    accentColor: '#DC2626',
    secondaryAccent: '#A8A29E',
    captionBg: 'rgba(7, 8, 12, 0.94)',
    captionText: '#F5F5F4',
    headingFont: 'Space Mono',
    bodyFont: 'JetBrains Mono',
    monoFont: 'Space Mono',
    forbidGraphGrid: true,
    forbidDashboardCards: true,
    visualDevices: [
      'SPOTLIGHT_NOIR_SILHOUETTE',
      'CASE_FILE_RED_EVIDENCE_BOARD',
      'TIMELINE_TYPEWRITER_LOG',
      'RED_STRING_CONSPIRACY_MAP',
      'UNSOLVED_STAMP_OUTRO',
    ],
    layoutDirective: 'DARK NOIR TRUE-CRIME DOCUMENTARY! Pitch-black canvas with ONE dramatic spotlight cone, RED (#DC2626) glowing subject silhouette / case-file evidence circles / UNSOLVED stamp, and monospace typewriter dates. ZERO white canvas, ZERO graph paper!',
  },
  faceless_inside_out: {
    canvasBg: '#F4F1EA',
    canvasCss: '#F4F1EA',
    primaryText: '#1A1A1E',
    accentColor: '#D62839',
    secondaryAccent: '#4FD1E8',
    captionBg: 'rgba(26, 26, 30, 0.94)',
    captionText: '#FFD43B',
    headingFont: 'Archivo Black',
    bodyFont: 'Inter',
    monoFont: 'Space Mono',
    forbidGraphGrid: true,
    forbidDashboardCards: true,
    visualDevices: [
      'FLAT_VECTOR_CROSS_SECTION',
      'BOLD_ICONIC_ORGAN_MECHANISM',
      'COLOR_BLOCK_CAUSE_EFFECT',
      'ANIMATED_FLOW_ARROW_DIAGRAM',
      'BOLD_TAKEAWAY_POSTER',
    ],
    layoutDirective: 'FLAT 2D VECTOR CUTAWAY (ZERO gradients, ZERO blur, ZERO graph paper)! Huge flat bold SVG character/organ/mechanism occupying 60% of the canvas with flat #E57A8A / #4FD1E8 / #D62839 / #FFD43B fills.',
  },
  faceless_stick_story: {
    canvasBg: '#1E293B',
    canvasCss: 'linear-gradient(180deg, #0F172A 0%, #1E293B 100%)',
    primaryText: '#F8FAFC',
    accentColor: '#F59E0B',
    secondaryAccent: '#10B981',
    captionBg: 'rgba(15, 23, 42, 0.92)',
    captionText: '#FDE047',
    headingFont: 'Outfit',
    bodyFont: 'Nunito',
    monoFont: 'Space Mono',
    forbidGraphGrid: true,
    forbidDashboardCards: true,
    visualDevices: [
      'STICK_FIGURE_DANGER_ROOM',
      'GOLD_NUMBERED_SURVIVAL_STEP',
      'SPLIT_WRONG_VS_RIGHT_ACTION',
      'ACTION_ESCAPE_DIAGRAM',
      'SAFE_OUTCOME_SUMMARY',
    ],
    sceneMoods: [
      { bg: 'linear-gradient(180deg, #0F172A 0%, #1E293B 100%)', ink: '#F8FAFC' },
      { bg: 'linear-gradient(180deg, #1E293B 0%, #334155 100%)', ink: '#F8FAFC' },
      { bg: 'linear-gradient(180deg, #DBEAFE 0%, #FEF3C7 100%)', ink: '#0F172A' },
    ],
    layoutDirective: 'ILLUSTRATED STICK-FIGURE SURVIVAL GUIDE! Large expressive ink-black stick figures (with warm rim glow on night scenes & huge acting white eyes) standing inside full-width flat illustrated rooms, with GOLD (#F59E0B) numbered STEP cards. ZERO graph paper!',
  },
  faceless_paper_atlas: {
    canvasBg: '#EFE4CE',
    canvasCss: 'radial-gradient(circle at 50% 45%, #F5ECD8 0%, #E3D1AE 100%)',
    primaryText: '#292524',
    accentColor: '#B91C1C',
    secondaryAccent: '#B45309',
    captionBg: 'rgba(41, 37, 36, 0.92)',
    captionText: '#FEF3C7',
    headingFont: 'Playfair Display',
    bodyFont: 'EB Garamond',
    monoFont: 'Space Mono',
    forbidGraphGrid: true,
    forbidDashboardCards: true,
    visualDevices: [
      'PARCHMENT_MAP_ROUTE_TRACE',
      'GOLD_ERA_BANNER_REVEAL',
      'LAYERED_PAPER_SILHOUETTE_DIORAMA',
      'WAX_SEAL_HISTORICAL_DECREE',
      'ATLAS_LEGACY_CLOSING',
    ],
    layoutDirective: 'AGED PARCHMENT CUT-PAPER HISTORY ATLAS! Full-bleed parchment maps, animated crimson dashed routes, gold era date ribbons, wax seals & layered paper silhouettes. ZERO modern SaaS cards, ZERO graph paper!',
  },
  faceless_tall_tale: {
    canvasBg: '#7DD3FC',
    canvasCss: 'linear-gradient(180deg, #38BDF8 0%, #BAE6FD 55%, #86EFAC 100%)',
    primaryText: '#18181B',
    accentColor: '#E11D48',
    secondaryAccent: '#F59E0B',
    captionBg: 'rgba(24, 24, 27, 0.92)',
    captionText: '#FFFFFF',
    headingFont: 'Archivo Black',
    bodyFont: 'Nunito',
    monoFont: 'Space Mono',
    forbidGraphGrid: true,
    forbidDashboardCards: true,
    visualDevices: [
      'SUNNY_STREET_CARTOON_OPENING',
      'SMUG_VS_SHOCK_CHARACTER_PANEL',
      'COMIC_PROP_ZOOM_GAG',
      'RUBBER_STAMP_PLOT_TWIST',
      'STORYBOOK_PUNCHLINE_OUTRO',
    ],
    layoutDirective: 'SUNNY STORYBOOK CARTOON TRUE STORY! Bright sky, colorful flat-vector street/shop backdrop, big expressive ink-outline cartoon characters with smug/shock faces & rubber stamp overlays. ZERO graph paper, ZERO SaaS cards!',
  },
  apple_light_3d: {
    canvasBg: '#F5F7FB',
    canvasCss: 'radial-gradient(circle at 50% 35%, #FFFFFF 0%, #EEF2F7 100%)',
    primaryText: '#0F172A',
    accentColor: '#2563EB',
    secondaryAccent: '#4F46E5',
    captionBg: 'rgba(15, 23, 42, 0.9)',
    captionText: '#FFFFFF',
    headingFont: 'Montserrat',
    bodyFont: 'Inter',
    monoFont: 'Space Mono',
    forbidGraphGrid: true,
    forbidDashboardCards: false,
    visualDevices: [
      'PEARL_KEYNOTE_3D_HERO_REVEAL',
      'EXPLODED_HARDWARE_SPEC_PILLS',
      'SIDE_BY_SIDE_BENCHMARK_BARS',
      'SILICON_CHIP_ARCHITECTURE_3D',
      'MINIMAL_APPLE_KEYNOTE_OUTRO',
    ],
    layoutDirective: 'PURE APPLE PEARL KEYNOTE (NO graph paper grid!). Floating luminous 3D hardware hero centered with clean compact spec pills.',
  },
  threejs_3d: {
    canvasBg: '#060913',
    canvasCss: 'radial-gradient(circle at 50% 35%, #0F1A36 0%, #060913 78%)',
    primaryText: '#F8FAFC',
    accentColor: '#38BDF8',
    secondaryAccent: '#818CF8',
    captionBg: 'rgba(6, 9, 19, 0.9)',
    captionText: '#FFFFFF',
    headingFont: 'Outfit',
    bodyFont: 'Inter',
    monoFont: 'Space Mono',
    forbidGraphGrid: true,
    forbidDashboardCards: false,
    visualDevices: [
      'OBSIDIAN_3D_WEBGL_HERO',
      'FIBER_OPTIC_DATA_HIGHWAY_3D',
      'GLASS_PRISM_NODE_HUD',
      'MODULAR_3D_ARCHITECTURE_RING',
      'CINEMATIC_3D_FINALE',
    ],
    layoutDirective: 'DARK OBSIDIAN 3D WEBGL STAGE! Massive centered Three.js 3D hardware/network canvas filling 55%+ of the frame with razor-sharp compact glass HUD badges.',
  },
  viral_tech_listicle: {
    canvasBg: '#0B0F1A',
    canvasCss: 'linear-gradient(160deg, #0B0F1A 0%, #111827 100%)',
    primaryText: '#FFFFFF',
    accentColor: '#2563EB',
    secondaryAccent: '#F59E0B',
    captionBg: 'rgba(11, 15, 26, 0.94)',
    captionText: '#FACC15',
    headingFont: 'Archivo Black',
    bodyFont: 'Poppins',
    monoFont: 'JetBrains Mono',
    forbidGraphGrid: true,
    forbidDashboardCards: false,
    visualDevices: [
      'GIANT_NUMBER_BADGE_SLAM',
      'COLOR_BLOCK_TOOL_SHOWCASE',
      'RAPID_BEFORE_AFTER_COMPARISON',
      'KINETIC_PRO_TIP_CALLOUT',
      'VIRAL_CTA_SAVE_OUTRO',
    ],
    sceneMoods: [
      { bg: '#0B0F1A', ink: '#FFFFFF' },
      { bg: '#1D4ED8', ink: '#FFFFFF' },
      { bg: '#111827', ink: '#FFFFFF' },
      { bg: '#0F172A', ink: '#FFFFFF' },
    ],
    layoutDirective: 'HIGH-ENERGY VIRAL TECH LISTICLE SHORT! Bold giant numbered badges ("01", "02", "03"), bright alternating solid color-block scenes, big centered tool UI card + kinetic headline filling 65% of the frame!',
  },
  swiss_editorial: {
    canvasBg: '#F6F6F3',
    canvasCss: '#F6F6F3',
    primaryText: '#141413',
    accentColor: '#0052FF',
    secondaryAccent: '#15803D',
    captionBg: 'rgba(20, 20, 19, 0.92)',
    captionText: '#F6F6F3',
    headingFont: 'Inter',
    bodyFont: 'Inter',
    monoFont: 'JetBrains Mono',
    forbidGraphGrid: false,
    forbidDashboardCards: false,
    visualDevices: [
      'SWISS_SPLIT_OPENING',
      'ARCHITECTURAL_PILLARS',
      'DARK_BROADCAST_PIPELINE',
      'HORIZONTAL_4STEP_TIMELINE',
      'MARQUEE_TRUST_PROOF',
      'EDITORIAL_LOGO_OUTRO',
    ],
    layoutDirective: 'BOLD BOUTIQUE SWISS MOTION DESIGN (Stripe / Apple / Linear Keynote quality — NOT tiny 11px SaaS wireframes!). Use HUGE 68px-96px kinetic masked-line headlines, bold 28px-34px pillar titles, 20px-24px readable body copy, animated 44px Lucide icons, animated SVG signal waveforms & growth curves, and ONE dramatic #141413 matte charcoal dark contrast section mid-film with glowing green ON-AIR pulse. ZERO empty wireframe boxes, ZERO tiny unreadable text!',
  },
  split_horizon_kinetic: {
    canvasBg: '#F2E0E4',
    canvasCss: '#F2E0E4',
    primaryText: '#141413',
    accentColor: '#F43F2C',
    secondaryAccent: '#0D1B22',
    captionBg: 'rgba(13, 27, 34, 0.92)',
    captionText: '#FFFFFF',
    headingFont: 'Montserrat',
    bodyFont: 'Inter',
    monoFont: 'Space Mono',
    forbidGraphGrid: true,
    forbidDashboardCards: true,
    visualDevices: [
      'SPLIT_HORIZON_MASK_REVEAL',
      'WORD_POPUP_WAVE_FROM_BELOW',
      'FULL_BLEED_COLOR_SLAM_TYPO',
      'KINETIC_DIAGONAL_WIPE_STATEMENT',
      'MINIMAL_ECHO_TYPO_OUTRO',
    ],
    sceneMoods: [
      { bg: '#F2E0E4', ink: '#141413' },
      { bg: '#0D1B22', ink: '#F8FAFC' },
      { bg: '#F43F2C', ink: '#FFFFFF' },
      { bg: '#F7F3EE', ink: '#141413' },
      { bg: '#0D1B22', ink: '#FDE047' },
    ],
    layoutDirective: 'PURE MOTION-DESIGNER KINETIC TYPOGRAPHY (ZERO white SaaS cards, ZERO dashboard boxes, ZERO graph grids!). Use razor-thin 2px horizon lines where giant bold words pop up cleanly from below via overflow:hidden masks, alternating full-bleed color-block canvases (blush #F2E0E4, deep petrol #0D1B22, vermilion #F43F2C), and rhythmic kinetic word-by-word waves!',
  },
  tactile_paper_craft: {
    canvasBg: '#DDD5C9',
    canvasCss: 'radial-gradient(circle at 50% 40%, #E7DFD3 0%, #D4C9B8 100%)',
    primaryText: '#1C1917',
    accentColor: '#C8552D',
    secondaryAccent: '#1E6062',
    captionBg: 'rgba(28, 25, 23, 0.92)',
    captionText: '#F5EFE6',
    headingFont: 'Outfit',
    bodyFont: 'Inter',
    monoFont: 'Space Mono',
    forbidGraphGrid: true,
    forbidDashboardCards: true,
    visualDevices: [
      'DASHED_BLUEPRINT_FRAME',
      'BAUHAUS_ORBIT_HUB_DIAGRAM',
      'STAGGERED_3X3_COLOR_MOSAIC',
      'PAPER_CUTOUT_FLOW_STEPS',
      'STAMPED_CRAFT_OUTRO',
    ],
    sceneMoods: [
      { bg: 'radial-gradient(circle at 50% 40%, #E7DFD3 0%, #D4C9B8 100%)', ink: '#1C1917' },
      { bg: '#1E6062', ink: '#F5EFE6' },
      { bg: 'radial-gradient(circle at 50% 40%, #E7DFD3 0%, #D4C9B8 100%)', ink: '#1C1917' },
      { bg: '#C8552D', ink: '#FFFBF5' },
    ],
    layoutDirective: 'TACTILE CRAFT-PAPER & BAUHAUS EXPLAINER! Warm matte craft-paper backgrounds with crisp dashed blueprint outlines, bold Bauhaus geometric shapes (terracotta #C8552D, deep teal #1E6062, ochre #C99528), central radial hub diagrams, and staggered color-block mosaics. ZERO glossy SaaS cards, ZERO neon, ZERO graph-paper grids!',
  },
  chrome_eclipse_viral: {
    canvasBg: '#050507',
    canvasCss: 'radial-gradient(circle at 50% 42%, #1C1208 0%, #050507 68%)',
    primaryText: '#FAFAFA',
    accentColor: '#F97316',
    secondaryAccent: '#EF4444',
    captionBg: 'rgba(5, 5, 7, 0.94)',
    captionText: '#FDBA74',
    headingFont: 'Archivo Black',
    bodyFont: 'Inter',
    monoFont: 'JetBrains Mono',
    forbidGraphGrid: true,
    forbidDashboardCards: true,
    visualDevices: [
      'SOLAR_ECLIPSE_CHROME_HOOK',
      'VERMILION_SLAM_PILL_STATEMENT',
      'HIGH_CONTRAST_METALLIC_STAT',
      'OBSIDIAN_HORIZON_SWEEP',
      'CHROME_RING_FINALE',
    ],
    sceneMoods: [
      { bg: 'radial-gradient(circle at 50% 42%, #291405 0%, #050507 65%)', ink: '#FFFFFF' },
      { bg: '#050507', ink: '#FFFFFF' },
      { bg: '#DC2626', ink: '#FFFFFF' },
      { bg: 'radial-gradient(circle at 50% 45%, #1F1108 0%, #050507 70%)', ink: '#FFFFFF' },
    ],
    layoutDirective: 'PURE-BLACK CHROME ECLIPSE VIRAL HOOK! Pitch-black canvas with a razor-sharp glowing fiery-amber eclipse ring SVG, metallic chrome shiny typography (KashtrixFX.shinyText), and explosive full-bleed vermilion slam words. ZERO white cards, ZERO SaaS dashboards, ZERO graph paper!',
  },
  glass_prompt_ui: {
    canvasBg: '#EEF2FF',
    canvasCss: 'linear-gradient(135deg, #FCE7F3 0%, #EDE9FE 48%, #E0F2FE 100%)',
    primaryText: '#0F172A',
    accentColor: '#6366F1',
    secondaryAccent: '#EC4899',
    captionBg: 'rgba(15, 23, 42, 0.90)',
    captionText: '#FFFFFF',
    headingFont: 'Outfit',
    bodyFont: 'Inter',
    monoFont: 'JetBrains Mono',
    forbidGraphGrid: true,
    forbidDashboardCards: false,
    visualDevices: [
      'FROSTED_AI_PROMPT_BAR_TYPING',
      'ANIMATED_CURSOR_CLICK_RIPPLE',
      'LIVE_AI_GENERATION_PROGRESS_PREVIEW',
      'FLOATING_GLASS_OUTPUT_CAROUSEL',
      'PROMPT_TO_RESULT_OUTRO',
    ],
    sceneMoods: [
      { bg: 'linear-gradient(135deg, #FCE7F3 0%, #EDE9FE 50%, #E0F2FE 100%)', ink: '#0F172A' },
      { bg: 'linear-gradient(135deg, #E0F2FE 0%, #ECFDF5 50%, #EDE9FE 100%)', ink: '#0F172A' },
      { bg: 'linear-gradient(135deg, #1E1B4B 0%, #312E81 55%, #0F172A 100%)', ink: '#F8FAFC' },
      { bg: 'linear-gradient(135deg, #FDF2F8 0%, #EEF2FF 55%, #E0F2FE 100%)', ink: '#0F172A' },
    ],
    layoutDirective: 'AIRY PASTEL GLASS PROMPT-TO-RESULT STUDIO! Luminous lavender-pink-sky gradient canvas with a centered frosted-glass AI prompt input bar (live typing text + animated SVG mouse cursor clicking Generate + crisp ripple + sliding output preview cards). ZERO Swiss grids, ZERO generic dark boxes!',
  },
  flat_cartoon: {
    canvasBg: '#0B132B',
    canvasCss: 'linear-gradient(180deg, #0B132B 0%, #1C2541 65%, #3A506B 100%)',
    primaryText: '#F8FAFC',
    accentColor: '#F59E0B',
    secondaryAccent: '#38BDF8',
    captionBg: 'rgba(11, 19, 43, 0.92)',
    captionText: '#FEF08A',
    headingFont: 'Outfit',
    bodyFont: 'Nunito',
    monoFont: 'Space Mono',
    forbidGraphGrid: true,
    forbidDashboardCards: true,
    visualDevices: [
      'KURZGESAGT_PLANET_ORBIT_WORLD',
      'FLAT_VECTOR_MACHINE_CUTAWAY',
      'BOUNCY_CHARACTER_EXPLAINER_STAGE',
      'ANIMATED_SCALE_COMPARISON_WORLD',
      'ILLUSTRATED_COSMOS_OUTRO',
    ],
    sceneMoods: [
      { bg: 'linear-gradient(180deg, #0B132B 0%, #1C2541 100%)', ink: '#F8FAFC' },
      { bg: 'linear-gradient(180deg, #1E3A8A 0%, #3B82F6 100%)', ink: '#FFFFFF' },
      { bg: 'linear-gradient(180deg, #311042 0%, #701A75 100%)', ink: '#FDF4FF' },
      { bg: 'linear-gradient(180deg, #064E3B 0%, #059669 100%)', ink: '#ECFDF5' },
    ],
    layoutDirective: 'KURZGESAGT FLAT CARTOON ILLUSTRATED WORLD! Bold vibrant flat-vector planets, rockets, cute geometric characters, glowing sun/energy waves, and bouncy GSAP back.out motion filling 70% of the canvas. ZERO corporate cards, ZERO graph grids!',
  },
  kinetic_3d_type: {
    canvasBg: '#09090B',
    canvasCss: '#09090B',
    primaryText: '#FFFFFF',
    accentColor: '#E11D48',
    secondaryAccent: '#2563EB',
    captionBg: 'rgba(9, 9, 11, 0.94)',
    captionText: '#FFFFFF',
    headingFont: 'Archivo Black',
    bodyFont: 'Montserrat',
    monoFont: 'JetBrains Mono',
    forbidGraphGrid: true,
    forbidDashboardCards: true,
    visualDevices: [
      'GIANT_3D_PERSPECTIVE_WORD_SLAM',
      'COLOR_BLOCK_SWISS_POSTER_STAT',
      'CROPPED_OVERSIZED_NUMERAL_BEAT',
      'STAGGERED_KINETIC_STACK_LIST',
      'BOLD_POSTER_FINALE',
    ],
    sceneMoods: [
      { bg: '#09090B', ink: '#FFFFFF' },
      { bg: '#E11D48', ink: '#FFFFFF' },
      { bg: '#F5F2EB', ink: '#09090B' },
      { bg: '#2563EB', ink: '#FFFFFF' },
    ],
    layoutDirective: 'MASSIVE 3D-PERSPECTIVE KINETIC TYPOGRAPHY & SWISS POSTER! Alternating full-bleed bold color-block backgrounds (#09090B, #E11D48, #F5F2EB, #2563EB) with giant 3D-rotated/shattered display typography and oversized numerals. ZERO small white SaaS cards!',
  },
  real_ui_launch: {
    canvasBg: '#09090B',
    canvasCss: 'radial-gradient(circle at 50% 0%, #1E293B 0%, #09090B 72%)',
    primaryText: '#F8FAFC',
    accentColor: '#3B82F6',
    secondaryAccent: '#10B981',
    captionBg: 'rgba(9, 9, 11, 0.92)',
    captionText: '#FFFFFF',
    headingFont: 'Inter',
    bodyFont: 'Inter',
    monoFont: 'JetBrains Mono',
    forbidGraphGrid: true,
    forbidDashboardCards: false,
    visualDevices: [
      'MACOS_BROWSER_PRODUCT_LAUNCH',
      'LIVE_TYPING_CLI_TERMINAL',
      'ANIMATED_CURSOR_FEATURE_CLICK',
      'REALTIME_TOAST_METRIC_DEMO',
      'PRODUCT_LAUNCH_CTA_OUTRO',
    ],
    layoutDirective: 'SLEEK REAL-UI PRODUCT LAUNCH & MACOS DEMO! Dark developer-grade studio canvas with authentic macOS window chrome (red/yellow/green traffic lights), live typing CLI terminal or interactive web app mockup, animated SVG cursor clicking a real button, and crisp toast confirmations.',
  },
  newspaper_editorial: {
    canvasBg: '#F3EDE2',
    canvasCss: 'radial-gradient(circle at 50% 45%, #F7F2E8 0%, #E9DFCE 100%)',
    primaryText: '#1C1917',
    accentColor: '#DC2626',
    secondaryAccent: '#EAB308',
    captionBg: 'rgba(28, 25, 23, 0.94)',
    captionText: '#FEF08A',
    headingFont: 'Playfair Display',
    bodyFont: 'EB Garamond',
    monoFont: 'Space Mono',
    forbidGraphGrid: true,
    forbidDashboardCards: true,
    visualDevices: [
      'FRONT_PAGE_MASTHEAD_ZOOM',
      'YELLOW_HIGHLIGHTER_CLIPPING_SWEEP',
      'RED_INK_CIRCLE_DOCUMENT_PROOF',
      'ARCHIVAL_TIMELINE_LEDGER',
      'EDITORIAL_VERDICT_OUTRO',
    ],
    layoutDirective: 'ARCHIVAL NEWSPAPER & DOCUMENTARY COLLAGE! Warm newsprint canvas (#F3EDE2), bold Playfair Display serif headlines, animated yellow highlighter marker sweeps across key quotes, hand-drawn red-ink SVG circles & underlined archival clippings. ZERO modern SaaS cards, ZERO graph paper!',
  },
  editorial_pastel: {
    canvasBg: '#F5F3FF',
    canvasCss: 'linear-gradient(135deg, #F8FAFC 0%, #EEF2FF 50%, #F5F3FF 100%)',
    primaryText: '#0F172A',
    accentColor: '#4F46E5',
    secondaryAccent: '#0EA5E9',
    captionBg: 'rgba(15, 23, 42, 0.90)',
    captionText: '#FFFFFF',
    headingFont: 'Montserrat',
    bodyFont: 'Inter',
    monoFont: 'Space Mono',
    forbidGraphGrid: true,
    forbidDashboardCards: false,
    visualDevices: [
      'FLOATING_STUDIO_HERO_CARD',
      'ANIMATED_SPEEDOMETER_DIAL_GAUGE',
      'SPOTLIGHT_CARD_AND_STAMP',
      'SMOOTH_GROWTH_CURVE_KPI',
      'CLEAN_PASTEL_BRAND_OUTRO',
    ],
    layoutDirective: 'IRIDESCENT WHITE-LAVENDER STUDIO MOTION! Soft luminous lavender-ice pastel canvas with pure white soft-shadow floating studio cards, animated SVG speedometer dials, smooth animated growth curves, and clean circular stamp badges. ZERO graph paper grids!',
  },
  generative_canvas: {
    canvasBg: '#040711',
    canvasCss: 'radial-gradient(circle at 50% 45%, #0C1938 0%, #040711 75%)',
    primaryText: '#F8FAFC',
    accentColor: '#38BDF8',
    secondaryAccent: '#A855F7',
    captionBg: 'rgba(4, 7, 17, 0.92)',
    captionText: '#38BDF8',
    headingFont: 'Outfit',
    bodyFont: 'Inter',
    monoFont: 'JetBrains Mono',
    forbidGraphGrid: true,
    forbidDashboardCards: true,
    visualDevices: [
      'PARTICLE_CONSTELLATION_CANVAS',
      'SINE_WAVE_FREQUENCY_RIBBONS',
      'ORBITAL_RADAR_TELEMETRY_SWEEP',
      'LIVE_GENERATIVE_DATA_COUNTER',
      'COSMIC_SIGNAL_OUTRO',
    ],
    layoutDirective: 'DETERMINISTIC HTML5 CANVAS 2D DATA ART! Deep space canvas (#040711) driven by seeded deterministic HTML5 Canvas particle constellations, glowing sine-wave audio/signal ribbons, orbital radars, and live CountUp numeric readouts. ZERO white SaaS cards!',
  },
};

export function getSkillVisualConstitution(skillId) {
  const key = String(skillId || '').toLowerCase().trim();
  return SKILL_VISUAL_CONSTITUTIONS[key] || null;
}

export function getSkillDefinition(skillId) {
  const key = String(skillId || '').toLowerCase().trim();
  return ALL_SKILLS.find((s) => s.id === key) || null;
}

/**
 * Returns full art direction prompt rules for an external skill (reading live STYLE.md / style-guide.md from disk!)
 */
export function getExternalSkillDirective(skillId) {
  const spec = ALL_EXTERNAL_SKILL_SPECS.find((s) => s.id === String(skillId || '').toLowerCase().trim());
  if (!spec) return null;

  const docSnippets = (spec.docPaths || [])
    .map((rel) => readSnippetSafe(rel, 1400))
    .filter(Boolean);

  const assetPaths = existingAssets(spec.assetPaths || []);
  const combinedBrief = stripPaidVoiceApis(
    [
      spec.fallbackDirective,
      docSnippets.length > 0
        ? `\nREFERENCE RULES LOADED FROM EXTERNAL SKILL (${spec.packageName} — Audio wired strictly to Kashtrix Free Local Neural TTS):\n${docSnippets.join('\n---\n').slice(0, 2200)}`
        : '',
    ]
      .filter(Boolean)
      .join('\n')
  );

  return {
    ...spec,
    directive: combinedBrief,
    assetPaths,
  };
}

const UI_CATEGORY_DEFS = [
  { id: 'all', label: 'All Skills' },
  { id: 'ae_typography', label: 'After Effects Type' },
  { id: 'motion_graphics', label: 'Motion Graphics' },
  { id: 'stick_animation', label: 'Stick Animation' },
  { id: '2d_animation', label: '2D Animation' },
  { id: '3d_cartoon', label: '3D Cartoon' },
  { id: '3d_graphics', label: '3D Graphics' },
  { id: 'docs_data', label: 'Docs & Data' },
];

function resolveUiCategory(skill) {
  const id = String(skill?.id || '').toLowerCase();
  if (/stick_figure|stick_story/.test(id)) {
    return 'stick_animation';
  }
  if (/ae_kinetic_ad|split_horizon_kinetic|tactile_paper_craft|chrome_eclipse|opuscar_swiss|swiss_editorial|claude_dan_koe|kinetic_3d_type/.test(id)) {
    return 'ae_typography';
  }
  if (/clay_3d_storyteller|cartoon_kit_3d|claude_zach_3d|claude_low_poly|claude_minecraft|claude_roblox|claude_sims|claude_ps2/.test(id)) {
    return '3d_cartoon';
  }
  if (/teardown_3d|factory_3d_sim|apple_light_3d|threejs_3d|faceless_deep_dive|faceless_night_file|what_if_animation|spotlight_noir_3d/.test(id)) {
    return '3d_graphics';
  }
  if (/modern_2d_character|mascot_explainer_2d|opuscar_watercolor|inside_out|paper_atlas|viral_india_hindi|claude_kurzgesagt|flat_cartoon|tall_tale|noir_2d/.test(id)) {
    return '2d_animation';
  }
  if (/claude_vox|tinycharts|seecode|anima_science|anatomy_isometric|newspaper|map_route|chalkboard|whiteboard|editorial_pastel|editorial_data_story|claude_graph|remotion_maps/.test(id)) {
    return 'docs_data';
  }
  return 'motion_graphics';
}

/**
 * Lists all engines + built-in & external skills for the Motion Studio UI dropdowns and Script Lab.
 */
export function listAvailableVideoSkills() {
  const externalSkills = ALL_EXTERNAL_SKILL_SPECS.map((s) => {
    const hasLocalDocs =
      !s.docPaths ||
      s.docPaths.length === 0 ||
      s.docPaths.some((rel) => fs.existsSync(path.join(externalSkillsRoot, rel)));
    const installed = Boolean(hasLocalDocs || s.fallbackDirective);
    const con = SKILL_VISUAL_CONSTITUTIONS[s.id];
    const uiCategory = resolveUiCategory(s);
    return {
      id: s.id,
      name: s.name,
      shortName: s.shortName,
      category: s.category,
      uiCategory,
      source: 'external',
      packageName: s.packageName,
      installed,
      defaultAspectRatio: s.defaultAspectRatio,
      defaultDurationSec: s.defaultDurationSec,
      recommendedVoice: s.recommendedVoice,
      forceHindi: Boolean(s.forceHindi),
      styleTags: s.styleTags || [s.category.split('·')[1]?.trim() || 'Animation', s.defaultAspectRatio],
      previewPalette: s.previewPalette || [con?.canvasBg || '#111827', con?.accentColor || '#E11D72', con?.secondaryAccent || '#38BDF8'],
      previewUrl: `/uploads/skill-previews/${s.id}.gif`,
      description: s.description,
    };
  });

  const builtInSkills = BUILT_IN_SKILL_SPECS.map((s) => {
    const con = SKILL_VISUAL_CONSTITUTIONS[s.id];
    const uiCategory = resolveUiCategory(s);
    return {
      id: s.id,
      name: s.name,
      shortName: s.shortName,
      category: s.category,
      uiCategory,
      source: 'built-in',
      installed: true,
      defaultAspectRatio: s.defaultAspectRatio,
      defaultDurationSec: s.defaultDurationSec,
      recommendedVoice: s.recommendedVoice,
      forceHindi: false,
      styleTags: s.styleTags || ['Kashtrix Pro', s.defaultAspectRatio],
      previewPalette: s.previewPalette || [con?.canvasBg || '#0F172A', con?.accentColor || '#4A1B7A', con?.secondaryAccent || '#E11D72'],
      previewUrl: `/uploads/skill-previews/${s.id}.gif`,
      description: s.description,
    };
  });

  const allMapped = [...externalSkills, ...builtInSkills];
  const uiCategories = UI_CATEGORY_DEFS.map((cat) => ({
    ...cat,
    count: cat.id === 'all' ? allMapped.length : allMapped.filter((s) => s.uiCategory === cat.id).length,
  }));

  return {
    engines: RENDER_ENGINES,
    uiCategories,
    externalSkills,
    builtInSkills,
    totalSkills: allMapped.length,
  };
}

const FEMALE_SPEAKER_RE =
  /\b(meera|misae|priya|riya|ananya|neha|pooja|sita|radha|kavita|aisha|sara|emma|ava|swara|shizuka|amma|dadi|nani|didi|bhabhi|girl|woman|female|mother|mom|maa|sister|wife|she|her)\b|मीरा|मिसाई|प्रिया|रिया|अम्मा|माँ|दादी|नानी|दीदी|भाभी|लड़की|औरत|बहन/i;
const MALE_SPEAKER_RE =
  /\b(aarav|aryan|kabir|chotu|chhotu|chacha|kaka|baba|hiroshi|shinchan|nobita|doraemon|hattori|motu|patlu|rohan|rahul|amit|raj|vikram|andrew|madhur|brian|boy|man|father|dad|papa|uncle|elder|brother|husband|he|him)\b|आरव|आराव|आर्यन|कबीर|छोटू|चाचा|काका|बाबा|बुज़ुर्ग|हिरोशी|शिनचैन|नोबिता|डोरेमोन|रोहन|राहुल|पापा|लड़का|नैरेटर/i;
const HINDI_FEMININE_VERB_RE =
  /करूँगी|करूंगी|करती\s*हूँ|करती\s*हूं|देखती\s*हूँ|देखती\s*हूं|बोलती|सोचती|जाऊँगी|जाऊंगी|रही\s*हूँ|रही\s*हूं|रही\s*थी|लगती\s*है|कहती\s*है|चाहती\s*हूँ|चाहती\s*हूं|सकती\s*हूँ|सकती\s*हूं|खत्म\s*करूँगी|शुरू\s*करूँगी|कर\s*रही\s*हूँ/i;
const HINDI_MASCULINE_VERB_RE =
  /करूँगा|करूंगा|करता\s*हूँ|करता\s*हूं|देखता\s*हूँ|देखता\s*हूं|बोलता|सोचता|जाऊँगा|जाऊंगा|रहा\s*हूँ|रहा\s*हूं|रहा\s*था|कहता\s*है|चाहता\s*हूँ|चाहता\s*हूं|सकता\s*हूँ|सकता\s*हूं/i;
const HINGLISH_HINT_RE =
  /\b(hindi|hinglish|devanagari|urdu|kahani|katha|rahasya|bhoot|darr|sachai|asli|raat|subah|shaam|baje|kya|aapko|pata|nahi|hai|hain|karo|dekho|bhool|jao|zindagi|kal|aaj|sirf|mera|meri|apna|apni|kyun|kaise|hum|tum|bhai|yaar|gayi|gaya|gaye|tha|thi|raha|rahi|rahe|hota|hoti|kaha|bola|boli|dekha|suna|mila|khula|khuli|darwaza|khidki|kamra|kamre|almari|farsh|khooni|makaan|jagaya|tabhi|lekin|phir|jab|toh|usne|tumne|maine|mujhe|ladka|ladki|gaon|shahar|duniya|bnao|banao|batao|suno|chalo|rukein|agla|pichle|waqt|samay|insaan|dost|pyaar|sapna|aankh|aankhein|khud|baat|chiz|cheez|story\s+hindi|hindi\s+story|hindi\s+me|hindi\s+mein)\b/i;
const HINDI_PARTICLE_RE = /\b(ek|yeh|woh|ki|ke|ka|ko|se|mein|aur|bhi|nahi|hai|hain|kya|karo|bnao|banao)\b/gi;

export function isHindiOrHinglishText(text = '') {
  const s = String(text || '');
  if (/[\u0900-\u097F]/.test(s)) return true;
  if (HINGLISH_HINT_RE.test(s)) return true;
  const particleHits = s.match(HINDI_PARTICLE_RE);
  return Array.isArray(particleHits) && particleHits.length >= 3;
}

export const THREEJS_3D_SKILL_IDS = new Set([
  'what_if_animation',
  'spotlight_noir_3d',
  'cartoon_kit_3d',
  'threejs_3d',
  'apple_light_3d',
  'claude_low_poly',
  'claude_zach_3d',
  'claude_ps2',
  'claude_roblox',
  'claude_minecraft',
  'claude_sims',
  'faceless_deep_dive',
  'faceless_night_file',
  'teardown_3d',
  'factory_3d_sim',
  'clay_3d_storyteller',
]);

export function isThreeJs3DSkill(skillId = '', prompt = '') {
  const sid = String(skillId || '').trim().toLowerCase();
  // 1. Explicit 3D skill selected -> always 3D
  if (THREEJS_3D_SKILL_IDS.has(sid)) return true;
  // 2. Any explicit NON-3D skill selected (e.g. modern_2d_character, flat_cartoon, faceless_inside_out, viral_india_hindi, swiss_editorial)
  // MUST NEVER be hijacked into 3D by words like "noir", "cinematic", or "4K" in the prompt!
  if (sid && sid !== 'auto') return false;
  // 3. Only when skillId === 'auto' check for explicit 3D animation intent
  return /\b(3d\s+(animation|video|story|short|film|world|scene|character|render|explainer)|three\.?js|webgl|low.?poly|voxel|pixar\s+3d|blender\s+3d)\b/i.test(
    String(prompt || '')
  );
}

let cachedHelperSkillsText = null;

/**
 * Loads concise architectural guidance from cloned helper skills:
 * - CloudAI-X/threejs-skills (3D WebGL geometry, PBR lighting, materials, animation)
 * - AustinZ21/cinematic-skills (Shot Director camera framing, moves & visual hierarchy)
 */
export function getHelperSkillsDirective({ use3D = false } = {}) {
  if (!cachedHelperSkillsText) {
    const threeFund = readSnippetSafe('threejs-skills/skills/threejs-fundamentals/SKILL.md', 900);
    const threeLight = readSnippetSafe('threejs-skills/skills/threejs-lighting/SKILL.md', 700);
    const shotDir = readSnippetSafe('cinematic-skills/skills/shot-director/SKILL.md', 900);
    const shotMoves = readSnippetSafe('cinematic-skills/skills/shot-director/references/moves.md', 700);

    cachedHelperSkillsText = {
      three: [threeFund, threeLight].filter(Boolean).join('\n\n'),
      cinematic: [shotDir, shotMoves].filter(Boolean).join('\n\n'),
    };
  }

  const parts = [];
  if (cachedHelperSkillsText.cinematic) {
    parts.push(`HELPER SKILL — CINEMATIC SHOT DIRECTOR (camera framing, intentional pans, dolly push-ins & visual hierarchy):\n${cachedHelperSkillsText.cinematic}`);
  }
  if (use3D && cachedHelperSkillsText.three) {
    parts.push(`HELPER SKILL — THREE.JS 3D STUDIO (real WebGL PBR lighting, 3D environments, sculpted characters, cutaways & globes):\n${cachedHelperSkillsText.three}`);
  }
  return parts.join('\n\n');
}

/**
 * Deterministically detects speaker gender from explicit speaker name, dialogue verbs (Hindi/English),
 * or fallback preference.
 */
export function detectSpeakerGender(text = '', speakerName = '', fallback = 'male') {
  const sp = String(speakerName || '').trim();
  const body = String(text || '').trim();

  // 1. Explicit speaker name has highest priority (e.g., speaker="Meera" -> female, speaker="Aarav" -> male)
  if (sp) {
    if (FEMALE_SPEAKER_RE.test(sp)) return 'female';
    if (MALE_SPEAKER_RE.test(sp)) return 'male';
  }

  // 2. First-person Hindi grammatical gender in the spoken line itself ("मैं शुरू करूँगी" -> female!)
  if (HINDI_FEMININE_VERB_RE.test(body)) return 'female';
  if (HINDI_MASCULINE_VERB_RE.test(body)) return 'male';

  // 3. Explicit female/male marker in line prefix (e.g., "Meera: ...")
  const prefixMatch = body.match(/^([^:]{2,24}):/);
  if (prefixMatch) {
    if (FEMALE_SPEAKER_RE.test(prefixMatch[1])) return 'female';
    if (MALE_SPEAKER_RE.test(prefixMatch[1])) return 'male';
  }

  return fallback === 'female' ? 'female' : 'male';
}

/**
 * Resolves the exact Edge Neural TTS voice for a specific dialogue turn / scene,
 * honoring Hindi vs English and Female vs Male automatically.
 */
export function resolveVoiceForTurn({
  baseVoice = 'auto',
  gender = 'male',
  text = '',
  forceHindi = false,
}) {
  const base = String(baseVoice || 'auto').trim();
  const hasHindiContent = isHindiOrHinglishText(text);
  // Only use a Hindi neural voice if the spoken text actually contains Hindi/Hinglish OR forceHindi is explicitly required!
  // Never force a slow Hindi accent voice onto 100% pure English narration just because a Hindi voice was left selected.
  const isHindi = Boolean(forceHindi) || hasHindiContent || (!text && /^hi-/i.test(base));
  const isUk = /^en-GB-/i.test(base);
  const g = gender === 'female' ? 'female' : 'male';

  if (isHindi) {
    return g === 'female' ? 'hi-IN-SwaraNeural' : 'hi-IN-MadhurNeural';
  }
  if (isUk) {
    return g === 'female' ? 'en-GB-SoniaNeural' : 'en-GB-RyanNeural';
  }
  if (g === 'female') {
    return base === 'en-US-AvaNeural' || base === 'en-US-EmmaNeural' ? base : 'en-US-AvaNeural';
  }
  if (base === 'en-US-BrianNeural' || base === 'en-US-AndrewNeural') return base;
  return 'en-US-AndrewNeural';
}

/**
 * Smart Prompt-Based Engine & Skill Auto-Detector.
 * Scores every external + built-in skill against the user's prompt, language, and duration.
 */
export function autoDetectEngineAndSkill({
  prompt = '',
  durationSec = 45,
  voice = 'auto',
  aspectRatio = '16:9',
  requestedEngine = 'auto',
  requestedSkill = 'auto',
  websiteUrl = '',
}) {
  const rawPrompt = String(prompt || '');
  const text = `${rawPrompt} ${websiteUrl}`.toLowerCase();
  const dur = Number(durationSec) || 45;
  const reqEng = String(requestedEngine || 'auto').toLowerCase().trim();
  const reqSkill = String(requestedSkill || 'auto').toLowerCase().trim();
  const hasDevanagari = /[\u0900-\u097F]/.test(rawPrompt);
  const isHindiPrompt = hasDevanagari || isHindiOrHinglishText(rawPrompt);
  const hasFemaleChar = FEMALE_SPEAKER_RE.test(rawPrompt) || HINDI_FEMININE_VERB_RE.test(rawPrompt);
  const hasMaleChar = MALE_SPEAKER_RE.test(rawPrompt) || HINDI_MASCULINE_VERB_RE.test(rawPrompt);
  const isDualVoice = hasFemaleChar && hasMaleChar;

  // 1. Resolve Skill
  let skillSpec = null;
  let reason = '';

  if (reqSkill && reqSkill !== 'auto') {
    const aliasMap = {
      editorial: 'editorial_pastel',
      light: 'apple_light_3d',
      dark: 'threejs_3d',
    };
    skillSpec = getSkillDefinition(aliasMap[reqSkill] || reqSkill);
    if (skillSpec) {
      reason = `User selected "${skillSpec.shortName}" (${skillSpec.source === 'external' ? 'External Skill' : 'Kashtrix Pro'}).`;
    }
  }

  if (!skillSpec) {
    let bestScore = 0;
    let bestMatches = [];
    let bestSpec = null;

    const explicit3DRequested = /\b(3d|three\.?js|webgl|low.?poly|voxel|pixar|blender|x-ray|xray)\b/i.test(rawPrompt);
    const isCharacterStoryScript =
      /(?:पात्र|characters?\s*[:(]|\[डायलॉग\]|\[dialogue\]|सीन\s*1|scene\s*1\s*:)/i.test(rawPrompt) &&
      !explicit3DRequested;

    const escapeKw = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const matchesKeyword = (hay, kw) => {
      if (/[\u0900-\u097F]/.test(kw)) return hay.includes(kw);
      // Strict word-boundary match so "heartwarming" NEVER matches "heart"!
      const re = new RegExp(`(?:^|[^a-z0-9])${escapeKw(kw)}(?:$|[^a-z0-9])`, 'i');
      return re.test(hay);
    };

    for (const spec of ALL_SKILLS) {
      let score = 0;
      const matched = [];

      // Highest priority: explicit skill name / shortName / id mentioned in prompt (e.g. "Cartoon Kit 3D", "Mythology Puppet")
      const cleanIdPhrase = spec.id.replace(/_/g, ' ');
      if (
        matchesKeyword(text, spec.id) ||
        matchesKeyword(text, cleanIdPhrase) ||
        (spec.shortName && matchesKeyword(text, spec.shortName.toLowerCase())) ||
        (spec.name && text.includes(spec.name.toLowerCase()))
      ) {
        score += 18.0;
        matched.push(`explicit "${spec.shortName}"`);
      }

      for (const kw of spec.keywords || []) {
        if (matchesKeyword(text, kw)) {
          const weight = kw.includes(' ') ? 3.8 : 2.0;
          score += weight;
          matched.push(kw);
        }
      }
      // Never route character/emotional dialogue stories to 3D X-Ray science skills unless 3D/X-ray was explicitly asked!
      if (isCharacterStoryScript && THREEJS_3D_SKILL_IDS.has(spec.id)) {
        score -= 12.0;
      }
      // Strong boost for 2D Mascot Host explainer reels
      if (
        spec.id === 'mascot_explainer_2d' &&
        (/\b(mascot|mascot\s*host|pointing\s*hand|coral.?orange\s*cap|floating\s*ui\s*cards)\b/i.test(rawPrompt))
      ) {
        score += 10.5;
        matched.push('2D Mascot Host');
      }
      // Strong boost for human character story scripts & dialogues -> Modern 2D Animated SVG Character Studio!
      if (
        spec.id === 'modern_2d_character' &&
        (isCharacterStoryScript || /aarav|आरव|आराव|aryan|आर्यन|meera|मीरा|छोटू|अम्मा|2d\s*character|character\s*story|dialogue|ग्रामीण\s*कहानी/i.test(rawPrompt))
      ) {
        score += 9.5;
        matched.push('2D Animated SVG Character Story');
      }
      // Viral India Hindi triggers strongly on cartoon / hidden-truth / paper-cutout stories (NOT generic Hindi tech/character scripts!)
      if (spec.id === 'viral_india_hindi' && hasDevanagari) {
        const isCartoonOrHiddenTruth =
          /shinchan|doraemon|nobita|hattori|motu|patlu|tom\s*&?\s*jerry|cartoon|hidden truth|paper.?cutout|शिनचैन|डोरेमोन|कार्टून|असली सच|छुपा सच|इमोशनल कहानी/i.test(
            rawPrompt
          );
        score += isCartoonOrHiddenTruth ? 8.0 : 1.5;
        matched.push(isCartoonOrHiddenTruth ? 'Hindi Cartoon Hidden-Truth' : 'Devanagari Hindi');
      }
      // Light tie-breaker only so pasting a Website URL NEVER hijacks the user's actual prompt style!
      if (spec.id === 'real_ui_launch' && String(websiteUrl || '').trim()) {
        score += 0.6;
        matched.push('target website URL');
      }
      if (spec.id === 'apple_light_3d' && /\blight\s*mode\b|\bwhite\s*background\b/i.test(text)) {
        score += 3.2;
        matched.push('light mode');
      }
      if (score > 0 && spec.source === 'external') {
        score += 0.25;
      }
      if (score > bestScore) {
        bestScore = score;
        bestSpec = spec;
        bestMatches = matched;
      }
    }

    if (bestSpec && bestScore > 0) {
      skillSpec = bestSpec;
      reason = `Auto-matched "${bestSpec.shortName}" from prompt (${bestMatches.slice(0, 3).join(', ')}).`;
    } else {
      const isShortVertical = aspectRatio === '9:16' && dur <= 35;
      const fallbackId = isShortVertical ? 'split_horizon_kinetic' : 'editorial_pastel';
      skillSpec = getSkillDefinition(fallbackId) || BUILT_IN_SKILL_SPECS[0];
      reason = `Auto-selected "${skillSpec.shortName}" for ${aspectRatio} ${dur}s storytelling.`;
    }
  }

  // 2. Resolve Engine
  let engine = reqEng;
  if (!['hyperframes', 'infographic', 'intro'].includes(engine)) {
    const isShortIntroPrompt =
      dur <= 12 &&
      /\b(intro|outro|bumper|logo reveal|opener|title card|stinger)\b/i.test(text) &&
      skillSpec.source !== 'external';

    if (isShortIntroPrompt) {
      engine = 'intro';
      reason += ' Engine: Quick Intro.';
    } else {
      engine = 'hyperframes';
      reason += ' Engine: Kashtrix Cinema.';
    }
  }

  // 3. Smart Voice Resolution (Hindi vs English + Female vs Male + Dual-Voice)
  const defaultGender = hasFemaleChar && !hasMaleChar ? 'female' : 'male';
  const voiceAutoMode = !voice || voice === 'auto';
  const resolvedVoice = voiceAutoMode
    ? resolveVoiceForTurn({
        baseVoice: 'auto',
        gender: defaultGender,
        text: rawPrompt,
        forceHindi: Boolean(skillSpec.forceHindi) || isHindiPrompt,
      })
    : skillSpec.forceHindi && !/^hi-/i.test(voice)
      ? resolveVoiceForTurn({
          baseVoice: voice,
          gender: defaultGender,
          text: rawPrompt,
          forceHindi: true,
        })
      : voice;

  if (isDualVoice) {
    reason += ' Dual-Voice (Male + Female) active.';
  } else if (hasFemaleChar && !hasMaleChar) {
    reason += ` Female voice (${resolvedVoice}) auto-selected.`;
  }

  return {
    engine,
    skillId: skillSpec.id,
    skillName: skillSpec.name,
    skillShortName: skillSpec.shortName,
    source: skillSpec.source,
    category: skillSpec.category,
    reason: reason.trim(),
    resolvedVoice,
    isDualVoice,
    defaultGender,
    forceHindi: Boolean(skillSpec.forceHindi) || isHindiPrompt,
    defaultAspectRatio: skillSpec.defaultAspectRatio,
  };
}
