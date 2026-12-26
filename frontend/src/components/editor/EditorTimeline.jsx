import { useMemo, useRef, useState } from 'react';
import {
  MousePointer2,
  Scissors,
  Trash2,
  Copy,
  ClipboardPaste,
  Undo2,
  Redo2,
  Magnet,
  ZoomIn,
  ZoomOut,
  Plus,
  Film,
  Volume2,
  VolumeX,
  Type,
  Eye,
  EyeOff,
  Lock,
  Unlock,
  Headphones,
  Maximize,
} from 'lucide-react';
import { resolveEditorAssetUrl, fmtTimecode } from './EditorPreviewCanvas';

function buildWaveformPath(samples = [], width = 200, height = 28) {
  if (!Array.isArray(samples) || samples.length < 2) return '';
  const mid = height / 2;
  const step = width / (samples.length - 1);
  let top = `M 0 ${mid}`;
  for (let i = 0; i < samples.length; i++) {
    const amp = Math.max(0.06, Math.min(1, Number(samples[i]) || 0.08));
    top += ` L ${(i * step).toFixed(1)} ${(mid - amp * (mid - 2)).toFixed(1)}`;
  }
  let bot = '';
  for (let i = samples.length - 1; i >= 0; i--) {
    const amp = Math.max(0.06, Math.min(1, Number(samples[i]) || 0.08));
    bot += ` L ${(i * step).toFixed(1)} ${(mid + amp * (mid - 2)).toFixed(1)}`;
  }
  return `${top} ${bot} Z`;
}

