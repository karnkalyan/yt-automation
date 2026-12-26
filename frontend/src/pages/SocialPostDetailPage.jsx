import { useEffect, useState, useCallback } from 'react';
import { useParams, Link } from 'react-router-dom';
import {
  ArrowLeft,
  CheckCircle2,
  XCircle,
  Zap,
  Sparkles,
  Send,
  ExternalLink,
  Calendar,
  Film,
  Image as ImageIcon,
  Heart,
  MessageCircle,
  Share2,
  Eye,
  AlertCircle,
  Copy,
} from 'lucide-react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  Cell,
} from 'recharts';
import { api } from '../services/api';
import { useTheme } from '../context/ThemeContext';
import DiagnosisBadge from '../components/DiagnosisBadge';
import SocialMediaPlayer from '../components/SocialMediaPlayer';
import { VideoDetailSkeleton } from '../components/ui/Skeleton';

const PILLAR_COLORS = { GOOD: '#10b981', WARN: '#f59e0b', CRITICAL: '#f43f5e' };
const TAG_BADGE = {
  RANKING: 'bg-emerald-500/15 text-emerald-400 border-emerald-500/30',
  OPPORTUNITY: 'bg-amber-500/15 text-amber-400 border-amber-500/30',
  DEAD: 'bg-rose-500/15 text-rose-400 border-rose-500/30',
};

function getExternalPostUrl(post) {
  if (post?.permalink) return post.permalink;
  if (!post?.externalPostId) return null;
  if (post.platform === 'FACEBOOK') return `https://www.facebook.com/${post.externalPostId}`;
  if (post.platform === 'TIKTOK') {
    const handle = post.socialAccount?.handle?.replace(/^@/, '') || 'creator';
    return `https://www.tiktok.com/@${handle}/video/${post.externalPostId}`;
  }
  return null;
}

