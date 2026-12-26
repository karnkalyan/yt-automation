import { useEffect, useState, useCallback } from 'react';
import { useParams, Link, useNavigate } from 'react-router-dom';
import {
  Users,
  Eye,
  TrendingUp,
  AlertTriangle,
  RefreshCw,
  Sparkles,
  Send,
  Zap,
  CheckCircle2,
  Plus,
  MessageSquare,
} from 'lucide-react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
} from 'recharts';
import { api } from '../services/api';
import { useTheme } from '../context/ThemeContext';
import DiagnosisBadge from '../components/DiagnosisBadge';
import { DashboardSkeleton } from '../components/ui/Skeleton';

const PLATFORM_CONFIG = {
  instagram: {
    key: 'INSTAGRAM',
    label: 'Instagram Studio',
    accent: '#9333ea',
    oauthProvider: 'meta',
    connectLabel: 'Connect Instagram (Meta OAuth)',
  },
  facebook: {
    key: 'FACEBOOK',
    label: 'Facebook Studio',
    accent: '#0284c7',
    oauthProvider: 'meta',
    connectLabel: 'Connect Facebook Page (Meta OAuth)',
  },
  tiktok: {
    key: 'TIKTOK',
    label: 'TikTok Studio',
    accent: '#059669',
    oauthProvider: 'tiktok',
    connectLabel: 'Connect TikTok (OAuth v2)',
  },
};

