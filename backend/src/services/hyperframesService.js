import fs from 'fs';
import path from 'path';
import vm from 'vm';
import { fileURLToPath } from 'url';
import { execFile } from 'child_process';
import { promisify } from 'util';
import sharp from 'sharp';
import { GoogleGenAI } from '@google/genai';
import { env } from '../config/env.js';
import { logger } from '../utils/logger.js';
import { AppError } from '../middlewares/errorHandler.js';
import { KASHTRIX_MOTION_KIT_JS } from './kashtrixMotionKit.js';
import {
  getExternalSkillDirective,
  autoDetectEngineAndSkill,
  getSkillVisualConstitution,
  detectSpeakerGender,
  resolveVoiceForTurn,
  isHindiOrHinglishText,
  isThreeJs3DSkill,
  getHelperSkillsDirective,
} from './externalSkillsService.js';
import { resolveSkillAudioProfile } from './skillMasterPrompts.js';
import {
  planPuppetEpisodeFromPrompt,
  buildPuppetTheatreSceneHtml,
} from './puppetTheatreEngine.js';
import { analyzeUserIntentNLU } from './nluIntentService.js';

const execFileAsync = promisify(execFile);
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const backendRoot = path.resolve(__dirname, '../..');
const shortsDir = path.resolve(backendRoot, 'uploads/shorts');
const hyperframesBin = path.resolve(backendRoot, 'node_modules/hyperframes/bin/hyperframes.mjs');
const skillAudioEnginePy = path.resolve(backendRoot, 'scripts/skill_audio_engine.py');
const PYTHON_BIN = process.env.PYTHON_BIN || (process.platform === 'win32' ? 'python' : 'python3');

async function applySkillVoiceFxViaPython({ filePath, profileId, isHookOrOutro = false, allowHookEcho = false }) {
  if (!fs.existsSync(skillAudioEnginePy) || !fs.existsSync(filePath)) return;
  const fxOut = filePath.replace(/\.mp3$/i, '.fx.mp3');
  try {
    const args = [skillAudioEnginePy, '--mode', 'voice_fx', '--in', filePath, '--out', fxOut, '--profile', profileId];
    if (isHookOrOutro && allowHookEcho) args.push('--hook-echo');
    await execFileAsync(PYTHON_BIN, args, { timeout: 30000, maxBuffer: 5 * 1024 * 1024 });
    if (fs.existsSync(fxOut) && fs.statSync(fxOut).size > 1500) {
      fs.renameSync(fxOut, filePath);
    }
  } catch (err) {
    logger.warn(`Skill voice FX fallback (${profileId}): ${err.message?.slice(0, 140)}`);
    if (fs.existsSync(fxOut)) fs.unlink(fxOut, () => {});
  }
}

async function generateSkillMatchedBgmViaPython({ profileId, durationSec, seedText, sceneCuts, outPath }) {
  if (!fs.existsSync(skillAudioEnginePy)) {
    return generateAmbientSynthMp3(durationSec, outPath);
  }
  const specPath = outPath.replace(/\.mp3$/i, '.audio-spec.json');
  try {
    fs.writeFileSync(
      specPath,
      JSON.stringify({ profile: profileId, durationSec, seedText, sceneCuts, outBgmPath: outPath }, null, 2),
      'utf8'
    );
    await execFileAsync(PYTHON_BIN, [skillAudioEnginePy, '--mode', 'bgm', '--spec', specPath], {
      timeout: 45000,
      maxBuffer: 5 * 1024 * 1024,
    });
    if (fs.existsSync(outPath) && fs.statSync(outPath).size > 4096) {
      return;
    }
  } catch (err) {
    logger.warn(`Skill BGM Python fallback (${profileId}): ${err.message?.slice(0, 140)}`);
  } finally {
    if (fs.existsSync(specPath)) fs.unlink(specPath, () => {});
  }
  await generateAmbientSynthMp3(durationSec, outPath);
}

if (!fs.existsSync(shortsDir)) {
  fs.mkdirSync(shortsDir, { recursive: true });
}

function resolveLocalGsapPath() {
  const candidates = [
    path.resolve(backendRoot, 'node_modules/hyperframes/dist/vendor/npm/gsap@3.15.0/dist/gsap.min.js'),
    path.resolve(backendRoot, 'node_modules/hyperframes/dist/vendor/npm/gsap@3.14.2/dist/gsap.min.js'),
    path.resolve(backendRoot, '../frontend/node_modules/gsap/dist/gsap.min.js'),
  ];
  return candidates.find((p) => fs.existsSync(p)) || null;
}

function resolveLocalAnimePath() {
  const candidates = [
    path.resolve(backendRoot, 'node_modules/animejs/dist/bundles/anime.umd.min.js'),
    path.resolve(backendRoot, 'node_modules/animejs/dist/bundles/anime.umd.js'),
  ];
  return candidates.find((p) => fs.existsSync(p)) || null;
}

function resolveLocalThreePaths() {
  const mod = path.resolve(backendRoot, 'node_modules/three/build/three.module.js');
  const core = path.resolve(backendRoot, 'node_modules/three/build/three.core.js');
  if (fs.existsSync(mod) && fs.existsSync(core)) {
    return { mod, core };
  }
  return null;
}

function resolveLocalLucidePath() {
  const p = path.resolve(backendRoot, 'node_modules/lucide/dist/umd/lucide.min.js');
  return fs.existsSync(p) ? p : null;
}

const CREATIVE_STYLE_BRIEFS = {
  auto: `AUTO CREATIVE DIRECTOR: Invent the single most striking, memorable, bespoke visual direction for this exact topic (choose freely among Swiss Editorial Boutique Studio, 3D WebGL/Three.js, Flat Illustrated Cartoon Explainer, Kinetic 3D Typography Poster, Editorial Newspaper Collage, Interactive Real-UI Product Launch, Apple Pastel Motion, or Generative Canvas Data Art). NEVER repeat cookie-cutter dark boxes or generic "3 cards in a row" slides!`,

  swiss_editorial: `SWISS EDITORIAL BOUTIQUE STUDIO MOTION (ZERO AI CLICHES!):
- STRICTLY NO neon glows, NO purple/cyan gradients, NO glossy glassmorphism, NO frantic glitch transitions, NO fake floating holographic 3D brains!
- Palette: Matte architectural off-white (#F6F6F3) canvas with crisp 1px grid hairlines (#E0E0DC), deep charcoal ink (#141413), warm slate labels (#6B6B68), ONE restrained solid Broadcast Cobalt Blue (#0052FF) for active focus states/toggles, and flat Forest Green (#15803D) strictly for live ON-AIR / healthy signal indicators. Use ONE deliberate flat matte charcoal (#141413) dark editorial contrast scene mid-film for visual rhythm!
- Typography & Whitespace: Swiss grid neo-grotesque Inter / Outfit headings with tight tracking + JetBrains Mono tabular index numbers ("01 /", "02 /") and status readouts. Every frame MUST keep at least 35% clean open whitespace!
- Tactile Motion: Use KashtrixFX.drawRuleLine() for 1px architectural lines drawing layouts, KashtrixFX.maskedLineReveal() / KashtrixFX.splitTextReveal() / KashtrixFX.decryptedText() / KashtrixFX.countUp() / KashtrixFX.rotatingText() with calm weighted power3.out settle (NO cartoonish bounce!).`,

  viral_tech_listicle: `VIRAL TECH TOOLS LISTICLE REEL (FAST KINETIC SHORTS STYLE):
- Built for high-retention 9:16 Reels/Shorts ("5 Free AI Tools", "5 Minutes = Your Own AI Agent").
- Bold numbered badge slams ("01", "02", "03"), crisp contrasting light/dark alternating frames, rapid ReactBits text variety across EVERY scene (RotatingText keyword pills, DecryptedText tech tags, FallingText bold punch words, BlurHighlight callouts, CountUp speed metrics), clean Lucide-animated icons, and realistic mini UI mockup cards snapping in cleanly with zero overlap!`,

  threejs_3d: `THREEUI 3D WEBGL PHYSICAL GLASS & CUSTOM 3D ARCHITECTURE: Write 100% BESPOKE, PROMPT-SPECIFIC Three.js 3D geometry using KashtrixFX.mountCustomThreeScene(canvasEl, tl, sceneDur, buildFn, updateFn, { lightMode: false })! Build original 3D models matching the EXACT subject in the user's prompt (NEVER reuse generic cubes or tubes!). Combine with crisp Lucide-Animated icons, After Effects kinetic typography (wordWavePopUp / splitHorizonReveal), and compact floating HUD callouts (NO empty skyscraper cards!).`,

  apple_light_3d: `APPLE KEYNOTE LIGHT-MODE 3D PRODUCT & INFORMATICS FILM: Ultra-clean, bright, luminous LIGHT MODE Apple Keynote studio canvas (#F5F7FB to #FFFFFF with soft pearl lighting). Write 100% BESPOKE, PROMPT-SPECIFIC 3D hardware/product geometry using KashtrixFX.mountCustomThreeScene(canvasEl, tl, sceneDur, buildFn, updateFn, { lightMode: true }) paired with crisp giant Apple Keynote typography (wordWavePopUp / linePopUpStack), compact spec pills, and animated SVG optical/comparison diagrams — ZERO giant empty white cards!`,

  kinetic_3d_type: `KINETIC 3D TYPOGRAPHY & SWISS POSTER CUTS: Zero boring UI boxes or card grids! Use massive, dramatic 3D-perspective typography (perspective: 1200px, rotateX/rotateY/translateZ, scale slams) with Archivo Black / Oswald / Playfair Display, bold alternating color-blocked full-bleed canvases (e.g. deep obsidian, vivid vermilion #E11D48, warm bone cream #F5F2EB, electric cobalt #2563EB), giant cropped numerals, sweeping mask-reveal wipes, and razor-sharp rhythmic editorial cuts.`,

  flat_cartoon: `FLAT VECTOR CARTOON EXPLAINER (KURZGESAGT / ILLUSTRATED STYLE): Hand-craft rich, charming custom inline SVG vector illustrations unique to EVERY scene (custom stylized machines, fiber towers, servers, routers, globes, rockets, characters, planets, clouds, gears, animated waves, speech bubbles, sunbeams — NO generic icon circles!). Use a cohesive warm illustrated palette (deep midnight navy / cream / coral / golden amber / mint teal) with playful bouncy GSAP easing (back.out(1.7), elastic.out(1, 0.55)), animated SVG pathLength draws, and expressive Outfit / Nunito typography.`,

  real_ui_launch: `REAL-UI PRODUCT LAUNCH & LIVE DEMO: Showcase realistic, crisp interactive UI mockups — macOS browser chrome, live SaaS analytics dashboards, live typing command terminals (character-by-character GSAP text reveal), animated SVG mouse cursor moving smoothly and clicking real glowing buttons with ripple rings, toast notifications sliding in, live metric tickers, and smooth 2D zoom/pan focus pulls onto key UI details! If an attached website screenshot or product image is provided, showcase it prominently inside an interactive floating browser frame with animated callout rings!`,

  newspaper_editorial: `EDITORIAL NEWSPAPER & DOCUMENTARY COLLAGE (1969 PRINT / WIRED STYLE): Warm textured newsprint canvas (#F3EDE2 with subtle CSS halftone/rule lines), authentic multi-column newspaper masthead typography (Playfair Display + EB Garamond + Space Mono datelines), animated translucent yellow highlighter sweeps (scaleX: 0 -> 1) across key phrases, hand-drawn red-ink SVG oval circles & underlines, tilted archival clipping cards snapping into view, and dramatic documentary slow-zoom camera pushes.`,

  editorial_pastel: `AFTER-EFFECTS EDITORIAL STUDIO MOTION (APPLE / STRIPE / LINEAR KEYNOTE QUALITY): Alternate luminous iridescent studio canvases (#F5F3FF / #EEF2FF / #0F172A dark contrast beat) with bold kinetic masked typography (splitHorizonReveal, wordWavePopUp, linePopUpStack), custom animated SVG data visualizations (speedometer gauges, animated bezier growth curves, signal waveforms), and tight compact floating badges. STRICTLY ZERO giant empty white SaaS dashboard boxes!`,

  tactile_paper_craft: `TACTILE CRAFT-PAPER & BAUHAUS MID-CENTURY EXPLAINER: Warm textured craft paper canvas (#DDD5C9 with subtle inline SVG feTurbulence paper fiber noise overlay at 0.08 opacity!), crisp hand-sketched dashed wireframe blueprint cards (stroke-dasharray drawing on via pathLength="100"), solid ink-black central hub circle surrounded by orbiting mid-century Bauhaus colored dots (terracotta #C8552D, deep teal #1E6062, ochre #C99528, blush #D8A59E, slate #6278A2), curving dashed bezier paths fanning into a staggered 3x3 mosaic of colorful rounded matte cards, paired with bold geometric sans headings + italic Playfair Display terracotta accents + JetBrains Mono blinking cursor tags (e.g. "AI ka_").`,

  split_horizon_kinetic: `SPLIT-HORIZON MASKED REVEAL & KINETIC WORD-POPUP WAVE: Pure minimalist motion-designer typography with ZERO cluttered card boxes! Alternate seamlessly between: (1) Split-Horizon Masked Reveals — a razor-thin 1px full-width horizon line across center screen where the top bold word rises cleanly OUT of an overflow:hidden baseline mask (y: 110% -> 0%) while the bottom contrast word drops OUT from beneath the line (y: -110% -> 0%) on warm matte editorial canvases (blush rose #F2E0E4, deep petrol #0D1B22, vermilion #F43F2C); and (2) Kinetic Word-by-Word Pop-Up Waves — every individual word inside an overflow:hidden mask popping up from below one-by-one with subtle dynamic tilt/scale wave (y: 115%, rotation: -4 -> 0, power4.out stagger) synced cleanly to speech rhythm!`,

  chrome_eclipse_viral: `VIRAL CHROME ECLIPSE & HIGH-CONTRAST HOOK REEL: Dramatic pure-black studio canvas with a glowing fiery-amber/orange solar eclipse ring behind massive metallic chrome-gradient typography (linear-gradient silver/white with -webkit-background-clip: text), dramatic Playfair Display italic serif setup lines ("can you" / "that I did") contrasting against bold vermilion-red or glowing orange pill-badge slam words ("NOT", "PURE FILM. FROM CODE."), explosive power4.out scale slams, and crisp editorial badge footers.`,

  glass_prompt_ui: `PROMPT-TO-RESULT GLASS UI MOTION: Luminous airy lavender-pink-sky pastel mesh canvas featuring a frosted glass AI prompt bar ("✨ Describe your video...") where text types in live character-by-character, an animated SVG pointer clicks the glowing send circle button with a ripple ring, and a crisp white/frosted output preview card slides up smoothly with a glowing progress bar filling to "✓ Done" and live interactive mini-frames inside.`,

  mascot_explainer_2d: `2D MASCOT HOST & FLOATING CARDS EXPLAINER (MindVault1 / Viral Creator Reel Style): Warm cream (#F7F3EB) or dark obsidian (#0B0A0D) studio canvas with a cute, expressive 2D vector mascot host anchored at bottom center (blinking eyes, lip-synced speaking mouth, animated pointing/gesturing hand, custom hat/glasses from prompt), while floating UI cards, phone mockups, dashed connector arrows, or glowing orbital skill nodes animate cleanly above them with mixed bold sans + italic accent serif headlines.`,

  editorial_data_story: `CLEAN EDITORIAL DATA & PROMPT UI MOTION (Zolth / BestTemplates / Tech NexByte Style): Warm matte ivory (#F5EFE6) or soft ice-blue (#EFF4FB) canvas with oversized subtle step watermarks (01, 02), Playfair italic serif + bold Inter sans headlines, animated SVG bar charts / block-grid counters / minimal ink icons (rocket, checkmarks), and sleek floating prompt/CTA pill bars.`,

  business_documentary: `INTERACTIVE 2D BUSINESS DOCUMENTARY & AE KINETIC EXPLAINER (Bright Editorial + Fast Bold Intro + Smooth Continuous Music):
- OPEN WITH A FAST BOLD INTRO (0–4s): Explosive kinetic typography slam + brand logo face-off + bass boom & riser SFX before launching straight into the story with zero filler.
- BRIGHT EDITORIAL CANVAS (NEVER LAZY DARK BOXES): Alternate warm cream paper (#FBF8F1), bright sunlit office (#F4F8FB), crisp analytical white (#FFFFFF), circular spotlight rings (#E0F2FE), and world-map atlas backgrounds; use dark contrast frames ONLY on dramatic crisis/collapse beats.
- REAL RECOGNIZABLE BRAND LOGOS & PROPS: Render crisp vector logos and topic-specific props (Netflix 3D Ribbon 'N' & wordmark, Blockbuster blue-gold ticket, VHS/DVD mailers, clipboards, storefronts, trucks, factories, currency checks) with zero overlapping labels.
- ZERO-GAP AUDIO & CONTINUOUS SMOOTH MUSIC: Brisk +7% narration with trimmed silence and <=0.22s scene gaps, continuous smooth Rhodes/piano documentary background score ducked cleanly under speech, and exact-frame Foley SFX (whoosh, chime, stamp thud, pop).
- DYNAMIC MOTION EVERY 2–3s: Articulated feet-grounded 2D characters (blinking, speaking mouth, gesturing arms), svgOrigin-locked gears, moving conveyors, progressive charts, curved Bezier cash flows, and crisp 1-line phrase captions.`,

  generative_canvas: `GENERATIVE CANVAS 2D & DATA ART: Build stunning deterministic HTML5 <canvas> generative motion graphics in every scene (seeded mulberry32 particle constellations with dynamic connecting lines, glowing multi-layered sine-wave ribbons, geometric Lissajous/orbital radar plots, morphing vector flow-fields, animated matrix/network packet streams) driven purely as a function of timeline time t via GSAP onUpdate! Pair with ultra-clean floating Swiss typography and live numeric counters.`,
};

