import { useState } from 'react';
import {
  Wand2,
  Sliders,
  Palette,
  Sparkles,
  Volume2,
  Type,
  FlipHorizontal,
  FlipVertical,
  Plus,
  Trash2,
  RotateCcw,
  Scissors,
  Captions,
  Loader2,
  CheckCircle2,
  Gauge,
} from 'lucide-react';
import {
  Button,
  Badge,
  Input,
  Textarea,
  Select,
} from '../ui/shadcn';

export const LUT_OPTIONS = [
  { id: 'none', label: 'None (Original)', swatch: '#475569' },
  { id: 'cinematic', label: 'Cinematic Balanced', swatch: '#0ea5e9' },
  { id: 'teal_orange', label: 'Teal & Orange', swatch: '#f97316' },
  { id: 'moody', label: 'Moody Contrast', swatch: '#334155' },
  { id: 'vibrant', label: 'Vibrant Social Pop', swatch: '#e11d72' },
  { id: 'warm_film', label: 'Warm Analog Film', swatch: '#d97706' },
  { id: 'cool_tech', label: 'Cool Tech Clean', swatch: '#38bdf8' },
  { id: 'bw_noir', label: 'B&W Noir', swatch: '#94a3b8' },
];

export const TRANSITIONS = [
  { id: 'none', label: 'Hard Cut (None)' },
  { id: 'cross_dissolve', label: 'Cross Dissolve' },
  { id: 'whip_pan', label: 'Whip Pan' },
  { id: 'zoom_blur', label: 'Zoom Blur' },
  { id: 'circle_open', label: 'Circle Open Wipe' },
  { id: 'slide', label: 'Slide Left' },
  { id: 'wipe', label: 'Wipe' },
  { id: 'dip_black', label: 'Dip to Black' },
  { id: 'dip_white', label: 'Dip to White' },
  { id: 'glitch', label: 'Glitch Cut' },
  { id: 'flash', label: 'Flash Cut' },
];

export const TEXT_ANIMATIONS = [
  { id: 'char_popup', label: 'AE: Per-Char Baseline Pop-Up' },
  { id: 'mask_reveal', label: 'AE: Masked Line Wipe Reveal' },
  { id: 'outline_solid', label: 'AE: Outline → Solid Fill Snap' },
  { id: 'word_slot_flip', label: 'AE: Vertical Word-Slot Flip' },
  { id: 'highlight_swipe', label: 'AE: Color-Block Highlight Swipe' },
  { id: 'split_curtain', label: 'AE: Split-Curtain Reveal' },
  { id: 'overshoot_stamp', label: 'AE: Elastic Overshoot Stamp' },
  { id: 'kinetic_stack', label: 'AE: Kinetic Scrolling Ribbon' },
  { id: 'letter_wave', label: 'AE: Letter Pop Wave' },
  { id: 'elastic_bounce', label: 'AE: Elastic Bounce' },
  { id: 'typewriter', label: 'AE: Typewriter + Cursor' },
  { id: 'slide_up', label: 'AE: Masked Slide Up' },
  { id: 'tracking_expand', label: 'AE: Cinematic Tracking Expand' },
  { id: 'blur_reveal', label: 'AE: Gaussian Blur Reveal' },
  { id: 'flip_3d', label: 'AE: 3D Perspective Flip' },
  { id: 'glitch_split', label: 'AE: Chromatic RGB Glitch' },
  { id: 'word_slam', label: 'AE: Beat Impact Word Slam' },
  { id: 'lower_third', label: 'AE: Editorial Lower-Third' },
  { id: 'pop', label: 'Kinetic Pop' },
  { id: 'fade', label: 'Smooth Fade' },
  { id: 'none', label: 'Static' },
];

export const MOTION_BG_PRESETS = [
  { id: 'concentric_waves', label: 'Warm Chalk Waves', bgColor: '#F8F6F0', accentColor: '#E04F33', secondaryColor: '#111214', ribbonText: 'MOTION · DESIGN' },
  { id: 'kinetic_ribbon', label: 'Pine Kinetic Wall', bgColor: '#0E2A23', accentColor: '#E5A93B', secondaryColor: '#F8F6F0', ribbonText: 'MODULAR · CARRIER-GRADE · ' },
  { id: 'signal_equalizer', label: 'Carbon Equalizer', bgColor: '#111214', accentColor: '#E04F33', secondaryColor: '#E5A93B', ribbonText: 'EVERY FRAME' },
  { id: 'swiss_grid', label: 'Swiss Editorial Grid', bgColor: '#F6F6F3', accentColor: '#0052FF', secondaryColor: '#141413', ribbonText: 'SWISS GRID' },
  { id: 'split_panels', label: 'Ochre Split Block', bgColor: '#E5A93B', accentColor: '#111214', secondaryColor: '#F8F6F0', ribbonText: 'COLOR BLOCK' },
  { id: 'orbital_rings', label: 'Dark Orbital HUD', bgColor: '#090D16', accentColor: '#4F46E5', secondaryColor: '#06B6D4', ribbonText: 'AI ENGINE' },
];

export const SPEED_CURVE_PRESETS = [
  {
    id: 'none',
    label: 'Linear (1×)',
    points: [
      { pos: 0, speed: 1.0 },
      { pos: 0.5, speed: 1.0 },
      { pos: 1, speed: 1.0 },
    ],
  },
  {
    id: 'montage',
    label: 'Montage',
    points: [
      { pos: 0, speed: 2.2 },
      { pos: 0.28, speed: 0.45 },
      { pos: 0.72, speed: 0.5 },
      { pos: 1, speed: 2.2 },
    ],
  },
  {
    id: 'hero_time',
    label: 'Hero Slo-Mo',
    points: [
      { pos: 0, speed: 1.0 },
      { pos: 0.22, speed: 2.6 },
      { pos: 0.48, speed: 0.32 },
      { pos: 0.78, speed: 0.4 },
      { pos: 1, speed: 1.0 },
    ],
  },
  {
    id: 'bullet',
    label: 'Bullet Time',
    points: [
      { pos: 0, speed: 2.8 },
      { pos: 0.35, speed: 0.25 },
      { pos: 0.65, speed: 0.25 },
      { pos: 1, speed: 2.6 },
    ],
  },
  {
    id: 'flash_in',
    label: 'Flash In',
    points: [
      { pos: 0, speed: 3.4 },
      { pos: 0.3, speed: 1.2 },
      { pos: 0.65, speed: 0.55 },
      { pos: 1, speed: 0.55 },
    ],
  },
  {
    id: 'flash_out',
    label: 'Flash Out',
    points: [
      { pos: 0, speed: 0.6 },
      { pos: 0.45, speed: 0.6 },
      { pos: 0.75, speed: 1.6 },
      { pos: 1, speed: 3.4 },
    ],
  },
  {
    id: 'jump_in',
    label: 'Jump Cut Ramp',
    points: [
      { pos: 0, speed: 0.6 },
      { pos: 0.33, speed: 3.0 },
      { pos: 0.66, speed: 0.45 },
      { pos: 1, speed: 2.4 },
    ],
  },
  {
    id: 'ease_slow',
    label: 'Cinematic Slo-Mo',
    points: [
      { pos: 0, speed: 1.2 },
      { pos: 0.25, speed: 0.35 },
      { pos: 0.75, speed: 0.35 },
      { pos: 1, speed: 1.2 },
    ],
  },
];

export function evalSpeedCurveAt(points = [], pos = 0) {
  const pts = [...(points || [])].sort((a, b) => a.pos - b.pos);
  if (!pts.length) return 1;
  if (pos <= pts[0].pos) return pts[0].speed;
  if (pos >= pts[pts.length - 1].pos) return pts[pts.length - 1].speed;
  for (let i = 0; i < pts.length - 1; i++) {
    const a = pts[i];
    const b = pts[i + 1];
    if (pos >= a.pos && pos <= b.pos) {
      const span = Math.max(0.0001, b.pos - a.pos);
      const t = (pos - a.pos) / span;
      const st = (1 - Math.cos(t * Math.PI)) / 2;
      return a.speed + (b.speed - a.speed) * st;
    }
  }
  return 1;
}

export function calcCurveAverageSpeed(points = []) {
  if (!Array.isArray(points) || points.length < 2) return 1;
  let sum = 0;
  const N = 40;
  for (let i = 0; i < N; i++) {
    sum += evalSpeedCurveAt(points, (i + 0.5) / N);
  }
  return Math.max(0.15, sum / N);
}

