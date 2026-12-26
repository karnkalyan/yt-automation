import { useEffect, useState, useCallback } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  Users,
  Eye,
  TrendingUp,
  AlertTriangle,
  BarChart3,
  ShieldAlert,
  Zap,
  ArrowRight,
  CheckCircle2,
  Plus,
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
import { usePlatform } from '../../context/PlatformContext';
import { useTheme } from '../../context/ThemeContext';
import { api } from '../../services/api';
import DiagnosisBadge from '../../components/DiagnosisBadge';
import { DashboardSkeleton } from '../../components/ui/Skeleton';

const HEALTH_ROWS = [
  { key: 'HEALTHY', label: 'Healthy Performers', color: '#10b981' },
  { key: 'PACKAGING_ISSUE', label: 'Caption / CTA Issue', color: '#f59e0b' },
  { key: 'HOOK_ISSUE', label: 'Hook / Scroll-Stop Issue', color: '#f97316' },
  { key: 'STUCK_LOW_IMPRESSIONS', label: 'Low Reach / Impressions', color: '#8b5cf6' },
];

export default function SocialOverviewPage() {
  const navigate = useNavigate();
  const { activePlatform, activeSocialAccountId } = usePlatform();
  const { theme } = useTheme();
  const isLight = theme === 'light';

  const [loading, setLoading] = useState(true);
  const [data, setData] = useState(null);
  const [fixingId, setFixingId] = useState(null);
  const [bulkFixing, setBulkFixing] = useState(false);
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');

  const loadData = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await api.getPlatformOverview(
        activePlatform,
        activeSocialAccountId || undefined
      );
      setData(res);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [activePlatform, activeSocialAccountId]);

  useEffect(() => {
    loadData();
    window.addEventListener('yt:synced', loadData);
    return () => window.removeEventListener('yt:synced', loadData);
  }, [loadData]);

  const handleConnect = async () => {
    try {
      const res =
        activePlatform === 'TIKTOK' ? await api.getTikTokAuthUrl() : await api.getMetaAuthUrl();
      if (res.url) window.location.href = res.url;
    } catch (err) {
      setError(err.message);
    }
  };

  const handleOptimize = async (postId) => {
    setFixingId(postId);
    setNotice('');
    try {
      const res = await api.optimizeSocialPost(postId);
      setNotice(res.message);
      await loadData();
    } catch (err) {
      setError(err.message);
    } finally {
      setFixingId(null);
    }
  };

  const handleBulkFixAll = async () => {
    if (!activeSocialAccountId) return;
    setBulkFixing(true);
    setNotice('');
    setError('');
    try {
      const res = await api.bulkOptimizeSocialAccount(activeSocialAccountId, { maxCount: 15 });
      setNotice(`${res.message} ${res.platformApiNote || ''}`);
      await loadData();
    } catch (err) {
      setError(err.message);
    } finally {
      setBulkFixing(false);
    }
  };

  if (loading) return <DashboardSkeleton />;

  const activeAccount = data?.activeAccount;
  const kpis = data?.kpis || {};
  const posts = data?.posts || [];
  const totalPosts = Math.max(1, posts.length);

  if (!activeAccount) {
    return (
      <div className="max-w-xl mx-auto mt-10 bg-slate-900 border border-slate-800 rounded-2xl p-10 text-center space-y-4">
        <h2 className="text-xl font-bold">Connect Your {activePlatform} Account</h2>
        <p className="text-sm text-slate-400">
          Link your {activePlatform} account to unlock full analytics, post diagnostics, AI caption
          optimization, comments inbox &amp; cross-platform publishing.
        </p>
        <div className="flex justify-center gap-2">
          <button
            type="button"
            onClick={handleConnect}
            className="inline-flex items-center gap-1.5 bg-red-600 hover:bg-red-500 text-white text-xs font-semibold px-4 py-2.5 rounded-lg"
          >
            <Plus className="w-4 h-4" /> Connect {activePlatform}
          </button>
          <Link
            to="/channel-studio"
            className="bg-slate-800 hover:bg-slate-700 text-xs font-semibold px-4 py-2.5 rounded-lg"
          >
            Quick Token Connect →
          </Link>
        </div>
      </div>
    );
  }

  const chartData = posts.slice(0, 8).map((p) => ({
    id: p.id,
    label: (p.caption || 'Untitled Post').slice(0, 22) + '…',
    fullCaption: p.caption || 'Untitled Post',
    views: Number(p.views || p.reach || 0),
    likes: Number(p.likes || 0),
    eng: p.engagementRate || 0,
    score: p.seoScore || 0,
  }));
  const chartMetricKey = chartData.some((d) => d.views > 0) ? 'views' : 'likes';

  const stuckPosts = posts.filter((p) => p.diagnosisStatus && p.diagnosisStatus !== 'HEALTHY').slice(0, 6);

  return (
    <div className="w-full max-w-[1680px] mx-auto space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold tracking-tight">
            {activePlatform.charAt(0) + activePlatform.slice(1).toLowerCase()} Overview
          </h2>
          <p className="text-sm text-slate-400">
            Performance snapshot, engagement diagnostics &amp; priority posts for{' '}
            <span className="font-medium text-slate-200">{activeAccount.accountName}</span>
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleBulkFixAll}
            disabled={bulkFixing || posts.length === 0}
            className="inline-flex items-center gap-1.5 bg-slate-800 hover:bg-slate-700 disabled:opacity-50 border border-slate-700 text-xs font-semibold px-3.5 py-2 rounded-lg"
          >
            <Zap className={`w-3.5 h-3.5 text-amber-400 ${bulkFixing ? 'animate-pulse' : ''}`} />
            {bulkFixing ? 'Bulk Fixing...' : 'Bulk Fix All Posts'}
          </button>
          <Link
            to="/automation"
            className="inline-flex items-center gap-1.5 bg-red-600 hover:bg-red-500 text-white text-xs font-semibold px-4 py-2 rounded-lg"
          >
            <Zap className="w-3.5 h-3.5" /> New / Cross-Post
          </Link>
        </div>
      </div>

      {notice && (
        <div className="p-3.5 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-xs text-emerald-300 flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4" />
          {notice}
        </div>
      )}
      {error && (
        <div className="p-3.5 rounded-xl bg-rose-500/10 border border-rose-500/30 text-xs text-rose-300">
          {error}
        </div>
      )}

      {/* 4 Interactive KPIs */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <button
          type="button"
          onClick={() => navigate('/channel-studio')}
          className="text-left bg-slate-900 border border-slate-800 hover:border-slate-600 rounded-2xl p-5"
        >
          <div className="flex items-center justify-between text-xs text-slate-400 mb-2">
            <span>Followers</span>
            <Users className="w-4 h-4 text-red-400" />
          </div>
          <p className="text-2xl font-bold">{Number(kpis.followers || 0).toLocaleString()}</p>
          <p className="text-xs text-slate-400 mt-1">{kpis.totalPosts || 0} synced posts</p>
        </button>

        <button
          type="button"
          onClick={() => navigate('/videos')}
          className="text-left bg-slate-900 border border-slate-800 hover:border-slate-600 rounded-2xl p-5"
        >
          <div className="flex items-center justify-between text-xs text-slate-400 mb-2">
            <span>Total Views / Reach</span>
            <Eye className="w-4 h-4 text-sky-400" />
          </div>
          <p className="text-2xl font-bold">{Number(kpis.totalViews || 0).toLocaleString()}</p>
          <p className="text-xs text-slate-400 mt-1">
            {Number(kpis.totalLikes || 0).toLocaleString()} likes ·{' '}
            {Number(kpis.totalComments || 0).toLocaleString()} comments
          </p>
        </button>

        <button
          type="button"
          onClick={() => navigate('/script-lab')}
          className="text-left bg-slate-900 border border-slate-800 hover:border-slate-600 rounded-2xl p-5"
        >
          <div className="flex items-center justify-between text-xs text-slate-400 mb-2">
            <span>Avg Engagement / SEO</span>
            <TrendingUp className="w-4 h-4 text-emerald-400" />
          </div>
          <p className="text-2xl font-bold">{kpis.avgEngagementRate || 0}%</p>
          <p className="text-xs text-slate-400 mt-1">
            Avg Kashtrix SEO: <strong className="text-emerald-400">{kpis.avgSeoScore || 0}/100</strong>
          </p>
        </button>

        <button
          type="button"
          onClick={() => navigate('/videos')}
          className="text-left bg-slate-900 border border-slate-800 hover:border-amber-500/60 rounded-2xl p-5"
        >
          <div className="flex items-center justify-between text-xs text-slate-400 mb-2">
            <span>Posts Needing Attention</span>
            <AlertTriangle className="w-4 h-4 text-amber-400" />
          </div>
          <p className="text-2xl font-bold text-amber-400">{kpis.stuckPostsCount || 0}</p>
          <p className="text-xs text-slate-400 mt-1">
            {kpis.unansweredComments || 0} unanswered comments
          </p>
        </button>
      </div>

      {/* Charts Row */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 bg-slate-900 border border-slate-800 rounded-2xl p-5">
          <h3 className="text-sm font-semibold flex items-center gap-2 mb-3">
            <BarChart3 className="w-4 h-4 text-red-400" />
            Recent Post Performance
          </h3>
          <div className="h-60">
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
                  width={155}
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
                  labelFormatter={(_l, p) => p?.[0]?.payload?.fullCaption || ''}
                />
                <Bar
                  dataKey={chartMetricKey}
                  name={chartMetricKey === 'views' ? 'Views' : 'Likes'}
                  fill="#dc2626"
                  radius={[0, 6, 6, 0]}
                  maxBarSize={24}
                  className="cursor-pointer"
                  onClick={(d) => d?.id && navigate(`/social/posts/${d.id}`)}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 flex flex-col justify-between">
          <div>
            <h3 className="text-sm font-semibold flex items-center gap-2 mb-4">
              <ShieldAlert className="w-4 h-4 text-amber-400" />
              Post Health Breakdown
            </h3>
            <div className="space-y-3">
              {HEALTH_ROWS.map((row) => {
                const count = data?.diagnosisBreakdown?.[row.key] || 0;
                const pct = Math.round((count / totalPosts) * 100);
                return (
                  <div key={row.key} className="space-y-1">
                    <div className="flex items-center justify-between text-xs">
                      <span className="text-slate-300 font-medium">{row.label}</span>
                      <span className="font-semibold">
                        {count} <span className="text-slate-400 font-normal">({pct}%)</span>
                      </span>
                    </div>
                    <div className="h-2 rounded-full bg-slate-800 overflow-hidden">
                      <div
                        className="h-full rounded-full"
                        style={{ width: `${pct}%`, backgroundColor: row.color }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          <Link
            to="/videos"
            className="mt-5 pt-3 border-t border-slate-800 text-xs font-semibold text-red-400 inline-flex items-center justify-between"
          >
            <span>Open All Posts &amp; Diagnostics</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>
      </div>

      {/* Priority Posts */}
      <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5">
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-sm font-bold">Priority Posts to Optimize ({stuckPosts.length})</h3>
          <Link to="/videos" className="text-xs text-slate-400 hover:text-slate-200">
            View all →
          </Link>
        </div>
        {stuckPosts.length === 0 ? (
          <p className="text-xs text-slate-400 py-6 text-center">All synced posts are healthy.</p>
        ) : (
          <div className="divide-y divide-slate-800">
            {stuckPosts.map((p) => (
              <div
                key={p.id}
                className="py-3 flex flex-wrap sm:flex-nowrap items-center justify-between gap-4"
              >
                <div className="flex items-center gap-3 min-w-0">
                  {p.mediaUrl && (
                    <img
                      src={p.mediaUrl}
                      alt="Post"
                      referrerPolicy="no-referrer"
                      className="w-14 h-14 object-cover rounded-lg border border-slate-700 shrink-0"
                    />
                  )}
                  <div className="min-w-0">
                    <Link
                      to={`/social/posts/${p.id}`}
                      className="text-sm font-semibold hover:text-red-400 line-clamp-1"
                    >
                      {p.caption || 'Untitled Post'}
                    </Link>
                    <div className="flex flex-wrap items-center gap-2 text-xs text-slate-400 mt-1">
                      <span className="uppercase text-[10px] font-bold px-1.5 py-0.5 rounded bg-slate-800 text-slate-300">
                        {p.mediaType || 'POST'}
                      </span>
                      <span>{Number(p.views || p.reach || 0).toLocaleString()} views</span>
                      <span>·</span>
                      <span>{Number(p.likes || 0).toLocaleString()} likes</span>
                      <span>·</span>
                      <span>{p.engagementRate || 0}% eng</span>
                      {p.seoScore !== undefined && (
                        <>
                          <span>·</span>
                          <span className="font-semibold text-emerald-400">
                            SEO {p.seoScore}/100 ({p.seoGrade})
                          </span>
                        </>
                      )}
                      <DiagnosisBadge status={p.diagnosisStatus} />
                    </div>
                  </div>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => handleOptimize(p.id)}
                    disabled={fixingId !== null}
                    className="inline-flex items-center gap-1 text-xs bg-red-600 hover:bg-red-500 disabled:opacity-50 text-white px-3 py-1.5 rounded-lg font-medium"
                  >
                    <Zap className="w-3.5 h-3.5" />
                    {fixingId === p.id ? 'Optimizing...' : 'Optimize'}
                  </button>
                  <Link
                    to={`/social/posts/${p.id}`}
                    className="text-xs bg-slate-800 hover:bg-slate-700 px-3 py-1.5 rounded-lg font-medium"
                  >
                    Details
                  </Link>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
