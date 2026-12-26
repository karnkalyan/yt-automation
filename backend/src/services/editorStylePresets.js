/**
 * Reference-Informed Cinematic Video Editing Style Presets
 * Learned from frame-by-frame study of high-craft Indian cinema, Matrix Films PiP teasers,
 * HIM Studio highlights, Khanna Photography mattes, Venus Photography B&W/double-exposure cuts,
 * and modern beat-synced reels.
 *
 * IMPORTANT: These are NOT fixed timelines or hardcoded clip lists!
 * Each preset defines dynamic editing grammar that adapts to ANY uploaded footage,
 * ANY music track's real librosa BPM / beats / drops / energy sections, and ANY prompt.
 */

export const EDITOR_STYLE_PRESETS = [
  {
    id: 'cinematic_wedding_montage',
    label: 'Cinematic Wedding',
    shortDesc: 'Slow-mo calm, drop speed-ramps, PiP windows, screen double-exposure, warm & B&W',
    badge: 'Ref-Inspired',
    defaultPromptHint:
      'Build a full-length cinematic montage synced to the music beats and drops: slow-mo calm intros, fast-slow-fast speed ramps on beat drops, floating PiP & split-screen frames, dreamy double-exposure overlays, warm film + B&W emotional shifts, gentle framing (no cropped faces), contextual SFX.',
    baseLut: 'warm_film',
    altLut: 'cinematic',
    lutIntensity: 0.56,
    bwProbability: 0.14,
    pipFrequency: 0.22,
    doubleExposureFreq: 0.16,
    matteFrameFreq: 0.12,
    speedRampOnDrop: true,
    speedRampIntensity: 'cinematic', // 1.75x -> 0.52x -> 1.65x
    calmSpeedRange: [0.68, 0.84],
    grooveSpeedRange: [0.88, 1.04],
    buildSpeedRange: [1.05, 1.32],
    dropClipBeats: [2, 3], // 2-3 beats per rapid drop cut
    grooveClipBeats: [8, 12],
    calmClipBeats: [12, 16],
    calmTransitions: ['cross_dissolve', 'dip_black'],
    grooveTransitions: ['cross_dissolve', 'slide', 'wipe'],
    dropTransitions: ['zoom_blur', 'flash', 'whip_pan', 'cross_dissolve'],
    maxKenBurnsScale: 105, // Gentle — NEVER crop faces!
    allowTextByDefault: false,
  },
  {
    id: 'beat_synced_reel',
    label: 'Beat-Synced Fast',
    shortDesc: 'Aggressive drop speed ramps, rapid 1–2 beat cuts, whip-pans & flash hits',
    badge: 'High Energy',
    defaultPromptHint:
      'Create an energetic beat-synced montage snapping every cut directly to real musical downbeats with very fast-slow-fast speed ramps on drops, flash/whip-pan/zoom-blur transitions, PiP bursts, vibrant contrast grading, and punchy impact/whoosh SFX.',
    baseLut: 'vibrant',
    altLut: 'teal_orange',
    lutIntensity: 0.62,
    bwProbability: 0.08,
    pipFrequency: 0.18,
    doubleExposureFreq: 0.12,
    matteFrameFreq: 0.06,
    speedRampOnDrop: true,
    speedRampIntensity: 'extreme', // 2.35x -> 0.45x -> 2.1x
    calmSpeedRange: [0.75, 0.92],
    grooveSpeedRange: [1.0, 1.2],
    buildSpeedRange: [1.2, 1.55],
    dropClipBeats: [1, 2],
    grooveClipBeats: [4, 6],
    calmClipBeats: [8, 12],
    calmTransitions: ['cross_dissolve', 'zoom_blur'],
    grooveTransitions: ['whip_pan', 'slide', 'zoom_blur'],
    dropTransitions: ['flash', 'whip_pan', 'zoom_blur', 'glitch'],
    maxKenBurnsScale: 107,
    allowTextByDefault: false,
  },
  {
    id: 'split_screen_pip',
    label: 'PiP & Double-Exp',
    shortDesc: 'Layered center PiP windows, dual split-screens, screen-blend ghost overlays',
    badge: 'Multi-Layer',
    defaultPromptHint:
      'Create a stylized multi-layer edit using frequent floating Picture-in-Picture (PiP) windows, side-by-side split-screens, dreamy screen-blend double-exposure overlays, warm vintage matte frames, and smooth beat-synced transitions with rich film color grading.',
    baseLut: 'moody',
    altLut: 'warm_film',
    lutIntensity: 0.58,
    bwProbability: 0.16,
    pipFrequency: 0.42,
    doubleExposureFreq: 0.28,
    matteFrameFreq: 0.22,
    speedRampOnDrop: true,
    speedRampIntensity: 'cinematic',
    calmSpeedRange: [0.7, 0.85],
    grooveSpeedRange: [0.88, 1.05],
    buildSpeedRange: [1.0, 1.28],
    dropClipBeats: [2, 4],
    grooveClipBeats: [6, 10],
    calmClipBeats: [10, 16],
    calmTransitions: ['cross_dissolve', 'dip_black'],
    grooveTransitions: ['wipe', 'slide', 'cross_dissolve'],
    dropTransitions: ['flash', 'zoom_blur', 'cross_dissolve'],
    maxKenBurnsScale: 104,
    allowTextByDefault: false,
  },
  {
    id: 'travel_film',
    label: 'Travel & Drone',
    shortDesc: 'Sweeping slow-mo aerials, teal-orange LUT, smooth dissolves & atmospheric risers',
    badge: 'Cinema',
    defaultPromptHint:
      'Build a sweeping cinematic travel & landscape film with slow-motion establishing aerials, teal-and-orange film color grading, subtle speed ramps on music swells, clean dissolves, and atmospheric transition SFX.',
    baseLut: 'teal_orange',
    altLut: 'cinematic',
    lutIntensity: 0.6,
    bwProbability: 0.05,
    pipFrequency: 0.08,
    doubleExposureFreq: 0.1,
    matteFrameFreq: 0.14,
    speedRampOnDrop: true,
    speedRampIntensity: 'gentle',
    calmSpeedRange: [0.6, 0.78],
    grooveSpeedRange: [0.82, 1.0],
    buildSpeedRange: [1.05, 1.3],
    dropClipBeats: [3, 4],
    grooveClipBeats: [8, 12],
    calmClipBeats: [12, 18],
    calmTransitions: ['cross_dissolve', 'dip_black'],
    grooveTransitions: ['cross_dissolve', 'wipe'],
    dropTransitions: ['zoom_blur', 'cross_dissolve', 'flash'],
    maxKenBurnsScale: 105,
    allowTextByDefault: false,
  },
  {
    id: 'luxury_bw_film',
    label: 'Noir B&W Film',
    shortDesc: 'High-contrast monochrome editorial blended with warm gold accents & poetic pacing',
    badge: 'Editorial',
    defaultPromptHint:
      'Edit in a timeless luxury monochrome noir film aesthetic: rich black-and-white contrast moments mixed with warm muted gold frames, poetic slow-motion curves on calm notes, subtle flashes on strong beats, matte borders, and delicate sound design.',
    baseLut: 'bw_noir',
    altLut: 'warm_film',
    lutIntensity: 0.85,
    bwProbability: 0.58,
    pipFrequency: 0.2,
    doubleExposureFreq: 0.2,
    matteFrameFreq: 0.24,
    speedRampOnDrop: true,
    speedRampIntensity: 'gentle',
    calmSpeedRange: [0.64, 0.8],
    grooveSpeedRange: [0.82, 0.98],
    buildSpeedRange: [1.0, 1.2],
    dropClipBeats: [3, 4],
    grooveClipBeats: [8, 12],
    calmClipBeats: [12, 18],
    calmTransitions: ['dip_black', 'cross_dissolve'],
    grooveTransitions: ['cross_dissolve', 'dip_black'],
    dropTransitions: ['flash', 'cross_dissolve', 'zoom_blur'],
    maxKenBurnsScale: 104,
    allowTextByDefault: false,
  },
  {
    id: 'lyric_story_match',
    label: 'Lyric-Story Match',
    shortDesc: 'Transcribes song lyrics & speech, matching every scene mood to what audio says',
    badge: 'Audio-Aware',
    defaultPromptHint:
      'Transcribe the audio track and match every video scene semantically to what is being sung or said (scenic on intro, portraits/smiles on romantic verses, dance/action on energetic choruses, B&W on emotional lines), with gentle slow-mo & drop speed ramps.',
    baseLut: 'warm_film',
    altLut: 'cinematic',
    lutIntensity: 0.54,
    bwProbability: 0.18,
    pipFrequency: 0.24,
    doubleExposureFreq: 0.18,
    matteFrameFreq: 0.12,
    speedRampOnDrop: true,
    speedRampIntensity: 'cinematic',
    calmSpeedRange: [0.68, 0.86],
    grooveSpeedRange: [0.88, 1.05],
    buildSpeedRange: [1.05, 1.32],
    dropClipBeats: [2, 3],
    grooveClipBeats: [6, 10],
    calmClipBeats: [10, 14],
    calmTransitions: ['cross_dissolve', 'dip_black'],
    grooveTransitions: ['cross_dissolve', 'slide'],
    dropTransitions: ['zoom_blur', 'flash', 'whip_pan'],
    maxKenBurnsScale: 105,
    allowTextByDefault: false,
  },
  {
    id: 'highlight_teaser_60s',
    label: 'Teaser 60s Cut',
    shortDesc: 'Punchy 60-second highlight trailer packed with best moments, drops & PiP flashes',
    badge: '60s Teaser',
    defaultPromptHint:
      'Cut a punchy 60-second cinematic teaser trailer highlighting the strongest drone, portrait, dance & finale moments synced to the song beats with rapid drop cuts, speed ramps, PiP bursts, flash hits & clean audio.',
    baseLut: 'cinematic',
    altLut: 'teal_orange',
    lutIntensity: 0.62,
    bwProbability: 0.12,
    pipFrequency: 0.34,
    doubleExposureFreq: 0.2,
    matteFrameFreq: 0.1,
    speedRampOnDrop: true,
    speedRampIntensity: 'extreme',
    calmSpeedRange: [0.72, 0.88],
    grooveSpeedRange: [0.95, 1.15],
    buildSpeedRange: [1.18, 1.48],
    dropClipBeats: [1, 2],
    grooveClipBeats: [4, 6],
    calmClipBeats: [6, 8],
    calmTransitions: ['cross_dissolve', 'dip_black'],
    grooveTransitions: ['whip_pan', 'slide', 'zoom_blur'],
    dropTransitions: ['flash', 'zoom_blur', 'whip_pan'],
    maxKenBurnsScale: 106,
    allowTextByDefault: false,
    targetDurationOverrideSec: 60,
  },
  {
    id: 'minimal_documentary',
    label: 'Clean Story',
    shortDesc: 'Silence-trimmed dialogue pacing, crisp natural color, subtle transitions & captions',
    badge: 'Talking Head',
    defaultPromptHint:
      'Tighten the edit cleanly by removing dead air and pauses while preserving natural speech, applying balanced subtle color correction, light cross-dissolves, and crisp synced word captions.',
    baseLut: 'cinematic',
    altLut: 'none',
    lutIntensity: 0.35,
    bwProbability: 0.0,
    pipFrequency: 0.0,
    doubleExposureFreq: 0.0,
    matteFrameFreq: 0.0,
    speedRampOnDrop: false,
    speedRampIntensity: 'none',
    calmSpeedRange: [1.0, 1.0],
    grooveSpeedRange: [1.0, 1.0],
    buildSpeedRange: [1.0, 1.0],
    dropClipBeats: [6, 8],
    grooveClipBeats: [8, 12],
    calmClipBeats: [10, 14],
    calmTransitions: ['none', 'cross_dissolve'],
    grooveTransitions: ['none', 'cross_dissolve'],
    dropTransitions: ['cross_dissolve', 'zoom_blur'],
    maxKenBurnsScale: 103,
    allowTextByDefault: true,
  },
];