function SpeedCurveEditor({ points = [], relProgress = 0, onChange }) {
  const sorted = [...points].sort((a, b) => a.pos - b.pos);
  const W = 260;
  const H = 114;
  const minS = 0.2;
  const maxS = 4.0;
  const toX = (pos) => 10 + Math.max(0, Math.min(1, pos)) * (W - 20);
  const toY = (spd) => {
    const n = (Math.max(minS, Math.min(maxS, spd)) - minS) / (maxS - minS);
    return H - 12 - n * (H - 24);
  };
  const fromClient = (e, svg) => {
    const rect = svg.getBoundingClientRect();
    const nx = Math.max(0, Math.min(1, (e.clientX - rect.left - 10) / Math.max(1, rect.width - 20)));
    const ny = Math.max(0, Math.min(1, 1 - (e.clientY - rect.top - 12) / Math.max(1, rect.height - 24)));
    const spd = Math.round((minS + ny * (maxS - minS)) * 20) / 20;
    return { pos: Math.round(nx * 100) / 100, speed: Math.max(minS, Math.min(maxS, spd)) };
  };

  let pathD = '';
  for (let i = 0; i <= 48; i++) {
    const u = i / 48;
    const x = toX(u);
    const y = toY(evalSpeedCurveAt(sorted, u));
    pathD += i === 0 ? `M ${x.toFixed(1)} ${y.toFixed(1)}` : ` L ${x.toFixed(1)} ${y.toFixed(1)}`;
  }
  const areaD = `${pathD} L ${toX(1).toFixed(1)} ${H - 12} L ${toX(0).toFixed(1)} ${H - 12} Z`;
  const headX = toX(Math.max(0, Math.min(1, relProgress)));

  return (
    <div className="rounded-lg bg-zinc-950 border border-zinc-800 p-2 space-y-1.5 select-none">
      <div className="flex items-center justify-between text-[10px] text-zinc-400 font-mono">
        <span>4.0× Fast</span>
        <span className="text-indigo-400">Drag dots to sculpt curve</span>
        <span>0.2× Slo-Mo</span>
      </div>
      <svg viewBox={`0 0 ${W} ${H}`} className="w-full h-[114px] overflow-visible">
        {[4, 2, 1, 0.5].map((refS) => (
          <g key={refS}>
            <line
              x1="10"
              y1={toY(refS)}
              x2={W - 10}
              y2={toY(refS)}
              stroke={refS === 1 ? 'rgba(99,102,241,0.45)' : 'rgba(255,255,255,0.08)'}
              strokeDasharray={refS === 1 ? '4 3' : '2 3'}
              strokeWidth="1"
            />
            <text x="12" y={toY(refS) - 2} fill="rgba(161,161,170,0.65)" fontSize="8" fontFamily="monospace">
              {refS}×
            </text>
          </g>
        ))}
        <path d={areaD} fill="rgba(99,102,241,0.16)" />
        <path d={pathD} fill="none" stroke="#6366f1" strokeWidth="2.4" strokeLinecap="round" />
        <line x1={headX} y1="6" x2={headX} y2={H - 8} stroke="#f43f5e" strokeWidth="1.4" opacity="0.8" />
        {sorted.map((pt, idx) => {
          const cx = toX(pt.pos);
          const cy = toY(pt.speed);
          const isEdge = idx === 0 || idx === sorted.length - 1;
          return (
            <g
              key={idx}
              style={{ cursor: 'grab' }}
              onPointerDown={(e) => {
                e.stopPropagation();
                const svg = e.currentTarget.ownerSVGElement;
                const onMove = (ev) => {
                  const next = fromClient(ev, svg);
                  const updated = sorted.map((p, pi) =>
                    pi === idx
                      ? {
                          pos: isEdge ? (idx === 0 ? 0 : 1) : Math.max(0.05, Math.min(0.95, next.pos)),
                          speed: next.speed,
                        }
                      : p
                  );
                  onChange(updated.sort((a, b) => a.pos - b.pos));
                };
                const onUp = () => {
                  window.removeEventListener('pointermove', onMove);
                  window.removeEventListener('pointerup', onUp);
                };
                window.addEventListener('pointermove', onMove);
                window.addEventListener('pointerup', onUp);
              }}
            >
              <circle cx={cx} cy={cy} r="7" fill="#4f46e5" stroke="#ffffff" strokeWidth="2" />
              <text
                x={cx}
                y={cy - 10}
                textAnchor="middle"
                fill="#e4e4e7"
                fontSize="8.5"
                fontFamily="monospace"
                fontWeight="700"
              >
                {pt.speed.toFixed(1)}×
              </text>
            </g>
          );
        })}
      </svg>
      <div className="flex items-center justify-between gap-1.5 pt-0.5">
        <button
          type="button"
          onClick={() => {
            const p = Math.max(0.1, Math.min(0.9, Math.round(relProgress * 100) / 100 || 0.5));
            const next = [...sorted, { pos: p, speed: Math.round(evalSpeedCurveAt(sorted, p) * 20) / 20 }].sort(
              (a, b) => a.pos - b.pos
            );
            onChange(next);
          }}
          className="px-2 py-1 rounded bg-zinc-800 hover:bg-zinc-700 text-[10px] font-semibold text-zinc-200 cursor-pointer"
        >
          + Add Point
        </button>
        {sorted.length > 3 && (
          <button
            type="button"
            onClick={() => onChange(sorted.filter((_, i) => i !== Math.floor(sorted.length / 2)))}
            className="px-2 py-1 rounded bg-zinc-800 hover:bg-zinc-700 text-[10px] font-semibold text-zinc-300 cursor-pointer"
          >
            - Remove Mid
          </button>
        )}
        <button
          type="button"
          onClick={() =>
            onChange([
              { pos: 0, speed: 1.0 },
              { pos: 0.5, speed: 1.0 },
              { pos: 1, speed: 1.0 },
            ])
          }
          className="px-2 py-1 rounded bg-zinc-800 hover:bg-zinc-700 text-[10px] font-semibold text-amber-400 cursor-pointer"
        >
          Reset 1×
        </button>
      </div>
    </div>
  );
}

export const GRAPHIC_PRESETS = [
  { id: 'lower_third', label: 'Lower Third Bar', text: 'SPEAKER NAME · TITLE', fillColor: '#111214', accentColor: '#E04F33', widthPct: 60, heightPct: 11, posX: 50, posY: 82 },
  { id: 'glass_card', label: 'Cyber Glass HUD Card', text: 'LIVE METRIC · 4K 60FPS', fillColor: '#1E293B', accentColor: '#06B6D4', widthPct: 62, heightPct: 12, posX: 50, posY: 78 },
  { id: 'accent_pill', label: 'Kinetic Accent Pill', text: 'NEW RELEASE 2026', fillColor: '#E04F33', accentColor: '#F8F6F0', widthPct: 44, heightPct: 9, posX: 50, posY: 72 },
  { id: 'subscribe_pill', label: 'Subscribe CTA Pill', text: 'SUBSCRIBE & HIT BELL', fillColor: '#DC2626', accentColor: '#FFFFFF', widthPct: 42, heightPct: 9, posX: 50, posY: 86 },
  { id: 'progress_bar', label: 'Top Progress Bar', text: '', fillColor: '#10B981', accentColor: '#10B981', widthPct: 96, heightPct: 2, posX: 50, posY: 3 },
  { id: 'highlight_box', label: 'Editorial Callout Box', text: 'KEY TAKEAWAY', fillColor: '#E5A93B', accentColor: '#111214', widthPct: 46, heightPct: 12, posX: 50, posY: 22 },
];

function ColorWheel({ label, value = { r: 0, g: 0, b: 0 }, onChange }) {
  const wheelRef = useState(null);
  // Convert rgb offset (-0.5..0.5) to puck (dx, dy) in -1..1
  const dx = Math.max(-1, Math.min(1, (Number(value.r || 0) - Number(value.b || 0)) * 1.4));
  const dy = Math.max(-1, Math.min(1, (Number(value.g || 0) - (Number(value.r || 0) + Number(value.b || 0)) * 0.5) * 1.4));

  const updateFromPointer = (e, el) => {
    const rect = el.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    const rad = rect.width / 2;
    let nx = (e.clientX - cx) / rad;
    let ny = (e.clientY - cy) / rad;
    const dist = Math.hypot(nx, ny);
    if (dist > 1) {
      nx /= dist;
      ny /= dist;
    }
    const r = Math.round(nx * 0.45 * 100) / 100;
    const g = Math.round(ny * 0.45 * 100) / 100;
    const b = Math.round((-nx * 0.45) * 100) / 100;
    onChange({ r, g, b });
  };

  return (
    <div className="flex flex-col items-center gap-1">
      <div
        onPointerDown={(e) => {
          const el = e.currentTarget;
          updateFromPointer(e, el);
          const onMove = (ev) => updateFromPointer(ev, el);
          const onUp = () => {
            window.removeEventListener('pointermove', onMove);
            window.removeEventListener('pointerup', onUp);
          };
          window.addEventListener('pointermove', onMove);
          window.addEventListener('pointerup', onUp);
        }}
        style={{
          background:
            'conic-gradient(from 90deg, #ef4444, #f59e0b, #22c55e, #06b6d4, #3b82f6, #a855f7, #ef4444)',
        }}
        className="w-16 h-16 rounded-full relative cursor-crosshair border-2 border-zinc-700 shadow-inner select-none"
      >
        <div
          style={{
            background: 'radial-gradient(circle, rgba(24,24,27,0.85) 0%, rgba(24,24,27,0.12) 72%, transparent 100%)',
          }}
          className="absolute inset-0 rounded-full pointer-events-none"
        />
        <span
          style={{
            left: `${50 + dx * 38}%`,
            top: `${50 + dy * 38}%`,
          }}
          className="pointer-events-none absolute w-3 h-3 -ml-1.5 -mt-1.5 rounded-full bg-white border-2 border-zinc-950 shadow"
        />
      </div>
      <div className="flex items-center gap-1">
        <span className="text-[10px] font-semibold text-zinc-400">{label}</span>
        {(value.r || value.g || value.b) ? (
          <button
            type="button"
            onClick={() => onChange({ r: 0, g: 0, b: 0 })}
            title={`Reset ${label}`}
            className="text-[9px] text-indigo-400 hover:underline cursor-pointer"
          >
            ↺
          </button>
        ) : null}
      </div>
    </div>
  );
}

