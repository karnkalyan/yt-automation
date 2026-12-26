import { useState, useEffect, useCallback } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  ShieldCheck,
  Youtube,
  Facebook,
  Instagram,
  Music2,
  Sparkles,
  Globe,
  Save,
  RotateCcw,
  Copy,
  Check,
  Loader2,
  KeyRound,
  Users,
  Link2,
  ExternalLink,
  AlertCircle,
  CheckCircle2,
  Lock,
} from 'lucide-react';
import { api, getGoogleLoginUrl } from '../services/api';
import { useAuth } from '../context/AuthContext';

const PROVIDER_STYLE = {
  YOUTUBE: {
    icon: Youtube,
    color: 'text-red-500',
    badgeBg: 'bg-red-500/10 border-red-500/30 text-red-500',
  },
  META: {
    icon: Facebook,
    color: 'text-blue-500',
    badgeBg: 'bg-blue-500/10 border-blue-500/30 text-blue-500',
  },
  TIKTOK: {
    icon: Music2,
    color: 'text-pink-500',
    badgeBg: 'bg-pink-500/10 border-pink-500/30 text-pink-500',
  },
  GEMINI: {
    icon: Sparkles,
    color: 'text-purple-500',
    badgeBg: 'bg-purple-500/10 border-purple-500/30 text-purple-500',
  },
  APP: {
    icon: Globe,
    color: 'text-emerald-500',
    badgeBg: 'bg-emerald-500/10 border-emerald-500/30 text-emerald-500',
  },
};

