import { useEffect, useState, useCallback } from 'react';
import { Link } from 'react-router-dom';
import {
  Sparkles,
  CheckCircle2,
  Copy,
  Check,
  Globe,
  Tv,
  Zap,
  Image as ImageIcon,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { api } from '../services/api';
import { DashboardSkeleton } from '../components/ui/Skeleton';
import { MotionSection } from '../components/ui/MotionSection';

const BACKEND_ORIGIN = (import.meta.env.VITE_API_URL || '').replace(/\/api\/?$/, '');
const resolveAssetUrl = (url) =>
  !url ? '' : url.startsWith('http') ? url : `${BACKEND_ORIGIN}${url}`;

export default function ChannelStudioPage() {
  const { activeAccountId } = useAuth();
  const [loading, setLoading] = useState(true);
  const [videos, setVideos] = useState([]);
  const [description, setDescription] = useState('');
  const [keywords, setKeywords] = useState('');
  const [country, setCountry] = useState('');
  const [unsubscribedTrailer, setUnsubscribedTrailer] = useState('');
  const [liveBannerUrl, setLiveBannerUrl] = useState('');
  const [bannerTagline, setBannerTagline] = useState('');
  const [bannerPrompt, setBannerPrompt] = useState('');
  const [generatedBanner, setGeneratedBanner] = useState(null);
  const [generatingBanner, setGeneratingBanner] = useState(false);
  const [applyingBanner, setApplyingBanner] = useState(false);
  const [uploadingBanner, setUploadingBanner] = useState(false);
  const [aiSuggestion, setAiSuggestion] = useState(null);
  const [optimizing, setOptimizing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');
  const [copiedBanner, setCopiedBanner] = useState(false);

  const loadBranding = useCallback(async () => {
    if (!activeAccountId) {
      setLoading(false);
      return;
    }
    setLoading(true);
    setError('');
    try {
      const res = await api.getChannelBranding(activeAccountId);
      setDescription(res.branding?.description || '');
      setKeywords(res.branding?.keywords || '');
      setCountry(res.branding?.country || '');
      setUnsubscribedTrailer(res.branding?.unsubscribedTrailer || '');
      setLiveBannerUrl(res.branding?.bannerExternalUrl || '');
      setVideos(res.videos || []);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [activeAccountId]);

  useEffect(() => {
    loadBranding();
  }, [loadBranding]);

  const handleAiOptimizeAndApply = async (autoSaveLive = false) => {
    if (!activeAccountId) return;
    setOptimizing(true);
    setNotice('');
    setError('');
    try {
      const res = await api.optimizeChannelBranding(activeAccountId);
      const opt = res.optimization;
      setAiSuggestion(opt);

      const nextDesc = opt.optimizedDescription || description;
      const nextKw = opt.formattedKeywordsString || keywords;
      const nextTrailer = opt.recommendedTrailerVideoId || unsubscribedTrailer;

      setDescription(nextDesc);
      setKeywords(nextKw);
      setUnsubscribedTrailer(nextTrailer);
      if (opt.bannerHeadline) setBannerTagline(opt.bannerHeadline);
      if (opt.bannerImagePrompt) setBannerPrompt(opt.bannerImagePrompt);

      if (autoSaveLive) {
        const saveRes = await api.updateChannelBranding(activeAccountId, {
          description: nextDesc,
          keywords: nextKw,
          country: country || undefined,
          unsubscribedTrailer: nextTrailer || undefined,
        });
        setNotice(saveRes.message);
      } else {
        setNotice('AI Channel Branding overhaul ready below. Review and click Save Live to YouTube.');
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setOptimizing(false);
    }
  };

  const handleSaveLive = async (e) => {
    e.preventDefault();
    if (!activeAccountId) return;
    setSaving(true);
    setNotice('');
    setError('');
    try {
      const res = await api.updateChannelBranding(activeAccountId, {
        description,
        keywords,
        country: country || undefined,
        unsubscribedTrailer: unsubscribedTrailer || undefined,
      });
      setNotice(res.message);
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  };

  const handleGenerateBanner = async () => {
    if (!activeAccountId) return;
    setGeneratingBanner(true);
    setNotice('');
    setError('');
    try {
      const res = await api.generateChannelBanner(activeAccountId, {
        tagline: bannerTagline || aiSuggestion?.bannerHeadline || '',
        prompt: bannerPrompt || aiSuggestion?.bannerImagePrompt || '',
      });
      setGeneratedBanner(res.banner);
      setNotice(res.message);
    } catch (err) {
      setError(err.message);
    } finally {
      setGeneratingBanner(false);
    }
  };

  const handleApplyBannerLive = async () => {
    if (!activeAccountId || !generatedBanner?.publicUrl) return;
    setApplyingBanner(true);
    setNotice('');
    setError('');
    try {
      const res = await api.applyChannelBanner(activeAccountId, generatedBanner.publicUrl);
      if (res.bannerExternalUrl) setLiveBannerUrl(res.bannerExternalUrl);
      setNotice(res.message);
    } catch (err) {
      setError(err.message);
    } finally {
      setApplyingBanner(false);
    }
  };

  const handleUploadCustomBanner = async (e) => {
    const file = e.target.files?.[0];
    if (!file || !activeAccountId) return;
    setUploadingBanner(true);
    setNotice('');
    setError('');
    try {
      const res = await api.uploadCustomBanner(activeAccountId, file);
      if (res.bannerExternalUrl) setLiveBannerUrl(res.bannerExternalUrl);
      setNotice(res.message);
    } catch (err) {
      setError(err.message);
    } finally {
      setUploadingBanner(false);
      e.target.value = '';
    }
  };

  if (loading) return <DashboardSkeleton />;

  return (
    <div className="w-full max-w-[1680px] mx-auto space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold tracking-tight">Channel SEO & Revival Studio</h2>
          <p className="text-sm text-slate-400">
            Update your YouTube Channel About Description, Channel Keywords & Trailer live via
            YouTube Data API v3
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Link
            to="/yt-skills?tab=audit"
            className="inline-flex items-center gap-1.5 rounded-lg border border-rose-500/40 bg-rose-500/10 hover:bg-rose-500/20 text-rose-400 text-xs font-semibold px-3.5 py-2 transition-colors"
          >
            <Sparkles className="w-3.5 h-3.5" />
            YT Skills Audit
          </Link>

          <button
            type="button"
            onClick={() => handleAiOptimizeAndApply(false)}
            disabled={optimizing || saving || !activeAccountId}
            className="btn-primary-ink inline-flex items-center gap-1.5 text-xs font-semibold disabled:opacity-50 px-3.5 py-2 rounded-lg"
          >
            <Sparkles className={`w-3.5 h-3.5 ${optimizing ? 'animate-spin' : ''}`} />
            {optimizing ? 'Analyzing Channel...' : 'Generate AI Branding'}
          </button>

          <button
            type="button"
            onClick={() => handleAiOptimizeAndApply(true)}
            disabled={optimizing || saving || !activeAccountId}
            className="inline-flex items-center gap-1.5 bg-red-600 hover:bg-red-500 disabled:opacity-50 text-white text-xs font-semibold px-4 py-2 rounded-lg"
          >
            <Zap className={`w-3.5 h-3.5 ${optimizing ? 'animate-pulse' : ''}`} />
            {optimizing ? 'Updating Channel Live...' : 'Optimize & Update Channel Live'}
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

      {/* Channel Banner Studio (Generate, Preview & Apply Live to YouTube) */}
      <MotionSection className="bg-slate-900 border border-slate-800 rounded-2xl p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 pb-3">
          <div>
            <h3 className="text-sm font-bold flex items-center gap-2">
              <ImageIcon className="w-4 h-4 text-red-400" />
              Channel Banner Studio (2560×1440 Live Updater)
            </h3>
            <p className="text-xs text-slate-400">
              Generate a centered safe-zone AI banner, copy the prompt for external tools, or upload
              &amp; apply live to YouTube
            </p>
          </div>
          {aiSuggestion?.coreNiche && (
            <span className="text-xs font-semibold bg-emerald-500/15 text-emerald-300 border border-emerald-500/30 px-3 py-1 rounded-full">
              Niche: {aiSuggestion.coreNiche}
            </span>
          )}
        </div>

        {(generatedBanner?.publicUrl || liveBannerUrl) && (
          <div className="space-y-2">
            <img
              src={
                generatedBanner?.publicUrl
                  ? resolveAssetUrl(generatedBanner.publicUrl)
                  : liveBannerUrl
              }
              alt="Channel Banner Preview"
              referrerPolicy="no-referrer"
              className="w-full max-h-56 object-cover rounded-xl border border-slate-700"
            />
            {generatedBanner && (
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-xs text-emerald-400">{generatedBanner.note}</p>
                <button
                  type="button"
                  onClick={handleApplyBannerLive}
                  disabled={applyingBanner}
                  className="inline-flex items-center gap-1.5 bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white text-xs font-semibold px-4 py-2 rounded-lg"
                >
                  <CheckCircle2 className="w-4 h-4" />
                  {applyingBanner ? 'Updating Banner on YouTube...' : 'Apply Banner Live to YouTube'}
                </button>
              </div>
            )}
          </div>
        )}

        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          <div>
            <label className="block text-xs font-medium text-slate-400 mb-1">
              Banner Tagline (centered under channel name)
            </label>
            <input
              type="text"
              value={bannerTagline}
              onChange={(e) => setBannerTagline(e.target.value)}
              placeholder="e.g. The Technology Shaping Our Future"
              className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-xs"
            />
          </div>

          <div className="md:col-span-2">
            <div className="flex items-center justify-between mb-1">
              <label className="text-xs font-medium text-slate-400">
                2560×1440 AI Banner Prompt
              </label>
              {bannerPrompt && (
                <button
                  type="button"
                  onClick={async () => {
                    await navigator.clipboard.writeText(bannerPrompt);
                    setCopiedBanner(true);
                    setTimeout(() => setCopiedBanner(false), 2000);
                  }}
                  className="inline-flex items-center gap-1 text-[11px] font-medium text-slate-300 hover:text-white"
                >
                  {copiedBanner ? (
                    <Check className="w-3 h-3 text-emerald-400" />
                  ) : (
                    <Copy className="w-3 h-3" />
                  )}
                  {copiedBanner ? 'Copied' : 'Copy Prompt'}
                </button>
              )}
            </div>
            <input
              type="text"
              value={bannerPrompt}
              onChange={(e) => setBannerPrompt(e.target.value)}
              placeholder="Describe the futuristic background style for your channel banner..."
              className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-xs font-mono"
            />
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={handleGenerateBanner}
            disabled={generatingBanner || !activeAccountId}
            className="btn-primary-ink inline-flex items-center gap-1.5 disabled:opacity-50 text-xs font-semibold px-4 py-2 rounded-lg"
          >
            <Sparkles className={`w-3.5 h-3.5 ${generatingBanner ? 'animate-spin' : ''}`} />
            {generatingBanner
              ? 'Generating 2560×1440 Banner...'
              : generatedBanner
                ? 'Regenerate AI Banner'
                : 'Generate AI Banner'}
          </button>

          <label className="cursor-pointer inline-flex items-center gap-1.5 bg-slate-800 hover:bg-slate-700 border border-slate-700 text-xs font-medium px-4 py-2 rounded-lg">
            <ImageIcon className="w-3.5 h-3.5" />
            {uploadingBanner ? 'Uploading to YouTube...' : 'Upload Custom Banner to YouTube'}
            <input
              type="file"
              accept="image/jpeg,image/png,image/webp"
              onChange={handleUploadCustomBanner}
              className="hidden"
            />
          </label>
        </div>
      </MotionSection>

      <form
        onSubmit={handleSaveLive}
        className="bg-slate-900 border border-slate-800 rounded-2xl p-6 space-y-5"
      >
        <div className="flex items-center justify-between border-b border-slate-800 pb-4">
          <h3 className="text-sm font-bold flex items-center gap-2">
            <Tv className="w-4 h-4 text-red-400" />
            Live YouTube Channel Branding & SEO Settings
          </h3>
          <button
            type="submit"
            disabled={saving || !activeAccountId}
            className="inline-flex items-center gap-1.5 bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white text-xs font-semibold px-4 py-2 rounded-lg"
          >
            <CheckCircle2 className="w-4 h-4" />
            {saving ? 'Saving to YouTube...' : 'Save Live to YouTube Channel'}
          </button>
        </div>

        <div>
          <label className="block text-xs font-medium text-slate-300 mb-1.5">
            Channel About Description ({description.length} chars)
          </label>
          <textarea
            rows={6}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Describe your channel's exact niche, upload schedule, and why viewers should subscribe..."
            className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3.5 py-2.5 text-sm"
          />
        </div>

        <div>
          <label className="block text-xs font-medium text-slate-300 mb-1.5">
            Channel SEO Keywords (space-separated; wrap multi-word phrases in quotes)
          </label>
          <textarea
            rows={3}
            value={keywords}
            onChange={(e) => setKeywords(e.target.value)}
            placeholder='e.g. "business documentary" "how companies make money" "case studies"'
            className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3.5 py-2.5 text-sm font-mono"
          />
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-medium text-slate-300 mb-1.5">
              Channel Trailer (for Unsubscribed Visitors)
            </label>
            <select
              value={unsubscribedTrailer}
              onChange={(e) => setUnsubscribedTrailer(e.target.value)}
              className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2.5 text-sm"
            >
              <option value="">— None Selected —</option>
              {videos.map((v) => (
                <option key={v.videoId} value={v.videoId}>
                  {v.title} ({Number(v.averageViewPercentage || 0).toFixed(1)}% APV ·{' '}
                  {Number(v.viewCount || 0).toLocaleString()} views)
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-300 mb-1.5 flex items-center gap-1.5">
              <Globe className="w-3.5 h-3.5 text-slate-400" />
              Channel Country Code (ISO 2-letter, e.g. US, IN, NP)
            </label>
            <input
              type="text"
              maxLength={2}
              value={country}
              onChange={(e) => setCountry(e.target.value.toUpperCase())}
              placeholder="US"
              className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3.5 py-2.5 text-sm uppercase"
            />
          </div>
        </div>
      </form>
    </div>
  );
}
