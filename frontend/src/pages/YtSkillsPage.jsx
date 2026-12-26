import { useEffect, useState, useCallback, useMemo } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  Sparkles,
  CheckCircle2,
  AlertTriangle,
  RefreshCw,
  Copy,
  Check,
  Type,
  Zap,
  SearchCheck,
  TrendingUp,
  Activity,
  CalendarDays,
  MessageSquare,
  ListOrdered,
  Scissors,
  VolumeX,
  ExternalLink,
  ShieldAlert,
  Target,
  BookOpen,
  Search,
} from 'lucide-react';
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  ReferenceLine,
} from 'recharts';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import { api } from '../services/api';
import {
  Button,
  Badge,
  Card,
  CardHeader,
  CardTitle,
  CardDescription,
  CardContent,
  Input,
  Textarea,
} from '../components/ui/shadcn';
import { DashboardSkeleton } from '../components/ui/Skeleton';

const SKILL_TABS = [
  { id: 'audit', label: 'Channel Audit', skill: 'yt-audit', icon: Target, color: 'text-rose-400' },
  { id: 'package', label: 'Title & Thumb', skill: 'yt-package', icon: Type, color: 'text-amber-400' },
  { id: 'hooks', label: 'Hook Scorer', skill: 'yt-script', icon: Zap, color: 'text-emerald-400' },
  { id: 'seo', label: 'SEO Query Test', skill: 'yt-seo', icon: SearchCheck, color: 'text-sky-400' },
  { id: 'retention', label: 'Retention Leaks', skill: 'yt-retention', icon: Activity, color: 'text-violet-400' },
  { id: 'viral', label: 'Viral Outliers', skill: 'yt-viral', icon: TrendingUp, color: 'text-pink-400' },
  { id: 'plan', label: 'Weekly Plan', skill: 'yt-plan', icon: CalendarDays, color: 'text-teal-400' },
  { id: 'comments', label: 'Comment Triage', skill: 'yt-comment', icon: MessageSquare, color: 'text-orange-400' },
  { id: 'transcript', label: 'Chapters / Shorts / Cuts', skill: 'yt-chapters', icon: Scissors, color: 'text-cyan-400' },
];

const BAND_BADGE = {
  STRONG: 'success',
  WORKABLE: 'warning',
  'NEEDS FIX': 'danger',
  WEAK: 'danger',
  healthy: 'success',
  leaking: 'warning',
  severe: 'danger',
  STEADY: 'success',
  SPORADIC: 'warning',
  EARLY: 'info',
  NO_DATA: 'secondary',
};

