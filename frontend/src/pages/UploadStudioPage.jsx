import { useEffect, useMemo, useState, useCallback } from 'react';
import { useLocation, Link } from 'react-router-dom';
import {
  UploadCloud,
  Check,
  Youtube,
  Facebook,
  Instagram,
  Music2,
  Sparkles,
  Calendar,
  Clock,
  Send,
  FileVideo,
  Image as ImageIcon,
  Loader2,
  CheckCircle2,
  AlertCircle,
  RefreshCw,
  Wand2,
  Globe,
  Play,
  XCircle,
  Trash2,
  Edit3,
  List,
  CalendarDays,
  Film,
  ExternalLink,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { usePlatform } from '../context/PlatformContext';
import { api } from '../services/api';
import { PLATFORM_THEMES, cn } from '../lib/utils';
import {
  Button,
  Card,
  CardHeader,
  CardTitle,
  CardDescription,
  CardContent,
  Input,
  Textarea,
  Select,
  Badge,
  PlatformBadge,
  Tabs,
  TabsList,
  TabsTrigger,
  TabsContent,
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from '../components/ui/shadcn';
import { AuroraHeader } from '../components/ui/ReactBits';
import DataTable from '../components/ui/DataTable';
import { resolveEditorAssetUrl } from '../components/editor/EditorPreviewCanvas';

const PLATFORMS = [
  { id: 'YOUTUBE', name: 'YouTube', icon: Youtube, desc: 'Videos & 9:16 Shorts' },
  { id: 'FACEBOOK', name: 'Facebook', icon: Facebook, desc: 'Reels & Feed Videos' },
  { id: 'INSTAGRAM', name: 'Instagram', icon: Instagram, desc: 'Reels & Feed Posts' },
  { id: 'TIKTOK', name: 'TikTok', icon: Music2, desc: 'Short Vertical Videos' },
];

const CATEGORIES = [
  'Science & Technology',
  'Education',
  'Entertainment',
  'People & Blogs',
  'Howto & Style',
  'Comedy',
  'Gaming',
  'Music',
  'Film & Animation',
  'News & Politics',
];

const COMMON_TIMEZONES = (() => {
  const localTz = Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';
  return Array.from(
    new Set([
      localTz,
      'UTC',
      'Asia/Kathmandu',
      'Asia/Kolkata',
      'America/New_York',
      'America/Los_Angeles',
      'Europe/London',
      'Europe/Berlin',
      'Asia/Dubai',
      'Asia/Singapore',
      'Asia/Tokyo',
    ])
  );
})();

const STATUS_BADGE = {
  scheduled: 'info',
  uploading: 'warning',
  published: 'success',
  failed: 'danger',
  cancelled: 'default',
};

function defaultDateTimeLocal(offsetHours = 1) {
  const d = new Date(Date.now() + offsetHours * 3600_000);
  const pad = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export default function UploadStudioPage() {
  const location = useLocation();
  const { user } = useAuth();
  const { socialAccounts } = usePlatform();

  // Step 1 & 2: Hierarchical Platform -> Account Selection
  const [selectedPlatforms, setSelectedPlatforms] = useState(['YOUTUBE']);
  const [selectedAccounts, setSelectedAccounts] = useState({});

  // Media Source (direct file OR exported from /editor)
  const [mediaFile, setMediaFile] = useState(null);
  const [mediaUrl, setMediaUrl] = useState(location.state?.exportedMediaUrl || '');
  const [projectId, setProjectId] = useState(location.state?.projectId || null);
  const [renderJobId, setRenderJobId] = useState(location.state?.renderJobId || null);
  const [thumbnailFile, setThumbnailFile] = useState(null);
  const [selectedThumbUrl, setSelectedThumbUrl] = useState(location.state?.thumbnailUrl || '');
  const [candidateThumbs, setCandidateThumbs] = useState([]);
  const [videoInfo, setVideoInfo] = useState(null);

  // Master Metadata
  const [title, setTitle] = useState(location.state?.title || '');
  const [description, setDescription] = useState('');
  const [tags, setTags] = useState('');
  const [hashtags, setHashtags] = useState('');
  const [category, setCategory] = useState('Science & Technology');
  const [language, setLanguage] = useState('en');
  const [visibility, setVisibility] = useState('public');

  // Platform-Specific Overrides & Required Fields
  const [platformMeta, setPlatformMeta] = useState({
    YOUTUBE: { title: '', description: '', tags: '', category: 'Science & Technology', madeForKids: false, isShort: false, playlistSuggestion: '' },
    FACEBOOK: { title: '', caption: '', hashtags: '', postFormat: 'REEL' },
    INSTAGRAM: { caption: '', hashtags: '', postFormat: 'REEL' },
    TIKTOK: { caption: '', hashtags: '', privacyLevel: 'PUBLIC_TO_EVERYONE', allowComments: true, allowDuet: true, allowStitch: true },
  });

  // Scheduling Controls
  const [publishMode, setPublishMode] = useState('schedule'); // 'now' | 'schedule'
  const [scheduleStrategy, setScheduleStrategy] = useState('unified'); // 'unified' | 'staggered'
  const [timezone, setTimezone] = useState(() => Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC');
  const [unifiedScheduleAt, setUnifiedScheduleAt] = useState(() => defaultDateTimeLocal(1));
  const [staggeredTimes, setStaggeredTimes] = useState({}); // { `${plat}_${accId}`: 'YYYY-MM-DDTHH:mm' }

  // UI & Queue State
  const [autoFilling, setAutoFilling] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');
  const [scheduledQueue, setScheduledQueue] = useState([]);
  const [queueView, setQueueView] = useState('list'); // 'list' | 'calendar'
  const [queueStatusFilter, setQueueStatusFilter] = useState('ALL');
  const [editingJob, setEditingJob] = useState(null);
  const [editDateVal, setEditDateVal] = useState('');
  const [editTitleVal, setEditTitleVal] = useState('');
  const [editTzVal, setEditTzVal] = useState('UTC');

  const accountsByPlatform = useMemo(
    () => ({
      YOUTUBE: (user?.youtubeAccounts || []).map((a) => ({
        id: a.id,
        platform: 'YOUTUBE',
        name: a.channelTitle,
        subtitle: `${Number(a.subscriberCount || 0).toLocaleString()} subs`,
        avatar: a.thumbnailUrl,
      })),
      FACEBOOK: (socialAccounts || [])
        .filter((a) => a.platform === 'FACEBOOK')
        .map((a) => ({
          id: a.id,
          platform: 'FACEBOOK',
          name: a.accountName,
          subtitle: `${Number(a.followerCount || 0).toLocaleString()} followers`,
          avatar: a.avatarUrl,
        })),
      INSTAGRAM: (socialAccounts || [])
        .filter((a) => a.platform === 'INSTAGRAM')
        .map((a) => ({
          id: a.id,
          platform: 'INSTAGRAM',
          name: a.accountName,
          subtitle: a.handle ? `@${a.handle}` : `${Number(a.followerCount || 0).toLocaleString()} followers`,
          avatar: a.avatarUrl,
        })),
      TIKTOK: (socialAccounts || [])
        .filter((a) => a.platform === 'TIKTOK')
        .map((a) => ({
          id: a.id,
          platform: 'TIKTOK',
          name: a.accountName,
          subtitle: a.handle ? `@${a.handle}` : `${Number(a.followerCount || 0).toLocaleString()} followers`,
          avatar: a.avatarUrl,
        })),
    }),
    [user, socialAccounts]
  );

  // Auto-select first YouTube channel on load
  useEffect(() => {
    if (accountsByPlatform.YOUTUBE.length > 0 && !selectedAccounts.YOUTUBE) {
      setSelectedAccounts((prev) => ({ ...prev, YOUTUBE: [accountsByPlatform.YOUTUBE[0].id] }));
    }
  }, [accountsByPlatform.YOUTUBE, selectedAccounts.YOUTUBE]);

  const loadScheduledQueue = useCallback(async () => {
    try {
      const res = await api.listScheduledUploads({ status: queueStatusFilter });
      setScheduledQueue(Array.isArray(res.uploads) ? res.uploads : []);
    } catch {
      // non-fatal
    }
  }, [queueStatusFilter]);

  useEffect(() => {
    loadScheduledQueue();
  }, [loadScheduledQueue]);

  // One-Click AI Auto-Fill (analyzes actual video frames & audio transcript!)
  const runAiAutoFill = useCallback(
    async ({ overrideFile = null, overrideUrl = null, regenerateField = 'all' } = {}) => {
      const fileToUse = overrideFile || mediaFile;
      const urlToUse = overrideUrl || mediaUrl;
      if (!fileToUse && !urlToUse && !projectId && !renderJobId) {
        setError('Upload a video file or send an exported video from Video Editor first to run AI Auto-Fill.');
        return;
      }
      setAutoFilling(true);
      setError('');
      setNotice('');
      try {
        let res;
        if (fileToUse && !urlToUse) {
          const fd = new FormData();
          fd.append('media', fileToUse);
          fd.append('userTitle', title || fileToUse.name);
          fd.append('regenerateField', regenerateField);
          res = await api.autoFillUploadMetadata(fd, true);
          if (res.uploadedFileUrl) setMediaUrl(res.uploadedFileUrl);
        } else {
          res = await api.autoFillUploadMetadata({
            mediaUrl: urlToUse,
            projectId,
            renderJobId,
            userTitle: title,
            regenerateField,
          });
        }

        if (res.videoInfo) setVideoInfo(res.videoInfo);
        if (Array.isArray(res.candidateThumbnails) && res.candidateThumbnails.length > 0) {
          setCandidateThumbs(res.candidateThumbnails);
          if (!selectedThumbUrl) setSelectedThumbUrl(res.candidateThumbnails[0].publicUrl);
        }

        const m = res.metadata?.master || {};
        const p = res.metadata?.platforms || {};

        if (regenerateField === 'all' || regenerateField === 'title') {
          if (m.title) setTitle(m.title);
        }
        if (regenerateField === 'all' || regenerateField === 'description') {
          if (m.description) setDescription(m.description);
        }
        if (regenerateField === 'all' || regenerateField === 'tags') {
          if (Array.isArray(m.tags)) setTags(m.tags.join(', '));
          if (Array.isArray(m.hashtags)) setHashtags(m.hashtags.join(' '));
        }
        if (regenerateField === 'all') {
          if (m.category) setCategory(m.category);
          if (m.language) setLanguage(m.language);
          if (m.visibility) setVisibility(m.visibility);

          setPlatformMeta((prev) => ({
            YOUTUBE: {
              ...prev.YOUTUBE,
              title: p.youtube?.title || m.title || prev.YOUTUBE.title,
              description: p.youtube?.description || m.description || prev.YOUTUBE.description,
              tags: Array.isArray(p.youtube?.tags) ? p.youtube.tags.join(', ') : (m.tags || []).join(', '),
              category: p.youtube?.category || m.category || prev.YOUTUBE.category,
              madeForKids: Boolean(p.youtube?.madeForKids),
              isShort: Boolean(p.youtube?.isShort ?? res.videoInfo?.isShort),
              playlistSuggestion: p.youtube?.playlistSuggestion || '',
            },
            FACEBOOK: {
              ...prev.FACEBOOK,
              title: p.facebook?.title || m.title || '',
              caption: p.facebook?.caption || m.description || '',
              hashtags: Array.isArray(p.facebook?.hashtags) ? p.facebook.hashtags.join(' ') : (m.hashtags || []).join(' '),
              postFormat: p.facebook?.postFormat || (res.videoInfo?.isVertical ? 'REEL' : 'FEED_VIDEO'),
            },
            INSTAGRAM: {
              ...prev.INSTAGRAM,
              caption: p.instagram?.caption || m.description || '',
              hashtags: Array.isArray(p.instagram?.hashtags) ? p.instagram.hashtags.join(' ') : (m.hashtags || []).join(' '),
              postFormat: p.instagram?.postFormat || (res.videoInfo?.isVertical ? 'REEL' : 'FEED'),
            },
            TIKTOK: {
              ...prev.TIKTOK,
              caption: p.tiktok?.caption || m.title || '',
              hashtags: Array.isArray(p.tiktok?.hashtags) ? p.tiktok.hashtags.join(' ') : (m.hashtags || []).join(' '),
              privacyLevel: p.tiktok?.privacyLevel || 'PUBLIC_TO_EVERYONE',
              allowComments: p.tiktok?.allowComments !== false,
              allowDuet: p.tiktok?.allowDuet !== false,
              allowStitch: p.tiktok?.allowStitch !== false,
            },
          }));
        }

        setNotice(
          `AI Auto-Fill populated Master & all 4 platform-specific fields from your video (${Number(
            res.videoInfo?.durationSec || 0
          ).toFixed(1)}s${res.videoInfo?.isShort ? ' · Vertical Short/Reel' : ''})!`
        );
      } catch (err) {
        setError(`AI Auto-Fill failed: ${err.message}`);
      } finally {
        setAutoFilling(false);
      }
    },
    [mediaFile, mediaUrl, projectId, renderJobId, title, selectedThumbUrl]
  );

  // Auto-run AI Auto-Fill automatically when sent from Video Editor Studio!
  useEffect(() => {
    if (location.state?.autoFillNow && location.state?.exportedMediaUrl) {
      runAiAutoFill({ overrideUrl: location.state.exportedMediaUrl });
    }
  }, [location.state?.autoFillNow, location.state?.exportedMediaUrl]);

  const togglePlatform = (platId) => {
    setSelectedPlatforms((prev) => {
      if (prev.includes(platId)) return prev.filter((p) => p !== platId);
      const available = accountsByPlatform[platId] || [];
      if (available.length > 0 && !(selectedAccounts[platId]?.length > 0)) {
        setSelectedAccounts((s) => ({ ...s, [platId]: [available[0].id] }));
      }
      return [...prev, platId];
    });
  };

  const toggleAccount = (platId, accId) => {
    setSelectedAccounts((prev) => {
      const cur = prev[platId] || [];
      const next = cur.includes(accId) ? cur.filter((id) => id !== accId) : [...cur, accId];
      return { ...prev, [platId]: next };
    });
  };

  const selectedTargetsList = useMemo(() => {
    const out = [];
    for (const plat of selectedPlatforms) {
      const ids = selectedAccounts[plat] || [];
      for (const id of ids) {
        const acc = (accountsByPlatform[plat] || []).find((a) => a.id === id);
        if (acc) out.push(acc);
      }
    }
    return out;
  }, [selectedPlatforms, selectedAccounts, accountsByPlatform]);

  const handleSubmitScheduleOrPublish = async (e) => {
    e.preventDefault();
    setError('');
    setNotice('');
    if (selectedTargetsList.length === 0) {
      setError('Select at least one platform and connected channel/profile in Steps 1 & 2.');
      return;
    }
    if (!mediaFile && !mediaUrl) {
      setError('Please upload a video file or export one from Video Editor Studio.');
      return;
    }
    if (!title.trim() && !description.trim()) {
      setError('Enter a Title/Caption or click "AI Auto-Fill All Fields".');
      return;
    }

    setSubmitting(true);
    try {
      const baseTags = tags.split(',').map((t) => t.trim()).filter(Boolean);
      const baseHashtags = hashtags.split(/[\s,]+/).map((h) => h.trim()).filter(Boolean);

      const targets = selectedTargetsList.map((t, idx) => {
        const key = `${t.platform}_${t.id}`;
        const pData = platformMeta[t.platform] || {};
        const schedLocal =
          scheduleStrategy === 'staggered'
            ? staggeredTimes[key] || defaultDateTimeLocal(1 + idx)
            : unifiedScheduleAt;

        const targetTitle = pData.title || title || description.slice(0, 80);
        const targetDesc =
          t.platform === 'YOUTUBE'
            ? pData.description || description
            : pData.caption || description || title;
        const targetTags =
          t.platform === 'YOUTUBE' && pData.tags
            ? pData.tags.split(',').map((x) => x.trim()).filter(Boolean)
            : baseTags;
        const targetHashtags = pData.hashtags
          ? pData.hashtags.split(/[\s,]+/).map((x) => x.trim()).filter(Boolean)
          : baseHashtags;

        return {
          platform: t.platform,
          accountId: t.id,
          accountName: t.name,
          mediaType: pData.postFormat || (videoInfo?.isShort ? 'REEL' : 'VIDEO'),
          title: targetTitle,
          description: targetDesc,
          tags: targetTags,
          hashtags: targetHashtags,
          category: pData.category || category,
          language,
          visibility,
          platformOptions: pData,
          scheduledAt:
            publishMode === 'schedule' ? new Date(schedLocal).toISOString() : new Date().toISOString(),
          timezone,
        };
      });

      const fd = new FormData();
      if (mediaFile && !mediaUrl) fd.append('media', mediaFile);
      if (mediaUrl) fd.append('mediaUrl', mediaUrl);
      if (thumbnailFile) fd.append('thumbnail', thumbnailFile);
      if (selectedThumbUrl && !thumbnailFile) fd.append('thumbnailUrl', selectedThumbUrl);
      if (projectId) fd.append('projectId', projectId);
      if (renderJobId) fd.append('renderJobId', renderJobId);
      fd.append('publishNow', publishMode === 'now' ? 'true' : 'false');
      fd.append('timezone', timezone);
      fd.append('scheduledAt', new Date(unifiedScheduleAt).toISOString());
      fd.append('targets', JSON.stringify(targets));

      const res = await api.createScheduledUploads(fd, true);
      const count = res.uploads?.length || targets.length;
      setNotice(
        publishMode === 'now'
          ? `Executed live publish across ${count} target account(s)! Check the Queue below for live status.`
          : `Scheduled ${count} upload(s) (${scheduleStrategy === 'staggered' ? 'staggered times' : 'unified time'} · ${timezone})!`
      );
      await loadScheduledQueue();
    } catch (err) {
      setError(`Upload scheduling failed: ${err.message}`);
    } finally {
      setSubmitting(false);
    }
  };

  const handleSaveReschedule = async (e) => {
    e.preventDefault();
    if (!editingJob) return;
    try {
      await api.updateScheduledUpload(editingJob.id, {
        title: editTitleVal,
        scheduledAt: new Date(editDateVal).toISOString(),
        timezone: editTzVal,
      });
      setEditingJob(null);
      setNotice('Updated scheduled upload time & title.');
      await loadScheduledQueue();
    } catch (err) {
      setError(err.message);
    }
  };

  // Group scheduled jobs by date for Calendar Agenda View
  const calendarGroups = useMemo(() => {
    const map = new Map();
    for (const item of scheduledQueue) {
      const dayKey = item.scheduledAt
        ? new Date(item.scheduledAt).toLocaleDateString(undefined, {
            weekday: 'short',
            month: 'short',
            day: 'numeric',
            year: 'numeric',
          })
        : 'Unscheduled';
      if (!map.has(dayKey)) map.set(dayKey, []);
      map.get(dayKey).push(item);
    }
    return Array.from(map.entries());
  }, [scheduledQueue]);

  const queueColumns = useMemo(
    () => [
      {
        key: 'platform',
        header: 'Platform & Account',
        sortable: true,
        render: (row) => (
          <div className="space-y-1">
            <PlatformBadge platform={row.platform} />
            <p className="text-[11px] font-semibold text-slate-200">{row.accountName}</p>
          </div>
        ),
      },
      {
        key: 'title',
        header: 'Title & Visibility',
        sortable: true,
        render: (row) => (
          <div className="max-w-sm">
            <p className="font-semibold text-slate-100 line-clamp-1">{row.title}</p>
            <p className="text-[11px] text-slate-400">
              {row.mediaType} · {row.visibility} · {row.category}
            </p>
            {row.lastError && (
              <p className="text-[10px] text-rose-400 mt-0.5 line-clamp-1">{row.lastError}</p>
            )}
          </div>
        ),
      },
      {
        key: 'scheduledAt',
        header: 'Scheduled Time',
        sortable: true,
        render: (row) => (
          <div className="whitespace-nowrap">
            <p className="text-xs font-medium text-slate-200">
              {row.scheduledAt ? new Date(row.scheduledAt).toLocaleString() : '—'}
            </p>
            <p className="text-[10px] text-slate-400 flex items-center gap-1">
              <Globe className="w-2.5 h-2.5" /> {row.timezone || 'UTC'}
            </p>
          </div>
        ),
      },
      {
        key: 'status',
        header: 'Status',
        sortable: true,
        render: (row) => (
          <div className="flex flex-col gap-1 items-start">
            <Badge variant={STATUS_BADGE[row.status] || 'default'}>
              {row.status.toUpperCase()}
            </Badge>
            {row.remoteUrl && (
              <a
                href={row.remoteUrl}
                target="_blank"
                rel="noreferrer"
                className="text-[10px] text-emerald-400 hover:underline inline-flex items-center gap-0.5"
              >
                View Live <ExternalLink className="w-2.5 h-2.5" />
              </a>
            )}
          </div>
        ),
      },
      {
        key: 'actions',
        header: 'Controls',
        align: 'right',
        render: (row) => (
          <div className="inline-flex items-center gap-1">
            {row.status !== 'published' && (
              <>
                <button
                  type="button"
                  onClick={() => {
                    setEditingJob(row);
                    setEditTitleVal(row.title);
                    setEditTzVal(row.timezone || timezone);
                    setEditDateVal(
                      row.scheduledAt
                        ? new Date(row.scheduledAt).toISOString().slice(0, 16)
                        : defaultDateTimeLocal(1)
                    );
                  }}
                  title="Edit Schedule"
                  className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200"
                >
                  <Edit3 className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={async () => {
                    try {
                      await api.publishScheduledUploadNow(row.id);
                      setNotice(`Triggered live publish for "${row.title}".`);
                      await loadScheduledQueue();
                    } catch (err) {
                      setError(err.message);
                    }
                  }}
                  title="Publish Now"
                  className="p-1.5 rounded-lg bg-emerald-600/20 hover:bg-emerald-600 text-emerald-300 hover:text-white"
                >
                  <Play className="w-3.5 h-3.5" />
                </button>
              </>
            )}
            {row.status === 'scheduled' && (
              <button
                type="button"
                onClick={async () => {
                  await api.cancelScheduledUpload(row.id);
                  await loadScheduledQueue();
                }}
                title="Cancel Schedule"
                className="p-1.5 rounded-lg bg-slate-800 hover:bg-amber-600/25 text-amber-400"
              >
                <XCircle className="w-3.5 h-3.5" />
              </button>
            )}
            <button
              type="button"
              onClick={async () => {
                await api.deleteScheduledUpload(row.id);
                await loadScheduledQueue();
              }}
              title="Delete Record"
              className="p-1.5 rounded-lg bg-slate-800 hover:bg-rose-600/25 text-rose-400"
            >
              <Trash2 className="w-3.5 h-3.5" />
            </button>
          </div>
        ),
      },
    ],
    [timezone, loadScheduledQueue]
  );

  return (
    <div className="w-full max-w-[1680px] mx-auto space-y-5">
      <AuroraHeader
        title="Smart Scheduled Uploader & AI Auto-Fill"
        subtitle="Select platforms & channels, auto-fill all required SEO metadata directly from your video, and publish now or schedule with unified or staggered timezones"
        badge={
          <Badge variant="brand">
            <UploadCloud className="w-3 h-3" />
            {selectedTargetsList.length} Target{selectedTargetsList.length === 1 ? '' : 's'} ·{' '}
            {scheduledQueue.filter((q) => q.status === 'scheduled').length} Scheduled
          </Badge>
        }
        actions={
          <div className="flex items-center gap-2">
            <Link to="/editor">
              <Button variant="secondary" size="sm">
                <Film className="w-3.5 h-3.5 text-zinc-400" />
                Open Video Editor
              </Button>
            </Link>
            <Button
              variant="brand"
              size="sm"
              onClick={() => runAiAutoFill()}
              disabled={autoFilling || (!mediaFile && !mediaUrl && !projectId)}
            >
              {autoFilling ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Wand2 className="w-3.5 h-3.5" />
              )}
              {autoFilling ? 'Analyzing Video & Auto-Filling...' : 'AI Auto-Fill All Fields'}
            </Button>
          </div>
        }
      />

      {notice && (
        <div className="p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-xs text-emerald-300 flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{notice}</span>
        </div>
      )}
      {error && (
        <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/30 text-xs text-rose-300 flex items-center gap-2">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      <form onSubmit={handleSubmitScheduleOrPublish} className="grid grid-cols-1 xl:grid-cols-12 gap-5">
        {/* LEFT 5 COLS: Steps 1 & 2 (Platforms -> Accounts) + Media File + Thumbnail Frame Picker */}
        <div className="xl:col-span-5 space-y-5">
          {/* Media Source & Real Video Frame Picker */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <FileVideo className="w-4 h-4 text-zinc-400" />
                1. Video Source &amp; AI Analysis
              </CardTitle>
              <CardDescription>
                Upload a video directly or receive an exported MP4 from Video Editor Studio
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-3">
              {mediaUrl && (
                <div className="rounded-xl overflow-hidden bg-black border border-slate-800 aspect-video">
                  <video
                    src={resolveEditorAssetUrl(mediaUrl)}
                    controls
                    className="w-full h-full object-contain"
                  />
                </div>
              )}

              <div className="flex flex-wrap items-center gap-2">
                <label className="flex-1 cursor-pointer flex items-center justify-center gap-2 h-10 rounded-lg bg-zinc-950 hover:bg-zinc-800 border border-dashed border-zinc-700 hover:border-zinc-500 text-xs text-zinc-300 px-3">
                  <UploadCloud className="w-4 h-4 text-zinc-400" />
                  <span className="truncate">
                    {mediaFile
                      ? mediaFile.name
                      : mediaUrl
                        ? 'Replace Video File (MP4 / MOV)'
                        : 'Select Video File (MP4 / MOV)'}
                  </span>
                  <input
                    type="file"
                    accept="video/*,image/*"
                    className="hidden"
                    onChange={(e) => {
                      const f = e.target.files?.[0] || null;
                      if (f) {
                        setMediaFile(f);
                        setMediaUrl('');
                        setProjectId(null);
                        setRenderJobId(null);
                      }
                    }}
                  />
                </label>

                <Button
                  type="button"
                  variant="brand"
                  size="sm"
                  disabled={autoFilling || (!mediaFile && !mediaUrl)}
                  onClick={() => runAiAutoFill()}
                >
                  {autoFilling ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Sparkles className="w-3.5 h-3.5" />}
                  Auto-Fill
                </Button>
              </div>

              {/* Candidate Video Frames Thumbnail Picker */}
              {candidateThumbs.length > 0 && (
                <div className="space-y-1.5 pt-1">
                  <p className="text-[11px] font-semibold text-slate-300 flex items-center gap-1.5">
                    <ImageIcon className="w-3.5 h-3.5 text-emerald-400" />
                    Pick Extracted Video Cover Frame (or upload custom below):
                  </p>
                  <div className="grid grid-cols-3 gap-2">
                    {candidateThumbs.map((th, i) => (
                      <button
                        key={i}
                        type="button"
                        onClick={() => {
                          setSelectedThumbUrl(th.publicUrl);
                          setThumbnailFile(null);
                        }}
                        className={`relative rounded-lg overflow-hidden border-2 transition-all ${
                          selectedThumbUrl === th.publicUrl && !thumbnailFile
                            ? 'border-zinc-100 ring-2 ring-zinc-100/20'
                            : 'border-zinc-800 hover:border-zinc-600'
                        }`}
                      >
                        <img
                          src={resolveEditorAssetUrl(th.publicUrl)}
                          alt={`Frame ${th.timestampSec}s`}
                          className="w-full h-16 object-cover"
                        />
                        <span className="absolute bottom-1 right-1 text-[9px] font-mono bg-black/75 text-white px-1 rounded">
                          {th.timestampSec}s
                        </span>
                      </button>
                    ))}
                  </div>
                </div>
              )}

              <label className="block text-[11px] text-slate-400">
                Custom Thumbnail / Cover Image (optional)
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  onChange={(e) => setThumbnailFile(e.target.files?.[0] || null)}
                  className="block w-full mt-1 text-xs text-slate-300"
                />
              </label>
            </CardContent>
          </Card>

          {/* 2-Step Hierarchical Platform -> Account Selector */}
          <Card>
            <CardHeader>
              <CardTitle>2. Target Platforms &amp; Channels</CardTitle>
              <CardDescription>
                Step A: Pick platforms · Step B: Select specific channels/profiles
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid grid-cols-2 gap-2">
                {PLATFORMS.map((p) => {
                  const active = selectedPlatforms.includes(p.id);
                  const Icon = p.icon;
                  const meta = PLATFORM_THEMES[p.id];
                  const cnt = (accountsByPlatform[p.id] || []).length;
                  return (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => togglePlatform(p.id)}
                      style={active ? { borderColor: meta.hex, backgroundColor: `${meta.hex}18` } : undefined}
                      className={cn(
                        'p-3 rounded-xl border text-left transition-all flex items-center justify-between gap-2',
                        active ? 'text-white' : 'bg-slate-950 border-slate-800 text-slate-400 hover:border-slate-700'
                      )}
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <Icon className="w-4 h-4 shrink-0" style={{ color: meta.hex }} />
                        <div className="min-w-0">
                          <p className="text-xs font-bold truncate">{p.name}</p>
                          <p className="text-[10px] opacity-75">{cnt} connected</p>
                        </div>
                      </div>
                      {active && <Check className="w-3.5 h-3.5 shrink-0" style={{ color: meta.hex }} />}
                    </button>
                  );
                })}
              </div>

              <div className="space-y-3">
                {selectedPlatforms.map((plat) => {
                  const list = accountsByPlatform[plat] || [];
                  const chosen = selectedAccounts[plat] || [];
                  return (
                    <div key={plat} className="p-3 rounded-xl bg-slate-950/75 border border-slate-800 space-y-2">
                      <div className="flex items-center justify-between">
                        <PlatformBadge platform={plat} />
                        <span className="text-[10px] text-slate-400">{chosen.length} selected</span>
                      </div>
                      {list.length === 0 ? (
                        <p className="text-[11px] text-slate-500">
                          No {plat} accounts connected yet. Connect one from the sidebar.
                        </p>
                      ) : (
                        <div className="flex flex-wrap gap-1.5">
                          {list.map((acc) => {
                            const isPicked = chosen.includes(acc.id);
                            return (
                              <button
                                key={acc.id}
                                type="button"
                                onClick={() => toggleAccount(plat, acc.id)}
                                className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md border text-xs font-medium transition-colors cursor-pointer ${
                                  isPicked
                                    ? 'bg-zinc-800 border-zinc-600 text-zinc-100'
                                    : 'bg-zinc-900 border-zinc-800 text-zinc-400 hover:text-zinc-100'
                                }`}
                              >
                                {isPicked && <Check className="w-3 h-3 text-emerald-400" />}
                                <span>{acc.name}</span>
                              </button>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </CardContent>
          </Card>
        </div>

        {/* RIGHT 7 COLS: Step 3 (Master & Per-Platform Required Fields) + Step 4 (Unified/Staggered Scheduler) */}
        <div className="xl:col-span-7 space-y-5">
          {/* Master Metadata + Per-Platform Override Tabs */}
          <Card>
            <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-2">
              <div>
                <CardTitle>3. Master Metadata &amp; Platform-Specific Fields</CardTitle>
                <CardDescription>
                  Auto-filled from your video — fine-tune Master copy or customize per platform tab
                </CardDescription>
              </div>
              {videoInfo && (
                <Badge variant="success">
                  {videoInfo.isShort ? 'Vertical Short / Reel' : 'Widescreen'} ·{' '}
                  {Number(videoInfo.durationSec || 0).toFixed(0)}s
                </Badge>
              )}
            </CardHeader>
            <CardContent>
              <Tabs defaultValue="MASTER">
                <TabsList className="mb-4 flex-wrap">
                  <TabsTrigger value="MASTER">Master Copy</TabsTrigger>
                  <TabsTrigger value="YOUTUBE">YouTube</TabsTrigger>
                  <TabsTrigger value="FACEBOOK">Facebook</TabsTrigger>
                  <TabsTrigger value="INSTAGRAM">Instagram</TabsTrigger>
                  <TabsTrigger value="TIKTOK">TikTok</TabsTrigger>
                </TabsList>

                {/* MASTER TAB */}
                <TabsContent value="MASTER" className="space-y-3 mt-0">
                  <div>
                    <div className="flex items-center justify-between mb-1">
                      <label className="text-xs font-semibold text-slate-300">SEO Title *</label>
                      <button
                        type="button"
                        onClick={() => runAiAutoFill({ regenerateField: 'title' })}
                        className="text-[11px] text-zinc-300 hover:text-zinc-100 hover:underline inline-flex items-center gap-1 cursor-pointer"
                      >
                        <RefreshCw className="w-3 h-3" /> Regenerate
                      </button>
                    </div>
                    <Input
                      value={title}
                      onChange={(e) => setTitle(e.target.value)}
                      placeholder="High-CTR SEO Title..."
                    />
                  </div>

                  <div>
                    <div className="flex items-center justify-between mb-1">
                      <label className="text-xs font-semibold text-slate-300">
                        Description &amp; Chapters
                      </label>
                      <button
                        type="button"
                        onClick={() => runAiAutoFill({ regenerateField: 'description' })}
                        className="text-[11px] text-zinc-300 hover:text-zinc-100 hover:underline inline-flex items-center gap-1 cursor-pointer"
                      >
                        <RefreshCw className="w-3 h-3" /> Regenerate
                      </button>
                    </div>
                    <Textarea
                      rows={4}
                      value={description}
                      onChange={(e) => setDescription(e.target.value)}
                      placeholder="Engaging description, timestamps & CTA..."
                    />
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-semibold text-slate-300 mb-1">
                        SEO Tags (comma-separated)
                      </label>
                      <Input
                        value={tags}
                        onChange={(e) => setTags(e.target.value)}
                        placeholder="ai video, tutorial, 2026"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-slate-300 mb-1">
                        Hashtags
                      </label>
                      <Input
                        value={hashtags}
                        onChange={(e) => setHashtags(e.target.value)}
                        placeholder="#ai #tech #shorts"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div>
                      <label className="block text-xs font-semibold text-slate-300 mb-1">Category</label>
                      <Select value={category} onChange={(e) => setCategory(e.target.value)} className="w-full">
                        {CATEGORIES.map((c) => (
                          <option key={c} value={c}>{c}</option>
                        ))}
                      </Select>
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-slate-300 mb-1">Language</label>
                      <Input value={language} onChange={(e) => setLanguage(e.target.value)} />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-slate-300 mb-1">Visibility</label>
                      <Select value={visibility} onChange={(e) => setVisibility(e.target.value)} className="w-full">
                        <option value="public">Public</option>
                        <option value="unlisted">Unlisted</option>
                        <option value="private">Private</option>
                      </Select>
                    </div>
                  </div>
                </TabsContent>

                {/* YOUTUBE OVERRIDE TAB */}
                <TabsContent value="YOUTUBE" className="space-y-3 mt-0">
                  <Input
                    value={platformMeta.YOUTUBE.title}
                    onChange={(e) =>
                      setPlatformMeta((s) => ({ ...s, YOUTUBE: { ...s.YOUTUBE, title: e.target.value } }))
                    }
                    placeholder="YouTube Title Override (defaults to Master Title)"
                  />
                  <Textarea
                    rows={3}
                    value={platformMeta.YOUTUBE.description}
                    onChange={(e) =>
                      setPlatformMeta((s) => ({ ...s, YOUTUBE: { ...s.YOUTUBE, description: e.target.value } }))
                    }
                    placeholder="YouTube Description Override..."
                  />
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <Input
                      value={platformMeta.YOUTUBE.tags}
                      onChange={(e) =>
                        setPlatformMeta((s) => ({ ...s, YOUTUBE: { ...s.YOUTUBE, tags: e.target.value } }))
                      }
                      placeholder="YouTube 15 Tags"
                    />
                    <Input
                      value={platformMeta.YOUTUBE.playlistSuggestion}
                      onChange={(e) =>
                        setPlatformMeta((s) => ({
                          ...s,
                          YOUTUBE: { ...s.YOUTUBE, playlistSuggestion: e.target.value },
                        }))
                      }
                      placeholder="Playlist Name (optional)"
                    />
                  </div>
                  <div className="flex flex-wrap items-center gap-4 text-xs text-slate-300">
                    <label className="flex items-center gap-2 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={platformMeta.YOUTUBE.madeForKids}
                        onChange={(e) =>
                          setPlatformMeta((s) => ({ ...s, YOUTUBE: { ...s.YOUTUBE, madeForKids: e.target.checked } }))
                        }
                      />
                      Made for Kids
                    </label>
                    <label className="flex items-center gap-2 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={platformMeta.YOUTUBE.isShort}
                        onChange={(e) =>
                          setPlatformMeta((s) => ({ ...s, YOUTUBE: { ...s.YOUTUBE, isShort: e.target.checked } }))
                        }
                      />
                      Publish as YouTube Short (9:16 ≤ 60s)
                    </label>
                  </div>
                </TabsContent>

                {/* FACEBOOK OVERRIDE TAB */}
                <TabsContent value="FACEBOOK" className="space-y-3 mt-0">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <Input
                      value={platformMeta.FACEBOOK.title}
                      onChange={(e) =>
                        setPlatformMeta((s) => ({ ...s, FACEBOOK: { ...s.FACEBOOK, title: e.target.value } }))
                      }
                      placeholder="Facebook Video Title"
                    />
                    <Select
                      value={platformMeta.FACEBOOK.postFormat}
                      onChange={(e) =>
                        setPlatformMeta((s) => ({ ...s, FACEBOOK: { ...s.FACEBOOK, postFormat: e.target.value } }))
                      }
                      className="w-full"
                    >
                      <option value="REEL">Facebook Reel</option>
                      <option value="FEED_VIDEO">Facebook Feed Video</option>
                    </Select>
                  </div>
                  <Textarea
                    rows={3}
                    value={platformMeta.FACEBOOK.caption}
                    onChange={(e) =>
                      setPlatformMeta((s) => ({ ...s, FACEBOOK: { ...s.FACEBOOK, caption: e.target.value } }))
                    }
                    placeholder="Facebook Caption..."
                  />
                  <Input
                    value={platformMeta.FACEBOOK.hashtags}
                    onChange={(e) =>
                      setPlatformMeta((s) => ({ ...s, FACEBOOK: { ...s.FACEBOOK, hashtags: e.target.value } }))
                    }
                    placeholder="Facebook Hashtags"
                  />
                </TabsContent>

                {/* INSTAGRAM OVERRIDE TAB */}
                <TabsContent value="INSTAGRAM" className="space-y-3 mt-0">
                  <Select
                    value={platformMeta.INSTAGRAM.postFormat}
                    onChange={(e) =>
                      setPlatformMeta((s) => ({ ...s, INSTAGRAM: { ...s.INSTAGRAM, postFormat: e.target.value } }))
                    }
                    className="w-full"
                  >
                    <option value="REEL">Instagram Reel</option>
                    <option value="FEED">Instagram Feed Video</option>
                  </Select>
                  <Textarea
                    rows={3}
                    value={platformMeta.INSTAGRAM.caption}
                    onChange={(e) =>
                      setPlatformMeta((s) => ({ ...s, INSTAGRAM: { ...s.INSTAGRAM, caption: e.target.value } }))
                    }
                    placeholder="Instagram Caption..."
                  />
                  <Input
                    value={platformMeta.INSTAGRAM.hashtags}
                    onChange={(e) =>
                      setPlatformMeta((s) => ({ ...s, INSTAGRAM: { ...s.INSTAGRAM, hashtags: e.target.value } }))
                    }
                    placeholder="Instagram Hashtags (#niche #reel)"
                  />
                </TabsContent>

                {/* TIKTOK OVERRIDE TAB */}
                <TabsContent value="TIKTOK" className="space-y-3 mt-0">
                  <Textarea
                    rows={2}
                    value={platformMeta.TIKTOK.caption}
                    onChange={(e) =>
                      setPlatformMeta((s) => ({ ...s, TIKTOK: { ...s.TIKTOK, caption: e.target.value } }))
                    }
                    placeholder="Punchy TikTok Hook Caption..."
                  />
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <Input
                      value={platformMeta.TIKTOK.hashtags}
                      onChange={(e) =>
                        setPlatformMeta((s) => ({ ...s, TIKTOK: { ...s.TIKTOK, hashtags: e.target.value } }))
                      }
                      placeholder="TikTok Hashtags"
                    />
                    <Select
                      value={platformMeta.TIKTOK.privacyLevel}
                      onChange={(e) =>
                        setPlatformMeta((s) => ({ ...s, TIKTOK: { ...s.TIKTOK, privacyLevel: e.target.value } }))
                      }
                      className="w-full"
                    >
                      <option value="PUBLIC_TO_EVERYONE">Public to Everyone</option>
                      <option value="MUTUAL_FOLLOW_FRIENDS">Friends Only</option>
                      <option value="SELF_ONLY">Private (Self Only)</option>
                    </Select>
                  </div>
                  <div className="flex flex-wrap items-center gap-4 text-xs text-slate-300">
                    {['allowComments', 'allowDuet', 'allowStitch'].map((flag) => (
                      <label key={flag} className="flex items-center gap-2 cursor-pointer capitalize">
                        <input
                          type="checkbox"
                          checked={Boolean(platformMeta.TIKTOK[flag])}
                          onChange={(e) =>
                            setPlatformMeta((s) => ({
                              ...s,
                              TIKTOK: { ...s.TIKTOK, [flag]: e.target.checked },
                            }))
                          }
                        />
                        {flag.replace('allow', 'Allow ')}
                      </label>
                    ))}
                  </div>
                </TabsContent>
              </Tabs>
            </CardContent>
          </Card>

          {/* Step 4: Publish Now vs Schedule (Unified or Staggered + Timezone) */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Calendar className="w-4 h-4 text-zinc-400" />
                4. Publish Mode &amp; Multi-Platform Scheduler
              </CardTitle>
              <CardDescription>
                Publish immediately or schedule at one unified time or staggered per platform/account
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="flex flex-wrap items-center gap-2">
                <Button
                  type="button"
                  variant={publishMode === 'now' ? 'brand' : 'secondary'}
                  size="sm"
                  onClick={() => setPublishMode('now')}
                >
                  <Send className="w-3.5 h-3.5" /> Publish Now
                </Button>
                <Button
                  type="button"
                  variant={publishMode === 'schedule' ? 'brand' : 'secondary'}
                  size="sm"
                  onClick={() => setPublishMode('schedule')}
                >
                  <Clock className="w-3.5 h-3.5" /> Schedule for Later
                </Button>

                {publishMode === 'schedule' && (
                  <div className="ml-auto flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => setScheduleStrategy('unified')}
                      className={`px-2.5 py-1 rounded-md text-xs font-medium border cursor-pointer ${
                        scheduleStrategy === 'unified'
                          ? 'bg-zinc-800 border-zinc-600 text-zinc-100'
                          : 'bg-zinc-950 border-zinc-800 text-zinc-400'
                      }`}
                    >
                      Unified Time
                    </button>
                    <button
                      type="button"
                      onClick={() => setScheduleStrategy('staggered')}
                      className={`px-2.5 py-1 rounded-md text-xs font-medium border cursor-pointer ${
                        scheduleStrategy === 'staggered'
                          ? 'bg-zinc-800 border-zinc-600 text-zinc-100'
                          : 'bg-zinc-950 border-zinc-800 text-zinc-400'
                      }`}
                    >
                      Stagger Per Account
                    </button>
                  </div>
                )}
              </div>

              {publishMode === 'schedule' && (
                <div className="space-y-3 p-3.5 rounded-xl bg-slate-950/75 border border-slate-800">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-semibold text-slate-300 mb-1">
                        Timezone
                      </label>
                      <Select value={timezone} onChange={(e) => setTimezone(e.target.value)} className="w-full">
                        {COMMON_TIMEZONES.map((tz) => (
                          <option key={tz} value={tz}>{tz}</option>
                        ))}
                      </Select>
                    </div>
                    {scheduleStrategy === 'unified' && (
                      <div>
                        <label className="block text-xs font-semibold text-slate-300 mb-1">
                          Scheduled Date &amp; Time
                        </label>
                        <input
                          type="datetime-local"
                          value={unifiedScheduleAt}
                          onChange={(e) => setUnifiedScheduleAt(e.target.value)}
                          className="w-full h-9 rounded-xl bg-slate-900 border border-slate-700 px-3 text-xs text-white"
                        />
                      </div>
                    )}
                  </div>

                  {scheduleStrategy === 'staggered' && (
                    <div className="space-y-2 pt-1">
                      <p className="text-[11px] text-slate-400">
                        Set custom publish times for each selected channel/profile:
                      </p>
                      {selectedTargetsList.map((t, idx) => {
                        const key = `${t.platform}_${t.id}`;
                        return (
                          <div
                            key={key}
                            className="flex flex-wrap items-center justify-between gap-2 p-2 rounded-lg bg-slate-900 border border-slate-800"
                          >
                            <div className="flex items-center gap-2">
                              <PlatformBadge platform={t.platform} />
                              <span className="text-xs font-semibold text-white">{t.name}</span>
                            </div>
                            <input
                              type="datetime-local"
                              value={staggeredTimes[key] || defaultDateTimeLocal(1 + idx)}
                              onChange={(e) =>
                                setStaggeredTimes((prev) => ({ ...prev, [key]: e.target.value }))
                              }
                              className="h-8 rounded-lg bg-slate-950 border border-slate-700 px-2.5 text-xs text-white"
                            />
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              )}

              <Button
                type="submit"
                variant="brand"
                size="lg"
                className="w-full"
                disabled={submitting || selectedTargetsList.length === 0}
              >
                {submitting ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" /> Processing...
                  </>
                ) : publishMode === 'now' ? (
                  <>
                    <Send className="w-4 h-4" /> Publish Live to {selectedTargetsList.length} Target
                    {selectedTargetsList.length === 1 ? '' : 's'}
                  </>
                ) : (
                  <>
                    <Calendar className="w-4 h-4" /> Schedule Upload Across{' '}
                    {selectedTargetsList.length} Target{selectedTargetsList.length === 1 ? '' : 's'}
                  </>
                )}
              </Button>
            </CardContent>
          </Card>
        </div>
      </form>

      {/* SCHEDULED QUEUE DASHBOARD (LIST DATATABLE + CALENDAR AGENDA VIEW) */}
      <Card>
        <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-3">
          <div>
            <CardTitle className="flex items-center gap-2">
              <Clock className="w-4 h-4 text-zinc-400" />
              Scheduled &amp; Published Upload Queue ({scheduledQueue.length})
            </CardTitle>
            <CardDescription>
              Automatic background worker executes due jobs every minute with token refresh &amp; retry logic
            </CardDescription>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Button
              type="button"
              variant="secondary"
              size="sm"
              onClick={async () => {
                const res = await api.processDueScheduledUploads();
                setNotice(`Processed due queue: ${res.published} published, ${res.failed} failed (${res.totalDue} due).`);
                await loadScheduledQueue();
              }}
            >
              <RefreshCw className="w-3.5 h-3.5" /> Run Due Now
            </Button>
            <div className="inline-flex bg-slate-950 border border-slate-800 rounded-xl p-0.5">
              <button
                type="button"
                onClick={() => setQueueView('list')}
                className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-semibold ${
                  queueView === 'list' ? 'bg-slate-800 text-white' : 'text-slate-400'
                }`}
              >
                <List className="w-3.5 h-3.5" /> List
              </button>
              <button
                type="button"
                onClick={() => setQueueView('calendar')}
                className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-semibold ${
                  queueView === 'calendar' ? 'bg-slate-800 text-white' : 'text-slate-400'
                }`}
              >
                <CalendarDays className="w-3.5 h-3.5" /> Calendar
              </button>
            </div>
          </div>
        </CardHeader>
        <CardContent>
          {queueView === 'list' ? (
            <DataTable
              data={scheduledQueue}
              columns={queueColumns}
              searchPlaceholder="Search scheduled uploads by title, account, platform..."
              searchKeys={['title', 'accountName', 'platform', 'status']}
              filters={[
                {
                  id: 'status',
                  label: 'Status',
                  value: queueStatusFilter,
                  onChange: setQueueStatusFilter,
                  options: [
                    { value: 'ALL', label: 'All Statuses' },
                    { value: 'scheduled', label: 'Scheduled' },
                    { value: 'uploading', label: 'Uploading' },
                    { value: 'published', label: 'Published' },
                    { value: 'failed', label: 'Failed' },
                    { value: 'cancelled', label: 'Cancelled' },
                  ],
                },
              ]}
              defaultSortKey="scheduledAt"
              defaultSortDir="asc"
              defaultPageSize={10}
              emptyMessage="No scheduled uploads yet. Configure your video above and schedule across any platform."
            />
          ) : (
            <div className="space-y-4">
              {calendarGroups.length === 0 ? (
                <p className="text-xs text-slate-500 py-10 text-center">No scheduled uploads on the calendar yet.</p>
              ) : (
                calendarGroups.map(([dayLabel, items]) => (
                  <div key={dayLabel} className="space-y-2">
                    <h4 className="text-xs font-semibold uppercase tracking-wider text-zinc-300">
                      {dayLabel} ({items.length})
                    </h4>
                    <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3">
                      {items.map((item) => (
                        <div
                          key={item.id}
                          className="p-3.5 rounded-xl bg-slate-950/80 border border-slate-800 space-y-2"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <PlatformBadge platform={item.platform} />
                            <Badge variant={STATUS_BADGE[item.status] || 'default'}>
                              {item.status}
                            </Badge>
                          </div>
                          <p className="text-xs font-bold text-white line-clamp-1">{item.title}</p>
                          <p className="text-[11px] text-slate-400">
                            {item.accountName} ·{' '}
                            {new Date(item.scheduledAt).toLocaleTimeString([], {
                              hour: '2-digit',
                              minute: '2-digit',
                            })}{' '}
                            ({item.timezone})
                          </p>
                        </div>
                      ))}
                    </div>
                  </div>
                ))
              )}
            </div>
          )}
        </CardContent>
      </Card>

      {/* EDIT SCHEDULE RADIX DIALOG */}
      <Dialog open={Boolean(editingJob)} onOpenChange={(o) => !o && setEditingJob(null)}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Edit Scheduled Upload</DialogTitle>
            <DialogDescription>
              Reschedule time, timezone, or update title for {editingJob?.accountName}
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleSaveReschedule} className="space-y-4">
            <div>
              <label className="block text-xs text-slate-300 mb-1">Title</label>
              <Input value={editTitleVal} onChange={(e) => setEditTitleVal(e.target.value)} required />
            </div>
            <div>
              <label className="block text-xs text-slate-300 mb-1">Scheduled Date &amp; Time</label>
              <input
                type="datetime-local"
                required
                value={editDateVal}
                onChange={(e) => setEditDateVal(e.target.value)}
                className="w-full h-9 rounded-xl bg-slate-950 border border-slate-700 px-3 text-xs text-white"
              />
            </div>
            <div>
              <label className="block text-xs text-slate-300 mb-1">Timezone</label>
              <Select value={editTzVal} onChange={(e) => setEditTzVal(e.target.value)} className="w-full">
                {COMMON_TIMEZONES.map((tz) => (
                  <option key={tz} value={tz}>{tz}</option>
                ))}
              </Select>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <Button type="button" variant="secondary" onClick={() => setEditingJob(null)}>
                Cancel
              </Button>
              <Button type="submit" variant="brand">
                Save Schedule
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
