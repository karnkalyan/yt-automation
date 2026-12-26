import { useEffect, useState, useCallback, useMemo } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
  Download,
  Printer,
  CheckCircle2,
  Clock,
  ArrowRight,
  ExternalLink,
  Layers,
  Activity,
  Sparkles,
  TrendingUp,
  TrendingDown,
  RefreshCw,
  Calendar,
  Filter,
  AlertTriangle,
  Award,
  BarChart3,
  PieChart as PieChartIcon,
  Eye,
  Users,
} from 'lucide-react';
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  BarChart,
  Bar,
  PieChart,
  Pie,
  Cell,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
} from 'recharts';
import { api } from '../services/api';
import { useTheme } from '../context/ThemeContext';
import { useAuth } from '../context/AuthContext';
import { usePlatform } from '../context/PlatformContext';
import { PLATFORM_THEMES, formatRelativeTime } from '../lib/utils';
import {
  Button,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  CardDescription,
  Badge,
  PlatformBadge,
  Select,
  Tabs,
  TabsList,
  TabsTrigger,
  TabsContent,
} from '../components/ui/shadcn';
import { CountUpNumber, SpotlightCard, AuroraHeader } from '../components/ui/ReactBits';
import DataTable from '../components/ui/DataTable';
import DiagnosisBadge from '../components/DiagnosisBadge';
import { DashboardSkeleton } from '../components/ui/Skeleton';

const REPORT_MODULES = [
  { id: 'all', label: 'Executive Summary (All)', desc: 'Full multi-platform analytics, AI predictions & action audit' },
  { id: 'growth', label: 'Channel Growth & Forecast', desc: 'KPIs, 7-day forecast, Do More / Stop Doing & velocity trend' },
  { id: 'health', label: 'Content Health & Dead Audit', desc: 'Hidden Gems, Over-Edited guardrails, Why Views Stopped & exact fixes' },
  { id: 'seo', label: 'SEO & Optimization History', desc: 'Before → After title/tag changes, SEO funnel & active table' },
  { id: 'platforms', label: 'Multi-Platform Comparison', desc: 'Cross-channel comparison, platform breakdown & account leaderboard' },
];

const TIME_RANGES = [
  { id: 'today', label: 'Today' },
  { id: '24h', label: '24h' },
  { id: '3d', label: '3 Days' },
  { id: '7d', label: '7 Days' },
  { id: '30d', label: '30 Days' },
  { id: 'custom', label: 'Custom' },
];

const PLATFORMS = ['YOUTUBE', 'FACEBOOK', 'INSTAGRAM', 'TIKTOK'];

const STATUS_OPTIONS = [
  { value: 'ALL', label: 'All Health Statuses' },
  { value: 'HEALTHY', label: 'Healthy' },
  { value: 'STUCK_LOW_IMPRESSIONS', label: 'Low Impressions' },
  { value: 'PACKAGING_ISSUE', label: 'Packaging Issue' },
  { value: 'HOOK_ISSUE', label: 'Hook / Retention' },
  { value: 'BOTH_OFF', label: 'Both Off' },
];

function DeltaPill({ value, suffix = '', isPct = false }) {
  const num = Number(value || 0);
  if (num === 0) {
    return (
      <span className="inline-flex items-center gap-0.5 text-[11px] font-semibold px-2 py-0.5 rounded-full bg-slate-800 text-slate-400 border border-slate-700">
        0{suffix}
      </span>
    );
  }
  const positive = num > 0;
  return (
    <span
      className={`inline-flex items-center gap-0.5 text-[11px] font-bold px-2 py-0.5 rounded-full border ${
        positive
          ? 'bg-emerald-500/15 text-emerald-400 border-emerald-500/30'
          : 'bg-rose-500/15 text-rose-400 border-rose-500/30'
      }`}
    >
      {positive ? <TrendingUp className="w-3 h-3" /> : <TrendingDown className="w-3 h-3" />}
      {positive ? '+' : ''}
      {isPct ? `${num}%` : `${num.toLocaleString()}${suffix}`}
    </span>
  );
}

