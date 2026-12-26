import { useEffect, useState, useCallback, useMemo } from 'react';
import { Link } from 'react-router-dom';
import {
  Search,
  Zap,
  Sparkles,
  CheckCircle2,
  Film,
  Image as ImageIcon,
  Layers,
  FileText,
  Heart,
  MessageCircle,
  Share2,
  Eye,
  Hash,
  ExternalLink,
  Copy,
  Check,
  ShieldCheck,
  LayoutGrid,
  ChevronDown,
  ChevronUp,
  Play,
  X,
} from 'lucide-react';
import { usePlatform } from '../../context/PlatformContext';
import { api } from '../../services/api';
import DiagnosisBadge from '../../components/DiagnosisBadge';
import Pagination from '../../components/Pagination';
import SocialMediaPlayer from '../../components/SocialMediaPlayer';
import { Skeleton } from '../../components/ui/Skeleton';

const PLATFORM_LABELS = {
  INSTAGRAM: 'Instagram',
  FACEBOOK: 'Facebook',
  TIKTOK: 'TikTok',
};

function getPostCategory(post) {
  const mt = String(post?.mediaType || '').toUpperCase();
  if (['VIDEO', 'REEL', 'REELS'].includes(mt)) return 'VIDEO';
  if (['IMAGE', 'PHOTO'].includes(mt)) return 'IMAGE';
  if (mt.includes('CAROUSEL')) return 'CAROUSEL';
  return 'TEXT';
}

function scoreBadgeColor(score) {
  if (score >= 85) return 'bg-emerald-500/15 text-emerald-400 border-emerald-500/30';
  if (score >= 65) return 'bg-amber-500/15 text-amber-400 border-amber-500/30';
  return 'bg-rose-500/15 text-rose-400 border-rose-500/30';
}