export default function AdminPanelPage() {
  const { user, refreshUser } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();
  const isAdmin = user?.role === 'ADMIN';

  const [loading, setLoading] = useState(true);
  const [integrations, setIntegrations] = useState([]);
  const [connected, setConnected] = useState({ youtube: [], social: [] });
  const [usersList, setUsersList] = useState([]);
  const [forms, setForms] = useState({});
  const [savingProvider, setSavingProvider] = useState('');
  const [toast, setToast] = useState(null);
  const [copiedUri, setCopiedUri] = useState('');

  // Account Password Change
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [pwSaving, setPwSaving] = useState(false);

  // Create Verified User
  const [newUserName, setNewUserName] = useState('');
  const [newUserEmail, setNewUserEmail] = useState('');
  const [newUserPassword, setNewUserPassword] = useState('');
  const [creatingUser, setCreatingUser] = useState(false);

  const showToast = (type, text) => {
    setToast({ type, text });
    setTimeout(() => setToast(null), 5000);
  };

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      if (isAdmin) {
        const [intRes, usersRes] = await Promise.all([
          api.getAdminIntegrations(),
          api.listAdminUsers(),
        ]);
        const list = intRes.integrations || [];
        setIntegrations(list);
        setConnected(intRes.connectedAccounts || { youtube: [], social: [] });
        setUsersList(usersRes.users || []);

        const initialForms = {};
        for (const item of list) {
          initialForms[item.provider] = {
            clientId: item.clientId || '',
            secret: '',
            redirectUri: item.redirectUri || '',
            isEnabled: item.isEnabled !== false,
          };
        }
        setForms(initialForms);
      } else {
        const overview = await api.getSocialOverview().catch(() => null);
        setConnected({
          youtube: user?.youtubeAccounts || [],
          social: overview?.accounts || [],
        });
      }
    } catch (err) {
      showToast('error', err.message || 'Failed to load admin settings.');
    } finally {
      setLoading(false);
    }
  }, [isAdmin, user]);

  useEffect(() => {
    const errParam = searchParams.get('error');
    if (errParam) {
      showToast('error', errParam);
      searchParams.delete('error');
      setSearchParams(searchParams, { replace: true });
    }
  }, [searchParams, setSearchParams]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const originBase = typeof window !== 'undefined' ? window.location.origin : '';

  async function handleSaveProvider(provider) {
    setSavingProvider(provider);
    try {
      const f = forms[provider] || {};
      const res = await api.saveAdminIntegration(provider, {
        clientId: f.clientId,
        secret: f.secret,
        redirectUri: f.redirectUri,
        isEnabled: f.isEnabled,
      });
      setIntegrations(res.integrations || []);
      setForms((prev) => ({
        ...prev,
        [provider]: { ...prev[provider], secret: '' },
      }));
      showToast('success', res.message || `${provider} credentials updated live!`);
    } catch (err) {
      showToast('error', err.message || `Failed to save ${provider}.`);
    } finally {
      setSavingProvider('');
    }
  }

  async function handleResetProvider(provider) {
    setSavingProvider(provider);
    try {
      const res = await api.resetAdminIntegration(provider);
      const list = res.integrations || [];
      setIntegrations(list);
      const updated = list.find((i) => i.provider === provider);
      if (updated) {
        setForms((prev) => ({
          ...prev,
          [provider]: {
            clientId: updated.clientId || '',
            secret: '',
            redirectUri: updated.redirectUri || '',
            isEnabled: true,
          },
        }));
      }
      showToast('success', res.message || `${provider} reset to .env defaults.`);
    } catch (err) {
      showToast('error', err.message);
    } finally {
      setSavingProvider('');
    }
  }

  async function handleConnectMeta() {
    try {
      const { url } = await api.getMetaAuthUrl();
      if (url) window.location.href = url;
    } catch (err) {
      showToast('error', err.message);
    }
  }

  async function handleConnectTikTok() {
    try {
      const { url } = await api.getTikTokAuthUrl();
      if (url) window.location.href = url;
    } catch (err) {
      showToast('error', err.message);
    }
  }

  async function handlePasswordUpdate(e) {
    e.preventDefault();
    setPwSaving(true);
    try {
      const res = await api.changePassword({ currentPassword, newPassword });
      setCurrentPassword('');
      setNewPassword('');
      await refreshUser();
      showToast('success', res.message || 'Password updated!');
    } catch (err) {
      showToast('error', err.message);
    } finally {
      setPwSaving(false);
    }
  }

  async function handleToggleUserRole(u) {
    try {
      const nextRole = u.role === 'ADMIN' ? 'USER' : 'ADMIN';
      await api.updateAdminUserRole(u.id, nextRole);
      showToast('success', `Updated ${u.email} to ${nextRole}.`);
      loadData();
    } catch (err) {
      showToast('error', err.message);
    }
  }

  async function handleVerifyUser(u, nextVerified) {
    try {
      const res = await api.verifyAdminUser(u.id, nextVerified);
      showToast('success', res.message || 'Verification updated.');
      loadData();
    } catch (err) {
      showToast('error', err.message);
    }
  }

  async function handleCreateVerifiedUser(e) {
    e.preventDefault();
    setCreatingUser(true);
    try {
      const res = await api.createAdminUser({
        name: newUserName,
        email: newUserEmail,
        password: newUserPassword,
      });
      setNewUserName('');
      setNewUserEmail('');
      setNewUserPassword('');
      showToast('success', res.message || 'Verified user created.');
      loadData();
    } catch (err) {
      showToast('error', err.message);
    } finally {
      setCreatingUser(false);
    }
  }

  function copyText(text, key) {
    navigator.clipboard.writeText(text);
    setCopiedUri(key);
    setTimeout(() => setCopiedUri(''), 1800);
  }

  const fbCount = (connected.social || []).filter((a) => a.platform === 'FACEBOOK').length;
  const igCount = (connected.social || []).filter((a) => a.platform === 'INSTAGRAM').length;
  const ttCount = (connected.social || []).filter((a) => a.platform === 'TIKTOK').length;
  const ytCount = (connected.youtube || []).length;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="inline-flex items-center gap-2 text-xs font-semibold text-indigo-500 mb-1">
            <ShieldCheck className="w-4 h-4" />
            {isAdmin ? 'Administrator Control Center' : 'Account & Connected Platforms'}
          </div>
          <h1 className="text-2xl font-bold tracking-tight">Admin Panel &amp; Platform Integrations</h1>
          <p className="text-sm text-slate-500 mt-0.5">
            Connect YouTube, Facebook, Instagram &amp; TikTok channels and manage OAuth / API credentials
            dynamically without restarting the server.
          </p>
        </div>

        <Link
          to="/social-hub"
          className="inline-flex items-center gap-2 px-4 py-2 rounded-xl border border-slate-700/60 bg-slate-900/60 hover:bg-slate-800 text-xs font-semibold text-slate-200 transition-colors"
        >
          <ExternalLink className="w-3.5 h-3.5 text-indigo-400" />
          Open Quick Token Connect
        </Link>
      </div>

      {toast && (
        <div
          className={`p-3.5 rounded-xl border text-xs font-medium flex items-center gap-2.5 ${
            toast.type === 'error'
              ? 'bg-rose-500/10 border-rose-500/30 text-rose-400'
              : 'bg-emerald-500/10 border-emerald-500/30 text-emerald-400'
          }`}
        >
          {toast.type === 'error' ? (
            <AlertCircle className="w-4 h-4 shrink-0" />
          ) : (
            <CheckCircle2 className="w-4 h-4 shrink-0" />
          )}
          <span>{toast.text}</span>
        </div>
      )}

      {/* Section 1: Connect Accounts Hub */}
      <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6">
        <div className="flex items-center justify-between mb-4">
          <div>
            <h2 className="text-base font-bold flex items-center gap-2">
              <Link2 className="w-4 h-4 text-indigo-400" />
              Connect Social &amp; Video Accounts
            </h2>
            <p className="text-xs text-slate-400 mt-0.5">
              Link one or multiple channels to your account after signing in.
            </p>
          </div>
        </div>

        <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {/* YouTube */}
          <div className="rounded-xl border border-red-500/25 bg-red-500/5 p-4 flex flex-col justify-between gap-4">
            <div>
              <div className="flex items-center justify-between mb-2">
                <span className="w-9 h-9 rounded-lg bg-red-600/20 flex items-center justify-center">
                  <Youtube className="w-5 h-5 text-red-500" />
                </span>
                <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-red-500/15 text-red-400">
                  {ytCount} Connected
                </span>
              </div>
              <h3 className="font-bold text-sm">YouTube Channels</h3>
              <p className="text-[11px] text-slate-400 mt-1">
                Data API v3, Analytics v2, Video Uploads &amp; Shorts Studio.
              </p>
            </div>
            <a
              href={getGoogleLoginUrl(true)}
              className="w-full inline-flex items-center justify-center gap-2 py-2 px-3 rounded-lg bg-red-600 hover:bg-red-500 text-white text-xs font-semibold transition-colors"
            >
              <Youtube className="w-3.5 h-3.5" />
              Connect YouTube
            </a>
          </div>

          {/* Facebook */}
          <div className="rounded-xl border border-blue-500/25 bg-blue-500/5 p-4 flex flex-col justify-between gap-4">
            <div>
              <div className="flex items-center justify-between mb-2">
                <span className="w-9 h-9 rounded-lg bg-blue-600/20 flex items-center justify-center">
                  <Facebook className="w-5 h-5 text-blue-500" />
                </span>
                <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-blue-500/15 text-blue-400">
                  {fbCount} Pages
                </span>
              </div>
              <h3 className="font-bold text-sm">Facebook Pages</h3>
              <p className="text-[11px] text-slate-400 mt-1">
                Page Insights, Reels publishing, Comments &amp; Messenger Inbox.
              </p>
            </div>
            <button
              type="button"
              onClick={handleConnectMeta}
              className="w-full inline-flex items-center justify-center gap-2 py-2 px-3 rounded-lg bg-blue-600 hover:bg-blue-500 text-white text-xs font-semibold transition-colors cursor-pointer"
            >
              <Facebook className="w-3.5 h-3.5" />
              Connect Meta / FB
            </button>
          </div>

          {/* Instagram */}
          <div className="rounded-xl border border-fuchsia-500/25 bg-fuchsia-500/5 p-4 flex flex-col justify-between gap-4">
            <div>
              <div className="flex items-center justify-between mb-2">
                <span className="w-9 h-9 rounded-lg bg-fuchsia-600/20 flex items-center justify-center">
                  <Instagram className="w-5 h-5 text-fuchsia-500" />
                </span>
                <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-fuchsia-500/15 text-fuchsia-400">
                  {igCount} Accounts
                </span>
              </div>
              <h3 className="font-bold text-sm">Instagram Business</h3>
              <p className="text-[11px] text-slate-400 mt-1">
                Auto-linked via Meta OAuth for Reels, Comments &amp; DMs.
              </p>
            </div>
            <button
              type="button"
              onClick={handleConnectMeta}
              className="w-full inline-flex items-center justify-center gap-2 py-2 px-3 rounded-lg bg-gradient-to-r from-fuchsia-600 to-pink-600 hover:opacity-90 text-white text-xs font-semibold transition-opacity cursor-pointer"
            >
              <Instagram className="w-3.5 h-3.5" />
              Connect Instagram
            </button>
          </div>

          {/* TikTok */}
          <div className="rounded-xl border border-pink-500/25 bg-pink-500/5 p-4 flex flex-col justify-between gap-4">
            <div>
              <div className="flex items-center justify-between mb-2">
                <span className="w-9 h-9 rounded-lg bg-pink-600/20 flex items-center justify-center">
                  <Music2 className="w-5 h-5 text-pink-500" />
                </span>
                <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-pink-500/15 text-pink-400">
                  {ttCount} Connected
                </span>
              </div>
              <h3 className="font-bold text-sm">TikTok Creator</h3>
              <p className="text-[11px] text-slate-400 mt-1">
                TikTok v2 OAuth for profile stats, video sync &amp; direct publish.
              </p>
            </div>
            <button
              type="button"
              onClick={handleConnectTikTok}
              className="w-full inline-flex items-center justify-center gap-2 py-2 px-3 rounded-lg bg-slate-800 hover:bg-slate-700 border border-pink-500/40 text-white text-xs font-semibold transition-colors cursor-pointer"
            >
              <Music2 className="w-3.5 h-3.5 text-pink-400" />
              Connect TikTok
            </button>
          </div>
        </div>
      </div>

      {/* Section 2: Admin Dynamic OAuth & API Credentials */}
      {isAdmin && (
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-base font-bold flex items-center gap-2">
                <KeyRound className="w-4 h-4 text-amber-400" />
                Platform OAuth &amp; API Credentials (Live Admin Override)
              </h2>
              <p className="text-xs text-slate-400 mt-0.5">
                Defaults automatically to your server <code className="text-indigo-400">.env</code>{' '}
                values. Any change saved here is encrypted with AES-256-GCM in MySQL and activates
                instantly.
              </p>
            </div>
          </div>

          {loading ? (
            <div className="p-10 text-center text-sm text-slate-400 flex items-center justify-center gap-2">
              <Loader2 className="w-4 h-4 animate-spin" /> Loading integration settings...
            </div>
          ) : (
            <div className="grid lg:grid-cols-2 gap-5">
              {integrations.map((item) => {
                const style = PROVIDER_STYLE[item.provider] || PROVIDER_STYLE.APP;
                const Icon = style.icon;
                const form = forms[item.provider] || {};
                const suggestedRedirect = item.defaultRedirectPath
                  ? `${originBase}${item.defaultRedirectPath}`
                  : '';

                return (
                  <div
                    key={item.provider}
                    className="bg-slate-900 border border-slate-800 rounded-2xl p-5 flex flex-col justify-between gap-4"
                  >
                    <div>
                      <div className="flex items-start justify-between gap-3 mb-3">
                        <div className="flex items-center gap-3">
                          <div className="w-10 h-10 rounded-xl bg-slate-950 border border-slate-800 flex items-center justify-center shrink-0">
                            <Icon className={`w-5 h-5 ${style.color}`} />
                          </div>
                          <div>
                            <h3 className="font-bold text-sm">{item.displayName}</h3>
                            <p className="text-[11px] text-slate-400">{item.description}</p>
                          </div>
                        </div>

                        <span
                          className={`text-[10px] font-bold px-2.5 py-1 rounded-full border shrink-0 ${
                            item.source === 'admin_panel'
                              ? 'bg-indigo-500/15 border-indigo-500/40 text-indigo-400'
                              : item.source === 'env_default'
                                ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-400'
                                : 'bg-amber-500/15 border-amber-500/40 text-amber-400'
                          }`}
                        >
                          {item.source === 'admin_panel'
                            ? 'Admin Override'
                            : item.source === 'env_default'
                              ? '.env Default'
                              : 'Not Configured'}
                        </span>
                      </div>

                      <div className="space-y-3 mt-4">
                        {item.clientIdLabel && (
                          <div>
                            <label className="block text-[11px] font-semibold text-slate-400 mb-1">
                              {item.clientIdLabel}
                            </label>
                            <input
                              type="text"
                              value={form.clientId || ''}
                              onChange={(e) =>
                                setForms((prev) => ({
                                  ...prev,
                                  [item.provider]: { ...prev[item.provider], clientId: e.target.value },
                                }))
                              }
                              placeholder={item.defaults?.clientId || `Enter ${item.clientIdLabel}`}
                              className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-xs text-slate-100 outline-none focus:ring-2 focus:ring-indigo-500/40"
                            />
                          </div>
                        )}

                        {item.secretLabel && (
                          <div>
                            <div className="flex items-center justify-between mb-1">
                              <label className="text-[11px] font-semibold text-slate-400">
                                {item.secretLabel}
                              </label>
                              {item.hasSecret && (
                                <span className="text-[10px] text-emerald-400 font-mono">
                                  Active: {item.secretMasked}
                                </span>
                              )}
                            </div>
                            <input
                              type="password"
                              value={form.secret || ''}
                              onChange={(e) =>
                                setForms((prev) => ({
                                  ...prev,
                                  [item.provider]: { ...prev[item.provider], secret: e.target.value },
                                }))
                              }
                              placeholder={
                                item.hasSecret
                                  ? 'Leave blank to keep existing secret, or paste new value'
                                  : `Enter ${item.secretLabel}`
                              }
                              className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-xs text-slate-100 outline-none focus:ring-2 focus:ring-indigo-500/40"
                            />
                          </div>
                        )}

                        {item.redirectLabel && (
                          <div>
                            <div className="flex items-center justify-between mb-1">
                              <label className="text-[11px] font-semibold text-slate-400">
                                {item.redirectLabel}
                              </label>
                              {suggestedRedirect && (
                                <button
                                  type="button"
                                  onClick={() => copyText(suggestedRedirect, item.provider)}
                                  className="inline-flex items-center gap-1 text-[10px] text-indigo-400 hover:text-indigo-300 cursor-pointer"
                                >
                                  {copiedUri === item.provider ? (
                                    <>
                                      <Check className="w-3 h-3" /> Copied current domain URI
                                    </>
                                  ) : (
                                    <>
                                      <Copy className="w-3 h-3" /> Copy same-domain URI
                                    </>
                                  )}
                                </button>
                              )}
                            </div>
                            <input
                              type="text"
                              value={form.redirectUri || ''}
                              onChange={(e) =>
                                setForms((prev) => ({
                                  ...prev,
                                  [item.provider]: {
                                    ...prev[item.provider],
                                    redirectUri: e.target.value,
                                  },
                                }))
                              }
                              placeholder={suggestedRedirect || item.defaults?.redirectUri || ''}
                              className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-xs text-slate-100 outline-none focus:ring-2 focus:ring-indigo-500/40"
                            />
                          </div>
                        )}
                      </div>
                    </div>

                    <div className="flex items-center justify-between gap-2 pt-3 border-t border-slate-800">
                      <button
                        type="button"
                        disabled={savingProvider === item.provider || item.source !== 'admin_panel'}
                        onClick={() => handleResetProvider(item.provider)}
                        className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-700 text-xs font-medium text-slate-400 hover:text-slate-200 disabled:opacity-40 cursor-pointer"
                      >
                        <RotateCcw className="w-3.5 h-3.5" />
                        Reset to .env
                      </button>

                      <button
                        type="button"
                        disabled={savingProvider === item.provider}
                        onClick={() => handleSaveProvider(item.provider)}
                        className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 disabled:opacity-60 text-white text-xs font-semibold cursor-pointer shadow"
                      >
                        {savingProvider === item.provider ? (
                          <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        ) : (
                          <Save className="w-3.5 h-3.5" />
                        )}
                        Save &amp; Activate
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* Section 3: Account Security + User Management */}
      <div className="grid lg:grid-cols-2 gap-5">
        <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5">
          <h2 className="text-sm font-bold flex items-center gap-2 mb-1">
            <Lock className="w-4 h-4 text-sky-400" />
            {user?.hasPassword ? 'Change Account Password' : 'Set Login Password'}
          </h2>
          <p className="text-xs text-slate-400 mb-4">
            {user?.hasPassword
              ? 'Update your email/password login credentials.'
              : 'Your account was created via Google OAuth. Set a password so you can sign in with email too.'}
          </p>
          <form onSubmit={handlePasswordUpdate} className="space-y-3">
            {user?.hasPassword && (
              <input
                type="password"
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
                placeholder="Current password"
                required
                className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-700 text-xs text-slate-100 outline-none focus:ring-2 focus:ring-indigo-500/40"
              />
            )}
            <input
              type="password"
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              placeholder="New password (minimum 6 characters)"
              minLength={6}
              required
              className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-700 text-xs text-slate-100 outline-none focus:ring-2 focus:ring-indigo-500/40"
            />
            <button
              type="submit"
              disabled={pwSaving}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-sky-600 hover:bg-sky-500 text-white text-xs font-semibold cursor-pointer"
            >
              {pwSaving ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Save className="w-3.5 h-3.5" />}
              Update Password
            </button>
          </form>
        </div>

        {isAdmin && (
          <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 space-y-4">
            <div>
              <h2 className="text-sm font-bold flex items-center gap-2 mb-1">
                <Users className="w-4 h-4 text-emerald-400" />
                Workspace Users &amp; Verification ({usersList.length})
              </h2>
              <p className="text-xs text-slate-400">
                Only verified users can sign in. Approve pending registrations or add pre-verified users below.
              </p>
            </div>

            <form onSubmit={handleCreateVerifiedUser} className="grid sm:grid-cols-3 gap-2">
              <input
                type="text"
                value={newUserName}
                onChange={(e) => setNewUserName(e.target.value)}
                placeholder="Name"
                required
                className="px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-xs text-slate-100 outline-none focus:ring-2 focus:ring-indigo-500/40"
              />
              <input
                type="email"
                value={newUserEmail}
                onChange={(e) => setNewUserEmail(e.target.value)}
                placeholder="Email"
                required
                className="px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-xs text-slate-100 outline-none focus:ring-2 focus:ring-indigo-500/40"
              />
              <div className="flex gap-2">
                <input
                  type="password"
                  value={newUserPassword}
                  onChange={(e) => setNewUserPassword(e.target.value)}
                  placeholder="Password"
                  minLength={6}
                  required
                  className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-xs text-slate-100 outline-none focus:ring-2 focus:ring-indigo-500/40"
                />
                <button
                  type="submit"
                  disabled={creatingUser}
                  className="px-3 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold shrink-0 cursor-pointer"
                >
                  {creatingUser ? '...' : 'Add'}
                </button>
              </div>
            </form>

            <div className="space-y-2 max-h-60 overflow-y-auto pr-1">
              {usersList.map((u) => {
                const verified = Boolean(u.isVerified || u.role === 'ADMIN');
                return (
                  <div
                    key={u.id}
                    className="flex items-center justify-between gap-2 p-2.5 rounded-xl bg-slate-950 border border-slate-800 text-xs"
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="font-semibold truncate">{u.name || u.email}</span>
                        <span
                          className={`px-1.5 py-0.5 rounded text-[9px] font-bold ${
                            verified
                              ? 'bg-emerald-500/15 text-emerald-400'
                              : 'bg-amber-500/15 text-amber-400'
                          }`}
                        >
                          {verified ? 'VERIFIED' : 'NOT VERIFIED'}
                        </span>
                      </div>
                      <div className="text-[11px] text-slate-400 truncate">
                        {u.email} · {u._count?.youtubeAccounts || 0} YT · {u._count?.socialAccounts || 0} Social
                      </div>
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0">
                      {u.id !== user?.id && (
                        <button
                          type="button"
                          onClick={() => handleVerifyUser(u, !verified)}
                          className={`px-2.5 py-1 rounded-lg text-[10px] font-bold border cursor-pointer ${
                            verified
                              ? 'bg-slate-800 border-slate-700 text-slate-300 hover:bg-rose-500/15 hover:text-rose-400'
                              : 'bg-emerald-600 border-emerald-500 text-white hover:bg-emerald-500'
                          }`}
                        >
                          {verified ? 'Revoke' : 'Verify'}
                        </button>
                      )}
                      <button
                        type="button"
                        disabled={u.id === user?.id}
                        onClick={() => handleToggleUserRole(u)}
                        className={`px-2.5 py-1 rounded-lg text-[10px] font-bold border cursor-pointer disabled:opacity-50 ${
                          u.role === 'ADMIN'
                            ? 'bg-indigo-500/15 border-indigo-500/40 text-indigo-400'
                            : 'bg-slate-800 border-slate-700 text-slate-300 hover:bg-slate-700'
                        }`}
                      >
                        {u.role}
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
