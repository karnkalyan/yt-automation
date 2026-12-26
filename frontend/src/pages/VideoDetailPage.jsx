import { useEffect, useState, useCallback } from 'react';
import { useParams, Link } from 'react-router-dom';
import {
  ArrowLeft,
  Sparkles,
  CheckCircle2,
  Image as ImageIcon,
  ExternalLink,
  History,
  Zap,
  SearchCheck,
  MessageSquarePlus,
  Copy,
  Check,
  Play,
  X,
} from 'lucide-react';
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
} from 'recharts';
import { api } from '../services/api';
import { useTheme } from '../context/ThemeContext';
import DiagnosisBadge from '../components/DiagnosisBadge';
import VideoSeoScorecard from '../components/VideoSeoScorecard';
import { VideoDetailSkeleton } from '../components/ui/Skeleton';

const BACKEND_ORIGIN = (import.meta.env.VITE_API_URL || '').replace(/\/api\/?$/, '');

function resolveAssetUrl(url) {
  if (!url) return '';
  if (url.startsWith('http://') || url.startsWith('https://')) return url;
  return `${BACKEND_ORIGIN}${url}`;
}

export default function VideoDetailPage() {
  const { id } = useParams();
  const { theme } = useTheme();
  const isLight = theme === 'light';

  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [warning, setWarning] = useState('');
  const [activeTab, setActiveTab] = useState('scorecard'); // 'scorecard' | 'editor' | 'thumbnail'
  const [showPlayer, setShowPlayer] = useState(false);

  // Editable metadata form
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [tagsText, setTagsText] = useState('');
  const [activeLogId, setActiveLogId] = useState(null);

  // AI Optimizer & Thumbnail state
  const [aiResult, setAiResult] = useState(null);
  const [iterations, setIterations] = useState([]);
  const [competitors, setCompetitors] = useState([]);
  const [thumbRecommendation, setThumbRecommendation] = useState(null);
  const [selectedConceptIdx, setSelectedConceptIdx] = useState(0);
  const [generatedThumb, setGeneratedThumb] = useState(null);
  const [oneClickRunning, setOneClickRunning] = useState(false);
  const [generating, setGenerating] = useState(false);
  const [generatingThumb, setGeneratingThumb] = useState(false);
  const [applyingThumb, setApplyingThumb] = useState(false);
  const [applyingPart, setApplyingPart] = useState(null);
  const [applying, setApplying] = useState(false);
  const [uploadingThumb, setUploadingThumb] = useState(false);
  const [copiedPrompt, setCopiedPrompt] = useState(false);

  const loadDetail = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await api.getVideoDetail(id);
      setData(res);
      setTitle(res.video.title || '');
      setDescription(res.video.description || '');
      setTagsText(Array.isArray(res.video.tags) ? res.video.tags.join(', ') : '');
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    loadDetail();
  }, [loadDetail]);

  const handleOneClickFullFix = async () => {
    setOneClickRunning(true);
    setNotice('');
    setWarning('');
    try {
      const res = await api.oneClickFixVideo(id);
      setAiResult(res.optimization);
      setIterations(res.iterations || []);
      setCompetitors(res.competitorsResearched || []);
      setActiveLogId(res.logId);
      setThumbRecommendation(res.thumbnailRecommendation || null);
      if (res.video) {
        setTitle(res.video.title || '');
        setDescription(res.video.description || '');
        setTagsText(Array.isArray(res.video.tags) ? res.video.tags.join(', ') : '');
      }
      setNotice(res.message);
      await loadDetail();
    } catch (err) {
      setWarning(`Optimization failed: ${err.message}`);
    } finally {
      setOneClickRunning(false);
    }
  };

  const handleGenerateAi = async () => {
    setGenerating(true);
    setNotice('');
    setWarning('');
    try {
      const res = await api.generateAiOptimization(id);
      setAiResult(res.optimization);
      setCompetitors(res.competitorsResearched || []);
      setActiveLogId(res.logId);
      if (res.optimization?.titleOptions?.[0]?.title) {
        setTitle(res.optimization.titleOptions[0].title);
      }
      if (res.optimization?.seoDescription) {
        setDescription(res.optimization.seoDescription);
      }
      if (Array.isArray(res.optimization?.tags)) {
        setTagsText(res.optimization.tags.join(', '));
      }
      setNotice('AI draft generated. Review under Metadata or Thumbnail & Strategy tabs.');
    } catch (err) {
      setWarning(`Draft error: ${err.message}`);
    } finally {
      setGenerating(false);
    }
  };

  const handleGenerateThumbnail = async () => {
    setGeneratingThumb(true);
    setNotice('');
    setWarning('');
    try {
      const concept = aiResult?.thumbnailConcepts?.[selectedConceptIdx] || {};
      const res = await api.generateThumbnail(id, {
        textOverlay: concept.textOverlay,
        imageGenerationPrompt: concept.imageGenerationPrompt,
      });
      setGeneratedThumb(res.thumbnail || null);
      setNotice(res.message);
    } catch (err) {
      setWarning(`Thumbnail generation failed: ${err.message}`);
    } finally {
      setGeneratingThumb(false);
    }
  };

  const handleApplyGeneratedThumbnail = async () => {
    if (!generatedThumb?.publicUrl) return;
    setApplyingThumb(true);
    setNotice('');
    setWarning('');
    try {
      const res = await api.applyGeneratedThumbnail(id, generatedThumb.publicUrl);
      setNotice(res.message);
      await loadDetail();
    } catch (err) {
      setWarning(`Apply thumbnail failed: ${err.message}`);
    } finally {
      setApplyingThumb(false);
    }
  };

  const handleApplyPart = async (part, value) => {
    setApplyingPart(part);
    setNotice('');
    setWarning('');
    try {
      const payload = {};
      if (part === 'title') payload.title = value ?? title;
      if (part === 'description') payload.description = value ?? description;
      if (part === 'tags') {
        payload.tags = Array.isArray(value)
          ? value
          : tagsText
              .split(',')
              .map((t) => t.trim())
              .filter(Boolean);
      }
      await api.updateVideo(id, payload);
      setNotice(`Updated ${part.toUpperCase()} live on YouTube and recalculated SEO score!`);
      await loadDetail();
    } catch (err) {
      setWarning(`Update ${part} failed: ${err.message}`);
    } finally {
      setApplyingPart(null);
    }
  };

  const handleLoadSuggestion = (part, value) => {
    if (part === 'title') setTitle(value);
    if (part === 'description') setDescription(value);
    if (part === 'tags') setTagsText(value);
  };

  const handleApplyToYouTube = async () => {
    setApplying(true);
    setNotice('');
    setWarning('');
    try {
      const tagsArray = tagsText
        .split(',')
        .map((t) => t.trim())
        .filter(Boolean);
      const res = await api.applyAiOptimization(id, {
        title,
        description,
        tags: tagsArray,
        logId: activeLogId,
      });
      setNotice(res.message);
      await loadDetail();
    } catch (err) {
      setWarning(`Apply failed: ${err.message}`);
    } finally {
      setApplying(false);
    }
  };

  const handleThumbnailSwap = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingThumb(true);
    setNotice('');
    setWarning('');
    try {
      const res = await api.swapThumbnail(id, file);
      setNotice(res.message);
      await loadDetail();
    } catch (err) {
      setWarning(`Thumbnail upload failed: ${err.message}`);
    } finally {
      setUploadingThumb(false);
      e.target.value = '';
    }
  };

  if (loading) return <VideoDetailSkeleton />;
  if (error) {
    return (
      <div className="p-4 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-300 text-sm">
        {error}
      </div>
    );
  }

  const { video, seoScorecard, optimizationLogs } = data;
  const retentionData = Array.isArray(video.audienceWatchRatio)
    ? video.audienceWatchRatio.map((pt) => ({
        progress: `${Math.round(pt.elapsedVideoTimeRatio * 100)}%`,
        retention: Math.round(pt.audienceWatchRatio * 100),
      }))
    : [];

  const activeConcept = aiResult?.thumbnailConcepts?.[selectedConceptIdx];
  const savedPrompt = optimizationLogs?.find((l) => l.suggestedThumbnailPrompt)
    ?.suggestedThumbnailPrompt;
  const externalPrompt =
    activeConcept?.imageGenerationPrompt ||
    savedPrompt ||
    `Ultra high-contrast 16:9 YouTube thumbnail for "${video.title}", dramatic cinematic lighting, intense focal subject on right side, bold 2-3 word readable text on left, photorealistic, 8k, no watermark`;

  return (
    <div className="w-full max-w-[1680px] mx-auto space-y-5">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3 min-w-0">
          <Link
            to="/videos"
            className="p-2 rounded-lg bg-slate-900 border border-slate-800 hover:bg-slate-800 shrink-0"
          >
            <ArrowLeft className="w-4 h-4" />
          </Link>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-xl font-bold truncate">{video.title}</h2>
              <DiagnosisBadge status={video.diagnosisStatus} />
            </div>
            <a
              href={`https://youtube.com/watch?v=${video.videoId}`}
              target="_blank"
              rel="noreferrer"
              className="text-xs text-slate-400 hover:text-red-400 inline-flex items-center gap-1 mt-0.5"
            >
              youtube.com/watch?v={video.videoId} <ExternalLink className="w-3 h-3" />
            </a>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setShowPlayer((p) => !p)}
            className="inline-flex items-center gap-1.5 bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-200 text-xs font-medium px-3 py-2 rounded-lg"
          >
            {showPlayer ? <X className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5 text-red-400" />}
            {showPlayer ? 'Hide Player' : 'Watch Embed'}
          </button>

          <a
            href={`https://www.youtube.com/watch?v=${video.videoId}`}
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-1.5 bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-200 text-xs font-medium px-3 py-2 rounded-lg"
          >
            <ExternalLink className="w-3.5 h-3.5" />
            Open YouTube
          </a>

          <button
            onClick={handleGenerateAi}
            disabled={generating || oneClickRunning}
            className="inline-flex items-center gap-1.5 bg-slate-800 hover:bg-slate-700 border border-slate-700 disabled:opacity-50 text-slate-200 text-xs font-medium px-3.5 py-2 rounded-lg"
          >
            <Sparkles className={`w-3.5 h-3.5 ${generating ? 'animate-spin' : ''}`} />
            {generating ? 'Drafting...' : 'Draft Only'}
          </button>

          <button
            onClick={handleOneClickFullFix}
            disabled={oneClickRunning || generating}
            className="inline-flex items-center gap-1.5 bg-red-600 hover:bg-red-500 disabled:opacity-50 text-white text-xs font-semibold px-4 py-2 rounded-lg"
          >
            <Zap className={`w-3.5 h-3.5 ${oneClickRunning ? 'animate-pulse' : ''}`} />
            {oneClickRunning ? 'Optimizing to 95–100%...' : 'Optimize & Apply Live'}
          </button>
        </div>
      </div>

      {/* Embedded YouTube Player */}
      {showPlayer && (
        <div className="bg-slate-900 border border-slate-800 rounded-2xl overflow-hidden">
          <div className="aspect-video w-full bg-black">
            <iframe
              src={`https://www.youtube.com/embed/${video.videoId}?rel=0`}
              title={video.title}
              className="w-full h-full"
              allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
              allowFullScreen
            />
          </div>
        </div>
      )}

      {/* Compact Top KPIs */}
      <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
        <div className="bg-slate-900 border border-slate-800 rounded-xl p-3.5">
          <p className="text-[11px] text-slate-400">SEO Score</p>
          <p className="text-lg font-bold text-emerald-400">
            {seoScorecard?.overallScore ?? '—'}/100{' '}
            <span className="text-xs font-semibold text-slate-400">({seoScorecard?.grade})</span>
          </p>
        </div>
        <div className="bg-slate-900 border border-slate-800 rounded-xl p-3.5">
          <p className="text-[11px] text-slate-400">Views</p>
          <p className="text-lg font-bold">{Number(video.viewCount || 0).toLocaleString()}</p>
        </div>
        <div className="bg-slate-900 border border-slate-800 rounded-xl p-3.5">
          <p className="text-[11px] text-slate-400">Avg View % (APV)</p>
          <p className="text-lg font-bold">{Number(video.averageViewPercentage || 0).toFixed(1)}%</p>
        </div>
        <div className="bg-slate-900 border border-slate-800 rounded-xl p-3.5">
          <p className="text-[11px] text-slate-400">CTR</p>
          <p className="text-lg font-bold">
            {video.ctr !== null && video.ctr !== undefined ? `${video.ctr}%` : 'Pending'}
          </p>
        </div>
        <div className="bg-slate-900 border border-slate-800 rounded-xl p-3.5">
          <p className="text-[11px] text-slate-400">Subs Gained</p>
          <p className="text-lg font-bold text-emerald-400">+{video.subscribersGained || 0}</p>
        </div>
      </div>

      {notice && (
        <div className="p-3.5 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-xs text-emerald-300 flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          {notice}
        </div>
      )}

      {warning && (
        <div className="p-3.5 rounded-xl bg-amber-500/10 border border-amber-500/30 text-xs text-amber-300">
          {warning}
        </div>
      )}

      {/* Clean 3-Tab Switcher */}
      <div className="flex items-center gap-1 border-b border-slate-800">
        {[
          { key: 'scorecard', label: 'SEO Scorecard & Retention' },
          { key: 'editor', label: 'Live Metadata & History' },
          { key: 'thumbnail', label: 'Thumbnail Studio & AI Strategy' },
        ].map((tab) => (
          <button
            key={tab.key}
            type="button"
            onClick={() => setActiveTab(tab.key)}
            className={`px-4 py-2.5 text-xs font-semibold border-b-2 transition-colors ${
              activeTab === tab.key
                ? 'border-red-600 text-slate-100'
                : 'border-transparent text-slate-400 hover:text-slate-200'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* TAB 1: SEO Scorecard, Diagnosis & Retention */}
      {activeTab === 'scorecard' && (
        <div className="space-y-5">
          {iterations.length > 0 && (
            <div className="bg-slate-900 border border-slate-800 rounded-xl p-3.5 flex flex-wrap items-center gap-2 text-xs">
              <span className="font-semibold text-emerald-400">Optimization Passes:</span>
              {iterations.map((it) => (
                <span
                  key={it.pass}
                  className="px-2.5 py-1 rounded-lg bg-slate-950/70 border border-slate-800"
                >
                  Pass {it.pass}: <strong>{it.seoScore}/100 ({it.grade})</strong> ·{' '}
                  {it.deadKeywordsCount} dead
                </span>
              ))}
            </div>
          )}

          <VideoSeoScorecard
            videoId={id}
            scorecard={seoScorecard}
            onApplyPart={handleApplyPart}
            onLoadSuggestion={handleLoadSuggestion}
            onRefreshVideo={loadDetail}
            onAutoFixAll={handleOneClickFullFix}
            autoFixingAll={oneClickRunning}
          />

          <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 space-y-4">
            <div>
              <h3 className="text-sm font-bold mb-1.5">Root-Cause Diagnosis</h3>
              <p className="text-sm text-slate-300 leading-relaxed bg-slate-950/70 p-4 rounded-xl border border-slate-800">
                {video.diagnosisSummary || 'Run diagnostics to generate root-cause analysis.'}
              </p>
            </div>

            {retentionData.length > 0 && (
              <div>
                <h4 className="text-xs font-semibold text-slate-400 uppercase mb-2">
                  Audience Retention Curve
                </h4>
                <div className="h-48">
                  <ResponsiveContainer width="100%" height="100%">
                    <AreaChart data={retentionData}>
                      <CartesianGrid strokeDasharray="3 3" stroke={isLight ? '#e2e8f0' : '#1e293b'} />
                      <XAxis
                        dataKey="progress"
                        tick={{ fill: isLight ? '#475569' : '#94a3b8', fontSize: 11 }}
                      />
                      <YAxis
                        tick={{ fill: isLight ? '#475569' : '#94a3b8', fontSize: 11 }}
                        unit="%"
                      />
                      <Tooltip
                        contentStyle={{
                          backgroundColor: isLight ? '#ffffff' : '#0f172a',
                          borderColor: isLight ? '#cbd5e1' : '#334155',
                          color: isLight ? '#0f172a' : '#f8fafc',
                          borderRadius: 10,
                        }}
                      />
                      <Area
                        type="monotone"
                        dataKey="retention"
                        stroke="#dc2626"
                        fill="#dc2626"
                        fillOpacity={0.14}
                      />
                    </AreaChart>
                  </ResponsiveContainer>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 2: Per-Part Live Metadata Editor & History */}
      {activeTab === 'editor' && (
        <div className="space-y-5">
          <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h3 className="text-sm font-bold">Live YouTube Metadata Editor</h3>
              <button
                onClick={handleApplyToYouTube}
                disabled={applying}
                className="inline-flex items-center gap-1.5 bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white text-xs font-semibold px-4 py-2 rounded-lg"
              >
                <CheckCircle2 className="w-4 h-4" />
                {applying ? 'Saving All...' : 'Save All Edits to YouTube'}
              </button>
            </div>

            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="text-xs text-slate-400">
                  Video Title ({title.length}/68 optimal chars)
                </label>
                <button
                  type="button"
                  onClick={() => handleApplyPart('title')}
                  disabled={applyingPart !== null}
                  className="text-xs font-medium text-emerald-400 hover:underline disabled:opacity-50"
                >
                  {applyingPart === 'title' ? 'Updating...' : 'Update Title Only'}
                </button>
              </div>
              <input
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3.5 py-2.5 text-sm"
              />
              {/* Live yt-package Truncation Preview */}
              <div className="mt-1.5 flex flex-wrap items-center justify-between gap-2 text-[11px]">
                <div className="flex flex-wrap items-center gap-2 text-slate-400">
                  <span className={title.length > 60 ? 'text-amber-400 font-semibold' : 'text-emerald-400 font-semibold'}>
                    {title.length}/60 desktop
                  </span>
                  <span>·</span>
                  <span>
                    Mobile cut (40ch): &ldquo;{title.length > 40 ? `${title.slice(0, 40).trimEnd()}...` : title}&rdquo;
                  </span>
                </div>
                <Link
                  to={`/yt-skills?tab=package&videoId=${encodeURIComponent(id || '')}`}
                  className="font-semibold text-indigo-400 hover:underline whitespace-nowrap"
                >
                  Open YT Package Lab →
                </Link>
              </div>
            </div>

            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="text-xs text-slate-400">
                  SEO Description ({description.length} chars)
                </label>
                <button
                  type="button"
                  onClick={() => handleApplyPart('description')}
                  disabled={applyingPart !== null}
                  className="text-xs font-medium text-sky-400 hover:underline disabled:opacity-50"
                >
                  {applyingPart === 'description' ? 'Updating...' : 'Update Description Only'}
                </button>
              </div>
              <textarea
                rows={8}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3.5 py-2.5 text-sm font-mono"
              />
            </div>

            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="text-xs text-slate-400">
                  Tags / Keywords ({tagsText.length}/500 chars)
                </label>
                <button
                  type="button"
                  onClick={() => handleApplyPart('tags')}
                  disabled={applyingPart !== null}
                  className="text-xs font-medium text-purple-400 hover:underline disabled:opacity-50"
                >
                  {applyingPart === 'tags' ? 'Updating...' : 'Update Tags Only'}
                </button>
              </div>
              <input
                type="text"
                value={tagsText}
                onChange={(e) => setTagsText(e.target.value)}
                className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3.5 py-2.5 text-sm"
              />
            </div>
          </div>

          <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5">
            <h3 className="text-sm font-bold flex items-center gap-2 mb-3">
              <History className="w-4 h-4 text-slate-400" />
              Optimization Log History
            </h3>
            {optimizationLogs?.length === 0 ? (
              <p className="text-xs text-slate-400">No optimizations logged yet.</p>
            ) : (
              <div className="space-y-2">
                {optimizationLogs.map((log) => (
                  <div
                    key={log.id}
                    className="p-3 rounded-xl bg-slate-950/60 border border-slate-800 text-xs flex flex-wrap justify-between gap-2"
                  >
                    <div>
                      <p className="text-slate-400 line-through">{log.oldTitle}</p>
                      <p className="font-medium mt-0.5">{log.newTitle}</p>
                    </div>
                    <div className="text-right">
                      <span
                        className={`px-2 py-0.5 rounded-full text-[10px] font-semibold ${
                          log.appliedToYouTube
                            ? 'bg-emerald-500/15 text-emerald-300'
                            : 'bg-slate-800 text-slate-400'
                        }`}
                      >
                        {log.appliedToYouTube ? 'Applied Live' : 'Draft'}
                      </span>
                      <p className="text-[11px] text-slate-500 mt-1">
                        {new Date(log.appliedAt || log.createdAt).toLocaleString()}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 3: Thumbnail Studio & AI Research */}
      {activeTab === 'thumbnail' && (
        <div className="grid grid-cols-1 lg:grid-cols-5 gap-6">
          <div className="lg:col-span-2 bg-slate-900 border border-slate-800 rounded-2xl p-5 space-y-4">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-sm font-bold">Thumbnail Studio</h3>
              {(thumbRecommendation?.shouldChangeThumbnail ||
                ['PACKAGING_ISSUE', 'BOTH_OFF', 'STUCK_LOW_IMPRESSIONS'].includes(
                  video.diagnosisStatus
                )) && (
                <span className="text-[10px] font-bold uppercase px-2 py-0.5 rounded-full bg-amber-500/15 text-amber-300 border border-amber-500/30">
                  Change Recommended
                </span>
              )}
            </div>

            {generatedThumb?.publicUrl ? (
              <div className="space-y-2">
                <img
                  src={resolveAssetUrl(generatedThumb.publicUrl)}
                  alt="Generated Thumbnail Preview"
                  className="w-full aspect-video object-cover rounded-xl border-2 border-emerald-500/60"
                />
                <p className="text-[11px] text-emerald-400">{generatedThumb.note}</p>
                <button
                  type="button"
                  onClick={handleApplyGeneratedThumbnail}
                  disabled={applyingThumb}
                  className="w-full flex items-center justify-center gap-2 bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white text-xs font-semibold py-2 rounded-lg"
                >
                  <CheckCircle2 className="w-4 h-4" />
                  {applyingThumb ? 'Applying to YouTube...' : 'Apply Thumbnail to YouTube'}
                </button>
              </div>
            ) : video.thumbnailUrl ? (
              <img
                src={video.thumbnailUrl}
                alt={video.title}
                className="w-full aspect-video object-cover rounded-xl border border-slate-700"
              />
            ) : null}

            {/* Copyable AI Prompt */}
            <div className="p-3 rounded-xl bg-slate-950/70 border border-slate-800 space-y-1.5">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-semibold text-slate-300">
                  16:9 Thumbnail Prompt (Copy for Any Tool)
                </span>
                <button
                  type="button"
                  onClick={async () => {
                    await navigator.clipboard.writeText(externalPrompt);
                    setCopiedPrompt(true);
                    setTimeout(() => setCopiedPrompt(false), 2000);
                  }}
                  className="inline-flex items-center gap-1 text-[11px] font-medium bg-slate-800 hover:bg-slate-700 px-2 py-1 rounded-lg"
                >
                  {copiedPrompt ? <Check className="w-3 h-3 text-emerald-400" /> : <Copy className="w-3 h-3" />}
                  {copiedPrompt ? 'Copied' : 'Copy'}
                </button>
              </div>
              <p className="text-[11px] font-mono text-slate-400 leading-relaxed">
                {externalPrompt}
              </p>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={handleGenerateThumbnail}
                disabled={generatingThumb}
                className="btn-primary-ink flex items-center justify-center gap-1.5 disabled:opacity-50 text-xs font-semibold py-2.5 rounded-lg"
              >
                <Sparkles className={`w-3.5 h-3.5 ${generatingThumb ? 'animate-spin' : ''}`} />
                {generatingThumb ? 'Generating...' : generatedThumb ? 'Regenerate' : 'Generate AI'}
              </button>

              <label className="cursor-pointer flex items-center justify-center gap-1.5 bg-slate-800 hover:bg-slate-700 border border-slate-700 text-xs font-medium py-2.5 rounded-lg">
                <ImageIcon className="w-3.5 h-3.5" />
                {uploadingThumb ? 'Uploading...' : 'Upload File'}
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  onChange={handleThumbnailSwap}
                  className="hidden"
                />
              </label>
            </div>
          </div>

          <div className="lg:col-span-3 space-y-4">
            {competitors.length > 0 && (
              <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 space-y-2.5 text-xs">
                <h3 className="text-sm font-bold flex items-center gap-2">
                  <SearchCheck className="w-4 h-4 text-sky-400" />
                  Live Competing YouTube Videos Researched
                </h3>
                <div className="space-y-2">
                  {competitors.slice(0, 5).map((c) => (
                    <a
                      key={c.videoId}
                      href={`https://youtube.com/watch?v=${c.videoId}`}
                      target="_blank"
                      rel="noreferrer"
                      className="p-2.5 rounded-xl bg-slate-950/70 border border-slate-800 hover:border-slate-600 flex items-center justify-between gap-2"
                    >
                      <span className="line-clamp-1 font-medium">{c.title}</span>
                      <span className="text-emerald-400 font-semibold shrink-0">
                        {Number(c.views || 0).toLocaleString()} views
                      </span>
                    </a>
                  ))}
                </div>
              </div>
            )}

            {aiResult ? (
              <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 space-y-4 text-xs">
                <div>
                  <h3 className="text-sm font-bold mb-2">3 High-CTR Title Options</h3>
                  <div className="space-y-2">
                    {(aiResult.titleOptions || []).map((opt, idx) => (
                      <button
                        key={idx}
                        type="button"
                        onClick={() => {
                          setTitle(opt.title);
                          setActiveTab('editor');
                        }}
                        className="w-full text-left p-3 rounded-xl bg-slate-950/70 border border-slate-800 hover:border-slate-600"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-semibold text-sm">{opt.title}</span>
                          <span className="text-emerald-400 shrink-0">{opt.estimatedCtrLift}</span>
                        </div>
                        <p className="text-slate-400 mt-0.5">{opt.angle}</p>
                      </button>
                    ))}
                  </div>
                </div>

                {aiResult.thumbnailConcepts?.length > 0 && (
                  <div>
                    <h4 className="font-bold uppercase text-slate-400 mb-2">
                      Thumbnail Concepts (Click to Select for Prompt/Generator)
                    </h4>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      {aiResult.thumbnailConcepts.map((c, idx) => (
                        <div
                          key={idx}
                          onClick={() => setSelectedConceptIdx(idx)}
                          className={`cursor-pointer p-3 rounded-xl border space-y-1 ${
                            selectedConceptIdx === idx
                              ? 'bg-amber-500/10 border-amber-500/50'
                              : 'bg-slate-950/70 border-slate-800'
                          }`}
                        >
                          <div className="flex items-center justify-between">
                            <span className="font-bold">{c.conceptName}</span>
                            <span className="text-[10px] font-bold bg-amber-500/15 text-amber-300 px-1.5 py-0.5 rounded">
                              {c.textOverlay}
                            </span>
                          </div>
                          <p className="text-slate-400">{c.visualComposition}</p>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {aiResult.pinnedCommentSuggestion && (
                  <div className="p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/20 flex items-start gap-2">
                    <MessageSquarePlus className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                    <div>
                      <span className="font-semibold text-emerald-400">Pinned Comment: </span>
                      <span>{aiResult.pinnedCommentSuggestion}</span>
                    </div>
                  </div>
                )}
              </div>
            ) : (
              <div className="bg-slate-900 border border-slate-800 rounded-2xl p-8 text-center space-y-3">
                <p className="text-sm text-slate-400">
                  Click <strong>Draft Only</strong> or <strong>Optimize &amp; Apply Live</strong> to
                  load competitor research, title options &amp; thumbnail concepts here.
                </p>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
