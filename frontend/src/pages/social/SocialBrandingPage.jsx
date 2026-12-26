import { useState } from 'react';
import { Sparkles, CheckCircle2, Copy, Check, Plus } from 'lucide-react';
import { usePlatform } from '../../context/PlatformContext';
import { api } from '../../services/api';

export default function SocialBrandingPage() {
  const { activePlatform, activeSocialAccount, refreshSocialAccounts } = usePlatform();
  const [niche, setNiche] = useState('');
  const [adapting, setAdapting] = useState(false);
  const [result, setResult] = useState(null);
  const [copied, setCopied] = useState(false);
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');

  // Quick Token Connect
  const [accountId, setAccountId] = useState('');
  const [accountName, setAccountName] = useState('');
  const [handle, setHandle] = useState('');
  const [accessToken, setAccessToken] = useState('');

  const handleGenerateBio = async (e) => {
    e.preventDefault();
    setAdapting(true);
    setError('');
    try {
      const res = await api.aiAdaptCrossPlatform({
        topic: `${activePlatform} profile bio, niche positioning & pinned welcome post for ${
          activeSocialAccount?.accountName || 'my brand'
        }: ${niche}`,
      });
      setResult(res.adaptations);
    } catch (err) {
      setError(err.message);
    } finally {
      setAdapting(false);
    }
  };

  const handleManualConnect = async (e) => {
    e.preventDefault();
    setError('');
    setNotice('');
    try {
      const res = await api.connectManualSocial({
        platform: activePlatform,
        accountId,
        accountName,
        handle,
        accessToken,
      });
      setNotice(res.message);
      setAccountId('');
      setAccountName('');
      setHandle('');
      setAccessToken('');
      await refreshSocialAccounts();
    } catch (err) {
      setError(err.message);
    }
  };

  const platformKey = activePlatform.toLowerCase();
  const bioDraft = result?.[platformKey];

  return (
    <div className="w-full max-w-[1680px] mx-auto space-y-6">
      <div>
        <h2 className="text-2xl font-bold tracking-tight">{activePlatform} Profile &amp; Bio SEO</h2>
        <p className="text-sm text-slate-400">
          Optimize your {activePlatform} bio, niche hashtag bank &amp; manage connected accounts
        </p>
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

      <div className="grid grid-cols-1 lg:grid-cols-5 gap-6">
        <form
          onSubmit={handleGenerateBio}
          className="lg:col-span-3 bg-slate-900 border border-slate-800 rounded-2xl p-6 space-y-4 text-xs"
        >
          <h3 className="text-sm font-bold flex items-center gap-2">
            <Sparkles className="w-4 h-4 text-red-400" />
            AI Bio, Positioning &amp; Niche Hashtag Bank ({activePlatform})
          </h3>
          <div>
            <label className="block text-slate-400 mb-1">
              Describe your target niche / audience
            </label>
            <input
              type="text"
              required
              value={niche}
              onChange={(e) => setNiche(e.target.value)}
              placeholder="e.g. AI-powered ISP automation, future tech & sci-fi storytelling"
              className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3.5 py-2.5 text-sm"
            />
          </div>
          <button
            type="submit"
            disabled={adapting}
            className="btn-primary-ink inline-flex items-center gap-1.5 disabled:opacity-50 px-4 py-2 rounded-lg font-semibold"
          >
            <Sparkles className={`w-3.5 h-3.5 ${adapting ? 'animate-spin' : ''}`} />
            {adapting ? 'Generating...' : `Generate ${activePlatform} Bio & Hashtags`}
          </button>

          {bioDraft && (
            <div className="p-4 rounded-xl bg-slate-950/70 border border-slate-800 space-y-2.5">
              <div className="flex items-center justify-between">
                <span className="font-bold text-slate-200">Optimized {activePlatform} Bio / Intro</span>
                <button
                  type="button"
                  onClick={async () => {
                    await navigator.clipboard.writeText(bioDraft.caption);
                    setCopied(true);
                    setTimeout(() => setCopied(false), 2000);
                  }}
                  className="inline-flex items-center gap-1 bg-slate-800 hover:bg-slate-700 px-2.5 py-1 rounded-lg"
                >
                  {copied ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                  {copied ? 'Copied' : 'Copy'}
                </button>
              </div>
              <p className="whitespace-pre-wrap text-slate-300 leading-relaxed">{bioDraft.caption}</p>
              {bioDraft.bestPostingTip && (
                <p className="text-emerald-400">Growth Tip: {bioDraft.bestPostingTip}</p>
              )}
            </div>
          )}
        </form>

        <form
          onSubmit={handleManualConnect}
          className="lg:col-span-2 bg-slate-900 border border-slate-800 rounded-2xl p-6 space-y-3 text-xs h-fit"
        >
          <h3 className="text-sm font-bold flex items-center gap-1.5">
            <Plus className="w-4 h-4 text-red-400" />
            Quick Token Connect ({activePlatform})
          </h3>
          <p className="text-slate-400">
            Connect an additional {activePlatform} account using an encrypted API access token.
          </p>
          <input
            type="text"
            required
            value={accountId}
            onChange={(e) => setAccountId(e.target.value)}
            placeholder={`${activePlatform} Account / Page ID`}
            className="w-full bg-slate-950 border border-slate-700 rounded-lg px-3 py-2"
          />
          <input
            type="text"
            required
            value={accountName}
            onChange={(e) => setAccountName(e.target.value)}
            placeholder="Account Display Name"
            className="w-full bg-slate-950 border border-slate-700 rounded-lg px-3 py-2"
          />
          <input
            type="text"
            value={handle}
            onChange={(e) => setHandle(e.target.value)}
            placeholder="@handle (optional)"
            className="w-full bg-slate-950 border border-slate-700 rounded-lg px-3 py-2"
          />
          <input
            type="password"
            required
            value={accessToken}
            onChange={(e) => setAccessToken(e.target.value)}
            placeholder="Access Token (AES-256-GCM encrypted)"
            className="w-full bg-slate-950 border border-slate-700 rounded-lg px-3 py-2"
          />
          <button
            type="submit"
            className="w-full bg-red-600 hover:bg-red-500 text-white font-semibold py-2 rounded-lg"
          >
            Connect {activePlatform} Account
          </button>
        </form>
      </div>
    </div>
  );
}