export function resolveEditorStylePreset(stylePresetId = '', prompt = '') {
  if (stylePresetId) {
    const exact = EDITOR_STYLE_PRESETS.find((p) => p.id === stylePresetId);
    if (exact) return exact;
  }
  const low = String(prompt || '').toLowerCase();
  if (/wedding|shaadi|shadi|bride|groom|marriage|love\s*story|pre.?wedding/.test(low)) {
    return EDITOR_STYLE_PRESETS.find((p) => p.id === 'cinematic_wedding_montage');
  }
  if (/pip|split\s*screen|double\s*exposure|collage|overlay\s*style/.test(low)) {
    return EDITOR_STYLE_PRESETS.find((p) => p.id === 'split_screen_pip');
  }
  if (/fast\s*beat|hype|gym|fitness|party|club|very\s*fast|speed\s*ramp|rap|reel/.test(low)) {
    return EDITOR_STYLE_PRESETS.find((p) => p.id === 'beat_synced_reel');
  }
  if (/travel|drone|vlog|trip|mountain|aerial|nature|adventure/.test(low)) {
    return EDITOR_STYLE_PRESETS.find((p) => p.id === 'travel_film');
  }
  if (/noir|black\s*(?:and|&)\s*white|monochrome|\bbw\b|vintage\s*film/.test(low)) {
    return EDITOR_STYLE_PRESETS.find((p) => p.id === 'luxury_bw_film');
  }
  if (/podcast|interview|talking\s*head|tutorial|documentary|speech|silence/.test(low)) {
    return EDITOR_STYLE_PRESETS.find((p) => p.id === 'minimal_documentary');
  }
  if (/montage|highlight|song|music|beat|cinematic/.test(low)) {
    return EDITOR_STYLE_PRESETS.find((p) => p.id === 'cinematic_wedding_montage');
  }
  return EDITOR_STYLE_PRESETS.find((p) => p.id === 'minimal_documentary');
}