const AI_PROMPT_SUGGESTIONS = [
  {
    label: '45s Fast Short',
    prompt:
      'Make this a fast-paced 45s YouTube Short with punchy jump cuts, silence removal, subtle whoosh SFX, and kinetic captions',
  },
  {
    label: 'Cinematic Doc',
    prompt:
      'Clean documentary pacing: trim dead air, smooth cross dissolves, warm cinematic color look, ducked background music',
  },
  {
    label: 'Tighten Intro',
    prompt:
      'Make the intro 2 seconds tighter and swap the second transition to whip pan with a subtle pop sound effect',
  },
];

function SliderField({ label, value, min, max, step = 1, unit = '', onChange, onAddKeyframe, hasKeyframe }) {
  return (
    <div className="space-y-1">
      <div className="flex items-center justify-between text-[11px]">
        <span className="flex items-center gap-1.5 text-zinc-400">
          {onAddKeyframe && (
            <button
              type="button"
              onClick={onAddKeyframe}
              title={`Add ${label} Keyframe at Playhead`}
              className={`w-3.5 h-3.5 rounded-xs flex items-center justify-center transition-colors cursor-pointer ${
                hasKeyframe
                  ? 'text-amber-400 hover:text-amber-300'
                  : 'text-zinc-500 hover:text-indigo-400'
              }`}
            >
              <span className={`inline-block w-2 h-2 rotate-45 border ${hasKeyframe ? 'bg-amber-400 border-amber-300' : 'border-current'}`} />
            </button>
          )}
          {label}
        </span>
        <span className="font-mono text-zinc-200 tabular-nums">
          {value}
          {unit}
        </span>
      </div>
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
        className="w-full accent-indigo-500 h-1.5 cursor-pointer"
      />
    </div>
  );
}

const INSPECTOR_TABS = [
  { id: 'ai', label: 'AI', icon: Wand2 },
  { id: 'transform', label: 'Edit', icon: Sliders },
  { id: 'speed', label: 'Speed', icon: Gauge },
  { id: 'color', label: 'Color', icon: Palette },
  { id: 'fx', label: 'Trans', icon: Sparkles },
  { id: 'audio', label: 'Audio', icon: Volume2 },
];

const QUICK_STYLE_PRESETS = [
  { id: 'cinematic_wedding_montage', label: 'Cinematic Wedding', badge: 'Slow-Mo + Drops + PiP' },
  { id: 'lyric_story_match', label: 'Lyric-Story Match', badge: 'Matches What Audio Says' },
  { id: 'highlight_teaser_60s', label: 'Teaser 60s Cut', badge: 'Fast 60s Trailer' },
  { id: 'beat_synced_reel', label: 'Beat-Synced Fast', badge: 'Speed Ramps' },
  { id: 'split_screen_pip', label: 'PiP & Double-Exp', badge: 'Multi-Layer' },
  { id: 'travel_film', label: 'Travel & Drone', badge: 'Teal-Orange' },
  { id: 'luxury_bw_film', label: 'Noir B&W Film', badge: 'Monochrome' },
  { id: 'minimal_documentary', label: 'Clean Story', badge: 'Silence Trim' },
];