export default function EditorTimeline({
  tracks = [],
  clips = [],
  assetsById = new Map(),
  playhead = 0,
  totalDuration = 20,
  fps = 30,
  selectedClipIds = [],
  snapEnabled = true,
  canUndo = false,
  canRedo = false,
  hasClipboard = false,
  onSeek,
  onSelectClip,
  onSelectMultipleClips,
  onUpdateClip,
  onMoveClips,
  onDropAssetOnTrack,
  onSplitAtPlayhead,
  onDeleteSelected,
  onRippleDeleteSelected,
  onCopySelected,
  onPasteAtPlayhead,
  onUndo,
  onRedo,
  onToggleSnap,
  onAddTrack,
  onUpdateTrack,
  onDeleteTrack,
  onAddTextClip,
  onAddAdjustmentLayer,
  markInSec = null,
  markOutSec = null,
  onSetMarkIn,
  onSetMarkOut,
  onClearMarks,
}) {
  const [pxPerSec, setPxPerSec] = useState(72);
  const [activeTool, setActiveTool] = useState('select'); // 'select' | 'razor'
  const [editingTrackId, setEditingTrackId] = useState(null);
  const [dragOverTrackId, setDragOverTrackId] = useState(null);
  const [marquee, setMarquee] = useState(null); // { x1, y1, x2, y2 }
  const rulerRef = useRef(null);
  const lanesContainerRef = useRef(null);

  const timelineLength = Math.max(20, Math.ceil(totalDuration + 10));
  const canvasWidth = Math.max(820, Math.round(timelineLength * pxPerSec));

  // Broadcast NLE top-to-bottom ordering: Text tracks -> Upper Video -> Main Video -> Audio/SFX -> BGM
  const orderedTracks = useMemo(() => {
    const textT = tracks.filter((t) => t.type === 'text').sort((a, b) => (b.order ?? 0) - (a.order ?? 0));
    const vidT = tracks.filter((t) => t.type === 'video').sort((a, b) => (b.order ?? 0) - (a.order ?? 0));
    const audT = tracks.filter((t) => t.type === 'audio').sort((a, b) => (a.order ?? 0) - (b.order ?? 0));
    return [...textT, ...vidT, ...audT];
  }, [tracks]);

  const trackLabelCode = (track) => {
    if (track.type === 'text') {
      const idx = tracks.filter((t) => t.type === 'text').findIndex((t) => t.id === track.id) + 1;
      return `T${idx}`;
    }
    if (track.type === 'video') {
      const idx = tracks.filter((t) => t.type === 'video').findIndex((t) => t.id === track.id) + 1;
      return `V${idx}`;
    }
    const idx = tracks.filter((t) => t.type === 'audio').findIndex((t) => t.id === track.id) + 1;
    return `A${idx}`;
  };

  const formatTrackName = (track, code) => {
    const raw = String(track.name || '').trim();
    const isLegacyPreset = /^(Main Video|Overlays & B-Roll|Dialogue \/ SFX|Background Music|Titles & Captions|Kinetic Captions)$/i.test(raw);
    if (!raw || isLegacyPreset) {
      if (track.type === 'video') return `Video ${code.replace(/\D/g, '') || '1'}`;
      if (track.type === 'audio') return `Audio ${code.replace(/\D/g, '') || '1'}`;
      return `Graphic ${code.replace(/\D/g, '') || '1'}`;
    }
    return raw;
  };

  const snapTime = (rawSec, ignoreClipId = null) => {
    const clamped = Math.max(0, rawSec);
    if (!snapEnabled) return Math.round(clamped * 100) / 100;
    const threshold = 10 / pxPerSec;
    const snapPoints = [0, playhead];
    for (const c of clips) {
      if (c.id === ignoreClipId) continue;
      snapPoints.push(Number(c.startSec || 0));
      snapPoints.push(Number(c.startSec || 0) + Number(c.durationSec || 0));
    }
    for (const pt of snapPoints) {
      if (Math.abs(clamped - pt) <= threshold) return Math.round(pt * 100) / 100;
    }
    return Math.round(clamped * 100) / 100;
  };

  const handleRulerPointerDown = (e) => {
    if (!rulerRef.current) return;
    const rect = rulerRef.current.getBoundingClientRect();
    const calcSec = (clientX) => Math.max(0, (clientX - rect.left) / pxPerSec);
    onSeek(calcSec(e.clientX));

    const onMove = (ev) => onSeek(calcSec(ev.clientX));
    const onUp = () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
    };
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
  };

  const startClipDrag = (e, clip, mode = 'move', trackLocked = false) => {
    e.stopPropagation();
    if (trackLocked) return;

    // If Razor tool is active, click splits right at clicked position!
    if (activeTool === 'razor' && mode === 'move') {
      onSelectClip(clip.id, false);
      onSplitAtPlayhead();
      setActiveTool('select');
      return;
    }

    onSelectClip(clip.id, e.shiftKey);

    const startX = e.clientX;
    const startY = e.clientY;
    const origStart = Number(clip.startSec || 0);
    const origDur = Math.max(0.2, Number(clip.durationSec || 1));
    const origIn = Number(clip.inSec || 0);
    const maxSource = Number(clip.sourceDurationSec || 3600);
    const movingGroup =
      mode === 'move' && selectedClipIds.includes(clip.id) && selectedClipIds.length > 1
        ? clips.filter((c) => selectedClipIds.includes(c.id)).map((c) => ({ id: c.id, startSec: Number(c.startSec || 0), trackId: c.trackId }))
        : null;
    const origTrackIndex = orderedTracks.findIndex((t) => t.id === clip.trackId);
    const origTrackType = orderedTracks[origTrackIndex]?.type;

    const onMove = (ev) => {
      const dxSec = (ev.clientX - startX) / pxPerSec;
      if (mode === 'move') {
        if (movingGroup && onMoveClips) {
          const minStart = Math.min(...movingGroup.map((m) => m.startSec));
          const clampedDx = Math.max(-minStart, dxSec);
          const updates = movingGroup.map((m) => ({
            id: m.id,
            startSec: Math.round((m.startSec + clampedDx) * 100) / 100,
          }));
          onMoveClips(updates);
        } else {
          const nextStart = snapTime(origStart + dxSec, clip.id);
          const rowDelta = Math.round((ev.clientY - startY) / 48);
          let nextTrackId = clip.trackId;
          if (rowDelta !== 0 && origTrackIndex >= 0) {
            const targetIdx = Math.max(0, Math.min(orderedTracks.length - 1, origTrackIndex + rowDelta));
            const targetTrack = orderedTracks[targetIdx];
            if (targetTrack && !targetTrack.locked && targetTrack.type === origTrackType) {
              nextTrackId = targetTrack.id;
            }
          }
          onUpdateClip(clip.id, { startSec: nextStart, trackId: nextTrackId }, { skipHistory: true });
        }
      } else if (mode === 'trim-left') {
        const maxDelta = origDur - 0.25;
        const minDelta = -Math.min(origStart, origIn);
        const d = Math.max(minDelta, Math.min(maxDelta, dxSec));
        onUpdateClip(
          clip.id,
          {
            startSec: Math.round((origStart + d) * 100) / 100,
            inSec: Math.round(Math.max(0, origIn + d) * 100) / 100,
            durationSec: Math.round((origDur - d) * 100) / 100,
          },
          { skipHistory: true }
        );
      } else if (mode === 'trim-right') {
        const nextDur = Math.max(0.25, Math.min(maxSource - origIn, origDur + dxSec));
        onUpdateClip(
          clip.id,
          {
            durationSec: Math.round(nextDur * 100) / 100,
            outSec: Math.round((origIn + nextDur) * 100) / 100,
          },
          { skipHistory: true }
        );
      }
    };

    const onUp = () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
    };
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
  };

  // Premiere-style Marquee Box Drag-Select across multiple tracks
  const handleLanesPointerDown = (e) => {
    if (e.button !== 0 || !lanesContainerRef.current) return;
    const rect = lanesContainerRef.current.getBoundingClientRect();
    const x1 = e.clientX - rect.left;
    const y1 = e.clientY - rect.top;
    setMarquee({ x1, y1, x2: x1, y2: y1 });

    const onMove = (ev) => {
      const x2 = ev.clientX - rect.left;
      const y2 = ev.clientY - rect.top;
      setMarquee({ x1, y1, x2, y2 });
    };

    const onUp = (ev) => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      const x2 = ev.clientX - rect.left;
      const y2 = ev.clientY - rect.top;
      setMarquee(null);
      if (Math.abs(x2 - x1) < 6 && Math.abs(y2 - y1) < 6) {
        onSelectMultipleClips?.([]);
        return;
      }
      const left = Math.min(x1, x2);
      const right = Math.max(x1, x2);
      const top = Math.min(y1, y2);
      const bottom = Math.max(y1, y2);
      const hitIds = [];
      orderedTracks.forEach((tr, rowIdx) => {
        const rowTop = rowIdx * 48;
        const rowBot = rowTop + 48;
        if (rowBot < top || rowTop > bottom) return;
        for (const c of clips) {
          if (c.trackId !== tr.id) continue;
          const cLeft = Number(c.startSec || 0) * pxPerSec;
          const cRight = cLeft + Math.max(28, Number(c.durationSec || 1) * pxPerSec);
          if (cRight >= left && cLeft <= right) hitIds.push(c.id);
        }
      });
      onSelectMultipleClips?.(hitIds);
    };

    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
  };

  const majorStep = pxPerSec >= 85 ? 1 : pxPerSec >= 45 ? 2 : 5;
  const ticks = [];
  for (let s = 0; s <= timelineLength; s += majorStep) ticks.push(s);

  return (
    <div className="bg-zinc-900 border border-zinc-800 rounded-xl overflow-hidden flex flex-col">
      {/* Main Body: Left Vertical Tool Rail + Track Headers + Scrollable Multi-Track Canvas */}
      <div className="flex max-h-[300px] overflow-y-auto">
        {/* Left Vertical Pro Tool Rail */}
        <div className="w-10 shrink-0 border-r border-zinc-800 bg-zinc-950 py-2 flex flex-col items-center gap-1.5 z-20">
          <button
            type="button"
            onClick={() => setActiveTool('select')}
            title="Selection Tool (V)"
            className={`w-7 h-7 rounded-md flex items-center justify-center transition-colors cursor-pointer ${
              activeTool === 'select'
                ? 'bg-zinc-800 text-zinc-100 border border-zinc-700'
                : 'text-zinc-400 hover:text-zinc-100 hover:bg-zinc-800'
            }`}
          >
            <MousePointer2 className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={onSplitAtPlayhead}
            title="Split Clip at Playhead"
            className="w-7 h-7 rounded-md flex items-center justify-center text-zinc-400 hover:text-zinc-100 hover:bg-zinc-800 transition-colors cursor-pointer"
          >
            <Scissors className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={onAddTextClip}
            title="Add Text / Caption Clip"
            className="w-7 h-7 rounded-md flex items-center justify-center text-zinc-400 hover:text-zinc-100 hover:bg-zinc-800 transition-colors cursor-pointer"
          >
            <Type className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={onToggleSnap}
            title="Toggle Magnetic Snapping"
            className={`w-7 h-7 rounded-md flex items-center justify-center transition-colors cursor-pointer ${
              snapEnabled
                ? 'bg-zinc-800 text-zinc-100 border border-zinc-700'
                : 'text-zinc-400 hover:text-zinc-100 hover:bg-zinc-800'
            }`}
          >
            <Magnet className="w-3.5 h-3.5" />
          </button>

          <span className="w-5 h-px bg-slate-800 my-0.5" />

          <button
            type="button"
            onClick={onUndo}
            disabled={!canUndo}
            title="Undo (Ctrl+Z)"
            className="w-7 h-7 rounded-md flex items-center justify-center text-slate-400 hover:text-white hover:bg-slate-800 disabled:opacity-25"
          >
            <Undo2 className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={onRedo}
            disabled={!canRedo}
            title="Redo (Ctrl+Y)"
            className="w-7 h-7 rounded-md flex items-center justify-center text-slate-400 hover:text-white hover:bg-slate-800 disabled:opacity-25"
          >
            <Redo2 className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={onCopySelected}
            disabled={!selectedClipIds.length}
            title="Copy Selected Clip"
            className="w-7 h-7 rounded-md flex items-center justify-center text-slate-400 hover:text-white hover:bg-slate-800 disabled:opacity-25"
          >
            <Copy className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={onPasteAtPlayhead}
            disabled={!hasClipboard}
            title="Paste at Playhead"
            className="w-7 h-7 rounded-md flex items-center justify-center text-slate-400 hover:text-white hover:bg-slate-800 disabled:opacity-25"
          >
            <ClipboardPaste className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={onRippleDeleteSelected}
            disabled={!selectedClipIds.length}
            title="Ripple Delete Selected Clip"
            className="w-7 h-7 rounded-md flex items-center justify-center text-rose-400 hover:bg-rose-500/15 disabled:opacity-25"
          >
            <Trash2 className="w-3.5 h-3.5" />
          </button>
        </div>

        {/* Sticky Track Headers Column */}
        <div className="w-60 shrink-0 border-r border-zinc-800 bg-zinc-900 z-10">
          <div className="h-7 border-b border-zinc-800 px-2 flex items-center justify-between gap-1 text-[10px] font-bold uppercase tracking-wider text-zinc-500">
            <span className="truncate">Tracks ({orderedTracks.length})</span>
            <div className="flex items-center gap-0.5 shrink-0">
              <button
                type="button"
                onClick={() => onAddTrack('video')}
                title="Add Video Track"
                className="px-1.5 py-0.5 rounded bg-indigo-500/15 hover:bg-indigo-500/25 text-indigo-400 text-[9px] font-bold cursor-pointer"
              >
                +V
              </button>
              <button
                type="button"
                onClick={() => onAddTrack('audio')}
                title="Add Audio Track"
                className="px-1.5 py-0.5 rounded bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-400 text-[9px] font-bold cursor-pointer"
              >
                +A
              </button>
              <button
                type="button"
                onClick={() => onAddTrack('text')}
                title="Add Graphics / Text Track"
                className="px-1.5 py-0.5 rounded bg-amber-500/15 hover:bg-amber-500/25 text-amber-400 text-[9px] font-bold cursor-pointer"
              >
                +T
              </button>
            </div>
          </div>

          {orderedTracks.map((track) => {
            const TrackIcon = track.type === 'audio' ? Volume2 : track.type === 'text' ? Type : Film;
            const code = trackLabelCode(track);
            const displayName = formatTrackName(track, code);
            const codeBadgeCls =
              track.type === 'video'
                ? 'bg-indigo-500/15 text-indigo-400 border-indigo-500/30'
                : track.type === 'audio'
                  ? 'bg-emerald-500/15 text-emerald-400 border-emerald-500/30'
                  : 'bg-amber-500/15 text-amber-400 border-amber-500/30';
            return (
              <div
                key={track.id}
                className="h-12 border-b border-zinc-800/80 px-2 flex items-center justify-between gap-1.5 hover:bg-zinc-800/40 group"
              >
                <div className="flex items-center gap-1.5 min-w-0">
                  <span className={`px-1.5 py-0.5 rounded border text-[9px] font-mono font-bold shrink-0 ${codeBadgeCls}`}>
                    {code}
                  </span>
                  {editingTrackId === track.id ? (
                    <input
                      autoFocus
                      defaultValue={displayName}
                      onBlur={(e) => {
                        onUpdateTrack(track.id, { name: e.target.value.trim() || displayName });
                        setEditingTrackId(null);
                      }}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') e.currentTarget.blur();
                      }}
                      className="w-24 bg-zinc-950 border border-indigo-500 rounded px-1 py-0.5 text-[11px] text-zinc-100"
                    />
                  ) : (
                    <button
                      type="button"
                      onDoubleClick={() => setEditingTrackId(track.id)}
                      title="Double-click to rename track"
                      className="text-[11px] font-medium text-zinc-200 truncate text-left cursor-text"
                    >
                      {displayName}
                    </button>
                  )}
                </div>

                <div className="flex items-center gap-0.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => onUpdateTrack(track.id, { muted: !track.muted })}
                    title="Mute Track"
                    className={`w-5 h-5 rounded text-[10px] font-bold flex items-center justify-center cursor-pointer ${
                      track.muted ? 'bg-rose-500/25 text-rose-400' : 'text-zinc-500 hover:text-zinc-200'
                    }`}
                  >
                    {track.muted ? <VolumeX className="w-3 h-3" /> : 'M'}
                  </button>
                  <button
                    type="button"
                    onClick={() => onUpdateTrack(track.id, { solo: !track.solo })}
                    title="Solo Track"
                    className={`w-5 h-5 rounded text-[10px] font-bold flex items-center justify-center cursor-pointer ${
                      track.solo ? 'bg-amber-500/25 text-amber-400' : 'text-zinc-500 hover:text-zinc-200'
                    }`}
                  >
                    {track.solo ? <Headphones className="w-3 h-3" /> : 'S'}
                  </button>
                  <button
                    type="button"
                    onClick={() => onUpdateTrack(track.id, { locked: !track.locked })}
                    title="Lock Track"
                    className={`w-5 h-5 rounded flex items-center justify-center cursor-pointer ${
                      track.locked ? 'bg-sky-500/20 text-sky-400' : 'text-zinc-500 hover:text-zinc-200'
                    }`}
                  >
                    {track.locked ? <Lock className="w-3 h-3" /> : <Unlock className="w-3 h-3" />}
                  </button>
                  <button
                    type="button"
                    onClick={() => onUpdateTrack(track.id, { hidden: !track.hidden })}
                    title="Hide Track"
                    className={`w-5 h-5 rounded flex items-center justify-center cursor-pointer ${
                      track.hidden ? 'bg-zinc-700 text-zinc-300' : 'text-zinc-500 hover:text-zinc-200'
                    }`}
                  >
                    {track.hidden ? <EyeOff className="w-3 h-3" /> : <Eye className="w-3 h-3" />}
                  </button>
                  {orderedTracks.length > 1 && onDeleteTrack && (
                    <button
                      type="button"
                      onClick={() => onDeleteTrack(track.id)}
                      title="Delete Track"
                      className="w-5 h-5 rounded flex items-center justify-center text-zinc-500 hover:text-rose-400 opacity-0 group-hover:opacity-100 transition-opacity cursor-pointer"
                    >
                      <Trash2 className="w-3 h-3" />
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>

        {/* Right Scrollable Multi-Track Canvas */}
        <div className="flex-1 overflow-x-auto relative bg-zinc-950 select-none">
          <div style={{ width: `${canvasWidth}px` }} className="relative min-h-full">
            {/* Time Ruler (with Mark In / Out Range Bar) */}
            <div
              ref={rulerRef}
              onPointerDown={handleRulerPointerDown}
              className="h-7 border-b border-zinc-800 bg-zinc-900 relative cursor-ew-resize"
            >
              {(markInSec !== null || markOutSec !== null) && (
                <div
                  style={{
                    left: `${Math.max(0, (markInSec ?? 0) * pxPerSec)}px`,
                    width: `${Math.max(6, ((markOutSec ?? totalDuration) - (markInSec ?? 0)) * pxPerSec)}px`,
                  }}
                  title={`Export Range: ${(markInSec ?? 0).toFixed(1)}s → ${(markOutSec ?? totalDuration).toFixed(1)}s`}
                  className="pointer-events-none absolute top-0 bottom-0 bg-indigo-500/25 border-x-2 border-indigo-500 z-10"
                />
              )}
              {ticks.map((sec) => (
                <div
                  key={sec}
                  style={{ left: `${sec * pxPerSec}px` }}
                  className="absolute top-0 bottom-0 border-l border-slate-700/70 pl-1.5 text-[10px] font-mono text-slate-400 pt-1 pointer-events-none"
                >
                  {Math.floor(sec / 60)}:{String(sec % 60).padStart(2, '0')}
                </div>
              ))}
            </div>

            {/* Track Lanes Container (supports Marquee Multi-Select & Media Drag-Drop) */}
            <div ref={lanesContainerRef} onPointerDown={handleLanesPointerDown} className="relative">
            {orderedTracks.map((track) => {
              const laneClips = clips
                .filter((c) => c.trackId === track.id)
                .sort((a, b) => Number(a.startSec || 0) - Number(b.startSec || 0));

              return (
                <div
                  key={track.id}
                  onDragOver={(e) => {
                    if (track.locked) return;
                    e.preventDefault();
                    e.dataTransfer.dropEffect = 'copy';
                    if (dragOverTrackId !== track.id) setDragOverTrackId(track.id);
                  }}
                  onDragLeave={() => {
                    if (dragOverTrackId === track.id) setDragOverTrackId(null);
                  }}
                  onDrop={(e) => {
                    e.preventDefault();
                    setDragOverTrackId(null);
                    if (track.locked) return;
                    const assetId = e.dataTransfer.getData('application/kashtrix-asset-id');
                    const sfxId = e.dataTransfer.getData('application/kashtrix-sfx-id');
                    const rect = e.currentTarget.getBoundingClientRect();
                    const dropSec = snapTime(Math.max(0, (e.clientX - rect.left) / pxPerSec));
                    if (assetId && onDropAssetOnTrack) {
                      onDropAssetOnTrack({ assetId, trackId: track.id, startSec: dropSec });
                    } else if (sfxId && onDropAssetOnTrack) {
                      onDropAssetOnTrack({ sfxId, trackId: track.id, startSec: dropSec });
                    }
                  }}
                  className={`h-12 border-b border-zinc-800/70 relative transition-colors ${
                    dragOverTrackId === track.id ? 'bg-indigo-500/15 ring-1 ring-inset ring-indigo-500' : ''
                  } ${track.hidden ? 'opacity-35' : ''} ${track.locked ? 'bg-zinc-900/40' : ''}`}
                >
                  {laneClips.map((clip) => {
                    const leftPx = Math.max(0, Number(clip.startSec || 0) * pxPerSec);
                    const widthPx = Math.max(28, Number(clip.durationSec || 1) * pxPerSec);
                    const isSelected = selectedClipIds.includes(clip.id);
                    const asset = clip.assetId ? assetsById.get(clip.assetId) : null;
                    const thumbUrl = resolveEditorAssetUrl(clip.thumbnailUrl || asset?.thumbnailUrl);
                    const waveform = Array.isArray(asset?.waveformJson) ? asset.waveformJson : null;
                    const hasTrans = clip.transitionIn?.type && clip.transitionIn.type !== 'none';

                    const isAdjustment = clip.kind === 'ADJUSTMENT';
                    const isGraphic = clip.kind === 'GRAPHIC';
                    const isText = !isGraphic && (track.type === 'text' || clip.kind === 'TEXT' || clip.kind === 'CAPTION');
                    const isAudio = track.type === 'audio' || clip.kind === 'AUDIO' || clip.kind === 'BGM' || clip.kind === 'SFX';

                    return (
                      <div key={clip.id}>
                        <div
                          style={{ left: `${leftPx}px`, width: `${widthPx}px` }}
                          onPointerDown={(e) => startClipDrag(e, clip, 'move', track.locked)}
                          className={`absolute top-1 bottom-1 rounded-md overflow-hidden cursor-grab active:cursor-grabbing border ${
                            isAdjustment
                              ? 'bg-violet-900/80 border-violet-400/70'
                              : isGraphic
                                ? 'bg-sky-900/80 border-sky-400/70'
                                : isText
                                  ? 'bg-amber-950/70 border-amber-500/50'
                                  : isAudio
                                    ? 'bg-emerald-950/70 border-emerald-500/50'
                                    : 'bg-zinc-800 border-zinc-600/80'
                          } ${
                            isSelected
                              ? 'border-indigo-400 ring-2 ring-indigo-500 z-20'
                              : 'z-10 hover:brightness-110'
                          }`}
                        >
                          {/* Repeating Filmstrip Thumbnails on Video Clips */}
                          {!isText && !isAudio && thumbUrl && (
                            <div
                              style={{
                                backgroundImage: `url(${thumbUrl})`,
                                backgroundRepeat: 'repeat-x',
                                backgroundSize: 'auto 100%',
                              }}
                              className="absolute inset-0 opacity-65 pointer-events-none"
                            />
                          )}

                          {/* Smooth SVG Audio Waveform on Audio/BGM/SFX Clips */}
                          {isAudio && (
                            <svg
                              viewBox={`0 0 ${Math.max(80, Math.round(widthPx))} 32`}
                              preserveAspectRatio="none"
                              className="absolute inset-0 w-full h-full pointer-events-none opacity-80"
                            >
                              <path
                                d={buildWaveformPath(
                                  waveform || [0.15, 0.45, 0.3, 0.72, 0.55, 0.85, 0.4, 0.6, 0.25, 0.5, 0.35, 0.18],
                                  Math.max(80, Math.round(widthPx)),
                                  32
                                )}
                                fill="#14b8a6"
                                fillOpacity="0.45"
                                stroke="#2dd4bf"
                                strokeWidth="0.9"
                              />
                            </svg>
                          )}

                          {/* Left & Right Trim Handles */}
                          <div
                            onPointerDown={(e) => startClipDrag(e, clip, 'trim-left', track.locked)}
                            title="Drag to Trim In"
                            className="absolute left-0 top-0 bottom-0 w-1.5 cursor-ew-resize hover:bg-zinc-100 z-30"
                          />
                          <div
                            onPointerDown={(e) => startClipDrag(e, clip, 'trim-right', track.locked)}
                            title="Drag to Trim Out"
                            className="absolute right-0 top-0 bottom-0 w-1.5 cursor-ew-resize hover:bg-zinc-100 z-30"
                          />

                          {/* Premiere-Style Gold Keyframe Diamonds on Clip */}
                          {Array.isArray(clip.keyframes) && clip.keyframes.length > 0 && (
                            <div className="pointer-events-none absolute bottom-0.5 inset-x-0 h-2.5 z-20">
                              {clip.keyframes.map((kf) => {
                                const dur = Math.max(0.1, Number(clip.durationSec || 1));
                                const pct = Math.max(2, Math.min(96, (Number(kf.timeSec || 0) / dur) * 100));
                                return (
                                  <span
                                    key={kf.id}
                                    title={`Keyframe: ${kf.property}=${kf.value} @ ${kf.timeSec}s`}
                                    style={{ left: `${pct}%` }}
                                    className="absolute top-0.5 w-2 h-2 -ml-1 rotate-45 bg-amber-400 border border-black shadow"
                                  />
                                );
                              })}
                            </div>
                          )}

                          {/* Clip Title Overlay + Live Speed / Curve Ramp Pill */}
                          <div className="relative z-10 px-2 py-0.5 flex items-center justify-between gap-1 pointer-events-none">
                            <span
                              className={`text-[10px] font-semibold truncate ${
                                !isText && !isAudio && thumbUrl
                                  ? 'bg-black/65 text-white px-1.5 py-0.2 rounded'
                                  : 'text-white'
                              }`}
                            >
                              {isText ? (clip.text || clip.name) : clip.name}
                            </span>
                            {!isText && !isAdjustment && !isGraphic && (
                              clip.speedCurve?.enabled ? (
                                <span className="shrink-0 px-1.5 py-0.2 rounded bg-indigo-600/90 text-white text-[9px] font-mono font-bold">
                                  ⚡ Ramp
                                </span>
                              ) : Math.abs(Number(clip.speed ?? 1) - 1) > 0.03 ? (
                                <span className="shrink-0 px-1.5 py-0.2 rounded bg-amber-500/90 text-zinc-950 text-[9px] font-mono font-bold">
                                  {Number(clip.speed).toFixed(2).replace(/\.00$/, '')}×
                                </span>
                              ) : null
                            )}
                          </div>
                        </div>

                        {/* Inline Transition Bridge Badge sitting directly across the cut boundary */}
                        {hasTrans && !isAudio && !isText && (
                          <div
                            style={{ left: `${Math.max(4, leftPx - 28)}px` }}
                            title={`Transition: ${clip.transitionIn.type} (${clip.transitionIn.durationSec}s)`}
                            className="pointer-events-none absolute top-1/2 -translate-y-1/2 z-30 px-1.5 py-0.5 rounded bg-zinc-950 border border-zinc-600 text-[9px] font-bold uppercase tracking-wide text-zinc-100 shadow"
                          >
                            {clip.transitionIn.type.replace(/_/g, ' ')}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              );
            })}

            {/* Marquee Drag Selection Box */}
            {marquee && (
              <div
                style={{
                  left: `${Math.min(marquee.x1, marquee.x2)}px`,
                  top: `${Math.min(marquee.y1, marquee.y2)}px`,
                  width: `${Math.abs(marquee.x2 - marquee.x1)}px`,
                  height: `${Math.abs(marquee.y2 - marquee.y1)}px`,
                }}
                className="pointer-events-none absolute bg-indigo-500/20 border border-indigo-400 z-50"
              />
            )}
            </div>

            {/* Crisp Playhead Needle */}
            <div
              style={{ left: `${Math.max(0, playhead * pxPerSec)}px` }}
              className="absolute top-0 bottom-0 w-[1.5px] bg-red-500 pointer-events-none z-40"
            >
              <div className="w-2.5 h-2.5 -ml-[4.5px] bg-red-500 rounded-b-sm" />
            </div>
          </div>
        </div>
      </div>

      {/* Pro Timeline Footer Bar (Zoom + Quick Add Tracks + Total Timecode) */}
      <div className="px-3.5 py-1.5 border-t border-zinc-800 bg-zinc-900 flex flex-wrap items-center justify-between gap-2 text-[11px]">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setPxPerSec((p) => Math.max(24, p - 12))}
            className="text-slate-400 hover:text-white"
            title="Zoom Out"
          >
            <ZoomOut className="w-3.5 h-3.5" />
          </button>
          <input
            type="range"
            min={24}
            max={160}
            value={pxPerSec}
            onChange={(e) => setPxPerSec(Number(e.target.value))}
            className="w-24 accent-zinc-200 h-1 cursor-pointer"
          />
          <button
            type="button"
            onClick={() => setPxPerSec((p) => Math.min(160, p + 12))}
            className="text-slate-400 hover:text-white"
            title="Zoom In"
          >
            <ZoomIn className="w-3.5 h-3.5" />
          </button>

          <span className="w-px h-3.5 bg-slate-800 mx-1" />

          <button
            type="button"
            onClick={() => onAddTrack('video')}
            className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-slate-900 hover:bg-slate-800 border border-slate-800 text-[10px] font-semibold text-slate-300"
          >
            <Plus className="w-2.5 h-2.5 text-purple-400" /> Video
          </button>
          <button
            type="button"
            onClick={() => onAddTrack('audio')}
            className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-slate-900 hover:bg-slate-800 border border-slate-800 text-[10px] font-semibold text-slate-300"
          >
            <Plus className="w-2.5 h-2.5 text-teal-400" /> Audio
          </button>
          <button
            type="button"
            onClick={() => onAddTrack('text')}
            className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 text-[10px] font-medium text-zinc-300 cursor-pointer"
          >
            <Plus className="w-2.5 h-2.5 text-amber-400" /> Text
          </button>
          {onAddAdjustmentLayer && (
            <button
              type="button"
              onClick={onAddAdjustmentLayer}
              className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-violet-500/15 hover:bg-violet-500/25 border border-violet-500/35 text-[10px] font-semibold text-violet-400 cursor-pointer"
            >
              <Plus className="w-2.5 h-2.5" /> Adjustment Layer
            </button>
          )}

          <span className="w-px h-3.5 bg-zinc-800 mx-1" />

          {/* Mark In / Out Range for Export */}
          {onSetMarkIn && (
            <div className="inline-flex items-center gap-1">
              <button
                type="button"
                onClick={onSetMarkIn}
                title="Mark In at Playhead (I)"
                className="px-2 py-0.5 rounded bg-zinc-900 hover:bg-zinc-800 border border-zinc-700 text-[10px] font-mono font-semibold text-indigo-400 cursor-pointer"
              >
                [ In{markInSec !== null ? ` ${markInSec.toFixed(1)}s` : ''}
              </button>
              <button
                type="button"
                onClick={onSetMarkOut}
                title="Mark Out at Playhead (O)"
                className="px-2 py-0.5 rounded bg-zinc-900 hover:bg-zinc-800 border border-zinc-700 text-[10px] font-mono font-semibold text-indigo-400 cursor-pointer"
              >
                Out ]{markOutSec !== null ? ` ${markOutSec.toFixed(1)}s` : ''}
              </button>
              {(markInSec !== null || markOutSec !== null) && (
                <button
                  type="button"
                  onClick={onClearMarks}
                  title="Clear Export In/Out Range"
                  className="px-1.5 py-0.5 rounded text-[10px] text-rose-400 hover:bg-rose-500/15 cursor-pointer"
                >
                  Clear
                </button>
              )}
            </div>
          )}
        </div>

        <div className="flex items-center gap-3 font-mono text-slate-400 tabular-nums">
          <span>{fmtTimecode(totalDuration, fps)}</span>
          <button
            type="button"
            onClick={() => setPxPerSec(Math.max(28, Math.min(120, Math.round(720 / Math.max(8, totalDuration)))))}
            title="Zoom to Fit Timeline"
            className="text-slate-400 hover:text-white"
          >
            <Maximize className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>
    </div>
  );
}