export default function ReportsPage() {
  const { theme } = useTheme();
  const isLight = theme === 'light';
  const { activeAccountId, refreshUser } = useAuth();
  const { activePlatform, activeSocialAccountId, refreshSocialAccounts } = usePlatform();

  // Granular Filter State — defaults strictly to the active selected Platform & Channel from sidebar!
  const activeChannelOrSocialId =
    activePlatform === 'YOUTUBE' ? activeAccountId : activeSocialAccountId;
  const [selectedPlatforms, setSelectedPlatforms] = useState(() =>
    activePlatform ? [activePlatform] : ['YOUTUBE']
  );
  const [selectedAccountId, setSelectedAccountId] = useState(
    () => activeChannelOrSocialId || 'ALL'
  );
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [momentumFilter, setMomentumFilter] = useState('ALL');
  const [reportModule, setReportModule] = useState('growth');
  const [range, setRange] = useState('7d');

  // Keep Reports automatically scoped when user switches Workspace or Channel in the sidebar
  useEffect(() => {
    if (activePlatform) setSelectedPlatforms([activePlatform]);
    const nextAcc = activePlatform === 'YOUTUBE' ? activeAccountId : activeSocialAccountId;
    if (nextAcc) setSelectedAccountId(nextAcc);
  }, [activePlatform, activeAccountId, activeSocialAccountId]);
  const [customStart, setCustomStart] = useState(() => {
    const d = new Date();
    d.setDate(d.getDate() - 14);
    return d.toISOString().slice(0, 10);
  });
  const [customEnd, setCustomEnd] = useState(() => new Date().toISOString().slice(0, 10));

  const [loading, setLoading] = useState(true);
  const [syncing, setSyncing] = useState(false);
  const [syncNotice, setSyncNotice] = useState('');
  const [data, setData] = useState(null);
  const [error, setError] = useState('');

  const loadReports = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const params = {
        range,
        status: statusFilter,
      };
      if (selectedPlatforms.length > 0) {
        params.platforms = selectedPlatforms;
      }
      if (selectedAccountId && selectedAccountId !== 'ALL') {
        params.accountIds = [selectedAccountId];
      }
      if (range === 'custom' && customStart && customEnd) {
        params.startDate = customStart;
        params.endDate = customEnd;
      }
      const res = await api.getReportsOverview(params);
      setData(res);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [range, statusFilter, selectedPlatforms, selectedAccountId, customStart, customEnd]);

  useEffect(() => {
    loadReports();
    window.addEventListener('yt:synced', loadReports);
    return () => window.removeEventListener('yt:synced', loadReports);
  }, [loadReports]);

  const togglePlatform = (plat) => {
    setSelectedAccountId('ALL');
    setSelectedPlatforms((prev) =>
      prev.includes(plat) ? prev.filter((p) => p !== plat) : [...prev, plat]
    );
  };

  const handleLiveSync = async () => {
    setSyncing(true);
    setSyncNotice('');
    setError('');
    try {
      let msg = 'Synced live metrics.';
      if (activePlatform === 'YOUTUBE' && activeAccountId) {
        const res = await api.syncChannel(activeAccountId);
        const removed = res.deletedVideosRemoved || 0;
        msg = `Synced ${res.videosSynced} YouTube videos${
          removed > 0 ? ` · removed ${removed} deleted` : ''
        } · snapshot saved.`;
        await refreshUser();
      } else if (activeSocialAccountId) {
        const res = await api.syncSocialAccount(activeSocialAccountId);
        msg = `Synced ${res.postsSynced || 0} ${activePlatform} posts · snapshot saved.`;
        await refreshSocialAccounts();
      }
      setSyncNotice(msg);
      window.dispatchEvent(new Event('yt:synced'));
      await loadReports();
    } catch (err) {
      setError(`Sync failed: ${err.message}`);
    } finally {
      setSyncing(false);
    }
  };

  const handleDownloadCsv = async () => {
    try {
      const token = localStorage.getItem('yt_saas_token');
      const base = (import.meta.env.VITE_API_URL || '/api').replace(/\/$/, '');
      const res = await fetch(`${base}/reports/export.csv`, {
        headers: token ? { Authorization: `Bearer ${token}` } : {},
      });
      if (!res.ok) throw new Error('CSV export failed');
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `kashtrix-analytics-report-${new Date().toISOString().slice(0, 10)}.csv`;
      a.click();
      URL.revokeObjectURL(url);
    } catch (err) {
      setError(err.message);
    }
  };

  const filteredAvailableAccounts = useMemo(() => {
    const accs = data?.availableAccounts || [];
    if (selectedPlatforms.length === 0) return accs;
    return accs.filter((a) => selectedPlatforms.includes(a.platform));
  }, [data, selectedPlatforms]);

  const chartGridColor = isLight ? '#e2e8f0' : 'rgba(255,255,255,0.07)';
  const chartTickColor = isLight ? '#475569' : '#94a3b8';
  const tooltipStyle = {
    backgroundColor: isLight ? '#ffffff' : '#0f172a',
    borderColor: isLight ? '#cbd5e1' : '#1e293b',
    color: isLight ? '#0f172a' : '#f8fafc',
    borderRadius: 12,
    fontSize: 12,
  };

  const contentColumns = useMemo(
    () => [
      {
        key: 'platform',
        header: 'Platform & Account',
        sortable: true,
        render: (row) => (
          <div className="space-y-1">
            <PlatformBadge platform={row.platform} />
            <p className="text-[11px] font-medium text-slate-300 truncate max-w-[160px]">
              {row.accountName}
            </p>
          </div>
        ),
      },
      {
        key: 'title',
        header: 'Active Content',
        sortable: true,
        render: (row) => (
          <div className="max-w-md">
            <Link
              to={row.link}
              className="font-medium text-zinc-100 hover:underline transition-colors line-clamp-1"
            >
              {row.title}
            </Link>
            <p className="text-[11px] text-slate-400 mt-0.5">
              {row.publishedAt ? new Date(row.publishedAt).toLocaleDateString() : 'Recent'} ·{' '}
              {row.likes.toLocaleString()} likes · {row.comments.toLocaleString()} comments
            </p>
          </div>
        ),
      },
      {
        key: 'views',
        header: 'Live Views',
        sortable: true,
        align: 'right',
        render: (row) => (
          <div className="text-right">
            <p className="font-bold tabular-nums text-slate-100">
              {Number(row.views || 0).toLocaleString()}
            </p>
            {row.viewsDelta !== 0 && (
              <p
                className={`text-[10px] font-semibold tabular-nums ${
                  row.viewsDelta > 0 ? 'text-emerald-400' : 'text-rose-400'
                }`}
              >
                {row.viewsDelta > 0 ? '+' : ''}
                {row.viewsDelta.toLocaleString()} vs baseline
              </p>
            )}
          </div>
        ),
      },
      {
        key: 'seoScore',
        header: 'SEO Score',
        sortable: true,
        align: 'center',
        render: (row) => (
          <Badge
            variant={
              row.seoScore >= 85 ? 'success' : row.seoScore >= 65 ? 'warning' : 'danger'
            }
          >
            {row.seoScore}/100 · {row.grade}
          </Badge>
        ),
      },
      {
        key: 'diagnosisStatus',
        header: 'Health',
        sortable: true,
        render: (row) => <DiagnosisBadge status={row.diagnosisStatus} />,
      },
      {
        key: 'actions',
        header: 'Inspect',
        align: 'right',
        render: (row) => (
          <Link
            to={row.link}
            className="inline-flex items-center gap-1 text-[11px] font-semibold px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-200"
          >
            Open <ExternalLink className="w-3 h-3" />
          </Link>
        ),
      },
    ],
    []
  );

  const historyColumns = useMemo(
    () => [
      {
        key: 'platform',
        header: 'Platform & Account',
        sortable: true,
        render: (item) => (
          <div className="space-y-1">
            <PlatformBadge platform={item.platform} />
            <p className="text-[11px] font-semibold text-slate-200">{item.accountName}</p>
          </div>
        ),
      },
      {
        key: 'afterText',
        header: 'Before → After Change',
        sortable: true,
        render: (item) => (
          <div className="max-w-lg space-y-1">
            <p className="text-[11px] text-slate-500 line-through line-clamp-1">
              {item.beforeText}
            </p>
            <p className="font-semibold text-slate-100 line-clamp-2 flex items-start gap-1.5">
              <ArrowRight className="w-3.5 h-3.5 text-emerald-400 shrink-0 mt-0.5" />
              <span>{item.afterText}</span>
            </p>
            <p className="text-[11px] text-slate-400">{item.details}</p>
          </div>
        ),
      },
      {
        key: 'appliedLive',
        header: 'Status',
        sortable: true,
        render: (item) => (
          <div className="flex flex-col gap-1 items-start">
            {item.appliedLive ? (
              <Badge variant="success">
                <CheckCircle2 className="w-3 h-3" /> Applied Live
              </Badge>
            ) : (
              <Badge variant="warning">
                <Clock className="w-3 h-3" /> Saved Draft
              </Badge>
            )}
            {item.diagnosisAfter && <DiagnosisBadge status={item.diagnosisAfter} />}
          </div>
        ),
      },
      {
        key: 'viewsAfter',
        header: 'Current Views',
        sortable: true,
        align: 'right',
        render: (item) => (
          <div className="text-right">
            <p className="font-bold tabular-nums">
              {Number(item.viewsAfter || 0).toLocaleString()}
            </p>
            <p className="text-[10px] text-slate-400">
              {Number(item.apvAfter || 0).toFixed(1)}% APV/Eng
            </p>
          </div>
        ),
      },
      {
        key: 'timestamp',
        header: 'When',
        sortable: true,
        render: (item) => (
          <span className="text-slate-400 whitespace-nowrap">
            {item.timestamp
              ? new Date(item.timestamp).toLocaleString(undefined, {
                  month: 'short',
                  day: 'numeric',
                  hour: '2-digit',
                  minute: '2-digit',
                })
              : '—'}
          </span>
        ),
      },
      {
        key: 'inspect',
        header: 'Action',
        align: 'right',
        render: (item) => (
          <Link
            to={item.targetLink || '/videos'}
            className="inline-flex items-center gap-1 text-[11px] font-semibold px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-200"
          >
            Inspect <ExternalLink className="w-3 h-3" />
          </Link>
        ),
      },
    ],
    []
  );

  if (loading && !data) return <DashboardSkeleton />;

  const kpis = data?.kpis || {};
  const deltas = data?.deltas || {};
  const perf = data?.performanceSummary || {
    improved: [],
    dropped: [],
    topGainers: [],
    underperforming: [],
  };
  const timeSeries = data?.timeSeries || [];
  const platformSummary = data?.platformSummary || [];
  const leaderboard = data?.accountLeaderboard || [];
  const healthDistribution = data?.healthDistribution || [];
  const funnel = data?.optimizationFunnel || [];
  const activeContent = data?.activeContent || [];
  const changeHistory = data?.changeHistory || [];
  const momentumSummary = data?.momentumSummary || { growing: 0, hiddenGems: 0, stalled: 0, dead: 0, overEdited: 0, newTesting: 0 };
  const channelPlaybook = data?.channelPlaybook || { doMore: [], stopDoing: [], nextPredictions: [], projected7dViews: 0 };
  const momentumFilteredContent = [...activeContent]
    .sort((a, b) => Number(b.views || 0) - Number(a.views || 0))
    .filter((item) => (momentumFilter === 'ALL' ? true : item.momentumStatus === momentumFilter));

  return (
    <div className="w-full max-w-[1680px] mx-auto space-y-5">
      {/* Kashtrix Branded Aurora Header */}
      <AuroraHeader
        title="Reports, Analytics & Change Tracker"
        subtitle="Live database reconciliation, daily snapshot deltas, multi-platform drill-downs & before/after optimization history"
        badge={
          <Badge variant="brand">
            <Activity className="w-3 h-3" />
            Last Synced: {formatRelativeTime(data?.lastSyncedAt)}
          </Badge>
        }
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <Button
              variant="secondary"
              size="sm"
              onClick={handleLiveSync}
              disabled={syncing}
            >
              <RefreshCw className={`w-3.5 h-3.5 ${syncing ? 'animate-spin' : ''}`} />
              {syncing ? 'Syncing Live...' : 'Sync Now'}
            </Button>
            <Button variant="outline" size="sm" onClick={handleDownloadCsv}>
              <Download className="w-3.5 h-3.5" />
              Export CSV
            </Button>
            <Button variant="brand" size="sm" onClick={() => window.print()}>
              <Printer className="w-3.5 h-3.5" />
              Save PDF
            </Button>
          </div>
        }
      />

      {/* Modular Automation Report Selector (Pick Report Type & Generate/Export) */}
      <Card>
        <CardContent className="p-3.5 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-zinc-400 mr-1.5">
              Report Type:
            </span>
            {REPORT_MODULES.map((mod) => (
              <button
                key={mod.id}
                type="button"
                onClick={() => setReportModule(mod.id)}
                className={`px-3 py-1.5 rounded-md text-xs font-semibold border transition-colors cursor-pointer ${
                  reportModule === mod.id
                    ? 'btn-primary-ink border-transparent shadow-xs'
                    : 'bg-zinc-950 text-zinc-400 border-zinc-800 hover:text-zinc-100 hover:border-zinc-700'
                }`}
              >
                {mod.label}
              </button>
            ))}
          </div>
          <span className="text-[11px] text-zinc-500">
            {REPORT_MODULES.find((m) => m.id === reportModule)?.desc}
          </span>
        </CardContent>
      </Card>

      {/* Granular Filter Bar: Time Range + Multi-Platform + Specific Channel + Health Status */}
      <Card>
        <CardContent className="p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            {/* Granular Time-Range Buttons */}
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-zinc-400 mr-1">
                <Calendar className="w-3.5 h-3.5 text-zinc-400" />
                Window:
              </span>
              <div className="inline-flex flex-wrap items-center bg-zinc-950 border border-zinc-800 rounded-md p-0.5 gap-0.5">
                {TIME_RANGES.map((r) => (
                  <button
                    key={r.id}
                    type="button"
                    onClick={() => setRange(r.id)}
                    className={`px-2.5 py-1 rounded text-xs font-semibold transition-colors cursor-pointer ${
                      range === r.id
                        ? 'btn-primary-ink shadow-xs'
                        : 'text-zinc-400 hover:text-zinc-100'
                    }`}
                  >
                    {r.label}
                  </button>
                ))}
              </div>
              {range === 'custom' && (
                <div className="flex items-center gap-1.5 ml-1">
                  <input
                    type="date"
                    value={customStart}
                    onChange={(e) => setCustomStart(e.target.value)}
                    className="h-8 rounded-lg bg-slate-950 border border-slate-700 px-2 text-xs text-slate-200"
                  />
                  <span className="text-xs text-slate-500">to</span>
                  <input
                    type="date"
                    value={customEnd}
                    onChange={(e) => setCustomEnd(e.target.value)}
                    className="h-8 rounded-lg bg-slate-950 border border-slate-700 px-2 text-xs text-slate-200"
                  />
                </div>
              )}
            </div>

            {/* Specific Channel & Status Dropdowns */}
            <div className="flex flex-wrap items-center gap-2">
              <Select
                value={selectedAccountId}
                onChange={(e) => setSelectedAccountId(e.target.value)}
                aria-label="Filter by Channel or Account"
                className="h-8 text-xs min-w-[200px]"
              >
                <option value="ALL">
                  All Accounts ({filteredAvailableAccounts.length})
                </option>
                {filteredAvailableAccounts.map((acc) => (
                  <option key={`${acc.platform}_${acc.id}`} value={acc.id}>
                    [{acc.platform}] {acc.name}
                  </option>
                ))}
              </Select>

              <Select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                aria-label="Filter by Health Status"
                className="h-8 text-xs"
              >
                {STATUS_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </Select>
            </div>
          </div>

          {/* Multi-Select Platform Pills */}
          <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-slate-800/80">
            <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-slate-400">
              <Filter className="w-3.5 h-3.5" />
              Platforms:
            </span>
            <button
              type="button"
              onClick={() => {
                setSelectedPlatforms([]);
                setSelectedAccountId('ALL');
              }}
              className={`px-3 py-1 rounded-md text-xs font-medium border transition-colors cursor-pointer ${
                selectedPlatforms.length === 0
                  ? 'btn-primary-ink border-transparent'
                  : 'bg-zinc-950 border-zinc-800 text-zinc-400 hover:text-zinc-200'
              }`}
            >
              All Connected ({platformSummary.reduce((s, p) => s + p.accounts, 0)})
            </button>
            {PLATFORMS.map((plat) => {
              const active = selectedPlatforms.includes(plat);
              const meta = PLATFORM_THEMES[plat];
              const summary = platformSummary.find((p) => p.platform === plat);
              return (
                <button
                  key={plat}
                  type="button"
                  onClick={() => togglePlatform(plat)}
                  style={
                    active
                      ? { borderColor: meta.hex, backgroundColor: `${meta.hex}22`, color: '#fff' }
                      : undefined
                  }
                  className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold border transition-all ${
                    active
                      ? 'shadow-sm'
                      : 'bg-slate-950 border-slate-800 text-slate-400 hover:text-slate-200'
                  }`}
                >
                  <span
                    className="w-2 h-2 rounded-full"
                    style={{ backgroundColor: meta.hex }}
                  />
                  {meta.label}
                  <span className="text-[10px] opacity-75">({summary?.posts ?? 0})</span>
                </button>
              );
            })}

            {deltas.comparedFrom && (
              <span className="ml-auto text-[11px] text-slate-500">
                Snapshot comparison: {deltas.comparedFrom} → {deltas.comparedTo} (
                {deltas.snapshotDaysAvailable || 1} day
                {(deltas.snapshotDaysAvailable || 1) === 1 ? '' : 's'})
              </span>
            )}
          </div>
        </CardContent>
      </Card>

      {syncNotice && (
        <div className="p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-xs text-emerald-300 flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          {syncNotice}
        </div>
      )}

      {error && (
        <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/30 text-xs text-rose-300">
          {error}
        </div>
      )}

      {/* 4 Animated Delta KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <SpotlightCard accentColor="#4f46e5" className="p-5">
          <div className="flex items-start justify-between gap-2">
            <div>
              <p className="text-xs font-medium text-slate-400 flex items-center gap-1.5">
                <Eye className="w-3.5 h-3.5 text-indigo-400" />
                Active Live Views
              </p>
              <p className="text-3xl font-extrabold tracking-tight mt-1.5 text-white">
                <CountUpNumber value={Number(kpis.totalViews || 0)} />
              </p>
            </div>
            <DeltaPill value={deltas.viewsPct} isPct />
          </div>
          <p className="text-[11px] text-slate-400 mt-2">
            {deltas.views !== 0
              ? `${deltas.views > 0 ? '+' : ''}${deltas.views.toLocaleString()} views delta · `
              : ''}
            {kpis.totalContent || 0} live items (deleted filtered out)
          </p>
        </SpotlightCard>

        <SpotlightCard accentColor="#0ea5e9" className="p-5">
          <div className="flex items-start justify-between gap-2">
            <div>
              <p className="text-xs font-medium text-slate-400 flex items-center gap-1.5">
                <Users className="w-3.5 h-3.5 text-sky-400" />
                Total Audience
              </p>
              <p className="text-3xl font-extrabold tracking-tight mt-1.5 text-white">
                <CountUpNumber value={Number(kpis.totalFollowers || 0)} />
              </p>
            </div>
            <DeltaPill value={deltas.followers} />
          </div>
          <p className="text-[11px] text-slate-400 mt-2">
            Across {kpis.totalAccounts || 0} selected account
            {kpis.totalAccounts === 1 ? '' : 's'}
          </p>
        </SpotlightCard>

        <SpotlightCard accentColor="#10b981" className="p-5">
          <div className="flex items-start justify-between gap-2">
            <div>
              <p className="text-xs font-medium text-slate-400 flex items-center gap-1.5">
                <Award className="w-3.5 h-3.5 text-emerald-400" />
                Avg Kashtrix SEO Score
              </p>
              <p className="text-3xl font-extrabold tracking-tight mt-1.5 text-white">
                <CountUpNumber value={Number(kpis.avgSeoScore || 0)} suffix="/100" />
              </p>
            </div>
            <DeltaPill value={deltas.seo} suffix=" pts" />
          </div>
          <p className="text-[11px] text-slate-400 mt-2">
            {kpis.highSeoCount || 0} high-SEO (≥85) · {kpis.healthyContentCount || 0} healthy
          </p>
        </SpotlightCard>

        <SpotlightCard accentColor="#f59e0b" className="p-5">
          <div className="flex items-start justify-between gap-2">
            <div>
              <p className="text-xs font-medium text-slate-400 flex items-center gap-1.5">
                <Sparkles className="w-3.5 h-3.5 text-amber-400" />
                Optimizations Applied
              </p>
              <p className="text-3xl font-extrabold tracking-tight mt-1.5 text-white">
                <CountUpNumber value={Number(kpis.totalChangesApplied || 0)} />
              </p>
            </div>
            <Badge variant="success">{kpis.liveAppliedCount || 0} live</Badge>
          </div>
          <p className="text-[11px] text-slate-400 mt-2">
            Avg APV / Engagement: {Number(kpis.avgEngagement || 0).toFixed(1)}%
          </p>
        </SpotlightCard>
      </div>

      {/* AI Channel Strategist: Do More · Stop Doing · Next Predictions + Action Table */}
      {(reportModule === 'all' || reportModule === 'growth') && (
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-xs font-semibold uppercase tracking-wider text-emerald-400">
              Do More Of This (Working)
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-2 text-xs text-zinc-300">
            {(channelPlaybook.doMore || []).map((line, idx) => (
              <p key={idx} className="leading-relaxed">• {line}</p>
            ))}
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-xs font-semibold uppercase tracking-wider text-rose-400">
              Stop Doing This (Hurting Reach)
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-2 text-xs text-zinc-300">
            {(channelPlaybook.stopDoing || []).map((line, idx) => (
              <p key={idx} className="leading-relaxed">• {line}</p>
            ))}
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-xs font-semibold uppercase tracking-wider text-sky-400">
              Next Predictions &amp; Top Priority
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-2 text-xs text-zinc-300">
            {(channelPlaybook.nextPredictions || []).map((line, idx) => (
              <p key={idx} className="leading-relaxed">{line}</p>
            ))}
          </CardContent>
        </Card>
      </div>
      )}

      {/* Real-Time Video Progress, Dead / Stalled & Actionable Decision Table */}
      {(reportModule === 'all' || reportModule === 'health') && (
      <Card>
        <CardHeader className="pb-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <CardTitle className="text-sm font-semibold">
                Channel Action Report — Real Status, Why &amp; What To Do Right Now
              </CardTitle>
              <CardDescription className="text-xs">
                Live per-video diagnosis ({deltas.comparedFrom || 'latest'} → {deltas.comparedTo || 'today'}) with Hidden Gem detection, over-editing guardrails &amp; exact next actions
              </CardDescription>
            </div>
            <div className="flex flex-wrap items-center gap-1.5">
              {[
                { id: 'ALL', label: `All (${activeContent.length})` },
                { id: 'GROWING', label: `Growing (${momentumSummary.growing})` },
                { id: 'HIDDEN_GEM', label: `Hidden Gems (${momentumSummary.hiddenGems || 0})` },
                { id: 'OVER_EDITED', label: `Over-Edited (${momentumSummary.overEdited})` },
                { id: 'STALLED', label: `Stalled (${momentumSummary.stalled})` },
                { id: 'DEAD', label: `Dead (${momentumSummary.dead})` },
              ].map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setMomentumFilter(tab.id)}
                  className={`px-2.5 py-1 rounded-md text-xs font-semibold border transition-colors cursor-pointer ${
                    momentumFilter === tab.id
                      ? 'btn-primary-ink border-transparent shadow-xs'
                      : 'bg-zinc-950 text-zinc-400 border-zinc-800 hover:text-zinc-100'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </div>
        </CardHeader>
        <CardContent className="p-0 overflow-x-auto">
          {momentumFilteredContent.length === 0 ? (
            <p className="px-6 py-8 text-center text-xs text-zinc-500">
              No videos match this status in the selected window.
            </p>
          ) : (
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-y border-zinc-800 bg-zinc-950/60 text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
                  <th className="py-2.5 px-4">Video</th>
                  <th className="py-2.5 px-3 text-right">Live Views</th>
                  <th className="py-2.5 px-3 text-right">APV</th>
                  <th className="py-2.5 px-4">Real Status &amp; Why</th>
                  <th className="py-2.5 px-4">What to Do Right Now</th>
                  <th className="py-2.5 px-3 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-800/80 text-xs">
                {momentumFilteredContent.slice(0, 25).map((item) => {
                  const badgeCls =
                    item.momentumStatus === 'GROWING'
                      ? 'bg-emerald-500/15 text-emerald-400 border-emerald-500/30'
                      : item.momentumStatus === 'HIDDEN_GEM'
                        ? 'bg-sky-500/15 text-sky-400 border-sky-500/30'
                        : item.momentumStatus === 'OVER_EDITED'
                          ? 'bg-amber-500/15 text-amber-400 border-amber-500/30'
                          : item.momentumStatus === 'DEAD'
                            ? 'bg-rose-500/15 text-rose-400 border-rose-500/30'
                            : 'bg-zinc-800 text-zinc-300 border-zinc-700';
                  return (
                    <tr key={item.id} className="hover:bg-zinc-900/40 transition-colors align-top">
                      <td className="py-3 px-4 max-w-[260px]">
                        <Link
                          to={item.link}
                          className="font-semibold text-zinc-100 hover:underline line-clamp-2"
                        >
                          {item.title}
                        </Link>
                        {item.lastTitleChange && (
                          <p className="text-[10px] text-zinc-500 truncate mt-0.5">
                            Last edit: {item.lastTitleChange}
                          </p>
                        )}
                      </td>
                      <td className="py-3 px-3 text-right whitespace-nowrap">
                        <p className="font-bold tabular-nums text-zinc-100">
                          {Number(item.views || 0).toLocaleString()}
                        </p>
                        <p
                          className={`text-[10px] font-semibold tabular-nums ${
                            item.viewsDelta > 0
                              ? 'text-emerald-400'
                              : item.viewsDelta < 0
                                ? 'text-rose-400'
                                : 'text-zinc-500'
                          }`}
                        >
                          {item.viewsDelta > 0 ? `+${item.viewsDelta.toLocaleString()}` : '0 delta'}
                        </p>
                      </td>
                      <td className="py-3 px-3 text-right whitespace-nowrap tabular-nums text-zinc-300 font-medium">
                        {item.apv > 0 ? `${item.apv}%` : '0%'}
                      </td>
                      <td className="py-3 px-4 max-w-[320px] space-y-1">
                        <span className={`inline-block text-[10px] font-semibold px-2 py-0.5 rounded border ${badgeCls}`}>
                          {item.statusBadgeText || item.momentumStatus}
                        </span>
                        <p className="text-[11px] text-zinc-400 leading-snug">{item.whyStuck}</p>
                      </td>
                      <td className="py-3 px-4 max-w-[240px]">
                        <p className="text-[11px] font-medium text-zinc-200 leading-snug">
                          {item.recommendedAction}
                        </p>
                      </td>
                      <td className="py-3 px-3 text-right whitespace-nowrap">
                        <Link
                          to={item.link}
                          className="text-xs font-medium text-zinc-300 hover:text-white inline-flex items-center gap-1"
                        >
                          Inspect <ExternalLink className="w-3 h-3" />
                        </Link>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </CardContent>
      </Card>
      )}

      {/* Performance Summary Panel: What Improved vs What Dropped + Top Gainers & Underperformers */}
      {(reportModule === 'all' || reportModule === 'health' || reportModule === 'growth') && (
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
        <Card className="xl:col-span-6">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <TrendingUp className="w-4 h-4 text-emerald-400" />
              What Improved &amp; Top Gainers
            </CardTitle>
            <CardDescription>
              Wins, high-SEO gains, and top-performing active content in this window
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <ul className="space-y-1.5">
              {perf.improved.map((line, i) => (
                <li
                  key={i}
                  className="flex items-start gap-2 text-xs text-emerald-200 bg-emerald-500/10 border border-emerald-500/20 rounded-xl px-3 py-2"
                >
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0 mt-0.5" />
                  <span>{line}</span>
                </li>
              ))}
            </ul>

            <div className="space-y-2">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                Top Gaining Content
              </p>
              {perf.topGainers.length === 0 ? (
                <p className="text-xs text-slate-500">No active content in selection.</p>
              ) : (
                perf.topGainers.map((item) => (
                  <Link
                    key={`${item.platform}_${item.id}`}
                    to={item.link}
                    className="flex items-center justify-between gap-3 p-2.5 rounded-xl bg-slate-950/70 border border-slate-800 hover:border-emerald-500/40 transition-colors"
                  >
                    <div className="min-w-0 flex items-center gap-2">
                      <PlatformBadge platform={item.platform} />
                      <span className="text-xs font-semibold text-slate-100 truncate">
                        {item.title}
                      </span>
                    </div>
                    <div className="text-right shrink-0">
                      <p className="text-xs font-bold tabular-nums text-emerald-400">
                        {item.views.toLocaleString()} views
                      </p>
                      <p className="text-[10px] text-slate-400">SEO {item.seoScore}/100</p>
                    </div>
                  </Link>
                ))
              )}
            </div>
          </CardContent>
        </Card>

        <Card className="xl:col-span-6">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 text-amber-400" />
              What Dropped &amp; Underperforming
            </CardTitle>
            <CardDescription>
              Bottlenecks, low-impression content &amp; items ready for 1-click AI optimization
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <ul className="space-y-1.5">
              {perf.dropped.map((line, i) => (
                <li
                  key={i}
                  className="flex items-start gap-2 text-xs text-amber-200 bg-amber-500/10 border border-amber-500/20 rounded-xl px-3 py-2"
                >
                  <AlertTriangle className="w-3.5 h-3.5 text-amber-400 shrink-0 mt-0.5" />
                  <span>{line}</span>
                </li>
              ))}
            </ul>

            <div className="space-y-2">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                Needs Optimization Priority
              </p>
              {perf.underperforming.length === 0 ? (
                <p className="text-xs text-emerald-400">
                  All selected content is healthy and above SEO benchmark.
                </p>
              ) : (
                perf.underperforming.map((item) => (
                  <Link
                    key={`${item.platform}_${item.id}`}
                    to={item.link}
                    className="flex items-center justify-between gap-3 p-2.5 rounded-xl bg-slate-950/70 border border-slate-800 hover:border-amber-500/40 transition-colors"
                  >
                    <div className="min-w-0 flex items-center gap-2">
                      <PlatformBadge platform={item.platform} />
                      <span className="text-xs font-semibold text-slate-100 truncate">
                        {item.title}
                      </span>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <Badge variant="warning">SEO {item.seoScore}</Badge>
                      <DiagnosisBadge status={item.diagnosisStatus} />
                    </div>
                  </Link>
                ))
              )}
            </div>
          </CardContent>
        </Card>
      </div>
      )}

      {/* Interactive Animated Charts Grid (Recharts + Framer Motion) */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
        {/* Chart 1: Views Over Time Area Chart */}
        {(reportModule === 'all' || reportModule === 'growth') && (
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.35 }}
          className="xl:col-span-7"
        >
          <Card className="h-full">
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Activity className="w-4 h-4 text-emerald-400" />
                Views &amp; Traction Trend
              </CardTitle>
              <CardDescription>
                Daily snapshot &amp; active content views trajectory across selected window
              </CardDescription>
            </CardHeader>
            <CardContent>
              {timeSeries.length === 0 ? (
                <p className="text-xs text-slate-500 py-16 text-center">
                  Sync your channels to start plotting daily trend snapshots.
                </p>
              ) : (
                <div className="h-64">
                  <ResponsiveContainer width="100%" height="100%">
                    <AreaChart data={timeSeries} margin={{ top: 8, right: 12, left: -12, bottom: 0 }}>
                      <CartesianGrid strokeDasharray="3 3" stroke={chartGridColor} />
                      <XAxis dataKey="label" tick={{ fill: chartTickColor, fontSize: 11 }} />
                      <YAxis tick={{ fill: chartTickColor, fontSize: 11 }} />
                      <Tooltip contentStyle={tooltipStyle} />
                      <Area
                        type="monotone"
                        dataKey="views"
                        name="Views"
                        stroke="#10b981"
                        strokeWidth={2}
                        fill="#10b981"
                        fillOpacity={0.12}
                        animationDuration={750}
                      />
                    </AreaChart>
                  </ResponsiveContainer>
                </div>
              )}
            </CardContent>
          </Card>
        </motion.div>
        )}

        {/* Chart 2: SEO Health Distribution Donut */}
        {(reportModule === 'all' || reportModule === 'health') && (
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.4, delay: 0.05 }}
          className="xl:col-span-5"
        >
          <Card className="h-full">
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <PieChartIcon className="w-4 h-4 text-emerald-400" />
                Content Health Distribution
              </CardTitle>
              <CardDescription>
                Live diagnostic breakdown of active synced videos &amp; posts
              </CardDescription>
            </CardHeader>
            <CardContent>
              {healthDistribution.length === 0 ? (
                <p className="text-xs text-slate-500 py-16 text-center">
                  No diagnosed content in current filter.
                </p>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 items-center gap-4">
                  <div className="h-56">
                    <ResponsiveContainer width="100%" height="100%">
                      <PieChart>
                        <Pie
                          data={healthDistribution}
                          dataKey="value"
                          nameKey="name"
                          cx="50%"
                          cy="50%"
                          innerRadius={52}
                          outerRadius={82}
                          paddingAngle={3}
                          animationDuration={750}
                        >
                          {healthDistribution.map((entry) => (
                            <Cell key={entry.key} fill={entry.color} />
                          ))}
                        </Pie>
                        <Tooltip contentStyle={tooltipStyle} />
                      </PieChart>
                    </ResponsiveContainer>
                  </div>
                  <div className="space-y-2">
                    {healthDistribution.map((entry) => (
                      <div
                        key={entry.key}
                        className="flex items-center justify-between gap-2 text-xs p-2 rounded-lg bg-slate-950/60 border border-slate-800"
                      >
                        <span className="flex items-center gap-2">
                          <span
                            className="w-2.5 h-2.5 rounded-full shrink-0"
                            style={{ backgroundColor: entry.color }}
                          />
                          <span className="text-slate-200 font-medium">{entry.name}</span>
                        </span>
                        <span className="font-bold tabular-nums text-white">{entry.value}</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </CardContent>
          </Card>
        </motion.div>
        )}

        {/* Chart 3: Channel Growth Comparison Bar Chart */}
        {(reportModule === 'all' || reportModule === 'platforms') && (
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.4, delay: 0.1 }}
          className="xl:col-span-7"
        >
          <Card className="h-full">
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <BarChart3 className="w-4 h-4 text-sky-400" />
                Channel &amp; Account Comparison
              </CardTitle>
              <CardDescription>
                Live views per connected account colored by authentic platform brand
              </CardDescription>
            </CardHeader>
            <CardContent>
              {leaderboard.length === 0 ? (
                <p className="text-xs text-slate-500 py-14 text-center">No accounts in selection.</p>
              ) : (
                <div className="h-60">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart
                      data={leaderboard.slice(0, 8)}
                      margin={{ top: 8, right: 12, left: -8, bottom: 0 }}
                    >
                      <CartesianGrid strokeDasharray="3 3" stroke={chartGridColor} />
                      <XAxis
                        dataKey="name"
                        tick={{ fill: chartTickColor, fontSize: 10 }}
                        tickFormatter={(v) => (v.length > 14 ? `${v.slice(0, 14)}…` : v)}
                      />
                      <YAxis tick={{ fill: chartTickColor, fontSize: 11 }} />
                      <Tooltip contentStyle={tooltipStyle} />
                      <Bar dataKey="views" name="Views" radius={[8, 8, 0, 0]} animationDuration={700}>
                        {leaderboard.slice(0, 8).map((acc) => (
                          <Cell
                            key={`${acc.platform}_${acc.id}`}
                            fill={PLATFORM_THEMES[acc.platform]?.hex || '#52525b'}
                          />
                        ))}
                      </Bar>
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              )}
            </CardContent>
          </Card>
        </motion.div>
        )}

        {/* Chart 4: Optimization & Revival Funnel */}
        {(reportModule === 'all' || reportModule === 'seo') && (
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.4, delay: 0.15 }}
          className="xl:col-span-5"
        >
          <Card className="h-full">
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Layers className="w-4 h-4 text-purple-400" />
                Optimization &amp; Revival Funnel
              </CardTitle>
              <CardDescription>
                Conversion from active synced items → diagnosed → AI fixed → high SEO → healthy
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-3">
              {funnel.map((step, idx) => (
                <div key={step.stage} className="space-y-1">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-medium text-slate-300">
                      {idx + 1}. {step.stage}
                    </span>
                    <span className="font-bold tabular-nums text-white">
                      {Number(step.count || 0).toLocaleString()}{' '}
                      <span className="text-slate-400 font-normal">({step.pct}%)</span>
                    </span>
                  </div>
                  <div className="h-2.5 w-full rounded-full bg-slate-950 border border-slate-800 overflow-hidden">
                    <motion.div
                      initial={{ width: 0 }}
                      animate={{ width: `${Math.max(4, Math.min(100, step.pct))}%` }}
                      transition={{ duration: 0.65, delay: idx * 0.08 }}
                      className="h-full rounded-full bg-emerald-500"
                    />
                  </div>
                </div>
              ))}
            </CardContent>
          </Card>
        </motion.div>
        )}
      </div>

      {/* Universal DataTable Tabs: Active Content & Change History */}
      {(reportModule === 'all' || reportModule === 'seo' || reportModule === 'platforms') && (
      <Tabs defaultValue="history">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <TabsList>
            <TabsTrigger value="history">
              <Sparkles className="w-3.5 h-3.5" />
              Before → After Change History ({changeHistory.length})
            </TabsTrigger>
            <TabsTrigger value="content">
              <BarChart3 className="w-3.5 h-3.5" />
              Active Content Performance ({activeContent.length})
            </TabsTrigger>
          </TabsList>
        </div>

        <TabsContent value="history">
          <DataTable
            data={changeHistory}
            columns={historyColumns}
            searchPlaceholder="Search changes by title, account, platform..."
            searchKeys={['beforeText', 'afterText', 'accountName', 'platform', 'details']}
            defaultSortKey="timestamp"
            defaultSortDir="desc"
            defaultPageSize={10}
            emptyMessage="No tracked optimization changes in this date range yet. Optimize any video or post to see before/after history here."
          />
        </TabsContent>

        <TabsContent value="content">
          <DataTable
            data={activeContent}
            columns={contentColumns}
            searchPlaceholder="Search active videos & posts by title, account..."
            searchKeys={['title', 'accountName', 'platform', 'diagnosisStatus']}
            defaultSortKey="views"
            defaultSortDir="desc"
            defaultPageSize={10}
            emptyMessage="No active content matches your current filters."
          />
        </TabsContent>
      </Tabs>
      )}
    </div>
  );
}