/**
 * Generates an enhanced, crystal-clear Director Brief from a user's rough prompt
 * + real analyzed audio BPM/drops + uploaded media summary + chosen reference style preset.
 */
export function buildEnhancedEditorPrompt({
  rawPrompt = '',
  preset = null,
  audioBeats = null,
  videoCount = 0,
  bgmName = '',
  intents = {},
}) {
  const chosen = preset || resolveEditorStylePreset('', rawPrompt);
  const lines = [];
  lines.push(`Style Direction: ${chosen.label} (${chosen.shortDesc}).`);
  if (bgmName) {
    const bpmStr = audioBeats?.bpm ? `${Math.round(audioBeats.bpm)} BPM` : 'auto-detected tempo';
    const dropsStr = Array.isArray(audioBeats?.dropTimes) && audioBeats.dropTimes.length
      ? `${audioBeats.dropTimes.length} major drop(s) at ${audioBeats.dropTimes.map((t) => `${Math.round(t)}s`).join(', ')}`
      : 'dynamic energy peaks';
    lines.push(`Audio-Driven Pacing: Sync full montage (${audioBeats?.durationSec ? `${Math.floor(audioBeats.durationSec / 60)}:${String(Math.round(audioBeats.durationSec % 60)).padStart(2, '0')}` : 'full song'}) to "${bgmName}" (${bpmStr}, ${dropsStr}).`);
  }
  lines.push(
    `Motion & Speed Curves: Use slow-mo (${chosen.calmSpeedRange[0]}x–${chosen.calmSpeedRange[1]}x) on calm/intro sections, rhythmic beat-snapped cuts on groove sections, and ${chosen.speedRampOnDrop ? `fast→slow→fast speed ramps (${chosen.speedRampIntensity}) on energy drops` : 'clean steady playback'}. Keep framing natural (no cropped faces).`
  );
  if (chosen.pipFrequency > 0 || chosen.doubleExposureFreq > 0) {
    lines.push(`Multi-Layer Compositing (Video 2): Mix floating Picture-in-Picture (PiP) windows, dual split-screens, screen-blend double-exposure overlays, editorial matte borders & subtle adjustment-layer grades.`);
  }
  lines.push(
    `Color & Transitions: Grade with ${chosen.baseLut} / ${chosen.altLut}${chosen.bwProbability > 0 ? ' + high-contrast Black & White emotional moments' : ''}; transition with ${chosen.dropTransitions.slice(0, 3).join(', ')} on high-energy hits and ${chosen.calmTransitions.join(', ')} on calm beats.`
  );
  if (intents.keepFirstVideoAudioOnly) {
    lines.push('Audio Rule: Keep original audio ONLY on the opening video clip; mute/detach audio on all subsequent video clips.');
  } else if (intents.muteAllVideos) {
    lines.push('Audio Rule: Mute original audio on all video clips.');
  }
  if (intents.removeTextOverlays) {
    lines.push('Graphics Rule: Do NOT add duplicate text/caption overlays on faces (keep Graphic 1 clean).');
  }
  if (videoCount > 0) {
    lines.push(`Footage Scope: Utilize all ${videoCount} uploaded video clip(s) seamlessly across the full audio arc.`);
  }
  if (rawPrompt && rawPrompt.trim()) {
    lines.push(`User Specific Notes: ${rawPrompt.trim()}`);
  }
  return lines.join('\n');
}
