import { useEffect, useState, useCallback } from 'react';
import {
  Images,
  Film,
  Image as ImageIcon,
  Search,
  RefreshCw,
  Download,
  Trash2,
  Copy,
  Check,
  Play,
  X,
  HardDrive,
  Sparkles,
  Scissors,
  LayoutTemplate,
  UploadCloud,
  CheckCircle2,
  ExternalLink,
  Youtube,
  Instagram,
  Facebook,
  Music2,
  Loader2,
  Wand2,
} from 'lucide-react';
import { api } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { usePlatform } from '../context/PlatformContext';
import { useTheme } from '../context/ThemeContext';

const BACKEND_ORIGIN = (import.meta.env.VITE_API_URL || '').replace(/\/api\/?$/, '');
const resolveUrl = (url) => (!url ? '' : url.startsWith('http') ? url : `${BACKEND_ORIGIN}${url}`);

const FILTER_TABS = [
  { id: 'ALL', label: 'All Media' },
  { id: 'MOTION_VIDEO', label: 'AI Motion Videos' },
  { id: 'SHORT_CLIP', label: 'Shorts & Clips' },
  { id: 'THUMBNAIL', label: 'Thumbnails' },
  { id: 'BANNER', label: 'Banners' },
  { id: 'UPLOADED_IMAGE', label: 'Uploaded Images' },
];

const CATEGORY_BADGE = {
  MOTION_VIDEO: { label: 'Motion Video', cls: 'bg-emerald-500/15 text-emerald-400 border-emerald-500/30' },
  SHORT_CLIP: { label: 'Short / Clip', cls: 'bg-rose-500/15 text-rose-400 border-rose-500/30' },
  VIDEO: { label: 'Video', cls: 'bg-sky-500/15 text-sky-400 border-sky-500/30' },
  THUMBNAIL: { label: 'Thumbnail', cls: 'bg-amber-500/15 text-amber-400 border-amber-500/30' },
  BANNER: { label: 'Banner', cls: 'bg-indigo-500/15 text-indigo-400 border-indigo-500/30' },
  UPLOADED_IMAGE: { label: 'Uploaded Image', cls: 'bg-slate-700/60 text-slate-200 border-slate-600' },
};

