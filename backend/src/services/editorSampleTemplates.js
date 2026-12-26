import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import { EDITOR_UPLOAD_DIR, ensureProceduralSfxFile, extractAudioWaveform } from './editorMediaService.js';

const TEMPLATES_ROOT = path.resolve(EDITOR_UPLOAD_DIR, '../editor-templates');

export const EDITOR_AE_TEMPLATES = [
  {
    id: 'kinetic_typography_ae',
    name: 'AE Kinetic Typography Commercial',
    badge: 'After Effects · Kinetic Type',
    aspectRatio: '16:9',
    width: 1280,
    height: 720,
    fps: 30,
    durationSec: 16,
    beatFile: 'audio/beat-kinetic.wav',
    beatTitle: 'Studio Kinetic Groove (120 BPM).wav',
    description:
      '4 real HyperFrames + GSAP motion scenes: asymmetric overprint clip-path ribbon, Botanical Pine animated Bento UI + live radial dial, mechanical Word-Slot Flip + live After Effects Speed-Graph Editor, and Ochre pill-morph lockup + 120 BPM studio beat.',
    palette: ['#F4F1EA', '#0A231C', '#0D0E12', '#E5A93B', '#E04F33'],
    scenes: [
      { file: 'scene_01.mp4', thumb: 'scene_01.jpg', name: '01 · Kinetic Overprint & Bezier Curve', duration: 4, transitionIn: 'none' },
      { file: 'scene_02.mp4', thumb: 'scene_02.jpg', name: '02 · Pine Bento UI & Radial Gauge', duration: 4, transitionIn: 'cross_dissolve' },
      { file: 'scene_03.mp4', thumb: 'scene_03.jpg', name: '03 · Word-Slot Flip & AE Graph Editor', duration: 4, transitionIn: 'whip_pan' },
      { file: 'scene_04.mp4', thumb: 'scene_04.jpg', name: '04 · Ochre Pill Morph & Hero Lockup', duration: 4, transitionIn: 'wipe' },
    ],
  },
  {
    id: 'swiss_editorial_ae',
    name: 'Zurich Swiss Grid Motion Film',
    badge: 'Swiss International · 12-Col Grid',
    aspectRatio: '16:9',
    width: 1280,
    height: 720,
    fps: 30,
    durationSec: 16,
    beatFile: 'audio/beat-swiss.wav',
    beatTitle: 'Zurich Motorik Marimba Pulse (120 BPM).wav',
    description:
      'Authentic Zurich International Typographic motion: 12-column architectural spread with off-grid red signal exception, 90° camera matrix rotation, red knife-cut deletion with live grid re-flow, and camera pull-out to a 3×3 wall of Swiss posters.',
    palette: ['#EAE9E5', '#FFFFFF', '#111111', '#E30613'],
    scenes: [
      { file: 'scene_01.mp4', thumb: 'scene_01.jpg', name: '01 · Modular Spread & Off-Grid Exception', duration: 4, transitionIn: 'none' },
      { file: 'scene_02.mp4', thumb: 'scene_02.jpg', name: '02 · 90° Matrix Camera Rotation', duration: 4, transitionIn: 'wipe' },
      { file: 'scene_03.mp4', thumb: 'scene_03.jpg', name: '03 · Red Knife-Cut & Grid Re-Flow', duration: 4, transitionIn: 'cross_dissolve' },
      { file: 'scene_04.mp4', thumb: 'scene_04.jpg', name: '04 · Pull-Out to 3×3 Wall of Posters', duration: 4, transitionIn: 'cross_dissolve' },
    ],
  },
  {
    id: 'tech_launch_ae',
    name: '3D Glass & Titanium Product Launch',
    badge: 'Three.js 3D WebGL · Dark-Field',
    aspectRatio: '16:9',
    width: 1280,
    height: 720,
    fps: 30,
    durationSec: 16,
    beatFile: 'audio/beat-glass3d.wav',
    beatTitle: 'Dark-Field Glass & 808 Launch Score.wav',
    description:
      'Real Three.js WebGL 3D PBR launch film: strip-light sweep across machined glass & brushed titanium rings, 40° diagonal 3D exploded view snapping shut on the beat, macro orbit with frosted-glass telemetry HUD, and caustic floor ripple finale.',
    palette: ['#04060C', '#38BDF8', '#818CF8', '#94A3B8'],
    scenes: [
      { file: 'scene_01.mp4', thumb: 'scene_01.jpg', name: '01 · 3D Strip-Light Sweep & Title Glint', duration: 4, transitionIn: 'none' },
      { file: 'scene_02.mp4', thumb: 'scene_02.jpg', name: '02 · 40° 3D Exploded View & Beat Snap', duration: 4, transitionIn: 'cross_dissolve' },
      { file: 'scene_03.mp4', thumb: 'scene_03.jpg', name: '03 · Macro 3D Orbit & Frosted Glass HUD', duration: 4, transitionIn: 'cross_dissolve' },
      { file: 'scene_04.mp4', thumb: 'scene_04.jpg', name: '04 · Low-Angle Pull-Back & Caustics', duration: 4, transitionIn: 'cross_dissolve' },
    ],
  },
  {
    id: 'viral_reel_typography',
    name: 'Viral 9:16 Kinetic Typography Reel',
    badge: '9:16 Shorts · High Retention',
    aspectRatio: '9:16',
    width: 720,
    height: 1280,
    fps: 30,
    durationSec: 12,
    beatFile: 'audio/beat-viral916.wav',
    beatTitle: 'High-Retention Vertical Trap Pulse (160 BPM).wav',
    description:
      'Vertical 9:16 retention reel with crimson protagonist rail slam, animated floating smartphone Bento + live retention dial, one-point perspective geometric tunnel rush, and hollow-outline-to-solid CTA lockup.',
    palette: ['#0A0A0C', '#D4162B', '#FACC15', '#F6F3EB'],
    scenes: [
      { file: 'scene_01.mp4', thumb: 'scene_01.jpg', name: '01 · Crimson Rail & Giant Numeral Hook', duration: 3, transitionIn: 'none' },
      { file: 'scene_02.mp4', thumb: 'scene_02.jpg', name: '02 · Smartphone Bento & Retention Dial', duration: 3, transitionIn: 'whip_pan' },
      { file: 'scene_03.mp4', thumb: 'scene_03.jpg', name: '03 · One-Point Tunnel Rush & Equalizer', duration: 3, transitionIn: 'zoom_blur' },
      { file: 'scene_04.mp4', thumb: 'scene_04.jpg', name: '04 · Inversion Flash & Outline→Solid CTA', duration: 3, transitionIn: 'cross_dissolve' },
    ],
  },
];