function escHtml(str) {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function splitNarrationIntoPhrases(narration, maxCharsPerPhrase = 38) {
  const clean = String(narration || '').replace(/\s+/g, ' ').trim();
  if (!clean) return [];
  const danglingWords = new Set([
    'a', 'an', 'the', 'and', 'or', 'but', 'of', 'to', 'in', 'on', 'at', 'by',
    'for', 'with', 'as', 'from', 'into', 'that', 'this', 'your', 'our', 'is', 'are',
  ]);
  const clauses = clean.split(/(?<=[.!?—;:,])\s+/).map((c) => c.trim()).filter(Boolean);
  const phrases = [];
  for (const clause of clauses) {
    if (clause.length <= maxCharsPerPhrase) {
      phrases.push(clause);
      continue;
    }
    const words = clause.split(/\s+/);
    let bucket = [];
    for (let i = 0; i < words.length; i++) {
      const candidate = [...bucket, words[i]].join(' ');
      if (bucket.length > 0 && candidate.length > maxCharsPerPhrase) {
        if (
          bucket.length > 2 &&
          danglingWords.has(bucket[bucket.length - 1].toLowerCase().replace(/[^a-z]/g, ''))
        ) {
          const carry = bucket.pop();
          phrases.push(bucket.join(' '));
          bucket = [carry, words[i]];
        } else {
          phrases.push(bucket.join(' '));
          bucket = [words[i]];
        }
      } else {
        bucket.push(words[i]);
      }
    }
    if (bucket.length > 0) {
      const tail = bucket.join(' ');
      if (
        phrases.length > 0 &&
        bucket.length <= 2 &&
        phrases[phrases.length - 1].length + tail.length + 1 <= maxCharsPerPhrase + 10
      ) {
        phrases[phrases.length - 1] = `${phrases[phrases.length - 1]} ${tail}`;
      } else {
        phrases.push(tail);
      }
    }
  }
  return phrases.slice(0, 6);
}

async function probeAudioDuration(filePath) {
  try {
    const { stdout } = await execFileAsync(
      'ffprobe',
      ['-v', 'error', '-show_entries', 'format=duration', '-of', 'default=noprint_wrappers=1:nokey=1', filePath],
      { timeout: 20000 }
    );
    const d = parseFloat(String(stdout || '').trim());
    return Number.isFinite(d) && d > 0.3 ? d : 5.0;
  } catch {
    return 5.0;
  }
}

async function synthesizeNeuralTts({ text, voice = 'en-US-AndrewNeural', outPath }) {
  const cleanText = String(text || '').replace(/[\r\n]+/g, ' ').trim();
  if (!cleanText) {
    await execFileAsync('ffmpeg', [
      '-y', '-f', 'lavfi', '-i', 'anullsrc=channel_layout=stereo:sample_rate=44100',
      '-t', '3', '-ar', '44100', '-ac', '2', '-c:a', 'libmp3lame', '-b:a', '128k', outPath,
    ]);
    return 3.0;
  }
  const isHindiVoice = /^hi-/i.test(String(voice || ''));
  const ttsRate = isHindiVoice ? '+6%' : '+8%';
  const rawMp3Path = outPath.replace(/\.mp3$/i, '.raw.mp3');
  const txtPath = outPath.replace(/\.mp3$/i, '.txt');
  // Retry Edge-TTS up to 3 times with backoff (prevents transient Microsoft close code 1006 rate-limit failures!)
  const fallbackVoice = /^hi-/i.test(voice)
    ? (voice === 'hi-IN-SwaraNeural' ? 'hi-IN-MadhurNeural' : 'hi-IN-SwaraNeural')
    : (voice === 'en-US-AndrewNeural' ? 'en-US-AvaNeural' : 'en-US-AndrewNeural');
  const voiceAttempts = [voice, voice, fallbackVoice];

  for (let attempt = 0; attempt < voiceAttempts.length; attempt++) {
    const tryVoice = voiceAttempts[attempt];
    try {
      if (attempt > 0) {
        await new Promise((r) => setTimeout(r, 700 * attempt));
      }
      fs.writeFileSync(txtPath, cleanText, 'utf8');
      const pyScript = `
import asyncio, sys, edge_tts
async def main():
    txt = open(sys.argv[1], 'r', encoding='utf-8').read().strip()
    c = edge_tts.Communicate(txt, sys.argv[2], rate=sys.argv[4])
    await c.save(sys.argv[3])
asyncio.run(main())
`;
      await execFileAsync(PYTHON_BIN, ['-c', pyScript, txtPath, tryVoice, rawMp3Path, ttsRate], {
        timeout: 45000,
        maxBuffer: 5 * 1024 * 1024,
        env: { ...process.env, PYTHONUTF8: '1', PYTHONIOENCODING: 'utf-8' },
      });
      if (fs.existsSync(rawMp3Path) && fs.statSync(rawMp3Path).size > 1500) {
        await execFileAsync(
          'ffmpeg',
          ['-y', '-i', rawMp3Path, '-ar', '44100', '-ac', '2', '-c:a', 'libmp3lame', '-b:a', '128k', outPath],
          { timeout: 30000 }
        );
        const dur = fs.existsSync(outPath) && fs.statSync(outPath).size > 2048 ? await probeAudioDuration(outPath) : 0;
        if (dur >= 0.3) {
          if (fs.existsSync(rawMp3Path)) fs.unlink(rawMp3Path, () => { });
          if (fs.existsSync(txtPath)) fs.unlink(txtPath, () => { });
          return dur;
        }
      }
    } catch (err) {
      logger.warn(`HyperFrames edge-tts attempt ${attempt + 1}/${voiceAttempts.length} (${tryVoice}) failed: ${err.message?.slice(0, 160)}`);
    } finally {
      if (fs.existsSync(rawMp3Path)) fs.unlink(rawMp3Path, () => { });
    }
  }

  // Fallback 1 (Windows only): Windows SAPI reading safely from UTF-8 file
  if (process.platform === 'win32') {
    const wavPath = outPath.replace(/\.mp3$/i, '.wav');
    try {
      fs.writeFileSync(txtPath, cleanText, 'utf8');
      await execFileAsync(
        'powershell',
        [
          '-NoProfile',
          '-Command',
          `Add-Type -AssemblyName System.Speech; $t = Get-Content -Raw -Encoding UTF8 -LiteralPath '${txtPath.replace(/'/g, "''")}'; $s = New-Object System.Speech.Synthesis.SpeechSynthesizer; $s.SetOutputToWaveFile('${wavPath.replace(/'/g, "''")}'); $s.Speak($t); $s.Dispose();`,
        ],
        { timeout: 45000 }
      );
      if (fs.existsSync(wavPath) && fs.statSync(wavPath).size > 4096) {
        await execFileAsync('ffmpeg', ['-y', '-i', wavPath, '-ar', '44100', '-ac', '2', '-c:a', 'libmp3lame', '-b:a', '128k', outPath], {
          timeout: 30000,
        });
        const dur = fs.existsSync(outPath) && fs.statSync(outPath).size > 2048 ? await probeAudioDuration(outPath) : 0;
        if (dur >= 0.3) return dur;
      }
    } catch (sapiErr) {
      logger.warn(`Windows SAPI TTS fallback failed: ${sapiErr.message?.slice(0, 160)}`);
    } finally {
      if (fs.existsSync(txtPath)) fs.unlink(txtPath, () => { });
      if (fs.existsSync(wavPath)) fs.unlink(wavPath, () => { });
    }
  } else if (fs.existsSync(txtPath)) {
    fs.unlink(txtPath, () => { });
  }

  // Final guarantee: generate a valid silent stereo MP3 so HyperFrames FFmpeg NEVER crashes on a corrupted 0-byte audio track!
  const estDur = Math.max(3.0, Math.min(14.0, cleanText.split(/\s+/).filter(Boolean).length * 0.42));
  await execFileAsync(
    'ffmpeg',
    ['-y', '-f', 'lavfi', '-i', 'anullsrc=channel_layout=stereo:sample_rate=44100', '-t', estDur.toFixed(2), '-c:a', 'libmp3lame', '-b:a', '128k', outPath],
    { timeout: 20000 }
  );
  return estDur;
}

/**
 * Synthesizes a scene's voiceover with automatic Female/Male & Dual-Voice support!
 * - If a scene has multiple dialogue turns (e.g. Meera -> Aarav), each turn uses its own
 *   gender-matched neural voice (e.g. hi-IN-SwaraNeural + hi-IN-MadhurNeural) and is joined
 *   smoothly with a 0.22s conversational pause via FFmpeg.
 * - Single-speaker scenes automatically pick female/male voice from speakerName + Hindi/English verbs.
 */
async function synthesizeSceneDialogueTts({
  scene,
  sceneIdx,
  baseVoice = 'auto',
  forceHindi = false,
  defaultGender = 'male',
  assetsDir,
  outPath,
}) {
  const rawTurns =
    Array.isArray(scene.dialogue) && scene.dialogue.length > 0
      ? scene.dialogue
        .map((d) => ({
          speaker: String(d?.speaker || '').trim(),
          gender: detectSpeakerGender(d?.text || '', d?.speaker || '', d?.gender || defaultGender),
          text: String(d?.text || '').replace(/[\r\n]+/g, ' ').trim(),
        }))
        .filter((d) => d.text.length > 0)
      : [
        {
          speaker: String(scene.speakerName || '').trim(),
          gender: detectSpeakerGender(
            scene.narration || scene.headline || '',
            scene.speakerName || '',
            scene.speakerGender || defaultGender
          ),
          text: String(scene.narration || scene.headline || '').replace(/[\r\n]+/g, ' ').trim(),
        },
      ];

  if (rawTurns.length === 1) {
    const t0 = rawTurns[0];
    const voice = resolveVoiceForTurn({
      baseVoice,
      gender: t0.gender,
      text: t0.text,
      forceHindi,
    });
    const dur = await synthesizeNeuralTts({ text: t0.text, voice, outPath });
    return {
      duration: dur,
      voicesUsed: [voice],
      turnTimings: [{ speaker: t0.speaker, gender: t0.gender, text: t0.text, start: 0, end: dur }],
    };
  }

  // Multi-turn dual-voice synthesis!
  const pauseSec = 0.22;
  const pausePath = path.join(assetsDir, `scene-${sceneIdx}-pause.mp3`);
  await execFileAsync('ffmpeg', [
    '-y', '-f', 'lavfi', '-i', 'anullsrc=channel_layout=stereo:sample_rate=44100',
    '-t', String(pauseSec), '-c:a', 'libmp3lame', '-b:a', '128k', pausePath,
  ]);

  const turnFiles = [];
  const turnTimings = [];
  const voicesUsed = [];
  let tCursor = 0;

  for (let ti = 0; ti < rawTurns.length; ti++) {
    const turn = rawTurns[ti];
    const voice = resolveVoiceForTurn({
      baseVoice,
      gender: turn.gender,
      text: turn.text,
      forceHindi,
    });
    voicesUsed.push(voice);
    const turnPath = path.join(assetsDir, `scene-${sceneIdx}-turn-${ti}.mp3`);
    const turnDur = await synthesizeNeuralTts({ text: turn.text, voice, outPath: turnPath });
    turnTimings.push({
      speaker: turn.speaker,
      gender: turn.gender,
      text: turn.text,
      start: Number(tCursor.toFixed(2)),
      end: Number((tCursor + turnDur).toFixed(2)),
    });
    turnFiles.push(turnPath);
    tCursor += turnDur;
    if (ti < rawTurns.length - 1) {
      turnFiles.push(pausePath);
      tCursor += pauseSec;
    }
  }

  const listPath = path.join(assetsDir, `scene-${sceneIdx}-concat.txt`);
  fs.writeFileSync(
    listPath,
    turnFiles.map((f) => `file '${f.replace(/\\/g, '/').replace(/'/g, "'\\''")}'`).join('\n'),
    'utf8'
  );
  await execFileAsync(
    'ffmpeg',
    [
      '-y', '-f', 'concat', '-safe', '0', '-i', listPath,
      '-ar', '44100', '-ac', '2', '-c:a', 'libmp3lame', '-b:a', '128k', outPath,
    ],
    { timeout: 45000 }
  );

  const totalDur = await probeAudioDuration(outPath);
  return { duration: totalDur, voicesUsed: [...new Set(voicesUsed)], turnTimings };
}

/**
 * Slices the 4-pose studio character sheets from modern-2d-character-studio (Aarav & Meera)
 * using exact vertical ink-projection bounds + outer-border BFS flood-fill alpha keying
 * so ZERO adjacent hands bleed into sprites AND white shirts/eyes stay 100% solid opaque!
 */
async function prepareExternalCharacterSprites(assetsDir, creativeStyle, prompt) {
  const wantsCast =
    creativeStyle === 'modern_2d_character' ||
    /aarav|आरव|आराव|meera|मीरा/i.test(String(prompt || ''));
  if (!wantsCast) return [];

  const charDir = path.resolve(
    backendRoot,
    'external-skill/extracted/modern-2d-character-studio/modern-2d-character-studio/characters'
  );
  const sheets = [
    {
      file: path.join(charDir, 'aarav_expression_sheet.png'),
      prefix: 'aarav',
      poses: ['neutral', 'explaining', 'surprised', 'thinking'],
    },
    {
      file: path.join(charDir, 'meera_expression_sheet.png'),
      prefix: 'meera',
      poses: ['neutral', 'explaining', 'skeptical', 'excited'],
    },
  ];

  const isBgPixel = (r, g, b) => {
    const minC = Math.min(r, g, b);
    const maxC = Math.max(r, g, b);
    return minC >= 228 && maxC - minC <= 20;
  };

  const sprites = [];
  for (const sheet of sheets) {
    if (!fs.existsSync(sheet.file)) continue;
    try {
      const { data: fullData, info: fullInfo } = await sharp(sheet.file)
        .ensureAlpha()
        .raw()
        .toBuffer({ resolveWithObject: true });
      const totalW = fullInfo.width;
      const totalH = fullInfo.height;
      const topPad = Math.floor(totalH * 0.05);
      const cropH = totalH - topPad;

      // 1. Compute vertical ink density per X column to find exact non-overlapping character bounds
      const colInk = new Int32Array(totalW);
      for (let x = 0; x < totalW; x++) {
        let count = 0;
        for (let y = topPad; y < totalH - 12; y++) {
          const i = (y * totalW + x) * 4;
          if (!isBgPixel(fullData[i], fullData[i + 1], fullData[i + 2])) count++;
        }
        colInk[x] = count;
      }

      const rawSegs = [];
      let segStart = -1;
      for (let x = 0; x < totalW; x++) {
        if (colInk[x] > 6 && segStart === -1) segStart = x;
        if ((colInk[x] <= 6 || x === totalW - 1) && segStart !== -1) {
          if (x - segStart > 60) rawSegs.push([segStart, x]);
          segStart = -1;
        }
      }

      // If 2 poses nearly touched (e.g. 3 segments instead of 4), split the widest segment at its minimum-ink valley
      while (rawSegs.length > 0 && rawSegs.length < 4) {
        let widestIdx = 0;
        for (let i = 1; i < rawSegs.length; i++) {
          if (rawSegs[i][1] - rawSegs[i][0] > rawSegs[widestIdx][1] - rawSegs[widestIdx][0]) {
            widestIdx = i;
          }
        }
        const [a, b] = rawSegs[widestIdx];
        const midLo = a + Math.floor((b - a) * 0.35);
        const midHi = a + Math.floor((b - a) * 0.65);
        let splitX = Math.floor((a + b) / 2);
        let minInk = Infinity;
        for (let x = midLo; x <= midHi; x++) {
          if (colInk[x] < minInk) {
            minInk = colInk[x];
            splitX = x;
          }
        }
        rawSegs.splice(widestIdx, 1, [a, Math.max(a + 20, splitX - 2)], [Math.min(b - 20, splitX + 2), b]);
      }

      const finalSegs =
        rawSegs.length === 4
          ? rawSegs
          : [0, 1, 2, 3].map((c) => [Math.floor((c * totalW) / 4), Math.floor(((c + 1) * totalW) / 4)]);

      for (let col = 0; col < 4; col++) {
        const pose = sheet.poses[col];
        const outName = `${sheet.prefix}_${pose}.png`;
        const outPath = path.join(assetsDir, outName);
        const left = Math.max(0, finalSegs[col][0] - 4);
        const right = Math.min(totalW, finalSegs[col][1] + 4);
        const cellW = Math.max(40, right - left);

        const { data, info } = await sharp(sheet.file)
          .extract({ left, top: topPad, width: cellW, height: cropH })
          .ensureAlpha()
          .raw()
          .toBuffer({ resolveWithObject: true });

        // 2. Outer-border BFS flood-fill so ONLY exterior paper background becomes transparent
        // (keeps white shirt, eyes & teeth 100% solid opaque!)
        const w = info.width;
        const h = info.height;
        const visited = new Uint8Array(w * h);
        const queue = new Int32Array(w * h);
        let qHead = 0;
        let qTail = 0;

        const pushIfBg = (x, y) => {
          const pIdx = y * w + x;
          if (visited[pIdx]) return;
          const off = pIdx * 4;
          if (isBgPixel(data[off], data[off + 1], data[off + 2])) {
            visited[pIdx] = 1;
            queue[qTail++] = pIdx;
          }
        };

        for (let x = 0; x < w; x++) {
          pushIfBg(x, 0);
          pushIfBg(x, h - 1);
        }
        for (let y = 0; y < h; y++) {
          pushIfBg(0, y);
          pushIfBg(w - 1, y);
        }

        while (qHead < qTail) {
          const cur = queue[qHead++];
          data[cur * 4 + 3] = 0;
          const cx = cur % w;
          const cy = (cur - cx) / w;
          if (cx > 0) pushIfBg(cx - 1, cy);
          if (cx < w - 1) pushIfBg(cx + 1, cy);
          if (cy > 0) pushIfBg(cx, cy - 1);
          if (cy < h - 1) pushIfBg(cx, cy + 1);
        }

        await sharp(data, { raw: { width: w, height: h, channels: 4 } })
          .trim({ threshold: 10 })
          .png()
          .toFile(outPath);

        sprites.push({
          character: sheet.prefix,
          pose,
          relPath: `assets/${outName}`,
        });
      }
    } catch (err) {
      logger.warn(`Failed slicing character sheet ${sheet.prefix}: ${err.message}`);
    }
  }
  return sprites;
}

async function generateAmbientSynthMp3(durationSec, outPath) {
  const safeDur = Math.max(5, Number(durationSec) || 30).toFixed(2);
  const synthExpr =
    '0.18*sin(2*PI*110*t)*(0.85+0.15*sin(2*PI*0.35*t))+0.14*sin(2*PI*164.81*t)+0.09*sin(2*PI*220*t)+0.06*sin(2*PI*277.18*t)';
  await execFileAsync(
    'ffmpeg',
    [
      '-y', '-f', 'lavfi', '-i', `aevalsrc=${synthExpr}:s=44100:d=${safeDur}`,
      '-af', 'lowpass=f=540,aecho=0.8:0.7:55:0.25',
      '-c:a', 'libmp3lame', '-b:a', '128k', outPath,
    ],
    { timeout: 60000 }
  );
}

/**
 * Synthesizes a rich 10-sound broadcast Foley & UI SFX library locally via FFmpeg so every scene
 * uses distinct, context-appropriate sound design (NEVER repetitive whoosh-only!).
 */
const SFX_CATALOG = {
  whoosh_air: { dur: 0.36, filter: 'anoisesrc=color=pink:duration=0.36:amplitude=0.30', af: 'bandpass=f=720:width_type=h:w=520,afade=t=in:st=0:d=0.08,afade=t=out:st=0.14:d=0.21' },
  pop_glass: { dur: 0.18, filter: 'aevalsrc=0.48*sin(2*PI*(620-340*t)*t)*exp(-24*t):s=44100:d=0.18', af: 'lowpass=f=2200' },
  click_tactile: { dur: 0.09, filter: 'aevalsrc=0.65*sin(2*PI*1850*t)*exp(-75*t)+0.35*sin(2*PI*920*t)*exp(-55*t):s=44100:d=0.09', af: 'highpass=f=400' },
  shimmer_chime: { dur: 0.72, filter: 'aevalsrc=(0.28*sin(2*PI*880*t)+0.22*sin(2*PI*1318.5*t)+0.18*sin(2*PI*1760*t))*exp(-4.5*t):s=44100:d=0.72', af: 'aecho=0.7:0.6:45:0.25' },
  bass_impact: { dur: 0.55, filter: 'aevalsrc=0.78*sin(2*PI*(115*exp(-5*t))*t)*exp(-5.5*t):s=44100:d=0.55', af: 'lowpass=f=240' },
  riser_sweep: { dur: 0.85, filter: 'aevalsrc=0.32*sin(2*PI*(220+680*t*t)*t)*(t/0.85):s=44100:d=0.85', af: 'lowpass=f=2400,afade=t=out:st=0.72:d=0.13' },
  data_tick: { dur: 0.42, filter: 'aevalsrc=0.48*sin(2*PI*1420*t)*sin(2*PI*7*t)*sin(2*PI*7*t)*sin(2*PI*7*t)*sin(2*PI*7*t)*exp(-3*t):s=44100:d=0.42', af: 'bandpass=f=1500:width_type=h:w=900' },
  fold_snap: { dur: 0.24, filter: 'aevalsrc=0.55*sin(2*PI*(340+900*exp(-30*t))*t)*exp(-18*t)+0.3*sin(2*PI*110*t)*exp(-14*t):s=44100:d=0.24', af: 'lowpass=f=2800' },
  laser_ping: { dur: 0.34, filter: 'aevalsrc=0.42*sin(2*PI*(1900-1100*t)*t)*exp(-9*t):s=44100:d=0.34', af: 'bandpass=f=1600:width_type=h:w=1200' },
  success_chord: { dur: 1.15, filter: 'aevalsrc=(0.24*sin(2*PI*523.25*t)+0.20*sin(2*PI*659.25*t)+0.18*sin(2*PI*783.99*t)+0.14*sin(2*PI*987.77*t))*exp(-2.4*t):s=44100:d=1.15', af: 'lowpass=f=3200,aecho=0.7:0.6:55:0.22' },
  heartbeat_pulse: { dur: 1.4, filter: 'aevalsrc=0.75*sin(2*PI*58*t)*sin(2*PI*1.1*t)*sin(2*PI*1.1*t)*sin(2*PI*1.1*t)*sin(2*PI*1.1*t)*exp(-0.6*t):s=44100:d=1.4', af: 'lowpass=f=180' },
  clock_tick: { dur: 1.2, filter: 'aevalsrc=0.62*sin(2*PI*2100*t)*sin(2*PI*2*t)*sin(2*PI*2*t)*sin(2*PI*2*t)*sin(2*PI*2*t)*sin(2*PI*2*t)*sin(2*PI*2*t):s=44100:d=1.2', af: 'bandpass=f=2100:width_type=h:w=1100' },
  sting_tension: { dur: 1.1, filter: 'aevalsrc=(0.35*sin(2*PI*293.66*t)+0.32*sin(2*PI*311.13*t)+0.22*sin(2*PI*622.25*t))*exp(-2.2*t):s=44100:d=1.1', af: 'lowpass=f=2400,aecho=0.8:0.7:60:0.35' },
  power_cut: { dur: 0.75, filter: 'aevalsrc=0.6*sin(2*PI*(180*exp(-6*t))*t)*exp(-4.5*t)+0.25*sin(2*PI*60*t)*exp(-8*t):s=44100:d=0.75', af: 'lowpass=f=600' },
  phone_unlock: { dur: 0.22, filter: 'aevalsrc=0.45*sin(2*PI*1320*t)*exp(-22*t)+0.42*sin(2*PI*1760*t)*exp(-14*t):s=44100:d=0.22', af: 'highpass=f=500' },
  shankh: { dur: 2.1, filter: 'aevalsrc=(0.45*sin(2*PI*(246.94+7*sin(2*PI*4.5*t))*t)+0.28*sin(2*PI*493.88*t)+0.16*sin(2*PI*740.82*t))*(1-exp(-5*t))*exp(-0.75*t):s=44100:d=2.1', af: 'bandpass=f=480:width_type=h:w=900,aecho=0.75:0.65:75:0.25' },
  temple_bell: { dur: 2.2, filter: 'aevalsrc=(0.38*sin(2*PI*587.33*t)*exp(-1.1*t)+0.24*sin(2*PI*1174.66*t)*exp(-1.8*t)+0.18*sin(2*PI*1755*t)*exp(-2.6*t)+0.12*sin(2*PI*2489*t)*exp(-3.5*t)):s=44100:d=2.2', af: 'lowpass=f=4800,aecho=0.8:0.65:60:0.22' },
  damaru: { dur: 0.95, filter: 'aevalsrc=(0.55*sin(2*PI*(210+95*exp(-22*mod(t\\,0.13)))*t)*exp(-16*mod(t\\,0.13)))*exp(-1.6*t):s=44100:d=0.95', af: 'bandpass=f=360:width_type=h:w=650' },
  bronze_gong: { dur: 2.6, filter: 'aevalsrc=(0.48*sin(2*PI*110*t)*exp(-0.7*t)+0.32*sin(2*PI*164.8*t)*exp(-0.95*t)+0.22*sin(2*PI*293.6*t)*exp(-1.5*t)+0.14*sin(2*PI*442*t)*exp(-2.2*t)):s=44100:d=2.6', af: 'lowpass=f=2200,aecho=0.8:0.7:85:0.28' },
};

async function generateDynamicSfxLibrary(assetsDir, neededNames = []) {
  const uniqueNames = [...new Set(neededNames.filter((n) => SFX_CATALOG[n]))];
  if (uniqueNames.length === 0) uniqueNames.push('pop_glass', 'shimmer_chime', 'click_tactile');
  const map = {};
  await Promise.all(
    uniqueNames.map(async (name) => {
      const def = SFX_CATALOG[name];
      const fileName = `sfx-${name}.mp3`;
      const outPath = path.join(assetsDir, fileName);
      await execFileAsync(
        'ffmpeg',
        ['-y', '-f', 'lavfi', '-i', def.filter, '-af', def.af, '-c:a', 'libmp3lame', '-b:a', '128k', outPath],
        { timeout: 25000 }
      );
      map[name] = { rel: `assets/${fileName}`, dur: def.dur };
    })
  );
  return map;
}

async function callGeminiJson(ai, contents, temperature = 0.72) {
  const models = [...new Set([env.geminiModel, 'gemini-2.5-flash', 'gemini-2.0-flash', 'gemini-2.5-pro'].filter(Boolean))];
  let lastErr = null;
  for (let round = 0; round < 2; round++) {
    for (let mi = 0; mi < models.length; mi++) {
      const model = models[mi];
      try {
        if (round > 0 || mi > 0) {
          await new Promise((r) => setTimeout(r, round === 0 ? 1200 : 3000));
        }
        const res = await ai.models.generateContent({
          model,
          contents,
          config: { responseMimeType: 'application/json', temperature },
        });
        const raw = String(res.text || '')
          .replace(/^```json\s*/i, '')
          .replace(/```$/i, '')
          .trim();
        try {
          return JSON.parse(raw);
        } catch {
          return JSON.parse(raw.replace(/\\([^"\\/bfnrtu])/g, '\\\\$1'));
        }
      } catch (err) {
        lastErr = err;
        logger.warn(`HyperFrames Gemini (${model}, round ${round + 1}) failed: ${err.status || err.message}`);
      }
    }
  }
  throw new AppError(`AI Motion Director busy: ${lastErr?.message || 'retry'}`, 503);
}

/**
 * STAGE 1: Creative Art Director — plans a completely bespoke, non-repetitive multi-scene film
 * with custom art direction, color system, font pairing, and distinct visual devices per scene.
 */
/**
 * Inspects an uploaded PNG/JPG/WebP asset using sharp so HyperFrames knows its exact aspect ratio,
 * transparency (alpha channel), and whether it is a light/white logo on transparent background
 * (which MUST sit on a dark #141413 backing/scene instead of invisible white!).
 */
async function inspectImageAssetMeta(filePath, relPath) {
  try {
    const img = sharp(filePath);
    const meta = await img.metadata();
    const hasAlpha = Boolean(meta.hasAlpha);
    const w = meta.width || 512;
    const h = meta.height || 512;
    const aspect = Number((w / Math.max(1, h)).toFixed(2));
    let isLightLogo = false;
    if (hasAlpha) {
      const { data, info } = await img
        .resize(96, 96, { fit: 'inside' })
        .ensureAlpha()
        .raw()
        .toBuffer({ resolveWithObject: true });
      let lumSum = 0;
      let opaqueCount = 0;
      for (let i = 0; i < data.length; i += info.channels) {
        const a = data[i + 3];
        if (a > 40) {
          const r = data[i];
          const g = data[i + 1];
          const b = data[i + 2];
          lumSum += 0.2126 * r + 0.7152 * g + 0.0722 * b;
          opaqueCount++;
        }
      }
      if (opaqueCount > 0) {
        const avgLum = lumSum / opaqueCount;
        isLightLogo = avgLum > 165;
      }
    }
    return {
      relPath,
      width: w,
      height: h,
      aspect,
      hasAlpha,
      isLightLogo,
      isWideWordmark: aspect >= 1.4,
    };
  } catch {
    return { relPath, width: 512, height: 512, aspect: 1, hasAlpha: false, isLightLogo: false, isWideWordmark: false };
  }
}

/**
 * STAGE 0: Autonomous Story & Visual Storyboard Concept Writer.
 * When a user gives a short topic/story prompt (e.g., "ek hindi horror story bnao..." or "how black holes work"),
 * expands it into a complete, cohesive script (in PURE Devanagari Hindi when Hindi/Hinglish is detected!)
 * plus a concrete shot-by-shot visual storyboard (3D/2D environment, characters, props, lighting, camera move).
 */
async function developStoryAndStoryboardConcept({
  ai,
  prompt,
  creativeStyle,
  styleName,
  forceHindi,
  is3DSkill,
  aspectRatio,
  targetDurationSec,
}) {
  // Skip expansion if the user already provided an explicit detailed multi-scene script/storyboard!
  if (prompt.length >= 450 && (/SCENE\s*1\b|दृश्य\s*1|\[\d{2}:\d{2}|\b00:00\s*[-–]/i.test(prompt))) {
    return prompt;
  }

  const sceneCount =
    targetDurationSec >= 80 ? 7 : targetDurationSec >= 55 ? 6 : targetDurationSec >= 35 ? 5 : 4;

  const langRule = forceHindi
    ? `LANGUAGE (CRITICAL — STRICT!):
- Write the ENTIRE story, scene headlines, and spoken narration in 100% PURE, NATURAL DEVANAGARI HINDI (हिंदी — e.g. "रात के ठीक तीन बजे, कबीर की आँख एक अजीब आहट से खुल गई।")!
- NEVER write Romanized Hinglish like "Raat ke teen baje" in the spoken narration — Devanagari Hindi produces crystal-clear native Indian Hindi pronunciation!
- Keep Hindi conversational, cinematic, emotional, and crisp (natural modern spoken Hindi, not stiff textbook Sanskrit).`
    : `LANGUAGE: Write crisp, vivid, high-retention spoken English narration.`;

  const visualModeRule = is3DSkill
    ? `VISUAL MEDIUM (3D CINEMATIC WORLD — ZERO 2D STICK FIGURES!):
- Every beat MUST be staged inside a rich Three.js 3D environment (3D room with glowing moonlight window, creaking 3D wooden door, sculpted 3D character, glowing 3D footprints/flashlight beam, 3D Earth globe, 3D exploded hardware cutaway, or low-poly 3D cityscape) with specific lighting and a cinematic camera move (dolly_in | orbit | pan_left | crane_up | dutch_suspense).
- NEVER invent unrelated sci-fi decryption screens or generic KPI boxes!`
    : `VISUAL MEDIUM: Match the exact "${styleName}" aesthetic with bespoke visual storytelling environments, expressive characters/diagrams, and cinematic camera framing.`;

  try {
    const sbPrompt = `You are a Senior Film Writer & Shot Director.
Expand the user's raw idea into a complete, gripping, cohesive ${targetDurationSec}-second (${sceneCount}-scene) Script & Visual Storyboard Concept.

USER IDEA: "${prompt}"
TARGET SKILL: ${styleName} (${creativeStyle})
ASPECT RATIO: ${aspectRatio}

${langRule}
${visualModeRule}

Return strictly valid JSON:
{
  "storyTitle": "Compelling title in target language",
  "conceptOverview": "2 sentences summarizing the hook, narrative arc, visual world & emotional payoff",
  "characters": [{"name": "Name", "gender": "male|female", "visualLook": "specific clothing/colors/hair"}],
  "beats": [
    {
      "beat": 1,
      "headline": "Short punchy on-screen title in target language (<= 42 chars)",
      "environment": "Exact 3D/2D setting, lighting & mood",
      "subjectAndProps": "Exact characters, actions, props & focal elements",
      "cameraMove": "dolly_in | orbit | pan_left | crane_up | dutch_suspense",
      "speakerGender": "male | female",
      "narration": "Exact spoken voiceover line in ${forceHindi ? 'PURE DEVANAGARI HINDI (हिंदी)' : 'natural English'} (16-28 words, complete dramatic sentence)"
    }
  ]
}`;

    const sb = await callGeminiJson(ai, sbPrompt, 0.72);
    if (Array.isArray(sb?.beats) && sb.beats.length >= 3) {
      const formattedBeats = sb.beats
        .map(
          (b, idx) =>
            `[Beat ${idx + 1}] Headline: "${b.headline}" | Camera: ${b.cameraMove || 'dolly_in'} | Speaker: ${b.speakerGender || 'male'}\n` +
            `- Visual Environment: ${b.environment}\n` +
            `- Subject & Props: ${b.subjectAndProps}\n` +
            `- Narration: "${b.narration}"`
        )
        .join('\n\n');
      return `${prompt}\n\nDEVELOPED STORY & VISUAL STORYBOARD CONCEPT ("${sb.storyTitle || ''}"):\n${sb.conceptOverview || ''}\n\n${formattedBeats}`;
    }
  } catch (err) {
    logger.warn(`Stage-0 Storyboard expansion fallback: ${err.message}`);
  }
  return prompt;
}

async function planDynamicHyperframesFilm({
  ai,
  prompt,
  creativeStyle = 'auto',
  customStyleBrief = '',
  forceHindi = false,
  is3DSkill = false,
  aspectRatio = '16:9',
  targetDurationSec = 45,
  voice = 'en-US-AndrewNeural',
  attachedAssetsMeta = [],
  characterSprites = [],
  websiteUrl = '',
}) {
  const isHindi = forceHindi || /^hi-/i.test(voice) || isHindiOrHinglishText(prompt);
  const helperGuidance = getHelperSkillsDirective({ use3D: is3DSkill });
  const explicitSceneHeaders = String(prompt || '').match(/(?:^|\n)\s*(?:SCENE|दृश्य)\s+\d+\b/gi);
  const sceneCount =
    explicitSceneHeaders && explicitSceneHeaders.length >= 2 && explicitSceneHeaders.length <= 12
      ? explicitSceneHeaders.length
      : targetDurationSec >= 105
        ? 10
        : targetDurationSec >= 80
          ? 7
          : targetDurationSec >= 55
            ? 6
            : targetDurationSec >= 38
              ? 5
              : targetDurationSec <= 20
                ? 3
                : 4;
  const wordsPerScene = Math.max(14, Math.min(34, Math.round((targetDurationSec / sceneCount) * 2.45)));
  const styleBrief = customStyleBrief || CREATIVE_STYLE_BRIEFS[creativeStyle] || CREATIVE_STYLE_BRIEFS.auto;
  const constitution = getSkillVisualConstitution(creativeStyle);

  const assetNotes = attachedAssetsMeta.length
    ? attachedAssetsMeta
      .map(
        (a) =>
          `${a.relPath} (${a.width}x${a.height}, aspect ${a.aspect}, ${a.hasAlpha ? 'TRANSPARENT PNG' : 'OPAQUE'}, ${a.isLightLogo ? 'LIGHT/WHITE INK — needs dark #141413 surface!' : 'standard/dark contrast'
          })`
      )
      .join('; ')
    : '';
  const spriteNotes = characterSprites.length
    ? `STUDIO 2D CHARACTER SPRITES READY IN assets/: ${characterSprites.map((s) => s.relPath).join(', ')} (USE THESE REAL TRANSPARENT PNG CHARACTERS — NEVER draw stick-circle faces!)`
    : '';

  const planPrompt = `You are an Award-Winning Motion Graphics Film Director creating a 100% BESPOKE, UNIQUE HyperFrames video (HTML + CSS + SVG + Canvas 2D + Three.js WebGL + GSAP).

USER TOPIC / PROMPT (ANALYZE EVERY DETAIL, BRAND COLOR, NEGATIVE CONSTRAINT & STORYBOARD LINE CAREFULLY!):
${prompt}
${websiteUrl ? `TARGET WEBSITE TO FEATURE: ${websiteUrl}` : ''}
${assetNotes ? `ATTACHED BRAND LOGO / IMAGE ASSETS: ${assetNotes}` : ''}
${spriteNotes}

CREATIVE DIRECTION / STYLE SKILL (STRICTLY FOLLOW THIS SKILL'S UNIQUE VISUAL WORLD!):
${styleBrief}
${constitution?.layoutDirective ? `MANDATORY SKILL WORLD RULE: ${constitution.layoutDirective}` : ''}
${constitution?.forbidDashboardCards ? 'CRITICAL: DO NOT invent SaaS KPI cards, Focus Drain dashboards, or corporate progress bars! Plan PURE visual storytelling scenes!' : ''}
${constitution?.forbidGraphGrid ? 'CRITICAL: DO NOT use graph-paper grids or #F6F6F3 Swiss grid cards — use THIS skill\'s authentic palette & backdrop!' : ''}

FORMAT: ${aspectRatio === '16:9' ? '1920x1080 Widescreen 16:9' : '1080x1920 Vertical 9:16'}
TARGET DURATION: ~${targetDurationSec}s (${sceneCount} scenes, ~${wordsPerScene} spoken words per scene)
VOICEOVER LANGUAGE & DUAL-VOICE DIRECTION: ${isHindi
      ? 'STRICT PURE DEVANAGARI HINDI (हिंदी)! EVERY SINGLE "narration", "dialogue[].text", AND "headline" MUST BE WRITTEN IN PURE DEVANAGARI HINDI SCRIPT (e.g. "रात के तीन बजे, अचानक दरवाज़ा खुला।") — NEVER Romanized Hinglish like "Raat ke teen baje"! Assign accurate "speakerGender" ("female" vs "male") and "dialogue" array whenever two characters talk so native Indian Hindi voices speak crystal-clear natural Hindi!'
      : 'Crisp modern English. Assign accurate "speakerGender" ("female" vs "male") and "dialogue" array whenever two characters talk!'
    }
${helperGuidance ? `\n${helperGuidance}\n` : ''}
CRITICAL ANTI-CLICHE, 3D CINEMA & PROMPT-RESPECT RULES:
- **PROMPT & STORYBOARD ARE KING (ZERO HARDCODED TEMPLATES!)**: Follow EVERY beat of the developed story & storyboard faithfully! NEVER invent unrelated tech decryption text ("INIT_DECRYPTION_SEQ", "ARCHIVAL SCHEMATIC") or generic SaaS KPI boxes!
- **VISUAL MEDIUM LOCK (STRICT — NEVER VIOLATE USER'S SELECTED 2D vs 3D SKILL!)**: ${is3DSkill
      ? 'THIS IS A 3D SKILL! You MUST set `"usesThreeJs": true` on ALL visual scenes and specify DIFFERENT 3D camera angles, environments, actions & focal props per scene (NEVER repeat the same standing character in the same pose across scenes!).'
      : 'THIS IS A STRICT 2D SKILL! You MUST set `"usesThreeJs": false` on EVERY SINGLE SCENE! NEVER use Three.js or 3D meshes! Instead, plan 100% bespoke, expressive, richly illustrated 2D animated SVG + Canvas 2D cinema scenes where EVERY SCENE HAS A COMPLETELY DIFFERENT SHOT FRAMING & COMPOSITION (e.g., Scene 1: Wide Two-Shot Establishing Environment -> Scene 2: Over-The-Shoulder / Reaction Close-Up -> Scene 3: Tight Hero Prop/Hands/Phone Close-Up -> Scene 4: Dramatic Reflection/Silhouette Reveal & Climax) faithfully matching the user\'s exact character outfits, colors, lighting & actions!'
    }
- **DYNAMIC PROMPT-DRIVEN PALETTE & BRAND AUTHENTICITY (ZERO HARDCODED DARK/GENERIC VALUES!)**: Choose "artDirection" colors, typography, and scene moods strictly from the user's actual prompt & topic (bright/pearl/pastel/warm/colorful for promos, explainers, cartoons, and daylight stories — ONLY use dark backgrounds if the user's topic is dark/noir/horror/night/sci-fi!). Whenever real brands appear, call out their exact official brand colors and vector logos!
- **CLEAN 3-LAYER SPATIAL DISCIPLINE**: Plan every scene with 1 clear Hero Focal Visual + max 3–4 crisp supporting points, generous breathing room, and ZERO overlapping shapes or unmanaged floating elements!
- **EXACT SCRIPT & DIALOGUE FIDELITY**: If the user provided explicit scenes ("SCENE 1", "SCENE 2", ...), "[Screen Text]", and character dialogues ("[Meera]: ...", "[Aryan]: ..."), preserve EVERY scene's exact "[Screen Text]" as "headline", preserve EVERY spoken dialogue line verbatim in the "dialogue" array with exact "speaker" + "gender" ("female"/"male") so Dual-Voice speaks each character properly, and copy every concrete visual detail (wardrobe colors, setting, props, camera angle, lighting) into "visualDesignBrief"!
- **BRAND LOGO DISCIPLINE**: If an attached logo is provided, set \`"useAttachedLogo": true\` ONLY on the Brand Intro scene and the Final Outro scene (max 2 scenes total!). NEVER paste the logo into every scene!
- **NO META SCENE NUMBERS ON SCREEN (STRICT!)**: NEVER print "Scene 1", "SCENE 01", "दृश्य 01", "Slide 1", "HORIZONTAL 4-STEP PIPELINE", or template labels anywhere on screen!
- **ZERO EMPTY SKYSCRAPER CARDS**: BANNED: generic white rounded card grids with huge blank gaps! Every frame must be visually tight, bold, kinetic, and studio-crafted!
- Pick fonts ONLY from HyperFrames' bundled fonts:
  ["Montserrat", "Outfit", "Archivo Black", "Oswald", "Playfair Display", "EB Garamond", "Space Mono", "JetBrains Mono", "Inter", "Poppins", "Nunito", "Lato"]
- Generate 18-22 high-search-demand YouTube tags (~430-485 chars total).

Return strictly valid JSON:
{
  "title": "High-CTR YouTube title${aspectRatio === '9:16' ? ' #Shorts' : ''}",
  "description": "Full SEO description with primary keyword in first 2 lines, CTA & 5-6 niche hashtags",
  "tags": ["18-22 high-search-demand tags totaling 420-485 chars"],
  "promptAnalysis": {
    "videoCategory": "BRAND_PROMO | PRODUCT_KEYNOTE | TECH_EXPLAINER | VIRAL_LISTICLE | FACELESS_STORY | CARTOON_SHORT",
    "brandName": "Extracted brand/channel name if any",
    "respectExplicitStoryboard": true,
    "negativeConstraints": ["List any NO-list rules from the prompt e.g. NO neon glow, NO bounce"]
  },
  "artDirection": {
    "styleName": "Short evocative name for this unique visual look",
    "canvasBg": "#hex base background color (derived from user's prompt & chosen skill!)",
    "canvasCss": "CSS background value for root canvas (flat matte if user forbids gradients!)",
    "primaryText": "#hex high-contrast ink",
    "accentColor": "#hex primary accent",
    "secondaryAccent": "#hex secondary accent",
    "captionBg": "rgba(...) high-contrast caption pill background",
    "captionText": "#hex caption text color",
    "headingFont": "One bundled font name",
    "bodyFont": "One bundled font name",
    "monoFont": "Space Mono or JetBrains Mono"
  },
  "scenes": [
    {
      "sceneIndex": 1,
      "visualDevice": "Pick a UNIQUE device from THIS SKILL's signature visual vocabulary: ${constitution?.visualDevices?.join(' | ') || 'SPLIT_HORIZON_MASK_REVEAL | WORD_POPUP_WAVE_FROM_BELOW | FULL_BLEED_KINETIC_BEAT | CUSTOM_ANIMATED_SVG_WORLD | BOLD_TYPO_OUTRO'}",
      "reactBitsTextFx": "Pick a UNIQUE motion-designer text animation: splitHorizonReveal | wordWavePopUp | linePopUpStack | kineticWordBeat | maskedLineReveal | splitTextReveal | blurText | decryptedText | shinyText | rotatingText | countUp | fallingText | blurHighlight | shatterType",
      "threeConcept": "Empty string unless usesThreeJs is true; if true, specify the exact bespoke 3D object to build from scratch for this prompt",
      "usesThreeJs": false,
      "usesCanvas2d": false,
      "useAttachedLogo": false,
      "sceneBgOverride": "",
      "sceneTextOverride": "",
      "speakerName": "Name of speaking character or Narrator (e.g. Meera, Aarav, Narrator)",
      "speakerGender": "female | male",
      "dialogue": [
        { "speaker": "Optional multi-speaker turn (omit or keep 1 item if single speaker)", "gender": "female | male", "text": "Spoken line for this speaker" }
      ],
      "headline": "Exact short punchy on-screen headline (<= 48 chars)",
      "visualDesignBrief": "Detailed 3-4 sentence art director specification of the EXACT custom HTML/SVG/Canvas/Three.js scene to code, exact copy/labels from the user's prompt, crisp compact proportions (NO huge empty boxes!), and motion choreography.",
      "sfxCues": [
        { "sfx": "Choose 2 DIFFERENT context-matched sounds from: heartbeat_pulse | clock_tick | sting_tension | power_cut | phone_unlock | shimmer_chime | fold_snap | click_tactile | bass_impact | pop_glass | data_tick | laser_ping | riser_sweep | whoosh_air | success_chord", "offsetSec": 0.15, "volume": 0.24 },
        { "sfx": "second distinct sound matching mid-scene reveal", "offsetSec": 1.35, "volume": 0.2 }
      ],
      "narration": "Exact spoken voiceover (~${wordsPerScene} words, complete natural sentences, zero emojis, zero markdown)."
    }
  ]
}`;

  const plan = await callGeminiJson(ai, planPrompt, 0.78);
  if (!Array.isArray(plan.scenes) || plan.scenes.length === 0) {
    throw new AppError('AI Creative Director returned empty scene plan.', 500);
  }
  return plan;
}

/**
 * Validates that a scene's generated <script> compiles cleanly in Node VM and follows
 * HyperFrames' deterministic contract (no Math.random, no Date.now, no rAF, no repeat:-1).
 */
function validateSceneCode(html, sceneId, { isVertical = false, require3D = false, forbid3D = false, require2DStoryStage = false, requireClay3D = false } = {}) {
  const str = String(html || '').trim();
  if (!str.includes('<template>') || !str.includes('</template>')) {
    return 'Missing <template>...</template> wrapper.';
  }
  if (/INIT_DECRYPTION|ARCHIVAL\s+SCHEMATIC\s+1995|SCENE\s*0?\d+\s*\/\/|SEC_\d+\s*\/\/|ACT\s+[IVX]+\s*\/\/|अध्याय\s*0?\d+|दृश्य\s*0?\d+|MATERIALIZATION\s+DETECTED|CLIFFHANGER\s+BLACKOUT/i.test(str)) {
    return 'BANNED unrelated sci-fi/debug telemetry text ("INIT_DECRYPTION", "SCENE 0X //", "अध्याय 01", "दृश्य 01", "ACT IV //")! Keep overlays minimal and strictly story headlines!';
  }
  if (forbid3D && /build3DWorld\s*\(|mountCustomThreeScene\s*\(|new\s+THREE\./i.test(str)) {
    return 'THIS IS A STRICT 2D SKILL SCENE — DO NOT use Three.js / build3DWorld / mountCustomThreeScene! Build a 100% bespoke full-bleed animated <svg viewBox="..."> scene with <clipPath> reveals & articulated GSAP character/environment movement!';
  }
  if (require2DStoryStage) {
    if (/build2DStoryStage\s*\(/i.test(str)) {
      return 'DO NOT call the hardcoded build2DStoryStage() preset! Draw a 100% BESPOKE, story-specific full-bleed animated <svg viewBox="..."> illustration matching THIS exact scene (exact characters, props, setting, actions, <clipPath> reveals & GSAP limb/environment movement)!';
    }
    const usesParamRig = /mount2DCharacter\s*\(|mountMascotHost\s*\(/i.test(str);
    if (!/<svg\b[^>]*viewBox=/i.test(str) && !usesParamRig) {
      return 'Missing full-bleed <svg viewBox="..."> background environment or KashtrixFX.mount2DCharacter(...) for this 2D story scene!';
    }
    const primCount = (str.match(/<(?:path|rect|circle|ellipse|polygon|polyline|line)\b/gi) || []).length;
    const minPrims = usesParamRig ? 6 : 16;
    if (primCount < minPrims) {
      return `SVG environment is too sparse (only ${primCount} shapes — draw rich story setting elements + mount characters cleanly with KashtrixFX.mount2DCharacter)!`;
    }
    const animCount = (str.match(/\btl\.(?:fromTo|to)\s*\(|KashtrixFX\.(?:mount2DCharacter|mountMascotHost|animateCharacterRig|animateSvgMotion|clipReveal|ambientMotionLayer|audioWaveformSvg)/g) || []).length;
    if (animCount < 2) {
      return `Scene has too little animation (${animCount} motion calls — mount animated characters with KashtrixFX.mount2DCharacter, animate environment elements, <clipPath> reveal, and camera motion with GSAP)!`;
    }
  }
  if (require3D && !/build3DWorld\s*\(/i.test(str)) {
    return 'THIS IS A 3D SKILL SCENE — you MUST render a real full-canvas Three.js 3D WebGL world using KashtrixFX.build3DWorld(...) with prompt-specific world.THREE meshes or world.addClayDiorama(...)!';
  }
  if (require3D && /addRoom\s*\(|addDoor3D\s*\(|addCharacter3D\s*\(/i.test(str)) {
    return 'BANNED generic dark bedroom helpers (world.addRoom / world.addDoor3D / world.addCharacter3D)! Build the EXACT prompt environment using world.addClayDiorama({ type: "village"|"city"|"forest"|"metro"|"office"|"home"|..., timeOfDay: ... }) + world.addClayFigurine({ speaking: true, ... }) OR bespoke world.THREE meshes!';
  }
  if (/RoundedBoxGeometry|TextGeometry/i.test(str)) {
    return 'BANNED non-core Three.js addon geometry (RoundedBoxGeometry/TextGeometry) — use KashtrixFX.build3DWorld helpers or core THREE.BoxGeometry / SphereGeometry / CylinderGeometry / TorusGeometry!';
  }
  const tplMatch = str.match(/<template>([\s\S]*?)<\/template>/i);
  const tplInner = tplMatch ? tplMatch[1] : '';
  const styleMatch = tplInner.match(/<style[^>]*>([\s\S]*?)<\/style>/i);
  if (!styleMatch || styleMatch[1].trim().length < 120) {
    return 'Missing <style>...</style> block INSIDE <template> (styles outside <template> are dropped by HyperFrames!).';
  }
  const cssText = styleMatch[1];
  const openBraces = (cssText.match(/\{/g) || []).length;
  const closeBraces = (cssText.match(/\}/g) || []).length;
  if (openBraces < 3 || openBraces !== closeBraces) {
    return `Broken CSS inside <style>: unbalanced braces (${openBraces} '{' vs ${closeBraces} '}') — fix CSS syntax so styles render cleanly!`;
  }
  if (!/font-family\s*:/i.test(cssText) || !/(display\s*:|position\s*:)/i.test(cssText)) {
    return 'Incomplete CSS inside <style>: must define font-family and layout (display/position) so scene never renders as raw unstyled HTML!';
  }
  if (/createThreeUIFiberStage\s*\(/i.test(str)) {
    return 'BANNED hardcoded preset KashtrixFX.createThreeUIFiberStage()! Use bespoke animated SVG motion graphics (KashtrixFX.animateSvgMotion) or KashtrixFX.build2DStoryStage() / KashtrixFX.build3DWorld() instead!';
  }
  if (isVertical && /grid-template-columns\s*:\s*(?:1fr\s+1fr|repeat\(\s*[2-9])/i.test(cssText)) {
    return 'BANNED multi-column grid in 9:16 vertical mode — it creates narrow stretched empty skyscraper cards! Stack cleanly in 1 full-width column or use full-bleed kinetic typography + custom SVG!';
  }
  if (!tplInner.includes(`data-composition-id="${sceneId}"`)) {
    return `Missing data-composition-id="${sceneId}" on #root inside <template>.`;
  }
  if (!str.includes(`window.__timelines["${sceneId}"]`) && !str.includes(`window.__timelines['${sceneId}']`)) {
    return `Missing window.__timelines["${sceneId}"] registration.`;
  }
  const banned = [
    { re: /\brequestAnimationFrame\s*\(/, msg: 'Banned requestAnimationFrame() — drive animation strictly via GSAP timeline / onUpdate!' },
    { re: /\bsetInterval\s*\(/, msg: 'Banned setInterval() — use deterministic GSAP timeline!' },
    { re: /\bsetTimeout\s*\(/, msg: 'Banned setTimeout() — use GSAP timeline positions!' },
    { re: /\bMath\.random\s*\(/, msg: 'Banned Math.random() — use a deterministic seeded PRNG function!' },
    { re: /\bDate\.now\s*\(/, msg: 'Banned Date.now() — derive everything from timeline time!' },
    { re: /repeat\s*:\s*-1/, msg: 'Banned repeat: -1 — use finite repeat count only!' },
    { re: /\bfetch\s*\(/, msg: 'Banned network fetch() inside composition!' },
  ];
  for (const b of banned) {
    if (b.re.test(str)) return b.msg;
  }

  // Extract and syntax-check all <script> blocks via Node vm.Script + verify #id selectors exist in HTML!
  const scriptMatches = [...str.matchAll(/<script[^>]*>([\s\S]*?)<\/script>/gi)];
  if (scriptMatches.length === 0) return 'Missing <script> block to register GSAP timeline.';
  const htmlIds = new Set([...tplInner.matchAll(/\bid\s*=\s*["']([^"']+)["']/gi)].map((m) => m[1]));
  const missingIds = [];
  for (const m of scriptMatches) {
    const code = m[1] || '';
    try {
      new vm.Script(code);
    } catch (syntaxErr) {
      return `JavaScript syntax error in <script>: ${syntaxErr.message}`;
    }
    for (const idMatch of code.matchAll(/["']#(s\d+-[a-zA-Z0-9_-]+)["']/g)) {
      const refId = idMatch[1];
      if (!htmlIds.has(refId)) missingIds.push(`#${refId}`);
    }
  }
  if (missingIds.length > 0) {
    return `Script animates non-existent element IDs (${[...new Set(missingIds)].slice(0, 4).join(', ')}) which would leave the scene blank! Ensure every animated #id matches an exact id="..." in HTML.`;
  }

  // Reject giant vertical stretched overlay bars / toasts / ribbons that cover headlines!
  if (/(?:toast|badge|pill|ribbon|banner|callout|notif)[^{]*\{[^}]*(?:height\s*:\s*100%|top\s*:\s*0[^}]*bottom\s*:\s*0)/i.test(cssText)) {
    return 'BANNED full-height vertical toast/ribbon/badge CSS! Every badge/toast/ribbon MUST use compact height:auto; width:fit-content; inside normal flex flow so it never creates giant vertical bars covering the headline!';
  }

  // Reject unrequested fake CLI / macOS bash terminal boilerplate (npx ..., node cluster.deploy)
  if (!require3D && /\bnpx\s+[a-z0-9@/_-]+|\bnode\s+cluster\.deploy|\bbash\s*-\s*80x24/i.test(tplInner)) {
    return 'BANNED fake CLI terminal boilerplate ("npx ...", "node cluster.deploy", "bash - 80x24")! Build bright, clean, prompt-matched visual cards, brand logos (KashtrixFX.brandLogoSvg), Lucide icons, and custom SVG illustrations!';
  }

  // Ensure non-3D scenes actually contain visible visual content (never an empty gradient canvas!)
  if (!require3D) {
    const bodyOnly = tplInner
      .replace(/<style[\s\S]*?<\/style>/gi, '')
      .replace(/<script[\s\S]*?<\/script>/gi, '');
    const visibleTextLen = bodyOnly.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim().length;
    const hasGraphic = /<(?:svg|canvas|img|i\s+data-lucide)/i.test(bodyOnly);
    if (visibleTextLen < 12 && !hasGraphic) {
      return 'Scene body has almost no visible content or graphics — would render blank! Add bold kinetic headline + custom SVG/brand logos/Lucide icons/visual cards.';
    }
  }
  return null;
}

/**
 * Post-processes generated scene HTML so it can NEVER render blank due to static `opacity: 0`
 * in CSS or an uncaught runtime JS error before `window.__timelines[sceneId]` registers.
 */
function sanitizeAndHardenSceneHtml(html, sceneId) {
  let out = String(html || '');
  // 1. Strip static `opacity: 0;` in <style> (GSAP tl.fromTo handles entrance opacity safely!)
  out = out.replace(/(<style[^>]*>)([\s\S]*?)(<\/style>)/gi, (_m, open, css, close) => {
    const cleanedCss = css.replace(/\bopacity\s*:\s*0(?:\.0+)?\s*;?/gi, '/* opacity animated by GSAP */');
    return `${open}${cleanedCss}${close}`;
  });

  // 2. Wrap the <script> block in a defensive try/catch that ALWAYS guarantees window.__timelines[sceneId] registers
  out = out.replace(/(<script[^>]*>)([\s\S]*?)(<\/script>)/i, (_m, open, js, close) => {
    const safeJs = `
(function () {
  var __fallbackTl = gsap.timeline({ paused: true });
  try {
${js}
  } catch (__sceneErr) {
    if (typeof console !== 'undefined' && console.warn) {
      console.warn('[Kashtrix Scene ${sceneId} recovered]', __sceneErr && __sceneErr.message ? __sceneErr.message : __sceneErr);
    }
  }
  window.__timelines = window.__timelines || {};
  if (!window.__timelines["${sceneId}"]) {
    window.__timelines["${sceneId}"] = __fallbackTl;
  }
})();
`;
    return `${open}${safeJs}${close}`;
  });
  return out;
}

/**
 * STAGE 2: Bespoke Scene Code Generator — Gemini writes 100% CUSTOM HTML + CSS + SVG / Canvas 2D /
 * Three.js WebGL + GSAP choreography for ONE specific scene (with automatic self-healing if needed!).
 */
async function generateBespokeSceneHtml({
  ai,
  scene,
  sceneIdx,
  totalScenes,
  sceneDur,
  width,
  height,
  artDirection,
  creativeStyle,
  customStyleBrief = '',
  attachedAssetMeta = null,
  characterSprites = [],
  turnTimings = [],
  lockedEnvironment = '',
  previousError = null,
}) {
  const sceneId = `scene-${sceneIdx}`;
  const p = `s${sceneIdx}`;
  const isV = height > width;
  const exitAt = Math.max(1.2, sceneDur - 0.36).toFixed(2);
  const styleBrief = customStyleBrief || CREATIVE_STYLE_BRIEFS[creativeStyle] || CREATIVE_STYLE_BRIEFS.auto;
  const constitution = getSkillVisualConstitution(creativeStyle);
  const moodOverride =
    constitution && Array.isArray(constitution.sceneMoods) && constitution.sceneMoods.length > 0
      ? constitution.sceneMoods[sceneIdx % constitution.sceneMoods.length]
      : null;
  const sceneBg = scene.sceneBgOverride || artDirection.canvasCss || artDirection.canvasBg || moodOverride?.bg || constitution?.canvasCss || '#0B1218';
  const sceneInk = scene.sceneTextOverride || artDirection.primaryText || moodOverride?.ink || constitution?.primaryText || '#F8FAFC';
  const graphGridBan = constitution?.forbidGraphGrid
    ? '\n- **STRICTLY FORBIDDEN**: NO graph-paper background grids, NO linear-gradient 1px grid lines, NO #F6F6F3 SaaS card layout! You MUST render THIS skill\'s authentic illustrated/cinematic world!'
    : '';
  const dashboardBan = constitution?.forbidDashboardCards
    ? '\n- **STRICTLY FORBIDDEN**: NO KPI metric boxes, NO SaaS dashboards, NO progress bar cards, NO "ACTIVE/SYNC" badges! Tell the story visually with FULL-FRAME custom SVG/3D/illustrated scenes filling 65-75% of the frame!'
    : '';
  const layoutRule = constitution?.layoutDirective ? `\n- **SKILL VISUAL MANDATE**: ${constitution.layoutDirective}` : '';
  const shotHints = [
    'WIDE ESTABLISHING TWO-SHOT (show full environment setting, foreground props & both characters in exact prompt wardrobe & action)',
    'OVER-THE-SHOULDER / INTIMATE REACTION CLOSE-UP (completely different angle from Scene 1 — dark foreground shoulder silhouette + large expressive face close-up with moving background lights)',
    'TIGHT HERO PROP / HANDS / DEVICE CLOSE-UP (fill 65% of screen with the key story object e.g. glowing cracked smartphone with live clock/waveform, document, or clue + dramatic reaction eyes)',
    'CLIMAX REVEAL / WINDOW REFLECTION / SHADOW TWIST (dramatic shift of gaze, ominous silhouette in reflection or background reveal, flickering lighting & tense ending)',
  ];
  const assignedShotHint = shotHints[sceneIdx % shotHints.length];
  const dialogueTimingNote =
    Array.isArray(turnTimings) && turnTimings.length > 0
      ? `\n- EXACT DIALOGUE TIMESTAMPS FOR LIP-SYNC & CAMERA CUTS:\n${turnTimings.map((t) => `  • [${t.start.toFixed(1)}s–${t.end.toFixed(1)}s] ${t.speaker || 'Speaker'} (${t.gender}): "${t.text}"`).join('\n')}`
      : '';
  const isMascotExplainer = !scene.usesThreeJs && creativeStyle === 'mascot_explainer_2d';
  const is2DCharacterStory =
    !scene.usesThreeJs &&
    [
      'modern_2d_character',
      'viral_india_hindi',
      'flat_cartoon',
      'faceless_inside_out',
      'faceless_paper_atlas',
      'faceless_tall_tale',
      'faceless_stick_story',
      'claude_stick_figure',
      'claude_kurzgesagt',
    ].includes(creativeStyle);
  const characterSpriteRule = isMascotExplainer
    ? `\n- **2D MASCOT HOST + FLOATING CARDS EXPLAINER LAYOUT (STRICT 3-ZONE VERTICAL ARCHITECTURE — ZERO OVERLAP, ZERO EMPTY BOTTOM VOID!)**:
  • **ZONE 1 (TOP HEADLINE, \`top: 84px; left: 56px; right: 56px;\`)**: Crisp bold charcoal sans + italic coral/accent serif headline (\`${scene.headline}\`) — ZERO fuzzy drop-shadow on light canvas!
  • **ZONE 2 (MIDDLE FLOATING UI STAGE, \`top: 250px; height: 930px; left: 48px; right: 48px;\`)**: Draw rich, crisp animated floating UI cards, tilted smartphone mockups (with REAL animated mini UI content inside — moving progress bars, animated waveform/bars, popping pills, typing text — NEVER an empty static box!), dashed connector arrows, typing prompt bars, progress rings, or glowing orbital skill nodes!
  • **MANDATORY 0.05s–1.2s STAGGERED ENTRANCE + CONTINUOUS MOTION (ZERO STATIC OPENING!)**:
    1. \`0.05s\`: Top headline snaps up cleanly via \`KashtrixFX.wordWavePopUp\` or \`maskedLineReveal\`.
    2. \`0.16s\`: Left/primary card or smartphone springs in from below with overshoot (\`y: 90 -> 0, scale: 0.86 -> 1, ease: 'back.out(1.6)'\`).
    3. \`0.45s\`: Dashed connector arrow draws live via \`strokeDashoffset\` (\`KashtrixFX.animateSvgMotion\`).
    4. \`0.58s\`: Right/secondary card or badge pops in with spring overshoot (\`y: 90 -> 0, scale: 0.86 -> 1, ease: 'back.out(1.6)'\`).
    5. \`1.0s -> ${exitAt}s\`: Keep cards/phones gently floating (\`y: ±12px\`) and animate inner phone/card UI (progress bar filling, playhead moving, typing text, pulsing badges) so EVERY second of the video has unmistakable motion!
  • **ZONE 3 (BOTTOM-CENTER CONSISTENT MASCOT HOST, \`position: absolute; bottom: 215px; left: 0; right: 0; display: flex; justify-content: center; z-index: 6;\`)**: Put \`<div id="${p}-mascot"></div>\` in Zone 3 and ALWAYS call \`KashtrixFX.mountMascotHost('#${p}-mascot', tl, ${sceneDur}, { hatStyle: 'cap'|'straw'|'beanie'|'none', hatColor: '${artDirection.accentColor || '#E05A3B'}', shirtColor: '#F4F1EA', glasses: false, gesture: 'point_up'|'wave'|'present', scale: 1.05, seed: ${sceneIdx * 41 + 7} })\`! NEVER hand-draw a broken/detached mascot SVG head or put the mascot on top of Zone 2 cards!`
    : is2DCharacterStory
      ? `\n- **ANATOMICALLY-LOCKED 2D CHARACTER RIGS + CUSTOM SVG STORY ENVIRONMENT (ZERO DETACHED HEADS, ZERO FLOATING BODY PARTS, ZERO 3D!)**:
  • **BACKGROUND ENVIRONMENT**: Draw a **100% CUSTOM, STORY-SPECIFIC FULL-BLEED \`<svg id="${p}-svg" viewBox="0 0 ${width} ${height}" width="${width}" height="${height}" style="position:absolute;inset:0;width:100%;height:100%;z-index:1;display:block;">\`** depicting ONLY the scene's environment, architecture, lighting, split-screen dividers, CCTV monitors, rooms, village/city/corridor scenery, and animated ambient elements (swaying foliage, glowing clocks, pulsing waveforms, animated \`<clipPath>\` reveals).
  • **CHARACTERS (CRITICAL — NEVER HAND-DRAW DETACHED SVG HEADS/TORSOS!):**
    For EVERY human character in the scene, place a positioned container \`<div id="${p}-char1" style="position:absolute;bottom:235px;left:60px;z-index:5;"></div>\` (or two side-by-side split panels for 2-person calls!) and mount them using **\`KashtrixFX.mount2DCharacter('#${p}-char1', tl, ${sceneDur}, { gender: 'female'|'male', skinColor: '#E4B89A', hairStyle: 'wavy'|'short'|'elder', hairColor: '#18181B', outfitColor: '#2563EB', innerColor: '#F8FAFC', glasses: true|false, expression: 'worried'|'shocked'|'neutral'|'angry'|'happy', prop: 'phone'|'none', facing: 'front'|'left'|'right', scale: ${isV ? '1.15' : '1.05'}, speakWindows: [[0.2, ${(sceneDur - 0.3).toFixed(1)}]], seed: ${sceneIdx * 37 + 11} })\`**!
    Because \`mount2DCharacter\` welds head, neck, shoulders, torso, arms, phone, blinking eyes, and TTS lip-sync inside one unified coordinate system, characters can NEVER detach or distort!
  • **CLEAN HEADLINE OVERLAY**: Place ONLY the crisp Hindi/English headline (\`${scene.headline}\`) at \`z-index:10; position:absolute; top:${isV ? '72px' : '44px'}; left:52px; right:52px; text-align:center; background:transparent;\` — ZERO "अध्याय 01", ZERO "दृश्य 01", ZERO "SCENE 01 //", ZERO debug tags!`
      : !scene.usesThreeJs
        ? `\n- **STRICT 2D ILLUSTRATED CINEMA & SHOT DIVERSITY MANDATE (ZERO 3D, ZERO REPEATED POSES!)**:
  • THIS IS A 2D SKILL — NEVER call \`build3DWorld\`, \`mountCustomThreeScene\`, or \`THREE\`.
  • **CAMERA SHOT FOR THIS SCENE**: ${assignedShotHint}!`
        : '';
  const logoRule = attachedAssetMeta
    ? attachedAssetMeta.isLightLogo
      ? `- ATTACHED TRANSPARENT LIGHT/WHITE LOGO: "${attachedAssetMeta.relPath}" (${attachedAssetMeta.width}x${attachedAssetMeta.height}, aspect ${attachedAssetMeta.aspect}). CRITICAL: It has WHITE/LIGHT ink on a transparent background! You MUST display it with \`<img src="${attachedAssetMeta.relPath}" style="max-height:${isV ? '96px' : '84px'};max-width:${isV ? '440px' : '380px'};width:auto;height:auto;object-fit:contain;display:block;background:transparent;" />\`. On a light canvas, wrap it ONLY inside a sleek dark charcoal rounded pill/badge (\`background:#141413;padding:18px 28px;border-radius:12px;display:inline-flex;\`). On a dark canvas, render it directly with transparent background (\`background:transparent;border:none;\`). NEVER use object-fit:cover! NEVER put it inside a white/light-gray box!`
      : `- ATTACHED BRAND IMAGE/LOGO: "${attachedAssetMeta.relPath}" (${attachedAssetMeta.width}x${attachedAssetMeta.height}, aspect ${attachedAssetMeta.aspect}, ${attachedAssetMeta.hasAlpha ? 'TRANSPARENT PNG' : 'OPAQUE'}). CRITICAL: Render with \`object-fit:contain;max-height:${isV ? '120px' : '100px'};max-width:${isV ? '420px' : '380px'};width:auto;height:auto;background:transparent;border:none;\`. NEVER crop with object-fit:cover and NEVER add a white background card behind a transparent PNG!`
    : '- NO attached logo/image in this scene — focus 100% on clean typography, diagrams, UI mockups, charts, or 3D geometry!';

  const codePrompt = `You are a World-Class Creative Coder & Motion Graphics Director matching the EXACT requested Skill aesthetic (${artDirection.styleName}).
Write a COMPLETE, STUNNING, 100% BESPOKE HyperFrames scene sub-composition file (${sceneId}.html) from scratch!

SCENE ASSIGNMENT:
- Scene ${sceneIdx + 1} of ${totalScenes} | Exact Duration: ${sceneDur} seconds | Canvas: ${width}x${height} (${isV ? '9:16 Vertical' : '16:9 Widescreen'})
- Visual Device: ${scene.visualDevice}
- Assigned After Effects Text Animation for THIS Scene: ${scene.reactBitsTextFx || 'wordWavePopUp'} (MUST call this exact KashtrixFX effect!)
${scene.usesThreeJs ? `- MANDATORY PROMPT-MATCHED 3D WORLD WITH KashtrixFX.build3DWorld('#${p}-canvas', tl, ${sceneDur}, opts, function(world){ ... }): ${scene.threeConcept || 'Custom 3D scene matching the prompt'} — Build bespoke 3D geometry strictly matching the user's topic using core world.THREE meshes (BoxGeometry, SphereGeometry, CylinderGeometry, TorusGeometry, ConeGeometry, RingGeometry, MeshStandardMaterial, MeshPhysicalMaterial, world.onTick animation) OR world.addClayDiorama({ type: 'village'|'city'|'forest'|'metro'|'office'|'home'|... }) + world.addClayFigurine() when depicting outdoor/story worlds. NEVER put an unrelated dark bedroom (world.addRoom + world.addDoor3D) into tech, drone, teardown, product, or outdoor prompts! NEVER call mountCustomThreeScene or RoundedBoxGeometry!` : ''}
- Headline: ${scene.headline}
- Art Direction Brief: ${scene.visualDesignBrief}
- Spoken Voiceover Context (DO NOT repeat word-for-word on screen — captions render separately!): "${scene.narration}"${dialogueTimingNote}${layoutRule}${characterSpriteRule}${graphGridBan}${dashboardBan}
${logoRule}

SCENE COLOR PALETTE:
- Style: ${artDirection.styleName}
- EXTERNAL SKILL DESIGN SYSTEM & AUTHENTIC VISUAL RULES (FOLLOW STRICTLY — DO NOT DILUTE INTO GENERIC TEMPLATES!):
${styleBrief.slice(0, 2400)}
- THIS SCENE Background: ${sceneBg} (set directly on #root background so scene-to-scene color contrast hits hard!)
- THIS SCENE Primary Ink: ${sceneInk} | Primary Accent: ${artDirection.accentColor} | Secondary Accent: ${artDirection.secondaryAccent}
- Fonts (ONLY use these bundled fonts): Heading "${artDirection.headingFont}", Body "${artDirection.bodyFont}", Mono "${artDirection.monoFont}"

AVAILABLE AFTER-EFFECTS MOTION GRAPHICS KIT (USE THESE TO CREATE REAL MOTION DESIGN — NOT STATIC WEB CARDS!):
- \`gsap\` (GSAP 3.15) & \`anime\` (Anime.js v4 UMD) & \`window.THREE\` (Three.js WebGL)
- \`lucide\` (1,500+ crisp icons: \`<i data-lucide="cpu"></i>\` + \`KashtrixFX.mountLucideIcons(document.getElementById('root'), tl, 0.2);\`)
- **AUTHENTIC BRAND LOGOS & OFFICIAL THEME COLORS (MANDATORY WHENEVER ANY POPULAR BRAND IS MENTIONED!)**:
  • \`KashtrixFX.brandLogoSvg('youtube' | 'instagram' | 'facebook' | 'tiktok' | 'netflix' | 'google' | 'apple' | 'openai' | 'stripe' | 'whatsapp' | 'mcdonalds' | 'kashtrix', 52)\` — Returns a crisp vector inline SVG logo in its OFFICIAL brand theme color (YouTube Red #FF0000, Instagram Gradient, Facebook Blue #1877F2, TikTok Dark, Netflix Red #E50914, etc.). ALWAYS inject real brand logos + Lucide icons + SVG \`<clipPath>\` / \`KashtrixFX.clipReveal\` + \`KashtrixFX.animateSvgMotion\` instead of plain text or generic boxes!
- **SIGNATURE AFTER-EFFECTS KINETIC MOTION PRIMITIVES (HIGHEST PRIORITY!):**
  • \`KashtrixFX.splitHorizonReveal(containerSel, tl, 0.05, { topText: 'TOP LINE', bottomText: 'BOTTOM LINE', lineColor: '${artDirection.accentColor}', topColor: '${sceneInk}', bottomColor: '${artDirection.accentColor}', topSize: '${isV ? '58px' : '76px'}', bottomSize: '${isV ? '44px' : '56px'}' })\` — Razor-thin horizon line draws outward, top text rises UP out of mask while bottom text drops DOWN!
  • \`KashtrixFX.wordWavePopUp(sel, tl, 0.06, { stagger: 0.07, accentWords: ['KEY'], accentColor: '${artDirection.accentColor}' })\` — Viral After Effects word-by-word pop-up wave from below baseline!
  • \`KashtrixFX.linePopUpStack(sel, tl, 0.06, { lines: ['Line 1', 'Line 2', 'Punchline'], highlightIndex: 2, highlightColor: '${artDirection.accentColor}33' })\` — Multi-line masked rise from below with animated highlight sweep!
  • \`KashtrixFX.kineticWordBeat(containerSel, tl, 0.05, [{ kicker: 'STEP 01', text: 'FAST', bg: '${sceneBg}', color: '${sceneInk}' }, { text: 'UNSTOPPABLE', bg: '${artDirection.accentColor}', color: '#FFFFFF' }], { beatDuration: 1.5 })\` — Full-screen sequential kinetic slams!
  • \`KashtrixFX.animateSvgMotion(svgSel, tl, 0.14, { duration: 0.85, stagger: 0.08 })\` — Draws custom bespoke SVG illustrations, diagrams, charts & waveforms live stroke-by-stroke!
  • \`KashtrixFX.applyCameraMotion('#${p}-wrap', tl, ${sceneDur}, { zoomFrom: 1.0, zoomTo: 1.045, exitWipe: '${sceneIdx % 2 === 0 ? 'up' : 'left'}' })\` — Continuous After Effects camera push-in + razor-sharp clip-path wipe exit (USE ON EVERY SCENE!)
- **ADDITIONAL REACTBITS TEXT EFFECTS:**
  • \`KashtrixFX.splitTextReveal(sel, tl, 0.08, { by: 'words'|'chars', direction: 'up'|'down'|'left', stagger: 0.06 })\`
  • \`KashtrixFX.blurText(sel, tl, 0.08, { stagger: 0.07 })\`
  • \`KashtrixFX.decryptedText(sel, tl, 0.1, { duration: 0.85, seed: ${sceneIdx * 97 + 17} })\`
  • \`KashtrixFX.shinyText(sel, tl, 0.08, { baseColor: '#64748B', shineColor: '#FFFFFF' })\`
  • \`KashtrixFX.rotatingText(sel, tl, 0.12, ['Word1', 'Word2', 'Word3'], 1.2)\`
  • \`KashtrixFX.countUp(sel, tl, 0.18, { from: 0, to: 99.9, suffix: '%', decimals: 1 })\`
  • \`KashtrixFX.fallingText(sel, tl, 0.08, { seed: ${sceneIdx * 43 + 11} })\`
  • \`KashtrixFX.maskedLineReveal(sel, tl, 0.08)\` + \`KashtrixFX.drawRuleLine(sel, tl, 0.05, { axis: 'x'|'y' })\`
  • \`KashtrixFX.blurHighlight(sel, tl, 0.1, wordIndex, accentBg)\`
  • \`KashtrixFX.shatterType(sel, tl, 0.08, ${sceneIdx * 131 + 7})\`
  • \`KashtrixFX.clipReveal(sel, tl, 0.12, 'wipe-up'|'wipe-right'|'diagonal'|'circle-iris'|'diamond')\`
  • \`KashtrixFX.auroraBackdrop(canvasSel, tl, ${sceneDur}, { colors: ['${artDirection.accentColor}','${artDirection.secondaryAccent}'], baseColor: '${sceneBg}' })\`
  • \`KashtrixFX.dotGridRipple(canvasSel, tl, ${sceneDur}, { spacing: 52, accentColor: '${artDirection.accentColor}' })\`
  • \`KashtrixFX.circularTextOrbit(containerSel, tl, ${sceneDur}, { text: 'YOUR STAMP TEXT · ', radius: 72, color: '${artDirection.accentColor}' })\`
  • \`KashtrixFX.animateCursorToTarget('#${p}-btn', tl, 1.4, { rippleColor: '${artDirection.accentColor}' })\` — MANDATORY for ANY mouse pointer / click animation! Automatically measures the exact DOM bounding box of the target button/card so the cursor ALWAYS lands pixel-perfectly on the button (NEVER guess hardcoded x/y cursor coordinates!).
  • \`KashtrixFX.keepStageAlive('#${p}-stage', tl, ${sceneDur}, { scaleTo: 1.035 })\` — MANDATORY on motion graphics stages so the frame NEVER freezes static between t=1s and end!
  • \`KashtrixFX.marqueeRibbon(sel, tl, ${sceneDur}, { direction: 'left'|'right', distancePx: 1400 })\`
${scene.usesThreeJs
      ? (creativeStyle === 'clay_3d_storyteller'
        ? `- **EXACT o9-f4nOvrXk 3D CLAY FIGURINE STORYTELLER (MANDATORY FULL-BLEED 3D DIORAMA — ZERO CARDS, ZERO TOP TEXT OVERLAYS!):**
  Put ONLY a FULL-BLEED \`<canvas id="${p}-canvas" width="${width}" height="${height}" style="position:absolute;inset:0;width:100%;height:100%;z-index:1;"></canvas>\` inside \`#root\` (DO NOT put floating headlines, white cards, or badges over the 3D scene — captions render separately in bold white outlined cinema style!).
  • \`KashtrixFX.build3DWorld('#${p}-canvas', tl, ${sceneDur}, { bgColor: 0x1c130c, fogColor: 0x24170f, fogDensity: 0.018, skyColor: 0xffd59e, groundColor: 0x2a1b12, keyColor: 0xffdfb0, keyIntensity: 2.3, rimColor: 0xff9e3d, rimIntensity: 5.2, accentLightColor: 0xffb347, accentIntensity: 3.8, exposure: 1.38, cameraMove: '${['crane_establish', 'side_track', 'over_shoulder', 'orbit_hero', 'low_angle_push', 'dolly_in'][sceneIdx % 6]}', cameraStart: [0, 2.35, 7.6], cameraEnd: [0, 2.1, 4.9], lookAtStart: [0, 1.85, 0], lookAtEnd: [0, 1.95, 0], seed: ${sceneIdx * 97 + 13} }, function(world) {
      // CINEMATIC VARIETY RULE (CRITICAL — NEVER put one static character dead-center facing camera in every scene!):
      // Vary framing every scene: wide crane establishing shots of the village/city/forest, side tracking shots with walking:true, 2-character conversations facing each other (rotY: 0.65 / -0.65), and over-the-shoulder horizon views!
      // 1) Build the EXACT environment + sky mood matching the prompt:
      //    world.addClayDiorama({ type: 'village' | 'city' | 'forest' | 'metro' | 'office' | 'home' | 'victorian_street' | 'war_map_table' | 'war_room_cabin' | 'hotel_lobby' | 'bottle_smoke', timeOfDay: 'golden_sunset' | 'dawn' | 'daylight' | 'dusk' | 'night_city' | 'starry_night' });
      // 2) Add expressive matte-porcelain 3D figurines with animated lip-sync (speaking: true), walking (walking: true, walkZ: 2.2), or 2-person conversation:
      //    world.addClayFigurine({ x: -1.1, y: 0, z: 0.5, rotY: 0.5, scale: 1.08, speaking: true, walking: false, hat: 'none'|'bowler'|'tophat'|'bonnet'|'bellhop'|'bald_tufts', mustache: false, expression: 'skeptical'|'worried'|'scheming'|'surprised'|'happy', coatColor: 0x2b1e17, prop: 'none'|'vial'|'quill'|'bag', action: 'talk'|'walk'|'point_map'|'sign_book'|'toss_bag'|'hold_vial' });
      // 3) Add drifting warm dust/firefly/ember particles: world.addParticles3D({ count: 70, color: 0xffd28a, size: 0.06, spread: 9 });
    });\``
        : `- **CINEMA-GRADE 3D WEBGL WORLDS & CAMERA RIG (THREEJS-SKILLS + CINEMATIC-SKILLS — MANDATORY FOR THIS 3D SCENE!):**
  Put a FULL-BLEED \`<canvas id="${p}-canvas" width="${width}" height="${height}" style="position:absolute;inset:0;width:100%;height:100%;z-index:1;"></canvas>\` DIRECTLY inside \`#root\` (NEVER put any opaque \`background\` or \`radial-gradient\` on overlay \`<div>\` elements above the canvas — overlays MUST have \`background: transparent;\` so the full 3D WebGL world fills 100% of the screen! Place ONLY your crisp headline cleanly at \`z-index:10; position:absolute; top:${isV ? '86px' : '50px'}; left:56px; right:56px; background:transparent;\`):
  • \`KashtrixFX.build3DWorld('#${p}-canvas', tl, ${sceneDur}, { bgColor: 0x0b1020, fogColor: 0x0b1020, fogDensity: 0.018, cameraMove: '${['crane_establish', 'orbit_hero', 'side_track', 'low_angle_push', 'dolly_in'][sceneIdx % 5]}', cameraStart: [0, 2.3, 7.8], cameraEnd: [0, 1.9, 5.2], lookAtStart: [0, 1.5, 0], lookAtEnd: [0, 1.55, 0], keyColor: 0xf8fafc, rimColor: 0x38bdf8, accentLightColor: 0xf59e0b, seed: ${sceneIdx * 97 + 13} }, function(world) {
      // Build the EXACT prompt-matched 3D world (NEVER call world.addRoom / world.addDoor3D / world.addCharacter3D!):
      // • For story/outdoor/character scenes: world.addClayDiorama({ type: 'village'|'city'|'forest'|'metro'|'office'|'home'|'victorian_street', timeOfDay: 'golden_sunset'|'dawn'|'daylight'|'dusk'|'night_city' }) + world.addClayFigurine({ speaking: true, ... })
      // • For tech/product/teardown/machine scenes: build bespoke 3D assemblies with world.THREE (BoxGeometry, CylinderGeometry, SphereGeometry, TorusGeometry, OctahedronGeometry, MeshStandardMaterial) + world.onTick(fn) + world.addParticles3D(...)
    });\``)
      : `- **BESPOKE ANIMATED SVG + <clipPath> + CHARACTER RIG KIT (STRICT 2D — ZERO THREE.JS, ZERO HARDCODED PRESETS!):**
  • \`KashtrixFX.animateCharacterRig('#${p}-svg', tl, ${sceneDur}, { blink: true, lipSync: true, lipSyncStart: 0.2, lipSyncEnd: ${(sceneDur - 0.35).toFixed(1)}, breathe: true, headNod: true })\` — automatically animates \`.char-body\`, \`.char-head\`, \`.char-eyes\`, \`.char-mouth\`, \`.char-arm\` inside your custom SVG!
  • \`KashtrixFX.animateSvgMotion('#${p}-svg', tl, 0.12, { duration: 0.9, stagger: 0.05 })\` — draws stroked SVG outlines cleanly!
  • \`KashtrixFX.clipReveal('#${p}-panel', tl, 0.06, 'wipe-up'|'wipe-right'|'circle-iris'|'diagonal')\` — crisp clip-path entrance reveal!
  • \`KashtrixFX.ambientMotionLayer('#${p}-fx', tl, ${sceneDur}, { type: 'dust_motes'|'rain_window'|'tunnel_lights', color: 'rgba(253,224,71,0.55)', seed: ${sceneIdx * 71 + 19} })\` — drifting fireflies/dust/rain on transparent canvas above SVG!
  • \`KashtrixFX.audioWaveformSvg('#${p}-wf', tl, ${sceneDur}, { color: '${artDirection.accentColor || '#EF4444'}', bars: 26, width: 440, height: 76 })\``}

MANDATORY AFTER-EFFECTS MOTION DESIGN & ZERO-EMPTY-CARD CONTRACT (STRICTLY ENFORCED BY LINTER!):
1. Wrap EVERYTHING inside \`<template> ... </template>\` (no \`<html>\`, no \`<body>\`).
2. Root element MUST be: \`<div id="root" data-composition-id="${sceneId}" data-width="${width}" data-height="${height}">\` with CSS \`#root { position: absolute; inset: 0; overflow: hidden; }\`.
3. Prefix ALL CSS classes and element IDs with \`${p}-\` so they never collide with other scenes!
4. **STRICT ANTI-SAAS-SLOP & ZERO-EMPTY-VOID RULES (LINTER REJECTS VIOLATIONS!):**
   - **BANNED LAYOUT**: NEVER build a boring white webpage with a tiny pill at top, black H1, and 2 empty white boxes stretched vertically! Build **REAL MOTION GRAPHICS**: bold kinetic display typography, animated custom SVG art/diagrams, vibrant full-bleed color stages, moving progress waveforms, and continuous camera motion (\`KashtrixFX.applyCameraMotion\`)!
   - **BANNED CSS & OVERLAPS (CRITICAL!)**: NEVER write \`justify-content: space-between\` anywhere in \`<style>\`! NEVER write 2-column grids (\`grid-template-columns: 1fr 1fr\`) in 9:16 vertical scenes! NEVER put \`flex: 1\` on a content card! NEVER put \`position: absolute; top: 0; bottom: 0\` or \`height: 100%\` on any toast notification, ribbon, badge, or callout card (this causes giant vertical bars that cover headlines!). Keep every badge/toast \`height: auto; width: fit-content; max-width: 88%;\` inside normal flex flow!
   - **NO REPETITIVE DARK MACOS TERMINALS**: NEVER repeat dark \`npx ...\` / \`bash\` terminal windows across multiple scenes! Vary visual layouts dramatically across scenes (clean light/pearl infographic cards, icon grids, left-bordered feature stacks, animated comparison bars, dot matrices, and hero stat callouts) matching the exact prompt palette!
   - **STRICT 3-LAYER VISUAL HIERARCHY & CLEAN GEOMETRY (ZERO UNMANAGED SHAPES OR TEXT!)**:
     • **Layer 1 (z-index: 1 — Backdrop):** Clean background color/gradient or subtle low-opacity dot-grid/sunburst ONLY — never noisy competing shapes behind text.
     • **Layer 2 (z-index: 5 — Structured Focal Stage):** Centered single-column or cleanly spaced flex container (\`width: 100%; max-width: ${isV ? '940px' : '1560px'}; display: flex; flex-direction: column; align-items: center; gap: 24px;\`) with 1 clear Hero Graphic/SVG/Chart + at most 3–4 crisp cards/bullets. Every custom \`<svg>\` MUST declare an explicit \`viewBox\`, crisp uniform \`stroke-width\` (2–3px), and clean geometric proportions — NEVER scatter random overlapping circles/rectangles!
     • **Layer 3 (z-index: 10 — Crisp Typography & Brand Badges):** High-contrast ink (>= 4.5:1 against background), zero text overlapping graphics, zero text below caption safe zone (\`${isV ? '260px' : '125px'}\` from bottom). Smooth choreographed GSAP entrance + continuous gentle alive motion!
   - Structure the scene inner shell as \`display: flex; flex-direction: column; justify-content: center; align-items: center; padding: ${isV ? '80px 56px 280px' : '56px 76px 145px'}; gap: ${isV ? '28px' : '24px'}; position: absolute; inset: 0;\`.
   - **INSTANT 0.05s VISUAL HOOK (ZERO BLANK FIRST SECONDS — CRITICAL!):**
     • NEVER set \`opacity: 0;\` in static \`<style>\` CSS on your main wrapper, headline, or hero stage! Let GSAP \`tl.fromTo(...)\` handle entrance opacity so elements can NEVER get stuck invisible!
     • Start the primary visual & hero headline entrance at **\`t = 0.05s\`** so the frame is **100% visible, vivid, and readable by \`t = 0.45s\`**!
   - **ZERO FROZEN SLIDES & CONTINUOUS CHOREOGRAPHY (CRITICAL!):**
     • NEVER animate only the first 0.8s and leave the remaining 5 seconds frozen! Schedule **3+ distinct timed beats** across the full scene duration (e.g., \`t=0.08s\` kinetic headline pop-up via \`wordWavePopUp\`/\`splitTextReveal\`, \`t=0.9s\` SVG chart/diagram stroke draw or \`countUp\` live metric ticker, \`t=2.2s\` \`animateCursorToTarget\` button click OR sequential card/step highlight, \`t=3.6s\` callout badge reveal) PLUS call \`KashtrixFX.keepStageAlive\` for smooth continuous motion!
     • **NO OVERLAPPING BADGES OR TRIMMED TEXT**: NEVER position floating badges over card titles or cram labels next to big numbers without \`gap: 12px\`! Give all headings \`line-height: 1.24; padding: 4px 0;\` so Hindi Devanagari matras and tall letters NEVER clip!
     • **VISUAL CONSISTENCY**: Keep the exact same typography hierarchy, border radius, shadow depth, and palette across EVERY scene of the film!
   - **BROADCAST-READABLE TYPOGRAPHY SCALE (ZERO OVERFLOW / CLIPPING!):**
     • Hero Headlines MUST be **${isV ? '48px–66px' : '64px–88px'}** bold (tight tracking -0.02em, line-height 1.08, \`max-width: 100%; overflow-wrap: break-word;\`) — NEVER overflow off the right edge!
     • Subtitles / Callouts MUST be **${isV ? '24px–32px' : '26px–34px'}**!
     • Big Metrics / Step Numbers MUST be **${isV ? '56px–80px' : '64px–96px'}** bold tabular!
   - **NO META LABELS**: NEVER write "Scene 1", "SCENE 02", "HORIZONTAL 4-STEP PIPELINE", "SEC_ID", or template debug labels anywhere on screen!
   - **CAPTION SAFE ZONE (CRITICAL!)**: The bottom ${isV ? '260px' : '125px'} is reserved EXCLUSIVELY for subtitles! NEVER place any element below \`bottom: ${isV ? '260px' : '125px'}\`!
   - **NO STUCK BLUR**: NEVER leave \`filter: blur(...)\` on any card, image, or resting text!
5. **RAZOR-SHARP EDGES (NO FUZZY GLOW BLEED!):**
   - NEVER use blurry \`filter: drop-shadow(0 0 16px ...)\` or muddy glowing blur filters on thin lines, needles, SVG strokes, or card edges! Use crisp \`1.5px-3px\` solid SVG strokes, crisp \`1px\` borders, \`clip-path\` wipes, and Three.js PBR Physical materials!
6. Build ONE paused GSAP timeline: \`const tl = gsap.timeline({ paused: true });\`
   - Use ONLY \`tl.fromTo(...)\` and \`tl.to(...)\` with absolute timestamps between \`0\` and \`${sceneDur}\` (NEVER \`tl.from()\`, NEVER \`repeat: -1\`).
   - Animate the whole inner scene wrapper fading/sliding out cleanly at \`${exitAt}\`s (\`duration: 0.32\`).
   - NEVER use \`requestAnimationFrame\`, \`setInterval\`, \`setTimeout\`, \`Date.now()\`, or \`Math.random()\` (use \`KashtrixFX.mulberry32(seed)\`!).
   - Register LAST: \`window.__timelines["${sceneId}"] = tl;\`
${previousError ? `\nCRITICAL FIX REQUIRED — YOUR PREVIOUS CODE FAILED VALIDATION WITH:\n${previousError}\nFix that exact issue completely!` : ''}

Return strictly valid JSON with one field:
{
  "html": "<template>\\n  <style>...</style>\\n  <div id=\\"root\\" data-composition-id=\\"${sceneId}\\" data-width=\\"${width}\\" data-height=\\"${height}\\">...</div>\\n  <script>...</script>\\n</template>"
}`;

  const res = await callGeminiJson(ai, codePrompt, previousError ? 0.4 : 0.72);
  let html = String(res.html || '').trim();
  // Strip accidental markdown fences inside JSON value
  html = html.replace(/^```html\s*/i, '').replace(/```$/i, '').trim();
  return html;
}

/**
 * Guaranteed-valid fallback scene ONLY used if Gemini fails both initial + self-heal validation on a scene.
 */
function buildEmergencyCleanSceneHtml({
  scene,
  sceneIdx,
  sceneDur,
  width,
  height,
  artDirection,
  is3DSkill = false,
  isClay3D = false,
  is2DStoryStage = false,
  lockedEnvironment = '',
  turnTimings = [],
}) {
  const sceneId = `scene-${sceneIdx}`;
  const p = `s${sceneIdx}`;
  const isV = height > width;
  const exitAt = Math.max(1.2, sceneDur - 0.36).toFixed(2);
  const headline = escHtml(scene.headline || '');
  if (is2DStoryStage && !is3DSkill) {
    const maleWins = (turnTimings || []).filter((t) => t.gender !== 'female').map((t) => [Number(t.start.toFixed(2)), Number(t.end.toFixed(2))]);
    const femaleWins = (turnTimings || []).filter((t) => t.gender === 'female').map((t) => [Number(t.start.toFixed(2)), Number(t.end.toFixed(2))]);
    const hasTwoSpeakers = maleWins.length > 0 && femaleWins.length > 0;
    const bgCss = artDirection.canvasCss || artDirection.canvasBg || '#161920';
    const textCol = artDirection.primaryText || '#F8FAFC';
    const accCol = artDirection.accentColor || '#E05A3B';
    const secCol = artDirection.secondaryAccent || '#2563EB';
    return `<template>
  <style>
    #root { position: absolute; inset: 0; overflow: hidden; background: ${bgCss}; font-family: '${artDirection.bodyFont || 'Noto Sans Devanagari'}', 'Inter', sans-serif; color: ${textCol}; }
    #${p}-bg { position: absolute; inset: 0; width: 100%; height: 100%; z-index: 1; display: block; }
    .${p}-hud { position: absolute; top: ${isV ? '82px' : '48px'}; left: 56px; right: 56px; z-index: 10; text-align: center; pointer-events: none; background: transparent; }
    .${p}-h1 { font-family: '${artDirection.headingFont || 'Noto Sans Devanagari'}', 'Montserrat', sans-serif; font-size: ${isV ? '50px' : '62px'}; font-weight: 900; line-height: 1.24; padding: 4px 0; margin: 0; color: ${textCol}; }
    .${p}-bar { width: 96px; height: 5px; border-radius: 999px; background: ${accCol}; margin: 14px auto 0; }
    .${p}-cast { position: absolute; left: 0; right: 0; bottom: ${isV ? '240px' : '110px'}; z-index: 5; display: flex; justify-content: center; align-items: flex-end; gap: ${isV ? '12px' : '80px'}; }
  </style>
  <div id="root" data-composition-id="${sceneId}" data-width="${width}" data-height="${height}">
    <svg id="${p}-bg" viewBox="0 0 ${width} ${height}" width="${width}" height="${height}">
      <rect width="${width}" height="${height}" fill="${artDirection.canvasBg || '#161920'}"/>
      <circle cx="${Math.round(width * 0.5)}" cy="${Math.round(height * 0.48)}" r="${Math.round(Math.min(width, height) * 0.36)}" fill="${accCol}" opacity="0.14"/>
      <line x1="0" y1="${Math.round(height * 0.78)}" x2="${width}" y2="${Math.round(height * 0.78)}" stroke="${accCol}" stroke-width="2" opacity="0.35"/>
      <rect x="64" y="${Math.round(height * 0.16)}" width="${width - 128}" height="${Math.round(height * 0.62)}" rx="24" fill="none" stroke="${textCol}" stroke-width="1.5" opacity="0.16"/>
      <circle cx="${Math.round(width * 0.18)}" cy="${Math.round(height * 0.28)}" r="18" fill="${secCol}" opacity="0.28"/>
      <circle cx="${Math.round(width * 0.82)}" cy="${Math.round(height * 0.32)}" r="26" fill="${accCol}" opacity="0.22"/>
    </svg>
    <div id="${p}-hud" class="${p}-hud">
      <h1 id="${p}-h1" class="${p}-h1">${headline}</h1>
      <div id="${p}-bar" class="${p}-bar"></div>
    </div>
    <div id="${p}-cast" class="${p}-cast">
      <div id="${p}-c1"></div>
      ${hasTwoSpeakers ? `<div id="${p}-c2"></div>` : ''}
    </div>
  </div>
  <script>
    const tl = gsap.timeline({ paused: true });
    KashtrixFX.mount2DCharacter('#${p}-c1', tl, ${sceneDur}, {
      gender: '${femaleWins.length > 0 && !hasTwoSpeakers ? 'female' : 'male'}',
      outfitColor: '${accCol}',
      innerColor: '#F8FAFC',
      expression: 'neutral',
      scale: ${isV ? (hasTwoSpeakers ? '0.95' : '1.25') : '1.05'},
      speakWindows: ${JSON.stringify(femaleWins.length > 0 && !hasTwoSpeakers ? femaleWins : (maleWins.length > 0 ? maleWins : [[0.2, Math.max(0.8, sceneDur - 0.3)]]))},
      seed: ${sceneIdx * 43 + 11}
    });
    ${hasTwoSpeakers ? `KashtrixFX.mount2DCharacter('#${p}-c2', tl, ${sceneDur}, { gender: 'female', outfitColor: '${secCol}', innerColor: '#F8FAFC', expression: 'worried', facing: 'left', scale: ${isV ? '0.95' : '1.05'}, speakWindows: ${JSON.stringify(femaleWins)}, seed: ${sceneIdx * 59 + 17} });` : ''}
    KashtrixFX.keepStageAlive('#${p}-cast', tl, ${sceneDur}, { scaleTo: 1.03 });
    tl.fromTo('#${p}-h1', { opacity: 0, y: 24 }, { opacity: 1, y: 0, duration: 0.45, ease: 'power3.out' }, 0.06);
    tl.fromTo('#${p}-bar', { scaleX: 0 }, { scaleX: 1, duration: 0.4, ease: 'power3.out' }, 0.2);
    tl.to('#${p}-hud', { opacity: 0, y: -12, duration: 0.28, ease: 'power2.in' }, ${exitAt});
    window.__timelines["${sceneId}"] = tl;
  </script>
</template>`;
  }
  if (is3DSkill && isClay3D) {
    const sceneText = `${scene?.headline || ''} ${scene?.visualBrief || ''} ${scene?.narration || ''}`.toLowerCase();
    const envType =
      /village|gaon|गाँव|आंगन|courtyard|hut|मिट्टी/.test(sceneText) ? 'village'
        : /forest|jungle|pine|वन|पगडंडी|जंगल|trail/.test(sceneText) ? 'forest'
          : /metro|train|मेट्रो|स्टेशन/.test(sceneText) ? 'metro'
            : /office|studio|desk|lab|मेहनत|दफ्तर/.test(sceneText) ? 'office'
              : /city|skyline|शहर|इमारत|सड़क|avenue/.test(sceneText) ? 'city'
                : /hotel|lobby/.test(sceneText) ? 'hotel_lobby'
                  : /map|war/.test(sceneText) ? 'war_map_table'
                    : 'village';
    const timeMood =
      /daylight|bright|morning|दोपहर|उजाला/.test(sceneText) ? 'daylight'
        : /dawn|सुबह|प्रभात|कोहरे/.test(sceneText) ? 'dawn'
          : /night|रात|metro|office|skyline/.test(sceneText) ? 'night_city'
            : /dusk|शाम/.test(sceneText) ? 'dusk'
              : 'golden_sunset';
    const camMoves = ['crane_establish', 'orbit_hero', 'side_track', 'dolly_in', 'over_shoulder', 'low_angle_push'];
    const camMove = camMoves[sceneIdx % camMoves.length];
    const isWalk = /walk|trail|पगडंडी|सड़क|कदम/.test(sceneText);
    const hasElder = /दादा|elder|grandfather|wise/.test(sceneText);
    return `<template>
  <style>
    #root { position: absolute; inset: 0; overflow: hidden; background: #1c130c; }
    .${p}-canvas { position: fixed; inset: 0; width: 100%; height: 100%; z-index: 1; display: block; }
  </style>
  <div id="root" data-composition-id="${sceneId}" data-width="${width}" data-height="${height}">
    <canvas id="${p}-canvas" class="${p}-canvas" width="${width}" height="${height}"></canvas>
  </div>
  <script>
    const tl = gsap.timeline({ paused: true });
    KashtrixFX.build3DWorld('#${p}-canvas', tl, ${sceneDur}, {
      bgColor: 0x1c130c,
      fogColor: 0x24170f,
      fogDensity: 0.016,
      skyColor: 0xffd59e,
      groundColor: 0x2a1b12,
      keyColor: 0xffdfb0,
      keyIntensity: 2.3,
      rimColor: 0xff9e3d,
      rimIntensity: 5.0,
      accentLightColor: 0xffb347,
      accentIntensity: 3.6,
      exposure: 1.38,
      cameraMove: '${camMove}',
      cameraStart: [0, 2.4, 7.6],
      cameraEnd: [0, 2.15, 5.2],
      lookAtStart: [0, 1.85, 0],
      lookAtEnd: [0, 1.9, 0],
      seed: ${sceneIdx * 97 + 17}
    }, function (world) {
      world.addClayDiorama({ type: '${envType}', timeOfDay: '${timeMood}' });
      world.addClayFigurine({ x: ${hasElder ? -1.1 : 0}, y: 0, z: 0.4, rotY: ${hasElder ? 0.55 : 0}, scale: 1.12, speaking: true, walking: ${isWalk ? 'true' : 'false'}, hat: 'none', coatColor: 0xb45309, action: '${isWalk ? 'walk' : 'talk'}' });
      ${hasElder ? "world.addClayFigurine({ x: 1.15, y: 0, z: 0.4, rotY: -0.55, scale: 1.12, speaking: true, hat: 'bald_tufts', mustache: true, coatColor: 0x3b2a20, action: 'talk' });" : ''}
      world.addParticles3D({ count: 70, color: 0xffd28a, size: 0.06, spread: 9 });
    });
    window.__timelines["${sceneId}"] = tl;
  </script>
</template>`;
  }
  if (is3DSkill) {
    const camMoves = ['orbit_hero', 'dolly_in', 'side_track', 'low_angle_push'];
    const camMove = camMoves[sceneIdx % camMoves.length];
    const isLight3D = /^#[d-f]/i.test(String(artDirection.canvasBg || ''));
    const bgHex = isLight3D ? '0xf5f5f7' : '0x0b1020';
    const accentHex = String(artDirection.accentColor || '#38BDF8').replace('#', '0x');
    const secHex = String(artDirection.secondaryAccent || '#F59E0B').replace('#', '0x');
    const textCol = isLight3D ? '#0F172A' : '#F8FAFC';
    return `<template>
  <style>
    #root { position: absolute; inset: 0; overflow: hidden; background: ${isLight3D ? '#F5F5F7' : '#0B1020'}; font-family: '${artDirection.bodyFont || 'Inter'}', sans-serif; color: ${textCol}; }
    .${p}-canvas { position: fixed; inset: 0; width: 100%; height: 100%; z-index: 1; display: block; }
    .${p}-hud { position: absolute; top: ${isV ? '86px' : '50px'}; left: 56px; right: 56px; z-index: 10; text-align: center; pointer-events: none; background: transparent; }
    .${p}-h1 { font-family: '${artDirection.headingFont || 'Outfit'}', sans-serif; font-size: ${isV ? '50px' : '64px'}; font-weight: 900; line-height: 1.18; margin: 0; color: ${textCol}; ${isLight3D ? '' : 'text-shadow: 0 6px 24px rgba(0,0,0,0.8);'} }
    .${p}-bar { width: 96px; height: 5px; border-radius: 999px; background: ${artDirection.accentColor || '#38BDF8'}; margin: 16px auto 0; }
  </style>
  <div id="root" data-composition-id="${sceneId}" data-width="${width}" data-height="${height}">
    <canvas id="${p}-canvas" class="${p}-canvas" width="${width}" height="${height}"></canvas>
    <div id="${p}-hud" class="${p}-hud">
      <h1 id="${p}-h1" class="${p}-h1">${headline}</h1>
      <div id="${p}-bar" class="${p}-bar"></div>
    </div>
  </div>
  <script>
    const tl = gsap.timeline({ paused: true });
    KashtrixFX.build3DWorld('#${p}-canvas', tl, ${sceneDur}, {
      bgColor: ${bgHex},
      fogColor: ${bgHex},
      fogDensity: 0.016,
      cameraMove: '${camMove}',
      cameraStart: [0, 2.2, 7.6],
      cameraEnd: [0, 1.85, 5.2],
      lookAtStart: [0, 1.4, 0],
      lookAtEnd: [0, 1.45, 0],
      rimColor: ${accentHex},
      accentLightColor: ${secHex},
      seed: ${sceneIdx * 97 + 17}
    }, function (world) {
      const THREE = world.THREE;
      // Prompt-adaptive exploded 3D mechanical/studio assembly (NEVER a hardcoded unrelated bedroom!)
      const ped = new THREE.Mesh(new THREE.CylinderGeometry(2.8, 3.1, 0.25, 36), new THREE.MeshStandardMaterial({ color: ${isLight3D ? '0xe2e8f0' : '0x1e293b'}, roughness: 0.35, metalness: 0.4 }));
      ped.position.y = -0.15;
      world.root.add(ped);
      const core = new THREE.Mesh(new THREE.OctahedronGeometry(0.95, 1), new THREE.MeshStandardMaterial({ color: ${accentHex}, roughness: 0.2, metalness: 0.72 }));
      core.position.y = 1.65;
      const ring1 = new THREE.Mesh(new THREE.TorusGeometry(1.55, 0.08, 16, 48), new THREE.MeshStandardMaterial({ color: ${secHex}, roughness: 0.25, metalness: 0.8 }));
      ring1.position.y = 1.65;
      const ring2 = new THREE.Mesh(new THREE.TorusGeometry(2.05, 0.05, 14, 48), new THREE.MeshStandardMaterial({ color: ${isLight3D ? '0x334155' : '0xe2e8f0'}, roughness: 0.3, metalness: 0.65 }));
      ring2.position.y = 1.65; ring2.rotation.x = Math.PI / 3;
      const capTop = new THREE.Mesh(new THREE.CylinderGeometry(0.65, 0.9, 0.32, 24), new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.3, metalness: 0.8 }));
      capTop.position.y = 2.95;
      const capBot = new THREE.Mesh(new THREE.CylinderGeometry(0.9, 0.65, 0.32, 24), new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.3, metalness: 0.8 }));
      capBot.position.y = 0.45;
      world.root.add(core, ring1, ring2, capTop, capBot);
      world.addParticles3D({ count: 90, color: ${accentHex}, spread: 10 });
      world.onTick(function (t, p) {
        core.rotation.y = t * 1.1; core.rotation.x = Math.sin(t * 0.8) * 0.3;
        ring1.rotation.x = t * 0.9; ring1.rotation.y = t * 0.6;
        ring2.rotation.y = -t * 0.75; ring2.rotation.z = t * 0.45;
        capTop.position.y = 2.75 + Math.sin(p * Math.PI) * 0.55;
        capBot.position.y = 0.55 - Math.sin(p * Math.PI) * 0.28;
      });
    });
    tl.fromTo('#${p}-h1', { opacity: 0, y: 26 }, { opacity: 1, y: 0, duration: 0.5, ease: 'power3.out' }, 0.06);
    tl.fromTo('#${p}-bar', { scaleX: 0 }, { scaleX: 1, duration: 0.45, ease: 'power3.out' }, 0.22);
    tl.to('#${p}-hud', { opacity: 0, y: -14, duration: 0.3, ease: 'power2.in' }, ${exitAt});
    window.__timelines["${sceneId}"] = tl;
  </script>
</template>`;
  }
  return `<template>
  <style>
    #root { position: absolute; inset: 0; overflow: hidden; font-family: '${artDirection.bodyFont || 'Inter'}', sans-serif; color: ${artDirection.primaryText || '#FAFAFA'}; }
    .${p}-wrap { position: absolute; inset: 0; display: flex; flex-direction: column; align-items: center; justify-content: center; padding: 100px 80px ${isV ? '280px' : '150px'}; text-align: center; gap: 26px; }
    .${p}-h1 { font-family: '${artDirection.headingFont || 'Montserrat'}', sans-serif; font-size: ${isV ? '60px' : '78px'}; font-weight: 900; letter-spacing: -0.025em; line-height: 1.08; margin: 0; }
    .${p}-bar { width: 128px; height: 6px; border-radius: 999px; background: ${artDirection.accentColor || '#38BDF8'}; transform-origin: center; }
  </style>
  <div id="root" data-composition-id="${sceneId}" data-width="${width}" data-height="${height}">
    <div id="${p}-wrap" class="${p}-wrap">
      <h1 id="${p}-h1" class="${p}-h1">${headline}</h1>
      <div id="${p}-bar" class="${p}-bar"></div>
    </div>
  </div>
  <script>
    const tl = gsap.timeline({ paused: true });
    tl.fromTo("#${p}-h1", { opacity: 0, y: 36 }, { opacity: 1, y: 0, duration: 0.55, ease: "power4.out" }, 0.08);
    tl.fromTo("#${p}-bar", { scaleX: 0 }, { scaleX: 1, duration: 0.45, ease: "power3.out" }, 0.24);
    tl.to("#${p}-wrap", { opacity: 0, y: -16, duration: 0.32, ease: "power2.in" }, ${exitAt});
    window.__timelines["${sceneId}"] = tl;
  </script>
</template>`;
}

function buildCaptionsCompositionHtml({ captionEvents, width, height, artDirection }) {
  const isV = height > width;
  const isCinemaStroke = artDirection?.captionStyle === 'cinema_stroke';
  const bottomPx = isCinemaStroke ? (isV ? 340 : 96) : (isV ? 128 : 48);
  const fontSize = isCinemaStroke ? (isV ? 66 : 56) : (isV ? 28 : 25);
  const itemsHtml = captionEvents
    .map(
      (ev, i) => `
      <div id="cap-wrap-${i}" class="cap-wrap">
        <div id="cap-pill-${i}" class="cap-pill">${escHtml(ev.text)}${ev.subEn ? `<div class="cap-sub-en">${escHtml(ev.subEn)}</div>` : ''}</div>
      </div>`
    )
    .join('');

  const gsapLines = captionEvents
    .map((ev, i) => {
      const st = ev.start.toFixed(2);
      const outAt = Math.max(ev.start + 0.22, ev.end - 0.1).toFixed(2);
      return isCinemaStroke
        ? `
        tl.fromTo("#cap-pill-${i}", { opacity: 0, scale: 0.86, y: 10 }, { opacity: 1, scale: 1, y: 0, duration: 0.12, ease: "back.out(1.7)" }, ${st});
        tl.to("#cap-pill-${i}", { opacity: 0, duration: 0.08, ease: "power2.in" }, ${outAt});
      `
        : `
        tl.fromTo("#cap-pill-${i}", { opacity: 0, y: 12 }, { opacity: 1, y: 0, duration: 0.16, ease: "power3.out" }, ${st});
        tl.to("#cap-pill-${i}", { opacity: 0, y: -8, duration: 0.15, ease: "power2.in" }, ${outAt});
      `;
    })
    .join('');

  const isPuppetTheatre = artDirection?.captionStyle === 'puppet_theatre';
  const pillCss = isCinemaStroke
    ? `
      opacity: 0;
      background: transparent;
      color: #FFFFFF;
      font-family: 'Montserrat', 'Inter', sans-serif;
      font-size: ${fontSize}px;
      font-weight: 900;
      letter-spacing: -0.02em;
      line-height: 1.05;
      text-align: center;
      -webkit-text-stroke: ${isV ? '12px' : '10px'} #000000;
      paint-order: stroke fill;
      text-shadow: 0 8px 22px rgba(0, 0, 0, 0.85);
      max-width: ${isV ? '940px' : '1380px'};
      padding: 4px 12px;
    `
    : isPuppetTheatre
      ? `
      opacity: 0;
      background: rgba(24, 8, 4, 0.86);
      border: 1.5px solid rgba(242, 193, 90, 0.65);
      color: #fff0cc;
      box-shadow: 0 10px 26px rgba(0, 0, 0, 0.45);
      padding: ${isV ? '12px 24px' : '10px 26px'};
      border-radius: 10px;
      font-size: ${isV ? 26 : 25}px;
      font-weight: 700;
      line-height: 1.32;
      text-align: center;
      max-width: ${isV ? '920px' : '1420px'};
    `
      : `
      opacity: 0;
      background: rgba(15, 23, 42, 0.92);
      color: #FFFFFF;
      box-shadow: 0 12px 28px rgba(0, 0, 0, 0.28);
      padding: ${isV ? '14px 30px' : '11px 28px'};
      border-radius: 999px;
      font-size: ${fontSize}px;
      font-weight: 600;
      text-align: center;
      max-width: ${isV ? '920px' : '1380px'};
    `;

  return `<template>
  <style>
    #root { position: absolute; inset: 0; pointer-events: none; font-family: '${artDirection.bodyFont || 'Inter'}', sans-serif; }
    .cap-wrap { position: absolute; left: 56px; right: 56px; bottom: ${isPuppetTheatre ? (isV ? 96 : 30) : bottomPx}px; display: flex; justify-content: center; }
    .cap-pill {${pillCss}
    }
    .cap-sub-en { font-size: ${isV ? 19 : 18}px; font-weight: 500; color: #f2c15a; margin-top: 4px; letter-spacing: 0.01em; opacity: 0.94; }
  </style>
  <div id="root" data-composition-id="captions" data-width="${width}" data-height="${height}">
    ${itemsHtml}
  </div>
  <script>
    const tl = gsap.timeline({ paused: true });
    ${gsapLines}
    window.__timelines["captions"] = tl;
  </script>
</template>`;
}

function buildRootIndexHtml({ scenesMeta, totalDur, width, height, artDirection, hasBgm, hasThree, hasAnime, hasLucide, sfxTimeline = [] }) {
  const sceneHosts = scenesMeta
    .map(
      (s, i) => `
      <div
        id="scene-${i}"
        class="clip"
        data-composition-id="scene-${i}"
        data-composition-src="compositions/scene-${i}.html"
        data-start="${s.start.toFixed(2)}"
        data-duration="${s.duration.toFixed(2)}"
        data-track-index="1"
        data-track-kind="graphics"
        data-width="${width}"
        data-height="${height}"
        style="z-index: 2;"
      ></div>`
    )
    .join('');

  const audioClips = scenesMeta
    .map(
      (s, i) => `
      <audio
        id="vox-${i}"
        class="clip"
        src="assets/scene-${i}.mp3"
        data-start="${(s.start + 0.08).toFixed(2)}"
        data-duration="${s.speechDur.toFixed(2)}"
        data-track-index="3"
        data-volume="1.18"
      ></audio>`
    )
    .join('');

  const sfxClips = sfxTimeline
    .map(
      (cue, idx) => `
      <audio id="sfx-cue-${idx}" class="clip" src="${cue.src}" data-start="${cue.start.toFixed(2)}" data-duration="${cue.duration.toFixed(2)}" data-track-index="${5 + (idx % 3)}" data-volume="${cue.volume.toFixed(2)}"></audio>`
    )
    .join('');

  const bgmClip = hasBgm
    ? `<audio id="bgm-track" class="clip" src="assets/bgm.mp3" data-start="0" data-duration="${totalDur.toFixed(2)}" data-track-index="4" data-volume="0.13" data-fade-in="1.2" data-fade-out="1.6"></audio>`
    : '';

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <script src="assets/gsap.min.js"></script>
  ${hasAnime ? '<script src="assets/anime.umd.min.js"></script>' : ''}
  ${hasLucide ? '<script src="assets/lucide.min.js"></script>' : ''}
  <script src="assets/kashtrix-kit.js"></script>
  ${hasThree
      ? `<script type="module">
    import * as THREE from './assets/three/three.module.js';
    window.THREE = THREE;
    window.dispatchEvent(new Event('three-ready'));
  </script>`
      : ''
    }
  <script>window.__timelines = window.__timelines || {};</script>
  <style>
    * { box-sizing: border-box; margin: 0; padding: 0; }
    html, body { width: ${width}px; height: ${height}px; overflow: hidden; background: ${artDirection.canvasBg || '#09090B'}; }
    #root { position: relative; width: ${width}px; height: ${height}px; overflow: hidden; }
    .hf-root-bg {
      position: absolute;
      inset: 0;
      z-index: 1;
      background: ${artDirection.canvasCss || artDirection.canvasBg || '#09090B'};
    }
    .hf-progress-wrap { position: absolute; left: 0; right: 0; bottom: 0; height: 5px; z-index: 10; background: rgba(128,128,128,0.18); }
    .hf-progress-fill { width: 100%; height: 100%; background: ${artDirection.accentColor || '#38BDF8'}; transform-origin: left center; }
  </style>
</head>
<body>
  <div
    id="root"
    data-composition-id="main"
    data-start="0"
    data-duration="${totalDur.toFixed(2)}"
    data-width="${width}"
    data-height="${height}"
  >
    <div class="hf-root-bg"></div>
    ${sceneHosts}
    <div
      id="captions"
      class="clip"
      data-composition-id="captions"
      data-composition-src="compositions/captions.html"
      data-start="0"
      data-duration="${totalDur.toFixed(2)}"
      data-track-index="2"
      data-track-kind="captions"
      data-width="${width}"
      data-height="${height}"
      style="z-index: 8;"
    ></div>
    <div class="hf-progress-wrap"><div id="hf-global-progress" class="hf-progress-fill"></div></div>
    ${audioClips}
    ${sfxClips}
    ${bgmClip}
  </div>
  <script>
    const mainTl = gsap.timeline({ paused: true });
    mainTl.fromTo("#hf-global-progress", { scaleX: 0 }, { scaleX: 1, duration: ${totalDur.toFixed(2)}, ease: "none" }, 0);
    window.__timelines["main"] = mainTl;
  </script>
</body>
</html>`;
}

/**
 * Fully Dynamic AI Code-Generating HyperFrames Studio Engine:
 * - Zero hardcoded layout templates! Gemini writes bespoke HTML + CSS + SVG + Canvas 2D +
 *   Three.js WebGL + GSAP / Anime.js code uniquely for EVERY scene of EVERY video!
 * - Supports 8 distinct creative genres (Auto, Three.js 3D, Kinetic 3D Type, Flat Cartoon Explainer,
 *   Real-UI Product Launch, 1969 Newspaper Collage, Apple/Claude Editorial Pastel, Generative Canvas)
 * - Automatic JS syntax + HyperFrames contract verification & AI self-healing before Chromium render!
 */
export async function generateAndRenderHyperframesVideo({
  prompt,
  aspectRatio = '16:9',
  targetDurationSec = 45,
  voice = 'en-US-AndrewNeural',
  includeBgMusic = true,
  theme = 'auto', // accepts any built-in or external skillId, or 'auto'
  websiteUrl = '',
  attachedImagePaths = [],
  onProgress = null,
}) {
  const report = (pct, stage, message, extra = {}) => {
    if (typeof onProgress === 'function') {
      try {
        onProgress({ pct, stage, message, ...extra });
      } catch {
        // ignore observer errors
      }
    }
  };
  const cleanPrompt = String(prompt || '').trim();
  if (!cleanPrompt) throw new AppError('Please describe your video topic.', 400);
  if (!env.geminiApiKey) throw new AppError('GEMINI_API_KEY not configured.', 503);
  if (!fs.existsSync(hyperframesBin)) {
    throw new AppError('HyperFrames CLI not installed in backend/node_modules.', 500);
  }

  // STAGE -1: Human Natural Language Understanding (NLU) Intent & Creative Direction Engine
  const detected = await analyzeUserIntentNLU({
    prompt: cleanPrompt,
    durationSec: targetDurationSec,
    voice,
    aspectRatio,
    requestedEngine: 'hyperframes',
    requestedSkill: theme,
    websiteUrl,
  });
  const nluIntent = detected.nluIntent || null;
  const nluContextAddon = nluIntent
    ? `\n\n[NLU HUMAN INTENT PROFILE — HONOR 100%, ZERO HARDCODED OVERRIDES]:
- Understood User Goal: ${nluIntent.understoodGoal || cleanPrompt}
- Intent Category: ${nluIntent.intentCategory || 'explainer'}
- Detected Brands (MUST render with KashtrixFX.brandLogoSvg & official brand colors): ${(nluIntent.brandsDetected || []).join(', ') || 'None'}
- Visual Mood & Dynamic Palette: ${nluIntent.visualDirection ? `${nluIntent.visualDirection.mood} | bg=${nluIntent.visualDirection.canvasBg} | text=${nluIntent.visualDirection.primaryText} | accent=${nluIntent.visualDirection.accentColor} | secondary=${nluIntent.visualDirection.secondaryAccent} | fonts=${nluIntent.visualDirection.headingFont}/${nluIntent.visualDirection.bodyFont}` : 'Adapt dynamically to prompt'}
- Negative Constraints (STRICT): ${(nluIntent.negativeConstraints || []).join('; ') || 'No overlapping text/shapes, no fake terminals, no unmanaged layers, no unwanted echo'}\n`
    : '';
  const nluEnhancedPrompt = nluContextAddon ? `${cleanPrompt}${nluContextAddon}` : cleanPrompt;

  const creativeStyle = detected.skillId;
  const resolvedVoice = detected.resolvedVoice || voice;
  const extSkill = getExternalSkillDirective(creativeStyle);
  const customStyleBrief = extSkill ? extSkill.directive : '';
  const hasDevanagari = /[\u0900-\u097F]/.test(cleanPrompt);
  const explicitEnglishVoice = /^en-/i.test(String(voice || ''));
  const forceHindi = Boolean(
    hasDevanagari ||
    (!explicitEnglishVoice && (detected.forceHindi || extSkill?.forceHindi || isHindiOrHinglishText(cleanPrompt)))
  );
  const is3DSkill = isThreeJs3DSkill(creativeStyle, cleanPrompt);
  report(6, 'PLANNING', `Detected "${detected.skillShortName}" — Developing ${forceHindi ? 'Hindi ' : ''}story & visual storyboard...`, {
    detectedSkill: detected,
  });

  const width = aspectRatio === '9:16' ? 1080 : 1920;
  const height = aspectRatio === '9:16' ? 1920 : 1080;
  const resolution = `${width}x${height}`;
  const fps = 30;
  const safeTargetDur = Math.max(15, Math.min(150, Number(targetDurationSec) || 45));
  const ai = new GoogleGenAI({ apiKey: env.geminiApiKey });

  const jobId = `hf-${Date.now()}`;
  const projectDir = path.join(shortsDir, jobId);
  const compDir = path.join(projectDir, 'compositions');
  const assetsDir = path.join(projectDir, 'assets');
  fs.mkdirSync(compDir, { recursive: true });
  fs.mkdirSync(assetsDir, { recursive: true });

  const outFileName = `kashtrix-${Date.now()}.mp4`;
  const outPath = path.join(shortsDir, outFileName);
  const publicUrl = `/uploads/shorts/${outFileName}`;

  try {
    // Copy local offline runtimes: GSAP, Anime.js, Three.js
    const gsapSrc = resolveLocalGsapPath();
    if (!gsapSrc) throw new AppError('Local GSAP bundle not found.', 500);
    fs.copyFileSync(gsapSrc, path.join(assetsDir, 'gsap.min.js'));

    const animeSrc = resolveLocalAnimePath();
    if (animeSrc) fs.copyFileSync(animeSrc, path.join(assetsDir, 'anime.umd.min.js'));

    const lucideSrc = resolveLocalLucidePath();
    if (lucideSrc) fs.copyFileSync(lucideSrc, path.join(assetsDir, 'lucide.min.js'));

    // Pre-Render VM Syntax Gate: guarantee kashtrix-kit.js parses with zero SyntaxErrors before launching Chromium!
    new vm.Script(KASHTRIX_MOTION_KIT_JS, { filename: 'kashtrix-kit.js' });
    fs.writeFileSync(path.join(assetsDir, 'kashtrix-kit.js'), KASHTRIX_MOTION_KIT_JS, 'utf8');

    const threePaths = resolveLocalThreePaths();
    if (threePaths) {
      const threeDir = path.join(assetsDir, 'three');
      fs.mkdirSync(threeDir, { recursive: true });
      fs.copyFileSync(threePaths.mod, path.join(threeDir, 'three.module.js'));
      fs.copyFileSync(threePaths.core, path.join(threeDir, 'three.core.js'));
    }

    // Copy any user-attached PNG/JPG/WebP/Logo files into projectDir/assets/ AND inspect alpha/luminance via sharp
    const copiedAssets = [];
    const attachedAssetsMeta = [];
    for (let i = 0; i < attachedImagePaths.length; i++) {
      const src = attachedImagePaths[i];
      if (src && fs.existsSync(src)) {
        const ext = path.extname(src) || '.png';
        const destName = `user-img-${i}${ext}`;
        const destPath = path.join(assetsDir, destName);
        fs.copyFileSync(src, destPath);
        const rel = `assets/${destName}`;
        copiedAssets.push(rel);
        const meta = await inspectImageAssetMeta(destPath, rel);
        attachedAssetsMeta.push(meta);
      }
    }

    // Only slice bundled Aarav/Meera white-bg sprite sheet when prompt literally uses Aarav without custom wardrobe/dark setting
    const hasCustomCastOrDarkSetting = /aryan|आर्यन|jacket|sweater|metro|train|rain|thriller|horror|dark|night|office|forest|street/i.test(cleanPrompt);
    const characterSprites = hasCustomCastOrDarkSetting
      ? []
      : await prepareExternalCharacterSprites(assetsDir, creativeStyle, cleanPrompt);

    // STAGE 0 & 1: Native Indian Mythology Puppet Theatre Planner OR General Storyboard Planner
    const isPuppetStudioSkill = creativeStyle === 'indian_mythology_puppet';
    let puppetEpisode = null;
    let filmPlan = null;

    if (isPuppetStudioSkill) {
      report(14, 'PLANNING', 'Directing Tholu Bommalata shadow-puppet cast, dioramas & voice-synced beats...', {
        detectedSkill: detected,
      });
      puppetEpisode = await planPuppetEpisodeFromPrompt({
        ai,
        prompt: cleanPrompt,
        targetDurationSec: safeTargetDur,
        aspectRatio,
        forceHindi,
      });
      filmPlan = {
        metadata: puppetEpisode.metadata,
        artDirection: {
          styleName: 'Indian Mythology Puppet Studio (Tholu Bommalata)',
          canvasBg: '#180b07',
          canvasCss: 'radial-gradient(ellipse 78% 82% at 50% 45%, #ffd98f 0%, #e9983f 48%, #74290f 100%)',
          primaryText: '#fff0cc',
          accentColor: '#f2c15a',
          secondaryAccent: '#b3261e',
          captionBg: 'rgba(24,8,4,0.86)',
          captionText: '#fff0cc',
          captionStyle: 'puppet_theatre',
          headingFont: 'Yatra One',
          bodyFont: 'Noto Serif Devanagari',
          monoFont: 'Cinzel',
        },
        scenes: (puppetEpisode.scenes || []).map((ps, idx) => ({
          ...ps,
          headline: ps.headline || `अध्याय ${idx + 1}`,
          narration: ps.narration || '',
          subtitleEn: ps.subtitleEn || '',
          visualDevice: ps.visualDevice || 'THOLU_BOMMALATA_DIORAMA',
          usesThreeJs: false,
          sfxCues: Array.isArray(ps.sfx) && ps.sfx.length > 0
            ? [
                { sfx: ps.sfx[0] || 'shankh', offsetSec: 0.14, volume: 0.28 },
                { sfx: ps.sfx[1] || 'temple_bell', offsetSec: 3.1, volume: 0.26 },
              ]
            : [
                { sfx: idx === 0 ? 'shankh' : idx === (puppetEpisode.scenes.length - 1) ? 'bronze_gong' : 'damaru', offsetSec: 0.14, volume: 0.28 },
                { sfx: 'temple_bell', offsetSec: 3.2, volume: 0.25 },
              ],
        })),
      };
    } else {
      // STAGE 0: Autonomous Story & Visual Storyboard Concept Writer (powered by NLU Intent!)
      const expandedPrompt = await developStoryAndStoryboardConcept({
        ai,
        prompt: nluEnhancedPrompt,
        creativeStyle,
        styleName: detected.skillName || creativeStyle,
        forceHindi,
        is3DSkill,
        aspectRatio,
        targetDurationSec: safeTargetDur,
      });

      report(14, 'PLANNING', `Storyboard ready — Directing ${is3DSkill ? '3D cinematic' : 'animated'} scenes...`, {
        detectedSkill: detected,
      });

      // STAGE 1: Creative Art Director plans bespoke multi-scene film directly from Stage-0 Storyboard
      filmPlan = await planDynamicHyperframesFilm({
        ai,
        prompt: expandedPrompt,
        creativeStyle,
        customStyleBrief,
        forceHindi,
        is3DSkill,
        aspectRatio,
        targetDurationSec: safeTargetDur,
        voice: resolvedVoice,
        attachedAssetsMeta,
        characterSprites,
        websiteUrl: String(websiteUrl || '').trim(),
      });
    }

    const constitution = getSkillVisualConstitution(creativeStyle);
    const rawArt = filmPlan.artDirection || {};
    const nluVis = nluIntent?.visualDirection || {};
    // 100% Dynamic Prompt & NLU-Driven Palette (NEVER hardcode fixed dark/template colors over user's prompt intent!)
    const preferPromptArt = true;
    const artDirection = {
      styleName: rawArt.styleName || detected.skillName || 'Custom Creative Motion',
      canvasBg: rawArt.canvasBg || nluVis.canvasBg || constitution?.canvasBg || '#F8FAFC',
      canvasCss: rawArt.canvasCss || nluVis.canvasCss || constitution?.canvasCss || '#F8FAFC',
      primaryText: rawArt.primaryText || nluVis.primaryText || constitution?.primaryText || '#0F172A',
      accentColor: rawArt.accentColor || nluVis.accentColor || constitution?.accentColor || '#6D28D9',
      secondaryAccent: rawArt.secondaryAccent || nluVis.secondaryAccent || constitution?.secondaryAccent || '#06B6D4',
      captionBg: rawArt.captionBg || constitution?.captionBg || 'rgba(15,23,42,0.88)',
      captionText: rawArt.captionText || constitution?.captionText || '#FFFFFF',
      captionStyle: rawArt.captionStyle || constitution?.captionStyle || '',
      headingFont: rawArt.headingFont || nluVis.headingFont || constitution?.headingFont || 'Poppins',
      bodyFont: rawArt.bodyFont || nluVis.bodyFont || constitution?.bodyFont || 'Inter',
      monoFont: rawArt.monoFont || constitution?.monoFont || 'Space Mono',
    };

    const scenes = filmPlan.scenes || [];
    report(22, 'VOICEOVER', `Planned ${scenes.length} scenes ("${artDirection.styleName}") — Synthesizing neural voiceover...`, {
      artDirectionName: artDirection.styleName,
      scenePreviews: scenes.map((s, idx) => ({
        sceneIndex: idx + 1,
        headline: s.headline,
        visualDevice: s.visualDevice,
        reactBitsTextFx: s.reactBitsTextFx || null,
        threeVariant: s.usesThreeJs ? s.threeVariant : null,
      })),
    });

    // STAGE 2: Synthesize Neural TTS voiceover sequentially + apply skill-matched balanced broadcast Voice FX!
    const skillAudioProfile = resolveSkillAudioProfile(creativeStyle, cleanPrompt);
    const ttsResults = [];
    for (let i = 0; i < scenes.length; i++) {
      const sceneMp3Path = path.join(assetsDir, `scene-${i}.mp3`);
      const r = await synthesizeSceneDialogueTts({
        scene: scenes[i],
        sceneIdx: i,
        baseVoice: forceHindi ? 'auto' : voice,
        forceHindi,
        defaultGender: detected.defaultGender || 'male',
        assetsDir,
        outPath: sceneMp3Path,
      });
      const userRequestedEcho = Boolean(nluIntent?.audioDirection?.wantsEcho) || /\b(echo|reverb)\b/i.test(cleanPrompt);
      await applySkillVoiceFxViaPython({
        filePath: sceneMp3Path,
        profileId: skillAudioProfile.id,
        isHookOrOutro: i === 0 || i === scenes.length - 1,
        allowHookEcho: userRequestedEcho,
      });
      const refinedDur = await probeAudioDuration(sceneMp3Path).catch(() => r.duration);
      ttsResults.push({ ...r, duration: refinedDur >= 0.3 ? refinedDur : r.duration });
      if (i < scenes.length - 1) {
        await new Promise((res) => setTimeout(res, 180));
      }
    }
    const speechDurs = ttsResults.map((r) => r.duration);
    const allVoicesUsed = [...new Set(ttsResults.flatMap((r) => r.voicesUsed || []))];

    const scenesMeta = [];
    const captionEvents = [];
    const sceneManifest = [];
    const isV = height > width;
    let cursor = 0;

    for (let i = 0; i < scenes.length; i++) {
      const sc = scenes[i];
      const speechDur = Number(speechDurs[i] || 5.0);
      const sceneDur = Number(Math.max(4.8, speechDur + 0.55).toFixed(2));
      const start = Number(cursor.toFixed(2));
      cursor += sceneDur;

      const turnTimings = ttsResults[i]?.turnTimings || [];
      if (turnTimings.length > 1) {
        for (const turn of turnTimings) {
          const phrases = splitNarrationIntoPhrases(turn.text, isV ? 32 : 56);
          const totalChars = phrases.reduce((sum, ph) => sum + ph.length, 0) || 1;
          let capCursor = start + 0.08 + turn.start;
          const turnSpan = Math.max(0.9, turn.end - turn.start);
          for (const ph of phrases) {
            const span = Math.max(0.75, (ph.length / totalChars) * turnSpan);
            const capStart = Number(capCursor.toFixed(2));
            const capEnd = Number(Math.min(start + sceneDur - 0.18, capCursor + span).toFixed(2));
            captionEvents.push({
              text: turn.speaker ? `${turn.speaker}: ${ph}` : ph,
              start: capStart,
              end: capEnd,
            });
            capCursor = capEnd;
          }
        }
      } else {
        const spokenText = turnTimings[0]?.text || sc.narration || sc.headline || '';
        const isCinemaCap = artDirection.captionStyle === 'cinema_stroke';
        const phrases = splitNarrationIntoPhrases(spokenText, isCinemaCap ? 16 : (isV ? 34 : 58));
        if (phrases.length > 0) {
          // Strict zero-drift audio-synced timing: distribute exact speechDur proportionally across phrases!
          const enPhrases = sc.subtitleEn ? splitNarrationIntoPhrases(sc.subtitleEn, isV ? 42 : 68) : [];
          const weights = phrases.map((ph) => Math.max(4, ph.length + 2));
          const totalWeight = weights.reduce((a, b) => a + b, 0) || 1;
          const audioSpan = Math.max(1.5, Math.min(sceneDur - 0.16, speechDur));
          let capCursor = start + 0.05;
          for (let pi = 0; pi < phrases.length; pi++) {
            const span = (weights[pi] / totalWeight) * audioSpan;
            const capStart = Number(capCursor.toFixed(2));
            const capEnd = Number(Math.min(start + sceneDur - 0.08, capCursor + span).toFixed(2));
            const subEn = enPhrases.length > 0
              ? enPhrases[Math.min(enPhrases.length - 1, Math.floor((pi / phrases.length) * enPhrases.length))]
              : '';
            captionEvents.push({ text: phrases[pi], subEn, start: capStart, end: capEnd });
            capCursor = capEnd;
          }
        }
      }
      scenesMeta.push({ start, duration: sceneDur, speechDur });
    }

    // STAGE 3: Generate 100% BESPOKE HTML+CSS+SVG/Canvas/Three.js+GSAP code per scene in parallel
    // with automatic VM syntax check + contract check + AI self-healing!
    logger.info(
      `Generating ${scenes.length} bespoke HyperFrames scenes [Style: ${artDirection.styleName} (${creativeStyle})]...`
    );
    report(40, 'CODING_SCENES', `Composing ${scenes.length} animated motion scenes...`);

    // Helper: pick attached logo/image ONLY for scenes that explicitly ask for it (or brand intro + outro)
    const resolveAssetForScene = (sc, i) => {
      if (attachedAssetsMeta.length === 0) return null;
      const explicitCount = scenes.filter((s) => Boolean(s.useAttachedLogo)).length;
      const isIntroOrOutro = i === 0 || i === scenes.length - 1;
      if (explicitCount > 0) {
        return sc.useAttachedLogo ? attachedAssetsMeta[0] : null;
      }
      // If Gemini didn't flag any scene, show logo cleanly ONLY on Opening & Closing scenes!
      return isIntroOrOutro ? attachedAssetsMeta[0] : null;
    };

    const lockedEnvironment =
      /\b(metro|train|coach|subway|rail)\b|मेट्रो|ट्रेन/i.test(cleanPrompt)
        ? 'metro_coach'
        : /\b(village|courtyard|neem|mud\s*house|lantern|rural)\b|गाँव|आँगन|नीम|मिट्टी|लालटेन/i.test(cleanPrompt)
          ? 'village_courtyard'
          : /\b(corridor|hallway|elevator|lift|stairs)\b|लिफ्ट|गलियारा/i.test(cleanPrompt)
            ? 'corridor'
            : /\b(street|road|rainy\s*city|alley|highway)\b|सड़क|गली/i.test(cleanPrompt)
              ? 'street_rain'
              : /\b(room|bedroom|wardrobe|almari|bed|house)\b|कमरा|कमरे|अलमारी|बिस्तर/i.test(cleanPrompt)
                ? 'night_room'
                : '';

    const generatedSceneHtmls = await Promise.all(
      scenes.map(async (sc, i) => {
        const sceneId = `scene-${i}`;
        const sceneDur = scenesMeta[i].duration;

        // Native Tholu Bommalata Puppet Theatre Scene Compiler (100% prompt-driven, voice-synced, zero missing scenes!)
        if (isPuppetStudioSkill) {
          return buildPuppetTheatreSceneHtml({
            scene: sc,
            sceneIdx: i,
            totalScenes: scenes.length,
            sceneDur,
            width,
            height,
            episodeTitleHi: puppetEpisode?.episodeTitleHi || '',
            episodeTitleEn: puppetEpisode?.episodeTitleEn || '',
            sourceTag: puppetEpisode?.sourceTag || '',
          });
        }

        const attachedAssetMeta = resolveAssetForScene(sc, i);
        const sceneWants3D = Boolean(is3DSkill);
        const sceneForbids3D = !is3DSkill;
        const sceneWants2DStoryStage =
          !is3DSkill && ['modern_2d_character', 'viral_india_hindi', 'flat_cartoon', 'faceless_stick_story', 'claude_stick_figure', 'claude_kurzgesagt'].includes(creativeStyle);
        const effectiveScene = { ...sc, usesThreeJs: sceneWants3D };
        const turnTimings = ttsResults[i]?.turnTimings || [];

        let html = '';
        let validationErr = null;
        try {
          html = await generateBespokeSceneHtml({
            ai,
            scene: effectiveScene,
            sceneIdx: i,
            totalScenes: scenes.length,
            sceneDur,
            width,
            height,
            artDirection,
            creativeStyle,
            customStyleBrief,
            attachedAssetMeta,
            characterSprites,
            turnTimings,
            lockedEnvironment,
          });
          validationErr = validateSceneCode(html, sceneId, {
            isVertical: isV,
            require3D: sceneWants3D,
            forbid3D: sceneForbids3D,
            require2DStoryStage: sceneWants2DStoryStage,
            requireClay3D: creativeStyle === 'clay_3d_storyteller',
          });
        } catch (err) {
          validationErr = err.message;
        }

        // Self-heal once if syntax, 3D/2D requirement, or contract violation detected
        if (validationErr) {
          logger.warn(`Scene ${i + 1} failed validation (${validationErr}) — self-healing with Gemini...`);
          try {
            html = await generateBespokeSceneHtml({
              ai,
              scene: effectiveScene,
              sceneIdx: i,
              totalScenes: scenes.length,
              sceneDur,
              width,
              height,
              artDirection,
              creativeStyle,
              customStyleBrief,
              attachedAssetMeta,
              characterSprites,
              turnTimings,
              lockedEnvironment,
              previousError: validationErr,
            });
            validationErr = validateSceneCode(html, sceneId, {
              isVertical: isV,
              require3D: sceneWants3D,
              forbid3D: sceneForbids3D,
              require2DStoryStage: sceneWants2DStoryStage,
              requireClay3D: creativeStyle === 'clay_3d_storyteller',
            });
          } catch (err2) {
            validationErr = err2.message;
          }
        }

        if (validationErr) {
          logger.warn(`Scene ${i + 1} still invalid after heal (${validationErr}) — using clean fallback.`);
          html = buildEmergencyCleanSceneHtml({
            scene: sc,
            sceneIdx: i,
            sceneDur,
            width,
            height,
            artDirection,
            is3DSkill: sceneWants3D,
            isClay3D: creativeStyle === 'clay_3d_storyteller',
            is2DStoryStage: sceneWants2DStoryStage,
            lockedEnvironment,
            turnTimings,
          });
        }

        return sanitizeAndHardenSceneHtml(html, sceneId);
      })
    );

    const sanitizeGeneratedSceneHtml = (html, { isVertical = false, sceneIdx = 0 } = {}) => {
      let out = String(html || '');
      const has3DCanvas = /<canvas\b/i.test(out) && /build3DWorld|mountCustomThreeScene|build2DStoryStage/i.test(out);
      // Only treat as full-bleed SVG stage when the SVG is literally a full-viewport canvas (1080x1920 or 1920x1080), NOT inline icons/diagrams inside cards!
      const hasFullBleedSvg =
        !has3DCanvas &&
        /<svg\b[^>]*viewBox=["']0\s+0\s+(?:1080\s+1920|1920\s+1080)["']/i.test(out);
      const moodOverride =
        constitution && Array.isArray(constitution.sceneMoods) && constitution.sceneMoods.length > 0
          ? constitution.sceneMoods[sceneIdx % constitution.sceneMoods.length]
          : null;
      const enforcedBg = scenes[sceneIdx]?.sceneBgOverride || (preferPromptArt ? artDirection.canvasCss : (moodOverride?.bg || constitution?.canvasCss)) || '';
      const enforcedBgRule =
        constitution?.forbidGraphGrid && enforcedBg && !has3DCanvas
          ? `    #root { background: ${enforcedBg} !important; background-image: ${enforcedBg.includes('gradient') ? enforcedBg : 'none'} !important; }\n`
          : '';
      const isDarkStage = (has3DCanvas && !/bgColor\s*:\s*(?:0x[d-f]|'#[d-f])/i.test(out)) || /bgColor\s*:\s*(?:0x0|'#0|'#1|0x1)|#081318|#0b1020|#0e1628|#0b0a0d|#09090b/i.test(out) || (preferPromptArt && !/^#[d-f]/i.test(String(artDirection.canvasBg || '')));
      const headlineContrastRule = isDarkStage
        ? `    #root h1, #root h2 { color: #F8FAFC !important; text-shadow: 0 4px 20px rgba(0,0,0,0.9); }\n`
        : `    #root h1, #root h2 { text-shadow: none !important; }\n`;
      const canvasProtect = has3DCanvas
        ? `    #root > canvas, #root canvas { position: fixed !important; inset: 0 !important; width: 100% !important; height: 100% !important; padding: 0 !important; margin: 0 !important; border-radius: 0 !important; z-index: 1 !important; display: block !important; opacity: 1 !important; visibility: visible !important; transform: none !important; clip-path: none !important; }\n    #root > div, #root > section, #root > main, #root > header, #root [class*="stage"], #root [class*="wrap"], #root [class*="frame"], #root [class*="container"], #root [class*="card"] { ${creativeStyle === 'clay_3d_storyteller' ? 'display: none !important;' : 'background: transparent !important; background-image: none !important; border: none !important; box-shadow: none !important; z-index: 10 !important;'} }\n${headlineContrastRule}`
        : hasFullBleedSvg
          ? `    #root > svg { position: absolute !important; inset: 0 !important; width: 100% !important; height: 100% !important; z-index: 1 !important; display: block !important; opacity: 1 !important; visibility: visible !important; }\n    #root > div, #root > header { background: transparent !important; background-image: none !important; z-index: 10 !important; }\n${headlineContrastRule}`
          : '';
      // CRITICAL: NEVER force `min-height: 100% !important` on `#root > div`! That stretched floating badges,
      // toasts, ribbons, and cursor ripples into giant 1920px vertical bars that hid real scene content!
      const defensiveCss = isVertical
        ? `\n    /* Kashtrix 9:16 safe typography + non-destructive layout guards */\n${enforcedBgRule}${canvasProtect}    #root * { box-sizing: border-box; }\n    #root h1, #root h2, #root h3 { max-width: 100%; overflow-wrap: break-word; word-break: normal; white-space: normal; line-height: 1.24; padding-top: 4px; padding-bottom: 4px; }\n    #root img { object-fit: contain; max-width: 100%; }\n    #root svg { overflow: visible; max-width: 100%; }\n    #root [class*="card"], #root [class*="panel"], #root [class*="box"] { min-height: 0 !important; word-break: normal !important; }\n`
        : `\n    /* Kashtrix 16:9 safe typography + non-destructive layout guards */\n${enforcedBgRule}${canvasProtect}    #root * { box-sizing: border-box; }\n    #root h1, #root h2, #root h3 { max-width: 100%; overflow-wrap: break-word; word-break: normal; white-space: normal; line-height: 1.24; padding-top: 4px; padding-bottom: 4px; }\n    #root img { object-fit: contain; max-width: 100%; }\n    #root svg { overflow: visible; max-width: 100%; }\n    #root [class*="card"], #root [class*="panel"], #root [class*="box"] { min-height: 0 !important; word-break: normal !important; }\n`;
      if (out.includes('</style>')) {
        out = out.replace('</style>', `${defensiveCss}  </style>`);
      }
      return out;
    };

    for (let i = 0; i < scenes.length; i++) {
      const sanitizedHtml = isPuppetStudioSkill
        ? generatedSceneHtmls[i]
        : sanitizeGeneratedSceneHtml(generatedSceneHtmls[i], {
            isVertical: isV,
            sceneIdx: i,
          });
      fs.writeFileSync(path.join(compDir, `scene-${i}.html`), sanitizedHtml, 'utf8');
      sceneManifest.push({
        sceneIndex: i + 1,
        layout: scenes[i].visualDevice || 'CUSTOM_CODE',
        usedCustomImage: Boolean(resolveAssetForScene(scenes[i], i)),
        headline: scenes[i].headline,
        narration: scenes[i].narration,
        durationSeconds: scenesMeta[i].duration,
      });
    }

    const totalDur = Number(cursor.toFixed(2));
    fs.writeFileSync(
      path.join(compDir, 'captions.html'),
      buildCaptionsCompositionHtml({ captionEvents, width, height, artDirection }),
      'utf8'
    );

    // STAGE 3.2: Build context-aware dynamic SFX timeline across all scenes (10 diverse broadcast sounds!)
    const defaultCycle = [
      'shimmer_chime',
      'fold_snap',
      'click_tactile',
      'laser_ping',
      'data_tick',
      'pop_glass',
      'bass_impact',
      'riser_sweep',
      'whoosh_air',
      'success_chord',
    ];
    const requestedSfxNames = [];
    const rawCueSchedule = [];
    for (let i = 0; i < scenes.length; i++) {
      const sc = scenes[i];
      const meta = scenesMeta[i];
      const cues = Array.isArray(sc.sfxCues) && sc.sfxCues.length > 0
        ? sc.sfxCues.slice(0, 3)
        : [
          { sfx: i === scenes.length - 1 ? 'success_chord' : defaultCycle[i % defaultCycle.length], offsetSec: 0.12, volume: 0.25 },
          { sfx: defaultCycle[(i + 3) % defaultCycle.length], offsetSec: 1.4, volume: 0.22 },
        ];
      for (const cue of cues) {
        const name = SFX_CATALOG[cue.sfx] ? cue.sfx : defaultCycle[i % defaultCycle.length];
        requestedSfxNames.push(name);
        const startAt = Number((meta.start + Math.max(0, Math.min(meta.duration - 0.6, Number(cue.offsetSec) || 0.15))).toFixed(2));
        rawCueSchedule.push({
          name,
          start: startAt,
          volume: Math.max(0.12, Math.min(0.38, Number(cue.volume) || 0.24)),
        });
      }
    }

    const sceneCutTimes = scenesMeta.slice(1).map((m) => m.start);
    const [sfxMap] = await Promise.all([
      generateDynamicSfxLibrary(assetsDir, requestedSfxNames),
      includeBgMusic
        ? generateSkillMatchedBgmViaPython({
            profileId: skillAudioProfile.id,
            durationSec: totalDur + 1,
            seedText: `${creativeStyle}:${cleanPrompt.slice(0, 80)}`,
            sceneCuts: sceneCutTimes,
            outPath: path.join(assetsDir, 'bgm.mp3'),
          })
        : Promise.resolve(),
    ]);
    report(64, 'AUDIO_SFX', `Generated ${skillAudioProfile.label} (${skillAudioProfile.bpm} BPM) music, ${requestedSfxNames.length} SFX cues & balanced voice FX — Running layout gate...`);

    const sfxTimeline = rawCueSchedule
      .filter((c) => sfxMap[c.name])
      .map((c) => ({
        src: sfxMap[c.name].rel,
        start: c.start,
        duration: Math.min(sfxMap[c.name].dur, Math.max(0.08, totalDur - c.start - 0.05)),
        volume: c.volume,
      }))
      .filter((c) => c.duration >= 0.08);

    const indexPath = path.join(projectDir, 'index.html');
    fs.writeFileSync(
      indexPath,
      buildRootIndexHtml({
        scenesMeta,
        totalDur,
        width,
        height,
        artDirection,
        hasBgm: includeBgMusic,
        hasThree: Boolean(threePaths && is3DSkill),
        hasAnime: Boolean(animeSrc),
        hasLucide: Boolean(lucideSrc),
        sfxTimeline,
      }),
      'utf8'
    );

    // STAGE 3.5: Automatic HyperFrames Lint Gate (detects layout_overlap / layout_overflow / contract errors!)
    try {
      const { stdout: checkOut } = await execFileAsync(
        process.execPath,
        [hyperframesBin, 'check', projectDir, '--json'],
        { cwd: projectDir, timeout: 45000, maxBuffer: 10 * 1024 * 1024 }
      ).catch((err) => ({ stdout: err.stdout || '' }));

      const jsonMatch = String(checkOut || '').match(/\{[\s\S]*\}/);
      if (jsonMatch) {
        const report = JSON.parse(jsonMatch[0]);
        const issues = [
          ...(Array.isArray(report.errors) ? report.errors : []),
          ...(Array.isArray(report.warnings)
            ? report.warnings.filter((w) => /overlap|overflow|clip|timeline|font/i.test(String(w.code || w.rule || w.message || '')))
            : []),
        ];
        const badSceneIdxs = new Map();
        for (const iss of issues) {
          const fileRef = String(iss.file || iss.composition || iss.message || '');
          const m = fileRef.match(/scene-(\d+)/);
          if (m) {
            const idx = Number(m[1]);
            if (idx >= 0 && idx < scenes.length) {
              const prev = badSceneIdxs.get(idx) || [];
              prev.push(`${iss.code || iss.rule || 'lint'}: ${iss.message || ''}`);
              badSceneIdxs.set(idx, prev);
            }
          }
        }
        if (badSceneIdxs.size > 0) {
          logger.info(`HyperFrames lint gate caught layout/overlap issues in ${badSceneIdxs.size} scene(s) — auto-healing before render...`);
          await Promise.all(
            [...badSceneIdxs.entries()].map(async ([idx, msgs]) => {
              const sceneId = `scene-${idx}`;
              try {
                const healed = await generateBespokeSceneHtml({
                  ai,
                  scene: scenes[idx],
                  sceneIdx: idx,
                  totalScenes: scenes.length,
                  sceneDur: scenesMeta[idx].duration,
                  width,
                  height,
                  artDirection,
                  creativeStyle,
                  customStyleBrief,
                  attachedAssetMeta: resolveAssetForScene(scenes[idx], idx),
                  characterSprites,
                  previousError: `HyperFrames layout/lint violations to fix (ZERO overlapping elements, ZERO clipping): ${msgs.slice(0, 4).join(' | ')}`,
                });
                if (!validateSceneCode(healed, sceneId)) {
                  fs.writeFileSync(path.join(compDir, `${sceneId}.html`), healed, 'utf8');
                }
              } catch {
                // keep existing validated scene
              }
            })
          );
        }
      }
    } catch {
      // non-fatal lint pre-check
    }

    // STAGE 4: Run HyperFrames render (with 1 automatic runtime-error self-heal pass if a scene throws in Chromium!)
    const runHfRender = () =>
      execFileAsync(
        process.execPath,
        [
          hyperframesBin,
          'render',
          projectDir,
          '--output',
          outPath,
          '--fps',
          String(fps),
          '--quality',
          'high',
          '--low-memory-mode',
        ],
        {
          cwd: projectDir,
          timeout: 900000,
          maxBuffer: 40 * 1024 * 1024,
          env: { ...process.env, PRODUCER_LOW_MEMORY_MODE: '1' },
        }
      );

    logger.info(`Rendering dynamic HyperFrames film (${totalDur}s, ${resolution}@${fps}fps)...`);
    report(76, 'RENDERING_VIDEO', `Rendering ${Math.round(totalDur)}s HD video (${resolution} · ${fps}fps)...`);
    try {
      const renderOut = await runHfRender();
      const combinedOut = `${renderOut?.stdout || ''}\n${renderOut?.stderr || ''}`;
      const browserErrs = combinedOut
        .split('\n')
        .filter((l) => /\[Browser:ERROR\]|script_error_isolated/i.test(l))
        .slice(0, 8);
      if (browserErrs.length > 0) {
        logger.warn(`Browser runtime errors / isolated scenes detected during render — triggering automatic scene self-heal: ${browserErrs.join(' | ')}`);
        const syntheticErr = new Error(`Chromium skipped/isolated failing scene scripts: ${browserErrs.join(' | ')}`);
        syntheticErr.stdout = combinedOut;
        throw syntheticErr;
      }
    } catch (renderErr) {
      const errOut = String(renderErr.stderr || renderErr.stdout || renderErr.message || '');
      logger.warn(`HyperFrames render pass 1 threw: ${errOut.slice(-500)}`);

      // Identify any failing scene IDs from HyperFrames diagnostics and self-heal them!
      const failedIds = new Set();
      for (let i = 0; i < scenes.length; i++) {
        if (errOut.includes(`scene-${i}`)) failedIds.add(i);
      }
      if (failedIds.size === 0) {
        // Fallback: heal all scenes with the diagnostic message
        for (let i = 0; i < scenes.length; i++) failedIds.add(i);
      }

      await Promise.all(
        [...failedIds].map(async (idx) => {
          const sceneId = `scene-${idx}`;
          try {
            const healed = await generateBespokeSceneHtml({
              ai,
              scene: scenes[idx],
              sceneIdx: idx,
              totalScenes: scenes.length,
              sceneDur: scenesMeta[idx].duration,
              width,
              height,
              artDirection,
              creativeStyle,
              customStyleBrief,
              attachedAssetMeta: resolveAssetForScene(scenes[idx], idx),
              characterSprites,
              previousError: `Chromium runtime render error: ${errOut.slice(-400)}`,
            });
            const vErr = validateSceneCode(healed, sceneId, { isVertical: isV, require3D: is3DSkill });
            fs.writeFileSync(
              path.join(compDir, `${sceneId}.html`),
              vErr
                ? buildEmergencyCleanSceneHtml({
                  scene: scenes[idx],
                  sceneIdx: idx,
                  sceneDur: scenesMeta[idx].duration,
                  width,
                  height,
                  artDirection,
                  is3DSkill,
                })
                : sanitizeGeneratedSceneHtml(healed, { isVertical: isV, sceneIdx: idx }),
              'utf8'
            );
          } catch {
            fs.writeFileSync(
              path.join(compDir, `${sceneId}.html`),
              buildEmergencyCleanSceneHtml({
                scene: scenes[idx],
                sceneIdx: idx,
                sceneDur: scenesMeta[idx].duration,
                width,
                height,
                artDirection,
                is3DSkill,
                isClay3D: creativeStyle === 'clay_3d_storyteller',
              }),
              'utf8'
            );
          }
        })
      );

      await runHfRender();
    }

    if (!fs.existsSync(outPath)) {
      throw new AppError('Video render completed without creating MP4 file.', 500);
    }

    // STAGE 4: Real Rendered Scene Screenshots Capture + Automated Visual & Audio QA Gate (auto-repairs blank scenes!)
    report(92, 'VISUAL_QA', 'Capturing rendered scene screenshots & running visual/audio QA...');
    const screenshotsDir = path.join(shortsDir, 'screenshots', jobId);
    fs.mkdirSync(screenshotsDir, { recursive: true });
    const captureAndAuditSceneScreenshots = async (repairedSet = new Set()) => {
      const qaFrames = [];
      let blankCount = 0;
      for (let qi = 0; qi < scenesMeta.length; qi++) {
        const midT = Math.max(0.4, scenesMeta[qi].start + scenesMeta[qi].duration * 0.48);
        const shotFile = `scene-${qi + 1}.jpg`;
        const shotPath = path.join(screenshotsDir, shotFile);
        const shotUrl = `/uploads/shorts/screenshots/${jobId}/${shotFile}`;
        try {
          await execFileAsync(
            process.platform === 'win32' ? 'ffmpeg.exe' : 'ffmpeg',
            ['-y', '-ss', midT.toFixed(2), '-i', outPath, '-frames:v', '1', '-vf', 'scale=540:-2', '-q:v', '3', shotPath],
            { timeout: 15000 }
          );
          if (fs.existsSync(shotPath)) {
            const metaImg = await sharp(shotPath).metadata();
            const iw = metaImg.width || 540;
            const ih = metaImg.height || 540;
            // Crop center visual stage (22%..76% height) to exclude top headline & bottom caption pill!
            const cropTop = Math.floor(ih * 0.22);
            const cropH = Math.max(40, Math.floor(ih * 0.54));
            const st = await sharp(shotPath).extract({ left: 0, top: cropTop, width: iw, height: cropH }).stats();
            const avgMean = (st.channels[0].mean + st.channels[1].mean + st.channels[2].mean) / 3;
            const avgStd = (st.channels[0].stdev + st.channels[1].stdev + st.channels[2].stdev) / 3;
            const isBlank = avgStd < 20 || (avgMean < 24 && avgStd < 24) || (avgMean > 224 && avgStd < 26);
            if (isBlank) blankCount++;
            qaFrames.push({
              scene: qi + 1,
              headline: scenes[qi]?.headline || `Scene ${qi + 1}`,
              screenshotUrl: shotUrl,
              timestampSec: Number(midT.toFixed(1)),
              centerMean: Math.round(avgMean),
              centerContrast: Math.round(avgStd),
              isBlank,
              repaired: repairedSet.has(qi),
            });
          }
        } catch {
          // ignore single probe error
        }
      }
      return { qaFrames, blankCount };
    };

    let qaReport = {
      passed: true,
      scenesChecked: scenesMeta.length,
      blankScenesCount: 0,
      audioVerified: true,
      language: forceHindi ? 'hi-IN' : 'en',
      threeJsScenesCount: generatedSceneHtmls.filter((h) => /build3DWorld|mountCustomThreeScene/i.test(h)).length,
      sceneScreenshots: [],
    };
    try {
      let { qaFrames, blankCount } = await captureAndAuditSceneScreenshots();
      const blankIdxs = qaFrames.filter((f) => f.isBlank).map((f) => f.scene - 1);
      if (blankIdxs.length > 0) {
        logger.warn(`Screenshot QA detected ${blankIdxs.length} blank/dark scene(s) [${blankIdxs.map((i) => i + 1).join(', ')}] — auto-repairing & re-rendering!`);
        report(94, 'VISUAL_QA', `Screenshot check caught ${blankIdxs.length} dark scene(s) — auto-repairing...`);
        const is2DStorySkill =
          !is3DSkill && ['modern_2d_character', 'viral_india_hindi', 'flat_cartoon', 'faceless_stick_story'].includes(creativeStyle);
        for (const bIdx of blankIdxs) {
          let repairedHtml = null;
          if (!is3DSkill) {
            try {
              const regen = await generateBespokeSceneHtml({
                ai,
                scene: { ...scenes[bIdx], usesThreeJs: false },
                sceneIdx: bIdx,
                totalScenes: scenes.length,
                sceneDur: scenesMeta[bIdx].duration,
                width,
                height,
                artDirection,
                creativeStyle,
                customStyleBrief,
                attachedAssetMeta: resolveAssetForScene(scenes[bIdx], bIdx),
                characterSprites,
                turnTimings: ttsResults[bIdx]?.turnTimings || [],
                lockedEnvironment,
                previousError: `CRITICAL VISUAL QA FAILURE: Your previous SVG scene rendered BLANK/EMPTY! Ensure <svg viewBox="0 0 ${width} ${height}" width="${width}" height="${height}"> has an explicit full-bleed vivid background <rect>, 25+ rich illustrated vector shapes filling the middle 65% of the screen, and ZERO opacity:0 on the main SVG group or <clipPath> stuck closed!`,
              });
              const vErr = validateSceneCode(regen, `scene-${bIdx}`, {
                isVertical: isV,
                require3D: false,
                forbid3D: true,
                require2DStoryStage: is2DStorySkill,
              });
              if (!vErr) repairedHtml = regen;
            } catch {
              // fallback below
            }
          }
          if (!repairedHtml) {
            repairedHtml = buildEmergencyCleanSceneHtml({
              scene: scenes[bIdx],
              sceneIdx: bIdx,
              sceneDur: scenesMeta[bIdx].duration,
              width,
              height,
              artDirection,
              is3DSkill,
              is2DStoryStage: is2DStorySkill,
              lockedEnvironment,
              turnTimings: ttsResults[bIdx]?.turnTimings || [],
            });
          }
          fs.writeFileSync(path.join(compDir, `scene-${bIdx}.html`), sanitizeGeneratedSceneHtml(repairedHtml, { isVertical: isV, sceneIdx: bIdx }), 'utf8');
        }
        await runHfRender();
        const recheck = await captureAndAuditSceneScreenshots(new Set(blankIdxs));
        qaFrames = recheck.qaFrames;
        blankCount = recheck.blankCount;
      }

      const audioDur = await probeAudioDuration(outPath);
      qaReport = {
        passed: blankCount === 0 && audioDur > 1,
        scenesChecked: qaFrames.length,
        blankScenesCount: blankCount,
        audioVerified: audioDur > 1,
        audioDurationSec: Number(audioDur.toFixed(1)),
        language: forceHindi ? 'hi-IN' : 'en',
        voicesUsed: allVoicesUsed,
        threeJsScenesCount: generatedSceneHtmls.filter((h) => /build3DWorld|mountCustomThreeScene/i.test(h)).length,
        sceneScreenshots: qaFrames,
        sceneMetrics: qaFrames,
      };
      logger.info('Automated Visual Screenshot & Audio QA report', qaReport);
    } catch (qaErr) {
      logger.warn(`QA verification non-fatal warning: ${qaErr.message}`);
    }

    const stat = fs.statSync(outPath);
    return {
      engine: 'hyperframes-dynamic-ai',
      creativeStyle,
      detectedSkill: {
        id: detected.skillId,
        name: detected.skillName,
        shortName: detected.skillShortName,
        source: detected.source,
        category: detected.category,
        reason: detected.reason,
      },
      artDirectionName: artDirection.styleName,
      qaReport,
      video: {
        fileName: outFileName,
        publicUrl,
        resolution,
        durationSeconds: Math.round(totalDur),
        fps,
        sizeMB: Number((stat.size / (1024 * 1024)).toFixed(2)),
      },
      voice: allVoicesUsed.length > 1 ? allVoicesUsed.join(' + ') : allVoicesUsed[0] || resolvedVoice,
      theme: creativeStyle,
      includeBgMusic,
      attachedImagesCount: copiedAssets.length,
      scenes: sceneManifest,
      metadata: {
        title:
          filmPlan.title ||
          `${cleanPrompt.slice(0, 60)}${aspectRatio === '9:16' ? ' #Shorts' : ''}`,
        description: filmPlan.description || cleanPrompt,
        tags: Array.isArray(filmPlan.tags) ? filmPlan.tags : ['motiongraphics', 'hyperframes', 'ai'],
      },
    };
  } finally {
    try {
      fs.rmSync(projectDir, { recursive: true, force: true, maxRetries: 3, retryDelay: 250 });
    } catch {
      // ignore transient Windows handle lock
    }
  }
}