export default function SocialPostsPage() {
  const { activePlatform, activeSocialAccountId, activeSocialAccount } = usePlatform();
  const [loading, setLoading] = useState(true);
  const [posts, setPosts] = useState([]);
  const [kpis, setKpis] = useState(null);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [categoryTab, setCategoryTab] = useState('ALL');
  const [selectedIds, setSelectedIds] = useState([]);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(20);

  const [fixingId, setFixingId] = useState(null);
  const [bulkFixing, setBulkFixing] = useState(false);
  const [bulkReport, setBulkReport] = useState(null);

  const [auditing, setAuditing] = useState(false);
  const [auditData, setAuditData] = useState(null);
  const [auditOpen, setAuditOpen] = useState(true);

  const [copiedId, setCopiedId] = useState(null);
  const [watchingPost, setWatchingPost] = useState(null);
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');

  const platformName = PLATFORM_LABELS[activePlatform] || activePlatform;

  const loadPosts = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.getPlatformOverview(activePlatform, activeSocialAccountId || undefined);
      setPosts(res.posts || []);
      setKpis(res.kpis || null);
      setSelectedIds([]);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [activePlatform, activeSocialAccountId]);

  useEffect(() => {
    setAuditData(null);
    setBulkReport(null);
    setCategoryTab('ALL');
    loadPosts();
    window.addEventListener('yt:synced', loadPosts);
    return () => window.removeEventListener('yt:synced', loadPosts);
  }, [loadPosts]);

  const categoryCounts = useMemo(() => {
    const counts = { ALL: posts.length, VIDEO: 0, IMAGE: 0, CAROUSEL: 0, TEXT: 0, DRAFTS: 0 };
    for (const p of posts) {
      counts[getPostCategory(p)] = (counts[getPostCategory(p)] || 0) + 1;
      if (p.status === 'DRAFT' || p.status === 'SCHEDULED') counts.DRAFTS += 1;
    }
    return counts;
  }, [posts]);

  const filtered = useMemo(() => {
    return posts.filter((p) => {
      if (categoryTab === 'DRAFTS') {
        if (p.status !== 'DRAFT' && p.status !== 'SCHEDULED') return false;
      } else if (categoryTab !== 'ALL' && getPostCategory(p) !== categoryTab) {
        return false;
      }
      if (statusFilter !== 'ALL' && p.diagnosisStatus !== statusFilter) return false;
      if (search) {
        const q = search.toLowerCase();
        const cap = (p.caption || '').toLowerCase();
        const tags = Array.isArray(p.hashtags) ? p.hashtags.join(' ').toLowerCase() : '';
        if (!cap.includes(q) && !tags.includes(q)) return false;
      }
      return true;
    });
  }, [posts, categoryTab, statusFilter, search]);

  const handleOptimize = async (postId) => {
    setFixingId(postId);
    setNotice('');
    setError('');
    try {
      const res = await api.optimizeSocialPost(postId);
      setNotice(res.message);
      await loadPosts();
    } catch (err) {
      setError(err.message);
    } finally {
      setFixingId(null);
    }
  };

  const handleBulkOptimize = async () => {
    if (!activeSocialAccountId) return;
    setBulkFixing(true);
    setNotice('');
    setError('');
    setBulkReport(null);
    try {
      const res = await api.bulkOptimizeSocialAccount(activeSocialAccountId, {
        postIds: selectedIds.length > 0 ? selectedIds : null,
        category: categoryTab,
        maxCount: selectedIds.length > 0 ? selectedIds.length : 15,
      });
      setBulkReport(res);
      setNotice(res.message);
      await loadPosts();
    } catch (err) {
      setError(err.message);
    } finally {
      setBulkFixing(false);
    }
  };

  const handleRunAccountAudit = async () => {
    if (!activeSocialAccountId) return;
    setAuditing(true);
    setError('');
    try {
      const res = await api.auditSocialAccount(activeSocialAccountId);
      setAuditData(res);
      setAuditOpen(true);
    } catch (err) {
      setError(err.message);
    } finally {
      setAuditing(false);
    }
  };

  const handleCopyCaption = (post) => {
    navigator.clipboard.writeText(post.caption || '');
    setCopiedId(post.id);
    setTimeout(() => setCopiedId(null), 1800);
  };

  const toggleSelect = (id) => {
    setSelectedIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  };

  useEffect(() => {
    setPage(1);
  }, [categoryTab, statusFilter, search, activePlatform, activeSocialAccountId]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const safePage = Math.min(page, totalPages);
  const paginatedPosts = useMemo(() => {
    const start = (safePage - 1) * pageSize;
    return filtered.slice(start, start + pageSize);
  }, [filtered, safePage, pageSize]);

  const allVisibleSelected =
    paginatedPosts.length > 0 && paginatedPosts.every((p) => selectedIds.includes(p.id));

  const toggleSelectAll = () => {
    if (allVisibleSelected) {
      setSelectedIds([]);
    } else {
      setSelectedIds(paginatedPosts.slice(0, 25).map((p) => p.id));
    }
  };

  const CATEGORY_TABS = [
    { key: 'ALL', label: 'All Posts', icon: LayoutGrid },
    { key: 'VIDEO', label: 'Videos & Reels', icon: Film },
    { key: 'IMAGE', label: 'Images / Photos', icon: ImageIcon },
    { key: 'CAROUSEL', label: 'Carousels', icon: Layers },
    { key: 'TEXT', label: 'Text Posts', icon: FileText },
    { key: 'DRAFTS', label: 'Drafts & Scheduled', icon: Sparkles },
  ];

  return (
    <div className="w-full max-w-[1680px] mx-auto space-y-5">
      {/* Header + Bulk Actions */}
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold tracking-tight">{platformName} Posts &amp; Diagnostics</h2>
          <p className="text-sm text-slate-400">
            Categorized post library, Kashtrix SEO scorecards, full account audit &amp; bulk
            1-click optimization for{' '}
            <span className="font-medium text-slate-200">
              {activeSocialAccount?.accountName || platformName}
            </span>
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleRunAccountAudit}
            disabled={auditing || !activeSocialAccountId}
            className="inline-flex items-center gap-1.5 bg-slate-800 hover:bg-slate-700 disabled:opacity-50 border border-slate-700 text-xs font-semibold px-3.5 py-2 rounded-xl"
          >
            <ShieldCheck className={`w-4 h-4 text-sky-400 ${auditing ? 'animate-pulse' : ''}`} />
            {auditing ? 'Auditing Account...' : `Full ${platformName} Audit`}
          </button>

          <button
            type="button"
            onClick={handleBulkOptimize}
            disabled={bulkFixing || !activeSocialAccountId || posts.length === 0}
            className="inline-flex items-center gap-1.5 bg-red-600 hover:bg-red-500 disabled:opacity-50 text-white text-xs font-semibold px-4 py-2 rounded-xl"
          >
            <Zap className={`w-4 h-4 ${bulkFixing ? 'animate-pulse' : ''}`} />
            {bulkFixing
              ? 'Bulk Optimizing...'
              : selectedIds.length > 0
                ? `Bulk Optimize Selected (${selectedIds.length})`
                : `Bulk Fix All ${categoryTab === 'ALL' ? '' : categoryTab} Posts`}
          </button>
        </div>
      </div>

      {/* Quick Stats Pill Strip */}
      {kpis && (
        <div className="flex flex-wrap items-center gap-2 text-xs">
          <span className="px-3 py-1.5 rounded-lg bg-slate-900 border border-slate-800 font-medium">
            {posts.length} total synced
          </span>
          <span className="px-3 py-1.5 rounded-lg bg-slate-900 border border-slate-800 font-medium">
            Avg Kashtrix SEO:{' '}
            <strong className="text-emerald-400">{kpis.avgSeoScore || 0}/100</strong>
          </span>
          <span className="px-3 py-1.5 rounded-lg bg-slate-900 border border-slate-800 font-medium">
            {Number(kpis.totalLikes || 0).toLocaleString()} likes ·{' '}
            {Number(kpis.totalComments || 0).toLocaleString()} comments
          </span>
        </div>
      )}

      {notice && (
        <div className="p-3.5 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-xs text-emerald-300 flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{notice}</span>
        </div>
      )}

      {error && (
        <div className="p-3.5 rounded-xl bg-rose-500/10 border border-rose-500/30 text-xs text-rose-300">
          {error}
        </div>
      )}

      {/* Bulk Optimization Report */}
      {bulkReport && (
        <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 space-y-3 text-xs">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-sm font-bold flex items-center gap-2">
              <Zap className="w-4 h-4 text-emerald-400" />
              Bulk Optimization Report ({bulkReport.optimizedCount}/{bulkReport.totalTargeted} Fixed)
            </h3>
            <button
              type="button"
              onClick={() => setBulkReport(null)}
              className="text-slate-400 hover:text-slate-200"
            >
              Dismiss
            </button>
          </div>
          {bulkReport.platformApiNote && (
            <p className="text-slate-400">{bulkReport.platformApiNote}</p>
          )}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-2 max-h-56 overflow-y-auto">
            {(bulkReport.results || []).map((r) => (
              <div
                key={r.id}
                className="p-2.5 rounded-xl bg-slate-950/70 border border-slate-800 flex items-center justify-between gap-3"
              >
                <div className="min-w-0">
                  <p className="font-medium truncate">{r.captionPreview || r.id}</p>
                  {r.error ? (
                    <p className="text-rose-400">{r.error}</p>
                  ) : (
                    <p className="text-emerald-400 font-semibold">
                      SEO {r.beforeScore} → {r.afterScore}/100 ({r.grade})
                      {r.liveUpdated ? ' · Live Updated ✓' : ' · Saved & Ready to Copy'}
                    </p>
                  )}
                </div>
                <Link
                  to={`/social/posts/${r.id}`}
                  className="text-[11px] px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 shrink-0"
                >
                  Open
                </Link>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Full Account AI Audit Panel */}
      {auditData?.audit && (
        <div className="bg-slate-900 border border-slate-800 rounded-2xl overflow-hidden">
          <button
            type="button"
            onClick={() => setAuditOpen((o) => !o)}
            className="w-full px-5 py-4 flex items-center justify-between text-left border-b border-slate-800"
          >
            <div className="flex items-center gap-3">
              <ShieldCheck className="w-5 h-5 text-sky-400" />
              <div>
                <h3 className="text-sm font-bold">
                  Full {platformName} Growth Audit — Health Score:{' '}
                  <span className="text-emerald-400">{auditData.audit.accountHealthScore}/100</span>
                </h3>
                <p className="text-xs text-slate-400 line-clamp-1">{auditData.audit.verdict}</p>
              </div>
            </div>
            {auditOpen ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
          </button>

          {auditOpen && (
            <div className="p-5 space-y-5 text-xs">
              <p className="text-sm text-slate-200 leading-relaxed">{auditData.audit.verdict}</p>

              <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                <div className="p-4 rounded-xl bg-slate-950/60 border border-slate-800 space-y-2">
                  <h4 className="font-bold uppercase tracking-wider text-rose-400 text-[11px]">
                    Why Reach &amp; Views Stalled
                  </h4>
                  <ul className="space-y-1.5 list-disc pl-4 text-slate-300">
                    {(auditData.audit.whyGrowthStalled || []).map((item, i) => (
                      <li key={i}>{item}</li>
                    ))}
                  </ul>
                </div>

                <div className="p-4 rounded-xl bg-slate-950/60 border border-slate-800 space-y-2">
                  <h4 className="font-bold uppercase tracking-wider text-emerald-400 text-[11px]">
                    Immediate 5-Step Revival Plan
                  </h4>
                  <ol className="space-y-1.5 list-decimal pl-4 text-slate-300">
                    {(auditData.audit.immediateActionPlan || []).map((item, i) => (
                      <li key={i}>{item}</li>
                    ))}
                  </ol>
                </div>
              </div>

              {auditData.audit.winningFormat && (
                <div className="p-4 rounded-xl bg-emerald-500/5 border border-emerald-500/20">
                  <p className="text-[11px] font-bold uppercase text-emerald-400">
                    Winning Format to Double Down On
                  </p>
                  <p className="font-semibold text-sm mt-1">{auditData.audit.winningFormat.format}</p>
                  <p className="text-slate-400 mt-0.5">{auditData.audit.winningFormat.evidence}</p>
                </div>
              )}

              {Array.isArray(auditData.audit.next5ContentBlueprints) && (
                <div className="space-y-2">
                  <h4 className="font-bold uppercase tracking-wider text-slate-400 text-[11px]">
                    Next 5 High-Potential {platformName} Blueprints
                  </h4>
                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
                    {auditData.audit.next5ContentBlueprints.map((bp, i) => (
                      <div
                        key={i}
                        className="p-3.5 rounded-xl bg-slate-950/70 border border-slate-800 space-y-1.5"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-bold text-slate-100">
                            {i + 1}. {bp.title}
                          </span>
                          <span className="text-[10px] font-bold uppercase px-1.5 py-0.5 rounded bg-slate-800">
                            {bp.format}
                          </span>
                        </div>
                        <p className="text-slate-300">
                          <strong>Hook:</strong> {bp.hook}
                        </p>
                        <p className="text-slate-400">
                          <strong>CTA:</strong> {bp.cta}
                        </p>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* Clickable Format Category Tabs (All / Videos & Reels / Images / Carousels / Text) */}
      <div className="flex flex-wrap items-center gap-2 border-b border-slate-800 pb-3">
        {CATEGORY_TABS.map(({ key, label, icon: Icon }) => {
          const active = categoryTab === key;
          const count = categoryCounts[key] || 0;
          return (
            <button
              key={key}
              type="button"
              onClick={() => {
                setCategoryTab(key);
                setSelectedIds([]);
              }}
              className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-semibold border transition-colors ${
                active
                  ? 'bg-red-600 text-white border-red-600'
                  : 'bg-slate-900 text-slate-300 border-slate-800 hover:bg-slate-800'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              <span>{label}</span>
              <span
                className={`px-1.5 py-0.5 rounded-md text-[10px] font-bold ${
                  active ? 'bg-white/20 text-white' : 'bg-slate-800 text-slate-400'
                }`}
              >
                {count}
              </span>
            </button>
          );
        })}
      </div>

      {/* Search & Status Filter */}
      <div className="flex flex-wrap gap-3">
        <div className="relative flex-1 min-w-[240px]">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search posts by caption or #hashtag..."
            className="w-full bg-slate-900 border border-slate-800 rounded-xl pl-9 pr-3 py-2 text-sm focus:outline-none focus:border-red-500"
          />
        </div>
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="bg-slate-900 border border-slate-800 rounded-xl px-3 py-2 text-sm cursor-pointer"
        >
          <option value="ALL">All Statuses</option>
          <option value="STUCK_LOW_IMPRESSIONS">Low Impressions</option>
          <option value="PACKAGING_ISSUE">Packaging Issue</option>
          <option value="HOOK_ISSUE">Hook Issue</option>
          <option value="HEALTHY">Healthy</option>
        </select>
      </div>

      {/* Categorized Posts Table with Bulk Selection */}
      <div className="bg-slate-900 border border-slate-800 rounded-2xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-950/60 text-[11px] uppercase tracking-wider text-slate-400 border-b border-slate-800">
              <tr>
                <th className="py-3.5 pl-4 pr-2 w-10">
                  <input
                    type="checkbox"
                    checked={allVisibleSelected}
                    onChange={toggleSelectAll}
                    title="Select visible posts for bulk optimize"
                    className="rounded border-slate-600 cursor-pointer"
                  />
                </th>
                <th className="py-3.5 px-3">Post &amp; Caption</th>
                <th className="py-3.5 px-4">Performance</th>
                <th className="py-3.5 px-4">Kashtrix SEO</th>
                <th className="py-3.5 px-4">Diagnosis</th>
                <th className="py-3.5 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800">
              {loading ? (
                [1, 2, 3, 4, 5].map((r) => (
                  <tr key={r}>
                    <td colSpan={6} className="p-3">
                      <Skeleton className="h-16 w-full" />
                    </td>
                  </tr>
                ))
              ) : filtered.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-10 text-center text-slate-400 text-xs">
                    No {platformName} posts in this category. Try selecting &quot;All Posts&quot;.
                  </td>
                </tr>
              ) : (
                paginatedPosts.map((p) => {
                  const hashtags = Array.isArray(p.hashtags) ? p.hashtags : [];
                  const isVideo = getPostCategory(p) === 'VIDEO';
                  const checked = selectedIds.includes(p.id);
                  const realViews = Math.max(Number(p.views || 0), Number(p.reach || 0));
                  const hasInteractions =
                    Number(p.likes || 0) > 0 ||
                    Number(p.comments || 0) > 0 ||
                    Number(p.shares || 0) > 0;
                  return (
                    <tr
                      key={p.id}
                      className={`hover:bg-slate-800/40 transition-colors ${
                        checked ? 'bg-red-600/5' : ''
                      }`}
                    >
                      <td className="py-3.5 pl-4 pr-2 align-top">
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => toggleSelect(p.id)}
                          className="mt-1 rounded border-slate-600 cursor-pointer"
                        />
                      </td>
                      <td className="py-3.5 px-3 max-w-md">
                        <div className="flex items-start gap-3">
                          <button
                            type="button"
                            onClick={() => setWatchingPost(p)}
                            title={isVideo ? 'Play Video' : 'Preview Media'}
                            className="group relative w-16 h-16 rounded-xl overflow-hidden border border-slate-700 bg-slate-950 shrink-0 flex items-center justify-center"
                          >
                            {p.mediaUrl ? (
                              <img
                                src={p.mediaUrl}
                                alt="Post preview"
                                referrerPolicy="no-referrer"
                                className="w-full h-full object-cover"
                              />
                            ) : isVideo ? (
                              <Film className="w-5 h-5 text-slate-500" />
                            ) : (
                              <ImageIcon className="w-5 h-5 text-slate-500" />
                            )}
                            {isVideo && (
                              <span className="absolute inset-0 bg-black/35 group-hover:bg-black/55 flex items-center justify-center transition-colors">
                                <Play className="w-5 h-5 text-white fill-white" />
                              </span>
                            )}
                            <span className="absolute bottom-1 right-1 text-[9px] font-bold uppercase px-1.5 py-0.5 rounded bg-black/75 text-white">
                              {p.mediaType || 'POST'}
                            </span>
                          </button>

                          <div className="min-w-0 flex-1 space-y-1">
                            <Link
                              to={`/social/posts/${p.id}`}
                              className="font-semibold hover:text-red-400 line-clamp-2 text-xs leading-snug block"
                            >
                              {p.caption || 'Untitled Post'}
                            </Link>
                            <div className="flex flex-wrap items-center gap-2 text-[11px] text-slate-400">
                              <span>
                                {p.publishedAt
                                  ? new Date(p.publishedAt).toLocaleDateString(undefined, {
                                      year: 'numeric',
                                      month: 'short',
                                      day: 'numeric',
                                    })
                                  : p.status}
                              </span>
                              {hashtags.length > 0 && (
                                <span className="inline-flex items-center gap-0.5 text-slate-400">
                                  <Hash className="w-3 h-3" />
                                  {hashtags.length} tags
                                  {p.deadHashtagCount > 0 && (
                                    <span className="text-rose-400 ml-1">
                                      ({p.deadHashtagCount} dead)
                                    </span>
                                  )}
                                </span>
                              )}
                            </div>
                          </div>
                        </div>
                      </td>

                      <td className="py-3.5 px-4 text-xs whitespace-nowrap">
                        <div
                          className="flex items-center gap-1.5 font-semibold"
                          title={
                            realViews === 0 && (hasInteractions || !isVideo)
                              ? 'Platform API did not expose photo/post impressions (requires Meta read_insights permission)'
                              : undefined
                          }
                        >
                          <Eye className="w-3.5 h-3.5 text-sky-400" />
                          {realViews > 0 ? (
                            `${realViews.toLocaleString()} views`
                          ) : hasInteractions || !isVideo ? (
                            <span className="text-slate-400 font-medium">Reach N/A</span>
                          ) : (
                            '0 views'
                          )}
                        </div>
                        <div className="flex items-center gap-2.5 text-[11px] text-slate-400 mt-1">
                          <span className="inline-flex items-center gap-1">
                            <Heart className="w-3 h-3 text-rose-400" />
                            {Number(p.likes || 0).toLocaleString()}
                          </span>
                          <span className="inline-flex items-center gap-1">
                            <MessageCircle className="w-3 h-3 text-amber-400" />
                            {Number(p.comments || 0).toLocaleString()}
                          </span>
                          <span className="inline-flex items-center gap-1">
                            <Share2 className="w-3 h-3 text-emerald-400" />
                            {Number(p.shares || 0).toLocaleString()}
                          </span>
                        </div>
                        <div className="text-[11px] text-slate-400 mt-0.5">
                          Eng: <strong className="text-slate-200">{p.engagementRate || 0}%</strong>
                        </div>
                      </td>

                      <td className="py-3.5 px-4 whitespace-nowrap">
                        <span
                          className={`inline-flex items-center gap-1 text-xs font-bold px-2.5 py-1 rounded-lg border ${scoreBadgeColor(
                            p.seoScore ?? 0
                          )}`}
                        >
                          {p.seoScore ?? 0}/100 · {p.seoGrade || 'C'}
                        </span>
                      </td>

                      <td className="py-3.5 px-4 max-w-[220px]">
                        <DiagnosisBadge status={p.diagnosisStatus} />
                        {p.diagnosisSummary && (
                          <p className="text-[11px] text-slate-400 mt-1 line-clamp-2">
                            {p.diagnosisSummary}
                          </p>
                        )}
                      </td>

                      <td className="py-3.5 px-4 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => setWatchingPost(p)}
                            title={isVideo ? 'Play Video Inside App' : 'Preview Photo'}
                            className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-200"
                          >
                            <Play className="w-3.5 h-3.5 text-red-400" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleOptimize(p.id)}
                            disabled={fixingId !== null || bulkFixing}
                            className="inline-flex items-center gap-1 text-xs bg-red-600 hover:bg-red-500 disabled:opacity-50 text-white px-3 py-1.5 rounded-lg font-medium transition-colors"
                          >
                            <Zap className="w-3.5 h-3.5" />
                            {fixingId === p.id ? 'Fixing...' : 'Optimize'}
                          </button>
                          <button
                            type="button"
                            onClick={() => handleCopyCaption(p)}
                            title="Copy caption & hashtags"
                            className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-300"
                          >
                            {copiedId === p.id ? (
                              <Check className="w-3.5 h-3.5 text-emerald-400" />
                            ) : (
                              <Copy className="w-3.5 h-3.5" />
                            )}
                          </button>
                          <Link
                            to={`/social/posts/${p.id}`}
                            className="inline-flex items-center gap-1 text-xs bg-slate-800 hover:bg-slate-700 border border-slate-700 px-2.5 py-1.5 rounded-lg font-medium transition-colors"
                          >
                            <Sparkles className="w-3.5 h-3.5 text-purple-400" />
                            Details
                          </Link>
                          {(p.permalink || (p.platform === 'FACEBOOK' && p.externalPostId)) && (
                            <a
                              href={p.permalink || `https://www.facebook.com/${p.externalPostId}`}
                              target="_blank"
                              rel="noreferrer"
                              title={`Open on ${platformName}`}
                              className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-300"
                            >
                              <ExternalLink className="w-3.5 h-3.5" />
                            </a>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
        <Pagination
          totalItems={filtered.length}
          page={safePage}
          pageSize={pageSize}
          onPageChange={setPage}
          onPageSizeChange={setPageSize}
          itemLabel="posts"
        />
      </div>

      {/* In-App Multi-Platform Video & Media Player Modal */}
      {watchingPost && (
        <div
          className="fixed inset-0 bg-black/80 flex items-center justify-center p-4 z-50"
          onClick={() => setWatchingPost(null)}
        >
          <div
            className="bg-slate-900 border border-slate-800 rounded-2xl overflow-hidden max-w-3xl w-full shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-4 py-3 border-b border-slate-800 flex items-center justify-between gap-3">
              <div className="min-w-0">
                <span className="text-[10px] font-bold uppercase px-2 py-0.5 rounded bg-slate-800 mr-2">
                  {watchingPost.platform} · {watchingPost.mediaType}
                </span>
                <span className="text-sm font-semibold truncate">
                  {watchingPost.caption?.slice(0, 75) || 'Media Preview'}
                </span>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                {(watchingPost.permalink ||
                  (watchingPost.platform === 'FACEBOOK' && watchingPost.externalPostId)) && (
                  <a
                    href={
                      watchingPost.permalink ||
                      `https://www.facebook.com/${watchingPost.externalPostId}`
                    }
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 text-xs bg-red-600 hover:bg-red-500 text-white px-3 py-1.5 rounded-lg font-semibold"
                  >
                    Open Live <ExternalLink className="w-3.5 h-3.5" />
                  </a>
                )}
                <button
                  type="button"
                  onClick={() => setWatchingPost(null)}
                  className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>
            <div className="p-4 bg-black">
              <SocialMediaPlayer post={watchingPost} autoPlay />
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