export default function PlatformWorkspacePage() {
  const { platform = 'instagram' } = useParams();
  const navigate = useNavigate();
  const { theme } = useTheme();
  const isLight = theme === 'light';
  const cfg = PLATFORM_CONFIG[platform.toLowerCase()] || PLATFORM_CONFIG.instagram;

  const [loading, setLoading] = useState(true);
  const [data, setData] = useState(null);
  const [selectedAccountId, setSelectedAccountId] = useState('');
  const [tab, setTab] = useState('posts'); // 'posts' | 'comments' | 'publish'
  const [syncing, setSyncing] = useState(false);
  const [optimizingPostId, setOptimizingPostId] = useState(null);
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');

  // Comments reply drafts
  const [replyDrafts, setReplyDrafts] = useState({});
  const [busyCommentId, setBusyCommentId] = useState(null);

  // Publish new post form
  const [caption, setCaption] = useState('');
  const [mediaUrl, setMediaUrl] = useState('');
  const [mediaType, setMediaType] = useState('VIDEO');
  const [scheduledAt, setScheduledAt] = useState('');
  const [publishing, setPublishing] = useState(false);

  const loadWorkspace = useCallback(
    async (accIdOverride = '') => {
      setLoading(true);
      setError('');
      try {
        const res = await api.getPlatformOverview(
          cfg.key,
          accIdOverride || selectedAccountId || undefined
        );
        setData(res);
        if (res.activeAccount?.id && !accIdOverride) {
          setSelectedAccountId(res.activeAccount.id);
        }
      } catch (err) {
        setError(err.message);
      } finally {
        setLoading(false);
      }
    },
    [cfg.key, selectedAccountId]
  );

  useEffect(() => {
    setSelectedAccountId('');
    setNotice('');
    setTab('posts');
    loadWorkspace('');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cfg.key]);

  const handleConnect = async () => {
    setError('');
    try {
      const res =
        cfg.oauthProvider === 'meta' ? await api.getMetaAuthUrl() : await api.getTikTokAuthUrl();
      if (res.url) window.location.href = res.url;
    } catch (err) {
      setError(err.message);
    }
  };

  const handleSync = async () => {
    const accId = data?.activeAccount?.id;
    if (!accId) return;
    setSyncing(true);
    setNotice('');
    setError('');
    try {
      const res = await api.syncSocialAccount(accId);
      setNotice(res.message);
      await loadWorkspace(accId);
    } catch (err) {
      setError(err.message);
    } finally {
      setSyncing(false);
    }
  };

  const handleOptimizePost = async (postId) => {
    setOptimizingPostId(postId);
    setNotice('');
    setError('');
    try {
      const res = await api.optimizeSocialPost(postId);
      setNotice(res.message);
      await loadWorkspace(data?.activeAccount?.id);
    } catch (err) {
      setError(err.message);
    } finally {
      setOptimizingPostId(null);
    }
  };

  const handleDraftReply = async (commentId) => {
    setBusyCommentId(commentId);
    try {
      const res = await api.draftSocialCommentReply(commentId);
      setReplyDrafts((prev) => ({ ...prev, [commentId]: res.draft }));
    } catch (err) {
      setError(err.message);
    } finally {
      setBusyCommentId(null);
    }
  };

  const handleSendReply = async (commentId) => {
    const text = (replyDrafts[commentId] || '').trim();
    if (!text) return;
    setBusyCommentId(commentId);
    setNotice('');
    setError('');
    try {
      await api.replySocialComment(commentId, text);
      setReplyDrafts((prev) => ({ ...prev, [commentId]: '' }));
      setNotice('Reply posted live!');
      await loadWorkspace(data?.activeAccount?.id);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusyCommentId(null);
    }
  };

  const handlePublishPost = async (publishNow) => {
    const accId = data?.activeAccount?.id;
    if (!accId || !caption.trim()) return;
    setPublishing(true);
    setNotice('');
    setError('');
    try {
      const res = await api.createCrossPost({
        accountIds: [accId],
        caption: caption.trim(),
        mediaUrl: mediaUrl.trim() || undefined,
        mediaType,
        scheduledAt: scheduledAt ? new Date(scheduledAt).toISOString() : undefined,
        publishNow,
      });
      setNotice(res.message);
      setCaption('');
      setMediaUrl('');
      await loadWorkspace(accId);
      setTab('posts');
    } catch (err) {
      setError(err.message);
    } finally {
      setPublishing(false);
    }
  };

  if (loading) return <DashboardSkeleton />;

  const accounts = data?.accounts || [];
  const activeAccount = data?.activeAccount;
  const kpis = data?.kpis || {};
  const posts = data?.posts || [];
  const comments = data?.comments || [];

  const chartData = posts.slice(0, 8).map((p) => ({
    id: p.id,
    label: (p.caption || 'Untitled Post').slice(0, 22) + '…',
    fullCaption: p.caption || 'Untitled Post',
    views: Number(p.views || p.likes * 10 || 0),
    eng: p.engagementRate || 0,
  }));

  return (
    <div className="w-full max-w-[1680px] mx-auto space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold tracking-tight">{cfg.label}</h2>
          <p className="text-sm text-slate-400">
            Dedicated {cfg.key} analytics, post SEO scorecard, comments &amp; publishing
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {accounts.length > 0 && (
            <select
              value={activeAccount?.id || ''}
              onChange={(e) => {
                setSelectedAccountId(e.target.value);
                loadWorkspace(e.target.value);
              }}
              className="bg-slate-900 border border-slate-700 rounded-lg px-3 py-2 text-xs font-medium"
            >
              {accounts.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.accountName} {a.handle ? `(${a.handle})` : ''}
                </option>
              ))}
            </select>
          )}

          {activeAccount && (
            <button
              type="button"
              onClick={handleSync}
              disabled={syncing}
              className="inline-flex items-center gap-1.5 bg-slate-800 hover:bg-slate-700 border border-slate-700 text-xs font-semibold px-3.5 py-2 rounded-lg"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${syncing ? 'animate-spin' : ''}`} />
              {syncing ? 'Syncing...' : 'Sync Posts & Comments'}
            </button>
          )}

          <button
            type="button"
            onClick={handleConnect}
            className="inline-flex items-center gap-1.5 bg-red-600 hover:bg-red-500 text-white text-xs font-semibold px-3.5 py-2 rounded-lg"
          >
            <Plus className="w-3.5 h-3.5" />
            {accounts.length > 0 ? 'Add Account' : cfg.connectLabel}
          </button>
        </div>
      </div>

      {notice && (
        <div className="p-3.5 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-xs text-emerald-300 flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          {notice}
        </div>
      )}

      {error && (
        <div className="p-3.5 rounded-xl bg-rose-500/10 border border-rose-500/30 text-xs text-rose-300">
          {error}
        </div>
      )}

      {!activeAccount ? (
        <div className="bg-slate-900 border border-slate-800 rounded-2xl p-10 text-center space-y-4">
          <h3 className="text-lg font-bold">No {cfg.label} Account Connected Yet</h3>
          <p className="text-sm text-slate-400 max-w-md mx-auto">
            Connect your {cfg.key} account via OAuth (or Quick Token Connect in Social Hub) to sync
            every post, diagnose engagement, auto-reply to comments, and publish directly.
          </p>
          <div className="flex justify-center gap-2">
            <button
              type="button"
              onClick={handleConnect}
              className="bg-red-600 hover:bg-red-500 text-white text-xs font-semibold px-4 py-2.5 rounded-lg"
            >
              {cfg.connectLabel}
            </button>
            <Link
              to="/social-hub"
              className="bg-slate-800 hover:bg-slate-700 text-xs font-semibold px-4 py-2.5 rounded-lg"
            >
              Quick Token Connect →
            </Link>
          </div>
        </div>
      ) : (
        <>
          {/* 4 Executive KPI Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
            <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5">
              <div className="flex items-center justify-between text-xs text-slate-400 mb-2">
                <span>Followers</span>
                <Users className="w-4 h-4 text-red-400" />
              </div>
              <p className="text-2xl font-bold">{Number(kpis.followers || 0).toLocaleString()}</p>
              <p className="text-xs text-slate-400 mt-1">{kpis.totalPosts || 0} synced posts</p>
            </div>

            <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5">
              <div className="flex items-center justify-between text-xs text-slate-400 mb-2">
                <span>Total Views / Reach</span>
                <Eye className="w-4 h-4 text-sky-400" />
              </div>
              <p className="text-2xl font-bold">{Number(kpis.totalViews || 0).toLocaleString()}</p>
              <p className="text-xs text-slate-400 mt-1">{activeAccount.accountName}</p>
            </div>

            <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5">
              <div className="flex items-center justify-between text-xs text-slate-400 mb-2">
                <span>Avg Engagement Rate</span>
                <TrendingUp className="w-4 h-4 text-emerald-400" />
              </div>
              <p className="text-2xl font-bold">{kpis.avgEngagementRate || 0}%</p>
              <p className="text-xs text-slate-400 mt-1">Target benchmark: 3%–5%+</p>
            </div>

            <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5">
              <div className="flex items-center justify-between text-xs text-slate-400 mb-2">
                <span>Posts Needing Attention</span>
                <AlertTriangle className="w-4 h-4 text-amber-400" />
              </div>
              <p className="text-2xl font-bold text-amber-400">{kpis.stuckPostsCount || 0}</p>
              <p className="text-xs text-slate-400 mt-1">
                {kpis.unansweredComments || 0} unanswered comments
              </p>
            </div>
          </div>

          {/* Performance Chart */}
          {chartData.length > 0 && (
            <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5">
              <h3 className="text-sm font-bold mb-3">
                Recent {cfg.key} Post Performance (Click Bar for Full Scorecard)
              </h3>
              <div className="h-56">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={chartData} layout="vertical" margin={{ left: 8, right: 20 }}>
                    <CartesianGrid
                      strokeDasharray="3 3"
                      horizontal={false}
                      stroke={isLight ? '#e2e8f0' : '#1e293b'}
                    />
                    <XAxis type="number" tick={{ fill: isLight ? '#475569' : '#94a3b8', fontSize: 11 }} />
                    <YAxis
                      type="category"
                      dataKey="label"
                      width={160}
                      tick={{ fill: isLight ? '#475569' : '#94a3b8', fontSize: 11 }}
                    />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: isLight ? '#ffffff' : '#0f172a',
                        borderColor: isLight ? '#cbd5e1' : '#334155',
                        color: isLight ? '#0f172a' : '#f8fafc',
                        borderRadius: 10,
                        fontSize: 12,
                      }}
                      labelFormatter={(_l, payload) => payload?.[0]?.payload?.fullCaption || ''}
                    />
                    <Bar
                      dataKey="views"
                      fill={cfg.accent}
                      radius={[0, 6, 6, 0]}
                      maxBarSize={24}
                      className="cursor-pointer"
                      onClick={(d) => d?.id && navigate(`/social/posts/${d.id}`)}
                    />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>
          )}

          {/* 3-Tab Studio: Posts, Comments, Publish */}
          <div className="bg-slate-900 border border-slate-800 rounded-2xl overflow-hidden">
            <div className="flex items-center gap-1 px-5 pt-3 border-b border-slate-800">
              {[
                { key: 'posts', label: `All Posts & Diagnostics (${posts.length})` },
                { key: 'comments', label: `Comments & AI Replies (${comments.length})` },
                { key: 'publish', label: `Create / Schedule ${cfg.key} Post` },
              ].map((t) => (
                <button
                  key={t.key}
                  type="button"
                  onClick={() => setTab(t.key)}
                  className={`px-4 py-2.5 text-xs font-semibold border-b-2 transition-colors ${
                    tab === t.key
                      ? 'border-red-600 text-slate-100'
                      : 'border-transparent text-slate-400 hover:text-slate-200'
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </div>

            <div className="p-5">
              {tab === 'posts' && (
                <div className="divide-y divide-slate-800">
                  {posts.length === 0 ? (
                    <p className="text-xs text-slate-400 py-8 text-center">
                      No posts synced yet. Click &ldquo;Sync Posts &amp; Comments&rdquo; above.
                    </p>
                  ) : (
                    posts.map((p) => (
                      <div
                        key={p.id}
                        className="py-3.5 flex flex-wrap sm:flex-nowrap items-center justify-between gap-4"
                      >
                        <div className="flex items-center gap-3.5 min-w-0">
                          {p.mediaUrl && (
                            <img
                              src={p.mediaUrl}
                              alt="Post"
                              referrerPolicy="no-referrer"
                              className="w-16 h-16 object-cover rounded-lg border border-slate-700 shrink-0"
                            />
                          )}
                          <div className="min-w-0">
                            <Link
                              to={`/social/posts/${p.id}`}
                              className="text-sm font-semibold hover:text-red-400 line-clamp-1"
                            >
                              {p.caption || 'Untitled Post'}
                            </Link>
                            <div className="flex flex-wrap items-center gap-2.5 text-xs text-slate-400 mt-1">
                              <span>{Number(p.views || 0).toLocaleString()} views</span>
                              <span>·</span>
                              <span>{Number(p.likes || 0)} likes</span>
                              <span>·</span>
                              <span>{Number(p.comments || 0)} comments</span>
                              <span>·</span>
                              <span>{p.engagementRate}% eng</span>
                              {p.diagnosisStatus && <DiagnosisBadge status={p.diagnosisStatus} />}
                            </div>
                          </div>
                        </div>

                        <div className="flex items-center gap-2 shrink-0">
                          <button
                            type="button"
                            onClick={() => handleOptimizePost(p.id)}
                            disabled={optimizingPostId !== null}
                            className="inline-flex items-center gap-1 text-xs bg-red-600 hover:bg-red-500 disabled:opacity-50 text-white px-3 py-1.5 rounded-lg font-medium"
                          >
                            <Zap className="w-3.5 h-3.5" />
                            {optimizingPostId === p.id ? 'Optimizing...' : 'Optimize'}
                          </button>
                          <Link
                            to={`/social/posts/${p.id}`}
                            className="text-xs bg-slate-800 hover:bg-slate-700 px-3 py-1.5 rounded-lg font-medium"
                          >
                            Full Details →
                          </Link>
                        </div>
                      </div>
                    ))
                  )}
                </div>
              )}

              {tab === 'comments' && (
                <div className="space-y-3">
                  {comments.length === 0 ? (
                    <p className="text-xs text-slate-400 py-8 text-center flex items-center justify-center gap-2">
                      <MessageSquare className="w-4 h-4" />
                      No comments synced yet for {activeAccount.accountName}. Click Sync above.
                    </p>
                  ) : (
                    comments.map((c) => (
                      <div
                        key={c.id}
                        className="p-4 rounded-xl bg-slate-950/70 border border-slate-800 space-y-2.5 text-xs"
                      >
                        <div className="flex items-center justify-between">
                          <span className="font-semibold">{c.authorName}</span>
                          {c.isReplied && (
                            <span className="text-[10px] font-semibold bg-emerald-500/15 text-emerald-300 px-2 py-0.5 rounded-full">
                              Replied ✓
                            </span>
                          )}
                        </div>
                        <p className="text-sm text-slate-200">{c.text}</p>
                        <div className="flex flex-col sm:flex-row gap-2">
                          <input
                            type="text"
                            value={replyDrafts[c.id] || ''}
                            onChange={(e) =>
                              setReplyDrafts((prev) => ({ ...prev, [c.id]: e.target.value }))
                            }
                            placeholder="Write reply or click AI Draft..."
                            className="flex-1 bg-slate-900 border border-slate-700 rounded-lg px-3 py-2 text-xs"
                          />
                          <button
                            type="button"
                            onClick={() => handleDraftReply(c.id)}
                            disabled={busyCommentId === c.id}
                            className="inline-flex items-center justify-center gap-1 bg-slate-800 hover:bg-slate-700 px-3 py-2 rounded-lg font-medium"
                          >
                            <Sparkles className="w-3.5 h-3.5 text-purple-400" /> AI Draft
                          </button>
                          <button
                            type="button"
                            onClick={() => handleSendReply(c.id)}
                            disabled={busyCommentId === c.id || !(replyDrafts[c.id] || '').trim()}
                            className="inline-flex items-center justify-center gap-1 bg-red-600 hover:bg-red-500 disabled:opacity-50 text-white px-3.5 py-2 rounded-lg font-semibold"
                          >
                            <Send className="w-3.5 h-3.5" /> Reply Live
                          </button>
                        </div>
                      </div>
                    ))
                  )}
                </div>
              )}

              {tab === 'publish' && (
                <div className="max-w-2xl space-y-4 text-xs">
                  <div>
                    <label className="block text-slate-400 mb-1">Caption &amp; Niche Hashtags</label>
                    <textarea
                      rows={5}
                      value={caption}
                      onChange={(e) => setCaption(e.target.value)}
                      placeholder={`Write your ${cfg.key} caption with a hook, CTA & 6-8 niche hashtags...`}
                      className="w-full bg-slate-950 border border-slate-700 rounded-xl p-3 text-sm"
                    />
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div className="sm:col-span-2">
                      <label className="block text-slate-400 mb-1">Public Media URL</label>
                      <input
                        type="url"
                        value={mediaUrl}
                        onChange={(e) => setMediaUrl(e.target.value)}
                        placeholder="https://..."
                        className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-xs"
                      />
                    </div>
                    <div>
                      <label className="block text-slate-400 mb-1">Media Type</label>
                      <select
                        value={mediaType}
                        onChange={(e) => setMediaType(e.target.value)}
                        className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-xs"
                      >
                        <option value="VIDEO">Video / Reel</option>
                        <option value="IMAGE">Image</option>
                        <option value="TEXT">Text / Link</option>
                      </select>
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center gap-3">
                    <input
                      type="datetime-local"
                      value={scheduledAt}
                      onChange={(e) => setScheduledAt(e.target.value)}
                      className="bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-xs"
                    />
                    <button
                      type="button"
                      onClick={() => handlePublishPost(false)}
                      disabled={publishing || !caption.trim()}
                      className="bg-slate-800 hover:bg-slate-700 disabled:opacity-50 px-4 py-2 rounded-lg font-semibold"
                    >
                      {scheduledAt ? 'Schedule Post' : 'Save Draft'}
                    </button>
                    <button
                      type="button"
                      onClick={() => handlePublishPost(true)}
                      disabled={publishing || !caption.trim()}
                      className="inline-flex items-center gap-1.5 bg-red-600 hover:bg-red-500 disabled:opacity-50 text-white px-4 py-2 rounded-lg font-semibold"
                    >
                      <Send className="w-3.5 h-3.5" />
                      {publishing ? 'Publishing...' : `Publish Live to ${cfg.key}`}
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        </>
      )}
    </div>
  );
}
