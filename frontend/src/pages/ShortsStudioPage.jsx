import { useEffect, useState, useCallback } from 'react';
import { useLocation } from 'react-router-dom';
import {
  Scissors,
  UploadCloud,
  CheckCircle2,
  ExternalLink,
  ShieldCheck,
  Download,
  Copy,
  Check,
  Link2,
  Sparkles,
  Film,
  Wand2,
  Code2,
  ImagePlus,
  X,
  Layers,
  Cpu,
  Clock,
  Loader2,
  Trash2,
  Play,
  AlertCircle,
  RotateCcw,
  FileText,
  Music,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { usePlatform } from '../context/PlatformContext';
import { api } from '../services/api';
import SkillSelectorPanel from '../components/SkillSelectorPanel';

const BACKEND_ORIGIN = (import.meta.env.VITE_API_URL || '').replace(/\/api\/?$/, '');
const resolveAssetUrl = (url) =>
  !url ? '' : url.startsWith('http') ? url : `${BACKEND_ORIGIN}${url}`;

const PLATFORM_NAMES = {
  YOUTUBE: 'YouTube Shorts',
  INSTAGRAM: 'Instagram Reels',
  FACEBOOK: 'Facebook Reels',
  TIKTOK: 'TikTok Vertical Video',
};

function fmtTime(sec) {
  const s = Math.max(0, Math.floor(Number(sec || 0)));
  const m = Math.floor(s / 60);
  const r = s % 60;
  return `${m}:${String(r).padStart(2, '0')}`;
}

export default function ShortsStudioPage() {
  const location = useLocation();
  const { activeAccountId } = useAuth();
  const { activePlatform, activeSocialAccountId, activeSocialAccount } = usePlatform();
  const isYouTube = activePlatform === 'YOUTUBE';
  const studioTitle = PLATFORM_NAMES[activePlatform] || 'Vertical Video';

  // Studio Mode Tab: 'multi-url' | 'motion' | 'single'
  const [modeTab, setModeTab] = useState(
    location.state?.openMotionTab ? 'motion' : 'multi-url'
  );

  // --- MULTI-CLIPPER STATE ---
  const [clipUrl, setClipUrl] = useState('');
  const [clipCount, setClipCount] = useState(3);
  const [clipDuration, setClipDuration] = useState(30);
  const [multiCropMode, setMultiCropMode] = useState('blur-bg');
  const [clipping, setClipping] = useState(false);
  const [multiSource, setMultiSource] = useState(null);
  const [multiClips, setMultiClips] = useState([]);
  const [clipUploadingIdx, setClipUploadingIdx] = useState(null);
  const [clipUploadResults, setClipUploadResults] = useState({});
  const [clipConfirmed, setClipConfirmed] = useState({});

  // --- SINGLE CUTTER STATE ---
  const [relatedItems, setRelatedItems] = useState([]);
  const [relatedId, setRelatedId] = useState('');
  const [videoFile, setVideoFile] = useState(null);
  const [startSeconds, setStartSeconds] = useState(0);
  const [durationSeconds, setDurationSeconds] = useState(30);
  const [cropMode, setCropMode] = useState('blur-bg');
  const [rendering, setRendering] = useState(false);
  const [renderedShort, setRenderedShort] = useState(null);

  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [tagsText, setTagsText] = useState('');
  const [privacyStatus, setPrivacyStatus] = useState('public');
  const [userConfirmed, setUserConfirmed] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [uploadedResult, setUploadedResult] = useState(null);
  const [processingState, setProcessingState] = useState(null);

  // --- AI MOTION GRAPHICS (HYPERFRAMES + EXTERNAL SKILLS + FFMPEG) STATE ---
  const [mgMode, setMgMode] = useState(location.state?.engine || 'auto'); // 'auto' | 'hyperframes' | 'infographic' | 'intro'
  const [mgPrompt, setMgPrompt] = useState(location.state?.prompt || '');
  const [loadingMasterPrompt, setLoadingMasterPrompt] = useState(false);
  const [enhancingPrompt, setEnhancingPrompt] = useState(false);
  const [promptAnalysis, setPromptAnalysis] = useState(null);
  const [mgAspectRatio, setMgAspectRatio] = useState(location.state?.aspectRatio || '9:16');
  const [mgDuration, setMgDuration] = useState(Number(location.state?.durationSec) || 45);
  const [mgVoice, setMgVoice] = useState('auto');
  const [mgTheme, setMgTheme] = useState(location.state?.skill || 'auto');
  const [mgWebsiteUrl, setMgWebsiteUrl] = useState('');
  const [mgBgMusic, setMgBgMusic] = useState(true);
  const [mgImages, setMgImages] = useState([]);
  const [mgRendering, setMgRendering] = useState(false);
  const [mgResult, setMgResult] = useState(null);
  const [mgTitle, setMgTitle] = useState('');
  const [mgDesc, setMgDesc] = useState('');
  const [mgTags, setMgTags] = useState('');
  const [mgPrivacy, setMgPrivacy] = useState('public');
  const [mgConfirmed, setMgConfirmed] = useState(false);
  const [mgUploading, setMgUploading] = useState(false);
  const [mgUploaded, setMgUploaded] = useState(null);
  const [showMgJson, setShowMgJson] = useState(false);
  const [skillCatalog, setSkillCatalog] = useState({
    engines: [],
    externalSkills: [],
    builtInSkills: [],
  });
  const [liveDetection, setLiveDetection] = useState(null);
  const [motionJobs, setMotionJobs] = useState([]);
  const [activeJobId, setActiveJobId] = useState(null);
  const [queueBanner, setQueueBanner] = useState('');

  const [copiedKey, setCopiedKey] = useState('');
  const [error, setError] = useState('');

  const targetAccountReady = isYouTube ? Boolean(activeAccountId) : Boolean(activeSocialAccountId);

  const loadReferenceItems = useCallback(async () => {
    setRelatedItems([]);
    setRelatedId('');
    setRenderedShort(null);
    setUploadedResult(null);
    setError('');

    if (isYouTube) {
      if (!activeAccountId) return;
      try {
        const res = await api.listVideos({ accountId: activeAccountId });
        const list = (res.videos || []).map((v) => ({ id: v.id, label: v.title }));
        setRelatedItems(list);
        if (list.length > 0) setRelatedId(list[0].id);
      } catch {
        // ignore
      }
    } else {
      if (!activeSocialAccountId) return;
      try {
        const res = await api.getPlatformOverview(activePlatform, activeSocialAccountId);
        const videoPosts = (res.posts || []).filter((p) =>
          ['VIDEO', 'REEL', 'REELS'].includes(String(p.mediaType || '').toUpperCase())
        );
        const list = videoPosts.slice(0, 50).map((p) => ({
          id: p.id,
          label: `[${p.mediaType}] ${(p.caption || 'Video Post').slice(0, 75)}`,
        }));
        setRelatedItems(list);
        if (list.length > 0) setRelatedId(list[0].id);
      } catch {
        // ignore
      }
    }
  }, [isYouTube, activeAccountId, activePlatform, activeSocialAccountId]);

  useEffect(() => {
    loadReferenceItems();
  }, [loadReferenceItems]);

  // Apply deep-linked topic/prompt from Script Lab
  useEffect(() => {
    const st = location.state;
    if (!st) return;
    if (st.openMotionTab) setModeTab('motion');
    if (st.prompt) setMgPrompt(st.prompt);
    if (st.aspectRatio) setMgAspectRatio(st.aspectRatio);
    if (st.durationSec) setMgDuration(Number(st.durationSec) || 45);
    if (st.skill) setMgTheme(st.skill);
    if (st.engine) setMgMode(st.engine);
  }, [location.state]);

  // Load dynamic list of engines + built-in + external skills from backend/external-skill
  useEffect(() => {
    let active = true;
    api
      .listMotionSkills()
      .then((res) => {
        if (active && res) {
          setSkillCatalog({
            engines: Array.isArray(res.engines) ? res.engines : [],
            externalSkills: Array.isArray(res.externalSkills) ? res.externalSkills : [],
            builtInSkills: Array.isArray(res.builtInSkills) ? res.builtInSkills : [],
          });
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  // Load persistent render queue jobs & auto-poll while any job is QUEUED / PROCESSING
  const selectMotionJob = useCallback((job, autoSwitchTab = false) => {
    if (!job) return;
    setActiveJobId(job.id);
    if (job.status === 'COMPLETED' && job.result) {
      if (job.jobType === 'SINGLE_SHORT' || job.result.jobType === 'SINGLE_SHORT') {
        setRenderedShort(job.result.short);
        setTitle(job.result.metadata?.title || '');
        setDescription(job.result.metadata?.description || '');
        setTagsText(
          Array.isArray(job.result.metadata?.tags) ? job.result.metadata.tags.join(', ') : ''
        );
        setUploadedResult(null);
        setUserConfirmed(false);
        if (autoSwitchTab) setModeTab('single');
      } else if (job.jobType === 'MULTI_CLIP' || job.result.jobType === 'MULTI_CLIP') {
        setMultiSource(job.result.sourceVideo || null);
        setMultiClips(
          (job.result.clips || []).map((c) => ({
            ...c,
            tagsText: Array.isArray(c.tags) ? c.tags.join(', ') : '',
            privacyStatus: 'public',
          }))
        );
        setClipUploadResults({});
        setClipConfirmed({});
        if (autoSwitchTab) setModeTab('multi-url');
      } else {
        setMgResult(job.result);
        setMgTitle(job.result.metadata?.title || '');
        setMgDesc(job.result.metadata?.description || '');
        setMgTags(Array.isArray(job.result.metadata?.tags) ? job.result.metadata.tags.join(', ') : '');
        setMgUploaded(null);
        setMgConfirmed(false);
      }
    } else {
      setMgResult(null);
    }
  }, []);

  const fetchMotionJobs = useCallback(async () => {
    try {
      const res = await api.listMotionJobs();
      const list = Array.isArray(res?.jobs) ? res.jobs : [];
      setMotionJobs(list);
      return list;
    } catch {
      return [];
    }
  }, []);

  useEffect(() => {
    fetchMotionJobs().then((list) => {
      if (list.length > 0 && !activeJobId) {
        const running = list.find((j) => j.status === 'PROCESSING' || j.status === 'QUEUED');
        selectMotionJob(running || list[0]);
      }
    });
  }, [fetchMotionJobs]);

  const hasActiveRenderJobs = motionJobs.some(
    (j) => j.status === 'QUEUED' || j.status === 'PROCESSING'
  );

  useEffect(() => {
    if (!hasActiveRenderJobs) return;
    const timer = setInterval(async () => {
      const list = await fetchMotionJobs();
      if (activeJobId) {
        const cur = list.find((j) => j.id === activeJobId);
        if (cur && cur.status === 'COMPLETED' && cur.result) {
          if (cur.jobType === 'MULTI_CLIP') {
            setMultiSource(cur.result.sourceVideo || null);
            setMultiClips(
              (cur.result.clips || []).map((c) => ({
                ...c,
                tagsText: Array.isArray(c.tags) ? c.tags.join(', ') : '',
                privacyStatus: 'public',
              }))
            );
            setQueueBanner(`Generated ${cur.result.clips?.length || 0} viral 9:16 clips!`);
          } else if (cur.jobType === 'SINGLE_SHORT') {
            setRenderedShort(cur.result.short);
            setTitle(cur.result.metadata?.title || '');
            setDescription(cur.result.metadata?.description || '');
            setTagsText(
              Array.isArray(cur.result.metadata?.tags) ? cur.result.metadata.tags.join(', ') : ''
            );
            setQueueBanner('9:16 Short cut complete & ready to preview/upload!');
          } else {
            setMgResult((prev) => {
              if (prev?.video?.fileName === cur.result.video?.fileName) return prev;
              setMgTitle(cur.result.metadata?.title || '');
              setMgDesc(cur.result.metadata?.description || '');
              setMgTags(
                Array.isArray(cur.result.metadata?.tags) ? cur.result.metadata.tags.join(', ') : ''
              );
              setMgUploaded(null);
              setMgConfirmed(false);
              return cur.result;
            });
          }
        } else if (cur && cur.status === 'FAILED' && cur.jobType !== 'MOTION') {
          setError(cur.error || cur.stageMessage || 'Background job failed.');
        }
      }
    }, 2500);
    return () => clearInterval(timer);
  }, [hasActiveRenderJobs, activeJobId, fetchMotionJobs]);

  // Debounced live prompt auto-detection preview (shows which Engine & Skill will be used!)
  useEffect(() => {
    if (modeTab !== 'motion') return;
    const trimmed = mgPrompt.trim();
    if (trimmed.length < 6 && mgTheme === 'auto' && mgMode === 'auto') {
      setLiveDetection(null);
      return;
    }
    const timer = setTimeout(() => {
      api
        .detectMotionSkill({
          prompt: trimmed,
          durationSec: Number(mgDuration) || 45,
          voice: mgVoice,
          aspectRatio: mgAspectRatio,
          mode: mgMode,
          theme: mgTheme,
          websiteUrl: mgWebsiteUrl,
        })
        .then((res) => setLiveDetection(res))
        .catch(() => {});
    }, 280);
    return () => clearTimeout(timer);
  }, [modeTab, mgPrompt, mgDuration, mgVoice, mgAspectRatio, mgMode, mgTheme, mgWebsiteUrl]);

  // Poll real YouTube processingDetails every 5s after live YouTube Short upload until ready
  useEffect(() => {
    const ytVid = uploadedResult?.youtubeVideoId;
    if (!isYouTube || !activeAccountId || !ytVid) return;

    let cancelled = false;
    let timer = null;

    const poll = async () => {
      try {
        const st = await api.getShortProcessingStatus(activeAccountId, ytVid);
        if (cancelled) return;
        setProcessingState(st);
        if (!st.ready && !st.failed) {
          timer = setTimeout(poll, 5000);
        }
      } catch {
        if (!cancelled) timer = setTimeout(poll, 8000);
      }
    };

    poll();
    return () => {
      cancelled = true;
      if (timer) clearTimeout(timer);
    };
  }, [isYouTube, activeAccountId, uploadedResult?.youtubeVideoId]);

  // --- MULTI-CLIP HANDLERS ---
  const handleGenerateMultiClips = async (e) => {
    e.preventDefault();
    if (!clipUrl.trim() || !targetAccountReady) return;
    setClipping(true);
    setError('');
    setMultiClips([]);
    setMultiSource(null);
    setClipUploadResults({});
    setClipConfirmed({});
    try {
      const res = await api.clipYouTubeUrlMultiShorts({
        youtubeUrl: clipUrl.trim(),
        clipCount: Number(clipCount),
        clipDurationSeconds: Number(clipDuration),
        cropMode: multiCropMode,
        platform: activePlatform,
        youtubeAccountId: isYouTube ? activeAccountId : null,
        socialAccountId: !isYouTube ? activeSocialAccountId : null,
        asyncQueue: true,
      });
      if (res?.queued && res?.job) {
        setMotionJobs((prev) => [res.job, ...prev.filter((j) => j.id !== res.job.id)]);
        setActiveJobId(res.job.id);
        setQueueBanner(res.message || `Queued ${clipCount} viral clips in background!`);
      } else {
        setMultiSource(res.sourceVideo || null);
        setMultiClips(
          (res.clips || []).map((c) => ({
            ...c,
            tagsText: Array.isArray(c.tags) ? c.tags.join(', ') : '',
            privacyStatus: 'public',
          }))
        );
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setClipping(false);
    }
  };

  const updateClipField = (idx, field, value) => {
    setMultiClips((prev) => prev.map((c, i) => (i === idx ? { ...c, [field]: value } : c)));
  };

  const handleUploadSingleMultiClip = async (idx) => {
    const clip = multiClips[idx];
    if (!clip || !clipConfirmed[idx]) return;
    setClipUploadingIdx(idx);
    setError('');
    try {
      if (isYouTube) {
        const res = await api.approveAndUploadShort({
          youtubeAccountId: activeAccountId,
          fileName: clip.fileName,
          title: clip.title,
          description: clip.description,
          tags: String(clip.tagsText || '')
            .split(',')
            .map((t) => t.trim())
            .filter(Boolean),
          privacyStatus: clip.privacyStatus || 'public',
          userConfirmed: true,
        });
        setClipUploadResults((prev) => ({ ...prev, [idx]: res }));
      } else {
        await api.createCrossPost({
          accountIds: [activeSocialAccountId],
          caption: clip.description || clip.title,
          mediaUrl: resolveAssetUrl(clip.publicUrl),
          mediaType: activePlatform === 'TIKTOK' ? 'VIDEO' : 'REEL',
          publishNow: false,
        });
        setClipUploadResults((prev) => ({
          ...prev,
          [idx]: {
            message: `Saved Clip #${clip.clipIndex} draft to ${
              activeSocialAccount?.accountName || activePlatform
            }!`,
          },
        }));
      }
    } catch (err) {
      setError(`Clip #${clip.clipIndex} upload failed: ${err.message}`);
    } finally {
      setClipUploadingIdx(null);
    }
  };

  // --- SINGLE CUTTER HANDLERS ---
  const handleRenderShort = async (e) => {
    e.preventDefault();
    if (!targetAccountReady || (!videoFile && !relatedId)) return;
    setRendering(true);
    setError('');
    setUploadedResult(null);
    setUserConfirmed(false);
    try {
      const fd = new FormData();
      fd.append('platform', activePlatform);
      if (isYouTube) {
        fd.append('youtubeAccountId', activeAccountId);
        if (relatedId) fd.append('relatedVideoId', relatedId);
      } else {
        fd.append('socialAccountId', activeSocialAccountId);
        if (relatedId) fd.append('relatedPostId', relatedId);
      }
      fd.append('startSeconds', String(startSeconds));
      fd.append('durationSeconds', String(durationSeconds));
      fd.append('cropMode', cropMode);
      fd.append('asyncQueue', 'true');
      if (videoFile) fd.append('video', videoFile);

      const res = await api.renderShortWithFfmpeg(fd);
      if (res?.queued && res?.job) {
        setMotionJobs((prev) => [res.job, ...prev.filter((j) => j.id !== res.job.id)]);
        setActiveJobId(res.job.id);
        setQueueBanner(res.message || 'Queued 9:16 Short cut in background!');
      } else {
        setRenderedShort(res.short);
        setTitle(res.metadata?.title || '');
        setDescription(res.metadata?.description || '');
        setTagsText(Array.isArray(res.metadata?.tags) ? res.metadata.tags.join(', ') : '');
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setRendering(false);
    }
  };

  const handleApproveAndPublish = async (e) => {
    e.preventDefault();
    if (!renderedShort?.fileName || !userConfirmed) return;
    setUploading(true);
    setError('');
    try {
      if (isYouTube) {
        const res = await api.approveAndUploadShort({
          youtubeAccountId: activeAccountId,
          fileName: renderedShort.fileName,
          title,
          description,
          tags: tagsText
            .split(',')
            .map((t) => t.trim())
            .filter(Boolean),
          privacyStatus,
          userConfirmed: true,
        });
        setUploadedResult(res);
      } else {
        const res = await api.createCrossPost({
          accountIds: [activeSocialAccountId],
          caption: description || title,
          mediaUrl: resolveAssetUrl(renderedShort.publicUrl),
          mediaType: activePlatform === 'TIKTOK' ? 'VIDEO' : 'REEL',
          publishNow: false,
        });
        setUploadedResult({
          message: `Saved 9:16 ${studioTitle} draft to ${
            activeSocialAccount?.accountName || activePlatform
          }!`,
          title,
          draft: res.posts?.[0],
        });
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setUploading(false);
    }
  };

  const handleGenerateMotionGraphics = async (e) => {
    e.preventDefault();
    if (!mgPrompt.trim()) return;
    setMgRendering(true);
    setError('');
    setQueueBanner('');
    setMgUploaded(null);
    setMgConfirmed(false);
    try {
      const fd = new FormData();
      fd.append('asyncQueue', 'true');
      fd.append('mode', mgMode);
      fd.append('prompt', mgPrompt.trim());
      fd.append('aspectRatio', mgAspectRatio);
      fd.append('durationSec', String(Number(mgDuration)));
      fd.append('voice', mgVoice);
      fd.append('theme', mgTheme);
      fd.append('skill', mgTheme);
      if (mgWebsiteUrl.trim()) fd.append('websiteUrl', mgWebsiteUrl.trim());
      fd.append('includeBgMusic', String(mgBgMusic));
      mgImages.slice(0, 6).forEach((file) => {
        fd.append('images', file);
      });
      const res = await api.renderMotionGraphics(fd);
      if (res?.queued && res?.job) {
        setMotionJobs((prev) => [res.job, ...prev.filter((j) => j.id !== res.job.id)]);
        setActiveJobId(res.job.id);
        setMgResult(null);
        setQueueBanner(res.message || 'Video added to background Render Queue!');
      } else {
        setMgResult(res);
        setMgTitle(res.metadata?.title || '');
        setMgDesc(res.metadata?.description || '');
        setMgTags(Array.isArray(res.metadata?.tags) ? res.metadata.tags.join(', ') : '');
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setMgRendering(false);
    }
  };

  const handleRetryMotionJob = async (jobId, e) => {
    if (e) e.stopPropagation();
    setError('');
    try {
      const res = await api.retryMotionJob(jobId);
      if (res?.job) {
        setMotionJobs((prev) =>
          prev.map((j) => (j.id === jobId ? res.job : j))
        );
        setActiveJobId(jobId);
        setMgResult(null);
        setQueueBanner(res.message || 'Render restarted in background queue!');
      }
    } catch (err) {
      setError(err.message);
    }
  };

  const handleDeleteMotionJob = async (jobId, e) => {
    if (e) e.stopPropagation();
    try {
      await api.deleteMotionJob(jobId);
      setMotionJobs((prev) => {
        const next = prev.filter((j) => j.id !== jobId);
        if (activeJobId === jobId) {
          if (next.length > 0) selectMotionJob(next[0]);
          else {
            setActiveJobId(null);
            setMgResult(null);
          }
        }
        return next;
      });
    } catch (err) {
      setError(err.message);
    }
  };

  const handleUploadMotionGraphics = async (e) => {
    e.preventDefault();
    if (!mgResult?.video?.fileName || !mgConfirmed) return;
    setMgUploading(true);
    setError('');
    try {
      if (isYouTube) {
        const res = await api.approveAndUploadShort({
          youtubeAccountId: activeAccountId,
          fileName: mgResult.video.fileName,
          title: mgTitle,
          description: mgDesc,
          tags: mgTags
            .split(',')
            .map((t) => t.trim())
            .filter(Boolean),
          privacyStatus: mgPrivacy,
          userConfirmed: true,
        });
        setMgUploaded(res);
      } else {
        await api.createCrossPost({
          accountIds: [activeSocialAccountId],
          caption: mgDesc || mgTitle,
          mediaUrl: resolveAssetUrl(mgResult.video.publicUrl),
          mediaType: activePlatform === 'TIKTOK' ? 'VIDEO' : 'REEL',
          publishNow: false,
        });
        setMgUploaded({
          message: `Saved Motion Graphics draft to ${
            activeSocialAccount?.accountName || activePlatform
          }!`,
        });
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setMgUploading(false);
    }
  };

  const handleCopy = (key, text) => {
    navigator.clipboard.writeText(text || '');
    setCopiedKey(key);
    setTimeout(() => setCopiedKey(''), 1800);
  };

  return (
    <div className="w-full max-w-[1680px] mx-auto space-y-6">
      {/* Header + Mode Switcher */}
      <div className="flex flex-wrap items-center justify-between gap-4 pb-4 border-b border-zinc-800">
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-zinc-100">
            Kashtrix {studioTitle} &amp; AI Studio
          </h1>
          <p className="text-xs text-zinc-400 mt-0.5">
            Create vertical clips from any YouTube URL, generate AI motion graphics films, or
            trim a single video with auto-generated SEO
          </p>
        </div>

        <div className="surface-card inline-flex flex-wrap bg-zinc-900 border border-zinc-800 rounded-xl p-1 gap-1 shadow-xs">
          <button
            type="button"
            onClick={() => setModeTab('multi-url')}
            className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
              modeTab === 'multi-url'
                ? 'btn-primary-ink shadow-xs'
                : 'text-zinc-400 hover:text-zinc-100 hover:bg-zinc-800/70'
            }`}
          >
            <Link2 className="w-3.5 h-3.5" />
            YouTube URL Multi-Clipper
          </button>
          <button
            type="button"
            onClick={() => setModeTab('motion')}
            className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
              modeTab === 'motion'
                ? 'btn-primary-ink shadow-xs'
                : 'text-zinc-400 hover:text-zinc-100 hover:bg-zinc-800/70'
            }`}
          >
            <Wand2 className="w-3.5 h-3.5" />
            AI Motion Studio
          </button>
          <button
            type="button"
            onClick={() => setModeTab('single')}
            className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
              modeTab === 'single'
                ? 'btn-primary-ink shadow-xs'
                : 'text-zinc-400 hover:text-zinc-100 hover:bg-zinc-800/70'
            }`}
          >
            <Film className="w-3.5 h-3.5" />
            Single Video / Local File
          </button>
        </div>
      </div>

      {error && (
        <div className="p-3.5 rounded-xl bg-rose-500/10 border border-rose-500/30 text-xs text-rose-300">
          {error}
        </div>
      )}

      {/* Global Background Queue Bar (visible across ALL 3 Studio tabs!) */}
      {(hasActiveRenderJobs || queueBanner) && (
        <div className="p-3.5 rounded-2xl bg-slate-900 border border-emerald-500/30 flex flex-wrap items-center justify-between gap-3 text-xs">
          <div className="flex items-center gap-2.5 min-w-0">
            {hasActiveRenderJobs ? (
              <Loader2 className="w-4 h-4 text-emerald-400 animate-spin shrink-0" />
            ) : (
              <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
            )}
            <div className="min-w-0">
              <p className="font-semibold text-emerald-300 truncate">
                {(() => {
                  const running = motionJobs.find((j) => j.status === 'PROCESSING');
                  const queuedCount = motionJobs.filter((j) => j.status === 'QUEUED').length;
                  if (running) {
                    return `${running.detectedSkill?.skillShortName || running.jobType || 'Task'} · ${running.progressPct || 10}% — ${running.stageMessage}${queuedCount > 0 ? ` (+${queuedCount} queued)` : ''}`;
                  }
                  return queueBanner || `${queuedCount} task(s) waiting in queue...`;
                })()}
              </p>
            </div>
          </div>
          {modeTab !== 'motion' && (
            <button
              type="button"
              onClick={() => setModeTab('motion')}
              className="text-[11px] font-semibold bg-slate-800 hover:bg-slate-700 border border-slate-700 px-3 py-1.5 rounded-lg text-slate-200 shrink-0"
            >
              View Queue &amp; Library
            </button>
          )}
        </div>
      )}

      {/* ================================================================== */}
      {/* TAB 1: YOUTUBE URL MULTI-CLIPPER (PASTE ANY URL -> N VIRAL SHORTS) */}
      {/* ================================================================== */}
      {modeTab === 'multi-url' && (
        <div className="space-y-6">
          <form
            onSubmit={handleGenerateMultiClips}
            className="bg-slate-900 border border-slate-800 rounded-2xl p-5 space-y-4"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-sm font-bold flex items-center gap-2">
                <Sparkles className="w-4 h-4 text-red-400" />
                Paste Any YouTube Video URL → Generate Multiple 9:16 Viral Shorts
              </h3>
              <span className="text-[11px] text-slate-400">
                Powered by Kashtrix Auto-Clip Engine &amp; AI SEO
              </span>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-3">
              <div className="lg:col-span-5">
                <label className="block text-xs font-medium text-slate-400 mb-1">
                  YouTube Video URL (any public channel or video)
                </label>
                <input
                  type="url"
                  required
                  value={clipUrl}
                  onChange={(e) => setClipUrl(e.target.value)}
                  placeholder="https://www.youtube.com/watch?v=..."
                  className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3.5 py-2.5 text-sm focus:outline-none focus:border-red-500"
                />
              </div>

              <div className="lg:col-span-2">
                <label className="block text-xs font-medium text-slate-400 mb-1">
                  Number of Shorts
                </label>
                <select
                  value={clipCount}
                  onChange={(e) => setClipCount(Number(e.target.value))}
                  className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2.5 text-sm"
                >
                  {[1, 2, 3, 4, 5, 6, 8].map((n) => (
                    <option key={n} value={n}>
                      {n} Short{n > 1 ? 's' : ''}
                    </option>
                  ))}
                </select>
              </div>

              <div className="lg:col-span-2">
                <label className="block text-xs font-medium text-slate-400 mb-1">
                  Each Clip Length
                </label>
                <select
                  value={clipDuration}
                  onChange={(e) => setClipDuration(Number(e.target.value))}
                  className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2.5 text-sm"
                >
                  <option value={15}>15 seconds</option>
                  <option value={25}>25 seconds</option>
                  <option value={30}>30 seconds</option>
                  <option value={45}>45 seconds</option>
                  <option value={55}>55 seconds</option>
                </select>
              </div>

              <div className="lg:col-span-3">
                <label className="block text-xs font-medium text-slate-400 mb-1">
                  9:16 Framing Mode
                </label>
                <select
                  value={multiCropMode}
                  onChange={(e) => setMultiCropMode(e.target.value)}
                  className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2.5 text-sm"
                >
                  <option value="blur-bg">16:9 Centered + Blurred 9:16 BG</option>
                  <option value="center">Full-Screen 9:16 Center Crop</option>
                </select>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
              <p className="text-xs text-slate-400">
                Each clip gets its own unique timestamp cut, viral hook Title, SEO Description &amp;
                15 viral keywords ready to upload to your{' '}
                <strong className="text-slate-200">{studioTitle}</strong>.
              </p>
              <button
                type="submit"
                disabled={clipping || !clipUrl.trim() || !targetAccountReady}
                className="inline-flex items-center gap-2 bg-red-600 hover:bg-red-500 disabled:opacity-50 text-white text-xs font-bold px-5 py-2.5 rounded-xl"
              >
                <Scissors className={`w-4 h-4 ${clipping ? 'animate-spin' : ''}`} />
                {clipping
                  ? `Queueing ${clipCount} Viral Clips...`
                  : `Generate ${clipCount} Viral ${isYouTube ? 'Shorts' : 'Clips'}`}
              </button>
            </div>
          </form>

          {/* Source Video Banner */}
          {multiSource && (
            <div className="p-4 rounded-2xl bg-slate-900 border border-slate-800 flex flex-wrap items-center justify-between gap-3 text-xs">
              <div className="flex items-center gap-3 min-w-0">
                {multiSource.thumbnail && (
                  <img
                    src={multiSource.thumbnail}
                    alt={multiSource.title}
                    className="w-20 h-11 object-cover rounded-lg border border-slate-700 shrink-0"
                  />
                )}
                <div className="min-w-0">
                  <p className="font-bold text-sm truncate">{multiSource.title}</p>
                  <p className="text-slate-400">
                    Source: {multiSource.uploader || 'YouTube'} · Duration:{' '}
                    {fmtTime(multiSource.durationSeconds)} · Generated{' '}
                    <strong className="text-emerald-400">{multiClips.length} clips</strong>
                  </p>
                </div>
              </div>
              <a
                href={multiSource.url}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1 bg-slate-800 hover:bg-slate-700 border border-slate-700 px-3 py-1.5 rounded-lg font-medium"
              >
                Source Video <ExternalLink className="w-3.5 h-3.5" />
              </a>
            </div>
          )}

          {/* Rendered Multi-Clips Grid */}
          {multiClips.length > 0 && (
            <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
              {multiClips.map((clip, idx) => {
                const uploaded = clipUploadResults[idx];
                const confirmed = Boolean(clipConfirmed[idx]);
                const isBusy = clipUploadingIdx === idx;
                return (
                  <div
                    key={clip.fileName}
                    className="bg-slate-900 border border-slate-800 rounded-2xl p-5 space-y-4"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 pb-3">
                      <div>
                        <span className="text-[11px] font-bold uppercase px-2 py-0.5 rounded bg-red-600/15 text-red-400 border border-red-500/25 mr-2">
                          Clip #{clip.clipIndex}
                        </span>
                        <span className="text-xs text-slate-400 font-mono">
                          {fmtTime(clip.startSeconds)} →{' '}
                          {fmtTime(clip.startSeconds + clip.durationSeconds)} ({clip.durationSeconds}
                          s · {clip.sizeMB} MB)
                        </span>
                      </div>
                      <a
                        href={resolveAssetUrl(clip.publicUrl)}
                        download={clip.fileName}
                        className="inline-flex items-center gap-1 text-xs bg-slate-800 hover:bg-slate-700 border border-slate-700 px-2.5 py-1.5 rounded-lg font-semibold"
                      >
                        <Download className="w-3.5 h-3.5" />
                        MP4
                      </a>
                    </div>

                    {clip.viralAngle && (
                      <p className="text-xs text-emerald-400 bg-emerald-500/5 border border-emerald-500/20 px-3 py-2 rounded-xl">
                        <strong>Viral Hook Angle:</strong> {clip.viralAngle}
                      </p>
                    )}

                    <div className="grid grid-cols-1 md:grid-cols-12 gap-4">
                      {/* 9:16 Video Preview */}
                      <div className="md:col-span-5">
                        <div className="aspect-[9/16] bg-black rounded-xl overflow-hidden border border-slate-700">
                          <video
                            src={resolveAssetUrl(clip.publicUrl)}
                            controls
                            className="w-full h-full object-contain"
                          />
                        </div>
                      </div>

                      {/* Own Viral Title, Description, Tags & Upload */}
                      <div className="md:col-span-7 space-y-2.5 text-xs">
                        <div>
                          <label className="block text-slate-400 mb-1">
                            {isYouTube ? 'Viral Short Title' : 'Reel Cover Hook'}
                          </label>
                          <input
                            type="text"
                            value={clip.title}
                            onChange={(e) => updateClipField(idx, 'title', e.target.value)}
                            className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-xs font-semibold"
                          />
                        </div>

                        <div>
                          <div className="flex items-center justify-between mb-1">
                            <label className="text-slate-400">SEO Description &amp; Hashtags</label>
                            <button
                              type="button"
                              onClick={() => handleCopy(`clip_${idx}`, clip.description)}
                              className="inline-flex items-center gap-1 text-[11px] text-slate-300 hover:text-white"
                            >
                              {copiedKey === `clip_${idx}` ? (
                                <>
                                  <Check className="w-3 h-3 text-emerald-400" /> Copied
                                </>
                              ) : (
                                <>
                                  <Copy className="w-3 h-3" /> Copy
                                </>
                              )}
                            </button>
                          </div>
                          <textarea
                            rows={4}
                            value={clip.description}
                            onChange={(e) => updateClipField(idx, 'description', e.target.value)}
                            className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-xs font-mono"
                          />
                        </div>

                        <div>
                          <label className="block text-slate-400 mb-1">
                            Viral Tags / Keywords
                          </label>
                          <input
                            type="text"
                            value={clip.tagsText}
                            onChange={(e) => updateClipField(idx, 'tagsText', e.target.value)}
                            className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-xs"
                          />
                        </div>

                        {isYouTube && (
                          <div>
                            <label className="block text-slate-400 mb-1">Privacy</label>
                            <select
                              value={clip.privacyStatus}
                              onChange={(e) => updateClipField(idx, 'privacyStatus', e.target.value)}
                              className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-xs"
                            >
                              <option value="public">Public (Publish Immediately)</option>
                              <option value="unlisted">Unlisted (Review First)</option>
                              <option value="private">Private</option>
                            </select>
                          </div>
                        )}

                        {uploaded ? (
                          <div className="p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/30 space-y-2">
                            <p className="text-emerald-300 font-semibold flex items-center gap-1.5">
                              <CheckCircle2 className="w-4 h-4 shrink-0" />
                              {uploaded.message}
                            </p>
                            {uploaded.youtubeShortsUrl && (
                              <a
                                href={uploaded.youtubeShortsUrl}
                                target="_blank"
                                rel="noreferrer"
                                className="inline-flex items-center gap-1 bg-red-600 hover:bg-red-500 text-white px-3 py-1.5 rounded-lg font-semibold"
                              >
                                Watch Live Short <ExternalLink className="w-3.5 h-3.5" />
                              </a>
                            )}
                          </div>
                        ) : (
                          <>
                            <label className="flex items-start gap-2 p-2.5 rounded-xl bg-slate-950/70 border border-slate-800 cursor-pointer">
                              <input
                                type="checkbox"
                                checked={confirmed}
                                onChange={(e) =>
                                  setClipConfirmed((prev) => ({
                                    ...prev,
                                    [idx]: e.target.checked,
                                  }))
                                }
                                className="mt-0.5"
                              />
                              <span className="text-[11px] text-slate-300">
                                I reviewed Clip #{clip.clipIndex} and approve uploading with this
                                Title, Description &amp; Tags.
                              </span>
                            </label>

                            <button
                              type="button"
                              onClick={() => handleUploadSingleMultiClip(idx)}
                              disabled={!confirmed || isBusy}
                              className="w-full inline-flex items-center justify-center gap-1.5 bg-red-600 hover:bg-red-500 disabled:opacity-50 text-white font-bold py-2.5 rounded-xl"
                            >
                              <UploadCloud className="w-4 h-4" />
                              {isBusy
                                ? 'Uploading...'
                                : isYouTube
                                  ? `Upload Clip #${clip.clipIndex} Live to YouTube`
                                  : `Save Clip #${clip.clipIndex} to ${activePlatform}`}
                            </button>
                          </>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* ================================================================== */}
      {/* TAB 2: AI MOTION GRAPHICS STUDIO (60FPS BROADCAST FFMPEG)          */}
      {/* ================================================================== */}
      {modeTab === 'motion' && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            <form
              onSubmit={handleGenerateMotionGraphics}
              className="surface-card lg:col-span-5 bg-zinc-900 border border-zinc-800 rounded-2xl p-5 space-y-4 h-fit shadow-sm"
            >
              <div className="pb-3 border-b border-zinc-800/80">
                <h3 className="text-sm font-bold text-zinc-100 flex items-center gap-2">
                  <span className="w-7 h-7 rounded-lg bg-indigo-500/15 border border-indigo-500/30 flex items-center justify-center shrink-0">
                    <Wand2 className="w-3.5 h-3.5 text-indigo-400" />
                  </span>
                  AI Video &amp; Motion Production Studio
                </h3>
                <p className="text-xs text-zinc-400 mt-1.5">
                  Pick a visual style with live animated previews, paste a topic or YouTube/Web reference URL, and queue for studio rendering.
                </p>
              </div>

              {/* Full-Width Visual Skill & Style Selector (Wide Popover + Live GIF Preview) */}
              <div className="space-y-3">
                <div>
                  <label className="block text-xs font-medium text-zinc-300 mb-1.5 flex items-center justify-between">
                    <span className="flex items-center gap-1.5">
                      <Layers className="w-3.5 h-3.5 text-zinc-400" />
                      Visual Style &amp; Skill ({(skillCatalog.externalSkills?.length || 0) + (skillCatalog.builtInSkills?.length || 0) || 64})
                    </span>
                    {liveDetection && (
                      <span className="text-[10px] font-medium px-2 py-0.5 rounded bg-zinc-900 border border-zinc-800 text-zinc-300">
                        {liveDetection.skillShortName}
                      </span>
                    )}
                  </label>
                  <SkillSelectorPanel
                    value={mgTheme}
                    externalSkills={skillCatalog.externalSkills}
                    builtInSkills={skillCatalog.builtInSkills}
                    liveDetection={liveDetection}
                    onChange={(nextSkill, pickedObj) => {
                      setMgTheme(nextSkill);
                      const pickedExt =
                        pickedObj || skillCatalog.externalSkills.find((s) => s.id === nextSkill);
                      if (pickedExt) {
                        if (pickedExt.defaultAspectRatio) setMgAspectRatio(pickedExt.defaultAspectRatio);
                        if (pickedExt.forceHindi) setMgVoice('hi-IN-MadhurNeural');
                      }
                    }}
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-zinc-400 mb-1 flex items-center gap-1.5">
                    <Cpu className="w-3.5 h-3.5 text-zinc-500" />
                    Production Mode
                  </label>
                  <select
                    value={mgMode}
                    onChange={(e) => {
                      const next = e.target.value;
                      setMgMode(next);
                      if (next === 'intro' && mgDuration > 15) setMgDuration(6);
                      if (next !== 'intro' && mgDuration < 15) setMgDuration(45);
                    }}
                    className="w-full h-9 bg-zinc-950 border border-zinc-800 rounded-md px-3 text-xs text-zinc-200 font-medium focus:outline-none focus:border-zinc-600"
                  >
                    <option value="auto">Auto-Select Best Mode (Recommended)</option>
                    <option value="hyperframes">Full Cinema &amp; Motion Studio</option>
                    <option value="infographic">Fast Vector Infographic</option>
                    <option value="intro">Quick 5–15s Channel Intro</option>
                  </select>
                </div>
              </div>

              {/* Clean 1-Click Starter Templates */}
              <div className="space-y-1.5">
                <p className="text-[11px] font-medium text-zinc-500">Quick Templates</p>
                <div className="flex flex-wrap gap-1.5">
                  {[
                    {
                      label: 'After Effects Brand Ad',
                      ratio: '16:9',
                      dur: 45,
                      skill: 'ae_kinetic_ad',
                      prompt:
                        'Create a 45-second After Effects kinetic typography brand commercial for Simulcast Technologies Pvt. Ltd. (simulcast.com.np) with bold editorial color-blocking (Warm Chalk Cream, Deep Botanical Pine, Carbon Black, Ochre Gold, Signal Vermilion), per-word kinetic reveals, trim-path vector arcs, and clean brand outro.',
                    },
                    {
                      label: 'Light OSS/BSS Briefing',
                      ratio: '16:9',
                      dur: 60,
                      skill: 'swiss_editorial',
                      prompt:
                        'Create a 60-second bright light-mode English OSS/BSS telecom software briefing with live OLT CLI terminal provisioning, animated 4U server rack telemetry, automated billing accuracy counter (99.98%), and AI NOC fiber rerouting.',
                    },
                    {
                      label: '3D Clay Historical Story',
                      ratio: '9:16',
                      dur: 35,
                      skill: 'clay_3d_storyteller',
                      prompt:
                        'Create a 35-second 3D clay figurine historical mystery story set in 1889 about a secret watchmaker whose brass vial stopped every clock in the city at midnight, across warm candlelit 3D dioramas with bold outlined captions.',
                    },
                    {
                      label: '2D Hindi Dialogue Story',
                      ratio: '9:16',
                      dur: 35,
                      skill: 'modern_2d_character',
                      prompt:
                        'Create a 35-second modern 2D editorial suspense conversation story in Hindi between Meera and Aarav at 11:42 PM about a mysterious knock outside her flat while the corridor CCTV is empty, with dual Hindi male and female voices.',
                    },
                    {
                      label: 'Vox Paper Documentary',
                      ratio: '16:9',
                      dur: 40,
                      skill: 'claude_vox',
                      prompt:
                        'Create a 40-second Vox paper-collage documentary explaining how undersea fiber optic cables carry 98% of global internet traffic, with folded paper maps, red yarn routes, and yellow highlighter swipes.',
                    },
                  ].map((preset, i) => (
                    <button
                      key={i}
                      type="button"
                      onClick={() => {
                        setMgPrompt(preset.prompt);
                        if (preset.ratio) setMgAspectRatio(preset.ratio);
                        if (preset.dur) setMgDuration(preset.dur);
                        setMgTheme(preset.skill || 'auto');
                        setMgMode('auto');
                      }}
                      className="text-[11px] font-medium bg-indigo-500/10 hover:bg-indigo-500/20 border border-indigo-500/25 px-2.5 py-1 rounded-full text-indigo-400 transition-colors cursor-pointer"
                    >
                      {preset.label}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <div className="flex flex-wrap items-center justify-between gap-2 mb-1.5">
                  <label className="text-xs font-semibold text-zinc-200">
                    Video Script / Master Prompt Brief
                  </label>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      disabled={loadingMasterPrompt}
                      onClick={async () => {
                        const targetId =
                          mgTheme && mgTheme !== 'auto'
                            ? mgTheme
                            : liveDetection?.skillId || 'ae_kinetic_ad';
                        setLoadingMasterPrompt(true);
                        setError('');
                        try {
                          const res = await api.getSkillMasterPrompt(targetId);
                          if (res?.masterPrompt) {
                            setMgPrompt(res.masterPrompt);
                            if (res.defaultAspectRatio) setMgAspectRatio(res.defaultAspectRatio);
                            if (res.defaultDurationSec) setMgDuration(res.defaultDurationSec);
                            if (res.recommendedVoice) setMgVoice(res.recommendedVoice);
                            setPromptAnalysis({
                              skillName: res.skillName,
                              audioProfile: res.audioProfile,
                              voicePlan: res.recommendedVoice,
                              source: 'master_template',
                            });
                            setQueueBanner(`Loaded Master Prompt for "${res.skillName}" — edit the title/story or paste a Reference URL and click Analyze & Enhance!`);
                          }
                        } catch (err) {
                          setError(`Could not load master prompt: ${err.message}`);
                        } finally {
                          setLoadingMasterPrompt(false);
                        }
                      }}
                      className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-sky-500/15 hover:bg-sky-500/25 border border-sky-500/35 text-[11px] font-semibold text-sky-400 cursor-pointer transition-colors"
                    >
                      {loadingMasterPrompt ? <Loader2 className="w-3 h-3 animate-spin" /> : <FileText className="w-3 h-3" />}
                      Load Master Prompt
                    </button>
                    <button
                      type="button"
                      disabled={enhancingPrompt || (!mgPrompt.trim() && !mgWebsiteUrl.trim())}
                      onClick={async () => {
                        setEnhancingPrompt(true);
                        setError('');
                        try {
                          const targetId =
                            mgTheme && mgTheme !== 'auto'
                              ? mgTheme
                              : liveDetection?.skillId || 'auto';
                          const res = await api.enhanceSkillPrompt({
                            prompt: mgPrompt.trim(),
                            skillId: targetId,
                            durationSec: mgDuration,
                            aspectRatio: mgAspectRatio,
                            voice: mgVoice,
                            referenceUrl: mgWebsiteUrl.trim(),
                          });
                          if (res?.enhancedPrompt) {
                            setMgPrompt(res.enhancedPrompt);
                            setPromptAnalysis({
                              ...(res.analysis || {}),
                              suggestedTitle: res.suggestedTitle,
                              suggestedDescription: res.suggestedDescription,
                              referenceSummary: res.referenceSummary,
                              source: res.source,
                            });
                            if (res.suggestedTitle && !mgTitle) setMgTitle(res.suggestedTitle);
                            if (res.suggestedDescription && !mgDesc) setMgDesc(res.suggestedDescription);
                            setQueueBanner(
                              res.referenceSummary
                                ? `Analyzed Reference URL ("${res.referenceSummary.title || 'Link'}") & built "${res.analysis?.skillName || 'Selected Skill'}" storyboard!`
                                : `Analyzed & enhanced prompt for "${res.analysis?.skillName || 'Selected Skill'}" with ${res.analysis?.audioProfile?.bpm || 120} BPM audio & SFX blueprint!`
                            );
                          }
                        } catch (err) {
                          setError(`Prompt analysis failed: ${err.message}`);
                        } finally {
                          setEnhancingPrompt(false);
                        }
                      }}
                      className="btn-solid inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-violet-600 hover:bg-violet-500 text-[11px] font-semibold text-white disabled:opacity-50 cursor-pointer transition-colors shadow-xs"
                    >
                      {enhancingPrompt ? <Loader2 className="w-3 h-3 animate-spin" /> : <Sparkles className="w-3 h-3" />}
                      {enhancingPrompt ? 'Analyzing...' : 'Analyze & Enhance'}
                    </button>
                  </div>
                </div>
                <textarea
                  rows={6}
                  required
                  value={mgPrompt}
                  onChange={(e) => setMgPrompt(e.target.value)}
                  placeholder='Enter your topic OR paste a YouTube/Website Reference URL below and click "Analyze & Enhance", OR click "Load Master Prompt"...'
                  className="w-full bg-zinc-950 border border-zinc-700 rounded-lg p-3 text-xs text-zinc-100 placeholder:text-zinc-500 focus:outline-none focus:border-indigo-500 font-mono leading-relaxed"
                />
                {promptAnalysis?.suggestedTitle && (
                  <div className="mt-2 p-2.5 rounded-lg bg-indigo-500/10 border border-indigo-500/30 text-[11px] space-y-1">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-bold text-indigo-400">
                        Auto-Generated Title: <span className="text-zinc-100">{promptAnalysis.suggestedTitle}</span>
                      </span>
                      {promptAnalysis.referenceSummary?.title && (
                        <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-400 border border-emerald-500/30 shrink-0">
                          Ref Analyzed
                        </span>
                      )}
                    </div>
                    {promptAnalysis.suggestedDescription && (
                      <p className="text-[10px] text-zinc-400 line-clamp-2">{promptAnalysis.suggestedDescription}</p>
                    )}
                  </div>
                )}

                {/* Active Skill Python Audio, Music, SFX & Balanced Voice FX Blueprint */}
                {(() => {
                  const activeSkillObj = [...(skillCatalog.externalSkills || []), ...(skillCatalog.builtInSkills || [])].find(
                    (s) => s.id === (mgTheme && mgTheme !== 'auto' ? mgTheme : liveDetection?.skillId)
                  );
                  const ap = promptAnalysis?.audioProfile || liveDetection?.audioProfile || activeSkillObj?.audioProfile;
                  if (!ap) return null;
                  return (
                    <div className="mt-2 p-2.5 rounded-lg bg-zinc-950/80 border border-zinc-800 text-[11px] space-y-1">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="font-semibold text-zinc-200 flex items-center gap-1.5">
                          <Music className="w-3.5 h-3.5 text-emerald-400" />
                          Skill Python Audio: <span className="text-emerald-400">{ap.label}</span>
                        </span>
                        <span className="font-mono text-[10px] px-2 py-0.5 rounded bg-zinc-900 border border-zinc-800 text-zinc-300">
                          {ap.bpm} BPM · {ap.allowHookEcho ? 'Balanced + Subtle Hook Echo' : 'Clean Dry Voice (Zero Echo)'}
                        </span>
                      </div>
                      <p className="text-[10px] text-zinc-400">
                        <strong className="text-zinc-300">BGM:</strong> {ap.musicSummary}
                      </p>
                      <p className="text-[10px] text-zinc-400">
                        <strong className="text-zinc-300">SFX &amp; Voice FX:</strong> {ap.sfxSummary} · {ap.voiceFxSummary}
                      </p>
                    </div>
                  );
                })()}
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-zinc-400 mb-1">
                    Aspect Ratio
                  </label>
                  <select
                    value={mgAspectRatio}
                    onChange={(e) => setMgAspectRatio(e.target.value)}
                    className="w-full h-9 bg-zinc-950 border border-zinc-800 rounded-md px-2.5 text-xs text-zinc-200"
                  >
                    <option value="9:16">9:16 Vertical (Shorts/Reels)</option>
                    <option value="16:9">16:9 Widescreen (YouTube)</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-zinc-400 mb-1">
                    Target Duration
                  </label>
                  <select
                    value={mgDuration}
                    onChange={(e) => setMgDuration(Number(e.target.value))}
                    className="w-full h-9 bg-zinc-950 border border-zinc-800 rounded-md px-2.5 text-xs text-zinc-200"
                  >
                    {mgMode !== 'intro'
                      ? (mgMode === 'auto' || mgMode === 'hyperframes'
                          ? [15, 30, 45, 60, 90, 120]
                          : [15, 30, 45, 60]
                        ).map((s) => (
                          <option key={s} value={s}>
                            ~{s} seconds ({s >= 90 ? 'Deep Dive' : 'Multi-Scene'})
                          </option>
                        ))
                      : [5, 6, 8, 10, 15].map((s) => (
                          <option key={s} value={s}>
                            {s} seconds
                          </option>
                        ))}
                  </select>
                </div>
              </div>

              {mgMode !== 'intro' && (
                <div className="space-y-3">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-medium text-slate-400 mb-1">
                        Free Neural TTS Voiceover
                      </label>
                      <select
                        value={mgVoice}
                        onChange={(e) => setMgVoice(e.target.value)}
                        className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-xs"
                      >
                        <option value="auto">
                          Auto-Detect Voice (Male / Female / Dual Dialogue)
                        </option>
                        <option value="en-US-AndrewNeural">Andrew — English US (Tech Male)</option>
                        <option value="en-US-AvaNeural">Ava — English US (Modern Female)</option>
                        <option value="en-US-BrianNeural">Brian — English US (Deep Documentary)</option>
                        <option value="en-GB-RyanNeural">Ryan — English UK (History / Atlas)</option>
                        <option value="hi-IN-MadhurNeural">Madhur — Hindi / Hinglish (Male)</option>
                        <option value="hi-IN-SwaraNeural">Swara — Hindi / Hinglish (Female)</option>
                      </select>
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-slate-400 mb-1">
                        Optional Reference YouTube / Website URL (Analyzed by AI!)
                      </label>
                      <input
                        type="url"
                        value={mgWebsiteUrl}
                        onChange={(e) => setMgWebsiteUrl(e.target.value)}
                        placeholder="https://youtube.com/shorts/... or https://yourbrand.com"
                        className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-xs"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-slate-400 mb-1">
                      Attach Custom Images / PNGs / Logos (Optional · Up to 6)
                    </label>
                    <label className="flex items-center justify-center gap-2 w-full bg-slate-950 hover:bg-slate-900 border border-dashed border-slate-700 hover:border-emerald-500/60 rounded-xl px-3 py-2.5 text-xs text-slate-300 cursor-pointer transition-colors">
                      <ImagePlus className="w-4 h-4 text-emerald-400 shrink-0" />
                      <span>
                        {mgImages.length > 0
                          ? `Add more PNG / JPG / WebP (${mgImages.length}/6 attached)`
                          : 'Click to attach PNG screenshots, product graphics or brand logo'}
                      </span>
                      <input
                        type="file"
                        multiple
                        accept="image/png,image/jpeg,image/webp,image/svg+xml"
                        className="hidden"
                        onChange={(e) => {
                          const picked = Array.from(e.target.files || []);
                          if (picked.length > 0) {
                            setMgImages((prev) => [...prev, ...picked].slice(0, 6));
                          }
                          e.target.value = '';
                        }}
                      />
                    </label>
                    {mgImages.length > 0 && (
                      <div className="flex flex-wrap gap-1.5 mt-2">
                        {mgImages.map((file, idx) => (
                          <span
                            key={`${file.name}-${idx}`}
                            className="inline-flex items-center gap-1.5 bg-slate-950 border border-slate-700 rounded-lg px-2 py-1 text-[11px] text-slate-300"
                          >
                            <span className="max-w-[140px] truncate">{file.name}</span>
                            <button
                              type="button"
                              onClick={() =>
                                setMgImages((prev) => prev.filter((_, i) => i !== idx))
                              }
                              className="text-slate-400 hover:text-rose-400"
                              title="Remove image"
                            >
                              <X className="w-3 h-3" />
                            </button>
                          </span>
                        ))}
                      </div>
                    )}
                  </div>

                  <label className="flex items-center gap-2 text-xs text-slate-300 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={mgBgMusic}
                      onChange={(e) => setMgBgMusic(e.target.checked)}
                    />
                    <span>Include Ambient Dark-Tech Background Music (Auto-Ducked)</span>
                  </label>
                </div>
              )}

              <button
                type="submit"
                disabled={mgRendering || !mgPrompt.trim()}
                className="btn-primary-ink w-full inline-flex items-center justify-center gap-2 disabled:opacity-50 text-xs font-bold py-2.5 rounded-xl transition-colors shadow-sm cursor-pointer"
              >
                <Wand2 className={`w-4 h-4 ${mgRendering ? 'animate-spin' : ''}`} />
                {mgRendering
                  ? 'Adding to Render Queue...'
                  : `Add ~${mgDuration}s ${liveDetection?.skillShortName || 'Studio'} Video to Queue`}
              </button>

              {queueBanner && (
                <div className="p-2.5 rounded-lg bg-emerald-500/10 border border-emerald-500/30 text-[11px] font-medium text-emerald-400 flex items-center gap-2">
                  <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                  <span>{queueBanner}</span>
                </div>
              )}
            </form>

            {/* Live Background Render Queue + Preview & Publish */}
            <div className="surface-card lg:col-span-7 bg-zinc-900 border border-zinc-800 rounded-2xl p-5 space-y-4 shadow-sm">
              <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-zinc-800/80">
                <h3 className="text-sm font-bold text-zinc-100 flex items-center gap-2">
                  <span className="w-7 h-7 rounded-lg bg-emerald-500/15 border border-emerald-500/30 flex items-center justify-center shrink-0">
                    <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" />
                  </span>
                  Render Queue, Preview &amp; Publish
                  {hasActiveRenderJobs && (
                    <span className="inline-flex items-center gap-1 text-[10px] font-semibold px-2.5 py-0.5 rounded-full bg-emerald-500/15 text-emerald-400 border border-emerald-500/30">
                      <Loader2 className="w-3 h-3 animate-spin" />
                      Rendering
                    </span>
                  )}
                </h3>
                {mgResult && (
                  <div className="flex items-center gap-2">
                    <a
                      href={resolveAssetUrl(mgResult.video.publicUrl)}
                      download={mgResult.video.fileName}
                      className="btn-solid inline-flex items-center gap-1.5 text-xs bg-emerald-600 hover:bg-emerald-500 text-white px-3.5 py-1.5 rounded-lg font-semibold transition-colors shadow-xs"
                    >
                      <Download className="w-3.5 h-3.5" />
                      Download MP4
                    </a>
                  </div>
                )}
              </div>

              {/* Persistent Render Queue Thumbnail Strip (Generating + Completed + Failed) */}
              {motionJobs.length > 0 && (
                <div className="space-y-2">
                  <div className="flex items-center justify-between text-[11px] text-slate-400">
                    <span className="font-semibold uppercase tracking-wide">
                      Render Queue &amp; Library ({motionJobs.length})
                    </span>
                    <span>Click any card to inspect live progress or preview</span>
                  </div>
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 max-h-52 overflow-y-auto pr-1">
                    {motionJobs.map((job) => {
                      const isSel = activeJobId === job.id;
                      const isActive = job.status === 'QUEUED' || job.status === 'PROCESSING';
                      const isDone = job.status === 'COMPLETED';
                      const isFail = job.status === 'FAILED';
                      return (
                        <div
                          key={job.id}
                          onClick={() => selectMotionJob(job, true)}
                          className={`surface-inset group relative rounded-xl border p-2 cursor-pointer transition-all ${
                            isSel
                              ? 'border-indigo-500 bg-indigo-500/10 ring-2 ring-indigo-500/25'
                              : 'border-zinc-800 bg-zinc-950/60 hover:border-indigo-500/40'
                          }`}
                        >
                          {/* Thumbnail Poster OR Animated Generating Skeleton */}
                          <div className="relative aspect-video rounded-lg overflow-hidden bg-slate-900 border border-slate-800 mb-1.5 flex items-center justify-center">
                            {isDone && job.thumbnailUrl ? (
                              <>
                                <img
                                  src={resolveAssetUrl(job.thumbnailUrl)}
                                  alt={job.detectedSkill?.skillShortName || 'Rendered Video'}
                                  className="w-full h-full object-cover"
                                />
                                <div className="absolute inset-0 bg-black/25 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity">
                                  <Play className="w-6 h-6 text-white fill-white" />
                                </div>
                              </>
                            ) : isActive ? (
                              <div className="w-full h-full flex flex-col items-center justify-center gap-1.5 bg-slate-900 animate-pulse px-2 text-center">
                                <Loader2 className="w-5 h-5 text-emerald-400 animate-spin" />
                                <span className="text-[10px] font-bold text-emerald-300">
                                  Generating · {job.progressPct || 5}%
                                </span>
                                <div className="w-full h-1 rounded-full bg-slate-800 overflow-hidden">
                                  <div
                                    className="h-full bg-emerald-500 transition-all duration-500"
                                    style={{ width: `${Math.max(5, job.progressPct || 5)}%` }}
                                  />
                                </div>
                              </div>
                            ) : isFail ? (
                              <div className="flex flex-col items-center justify-center gap-1.5 text-rose-400">
                                <AlertCircle className="w-4 h-4" />
                                <button
                                  type="button"
                                  onClick={(e) => handleRetryMotionJob(job.id, e)}
                                  className="inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-md bg-emerald-600 hover:bg-emerald-500 text-white"
                                >
                                  <RotateCcw className="w-2.5 h-2.5" />
                                  Restart
                                </button>
                              </div>
                            ) : (
                              <Film className="w-5 h-5 text-slate-500" />
                            )}

                            <span className="badge-on-media absolute top-1 left-1 text-[9px] font-bold px-1.5 py-0.5 rounded bg-black/80 text-white">
                              {job.aspectRatio} · {job.result?.video?.durationSeconds || job.durationSec}s
                            </span>
                            {!isActive && (
                              <button
                                type="button"
                                onClick={(e) => handleDeleteMotionJob(job.id, e)}
                                title="Remove from history"
                                className="badge-on-media absolute top-1 right-1 p-1 rounded bg-black/75 text-white hover:bg-rose-600 opacity-0 group-hover:opacity-100 transition-opacity cursor-pointer"
                              >
                                <Trash2 className="w-3 h-3" />
                              </button>
                            )}
                          </div>
                          <p className="text-[11px] font-semibold text-zinc-100 truncate">
                            {job.result?.metadata?.title || job.promptPreview || 'Motion Video'}
                          </p>
                          <div className="flex items-center justify-between gap-1 mt-0.5">
                            <span className="text-[10px] text-zinc-400 truncate">
                              {job.detectedSkill?.skillShortName || job.theme}
                            </span>
                            <span
                              className={`text-[9px] font-bold px-1.5 py-0.5 rounded-full shrink-0 ${
                                isDone
                                  ? 'bg-emerald-500/15 text-emerald-400 border border-emerald-500/30'
                                  : isFail
                                    ? 'bg-rose-500/15 text-rose-400 border border-rose-500/30'
                                    : 'bg-indigo-500/15 text-indigo-400 border border-indigo-500/30'
                              }`}
                            >
                              {isDone ? 'Ready' : isFail ? 'Failed' : `${job.progressPct || 5}%`}
                            </span>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {(() => {
                const activeJob = motionJobs.find((j) => j.id === activeJobId) || null;
                if (
                  activeJob &&
                  (activeJob.status === 'QUEUED' || activeJob.status === 'PROCESSING')
                ) {
                  const jType = activeJob.jobType || 'MOTION';
                  const steps =
                    jType === 'SINGLE_SHORT'
                      ? [
                          { key: 'DOWNLOADING', label: 'Fetch Source Video', min: 10 },
                          { key: 'RENDERING_VIDEO', label: 'Trim & Frame 9:16 Clip', min: 55 },
                          { key: 'COMPLETED', label: 'Generate SEO & Thumbnail', min: 92 },
                        ]
                      : jType === 'MULTI_CLIP'
                        ? [
                            { key: 'DOWNLOADING', label: 'Analyze Source Video', min: 10 },
                            { key: 'PLANNING', label: 'Find Viral Moments', min: 30 },
                            { key: 'RENDERING_VIDEO', label: 'Create 9:16 Clips', min: 58 },
                            { key: 'COMPLETED', label: 'Generate Titles & Tags', min: 90 },
                          ]
                        : [
                            { key: 'PLANNING', label: 'Prompt Analysis & Storyboard', min: 8 },
                            { key: 'VOICEOVER', label: 'Voiceover Generation & Sync', min: 22 },
                            { key: 'CODING_SCENES', label: 'Dynamic Visual Scenes', min: 40 },
                            { key: 'AUDIO_SFX', label: 'Sound Effects & Layout Check', min: 64 },
                            { key: 'RENDERING_VIDEO', label: 'HD Frame Rendering', min: 76 },
                            { key: 'EXTRACTING_THUMB', label: 'Thumbnail & Final Export', min: 95 },
                          ];
                  return (
                    <div className="rounded-2xl bg-slate-950 border border-emerald-500/30 p-5 space-y-4">
                      {/* Generating Thumbnail Hero Card */}
                      <div className="grid grid-cols-1 md:grid-cols-12 gap-4 items-center">
                        <div className="md:col-span-5">
                          <div
                            className={`${
                              activeJob.aspectRatio === '16:9'
                                ? 'aspect-video'
                                : 'aspect-[9/16] max-h-[300px]'
                            } rounded-xl border border-emerald-500/30 bg-slate-950 flex flex-col items-center justify-center p-4 text-center relative overflow-hidden mx-auto`}
                          >
                            <div className="w-12 h-12 rounded-2xl bg-emerald-500/15 border border-emerald-500/30 flex items-center justify-center mb-3">
                              <Loader2 className="w-6 h-6 text-emerald-400 animate-spin" />
                            </div>
                            <p className="text-xs font-bold text-slate-100">
                              {jType === 'SINGLE_SHORT'
                                ? 'Trimming 9:16 Clip...'
                                : jType === 'MULTI_CLIP'
                                  ? 'Creating Viral Clips...'
                                  : 'Generating Video & Thumbnail...'}
                            </p>
                            <p className="text-2xl font-black text-emerald-400 mt-1 tabular-nums">
                              {activeJob.progressPct || 5}%
                            </p>
                            <p className="text-[11px] text-slate-400 mt-1 line-clamp-2">
                              {activeJob.stageMessage}
                            </p>
                          </div>
                        </div>

                        <div className="md:col-span-7 space-y-3">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-emerald-500/15 text-emerald-400 border border-emerald-500/30">
                              {activeJob.detectedSkill?.skillShortName || activeJob.theme}
                            </span>
                            <span className="text-[11px] font-semibold px-2.5 py-0.5 rounded-full bg-cyan-500/15 text-cyan-300 border border-cyan-500/30">
                              {activeJob.detectedSkill?.source === 'external'
                                ? 'External Skill'
                                : 'Kashtrix Pro'}
                            </span>
                            <span className="text-[11px] text-slate-400 inline-flex items-center gap-1">
                              <Clock className="w-3 h-3" />
                              {activeJob.aspectRatio} · ~{activeJob.durationSec}s
                            </span>
                          </div>

                          {/* Progress bar */}
                          <div className="space-y-1">
                            <div className="flex justify-between text-[11px]">
                              <span className="text-slate-300 font-medium">
                                {activeJob.stageMessage}
                              </span>
                              <span className="text-emerald-400 font-bold tabular-nums">
                                {activeJob.progressPct || 5}%
                              </span>
                            </div>
                            <div className="w-full h-2 rounded-full bg-slate-800 overflow-hidden">
                              <div
                                className="h-full bg-emerald-500 transition-all duration-700"
                                style={{ width: `${Math.max(5, activeJob.progressPct || 5)}%` }}
                              />
                            </div>
                          </div>

                          {/* Live 6-stage pipeline checklist */}
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 text-[11px]">
                            {steps.map((st, idx) => {
                              const pct = activeJob.progressPct || 0;
                              const done = pct >= (steps[idx + 1]?.min || 100);
                              const curr = !done && pct >= st.min;
                              return (
                                <div
                                  key={st.key}
                                  className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border ${
                                    done
                                      ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-300'
                                      : curr
                                        ? 'bg-cyan-500/10 border-cyan-500/30 text-cyan-200'
                                        : 'bg-slate-900/60 border-slate-800 text-slate-500'
                                  }`}
                                >
                                  {done ? (
                                    <CheckCircle2 className="w-3.5 h-3.5 shrink-0 text-emerald-400" />
                                  ) : curr ? (
                                    <Loader2 className="w-3.5 h-3.5 shrink-0 animate-spin text-cyan-400" />
                                  ) : (
                                    <Clock className="w-3.5 h-3.5 shrink-0" />
                                  )}
                                  <span className="truncate">{st.label}</span>
                                </div>
                              );
                            })}
                          </div>
                        </div>
                      </div>

                      {/* Live Scene Storyboard Preview Chips (appear as soon as Stage 1 plans scenes!) */}
                      {Array.isArray(activeJob.scenePreviews) && activeJob.scenePreviews.length > 0 && (
                        <div className="pt-2 border-t border-slate-800 space-y-2">
                          <p className="text-[11px] font-semibold text-slate-300">
                            Planned Scenes ({activeJob.scenePreviews.length}) —{' '}
                            <span className="text-emerald-400">
                              {activeJob.artDirectionName || 'Bespoke Art Direction'}
                            </span>
                          </p>
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                            {activeJob.scenePreviews.map((sc) => (
                              <div
                                key={sc.sceneIndex}
                                className="p-2 rounded-lg bg-slate-900 border border-slate-800 text-[11px]"
                              >
                                <div className="flex items-center justify-between gap-1">
                                  <span className="font-bold text-slate-200 truncate">
                                    #{sc.sceneIndex} · {sc.headline}
                                  </span>
                                  {sc.reactBitsTextFx && (
                                    <span className="text-[9px] px-1.5 py-0.5 rounded bg-cyan-500/15 text-cyan-300 shrink-0">
                                      {sc.reactBitsTextFx}
                                    </span>
                                  )}
                                </div>
                                <p className="text-[10px] text-slate-400 mt-0.5 truncate">
                                  {sc.visualDevice}
                                  {sc.threeVariant ? ` · 3D: ${sc.threeVariant}` : ''}
                                </p>
                              </div>
                            ))}
                          </div>
                        </div>
                      )}

                      <p className="text-[11px] text-slate-400">
                        You can safely queue another video or switch tabs — this render continues in
                        the background and saves automatically.
                      </p>
                    </div>
                  );
                }

                if (activeJob && activeJob.status === 'FAILED') {
                  return (
                    <div className="p-5 rounded-2xl bg-rose-500/10 border border-rose-500/30 flex flex-wrap items-center justify-between gap-4 text-xs">
                      <div className="space-y-1">
                        <p className="font-bold text-rose-300 flex items-center gap-2">
                          <AlertCircle className="w-4 h-4" />
                          Render Failed — {activeJob.detectedSkill?.skillShortName || activeJob.theme}
                        </p>
                        <p className="text-rose-200/80">{activeJob.error || activeJob.stageMessage}</p>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleRetryMotionJob(activeJob.id)}
                        className="inline-flex items-center gap-1.5 bg-emerald-600 hover:bg-emerald-500 text-white font-bold px-4 py-2 rounded-xl shrink-0"
                      >
                        <RotateCcw className="w-3.5 h-3.5" />
                        Restart Render
                      </button>
                    </div>
                  );
                }

                if (!mgResult) {
                  return (
                    <div className="py-16 text-center text-xs text-slate-400">
                      Enter a motion graphics prompt on the left and click{' '}
                      <strong className="text-slate-200">Add to Render Queue</strong> — your video
                      renders in the background with live progress &amp; auto-extracted thumbnails.
                    </div>
                  );
                }

                return (
                <div className="space-y-4">
                  <div className="grid grid-cols-1 md:grid-cols-12 gap-4 items-start">
                    <div className="md:col-span-5 space-y-2">
                      <div
                        className={`${
                          mgResult.video.resolution === '1920x1080'
                            ? 'aspect-video'
                            : 'aspect-[9/16] max-h-[420px]'
                        } bg-black rounded-xl overflow-hidden border border-slate-700 mx-auto`}
                      >
                        <video
                          key={mgResult.video.publicUrl}
                          src={resolveAssetUrl(mgResult.video.publicUrl)}
                          controls
                          autoPlay
                          loop
                          className="w-full h-full object-contain"
                        />
                      </div>
                      <p className="text-[11px] text-slate-400 text-center">
                        {mgResult.video.resolution} · {mgResult.video.fps}fps ·{' '}
                        {mgResult.video.durationSeconds}s · {mgResult.video.sizeMB} MB
                      </p>
                      {mgResult.detectedSkill && (
                        <div className="p-2 rounded-xl bg-slate-950 border border-slate-800 text-[11px] text-center space-y-1">
                          <div className="flex flex-wrap items-center justify-center gap-1.5">
                            <span className="px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-400 font-semibold">
                              {mgResult.detectedSkill.shortName || mgResult.detectedSkill.skillShortName || mgResult.creativeStyle}
                            </span>
                            <span className="px-2 py-0.5 rounded-full bg-cyan-500/15 text-cyan-300 font-medium">
                              {mgResult.detectedSkill.source === 'external'
                                ? 'External Skill'
                                : 'Kashtrix Pro'}
                            </span>
                          </div>
                          {mgResult.artDirectionName && (
                            <p className="text-[10px] text-slate-400">
                              Style: {mgResult.artDirectionName}
                            </p>
                          )}
                        </div>
                      )}
                      {Array.isArray(mgResult.qaReport?.sceneScreenshots) && mgResult.qaReport.sceneScreenshots.length > 0 && (
                        <div className="p-2.5 rounded-xl bg-slate-950 border border-slate-800 space-y-2">
                          <div className="flex items-center justify-between text-[11px]">
                            <span className="font-semibold text-slate-200">
                              Rendered Scene Screenshots ({mgResult.qaReport.sceneScreenshots.length})
                            </span>
                            <span className={`px-2 py-0.5 rounded-full text-[10px] font-semibold ${mgResult.qaReport.passed ? 'bg-emerald-500/15 text-emerald-400' : 'bg-amber-500/15 text-amber-400'}`}>
                              {mgResult.qaReport.passed ? 'QA Verified' : 'Needs Review'}
                            </span>
                          </div>
                          <div className="grid grid-cols-2 gap-2">
                            {mgResult.qaReport.sceneScreenshots.map((shot) => (
                              <a
                                key={shot.scene}
                                href={resolveAssetUrl(shot.screenshotUrl)}
                                target="_blank"
                                rel="noreferrer"
                                className="group block rounded-lg overflow-hidden border border-slate-800 bg-slate-900 hover:border-slate-600 transition-colors"
                              >
                                <div className="relative aspect-[9/16] max-h-[140px] w-full bg-black overflow-hidden">
                                  <img
                                    src={resolveAssetUrl(shot.screenshotUrl)}
                                    alt={`Scene ${shot.scene}`}
                                    className="w-full h-full object-cover"
                                  />
                                  <span className="absolute top-1 left-1 px-1.5 py-0.5 rounded bg-black/75 text-[9px] font-semibold text-white">
                                    S{shot.scene} · {shot.timestampSec}s
                                  </span>
                                  {shot.repaired && (
                                    <span className="absolute top-1 right-1 px-1.5 py-0.5 rounded bg-emerald-600 text-[9px] font-semibold text-white">
                                      Fixed
                                    </span>
                                  )}
                                </div>
                                <p className="px-1.5 py-1 text-[10px] text-slate-300 truncate">
                                  {shot.headline}
                                </p>
                              </a>
                            ))}
                          </div>
                        </div>
                      )}
                    </div>

                    <form
                      onSubmit={handleUploadMotionGraphics}
                      className="md:col-span-7 space-y-3 text-xs"
                    >
                      <div>
                        <label className="block text-slate-400 mb-1">Video Title</label>
                        <input
                          type="text"
                          required
                          value={mgTitle}
                          onChange={(e) => setMgTitle(e.target.value)}
                          className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-xs font-semibold"
                        />
                      </div>
                      <div>
                        <label className="block text-slate-400 mb-1">SEO Description</label>
                        <textarea
                          rows={4}
                          value={mgDesc}
                          onChange={(e) => setMgDesc(e.target.value)}
                          className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-xs font-mono"
                        />
                      </div>
                      <div>
                        <label className="block text-slate-400 mb-1">Viral Tags</label>
                        <input
                          type="text"
                          value={mgTags}
                          onChange={(e) => setMgTags(e.target.value)}
                          className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-xs"
                        />
                      </div>
                      {isYouTube && (
                        <div>
                          <label className="block text-slate-400 mb-1">Privacy</label>
                          <select
                            value={mgPrivacy}
                            onChange={(e) => setMgPrivacy(e.target.value)}
                            className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-xs"
                          >
                            <option value="public">Public</option>
                            <option value="unlisted">Unlisted</option>
                            <option value="private">Private</option>
                          </select>
                        </div>
                      )}

                      {mgUploaded ? (
                        <div className="p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/30 space-y-2">
                          <p className="text-emerald-300 font-semibold flex items-center gap-1.5">
                            <CheckCircle2 className="w-4 h-4 shrink-0" />
                            {mgUploaded.message}
                          </p>
                          {mgUploaded.youtubeShortsUrl && (
                            <a
                              href={mgUploaded.youtubeShortsUrl}
                              target="_blank"
                              rel="noreferrer"
                              className="inline-flex items-center gap-1 bg-red-600 hover:bg-red-500 text-white px-3 py-1.5 rounded-lg font-semibold"
                            >
                              Watch Live Video <ExternalLink className="w-3.5 h-3.5" />
                            </a>
                          )}
                        </div>
                      ) : (
                        <>
                          <label className="flex items-start gap-2 p-2.5 rounded-xl bg-slate-950/70 border border-slate-800 cursor-pointer">
                            <input
                              type="checkbox"
                              checked={mgConfirmed}
                              onChange={(e) => setMgConfirmed(e.target.checked)}
                              className="mt-0.5"
                            />
                            <span className="text-[11px] text-zinc-300">
                              I previewed this video and approve publishing to my{' '}
                              {isYouTube ? 'YouTube channel' : activePlatform} account.
                            </span>
                          </label>
                          <button
                            type="submit"
                            disabled={!mgConfirmed || mgUploading || !targetAccountReady}
                            className="btn-primary-ink w-full h-9 inline-flex items-center justify-center gap-2 disabled:opacity-50 text-xs font-semibold rounded-lg cursor-pointer"
                          >
                            <UploadCloud className="w-4 h-4" />
                            {mgUploading
                              ? 'Uploading...'
                              : isYouTube
                                ? 'Approve & Upload Live to YouTube'
                                : `Save Draft to ${activePlatform}`}
                          </button>
                        </>
                      )}
                    </form>
                  </div>

                  {Array.isArray(mgResult.scenes) && mgResult.scenes.length > 0 && (
                    <div className="p-3.5 rounded-xl bg-slate-950 border border-slate-800 space-y-2 text-xs">
                      <p className="font-semibold text-slate-300">
                        Rendered Infographic Storyboard ({mgResult.scenes.length} Synced Scenes ·{' '}
                        {mgResult.voice})
                      </p>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                        {mgResult.scenes.map((sc) => (
                          <div
                            key={sc.sceneIndex}
                            className="p-2.5 rounded-lg bg-slate-900 border border-slate-800 space-y-1"
                          >
                            <div className="flex items-center justify-between gap-2">
                              <span className="font-bold text-emerald-400">
                                Scene {sc.sceneIndex} · {sc.layout}
                              </span>
                              <span className="text-[10px] font-mono text-slate-400">
                                {sc.durationSeconds}s
                              </span>
                            </div>
                            <p className="font-semibold text-slate-200">{sc.headline}</p>
                            <p className="text-[11px] text-slate-400 line-clamp-2">
                              &ldquo;{sc.narration}&rdquo;
                            </p>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {showMgJson && mgResult.spec && (
                    <div className="p-3.5 rounded-xl bg-slate-950 border border-slate-800 space-y-2 text-xs">
                      <div className="flex items-center justify-between">
                        <span className="font-semibold text-slate-300">
                          Generated Motion Graphics Spec JSON
                        </span>
                        <button
                          type="button"
                          onClick={() =>
                            handleCopy('mg_json', JSON.stringify(mgResult.spec, null, 2))
                          }
                          className="inline-flex items-center gap-1 text-[11px] text-emerald-400"
                        >
                          {copiedKey === 'mg_json' ? (
                            <>
                              <Check className="w-3 h-3" /> Copied JSON
                            </>
                          ) : (
                            <>
                              <Copy className="w-3 h-3" /> Copy JSON
                            </>
                          )}
                        </button>
                      </div>
                      <pre className="text-[11px] font-mono text-slate-300 overflow-x-auto max-h-56">
                        {JSON.stringify(mgResult.spec, null, 2)}
                      </pre>
                    </div>
                  )}
                </div>
                );
              })()}
            </div>
          </div>
        </div>
      )}

      {/* ================================================================== */}
      {/* TAB 3: SINGLE VIDEO / LOCAL FILE CUTTER                            */}
      {/* ================================================================== */}
      {modeTab === 'single' && (
        <div className="space-y-6">
          {uploadedResult && (
            <div className="p-4 rounded-2xl bg-emerald-500/10 border border-emerald-500/30 space-y-3 text-xs">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2 text-emerald-300 font-semibold">
                  <CheckCircle2 className="w-5 h-5 shrink-0" />
                  <span>{uploadedResult.message}</span>
                </div>
                {uploadedResult.youtubeShortsUrl && (
                  <a
                    href={uploadedResult.youtubeShortsUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1.5 bg-red-600 hover:bg-red-500 text-white px-3.5 py-2 rounded-lg font-semibold"
                  >
                    Watch Live Short <ExternalLink className="w-3.5 h-3.5" />
                  </a>
                )}
              </div>

              {uploadedResult.youtubeVideoId && processingState && (
                <div className="p-3 rounded-xl bg-slate-950/70 border border-slate-800 space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-semibold text-slate-200">
                      {processingState.ready
                        ? 'YouTube Processing Complete — Ready to Watch in HD ✓'
                        : processingState.failed
                          ? `YouTube Processing Failed: ${processingState.failureReason || 'Unknown'}`
                          : `YouTube Server Processing (${processingState.processingStatus}) — ${processingState.progressPct}%`}
                    </span>
                    {!processingState.ready && !processingState.failed && processingState.timeLeftMs ? (
                      <span className="text-slate-400">
                        ~{Math.max(1, Math.round(processingState.timeLeftMs / 1000))}s remaining
                      </span>
                    ) : (
                      <span className="uppercase text-[10px] font-bold text-slate-400">
                        Status: {processingState.uploadStatus}
                      </span>
                    )}
                  </div>
                  <div className="h-2 rounded-full bg-slate-800 overflow-hidden">
                    <div
                      className={`h-full rounded-full transition-all duration-500 ${
                        processingState.failed
                          ? 'bg-rose-500'
                          : processingState.ready
                            ? 'bg-emerald-500'
                            : 'bg-amber-400 animate-pulse'
                      }`}
                      style={{ width: `${processingState.progressPct || 15}%` }}
                    />
                  </div>
                </div>
              )}
            </div>
          )}

          <div className="grid grid-cols-1 lg:grid-cols-5 gap-6">
            <form
              onSubmit={handleRenderShort}
              className="lg:col-span-2 bg-slate-900 border border-slate-800 rounded-2xl p-5 space-y-4 h-fit"
            >
              <h3 className="text-sm font-bold flex items-center gap-2">
                <Scissors className="w-4 h-4 text-red-400" />
                Step 1 — Cut 9:16 {isYouTube ? 'Short' : 'Reel / Clip'}
              </h3>

              <div>
                <label className="block text-xs font-medium text-slate-400 mb-1">
                  {isYouTube
                    ? 'Related Long Video (auto-linked in Shorts description)'
                    : `Reference ${activePlatform} Video (for brand/niche caption context)`}
                </label>
                <select
                  value={relatedId}
                  onChange={(e) => setRelatedId(e.target.value)}
                  className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-xs"
                >
                  <option value="">
                    {isYouTube
                      ? '— General Channel Short —'
                      : `— Fresh ${activeSocialAccount?.accountName || activePlatform} Vertical Reel —`}
                  </option>
                  {relatedItems.map((item) => (
                    <option key={item.id} value={item.id}>
                      {item.label}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-400 mb-1">
                  Optional Local Video File (leave empty to cut selected video above!)
                </label>
                <input
                  type="file"
                  accept="video/*"
                  onChange={(e) => setVideoFile(e.target.files?.[0] || null)}
                  className="w-full text-xs text-slate-300 bg-slate-950 border border-slate-700 rounded-xl p-2"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-400 mb-1">
                    Start Time (sec)
                  </label>
                  <input
                    type="number"
                    min={0}
                    value={startSeconds}
                    onChange={(e) => setStartSeconds(e.target.value)}
                    className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-400 mb-1">
                    Duration (5–58 sec)
                  </label>
                  <input
                    type="number"
                    min={5}
                    max={58}
                    value={durationSeconds}
                    onChange={(e) => setDurationSeconds(e.target.value)}
                    className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-sm"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-400 mb-1">
                  9:16 Vertical Framing Mode
                </label>
                <select
                  value={cropMode}
                  onChange={(e) => setCropMode(e.target.value)}
                  className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-xs"
                >
                  <option value="blur-bg">Full 16:9 Centered + Blurred 9:16 Background</option>
                  <option value="center">Full-Screen 9:16 Center Crop</option>
                </select>
              </div>

              <button
                type="submit"
                disabled={rendering || (!videoFile && !relatedId) || !targetAccountReady}
                className="w-full btn-primary-ink flex items-center justify-center gap-2 disabled:opacity-50 text-xs font-semibold py-2.5 rounded-xl"
              >
                <Scissors className={`w-4 h-4 ${rendering ? 'animate-spin' : ''}`} />
                {rendering
                  ? 'Rendering 9:16 Clip...'
                  : `Render 9:16 Clip & Generate ${isYouTube ? 'SEO' : 'Caption'}`}
              </button>
            </form>

            <div className="lg:col-span-3 bg-slate-900 border border-slate-800 rounded-2xl p-5 space-y-4">
              <h3 className="text-sm font-bold flex items-center gap-2">
                <ShieldCheck className="w-4 h-4 text-emerald-400" />
                Step 2 — Preview &amp; Approve ({studioTitle})
              </h3>

              {!renderedShort ? (
                <div className="py-16 text-center text-xs text-slate-400">
                  Render a 9:16 clip on the left to preview your {studioTitle} video and review
                  AI-generated{' '}
                  {isYouTube
                    ? 'Title, Related Video Description & 15 Tags'
                    : 'Caption & Niche Hashtags'}
                  .
                </div>
              ) : (
                <form
                  onSubmit={handleApproveAndPublish}
                  className="grid grid-cols-1 md:grid-cols-5 gap-5"
                >
                  <div className="md:col-span-2 space-y-2">
                    <div className="aspect-[9/16] bg-black rounded-xl overflow-hidden border border-slate-700">
                      <video
                        src={resolveAssetUrl(renderedShort.publicUrl)}
                        controls
                        className="w-full h-full object-contain"
                      />
                    </div>
                    <p className="text-[11px] text-slate-400 text-center">
                      1080×1920 · {renderedShort.durationSeconds}s · {renderedShort.sizeMB} MB
                    </p>
                    <a
                      href={resolveAssetUrl(renderedShort.publicUrl)}
                      download={renderedShort.fileName}
                      className="w-full inline-flex items-center justify-center gap-1.5 bg-slate-800 hover:bg-slate-700 border border-slate-700 text-xs font-semibold py-2 rounded-xl"
                    >
                      <Download className="w-3.5 h-3.5" />
                      Download 9:16 MP4
                    </a>
                  </div>

                  <div className="md:col-span-3 space-y-3 text-xs">
                    <div>
                      <label className="block text-slate-400 mb-1">
                        {isYouTube ? 'Shorts Title' : 'Cover Headline / Hook'}
                      </label>
                      <input
                        type="text"
                        required
                        value={title}
                        onChange={(e) => setTitle(e.target.value)}
                        className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-sm"
                      />
                    </div>

                    <div>
                      <div className="flex items-center justify-between mb-1">
                        <label className="text-slate-400">
                          {isYouTube
                            ? 'SEO Description (includes Related Video link)'
                            : `${studioTitle} Caption & Hashtags`}
                        </label>
                        <button
                          type="button"
                          onClick={() => handleCopy('single_desc', description || title)}
                          className="inline-flex items-center gap-1 text-[11px] text-slate-300 hover:text-white"
                        >
                          {copiedKey === 'single_desc' ? (
                            <>
                              <Check className="w-3 h-3 text-emerald-400" /> Copied
                            </>
                          ) : (
                            <>
                              <Copy className="w-3 h-3" /> Copy
                            </>
                          )}
                        </button>
                      </div>
                      <textarea
                        rows={5}
                        value={description}
                        onChange={(e) => setDescription(e.target.value)}
                        className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-xs font-mono"
                      />
                    </div>

                    <div>
                      <label className="block text-slate-400 mb-1">
                        {isYouTube ? '15 Shorts Tags' : 'Niche Hashtags'}
                      </label>
                      <input
                        type="text"
                        value={tagsText}
                        onChange={(e) => setTagsText(e.target.value)}
                        className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-xs"
                      />
                    </div>

                    {isYouTube && (
                      <div>
                        <label className="block text-slate-400 mb-1">Privacy Status</label>
                        <select
                          value={privacyStatus}
                          onChange={(e) => setPrivacyStatus(e.target.value)}
                          className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-xs"
                        >
                          <option value="public">Public (Publish Immediately)</option>
                          <option value="unlisted">Unlisted (Review First)</option>
                          <option value="private">Private</option>
                        </select>
                      </div>
                    )}

                    <label className="flex items-start gap-2 p-3 rounded-xl bg-slate-950/70 border border-slate-800 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={userConfirmed}
                        onChange={(e) => setUserConfirmed(e.target.checked)}
                        className="mt-0.5"
                      />
                      <span className="text-slate-300">
                        {isYouTube
                          ? 'I have previewed this 9:16 Short and grant permission to upload it live to my YouTube channel.'
                          : `I have previewed this 9:16 ${studioTitle} clip and want to save it to ${
                              activeSocialAccount?.accountName || activePlatform
                            }.`}
                      </span>
                    </label>

                    <button
                      type="submit"
                      disabled={!userConfirmed || uploading}
                      className="w-full inline-flex items-center justify-center gap-2 bg-red-600 hover:bg-red-500 disabled:opacity-50 text-white text-xs font-bold py-2.5 rounded-xl"
                    >
                      <UploadCloud className="w-4 h-4" />
                      {uploading
                        ? 'Saving / Uploading...'
                        : isYouTube
                          ? 'Approve & Upload Short to YouTube'
                          : `Save ${studioTitle} Draft`}
                    </button>
                  </div>
                </form>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
