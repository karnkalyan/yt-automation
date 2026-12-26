import { useEffect, useState, useCallback, useMemo } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  Upload,
  RefreshCw,
  Sparkles,
  SlidersHorizontal,
  Zap,
  CheckCircle2,
  Play,
  ExternalLink,
  Trash2,
  Clock,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { api } from '../services/api';
import { formatRelativeTime } from '../lib/utils';
import DiagnosisBadge from '../components/DiagnosisBadge';
import DataTable from '../components/ui/DataTable';
import {
  Button,
  Badge,
  Input,
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from '../components/ui/shadcn';
import { AuroraHeader } from '../components/ui/ReactBits';
import { Skeleton } from '../components/ui/Skeleton';

const STATUS_OPTIONS = [
  { value: 'ALL', label: 'All Diagnosis Statuses' },
  { value: 'PACKAGING_ISSUE', label: 'Packaging Issue' },
  { value: 'HOOK_ISSUE', label: 'Hook / Retention' },
  { value: 'BOTH_OFF', label: 'Both Off' },
  { value: 'STUCK_LOW_IMPRESSIONS', label: 'Low Impressions' },
  { value: 'HEALTHY', label: 'Healthy' },
];

export default function VideosPage() {
  const { user, activeAccountId, refreshUser } = useAuth();
  const [searchParams] = useSearchParams();
  const initialStatus = searchParams.get('status');

  const [videos, setVideos] = useState([]);
  const [statusFilter, setStatusFilter] = useState(
    STATUS_OPTIONS.some((o) => o.value === initialStatus) ? initialStatus : 'ALL'
  );
  const [loading, setLoading] = useState(true);
  const [syncing, setSyncing] = useState(false);
  const [runningDiag, setRunningDiag] = useState(false);
  const [fixingVideoId, setFixingVideoId] = useState(null);
  const [deletingVideoId, setDeletingVideoId] = useState(null);
  const [banner, setBanner] = useState('');
  const [fixResult, setFixResult] = useState(null);

  // Modals
  const [editingVideo, setEditingVideo] = useState(null);
  const [watchingVideo, setWatchingVideo] = useState(null);
  const [impressionsInput, setImpressionsInput] = useState('');
  const [ctrInput, setCtrInput] = useState('');

  const activeAccount = useMemo(
    () => (user?.youtubeAccounts || []).find((a) => a.id === activeAccountId) || null,
    [user, activeAccountId]
  );

  const loadVideos = useCallback(async () => {
    if (!activeAccountId) {
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const res = await api.listVideos({
        accountId: activeAccountId,
        diagnosisStatus: statusFilter,
        sortBy: 'publishedAt',
      });
      setVideos(res.videos || []);
    } catch (err) {
      setBanner(`Error: ${err.message}`);
    } finally {
      setLoading(false);
    }
  }, [activeAccountId, statusFilter]);

  useEffect(() => {
    loadVideos();
    window.addEventListener('yt:synced', loadVideos);
    return () => window.removeEventListener('yt:synced', loadVideos);
  }, [loadVideos]);

  const handleLiveSync = async () => {
    if (!activeAccountId) return;
    setSyncing(true);
    setBanner('');
    setFixResult(null);
    try {
      const res = await api.syncChannel(activeAccountId);
      const removed = res.deletedVideosRemoved || 0;
      setFixResult({
        type: 'success',
        message: `Live YouTube Sync Complete — ${res.videosSynced} active videos updated${
          removed > 0 ? ` · ${removed} deleted video(s) reconciled & removed` : ''
        } · daily snapshot recorded.`,
      });
      await refreshUser();
      window.dispatchEvent(new Event('yt:synced'));
      await loadVideos();
    } catch (err) {
      setFixResult({ type: 'error', message: `Sync failed: ${err.message}` });
    } finally {
      setSyncing(false);
    }
  };

  const handleRunDiagnostics = async () => {
    if (!activeAccountId) return;
    setRunningDiag(true);
    setBanner('');
    setFixResult(null);
    try {
      const res = await api.runDiagnostics(activeAccountId);
      const b = res.breakdown || {};
      const base = res.baselines || {};
      setFixResult({
        type: 'success',
        message: `CTR × APV Matrix completed for ${res.totalAnalyzed} active videos — ${b.HEALTHY || 0} Healthy · ${b.PACKAGING_ISSUE || 0} Packaging · ${b.HOOK_ISSUE || 0} Hook · ${b.BOTH_OFF || 0} Both Off · ${b.STUCK_LOW_IMPRESSIONS || 0} Low Impressions (Avg: ${base.avgViews ?? 0} views · ${base.avgApv ?? 0}% APV · ${base.avgCtr ?? 0}% CTR)`,
      });
      await loadVideos();
    } catch (err) {
      setFixResult({
        type: 'error',
        message: `Diagnostic error: ${err.message}`,
      });
    } finally {
      setRunningDiag(false);
    }
  };

  const handleOneClickFixRow = async (videoId) => {
    setFixingVideoId(videoId);
    setBanner('');
    setFixResult(null);
    try {
      const res = await api.oneClickFixVideo(videoId);
      setFixResult({
        type: 'success',
        videoId,
        oldTitle: res.optimizationLog?.oldTitle,
        newTitle: res.video?.title || res.optimizationLog?.newTitle,
        message: res.message,
        shouldChangeThumbnail: res.thumbnailRecommendation?.shouldChangeThumbnail,
      });
      await loadVideos();
    } catch (err) {
      setFixResult({
        type: 'error',
        videoId,
        message: `1-Click Fix failed: ${err.message}`,
      });
    } finally {
      setFixingVideoId(null);
    }
  };

  const handleDeleteVideo = async (v) => {
    if (!window.confirm(`Delete "${v.title}" from YouTube and archive it from Kashtrix?`)) {
      return;
    }
    setDeletingVideoId(v.id);
    setBanner('');
    try {
      await api.deleteVideo(v.id);
      setFixResult({
        type: 'success',
        message: `Removed "${v.title}" from active video lists.`,
      });
      window.dispatchEvent(new Event('yt:synced'));
      await loadVideos();
    } catch (err) {
      setFixResult({ type: 'error', message: `Delete failed: ${err.message}` });
    } finally {
      setDeletingVideoId(null);
    }
  };

  const handleCsvUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file || !activeAccountId) return;
    setBanner('');
    try {
      const res = await api.importStudioCsv(activeAccountId, file);
      setBanner(res.message);
      await loadVideos();
    } catch (err) {
      setBanner(`CSV import failed: ${err.message}`);
    } finally {
      e.target.value = '';
    }
  };

  const openMetricsModal = (v) => {
    setEditingVideo(v);
    setImpressionsInput(
      v.impressions !== null && v.impressions !== undefined ? String(v.impressions) : ''
    );
    setCtrInput(v.ctr !== null && v.ctr !== undefined ? String(v.ctr) : '');
  };

  const saveMetricsOverride = async (e) => {
    e.preventDefault();
    if (!editingVideo) return;
    try {
      await api.overrideMetrics(editingVideo.id, {
        impressions: impressionsInput === '' ? undefined : Number(impressionsInput),
        ctr: ctrInput === '' ? undefined : Number(ctrInput),
      });
      setEditingVideo(null);
      setBanner('Updated impressions/CTR and re-diagnosed video.');
      await loadVideos();
    } catch (err) {
      setBanner(`Update failed: ${err.message}`);
    }
  };

  const columns = useMemo(
    () => [
      {
        key: 'title',
        header: 'Video',
        sortable: true,
        render: (v) => {
          const lastOpt = v.optimizationLogs?.[0];
          return (
            <div className="flex items-center gap-3 max-w-md">
              {v.thumbnailUrl && (
                <img
                  src={v.thumbnailUrl}
                  alt={v.title}
                  className="w-20 h-11 object-cover rounded-lg border border-slate-700 shrink-0"
                />
              )}
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-1.5">
                  <Link
                    to={`/videos/${v.id}`}
                    className="font-medium text-zinc-100 hover:underline line-clamp-1"
                  >
                    {v.title}
                  </Link>
                  {lastOpt && (
                    <Badge variant="success">
                      <CheckCircle2 className="w-3 h-3" />
                      Applied
                    </Badge>
                  )}
                </div>
                <p className="text-[11px] text-slate-400 mt-0.5">
                  {v.publishedAt ? new Date(v.publishedAt).toLocaleDateString() : 'Unpublished'} ·{' '}
                  {v.privacyStatus}
                </p>
              </div>
            </div>
          );
        },
      },
      {
        key: 'viewCount',
        header: 'Live Views',
        sortable: true,
        align: 'right',
        sortValue: (v) => Number(v.viewCount || 0),
        render: (v) => (
          <span className="font-bold tabular-nums text-slate-100">
            {Number(v.viewCount || 0).toLocaleString()}
          </span>
        ),
      },
      {
        key: 'ctr',
        header: 'Impressions / CTR',
        sortable: true,
        sortValue: (v) => Number(v.ctr || 0),
        render: (v) => (
          <div className="flex items-center gap-2">
            <div>
              <div className="text-xs font-medium tabular-nums">
                {v.impressions !== null && v.impressions !== undefined
                  ? Number(v.impressions).toLocaleString()
                  : '—'}
              </div>
              <div className="text-[11px] text-slate-400">
                {v.ctr !== null && v.ctr !== undefined ? `${v.ctr}% CTR` : 'No CTR'}
              </div>
            </div>
            <button
              type="button"
              onClick={() => openMetricsModal(v)}
              title="Override Impressions & CTR"
              className="p-1 text-slate-400 hover:text-white rounded hover:bg-slate-800"
            >
              <SlidersHorizontal className="w-3.5 h-3.5" />
            </button>
          </div>
        ),
      },
      {
        key: 'averageViewPercentage',
        header: 'APV',
        sortable: true,
        align: 'right',
        sortValue: (v) => Number(v.averageViewPercentage || 0),
        render: (v) => (
          <span className="tabular-nums font-medium">
            {Number(v.averageViewPercentage || 0).toFixed(1)}%
          </span>
        ),
      },
      {
        key: 'diagnosisStatus',
        header: 'Diagnosis',
        sortable: true,
        render: (v) => <DiagnosisBadge status={v.diagnosisStatus} />,
      },
      {
        key: 'actions',
        header: 'Actions',
        align: 'right',
        render: (v) => {
          const lastOpt = v.optimizationLogs?.[0];
          return (
            <div className="inline-flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => setWatchingVideo(v)}
                title="Watch Embedded Video"
                className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200"
              >
                <Play className="w-3.5 h-3.5 text-[#FF0000]" />
              </button>
              <a
                href={`https://www.youtube.com/watch?v=${v.videoId}`}
                target="_blank"
                rel="noreferrer"
                title="Open on YouTube"
                className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200"
              >
                <ExternalLink className="w-3.5 h-3.5" />
              </a>
              <Button
                variant="brand"
                size="sm"
                onClick={() => handleOneClickFixRow(v.id)}
                disabled={fixingVideoId !== null}
              >
                <Zap className={`w-3.5 h-3.5 ${fixingVideoId === v.id ? 'animate-pulse' : ''}`} />
                {fixingVideoId === v.id ? 'Applying...' : lastOpt ? 'Re-Optimize' : 'Optimize'}
              </Button>
              <Link
                to={`/videos/${v.id}`}
                className="inline-flex items-center gap-1 h-8 px-2.5 text-xs bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-200 rounded-lg font-medium"
              >
                <Sparkles className="w-3.5 h-3.5 text-purple-400" />
                Details
              </Link>
              <button
                type="button"
                onClick={() => handleDeleteVideo(v)}
                disabled={deletingVideoId === v.id}
                title="Delete / Archive Video"
                className="p-1.5 rounded-lg bg-slate-800 hover:bg-rose-600/25 text-slate-400 hover:text-rose-400"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            </div>
          );
        },
      },
    ],
    [fixingVideoId, deletingVideoId]
  );

  return (
    <div className="w-full max-w-[1680px] mx-auto space-y-5">
      <AuroraHeader
        title="Videos & Diagnostic Engine"
        subtitle="Live-reconciled YouTube catalog (deleted videos auto-removed on sync), CTR × APV Matrix & 1-click AI optimization"
        badge={
          <Badge variant="brand">
            <Clock className="w-3 h-3" />
            Last Synced: {formatRelativeTime(activeAccount?.lastSyncedAt)}
          </Badge>
        }
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <Button
              variant="secondary"
              size="sm"
              onClick={handleLiveSync}
              disabled={syncing || !activeAccountId}
            >
              <RefreshCw className={`w-3.5 h-3.5 ${syncing ? 'animate-spin' : ''}`} />
              {syncing ? 'Reconciling...' : 'Sync Now'}
            </Button>
            <label className="cursor-pointer inline-flex items-center gap-1.5 h-8 bg-slate-900 hover:bg-slate-800 border border-slate-700 text-slate-200 text-xs font-semibold px-3 rounded-xl">
              <Upload className="w-3.5 h-3.5" />
              Import Studio CSV
              <input type="file" accept=".csv" onChange={handleCsvUpload} className="hidden" />
            </label>
            <Button
              variant="brand"
              size="sm"
              onClick={handleRunDiagnostics}
              disabled={runningDiag || !activeAccountId}
            >
              <RefreshCw className={`w-3.5 h-3.5 ${runningDiag ? 'animate-spin' : ''}`} />
              {runningDiag ? 'Running Matrix...' : 'Re-Run CTR × APV Matrix'}
            </Button>
          </div>
        }
      />

      {banner && (
        <div className="p-3 rounded-xl bg-slate-900 border border-slate-700 text-xs text-slate-200">
          {banner}
        </div>
      )}

      {fixResult && (
        <div
          className={`p-3.5 rounded-xl border text-xs flex flex-wrap items-center justify-between gap-3 ${
            fixResult.type === 'success'
              ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-200'
              : 'bg-rose-500/10 border-rose-500/30 text-rose-200'
          }`}
        >
          <div className="space-y-1">
            <p className="font-semibold flex items-center gap-1.5">
              {fixResult.type === 'success' && <CheckCircle2 className="w-4 h-4 text-emerald-400" />}
              {fixResult.message}
            </p>
            {fixResult.oldTitle && fixResult.newTitle && (
              <p className="text-slate-300">
                <span className="line-through text-slate-400">{fixResult.oldTitle}</span> →{' '}
                <span className="font-semibold text-white">{fixResult.newTitle}</span>
              </p>
            )}
          </div>
          {fixResult.shouldChangeThumbnail && (
            <Link
              to={`/videos/${fixResult.videoId}`}
              className="bg-amber-600 hover:bg-amber-500 text-white font-semibold px-3 py-1.5 rounded-lg shrink-0"
            >
              Generate Recommended Thumbnail →
            </Link>
          )}
        </div>
      )}

      {loading && videos.length === 0 ? (
        <div className="space-y-3">
          {[1, 2, 3, 4, 5].map((r) => (
            <Skeleton key={r} className="h-14 w-full rounded-xl" />
          ))}
        </div>
      ) : (
        <DataTable
          data={videos}
          columns={columns}
          searchPlaceholder="Search active videos by title or status..."
          searchKeys={['title', 'diagnosisStatus', 'privacyStatus']}
          filters={[
            {
              id: 'diagnosis',
              label: 'Diagnosis Status',
              value: statusFilter,
              onChange: setStatusFilter,
              options: STATUS_OPTIONS,
            },
          ]}
          defaultSortKey="viewCount"
          defaultSortDir="desc"
          defaultPageSize={20}
          emptyMessage='No active videos found. Click "Sync Now" to import and reconcile your YouTube channel.'
        />
      )}

      {/* Embedded Video Player Radix Dialog */}
      <Dialog open={Boolean(watchingVideo)} onOpenChange={(o) => !o && setWatchingVideo(null)}>
        <DialogContent className="max-w-4xl p-0 overflow-hidden">
          {watchingVideo && (
            <>
              <div className="px-5 py-3.5 border-b border-slate-800 flex items-center justify-between gap-3 pr-12">
                <p className="text-sm font-semibold truncate text-white">{watchingVideo.title}</p>
                <a
                  href={`https://www.youtube.com/watch?v=${watchingVideo.videoId}`}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 text-xs bg-[#FF0000] hover:bg-red-600 text-white px-3 py-1.5 rounded-lg font-semibold shrink-0"
                >
                  <ExternalLink className="w-3.5 h-3.5" />
                  Open on YouTube
                </a>
              </div>
              <div className="aspect-video w-full bg-black">
                <iframe
                  src={`https://www.youtube.com/embed/${watchingVideo.videoId}?autoplay=1&rel=0`}
                  title={watchingVideo.title}
                  className="w-full h-full"
                  allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
                  allowFullScreen
                />
              </div>
            </>
          )}
        </DialogContent>
      </Dialog>

      {/* Manual Metrics Override Radix Dialog */}
      <Dialog open={Boolean(editingVideo)} onOpenChange={(o) => !o && setEditingVideo(null)}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Override Impressions &amp; CTR</DialogTitle>
            <DialogDescription className="line-clamp-2">
              {editingVideo?.title}
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={saveMetricsOverride} className="space-y-4">
            <div>
              <label className="block text-xs text-slate-300 mb-1">Impressions</label>
              <Input
                type="number"
                value={impressionsInput}
                onChange={(e) => setImpressionsInput(e.target.value)}
                placeholder="e.g. 14500"
              />
            </div>
            <div>
              <label className="block text-xs text-slate-300 mb-1">CTR (%)</label>
              <Input
                type="number"
                step="0.01"
                value={ctrInput}
                onChange={(e) => setCtrInput(e.target.value)}
                placeholder="e.g. 3.45"
              />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <Button type="button" variant="secondary" onClick={() => setEditingVideo(null)}>
                Cancel
              </Button>
              <Button type="submit" variant="brand">
                Save &amp; Re-Diagnose
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