export default function SocialPostDetailPage() {
  const { id } = useParams();
  const { theme } = useTheme();
  const isLight = theme === 'light';

  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [caption, setCaption] = useState('');
  const [optimizing, setOptimizing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');
  const [copied, setCopied] = useState(false);
  const [replyDrafts, setReplyDrafts] = useState({});

  const loadDetail = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await api.getSocialPostDetail(id);
      setData(res);
      setCaption(res.post.caption || '');
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    loadDetail();
  }, [loadDetail]);

  const handleOptimize = async () => {
    setOptimizing(true);
    setNotice('');
    setError('');
    try {
      const res = await api.optimizeSocialPost(id);
      setNotice(res.message);
      await loadDetail();
    } catch (err) {
      setError(err.message);
    } finally {
      setOptimizing(false);
    }
  };

  const handleSaveCaption = async () => {
    setSaving(true);
    setNotice('');
    setError('');
    try {
      const res = await api.updateSocialPost(id, { caption });
      setNotice(res.message);
      await loadDetail();
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  };

  const handleCopyCaption = () => {
    navigator.clipboard.writeText(caption || '');
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  if (loading) return <VideoDetailSkeleton />;
  if (error && !data) {
    return (
      <div className="p-4 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-300 text-sm">
        {error}
      </div>
    );
  }

  const { post, scorecard, comments = [] } = data;
  const externalUrl = getExternalPostUrl(post);
  const hashtags = Array.isArray(post.hashtags) ? post.hashtags : [];
  const passedCount = scorecard.checklist.filter((c) => c.passed).length;

  return (
    <div className="w-full max-w-[1680px] mx-auto space-y-6">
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
              <span className="text-[11px] font-bold uppercase px-2 py-0.5 rounded bg-slate-800 border border-slate-700">
                {post.platform} · {post.mediaType || 'POST'}
              </span>
              <h2 className="text-lg font-bold truncate">
                {post.caption?.slice(0, 75) || 'Post Details'}
              </h2>
              {post.diagnosisStatus && <DiagnosisBadge status={post.diagnosisStatus} />}
            </div>
            <p className="text-xs text-slate-400 mt-0.5 flex flex-wrap items-center gap-2">
              <span>{post.socialAccount?.accountName}</span>
              <span>·</span>
              <span className="inline-flex items-center gap-1">
                <Calendar className="w-3 h-3" />
                {post.publishedAt
                  ? new Date(post.publishedAt).toLocaleString()
                  : post.status}
              </span>
              {post.externalPostId && (
                <>
                  <span>·</span>
                  <span className="font-mono text-[11px]">ID: {post.externalPostId}</span>
                </>
              )}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          {externalUrl && (
            <a
              href={externalUrl}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1.5 bg-slate-800 hover:bg-slate-700 border border-slate-700 text-xs font-semibold px-3.5 py-2 rounded-lg"
            >
              <ExternalLink className="w-3.5 h-3.5" />
              Open Live
            </a>
          )}
          <button
            type="button"
            onClick={handleOptimize}
            disabled={optimizing}
            className="inline-flex items-center gap-1.5 bg-red-600 hover:bg-red-500 disabled:opacity-50 text-white text-xs font-semibold px-4 py-2 rounded-lg"
          >
            <Zap className={`w-3.5 h-3.5 ${optimizing ? 'animate-pulse' : ''}`} />
            {optimizing ? 'Optimizing Post...' : '1-Click AI Optimize & Apply'}
          </button>
        </div>
      </div>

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

      {/* Media Preview / Playable Video Player + Complete Post KPIs & Diagnosis */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-4 bg-slate-900 border border-slate-800 rounded-2xl p-4 flex flex-col justify-between space-y-3">
          <SocialMediaPlayer post={post} className="w-full" />

          <div className="grid grid-cols-2 gap-2 text-xs">
            <div className="p-2.5 rounded-xl bg-slate-950/70 border border-slate-800">
              <p className="text-[10px] text-slate-400 uppercase">Status</p>
              <p className="font-semibold mt-0.5">{post.status}</p>
            </div>
            <div className="p-2.5 rounded-xl bg-slate-950/70 border border-slate-800">
              <p className="text-[10px] text-slate-400 uppercase">Hashtags</p>
              <p className="font-semibold mt-0.5">{hashtags.length} detected</p>
            </div>
          </div>
        </div>

        <div className="lg:col-span-8 space-y-4">
          {/* 6 Complete Metrics */}
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
            <div className="bg-slate-900 border border-slate-800 rounded-xl p-4">
              <p className="text-[11px] text-slate-400">Kashtrix SEO Score</p>
              <p className="text-xl font-bold text-emerald-400 mt-1">
                {scorecard.overallScore}/100 ({scorecard.grade})
              </p>
            </div>
            <div className="bg-slate-900 border border-slate-800 rounded-xl p-4">
              <p className="text-[11px] text-slate-400 flex items-center gap-1">
                <Eye className="w-3.5 h-3.5 text-sky-400" /> Views / Reach
              </p>
              <p className="text-xl font-bold mt-1">
                {Math.max(Number(post.views || 0), Number(post.reach || 0)) > 0
                  ? Math.max(Number(post.views || 0), Number(post.reach || 0)).toLocaleString()
                  : Number(post.likes || 0) > 0 || post.mediaType === 'IMAGE'
                    ? 'Reach N/A'
                    : '0'}
              </p>
            </div>
            <div className="bg-slate-900 border border-slate-800 rounded-xl p-4">
              <p className="text-[11px] text-slate-400">Engagement Rate</p>
              <p className="text-xl font-bold text-emerald-400 mt-1">{post.engagementRate || 0}%</p>
            </div>
            <div className="bg-slate-900 border border-slate-800 rounded-xl p-4">
              <p className="text-[11px] text-slate-400 flex items-center gap-1">
                <Heart className="w-3.5 h-3.5 text-rose-400" /> Likes / Reactions
              </p>
              <p className="text-xl font-bold mt-1">{Number(post.likes || 0).toLocaleString()}</p>
            </div>
            <div className="bg-slate-900 border border-slate-800 rounded-xl p-4">
              <p className="text-[11px] text-slate-400 flex items-center gap-1">
                <MessageCircle className="w-3.5 h-3.5 text-amber-400" /> Comments
              </p>
              <p className="text-xl font-bold mt-1">{Number(post.comments || 0).toLocaleString()}</p>
            </div>
            <div className="bg-slate-900 border border-slate-800 rounded-xl p-4">
              <p className="text-[11px] text-slate-400 flex items-center gap-1">
                <Share2 className="w-3.5 h-3.5 text-emerald-400" /> Shares
              </p>
              <p className="text-xl font-bold mt-1">{Number(post.shares || 0).toLocaleString()}</p>
            </div>
          </div>

          {/* Root-Cause Diagnosis Banner */}
          <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4 space-y-1.5">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-400 flex items-center gap-1.5">
                <AlertCircle className="w-4 h-4 text-amber-400" />
                Root-Cause Performance Diagnosis
              </h3>
              {post.diagnosisStatus && <DiagnosisBadge status={post.diagnosisStatus} />}
            </div>
            <p className="text-sm text-slate-200 leading-relaxed">
              {post.diagnosisSummary ||
                'Click "1-Click AI Optimize & Apply" to diagnose caption hooks, CTA clarity, and hashtag reach.'}
            </p>
          </div>
        </div>
      </div>

      {/* Kashtrix Scorecard Chart & Checklist */}
      <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-bold">Kashtrix Content &amp; Hashtag Scorecard</h3>
            <p className="text-xs text-slate-400">
              {passedCount}/{scorecard.checklist.length} optimization checks passed ·{' '}
              {scorecard.hashtagSummary.rankingCount} Ranking ·{' '}
              {scorecard.hashtagSummary.opportunityCount || 0} Opportunities ·{' '}
              {scorecard.hashtagSummary.deadCount} Dead Hashtags
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-center">
          <div className="h-48">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={scorecard.pillars} layout="vertical" margin={{ left: 10, right: 20 }}>
                <XAxis
                  type="number"
                  domain={[0, 100]}
                  unit="%"
                  tick={{ fill: isLight ? '#475569' : '#94a3b8', fontSize: 11 }}
                />
                <YAxis
                  type="category"
                  dataKey="label"
                  width={120}
                  tick={{ fill: isLight ? '#1e293b' : '#e2e8f0', fontSize: 11 }}
                />
                <Tooltip
                  contentStyle={{
                    backgroundColor: isLight ? '#ffffff' : '#0f172a',
                    borderColor: isLight ? '#cbd5e1' : '#334155',
                    color: isLight ? '#0f172a' : '#f8fafc',
                    borderRadius: 10,
                    fontSize: 12,
                  }}
                />
                <Bar dataKey="pct" radius={[0, 6, 6, 0]} maxBarSize={22}>
                  {scorecard.pillars.map((p) => (
                    <Cell key={p.key} fill={PILLAR_COLORS[p.status] || '#64748b'} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
            {scorecard.checklist.map((item) => (
              <div
                key={item.id}
                className={`p-3 rounded-xl border flex items-start gap-2 ${
                  item.passed
                    ? 'bg-emerald-500/5 border-emerald-500/20'
                    : 'bg-rose-500/10 border-rose-500/30'
                }`}
              >
                {item.passed ? (
                  <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                ) : (
                  <XCircle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
                )}
                <span>{item.label}</span>
              </div>
            ))}
          </div>
        </div>

        {/* Ranking vs Dead Hashtags Breakdown Table */}
        <div className="space-y-2.5 pt-2 border-t border-slate-800">
          <h4 className="text-xs font-bold uppercase tracking-wider text-slate-400">
            Hashtag Intelligence Breakdown ({scorecard.hashtagAnalysis.length})
          </h4>
          {scorecard.hashtagAnalysis.length === 0 ? (
            <p className="text-xs text-slate-400">
              No hashtags detected in this post. Click &quot;1-Click AI Optimize &amp; Apply&quot; to
              add targeted niche hashtags.
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="text-[11px] uppercase text-slate-400 border-b border-slate-800">
                  <tr>
                    <th className="py-2 pr-4">Hashtag</th>
                    <th className="py-2 pr-4">Status</th>
                    <th className="py-2 pr-4">Score</th>
                    <th className="py-2">Diagnostic Reason</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/70">
                  {scorecard.hashtagAnalysis.map((h, i) => (
                    <tr key={i}>
                      <td className="py-2 pr-4 font-semibold">{h.hashtag}</td>
                      <td className="py-2 pr-4">
                        <span
                          className={`px-2 py-0.5 rounded-full border text-[10px] font-bold ${
                            TAG_BADGE[h.status] || ''
                          }`}
                        >
                          {h.status}
                        </span>
                      </td>
                      <td className="py-2 pr-4 font-mono">{h.score}/100</td>
                      <td className="py-2 text-slate-400">{h.reason}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>

      {/* Live Caption Editor */}
      <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-bold">Live Caption &amp; Hashtags Editor</h3>
            <p className="text-xs text-slate-400">
              {caption.length} characters ·{' '}
              {post.platform === 'FACEBOOK'
                ? 'Saves directly live to Facebook Page & database'
                : 'Saves optimized caption in Kashtrix & ready to copy/publish'}
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleCopyCaption}
              className="inline-flex items-center gap-1.5 bg-slate-800 hover:bg-slate-700 border border-slate-700 text-xs font-semibold px-3 py-2 rounded-lg"
            >
              <Copy className="w-3.5 h-3.5" />
              {copied ? 'Copied!' : 'Copy'}
            </button>
            <button
              type="button"
              onClick={handleSaveCaption}
              disabled={saving}
              className="inline-flex items-center gap-1.5 bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white text-xs font-semibold px-4 py-2 rounded-lg"
            >
              <CheckCircle2 className="w-4 h-4" />
              {saving ? 'Saving...' : 'Save Update'}
            </button>
          </div>
        </div>
        <textarea
          rows={6}
          value={caption}
          onChange={(e) => setCaption(e.target.value)}
          className="w-full bg-slate-950 border border-slate-700 rounded-xl p-3.5 text-sm focus:outline-none focus:border-red-500"
        />
      </div>

      {/* Post Comments */}
      <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6 space-y-3">
        <h3 className="text-sm font-bold">Post Comments ({comments.length})</h3>
        {comments.length === 0 ? (
          <p className="text-xs text-slate-400">No comments synced for this post yet.</p>
        ) : (
          comments.map((c) => (
            <div
              key={c.id}
              className="p-3.5 rounded-xl bg-slate-950/70 border border-slate-800 space-y-2 text-xs"
            >
              <div className="flex items-center justify-between">
                <span className="font-semibold">{c.authorName}</span>
                {c.isReplied && <span className="text-emerald-400 font-semibold">Replied ✓</span>}
              </div>
              <p className="text-sm text-slate-200">{c.text}</p>
              <div className="flex gap-2">
                <input
                  type="text"
                  value={replyDrafts[c.id] || ''}
                  onChange={(e) => setReplyDrafts((p) => ({ ...p, [c.id]: e.target.value }))}
                  placeholder="Write reply..."
                  className="flex-1 bg-slate-900 border border-slate-700 rounded-lg px-3 py-1.5 text-xs"
                />
                <button
                  type="button"
                  onClick={async () => {
                    const res = await api.draftSocialCommentReply(c.id);
                    setReplyDrafts((p) => ({ ...p, [c.id]: res.draft }));
                  }}
                  className="inline-flex items-center gap-1 bg-slate-800 hover:bg-slate-700 px-3 py-1.5 rounded-lg"
                >
                  <Sparkles className="w-3.5 h-3.5 text-purple-400" /> AI Draft
                </button>
                <button
                  type="button"
                  onClick={async () => {
                    await api.replySocialComment(c.id, replyDrafts[c.id]);
                    setReplyDrafts((p) => ({ ...p, [c.id]: '' }));
                    await loadDetail();
                  }}
                  className="inline-flex items-center gap-1 bg-red-600 hover:bg-red-500 text-white px-3 py-1.5 rounded-lg font-semibold"
                >
                  <Send className="w-3.5 h-3.5" /> Reply
                </button>
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