export default function EditorInspector({
  activeTab = 'ai',
  onTabChange,
  selectedClip,
  playhead,
  onUpdateClip,
  onDetachAudio,
  hasCopiedFx = false,
  onCopyEffects,
  onPasteEffects,
  onRunAiAutoEdit,
  onEnhanceAiPrompt,
  aiEditing,
  aiHistory = [],
  onRevertAiEdit,
  onGenerateCaptions,
  captionLoading,
}) {
  const [aiPrompt, setAiPrompt] = useState('');
  const [aiStylePreset, setAiStylePreset] = useState('');
  const [enhancingAi, setEnhancingAi] = useState(false);
  const [beatMeta, setBeatMeta] = useState(null);
  const [kfProp, setKfProp] = useState('scale');
  const [kfVal, setKfVal] = useState(115);
  const [kfEasing, setKfEasing] = useState('ease-out');

  const patchClip = (patch) => {
    if (!selectedClip) return;
    onUpdateClip(selectedClip.id, patch);
  };

  const tr = selectedClip?.transform || {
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
  const fl = selectedClip?.filters || {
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
  };
  const aud = selectedClip?.audio || {
    volume: 100,
    fadeInSec: 0,
    fadeOutSec: 0,
    normalize: false,
    noiseReduction: false,
    duckUnderSpeech: false,
  };
  const txtSt = selectedClip?.textStyle || {
    fontFamily: 'Arial',
    fontSize: 56,
    color: '#FFFFFF',
    strokeColor: '#12081A',
    bgColor: '#18181b',
    bgOpacity: 0.78,
    posX: 50,
    posY: 82,
    animation: 'pop',
  };

  const addKeyframe = (propOverride, valOverride) => {
    if (!selectedClip) return;
    const prop = propOverride || kfProp;
    const val = valOverride !== undefined ? Number(valOverride) : Number(kfVal);
    const rel = Math.max(
      0,
      Math.min(selectedClip.durationSec || 2, playhead - (selectedClip.startSec || 0))
    );
    const nextKf = [
      ...(selectedClip.keyframes || []),
      {
        id: `kf_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        timeSec: Math.round(rel * 100) / 100,
        property: prop,
        value: val,
        easing: kfEasing,
      },
    ].sort((a, b) => a.timeSec - b.timeSec);
    patchClip({ keyframes: nextKf });
  };

  const applyMotionPreset = (presetId) => {
    if (!selectedClip) return;
    const dur = Math.max(0.5, Number(selectedClip.durationSec || 3));
    const endT = Math.round(dur * 100) / 100;
    const mk = (t, property, value) => ({
      id: `kf_${Date.now()}_${property}_${t}`,
      timeSec: t,
      property,
      value,
      easing: 'ease-out',
    });
    let next = [];
    if (presetId === 'zoom_in') next = [mk(0, 'scale', 100), mk(endT, 'scale', 120)];
    else if (presetId === 'zoom_out') next = [mk(0, 'scale', 122), mk(endT, 'scale', 100)];
    else if (presetId === 'pan_left') next = [mk(0, 'scale', 112), mk(0, 'posX', 56), mk(endT, 'posX', 44)];
    else if (presetId === 'fade_in_out') next = [mk(0, 'opacity', 0), mk(Math.min(0.6, dur * 0.2), 'opacity', 100), mk(Math.max(0.6, dur - 0.6), 'opacity', 100), mk(endT, 'opacity', 0)];
    patchClip({ keyframes: next });
  };

  return (
    <div className="flex flex-col h-full bg-zinc-900 rounded-xl border border-zinc-800 overflow-hidden">
      {/* Pro 6-Tab Flat Underline Header */}
      <div className="grid grid-cols-6 border-b border-zinc-800 bg-zinc-950/60">
        {INSPECTOR_TABS.map((t) => {
          const isActive = activeTab === t.id;
          const isText =
            t.id === 'audio' &&
            (selectedClip?.kind === 'TEXT' || selectedClip?.kind === 'CAPTION' || selectedClip?.kind === 'GRAPHIC');
          const Icon = isText ? Type : t.icon;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => onTabChange?.(t.id)}
              className={`py-2.5 px-1 text-[11px] font-semibold flex items-center justify-center gap-1 border-b-2 transition-colors cursor-pointer ${
                isActive
                  ? 'border-indigo-500 text-indigo-400 bg-zinc-900'
                  : 'border-transparent text-zinc-400 hover:text-zinc-200'
              }`}
            >
              <Icon className={`w-3.5 h-3.5 ${isActive ? 'text-indigo-400' : ''}`} />
              <span>{isText ? 'Text' : t.label}</span>
            </button>
          );
        })}
      </div>

      <div className="flex-1 overflow-y-auto p-3.5 space-y-4">
        {/* TAB 1: AUTONOMOUS AI AUTO-EDIT */}
        {activeTab === 'ai' && (
          <div className="space-y-3.5">
            <div className="p-3.5 rounded-xl bg-zinc-950/60 border border-zinc-800 space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold text-zinc-100 flex items-center gap-1.5">
                  <Wand2 className="w-3.5 h-3.5 text-zinc-300" />
                  Autonomous AI Auto-Edit
                </span>
                <Badge variant="secondary">Footage-Aware</Badge>
              </div>
              <p className="text-[11px] text-slate-400 leading-relaxed">
                Analyzes uploaded clips &amp; audio beats (BPM, energy drops, speech), then builds a
                beat-synced multi-layer edit with speed ramps, PiP, double-exposure, color LUTs &amp; SFX.
              </p>

              {/* Reference-Informed Style Presets */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-[10px] font-semibold text-zinc-400">
                  <span>Editing Style Preset</span>
                  {aiStylePreset && (
                    <button
                      type="button"
                      onClick={() => setAiStylePreset('')}
                      className="text-indigo-400 hover:underline cursor-pointer"
                    >
                      Reset Auto
                    </button>
                  )}
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {QUICK_STYLE_PRESETS.map((p) => {
                    const active = aiStylePreset === p.id;
                    return (
                      <button
                        key={p.id}
                        type="button"
                        onClick={() => setAiStylePreset(active ? '' : p.id)}
                        title={p.badge}
                        className={`px-2 py-1 rounded-md text-[10px] font-semibold border transition-colors cursor-pointer ${
                          active
                            ? 'btn-primary-ink border-indigo-500'
                            : 'bg-zinc-900 hover:bg-zinc-800 border-zinc-700 text-zinc-300'
                        }`}
                      >
                        {p.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              <Textarea
                rows={4}
                value={aiPrompt}
                onChange={(e) => setAiPrompt(e.target.value)}
                placeholder="Describe your edit: e.g. Sync full montage to song beats, slow-mo on calm, fast→slow→fast speed ramps on drops, PiP & double-exposure, mute all videos except intro, no text on faces..."
                className="text-xs bg-zinc-950"
              />

              {beatMeta?.bpm && (
                <div className="px-2.5 py-1.5 rounded-lg bg-emerald-500/10 border border-emerald-500/30 text-[10px] font-medium text-emerald-400 flex items-center justify-between gap-2">
                  <span>Audio: {Math.round(beatMeta.bpm)} BPM · {(beatMeta.dropTimes || []).length} Drop(s)</span>
                  <span>{beatMeta.beatCount} Beats Mapped</span>
                </div>
              )}

              <div className="grid grid-cols-2 gap-2">
                {onEnhanceAiPrompt && (
                  <Button
                    type="button"
                    variant="secondary"
                    size="sm"
                    className="h-9"
                    disabled={enhancingAi || aiEditing}
                    onClick={async () => {
                      setEnhancingAi(true);
                      try {
                        const res = await onEnhanceAiPrompt(aiPrompt, aiStylePreset);
                        if (res?.enhancedPrompt) setAiPrompt(res.enhancedPrompt);
                        if (res?.audioBeats) setBeatMeta(res.audioBeats);
                      } finally {
                        setEnhancingAi(false);
                      }
                    }}
                  >
                    {enhancingAi ? (
                      <>
                        <Loader2 className="w-3.5 h-3.5 animate-spin" /> Analyzing...
                      </>
                    ) : (
                      <>
                        <Wand2 className="w-3.5 h-3.5" /> Enhance Prompt
                      </>
                    )}
                  </Button>
                )}

                <Button
                  type="button"
                  variant="brand"
                  size="sm"
                  className={onEnhanceAiPrompt ? 'h-9' : 'col-span-2 h-9'}
                  disabled={aiEditing || !aiPrompt.trim()}
                  onClick={() => onRunAiAutoEdit(aiPrompt, aiStylePreset)}
                >
                  {aiEditing ? (
                    <>
                      <Loader2 className="w-3.5 h-3.5 animate-spin" /> Building...
                    </>
                  ) : (
                    <>
                      <Sparkles className="w-3.5 h-3.5" /> Run AI Auto-Edit
                    </>
                  )}
                </Button>
              </div>

              <Button
                type="button"
                variant="secondary"
                size="sm"
                className="w-full"
                disabled={captionLoading}
                onClick={onGenerateCaptions}
              >
                {captionLoading ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Captions className="w-3.5 h-3.5 text-zinc-300" />
                )}
                {captionLoading ? 'Generating Captions...' : 'Auto-Generate Synced Word Captions'}
              </Button>
            </div>

            {/* AI Edit History */}
            <div className="space-y-2">
              <p className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
                AI Edit History ({aiHistory.length})
              </p>
              {aiHistory.length === 0 ? (
                <p className="text-[11px] text-slate-500">
                  No AI edits applied yet. Upload footage and click Run AI Auto-Edit above.
                </p>
              ) : (
                aiHistory.slice(0, 6).map((h) => (
                  <div
                    key={h.id}
                    className="p-3 rounded-xl bg-zinc-950/60 border border-zinc-800 space-y-2 text-[11px]"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <p className="font-medium text-slate-200 line-clamp-2">{h.prompt}</p>
                      <Badge variant="success" className="shrink-0">
                        <CheckCircle2 className="w-2.5 h-2.5" /> Applied
                      </Badge>
                    </div>
                    {h.changesSummary && (
                      <p className="text-slate-400 leading-snug text-[10px]">{h.changesSummary}</p>
                    )}
                    {h.beforeTimelineJson && (
                      <button
                        type="button"
                        onClick={() => onRevertAiEdit(h.beforeTimelineJson)}
                        className="inline-flex items-center gap-1 text-[10px] font-semibold text-amber-400 hover:text-amber-300"
                      >
                        <RotateCcw className="w-3 h-3" /> Revert Edit
                      </button>
                    )}
                  </div>
                ))
              )}
            </div>
          </div>
        )}

        {/* TAB 2: TRANSFORM, SPEED, CHROMA KEY & KEYFRAMES */}
        {activeTab === 'transform' && (
          <div className="space-y-3.5">
            {!selectedClip ? (
              <p className="text-xs text-slate-500 py-10 text-center">
                Select any clip on the timeline to adjust Scale, Position, Speed &amp; Keyframes.
              </p>
            ) : (
              <>
                <div className="flex items-center justify-between pb-2 border-b border-zinc-800 gap-1">
                  <span className="text-xs font-bold text-zinc-100 truncate max-w-[140px]">
                    {selectedClip.name}
                  </span>
                  <div className="flex items-center gap-1 shrink-0">
                    {onCopyEffects && (
                      <button
                        type="button"
                        onClick={() => onCopyEffects(selectedClip)}
                        title="Copy Effects, Color & Transitions"
                        className="px-1.5 py-0.5 rounded bg-zinc-800 hover:bg-zinc-700 border border-zinc-700 text-[10px] font-medium text-zinc-200 cursor-pointer"
                      >
                        Copy FX
                      </button>
                    )}
                    {onPasteEffects && hasCopiedFx && (
                      <button
                        type="button"
                        onClick={() => onPasteEffects(selectedClip.id)}
                        title="Paste Copied Effects onto Selected Clip(s)"
                        className="px-1.5 py-0.5 rounded bg-indigo-600 hover:bg-indigo-500 text-[10px] font-semibold text-white cursor-pointer"
                      >
                        Paste FX
                      </button>
                    )}
                  </div>
                </div>

                {selectedClip.kind === 'MOTION_BG' && (
                  <div className="p-2.5 rounded-lg bg-zinc-950/60 border border-zinc-800 space-y-2">
                    <p className="text-[10px] font-bold uppercase tracking-wider text-indigo-400">
                      After Effects Motion Background
                    </p>
                    <Select
                      value={selectedClip.motionBgStyle?.pattern || 'concentric_waves'}
                      onChange={(e) =>
                        patchClip({
                          motionBgStyle: { ...(selectedClip.motionBgStyle || {}), pattern: e.target.value },
                        })
                      }
                      className="w-full h-8 text-xs"
                    >
                      <option value="concentric_waves">Concentric Broadcast Waves</option>
                      <option value="kinetic_ribbon">Kinetic Scrolling Wall</option>
                      <option value="signal_equalizer">Signal Equalizer Bars</option>
                      <option value="swiss_grid">Swiss 1px Architectural Grid</option>
                      <option value="split_panels">Split Color-Block Curtain</option>
                      <option value="orbital_rings">Orbital Tech Rings</option>
                    </Select>
                    <div className="grid grid-cols-3 gap-2 text-[10px]">
                      <label className="space-y-1">
                        <span className="text-zinc-400 block">Canvas</span>
                        <input
                          type="color"
                          value={selectedClip.motionBgStyle?.bgColor || '#111214'}
                          onChange={(e) =>
                            patchClip({
                              motionBgStyle: { ...(selectedClip.motionBgStyle || {}), bgColor: e.target.value },
                            })
                          }
                          className="w-full h-7 rounded bg-zinc-950 border border-zinc-700"
                        />
                      </label>
                      <label className="space-y-1">
                        <span className="text-zinc-400 block">Accent</span>
                        <input
                          type="color"
                          value={selectedClip.motionBgStyle?.accentColor || '#E04F33'}
                          onChange={(e) =>
                            patchClip({
                              motionBgStyle: { ...(selectedClip.motionBgStyle || {}), accentColor: e.target.value },
                            })
                          }
                          className="w-full h-7 rounded bg-zinc-950 border border-zinc-700"
                        />
                      </label>
                      <label className="space-y-1">
                        <span className="text-zinc-400 block">Secondary</span>
                        <input
                          type="color"
                          value={selectedClip.motionBgStyle?.secondaryColor || '#E5A93B'}
                          onChange={(e) =>
                            patchClip({
                              motionBgStyle: { ...(selectedClip.motionBgStyle || {}), secondaryColor: e.target.value },
                            })
                          }
                          className="w-full h-7 rounded bg-zinc-950 border border-zinc-700"
                        />
                      </label>
                    </div>
                  </div>
                )}

                <SliderField
                  label="Scale"
                  value={tr.scale ?? 100}
                  min={10}
                  max={250}
                  unit="%"
                  hasKeyframe={(selectedClip.keyframes || []).some((k) => k.property === 'scale')}
                  onAddKeyframe={() => addKeyframe('scale', tr.scale ?? 100)}
                  onChange={(v) => patchClip({ transform: { ...tr, scale: v } })}
                />
                <div className="grid grid-cols-2 gap-2">
                <SliderField
                    label="Pos X"
                    value={tr.posX ?? 50}
                    min={0}
                    max={100}
                    unit="%"
                    hasKeyframe={(selectedClip.keyframes || []).some((k) => k.property === 'posX')}
                    onAddKeyframe={() => addKeyframe('posX', tr.posX ?? 50)}
                    onChange={(v) => patchClip({ transform: { ...tr, posX: v } })}
                  />
                <SliderField
                    label="Pos Y"
                    value={tr.posY ?? 50}
                    min={0}
                    max={100}
                    unit="%"
                    hasKeyframe={(selectedClip.keyframes || []).some((k) => k.property === 'posY')}
                    onAddKeyframe={() => addKeyframe('posY', tr.posY ?? 50)}
                    onChange={(v) => patchClip({ transform: { ...tr, posY: v } })}
                  />
                </div>
                <div className="grid grid-cols-2 gap-2">
                <SliderField
                    label="Rotation"
                    value={tr.rotation ?? 0}
                    min={-180}
                    max={180}
                    unit="°"
                    hasKeyframe={(selectedClip.keyframes || []).some((k) => k.property === 'rotation')}
                    onAddKeyframe={() => addKeyframe('rotation', tr.rotation ?? 0)}
                    onChange={(v) => patchClip({ transform: { ...tr, rotation: v } })}
                  />
                <SliderField
                    label="Opacity"
                    value={tr.opacity ?? 100}
                    min={0}
                    max={100}
                    unit="%"
                    hasKeyframe={(selectedClip.keyframes || []).some((k) => k.property === 'opacity')}
                    onAddKeyframe={() => addKeyframe('opacity', tr.opacity ?? 100)}
                    onChange={(v) => patchClip({ transform: { ...tr, opacity: v } })}
                  />
                </div>

                {/* Premiere 1-Click Keyframe Motion Presets */}
                <div className="space-y-1.5 pt-1">
                  <p className="text-[10px] font-semibold uppercase tracking-wider text-zinc-400">
                    1-Click Keyframe Animations
                  </p>
                  <div className="grid grid-cols-2 gap-1.5">
                    {[
                      { id: 'zoom_in', label: 'Ken Burns Zoom In' },
                      { id: 'zoom_out', label: 'Smooth Zoom Out' },
                      { id: 'pan_left', label: 'Cinematic Pan' },
                      { id: 'fade_in_out', label: 'Fade In & Out' },
                    ].map((pr) => (
                      <button
                        key={pr.id}
                        type="button"
                        onClick={() => applyMotionPreset(pr.id)}
                        className="px-2 py-1 rounded-md bg-zinc-800 hover:bg-zinc-700 border border-zinc-700 text-[10px] font-medium text-zinc-200 cursor-pointer"
                      >
                        ◆ {pr.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <Button
                    type="button"
                    variant={tr.flipH ? 'brand' : 'secondary'}
                    size="sm"
                    className="flex-1"
                    onClick={() => patchClip({ transform: { ...tr, flipH: !tr.flipH } })}
                  >
                    <FlipHorizontal className="w-3.5 h-3.5" /> Flip H
                  </Button>
                  <Button
                    type="button"
                    variant={tr.flipV ? 'brand' : 'secondary'}
                    size="sm"
                    className="flex-1"
                    onClick={() => patchClip({ transform: { ...tr, flipV: !tr.flipV } })}
                  >
                    <FlipVertical className="w-3.5 h-3.5" /> Flip V
                  </Button>
                </div>

                <div className="space-y-1">
                  <label className="text-[11px] text-slate-400">Blend Mode</label>
                  <Select
                    value={tr.blendMode || 'normal'}
                    onChange={(e) => patchClip({ transform: { ...tr, blendMode: e.target.value } })}
                    className="w-full h-8 text-xs"
                  >
                    <option value="normal">Normal</option>
                    <option value="screen">Screen</option>
                    <option value="multiply">Multiply</option>
                    <option value="overlay">Overlay</option>
                    <option value="lighten">Lighten</option>
                  </Select>
                </div>

                <div className="pt-2 border-t border-zinc-800 flex items-center justify-between gap-2">
                  <span className="text-[11px] text-zinc-400">
                    Speed:{' '}
                    <strong className="text-zinc-100 font-mono">
                      {selectedClip.speedCurve?.enabled ? 'Curve Ramp' : `${Number(selectedClip.speed ?? 1).toFixed(2)}×`}
                    </strong>
                  </span>
                  <button
                    type="button"
                    onClick={() => onTabChange?.('speed')}
                    className="px-2 py-1 rounded bg-indigo-600/20 hover:bg-indigo-600/30 border border-indigo-500/40 text-[10px] font-semibold text-indigo-300 cursor-pointer"
                  >
                    Open Speed &amp; Curves →
                  </button>
                </div>

                <div className="pt-2 border-t border-slate-800 space-y-2">
                  <label className="flex items-center gap-2 text-xs font-semibold text-slate-200 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={Boolean(selectedClip.chromaKey?.enabled)}
                      onChange={(e) =>
                        patchClip({
                          chromaKey: {
                            color: '#00FF00',
                            similarity: 0.25,
                            blend: 0.1,
                            ...(selectedClip.chromaKey || {}),
                            enabled: e.target.checked,
                          },
                        })
                      }
                    />
                    Green Screen Removal
                  </label>
                  {selectedClip.chromaKey?.enabled && (
                    <div className="flex items-center gap-2">
                      <input
                        type="color"
                        value={selectedClip.chromaKey.color || '#00FF00'}
                        onChange={(e) =>
                          patchClip({
                            chromaKey: { ...selectedClip.chromaKey, color: e.target.value },
                          })
                        }
                        className="h-7 w-10 rounded bg-slate-950 border border-slate-700"
                      />
                <SliderField
                        label="Tolerance"
                        value={Math.round((selectedClip.chromaKey.similarity ?? 0.25) * 100)}
                        min={5}
                        max={75}
                        unit="%"
                        onChange={(v) =>
                          patchClip({
                            chromaKey: { ...selectedClip.chromaKey, similarity: v / 100 },
                          })
                        }
                      />
                    </div>
                  )}
                </div>

                <div className="pt-2 border-t border-slate-800 space-y-2">
                  <p className="text-[11px] font-semibold text-slate-300">
                    Keyframes ({(selectedClip.keyframes || []).length})
                  </p>
                  <div className="flex items-center gap-1.5">
                    <Select
                      value={kfProp}
                      onChange={(e) => setKfProp(e.target.value)}
                      className="h-7 text-[11px] flex-1"
                    >
                      <option value="scale">Scale (%)</option>
                      <option value="posX">Pos X (%)</option>
                      <option value="posY">Pos Y (%)</option>
                      <option value="opacity">Opacity (%)</option>
                    </Select>
                    <Input
                      type="number"
                      value={kfVal}
                      onChange={(e) => setKfVal(e.target.value)}
                      className="h-7 w-16 text-[11px] px-2"
                    />
                    <Button
                      type="button"
                      variant="secondary"
                      size="sm"
                      className="h-7 px-2"
                      onClick={addKeyframe}
                    >
                      <Plus className="w-3 h-3" />
                    </Button>
                  </div>
                  {(selectedClip.keyframes || []).map((k) => (
                    <div
                      key={k.id}
                      className="flex items-center justify-between text-[11px] bg-zinc-950 border border-zinc-800 px-2.5 py-1 rounded-lg"
                    >
                      <span className="font-mono text-zinc-300">
                        @{k.timeSec}s · {k.property}: <strong className="text-zinc-100">{k.value}</strong>
                      </span>
                      <button
                        type="button"
                        onClick={() =>
                          patchClip({
                            keyframes: (selectedClip.keyframes || []).filter((x) => x.id !== k.id),
                          })
                        }
                        className="text-slate-500 hover:text-rose-400"
                      >
                        <Trash2 className="w-3 h-3" />
                      </button>
                    </div>
                  ))}
                </div>
              </>
            )}
          </div>
        )}

        {/* TAB 2.5: SPEED · SLOW-MO · FAST-MO · INTERACTIVE SPEED CURVE RAMPING */}
        {activeTab === 'speed' && (
          <div className="space-y-3.5">
            {!selectedClip ? (
              <p className="text-xs text-zinc-500 py-10 text-center">
                Select any video or audio clip on the timeline to apply Slow-Mo, Fast-Mo, Smooth Optical Blending, or Speed Ramp Curves.
              </p>
            ) : (
              <>
                <div className="flex items-center justify-between pb-2 border-b border-zinc-800 gap-2">
                  <span className="text-xs font-bold text-zinc-100 truncate flex items-center gap-1.5">
                    <Gauge className="w-3.5 h-3.5 text-indigo-400 shrink-0" />
                    {selectedClip.name}
                  </span>
                  <div className="inline-flex rounded-md bg-zinc-950 border border-zinc-800 p-0.5 text-[10px] shrink-0">
                    <button
                      type="button"
                      onClick={() => {
                        const srcSpan = Math.max(
                          0.2,
                          Number(selectedClip.outSec || 0) - Number(selectedClip.inSec || 0) ||
                            Number(selectedClip.sourceDurationSec || selectedClip.durationSec || 4)
                        );
                        const spd = Math.max(0.15, Number(selectedClip.speed || 1));
                        patchClip({
                          speedCurve: { ...(selectedClip.speedCurve || {}), enabled: false },
                          durationSec: Math.round(Math.max(0.25, srcSpan / spd) * 100) / 100,
                        });
                      }}
                      className={`px-2 py-0.5 rounded font-semibold cursor-pointer ${
                        !selectedClip.speedCurve?.enabled
                          ? 'bg-indigo-600 text-white'
                          : 'text-zinc-400 hover:text-zinc-200'
                      }`}
                    >
                      Constant
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        const existingPts =
                          selectedClip.speedCurve?.points?.length >= 2
                            ? selectedClip.speedCurve.points
                            : SPEED_CURVE_PRESETS[2].points;
                        const avgSpd = calcCurveAverageSpeed(existingPts);
                        const srcSpan = Math.max(
                          0.2,
                          Number(selectedClip.outSec || 0) - Number(selectedClip.inSec || 0) ||
                            Number(selectedClip.sourceDurationSec || selectedClip.durationSec || 4)
                        );
                        patchClip({
                          speedCurve: {
                            enabled: true,
                            preset: selectedClip.speedCurve?.preset || 'hero_time',
                            points: existingPts,
                          },
                          smoothSloMo: selectedClip.smoothSloMo !== false,
                          durationSec: Math.round(Math.max(0.3, srcSpan / avgSpd) * 100) / 100,
                        });
                      }}
                      className={`px-2 py-0.5 rounded font-semibold cursor-pointer ${
                        selectedClip.speedCurve?.enabled
                          ? 'bg-indigo-600 text-white'
                          : 'text-zinc-400 hover:text-zinc-200'
                      }`}
                    >
                      Curve Ramp
                    </button>
                  </div>
                </div>

                {!selectedClip.speedCurve?.enabled ? (
                  <div className="space-y-3">
                    <div className="space-y-1.5">
                      <p className="text-[10px] font-bold uppercase tracking-wider text-zinc-400">
                        Quick Slow-Mo &amp; Fast-Mo Presets
                      </p>
                      <div className="grid grid-cols-4 gap-1.5">
                        {[
                          { v: 0.25, lbl: '0.25×', sub: 'Ultra Slo' },
                          { v: 0.5, lbl: '0.5×', sub: 'Slo-Mo' },
                          { v: 0.75, lbl: '0.75×', sub: 'Smooth' },
                          { v: 1, lbl: '1×', sub: 'Normal' },
                          { v: 1.5, lbl: '1.5×', sub: 'Brisk' },
                          { v: 2, lbl: '2×', sub: 'Fast' },
                          { v: 3, lbl: '3×', sub: 'Hyper' },
                          { v: 4, lbl: '4×', sub: 'Timelapse' },
                        ].map((sp) => {
                          const active = Math.abs((selectedClip.speed ?? 1) - sp.v) < 0.02;
                          return (
                            <button
                              key={sp.v}
                              type="button"
                              onClick={() => {
                                const srcSpan = Math.max(
                                  0.2,
                                  Number(selectedClip.outSec || 0) - Number(selectedClip.inSec || 0) ||
                                    Number(selectedClip.sourceDurationSec || selectedClip.durationSec || 4)
                                );
                                patchClip({
                                  speed: sp.v,
                                  smoothSloMo: sp.v < 0.95 ? true : selectedClip.smoothSloMo,
                                  durationSec: Math.round(Math.max(0.25, srcSpan / sp.v) * 100) / 100,
                                });
                              }}
                              className={`py-1.5 px-1 rounded-md border text-center cursor-pointer transition-colors ${
                                active
                                  ? 'bg-indigo-600 border-indigo-500 text-white'
                                  : 'bg-zinc-950 border-zinc-800 text-zinc-200 hover:border-indigo-500'
                              }`}
                            >
                              <div className="text-[11px] font-mono font-bold">{sp.lbl}</div>
                              <div className={`text-[9px] ${active ? 'text-indigo-100' : 'text-zinc-500'}`}>{sp.sub}</div>
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    <SliderField
                      label="Custom Speed Multiplier"
                      value={selectedClip.speed ?? 1}
                      min={0.15}
                      max={8}
                      step={0.05}
                      unit="×"
                      onChange={(v) => {
                        const srcSpan = Math.max(
                          0.2,
                          Number(selectedClip.outSec || 0) - Number(selectedClip.inSec || 0) ||
                            Number(selectedClip.sourceDurationSec || selectedClip.durationSec || 4)
                        );
                        patchClip({
                          speed: v,
                          durationSec: Math.round(Math.max(0.25, srcSpan / v) * 100) / 100,
                        });
                      }}
                    />
                  </div>
                ) : (
                  <div className="space-y-2.5">
                    <p className="text-[10px] font-bold uppercase tracking-wider text-zinc-400">
                      Pro Speed Curve Presets (Slo-Mo Ramps)
                    </p>
                    <div className="grid grid-cols-2 gap-1.5">
                      {SPEED_CURVE_PRESETS.map((pr) => {
                        const active = selectedClip.speedCurve?.preset === pr.id;
                        return (
                          <button
                            key={pr.id}
                            type="button"
                            onClick={() => {
                              const avgSpd = calcCurveAverageSpeed(pr.points);
                              const srcSpan = Math.max(
                                0.2,
                                Number(selectedClip.outSec || 0) - Number(selectedClip.inSec || 0) ||
                                  Number(selectedClip.sourceDurationSec || selectedClip.durationSec || 4)
                              );
                              patchClip({
                                speedCurve: {
                                  enabled: pr.id !== 'none',
                                  preset: pr.id,
                                  points: pr.points.map((x) => ({ ...x })),
                                },
                                smoothSloMo: true,
                                durationSec: Math.round(Math.max(0.3, srcSpan / avgSpd) * 100) / 100,
                              });
                            }}
                            className={`px-2 py-1.5 rounded-md text-[10px] font-semibold border text-left truncate cursor-pointer ${
                              active
                                ? 'bg-indigo-600 border-indigo-500 text-white'
                                : 'bg-zinc-950 border-zinc-800 text-zinc-300 hover:border-indigo-500'
                            }`}
                          >
                            ⚡ {pr.label}
                          </button>
                        );
                      })}
                    </div>

                    <SpeedCurveEditor
                      points={selectedClip.speedCurve?.points || SPEED_CURVE_PRESETS[2].points}
                      relProgress={
                        selectedClip.durationSec > 0
                          ? Math.max(
                              0,
                              Math.min(
                                1,
                                (playhead - Number(selectedClip.startSec || 0)) /
                                  Number(selectedClip.durationSec || 1)
                              )
                            )
                          : 0
                      }
                      onChange={(nextPts) => {
                        const avgSpd = calcCurveAverageSpeed(nextPts);
                        const srcSpan = Math.max(
                          0.2,
                          Number(selectedClip.outSec || 0) - Number(selectedClip.inSec || 0) ||
                            Number(selectedClip.sourceDurationSec || selectedClip.durationSec || 4)
                        );
                        patchClip({
                          speedCurve: {
                            enabled: true,
                            preset: 'custom',
                            points: nextPts,
                          },
                          durationSec: Math.round(Math.max(0.3, srcSpan / avgSpd) * 100) / 100,
                        });
                      }}
                    />
                  </div>
                )}

                <div className="p-2.5 rounded-lg bg-zinc-950/70 border border-zinc-800 space-y-2 text-xs text-zinc-300">
                  <label className="flex items-center justify-between gap-2 cursor-pointer">
                    <span>
                      <strong className="text-zinc-100 block text-[11px]">Smooth Slo-Mo (Optical Frame Blending)</strong>
                      <span className="text-[10px] text-zinc-500">Blends intermediate frames for silky 0.25×–0.75× slow motion</span>
                    </span>
                    <input
                      type="checkbox"
                      checked={Boolean(selectedClip.smoothSloMo)}
                      onChange={(e) => patchClip({ smoothSloMo: e.target.checked })}
                    />
                  </label>
                  <div className="flex items-center gap-4 pt-1 border-t border-zinc-800 text-[11px]">
                    <label className="flex items-center gap-1.5 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={Boolean(selectedClip.reverse)}
                        onChange={(e) => patchClip({ reverse: e.target.checked })}
                      />
                      Reverse Clip
                    </label>
                    <label className="flex items-center gap-1.5 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={Boolean(selectedClip.freezeFrame)}
                        onChange={(e) => patchClip({ freezeFrame: e.target.checked })}
                      />
                      Freeze Frame
                    </label>
                  </div>
                </div>
              </>
            )}
          </div>
        )}

        {/* TAB 3: COLOR GRADING, RGB COLOR WHEELS & LUT PRESETS */}
        {activeTab === 'color' && (
          <div className="space-y-3">
            {!selectedClip ? (
              <p className="text-xs text-zinc-500 py-10 text-center">
                Select a video, image, or Adjustment Layer clip to grade with Color Wheels &amp; LUTs.
              </p>
            ) : (
              <>
                <div className="flex items-center justify-between gap-1 pb-1 border-b border-zinc-800">
                  <span className="text-[11px] font-semibold text-zinc-200 truncate">
                    {selectedClip.kind === 'ADJUSTMENT' ? 'Adjustment Layer Grade' : selectedClip.name}
                  </span>
                  <div className="flex items-center gap-1 shrink-0">
                    {onCopyEffects && (
                      <button
                        type="button"
                        onClick={() => onCopyEffects(selectedClip)}
                        className="px-2 py-0.5 rounded bg-zinc-800 hover:bg-zinc-700 border border-zinc-700 text-[10px] font-medium text-zinc-200 cursor-pointer"
                      >
                        Copy Grade
                      </button>
                    )}
                    {onPasteEffects && hasCopiedFx && (
                      <button
                        type="button"
                        onClick={() => onPasteEffects(selectedClip.id)}
                        className="px-2 py-0.5 rounded bg-indigo-600 hover:bg-indigo-500 text-[10px] font-semibold text-white cursor-pointer"
                      >
                        Paste
                      </button>
                    )}
                  </div>
                </div>

                {/* Premiere 3-Wheel Color Circles (Lift / Gamma / Gain) */}
                <div className="p-2.5 rounded-lg bg-zinc-950/70 border border-zinc-800 space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-[10px] font-bold uppercase tracking-wider text-zinc-400">
                      RGB Color Wheels
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        patchClip({
                          filters: {
                            ...fl,
                            colorWheels: {
                              lift: { r: 0, g: 0, b: 0 },
                              gamma: { r: 0, g: 0, b: 0 },
                              gain: { r: 0, g: 0, b: 0 },
                            },
                          },
                        })
                      }
                      className="text-[10px] text-zinc-400 hover:text-indigo-400 cursor-pointer"
                    >
                      Reset Wheels
                    </button>
                  </div>
                  <div className="grid grid-cols-3 gap-2">
                    <ColorWheel
                      label="Shadows"
                      value={fl.colorWheels?.lift}
                      onChange={(lift) =>
                        patchClip({
                          filters: { ...fl, colorWheels: { ...(fl.colorWheels || {}), lift } },
                        })
                      }
                    />
                    <ColorWheel
                      label="Midtones"
                      value={fl.colorWheels?.gamma}
                      onChange={(gamma) =>
                        patchClip({
                          filters: { ...fl, colorWheels: { ...(fl.colorWheels || {}), gamma } },
                        })
                      }
                    />
                    <ColorWheel
                      label="Highlights"
                      value={fl.colorWheels?.gain}
                      onChange={(gain) =>
                        patchClip({
                          filters: { ...fl, colorWheels: { ...(fl.colorWheels || {}), gain } },
                        })
                      }
                    />
                  </div>
                </div>

                <div className="space-y-1">
                  <label className="text-[11px] text-zinc-400">Look / LUT Preset</label>
                  <Select
                    value={fl.lut || 'none'}
                    onChange={(e) => patchClip({ filters: { ...fl, lut: e.target.value } })}
                    className="w-full h-8 text-xs"
                  >
                    {LUT_OPTIONS.map((o) => (
                      <option key={o.id} value={o.id}>
                        {o.label}
                      </option>
                    ))}
                  </Select>
                </div>
                {fl.lut && fl.lut !== 'none' && (
                <SliderField
                    label="Look Intensity"
                    value={Math.round((fl.lutIntensity ?? 0.75) * 100)}
                    min={0}
                    max={100}
                    unit="%"
                    onChange={(v) => patchClip({ filters: { ...fl, lutIntensity: v / 100 } })}
                  />
                )}
                <SliderField label="Brightness" value={fl.brightness ?? 0} min={-100} max={100} onChange={(v) => patchClip({ filters: { ...fl, brightness: v } })} />
                <SliderField label="Contrast" value={fl.contrast ?? 0} min={-80} max={100} onChange={(v) => patchClip({ filters: { ...fl, contrast: v } })} />
                <SliderField label="Saturation" value={fl.saturation ?? 0} min={-100} max={120} onChange={(v) => patchClip({ filters: { ...fl, saturation: v } })} />
                <SliderField label="Exposure" value={fl.exposure ?? 0} min={-100} max={100} onChange={(v) => patchClip({ filters: { ...fl, exposure: v } })} />
                <SliderField label="Temperature" value={fl.temperature ?? 0} min={-100} max={100} onChange={(v) => patchClip({ filters: { ...fl, temperature: v } })} />
                <SliderField label="Tint" value={fl.tint ?? 0} min={-100} max={100} onChange={(v) => patchClip({ filters: { ...fl, tint: v } })} />
                <SliderField label="Highlights" value={fl.highlights ?? 0} min={-100} max={100} onChange={(v) => patchClip({ filters: { ...fl, highlights: v } })} />
                <SliderField label="Shadows" value={fl.shadows ?? 0} min={-100} max={100} onChange={(v) => patchClip({ filters: { ...fl, shadows: v } })} />
                <SliderField label="Sharpness" value={fl.sharpness ?? 0} min={0} max={100} onChange={(v) => patchClip({ filters: { ...fl, sharpness: v } })} />
                <SliderField label="Vignette" value={fl.vignette ?? 0} min={0} max={100} onChange={(v) => patchClip({ filters: { ...fl, vignette: v } })} />
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  className="w-full"
                  onClick={() =>
                    patchClip({
                      filters: {
                        brightness: 0, contrast: 0, saturation: 0, exposure: 0,
                        temperature: 0, tint: 0, highlights: 0, shadows: 0,
                        sharpness: 0, vignette: 0, lut: 'none', lutIntensity: 0.75,
                        colorWheels: { lift: { r: 0, g: 0, b: 0 }, gamma: { r: 0, g: 0, b: 0 }, gain: { r: 0, g: 0, b: 0 } },
                      },
                    })
                  }
                >
                  <RotateCcw className="w-3 h-3" /> Remove All Color &amp; Effects
                </Button>
              </>
            )}
          </div>
        )}

        {/* TAB 4: TRANSITIONS */}
        {activeTab === 'fx' && (
          <div className="space-y-3.5">
            {!selectedClip ? (
              <p className="text-xs text-slate-500 py-10 text-center">
                Select any video clip to set its entry &amp; exit transitions.
              </p>
            ) : (
              <>
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between">
                    <label className="text-xs font-semibold text-zinc-200">Transition In</label>
                    {selectedClip.transitionIn?.type && selectedClip.transitionIn.type !== 'none' && (
                      <button
                        type="button"
                        onClick={() => patchClip({ transitionIn: { type: 'none', durationSec: 0, easing: 'ease-out' } })}
                        className="text-[10px] font-semibold text-rose-400 hover:underline cursor-pointer"
                      >
                        Remove
                      </button>
                    )}
                  </div>
                  <Select
                    value={selectedClip.transitionIn?.type || 'none'}
                    onChange={(e) =>
                      patchClip({
                        transitionIn: {
                          durationSec: 0.4,
                          easing: 'ease-out',
                          ...(selectedClip.transitionIn || {}),
                          type: e.target.value,
                        },
                      })
                    }
                    className="w-full h-8 text-xs"
                  >
                    {TRANSITIONS.map((t) => (
                      <option key={t.id} value={t.id}>
                        {t.label}
                      </option>
                    ))}
                  </Select>
                <SliderField
                    label="Duration"
                    value={selectedClip.transitionIn?.durationSec ?? 0.4}
                    min={0.15}
                    max={1.5}
                    step={0.05}
                    unit="s"
                    onChange={(v) =>
                      patchClip({
                        transitionIn: {
                          type: 'cross_dissolve',
                          easing: 'ease-out',
                          ...(selectedClip.transitionIn || {}),
                          durationSec: v,
                        },
                      })
                    }
                  />
                </div>

                <div className="space-y-1.5 pt-2 border-t border-zinc-800">
                  <div className="flex items-center justify-between">
                    <label className="text-xs font-semibold text-zinc-200">Transition Out</label>
                    {selectedClip.transitionOut?.type && selectedClip.transitionOut.type !== 'none' && (
                      <button
                        type="button"
                        onClick={() => patchClip({ transitionOut: { type: 'none', durationSec: 0, easing: 'ease-out' } })}
                        className="text-[10px] font-semibold text-rose-400 hover:underline cursor-pointer"
                      >
                        Remove
                      </button>
                    )}
                  </div>
                  <Select
                    value={selectedClip.transitionOut?.type || 'none'}
                    onChange={(e) =>
                      patchClip({
                        transitionOut: {
                          durationSec: 0.4,
                          easing: 'ease-out',
                          ...(selectedClip.transitionOut || {}),
                          type: e.target.value,
                        },
                      })
                    }
                    className="w-full h-8 text-xs"
                  >
                    {TRANSITIONS.map((t) => (
                      <option key={t.id} value={t.id}>
                        {t.label}
                      </option>
                    ))}
                  </Select>
                </div>
              </>
            )}
          </div>
        )}

        {/* TAB 5: AUDIO OR TEXT / CAPTION CONTROLS */}
        {activeTab === 'audio' && (
          <div className="space-y-3.5">
            {!selectedClip ? (
              <p className="text-xs text-slate-500 py-10 text-center">
                Select an audio, video, or caption clip to adjust volume, ducking, or typography.
              </p>
            ) : selectedClip.kind === 'TEXT' || selectedClip.kind === 'CAPTION' || selectedClip.kind === 'GRAPHIC' ? (
              <div className="space-y-3">
                {selectedClip.kind === 'GRAPHIC' && (
                  <div className="p-2.5 rounded-lg bg-zinc-950/60 border border-zinc-800 space-y-2">
                    <p className="text-[10px] font-bold uppercase tracking-wider text-sky-400">
                      Graphic Plate Style
                    </p>
                    <div className="flex items-center gap-2">
                      <label className="text-[11px] text-zinc-400">Fill</label>
                      <input
                        type="color"
                        value={selectedClip.graphicStyle?.fillColor || '#4F46E5'}
                        onChange={(e) =>
                          patchClip({
                            graphicStyle: { ...(selectedClip.graphicStyle || {}), fillColor: e.target.value },
                          })
                        }
                        className="h-7 w-12 rounded bg-zinc-950 border border-zinc-700"
                      />
                <SliderField
                        label="Width"
                        value={selectedClip.graphicStyle?.widthPct ?? 52}
                        min={10}
                        max={96}
                        unit="%"
                        onChange={(v) =>
                          patchClip({
                            graphicStyle: { ...(selectedClip.graphicStyle || {}), widthPct: v },
                          })
                        }
                      />
                    </div>
                  </div>
                )}
                <div>
                  <label className="text-[11px] text-zinc-400">Caption / Title / Graphic Text</label>
                  <Textarea
                    rows={2}
                    value={selectedClip.text || ''}
                    onChange={(e) =>
                      patchClip({ text: e.target.value, name: e.target.value.slice(0, 40) })
                    }
                  />
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="text-[11px] text-zinc-400">Font</label>
                    <Select
                      value={txtSt.fontFamily || 'Arial'}
                      onChange={(e) =>
                        patchClip({ textStyle: { ...txtSt, fontFamily: e.target.value } })
                      }
                      className="w-full h-8 text-xs"
                    >
                      <option value="Montserrat">Montserrat ExtraBold</option>
                      <option value="Inter">Inter Sans</option>
                      <option value="Arial">Arial Bold</option>
                      <option value="Georgia">Georgia Editorial</option>
                      <option value="Impact">Impact Display</option>
                      <option value="Courier New">Courier Mono</option>
                    </Select>
                  </div>
                  <div>
                    <label className="text-[11px] text-zinc-400">Anime.js Animation</label>
                    <Select
                      value={txtSt.animation || 'letter_wave'}
                      onChange={(e) =>
                        patchClip({ textStyle: { ...txtSt, animation: e.target.value } })
                      }
                      className="w-full h-8 text-xs"
                    >
                      {TEXT_ANIMATIONS.map((a) => (
                        <option key={a.id} value={a.id}>
                          {a.label}
                        </option>
                      ))}
                    </Select>
                  </div>
                </div>
                <SliderField
                  label="Font Size"
                  value={txtSt.fontSize ?? 56}
                  min={22}
                  max={140}
                  unit="px"
                  onChange={(v) => patchClip({ textStyle: { ...txtSt, fontSize: v } })}
                />
                <div className="grid grid-cols-3 gap-2 text-[11px]">
                  <label className="space-y-1">
                    <span className="text-slate-400 block">Text</span>
                    <input
                      type="color"
                      value={txtSt.color || '#FFFFFF'}
                      onChange={(e) =>
                        patchClip({ textStyle: { ...txtSt, color: e.target.value } })
                      }
                      className="w-full h-7 rounded bg-slate-950 border border-slate-700"
                    />
                  </label>
                  <label className="space-y-1">
                    <span className="text-slate-400 block">Stroke</span>
                    <input
                      type="color"
                      value={txtSt.strokeColor || '#000000'}
                      onChange={(e) =>
                        patchClip({ textStyle: { ...txtSt, strokeColor: e.target.value } })
                      }
                      className="w-full h-7 rounded bg-slate-950 border border-slate-700"
                    />
                  </label>
                  <label className="space-y-1">
                    <span className="text-slate-400 block">Pill BG</span>
                    <input
                      type="color"
                      value={txtSt.bgColor || '#18181b'}
                      onChange={(e) =>
                        patchClip({ textStyle: { ...txtSt, bgColor: e.target.value } })
                      }
                      className="w-full h-7 rounded bg-slate-950 border border-slate-700"
                    />
                  </label>
                </div>
                <SliderField
                  label="Position X"
                  value={txtSt.posX ?? 50}
                  min={10}
                  max={90}
                  unit="%"
                  onChange={(v) => patchClip({ textStyle: { ...txtSt, posX: v } })}
                />
                <SliderField
                  label="Position Y"
                  value={txtSt.posY ?? 82}
                  min={10}
                  max={92}
                  unit="%"
                  onChange={(v) => patchClip({ textStyle: { ...txtSt, posY: v } })}
                />
              </div>
            ) : (
              <div className="space-y-3">
                <SliderField
                  label="Clip Volume"
                  value={aud.volume ?? 100}
                  min={0}
                  max={200}
                  unit="%"
                  onChange={(v) => patchClip({ audio: { ...aud, volume: v } })}
                />
                <div className="grid grid-cols-2 gap-2">
                <SliderField
                    label="Fade In"
                    value={aud.fadeInSec ?? 0}
                    min={0}
                    max={4}
                    step={0.1}
                    unit="s"
                    onChange={(v) => patchClip({ audio: { ...aud, fadeInSec: v } })}
                  />
                <SliderField
                    label="Fade Out"
                    value={aud.fadeOutSec ?? 0}
                    min={0}
                    max={4}
                    step={0.1}
                    unit="s"
                    onChange={(v) => patchClip({ audio: { ...aud, fadeOutSec: v } })}
                  />
                </div>

                <div className="space-y-2 text-xs text-slate-300 pt-1">
                  <label className="flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={Boolean(aud.noiseReduction)}
                      onChange={(e) =>
                        patchClip({ audio: { ...aud, noiseReduction: e.target.checked } })
                      }
                    />
                    Smart Noise Cleanup
                  </label>
                  <label className="flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={Boolean(aud.normalize)}
                      onChange={(e) =>
                        patchClip({ audio: { ...aud, normalize: e.target.checked } })
                      }
                    />
                    Auto Loudness Balance
                  </label>
                  <label className="flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={Boolean(aud.duckUnderSpeech)}
                      onChange={(e) =>
                        patchClip({ audio: { ...aud, duckUnderSpeech: e.target.checked } })
                      }
                    />
                    Auto-Duck Music Under Speech
                  </label>
                </div>

                {selectedClip.kind === 'VIDEO' && !selectedClip.audioDetached && (
                  <Button
                    type="button"
                    variant="secondary"
                    size="sm"
                    className="w-full"
                    onClick={() => onDetachAudio(selectedClip.id)}
                  >
                    <Scissors className="w-3.5 h-3.5 text-zinc-300" />
                    Detach Audio to Separate Track
                  </Button>
                )}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
