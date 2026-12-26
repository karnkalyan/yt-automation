import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Play,
  Pause,
  SkipBack,
  SkipForward,
  StepForward,
  Volume2,
  VolumeX,
  Repeat,
  Maximize2,
  Grid,
  Bookmark,
} from 'lucide-react';

const BACKEND_ORIGIN = (import.meta.env.VITE_API_URL || '').replace(/\/api\/?$/, '');
export const resolveEditorAssetUrl = (url) =>
  !url ? '' : url.startsWith('http') || url.startsWith('blob:') ? url : `${BACKEND_ORIGIN}${url}`;

const LUT_CSS = {
  none: '',
  cinematic: 'contrast(1.12) saturate(1.06)',
  teal_orange: 'contrast(1.15) saturate(1.18) hue-rotate(-6deg)',
  moody: 'brightness(0.92) contrast(1.22) saturate(0.8)',
  vibrant: 'brightness(1.03) contrast(1.08) saturate(1.32)',
  warm_film: 'sepia(0.18) contrast(1.06) saturate(1.08)',
  cool_tech: 'hue-rotate(12deg) contrast(1.1) saturate(1.05)',
  bw_noir: 'grayscale(1) contrast(1.3)',
};

export function fmtTimecode(sec, fps = 30) {
  const s = Math.max(0, Number(sec) || 0);
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const whole = Math.floor(s % 60);
  const f = Math.min(fps - 1, Math.floor((s - Math.floor(s)) * fps));
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(whole).padStart(2, '0')}:${String(f).padStart(2, '0')}`;
}

function evalClipSpeedAt(speedCurve, constantSpeed, normPos) {
  if (!speedCurve?.enabled || !Array.isArray(speedCurve.points) || speedCurve.points.length < 2) {
    return Math.max(0.15, Math.min(8, Number(constantSpeed || 1)));
  }
  const pts = [...speedCurve.points].sort((a, b) => a.pos - b.pos);
  const p = Math.max(0, Math.min(1, normPos));
  if (p <= pts[0].pos) return pts[0].speed;
  if (p >= pts[pts.length - 1].pos) return pts[pts.length - 1].speed;
  for (let i = 0; i < pts.length - 1; i++) {
    const a = pts[i];
    const b = pts[i + 1];
    if (p >= a.pos && p <= b.pos) {
      const t = (p - a.pos) / Math.max(0.0001, b.pos - a.pos);
      const st = (1 - Math.cos(t * Math.PI)) / 2;
      return Math.max(0.15, Math.min(8, a.speed + (b.speed - a.speed) * st));
    }
  }
  return 1;
}

function integrateCurveSourceOffset(speedCurve, constantSpeed, relTime, clipDur) {
  const dur = Math.max(0.1, Number(clipDur || 1));
  const clampedRel = Math.max(0, Math.min(dur, relTime));
  if (!speedCurve?.enabled || !Array.isArray(speedCurve.points) || speedCurve.points.length < 2) {
    return clampedRel * Math.max(0.15, Math.min(8, Number(constantSpeed || 1)));
  }
  const steps = 40;
  const dt = clampedRel / steps;
  let sum = 0;
  for (let i = 0; i < steps; i++) {
    const u = ((i + 0.5) * dt) / dur;
    sum += evalClipSpeedAt(speedCurve, constantSpeed, u) * dt;
  }
  return sum;
}

function interpolateKeyframe(keyframes = [], property, relTime, fallback) {
  const list = (keyframes || [])
    .filter((k) => k.property === property)
    .sort((a, b) => a.timeSec - b.timeSec);
  if (!list.length) return fallback;
  if (relTime <= list[0].timeSec) return list[0].value;
  if (relTime >= list[list.length - 1].timeSec) return list[list.length - 1].value;
  for (let i = 0; i < list.length - 1; i++) {
    const a = list[i];
    const b = list[i + 1];
    if (relTime >= a.timeSec && relTime <= b.timeSec) {
      const span = Math.max(0.001, b.timeSec - a.timeSec);
      const t = (relTime - a.timeSec) / span;
      return a.value + (b.value - a.value) * t;
    }
  }
  return fallback;
}

function buildCssFilter(filters = {}) {
  const f = filters || {};
  const wheels = f.colorWheels || {};
  const wR = Number(wheels.lift?.r || 0) + Number(wheels.gamma?.r || 0) + Number(wheels.gain?.r || 0);
  const wG = Number(wheels.lift?.g || 0) + Number(wheels.gamma?.g || 0) + Number(wheels.gain?.g || 0);
  const wB = Number(wheels.lift?.b || 0) + Number(wheels.gamma?.b || 0) + Number(wheels.gain?.b || 0);

  const b = Math.max(0.2, 1 + (Number(f.brightness || 0) + Number(f.exposure || 0) * 0.7) / 100);
  const c = Math.max(0.2, 1 + Number(f.contrast || 0) / 100);
  const s = Math.max(0, 1 + Number(f.saturation || 0) / 100 + Math.abs(wR - wB) * 0.45);
  const hue = Number(f.tint || 0) * 0.6 + (wG - wR) * 48;
  const sepia = Math.max(0, Math.min(1, Number(f.temperature || 0) / 160 + Math.max(0, wR - wB) * 0.45));
  const lutCss = f.lut && f.lut !== 'none' && (f.lutIntensity ?? 0.5) > 0.05 ? LUT_CSS[f.lut] || '' : '';
  return `brightness(${b.toFixed(2)}) contrast(${c.toFixed(2)}) saturate(${s.toFixed(2)}) hue-rotate(${hue.toFixed(1)}deg) sepia(${sepia.toFixed(2)}) ${lutCss}`.trim();
}

/**
 * Procedural 60fps After Effects Motion Background Renderer (MOTION_BG clips)
 */
function MotionBgCanvas({ style = {}, relTime = 0 }) {
  const bgColor = style.bgColor || '#111214';
  const accent = style.accentColor || '#E04F33';
  const secondary = style.secondaryColor || '#E5A93B';
  const pattern = style.pattern || 'concentric_waves';
  const ribbonText = style.ribbonText || 'MOTION · DESIGN · STUDIO · ';
  const enter = Math.min(1, relTime / 0.55);
  const eased = 1 - Math.pow(1 - enter, 3);

  return (
    <div
      style={{ backgroundColor: bgColor }}
      className="w-full h-full relative overflow-hidden select-none"
    >
      {pattern === 'concentric_waves' && (
        <svg viewBox="0 0 1000 562" preserveAspectRatio="xMidYMid slice" className="w-full h-full">
          {[0, 1, 2, 3, 4].map((i) => {
            const phase = ((relTime * 0.35 + i * 0.2) % 1);
            const r = 60 + phase * 480;
            const op = (1 - phase) * 0.32;
            return (
              <circle
                key={i}
                cx="500"
                cy="281"
                r={r}
                fill="none"
                stroke={i % 2 === 0 ? accent : secondary}
                strokeWidth={i % 2 === 0 ? 2.5 : 1.5}
                opacity={op}
              />
            );
          })}
          <line
            x1="60"
            y1="48"
            x2={60 + 880 * eased}
            y2="48"
            stroke={accent}
            strokeWidth="2"
            opacity="0.55"
          />
          <line
            x1={940 - 880 * eased}
            y1="514"
            x2="940"
            y2="514"
            stroke={secondary}
            strokeWidth="1.5"
            opacity="0.35"
          />
        </svg>
      )}

      {pattern === 'kinetic_ribbon' && (
        <div className="absolute inset-0 flex flex-col justify-between py-4 overflow-hidden opacity-20">
          {[0, 1, 2, 3].map((row) => {
            const dir = row % 2 === 0 ? -1 : 1;
            const shift = ((relTime * 55 * dir) % 240);
            const repeated = `${ribbonText} ${ribbonText} ${ribbonText} ${ribbonText}`;
            return (
              <div
                key={row}
                style={{
                  transform: `translateX(${shift}px) rotate(-4deg)`,
                  color: row % 2 === 0 ? accent : secondary,
                }}
                className="whitespace-nowrap font-black text-4xl sm:text-5xl tracking-tighter uppercase"
              >
                {repeated}
              </div>
            );
          })}
        </div>
      )}

      {pattern === 'signal_equalizer' && (
        <svg viewBox="0 0 1000 562" preserveAspectRatio="xMidYMid slice" className="w-full h-full">
          {Array.from({ length: 24 }).map((_, i) => {
            const h = 24 + Math.abs(Math.sin(relTime * 5.2 + i * 0.65)) * 135;
            const x = 44 + i * 39;
            return (
              <rect
                key={i}
                x={x}
                y={520 - h}
                width="18"
                height={h}
                rx="3"
                fill={i % 3 === 0 ? accent : secondary}
                opacity="0.36"
              />
            );
          })}
          <path
            d={`M 0 281 Q 250 ${281 + Math.sin(relTime * 4) * 45} 500 281 T 1000 281`}
            fill="none"
            stroke={accent}
            strokeWidth="2.5"
            opacity="0.5"
          />
        </svg>
      )}

      {pattern === 'swiss_grid' && (
        <svg viewBox="0 0 1000 562" preserveAspectRatio="xMidYMid slice" className="w-full h-full">
          {[160, 333, 500, 667, 840].map((x, i) => (
            <line
              key={`v_${i}`}
              x1={x}
              y1="0"
              x2={x}
              y2={562 * Math.min(1, Math.max(0, (relTime - i * 0.05) / 0.45))}
              stroke={secondary}
              strokeWidth="1"
              opacity="0.16"
            />
          ))}
          {[80, 281, 482].map((y, i) => (
            <line
              key={`h_${i}`}
              x1="0"
              y1={y}
              x2={1000 * Math.min(1, Math.max(0, (relTime - i * 0.06) / 0.45))}
              y2={y}
              stroke={i === 0 ? accent : secondary}
              strokeWidth={i === 0 ? 2 : 1}
              opacity={i === 0 ? 0.55 : 0.16}
            />
          ))}
          <rect
            x="40"
            y="36"
            width={18 + eased * 64}
            height="6"
            fill={accent}
            opacity="0.85"
          />
        </svg>
      )}

      {pattern === 'split_panels' && (
        <div className="w-full h-full relative">
          <div
            style={{
              width: `${eased * 34}%`,
              backgroundColor: accent,
              opacity: 0.12,
            }}
            className="absolute inset-y-0 left-0"
          />
          <div
            style={{
              left: `${eased * 34}%`,
              backgroundColor: accent,
            }}
            className="absolute inset-y-0 w-[2px] opacity-60"
          />
          <div
            style={{
              width: `${eased * 100}%`,
              backgroundColor: secondary,
            }}
            className="absolute top-[14%] left-0 h-[1px] opacity-60"
          />
        </div>
      )}

      {pattern === 'orbital_rings' && (
        <svg viewBox="0 0 1000 562" preserveAspectRatio="xMidYMid slice" className="w-full h-full">
          <g transform={`rotate(${(relTime * 22) % 360} 500 281)`}>
            <circle cx="500" cy="281" r="195" fill="none" stroke={accent} strokeWidth="2" strokeDasharray="18 14" opacity="0.45" />
          </g>
          <g transform={`rotate(${(-relTime * 16) % 360} 500 281)`}>
            <circle cx="500" cy="281" r="285" fill="none" stroke={secondary} strokeWidth="1.5" strokeDasharray="8 16" opacity="0.32" />
          </g>
          <circle cx="500" cy="281" r={115 + Math.sin(relTime * 3) * 10} fill="none" stroke={accent} strokeWidth="1" opacity="0.25" />
        </svg>
      )}
    </div>
  );
}

/**
 * Compute live transition CSS styles for incoming clip (curr) and outgoing clip (prev)
 * Guarantees ZERO blank black frames on cross_dissolve, wipe, slide, whip_pan, circle_open, zoom_blur!
 */
function computeTransitionStyles(trType, progress01, role = 'incoming') {
  const p = Math.max(0, Math.min(1, progress01));
  const eased = 1 - Math.pow(1 - p, 3);

  if (!trType || trType === 'none') {
    return { opacity: role === 'incoming' ? 1 : 0, transform: '', clipPath: undefined, filter: '' };
  }

  if (trType === 'cross_dissolve') {
    // True optical dissolve: outgoing stays solid underneath while incoming dissolves 0 -> 1 on top!
    return role === 'incoming'
      ? { opacity: eased, transform: '', clipPath: undefined, filter: '' }
      : { opacity: 1, transform: '', clipPath: undefined, filter: '' };
  }

  if (trType === 'wipe' || trType === 'wipe_left') {
    return role === 'incoming'
      ? { opacity: 1, transform: '', clipPath: `inset(0 ${((1 - eased) * 100).toFixed(2)}% 0 0)`, filter: '' }
      : { opacity: 1, transform: '', clipPath: undefined, filter: '' };
  }

  if (trType === 'wipe_right') {
    return role === 'incoming'
      ? { opacity: 1, transform: '', clipPath: `inset(0 0 0 ${((1 - eased) * 100).toFixed(2)}%)`, filter: '' }
      : { opacity: 1, transform: '', clipPath: undefined, filter: '' };
  }

  if (trType === 'circle_open') {
    return role === 'incoming'
      ? { opacity: 1, transform: '', clipPath: `circle(${(eased * 115).toFixed(2)}% at 50% 50%)`, filter: '' }
      : { opacity: 1, transform: '', clipPath: undefined, filter: '' };
  }

  if (trType === 'slide' || trType === 'slide_left') {
    return role === 'incoming'
      ? { opacity: 1, transform: `translateX(${((1 - eased) * 100).toFixed(2)}%)`, clipPath: undefined, filter: '' }
      : { opacity: 1, transform: `translateX(${(-eased * 100).toFixed(2)}%)`, clipPath: undefined, filter: '' };
  }

  if (trType === 'whip_pan') {
    const blur = Math.sin(p * Math.PI) * 10;
    return role === 'incoming'
      ? { opacity: 1, transform: `translateX(${((1 - eased) * 100).toFixed(2)}%)`, clipPath: undefined, filter: `blur(${blur.toFixed(1)}px)` }
      : { opacity: 1, transform: `translateX(${(-eased * 100).toFixed(2)}%)`, clipPath: undefined, filter: `blur(${blur.toFixed(1)}px)` };
  }

  if (trType === 'zoom_blur') {
    const blur = Math.sin(p * Math.PI) * 8;
    return role === 'incoming'
      ? { opacity: eased, transform: `scale(${(1.24 - eased * 0.24).toFixed(3)})`, clipPath: undefined, filter: `blur(${blur.toFixed(1)}px)` }
      : { opacity: 1, transform: `scale(${(1 + eased * 0.16).toFixed(3)})`, clipPath: undefined, filter: `blur(${blur.toFixed(1)}px)` };
  }

  if (trType === 'dip_black') {
    return role === 'incoming'
      ? { opacity: p < 0.5 ? 0 : (p - 0.5) * 2, transform: '', clipPath: undefined, filter: '' }
      : { opacity: p < 0.5 ? 1 - p * 2 : 0, transform: '', clipPath: undefined, filter: '' };
  }

  if (trType === 'dip_white' || trType === 'flash') {
    const bright = 1 + Math.sin(p * Math.PI) * 2.5;
    return role === 'incoming'
      ? { opacity: p < 0.45 ? 0 : 1, transform: '', clipPath: undefined, filter: `brightness(${bright.toFixed(2)})` }
      : { opacity: p < 0.45 ? 1 : 0, transform: '', clipPath: undefined, filter: `brightness(${bright.toFixed(2)})` };
  }

  if (trType === 'glitch') {
    const j = Math.sin(p * 42) * (1 - p) * 18;
    return role === 'incoming'
      ? { opacity: p > 0.25 ? 1 : 0, transform: `translateX(${j.toFixed(1)}px) skewX(${(j * 0.4).toFixed(1)}deg)`, clipPath: undefined, filter: `contrast(${(1 + (1 - p) * 0.5).toFixed(2)})` }
      : { opacity: p <= 0.25 ? 1 : 0, transform: `translateX(${(-j).toFixed(1)}px)`, clipPath: undefined, filter: '' };
  }

  return role === 'incoming'
    ? { opacity: eased, transform: '', clipPath: undefined, filter: '' }
    : { opacity: 1, transform: '', clipPath: undefined, filter: '' };
}

export default function EditorPreviewCanvas({
  project,
  tracks = [],
  clips = [],
  playhead = 0,
  totalDuration = 10,
  isPlaying = false,
  loopPlayback = false,
  onToggleLoop,
  onTogglePlay,
  onSeek,
  previewMuted = false,
  onToggleMute,
  onAddMarker,
}) {
  const videoRefs = useRef(new Map());
  const audioRefs = useRef(new Map());
  const [showSafeGuides, setShowSafeGuides] = useState(true);
  const [zoomPct, setZoomPct] = useState(100);

  const trackMap = useMemo(() => new Map(tracks.map((t) => [t.id, t])), [tracks]);

  const soloVideo = useMemo(
    () => new Set(tracks.filter((t) => t.type === 'video' && t.solo).map((t) => t.id)),
    [tracks]
  );
  const soloAudio = useMemo(
    () => new Set(tracks.filter((t) => t.type === 'audio' && t.solo).map((t) => t.id)),
    [tracks]
  );

  const isTrackVisible = (tId) => {
    const t = trackMap.get(tId);
    if (!t) return true;
    if (t.hidden) return false;
    if (t.type === 'video' && soloVideo.size > 0 && !soloVideo.has(t.id)) return false;
    return true;
  };

  const isTrackAudible = (tId) => {
    const t = trackMap.get(tId);
    if (!t) return true;
    if (t.muted) return false;
    if (t.type === 'audio' && soloAudio.size > 0 && !soloAudio.has(t.id)) return false;
    return true;
  };

  const activeAdjustments = useMemo(() => {
    return clips.filter((c) => {
      if (c.kind !== 'ADJUSTMENT') return false;
      if (!isTrackVisible(c.trackId)) return false;
      const s = Number(c.startSec || 0);
      const e = s + Math.max(0.1, Number(c.durationSec || 0));
      return playhead >= s && playhead <= e;
    });
  }, [clips, trackMap, playhead, soloVideo]);

  const activeAdjustmentCss = useMemo(() => {
    if (!activeAdjustments.length) return '';
    return activeAdjustments.map((a) => buildCssFilter(a.filters)).filter(Boolean).join(' ');
  }, [activeAdjustments]);

  /**
   * Build visual render stack WITH true outgoing-clip persistence during cross-dissolves/transitions
   * AND pre-buffered upcoming video clips (hidden) so video cuts NEVER flash blank black frames!
   */
  const visualRenderLayers = useMemo(() => {
    const allVisual = clips.filter((c) => {
      if (c.kind === 'ADJUSTMENT' || c.kind === 'GRAPHIC') return false;
      const t = trackMap.get(c.trackId);
      if ((t?.type || 'video') !== 'video') return false;
      return isTrackVisible(c.trackId);
    });

    // Group by trackId sorted by startSec so we can always find the immediately preceding clip for transitions
    const byTrack = new Map();
    for (const c of allVisual) {
      if (!byTrack.has(c.trackId)) byTrack.set(c.trackId, []);
      byTrack.get(c.trackId).push(c);
    }
    for (const list of byTrack.values()) {
      list.sort((a, b) => Number(a.startSec || 0) - Number(b.startSec || 0));
    }

    const layers = [];
    const includedIds = new Set();

    const orderedTracks = [...byTrack.entries()].sort(
      (a, b) => (trackMap.get(a[0])?.order ?? 0) - (trackMap.get(b[0])?.order ?? 0)
    );

    orderedTracks.forEach(([, trackClips], tIdx) => {
      const baseZ = (tIdx + 1) * 10;

      trackClips.forEach((clip, ci) => {
        const s = Number(clip.startSec || 0);
        const dur = Math.max(0.1, Number(clip.durationSec || 0));
        const e = s + dur;

        if (playhead >= s && playhead <= e) {
          const relTime = Math.max(0, playhead - s);
          const prevClip = ci > 0 ? trackClips[ci - 1] : null;
          const prevEnd = prevClip
            ? Number(prevClip.startSec || 0) + Math.max(0.1, Number(prevClip.durationSec || 0))
            : -999;

          const trType = clip.transitionIn?.type && clip.transitionIn.type !== 'none'
            ? clip.transitionIn.type
            : prevClip?.transitionOut?.type && prevClip.transitionOut.type !== 'none'
              ? prevClip.transitionOut.type
              : 'none';
          const trDur = Number(
            clip.transitionIn?.durationSec || prevClip?.transitionOut?.durationSec || 0.45
          );
          const isTransitioning =
            trType !== 'none' && trDur > 0 && relTime < trDur && prevClip && s - prevEnd <= 0.3;

          if (isTransitioning && !includedIds.has(prevClip.id)) {
            const p = Math.max(0, Math.min(1, relTime / trDur));
            layers.push({
              clip: prevClip,
              role: 'outgoing',
              zIndex: baseZ + 1,
              relTime: Math.max(0, Number(prevClip.durationSec || 0) - 0.04),
              trans: computeTransitionStyles(trType, p, 'outgoing'),
              isPreload: false,
            });
            includedIds.add(prevClip.id);
          }

          const trans =
            trType !== 'none' && trDur > 0 && relTime < trDur
              ? computeTransitionStyles(trType, Math.max(0, Math.min(1, relTime / trDur)), 'incoming')
              : { opacity: 1, transform: '', clipPath: undefined, filter: '' };

          layers.push({
            clip,
            role: 'active',
            zIndex: baseZ + 2,
            relTime,
            trans,
            isPreload: false,
          });
          includedIds.add(clip.id);
        } else if (
          clip.kind === 'VIDEO' &&
          playhead >= s - 1.8 &&
          playhead < s &&
          !includedIds.has(clip.id)
        ) {
          // Pre-buffer next video clip offscreen so cuts & cross-dissolves have ZERO decode black flash!
          layers.push({
            clip,
            role: 'preload',
            zIndex: 0,
            relTime: 0,
            trans: { opacity: 0, transform: '', clipPath: undefined, filter: '' },
            isPreload: true,
          });
          includedIds.add(clip.id);
        }
      });
    });

    return layers;
  }, [clips, trackMap, playhead, soloVideo]);

  const activeVisuals = useMemo(
    () => visualRenderLayers.filter((l) => !l.isPreload).map((l) => l.clip),
    [visualRenderLayers]
  );

  const activeGraphics = useMemo(() => {
    return clips.filter((c) => {
      if (c.kind !== 'GRAPHIC') return false;
      if (!isTrackVisible(c.trackId)) return false;
      const s = Number(c.startSec || 0);
      const e = s + Math.max(0.1, Number(c.durationSec || 0));
      return playhead >= s && playhead <= e;
    });
  }, [clips, trackMap, playhead]);

  const activeTexts = useMemo(() => {
    return clips.filter((c) => {
      if (c.kind === 'GRAPHIC' || c.kind === 'MOTION_BG') return false;
      const t = trackMap.get(c.trackId);
      if ((t?.type || '') !== 'text' && c.kind !== 'TEXT' && c.kind !== 'CAPTION') return false;
      if (!isTrackVisible(c.trackId)) return false;
      const s = Number(c.startSec || 0);
      const e = s + Math.max(0.1, Number(c.durationSec || 0));
      return playhead >= s && playhead <= e;
    });
  }, [clips, trackMap, playhead]);

  const activeAudios = useMemo(() => {
    return clips.filter((c) => {
      const t = trackMap.get(c.trackId);
      if ((t?.type || '') !== 'audio') return false;
      if (c.muted || !isTrackAudible(c.trackId)) return false;
      const s = Number(c.startSec || 0);
      const e = s + Math.max(0.1, Number(c.durationSec || 0));
      return playhead >= s && playhead <= e;
    });
  }, [clips, trackMap, playhead, soloAudio]);

  const speechActiveNow = useMemo(() => {
    return activeVisuals.some(
      (c) => c.kind === 'VIDEO' && !c.muted && !c.audioDetached && isTrackAudible(c.trackId)
    );
  }, [activeVisuals]);

  // Deterministic live stereo VU meter level driven by playhead & active audio tracks
  const hasSoundNow = !previewMuted && (speechActiveNow || activeAudios.length > 0);
  const vuLeft = isPlaying && hasSoundNow
    ? Math.min(18, Math.max(4, Math.round(9 + Math.sin(playhead * 19) * 5 + Math.cos(playhead * 7) * 3)))
    : hasSoundNow ? 2 : 0;
  const vuRight = isPlaying && hasSoundNow
    ? Math.min(18, Math.max(4, Math.round(9 + Math.cos(playhead * 17) * 5 + Math.sin(playhead * 11) * 3)))
    : hasSoundNow ? 2 : 0;

  useEffect(() => {
    for (const layer of visualRenderLayers) {
      const c = layer.clip;
      if (c.kind === 'IMAGE' || c.kind === 'LOGO' || c.kind === 'MOTION_BG') continue;
      const el = videoRefs.current.get(c.id);
      if (!el) continue;

      if (layer.isPreload) {
        el.muted = true;
        if (!el.paused) el.pause();
        const targetIn = Number(c.inSec || 0);
        if (Math.abs((el.currentTime || 0) - targetIn) > 0.15) {
          try { el.currentTime = targetIn; } catch { /* ignore */ }
        }
        continue;
      }

      const clipDur = Math.max(0.1, Number(c.durationSec || 1));
      const normPos = Math.max(0, Math.min(1, layer.relTime / clipDur));
      const instSpeed = evalClipSpeedAt(c.speedCurve, c.speed, normPos);
      const srcOffset = integrateCurveSourceOffset(c.speedCurve, c.speed, layer.relTime, clipDur);
      const desiredTime = Number(c.inSec || 0) + srcOffset;
      el.playbackRate = Math.max(0.15, Math.min(8, instSpeed));
      const audible =
        layer.role === 'active' && !previewMuted && !c.muted && !c.audioDetached && isTrackAudible(c.trackId);
      el.muted = !audible;
      el.volume = Math.max(0, Math.min(1, Number(c.audio?.volume ?? 100) / 100));

      if (layer.role === 'outgoing') {
        if (!el.paused) el.pause();
        if (Math.abs((el.currentTime || 0) - desiredTime) > 0.2) {
          try { el.currentTime = desiredTime; } catch { /* ignore */ }
        }
      } else {
        if (Math.abs((el.currentTime || 0) - desiredTime) > (isPlaying ? 0.32 : 0.08)) {
          try { el.currentTime = desiredTime; } catch { /* ignore */ }
        }
        if (isPlaying && el.paused) {
          el.play().catch(() => {});
        } else if (!isPlaying && !el.paused) {
          el.pause();
        }
      }
    }

    for (const a of activeAudios) {
      const el = audioRefs.current.get(a.id);
      if (!el) continue;
      const rel = Math.max(0, playhead - Number(a.startSec || 0));
      const desiredTime = Number(a.inSec || 0) + rel;
      const track = trackMap.get(a.trackId);
      const isBgm = Boolean(track?.duckUnderSpeech || a.kind === 'BGM');
      const baseVol = Math.max(0, Math.min(1, Number(a.audio?.volume ?? (isBgm ? 45 : 80)) / 100));
      el.muted = previewMuted;
      el.volume = isBgm && speechActiveNow ? baseVol * 0.28 : baseVol;
      if (Math.abs((el.currentTime || 0) - desiredTime) > (isPlaying ? 0.35 : 0.1)) {
        try { el.currentTime = desiredTime; } catch { /* ignore */ }
      }
      if (isPlaying && el.paused) {
        el.play().catch(() => {});
      } else if (!isPlaying && !el.paused) {
        el.pause();
      }
    }
  }, [visualRenderLayers, activeAudios, playhead, isPlaying, previewMuted, speechActiveNow, trackMap]);

  const aspect = project?.aspectRatio || '16:9';
  const fps = project?.fps || 30;
  const aspectStyle =
    aspect === '9:16'
      ? { aspectRatio: '9 / 16', height: `${zoomPct}%`, maxHeight: '100%' }
      : aspect === '1:1'
        ? { aspectRatio: '1 / 1', height: `${zoomPct}%`, maxHeight: '100%' }
        : aspect === '4:5'
          ? { aspectRatio: '4 / 5', height: `${zoomPct}%`, maxHeight: '100%' }
          : { aspectRatio: '16 / 9', width: `${zoomPct}%`, maxWidth: '100%', maxHeight: '100%' };

  const progressPct = totalDuration > 0 ? Math.min(100, (playhead / totalDuration) * 100) : 0;

  return (
    <div className="flex flex-col h-full bg-zinc-900 rounded-xl border border-zinc-800 overflow-hidden">
      {/* Program Monitor Header */}
      <div className="px-3.5 py-2 border-b border-zinc-800 flex items-center justify-between gap-2 bg-zinc-950/60">
        <div className="flex items-center gap-2 min-w-0">
          <span className="text-xs font-semibold text-slate-200 truncate">
            Program: <span className="text-white">{project?.title || 'Untitled Project'}</span>
          </span>
        </div>
        <div className="flex items-center gap-2 shrink-0 text-[11px] font-mono text-slate-400">
          <span>
            {aspect} · {project?.width || 1920}×{project?.height || 1080} · {fps}fps
          </span>
          <select
            value={zoomPct}
            onChange={(e) => setZoomPct(Number(e.target.value))}
            aria-label="Program Monitor Zoom"
            className="bg-slate-950 border border-slate-800 rounded-md px-1.5 py-0.5 text-[10px] text-slate-200 focus:outline-none"
          >
            <option value={100}>Fit (100%)</option>
            <option value={80}>80%</option>
            <option value={60}>60%</option>
          </select>
          <button
            type="button"
            onClick={() => setShowSafeGuides((v) => !v)}
            title="Toggle Title/Action Safe Guides"
            className={`p-1 rounded-md border cursor-pointer ${
              showSafeGuides
                ? 'border-zinc-600 bg-zinc-800 text-zinc-100'
                : 'border-zinc-800 bg-zinc-950 text-zinc-500 hover:text-zinc-200'
            }`}
          >
            <Grid className="w-3 h-3" />
          </button>
        </div>
      </div>

      {/* Stage Viewport + Stereo Audio VU Meter */}
      <div className="media-stage-dark flex-1 min-h-[220px] flex items-center gap-2.5 p-3 bg-black overflow-hidden relative">
        <div className="flex-1 h-full flex items-center justify-center overflow-hidden">
          <div
            style={aspectStyle}
            className="relative bg-black rounded-md overflow-hidden border border-slate-800 flex items-center justify-center shadow-inner"
          >
            {activeVisuals.length === 0 && activeTexts.length === 0 && (
              <div className="text-center px-4 space-y-1.5">
                <Maximize2 className="w-6 h-6 text-slate-700 mx-auto" />
                <p className="text-xs font-medium text-slate-400">
                  Add clips from Media Bin, Import Library, or Load an AE Template
                </p>
                <p className="text-[11px] text-slate-600">
                  {project?.width || 1920}×{project?.height || 1080} · {fps}fps
                </p>
              </div>
            )}

            {/* Layered Video / Image / After Effects MOTION_BG Clips with True Cross-Dissolve Blending */}
            {visualRenderLayers.map((layer) => {
              const { clip, relTime, zIndex, trans, isPreload } = layer;
              const tr = clip.transform || {};
              const scale = interpolateKeyframe(clip.keyframes, 'scale', relTime, tr.scale ?? 100);
              const posX = interpolateKeyframe(clip.keyframes, 'posX', relTime, tr.posX ?? 50);
              const posY = interpolateKeyframe(clip.keyframes, 'posY', relTime, tr.posY ?? 50);
              const rotation = interpolateKeyframe(clip.keyframes, 'rotation', relTime, tr.rotation ?? 0);
              const opacity = interpolateKeyframe(clip.keyframes, 'opacity', relTime, tr.opacity ?? 100) / 100;

              const finalOpacity = isPreload ? 0 : opacity * trans.opacity;
              const cssTransform = `${trans.transform ? `${trans.transform} ` : ''}translate(${posX - 50}%, ${posY - 50}%) scale(${(scale / 100) * (tr.flipH ? -1 : 1)}, ${(scale / 100) * (tr.flipV ? -1 : 1)}) rotate(${Number(rotation || 0)}deg)`.trim();
              const cssFilter = [buildCssFilter(clip.filters), activeAdjustmentCss, trans.filter].filter(Boolean).join(' ');
              const src = resolveEditorAssetUrl(clip.mediaUrl);

              return (
                <div
                  key={`${clip.id}_${layer.role}`}
                  style={{
                    zIndex,
                    opacity: finalOpacity,
                    clipPath: trans.clipPath,
                    mixBlendMode: tr.blendMode || 'normal',
                    visibility: isPreload ? 'hidden' : 'visible',
                  }}
                  className="absolute inset-0 flex items-center justify-center overflow-hidden pointer-events-none"
                >
                  {clip.kind === 'MOTION_BG' ? (
                    <div
                      style={{ transform: cssTransform, filter: cssFilter || undefined }}
                      className="w-full h-full"
                    >
                      <MotionBgCanvas style={clip.motionBgStyle} relTime={relTime} />
                    </div>
                  ) : clip.kind === 'IMAGE' || clip.kind === 'LOGO' ? (
                    <img
                      src={src}
                      alt={clip.name}
                      style={{ transform: cssTransform, filter: cssFilter }}
                      className="max-w-full max-h-full object-contain"
                    />
                  ) : (
                    <video
                      ref={(el) => {
                        if (el) videoRefs.current.set(clip.id, el);
                        else videoRefs.current.delete(clip.id);
                      }}
                      src={src}
                      playsInline
                      preload="auto"
                      style={{ transform: cssTransform, filter: cssFilter }}
                      className="w-full h-full object-contain"
                    />
                  )}
                </div>
              );
            })}

            {/* Broadcast Safe-Area Action & Title Frame Guides */}
            {showSafeGuides && (
              <div className="pointer-events-none absolute inset-0 z-40">
                <div className="absolute inset-[5%] border border-white/15" />
                <div className="absolute inset-[10%] border border-white/10" />
              </div>
            )}

            {/* Motion Graphic Shape Plates (Lower Thirds, Glass Cards, Pills, Progress Bars) */}
            {activeGraphics.map((gr, idx) => {
              const gs = gr.graphicStyle || {};
              const rel = Math.max(0, playhead - Number(gr.startSec || 0));
              const dur = Math.max(0.2, Number(gr.durationSec || 2));
              const enterP = Math.min(1, rel / 0.35);
              const eased = 1 - Math.pow(1 - enterP, 3);
              const isProg = gs.shape === 'progress_bar';
              const isGlass = gs.shape === 'glass_card';
              const isPill = gs.shape === 'accent_pill' || gs.shape === 'subscribe_pill';
              const wPct = isProg ? (gs.widthPct ?? 92) * Math.min(1, rel / dur) : (gs.widthPct ?? 52) * eased;
              return (
                <div
                  key={gr.id}
                  style={{
                    zIndex: 45 + idx,
                    left: `${gs.posX ?? 50}%`,
                    top: `${gs.posY ?? 82}%`,
                    width: `${Math.max(4, wPct)}%`,
                    height: `${gs.heightPct ?? 10}%`,
                    transform: 'translate(-50%, -50%)',
                    backgroundColor: gs.fillColor || '#4F46E5',
                    borderColor: isGlass ? (gs.accentColor || '#06B6D4') : 'transparent',
                    opacity: (gs.opacity ?? 0.92) * eased,
                  }}
                  className={`absolute flex items-center justify-center px-3 shadow-lg pointer-events-none overflow-hidden ${
                    isPill ? 'rounded-full' : 'rounded-md'
                  } ${isGlass ? 'border backdrop-blur-md' : ''}`}
                >
                  {gs.accentColor && !isProg && !isGlass && (
                    <span
                      style={{ backgroundColor: gs.accentColor }}
                      className="absolute left-0 inset-y-0 w-1.5"
                    />
                  )}
                  {gr.text && (
                    <span className="text-[10px] sm:text-xs font-extrabold tracking-wide text-white truncate">
                      {gr.text}
                    </span>
                  )}
                </div>
              );
            })}

            {/* 18 After Effects Kinetic Typography Styles */}
            {activeTexts.map((txt, idx) => {
              const st = txt.textStyle || {};
              const scaleFactor = 0.42;
              const rel = Math.max(0, playhead - Number(txt.startSec || 0));
              const anim = st.animation || 'pop';
              const p = Math.min(1, rel / 0.48);
              const eased = 1 - Math.pow(1 - p, 3);
              const rawText = String(txt.text || txt.name || '');

              let extraTransform = '';
              let extraOpacity = 1;
              let extraFilter = '';
              let extraClipPath;
              let letterSpacing = 'normal';
              let shownText = rawText;
              let extraTextStroke;
              let fillColor = st.color || '#FFFFFF';
              let extraTextShadow = `0 2px 6px ${st.strokeColor || '#000000'}`;

              if (anim === 'typewriter') {
                const count = Math.max(
                  1,
                  Math.round(
                    Math.min(1, rel / Math.max(0.4, Math.min(1.8, Number(txt.durationSec || 2) * 0.6))) *
                      rawText.length
                  )
                );
                shownText = rawText.slice(0, count) + (Math.floor(rel * 4) % 2 === 0 ? '▌' : '');
              } else if (anim === 'mask_reveal') {
                extraClipPath = `inset(0 ${((1 - eased) * 100).toFixed(1)}% 0 0)`;
              } else if (anim === 'split_curtain') {
                const cut = ((1 - eased) * 50).toFixed(1);
                extraClipPath = `inset(${cut}% 0 ${cut}% 0)`;
              } else if (anim === 'outline_solid') {
                const snapped = rel >= 0.42;
                fillColor = snapped ? (st.color || '#FFFFFF') : 'transparent';
                extraTextStroke = `1.5px ${st.color || '#FFFFFF'}`;
                extraTransform = snapped && rel < 0.58 ? 'scale(1.06)' : 'scale(1)';
                extraOpacity = Math.min(1, rel / 0.18);
              } else if (anim === 'highlight_swipe') {
                extraClipPath = `inset(0 ${((1 - eased) * 100).toFixed(1)}% 0 0)`;
                extraTransform = `translateX(${Math.round((1 - eased) * -18)}px)`;
              } else if (anim === 'overshoot_stamp') {
                const s =
                  p < 0.55
                    ? 1.65 - (p / 0.55) * 0.72
                    : p < 1
                      ? 0.93 + ((p - 0.55) / 0.45) * 0.07
                      : 1;
                extraTransform = `scale(${s.toFixed(3)})`;
                extraOpacity = Math.min(1, p * 3.5);
              } else if (anim === 'elastic_bounce') {
                const s = p < 1 ? 0.65 + eased * 0.43 - Math.sin(p * Math.PI) * 0.08 : 1;
                extraTransform = `scale(${s.toFixed(3)})`;
                extraOpacity = Math.min(1, p * 2.5);
              } else if (anim === 'slide_up' || anim === 'lower_third') {
                extraTransform = `translateY(${Math.round((1 - eased) * 28)}px)`;
                extraOpacity = eased;
              } else if (anim === 'blur_reveal') {
                extraFilter = `blur(${((1 - eased) * 10).toFixed(1)}px)`;
                extraOpacity = eased;
              } else if (anim === 'flip_3d') {
                extraTransform = `perspective(420px) rotateX(${Math.round((1 - eased) * 82)}deg)`;
                extraOpacity = eased;
              } else if (anim === 'tracking_expand') {
                letterSpacing = `${((1 - eased) * 12).toFixed(1)}px`;
                extraOpacity = eased;
              } else if (anim === 'glitch_split') {
                if (rel < 0.45) {
                  extraTransform = `translateX(${(Math.sin(rel * 95) * 6).toFixed(1)}px) skewX(${(Math.cos(rel * 75) * 9).toFixed(1)}deg)`;
                }
                extraTextShadow = `-2px 0 #06B6D4, 2px 0 #F43F5E, 0 2px 6px ${st.strokeColor || '#000000'}`;
              } else if (anim === 'word_slam' || anim === 'pop') {
                const s = p < 1 ? 1.38 - eased * 0.38 : 1;
                extraTransform = `scale(${s.toFixed(3)})`;
                extraOpacity = Math.min(1, p * 3);
              } else if (anim === 'kinetic_stack') {
                extraTransform = `translateX(${((rel * 60) % 160) - 80}px)`;
              } else if (anim === 'fade') {
                extraOpacity = eased;
              }

              return (
                <div
                  key={txt.id}
                  style={{
                    zIndex: 50 + idx,
                    left: `${st.posX ?? 50}%`,
                    top: `${st.posY ?? 82}%`,
                    transform: `translate(-50%, -50%) ${extraTransform}`.trim(),
                    opacity: extraOpacity,
                    filter: extraFilter || undefined,
                    clipPath: extraClipPath,
                    letterSpacing,
                    fontFamily: st.fontFamily || 'Arial, sans-serif',
                    fontStyle: st.fontStyle || 'normal',
                    fontSize: `${Math.max(12, Math.round((st.fontSize || 54) * scaleFactor))}px`,
                    color: fillColor,
                    WebkitTextStroke: extraTextStroke,
                    backgroundColor: st.bgColor
                      ? `${st.bgColor}${Math.round((st.bgOpacity ?? 0.78) * 255)
                          .toString(16)
                          .padStart(2, '0')}`
                      : 'transparent',
                    textShadow: extraTextStroke ? 'none' : extraTextShadow,
                  }}
                  className="absolute px-3 py-1 rounded-md font-extrabold tracking-tight text-center max-w-[92%] leading-tight pointer-events-none select-none"
                >
                  {anim === 'char_popup' || anim === 'letter_wave' ? (
                    <span className="inline-flex flex-wrap justify-center overflow-hidden py-0.5">
                      {rawText.split('').map((ch, ci) => {
                        const cp = Math.max(0, Math.min(1, (rel - ci * 0.028) / 0.28));
                        const ce = 1 - Math.pow(1 - cp, 3);
                        const yOff = anim === 'char_popup' ? Math.round((1 - ce) * 34) : Math.round((1 - ce) * 14);
                        return (
                          <span
                            key={ci}
                            style={{
                              display: 'inline-block',
                              transform: `translateY(${yOff}px)`,
                              opacity: ce,
                            }}
                          >
                            {ch === ' ' ? '\u00A0' : ch}
                          </span>
                        );
                      })}
                    </span>
                  ) : anim === 'word_slot_flip' ? (
                    <span className="inline-flex flex-wrap justify-center gap-x-2">
                      {rawText.split(/\s+/).map((w, wi) => {
                        const wp = Math.max(0, Math.min(1, (rel - wi * 0.12) / 0.32));
                        const we = 1 - Math.pow(1 - wp, 3);
                        return (
                          <span
                            key={wi}
                            style={{
                              display: 'inline-block',
                              transform: `perspective(360px) rotateX(${Math.round((1 - we) * 85)}deg) translateY(${Math.round((1 - we) * 18)}px)`,
                              opacity: we,
                            }}
                          >
                            {w}
                          </span>
                        );
                      })}
                    </span>
                  ) : (
                    shownText
                  )}
                </div>
              );
            })}

            {/* Hidden Synced Audio Elements */}
            {activeAudios.map((a) => (
              <audio
                key={a.id}
                ref={(el) => {
                  if (el) audioRefs.current.set(a.id, el);
                  else audioRefs.current.delete(a.id);
                }}
                src={resolveEditorAssetUrl(a.mediaUrl)}
                preload="auto"
              />
            ))}
          </div>
        </div>

        {/* Live Stereo Audio Level Meter (L / R discrete flat LED segments) */}
        <div
          title="Stereo Audio Level Meter"
          style={{ backgroundColor: '#11131a', borderColor: 'rgba(255,255,255,0.14)' }}
          className="h-full py-2 px-1.5 rounded-lg border flex items-end gap-1 shrink-0"
        >
          {[vuLeft, vuRight].map((lvl, chIdx) => (
            <div key={chIdx} className="flex flex-col-reverse gap-[2px] h-full justify-start">
              {Array.from({ length: 18 }).map((_, segIdx) => {
                const lit = segIdx < lvl;
                const segColor =
                  segIdx >= 15
                    ? 'bg-rose-500'
                    : segIdx >= 11
                      ? 'bg-amber-400'
                      : 'bg-emerald-500';
                return (
                  <span
                    key={segIdx}
                    style={!lit ? { backgroundColor: '#272a36' } : undefined}
                    className={`w-1.5 flex-1 rounded-[1px] transition-opacity duration-75 ${
                      lit ? `${segColor} opacity-100` : 'opacity-65'
                    }`}
                  />
                );
              })}
            </div>
          ))}
        </div>
      </div>

      {/* Pro Transport Controls Bar */}
      <div className="px-4 py-2.5 border-t border-zinc-800 bg-zinc-950/60 space-y-2">
        <div className="flex flex-col items-center gap-1.5">
          <div className="text-[11px] font-mono tracking-wider text-zinc-300 tabular-nums">
            <span className="text-zinc-100 font-semibold">{fmtTimecode(playhead, fps)}</span>
            <span className="text-zinc-600 mx-1.5">/</span>
            <span className="text-zinc-400">{fmtTimecode(totalDuration, fps)}</span>
          </div>

          <div className="w-full relative flex items-center h-3">
            <div className="w-full h-1.5 rounded-full bg-zinc-800 overflow-hidden">
              <div style={{ width: `${progressPct}%` }} className="h-full bg-indigo-600" />
            </div>
            <input
              type="range"
              min={0}
              max={Math.max(0.1, totalDuration)}
              step={0.03}
              value={Math.min(totalDuration, playhead)}
              onChange={(e) => onSeek(Number(e.target.value))}
              className="absolute inset-0 w-full opacity-0 cursor-pointer"
            />
            <span
              style={{ left: `${progressPct}%` }}
              className="pointer-events-none absolute w-3 h-3 -ml-1.5 rounded-full bg-indigo-600 border-2 border-white shadow-xs"
            />
          </div>
        </div>

        <div className="flex items-center justify-between">
          <div className="w-8" />
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => onSeek(0)}
              title="Jump to Start"
              className="p-1.5 rounded-md text-zinc-400 hover:text-zinc-100 hover:bg-zinc-800 cursor-pointer"
            >
              <SkipBack className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={onTogglePlay}
              title={isPlaying ? 'Pause (Space)' : 'Play (Space)'}
              className="btn-primary-ink w-8 h-8 rounded-md flex items-center justify-center transition-colors cursor-pointer"
            >
              {isPlaying ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4 ml-0.5" />}
            </button>
            <button
              type="button"
              onClick={() => onSeek(Math.min(totalDuration, playhead + 1 / fps))}
              title="Step Forward 1 Frame"
              className="p-1.5 rounded-md text-zinc-400 hover:text-zinc-100 hover:bg-zinc-800 cursor-pointer"
            >
              <StepForward className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => onSeek(totalDuration)}
              title="Jump to End"
              className="p-1.5 rounded-md text-zinc-400 hover:text-zinc-100 hover:bg-zinc-800 cursor-pointer"
            >
              <SkipForward className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={onToggleLoop}
              title="Loop Playback"
              className={`p-1.5 rounded-md transition-colors cursor-pointer ${
                loopPlayback
                  ? 'bg-zinc-800 text-zinc-100 border border-zinc-700'
                  : 'text-zinc-400 hover:text-zinc-100 hover:bg-zinc-800'
              }`}
            >
              <Repeat className="w-3.5 h-3.5" />
            </button>
            {onAddMarker && (
              <button
                type="button"
                onClick={onAddMarker}
                title="Add Timeline Marker"
                className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800"
              >
                <Bookmark className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          <button
            type="button"
            onClick={onToggleMute}
            title={previewMuted ? 'Unmute Program Audio' : 'Mute Program Audio'}
            className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800"
          >
            {previewMuted ? (
              <VolumeX className="w-4 h-4 text-rose-400" />
            ) : (
              <Volume2 className="w-4 h-4 text-slate-300" />
            )}
          </button>
        </div>
      </div>
    </div>
  );
}