function CopyButton({ text, label = 'Copy' }) {
  const [copied, setCopied] = useState(false);
  const handleCopy = () => {
    navigator.clipboard?.writeText(String(text || ''));
    setCopied(true);
    setTimeout(() => setCopied(false), 1600);
  };
  return (
    <Button type="button" variant="outline" size="sm" onClick={handleCopy}>
      {copied ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
      {copied ? 'Copied' : label}
    </Button>
  );
}

export default function YtSkillsPage() {
  const { activeAccountId, activeAccount } = useAuth();
  const { theme } = useTheme();
  const isLight = theme === 'light';
  const [searchParams, setSearchParams] = useSearchParams();

  const initialTab = searchParams.get('tab') || 'audit';
  const [activeTab, setActiveTab] = useState(
    SKILL_TABS.some((t) => t.id === initialTab) ? initialTab : 'audit'
  );

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [audit, setAudit] = useState(null);
  const [catalog, setCatalog] = useState({ skills: [], hookFormulas: { formulas: [], rules: [] } });

  // Title & Thumb Lab state
  const [pkgTitle, setPkgTitle] = useState('');
  const [pkgThumb, setPkgThumb] = useState('');
  const [pkgBatch, setPkgBatch] = useState('');
  const [pkgResults, setPkgResults] = useState([]);
  const [pkgBusy, setPkgBusy] = useState(false);

  // Hook Scorer state
  const [hookInput, setHookInput] = useState('');
  const [hookBatch, setHookBatch] = useState('');
  const [hookResults, setHookResults] = useState([]);
  const [hookSearch, setHookSearch] = useState('');
  const [hookBusy, setHookBusy] = useState(false);

  // SEO Query Test state
  const [seoTitle, setSeoTitle] = useState('');
  const [seoDesc, setSeoDesc] = useState('');
  const [seoTags, setSeoTags] = useState('');
  const [seoQueries, setSeoQueries] = useState('');
  const [seoResult, setSeoResult] = useState(null);
  const [seoBusy, setSeoBusy] = useState(false);

  // Retention Leak Lab state
  const [retVideoId, setRetVideoId] = useState('');
  const [retCsv, setRetCsv] = useState('');
  const [retDuration, setRetDuration] = useState('');
  const [retSrt, setRetSrt] = useState('');
  const [retResult, setRetResult] = useState(null);
  const [retBusy, setRetBusy] = useState(false);

  // Viral Outliers state
  const [viralMin, setViralMin] = useState('1.5');
  const [viralJson, setViralJson] = useState('');
  const [viralResult, setViralResult] = useState(null);
  const [viralBusy, setViralBusy] = useState(false);

  // Comments Triage state
  const [commentPaste, setCommentPaste] = useState('');
  const [commentResult, setCommentResult] = useState(null);
  const [commentBusy, setCommentBusy] = useState(false);

  // Transcript Toolbox state (Chapters / Shorts / Dead-Air)
  const [trMode, setTrMode] = useState('chapters'); // 'chapters' | 'shorts' | 'deadair'
  const [trText, setTrText] = useState('');
  const [trTarget, setTrTarget] = useState('7');
  const [trGap, setTrGap] = useState('0.9');
  const [trResult, setTrResult] = useState(null);
  const [trBusy, setTrBusy] = useState(false);

  const switchTab = (tabId) => {
    setActiveTab(tabId);
    const next = new URLSearchParams(searchParams);
    next.set('tab', tabId);
    setSearchParams(next, { replace: true });
  };

  const loadAudit = useCallback(async () => {
    if (!activeAccountId) {
      setLoading(false);
      return;
    }
    setLoading(true);
    setError('');
    try {
      const [catRes, audRes] = await Promise.all([
        api.getYtSkillsCatalog(),
        api.runYtChannelAudit(activeAccountId),
      ]);
      setCatalog(catRes || { skills: [], hookFormulas: { formulas: [], rules: [] } });
      setAudit(audRes);
      setViralResult(audRes?.outliers || null);
      setCommentResult(audRes?.commentTriage || null);
      if (audRes?.lastTenTitles?.[0] && !pkgTitle) {
        setPkgTitle(audRes.lastTenTitles[0].title || '');
        setSeoTitle(audRes.lastTenTitles[0].title || '');
      }
      if (audRes?.retentionVideos?.[0] && !retVideoId) {
        setRetVideoId(audRes.retentionVideos[0].id);
      }
    } catch (err) {
      setError(err.message || 'Failed to load YT Skills audit.');
    } finally {
      setLoading(false);
    }
  }, [activeAccountId]);

  useEffect(() => {
    loadAudit();
    window.addEventListener('yt:synced', loadAudit);
    return () => window.removeEventListener('yt:synced', loadAudit);
  }, [loadAudit]);

  // Pre-load video if ?videoId= is passed
  useEffect(() => {
    const vid = searchParams.get('videoId');
    if (vid && audit?.lastTenTitles) {
      const found = audit.lastTenTitles.find((v) => v.id === vid);
      if (found) {
        setPkgTitle(found.title || '');
        setSeoTitle(found.title || '');
        setRetVideoId(found.id);
      }
    }
  }, [searchParams, audit]);

  const handleLintTitle = async (useBatch = false) => {
    setPkgBusy(true);
    setError('');
    try {
      const payload = useBatch
        ? {
            titles: pkgBatch
              .split(/\r?\n/)
              .map((s) => s.trim())
              .filter(Boolean),
            thumb: pkgThumb,
          }
        : { title: pkgTitle, thumb: pkgThumb };
      const res = await api.lintYtTitle(payload);
      setPkgResults(res.results || []);
    } catch (err) {
      setError(err.message);
    } finally {
      setPkgBusy(false);
    }
  };

  const handleScoreHook = async (useBatch = false) => {
    setHookBusy(true);
    setError('');
    try {
      const payload = useBatch
        ? {
            hooks: hookBatch
              .split(/\r?\n/)
              .map((s) => s.trim())
              .filter(Boolean),
          }
        : { hook: hookInput };
      const res = await api.scoreYtHook(payload);
      setHookResults(res.results || []);
    } catch (err) {
      setError(err.message);
    } finally {
      setHookBusy(false);
    }
  };

  const handleSeoTest = async () => {
    setSeoBusy(true);
    setError('');
    try {
      const res = await api.runYtSeoTest({
        title: seoTitle,
        description: seoDesc,
        tags: seoTags,
        queries: seoQueries,
      });
      setSeoResult(res);
    } catch (err) {
      setError(err.message);
    } finally {
      setSeoBusy(false);
    }
  };

  const handleRetentionAnalyze = async (source = 'synced') => {
    setRetBusy(true);
    setError('');
    try {
      const payload =
        source === 'csv'
          ? { csvText: retCsv, durationSec: retDuration || null, transcriptText: retSrt }
          : { videoId: retVideoId, transcriptText: retSrt };
      const res = await api.analyzeYtRetention(payload);
      setRetResult(res);
    } catch (err) {
      setError(err.message);
    } finally {
      setRetBusy(false);
    }
  };

  const handleViralAnalyze = async (usePaste = false) => {
    setViralBusy(true);
    setError('');
    try {
      if (usePaste && viralJson.trim()) {
        let parsed = [];
        const raw = viralJson.trim();
        if (raw.startsWith('[') || raw.startsWith('{')) {
          const obj = JSON.parse(raw);
          parsed = Array.isArray(obj) ? obj : obj.videos || [];
        } else {
          // CSV lines: channel,title,views
          parsed = raw
            .split(/\r?\n/)
            .map((l) => l.split(','))
            .filter((p) => p.length >= 3)
            .map((p) => ({
              channel: p[0].trim(),
              title: p[1].trim(),
              views: Number(p[2].replace(/[^\d.]/g, '')) || 0,
            }));
        }
        const res = await api.analyzeYtViralOutliers({
          videos: parsed,
          minMultiple: Number(viralMin) || 1.5,
        });
        setViralResult(res);
      } else {
        const res = await api.analyzeYtViralOutliers({
          accountId: activeAccountId,
          minMultiple: Number(viralMin) || 1.5,
        });
        setViralResult(res);
      }
    } catch (err) {
      setError(`Could not run outlier scan: ${err.message}`);
    } finally {
      setViralBusy(false);
    }
  };

  const handleCommentTriage = async (usePaste = false) => {
    setCommentBusy(true);
    setError('');
    try {
      const payload = usePaste ? { commentsText: commentPaste } : { accountId: activeAccountId };
      const res = await api.triageYtComments(payload);
      setCommentResult(res);
    } catch (err) {
      setError(err.message);
    } finally {
      setCommentBusy(false);
    }
  };

  const handleTranscriptRun = async () => {
    setTrBusy(true);
    setError('');
    try {
      if (trMode === 'chapters') {
        setTrResult(await api.generateYtChapters({ transcriptText: trText, target: Number(trTarget) || 7 }));
      } else if (trMode === 'shorts') {
        setTrResult(await api.findYtShortsMoments({ transcriptText: trText }));
      } else {
        setTrResult(await api.detectYtDeadAir({ transcriptText: trText, minGapSec: Number(trGap) || 0.9 }));
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setTrBusy(false);
    }
  };

  const filteredFormulas = useMemo(() => {
    const all = catalog?.hookFormulas?.formulas || [];
    const q = hookSearch.trim().toLowerCase();
    if (!q) return all;
    return all.filter(
      (f) =>
        f.name.toLowerCase().includes(q) ||
        f.shape.toLowerCase().includes(q) ||
        f.example.toLowerCase().includes(q)
    );
  }, [catalog, hookSearch]);

  const chartGrid = isLight ? '#e2e8f0' : 'rgba(255,255,255,0.06)';
  const chartTick = isLight ? '#475569' : '#a1a1aa';
  const chartTooltipStyle = {
    backgroundColor: isLight ? '#ffffff' : '#18181f',
    border: `1px solid ${isLight ? '#cbd5e1' : '#27272a'}`,
    borderRadius: '8px',
    color: isLight ? '#0f172a' : '#fafafa',
    fontSize: '12px',
  };

  if (loading) return <DashboardSkeleton />;

  return (
    <div className="w-full max-w-[1680px] mx-auto space-y-5">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2.5">
            <h1 className="text-2xl font-bold tracking-tight text-zinc-100">
              YT Skills Auditor &amp; Enhancement Lab
            </h1>
            <Badge variant="brand">11 Skills Active</Badge>
          </div>
          <p className="text-sm text-zinc-400">
            Analyze and enhance{' '}
            <span className="font-semibold text-zinc-200">
              {audit?.account?.channelTitle || activeAccount?.channelTitle || 'your YouTube channel'}
            </span>{' '}
            using deterministic rules from all 11 installed <code className="text-xs">yt-*</code> skills.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <Button variant="outline" size="md" onClick={loadAudit}>
            <RefreshCw className="w-3.5 h-3.5" />
            Re-Run Audit
          </Button>
          <Link to="/channel-studio">
            <Button variant="secondary" size="md">
              Channel SEO Studio
              <ExternalLink className="w-3.5 h-3.5" />
            </Button>
          </Link>
        </div>
      </div>

      {error && (
        <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 px-4 py-3 text-xs text-rose-400 flex items-center gap-2">
          <AlertTriangle className="w-4 h-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* Top KPI Strip */}
      {audit && (
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          <Card className="p-4">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
                Avg Title Score (Last 10)
              </span>
              <Type className="w-4 h-4 text-amber-400" />
            </div>
            <div className="mt-2 flex items-baseline gap-2">
              <span className="text-2xl font-bold text-zinc-100">
                {audit.avgTitleScore !== null ? `${audit.avgTitleScore}/100` : '—'}
              </span>
              {audit.avgTitleScore !== null && (
                <Badge variant={audit.avgTitleScore >= 78 ? 'success' : audit.avgTitleScore >= 56 ? 'warning' : 'danger'}>
                  {audit.avgTitleScore >= 78 ? 'Strong' : audit.avgTitleScore >= 56 ? 'Workable' : 'Needs Fix'}
                </Badge>
              )}
            </div>
          </Card>

          <Card className="p-4">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
                Upload Rhythm
              </span>
              <CalendarDays className="w-4 h-4 text-teal-400" />
            </div>
            <div className="mt-2 flex items-baseline gap-2">
              <span className="text-2xl font-bold text-zinc-100">
                {audit.consistency?.avgGapDays !== null ? `${audit.consistency.avgGapDays}d avg` : '—'}
              </span>
              <Badge variant={BAND_BADGE[audit.consistency?.status] || 'secondary'}>
                {audit.consistency?.status?.replace('_', ' ') || 'No data'}
              </Badge>
            </div>
          </Card>

          <Card className="p-4">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
                Viral Outliers (≥1.5× Med.)
              </span>
              <TrendingUp className="w-4 h-4 text-pink-400" />
            </div>
            <div className="mt-2 flex items-baseline gap-2">
              <span className="text-2xl font-bold text-zinc-100">
                {audit.outliers?.outliers?.length ?? 0}
              </span>
              <span className="text-xs text-zinc-400">
                of {audit.account?.videoCount ?? 0} video{audit.account?.videoCount === 1 ? '' : 's'}
              </span>
            </div>
          </Card>

          <Card className="p-4">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
                Viewer Questions (Topics)
              </span>
              <MessageSquare className="w-4 h-4 text-orange-400" />
            </div>
            <div className="mt-2 flex items-baseline gap-2">
              <span className="text-2xl font-bold text-zinc-100">
                {audit.commentTriage?.counts?.questions ?? 0}
              </span>
              <span className="text-xs text-zinc-400">
                {audit.commentTriage?.counts?.bait ?? 0} bait filtered
              </span>
            </div>
          </Card>
        </div>
      )}

      {/* Skill Navigation Tabs */}
      <div className="flex flex-wrap gap-1.5 rounded-xl border border-zinc-800 bg-zinc-900 p-2">
        {SKILL_TABS.map((t) => {
          const Icon = t.icon;
          const active = activeTab === t.id;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => switchTab(t.id)}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-xs font-semibold border transition-colors cursor-pointer ${
                active
                  ? 'bg-indigo-500/15 text-indigo-400 border-indigo-500/40 nav-rail-active'
                  : 'border-transparent text-zinc-400 hover:bg-zinc-800 hover:text-zinc-100'
              }`}
            >
              <Icon className={`w-3.5 h-3.5 ${active ? 'text-indigo-400' : t.color}`} />
              <span>{t.label}</span>
              <span className="text-[10px] font-mono opacity-60 hidden sm:inline">/{t.skill}</span>
            </button>
          );
        })}
      </div>

      {/* ================= TAB 1: CHANNEL AUDIT (yt-audit) ================= */}
      {activeTab === 'audit' && audit && (
        <div className="space-y-5">
          {/* ONE Biggest Fix Banner */}
          <Card className="border-rose-500/40 bg-zinc-900">
            <CardContent className="p-5 flex flex-wrap items-start justify-between gap-4">
              <div className="space-y-2 max-w-3xl">
                <div className="flex items-center gap-2">
                  <Badge variant="danger">
                    <ShieldAlert className="w-3 h-3" />
                    Single Biggest Fix This Week
                  </Badge>
                  <Badge variant="secondary">{audit.biggestFix?.area}</Badge>
                </div>
                <h2 className="text-lg font-bold text-zinc-100">{audit.biggestFix?.headline}</h2>
                <p className="text-sm text-zinc-300">{audit.biggestFix?.thisWeekAction}</p>
              </div>
              <div className="flex items-center gap-2">
                <Button
                  variant="brand"
                  size="md"
                  onClick={() => {
                    const map = {
                      'yt-retention': 'retention',
                      'yt-package': 'package',
                      'yt-script': 'hooks',
                      'yt-plan': 'plan',
                      'yt-viral': 'viral',
                    };
                    switchTab(map[audit.biggestFix?.skillId] || 'package');
                  }}
                >
                  Open Fix Tool
                  <Sparkles className="w-3.5 h-3.5" />
                </Button>
              </div>
            </CardContent>
          </Card>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            {/* 3 Specific Things Working */}
            <Card className="border-emerald-500/30">
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                  3 Things Already Working (Do Not Break These)
                </CardTitle>
                <CardDescription>Specific observations backed by your synced channel data</CardDescription>
              </CardHeader>
              <CardContent className="space-y-2.5">
                {audit.working.map((item, i) => (
                  <div
                    key={i}
                    className="rounded-lg border border-zinc-800 bg-zinc-950/60 px-3.5 py-2.5 text-xs text-zinc-200 flex items-start gap-2.5"
                  >
                    <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-emerald-500/15 text-emerald-400 text-[10px] font-bold">
                      {i + 1}
                    </span>
                    <span>{item}</span>
                  </div>
                ))}
              </CardContent>
            </Card>

            {/* What NOT to Do Yet */}
            <Card className="border-amber-500/30">
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <AlertTriangle className="w-4 h-4 text-amber-400" />
                  What NOT to Do Yet
                </CardTitle>
                <CardDescription>Guardrails so you focus effort on the real bottleneck</CardDescription>
              </CardHeader>
              <CardContent className="space-y-2.5">
                {audit.doNotDoYet.map((item, i) => (
                  <div
                    key={i}
                    className="rounded-lg border border-zinc-800 bg-zinc-950/60 px-3.5 py-2.5 text-xs text-zinc-200 flex items-start gap-2.5"
                  >
                    <span className="mt-0.5 h-2 w-2 rounded-full bg-amber-400 shrink-0" />
                    <span>{item}</span>
                  </div>
                ))}
              </CardContent>
            </Card>
          </div>

          {/* Upload Rhythm Timeline Chart */}
          {audit.consistency?.timeline?.length >= 2 && (
            <Card>
              <CardHeader>
                <CardTitle>Upload Rhythm &amp; Gap Consistency</CardTitle>
                <CardDescription>{audit.consistency.rhythmNote}</CardDescription>
              </CardHeader>
              <CardContent className="h-56">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={audit.consistency.timeline}>
                    <CartesianGrid stroke={chartGrid} strokeDasharray="3 3" vertical={false} />
                    <XAxis dataKey="label" tick={{ fill: chartTick, fontSize: 11 }} />
                    <YAxis tick={{ fill: chartTick, fontSize: 11 }} unit="d" />
                    <Tooltip contentStyle={chartTooltipStyle} formatter={(v) => [`${v} days`, 'Gap since prev']} />
                    <Bar dataKey="gapDays" fill="#6366f1" radius={[6, 6, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </CardContent>
            </Card>
          )}

          {/* Last 10 Titles As a Set */}
          <Card>
            <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-2">
              <div>
                <CardTitle>Last 10 Titles — Set Audit (yt-package)</CardTitle>
                <CardDescription>
                  Read as a list the way viewers see your channel page.
                  {audit.titleShapeWarning ? ` Warning: ${audit.titleShapeWarning}` : ''}
                </CardDescription>
              </div>
              <Button variant="outline" size="sm" onClick={() => switchTab('package')}>
                Open Title &amp; Thumb Lab
              </Button>
            </CardHeader>
            <CardContent className="overflow-x-auto">
              {audit.lastTenTitles.length === 0 ? (
                <p className="text-xs text-zinc-400 py-4">
                  No uploaded videos yet. Use Title &amp; Thumb Lab and Hook Scorer to pre-validate your first 3 uploads.
                </p>
              ) : (
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-zinc-800 text-[11px] uppercase tracking-wider text-zinc-400">
                      <th className="py-2 pr-3">Title &amp; Mobile Cutoff (40ch)</th>
                      <th className="py-2 px-3">Chars</th>
                      <th className="py-2 px-3">Formula</th>
                      <th className="py-2 px-3">Views</th>
                      <th className="py-2 px-3">Score</th>
                      <th className="py-2 px-3">Top Issue</th>
                      <th className="py-2 pl-3 text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-zinc-800">
                    {audit.lastTenTitles.map((row) => (
                      <tr key={row.id} className="hover:bg-zinc-800/40">
                        <td className="py-2.5 pr-3 max-w-sm">
                          <div className="font-semibold text-zinc-100">{row.title}</div>
                          {row.chars > 40 && (
                            <div className="text-[11px] text-zinc-400 mt-0.5">
                              Mobile: &ldquo;{row.mobilePreview}&rdquo;
                            </div>
                          )}
                        </td>
                        <td className="py-2.5 px-3 font-mono text-zinc-300">{row.chars}</td>
                        <td className="py-2.5 px-3">
                          <Badge variant="secondary">{row.formula}</Badge>
                        </td>
                        <td className="py-2.5 px-3 font-mono text-zinc-200">{row.views.toLocaleString()}</td>
                        <td className="py-2.5 px-3">
                          <Badge variant={BAND_BADGE[row.band] || 'secondary'}>{row.score}/100</Badge>
                        </td>
                        <td className="py-2.5 px-3 text-zinc-400 max-w-xs">
                          {row.issues?.[0]?.message || 'Clean — passes all checks.'}
                        </td>
                        <td className="py-2.5 pl-3 text-right whitespace-nowrap">
                          <div className="inline-flex items-center gap-1.5">
                            <Button
                              variant="outline"
                              size="sm"
                              onClick={() => {
                                setPkgTitle(row.title);
                                switchTab('package');
                              }}
                            >
                              Lint
                            </Button>
                            <Link to={`/videos/${row.id}`}>
                              <Button variant="ghost" size="sm">
                                Edit
                              </Button>
                            </Link>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </CardContent>
          </Card>
        </div>
      )}

      {/* ================= TAB 2: TITLE & THUMB LAB (yt-package) ================= */}
      {activeTab === 'package' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          <Card className="lg:col-span-5">
            <CardHeader>
              <CardTitle>Title &amp; Thumbnail Linter (yt-package)</CardTitle>
              <CardDescription>
                One unit: never repeat the title on the thumbnail. Max 3 words on thumbnail.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-zinc-300">
                  Video Title ({pkgTitle.length}/60 desktop · 40 mobile)
                </label>
                <Input
                  value={pkgTitle}
                  onChange={(e) => setPkgTitle(e.target.value)}
                  placeholder="e.g. How McDonald's Makes $10B From Rent, Not Burgers"
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-zinc-300">
                  Thumbnail Text (3 words max, different words from title)
                </label>
                <Input
                  value={pkgThumb}
                  onChange={(e) => setPkgThumb(e.target.value)}
                  placeholder="e.g. NOT FAST FOOD"
                />
              </div>

              <Button variant="brand" size="md" onClick={() => handleLintTitle(false)} disabled={pkgBusy || !pkgTitle.trim()}>
                {pkgBusy ? 'Checking...' : 'Lint Title + Thumbnail Pairing'}
              </Button>

              <div className="border-t border-zinc-800 pt-4 space-y-2">
                <label className="text-xs font-semibold text-zinc-300">
                  Batch Rank (Write 10 titles, keep top 2 — one per line)
                </label>
                <Textarea
                  rows={6}
                  value={pkgBatch}
                  onChange={(e) => setPkgBatch(e.target.value)}
                  placeholder={'Paste up to 10 candidate titles, one per line...\n'}
                />
                <Button variant="secondary" size="sm" onClick={() => handleLintTitle(true)} disabled={pkgBusy || !pkgBatch.trim()}>
                  Rank All Candidates
                </Button>
              </div>
            </CardContent>
          </Card>

          <Card className="lg:col-span-7">
            <CardHeader>
              <CardTitle>Lint Results &amp; Truncation Previews</CardTitle>
              <CardDescription>Exact rules from yt-package/title.py</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              {pkgResults.length === 0 ? (
                <p className="text-xs text-zinc-400 py-8 text-center">
                  Enter a title and optional 3-word thumbnail text, then click Lint.
                </p>
              ) : (
                pkgResults.map((r, idx) => (
                  <div key={idx} className="rounded-xl border border-zinc-800 bg-zinc-950/60 p-4 space-y-3">
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div>
                        <div className="text-sm font-bold text-zinc-100">{r.title}</div>
                        <div className="text-[11px] text-zinc-400 mt-0.5">
                          {r.chars} chars · Formula: <span className="font-semibold text-zinc-200">{r.formula}</span>
                        </div>
                      </div>
                      <div className="flex items-center gap-2">
                        <Badge variant={BAND_BADGE[r.band] || 'secondary'}>
                          {r.score}/100 · {r.band}
                        </Badge>
                        <CopyButton text={r.title} label="Copy Title" />
                      </div>
                    </div>

                    {/* Desktop vs Mobile Preview */}
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-2 text-xs">
                      <div className="rounded-lg border border-zinc-800 bg-zinc-900 p-2.5">
                        <div className="text-[10px] uppercase tracking-wider text-zinc-400 mb-1">
                          Desktop Search (60 chars)
                        </div>
                        <div className="font-medium text-zinc-100">{r.desktopPreview}</div>
                      </div>
                      <div className="rounded-lg border border-zinc-800 bg-zinc-900 p-2.5">
                        <div className="text-[10px] uppercase tracking-wider text-zinc-400 mb-1">
                          Mobile Home Feed (40 chars)
                        </div>
                        <div className="font-medium text-zinc-100">{r.mobilePreview}</div>
                      </div>
                    </div>

                    {r.issues.length > 0 && (
                      <div className="space-y-1">
                        {r.issues.map((iss, j) => (
                          <div key={j} className="text-xs text-amber-400 flex items-start gap-2">
                            <AlertTriangle className="w-3.5 h-3.5 mt-0.5 shrink-0" />
                            <span>
                              <strong className="uppercase text-[10px] mr-1.5">{iss.key}</strong>
                              {iss.message}
                            </span>
                          </div>
                        ))}
                      </div>
                    )}
                    {r.good.length > 0 && (
                      <div className="space-y-1">
                        {r.good.map((g, j) => (
                          <div key={j} className="text-xs text-emerald-400 flex items-start gap-2">
                            <CheckCircle2 className="w-3.5 h-3.5 mt-0.5 shrink-0" />
                            <span>{g}</span>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                ))
              )}
            </CardContent>
          </Card>
        </div>
      )}

      {/* ================= TAB 3: HOOK SCORER & 21 FORMULAS (yt-script) ================= */}
      {activeTab === 'hooks' && (
        <div className="space-y-5">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
            <Card className="lg:col-span-5">
              <CardHeader>
                <CardTitle>Hook Scorer (yt-script/hookscore.py)</CardTitle>
                <CardDescription>
                  Verdict = 60% mean + 40% weakest property. Target ≥72 (STRONG) before recording.
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-zinc-300">Opening Spoken Line (first 10–15s)</label>
                  <Textarea
                    rows={3}
                    value={hookInput}
                    onChange={(e) => setHookInput(e.target.value)}
                    placeholder="e.g. You think McDonald's sells burgers, but 95% of its profit model depends on one hidden lease."
                  />
                </div>
                <Button variant="brand" size="md" onClick={() => handleScoreHook(false)} disabled={hookBusy || !hookInput.trim()}>
                  {hookBusy ? 'Scoring...' : 'Score Hook'}
                </Button>

                <div className="border-t border-zinc-800 pt-4 space-y-2">
                  <label className="text-xs font-semibold text-zinc-300">
                    Compare Multiple Hooks (one per line)
                  </label>
                  <Textarea
                    rows={5}
                    value={hookBatch}
                    onChange={(e) => setHookBatch(e.target.value)}
                    placeholder="Write 5 hooks off the 21 formulas below and rank them..."
                  />
                  <Button variant="secondary" size="sm" onClick={() => handleScoreHook(true)} disabled={hookBusy || !hookBatch.trim()}>
                    Rank All Hooks
                  </Button>
                </div>
              </CardContent>
            </Card>

            <Card className="lg:col-span-7">
              <CardHeader>
                <CardTitle>5-Property Breakdown</CardTitle>
                <CardDescription>Weakest-link weighting catches dead hooks hidden by high averages.</CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                {hookResults.length === 0 ? (
                  <p className="text-xs text-zinc-400 py-8 text-center">
                    Paste one or more opening lines to score Specificity, Address, Stakes, Curiosity, and Brevity.
                  </p>
                ) : (
                  hookResults.map((h, idx) => (
                    <div key={idx} className="rounded-xl border border-zinc-800 bg-zinc-950/60 p-4 space-y-3">
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <div className="max-w-xl">
                          <div className="text-sm font-semibold text-zinc-100">&ldquo;{h.hook}&rdquo;</div>
                          <div className="text-[11px] text-zinc-400 mt-1">
                            {h.wordCount} words (~{h.estimatedSec}s @150wpm) · Formula:{' '}
                            <span className="text-zinc-200 font-semibold">{h.formula}</span>
                          </div>
                        </div>
                        <Badge variant={BAND_BADGE[h.band] || 'secondary'}>
                          {h.verdict}/100 · {h.band}
                        </Badge>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                        {Object.entries(h.properties).map(([prop, val]) => (
                          <div key={prop} className="space-y-1">
                            <div className="flex justify-between text-[11px]">
                              <span className="font-semibold text-zinc-300">{prop}</span>
                              <span className="font-mono text-zinc-400">{val}</span>
                            </div>
                            <div className="h-2 rounded-full bg-zinc-800 overflow-hidden">
                              <div
                                className={`h-full rounded-full ${
                                  val >= 72 ? 'bg-emerald-500' : val >= 55 ? 'bg-amber-500' : 'bg-rose-500'
                                }`}
                                style={{ width: `${val}%` }}
                              />
                            </div>
                          </div>
                        ))}
                      </div>

                      <div className="rounded-lg border border-zinc-800 bg-zinc-900 px-3 py-2 text-xs text-zinc-300">
                        <strong className="text-amber-400">Weakest ({h.weakest}):</strong> {h.fix}
                      </div>
                    </div>
                  ))
                )}
              </CardContent>
            </Card>
          </div>

          {/* 21 Hook Formulas Library */}
          <Card>
            <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-3">
              <div>
                <CardTitle className="flex items-center gap-2">
                  <BookOpen className="w-4 h-4 text-indigo-400" />
                  21 Proven YouTube Hook Formulas
                </CardTitle>
                <CardDescription>Click any example to load it into the Hook Scorer.</CardDescription>
              </div>
              <div className="relative w-64">
                <Search className="w-3.5 h-3.5 text-zinc-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <Input
                  value={hookSearch}
                  onChange={(e) => setHookSearch(e.target.value)}
                  placeholder="Search 21 formulas..."
                  className="pl-8"
                />
              </div>
            </CardHeader>
            <CardContent className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3">
              {filteredFormulas.map((f) => (
                <div
                  key={f.id}
                  onClick={() => setHookInput(f.example)}
                  className="rounded-xl border border-zinc-800 bg-zinc-950/50 p-3.5 space-y-1.5 hover:border-indigo-500/50 cursor-pointer transition-colors"
                >
                  <div className="text-xs font-bold text-zinc-100">{f.name}</div>
                  <div className="text-[11px] text-zinc-400">{f.shape}</div>
                  <div className="text-xs italic text-indigo-400 pt-1">&ldquo;{f.example}&rdquo;</div>
                  <div className="text-[10px] text-rose-400/90 pt-1">Fails when: {f.failsWhen}</div>
                </div>
              ))}
            </CardContent>
          </Card>
        </div>
      )}

      {/* ================= TAB 4: SEO QUERY TEST (yt-seo) ================= */}
      {activeTab === 'seo' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          <Card className="lg:col-span-6">
            <CardHeader>
              <CardTitle>SEO Query Test (yt-seo)</CardTitle>
              <CardDescription>
                Write the 3 search queries this video should win — check if title + first 2 lines carry every word.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-3">
              <div className="space-y-1">
                <label className="text-xs font-semibold text-zinc-300">Video Title</label>
                <Input value={seoTitle} onChange={(e) => setSeoTitle(e.target.value)} placeholder="Your video title..." />
              </div>
              <div className="space-y-1">
                <label className="text-xs font-semibold text-zinc-300">Description (first 2 lines matter most!)</label>
                <Textarea
                  rows={6}
                  value={seoDesc}
                  onChange={(e) => setSeoDesc(e.target.value)}
                  placeholder="First 2 lines = your search snippet above '...more'. Then chapters & hashtags."
                />
              </div>
              <div className="space-y-1">
                <label className="text-xs font-semibold text-zinc-300">Tags (comma-separated, 15 max)</label>
                <Input value={seoTags} onChange={(e) => setSeoTags(e.target.value)} placeholder="tag1, tag2, tag3..." />
              </div>
              <div className="space-y-1">
                <label className="text-xs font-semibold text-zinc-300">Target Search Queries (one per line)</label>
                <Textarea
                  rows={3}
                  value={seoQueries}
                  onChange={(e) => setSeoQueries(e.target.value)}
                  placeholder={'how mcdonalds makes money\nmcdonalds real estate business model\nfranchise rent vs royalties'}
                />
              </div>
              <Button variant="brand" size="md" onClick={handleSeoTest} disabled={seoBusy}>
                {seoBusy ? 'Testing...' : 'Run Query Test'}
              </Button>
            </CardContent>
          </Card>

          <Card className="lg:col-span-6">
            <CardHeader>
              <CardTitle>Query Coverage &amp; Snippet Check</CardTitle>
              <CardDescription>Honest tag rules: disambiguation only, 15 max.</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              {!seoResult ? (
                <p className="text-xs text-zinc-400 py-8 text-center">
                  Enter title, description, and target search queries to test discoverability.
                </p>
              ) : (
                <>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-2xl font-bold text-zinc-100">{seoResult.score}/100</span>
                    <div className="flex flex-wrap gap-1.5">
                      <Badge variant={seoResult.tagOk ? 'success' : 'warning'}>{seoResult.tagCount}/15 tags</Badge>
                      <Badge variant={seoResult.hasChapters ? 'success' : 'warning'}>
                        {seoResult.hasChapters ? 'Chapters OK' : 'No Chapters'}
                      </Badge>
                      <Badge variant={seoResult.hasHashtags ? 'success' : 'warning'}>
                        {seoResult.hasHashtags ? 'Hashtags OK' : 'No Hashtags'}
                      </Badge>
                    </div>
                  </div>

                  <div className="rounded-lg border border-zinc-800 bg-zinc-950/60 p-3 space-y-1">
                    <div className="text-[10px] uppercase tracking-wider text-zinc-400">
                      Above-the-Fold Search Snippet (First 2 Lines · {seoResult.firstTwoChars} chars)
                    </div>
                    <p className="text-xs text-zinc-200">{seoResult.firstTwoLines || 'Empty'}</p>
                  </div>

                  {seoResult.queryResults.map((qr, i) => (
                    <div key={i} className="rounded-lg border border-zinc-800 bg-zinc-950/60 p-3 space-y-1.5">
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-semibold text-zinc-100">&ldquo;{qr.query}&rdquo;</span>
                        <Badge variant={qr.passed ? 'success' : 'warning'}>{qr.coverage}% match</Badge>
                      </div>
                      {qr.missingFromBoth.length > 0 && (
                        <div className="text-[11px] text-rose-400">
                          Missing from title + first 2 lines: {qr.missingFromBoth.join(', ')}
                        </div>
                      )}
                    </div>
                  ))}

                  {seoResult.issues.map((iss, i) => (
                    <div key={i} className="text-xs text-amber-400 flex items-start gap-2">
                      <AlertTriangle className="w-3.5 h-3.5 mt-0.5 shrink-0" />
                      <span>{iss}</span>
                    </div>
                  ))}
                </>
              )}
            </CardContent>
          </Card>
        </div>
      )}

      {/* ================= TAB 5: RETENTION LEAK LAB (yt-retention) ================= */}
      {activeTab === 'retention' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          <Card className="lg:col-span-4">
            <CardHeader>
              <CardTitle>Retention Leak Lab (yt-retention)</CardTitle>
              <CardDescription>
                Analyze a synced video curve OR paste a YouTube Studio Audience Retention CSV export.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              {audit?.retentionVideos?.length > 0 && (
                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-zinc-300">Synced Video With Curve</label>
                  <select
                    value={retVideoId}
                    onChange={(e) => setRetVideoId(e.target.value)}
                    className="w-full rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-2 text-xs text-zinc-100"
                  >
                    {audit.retentionVideos.map((v) => (
                      <option key={v.id} value={v.id}>
                        {v.title.slice(0, 48)} (Hook -{v.hookLeak}%)
                      </option>
                    ))}
                  </select>
                  <Button variant="brand" size="sm" onClick={() => handleRetentionAnalyze('synced')} disabled={retBusy}>
                    Analyze Synced Curve
                  </Button>
                </div>
              )}

              <div className="space-y-1.5 border-t border-zinc-800 pt-3">
                <label className="text-xs font-semibold text-zinc-300">Or Paste Studio Retention CSV</label>
                <Textarea
                  rows={5}
                  value={retCsv}
                  onChange={(e) => setRetCsv(e.target.value)}
                  placeholder={'0,100\n5,82\n10,71\n20,64\n30,58\n...'}
                />
                <Input
                  value={retDuration}
                  onChange={(e) => setRetDuration(e.target.value)}
                  placeholder="Optional video duration in seconds (e.g. 300)"
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-zinc-300">Optional SRT Transcript (Quotes cliffs!)</label>
                <Textarea
                  rows={3}
                  value={retSrt}
                  onChange={(e) => setRetSrt(e.target.value)}
                  placeholder="Paste .srt to see what was spoken at each cliff..."
                />
              </div>

              <Button variant="secondary" size="md" onClick={() => handleRetentionAnalyze('csv')} disabled={retBusy || !retCsv.trim()}>
                {retBusy ? 'Analyzing...' : 'Analyze Pasted CSV'}
              </Button>
            </CardContent>
          </Card>

          <Card className="lg:col-span-8">
            <CardHeader>
              <CardTitle>Hook Leak, Cliffs &amp; Middle Slide</CardTitle>
              <CardDescription>Under 25% opening loss is healthy.</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              {!retResult || !retResult.ok ? (
                <p className="text-xs text-zinc-400 py-10 text-center">
                  {retResult?.error || 'Select a synced video or paste an Audience Retention CSV export to diagnose leaks.'}
                </p>
              ) : (
                <>
                  <div className="rounded-xl border border-zinc-800 bg-zinc-950/60 p-4 space-y-1">
                    <div className="flex items-center gap-2">
                      <Badge variant={BAND_BADGE[retResult.primaryLeak?.severity] || 'secondary'}>
                        {retResult.primaryLeak?.type}
                      </Badge>
                      <span className="text-sm font-bold text-zinc-100">{retResult.primaryLeak?.headline}</span>
                    </div>
                    <p className="text-xs text-zinc-300">{retResult.primaryLeak?.fix}</p>
                  </div>

                  <div className="h-64">
                    <ResponsiveContainer width="100%" height="100%">
                      <AreaChart data={retResult.series}>
                        <CartesianGrid stroke={chartGrid} strokeDasharray="3 3" vertical={false} />
                        <XAxis dataKey="label" tick={{ fill: chartTick, fontSize: 11 }} />
                        <YAxis domain={[0, 100]} unit="%" tick={{ fill: chartTick, fontSize: 11 }} />
                        <Tooltip contentStyle={chartTooltipStyle} />
                        <ReferenceLine y={75} stroke="#10b981" strokeDasharray="4 4" />
                        <Area type="monotone" dataKey="retention" stroke="#8b5cf6" fill="#8b5cf6" fillOpacity={0.18} strokeWidth={2} />
                      </AreaChart>
                    </ResponsiveContainer>
                  </div>

                  <div className="grid grid-cols-3 gap-3 text-center">
                    <div className="rounded-lg border border-zinc-800 bg-zinc-950/60 p-3">
                      <div className="text-[10px] uppercase text-zinc-400">Hook Leak</div>
                      <div className="text-lg font-bold text-zinc-100">-{retResult.hookLeak}%</div>
                    </div>
                    <div className="rounded-lg border border-zinc-800 bg-zinc-950/60 p-3">
                      <div className="text-[10px] uppercase text-zinc-400">End Retention</div>
                      <div className="text-lg font-bold text-zinc-100">{retResult.end}%</div>
                    </div>
                    <div className="rounded-lg border border-zinc-800 bg-zinc-950/60 p-3">
                      <div className="text-[10px] uppercase text-zinc-400">Middle Slide</div>
                      <div className="text-lg font-bold text-zinc-100">{retResult.slidePerUnit}/u</div>
                    </div>
                  </div>

                  {retResult.cliffs.length > 0 && (
                    <div className="space-y-1.5">
                      <div className="text-xs font-semibold text-zinc-300">Steepest Cliffs</div>
                      {retResult.cliffs.map((c, i) => (
                        <div key={i} className="rounded-lg border border-zinc-800 bg-zinc-950/60 px-3 py-2 text-xs flex flex-wrap justify-between gap-2">
                          <span className="font-mono text-rose-400 font-semibold">-{c.lost}% @ {c.label}</span>
                          <span className="text-zinc-300">{c.spoken || 'Add SRT transcript to quote the exact spoken line.'}</span>
                        </div>
                      ))}
                    </div>
                  )}
                </>
              )}
            </CardContent>
          </Card>
        </div>
      )}

      {/* ================= TAB 6: VIRAL OUTLIERS (yt-viral) ================= */}
      {activeTab === 'viral' && (
        <div className="space-y-4">
          <Card>
            <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-3">
              <div>
                <CardTitle>Viral Outliers by Channel Median Multiple (yt-viral)</CardTitle>
                <CardDescription>
                  Raw views rank channel size. Multiples over each channel&apos;s own median rank the IDEA.
                </CardDescription>
              </div>
              <div className="flex items-center gap-2">
                <span className="text-xs text-zinc-400">Min ×</span>
                <Input value={viralMin} onChange={(e) => setViralMin(e.target.value)} className="w-20" />
                <Button variant="brand" size="sm" onClick={() => handleViralAnalyze(false)} disabled={viralBusy}>
                  Scan My Channel
                </Button>
              </div>
            </CardHeader>
            <CardContent className="space-y-4">
              {viralResult?.skippedThinChannels?.length > 0 && (
                <div className="rounded-lg border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-xs text-amber-400">
                  Skipped {viralResult.skippedThinChannels.length} channel(s) with under 4 videos (a median off 1–3 videos is noise):{' '}
                  {viralResult.skippedThinChannels.map((c) => `${c.channel} (${c.count})`).join(', ')}
                </div>
              )}

              {viralResult?.outliers?.length > 0 ? (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead>
                      <tr className="border-b border-zinc-800 text-[11px] uppercase tracking-wider text-zinc-400">
                        <th className="py-2 pr-3">Multiple</th>
                        <th className="py-2 px-3">Views</th>
                        <th className="py-2 px-3">Median</th>
                        <th className="py-2 px-3">Channel</th>
                        <th className="py-2 px-3">Title</th>
                        <th className="py-2 pl-3">Matched Formula</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-zinc-800">
                      {viralResult.outliers.map((o, i) => (
                        <tr key={i} className="hover:bg-zinc-800/40">
                          <td className="py-2.5 pr-3">
                            <Badge variant="success">{o.multiple}×</Badge>
                          </td>
                          <td className="py-2.5 px-3 font-mono text-zinc-100">{o.views.toLocaleString()}</td>
                          <td className="py-2.5 px-3 font-mono text-zinc-400">{o.median.toLocaleString()}</td>
                          <td className="py-2.5 px-3 text-zinc-300">{o.channel}</td>
                          <td className="py-2.5 px-3 font-semibold text-zinc-100 max-w-md">{o.title}</td>
                          <td className="py-2.5 pl-3">
                            <Badge variant="secondary">{o.formula}</Badge>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : (
                <p className="text-xs text-zinc-400 py-4">
                  No videos cleared {viralResult?.minMultiple || viralMin}× median yet (need 4+ videos per channel).
                </p>
              )}

              <div className="border-t border-zinc-800 pt-4 space-y-2">
                <label className="text-xs font-semibold text-zinc-300">
                  Optional: Paste Competitor Videos (JSON array or CSV: channel,title,views)
                </label>
                <Textarea
                  rows={4}
                  value={viralJson}
                  onChange={(e) => setViralJson(e.target.value)}
                  placeholder='[{"channel":"Competitor","title":"How X Built $1B","views":420000}]'
                />
                <Button variant="secondary" size="sm" onClick={() => handleViralAnalyze(true)} disabled={viralBusy || !viralJson.trim()}>
                  Analyze Competitor Swipe File
                </Button>
              </div>
            </CardContent>
          </Card>
        </div>
      )}

      {/* ================= TAB 7: WEEKLY PLANNER (yt-plan) ================= */}
      {activeTab === 'plan' && audit?.weeklyPlan && (
        <Card>
          <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-3">
            <div>
              <CardTitle>Capacity-Sized Weekly Upload Plan (yt-plan)</CardTitle>
              <CardDescription>
                1 Anchor + 1 Cheap Follow-Up + 3 Shorts cut from the Anchor · Est. {audit.weeklyPlan.estimatedHours} · Best day: {audit.weeklyPlan.recommendedDay}
              </CardDescription>
            </div>
            <CopyButton
              label="Copy Plan"
              text={audit.weeklyPlan.slots
                .map((s) => `${s.day} | ${s.format} | ${s.workingTitle} — ${s.promise}`)
                .join('\n')}
            />
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-zinc-800 text-[11px] uppercase tracking-wider text-zinc-400">
                    <th className="py-2 pr-3">Day</th>
                    <th className="py-2 px-3">Format</th>
                    <th className="py-2 px-3">Working Title</th>
                    <th className="py-2 px-3">One-Sentence Promise</th>
                    <th className="py-2 pl-3">Built From</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-800">
                  {audit.weeklyPlan.slots.map((s, i) => (
                    <tr key={i} className="hover:bg-zinc-800/40">
                      <td className="py-3 pr-3 font-semibold text-zinc-100 whitespace-nowrap">{s.day}</td>
                      <td className="py-3 px-3">
                        <Badge variant={i === 0 ? 'brand' : i === 1 ? 'info' : 'secondary'}>{s.format}</Badge>
                      </td>
                      <td className="py-3 px-3 font-medium text-zinc-100">{s.workingTitle}</td>
                      <td className="py-3 px-3 text-zinc-300">{s.promise}</td>
                      <td className="py-3 pl-3 text-zinc-400">{s.source}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="rounded-lg border border-amber-500/30 bg-amber-500/10 px-4 py-2.5 text-xs text-amber-400">
              <strong>Drop-first rule:</strong> {audit.weeklyPlan.dropFirstRule}
            </div>
          </CardContent>
        </Card>
      )}

      {/* ================= TAB 8: COMMENT TRIAGE (yt-comment) ================= */}
      {activeTab === 'comments' && (
        <div className="space-y-4">
          <Card>
            <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-3">
              <div>
                <CardTitle>Comment Triage (yt-comment)</CardTitle>
                <CardDescription>
                  Sort into Questions, Corrections, Praise, and Bait. Reply under 30 words. Never argue bait.
                </CardDescription>
              </div>
              <Button variant="brand" size="sm" onClick={() => handleCommentTriage(false)} disabled={commentBusy}>
                Triage Synced Comments
              </Button>
            </CardHeader>
            <CardContent className="space-y-4">
              {commentResult?.pinCandidate && (
                <div className="rounded-xl border border-indigo-500/40 bg-indigo-500/10 p-4 space-y-1">
                  <Badge variant="brand">Recommended Pin</Badge>
                  <div className="text-sm font-semibold text-zinc-100 mt-1">
                    &ldquo;{commentResult.pinCandidate.text}&rdquo;
                  </div>
                  <div className="text-xs text-zinc-400">
                    — {commentResult.pinCandidate.authorName} · {commentResult.pinCandidate.likeCount} likes
                  </div>
                </div>
              )}

              <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-3">
                {[
                  { key: 'questions', label: 'Questions (Next Topics)', color: 'info' },
                  { key: 'corrections', label: 'Corrections (Verify)', color: 'warning' },
                  { key: 'praise', label: 'Praise (Brief Reply)', color: 'success' },
                  { key: 'bait', label: 'Bait (Do NOT Reply)', color: 'danger' },
                ].map((b) => (
                  <div key={b.key} className="rounded-xl border border-zinc-800 bg-zinc-950/60 p-3 space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold text-zinc-200">{b.label}</span>
                      <Badge variant={b.color}>{commentResult?.buckets?.[b.key]?.length ?? 0}</Badge>
                    </div>
                    <div className="space-y-2 max-h-64 overflow-y-auto">
                      {(commentResult?.buckets?.[b.key] || []).slice(0, 8).map((c, idx) => (
                        <div key={idx} className="rounded-lg border border-zinc-800 bg-zinc-900 p-2 text-[11px] space-y-1">
                          <div className="text-zinc-200">{c.text}</div>
                          <div className="text-zinc-400">{c.authorName} · {c.action}</div>
                        </div>
                      ))}
                      {(commentResult?.buckets?.[b.key] || []).length === 0 && (
                        <div className="text-[11px] text-zinc-500">None detected.</div>
                      )}
                    </div>
                  </div>
                ))}
              </div>

              <div className="border-t border-zinc-800 pt-4 space-y-2">
                <label className="text-xs font-semibold text-zinc-300">Or Paste Comments (one per line)</label>
                <Textarea rows={3} value={commentPaste} onChange={(e) => setCommentPaste(e.target.value)} placeholder="Paste raw comments to triage..." />
                <Button variant="secondary" size="sm" onClick={() => handleCommentTriage(true)} disabled={commentBusy || !commentPaste.trim()}>
                  Triage Pasted Text
                </Button>
              </div>
            </CardContent>
          </Card>
        </div>
      )}

      {/* ================= TAB 9: TRANSCRIPT LAB (yt-chapters / yt-shorts / yt-edit) ================= */}
      {activeTab === 'transcript' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          <Card className="lg:col-span-5">
            <CardHeader>
              <CardTitle>Transcript Toolbox</CardTitle>
              <CardDescription>Paste an `.srt`, `.vtt`, or Whisper JSON transcript.</CardDescription>
            </CardHeader>
            <CardContent className="space-y-3">
              <div className="flex flex-wrap gap-1.5">
                {[
                  { id: 'chapters', label: 'Chapters', icon: ListOrdered },
                  { id: 'shorts', label: 'Shorts Finder', icon: Scissors },
                  { id: 'deadair', label: 'Dead-Air EDL', icon: VolumeX },
                ].map((m) => {
                  const Icon = m.icon;
                  return (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => {
                        setTrMode(m.id);
                        setTrResult(null);
                      }}
                      className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold cursor-pointer ${
                        trMode === m.id
                          ? 'bg-indigo-500/15 text-indigo-400 border-indigo-500/40'
                          : 'border-zinc-700 text-zinc-400 hover:bg-zinc-800'
                      }`}
                    >
                      <Icon className="w-3.5 h-3.5" />
                      {m.label}
                    </button>
                  );
                })}
              </div>

              <Textarea
                rows={9}
                value={trText}
                onChange={(e) => setTrText(e.target.value)}
                placeholder={'1\n00:00:00,000 --> 00:00:04,000\nYou think fast food is about burgers.\n\n2\n00:00:04,200 --> 00:00:08,500\nIt is actually a real estate empire.'}
                className="font-mono text-xs"
              />

              {trMode === 'chapters' && (
                <div className="flex items-center gap-2">
                  <span className="text-xs text-zinc-400">Target chapters</span>
                  <Input value={trTarget} onChange={(e) => setTrTarget(e.target.value)} className="w-20" />
                </div>
              )}
              {trMode === 'deadair' && (
                <div className="flex items-center gap-2">
                  <span className="text-xs text-zinc-400">Min silence gap (sec)</span>
                  <Input value={trGap} onChange={(e) => setTrGap(e.target.value)} className="w-20" />
                </div>
              )}

              <Button variant="brand" size="md" onClick={handleTranscriptRun} disabled={trBusy || !trText.trim()}>
                {trBusy ? 'Processing...' : trMode === 'chapters' ? 'Generate & Validate Chapters' : trMode === 'shorts' ? 'Find Self-Contained Shorts' : 'Detect Dead Air & Fillers'}
              </Button>
            </CardContent>
          </Card>

          <Card className="lg:col-span-7">
            <CardHeader className="flex flex-row items-center justify-between">
              <div>
                <CardTitle>
                  {trMode === 'chapters'
                    ? 'Validated YouTube Chapters'
                    : trMode === 'shorts'
                      ? 'Top Self-Contained Shorts (20–55s)'
                      : 'Dead-Air & Filler Edit Decision List'}
                </CardTitle>
                <CardDescription>
                  {trMode === 'chapters'
                    ? 'Checks YouTube rules: starts at 00:00, 3+ entries, 10s minimum.'
                    : trMode === 'shorts'
                      ? 'Picks standalone moments and scores each opening line.'
                      : 'Timecoded pauses and filler words to trim.'}
                </CardDescription>
              </div>
              {trMode === 'chapters' && trResult?.copyBlock && <CopyButton text={trResult.copyBlock} />}
            </CardHeader>
            <CardContent className="space-y-3">
              {!trResult ? (
                <p className="text-xs text-zinc-400 py-10 text-center">Paste a transcript on the left and run the tool.</p>
              ) : trResult.error ? (
                <div className="text-xs text-amber-400">{trResult.error}</div>
              ) : trMode === 'chapters' ? (
                <>
                  <div className="flex flex-wrap gap-2">
                    <Badge variant={trResult.valid ? 'success' : 'danger'}>
                      {trResult.valid ? 'VALID FOR YOUTUBE' : 'INVALID'}
                    </Badge>
                    <Badge variant={trResult.checks?.startsAtZero ? 'success' : 'danger'}>00:00 Start</Badge>
                    <Badge variant={trResult.checks?.atLeastThree ? 'success' : 'danger'}>3+ Entries</Badge>
                    <Badge variant={trResult.checks?.allTenSecondsOrMore ? 'success' : 'danger'}>≥10s Each</Badge>
                  </div>
                  <pre className="rounded-lg border border-zinc-800 bg-zinc-950/70 p-4 text-xs font-mono text-zinc-100 whitespace-pre-wrap">
                    {trResult.copyBlock}
                  </pre>
                  <p className="text-xs text-zinc-400">{trResult.note}</p>
                </>
              ) : trMode === 'shorts' ? (
                <div className="space-y-2.5">
                  {(trResult.moments || []).map((m, i) => (
                    <div key={i} className="rounded-xl border border-zinc-800 bg-zinc-950/60 p-3.5 space-y-1.5">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-mono text-xs font-bold text-indigo-400">
                          {m.startLabel} → {m.endLabel} ({m.durationSec}s)
                        </span>
                        <Badge variant={m.score >= 70 ? 'success' : 'warning'}>Score {m.score} · Hook {m.hookScore}</Badge>
                      </div>
                      <div className="text-xs text-zinc-100"><strong>Open:</strong> {m.firstLine}</div>
                      <div className="text-xs text-zinc-400"><strong>End:</strong> {m.lastLine}</div>
                    </div>
                  ))}
                  {(trResult.moments || []).length === 0 && (
                    <p className="text-xs text-zinc-400">No 20–55s self-contained spans found in this transcript.</p>
                  )}
                </div>
              ) : (
                <div className="space-y-3">
                  <div className="flex flex-wrap gap-2">
                    <Badge variant="info">{trResult.pauseCount} pauses</Badge>
                    <Badge variant="warning">{trResult.fillerCount} filler cues</Badge>
                    <Badge variant="success">~{trResult.estimatedSavedSec}s saved</Badge>
                  </div>
                  <div className="space-y-1.5 max-h-80 overflow-y-auto">
                    {(trResult.pauses || []).map((p, i) => (
                      <div key={`p-${i}`} className="rounded-lg border border-zinc-800 bg-zinc-950/60 px-3 py-1.5 text-xs flex justify-between gap-2">
                        <span className="font-mono text-sky-400">{p.label} ({p.durationSec}s)</span>
                        <span className="text-zinc-400 truncate">{p.context}</span>
                      </div>
                    ))}
                    {(trResult.fillers || []).map((f, i) => (
                      <div key={`f-${i}`} className="rounded-lg border border-zinc-800 bg-zinc-950/60 px-3 py-1.5 text-xs flex justify-between gap-2">
                        <span className="font-mono text-amber-400">{f.label} · {f.hits.join(', ')}</span>
                        <span className="text-zinc-400 truncate">{f.text}</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      )}
    </div>
  );
}