export default function MediaGalleryPage() {
  const { activeAccountId, activeAccount } = useAuth();
  const { socialAccounts = [] } = usePlatform();
  const { theme } = useTheme();
  const isDark = theme === 'dark';
  const [category, setCategory] = useState('ALL');
  const [query, setQuery] = useState('');
  const [items, setItems] = useState([]);
  const [stats, setStats] = useState({
    totalFiles: 0,
    videos: 0,
    motionVideos: 0,
    shorts: 0,
    thumbnails: 0,
    banners: 0,
    images: 0,
    totalSizeMB: 0,
  });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [previewItem, setPreviewItem] = useState(null);
  const [copiedId, setCopiedId] = useState('');
  const [deletingPath, setDeletingPath] = useState('');

  // Publish modal state (YouTube + Instagram + Facebook + TikTok)
  const [pubPlatform, setPubPlatform] = useState('YOUTUBE');
  const [pubTitle, setPubTitle] = useState('');
  const [pubDesc, setPubDesc] = useState('');
  const [pubTags, setPubTags] = useState('');
  const [pubPrivacy, setPubPrivacy] = useState('public');
  const [pubSocialId, setPubSocialId] = useState('');
  const [pubConfirmed, setPubConfirmed] = useState(false);
  const [pubBusy, setPubBusy] = useState(false);
  const [pubProgress, setPubProgress] = useState(0);
  const [pubStageText, setPubStageText] = useState('');
  const [pubResult, setPubResult] = useState(null);
  const [pubProcessing, setPubProcessing] = useState(null);
  const [pubError, setPubError] = useState('');
  const [seoBusy, setSeoBusy] = useState(false);
  const [seoSuggestions, setSeoSuggestions] = useState(null);

  const openPreview = (item) => {
    setPreviewItem(item);
    setPubPlatform('YOUTUBE');
    setPubTitle(item.title || item.fileName || '');
    setPubDesc(item.description || '');
    setPubTags(
      Array.isArray(item.tags) && item.tags.length > 0
        ? item.tags.join(', ')
        : item.skill
          ? `${item.skill}, shorts, viral`
          : 'shorts, viral'
    );
    setPubPrivacy('public');
    setPubConfirmed(false);
    setPubBusy(false);
    setPubProgress(0);
    setPubStageText('');
    setPubResult(null);
    setPubProcessing(null);
    setPubError('');
    setSeoSuggestions(null);
    if (socialAccounts.length > 0 && !pubSocialId) {
      setPubSocialId(socialAccounts[0].id);
    }
  };

  // Live poll YouTube processingDetails right after upload
  useEffect(() => {
    const ytVid = pubResult?.youtubeVideoId;
    if (!activeAccountId || !ytVid) return;
    let cancelled = false;
    let timer = null;
    const poll = async () => {
      try {
        const st = await api.getShortProcessingStatus(activeAccountId, ytVid);
        if (cancelled) return;
        setPubProcessing(st);
        if (!st.ready && !st.failed) {
          timer = setTimeout(poll, 5000);
        }
      } catch {
        if (!cancelled) timer = setTimeout(poll, 7000);
      }
    };
    poll();
    return () => {
      cancelled = true;
      if (timer) clearTimeout(timer);
    };
  }, [activeAccountId, pubResult?.youtubeVideoId]);

  const handleGenerateSeoSuggestions = async () => {
    if (!previewItem) return;
    setSeoBusy(true);
    setPubError('');
    try {
      const res = await api.generateMediaSeo({
        title: pubTitle || previewItem.title || previewItem.fileName,
        description: pubDesc || previewItem.description || '',
        platform: pubPlatform,
        skill: previewItem.skill || '',
      });
      setSeoSuggestions(res);
    } catch (err) {
      setPubError(err.message);
    } finally {
      setSeoBusy(false);
    }
  };

  const handlePublishFromGallery = async (e) => {
    e.preventDefault();
    if (!previewItem || !pubConfirmed) return;
    setPubBusy(true);
    setPubError('');
    setPubResult(null);
    setPubProcessing(null);
    setPubProgress(18);
    setPubStageText(
      pubPlatform === 'YOUTUBE'
        ? 'Uploading video stream to YouTube...'
        : `Saving video draft to ${pubPlatform}...`
    );

    const ticker = setInterval(() => {
      setPubProgress((p) => (p < 82 ? p + 9 : p));
    }, 900);

    try {
      if (pubPlatform === 'YOUTUBE') {
        if (!activeAccountId) throw new Error('No active YouTube channel connected.');
        const res = await api.approveAndUploadShort({
          youtubeAccountId: activeAccountId,
          fileName: previewItem.fileName,
          title: pubTitle,
          description: pubDesc || pubTitle,
          tags: pubTags
            .split(',')
            .map((t) => t.trim())
            .filter(Boolean),
          privacyStatus: pubPrivacy,
          userConfirmed: true,
        });
        setPubProgress(100);
        setPubStageText('Uploaded! Waiting for YouTube HD processing...');
        setPubResult({
          message: res.message || 'Uploaded live to YouTube!',
          url: res.youtubeShortsUrl || res.youtubeUrl || null,
          youtubeVideoId: res.youtubeVideoId || null,
        });
      } else {
        const targetSocial = socialAccounts.find((a) => a.platform === pubPlatform && a.id === pubSocialId)
          || socialAccounts.find((a) => a.platform === pubPlatform);
        if (!targetSocial) throw new Error(`No ${pubPlatform} account connected yet.`);
        await api.createCrossPost({
          accountIds: [targetSocial.id],
          caption: pubDesc || pubTitle,
          mediaUrl: resolveUrl(previewItem.url),
          mediaType: pubPlatform === 'TIKTOK' ? 'VIDEO' : 'REEL',
          publishNow: false,
        });
        setPubProgress(100);
        setPubStageText('Draft saved!');
        setPubResult({
          message: `Saved draft to ${targetSocial.accountName} (${pubPlatform})!`,
          url: null,
        });
      }
    } catch (err) {
      setPubError(err.message);
      setPubProgress(0);
      setPubStageText('');
    } finally {
      clearInterval(ticker);
      setPubBusy(false);
    }
  };

  const loadMedia = useCallback(async (cat = category, q = query) => {
    setLoading(true);
    setError('');
    try {
      const res = await api.listMedia({ category: cat, q });
      setItems(Array.isArray(res.items) ? res.items : []);
      if (res.stats) setStats(res.stats);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [category, query]);

  useEffect(() => {
    loadMedia(category, query);
  }, [category]);

  const handleSearch = (e) => {
    e.preventDefault();
    loadMedia(category, query);
  };

  const handleCopyUrl = async (item) => {
    const fullUrl = resolveUrl(item.url);
    await navigator.clipboard.writeText(fullUrl);
    setCopiedId(item.id);
    setTimeout(() => setCopiedId(''), 1800);
  };

  const handleDelete = async (item) => {
    if (!window.confirm(`Delete "${item.fileName}" permanently from disk?`)) return;
    setDeletingPath(item.relPath);
    setError('');
    try {
      await api.deleteMedia(item.relPath);
      if (previewItem?.relPath === item.relPath) setPreviewItem(null);
      await loadMedia(category, query);
    } catch (err) {
      setError(err.message);
    } finally {
      setDeletingPath('');
    }
  };

  return (
    <div className="w-full max-w-[1680px] mx-auto space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold tracking-tight flex items-center gap-2.5">
            <Images className="w-6 h-6 text-emerald-400" />
            Media Gallery
          </h2>
          <p className="text-sm text-slate-400 mt-0.5">
            All generated AI motion videos, clipped Shorts, thumbnails, banners &amp; uploaded brand assets in one place
          </p>
        </div>

        <button
          type="button"
          onClick={() => loadMedia(category, query)}
          disabled={loading}
          className="inline-flex items-center gap-1.5 bg-slate-900 hover:bg-slate-800 border border-slate-700 text-xs font-semibold px-3.5 py-2 rounded-xl"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
          Refresh Library
        </button>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
        {[
          { label: 'Total Files', value: stats.totalFiles, icon: HardDrive, accent: 'text-slate-200' },
          { label: 'AI Motion Videos', value: stats.motionVideos, icon: Sparkles, accent: 'text-emerald-400' },
          { label: 'Shorts & Clips', value: stats.shorts, icon: Scissors, accent: 'text-rose-400' },
          { label: 'Thumbnails', value: stats.thumbnails, icon: ImageIcon, accent: 'text-amber-400' },
          { label: 'Banners', value: stats.banners, icon: LayoutTemplate, accent: 'text-indigo-400' },
          { label: 'Storage Used', value: `${stats.totalSizeMB} MB`, icon: Film, accent: 'text-cyan-400' },
        ].map((card) => {
          const Icon = card.icon;
          return (
            <div
              key={card.label}
              className="bg-slate-900 border border-slate-800 rounded-2xl p-4 space-y-1"
            >
              <div className="flex items-center justify-between text-[11px] text-slate-400">
                <span>{card.label}</span>
                <Icon className={`w-3.5 h-3.5 ${card.accent}`} />
              </div>
              <p className={`text-xl font-bold tabular-nums ${card.accent}`}>{card.value}</p>
            </div>
          );
        })}
      </div>

      {/* Filters & Search */}
      <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-1.5">
          {FILTER_TABS.map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setCategory(tab.id)}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                category === tab.id
                  ? 'bg-emerald-600 text-white'
                  : 'bg-slate-950 text-slate-400 hover:text-slate-200 border border-slate-800'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <form onSubmit={handleSearch} className="flex items-center gap-2">
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search filename, title, skill..."
              className="bg-slate-950 border border-slate-700 rounded-xl pl-8 pr-3 py-1.5 text-xs w-56 focus:outline-none focus:border-emerald-500"
            />
          </div>
          <button
            type="submit"
            className="bg-slate-800 hover:bg-slate-700 text-xs font-semibold px-3 py-1.5 rounded-xl border border-slate-700"
          >
            Search
          </button>
        </form>
      </div>

      {error && (
        <div className="p-3.5 rounded-xl bg-rose-500/10 border border-rose-500/30 text-xs text-rose-300">
          {error}
        </div>
      )}

      {/* Gallery Grid */}
      {loading && items.length === 0 ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
          {[0, 1, 2, 3, 4, 5, 6, 7].map((i) => (
            <div
              key={i}
              className="bg-slate-900 border border-slate-800 rounded-2xl p-3 space-y-3 animate-pulse"
            >
              <div className="aspect-video bg-slate-800 rounded-xl" />
              <div className="h-4 w-3/4 bg-slate-800 rounded" />
              <div className="h-3 w-1/2 bg-slate-800/70 rounded" />
            </div>
          ))}
        </div>
      ) : items.length === 0 ? (
        <div className="bg-slate-900 border border-slate-800 rounded-2xl py-20 text-center text-sm text-slate-400">
          No media files match this filter yet.
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
          {items.map((item) => {
            const badge = CATEGORY_BADGE[item.category] || {
              label: item.category,
              cls: 'bg-slate-800 text-slate-300 border-slate-700',
            };
            const isVideo = item.kind === 'VIDEO';
            return (
              <div
                key={item.id}
                className="group bg-slate-900 border border-slate-800 hover:border-slate-700 rounded-2xl overflow-hidden flex flex-col transition-all"
              >
                {/* Visual Preview Thumbnail */}
                <button
                  type="button"
                  onClick={() => openPreview(item)}
                  className="relative aspect-video bg-slate-950 overflow-hidden flex items-center justify-center cursor-pointer"
                >
                  {isVideo ? (
                    item.posterUrl ? (
                      <img
                        src={resolveUrl(item.posterUrl)}
                        alt={item.title}
                        className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                      />
                    ) : (
                      <video
                        src={resolveUrl(item.url)}
                        preload="metadata"
                        muted
                        className="w-full h-full object-cover"
                      />
                    )
                  ) : (
                    <img
                      src={resolveUrl(item.url)}
                      alt={item.title}
                      className="w-full h-full object-contain p-2 bg-slate-950 group-hover:scale-105 transition-transform duration-300"
                    />
                  )}

                  {isVideo && (
                    <div className="absolute inset-0 bg-black/25 group-hover:bg-black/40 flex items-center justify-center transition-colors">
                      <div className="w-11 h-11 rounded-full bg-black/70 border border-white/25 flex items-center justify-center">
                        <Play className="w-5 h-5 text-white fill-white ml-0.5" />
                      </div>
                    </div>
                  )}

                  <span
                    className={`absolute top-2 left-2 text-[10px] font-bold px-2 py-0.5 rounded-full border backdrop-blur-sm ${badge.cls}`}
                  >
                    {badge.label}
                  </span>
                  <span className="absolute bottom-2 right-2 text-[10px] font-mono font-bold px-1.5 py-0.5 rounded bg-black/75 text-white">
                    {item.ext} · {item.sizeMB} MB
                  </span>
                </button>

                {/* Meta + Actions */}
                <div className="p-3.5 flex-1 flex flex-col justify-between gap-2.5">
                  <div className="space-y-1">
                    <p
                      className="text-xs font-bold text-slate-100 line-clamp-2 leading-snug"
                      title={item.title}
                    >
                      {item.title}
                    </p>
                    <div className="flex flex-wrap items-center gap-1.5 text-[10px] text-slate-400">
                      {item.skill && (
                        <span className="px-1.5 py-0.5 rounded bg-slate-950 border border-slate-800 text-cyan-400">
                          {item.skill}
                        </span>
                      )}
                      {item.resolution && <span>{item.resolution}</span>}
                      {item.durationSeconds && <span>{item.durationSeconds}s</span>}
                      <span>{new Date(item.updatedAt).toLocaleDateString()}</span>
                    </div>
                  </div>

                  <div className="flex items-center justify-between gap-1.5 pt-2 border-t border-slate-800/80">
                    <button
                      type="button"
                      onClick={() => handleCopyUrl(item)}
                      className="inline-flex items-center gap-1 text-[11px] px-2.5 py-1.5 rounded-lg bg-slate-950 hover:bg-slate-800 border border-slate-800 text-slate-300 font-medium"
                    >
                      {copiedId === item.id ? (
                        <>
                          <Check className="w-3 h-3 text-emerald-400" /> Copied
                        </>
                      ) : (
                        <>
                          <Copy className="w-3 h-3" /> URL
                        </>
                      )}
                    </button>

                    <div className="flex items-center gap-1">
                      <a
                        href={resolveUrl(item.url)}
                        download={item.fileName}
                        className="inline-flex items-center gap-1 text-[11px] px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-100 font-medium"
                        title="Download"
                      >
                        <Download className="w-3 h-3" />
                      </a>
                      <button
                        type="button"
                        disabled={deletingPath === item.relPath}
                        onClick={() => handleDelete(item)}
                        className="inline-flex items-center gap-1 text-[11px] px-2.5 py-1.5 rounded-lg bg-rose-500/10 hover:bg-rose-500/20 text-rose-400 border border-rose-500/20 disabled:opacity-50"
                        title="Delete file"
                      >
                        <Trash2 className="w-3 h-3" />
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Lightbox / Video Player + Multi-Platform Publish Modal */}
      {previewItem && (
        <div
          className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setPreviewItem(null)}
        >
          <div
            className="rounded-2xl max-w-5xl w-full max-h-[92vh] overflow-y-auto shadow-2xl border"
            style={{
              backgroundColor: isDark ? '#0f172a' : '#ffffff',
              borderColor: isDark ? '#334155' : '#e2e8f0',
              color: isDark ? '#f1f5f9' : '#0f172a',
            }}
            onClick={(e) => e.stopPropagation()}
          >
            <div
              className="flex items-center justify-between gap-3 px-5 py-3.5 border-b sticky top-0 z-10"
              style={{
                backgroundColor: isDark ? '#0f172a' : '#ffffff',
                borderColor: isDark ? '#1e293b' : '#e2e8f0',
              }}
            >
              <div className="min-w-0">
                <p
                  className="text-sm font-bold truncate"
                  style={{ color: isDark ? '#f8fafc' : '#0f172a' }}
                >
                  {previewItem.title}
                </p>
                <p
                  className="text-[11px] font-mono truncate"
                  style={{ color: isDark ? '#94a3b8' : '#64748b' }}
                >
                  {previewItem.relPath} · {previewItem.sizeMB} MB
                </p>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <a
                  href={resolveUrl(previewItem.url)}
                  download={previewItem.fileName}
                  className="inline-flex items-center gap-1.5 text-xs font-semibold px-3.5 py-1.5 rounded-lg border transition-colors"
                  style={{
                    backgroundColor: isDark ? '#1e293b' : '#f1f5f9',
                    borderColor: isDark ? '#334155' : '#cbd5e1',
                    color: isDark ? '#f8fafc' : '#0f172a',
                  }}
                >
                  <Download className="w-3.5 h-3.5" />
                  Download
                </a>
                <button
                  type="button"
                  onClick={() => setPreviewItem(null)}
                  className="p-1.5 rounded-lg border cursor-pointer transition-colors"
                  style={{
                    backgroundColor: isDark ? '#1e293b' : '#f1f5f9',
                    borderColor: isDark ? '#334155' : '#cbd5e1',
                    color: isDark ? '#e2e8f0' : '#334155',
                  }}
                  aria-label="Close modal"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            {previewItem.kind === 'VIDEO' ? (
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 p-5">
                <div
                  className="lg:col-span-6 bg-black rounded-xl overflow-hidden flex items-center justify-center border"
                  style={{ borderColor: isDark ? '#1e293b' : '#cbd5e1' }}
                >
                  <video
                    src={resolveUrl(previewItem.url)}
                    controls
                    autoPlay
                    className="max-h-[65vh] w-auto rounded-lg"
                  />
                </div>

                <form onSubmit={handlePublishFromGallery} className="lg:col-span-6 space-y-3.5 text-xs">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h3
                      className="text-sm font-bold flex items-center gap-2"
                      style={{ color: isDark ? '#f8fafc' : '#0f172a' }}
                    >
                      <UploadCloud className="w-4 h-4 text-emerald-500" />
                      Publish to Platform
                    </h3>
                    <button
                      type="button"
                      disabled={seoBusy}
                      onClick={handleGenerateSeoSuggestions}
                      className="inline-flex items-center gap-1.5 text-[11px] font-semibold px-3 py-1.5 rounded-lg border disabled:opacity-50 cursor-pointer transition-colors"
                      style={{
                        backgroundColor: isDark ? 'rgba(16,185,129,0.16)' : '#ecfdf5',
                        borderColor: isDark ? 'rgba(16,185,129,0.45)' : '#6ee7b7',
                        color: isDark ? '#6ee7b7' : '#047857',
                      }}
                    >
                      {seoBusy ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      ) : (
                        <Wand2 className="w-3.5 h-3.5" />
                      )}
                      {seoBusy ? 'Generating SEO...' : 'Generate High-SEO Options'}
                    </button>
                  </div>

                  {/* Clickable AI High-SEO Title / Description / Tags Picker */}
                  {seoSuggestions && (
                    <div
                      className="p-3 rounded-xl border space-y-2.5 max-h-56 overflow-y-auto"
                      style={{
                        backgroundColor: isDark ? '#020617' : '#f8fafc',
                        borderColor: isDark ? 'rgba(16,185,129,0.35)' : '#a7f3d0',
                      }}
                    >
                      {Array.isArray(seoSuggestions.titleOptions) && seoSuggestions.titleOptions.length > 0 && (
                        <div className="space-y-1.5">
                          <p
                            className="text-[10px] font-bold uppercase tracking-wide"
                            style={{ color: isDark ? '#34d399' : '#047857' }}
                          >
                            Pick Highest-Ranking Title (click to apply)
                          </p>
                          {seoSuggestions.titleOptions.map((opt, idx) => (
                            <button
                              key={idx}
                              type="button"
                              onClick={() => setPubTitle(opt.title)}
                              className="w-full text-left p-2 rounded-lg border flex items-center justify-between gap-2 transition-colors cursor-pointer"
                              style={{
                                backgroundColor: isDark ? '#0f172a' : '#ffffff',
                                borderColor: isDark ? '#1e293b' : '#e2e8f0',
                                color: isDark ? '#f1f5f9' : '#0f172a',
                              }}
                            >
                              <span className="text-[11px] font-semibold leading-snug">
                                {opt.title}
                              </span>
                              <span
                                className="text-[10px] font-bold px-2 py-0.5 rounded-full shrink-0"
                                style={{
                                  backgroundColor: isDark ? 'rgba(16,185,129,0.18)' : '#d1fae5',
                                  color: isDark ? '#34d399' : '#065f46',
                                }}
                              >
                                {opt.seoScore || 90}/100
                              </span>
                            </button>
                          ))}
                        </div>
                      )}

                      {Array.isArray(seoSuggestions.descriptionOptions) && seoSuggestions.descriptionOptions.length > 0 && (
                        <div className="flex flex-wrap gap-1.5">
                          {seoSuggestions.descriptionOptions.map((d, idx) => (
                            <button
                              key={idx}
                              type="button"
                              onClick={() => setPubDesc(d.description)}
                              className="text-[10px] font-semibold px-2.5 py-1 rounded-lg border cursor-pointer"
                              style={{
                                backgroundColor: isDark ? 'rgba(6,182,212,0.16)' : '#ecfeff',
                                borderColor: isDark ? 'rgba(6,182,212,0.35)' : '#67e8f9',
                                color: isDark ? '#67e8f9' : '#0e7490',
                              }}
                            >
                              Use {d.label || `Description #${idx + 1}`}
                            </button>
                          ))}
                        </div>
                      )}

                      {Array.isArray(seoSuggestions.tags) && seoSuggestions.tags.length > 0 && (
                        <button
                          type="button"
                          onClick={() => setPubTags(seoSuggestions.tags.join(', '))}
                          className="w-full text-[10px] font-semibold py-1.5 rounded-lg border cursor-pointer"
                          style={{
                            backgroundColor: isDark ? '#1e293b' : '#e2e8f0',
                            borderColor: isDark ? '#334155' : '#cbd5e1',
                            color: isDark ? '#f8fafc' : '#0f172a',
                          }}
                        >
                          Apply All {seoSuggestions.tags.length} High-Search-Demand Tags (
                          {seoSuggestions.tags.join(', ').length}/500 chars)
                        </button>
                      )}
                    </div>
                  )}

                  {/* Platform Selector Buttons */}
                  <div className="grid grid-cols-4 gap-2">
                    {[
                      { id: 'YOUTUBE', label: 'YouTube', icon: Youtube, activeColor: '#dc2626' },
                      { id: 'INSTAGRAM', label: 'Instagram', icon: Instagram, activeColor: '#db2777' },
                      { id: 'FACEBOOK', label: 'Facebook', icon: Facebook, activeColor: '#2563eb' },
                      { id: 'TIKTOK', label: 'TikTok', icon: Music2, activeColor: '#0f172a' },
                    ].map((pl) => {
                      const Icon = pl.icon;
                      const active = pubPlatform === pl.id;
                      return (
                        <button
                          key={pl.id}
                          type="button"
                          onClick={() => {
                            setPubPlatform(pl.id);
                            setPubResult(null);
                            setPubError('');
                          }}
                          className="inline-flex flex-col items-center justify-center gap-1 py-2.5 px-1 rounded-xl border text-[11px] font-bold transition-all cursor-pointer"
                          style={
                            active
                              ? {
                                  backgroundColor: isDark ? 'rgba(16,185,129,0.2)' : '#ecfdf5',
                                  borderColor: '#10b981',
                                  color: isDark ? '#6ee7b7' : '#047857',
                                }
                              : {
                                  backgroundColor: isDark ? '#020617' : '#f8fafc',
                                  borderColor: isDark ? '#1e293b' : '#cbd5e1',
                                  color: isDark ? '#94a3b8' : '#334155',
                                }
                          }
                        >
                          <Icon
                            className="w-4 h-4"
                            style={{ color: active ? (isDark ? '#34d399' : '#059669') : pl.activeColor }}
                          />
                          {pl.label}
                        </button>
                      );
                    })}
                  </div>

                  {pubPlatform === 'YOUTUBE' ? (
                    <p className="text-[11px]" style={{ color: isDark ? '#94a3b8' : '#475569' }}>
                      Target Channel:{' '}
                      <strong style={{ color: isDark ? '#f8fafc' : '#0f172a' }}>
                        {activeAccount?.channelTitle || 'Not connected'}
                      </strong>
                    </p>
                  ) : (
                    <div>
                      <label
                        className="block font-semibold mb-1"
                        style={{ color: isDark ? '#cbd5e1' : '#334155' }}
                      >
                        {pubPlatform} Account
                      </label>
                      <select
                        value={pubSocialId}
                        onChange={(e) => setPubSocialId(e.target.value)}
                        className="w-full border rounded-xl px-3 py-2 text-xs outline-none"
                        style={{
                          backgroundColor: isDark ? '#020617' : '#ffffff',
                          borderColor: isDark ? '#334155' : '#cbd5e1',
                          color: isDark ? '#f8fafc' : '#0f172a',
                        }}
                      >
                        {socialAccounts.filter((a) => a.platform === pubPlatform).length === 0 ? (
                          <option value="">No {pubPlatform} account connected</option>
                        ) : (
                          socialAccounts
                            .filter((a) => a.platform === pubPlatform)
                            .map((a) => (
                              <option key={a.id} value={a.id}>
                                {a.accountName} {a.handle ? `(${a.handle})` : ''}
                              </option>
                            ))
                        )}
                      </select>
                    </div>
                  )}

                  <div>
                    <label
                      className="block font-semibold mb-1"
                      style={{ color: isDark ? '#cbd5e1' : '#334155' }}
                    >
                      {pubPlatform === 'YOUTUBE' ? 'Video / Short Title' : 'Hook Headline'}
                    </label>
                    <input
                      type="text"
                      required
                      value={pubTitle}
                      onChange={(e) => setPubTitle(e.target.value)}
                      className="w-full border rounded-xl px-3 py-2 text-xs font-semibold outline-none focus:ring-2 focus:ring-indigo-500/30"
                      style={{
                        backgroundColor: isDark ? '#020617' : '#ffffff',
                        borderColor: isDark ? '#334155' : '#cbd5e1',
                        color: isDark ? '#f8fafc' : '#0f172a',
                      }}
                    />
                  </div>

                  <div>
                    <label
                      className="block font-semibold mb-1"
                      style={{ color: isDark ? '#cbd5e1' : '#334155' }}
                    >
                      {pubPlatform === 'YOUTUBE' ? 'SEO Description & Hashtags' : 'Caption & Hashtags'}
                    </label>
                    <textarea
                      rows={4}
                      value={pubDesc}
                      onChange={(e) => setPubDesc(e.target.value)}
                      placeholder="Write description, CTA & hashtags..."
                      className="w-full border rounded-xl px-3 py-2 text-xs outline-none focus:ring-2 focus:ring-indigo-500/30"
                      style={{
                        backgroundColor: isDark ? '#020617' : '#ffffff',
                        borderColor: isDark ? '#334155' : '#cbd5e1',
                        color: isDark ? '#f8fafc' : '#0f172a',
                      }}
                    />
                  </div>

                  {pubPlatform === 'YOUTUBE' && (
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                      <div className="sm:col-span-2">
                        <label
                          className="block font-semibold mb-1"
                          style={{ color: isDark ? '#cbd5e1' : '#334155' }}
                        >
                          Tags (comma-separated)
                        </label>
                        <input
                          type="text"
                          value={pubTags}
                          onChange={(e) => setPubTags(e.target.value)}
                          className="w-full border rounded-xl px-3 py-2 text-xs outline-none"
                          style={{
                            backgroundColor: isDark ? '#020617' : '#ffffff',
                            borderColor: isDark ? '#334155' : '#cbd5e1',
                            color: isDark ? '#f8fafc' : '#0f172a',
                          }}
                        />
                      </div>
                      <div>
                        <label
                          className="block font-semibold mb-1"
                          style={{ color: isDark ? '#cbd5e1' : '#334155' }}
                        >
                          Privacy
                        </label>
                        <select
                          value={pubPrivacy}
                          onChange={(e) => setPubPrivacy(e.target.value)}
                          className="w-full border rounded-xl px-3 py-2 text-xs outline-none"
                          style={{
                            backgroundColor: isDark ? '#020617' : '#ffffff',
                            borderColor: isDark ? '#334155' : '#cbd5e1',
                            color: isDark ? '#f8fafc' : '#0f172a',
                          }}
                        >
                          <option value="public">Public</option>
                          <option value="unlisted">Unlisted</option>
                          <option value="private">Private</option>
                        </select>
                      </div>
                    </div>
                  )}

                  {pubError && (
                    <p
                      className="p-2.5 rounded-xl border text-[11px] font-medium"
                      style={{
                        backgroundColor: isDark ? 'rgba(244,63,94,0.12)' : '#fff1f2',
                        borderColor: isDark ? 'rgba(244,63,94,0.35)' : '#fecdd3',
                        color: isDark ? '#fda4af' : '#be123c',
                      }}
                    >
                      {pubError}
                    </p>
                  )}

                  {pubBusy && (
                    <div
                      className="p-3 rounded-xl border space-y-2"
                      style={{
                        backgroundColor: isDark ? '#020617' : '#f0f9ff',
                        borderColor: isDark ? 'rgba(6,182,212,0.35)' : '#7dd3fc',
                      }}
                    >
                      <div className="flex items-center justify-between text-[11px]">
                        <span
                          className="inline-flex items-center gap-1.5 font-semibold"
                          style={{ color: isDark ? '#67e8f9' : '#0369a1' }}
                        >
                          <Loader2 className="w-3.5 h-3.5 animate-spin" />
                          {pubStageText || 'Uploading...'}
                        </span>
                        <span className="font-bold text-cyan-600 tabular-nums">{pubProgress}%</span>
                      </div>
                      <div className="w-full h-2 rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
                        <div
                          className="h-full bg-emerald-500 transition-all duration-500"
                          style={{ width: `${Math.max(10, pubProgress)}%` }}
                        />
                      </div>
                    </div>
                  )}

                  {pubResult ? (
                    <div
                      className="p-3 rounded-xl border space-y-2.5"
                      style={{
                        backgroundColor: isDark ? 'rgba(16,185,129,0.12)' : '#ecfdf5',
                        borderColor: isDark ? 'rgba(16,185,129,0.35)' : '#6ee7b7',
                      }}
                    >
                      <p
                        className="font-semibold flex items-center gap-1.5"
                        style={{ color: isDark ? '#6ee7b7' : '#047857' }}
                      >
                        <CheckCircle2 className="w-4 h-4 shrink-0" />
                        {pubResult.message}
                      </p>
                      {pubProcessing && (
                        <div
                          className="p-2.5 rounded-lg border space-y-1.5 text-[11px]"
                          style={{
                            backgroundColor: isDark ? '#020617' : '#ffffff',
                            borderColor: isDark ? '#1e293b' : '#cbd5e1',
                            color: isDark ? '#e2e8f0' : '#0f172a',
                          }}
                        >
                          <div className="flex items-center justify-between">
                            <span className="font-medium inline-flex items-center gap-1.5">
                              {pubProcessing.ready ? (
                                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500" />
                              ) : (
                                <Loader2 className="w-3.5 h-3.5 text-amber-500 animate-spin" />
                              )}
                              YouTube Processing: {pubProcessing.ready ? 'Ready (HD Processed)' : pubProcessing.processingStatus || 'Processing...'}
                            </span>
                            <span className="font-bold text-emerald-600 tabular-nums">
                              {pubProcessing.progressPct ?? 35}%
                            </span>
                          </div>
                          <div className="w-full h-1.5 rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
                            <div
                              className={`h-full transition-all duration-700 ${pubProcessing.ready ? 'bg-emerald-500' : 'bg-amber-400'}`}
                              style={{ width: `${Math.max(10, pubProcessing.progressPct ?? 35)}%` }}
                            />
                          </div>
                        </div>
                      )}
                      {pubResult.url && (
                        <a
                          href={pubResult.url}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1 bg-red-600 hover:bg-red-500 px-3 py-1.5 rounded-lg font-semibold"
                          style={{ color: '#ffffff' }}
                        >
                          Watch Live <ExternalLink className="w-3.5 h-3.5" />
                        </a>
                      )}
                    </div>
                  ) : (
                    <>
                      <label
                        className="flex items-start gap-2.5 p-3 rounded-xl border cursor-pointer"
                        style={{
                          backgroundColor: isDark ? '#020617' : '#f8fafc',
                          borderColor: isDark ? '#1e293b' : '#cbd5e1',
                        }}
                      >
                        <input
                          type="checkbox"
                          checked={pubConfirmed}
                          onChange={(e) => setPubConfirmed(e.target.checked)}
                          className="mt-0.5 accent-red-600"
                        />
                        <span
                          className="text-[11px] font-medium"
                          style={{ color: isDark ? '#cbd5e1' : '#334155' }}
                        >
                          I reviewed this video and approve uploading/saving it to {pubPlatform}.
                        </span>
                      </label>
                      <button
                        type="submit"
                        disabled={!pubConfirmed || pubBusy}
                        className="w-full inline-flex items-center justify-center gap-2 bg-red-600 hover:bg-red-500 disabled:opacity-50 font-bold py-2.5 rounded-xl cursor-pointer transition-colors"
                        style={{ color: '#ffffff' }}
                      >
                        <UploadCloud className="w-4 h-4" />
                        {pubBusy
                          ? 'Uploading...'
                          : pubPlatform === 'YOUTUBE'
                            ? 'Approve & Upload Live to YouTube'
                            : `Save Draft to ${pubPlatform}`}
                      </button>
                    </>
                  )}
                </form>
              </div>
            ) : (
              <div className="bg-black flex items-center justify-center p-4 max-h-[75vh]">
                <img
                  src={resolveUrl(previewItem.url)}
                  alt={previewItem.title}
                  className="max-h-[70vh] w-auto object-contain rounded-lg"
                />
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
