import { useEffect, useState, useCallback } from 'react';
import { Link } from 'react-router-dom';
import {
  ExternalLink,
  Play,
  Monitor,
  Smartphone,
  X,
  CheckCircle2,
  Eye,
  Users,
  Film,
  Globe,
  Sparkles,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { api } from '../services/api';
import { DashboardSkeleton } from '../components/ui/Skeleton';

function formatDuration(iso) {
  if (!iso) return '';
  const m = iso.match(/PT(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?/);
  if (!m) return '';
  const h = Number(m[1] || 0);
  const min = Number(m[2] || 0);
  const sec = Number(m[3] || 0);
  const pad = (n) => String(n).padStart(2, '0');
  return h > 0 ? `${h}:${pad(min)}:${pad(sec)}` : `${min}:${pad(sec)}`;
}

function formatCompactViews(n) {
  const num = Number(n || 0);
  if (num >= 1_000_000) return `${(num / 1_000_000).toFixed(1)}M views`;
  if (num >= 1_000) return `${(num / 1_000).toFixed(1)}K views`;
  return `${num} views`;
}

export default function YouTubePreviewPage() {
  const { activeAccountId } = useAuth();
  const [loading, setLoading] = useState(true);
  const [overview, setOverview] = useState(null);
  const [branding, setBranding] = useState(null);
  const [videos, setVideos] = useState([]);
  const [ytTab, setYtTab] = useState('home'); // 'home' | 'videos' | 'about'
  const [viewport, setViewport] = useState('desktop'); // 'desktop' | 'mobile'
  const [playingVideo, setPlayingVideo] = useState(null);
  const [error, setError] = useState('');

  const loadPreview = useCallback(async () => {
    if (!activeAccountId) {
      setLoading(false);
      return;
    }
    setLoading(true);
    setError('');
    try {
      const [ovRes, brRes, vidRes] = await Promise.all([
        api.getChannelOverview(activeAccountId),
        api.getChannelBranding(activeAccountId),
        api.listVideos({ accountId: activeAccountId, sortBy: 'publishedAt' }),
      ]);
      setOverview(ovRes);
      setBranding(brRes.branding);
      setVideos(vidRes.videos || []);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [activeAccountId]);

  useEffect(() => {
    loadPreview();
  }, [loadPreview]);

  if (loading) return <DashboardSkeleton />;
  if (error) {
    return (
      <div className="p-4 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-300 text-sm">
        {error}
      </div>
    );
  }
  if (!overview) return null;

  const channel = overview.channel;
  const publicVideos = videos.filter((v) => v.privacyStatus === 'public');
  const trailerVideo =
    videos.find((v) => v.videoId === branding?.unsubscribedTrailer) || publicVideos[0] || videos[0];

  const channelUrl = channel.customUrl
    ? `https://www.youtube.com/${channel.customUrl}`
    : `https://www.youtube.com/channel/${channel.channelId}`;

  const parsedKeywords = (branding?.keywords || '')
    .match(/"[^"]+"|\S+/g)
    ?.map((k) => k.replace(/^"|"$/g, '')) || [];

  const recentLogs = videos
    .flatMap((v) =>
      (v.optimizationLogs || []).map((l) => ({
        ...l,
        videoDbId: v.id,
        youtubeVideoId: v.videoId,
      }))
    )
    .sort((a, b) => new Date(b.appliedAt || 0) - new Date(a.appliedAt || 0));

  return (
    <div className="w-full max-w-[1680px] mx-auto space-y-5">
      {/* Preview Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold tracking-tight">Live YouTube Channel Preview</h2>
          <p className="text-xs text-slate-400">
            See exactly how your banner, avatar, trailer, About description &amp; videos look on
            YouTube right now
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex rounded-lg border border-slate-700 bg-slate-900 p-0.5 text-xs">
            <button
              type="button"
              onClick={() => setViewport('desktop')}
              className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md font-medium ${
                viewport === 'desktop' ? 'bg-red-600 text-white' : 'text-slate-400'
              }`}
            >
              <Monitor className="w-3.5 h-3.5" /> Desktop
            </button>
            <button
              type="button"
              onClick={() => setViewport('mobile')}
              className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md font-medium ${
                viewport === 'mobile' ? 'bg-red-600 text-white' : 'text-slate-400'
              }`}
            >
              <Smartphone className="w-3.5 h-3.5" /> Mobile
            </button>
          </div>

          <Link
            to="/channel-studio"
            className="inline-flex items-center gap-1.5 bg-slate-800 hover:bg-slate-700 border border-slate-700 text-xs font-medium px-3 py-2 rounded-lg"
          >
            <Sparkles className="w-3.5 h-3.5 text-amber-400" />
            Edit Branding
          </Link>

          <a
            href={channelUrl}
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-1.5 bg-red-600 hover:bg-red-500 text-white text-xs font-semibold px-3.5 py-2 rounded-lg"
          >
            <ExternalLink className="w-3.5 h-3.5" />
            Open on YouTube
          </a>
        </div>
      </div>

      {/* Simulated YouTube Channel Shell */}
      <div
        className={`mx-auto bg-slate-900 border border-slate-800 rounded-2xl overflow-hidden shadow-lg transition-all ${
          viewport === 'mobile' ? 'max-w-[420px]' : 'w-full'
        }`}
      >
        {/* Channel Banner */}
        <div className="w-full aspect-[6.2/1] min-h-[120px] bg-slate-950 relative overflow-hidden border-b border-slate-800">
          {branding?.bannerExternalUrl ? (
            <img
              src={branding.bannerExternalUrl}
              alt={`${channel.channelTitle} Banner`}
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover"
            />
          ) : (
            <div className="w-full h-full flex flex-col items-center justify-center text-center p-4 bg-slate-950">
              <p className="text-sm font-bold tracking-wide">{channel.channelTitle}</p>
              <p className="text-xs text-slate-400 mt-1">
                No YouTube banner uploaded yet — generate &amp; apply one in Channel SEO Studio.
              </p>
            </div>
          )}
        </div>

        {/* Channel Profile Header */}
        <div className="px-6 pt-5 pb-4">
          <div
            className={`flex gap-5 ${
              viewport === 'mobile' ? 'flex-col items-center text-center' : 'items-center'
            }`}
          >
            {channel.thumbnailUrl ? (
              <img
                src={channel.thumbnailUrl}
                alt={channel.channelTitle}
                className="w-24 h-24 sm:w-28 sm:h-28 rounded-full border-2 border-slate-700 object-cover shrink-0"
              />
            ) : (
              <div className="w-24 h-24 rounded-full bg-red-600 text-white flex items-center justify-center text-3xl font-bold shrink-0">
                {channel.channelTitle?.[0] || 'Y'}
              </div>
            )}

            <div className="flex-1 min-w-0 space-y-1.5">
              <h1 className="text-2xl font-bold tracking-tight">{channel.channelTitle}</h1>
              <p className="text-xs text-slate-400">
                {channel.customUrl || `@${channel.channelTitle.replace(/\s+/g, '')}`} ·{' '}
                {Number(channel.subscriberCount || 0).toLocaleString()} subscribers ·{' '}
                {publicVideos.length} public videos
              </p>
              <p className="text-xs text-slate-300 line-clamp-2 max-w-2xl">
                {branding?.description || 'No channel description set yet.'}
                {branding?.description && (
                  <button
                    type="button"
                    onClick={() => setYtTab('about')}
                    className="ml-1.5 font-semibold text-slate-100 hover:underline"
                  >
                    ...more
                  </button>
                )}
              </p>
              <div className="pt-2 flex flex-wrap items-center gap-2 justify-center sm:justify-start">
                <span className="btn-primary-ink px-4 py-1.5 rounded-full text-xs font-semibold">
                  Subscribe
                </span>
                <a
                  href={channelUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="px-3.5 py-1.5 rounded-full bg-slate-800 hover:bg-slate-700 text-xs font-medium inline-flex items-center gap-1"
                >
                  View Live Channel <ExternalLink className="w-3 h-3" />
                </a>
              </div>
            </div>
          </div>

          {/* YouTube Channel Tabs */}
          <div className="flex items-center gap-6 mt-6 border-b border-slate-800 text-xs font-semibold">
            {[
              { key: 'home', label: 'Home' },
              { key: 'videos', label: `Videos (${videos.length})` },
              { key: 'about', label: 'About & Activity Logs' },
            ].map((t) => (
              <button
                key={t.key}
                type="button"
                onClick={() => setYtTab(t.key)}
                className={`pb-3 border-b-2 transition-colors ${
                  ytTab === t.key
                    ? 'border-red-600 text-slate-100'
                    : 'border-transparent text-slate-400 hover:text-slate-200'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>
        </div>

        {/* Tab Body */}
        <div className="px-6 pb-6 space-y-6">
          {/* HOME TAB: Featured Channel Trailer + Recent Videos */}
          {ytTab === 'home' && (
            <>
              {trailerVideo && (
                <div
                  className={`grid gap-5 pb-6 border-b border-slate-800 ${
                    viewport === 'mobile' ? 'grid-cols-1' : 'grid-cols-1 md:grid-cols-5'
                  }`}
                >
                  <div className="md:col-span-2 aspect-video rounded-xl overflow-hidden bg-black border border-slate-800">
                    <iframe
                      src={`https://www.youtube.com/embed/${trailerVideo.videoId}?rel=0`}
                      title={trailerVideo.title}
                      className="w-full h-full"
                      allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                      allowFullScreen
                    />
                  </div>
                  <div className="md:col-span-3 space-y-2">
                    <span className="text-[10px] font-bold uppercase tracking-wider text-red-400">
                      Featured Channel Trailer
                    </span>
                    <h3 className="text-base font-bold">{trailerVideo.title}</h3>
                    <p className="text-xs text-slate-400">
                      {formatCompactViews(trailerVideo.viewCount)} ·{' '}
                      {trailerVideo.publishedAt
                        ? new Date(trailerVideo.publishedAt).toLocaleDateString()
                        : ''}
                    </p>
                    <p className="text-xs text-slate-300 line-clamp-4 leading-relaxed">
                      {trailerVideo.description}
                    </p>
                    <div className="pt-2 flex flex-wrap gap-2">
                      <a
                        href={`https://www.youtube.com/watch?v=${trailerVideo.videoId}`}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1 text-xs bg-red-600 hover:bg-red-500 text-white px-3 py-1.5 rounded-lg font-medium"
                      >
                        <ExternalLink className="w-3.5 h-3.5" /> Open on YouTube
                      </a>
                      <Link
                        to={`/videos/${trailerVideo.id}`}
                        className="text-xs bg-slate-800 hover:bg-slate-700 px-3 py-1.5 rounded-lg font-medium"
                      >
                        Edit in Kashtrix Studio
                      </Link>
                    </div>
                  </div>
                </div>
              )}

              <div>
                <h3 className="text-sm font-bold mb-3">Videos</h3>
                <div
                  className={`grid gap-4 ${
                    viewport === 'mobile'
                      ? 'grid-cols-1'
                      : 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4'
                  }`}
                >
                  {publicVideos.map((v) => (
                    <div key={v.id} className="group space-y-2">
                      <div
                        onClick={() => setPlayingVideo(v)}
                        className="relative aspect-video rounded-xl overflow-hidden bg-slate-950 border border-slate-800 cursor-pointer"
                      >
                        {v.thumbnailUrl && (
                          <img
                            src={v.thumbnailUrl}
                            alt={v.title}
                            className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                          />
                        )}
                        <div className="absolute inset-0 bg-black/0 group-hover:bg-black/35 transition-colors flex items-center justify-center">
                          <div className="w-11 h-11 rounded-full bg-red-600/90 text-white flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity shadow-lg">
                            <Play className="w-5 h-5 fill-current ml-0.5" />
                          </div>
                        </div>
                        {v.duration && (
                          <span className="absolute bottom-1.5 right-1.5 bg-black/85 text-white text-[10px] font-semibold px-1.5 py-0.5 rounded">
                            {formatDuration(v.duration)}
                          </span>
                        )}
                      </div>
                      <div className="space-y-1">
                        <button
                          type="button"
                          onClick={() => setPlayingVideo(v)}
                          className="text-left text-xs font-semibold line-clamp-2 hover:text-red-400"
                        >
                          {v.title}
                        </button>
                        <div className="flex items-center justify-between text-[11px] text-slate-400">
                          <span>
                            {formatCompactViews(v.viewCount)} ·{' '}
                            {v.publishedAt ? new Date(v.publishedAt).toLocaleDateString() : ''}
                          </span>
                          <a
                            href={`https://www.youtube.com/watch?v=${v.videoId}`}
                            target="_blank"
                            rel="noreferrer"
                            title="Open on YouTube"
                            className="hover:text-red-400"
                          >
                            <ExternalLink className="w-3 h-3" />
                          </a>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </>
          )}

          {/* VIDEOS TAB: All Videos Including Unlisted */}
          {ytTab === 'videos' && (
            <div
              className={`grid gap-4 ${
                viewport === 'mobile'
                  ? 'grid-cols-1'
                  : 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4'
              }`}
            >
              {videos.map((v) => (
                <div key={v.id} className="group space-y-2">
                  <div
                    onClick={() => setPlayingVideo(v)}
                    className="relative aspect-video rounded-xl overflow-hidden bg-slate-950 border border-slate-800 cursor-pointer"
                  >
                    {v.thumbnailUrl && (
                      <img
                        src={v.thumbnailUrl}
                        alt={v.title}
                        className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                      />
                    )}
                    <span
                      className={`absolute top-1.5 left-1.5 text-[10px] font-bold uppercase px-2 py-0.5 rounded ${
                        v.privacyStatus === 'public'
                          ? 'bg-emerald-600/90 text-white'
                          : 'bg-slate-900/90 text-amber-300'
                      }`}
                    >
                      {v.privacyStatus}
                    </span>
                    {v.duration && (
                      <span className="absolute bottom-1.5 right-1.5 bg-black/85 text-white text-[10px] font-semibold px-1.5 py-0.5 rounded">
                        {formatDuration(v.duration)}
                      </span>
                    )}
                  </div>
                  <div className="space-y-1">
                    <p className="text-xs font-semibold line-clamp-2">{v.title}</p>
                    <div className="flex items-center justify-between text-[11px] text-slate-400">
                      <span>{formatCompactViews(v.viewCount)}</span>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => setPlayingVideo(v)}
                          className="text-red-400 hover:underline font-medium"
                        >
                          Watch
                        </button>
                        <Link to={`/videos/${v.id}`} className="hover:underline">
                          Edit
                        </Link>
                      </div>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* ABOUT & ACTIVITY LOGS TAB */}
          {ytTab === 'about' && (
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 text-xs">
              <div className="lg:col-span-2 space-y-5">
                <div className="space-y-2">
                  <h3 className="text-sm font-bold">Description</h3>
                  <p className="whitespace-pre-wrap text-slate-300 leading-relaxed bg-slate-950/70 p-4 rounded-xl border border-slate-800">
                    {branding?.description || 'No description configured yet.'}
                  </p>
                </div>

                <div className="space-y-2">
                  <h3 className="text-sm font-bold">Channel SEO Keywords ({parsedKeywords.length})</h3>
                  <div className="flex flex-wrap gap-1.5">
                    {parsedKeywords.length === 0 ? (
                      <span className="text-slate-400">No channel keywords configured yet.</span>
                    ) : (
                      parsedKeywords.map((kw, i) => (
                        <span
                          key={i}
                          className="px-2.5 py-1 rounded-full bg-slate-950/70 border border-slate-800 text-slate-300"
                        >
                          {kw}
                        </span>
                      ))
                    )}
                  </div>
                </div>

                <div className="space-y-2">
                  <h3 className="text-sm font-bold">Recent Live Optimization Logs</h3>
                  {recentLogs.length === 0 ? (
                    <p className="text-slate-400">No live optimization logs yet.</p>
                  ) : (
                    <div className="space-y-2">
                      {recentLogs.slice(0, 8).map((log) => (
                        <div
                          key={log.id}
                          className="p-3 rounded-xl bg-slate-950/70 border border-slate-800 flex flex-wrap justify-between gap-2"
                        >
                          <div>
                            <p className="text-slate-400 line-through">{log.oldTitle}</p>
                            <p className="font-semibold mt-0.5 flex items-center gap-1.5">
                              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                              {log.newTitle}
                            </p>
                          </div>
                          <span className="text-slate-500">
                            {log.appliedAt ? new Date(log.appliedAt).toLocaleString() : ''}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>

              <div className="space-y-3 bg-slate-950/70 border border-slate-800 rounded-2xl p-5 h-fit">
                <h3 className="text-sm font-bold border-b border-slate-800 pb-2">Channel Details</h3>
                <div className="flex items-center gap-2.5 text-slate-300">
                  <Users className="w-4 h-4 text-slate-400" />
                  <span>{Number(channel.subscriberCount || 0).toLocaleString()} subscribers</span>
                </div>
                <div className="flex items-center gap-2.5 text-slate-300">
                  <Film className="w-4 h-4 text-slate-400" />
                  <span>{videos.length} synced videos</span>
                </div>
                <div className="flex items-center gap-2.5 text-slate-300">
                  <Eye className="w-4 h-4 text-slate-400" />
                  <span>{Number(channel.totalViews || 0).toLocaleString()} lifetime views</span>
                </div>
                {branding?.country && (
                  <div className="flex items-center gap-2.5 text-slate-300">
                    <Globe className="w-4 h-4 text-slate-400" />
                    <span>Country: {branding.country}</span>
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Embedded Video Modal */}
      {playingVideo && (
        <div
          className="fixed inset-0 bg-black/75 flex items-center justify-center p-4 z-50"
          onClick={() => setPlayingVideo(null)}
        >
          <div
            className="bg-slate-900 border border-slate-800 rounded-2xl overflow-hidden max-w-4xl w-full shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-4 py-3 border-b border-slate-800 flex items-center justify-between gap-3">
              <p className="text-sm font-semibold truncate">{playingVideo.title}</p>
              <div className="flex items-center gap-2 shrink-0">
                <Link
                  to={`/videos/${playingVideo.id}`}
                  className="text-xs bg-slate-800 hover:bg-slate-700 px-3 py-1.5 rounded-lg font-medium"
                >
                  Edit SEO
                </Link>
                <a
                  href={`https://www.youtube.com/watch?v=${playingVideo.videoId}`}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 text-xs bg-red-600 hover:bg-red-500 text-white px-3 py-1.5 rounded-lg font-medium"
                >
                  <ExternalLink className="w-3.5 h-3.5" />
                  Open YouTube
                </a>
                <button
                  type="button"
                  onClick={() => setPlayingVideo(null)}
                  className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>
            <div className="aspect-video w-full bg-black">
              <iframe
                src={`https://www.youtube.com/embed/${playingVideo.videoId}?autoplay=1&rel=0`}
                title={playingVideo.title}
                className="w-full h-full"
                allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
                allowFullScreen
              />
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