function tid(prefix) {
  return `${prefix}_${crypto.randomBytes(3).toString('hex')}`;
}

function defaultTransform() {
  return {
    scale: 100,
    posX: 50,
    posY: 50,
    rotation: 0,
    opacity: 100,
    flipH: false,
    flipV: false,
    blendMode: 'normal',
    crop: { top: 0, right: 0, bottom: 0, left: 0 },
  };
}

function defaultFilters(overrides = {}) {
  return {
    brightness: 0,
    contrast: 0,
    saturation: 0,
    exposure: 0,
    temperature: 0,
    tint: 0,
    highlights: 0,
    shadows: 0,
    sharpness: 0,
    vignette: 0,
    lut: 'none',
    lutIntensity: 0.75,
    ...overrides,
  };
}

export async function createPopulatedSampleMotionProject({ prisma, userId, templateId = 'kinetic_typography_ae' }) {
  const meta =
    EDITOR_AE_TEMPLATES.find((t) => t.id === templateId) || EDITOR_AE_TEMPLATES[0];

  const tracks = [
    { id: 'track_v1', name: 'Video 1', type: 'video', order: 0, muted: false, solo: false, locked: false, hidden: false },
    { id: 'track_v2', name: 'Video 2', type: 'video', order: 1, muted: false, solo: false, locked: false, hidden: false },
    { id: 'track_t1', name: 'Graphic 1', type: 'text', order: 2, muted: false, solo: false, locked: false, hidden: false },
    { id: 'track_a1', name: 'Audio 1', type: 'audio', order: 3, muted: false, solo: false, locked: false, hidden: false },
    { id: 'track_a2', name: 'Audio 2', type: 'audio', order: 4, muted: false, solo: false, locked: false, hidden: false, duckUnderSpeech: true },
  ];

  const project = await prisma.videoProject.create({
    data: {
      userId,
      title: `${meta.name} (${meta.aspectRatio})`,
      description: meta.description,
      aspectRatio: meta.aspectRatio,
      width: meta.width,
      height: meta.height,
      fps: meta.fps,
      durationSec: meta.durationSec,
      timelineJson: { tracks, clips: [], settings: { snapToGrid: true, autoDucking: true, markInSec: 0, markOutSec: meta.durationSec } },
      status: 'DRAFT',
    },
  });

  const clips = [];
  let cursor = 0;
  let firstThumb = null;

  // 1. Register all 4 real rendered HyperFrames / Three.js MP4 motion scenes as MediaAssets & timeline clips
  for (let i = 0; i < meta.scenes.length; i++) {
    const sc = meta.scenes[i];
    const absMp4 = path.join(TEMPLATES_ROOT, meta.id, sc.file);
    const absThumb = path.join(TEMPLATES_ROOT, meta.id, sc.thumb);
    if (!fs.existsSync(absMp4)) continue;

    const stat = fs.statSync(absMp4);
    const publicUrl = `/uploads/editor-templates/${meta.id}/${sc.file}`;
    const thumbUrl = fs.existsSync(absThumb) ? `/uploads/editor-templates/${meta.id}/${sc.thumb}` : null;
    if (!firstThumb && thumbUrl) firstThumb = thumbUrl;

    const asset = await prisma.mediaAsset.create({
      data: {
        userId,
        projectId: project.id,
        name: `${sc.name}.mp4`,
        kind: 'VIDEO',
        mimeType: 'video/mp4',
        filePath: absMp4,
        publicUrl,
        thumbnailUrl: thumbUrl,
        durationSec: sc.duration,
        width: meta.width,
        height: meta.height,
        fps: meta.fps,
        sizeBytes: BigInt(stat.size),
        hasAudio: false,
      },
    });

    clips.push({
      id: tid('vclip'),
      trackId: 'track_v1',
      assetId: asset.id,
      kind: 'VIDEO',
      name: sc.name,
      mediaUrl: publicUrl,
      thumbnailUrl: thumbUrl,
      startSec: cursor,
      durationSec: sc.duration,
      inSec: 0,
      outSec: sc.duration,
      sourceDurationSec: sc.duration,
      speed: 1,
      reverse: false,
      freezeFrame: false,
      muted: true,
      audioDetached: false,
      transform: defaultTransform(),
      filters: defaultFilters(),
      transitionIn: {
        type: sc.transitionIn || 'none',
        durationSec: sc.transitionIn && sc.transitionIn !== 'none' ? 0.5 : 0,
        easing: 'ease-out',
      },
      transitionOut: { type: 'none', durationSec: 0, easing: 'ease-out' },
      audio: { volume: 100, fadeInSec: 0, fadeOutSec: 0, normalize: false, noiseReduction: false },
      keyframes: [],
    });

    cursor += sc.duration;
  }

  // 2. Attach real synthesized studio beat track on Audio 2
  const absBeat = path.join(TEMPLATES_ROOT, meta.beatFile);
  if (fs.existsSync(absBeat)) {
    const bStat = fs.statSync(absBeat);
    const beatUrl = `/uploads/editor-templates/${meta.beatFile}`;
    const waveformJson = await extractAudioWaveform(absBeat, 96).catch(() => null);
    const beatAsset = await prisma.mediaAsset.create({
      data: {
        userId,
        projectId: project.id,
        name: meta.beatTitle,
        kind: 'BGM',
        mimeType: 'audio/wav',
        filePath: absBeat,
        publicUrl: beatUrl,
        durationSec: meta.durationSec,
        width: 0,
        height: 0,
        fps: 0,
        sizeBytes: BigInt(bStat.size),
        hasAudio: true,
        waveformJson,
      },
    });
    clips.push({
      id: tid('bgm'),
      trackId: 'track_a2',
      assetId: beatAsset.id,
      kind: 'BGM',
      name: meta.beatTitle,
      mediaUrl: beatUrl,
      startSec: 0,
      durationSec: meta.durationSec,
      inSec: 0,
      outSec: meta.durationSec,
      sourceDurationSec: meta.durationSec,
      audio: { volume: 78, fadeInSec: 0.15, fadeOutSec: 0.5, normalize: false, noiseReduction: false, duckUnderSpeech: true },
    });
  }

  // 3. Add crisp synced transition SFX on Audio 1 at scene cuts
  const [sfxWhoosh, sfxImpact] = await Promise.all([
    ensureProceduralSfxFile('whoosh'),
    ensureProceduralSfxFile('impact'),
  ]);
  const sceneStep = meta.scenes[0]?.duration || 4;
  clips.push(
    {
      id: tid('sfx'),
      trackId: 'track_a1',
      kind: 'SFX',
      sfxKind: 'whoosh',
      name: 'Cut Whoosh 01',
      mediaUrl: sfxWhoosh.publicUrl,
      startSec: Math.max(0, sceneStep - 0.25),
      durationSec: sfxWhoosh.durationSec || 0.7,
      inSec: 0,
      outSec: sfxWhoosh.durationSec || 0.7,
      audio: { volume: 65, fadeInSec: 0, fadeOutSec: 0.1 },
    },
    {
      id: tid('sfx'),
      trackId: 'track_a1',
      kind: 'SFX',
      sfxKind: 'impact',
      name: 'Beat Cut Impact',
      mediaUrl: sfxImpact.publicUrl,
      startSec: sceneStep * 2,
      durationSec: sfxImpact.durationSec || 0.9,
      inSec: 0,
      outSec: sfxImpact.durationSec || 0.9,
      audio: { volume: 72, fadeInSec: 0, fadeOutSec: 0.1 },
    }
  );

  // 4. Add a subtle editable Premiere Adjustment Layer on Video 2 (Scene 2-3) so user can tweak Color Wheels live!
  clips.push({
    id: tid('adj'),
    trackId: 'track_v2',
    kind: 'ADJUSTMENT',
    name: 'Adjustment Layer · Studio Grade',
    startSec: sceneStep,
    durationSec: sceneStep * 2,
    inSec: 0,
    outSec: sceneStep * 2,
    filters: defaultFilters({
      contrast: 6,
      saturation: 8,
      lut: meta.id === 'tech_launch_ae' ? 'cool_tech' : 'none',
      lutIntensity: 0.35,
      colorWheels: { lift: { r: 0, g: 0, b: 0 }, gamma: { r: 0, g: 0, b: 0 }, gain: { r: 0, g: 0, b: 0 } },
    }),
  });

  // 5. Add a clean, non-intrusive editable Top Progress Bar graphic on Graphic 1
  clips.push({
    id: tid('gr'),
    trackId: 'track_t1',
    kind: 'GRAPHIC',
    name: 'Animated Top Progress Bar',
    text: '',
    startSec: 0,
    durationSec: meta.durationSec,
    graphicStyle: {
      shape: 'progress_bar',
      fillColor: meta.palette[meta.palette.length - 1] || '#E04F33',
      widthPct: 96,
      heightPct: 1.5,
      posX: 50,
      posY: 1.5,
      opacity: 0.9,
    },
  });

  const timeline = {
    tracks,
    clips,
    settings: {
      snapToGrid: true,
      autoDucking: true,
      markInSec: 0,
      markOutSec: meta.durationSec,
    },
  };

  const updated = await prisma.videoProject.update({
    where: { id: project.id },
    data: {
      timelineJson: timeline,
      durationSec: meta.durationSec,
      thumbnailUrl: firstThumb,
    },
    include: { mediaAssets: true, renderJobs: true, aiEdits: true },
  });

  return { project: updated, template: meta };
}
