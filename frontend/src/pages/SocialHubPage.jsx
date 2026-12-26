import { useEffect, useState, useCallback } from 'react';
import {
  Share2,
  Sparkles,
  RefreshCw,
  Trash2,
  Send,
  CheckCircle2,
  Copy,
  Check,
  Plus,
  Youtube,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { api } from '../services/api';
import DiagnosisBadge from '../components/DiagnosisBadge';
import { DashboardSkeleton } from '../components/ui/Skeleton';

const PLATFORM_META = {
  YOUTUBE: { label: 'YouTube', badge: 'bg-red-500/15 text-red-400 border-red-500/30' },
  INSTAGRAM: { label: 'Instagram', badge: 'bg-purple-500/15 text-purple-300 border-purple-500/30' },
  FACEBOOK: { label: 'Facebook', badge: 'bg-sky-500/15 text-sky-300 border-sky-500/30' },
  TIKTOK: { label: 'TikTok', badge: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30' },
};

export default function SocialHubPage() {
  const { activeAccountId } = useAuth();
  const [loading, setLoading] = useState(true);
  const [data, setData] = useState(null);
  const [ytVideos, setYtVideos] = useState([]);
  const [tab, setTab] = useState('composer'); // 'composer' | 'posts' | 'accounts'
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');

  // Cross-Post Composer state
  const [selectedAccountIds, setSelectedAccountIds] = useState([]);
  const [repurposeVideoId, setRepurposeVideoId] = useState('');
  const [topic, setTopic] = useState('');
  const [caption, setCaption] = useState('');
  const [mediaUrl, setMediaUrl] = useState('');
  const [mediaType, setMediaType] = useState('VIDEO');
  const [scheduledAt, setScheduledAt] = useState('');
  const [adapting, setAdapting] = useState(false);
  const [adaptations, setAdaptations] = useState(null);
  const [posting, setPosting] = useState(false);
  const [copiedKey, setCopiedKey] = useState('');

  // Manual Token Connect state (Facebook / Instagram / TikTok)
  const [manualPlatform, setManualPlatform] = useState('INSTAGRAM');
  const [manualAccountId, setManualAccountId] = useState('');
  const [manualAccountName, setManualAccountName] = useState('');
  const [manualHandle, setManualHandle] = useState('');
  const [manualToken, setManualToken] = useState('');
  const [syncingAccId, setSyncingAccId] = useState(null);

  // Inline post caption editing
  const [editingPostId, setEditingPostId] = useState(null);
  const [editingCaption, setEditingCaption] = useState('');

  const loadAll = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [ov, vids] = await Promise.all([
        api.getSocialOverview(),
        activeAccountId ? api.listVideos({ accountId: activeAccountId }) : Promise.resolve({ videos: [] }),
      ]);
      setData(ov);
      setYtVideos(vids.videos || []);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [activeAccountId]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const toggleAccountSelect = (id) => {
    setSelectedAccountIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  const handleAiAdapt = async () => {
    setAdapting(true);
    setError('');
    setNotice('');
    try {
      const res = await api.aiAdaptCrossPlatform({
        topic: topic.trim() || undefined,
        youtubeVideoId: repurposeVideoId || undefined,
      });
      setAdaptations(res.adaptations);
      if (!caption && res.adaptations?.instagram?.caption) {
        setCaption(res.adaptations.instagram.caption);
      }
      setNotice('AI generated native captions & hashtags for Instagram, TikTok & Facebook!');
    } catch (err) {
      setError(err.message);
    } finally {
      setAdapting(false);
    }
  };

  const handlePublishOrSchedule = async (publishNow) => {
    if (selectedAccountIds.length === 0 || !caption.trim()) {
      setError('Select at least one connected social account and write a caption.');
      return;
    }
    setPosting(true);
    setError('');
    setNotice('');
    try {
      const res = await api.createCrossPost({
        accountIds: selectedAccountIds,
        caption: caption.trim(),
        mediaUrl: mediaUrl.trim() || undefined,
        mediaType,
        scheduledAt: scheduledAt ? new Date(scheduledAt).toISOString() : undefined,
        publishNow,
      });
      setNotice(res.message);
      await loadAll();
    } catch (err) {
      setError(err.message);
    } finally {
      setPosting(false);
    }
  };

  const handleOAuthConnect = async (provider) => {
    setError('');
    try {
      const res = provider === 'meta' ? await api.getMetaAuthUrl() : await api.getTikTokAuthUrl();
      if (res.url) window.location.href = res.url;
    } catch (err) {
      setError(err.message);
    }
  };

  const handleManualConnect = async (e) => {
    e.preventDefault();
    setError('');
    setNotice('');
    try {
      const res = await api.connectManualSocial({
        platform: manualPlatform,
        accountId: manualAccountId,
        accountName: manualAccountName,
        handle: manualHandle,
        accessToken: manualToken,
      });
      setNotice(res.message);
      setManualAccountId('');
      setManualAccountName('');
      setManualHandle('');
      setManualToken('');
      await loadAll();
    } catch (err) {
      setError(err.message);
    }
  };

  const handleSyncAccount = async (id) => {
    setSyncingAccId(id);
    setError('');
    setNotice('');
    try {
      const res = await api.syncSocialAccount(id);
      setNotice(res.message);
      await loadAll();
    } catch (err) {
      setError(err.message);
    } finally {
      setSyncingAccId(null);
    }
  };

  const handleSavePostEdit = async (postId) => {
    try {
      const res = await api.updateSocialPost(postId, { caption: editingCaption });
      setNotice(res.message);
      setEditingPostId(null);
      await loadAll();
    } catch (err) {
      setError(err.message);
    }
  };

  if (loading) return <DashboardSkeleton />;

  const platforms = data?.platforms || {};
  const accounts = data?.accounts || [];
  const posts = data?.recentPosts || [];

  return (
    <div className="w-full max-w-[1680px] mx-auto space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold tracking-tight flex items-center gap-2">
            <Share2 className="w-6 h-6 text-red-500" />
            Unified Social Hub (YouTube · Instagram · Facebook · TikTok)
          </h2>
          <p className="text-sm text-slate-400">
            Manage all platforms, repurpose YouTube videos into Reels/TikToks/Posts, diagnose
            engagement &amp; publish from one dashboard
          </p>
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

      {/* 4-Platform Unified KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        {(['YOUTUBE', 'INSTAGRAM', 'FACEBOOK', 'TIKTOK']).map((key) => {
          const stats = platforms[key] || { connected: 0, followers: 0, views: 0, posts: 0 };
          const meta = PLATFORM_META[key];
          return (
            <div key={key} className="bg-slate-900 border border-slate-800 rounded-2xl p-5 space-y-2">
              <div className="flex items-center justify-between">
                <span className={`text-[11px] font-bold px-2.5 py-0.5 rounded-full border ${meta.badge}`}>
                  {meta.label}
                </span>
                <span className="text-[11px] text-slate-400">
                  {stats.connected > 0 ? `${stats.connected} connected` : 'Not connected'}
                </span>
              </div>
              <p className="text-2xl font-bold tracking-tight">
                {Number(stats.followers || 0).toLocaleString()}
                <span className="text-xs font-normal text-slate-400 ml-1.5">followers</span>
              </p>
              <p className="text-xs text-slate-400">
                {Number(stats.views || 0).toLocaleString()} views · {stats.posts} posts
              </p>
            </div>
          );
        })}
      </div>

      {/* Clean 3-Tab Workspace */}
      <div className="bg-slate-900 border border-slate-800 rounded-2xl overflow-hidden">
        <div className="flex items-center gap-1 px-5 pt-3 border-b border-slate-800">
          {[
            { key: 'composer', label: 'Cross-Post & AI Repurpose' },
            { key: 'posts', label: `All Posts & Diagnostics (${posts.length})` },
            { key: 'accounts', label: `Connected Accounts (${accounts.length})` },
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
          {/* TAB 1: Cross-Post Composer & YouTube Repurposer */}
          {tab === 'composer' && (
            <div className="grid grid-cols-1 lg:grid-cols-5 gap-6">
              <div className="lg:col-span-3 space-y-4 text-xs">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-slate-400 mb-1 flex items-center gap-1">
                      <Youtube className="w-3.5 h-3.5 text-red-400" />
                      Repurpose From YouTube Video (optional)
                    </label>
                    <select
                      value={repurposeVideoId}
                      onChange={(e) => setRepurposeVideoId(e.target.value)}
                      className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-xs"
                    >
                      <option value="">— Custom Topic —</option>
                      {ytVideos.map((v) => (
                        <option key={v.id} value={v.id}>
                          {v.title}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block text-slate-400 mb-1">Topic / Campaign Idea</label>
                    <input
                      type="text"
                      value={topic}
                      onChange={(e) => setTopic(e.target.value)}
                      placeholder="e.g. GTA 6 Storm Delivery Reel"
                      className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-xs"
                    />
                  </div>
                </div>

                <button
                  type="button"
                  onClick={handleAiAdapt}
                  disabled={adapting}
                  className="btn-primary-ink inline-flex items-center gap-1.5 disabled:opacity-50 px-4 py-2 rounded-lg font-semibold"
                >
                  <Sparkles className={`w-3.5 h-3.5 ${adapting ? 'animate-spin' : ''}`} />
                  {adapting
                    ? 'Generating IG, TikTok & FB Captions...'
                    : 'AI Adapt for Instagram, TikTok & Facebook'}
                </button>

                <div>
                  <label className="block text-slate-400 mb-1">Post Caption &amp; Hashtags</label>
                  <textarea
                    rows={5}
                    value={caption}
                    onChange={(e) => setCaption(e.target.value)}
                    placeholder="Write caption or click AI Adapt above to auto-fill..."
                    className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3.5 py-2.5 text-sm"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div className="sm:col-span-2">
                    <label className="block text-slate-400 mb-1">
                      Public Media URL (Image/Video for IG/TikTok/FB)
                    </label>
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

                <div className="space-y-2">
                  <label className="block text-slate-400">Target Connected Accounts</label>
                  {accounts.length === 0 ? (
                    <p className="text-slate-400 bg-slate-950/70 p-3 rounded-xl border border-slate-800">
                      No Facebook, Instagram, or TikTok accounts connected yet. Open the{' '}
                      <button
                        type="button"
                        onClick={() => setTab('accounts')}
                        className="text-red-400 font-semibold underline"
                      >
                        Connected Accounts
                      </button>{' '}
                      tab to link them (or still use AI Adapt to copy ready captions!).
                    </p>
                  ) : (
                    <div className="flex flex-wrap gap-2">
                      {accounts.map((acc) => {
                        const checked = selectedAccountIds.includes(acc.id);
                        return (
                          <button
                            key={acc.id}
                            type="button"
                            onClick={() => toggleAccountSelect(acc.id)}
                            className={`px-3 py-1.5 rounded-lg border text-xs font-medium transition-colors ${
                              checked
                                ? 'bg-red-600 text-white border-red-600'
                                : 'bg-slate-950 border-slate-700 text-slate-300'
                            }`}
                          >
                            [{acc.platform}] {acc.accountName}
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-3 pt-2">
                  <input
                    type="datetime-local"
                    value={scheduledAt}
                    onChange={(e) => setScheduledAt(e.target.value)}
                    className="bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-xs"
                  />
                  <button
                    type="button"
                    onClick={() => handlePublishOrSchedule(false)}
                    disabled={posting || accounts.length === 0}
                    className="bg-slate-800 hover:bg-slate-700 disabled:opacity-50 px-4 py-2 rounded-lg font-semibold"
                  >
                    {scheduledAt ? 'Schedule Cross-Post' : 'Save Draft'}
                  </button>
                  <button
                    type="button"
                    onClick={() => handlePublishOrSchedule(true)}
                    disabled={posting || accounts.length === 0}
                    className="inline-flex items-center gap-1.5 bg-red-600 hover:bg-red-500 disabled:opacity-50 text-white px-4 py-2 rounded-lg font-semibold"
                  >
                    <Send className="w-3.5 h-3.5" />
                    {posting ? 'Publishing...' : 'Publish Live Now'}
                  </button>
                </div>
              </div>

              {/* AI Platform-Native Adaptations Preview */}
              <div className="lg:col-span-2 space-y-3 text-xs">
                <h3 className="text-sm font-bold">Platform-Native AI Adaptations</h3>
                {!adaptations ? (
                  <div className="p-6 rounded-xl bg-slate-950/70 border border-slate-800 text-slate-400 text-center">
                    Click <strong>AI Adapt</strong> to generate tailored Instagram, TikTok &amp;
                    Facebook posts from any topic or YouTube video.
                  </div>
                ) : (
                  ['instagram', 'tiktok', 'facebook'].map((pKey) => {
                    const item = adaptations[pKey];
                    if (!item) return null;
                    return (
                      <div
                        key={pKey}
                        className="p-3.5 rounded-xl bg-slate-950/70 border border-slate-800 space-y-2"
                      >
                        <div className="flex items-center justify-between">
                          <span className="font-bold uppercase text-slate-200">{pKey}</span>
                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => setCaption(item.caption)}
                              className="text-[11px] text-red-400 hover:underline font-semibold"
                            >
                              Use in Composer
                            </button>
                            <button
                              type="button"
                              onClick={async () => {
                                await navigator.clipboard.writeText(item.caption);
                                setCopiedKey(pKey);
                                setTimeout(() => setCopiedKey(''), 2000);
                              }}
                              className="p-1 rounded bg-slate-800 hover:bg-slate-700"
                            >
                              {copiedKey === pKey ? (
                                <Check className="w-3 h-3 text-emerald-400" />
                              ) : (
                                <Copy className="w-3 h-3" />
                              )}
                            </button>
                          </div>
                        </div>
                        <p className="text-slate-300 whitespace-pre-wrap leading-relaxed">
                          {item.caption}
                        </p>
                        {item.bestPostingTip && (
                          <p className="text-[11px] text-emerald-400">Tip: {item.bestPostingTip}</p>
                        )}
                      </div>
                    );
                  })
                )}
              </div>
            </div>
          )}

          {/* TAB 2: All Posts & Diagnostics */}
          {tab === 'posts' && (
            <div className="space-y-3">
              {posts.length === 0 ? (
                <p className="text-xs text-slate-400 py-8 text-center">
                  No Facebook, Instagram, or TikTok posts yet. Connect an account and click Sync, or
                  publish from Cross-Post Composer.
                </p>
              ) : (
                posts.map((p) => (
                  <div
                    key={p.id}
                    className="p-4 rounded-xl bg-slate-950/70 border border-slate-800 space-y-2 text-xs"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <span
                          className={`text-[10px] font-bold px-2 py-0.5 rounded-full border ${
                            PLATFORM_META[p.platform]?.badge
                          }`}
                        >
                          {p.platform}
                        </span>
                        <span className="font-semibold">{p.socialAccount?.accountName}</span>
                        <span className="px-2 py-0.5 rounded bg-slate-800 text-[10px] font-semibold">
                          {p.status}
                        </span>
                        {p.diagnosisStatus && <DiagnosisBadge status={p.diagnosisStatus} />}
                      </div>
                      <div className="text-slate-400">
                        {Number(p.views || 0).toLocaleString()} views · {Number(p.likes || 0)} likes
                        · {p.engagementRate}% eng
                      </div>
                    </div>

                    {editingPostId === p.id ? (
                      <div className="space-y-2">
                        <textarea
                          rows={3}
                          value={editingCaption}
                          onChange={(e) => setEditingCaption(e.target.value)}
                          className="w-full bg-slate-900 border border-slate-700 rounded-lg p-2 text-xs"
                        />
                        <div className="flex gap-2">
                          <button
                            type="button"
                            onClick={() => handleSavePostEdit(p.id)}
                            className="bg-emerald-600 text-white px-3 py-1 rounded-lg font-semibold"
                          >
                            Save Update
                          </button>
                          <button
                            type="button"
                            onClick={() => setEditingPostId(null)}
                            className="bg-slate-800 px-3 py-1 rounded-lg"
                          >
                            Cancel
                          </button>
                        </div>
                      </div>
                    ) : (
                      <div className="flex items-start justify-between gap-3">
                        <p className="text-slate-300 whitespace-pre-wrap line-clamp-3">
                          {p.caption}
                        </p>
                        <button
                          type="button"
                          onClick={() => {
                            setEditingPostId(p.id);
                            setEditingCaption(p.caption);
                          }}
                          className="text-xs text-red-400 hover:underline shrink-0 font-medium"
                        >
                          Edit Caption
                        </button>
                      </div>
                    )}

                    {p.diagnosisSummary && (
                      <p className="text-[11px] text-slate-400">{p.diagnosisSummary}</p>
                    )}
                    {p.errorLog && <p className="text-[11px] text-rose-400">{p.errorLog}</p>}
                  </div>
                ))
              )}
            </div>
          )}

          {/* TAB 3: Connected Social Accounts (Meta FB/IG + TikTok + Quick Token) */}
          {tab === 'accounts' && (
            <div className="grid grid-cols-1 lg:grid-cols-5 gap-6 text-xs">
              <div className="lg:col-span-3 space-y-4">
                <div className="flex flex-wrap items-center gap-2.5">
                  <button
                    type="button"
                    onClick={() => handleOAuthConnect('meta')}
                    className="inline-flex items-center gap-1.5 bg-sky-600 hover:bg-sky-500 text-white font-semibold px-4 py-2 rounded-lg"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    Connect Facebook &amp; Instagram (Meta OAuth)
                  </button>
                  <button
                    type="button"
                    onClick={() => handleOAuthConnect('tiktok')}
                    className="btn-primary-ink inline-flex items-center gap-1.5 font-semibold px-4 py-2 rounded-lg"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    Connect TikTok (OAuth v2)
                  </button>
                </div>

                {accounts.length === 0 ? (
                  <p className="text-slate-400 py-6">No Facebook, Instagram, or TikTok accounts connected yet.</p>
                ) : (
                  <div className="space-y-2.5">
                    {accounts.map((acc) => (
                      <div
                        key={acc.id}
                        className="p-3.5 rounded-xl bg-slate-950/70 border border-slate-800 flex flex-wrap items-center justify-between gap-3"
                      >
                        <div>
                          <div className="flex items-center gap-2">
                            <span
                              className={`text-[10px] font-bold px-2 py-0.5 rounded-full border ${
                                PLATFORM_META[acc.platform]?.badge
                              }`}
                            >
                              {acc.platform}
                            </span>
                            <span className="font-semibold text-sm">{acc.accountName}</span>
                            {acc.handle && <span className="text-slate-400">{acc.handle}</span>}
                          </div>
                          <p className="text-[11px] text-slate-400 mt-1">
                            ID: {acc.accountId} · {Number(acc.followerCount || 0).toLocaleString()}{' '}
                            followers · {acc.postCount} posts
                          </p>
                        </div>

                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => handleSyncAccount(acc.id)}
                            disabled={syncingAccId === acc.id}
                            className="inline-flex items-center gap-1 bg-slate-800 hover:bg-slate-700 px-3 py-1.5 rounded-lg font-medium"
                          >
                            <RefreshCw
                              className={`w-3.5 h-3.5 ${
                                syncingAccId === acc.id ? 'animate-spin' : ''
                              }`}
                            />
                            Sync
                          </button>
                          <button
                            type="button"
                            onClick={async () => {
                              await api.disconnectSocial(acc.id);
                              await loadAll();
                            }}
                            className="p-1.5 rounded-lg bg-slate-800 hover:bg-rose-600/20 text-rose-400"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Quick Developer / Graph Explorer Token Connect */}
              <form
                onSubmit={handleManualConnect}
                className="lg:col-span-2 bg-slate-950/70 border border-slate-800 rounded-2xl p-4 space-y-3 h-fit"
              >
                <h3 className="text-sm font-bold">Quick Token Connect (Dev / Graph Explorer)</h3>
                <p className="text-[11px] text-slate-400">
                  Connect any Facebook Page, Instagram Business ID, or TikTok account directly with
                  an encrypted API access token.
                </p>

                <select
                  value={manualPlatform}
                  onChange={(e) => setManualPlatform(e.target.value)}
                  className="w-full bg-slate-900 border border-slate-700 rounded-lg px-3 py-2 text-xs"
                >
                  <option value="INSTAGRAM">Instagram Business</option>
                  <option value="FACEBOOK">Facebook Page</option>
                  <option value="TIKTOK">TikTok Creator</option>
                </select>

                <input
                  type="text"
                  required
                  value={manualAccountId}
                  onChange={(e) => setManualAccountId(e.target.value)}
                  placeholder="Platform Account / Page ID"
                  className="w-full bg-slate-900 border border-slate-700 rounded-lg px-3 py-2 text-xs"
                />

                <input
                  type="text"
                  required
                  value={manualAccountName}
                  onChange={(e) => setManualAccountName(e.target.value)}
                  placeholder="Account / Page Display Name"
                  className="w-full bg-slate-900 border border-slate-700 rounded-lg px-3 py-2 text-xs"
                />

                <input
                  type="text"
                  value={manualHandle}
                  onChange={(e) => setManualHandle(e.target.value)}
                  placeholder="@handle (optional)"
                  className="w-full bg-slate-900 border border-slate-700 rounded-lg px-3 py-2 text-xs"
                />

                <input
                  type="password"
                  required
                  value={manualToken}
                  onChange={(e) => setManualToken(e.target.value)}
                  placeholder="Access Token (AES-256-GCM encrypted)"
                  className="w-full bg-slate-900 border border-slate-700 rounded-lg px-3 py-2 text-xs"
                />

                <button
                  type="submit"
                  className="w-full bg-red-600 hover:bg-red-500 text-white font-semibold py-2 rounded-lg"
                >
                  Connect Account Securely
                </button>
              </form>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
