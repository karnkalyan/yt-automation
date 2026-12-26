import { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  FileText,
  Sparkles,
  Copy,
  Check,
  ExternalLink,
  Clapperboard,
  RefreshCw,
  Wand2,
  PenLine,
  TrendingUp,
  ArrowRight,
  Tag,
  Film,
  Layers,
  LayoutGrid,
  List,
  Plus,
  Eye,
  Edit3,
  Trash2,
  CopyPlus,
  BookmarkPlus,
  Save,
  Search,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { usePlatform } from '../context/PlatformContext';
import { api } from '../services/api';
import {
  Button,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  CardDescription,
  Badge,
  PlatformBadge,
  Input,
  Textarea,
  Select,
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from '../components/ui/shadcn';
import { AuroraHeader } from '../components/ui/ReactBits';
import DataTable from '../components/ui/DataTable';
import { MotionSection } from '../components/ui/MotionSection';

const STATUS_BADGE = {
  DRAFT: 'default',
  READY: 'brand',
  PRODUCED: 'success',
};

const DURATION_PRESETS = [
  { value: '30s - 45s', label: '30s – 45s (Short / Reel)' },
  { value: '60 seconds', label: '60s (Full Short)' },
  { value: '2m 30s - 3m 30s', label: '2m 30s – 3m 30s (Fast Deep Dive)' },
  { value: '5m - 8m', label: '5m – 8m (Standard YouTube)' },
  { value: '10m - 15m', label: '10m – 15m (Documentary)' },
  { value: '__custom__', label: 'Custom Duration...' },
];

const STYLE_PRESETS = [
  { value: 'Photorealistic Cinematic High-Retention Storytelling', label: 'Cinematic High-Retention Storytelling' },
  { value: 'Fast-Paced Viral Explainer with 2.5s Pattern Interrupts', label: 'Fast-Paced Viral Explainer' },
  { value: '3D Clay Figurine Candlelit Historical Diorama', label: '3D Clay Figurine Storyteller' },
  { value: 'Clean 3D Motion Graphics & Data Keynote', label: 'Motion Graphics & 3D Keynote' },
  { value: 'Suspenseful Faceless Mystery & True-Crime Documentary', label: 'Faceless Mystery / Thriller' },
  { value: 'Conversational 2D Editorial Character Story', label: '2D Editorial Character Story' },
  { value: '__custom__', label: 'Custom Style...' },
];

export default function ScriptLabPage() {
  const navigate = useNavigate();
  const { user, activeAccountId } = useAuth();
  const { activePlatform, activeSocialAccountId, activeSocialAccount } = usePlatform();
  const isYouTube = activePlatform === 'YOUTUBE';

  const activeYouTubeAccount = useMemo(
    () => (user?.youtubeAccounts || []).find((a) => a.id === activeAccountId) || null,
    [user, activeAccountId]
  );

  // Workspace Mode: 'library' | 'auto' | 'custom'
  const [inputMode, setInputMode] = useState('library');
  const [libraryView, setLibraryView] = useState('grid'); // 'grid' | 'list'
  const [librarySearch, setLibrarySearch] = useState('');
  const [libraryStatus, setLibraryStatus] = useState('ALL');
  const [savedScripts, setSavedScripts] = useState([]);
  const [scriptsLoading, setScriptsLoading] = useState(true);

  // View/Edit Script Dialog state
  const [modalMode, setModalMode] = useState(null); // 'view' | 'edit' | 'create' | null
  const [activeScript, setActiveScript] = useState(null);
  const [formState, setFormState] = useState({
    title: '',
    topic: '',
    format: '16:9',
    duration: '2m 30s',
    hookScore: 90,
    status: 'DRAFT',
    scriptText: '',
    flowPrompt: '',
    description: '',
    tagsText: '',
  });
  const [savingScript, setSavingScript] = useState(false);

  // Auto-Suggested Ideas state
  const [productionType, setProductionType] = useState('mixed');
  const [ideasLoading, setIdeasLoading] = useState(false);
  const [nicheSummary, setNicheSummary] = useState('');
  const [suggestedIdeas, setSuggestedIdeas] = useState([]);
  const [inspectIdea, setInspectIdea] = useState(null);
  const seenIdeaTitlesRef = useRef([]);

  // Custom / Builder form state
  const [topic, setTopic] = useState('');
  const [durationPreset, setDurationPreset] = useState(
    isYouTube ? '2m 30s - 3m 30s' : '30s - 45s'
  );
  const [targetDuration, setTargetDuration] = useState(
    isYouTube ? '2m 30s - 3m 30s' : '30s - 45s'
  );
  const [aspectRatio, setAspectRatio] = useState(isYouTube ? '16:9' : '9:16');
  const [stylePreset, setStylePreset] = useState(
    'Photorealistic Cinematic High-Retention Storytelling'
  );
  const [style, setStyle] = useState('Photorealistic Cinematic High-Retention Storytelling');
  const [loading, setLoading] = useState(false);
  const [script, setScript] = useState(null);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [copiedKey, setCopiedKey] = useState('');

  const targetReady = isYouTube ? Boolean(activeAccountId) : Boolean(activeSocialAccountId);

  const loadSavedScripts = useCallback(async () => {
    setScriptsLoading(true);
    try {
      const res = await api.listScripts({
        status: libraryStatus,
      });
      setSavedScripts(res.scripts || []);
    } catch (err) {
      setError(err.message);
    } finally {
      setScriptsLoading(false);
    }
  }, [libraryStatus]);

  useEffect(() => {
    loadSavedScripts();
  }, [loadSavedScripts]);

  const loadAutoSuggestions = useCallback(
    async (overrideAspect, overrideDuration, overrideProdType) => {
      if (!targetReady) return;
      setIdeasLoading(true);
      setError('');
      try {
        const payload = {
          aspectRatio: overrideAspect || (isYouTube ? '16:9' : '9:16'),
          targetDuration:
            overrideDuration ||
            (isYouTube ? '2m 30s - 3m 30s' : '30s - 45s'),
          productionType: overrideProdType || productionType || 'mixed',
          excludeTitles: seenIdeaTitlesRef.current.slice(-36),
          refreshNonce: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        };
        const res = isYouTube
          ? await api.suggestChannelTopics(activeAccountId, payload)
          : await api.suggestSocialTopics(activeSocialAccountId, payload);
        const freshIdeas = Array.isArray(res.ideas) ? res.ideas : [];
        const newTitles = freshIdeas.map((i) => i?.title).filter(Boolean);
        seenIdeaTitlesRef.current = [...new Set([...seenIdeaTitlesRef.current, ...newTitles])].slice(-48);
        setNicheSummary(res.channelNicheSummary || '');
        setSuggestedIdeas(freshIdeas);
      } catch (err) {
        setError(err.message);
      } finally {
        setIdeasLoading(false);
      }
    },
    [targetReady, isYouTube, activeAccountId, activeSocialAccountId, productionType]
  );

  useEffect(() => {
    const defaultAr = isYouTube ? '16:9' : '9:16';
    const defaultDur = isYouTube ? '2m 30s - 3m 30s' : '30-45 seconds (Vertical Reel / TikTok)';
    setAspectRatio(defaultAr);
    setTargetDuration(defaultDur);
    setScript(null);
    setSuggestedIdeas([]);
    setNicheSummary('');
  }, [isYouTube, activePlatform, activeAccountId, activeSocialAccountId]);

  useEffect(() => {
    if (inputMode === 'auto' && suggestedIdeas.length === 0 && targetReady && !ideasLoading) {
      loadAutoSuggestions(aspectRatio, targetDuration, productionType);
    }
  }, [inputMode, suggestedIdeas.length, targetReady, ideasLoading, loadAutoSuggestions, aspectRatio, targetDuration, productionType]);

  const openInMotionStudio = ({ promptText, ratio, durSec, skillId, title }) => {
    navigate('/shorts-studio', {
      state: {
        openMotionTab: true,
        prompt: promptText,
        aspectRatio: ratio || aspectRatio || '16:9',
        durationSec: Math.max(15, Math.min(120, Number(durSec) || 45)),
        skill: skillId || 'auto',
        engine: 'auto',
        title: title || '',
      },
    });
  };

  const openCreateModal = () => {
    setActiveScript(null);
    setFormState({
      title: '',
      topic: '',
      format: isYouTube ? '16:9' : '9:16',
      duration: isYouTube ? '2m 30s' : '45s',
      hookScore: 88,
      status: 'DRAFT',
      scriptText: '',
      flowPrompt: '',
      description: '',
      tagsText: '',
    });
    setModalMode('create');
  };

  const openViewModal = (item) => {
    setActiveScript(item);
    setModalMode('view');
  };

  const openEditModal = (item) => {
    setActiveScript(item);
    setFormState({
      title: item.title || '',
      topic: item.topic || '',
      format: item.format || '16:9',
      duration: item.duration || '2m 30s',
      hookScore: Number(item.hookScore || 85),
      status: item.status || 'DRAFT',
      scriptText: item.scriptText || '',
      flowPrompt: item.flowPrompt || '',
      description: item.description || '',
      tagsText: Array.isArray(item.tags) ? item.tags.join(', ') : '',
    });
    setModalMode('edit');
  };

  const handleSaveModal = async (e) => {
    e.preventDefault();
    if (!formState.title.trim()) return;
    setSavingScript(true);
    setError('');
    try {
      const payload = {
        youtubeAccountId: isYouTube ? activeAccountId : null,
        channelTitle: isYouTube
          ? activeYouTubeAccount?.channelTitle || null
          : activeSocialAccount?.accountName || null,
        platform: activePlatform,
        title: formState.title.trim(),
        topic: formState.topic.trim() || formState.title.trim(),
        format: formState.format,
        duration: formState.duration,
        hookScore: Number(formState.hookScore) || 85,
        status: formState.status,
        scriptText: formState.scriptText,
        flowPrompt: formState.flowPrompt,
        description: formState.description,
        tags: formState.tagsText
          .split(',')
          .map((t) => t.trim())
          .filter(Boolean),
      };
      if (modalMode === 'edit' && activeScript?.id) {
        await api.updateScript(activeScript.id, payload);
        setNotice(`Updated script "${payload.title}".`);
      } else {
        await api.createScript(payload);
        setNotice(`Saved script "${payload.title}" to Script Library.`);
      }
      setModalMode(null);
      await loadSavedScripts();
    } catch (err) {
      setError(err.message);
    } finally {
      setSavingScript(false);
    }
  };

  const handleDuplicateScript = async (item) => {
    try {
      await api.duplicateScript(item.id);
      setNotice(`Duplicated "${item.title}".`);
      await loadSavedScripts();
    } catch (err) {
      setError(err.message);
    }
  };

  const handleDeleteScript = async (item) => {
    if (!window.confirm(`Delete script "${item.title}"?`)) return;
    try {
      await api.deleteScript(item.id);
      setNotice(`Deleted "${item.title}".`);
      if (activeScript?.id === item.id) setModalMode(null);
      await loadSavedScripts();
    } catch (err) {
      setError(err.message);
    }
  };

  const handleSaveGeneratedToLibrary = async (generated, sourceTopic) => {
    try {
      const spokenLines = (generated.scriptSections || [])
        .map((s) => `[${s.timestamp || ''}] ${s.sectionName || ''}\n${s.spokenScript || ''}`)
        .join('\n\n');
      const fullText = [
        generated.hookFirst15Seconds?.spokenHook
          ? `HOOK (0-15s): ${generated.hookFirst15Seconds.spokenHook}`
          : '',
        spokenLines,
      ]
        .filter(Boolean)
        .join('\n\n');

      await api.createScript({
        youtubeAccountId: isYouTube ? activeAccountId : null,
        channelTitle: isYouTube
          ? activeYouTubeAccount?.channelTitle || null
          : activeSocialAccount?.accountName || null,
        platform: activePlatform,
        title: generated.titleOptions?.[0] || sourceTopic || 'Untitled AI Script',
        topic: sourceTopic || generated.titleOptions?.[0] || 'AI Video Concept',
        format: aspectRatio,
        duration: targetDuration,
        hookScore: 92,
        status: 'READY',
        hooks: generated.titleOptions || [],
        scriptText: fullText,
        scenes: generated.scriptSections || [],
        flowPrompt: generated.kashtrixStudioPrompt || generated.masterAgentPrompt || '',
        description: generated.seoDescription || '',
        tags: generated.tags || [],
      });
      setNotice('Saved generated script to your Script Library!');
      await loadSavedScripts();
    } catch (err) {
      setError(err.message);
    }
  };

  const handleSaveIdeaToLibrary = async (idea) => {
    try {
      await api.createScript({
        youtubeAccountId: isYouTube ? activeAccountId : null,
        channelTitle: isYouTube
          ? activeYouTubeAccount?.channelTitle || null
          : activeSocialAccount?.accountName || null,
        platform: activePlatform,
        title: idea.title,
        topic: idea.topic || idea.whyItWillRank || idea.title,
        format: idea.recommendedAspectRatio || aspectRatio,
        duration: idea.recommendedDuration || targetDuration,
        hookScore: Number(idea.estimatedSearchScore) || 88,
        status: 'DRAFT',
        scriptText: idea.whyItWillRank || '',
        flowPrompt: idea.kashtrixStudioPrompt || idea.googleFlowAgentPrompt || '',
        tags: idea.highVolumeKeywords || [],
      });
      setNotice(`Saved "${idea.title}" to Script Library.`);
      await loadSavedScripts();
    } catch (err) {
      setError(err.message);
    }
  };

  const runProductionPackage = async ({ topicText, durationText, ratioText, styleText }) => {
    if (!targetReady || !topicText.trim()) return;
    setLoading(true);
    setError('');
    try {
      const payload = {
        topic: topicText.trim(),
        targetDuration: durationText,
        aspectRatio: ratioText,
        style: styleText,
      };
      const res = isYouTube
        ? await api.generateScript(activeAccountId, payload)
        : await api.generateSocialScript(activeSocialAccountId, payload);
      setScript(res.script);
      setInputMode('custom');
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const handleGenerateCustom = async (e) => {
    e.preventDefault();
    await runProductionPackage({
      topicText: topic,
      durationText: targetDuration,
      ratioText: aspectRatio,
      styleText: style,
    });
  };

  const handleBuildFromIdea = async (idea) => {
    const nextTopic = `${idea.title} — ${idea.topic || ''}`;
    const nextDur = idea.recommendedDuration || targetDuration;
    const nextRatio = idea.recommendedAspectRatio || aspectRatio;
    const nextStyle = idea.recommendedStyle || style;
    setTopic(nextTopic);
    setTargetDuration(nextDur);
    setAspectRatio(nextRatio);
    setStyle(nextStyle);
    await runProductionPackage({
      topicText: nextTopic,
      durationText: nextDur,
      ratioText: nextRatio,
      styleText: nextStyle,
    });
  };

  const copyField = async (key, text) => {
    await navigator.clipboard.writeText(text || '');
    setCopiedKey(key);
    setTimeout(() => setCopiedKey(''), 2000);
  };

  const filteredGridScripts = useMemo(() => {
    const q = librarySearch.trim().toLowerCase();
    if (!q) return savedScripts;
    return savedScripts.filter(
      (s) =>
        (s.title || '').toLowerCase().includes(q) ||
        (s.topic || '').toLowerCase().includes(q) ||
        (s.channelTitle || '').toLowerCase().includes(q)
    );
  }, [savedScripts, librarySearch]);

  const listColumns = useMemo(
    () => [
      {
        key: 'title',
        header: 'Script Title',
        sortable: true,
        render: (row) => (
          <div className="max-w-md">
            <button
              type="button"
              onClick={() => openViewModal(row)}
              className="font-medium text-left text-zinc-100 hover:underline line-clamp-1 cursor-pointer"
            >
              {row.title}
            </button>
            <p className="text-[11px] text-slate-400 line-clamp-1 mt-0.5">{row.topic}</p>
          </div>
        ),
      },
      {
        key: 'platform',
        header: 'Platform & Channel',
        sortable: true,
        render: (row) => (
          <div className="space-y-1">
            <PlatformBadge platform={row.platform} />
            {row.channelTitle && (
              <p className="text-[11px] text-slate-400 truncate max-w-[140px]">
                {row.channelTitle}
              </p>
            )}
          </div>
        ),
      },
      {
        key: 'hookScore',
        header: 'Hook Score',
        sortable: true,
        align: 'center',
        render: (row) => (
          <Badge variant={row.hookScore >= 85 ? 'success' : 'warning'}>
            {row.hookScore}/100
          </Badge>
        ),
      },
      {
        key: 'format',
        header: 'Format',
        sortable: true,
        render: (row) => (
          <span className="text-slate-300 font-medium">
            {row.format} · {row.duration}
          </span>
        ),
      },
      {
        key: 'status',
        header: 'Status',
        sortable: true,
        render: (row) => (
          <Badge variant={STATUS_BADGE[row.status] || 'default'}>{row.status}</Badge>
        ),
      },
      {
        key: 'actions',
        header: 'Actions',
        align: 'right',
        render: (row) => (
          <div className="inline-flex items-center gap-1">
            <button
              type="button"
              onClick={() => openViewModal(row)}
              title="View Script"
              className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200"
            >
              <Eye className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => openEditModal(row)}
              title="Edit Script"
              className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200"
            >
              <Edit3 className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => copyField(`row-${row.id}`, row.scriptText || row.flowPrompt || row.title)}
              title="Copy Script"
              className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200"
            >
              {copiedKey === `row-${row.id}` ? (
                <Check className="w-3.5 h-3.5 text-emerald-400" />
              ) : (
                <Copy className="w-3.5 h-3.5" />
              )}
            </button>
            <button
              type="button"
              onClick={() =>
                openInMotionStudio({
                  promptText: row.flowPrompt || `${row.title}\n\n${row.scriptText || row.topic}`,
                  ratio: row.format,
                  title: row.title,
                })
              }
              title="Send to Video Studio"
              className="p-1.5 rounded-md bg-zinc-800 hover:bg-zinc-700 text-zinc-100 cursor-pointer"
            >
              <Film className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => handleDuplicateScript(row)}
              title="Duplicate"
              className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300"
            >
              <CopyPlus className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => handleDeleteScript(row)}
              title="Delete"
              className="p-1.5 rounded-lg bg-slate-800 hover:bg-rose-600/30 text-rose-400"
            >
              <Trash2 className="w-3.5 h-3.5" />
            </button>
          </div>
        ),
      },
    ],
    [copiedKey]
  );

  const tagsJoined = (script?.tags || []).join(', ');
  const tagCharCount = tagsJoined.length;

  return (
    <div className="w-full max-w-[1680px] mx-auto space-y-5">
      <AuroraHeader
        title="Script Lab & Viral Flow Studio"
        subtitle="Manage your saved scripts in Grid or List view, discover channel-tuned viral ideas, and launch directly into Video Studio"
        badge={
          <Badge variant="brand">
            <FileText className="w-3 h-3" />
            {savedScripts.length} Saved Script{savedScripts.length === 1 ? '' : 's'}
          </Badge>
        }
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <div className="inline-flex bg-zinc-950 border border-zinc-800 rounded-lg p-1 gap-1">
              <button
                type="button"
                onClick={() => setInputMode('library')}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-semibold transition-colors cursor-pointer ${
                  inputMode === 'library'
                    ? 'btn-primary-ink shadow-xs'
                    : 'text-zinc-400 hover:text-zinc-100'
                }`}
              >
                <Layers className="w-3.5 h-3.5" />
                Library ({savedScripts.length})
              </button>
              <button
                type="button"
                onClick={() => setInputMode('auto')}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-semibold transition-colors cursor-pointer ${
                  inputMode === 'auto'
                    ? 'btn-primary-ink shadow-xs'
                    : 'text-zinc-400 hover:text-zinc-100'
                }`}
              >
                <Wand2 className="w-3.5 h-3.5" />
                Viral Ideas
              </button>
              <button
                type="button"
                onClick={() => setInputMode('custom')}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-semibold transition-colors cursor-pointer ${
                  inputMode === 'custom'
                    ? 'btn-primary-ink shadow-xs'
                    : 'text-zinc-400 hover:text-zinc-100'
                }`}
              >
                <PenLine className="w-3.5 h-3.5" />
                AI Generator
              </button>
            </div>
            <Button variant="brand" size="sm" onClick={openCreateModal}>
              <Plus className="w-3.5 h-3.5" />
              New Script
            </Button>
          </div>
        }
      />

      {notice && (
        <div className="p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-xs text-emerald-300 flex items-center justify-between gap-2">
          <span>{notice}</span>
          <button
            type="button"
            onClick={() => setNotice('')}
            className="text-emerald-400 hover:text-white text-[11px] font-semibold"
          >
            Dismiss
          </button>
        </div>
      )}

      {error && (
        <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/30 text-xs text-rose-300">
          {error}
        </div>
      )}

      {/* ================================================================== */}
      {/* TAB 1: SAVED SCRIPTS LIBRARY (GRID VIEW / LIST VIEW + FULL CRUD)   */}
      {/* ================================================================== */}
      {inputMode === 'library' && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2">
              {libraryView === 'grid' && (
                <div className="relative w-64">
                  <Search className="w-3.5 h-3.5 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
                  <Input
                    value={librarySearch}
                    onChange={(e) => setLibrarySearch(e.target.value)}
                    placeholder="Search scripts by title or topic..."
                    className="pl-8 h-8"
                  />
                </div>
              )}
              <Select
                value={libraryStatus}
                onChange={(e) => setLibraryStatus(e.target.value)}
                className="h-8 text-xs"
              >
                <option value="ALL">All Statuses</option>
                <option value="DRAFT">Draft</option>
                <option value="READY">Ready to Film</option>
                <option value="PRODUCED">Produced</option>
              </Select>
            </div>

            <div className="inline-flex items-center bg-slate-900 border border-slate-800 rounded-xl p-1 gap-1">
              <button
                type="button"
                onClick={() => setLibraryView('grid')}
                className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-lg text-xs font-semibold ${
                  libraryView === 'grid'
                    ? 'bg-slate-800 text-white'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                <LayoutGrid className="w-3.5 h-3.5" />
                Grid
              </button>
              <button
                type="button"
                onClick={() => setLibraryView('list')}
                className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-lg text-xs font-semibold ${
                  libraryView === 'list'
                    ? 'bg-slate-800 text-white'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                <List className="w-3.5 h-3.5" />
                List
              </button>
            </div>
          </div>

          {libraryView === 'list' ? (
            <DataTable
              data={savedScripts}
              columns={listColumns}
              searchPlaceholder="Search scripts by title, topic, channel..."
              searchKeys={['title', 'topic', 'channelTitle', 'status', 'platform']}
              defaultSortKey="hookScore"
              defaultSortDir="desc"
              defaultPageSize={10}
              emptyMessage='No saved scripts yet. Click "New Script" or save an AI-generated script to build your library.'
            />
          ) : scriptsLoading ? (
            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
              {[1, 2, 3].map((i) => (
                <div
                  key={i}
                  className="h-44 rounded-2xl bg-slate-900 border border-slate-800 animate-pulse"
                />
              ))}
            </div>
          ) : filteredGridScripts.length === 0 ? (
            <Card>
              <CardContent className="py-14 text-center space-y-3">
                <FileText className="w-8 h-8 text-slate-600 mx-auto" />
                <p className="text-sm font-semibold text-slate-300">No scripts in your library yet</p>
                <p className="text-xs text-slate-400 max-w-md mx-auto">
                  Create a script manually, generate one with Gemini AI, or save any channel-tuned
                  viral idea into your reusable Script Library.
                </p>
                <div className="flex items-center justify-center gap-2 pt-2">
                  <Button variant="brand" size="sm" onClick={openCreateModal}>
                    <Plus className="w-3.5 h-3.5" /> Create Script
                  </Button>
                  <Button variant="secondary" size="sm" onClick={() => setInputMode('auto')}>
                    <Wand2 className="w-3.5 h-3.5" /> Browse AI Ideas
                  </Button>
                </div>
              </CardContent>
            </Card>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
              {filteredGridScripts.map((item) => (
                <Card
                  key={item.id}
                  className="flex flex-col justify-between hover:border-zinc-700 transition-colors"
                >
                  <CardContent className="p-5 space-y-3">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-1.5">
                        <PlatformBadge platform={item.platform} />
                        <Badge variant={STATUS_BADGE[item.status] || 'default'}>
                          {item.status}
                        </Badge>
                      </div>
                      <Badge variant={item.hookScore >= 85 ? 'success' : 'warning'}>
                        Hook {item.hookScore}/100
                      </Badge>
                    </div>

                    <div>
                      <button
                        type="button"
                        onClick={() => openViewModal(item)}
                        className="text-left text-sm font-semibold text-zinc-100 hover:underline line-clamp-2 transition-colors cursor-pointer"
                      >
                        {item.title}
                      </button>
                      <p className="text-xs text-slate-400 line-clamp-2 mt-1">
                        {item.scriptText || item.topic}
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 text-[11px] text-slate-400">
                      <span>{item.format}</span>
                      <span>·</span>
                      <span>{item.duration}</span>
                      {item.channelTitle && (
                        <>
                          <span>·</span>
                          <span className="truncate max-w-[140px]">{item.channelTitle}</span>
                        </>
                      )}
                    </div>
                  </CardContent>

                  <div className="px-4 py-3 border-t border-slate-800/80 flex items-center justify-between gap-2 bg-slate-950/40 rounded-b-2xl">
                    <div className="flex items-center gap-1">
                      <Button variant="ghost" size="sm" onClick={() => openViewModal(item)}>
                        <Eye className="w-3.5 h-3.5" /> View
                      </Button>
                      <Button variant="ghost" size="sm" onClick={() => openEditModal(item)}>
                        <Edit3 className="w-3.5 h-3.5" /> Edit
                      </Button>
                      <button
                        type="button"
                        onClick={() =>
                          copyField(
                            `card-${item.id}`,
                            item.scriptText || item.flowPrompt || item.title
                          )
                        }
                        title="Copy"
                        className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800"
                      >
                        {copiedKey === `card-${item.id}` ? (
                          <Check className="w-3.5 h-3.5 text-emerald-400" />
                        ) : (
                          <Copy className="w-3.5 h-3.5" />
                        )}
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDuplicateScript(item)}
                        title="Duplicate"
                        className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800"
                      >
                        <CopyPlus className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeleteScript(item)}
                        title="Delete"
                        className="p-1.5 rounded-lg text-slate-400 hover:text-rose-400 hover:bg-rose-500/10"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>

                    <Button
                      variant="brand"
                      size="sm"
                      onClick={() =>
                        openInMotionStudio({
                          promptText:
                            item.flowPrompt || `${item.title}\n\n${item.scriptText || item.topic}`,
                          ratio: item.format,
                          title: item.title,
                        })
                      }
                    >
                      <Film className="w-3.5 h-3.5" />
                      Studio
                    </Button>
                  </div>
                </Card>
              ))}
            </div>
          )}
        </div>
      )}

      {/* ================================================================== */}
      {/* TAB 2: AUTO-SUGGESTED VIRAL IDEAS (COMPACT SCANNABLE CARDS)        */}
      {/* ================================================================== */}
      {inputMode === 'auto' && (
        <div className="space-y-4">
          <Card>
            <CardContent className="p-4 flex flex-wrap items-center justify-between gap-4">
              <div className="space-y-0.5">
                <h3 className="text-sm font-semibold flex items-center gap-2 text-zinc-100">
                  <Sparkles className="w-4 h-4 text-zinc-400" />
                  Channel-Tuned Viral Ideas
                </h3>
                <p className="text-xs text-slate-400">
                  {nicheSummary ||
                    'Generates Motion Studio, 3D, Faceless & Google Flow concepts tailored to your channel audience.'}
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <Select
                  value={productionType}
                  onChange={(e) => {
                    const nextProd = e.target.value;
                    setProductionType(nextProd);
                    loadAutoSuggestions(aspectRatio, targetDuration, nextProd);
                  }}
                  className="h-8 text-xs"
                >
                  <option value="mixed">Mixed (Kashtrix Studio + Flow)</option>
                  <option value="motion_graphics">Motion Graphics &amp; 3D</option>
                  <option value="faceless_external">Faceless &amp; 2D Character Skills</option>
                  <option value="cinematic_flow">Cinematic AI Film (Google Flow)</option>
                </Select>
                <Select
                  value={aspectRatio}
                  onChange={(e) => setAspectRatio(e.target.value)}
                  className="h-8 text-xs"
                >
                  <option value="16:9">16:9 Widescreen</option>
                  <option value="9:16">9:16 Vertical Shorts/Reels</option>
                </Select>
                <Button
                  variant="brand"
                  size="sm"
                  disabled={ideasLoading || !targetReady}
                  onClick={() => loadAutoSuggestions(aspectRatio, targetDuration, productionType)}
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${ideasLoading ? 'animate-spin' : ''}`} />
                  {ideasLoading ? 'Analyzing...' : 'Refresh Ideas'}
                </Button>
              </div>
            </CardContent>
          </Card>

          {ideasLoading && suggestedIdeas.length === 0 ? (
            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
              {[0, 1, 2].map((i) => (
                <div
                  key={i}
                  className="h-52 rounded-2xl bg-slate-900 border border-slate-800 animate-pulse"
                />
              ))}
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
              {suggestedIdeas.map((idea, idx) => {
                const studioPromptText =
                  idea.kashtrixStudioPrompt ||
                  idea.googleFlowAgentPrompt ||
                  `${idea.title}. ${idea.topic || ''}`;
                return (
                  <Card key={idx} className="flex flex-col justify-between">
                    <CardContent className="p-5 space-y-3">
                      <div className="flex items-center justify-between gap-2">
                        <Badge variant="default">
                          #{idx + 1} · {idea.angle || 'Viral'}
                        </Badge>
                        {idea.estimatedSearchScore && (
                          <Badge variant="success">
                            <TrendingUp className="w-3 h-3" />
                            {idea.estimatedSearchScore}/100
                          </Badge>
                        )}
                      </div>
                      <div>
                        <h4 className="text-sm font-bold text-white line-clamp-2">{idea.title}</h4>
                        <p className="text-xs text-slate-400 line-clamp-2 mt-1">
                          {idea.whyItWillRank}
                        </p>
                      </div>
                      <div className="flex flex-wrap gap-1">
                        {(idea.highVolumeKeywords || []).slice(0, 4).map((kw, ki) => (
                          <span
                            key={ki}
                            className="text-[10px] px-2 py-0.5 rounded-md bg-slate-950 border border-slate-800 text-slate-300"
                          >
                            {kw}
                          </span>
                        ))}
                      </div>
                    </CardContent>
                    <div className="px-4 py-3 border-t border-slate-800/80 flex flex-wrap items-center justify-between gap-2 bg-slate-950/40 rounded-b-2xl">
                      <div className="flex items-center gap-1">
                        <Button variant="ghost" size="sm" onClick={() => setInspectIdea(idea)}>
                          <Eye className="w-3.5 h-3.5" /> Prompt
                        </Button>
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => handleSaveIdeaToLibrary(idea)}
                        >
                          <BookmarkPlus className="w-3.5 h-3.5" /> Save
                        </Button>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <Button
                          variant="secondary"
                          size="sm"
                          onClick={() => handleBuildFromIdea(idea)}
                          disabled={loading}
                        >
                          Full Script
                        </Button>
                        <Button
                          variant="brand"
                          size="sm"
                          onClick={() =>
                            openInMotionStudio({
                              promptText: studioPromptText,
                              ratio: idea.recommendedAspectRatio || aspectRatio,
                              durSec: idea.recommendedDurationSec || 45,
                              skillId: idea.recommendedSkill || 'auto',
                              title: idea.title,
                            })
                          }
                        >
                          <Film className="w-3.5 h-3.5" /> Studio
                        </Button>
                      </div>
                    </div>
                  </Card>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* ================================================================== */}
      {/* TAB 3: CUSTOM TOPIC AI PRODUCTION GENERATOR                        */}
      {/* ================================================================== */}
      {inputMode === 'custom' && (
        <div className="space-y-5">
          <Card>
            <CardHeader>
              <CardTitle>Generate Complete AI Script &amp; SEO Package</CardTitle>
              <CardDescription>
                Enter any topic to generate a high-retention 0–15s hook, scene-by-scene script,
                Video Studio prompt, titles, and high-search-volume tags
              </CardDescription>
            </CardHeader>
            <CardContent>
              <form onSubmit={handleGenerateCustom} className="space-y-4">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="md:col-span-2">
                    <label className="block text-xs font-medium text-zinc-300 mb-1.5">
                      Video Topic or Idea
                    </label>
                    <Input
                      required
                      value={topic}
                      onChange={(e) => setTopic(e.target.value)}
                      placeholder={`Enter a video topic for ${
                        activeYouTubeAccount?.channelTitle || activeSocialAccount?.accountName || 'your channel'
                      }...`}
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-zinc-300 mb-1.5">
                      Target Duration
                    </label>
                    <div className="space-y-2">
                      <Select
                        value={durationPreset}
                        onChange={(e) => {
                          const val = e.target.value;
                          setDurationPreset(val);
                          if (val !== '__custom__') setTargetDuration(val);
                        }}
                        className="w-full"
                      >
                        {DURATION_PRESETS.map((d) => (
                          <option key={d.value} value={d.value}>
                            {d.label}
                          </option>
                        ))}
                      </Select>
                      {durationPreset === '__custom__' && (
                        <Input
                          value={targetDuration}
                          onChange={(e) => setTargetDuration(e.target.value)}
                          placeholder="Type custom duration (e.g. 4m 30s or 90 seconds)"
                        />
                      )}
                    </div>
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-zinc-300 mb-1.5">
                      Aspect Ratio
                    </label>
                    <Select
                      value={aspectRatio}
                      onChange={(e) => setAspectRatio(e.target.value)}
                      className="w-full"
                    >
                      <option value="16:9">16:9 Widescreen (YouTube)</option>
                      <option value="9:16">9:16 Vertical (Shorts / Reels / TikTok)</option>
                    </Select>
                  </div>
                  <div className="md:col-span-2">
                    <label className="block text-xs font-medium text-zinc-300 mb-1.5">
                      Visual Style &amp; Pacing
                    </label>
                    <div className="space-y-2">
                      <Select
                        value={stylePreset}
                        onChange={(e) => {
                          const val = e.target.value;
                          setStylePreset(val);
                          if (val !== '__custom__') setStyle(val);
                        }}
                        className="w-full"
                      >
                        {STYLE_PRESETS.map((s) => (
                          <option key={s.value} value={s.value}>
                            {s.label}
                          </option>
                        ))}
                      </Select>
                      {stylePreset === '__custom__' && (
                        <Input
                          value={style}
                          onChange={(e) => setStyle(e.target.value)}
                          placeholder="Describe your custom visual style and pacing..."
                        />
                      )}
                    </div>
                  </div>
                </div>
                <Button type="submit" variant="brand" disabled={loading || !targetReady}>
                  <Sparkles className="w-4 h-4" />
                  {loading ? 'Generating Production Package...' : 'Generate Complete Script Package'}
                </Button>
              </form>
            </CardContent>
          </Card>

          {script && (
            <MotionSection className="space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-3 p-4 rounded-xl bg-zinc-900 border border-zinc-800">
                <div>
                  <h3 className="text-sm font-bold text-white">
                    {script.titleOptions?.[0] || topic}
                  </h3>
                  <p className="text-xs text-slate-400">
                    Ready to save into Script Library or send straight to Video Studio
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={() => handleSaveGeneratedToLibrary(script, topic)}
                  >
                    <BookmarkPlus className="w-3.5 h-3.5" />
                    Save to Library
                  </Button>
                  <Button
                    variant="brand"
                    size="sm"
                    onClick={() =>
                      openInMotionStudio({
                        promptText:
                          script.kashtrixStudioPrompt ||
                          `${topic}. ${script.hookFirst15Seconds?.spokenHook || ''}`,
                        ratio: aspectRatio,
                        durSec: script.recommendedDurationSec || 60,
                        skillId: script.recommendedSkill || 'auto',
                        title: script.titleOptions?.[0] || topic,
                      })
                    }
                  >
                    <Film className="w-3.5 h-3.5" />
                    Send to Video Studio
                    <ArrowRight className="w-3.5 h-3.5" />
                  </Button>
                </div>
              </div>

              {script.hookFirst15Seconds?.spokenHook && (
                <Card>
                  <CardHeader>
                    <CardTitle className="text-sm">0–15s Viral Hook</CardTitle>
                  </CardHeader>
                  <CardContent className="text-sm text-slate-100 leading-relaxed">
                    {script.hookFirst15Seconds.spokenHook}
                  </CardContent>
                </Card>
              )}

              <Card>
                <CardHeader>
                  <CardTitle className="text-sm">Scene-by-Scene Script</CardTitle>
                </CardHeader>
                <CardContent className="space-y-3">
                  {(script.scriptSections || []).map((sec, idx) => (
                    <div
                      key={idx}
                      className="p-3.5 rounded-xl bg-slate-950/70 border border-slate-800 space-y-1.5 text-xs"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-bold text-white">
                          {sec.timestamp} — {sec.sectionName}
                        </span>
                        <span className="text-emerald-400">{sec.retentionBeat}</span>
                      </div>
                      <p className="text-sm text-slate-200 leading-relaxed">{sec.spokenScript}</p>
                    </div>
                  ))}
                </CardContent>
              </Card>

              <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
                <Card>
                  <CardHeader>
                    <CardTitle className="text-sm">High-CTR Title Options</CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-2">
                    {(script.titleOptions || []).map((t, i) => (
                      <div
                        key={i}
                        className="p-3 rounded-xl bg-slate-950/70 border border-slate-800 text-xs font-semibold flex items-center justify-between gap-2"
                      >
                        <span>{t}</span>
                        <button
                          type="button"
                          onClick={() => copyField(`title-${i}`, t)}
                          className="text-slate-400 hover:text-white"
                        >
                          {copiedKey === `title-${i}` ? (
                            <Check className="w-3.5 h-3.5 text-emerald-400" />
                          ) : (
                            <Copy className="w-3.5 h-3.5" />
                          )}
                        </button>
                      </div>
                    ))}
                  </CardContent>
                </Card>

                <Card>
                  <CardHeader className="flex flex-row items-center justify-between">
                    <CardTitle className="text-sm flex items-center gap-1.5">
                      <Tag className="w-4 h-4 text-emerald-400" />
                      SEO Tags ({tagCharCount}/500 chars)
                    </CardTitle>
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => copyField('tags', tagsJoined)}
                    >
                      {copiedKey === 'tags' ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                      Copy
                    </Button>
                  </CardHeader>
                  <CardContent>
                    <p className="text-xs text-slate-300 bg-slate-950/70 p-3 rounded-xl border border-slate-800">
                      {tagsJoined}
                    </p>
                  </CardContent>
                </Card>
              </div>
            </MotionSection>
          )}
        </div>
      )}

      {/* ================================================================== */}
      {/* RADIX DIALOG: VIEW / CREATE / EDIT SAVED SCRIPT                    */}
      {/* ================================================================== */}
      <Dialog open={Boolean(modalMode)} onOpenChange={(o) => !o && setModalMode(null)}>
        <DialogContent className="max-w-3xl max-h-[88vh] overflow-y-auto">
          {modalMode === 'view' && activeScript ? (
            <div className="space-y-4">
              <DialogHeader>
                <div className="flex flex-wrap items-center gap-2 mb-1">
                  <PlatformBadge platform={activeScript.platform} />
                  <Badge variant={STATUS_BADGE[activeScript.status] || 'default'}>
                    {activeScript.status}
                  </Badge>
                  <Badge variant="success">Hook {activeScript.hookScore}/100</Badge>
                  <span className="text-xs text-slate-400">
                    {activeScript.format} · {activeScript.duration}
                  </span>
                </div>
                <DialogTitle>{activeScript.title}</DialogTitle>
                <DialogDescription>{activeScript.topic}</DialogDescription>
              </DialogHeader>

              {activeScript.scriptText && (
                <div className="space-y-1.5">
                  <p className="text-xs font-semibold text-slate-300">Spoken Script</p>
                  <pre className="whitespace-pre-wrap text-xs font-sans text-slate-200 bg-slate-950 border border-slate-800 rounded-xl p-4 max-h-60 overflow-y-auto leading-relaxed">
                    {activeScript.scriptText}
                  </pre>
                </div>
              )}

              {activeScript.flowPrompt && (
                <div className="space-y-1.5">
                  <p className="text-xs font-semibold text-slate-300">
                    Video Studio / Visual Prompt
                  </p>
                  <pre className="whitespace-pre-wrap text-xs font-mono text-slate-300 bg-slate-950 border border-slate-800 rounded-xl p-4 max-h-48 overflow-y-auto">
                    {activeScript.flowPrompt}
                  </pre>
                </div>
              )}

              {Array.isArray(activeScript.tags) && activeScript.tags.length > 0 && (
                <div className="flex flex-wrap gap-1.5">
                  {activeScript.tags.map((t, i) => (
                    <Badge key={i} variant="default">
                      #{t}
                    </Badge>
                  ))}
                </div>
              )}

              <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-slate-800">
                <div className="flex items-center gap-2">
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={() => openEditModal(activeScript)}
                  >
                    <Edit3 className="w-3.5 h-3.5" /> Edit
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() =>
                      copyField(
                        'modal-copy',
                        activeScript.scriptText || activeScript.flowPrompt || activeScript.title
                      )
                    }
                  >
                    {copiedKey === 'modal-copy' ? (
                      <Check className="w-3.5 h-3.5 text-emerald-400" />
                    ) : (
                      <Copy className="w-3.5 h-3.5" />
                    )}
                    Copy
                  </Button>
                </div>
                <Button
                  variant="brand"
                  size="sm"
                  onClick={() =>
                    openInMotionStudio({
                      promptText:
                        activeScript.flowPrompt ||
                        `${activeScript.title}\n\n${activeScript.scriptText || activeScript.topic}`,
                      ratio: activeScript.format,
                      title: activeScript.title,
                    })
                  }
                >
                  <Film className="w-3.5 h-3.5" /> Send to Video Studio
                </Button>
              </div>
            </div>
          ) : (
            <form onSubmit={handleSaveModal} className="space-y-4">
              <DialogHeader>
                <DialogTitle>
                  {modalMode === 'edit' ? 'Edit Script' : 'Create New Script'}
                </DialogTitle>
                <DialogDescription>
                  Save your hook, spoken script, visual prompt &amp; SEO tags in Kashtrix Script
                  Library
                </DialogDescription>
              </DialogHeader>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="sm:col-span-2">
                  <label className="block text-xs text-slate-300 mb-1">Script Title *</label>
                  <Input
                    required
                    value={formState.title}
                    onChange={(e) => setFormState((s) => ({ ...s, title: e.target.value }))}
                    placeholder="e.g. How AI Automates 90% of ISP Network Tickets"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-xs text-slate-300 mb-1">Core Topic / Angle</label>
                  <Input
                    value={formState.topic}
                    onChange={(e) => setFormState((s) => ({ ...s, topic: e.target.value }))}
                    placeholder="Brief hook angle or target audience..."
                  />
                </div>
                <div>
                  <label className="block text-xs text-slate-300 mb-1">Format</label>
                  <Select
                    value={formState.format}
                    onChange={(e) => setFormState((s) => ({ ...s, format: e.target.value }))}
                    className="w-full"
                  >
                    <option value="16:9">16:9 Widescreen</option>
                    <option value="9:16">9:16 Vertical</option>
                  </Select>
                </div>
                <div>
                  <label className="block text-xs text-slate-300 mb-1">Status</label>
                  <Select
                    value={formState.status}
                    onChange={(e) => setFormState((s) => ({ ...s, status: e.target.value }))}
                    className="w-full"
                  >
                    <option value="DRAFT">DRAFT</option>
                    <option value="READY">READY</option>
                    <option value="PRODUCED">PRODUCED</option>
                  </Select>
                </div>
                <div>
                  <label className="block text-xs text-slate-300 mb-1">Duration</label>
                  <Input
                    value={formState.duration}
                    onChange={(e) => setFormState((s) => ({ ...s, duration: e.target.value }))}
                  />
                </div>
                <div>
                  <label className="block text-xs text-slate-300 mb-1">Hook Score (1-100)</label>
                  <Input
                    type="number"
                    min={1}
                    max={100}
                    value={formState.hookScore}
                    onChange={(e) => setFormState((s) => ({ ...s, hookScore: e.target.value }))}
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs text-slate-300 mb-1">Spoken Script</label>
                <Textarea
                  rows={5}
                  value={formState.scriptText}
                  onChange={(e) => setFormState((s) => ({ ...s, scriptText: e.target.value }))}
                  placeholder="Write your 0-15s hook and scene narration..."
                />
              </div>

              <div>
                <label className="block text-xs text-slate-300 mb-1">
                  Video Studio / Visual Prompt
                </label>
                <Textarea
                  rows={3}
                  value={formState.flowPrompt}
                  onChange={(e) => setFormState((s) => ({ ...s, flowPrompt: e.target.value }))}
                  placeholder="Paste visual storyboard or animation prompt for Video Studio..."
                />
              </div>

              <div>
                <label className="block text-xs text-slate-300 mb-1">Tags (comma-separated)</label>
                <Input
                  value={formState.tagsText}
                  onChange={(e) => setFormState((s) => ({ ...s, tagsText: e.target.value }))}
                  placeholder="ai automation, isp, tech explainer"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <Button type="button" variant="secondary" onClick={() => setModalMode(null)}>
                  Cancel
                </Button>
                <Button type="submit" variant="brand" disabled={savingScript}>
                  <Save className="w-3.5 h-3.5" />
                  {savingScript ? 'Saving...' : 'Save Script'}
                </Button>
              </div>
            </form>
          )}
        </DialogContent>
      </Dialog>

      {/* RADIX DIALOG: INSPECT VIRAL IDEA PROMPT */}
      <Dialog open={Boolean(inspectIdea)} onOpenChange={(o) => !o && setInspectIdea(null)}>
        <DialogContent className="max-w-2xl max-h-[85vh] overflow-y-auto">
          {inspectIdea && (
            <div className="space-y-4">
              <DialogHeader>
                <DialogTitle>{inspectIdea.title}</DialogTitle>
                <DialogDescription>{inspectIdea.whyItWillRank}</DialogDescription>
              </DialogHeader>
              <pre className="whitespace-pre-wrap text-xs font-mono text-slate-200 bg-slate-950 border border-slate-800 rounded-xl p-4">
                {inspectIdea.kashtrixStudioPrompt || inspectIdea.googleFlowAgentPrompt}
              </pre>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <a
                  href="https://labs.google/fx/tools/flow"
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 text-xs text-slate-300 hover:text-white"
                >
                  Open Google Flow <ExternalLink className="w-3.5 h-3.5" />
                </a>
                <div className="flex items-center gap-2">
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={() =>
                      copyField(
                        'idea-modal',
                        inspectIdea.kashtrixStudioPrompt || inspectIdea.googleFlowAgentPrompt
                      )
                    }
                  >
                    {copiedKey === 'idea-modal' ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                    Copy Prompt
                  </Button>
                  <Button
                    variant="brand"
                    size="sm"
                    onClick={() => {
                      const p =
                        inspectIdea.kashtrixStudioPrompt ||
                        inspectIdea.googleFlowAgentPrompt ||
                        inspectIdea.title;
                      setInspectIdea(null);
                      openInMotionStudio({
                        promptText: p,
                        ratio: inspectIdea.recommendedAspectRatio || aspectRatio,
                        durSec: inspectIdea.recommendedDurationSec || 45,
                        skillId: inspectIdea.recommendedSkill || 'auto',
                        title: inspectIdea.title,
                      });
                    }}
                  >
                    <Film className="w-3.5 h-3.5" /> Launch in Video Studio
                  </Button>
                </div>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
