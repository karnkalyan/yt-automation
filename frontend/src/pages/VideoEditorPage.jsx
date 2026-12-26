import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Film,
  Plus,
  CopyPlus,
  Trash2,
  Upload,
  Sparkles,
  Download,
  Send,
  Loader2,
  CheckCircle2,
  Music,
  Volume2,
  Image as ImageIcon,
  FolderOpen,
  Play,
  Wand2,
  Cpu,
  Search,
  Palette,
  SlidersHorizontal,
  Layers,
  Clapperboard,
  AlertCircle,
  X,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { usePlatform } from '../context/PlatformContext';
import { api } from '../services/api';
import { formatRelativeTime } from '../lib/utils';
import {
  Button,
  Badge,
  Input,
  Select,
  PlatformBadge,
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from '../components/ui/shadcn';
import EditorPreviewCanvas, { resolveEditorAssetUrl } from '../components/editor/EditorPreviewCanvas';
import EditorTimeline from '../components/editor/EditorTimeline';
import EditorInspector, { LUT_OPTIONS, TRANSITIONS, TEXT_ANIMATIONS, GRAPHIC_PRESETS, MOTION_BG_PRESETS } from '../components/editor/EditorInspector';

function uid(prefix = 'id') {
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
}

function calcTotalDur(clips = []) {
  return Math.max(
    1,
    Math.round(
      clips.reduce(
        (max, c) =>
          Math.max(max, Number(c.startSec || 0) + Math.max(0.1, Number(c.durationSec || 0))),
        0
      ) * 100
    ) / 100
  );
}

const WORKSPACE_MODES = [
  { id: 'editing', label: 'Editing', icon: Clapperboard, inspectorTab: 'ai', leftTab: 'media' },
  { id: 'color', label: 'Color', icon: Palette, inspectorTab: 'color', leftTab: 'effects' },
  { id: 'audio', label: 'Audio', icon: Music, inspectorTab: 'audio', leftTab: 'sfx' },
  { id: 'ai', label: 'AI Studio', icon: Wand2, inspectorTab: 'ai', leftTab: 'media' },
  { id: 'effects', label: 'Effects', icon: Sparkles, inspectorTab: 'fx', leftTab: 'transitions' },
];

export default function VideoEditorPage() {
  const navigate = useNavigate();
  const { user, activeAccountId } = useAuth();
  const { activePlatform, activeSocialAccount } = usePlatform();

  const activeYtAccount = useMemo(
    () => (user?.youtubeAccounts || []).find((a) => a.id === activeAccountId) || null,
    [user, activeAccountId]
  );

  const [workspaceMode, setWorkspaceMode] = useState('editing');
  const [leftTab, setLeftTab] = useState('media'); // 'media' | 'effects' | 'transitions' | 'sfx'
  const [inspectorTab, setInspectorTab] = useState('ai'); // 'ai' | 'transform' | 'color' | 'fx' | 'audio'
  const [mediaSearch, setMediaSearch] = useState('');

  const [projects, setProjects] = useState([]);
  const [project, setProject] = useState(null);
  const [sfxLibrary, setSfxLibrary] = useState([]);
  const [aeTemplates, setAeTemplates] = useState([]);
  const [loading, setLoading] = useState(true);
  const [savingState, setSavingState] = useState('saved');
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');

  // Library Import modal (ALL Studio Media across shorts, exports, images, audio)
  const [libraryOpen, setLibraryOpen] = useState(false);
  const [libraryItems, setLibraryItems] = useState([]);
  const [libraryLoading, setLibraryLoading] = useState(false);
  const [libraryImporting, setLibraryImporting] = useState(false);
  const [librarySearch, setLibrarySearch] = useState('');
  const [libraryFilter, setLibraryFilter] = useState('ALL');
  const [selectedLibraryPaths, setSelectedLibraryPaths] = useState([]);

  // After Effects Templates modal
  const [templatesOpen, setTemplatesOpen] = useState(false);

  // New project dialog
  const [newProjOpen, setNewProjOpen] = useState(false);
  const [newTitle, setNewTitle] = useState('');
  const [newAspect, setNewAspect] = useState('16:9');
  const [newFps, setNewFps] = useState(30);
  const [newRes, setNewRes] = useState('1080p');

  // NLE Playback & Selection state
  const [playhead, setPlayhead] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);
  const [loopPlayback, setLoopPlayback] = useState(false);
  const [previewMuted, setPreviewMuted] = useState(false);
  const [selectedClipIds, setSelectedClipIds] = useState([]);
  const [clipboardClips, setClipboardClips] = useState([]);
  const [copiedFx, setCopiedFx] = useState(null);
  const [markInSec, setMarkInSec] = useState(null);
  const [markOutSec, setMarkOutSec] = useState(null);
  const [creatingSample, setCreatingSample] = useState(false);
  const [snapEnabled, setSnapEnabled] = useState(true);

  // Undo/Redo history stack
  const [undoStack, setUndoStack] = useState([]);
  const [redoStack, setRedoStack] = useState([]);

  // Media upload, AI Auto-Edit & HD Export state
  const [uploadingMedia, setUploadingMedia] = useState(false);
  const [analyzingAssetId, setAnalyzingAssetId] = useState(null);
  const [aiEditing, setAiEditing] = useState(false);
  const [captionLoading, setCaptionLoading] = useState(false);
  const [activeRenderJob, setActiveRenderJob] = useState(null);
  const [exportModalOpen, setExportModalOpen] = useState(false);

  const saveTimerRef = useRef(null);
  const rafRef = useRef(null);
  const lastFrameTimeRef = useRef(0);

  const timeline = project?.timelineJson || { tracks: [], clips: [], settings: {} };
  const tracks = Array.isArray(timeline.tracks) ? timeline.tracks : [];
  const clips = Array.isArray(timeline.clips) ? timeline.clips : [];
  const assets = project?.mediaAssets || [];
  const totalDuration = useMemo(() => calcTotalDur(clips), [clips]);
  const assetsById = useMemo(() => new Map(assets.map((a) => [a.id, a])), [assets]);

  const filteredAssets = useMemo(() => {
    const q = mediaSearch.trim().toLowerCase();
    if (!q) return assets;
    return assets.filter(
      (a) =>
        (a.name || '').toLowerCase().includes(q) ||
        (a.kind || '').toLowerCase().includes(q)
    );
  }, [assets, mediaSearch]);

  const selectedClip = useMemo(() => {
    if (!selectedClipIds.length) return null;
    return clips.find((c) => c.id === selectedClipIds[0]) || null;
  }, [clips, selectedClipIds]);

  const switchWorkspaceMode = (modeObj) => {
    setWorkspaceMode(modeObj.id);
    setInspectorTab(modeObj.inspectorTab);
    setLeftTab(modeObj.leftTab);
  };

  const loadProjectById = useCallback(async (id) => {
    setLoading(true);
    setError('');
    try {
      const res = await api.getEditorProject(id);
      setProject(res.project);
      if (Array.isArray(res.sfxLibrary)) setSfxLibrary(res.sfxLibrary);
      if (Array.isArray(res.aeTemplates)) setAeTemplates(res.aeTemplates);
      setUndoStack([]);
      setRedoStack([]);
      setSelectedClipIds([]);
      setPlayhead(0);
      setIsPlaying(false);
      setActiveRenderJob(res.project?.renderJobs?.[0] || null);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, []);

  const bootstrap = useCallback(async () => {
    setLoading(true);
    try {
      const [listRes, sfxRes] = await Promise.all([
        api.listEditorProjects(),
        api.listEditorSfx().catch(() => ({ sfx: [] })),
      ]);
      const list = listRes.projects || [];
      setProjects(list);
      if (Array.isArray(listRes.aeTemplates)) setAeTemplates(listRes.aeTemplates);
      if (Array.isArray(sfxRes.sfx)) setSfxLibrary(sfxRes.sfx);

      if (list.length > 0) {
        await loadProjectById(list[0].id);
      } else {
        const created = await api.createEditorProject({
          title: 'My First Kashtrix Edit',
          aspectRatio: '16:9',
          fps: 30,
          resolutionQuality: '1080p',
        });
        setProjects([created.project]);
        setProject(created.project);
        setLoading(false);
      }
    } catch (err) {
      setError(err.message);
      setLoading(false);
    }
  }, [loadProjectById]);

  useEffect(() => {
    bootstrap();
  }, [bootstrap]);

  const scheduleAutoSave = useCallback((nextProj) => {
    if (!nextProj?.id) return;
    setSavingState('unsaved');
    if (saveTimerRef.current) clearTimeout(saveTimerRef.current);
    saveTimerRef.current = setTimeout(async () => {
      setSavingState('saving');
      try {
        await api.updateEditorProject(nextProj.id, {
          title: nextProj.title,
          aspectRatio: nextProj.aspectRatio,
          width: nextProj.width,
          height: nextProj.height,
          fps: nextProj.fps,
          timelineJson: nextProj.timelineJson,
          durationSec: calcTotalDur(nextProj.timelineJson?.clips || []),
        });
        setSavingState('saved');
      } catch {
        setSavingState('unsaved');
      }
    }, 900);
  }, []);

  const commitTimeline = useCallback(
    (updater, { skipHistory = false } = {}) => {
      setProject((prev) => {
        if (!prev) return prev;
        const prevTl = prev.timelineJson || { tracks: [], clips: [] };
        const nextTl = typeof updater === 'function' ? updater(prevTl) : updater;
        if (!skipHistory) {
          setUndoStack((s) => [...s.slice(-39), prevTl]);
          setRedoStack([]);
        }
        const nextProj = {
          ...prev,
          timelineJson: nextTl,
          durationSec: calcTotalDur(nextTl.clips || []),
        };
        scheduleAutoSave(nextProj);
        return nextProj;
      });
    },
    [scheduleAutoSave]
  );

  const handleUndo = useCallback(() => {
    if (!undoStack.length || !project) return;
    const prevTl = undoStack[undoStack.length - 1];
    setUndoStack((s) => s.slice(0, -1));
    setRedoStack((s) => [...s, project.timelineJson]);
    const nextProj = { ...project, timelineJson: prevTl, durationSec: calcTotalDur(prevTl.clips || []) };
    setProject(nextProj);
    scheduleAutoSave(nextProj);
  }, [undoStack, project, scheduleAutoSave]);

  const handleRedo = useCallback(() => {
    if (!redoStack.length || !project) return;
    const nextTl = redoStack[redoStack.length - 1];
    setRedoStack((s) => s.slice(0, -1));
    setUndoStack((s) => [...s, project.timelineJson]);
    const nextProj = { ...project, timelineJson: nextTl, durationSec: calcTotalDur(nextTl.clips || []) };
    setProject(nextProj);
    scheduleAutoSave(nextProj);
  }, [redoStack, project, scheduleAutoSave]);

  useEffect(() => {
    if (!isPlaying) {
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
      return;
    }
    lastFrameTimeRef.current = performance.now();
    const tick = (now) => {
      const dt = (now - lastFrameTimeRef.current) / 1000;
      lastFrameTimeRef.current = now;
      setPlayhead((p) => {
        const next = p + dt;
        if (next >= totalDuration) {
          if (loopPlayback) return 0;
          setIsPlaying(false);
          return 0;
        }
        return next;
      });
      rafRef.current = requestAnimationFrame(tick);
    };
    rafRef.current = requestAnimationFrame(tick);
    return () => {
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
    };
  }, [isPlaying, totalDuration, loopPlayback]);

  useEffect(() => {
    const onKey = (e) => {
      const tag = e.target?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      if (e.code === 'Space') {
        e.preventDefault();
        setIsPlaying((p) => !p);
      } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') {
        e.preventDefault();
        handleUndo();
      } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'y') {
        e.preventDefault();
        handleRedo();
      } else if (!e.ctrlKey && !e.metaKey && e.key.toLowerCase() === 'i') {
        e.preventDefault();
        setMarkInSec(Math.round(playhead * 100) / 100);
        setNotice(`Marked Export In at ${playhead.toFixed(1)}s`);
      } else if (!e.ctrlKey && !e.metaKey && e.key.toLowerCase() === 'o') {
        e.preventDefault();
        setMarkOutSec(Math.round(playhead * 100) / 100);
        setNotice(`Marked Export Out at ${playhead.toFixed(1)}s`);
      } else if ((e.key === 'Delete' || e.key === 'Backspace') && selectedClipIds.length > 0) {
        e.preventDefault();
        const delSet = new Set(selectedClipIds);
        commitTimeline((tl) => ({
          ...tl,
          clips: (tl.clips || []).filter((c) => !delSet.has(c.id)),
        }));
        setSelectedClipIds([]);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [handleUndo, handleRedo, playhead, selectedClipIds, commitTimeline]);

  useEffect(() => {
    if (!activeRenderJob || !['QUEUED', 'RENDERING'].includes(activeRenderJob.status)) return;
    const timer = setInterval(async () => {
      try {
        const res = await api.getEditorRenderStatus(activeRenderJob.id);
        setActiveRenderJob(res.renderJob);
        if (res.renderJob.status === 'COMPLETED') {
          setNotice('HD video export complete! Ready to download or send straight to Uploader.');
          setProject((p) =>
            p ? { ...p, lastExportUrl: res.renderJob.outputUrl, status: 'RENDERED' } : p
          );
        }
      } catch {
        // ignore transient poll
      }
    }, 1500);
    return () => clearInterval(timer);
  }, [activeRenderJob]);

  const handleCreateProject = async (e) => {
    e.preventDefault();
    try {
      const res = await api.createEditorProject({
        title: newTitle.trim() || 'Untitled Video Project',
        aspectRatio: newAspect,
        fps: Number(newFps),
        resolutionQuality: newRes,
      });
      setProjects((prev) => [res.project, ...prev]);
      setProject(res.project);
      setNewTitle('');
      setNewProjOpen(false);
      setNotice(`Created project "${res.project.title}".`);
    } catch (err) {
      setError(err.message);
    }
  };

  const handleDuplicateProject = async () => {
    if (!project) return;
    try {
      const res = await api.duplicateEditorProject(project.id);
      setProjects((prev) => [res.project, ...prev]);
      await loadProjectById(res.project.id);
      setNotice(`Duplicated project "${res.project.title}".`);
    } catch (err) {
      setError(err.message);
    }
  };

  const handleDeleteProject = async () => {
    if (!project || !window.confirm(`Delete project "${project.title}"?`)) return;
    try {
      await api.deleteEditorProject(project.id);
      const remaining = projects.filter((p) => p.id !== project.id);
      setProjects(remaining);
      if (remaining.length > 0) await loadProjectById(remaining[0].id);
      else await bootstrap();
    } catch (err) {
      setError(err.message);
    }
  };

  const handleUploadFiles = async (fileList) => {
    if (!project || !fileList?.length) return;
    setUploadingMedia(true);
    setError('');
    try {
      const allFiles = Array.from(fileList);
      const chunkSize = 20;
      const totalAdded = [];
      for (let i = 0; i < allFiles.length; i += chunkSize) {
        const fd = new FormData();
        allFiles.slice(i, i + chunkSize).forEach((f) => fd.append('files', f));
        const res = await api.uploadEditorMedia(project.id, fd);
        totalAdded.push(...(res.assets || []));
      }
      setProject((p) => (p ? { ...p, mediaAssets: [...(p.mediaAssets || []), ...totalAdded] } : p));
      setNotice(`Imported all ${totalAdded.length} media file(s) with thumbnails & waveforms ready.`);
    } catch (err) {
      setError(`Upload failed: ${err.message}`);
    } finally {
      setUploadingMedia(false);
    }
  };

  const openLibraryImporter = async () => {
    setLibraryOpen(true);
    setLibraryLoading(true);
    setSelectedLibraryPaths([]);
    try {
      const res = await api.listEditorLibraryMedia(project?.id);
      setLibraryItems(res.items || []);
    } catch (err) {
      setError(`Could not load Studio Media Library: ${err.message}`);
    } finally {
      setLibraryLoading(false);
    }
  };

  const handleImportFromLibrary = async ({ importAll = false } = {}) => {
    if (!project) return;
    if (!importAll && !selectedLibraryPaths.length) return;
    setLibraryImporting(true);
    setError('');
    try {
      const res = await api.importEditorLibraryMedia(
        project.id,
        importAll ? { importAll: true } : { relPaths: selectedLibraryPaths }
      );
      const added = res.assets || [];
      if (added.length) {
        setProject((p) => (p ? { ...p, mediaAssets: [...(p.mediaAssets || []), ...added] } : p));
      }
      setLibraryOpen(false);
      setSelectedLibraryPaths([]);
      setNotice(
        `Imported ${res.importedCount || added.length} studio media file(s) into project${
          res.skippedCount ? ` (${res.skippedCount} already in bin)` : ''
        }.`
      );
    } catch (err) {
      setError(`Library import failed: ${err.message}`);
    } finally {
      setLibraryImporting(false);
    }
  };

  const handleAddMotionBgClip = (preset) => {
    commitTimeline((tl) => {
      const nextTracks = [...(tl.tracks || [])];
      let vTrack = nextTracks.find((t) => t.type === 'video');
      if (!vTrack) {
        vTrack = { id: uid('track'), name: 'Video 1', type: 'video', order: 0, muted: false, solo: false, locked: false, hidden: false };
        nextTracks.push(vTrack);
      }
      const laneClips = (tl.clips || []).filter((c) => c.trackId === vTrack.id);
      const endOfLane = laneClips.reduce(
        (m, c) => Math.max(m, Number(c.startSec || 0) + Number(c.durationSec || 0)),
        0
      );
      const bgClip = {
        id: uid('bg'),
        trackId: vTrack.id,
        kind: 'MOTION_BG',
        name: `AE BG · ${preset.label}`,
        startSec: Math.round(endOfLane * 100) / 100,
        durationSec: 4.0,
        inSec: 0,
        outSec: 4.0,
        motionBgStyle: {
          pattern: preset.id,
          bgColor: preset.bgColor,
          accentColor: preset.accentColor,
          secondaryColor: preset.secondaryColor,
          ribbonText: preset.ribbonText,
        },
        transform: { scale: 100, posX: 50, posY: 50, rotation: 0, opacity: 100, flipH: false, flipV: false, blendMode: 'normal', crop: { top: 0, right: 0, bottom: 0, left: 0 } },
        filters: { brightness: 0, contrast: 0, saturation: 0, exposure: 0, temperature: 0, tint: 0, highlights: 0, shadows: 0, sharpness: 0, vignette: 0, lut: 'none', lutIntensity: 0.75 },
        transitionIn: laneClips.length ? { type: 'cross_dissolve', durationSec: 0.5, easing: 'ease-out' } : { type: 'none', durationSec: 0, easing: 'ease-out' },
        transitionOut: { type: 'none', durationSec: 0, easing: 'ease-out' },
        keyframes: [],
      };
      setSelectedClipIds([bgClip.id]);
      setInspectorTab('transform');
      return { ...tl, tracks: nextTracks, clips: [...(tl.clips || []), bgClip] };
    });
    setNotice(`Added After Effects "${preset.label}" animated background scene.`);
  };

  const handleAddAssetToTimeline = (asset) => {
    const isAudio = asset.kind === 'AUDIO' || asset.kind === 'BGM' || asset.kind === 'SFX';
    commitTimeline((tl) => {
      const nextTracks = [...(tl.tracks || [])];
      let targetTrack = nextTracks.find((t) => t.type === (isAudio ? 'audio' : 'video'));
      if (!targetTrack) {
        targetTrack = {
          id: uid('track'),
          name: isAudio ? 'Audio Track' : 'Main Video',
          type: isAudio ? 'audio' : 'video',
          order: nextTracks.length,
          muted: false,
          solo: false,
          locked: false,
          hidden: false,
        };
        nextTracks.push(targetTrack);
      }
      const laneClips = (tl.clips || []).filter((c) => c.trackId === targetTrack.id);
      const endOfLane = laneClips.reduce(
        (m, c) => Math.max(m, Number(c.startSec || 0) + Number(c.durationSec || 0)),
        0
      );
      const dur = Math.max(0.5, Number(asset.durationSec || (asset.kind === 'IMAGE' ? 5 : 4)));
      const newClip = {
        id: uid('clip'),
        trackId: targetTrack.id,
        assetId: asset.id,
        kind: asset.kind,
        name: asset.name,
        mediaUrl: asset.publicUrl,
        thumbnailUrl: asset.thumbnailUrl,
        startSec: Math.round(endOfLane * 100) / 100,
        inSec: 0,
        outSec: Math.round(dur * 100) / 100,
        durationSec: Math.round(dur * 100) / 100,
        sourceDurationSec: dur,
        speed: 1,
        reverse: false,
        freezeFrame: false,
        muted: false,
        audioDetached: false,
        transform: { scale: 100, posX: 50, posY: 50, rotation: 0, opacity: 100, flipH: false, flipV: false, blendMode: 'normal', crop: { top: 0, right: 0, bottom: 0, left: 0 } },
        filters: { brightness: 0, contrast: 0, saturation: 0, exposure: 0, temperature: 0, tint: 0, highlights: 0, shadows: 0, sharpness: 0, vignette: 0, lut: 'none', lutIntensity: 0.75 },
        transitionIn: { type: 'none', durationSec: 0.4, easing: 'ease-out' },
        transitionOut: { type: 'none', durationSec: 0, easing: 'ease-out' },
        audio: { volume: isAudio ? 75 : 100, fadeInSec: 0, fadeOutSec: 0, normalize: false, noiseReduction: false },
        keyframes: [],
      };
      setSelectedClipIds([newClip.id]);
      return { ...tl, tracks: nextTracks, clips: [...(tl.clips || []), newClip] };
    });
  };

  const handleAddSfxToTimeline = (sfx) => {
    commitTimeline((tl) => {
      const nextTracks = [...(tl.tracks || [])];
      let sfxTrack =
        nextTracks.find((t) => t.type === 'audio' && /sfx|dialogue/i.test(t.name)) ||
        nextTracks.find((t) => t.type === 'audio');
      if (!sfxTrack) {
        sfxTrack = { id: uid('track'), name: 'SFX & Accents', type: 'audio', order: nextTracks.length, muted: false, solo: false, locked: false, hidden: false };
        nextTracks.push(sfxTrack);
      }
      const newClip = {
        id: uid('sfx'),
        trackId: sfxTrack.id,
        kind: 'SFX',
        sfxKind: sfx.id,
        name: sfx.label,
        mediaUrl: sfx.publicUrl,
        startSec: Math.round(playhead * 100) / 100,
        inSec: 0,
        outSec: sfx.durationSec,
        durationSec: sfx.durationSec,
        sourceDurationSec: sfx.durationSec,
        audio: { volume: 70, fadeInSec: 0.02, fadeOutSec: 0.05 },
      };
      setSelectedClipIds([newClip.id]);
      return { ...tl, tracks: nextTracks, clips: [...(tl.clips || []), newClip] };
    });
  };

  const handleUpdateClip = (clipId, patch, opts = {}) => {
    commitTimeline(
      (tl) => ({
        ...tl,
        clips: (tl.clips || []).map((c) => (c.id === clipId ? { ...c, ...patch } : c)),
      }),
      opts
    );
  };

  const handleApplyEffectPreset = (lutId, label) => {
    const target = selectedClip || clips.find((c) => c.kind === 'VIDEO' || c.kind === 'IMAGE');
    if (!target) {
      setNotice('Select a video or image clip on the timeline to apply a color look.');
      return;
    }
    handleUpdateClip(target.id, {
      filters: {
        brightness: 0, contrast: 0, saturation: 0, exposure: 0, temperature: 0,
        tint: 0, highlights: 0, shadows: 0, sharpness: 0, vignette: 0,
        ...(target.filters || {}),
        lut: lutId,
        lutIntensity: 0.75,
      },
    });
    setSelectedClipIds([target.id]);
    setNotice(`Applied "${label}" color preset to ${target.name}.`);
  };

  const handleApplyTransitionPreset = (transId, label) => {
    const target = selectedClip || clips.find((c) => c.kind === 'VIDEO' || c.kind === 'IMAGE');
    if (!target) {
      setNotice('Select a video clip on the timeline to apply a transition.');
      return;
    }
    handleUpdateClip(target.id, {
      transitionIn: { type: transId, durationSec: transId === 'none' ? 0 : 0.4, easing: 'ease-out' },
    });
    setSelectedClipIds([target.id]);
    setNotice(`Applied "${label}" transition to ${target.name}.`);
  };

  const handleSplitAtPlayhead = () => {
    const target =
      selectedClip ||
      clips.find(
        (c) => playhead > Number(c.startSec || 0) + 0.15 && playhead < Number(c.startSec || 0) + Number(c.durationSec || 0) - 0.15
      );
    if (!target) {
      setNotice('Position the playhead inside a clip to split it.');
      return;
    }
    const splitRel = playhead - Number(target.startSec || 0);
    if (splitRel <= 0.15 || splitRel >= Number(target.durationSec || 0) - 0.15) {
      setNotice('Move the playhead inside the selected clip before splitting.');
      return;
    }
    const speed = Number(target.speed || 1);
    const leftDur = Math.round(splitRel * 100) / 100;
    const rightDur = Math.round((Number(target.durationSec) - leftDur) * 100) / 100;
    const splitIn = Math.round((Number(target.inSec || 0) + leftDur * speed) * 100) / 100;

    const leftClip = { ...target, durationSec: leftDur, outSec: splitIn };
    const rightClip = {
      ...target,
      id: uid('clip'),
      name: `${target.name} (2)`,
      startSec: Math.round((Number(target.startSec) + leftDur) * 100) / 100,
      inSec: splitIn,
      durationSec: rightDur,
      transitionIn: { type: 'none', durationSec: 0, easing: 'ease-out' },
    };

    commitTimeline((tl) => ({
      ...tl,
      clips: (tl.clips || []).flatMap((c) => (c.id === target.id ? [leftClip, rightClip] : [c])),
    }));
    setSelectedClipIds([rightClip.id]);
  };

  const handleDeleteSelected = () => {
    if (!selectedClipIds.length) return;
    const delSet = new Set(selectedClipIds);
    commitTimeline((tl) => ({
      ...tl,
      clips: (tl.clips || []).filter((c) => !delSet.has(c.id)),
    }));
    setSelectedClipIds([]);
  };

  const handleRippleDeleteSelected = () => {
    if (!selectedClipIds.length) return;
    const target = clips.find((c) => c.id === selectedClipIds[0]);
    if (!target) return;
    const gap = Number(target.durationSec || 0);
    const cutStart = Number(target.startSec || 0);
    commitTimeline((tl) => ({
      ...tl,
      clips: (tl.clips || [])
        .filter((c) => c.id !== target.id)
        .map((c) =>
          c.trackId === target.trackId && Number(c.startSec || 0) > cutStart
            ? { ...c, startSec: Math.max(0, Math.round((Number(c.startSec) - gap) * 100) / 100) }
            : c
        ),
    }));
    setSelectedClipIds([]);
  };

  const handleDetachAudio = (clipId) => {
    const clip = clips.find((c) => c.id === clipId);
    if (!clip) return;
    commitTimeline((tl) => {
      const nextTracks = [...(tl.tracks || [])];
      let aTrack = nextTracks.find((t) => t.type === 'audio');
      if (!aTrack) {
        aTrack = { id: uid('track'), name: 'Detached Audio', type: 'audio', order: nextTracks.length, muted: false, solo: false, locked: false, hidden: false };
        nextTracks.push(aTrack);
      }
      const audioClone = {
        ...clip,
        id: uid('aud'),
        trackId: aTrack.id,
        kind: 'AUDIO',
        name: `${clip.name} (Audio)`,
        audioDetached: false,
      };
      return {
        ...tl,
        tracks: nextTracks,
        clips: [
          ...(tl.clips || []).map((c) => (c.id === clipId ? { ...c, audioDetached: true } : c)),
          audioClone,
        ],
      };
    });
    setNotice('Detached audio onto a separate editable audio track.');
  };

  const handleAddTrack = (type) => {
    const count = tracks.filter((t) => t.type === type).length + 1;
    const label =
      type === 'video' ? `Video ${count}` : type === 'audio' ? `Audio ${count}` : `Captions ${count}`;
    commitTimeline((tl) => ({
      ...tl,
      tracks: [
        ...(tl.tracks || []),
        {
          id: uid('track'),
          name: label,
          type,
          order: (tl.tracks || []).length,
          muted: false,
          solo: false,
          locked: false,
          hidden: false,
          duckUnderSpeech: false,
        },
      ],
    }));
  };

  const handleUpdateTrack = (trackId, patch) => {
    commitTimeline((tl) => ({
      ...tl,
      tracks: (tl.tracks || []).map((t) => (t.id === trackId ? { ...t, ...patch } : t)),
    }));
  };

  const handleDeleteTrack = (trackId) => {
    commitTimeline((tl) => ({
      ...tl,
      tracks: (tl.tracks || []).filter((t) => t.id !== trackId),
      clips: (tl.clips || []).filter((c) => c.trackId !== trackId),
    }));
  };

  const handleAddTextClip = (presetAnim = 'letter_wave', presetText = 'KINETIC TITLE') => {
    commitTimeline((tl) => {
      const nextTracks = [...(tl.tracks || [])];
      let tTrack = nextTracks.find((t) => t.type === 'text');
      if (!tTrack) {
        tTrack = { id: uid('track'), name: 'Graphic 1', type: 'text', order: nextTracks.length, muted: false, solo: false, locked: false, hidden: false };
        nextTracks.push(tTrack);
      }
      const txtClip = {
        id: uid('txt'),
        trackId: tTrack.id,
        kind: 'TEXT',
        name: presetText,
        text: presetText,
        startSec: Math.round(playhead * 100) / 100,
        durationSec: 3.0,
        textStyle: {
          fontFamily: 'Montserrat',
          fontSize: 64,
          color: '#FFFFFF',
          strokeColor: '#09090B',
          bgColor: '#4F46E5',
          bgOpacity: 0.85,
          posX: 50,
          posY: 24,
          animation: presetAnim,
        },
      };
      setSelectedClipIds([txtClip.id]);
      setInspectorTab('audio');
      return { ...tl, tracks: nextTracks, clips: [...(tl.clips || []), txtClip] };
    });
  };

  const handleAddGraphicClip = (preset) => {
    commitTimeline((tl) => {
      const nextTracks = [...(tl.tracks || [])];
      let tTrack = nextTracks.find((t) => t.type === 'text');
      if (!tTrack) {
        tTrack = { id: uid('track'), name: 'Graphic 1', type: 'text', order: nextTracks.length, muted: false, solo: false, locked: false, hidden: false };
        nextTracks.push(tTrack);
      }
      const grClip = {
        id: uid('gr'),
        trackId: tTrack.id,
        kind: 'GRAPHIC',
        name: preset.label,
        text: preset.text,
        startSec: Math.round(playhead * 100) / 100,
        durationSec: 3.5,
        graphicStyle: {
          shape: preset.id,
          fillColor: preset.fillColor,
          widthPct: preset.widthPct,
          heightPct: preset.heightPct,
          posX: preset.posX,
          posY: preset.posY,
          opacity: 0.92,
        },
        textStyle: {
          fontFamily: 'Inter',
          fontSize: 40,
          color: '#FFFFFF',
          strokeColor: '#09090B',
          bgColor: '',
          bgOpacity: 0,
          posX: preset.posX,
          posY: preset.posY,
          animation: 'slide_up',
        },
      };
      setSelectedClipIds([grClip.id]);
      setInspectorTab('audio');
      return { ...tl, tracks: nextTracks, clips: [...(tl.clips || []), grClip] };
    });
    setNotice(`Added "${preset.label}" graphic layer at ${playhead.toFixed(1)}s.`);
  };

  const handleAddAdjustmentLayer = () => {
    commitTimeline((tl) => {
      const nextTracks = [...(tl.tracks || [])];
      const vidTracks = nextTracks.filter((t) => t.type === 'video').sort((a, b) => (b.order ?? 0) - (a.order ?? 0));
      let adjTrack = vidTracks[0];
      if (!adjTrack || vidTracks.length < 2) {
        adjTrack = { id: uid('track'), name: `Video ${vidTracks.length + 1}`, type: 'video', order: nextTracks.length, muted: false, solo: false, locked: false, hidden: false };
        nextTracks.push(adjTrack);
      }
      const adjClip = {
        id: uid('adj'),
        trackId: adjTrack.id,
        kind: 'ADJUSTMENT',
        name: 'Adjustment Layer',
        startSec: Math.round(playhead * 100) / 100,
        durationSec: 4.0,
        inSec: 0,
        outSec: 4.0,
        filters: {
          brightness: 0,
          contrast: 10,
          saturation: 12,
          exposure: 0,
          temperature: 6,
          tint: 0,
          highlights: 0,
          shadows: 0,
          sharpness: 0,
          vignette: 12,
          lut: 'cinematic',
          lutIntensity: 0.7,
          colorWheels: { lift: { r: 0, g: 0, b: 0 }, gamma: { r: 0, g: 0, b: 0 }, gain: { r: 0, g: 0, b: 0 } },
        },
      };
      setSelectedClipIds([adjClip.id]);
      setInspectorTab('color');
      return { ...tl, tracks: nextTracks, clips: [...(tl.clips || []), adjClip] };
    });
    setNotice('Added Adjustment Layer — grade it with Color Wheels & LUTs in the Color tab.');
  };

  const handleDropAssetOnTrack = ({ assetId, sfxId, trackId, startSec }) => {
    if (assetId) {
      const asset = assets.find((a) => a.id === assetId);
      if (!asset) return;
      const dur = Math.max(1, Number(asset.durationSec || (asset.kind === 'IMAGE' ? 5 : 4)));
      const newClip = {
        id: uid('clip'),
        trackId,
        assetId: asset.id,
        kind: asset.kind,
        name: asset.name,
        mediaUrl: asset.publicUrl,
        thumbnailUrl: asset.thumbnailUrl,
        startSec,
        durationSec: Math.round(dur * 100) / 100,
        inSec: 0,
        outSec: Math.round(dur * 100) / 100,
        sourceDurationSec: Math.max(dur, 10),
        speed: 1,
        transform: { scale: 100, posX: 50, posY: 50, rotation: 0, opacity: 100, flipH: false, flipV: false, blendMode: 'normal', crop: { top: 0, right: 0, bottom: 0, left: 0 } },
        filters: { brightness: 0, contrast: 0, saturation: 0, exposure: 0, temperature: 0, tint: 0, highlights: 0, shadows: 0, sharpness: 0, vignette: 0, lut: 'none', lutIntensity: 0.75 },
        audio: { volume: 100, fadeInSec: 0, fadeOutSec: 0, normalize: false, noiseReduction: false, duckUnderSpeech: false },
        transitionIn: { type: 'none', durationSec: 0.4, easing: 'ease-out' },
        transitionOut: { type: 'none', durationSec: 0.4, easing: 'ease-out' },
        keyframes: [],
      };
      commitTimeline((tl) => ({ ...tl, clips: [...(tl.clips || []), newClip] }));
      setSelectedClipIds([newClip.id]);
      setNotice(`Dropped "${asset.name}" onto timeline at ${startSec.toFixed(1)}s.`);
    } else if (sfxId) {
      const sfx = sfxLibrary.find((s) => s.id === sfxId);
      if (!sfx) return;
      const newClip = {
        id: uid('sfx'),
        trackId,
        kind: 'SFX',
        sfxKind: sfx.id,
        name: sfx.label,
        mediaUrl: sfx.publicUrl,
        startSec,
        durationSec: sfx.durationSec || 0.8,
        inSec: 0,
        outSec: sfx.durationSec || 0.8,
        audio: { volume: 85, fadeInSec: 0, fadeOutSec: 0.1 },
      };
      commitTimeline((tl) => ({ ...tl, clips: [...(tl.clips || []), newClip] }));
      setSelectedClipIds([newClip.id]);
      setNotice(`Dropped "${sfx.label}" SFX at ${startSec.toFixed(1)}s.`);
    }
  };

  const handleMoveClips = (updates) => {
    const map = new Map(updates.map((u) => [u.id, u]));
    commitTimeline(
      (tl) => ({
        ...tl,
        clips: (tl.clips || []).map((c) => (map.has(c.id) ? { ...c, ...map.get(c.id) } : c)),
      }),
      { skipHistory: true }
    );
  };

  const handleCopyEffects = (clip) => {
    if (!clip) return;
    setCopiedFx({
      filters: clip.filters ? JSON.parse(JSON.stringify(clip.filters)) : undefined,
      transform: clip.transform ? JSON.parse(JSON.stringify(clip.transform)) : undefined,
      transitionIn: clip.transitionIn ? JSON.parse(JSON.stringify(clip.transitionIn)) : undefined,
      transitionOut: clip.transitionOut ? JSON.parse(JSON.stringify(clip.transitionOut)) : undefined,
    });
    setNotice(`Copied Color Grade, Effects & Transitions from "${clip.name}". Select any clip(s) and click Paste FX.`);
  };

  const handlePasteEffects = (fallbackClipId) => {
    if (!copiedFx) return;
    const targets = selectedClipIds.length ? selectedClipIds : fallbackClipId ? [fallbackClipId] : [];
    if (!targets.length) return;
    const tSet = new Set(targets);
    commitTimeline((tl) => ({
      ...tl,
      clips: (tl.clips || []).map((c) =>
        tSet.has(c.id)
          ? {
              ...c,
              ...(copiedFx.filters ? { filters: JSON.parse(JSON.stringify(copiedFx.filters)) } : {}),
              ...(copiedFx.transform && c.kind !== 'ADJUSTMENT' ? { transform: JSON.parse(JSON.stringify(copiedFx.transform)) } : {}),
              ...(copiedFx.transitionIn && c.kind !== 'ADJUSTMENT' ? { transitionIn: JSON.parse(JSON.stringify(copiedFx.transitionIn)) } : {}),
              ...(copiedFx.transitionOut && c.kind !== 'ADJUSTMENT' ? { transitionOut: JSON.parse(JSON.stringify(copiedFx.transitionOut)) } : {}),
            }
          : c
      ),
    }));
    setNotice(`Pasted Effects & Color Grade onto ${targets.length} clip${targets.length === 1 ? '' : 's'}.`);
  };

  const handleCreateSampleProject = async (templateId = 'kinetic_typography_ae') => {
    setCreatingSample(true);
    setError('');
    try {
      const res = await api.createSampleEditorProject(templateId);
      const created = res.project;
      setProjects((prev) => [created, ...prev]);
      setProject(created);
      setPlayhead(0);
      setSelectedClipIds([]);
      setMarkInSec(0);
      setMarkOutSec(created.durationSec || 16);
      setTemplatesOpen(false);
      setNotice(`Loaded "${created.title}"! Press Play to preview all After Effects animations & transitions, or Export MP4.`);
    } catch (err) {
      setError(`Could not create After Effects template: ${err.message}`);
    } finally {
      setCreatingSample(false);
    }
  };

  const handleRunAiAutoEdit = async (prompt, stylePresetId = '') => {
    if (!project) return;
    setAiEditing(true);
    setError('');
    setNotice('');
    try {
      const res = await api.runAiAutoEdit(project.id, prompt, stylePresetId);
      await loadProjectById(project.id);
      setNotice(res.changesSummary || 'AI Auto-Edit applied non-destructively to timeline!');
    } catch (err) {
      setError(`AI Auto-Edit failed: ${err.message}`);
    } finally {
      setAiEditing(false);
    }
  };

  const handleEnhanceAiPrompt = async (prompt, stylePresetId = '') => {
    if (!project) return null;
    setError('');
    try {
      const res = await api.enhanceEditorPrompt(project.id, prompt, stylePresetId);
      if (res?.audioBeats?.bpm) {
        setNotice(`Detected ${Math.round(res.audioBeats.bpm)} BPM & ${(res.audioBeats.dropTimes || []).length} energy drop(s) — enhanced brief ready!`);
      }
      return res;
    } catch (err) {
      setError(`Prompt enhancement failed: ${err.message}`);
      return null;
    }
  };

  const handleGenerateCaptions = async () => {
    if (!project) return;
    setCaptionLoading(true);
    setError('');
    try {
      const res = await api.generateEditorAutoCaptions(project.id);
      setProject((p) => (p ? { ...p, timelineJson: res.project.timelineJson } : p));
      setNotice(`Generated ${res.captionsGenerated} synced word-level caption clip(s).`);
    } catch (err) {
      setError(`Caption generation failed: ${err.message}`);
    } finally {
      setCaptionLoading(false);
    }
  };

  const handleStartExport = async () => {
    if (!project) return;
    setError('');
    try {
      const nextTimeline = {
        ...(project.timelineJson || {}),
        settings: {
          ...(project.timelineJson?.settings || {}),
          markInSec,
          markOutSec,
        },
      };
      await api.updateEditorProject(project.id, {
        title: project.title,
        timelineJson: nextTimeline,
        durationSec: totalDuration,
      });
      const res = await api.startEditorRender(project.id, {
        ...(markInSec !== null ? { markInSec } : {}),
        ...(markOutSec !== null ? { markOutSec } : {}),
      });
      setActiveRenderJob(res.renderJob);
      setExportModalOpen(false);
      setNotice('Export queued in background — you can keep editing while it renders!');
    } catch (err) {
      setError(`Export failed: ${err.message}`);
    }
  };

  const handleSendToUploader = () => {
    const mediaUrl = activeRenderJob?.outputUrl || project?.lastExportUrl;
    if (!mediaUrl) {
      handleStartExport();
      return;
    }
    navigate('/upload', {
      state: {
        fromEditor: true,
        exportedMediaUrl: mediaUrl,
        projectId: project?.id,
        renderJobId: activeRenderJob?.id || null,
        title: project?.title || '',
        thumbnailUrl: project?.thumbnailUrl || null,
        autoFillNow: true,
      },
    });
  };

  const activeChannelName =
    activePlatform === 'YOUTUBE'
      ? activeYtAccount?.channelTitle || 'YouTube Channel'
      : activeSocialAccount?.accountName || activePlatform;
  const activeChannelLastSynced =
    activePlatform === 'YOUTUBE'
      ? activeYtAccount?.lastSyncedAt
      : activeSocialAccount?.lastSyncedAt;

  return (
    <div className="w-full max-w-[1840px] mx-auto space-y-2.5">
      {/* 1. WORKSPACE MODE SWITCHER BAR (Editing | Color | Audio | AI Studio | Effects) */}
      <div className="flex items-center justify-center">
        <div className="inline-flex items-center bg-zinc-900 border border-zinc-800 rounded-lg p-1 gap-1">
          {WORKSPACE_MODES.map((m) => {
            const Icon = m.icon;
            const active = workspaceMode === m.id;
            return (
              <button
                key={m.id}
                type="button"
                onClick={() => switchWorkspaceMode(m)}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-semibold transition-colors cursor-pointer ${
                  active
                    ? 'btn-primary-ink shadow-xs'
                    : 'text-zinc-400 hover:text-zinc-100 border border-transparent'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                {m.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* 2. COMPACT PROJECT & CHANNEL CONTROL BAR */}
      <div className="rounded-xl border border-zinc-800 bg-zinc-900 px-3.5 py-2 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2 min-w-0">
          <div className="w-7 h-7 rounded-md bg-zinc-800 border border-zinc-700 text-zinc-200 flex items-center justify-center shrink-0">
            <Film className="w-3.5 h-3.5" />
          </div>
          <Select
            value={project?.id || ''}
            onChange={(e) => loadProjectById(e.target.value)}
            aria-label="Select Video Project"
            className="h-8 text-xs font-semibold bg-zinc-950 max-w-[210px]"
          >
            {projects.map((p) => (
              <option key={p.id} value={p.id}>
                {p.title} ({p.aspectRatio})
              </option>
            ))}
          </Select>

          <Badge variant={savingState === 'saved' ? 'success' : 'warning'}>
            <CheckCircle2 className="w-3 h-3" />
            {savingState === 'saved' ? 'Auto-Saved' : savingState === 'saving' ? 'Saving...' : 'Unsaved'}
          </Badge>

          <Button variant="secondary" size="sm" onClick={() => setNewProjOpen(true)}>
            <Plus className="w-3.5 h-3.5" /> New
          </Button>
          <Button
            variant="secondary"
            size="sm"
            disabled={creatingSample}
            onClick={() => setTemplatesOpen(true)}
            title="Load a complete multi-scene After Effects Motion & Kinetic Typography project"
          >
            {creatingSample ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Sparkles className="w-3.5 h-3.5 text-indigo-400" />}
            AE Templates
          </Button>
          <button
            type="button"
            onClick={handleDuplicateProject}
            title="Duplicate Project"
            className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800"
          >
            <CopyPlus className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={handleDeleteProject}
            title="Delete Project"
            className="p-1.5 rounded-lg text-slate-400 hover:text-rose-400 hover:bg-slate-800"
          >
            <Trash2 className="w-3.5 h-3.5" />
          </button>
        </div>

        {/* Center: Active Channel & Last Synced Pill */}
        <div className="hidden xl:flex items-center gap-2.5 px-3 py-1 rounded-lg bg-zinc-950 border border-zinc-800 text-[11px]">
          <span className="font-semibold text-zinc-200">{activeChannelName}</span>
          <PlatformBadge platform={activePlatform} />
          <span className="text-zinc-600">·</span>
          <span className="text-zinc-400 inline-flex items-center gap-1.5">
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" />
            Last Synced: {formatRelativeTime(activeChannelLastSynced)}
          </span>
        </div>

        {/* Right: Non-Blocking Background Export Queue Pill, Export MP4 & Send to Uploader */}
        <div className="flex items-center gap-2 shrink-0">
          {activeRenderJob && (
            <button
              type="button"
              onClick={() => setExportModalOpen((v) => !v)}
              className={`inline-flex items-center gap-1.5 px-2.5 h-7 rounded-full border text-[11px] font-semibold transition-colors cursor-pointer ${
                activeRenderJob.status === 'FAILED'
                  ? 'bg-rose-500/15 border-rose-500/40 text-rose-400'
                  : activeRenderJob.status === 'COMPLETED'
                    ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-400'
                    : 'bg-indigo-500/15 border-indigo-500/40 text-indigo-400'
              }`}
              title="Toggle background export queue panel"
            >
              {['QUEUED', 'RENDERING'].includes(activeRenderJob.status) && (
                <Loader2 className="w-3 h-3 animate-spin" />
              )}
              {activeRenderJob.status === 'COMPLETED' && <CheckCircle2 className="w-3 h-3" />}
              {activeRenderJob.status === 'FAILED' && <AlertCircle className="w-3 h-3" />}
              {activeRenderJob.status === 'COMPLETED'
                ? 'Export Ready'
                : activeRenderJob.status === 'FAILED'
                  ? 'Export Failed'
                  : `Queue · ${activeRenderJob.progressPct || 0}%`}
            </button>
          )}
          <Button
            variant="secondary"
            size="sm"
            onClick={handleStartExport}
            disabled={!clips.length || ['QUEUED', 'RENDERING'].includes(activeRenderJob?.status)}
          >
            <Download className="w-3.5 h-3.5" />
            Export MP4
          </Button>
          <Button
            variant="brand"
            size="sm"
            onClick={handleSendToUploader}
            disabled={!clips.length}
          >
            <Send className="w-3.5 h-3.5" />
            Send to Uploader
          </Button>
        </div>
      </div>

      {/* Dismissible Status Notice / Error */}
      {notice && (
        <div className="px-3.5 py-2 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-xs text-emerald-300 flex items-center justify-between gap-2">
          <span className="flex items-center gap-2">
            <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
            {notice}
          </span>
          <button
            type="button"
            onClick={() => setNotice('')}
            className="text-[11px] font-semibold text-emerald-400 hover:text-white"
          >
            Dismiss
          </button>
        </div>
      )}
      {error && (
        <div className="px-3.5 py-2 rounded-xl bg-rose-500/10 border border-rose-500/30 text-xs text-rose-300">
          {error}
        </div>
      )}

      {/* 3. MAIN 3-COLUMN STUDIO WORKSPACE (Media/FX Bin | Program Monitor | Inspector) */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-3" style={{ minHeight: '430px' }}>
        {/* LEFT 3 COLS: 4-Tab Media / Effects / Transitions / SFX Bin */}
        <div className="xl:col-span-3 bg-zinc-900 rounded-xl border border-zinc-800 flex flex-col overflow-hidden max-h-[465px]">
          <div className="px-2.5 py-2 border-b border-zinc-800 bg-zinc-950/60 flex items-center justify-between gap-1.5">
            <div className="flex items-center gap-0.5 overflow-x-auto">
              {[
                { id: 'media', label: `Media (${assets.length})`, icon: FolderOpen },
                { id: 'graphics', label: 'Text & GFX', icon: Sparkles },
                { id: 'effects', label: 'Effects', icon: SlidersHorizontal },
                { id: 'transitions', label: 'Trans', icon: Layers },
                { id: 'sfx', label: `SFX`, icon: Music },
              ].map((t) => {
                const active = leftTab === t.id;
                return (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => setLeftTab(t.id)}
                    className={`px-2 py-1 rounded-md text-[11px] font-semibold whitespace-nowrap transition-colors cursor-pointer ${
                      active
                        ? 'btn-primary-ink shadow-xs'
                        : 'text-zinc-400 hover:text-zinc-200'
                    }`}
                  >
                    {t.label}
                  </button>
                );
              })}
            </div>

            <label className="btn-primary-ink cursor-pointer inline-flex items-center gap-1 h-7 px-2.5 rounded-md text-[11px] font-semibold shrink-0">
              {uploadingMedia ? (
                <Loader2 className="w-3 h-3 animate-spin" />
              ) : (
                <Upload className="w-3 h-3" />
              )}
              + Upload
              <input
                type="file"
                multiple
                accept="video/*,audio/*,image/*"
                onChange={(e) => {
                  handleUploadFiles(e.target.files);
                  e.target.value = '';
                }}
                className="hidden"
              />
            </label>
          </div>

          <div className="flex-1 overflow-y-auto p-2.5 space-y-2">
            {/* MEDIA BIN TAB */}
            {leftTab === 'media' && (
              <>
                <div className="flex items-center gap-1.5">
                  <div className="relative flex-1">
                    <Search className="w-3 h-3 text-slate-500 absolute left-2.5 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      value={mediaSearch}
                      onChange={(e) => setMediaSearch(e.target.value)}
                      placeholder="Search media..."
                      className="w-full h-7 rounded-md bg-zinc-950 border border-zinc-800 pl-7 pr-2 text-[11px] text-zinc-200 focus:outline-none focus:border-zinc-600"
                    />
                  </div>
                  <button
                    type="button"
                    onClick={openLibraryImporter}
                    title="Import any or ALL existing Studio Videos, Shorts, Images & Audio into this project"
                    className="h-7 px-2 rounded-md bg-indigo-600/15 hover:bg-indigo-600/25 border border-indigo-500/40 text-indigo-400 text-[10px] font-semibold inline-flex items-center gap-1 shrink-0 cursor-pointer"
                  >
                    <FolderOpen className="w-3 h-3" /> Import Library
                  </button>
                </div>

                <div
                  onDragOver={(e) => e.preventDefault()}
                  onDrop={(e) => {
                    e.preventDefault();
                    handleUploadFiles(e.dataTransfer.files);
                  }}
                  className="border border-dashed border-zinc-800 hover:border-zinc-600 rounded-lg px-2.5 py-2 text-center text-[10px] text-zinc-500 transition-colors"
                >
                  Drop video clips, audio/BGM, SFX, images or logos here
                </div>

                {loading && assets.length === 0 ? (
                  <div className="space-y-2">
                    {[1, 2, 3].map((i) => (
                      <div key={i} className="h-14 rounded-lg bg-zinc-800/70 animate-pulse" />
                    ))}
                  </div>
                ) : filteredAssets.length === 0 ? (
                  <p className="text-[11px] text-slate-500 text-center py-6">
                    Upload raw clips or audio tracks to edit manually or run AI Auto-Edit.
                  </p>
                ) : (
                  filteredAssets.map((asset) => {
                    const isAudio =
                      asset.kind === 'AUDIO' || asset.kind === 'BGM' || asset.kind === 'SFX';
                    return (
                      <div
                        key={asset.id}
                        draggable
                        onDragStart={(e) => {
                          e.dataTransfer.setData('application/kashtrix-asset-id', asset.id);
                          e.dataTransfer.effectAllowed = 'copy';
                        }}
                        title="Drag onto any timeline track or click +"
                        className="p-2 rounded-lg bg-zinc-950/60 border border-zinc-800 hover:border-indigo-500/60 transition-colors flex items-center gap-2.5 group cursor-grab active:cursor-grabbing"
                      >
                        <div className="w-16 h-10 rounded-md bg-zinc-950 border border-zinc-800 overflow-hidden shrink-0 flex items-center justify-center">
                          {asset.thumbnailUrl ? (
                            <img
                              src={resolveEditorAssetUrl(asset.thumbnailUrl)}
                              alt={asset.name}
                              className="w-full h-full object-cover"
                            />
                          ) : isAudio ? (
                            <div className="w-full h-full bg-[#0e3538] flex items-center justify-center">
                              <Volume2 className="w-4 h-4 text-teal-400" />
                            </div>
                          ) : (
                            <ImageIcon className="w-4 h-4 text-slate-500" />
                          )}
                        </div>
                        <div className="min-w-0 flex-1">
                          <p className="text-[11px] font-semibold text-slate-100 truncate">
                            {asset.name}
                          </p>
                          <p className="text-[10px] text-slate-400 font-mono">
                            {asset.kind} · {Number(asset.durationSec || 0).toFixed(1)}s
                            {asset.width ? ` · ${asset.width}×${asset.height}` : ''}
                          </p>
                          {asset.analysisJson?.analyzedAt && (
                            <span className="text-[9px] text-emerald-400 font-medium">
                              ✓ Analyzed ({asset.analysisJson.silences?.length || 0} silences ·{' '}
                              {asset.analysisJson.words?.length || 0} words)
                            </span>
                          )}
                        </div>
                        <div className="flex flex-col gap-1 shrink-0">
                          <button
                            type="button"
                            onClick={() => handleAddAssetToTimeline(asset)}
                            title="Add to Timeline"
                            className="p-1 rounded bg-zinc-800 hover:bg-zinc-700 text-zinc-100 cursor-pointer"
                          >
                            <Plus className="w-3 h-3" />
                          </button>
                          <button
                            type="button"
                            disabled={analyzingAssetId === asset.id}
                            onClick={async () => {
                              setAnalyzingAssetId(asset.id);
                              try {
                                const r = await api.analyzeEditorMedia(asset.id);
                                setProject((p) =>
                                  p
                                    ? {
                                        ...p,
                                        mediaAssets: p.mediaAssets.map((x) =>
                                          x.id === asset.id ? r.asset : x
                                        ),
                                      }
                                    : p
                                );
                              } finally {
                                setAnalyzingAssetId(null);
                              }
                            }}
                            title="Analyze Clip Audio & Scenes"
                            className="p-1 rounded bg-slate-800 hover:bg-slate-700 text-slate-300"
                          >
                            {analyzingAssetId === asset.id ? (
                              <Loader2 className="w-3 h-3 animate-spin" />
                            ) : (
                              <Cpu className="w-3 h-3 text-cyan-400" />
                            )}
                          </button>
                        </div>
                      </div>
                    );
                  })
                )}
              </>
            )}

            {/* TEXT & GRAPHICS TAB (12 Anime.js Text Animations + Graphic Shapes + Adjustment Layer) */}
            {leftTab === 'graphics' && (
              <div className="space-y-3">
                <div className="space-y-1.5">
                  <p className="text-[10px] font-bold uppercase tracking-wider text-violet-400">
                    Layers &amp; Color Grade
                  </p>
                  <button
                    type="button"
                    onClick={handleAddAdjustmentLayer}
                    className="w-full p-2 rounded-lg bg-violet-500/15 hover:bg-violet-500/25 border border-violet-500/35 text-left flex items-center justify-between text-xs font-semibold text-violet-300 cursor-pointer"
                  >
                    <span>+ Premiere Adjustment Layer</span>
                    <Sparkles className="w-3.5 h-3.5" />
                  </button>
                </div>

                <div className="space-y-1.5">
                  <p className="text-[10px] font-bold uppercase tracking-wider text-sky-400">
                    Motion Graphics Shapes
                  </p>
                  <div className="grid grid-cols-2 gap-1.5">
                    {GRAPHIC_PRESETS.map((gp) => (
                      <button
                        key={gp.id}
                        type="button"
                        onClick={() => handleAddGraphicClip(gp)}
                        className="p-2 rounded-lg bg-zinc-950/60 border border-zinc-800 hover:border-sky-500 text-left space-y-1 transition-colors cursor-pointer"
                      >
                        <div
                          style={{ backgroundColor: gp.fillColor }}
                          className="w-full h-5 rounded-sm flex items-center justify-center text-[8px] font-bold text-white truncate px-1"
                        >
                          {gp.text || gp.label}
                        </div>
                        <p className="text-[10px] font-medium text-zinc-300 truncate">{gp.label}</p>
                      </button>
                    ))}
                  </div>
                </div>

                <div className="space-y-1.5">
                  <p className="text-[10px] font-bold uppercase tracking-wider text-indigo-400">
                    After Effects Animated Backgrounds (6)
                  </p>
                  <div className="grid grid-cols-2 gap-1.5">
                    {MOTION_BG_PRESETS.map((bg) => (
                      <button
                        key={bg.id}
                        type="button"
                        onClick={() => handleAddMotionBgClip(bg)}
                        className="p-2 rounded-lg bg-zinc-950/60 border border-zinc-800 hover:border-indigo-500 text-left space-y-1 transition-colors cursor-pointer"
                      >
                        <div
                          style={{ backgroundColor: bg.bgColor, borderColor: bg.accentColor }}
                          className="w-full h-6 rounded-sm border-l-4 flex items-center justify-between px-1.5"
                        >
                          <span style={{ color: bg.accentColor }} className="text-[8px] font-black uppercase truncate">
                            {bg.label}
                          </span>
                          <span style={{ backgroundColor: bg.secondaryColor }} className="w-2 h-2 rounded-full shrink-0" />
                        </div>
                        <p className="text-[10px] font-medium text-zinc-300 truncate">+ {bg.label}</p>
                      </button>
                    ))}
                  </div>
                </div>

                <div className="space-y-1.5">
                  <p className="text-[10px] font-bold uppercase tracking-wider text-amber-400">
                    After Effects Kinetic Typography ({TEXT_ANIMATIONS.filter((a) => a.id !== 'none').length})
                  </p>
                  <div className="grid grid-cols-2 gap-1.5">
                    {TEXT_ANIMATIONS.filter((a) => a.id !== 'none').map((anim) => (
                      <button
                        key={anim.id}
                        type="button"
                        onClick={() => handleAddTextClip(anim.id, anim.label.replace(/^(AE|Anime):\s*/i, '').toUpperCase())}
                        className="px-2 py-1.5 rounded-md bg-zinc-950/60 border border-zinc-800 hover:border-amber-500 text-left text-[10px] font-semibold text-zinc-200 truncate cursor-pointer"
                      >
                        ✦ {anim.label.replace(/^(AE|Anime):\s*/i, '')}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            )}

            {/* EFFECTS / COLOR LOOKS TAB (Live Visual Grade Previews) */}
            {leftTab === 'effects' && (
              <div className="grid grid-cols-2 gap-2">
                {LUT_OPTIONS.map((lut) => {
                  const previewFilter =
                    lut.id === 'cinematic' ? 'contrast(1.15) saturate(1.08)'
                      : lut.id === 'teal_orange' ? 'contrast(1.18) saturate(1.25) hue-rotate(-8deg)'
                      : lut.id === 'moody' ? 'brightness(0.85) contrast(1.28) saturate(0.75)'
                      : lut.id === 'vibrant' ? 'brightness(1.05) contrast(1.1) saturate(1.45)'
                      : lut.id === 'warm_film' ? 'sepia(0.28) contrast(1.08) saturate(1.12)'
                      : lut.id === 'cool_tech' ? 'hue-rotate(16deg) contrast(1.12) saturate(1.08)'
                      : lut.id === 'bw_noir' ? 'grayscale(1) contrast(1.38)'
                      : 'none';
                  return (
                    <button
                      key={lut.id}
                      type="button"
                      onClick={() => handleApplyEffectPreset(lut.id, lut.label)}
                      className="p-2 rounded-lg bg-zinc-950/60 border border-zinc-800 hover:border-indigo-500 text-left space-y-1.5 transition-colors cursor-pointer group"
                    >
                      <div
                        style={{ filter: previewFilter }}
                        className="w-full h-11 rounded-md overflow-hidden relative border border-white/10 bg-[#0f172a]"
                      >
                        <div className="absolute inset-0 bg-[#1e293b]" />
                        <div className="absolute bottom-0 inset-x-0 h-5 bg-[#0f766e]/70" />
                        <div className="absolute top-2 right-3 w-4 h-4 rounded-full bg-[#f59e0b]" />
                        <div className="absolute bottom-2 left-2 w-6 h-5 rounded-xs bg-[#6366f1]" />
                      </div>
                      <p className="text-[11px] font-semibold text-zinc-200 truncate">{lut.label}</p>
                    </button>
                  );
                })}
              </div>
            )}

            {/* TRANSITIONS TAB (Live Animated A→B Motion Previews) */}
            {leftTab === 'transitions' && (
              <div className="grid grid-cols-2 gap-2">
                {TRANSITIONS.map((tr) => (
                  <button
                    key={tr.id}
                    type="button"
                    onClick={() => handleApplyTransitionPreset(tr.id, tr.label)}
                    className="p-2 rounded-lg bg-zinc-950/60 border border-zinc-800 hover:border-indigo-500 text-left space-y-1.5 transition-colors cursor-pointer group"
                  >
                    <div className="w-full h-11 rounded-md overflow-hidden relative bg-[#0f172a] border border-zinc-700/60">
                      {/* Clip A */}
                      <div className="absolute inset-0 bg-[#1e293b] flex items-center justify-center text-[10px] font-mono font-bold text-sky-300">
                        CLIP A
                      </div>
                      {/* Animated Clip B demonstrating the exact transition */}
                      {tr.id !== 'none' && (
                        <div
                          className={`absolute inset-0 bg-[#4f46e5] flex items-center justify-center text-[10px] font-mono font-bold text-white tr-preview-${tr.id}`}
                        >
                          CLIP B
                        </div>
                      )}
                    </div>
                    <div className="flex items-center justify-between gap-1">
                      <span className="text-[11px] font-semibold text-zinc-200 truncate">
                        {tr.label}
                      </span>
                      <Sparkles className="w-3 h-3 text-indigo-400 shrink-0" />
                    </div>
                  </button>
                ))}
              </div>
            )}

            {/* STUDIO SFX TAB */}
            {leftTab === 'sfx' && (
              <div className="space-y-1.5">
                <p className="text-[10px] text-slate-400 px-1">
                  Built-in studio sound effects — preview or insert at playhead:
                </p>
                {sfxLibrary.map((sfx) => (
                  <div
                    key={sfx.id}
                    draggable
                    onDragStart={(e) => {
                      e.dataTransfer.setData('application/kashtrix-sfx-id', sfx.id);
                      e.dataTransfer.effectAllowed = 'copy';
                    }}
                    title="Drag onto an Audio track or click +"
                    className="p-2 rounded-lg bg-zinc-950/60 border border-zinc-800 hover:border-emerald-500/60 flex items-center justify-between gap-2 cursor-grab"
                  >
                    <div className="min-w-0">
                      <p className="text-[11px] font-semibold text-slate-200 truncate">
                        {sfx.label}
                      </p>
                      <p className="text-[10px] text-slate-500 font-mono">{sfx.durationSec}s WAV</p>
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() =>
                          new Audio(resolveEditorAssetUrl(sfx.publicUrl)).play().catch(() => {})
                        }
                        title="Preview SFX"
                        className="p-1.5 rounded-md bg-slate-800 hover:bg-slate-700 text-teal-400"
                      >
                        <Play className="w-3 h-3" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleAddSfxToTimeline(sfx)}
                        title="Add SFX at Playhead"
                        className="p-1.5 rounded-md bg-zinc-800 hover:bg-zinc-700 text-zinc-100 cursor-pointer"
                      >
                        <Plus className="w-3 h-3" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* CENTER 5 COLS: Broadcast Program Monitor + VU Meter */}
        <div className="xl:col-span-5 h-[465px]">
          <EditorPreviewCanvas
            project={project}
            tracks={tracks}
            clips={clips}
            playhead={playhead}
            totalDuration={totalDuration}
            isPlaying={isPlaying}
            loopPlayback={loopPlayback}
            onToggleLoop={() => setLoopPlayback((l) => !l)}
            onTogglePlay={() => setIsPlaying((p) => !p)}
            onSeek={(t) => setPlayhead(Math.max(0, Math.min(totalDuration, t)))}
            previewMuted={previewMuted}
            onToggleMute={() => setPreviewMuted((m) => !m)}
            onAddMarker={() => setNotice(`Added marker at ${playhead.toFixed(2)}s.`)}
          />
        </div>

        {/* RIGHT 4 COLS: 5-Tab Pro Inspector & AI Auto-Edit */}
        <div className="xl:col-span-4 h-[465px]">
          <EditorInspector
            activeTab={inspectorTab}
            onTabChange={setInspectorTab}
            selectedClip={selectedClip}
            playhead={playhead}
            onUpdateClip={handleUpdateClip}
            onDetachAudio={handleDetachAudio}
            hasCopiedFx={Boolean(copiedFx)}
            onCopyEffects={handleCopyEffects}
            onPasteEffects={handlePasteEffects}
            onRunAiAutoEdit={handleRunAiAutoEdit}
            onEnhanceAiPrompt={handleEnhanceAiPrompt}
            aiEditing={aiEditing}
            aiHistory={project?.aiEdits || []}
            onRevertAiEdit={(beforeTl) => {
              commitTimeline(beforeTl);
              setNotice('Reverted timeline to state before AI edit.');
            }}
            onGenerateCaptions={handleGenerateCaptions}
            captionLoading={captionLoading}
          />
        </div>
      </div>

      {/* 4. BOTTOM FULL-WIDTH PRO NLE TIMELINE */}
      <EditorTimeline
        tracks={tracks}
        clips={clips}
        assetsById={assetsById}
        playhead={playhead}
        totalDuration={totalDuration}
        fps={project?.fps || 30}
        selectedClipIds={selectedClipIds}
        snapEnabled={snapEnabled}
        canUndo={undoStack.length > 0}
        canRedo={redoStack.length > 0}
        hasClipboard={clipboardClips.length > 0}
        onSeek={(t) => setPlayhead(Math.max(0, t))}
        onSelectClip={(id, multi) =>
          setSelectedClipIds((prev) =>
            multi ? (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]) : [id]
          )
        }
        onSelectMultipleClips={(ids) => setSelectedClipIds(ids)}
        onUpdateClip={handleUpdateClip}
        onMoveClips={handleMoveClips}
        onDropAssetOnTrack={handleDropAssetOnTrack}
        onSplitAtPlayhead={handleSplitAtPlayhead}
        onDeleteSelected={handleDeleteSelected}
        onRippleDeleteSelected={handleRippleDeleteSelected}
        onCopySelected={() => {
          const picked = clips.filter((c) => selectedClipIds.includes(c.id));
          if (picked.length) setClipboardClips(picked);
        }}
        onPasteAtPlayhead={() => {
          if (!clipboardClips.length) return;
          const clones = clipboardClips.map((c, idx) => ({
            ...c,
            id: uid('clip'),
            startSec: Math.round((playhead + idx * 0.2) * 100) / 100,
          }));
          commitTimeline((tl) => ({ ...tl, clips: [...(tl.clips || []), ...clones] }));
          setSelectedClipIds(clones.map((c) => c.id));
        }}
        onUndo={handleUndo}
        onRedo={handleRedo}
        onToggleSnap={() => setSnapEnabled((s) => !s)}
        onAddTrack={handleAddTrack}
        onUpdateTrack={handleUpdateTrack}
        onDeleteTrack={handleDeleteTrack}
        onAddTextClip={() => handleAddTextClip()}
        onAddAdjustmentLayer={handleAddAdjustmentLayer}
        markInSec={markInSec}
        markOutSec={markOutSec}
        onSetMarkIn={() => setMarkInSec(Math.round(playhead * 100) / 100)}
        onSetMarkOut={() => setMarkOutSec(Math.round(playhead * 100) / 100)}
        onClearMarks={() => {
          setMarkInSec(null);
          setMarkOutSec(null);
        }}
      />

      {/* STUDIO MEDIA LIBRARY IMPORTER DIALOG (Import Any or ALL Videos, Shorts, Images & Audio) */}
      <Dialog open={libraryOpen} onOpenChange={setLibraryOpen}>
        <DialogContent className="max-w-3xl max-h-[82vh] flex flex-col">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <FolderOpen className="w-4 h-4 text-indigo-400" />
              Import From Kashtrix Studio Media Library
            </DialogTitle>
            <DialogDescription>
              Bring any generated Shorts, Motion Videos, Exports, Images, or Audio files directly into this editor project.
            </DialogDescription>
          </DialogHeader>

          <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-zinc-800">
            <div className="flex items-center gap-1">
              {['ALL', 'VIDEO', 'IMAGE', 'AUDIO'].map((f) => (
                <button
                  key={f}
                  type="button"
                  onClick={() => setLibraryFilter(f)}
                  className={`px-2.5 py-1 rounded-md text-[11px] font-semibold cursor-pointer ${
                    libraryFilter === f
                      ? 'btn-primary-ink'
                      : 'bg-zinc-900 border border-zinc-800 text-zinc-400 hover:text-zinc-200'
                  }`}
                >
                  {f}
                </button>
              ))}
            </div>
            <div className="flex items-center gap-2 flex-1 max-w-xs">
              <Input
                value={librarySearch}
                onChange={(e) => setLibrarySearch(e.target.value)}
                placeholder="Filter by file name or folder..."
                className="h-8 text-xs"
              />
            </div>
          </div>

          <div className="flex-1 overflow-y-auto py-2 space-y-1.5 min-h-[240px]">
            {libraryLoading ? (
              <div className="flex items-center justify-center py-12 text-xs text-zinc-400 gap-2">
                <Loader2 className="w-4 h-4 animate-spin" /> Scanning Studio Media Library...
              </div>
            ) : (
              (() => {
                const q = librarySearch.trim().toLowerCase();
                const visible = libraryItems.filter((it) => {
                  if (libraryFilter !== 'ALL' && it.kind !== libraryFilter) return false;
                  if (q && !`${it.name} ${it.folder}`.toLowerCase().includes(q)) return false;
                  return true;
                });
                if (!visible.length) {
                  return (
                    <p className="text-xs text-zinc-500 text-center py-10">
                      No matching studio media files found.
                    </p>
                  );
                }
                return visible.map((it) => {
                  const checked = selectedLibraryPaths.includes(it.relPath);
                  return (
                    <label
                      key={it.relPath}
                      className={`flex items-center gap-3 p-2 rounded-lg border cursor-pointer transition-colors ${
                        checked
                          ? 'bg-indigo-500/10 border-indigo-500/60'
                          : 'bg-zinc-950/50 border-zinc-800 hover:border-zinc-700'
                      }`}
                    >
                      <input
                        type="checkbox"
                        checked={checked}
                        disabled={it.alreadyInProject}
                        onChange={(e) => {
                          setSelectedLibraryPaths((prev) =>
                            e.target.checked
                              ? [...prev, it.relPath]
                              : prev.filter((p) => p !== it.relPath)
                          );
                        }}
                      />
                      <div className="w-12 h-8 rounded bg-zinc-900 border border-zinc-800 overflow-hidden shrink-0 flex items-center justify-center">
                        {it.thumbnailUrl ? (
                          <img
                            src={resolveEditorAssetUrl(it.thumbnailUrl)}
                            alt={it.name}
                            className="w-full h-full object-cover"
                          />
                        ) : it.kind === 'AUDIO' ? (
                          <Volume2 className="w-3.5 h-3.5 text-teal-400" />
                        ) : (
                          <Film className="w-3.5 h-3.5 text-indigo-400" />
                        )}
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="text-xs font-semibold text-zinc-200 truncate">{it.name}</p>
                        <p className="text-[10px] text-zinc-400 font-mono">
                          {it.kind} · {it.folder}/ · {it.sizeMB} MB
                        </p>
                      </div>
                      {it.alreadyInProject && (
                        <Badge variant="success">In Project</Badge>
                      )}
                    </label>
                  );
                });
              })()
            )}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-zinc-800">
            <div className="flex items-center gap-2">
              <Button
                type="button"
                variant="secondary"
                size="sm"
                onClick={() => {
                  const q = librarySearch.trim().toLowerCase();
                  const selectable = libraryItems
                    .filter((it) => !it.alreadyInProject)
                    .filter((it) => libraryFilter === 'ALL' || it.kind === libraryFilter)
                    .filter((it) => !q || `${it.name} ${it.folder}`.toLowerCase().includes(q))
                    .map((it) => it.relPath);
                  setSelectedLibraryPaths(selectable);
                }}
              >
                Select All Visible
              </Button>
              <span className="text-[11px] text-zinc-400">
                {selectedLibraryPaths.length} selected · {libraryItems.length} total in studio
              </span>
            </div>
            <div className="flex items-center gap-2">
              <Button
                type="button"
                variant="secondary"
                size="sm"
                disabled={libraryImporting || !libraryItems.some((i) => !i.alreadyInProject)}
                onClick={() => handleImportFromLibrary({ importAll: true })}
              >
                {libraryImporting ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Download className="w-3.5 h-3.5" />}
                Import All Media
              </Button>
              <Button
                type="button"
                variant="brand"
                size="sm"
                disabled={libraryImporting || !selectedLibraryPaths.length}
                onClick={() => handleImportFromLibrary({ importAll: false })}
              >
                {libraryImporting ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Plus className="w-3.5 h-3.5" />}
                Import Selected ({selectedLibraryPaths.length})
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* AFTER EFFECTS & KINETIC TYPOGRAPHY TEMPLATES PICKER */}
      <Dialog open={templatesOpen} onOpenChange={setTemplatesOpen}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-indigo-400" />
              After Effects Motion &amp; Typographic Animation Templates
            </DialogTitle>
            <DialogDescription>
              Choose a complete multi-scene After Effects timeline with animated backgrounds, kinetic typography, graphic plates, transitions &amp; SFX.
            </DialogDescription>
          </DialogHeader>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 py-2">
            {(aeTemplates.length
              ? aeTemplates
              : [
                  { id: 'kinetic_typography_ae', name: 'AE Kinetic Typography Commercial', badge: 'After Effects · Kinetic Type', aspectRatio: '16:9', durationSec: 16, description: '4 real HyperFrames + GSAP motion scenes: asymmetric overprint clip-path ribbon, Botanical Pine animated Bento UI + radial dial, Word-Slot Flip + AE Graph Editor, and Ochre pill-morph lockup + 120 BPM beat.', palette: ['#F4F1EA', '#0A231C', '#0D0E12', '#E5A93B', '#E04F33'] },
                  { id: 'swiss_editorial_ae', name: 'Zurich Swiss Grid Motion Film', badge: 'Swiss International · 12-Col Grid', aspectRatio: '16:9', durationSec: 16, description: '12-column Zurich spread with off-grid red signal exception, 90° camera matrix rotation, red knife-cut deletion with live grid re-flow, and pull-out to a 3×3 wall of Swiss posters.', palette: ['#EAE9E5', '#FFFFFF', '#111111', '#E30613'] },
                  { id: 'tech_launch_ae', name: '3D Glass & Titanium Product Launch', badge: 'Three.js 3D WebGL · Dark-Field', aspectRatio: '16:9', durationSec: 16, description: 'Real Three.js WebGL 3D PBR launch: strip-light sweep across machined glass & brushed titanium rings, 40° 3D exploded view snapping shut on the beat, macro orbit with glass HUD & caustic floor ripples.', palette: ['#04060C', '#38BDF8', '#818CF8', '#94A3B8'] },
                  { id: 'viral_reel_typography', name: 'Viral 9:16 Kinetic Typography Reel', badge: '9:16 Shorts · High Retention', aspectRatio: '9:16', durationSec: 12, description: 'Vertical 9:16 retention reel: crimson protagonist rail slam, animated floating smartphone Bento + retention dial, one-point perspective geometric tunnel rush, and outline-to-solid CTA lockup.', palette: ['#0A0A0C', '#D4162B', '#FACC15', '#F6F3EB'] },
                ]
            ).map((tpl) => (
              <button
                key={tpl.id}
                type="button"
                disabled={creatingSample}
                onClick={() => handleCreateSampleProject(tpl.id)}
                className="p-3 rounded-xl bg-zinc-950/70 border border-zinc-800 hover:border-indigo-500 text-left space-y-2 transition-all cursor-pointer flex flex-col justify-between overflow-hidden group"
              >
                <div className="space-y-2">
                  <div className="w-full h-28 rounded-lg overflow-hidden bg-black border border-zinc-800 relative">
                    <img
                      src={resolveEditorAssetUrl(`/uploads/editor-templates/${tpl.id}/scene_01.jpg`)}
                      alt={tpl.name}
                      className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                    />
                    <span className="absolute top-1.5 right-1.5 px-1.5 py-0.5 rounded bg-black/75 text-[10px] font-mono text-zinc-200 border border-white/10">
                      {tpl.aspectRatio} · {tpl.durationSec}s
                    </span>
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <Badge variant="secondary">{tpl.badge}</Badge>
                  </div>
                  <p className="text-sm font-bold text-zinc-100">{tpl.name}</p>
                  <p className="text-[11px] text-zinc-400 leading-relaxed line-clamp-3">{tpl.description}</p>
                </div>
                <div className="flex items-center justify-between pt-2 border-t border-zinc-800/80">
                  <div className="flex items-center gap-1">
                    {(tpl.palette || []).map((hex) => (
                      <span
                        key={hex}
                        style={{ backgroundColor: hex }}
                        className="w-3.5 h-3.5 rounded-full border border-white/20"
                        title={hex}
                      />
                    ))}
                  </div>
                  <span className="text-[11px] font-semibold text-indigo-400">
                    {creatingSample ? 'Loading...' : 'Load Studio Pack →'}
                  </span>
                </div>
              </button>
            ))}
          </div>
        </DialogContent>
      </Dialog>

      {/* NEW PROJECT DIALOG */}
      <Dialog open={newProjOpen} onOpenChange={setNewProjOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Create New Video Project</DialogTitle>
            <DialogDescription>
              Choose aspect ratio, resolution (up to 4K), and frame rate
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleCreateProject} className="space-y-4">
            <div>
              <label className="block text-xs text-slate-300 mb-1">Project Title</label>
              <Input
                required
                value={newTitle}
                onChange={(e) => setNewTitle(e.target.value)}
                placeholder="e.g. Product Launch Reel 2026"
              />
            </div>
            <div className="grid grid-cols-3 gap-2.5">
              <div>
                <label className="block text-xs text-slate-300 mb-1">Aspect Ratio</label>
                <Select value={newAspect} onChange={(e) => setNewAspect(e.target.value)} className="w-full">
                  <option value="16:9">16:9 Landscape</option>
                  <option value="9:16">9:16 Vertical</option>
                  <option value="1:1">1:1 Square</option>
                  <option value="4:5">4:5 Portrait</option>
                </Select>
              </div>
              <div>
                <label className="block text-xs text-slate-300 mb-1">Quality</label>
                <Select value={newRes} onChange={(e) => setNewRes(e.target.value)} className="w-full">
                  <option value="720p">720p HD</option>
                  <option value="1080p">1080p Full HD</option>
                  <option value="4k">4K Ultra HD</option>
                </Select>
              </div>
              <div>
                <label className="block text-xs text-slate-300 mb-1">FPS</label>
                <Select value={newFps} onChange={(e) => setNewFps(Number(e.target.value))} className="w-full">
                  <option value={24}>24 fps</option>
                  <option value={30}>30 fps</option>
                  <option value={60}>60 fps</option>
                </Select>
              </div>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <Button type="button" variant="secondary" onClick={() => setNewProjOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" variant="brand">
                <Plus className="w-4 h-4" /> Create Project
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      {/* NON-BLOCKING BACKGROUND EXPORT QUEUE PANEL (Never blocks or dims editor!) */}
      {exportModalOpen && activeRenderJob && (
        <div className="surface-popover fixed bottom-5 right-5 z-50 w-[380px] max-w-[92vw] rounded-2xl border border-zinc-700 bg-zinc-900 shadow-2xl p-4 space-y-3">
          <div className="flex items-start justify-between gap-2">
            <div>
              <h4 className="text-xs font-bold text-zinc-100 flex items-center gap-1.5">
                <Wand2 className="w-3.5 h-3.5 text-indigo-400" />
                Background Export Queue
              </h4>
              <p className="text-[10px] text-zinc-400 mt-0.5">
                {activeRenderJob.resolution} · {activeRenderJob.fps}fps · {activeRenderJob.status}
              </p>
            </div>
            <button
              type="button"
              onClick={() => setExportModalOpen(false)}
              className="p-1 rounded-md text-zinc-400 hover:bg-zinc-800 hover:text-zinc-100 cursor-pointer"
              title="Minimize to top bar pill"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-[11px]">
              <span className="text-zinc-300 truncate pr-2">{activeRenderJob.stageMessage}</span>
              <span className="font-mono font-bold text-emerald-400 shrink-0">
                {activeRenderJob.progressPct || 0}%
              </span>
            </div>
            <div className="h-2 w-full rounded-full bg-zinc-950 border border-zinc-800 overflow-hidden">
              <div
                style={{ width: `${activeRenderJob.progressPct || 0}%` }}
                className={`h-full transition-all duration-300 ${
                  activeRenderJob.status === 'FAILED' ? 'bg-rose-500' : 'bg-emerald-500'
                }`}
              />
            </div>
          </div>

          {activeRenderJob.status === 'FAILED' && (
            <div className="p-2.5 rounded-lg bg-rose-500/10 border border-rose-500/30 text-[11px] text-rose-400 space-y-2">
              <p className="break-words line-clamp-3">{activeRenderJob.errorMessage}</p>
              <Button variant="brand" size="sm" className="w-full h-8" onClick={handleStartExport}>
                Retry Export
              </Button>
            </div>
          )}

          {activeRenderJob.status === 'COMPLETED' && activeRenderJob.outputUrl && (
            <div className="space-y-2.5">
              <div className="aspect-video bg-black rounded-lg overflow-hidden border border-zinc-800">
                <video
                  src={resolveEditorAssetUrl(activeRenderJob.outputUrl)}
                  controls
                  className="w-full h-full object-contain"
                />
              </div>
              <div className="flex items-center gap-2">
                <a
                  href={resolveEditorAssetUrl(activeRenderJob.outputUrl)}
                  download
                  className="inline-flex items-center justify-center gap-1.5 h-8 px-3 rounded-lg bg-zinc-800 hover:bg-zinc-700 border border-zinc-700 text-[11px] font-semibold text-zinc-100"
                >
                  <Download className="w-3.5 h-3.5" /> MP4
                </a>
                <Button variant="brand" size="sm" className="flex-1 h-8" onClick={handleSendToUploader}>
                  <Send className="w-3.5 h-3.5" />
                  Send to Uploader
                </Button>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
