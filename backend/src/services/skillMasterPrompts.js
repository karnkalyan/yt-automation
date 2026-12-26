import { execFile } from 'child_process';
import { promisify } from 'util';
import { GoogleGenAI } from '@google/genai';
import { env } from '../config/env.js';
import {
  listAvailableVideoSkills,
  getSkillVisualConstitution,
  isHindiOrHinglishText,
} from './externalSkillsService.js';

const execFileAsync = promisify(execFile);

/**
 * Fetches real metadata from a user-supplied YouTube/social URL (via yt-dlp)
 * or website URL (via fetch + HTML meta extraction) so prompt enhancement
 * incorporates the actual reference content!
 */
export async function extractReferenceUrlContext(rawUrl = '') {
  const url = String(rawUrl || '').trim();
  if (!url || !/^https?:\/\//i.test(url)) return null;

  const isYouTube = /(youtube\.com|youtu\.be)/i.test(url);
  const isVideoPlatform = isYouTube || /(tiktok\.com|instagram\.com\/reel|vimeo\.com)/i.test(url);
  let title = '';
  let description = '';
  let uploader = '';
  let durationSec = null;
  let tags = [];

  if (isVideoPlatform) {
    // 1. Try yt-dlp (uses shell on Windows so PATH-installed yt-dlp.exe resolves cleanly!)
    try {
      const { stdout } = await execFileAsync(
        'yt-dlp',
        ['--dump-single-json', '--no-warnings', '--skip-download', url],
        { timeout: 22000, maxBuffer: 8 * 1024 * 1024, shell: process.platform === 'win32' }
      );
      const data = JSON.parse(String(stdout || '{}'));
      title = String(data.title || '').trim();
      uploader = String(data.uploader || data.channel || '').trim();
      durationSec = Number(data.duration || 0) || null;
      description = String(data.description || '').trim().slice(0, 1200);
      tags = Array.isArray(data.tags) ? data.tags.slice(0, 12) : [];
      if (title) {
        return { url, kind: 'video_reference', title, uploader, durationSec, description, tags };
      }
    } catch {
      // Fallback to YouTube oEmbed + webpage meta extraction below
    }
  }

  if (isYouTube && !title) {
    try {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 5000);
      const oeResp = await fetch(`https://www.youtube.com/oembed?url=${encodeURIComponent(url)}&format=json`, {
        signal: controller.signal,
      });
      clearTimeout(timer);
      if (oeResp.ok) {
        const oe = await oeResp.json();
        title = String(oe.title || '').trim();
        uploader = String(oe.author_name || '').trim();
      }
    } catch {
      // continue to HTML meta fetch
    }
  }

  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 7000);
    const resp = await fetch(url, {
      signal: controller.signal,
      headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/125.0.0.0 Safari/537.36',
        'Accept-Language': 'en-US,en;q=0.9',
      },
    });
    clearTimeout(timer);
    const html = await resp.text();
    const clean = (s) =>
      String(s || '')
        .replace(/<[^>]+>/g, ' ')
        .replace(/&amp;/g, '&')
        .replace(/&quot;/g, '"')
        .replace(/&#39;/g, "'")
        .replace(/\s+/g, ' ')
        .trim();
    if (!title) {
      const ogTitle = html.match(/<meta[^>]+property=["']og:title["'][^>]+content=["']([^"']+)["']/i);
      const titleMatch = html.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
      const h1Match = html.match(/<h1[^>]*>([\s\S]*?)<\/h1>/i);
      title = clean(ogTitle?.[1] || titleMatch?.[1] || h1Match?.[1] || '').replace(/\s*-\s*YouTube$/i, '').slice(0, 180);
    }
    if (!description) {
      const metaDescMatch =
        html.match(/<meta[^>]+name=["']description["'][^>]+content=["']([^"']+)["']/i) ||
        html.match(/<meta[^>]+property=["']og:description["'][^>]+content=["']([^"']+)["']/i);
      description = clean(metaDescMatch?.[1] || '').slice(0, 900);
    }
    if (title || description) {
      return {
        url,
        kind: isVideoPlatform ? 'video_reference' : 'web_reference',
        title,
        description,
        uploader: uploader || new URL(url).hostname,
        durationSec,
        tags,
      };
    }
  } catch {
    // ignore fetch error
  }
  return { url, kind: title ? 'video_reference' : 'raw_url', title, description, uploader, durationSec, tags };
}

export const SKILL_AUDIO_PROFILES_META = {
  kinetic_commercial: {
    id: 'kinetic_commercial',
    label: 'Fast Kinetic Commercial Montage',
    bpm: 128,
    musicSummary: '128 BPM energetic electronic montage groove (kick, clap, 16th hi-hats, chord plucks & transition risers)',
    sfxSummary: 'Risers, sub-impacts, whooshes, tactile UI clicks & chimes',
    voiceFxSummary: 'Fast bold broadcast EQ (+3dB presence), studio compressor, tight subtle room & restrained hook/CTA echo only (never muddy)',
    voiceRate: '+11%',
    allowHookEcho: true,
    bgmVolume: 0.24,
  },
  swiss_editorial: {
    id: 'swiss_editorial',
    label: 'Zurich Swiss Editorial Pulse',
    bpm: 116,
    musicSummary: '116 BPM Zurich motorik pulse (dry woodblock ticks, warm marimba ostinato & minimal bass)',
    sfxSummary: 'Letterpress clicks, paper swishes, ruling-pen ticks & felt thumps',
    voiceFxSummary: 'Calm authoritative editorial EQ — 100% dry & crisp (zero echo)',
    voiceRate: '+2%',
    allowHookEcho: false,
    bgmVolume: 0.20,
  },
  glass_3d_luxury: {
    id: 'glass_3d_luxury',
    label: 'Dark-Field 3D Glass & Titanium Launch',
    bpm: 110,
    musicSummary: '110 BPM dark-field minimal electronic (deep 808 sub drone, FM glass bells & precision micro-ticks)',
    sfxSummary: 'Glass shimmer sweeps, magnetic clicks, soft air puffs & crystal chimes',
    voiceFxSummary: 'Refined launch-film vocal presence, ultra-subtle studio space (zero echo)',
    voiceRate: '+0%',
    allowHookEcho: false,
    bgmVolume: 0.22,
  },
  indian_mythology: {
    id: 'indian_mythology',
    label: 'Indian Classical & Shadow-Puppet Theatre',
    bpm: 84,
    musicSummary: '84 BPM Indian classical soundscape (Sa-Pa-Sa tanpura drone, gentle dholak/tabla cycle & temple bells)',
    sfxSummary: 'Temple bell, Shankh (conch), Damaru rattle & bronze gong',
    voiceFxSummary: 'Warm Kathavachak Hindi storytelling EQ, gentle temple warmth (zero echo)',
    voiceRate: '-4%',
    allowHookEcho: false,
    bgmVolume: 0.22,
  },
  horror_suspense: {
    id: 'horror_suspense',
    label: 'Psychological Suspense & Thriller',
    bpm: 64,
    musicSummary: '64 BPM tense atmospheric underscore (42Hz sub-bass hum, minimalist clock ticks & strategic silence drops)',
    sfxSummary: 'Clock ticks, low sub-impacts, distant heartbeat & sharp stingers',
    voiceFxSummary: 'Grounded intimate thriller voice — crisp & realistic (zero cartoon echo)',
    voiceRate: '-2%',
    allowHookEcho: false,
    bgmVolume: 0.22,
  },
  cartoon_2d_playful: {
    id: 'cartoon_2d_playful',
    label: 'Upbeat 2D Cartoon & Explainer',
    bpm: 122,
    musicSummary: '122 BPM playful upbeat groove (bouncy pizzicato plucks, cheerful marimba & light snaps)',
    sfxSummary: 'Crisp comic pops, slide accents, chalk/paper swishes & bright chimes',
    voiceFxSummary: 'Energetic friendly vocal clarity — completely dry & clean (zero echo)',
    voiceRate: '+6%',
    allowHookEcho: false,
    bgmVolume: 0.20,
  },
  viral_shorts_hype: {
    id: 'viral_shorts_hype',
    label: 'High-Retention Viral Shorts Pulse',
    bpm: 142,
    musicSummary: '142 BPM punchy high-retention vertical pulse (tight 808 kicks, crisp claps, 16th hats & fast risers)',
    sfxSummary: 'Fast risers, bass drops, swipe whooshes, shutters & notification pings',
    voiceFxSummary: 'Fast punchy Shorts broadcast EQ, tight compressor & subtle hook-only echo',
    voiceRate: '+13%',
    allowHookEcho: true,
    bgmVolume: 0.24,
  },
  fine_art_cinematic: {
    id: 'fine_art_cinematic',
    label: 'Organic Fine-Art & Gallery Cinema',
    bpm: 88,
    musicSummary: '88 BPM warm organic chamber score (delicate harp/koto arpeggios, airy harmonic pad & wind chimes)',
    sfxSummary: 'Soft brush swishes, gentle paper turns & resonant bells',
    voiceFxSummary: 'Warm poetic narrator EQ with ultra-gentle gallery air (zero echo)',
    voiceRate: '-3%',
    allowHookEcho: false,
    bgmVolume: 0.20,
  },
  retro_tech_cyber: {
    id: 'retro_tech_cyber',
    label: 'Synthwave & Cyber Telemetry',
    bpm: 124,
    musicSummary: '124 BPM retro-tech synthwave arpeggio (pulsing analog bass, 16th cyber arps & gated snare)',
    sfxSummary: 'Glitch snaps, telemetry beeps, risers & laser scan sweeps',
    voiceFxSummary: 'Crisp technical broadcast vocal EQ — tight & dry (zero echo)',
    voiceRate: '+4%',
    allowHookEcho: false,
    bgmVolume: 0.22,
  },
  documentary_data: {
    id: 'documentary_data',
    label: 'Investigative Documentary & DataViz',
    bpm: 104,
    musicSummary: '104 BPM investigative documentary underscore (muted pulse bass, crisp ticker hi-hat & minor motif)',
    sfxSummary: 'Sonar pings, map zoom whooshes, camera shutters & ticker clicks',
    voiceFxSummary: 'Authoritative investigative broadcast EQ — 100% dry & crisp (zero echo)',
    voiceRate: '+2%',
    allowHookEcho: false,
    bgmVolume: 0.20,
  },
};

const SKILL_TO_AUDIO_PROFILE = {
  // Kinetic Commercial / After Effects Ads
  ae_kinetic_ad: 'kinetic_commercial',
  split_horizon_kinetic: 'kinetic_commercial',
  kinetic_3d_type: 'kinetic_commercial',
  remotion_saas: 'kinetic_commercial',
  remotion_studio: 'kinetic_commercial',
  real_ui_launch: 'kinetic_commercial',
  webhunt_showcase_reel: 'kinetic_commercial',
  glass_prompt_ui: 'kinetic_commercial',
  ai_video_editor: 'kinetic_commercial',

  // Swiss Editorial & Minimalist Systems
  swiss_editorial: 'swiss_editorial',
  opuscar_swiss_motion: 'swiss_editorial',
  opuscar_blueprint: 'swiss_editorial',
  claude_dan_koe: 'swiss_editorial',
  claude_minimalistic_graphics: 'swiss_editorial',
  tinycharts_sketch: 'swiss_editorial',
  newspaper_editorial: 'swiss_editorial',
  editorial_pastel: 'swiss_editorial',

  // 3D Glass / Hardware / Luxury Launches
  apple_light_3d: 'glass_3d_luxury',
  threejs_3d: 'glass_3d_luxury',
  opuscar_glass_product: 'glass_3d_luxury',
  opuscar_dark_keynote: 'glass_3d_luxury',
  teardown_3d: 'glass_3d_luxury',
  claude_breakdown: 'glass_3d_luxury',
  factory_3d_sim: 'glass_3d_luxury',
  anatomy_isometric: 'glass_3d_luxury',
  lemo_opuscar_director: 'glass_3d_luxury',

  // Indian Mythology & Cultural Storytelling
  indian_mythology_puppet: 'indian_mythology',
  viral_india_hindi: 'indian_mythology',

  // Horror, Mystery & Psychological Suspense
  faceless_night_file: 'horror_suspense',
  spotlight_noir_3d: 'horror_suspense',
  clay_3d_storyteller: 'horror_suspense',
  faceless_tall_tale: 'horror_suspense',
  hf_camera_3d_captions: 'horror_suspense',

  // 2D Character, Cartoon, Stick & Whiteboard Explainers
  modern_2d_character: 'cartoon_2d_playful',
  flat_cartoon: 'cartoon_2d_playful',
  faceless_inside_out: 'cartoon_2d_playful',
  faceless_stick_story: 'cartoon_2d_playful',
  claude_stick_figure: 'cartoon_2d_playful',
  claude_kurzgesagt: 'cartoon_2d_playful',
  claude_low_poly: 'cartoon_2d_playful',
  claude_minecraft: 'cartoon_2d_playful',
  claude_roblox: 'cartoon_2d_playful',
  claude_sims: 'cartoon_2d_playful',
  cartoon_kit_3d: 'cartoon_2d_playful',
  mascot_explainer_2d: 'cartoon_2d_playful',
  anima_science: 'cartoon_2d_playful',
  hf_duo_comparison: 'cartoon_2d_playful',

  // High-Retention Viral Shorts
  viral_tech_listicle: 'viral_shorts_hype',
  chrome_eclipse_viral: 'viral_shorts_hype',
  ref_viral_shorts_auto: 'viral_shorts_hype',
  faceless_deep_dive: 'viral_shorts_hype',
  claude_zach_3d: 'viral_shorts_hype',
  what_if_animation: 'viral_shorts_hype',

  // Fine Art, Paper Craft & Painted Films
  opuscar_watercolor: 'fine_art_cinematic',
  opuscar_impasto: 'fine_art_cinematic',
  opuscar_ukiyoe: 'fine_art_cinematic',
  hf_p5_paint_animation: 'fine_art_cinematic',
  tactile_paper_craft: 'fine_art_cinematic',
  faceless_paper_atlas: 'fine_art_cinematic',
  generative_canvas: 'fine_art_cinematic',

  // Retro Tech, Cyber, Code & HUD
  opuscar_hologram_hud: 'retro_tech_cyber',
  seecode_flow: 'retro_tech_cyber',
  claude_ps2: 'retro_tech_cyber',

  // Documentary, Vox, Maps & Data Journalism
  ref_faceless_doc: 'documentary_data',
  opuscar_satellite_briefing: 'documentary_data',
  claude_vox: 'documentary_data',
  hf_vox_explainer: 'documentary_data',
  claude_graph: 'documentary_data',
  claude_map_route: 'documentary_data',
  claude_anthropic: 'documentary_data',
  remotion_maps: 'documentary_data',
  editorial_data_story: 'documentary_data',
};

/**
 * Resolves the exact Audio Profile for any skill + user prompt.
 * Guarantees NO generic "same BGM for all skills" and respects prompt mood
 * (e.g., if a user writes a horror story in modern_2d_character, shifts audio to horror_suspense!).
 */
export function resolveSkillAudioProfile(skillId = 'auto', promptText = '') {
  const low = String(promptText || '').toLowerCase();
  let profileId = SKILL_TO_AUDIO_PROFILE[skillId] || 'kinetic_commercial';

  // Smart prompt-driven override so the soundscape always fits the actual story/intent!
  if (/(horror|suspense|thriller|mystery|creepy|unsolved|ghost|midnight|11:42|02:14|डर|रहस्य|खौफ|भूतिया)/i.test(low)) {
    profileId = 'horror_suspense';
  } else if (/(mythology|purana|mahabharata|ramayana|shiva|hanuman|krishna|devotional|कथा|महादेव|हनुमान|पुराण)/i.test(low)) {
    profileId = 'indian_mythology';
  } else if (/(promo|commercial|advertisement|advertising|launch film|brand film|saas promo|montage)/i.test(low) && profileId === 'cartoon_2d_playful') {
    profileId = 'kinetic_commercial';
  }

  const base = SKILL_AUDIO_PROFILES_META[profileId] || SKILL_AUDIO_PROFILES_META.kinetic_commercial;
  // Bold hook echo ONLY when allowed by profile OR explicitly requested for punchy ad/montage (still subtle, never muddy!)
  const wantsBoldEcho =
    base.allowHookEcho ||
    /(bold audio|echo|reverb|trailer|montage|high energy|promo ad)/i.test(low);

  return {
    ...base,
    allowHookEcho: Boolean(wantsBoldEcho && !/(no echo|dry voice|zero echo|calm|documentary|editorial)/i.test(low)),
  };
}

function getAllSkillsFlat() {
  const catalog = listAvailableVideoSkills();
  return [...(catalog.externalSkills || []), ...(catalog.builtInSkills || [])];
}

/**
 * Generates a complete, copy-and-fill Master Prompt Blueprint for ANY of the 72 skills.
 * User simply edits [YOUR TITLE / BRAND], [YOUR CORE MESSAGE], and [YOUR SCENE POINTS]
 * while keeping all skill-locked visual grammar, typography, motion, and balanced audio specs!
 */
export function getMasterPromptForSkill(skillId = 'ae_kinetic_ad') {
  const all = getAllSkillsFlat();
  const skill = all.find((s) => s.id === skillId) || all[0];
  const audio = resolveSkillAudioProfile(skill.id, '');
  const constitution = getSkillVisualConstitution(skill.id);

  const aspect = skill.defaultAspectRatio || '16:9';
  const dur = skill.defaultDurationSec || 45;
  const isHindiSkill = Boolean(skill.forceHindi || /hindi|indian/i.test(`${skill.id} ${skill.name}`));
  const voiceHint = skill.recommendedVoice || (isHindiSkill ? 'hi-IN-MadhurNeural' : 'en-US-AndrewMultilingualNeural');

  const paletteLine = constitution?.palette
    ? Object.entries(constitution.palette)
        .slice(0, 5)
        .map(([k, v]) => `${k}: ${v}`)
        .join(' | ')
    : 'Skill-native high-contrast editorial palette (zero muddy AI clichés)';

  const visualRules = constitution?.signatureLook
    ? constitution.signatureLook
    : skill.description;

  const isMythologyPuppet = skill.id === 'indian_mythology_puppet';
  const isStorySkill = /modern_2d_character|clay_3d_storyteller|faceless_night_file|spotlight_noir_3d|viral_india_hindi|faceless_tall_tale|flat_cartoon|faceless_stick_story|claude_stick_figure/i.test(skill.id);
  const isDocumentarySkill = /vox|satellite|map_route|remotion_maps|graph|documentary|faceless_doc|newspaper|paper_atlas/i.test(skill.id);

  let masterPrompt = '';
  if (isMythologyPuppet) {
    masterPrompt = `MASTER PROMPT — INDIAN MYTHOLOGY PUPPET STUDIO (THOLU BOMMALATA)
============================================================
[EDIT ONLY THE BRACKETED FIELDS BELOW — KEEP ALL THOLU BOMMALATA ART DIRECTION & AUDIO SPECS]

EPISODE TITLE (HINDI & ENGLISH): [e.g. राहु और केतु — अमृत मंथन का रहस्य | How Rahu & Ketu Drank the Amrit]
SOURCE SCRIPTURE: [e.g. Mahabharata (Adi Parva) & Srimad Bhagavatam]
FORMAT & LENGTH: ${aspect} (${aspect === '9:16' ? '1080x1920 Vertical' : '1920x1080 Widescreen'}), ${dur} seconds, 30fps
LANGUAGE & VOICE: Hindi Kathavachak Storytelling + Clean English Subtitles · Voice: ${voiceHint}

------------------------------------------------------------
THOLU BOMMALATA STAGE & PUPPET CONSTITUTION (LOCKED)
------------------------------------------------------------
- Stage Look: Authentic Andhra Tholu Bommalata backlit leather shadow-puppet theatre — warm oil-lamp backlit amber/ivory cotton screen, ornate maroon velvet scalloped valance curtains with gold tassels, multi-layered parallax leather mountains/temples/rivers, and flickering brass diyas.
- Leather Puppets: Translucent perforated leather puppets with visible bamboo control rods, articulated arms/joints, authentic deity iconography (mukut, jata, trishul, chakra, bow, mace, lotus, halo/prabhavali), respectful silhouette craft — ZERO SaaS boxes, ZERO modern corporate cards!
- Voice-Synced Motion: Every spoken beat triggers live puppet choreography (entering on bamboo rods, pose switches: idle -> raise -> pray -> fight -> bow, glowing prabhavali halo, golden sparks, camera dolly/pan, curtain wipes — NEVER frozen static slides!).
- Bilingual Captions: Clean Devanagari Hindi + English subtitle strip at bottom safe zone.

------------------------------------------------------------
AUDIO, MUSIC & SFX BLUEPRINT (AUTO-GENERATED VIA PYTHON ENGINE)
------------------------------------------------------------
- Audio Profile: ${audio.label} (${audio.bpm} BPM)
- Background Music: ${audio.musicSummary}
- Foley & Transition SFX: ${audio.sfxSummary}
- Voice Processing: ${audio.voiceFxSummary}
- Loudness Master: Quiet auto-ducked tanpura/dholak under speech, broadcast mastered to -14 LUFS (crystal clear, zero echo wash).

------------------------------------------------------------
SCENE-BY-SCENE PUPPET STORYBOARD (REPLACE BRACKETED STORY)
------------------------------------------------------------
[SCENE 1 — 00:00 to ${Math.round(dur * 0.25)}s | OPENING CURTAIN & MYTHOLOGICAL HOOK]
- Stage & Puppets: [Velvet curtains part on warm lamp-lit screen; introduce main deity/character puppet rising on bamboo rods over distant temple/mountain silhouettes]
- On-Screen Title Card: "[HINDI TITLE] · [SHORT ENGLISH SUBTITLE]"
- Voiceover (Hindi Kathavachak): "[Opening hook line setting up the sacred legend in natural, gripping Hindi]"
- Foley SFX: Shankh (conch) + temple bell.

[SCENE 2 — ${Math.round(dur * 0.25)}s to ${Math.round(dur * 0.52)}s | THE RISING CONFLICT / DISGUISE / TEST]
- Stage & Puppets: [Second puppet enters from opposite side; animated bamboo-rod gesture & pose change synced to each spoken clause; warm amber tint shifts as tension builds]
- On-Screen Stamp: "[SHORT 2-4 WORD CHAPTER LABEL]"
- Voiceover (Hindi Kathavachak): "[Narrate the turning point clearly across 2 vivid sentences]"
- Foley SFX: Dholak rhythm swell + damaru rattle.

[SCENE 3 — ${Math.round(dur * 0.52)}s to ${Math.round(dur * 0.78)}s | DIVINE CLIMAX & REVELATION]
- Stage & Puppets: [Dramatic backlighting glow flash, rotating Prabhavali halo / Sudarshana / Trishul energy sparks, impact camera shake synced directly to the climax line]
- On-Screen Stamp: "[CLIMAX REVELATION LINE]"
- Voiceover (Hindi Kathavachak): "[Deliver the peak mythological climax and transformation]"
- Foley SFX: Resonant bronze gong + divine sparkle chime.

[SCENE 4 — ${Math.round(dur * 0.78)}s to ${dur}s | SACRED MEANING & DIYA FINALE]
- Stage & Puppets: [Full cast tableau in reverent bow/pray pose; flickering brass oil diya grows warm at center as maroon curtains settle]
- On-Screen Closing Card: "[MORAL / SYMBOLIC MEANING IN HINDI & ENGLISH]"
- Voiceover (Hindi Kathavachak): "[Memorable closing wisdom line connecting the legend to timeless meaning]"
- Foley SFX: Gentle temple bell fading into warm tanpura sustain.`;
  } else if (isStorySkill) {
    masterPrompt = `MASTER PROMPT — ${skill.name.toUpperCase()}
============================================================
[EDIT ONLY THE BRACKETED FIELDS BELOW — KEEP ALL ART DIRECTION & AUDIO SPECS]

STORY TITLE: [YOUR STORY TITLE HERE]
CHARACTERS & WARDROBE LOCK: [e.g. Character A (age, hair, exact outfit) & Character B (age, hair, exact outfit)]
SETTING & MOOD: [e.g. Late-night metro coach / candlelit 1890s street / quiet village courtyard]
FORMAT & LENGTH: ${aspect} (${aspect === '9:16' ? '1080x1920 Vertical' : '1920x1080 Widescreen'}), ${dur} seconds, 30fps
LANGUAGE & VOICE: ${isHindiSkill ? 'Hindi (Natural storytelling / dual male-female if dialogue)' : 'English (Natural grounded delivery)'} · Voice: ${voiceHint}

------------------------------------------------------------
VISUAL & MOTION CONSTITUTION (LOCKED TO "${skill.shortName}")
------------------------------------------------------------
- Visual Identity: ${visualRules}
- Palette Lock: ${paletteLine}
- Camera & Motion: Distinct camera angle per scene (wide establishing -> over-the-shoulder -> hero prop close-up -> twist reveal), animated eye blinks, lip-synced speech, zero static freezes.

------------------------------------------------------------
AUDIO, MUSIC & SFX BLUEPRINT (AUTO-GENERATED VIA PYTHON ENGINE)
------------------------------------------------------------
- Audio Profile: ${audio.label} (${audio.bpm} BPM)
- Background Music: ${audio.musicSummary}
- Foley & Transition SFX: ${audio.sfxSummary}
- Voice Processing: ${audio.voiceFxSummary}

------------------------------------------------------------
SCENE-BY-SCENE STORYBOARD
------------------------------------------------------------
[SCENE 1 — 00:00 to ${Math.round(dur * 0.25)}s | THE HOOK]
- Visual & Camera: [Establish setting and introduce main character mid-action]
- On-Screen Text: "[3-5 WORD HOOK]"
- Dialogue / Narration: "[Opening line that immediately triggers curiosity]"

[SCENE 2 — ${Math.round(dur * 0.25)}s to ${Math.round(dur * 0.55)}s | ESCALATION]
- Visual & Camera: [Change camera angle; show reaction and key visual clue]
- On-Screen Text: "[KEY CLUE LABEL]"
- Dialogue / Narration: "[Escalate tension or reveal the contradiction]"

[SCENE 3 — ${Math.round(dur * 0.55)}s to ${Math.round(dur * 0.80)}s | THE TWIST]
- Visual & Camera: [Tight close-up on hero prop / reveal moment with dramatic lighting shift]
- On-Screen Text: "[SHOCK / TWIST MOMENT]"
- Dialogue / Narration: "[Deliver the twist clearly]"

[SCENE 4 — ${Math.round(dur * 0.80)}s to ${dur}s | CHILLING / MEMORABLE ENDING]
- Visual & Camera: [Final reveal frame settling cleanly with visual callback]
- On-Screen Text: "[FINAL CLOSING LINE]"
- Dialogue / Narration: "[Final punchline leaving viewers wanting to replay]"`;
  } else if (isDocumentarySkill) {
    masterPrompt = `MASTER PROMPT — ${skill.name.toUpperCase()}
============================================================
[EDIT ONLY THE BRACKETED FIELDS BELOW — KEEP ALL ART DIRECTION & AUDIO SPECS]

DOCUMENTARY TOPIC / HEADLINE: [YOUR TOPIC OR QUESTION HERE]
FORMAT & LENGTH: ${aspect} (${aspect === '9:16' ? '1080x1920 Vertical' : '1920x1080 Widescreen'}), ${dur} seconds, 30fps
LANGUAGE & VOICE: ${isHindiSkill ? 'Hindi' : 'English'} · Voice: ${voiceHint}

------------------------------------------------------------
VISUAL & AUDIO CONSTITUTION (LOCKED TO "${skill.shortName}")
------------------------------------------------------------
- Visual Identity: ${visualRules}
- Palette Lock: ${paletteLine}
- Audio Profile: ${audio.label} (${audio.bpm} BPM) · ${audio.musicSummary} · SFX: ${audio.sfxSummary}

------------------------------------------------------------
SCENE-BY-SCENE DOCUMENTARY BREAKDOWN
------------------------------------------------------------
[SCENE 1 — 00:00 to ${Math.round(dur * 0.25)}s | THE QUESTION]
- Visual: [Archival headline, map zoom, or bold investigative thesis visual]
- On-Screen Text: "[SHORT INVESTIGATIVE HOOK]"
- Voiceover: "[Pose the central mystery or surprising fact]"

[SCENE 2 — ${Math.round(dur * 0.25)}s to ${Math.round(dur * 0.55)}s | EVIDENCE & DATA]
- Visual: [Animated chart, route line, or annotated cutout evidence synchronized to voice]
- On-Screen Text: "[KEY STATISTIC OR DATE]"
- Voiceover: "[Break down the mechanism with concrete numbers]"

[SCENE 3 — ${Math.round(dur * 0.55)}s to ${Math.round(dur * 0.80)}s | THE TURNING POINT]
- Visual: [Before/after comparison or zoomed map/diagram reveal]
- On-Screen Text: "[KEY INSIGHT]"
- Voiceover: "[Explain why this changes everything]"

[SCENE 4 — ${Math.round(dur * 0.80)}s to ${dur}s | TAKEAWAY]
- Visual: [Clean editorial summary frame with final takeaway badge]
- On-Screen Text: "[FINAL TAKEAWAY]"
- Voiceover: "[Memorable closing insight]"`;
  } else {
    masterPrompt = `MASTER PROMPT — ${skill.name.toUpperCase()}
============================================================
[EDIT ONLY THE BRACKETED FIELDS BELOW — KEEP ALL ART DIRECTION & AUDIO SPECS]

PROJECT TITLE / BRAND: [YOUR BRAND OR VIDEO TITLE HERE]
TARGET AUDIENCE: [e.g. Creators, Tech Founders, YouTube Viewers, Agencies]
FORMAT & LENGTH: ${aspect} (${aspect === '9:16' ? '1080x1920 Vertical' : '1920x1080 Widescreen'}), ${dur} seconds, 30fps
LANGUAGE & VOICE: ${isHindiSkill ? 'Hindi (Natural storytelling / dual male-female if dialogue)' : 'English (Clear, punchy, human delivery)'} · Recommended Voice: ${voiceHint}

------------------------------------------------------------
VISUAL & MOTION CONSTITUTION (LOCKED TO "${skill.shortName}")
------------------------------------------------------------
- Visual Identity: ${visualRules}
- Palette Lock: ${paletteLine}
- Motion Craft: Weighted cubic-bezier ease-out choreography, masked baseline typography reveals, zero static slide decks, zero overlapping labels, continuous micro-motion on every frame.
- Transitions: Smooth zero-gap transitions matched to beat cuts (no blank black frames).

------------------------------------------------------------
AUDIO, MUSIC & SFX BLUEPRINT (AUTO-GENERATED VIA PYTHON ENGINE)
------------------------------------------------------------
- Audio Profile: ${audio.label} (${audio.bpm} BPM)
- Background Music: ${audio.musicSummary}
- Foley & Transition SFX: ${audio.sfxSummary}
- Voice Processing: ${audio.voiceFxSummary}
- Loudness Master: Auto-ducked music under speech, broadcast mastered to -14 LUFS (crystal clear, zero clipping).

------------------------------------------------------------
SCENE-BY-SCENE STORYBOARD (REPLACE BRACKETED POINTS)
------------------------------------------------------------
[SCENE 1 — 00:00 to ${Math.round(dur * 0.22)}s | THE HOOK]
- Screen Visual: [Describe opening visual hook — bold kinetic title, hero visual, or problem statement]
- On-Screen Text: "[SHORT 3-5 WORD HOOK]"
- Voiceover: "[Opening hook line asking a sharp question or stating a bold claim about YOUR TOPIC]"

[SCENE 2 — ${Math.round(dur * 0.22)}s to ${Math.round(dur * 0.52)}s | CORE SOLUTION / FEATURE 1]
- Screen Visual: [Describe main visual demonstration, animated UI card, character action, or 3D cutaway]
- On-Screen Text: "[FEATURE / KEY STAT — e.g. 10X FASTER]"
- Voiceover: "[Explain the core value or plot development clearly in 2 crisp sentences]"

[SCENE 3 — ${Math.round(dur * 0.52)}s to ${Math.round(dur * 0.80)}s | PROOF / DEEP DIVE / TWIST]
- Screen Visual: [Describe visual proof, live dashboard/chart, dramatic climax, or before-vs-after transformation]
- On-Screen Text: "[PROOF METRIC OR TWIST LINE]"
- Voiceover: "[Deliver the strongest proof point, transformation, or story payoff]"

[SCENE 4 — ${Math.round(dur * 0.80)}s to ${dur}s | FINALE & CALL TO ACTION]
- Screen Visual: [Clean brand lockup, hero visual settle, animated CTA pill]
- On-Screen Text: "[YOUR BRAND NAME] · [YOUR CTA]"
- Voiceover: "[Memorable closing line and clear call to action]"`;
  }

  return {
    skillId: skill.id,
    skillName: skill.name,
    shortName: skill.shortName,
    category: skill.category,
    defaultAspectRatio: aspect,
    defaultDurationSec: dur,
    recommendedVoice: voiceHint,
    audioProfile: audio,
    placeholders: [
      '[YOUR BRAND OR VIDEO TITLE HERE]',
      '[TARGET AUDIENCE]',
      '[SHORT 3-5 WORD HOOK]',
      '[FEATURE / KEY STAT]',
      '[PROOF METRIC OR TWIST LINE]',
      '[YOUR CTA]',
    ],
    masterPrompt,
  };
}

export function listAllSkillMasterManifest() {
  return getAllSkillsFlat().map((skill) => {
    const mp = getMasterPromptForSkill(skill.id);
    return {
      id: skill.id,
      name: skill.name,
      shortName: skill.shortName,
      category: skill.category,
      defaultAspectRatio: mp.defaultAspectRatio,
      defaultDurationSec: mp.defaultDurationSec,
      recommendedVoice: mp.recommendedVoice,
      audioProfile: mp.audioProfile,
      masterPrompt: mp.masterPrompt,
    };
  });
}

/**
 * Analyzes a user's raw topic/prompt + selected skill and transforms it into a
 * complete, production-ready Enhanced Master Prompt with tailored Audio/Music/SFX/Voice rules.
 */
export async function analyzeAndEnhanceSkillPrompt({
  prompt = '',
  skillId = 'auto',
  durationSec = 45,
  aspectRatio = '16:9',
  voice = 'auto',
  referenceUrl = '',
  nluIntent = null,
}) {
  const raw = String(prompt || '').trim();
  const refContext = await extractReferenceUrlContext(referenceUrl);
  const all = getAllSkillsFlat();
  const skill = all.find((s) => s.id === skillId) || all.find((s) => s.id === 'ae_kinetic_ad') || all[0];
  const combinedHint = `${raw} ${refContext?.title || ''} ${refContext?.description || ''}`.trim();
  const audioProfile = resolveSkillAudioProfile(skill.id, combinedHint);
  const constitution = getSkillVisualConstitution(skill.id);
  const isHindi = Boolean(skill.forceHindi || isHindiOrHinglishText(combinedHint));
  const hasDialogue = /(conversation|dialogue|between|meera|aarav|boy|girl|two people|दोस्त|बातचीत)/i.test(combinedHint);
  const sceneCount = Math.max(4, Math.min(8, Math.round(Number(durationSec || 45) / 9)));

  // Detect if user left placeholder master template unedited (e.g. "[YOUR BRAND OR VIDEO TITLE HERE]" or "[e.g. ...]")
  const isUneditedPlaceholderTemplate = !raw || /\[YOUR BRAND OR VIDEO TITLE HERE\]|\[e\.g\.|\[EDIT ONLY THE BRACKETED FIELDS/i.test(raw);

  const analysis = {
    skillId: skill.id,
    skillName: skill.name,
    shortName: skill.shortName,
    detectedLanguage: isHindi ? 'Hindi / Hinglish' : 'English',
    voicePlan: hasDialogue
      ? isHindi
        ? 'Dual Hindi Male + Female Voices (hi-IN-MadhurNeural & hi-IN-SwaraNeural)'
        : 'Dual Conversational Voices (en-US-AndrewMultilingualNeural & en-US-AvaMultilingualNeural)'
      : isHindi
        ? 'Hindi Neural Storyteller (hi-IN-MadhurNeural)'
        : skill.recommendedVoice || 'en-US-AndrewMultilingualNeural',
    recommendedScenes: sceneCount,
    targetDurationSec: Number(durationSec) || skill.defaultDurationSec || 45,
    aspectRatio: aspectRatio || skill.defaultAspectRatio || '16:9',
    audioProfile,
    hasReferenceUrl: Boolean(refContext && (refContext.title || refContext.description)),
  };

  if (!raw && !refContext) {
    const tpl = getMasterPromptForSkill(skill.id);
    return {
      analysis,
      enhancedPrompt: tpl.masterPrompt,
      suggestedTitle: skill.id === 'indian_mythology_puppet'
        ? 'समुद्र मंथन: नीलकंठ महादेव की अमर कथा | Indian Puppet Theatre'
        : `${skill.shortName} — Studio Production`,
      suggestedDescription: skill.description,
      referenceSummary: null,
      source: 'template',
    };
  }

  // Try Gemini prompt enhancement for bespoke, domain-specific storyboard expansion (incorporating Reference URL if supplied!)
  if (env.geminiApiKey) {
    try {
      const ai = new GoogleGenAI({ apiKey: env.geminiApiKey });
      const refBlock = refContext && (refContext.title || refContext.description)
        ? `\nREFERENCE URL ANALYZED (HIGH PRIORITY — USE THIS AS INSPIRATION & STORY/TOPIC FOUNDATION!):\n- URL: ${refContext.url}\n- Reference Title: ${refContext.title}\n- Creator/Domain: ${refContext.uploader || 'Unknown'}\n- Reference Summary/Description: ${refContext.description}\n- Reference Tags: ${(refContext.tags || []).join(', ')}\n`
        : '';

      const topicRule = isUneditedPlaceholderTemplate && refContext?.title
        ? `The user pasted a Reference URL ("${refContext.title}") without typing a custom title — build an ORIGINAL, AUTHENTIC storyboard inspired directly by this reference's exact subject matter and storytelling arc, tailored 100% to the "${skill.name}" visual skill! Auto-generate an engaging title & description.`
        : isUneditedPlaceholderTemplate
          ? `The user clicked Analyze on the blank "${skill.name}" template without specifying a custom topic — invent a compelling, 100% domain-authentic episode/concept native to "${skill.name}" (for Indian Mythology Puppet Studio, choose a classic Ramayana/Mahabharata/Purana legend — NEVER invent SaaS/corporate tech nonsense for mythology!). Auto-generate title & description.`
          : `Keep 100% of the user's actual topic, brand name, characters, or story details — NEVER replace them with unrelated filler! If a Reference URL is provided above, blend its style/pacing/story depth cleanly with the user's prompt.`;

      const nluBlock = nluIntent
        ? `\nHUMAN NLU INTENT ANALYSIS (HONOR 100% — ZERO HARDCODED DEFAULTS!):\n- Understood Goal: ${nluIntent.understoodGoal || raw}\n- Intent Category: ${nluIntent.intentCategory || 'explainer'}\n- Detected Brands (MUST use authentic official brand logos & colors): ${(nluIntent.brandsDetected || []).join(', ') || 'None'}\n- Dynamic Visual Mood & Palette: ${nluIntent.visualDirection ? `${nluIntent.visualDirection.mood} (bg ${nluIntent.visualDirection.canvasBg}, accent ${nluIntent.visualDirection.accentColor}, fonts ${nluIntent.visualDirection.headingFont}/${nluIntent.visualDirection.bodyFont})` : 'Derive dynamically from user prompt'}\n- Audio Pacing & Echo Policy: ${nluIntent.audioDirection?.pacing || 'conversational'} pacing · ${nluIntent.audioDirection?.wantsEcho ? 'light tasteful echo' : 'ZERO echo — crisp dry studio voice'}\n- User Negative Constraints (NEVER VIOLATE): ${(nluIntent.negativeConstraints || []).join('; ') || 'No overlapping text/shapes, no generic dark terminals, no unmanaged layers, no static slides'}\n`
        : '';

      const enhancerPrompt = `You are a Senior Creative Director & Motion Graphics Producer.
Analyze the user's natural-language brief, NLU intent, and any analyzed Reference URL, then produce a COMPLETE, PRODUCTION-READY, DYNAMIC MASTER PROMPT tailored to the "${skill.name}" visual skill (ZERO hardcoded boilerplate!).

USER BRIEF:
"${raw || '(User provided reference URL only — auto-generate topic & title from reference)'}"
${nluBlock}${refBlock}
SELECTED SKILL CONSTITUTION:
- Skill: ${skill.name} (${skill.shortName})
- Description: ${skill.description}
- Visual Look: ${constitution?.signatureLook || skill.description}
- Aspect Ratio: ${analysis.aspectRatio} | Duration: ${analysis.targetDurationSec}s | Target Scenes: ${sceneCount}
- Language: ${analysis.detectedLanguage} | Voice Plan: ${analysis.voicePlan}
- Audio Profile: ${audioProfile.label} (${audioProfile.bpm} BPM) — ${audioProfile.musicSummary}
- SFX Palette: ${audioProfile.sfxSummary}
- Voice FX Policy: ${audioProfile.voiceFxSummary}

CRITICAL RULES:
1. ${topicRule}
2. Write ${sceneCount} concrete, timecoded scenes covering 00:00 to ${analysis.targetDurationSec}s. For EVERY scene include:
   - Exact visual choreography, cast/puppets/objects, camera movement, and 2-3 voice-synced visual beats (what moves/enters/changes as the narrator speaks each phrase — NEVER static slides!).
   - Short punchy On-Screen Text (3–7 words max).
   - Exact spoken Voiceover script (${isHindi ? 'in natural Devanagari Hindi' : 'in crisp spoken English'}) sized to fit that scene's exact duration cleanly.
   - Specific Foley SFX cues matched to the skill's SFX palette.
3. For "indian_mythology_puppet": Keep it 100% authentic Indian Tholu Bommalata backlit leather puppet theatre (Ramayana / Mahabharata / Puranas), with exact puppet cast (head/gear/prop/skin/cloth), bamboo rods, scalloped maroon velvet curtains, flickering diyas, and Hindi Kathavachak storytelling + English subtitle translation! NEVER mix corporate/SaaS/Agile terms into mythology!
4. Return STRICTLY VALID JSON with these 3 fields:
{
  "suggestedTitle": "Catchy, accurate video title",
  "suggestedDescription": "2-3 sentence SEO description with hashtags",
  "enhancedPrompt": "Full clean plain-text Master Prompt ready to paste and render (no markdown code fences)"
}`;

      const resp = await ai.models.generateContent({
        model: 'gemini-2.5-flash',
        contents: enhancerPrompt,
        config: { responseMimeType: 'application/json' },
      });
      const parsed = JSON.parse(String(resp?.text || '{}'));
      const enhancedText = String(parsed?.enhancedPrompt || '').trim();
      if (enhancedText.length > 180) {
        return {
          analysis,
          suggestedTitle: String(parsed?.suggestedTitle || refContext?.title || '').trim(),
          suggestedDescription: String(parsed?.suggestedDescription || refContext?.description || '').trim(),
          referenceSummary: refContext
            ? { title: refContext.title, uploader: refContext.uploader, url: refContext.url, durationSec: refContext.durationSec }
            : null,
          enhancedPrompt: enhancedText,
          source: refContext?.title ? 'gemini_url_analyzed' : 'gemini',
        };
      }
    } catch {
      // Fall through cleanly to deterministic local enhancer
    }
  }

  // Deterministic high-craft fallback enhancer (always works offline / without quota!)
  const baseTpl = getMasterPromptForSkill(skill.id).masterPrompt;
  const fallbackTitle = refContext?.title || raw.slice(0, 90) || `${skill.shortName} Story`;
  const filled = baseTpl
    .replace(/\[YOUR BRAND OR VIDEO TITLE HERE\]|\[e\.g\.[^\]]+\]/, fallbackTitle)
    .replace(/\[Opening hook line[^\]]+\]/, refContext?.description?.slice(0, 180) || raw || fallbackTitle);

  return {
    analysis,
    suggestedTitle: fallbackTitle,
    suggestedDescription: refContext?.description?.slice(0, 260) || skill.description,
    referenceSummary: refContext
      ? { title: refContext.title, uploader: refContext.uploader, url: refContext.url, durationSec: refContext.durationSec }
      : null,
    enhancedPrompt: filled,
    source: 'structured_fallback',
  };
}
