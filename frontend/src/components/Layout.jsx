import { useState, useEffect, useRef, useCallback } from 'react';
import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import {
  LayoutDashboard,
  Film,
  MessageSquare,
  Zap,
  Terminal,
  RefreshCw,
  LogOut,
  Youtube,
  Sun,
  Moon,
  Tv,
  FileText,
  MonitorPlay,
  Plus,
  Scissors,
  Instagram,
  Facebook,
  Music2,
  Mail,
  FileBarChart2,
  PanelLeftClose,
  PanelLeftOpen,
  Search,
  Images,
  UploadCloud,
  Clapperboard,
  Sparkles,
  ShieldCheck,
} from 'lucide-react';
import { formatRelativeTime, getPlatformTheme } from '../lib/utils';
import { useAuth } from '../context/AuthContext';
import { usePlatform } from '../context/PlatformContext';
import { useTheme } from '../context/ThemeContext';
import { api, getGoogleLoginUrl } from '../services/api';

const AUTO_SYNC_INTERVAL_MS = 10 * 60 * 1000;

const PLATFORM_OPTIONS = [
  { id: 'YOUTUBE', name: 'YouTube', icon: Youtube },
  { id: 'INSTAGRAM', name: 'Instagram', icon: Instagram },
  { id: 'FACEBOOK', name: 'Facebook', icon: Facebook },
  { id: 'TIKTOK', name: 'TikTok', icon: Music2 },
];

export default function Layout() {
  const navigate = useNavigate();
  const { user, activeAccount, activeAccountId, setActiveAccountId, refreshUser, logout } =
    useAuth();
  const {
    activePlatform,
    setActivePlatform,
    platformSocialAccounts,
    activeSocialAccount,
    activeSocialAccountId,
    setActiveSocialAccountId,
    refreshSocialAccounts,
  } = usePlatform();
  const { theme, toggleTheme } = useTheme();

  const [syncing, setSyncing] = useState(false);
  const [syncMessage, setSyncMessage] = useState('');
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [quickQuery, setQuickQuery] = useState('');
  const syncInFlightRef = useRef(false);

  const isYouTube = activePlatform === 'YOUTUBE';

  // Grouped Navigation with Colorful Semantic Icons
  const navGroups = [
    {
      section: 'Monitor',
      items: [
        { to: '/', label: 'Overview', icon: LayoutDashboard, iconColor: 'text-indigo-400', end: true },
        { to: '/reports', label: 'Reports & Progress', icon: FileBarChart2, iconColor: 'text-emerald-400' },
        {
          to: '/channel-preview',
          label: isYouTube ? 'YouTube Preview' : 'Profile Preview',
          icon: MonitorPlay,
          iconColor: 'text-red-400',
        },
      ],
    },
    {
      section: 'Analyze & Create',
      items: [
        {
          to: '/videos',
          label: isYouTube ? 'Videos & Diagnostics' : 'Posts & Diagnostics',
          icon: Film,
          iconColor: 'text-sky-400',
        },
        { to: '/editor', label: 'Video Editor Studio', icon: Clapperboard, iconColor: 'text-violet-400' },
        { to: '/shorts-studio', label: 'Video & Clip Studio', icon: Scissors, iconColor: 'text-amber-400' },
        { to: '/script-lab', label: 'Script & Flow Lab', icon: FileText, iconColor: 'text-cyan-400' },
        ...(isYouTube
          ? [{ to: '/yt-skills', label: 'YT Skills Auditor', icon: Sparkles, iconColor: 'text-rose-400' }]
          : []),
        { to: '/media', label: 'Media Gallery', icon: Images, iconColor: 'text-pink-400' },
        {
          to: '/channel-studio',
          label: isYouTube ? 'Channel SEO Studio' : 'Profile & Bio SEO',
          icon: Tv,
          iconColor: 'text-teal-400',
        },
      ],
    },
    {
      section: 'Engage',
      items: [
        { to: '/comments', label: 'Comments & Replies', icon: MessageSquare, iconColor: 'text-orange-400' },
        ...(!isYouTube ? [{ to: '/messages', label: 'Messages & Chats', icon: Mail, iconColor: 'text-blue-400' }] : []),
      ],
    },
    {
      section: 'Publish & Operate',
      items: [
        { to: '/upload', label: 'Uploader & Publisher', icon: UploadCloud, iconColor: 'text-blue-400' },
        { to: '/automation', label: 'Automation & Workflows', icon: Zap, iconColor: 'text-amber-400' },
        { to: '/admin', label: 'Admin & Integrations', icon: ShieldCheck, iconColor: 'text-emerald-400' },
        { to: '/mcp', label: 'MCP Server & API', icon: Terminal, iconColor: 'text-purple-400' },
      ],
    },
  ];

  const performSync = useCallback(
    async (silent = false) => {
      if (syncInFlightRef.current) return;
      if (isYouTube && !activeAccountId) return;
      if (!isYouTube && !activeSocialAccountId) return;

      syncInFlightRef.current = true;
      setSyncing(true);
      if (!silent) setSyncMessage('');
      try {
        if (isYouTube) {
          const res = await api.syncChannel(activeAccountId, 150);
          await refreshUser();
          if (!silent) {
            const removedNote = res.deletedVideosRemoved
              ? ` · ${res.deletedVideosRemoved} deleted removed`
              : '';
            setSyncMessage(`Synced ${res.videosSynced} active videos${removedNote}`);
            setTimeout(() => setSyncMessage(''), 5000);
          }
        } else {
          const res = await api.syncSocialAccount(activeSocialAccountId);
          await refreshSocialAccounts();
          if (!silent) {
            setSyncMessage(res.message || 'Social account synced');
            setTimeout(() => setSyncMessage(''), 5000);
          }
        }
        window.dispatchEvent(new CustomEvent('yt:synced'));
      } catch (err) {
        if (!silent) setSyncMessage(`Sync error: ${err.message}`);
      } finally {
        syncInFlightRef.current = false;
        setSyncing(false);
      }
    },
    [isYouTube, activeAccountId, activeSocialAccountId, refreshUser, refreshSocialAccounts]
  );

  // Auto-sync active platform every 10 minutes or on first load
  useEffect(() => {
    const targetId = isYouTube ? activeAccountId : activeSocialAccountId;
    if (!targetId) return;
    const lastSyncAt = isYouTube ? activeAccount?.lastSyncedAt : activeSocialAccount?.lastSyncedAt;
    const lastSyncMs = lastSyncAt ? new Date(lastSyncAt).getTime() : 0;
    if (!lastSyncMs || Date.now() - lastSyncMs >= AUTO_SYNC_INTERVAL_MS) {
      performSync(true);
    }
    const timer = setInterval(() => performSync(true), AUTO_SYNC_INTERVAL_MS);
    return () => clearInterval(timer);
  }, [
    isYouTube,
    activeAccountId,
    activeSocialAccountId,
    activeAccount?.lastSyncedAt,
    activeSocialAccount?.lastSyncedAt,
    performSync,
  ]);

  const handleConnectPlatformAccount = async () => {
    if (isYouTube) {
      window.location.href = getGoogleLoginUrl(true);
      return;
    }
    try {
      const res =
        activePlatform === 'TIKTOK' ? await api.getTikTokAuthUrl() : await api.getMetaAuthUrl();
      if (res.url) window.location.href = res.url;
    } catch (err) {
      setSyncMessage(err.message);
    }
  };

  const handleQuickSearch = (e) => {
    e.preventDefault();
    const q = quickQuery.trim().toLowerCase();
    if (!q) return;
    if (/report|log|change|progress|export/.test(q)) navigate('/reports');
    else if (/short|clip|reel|studio/.test(q)) navigate('/shorts-studio');
    else if (/script|flow|veo|hook/.test(q)) navigate('/script-lab');
    else if (/chat|msg|message|dm|inbox/.test(q)) navigate(isYouTube ? '/comments' : '/messages');
    else if (/comment|reply/.test(q)) navigate('/comments');
    else if (/auto|upload|cross|rule/.test(q)) navigate('/automation');
    else if (/mcp|api|key/.test(q)) navigate('/mcp');
    else if (/seo|bio|brand|banner/.test(q)) navigate('/channel-studio');
    else if (/preview/.test(q)) navigate('/channel-preview');
    else navigate('/videos');
    setQuickQuery('');
  };

  const activePlatformMeta =
    PLATFORM_OPTIONS.find((p) => p.id === activePlatform) || PLATFORM_OPTIONS[0];
  const ActivePlatformIcon = activePlatformMeta.icon;
  const activePlatformLabel = activePlatformMeta.name;

  const currentAccountName = isYouTube
    ? activeAccount?.channelTitle || 'No YouTube Channel'
    : activeSocialAccount?.accountName || `No ${activePlatformLabel} Account`;
  const currentAvatar = isYouTube ? activeAccount?.thumbnailUrl : activeSocialAccount?.avatarUrl;
  const currentLastSynced = isYouTube
    ? activeAccount?.lastSyncedAt
    : activeSocialAccount?.lastSyncedAt;

  return (
    <div className="h-screen overflow-hidden flex bg-zinc-950 text-zinc-100 transition-colors">
      {/* Left Sidebar Navigation */}
      <aside
        className={`${
          sidebarCollapsed ? 'w-[64px]' : 'w-60'
        } h-full overflow-y-auto border-r border-zinc-800 bg-zinc-950 flex flex-col shrink-0 transition-all duration-200`}
      >
        {/* Brand Row */}
        <div
          className={`h-14 border-b border-zinc-800 flex items-center shrink-0 ${
            sidebarCollapsed ? 'justify-center px-2' : 'justify-between px-3.5 gap-2'
          }`}
        >
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="btn-primary-ink w-8 h-8 rounded-lg flex items-center justify-center shrink-0 shadow-xs">
              <ActivePlatformIcon className="w-4 h-4" />
            </div>
            {!sidebarCollapsed && (
              <div className="flex items-baseline gap-1.5 min-w-0">
                <span className="font-bold text-sm tracking-tight text-zinc-100">Kashtrix</span>
                <span className="text-[10px] text-zinc-500 font-mono">v2.8</span>
              </div>
            )}
          </div>
          {!sidebarCollapsed && (
            <button
              type="button"
              onClick={() => setSidebarCollapsed(true)}
              title="Collapse sidebar"
              className="p-1.5 rounded-md text-zinc-400 hover:text-zinc-100 hover:bg-zinc-800 shrink-0 cursor-pointer"
            >
              <PanelLeftClose className="w-4 h-4" />
            </button>
          )}
        </div>

        {/* Workspace / Platform + Account Switcher */}
        {!sidebarCollapsed && (
          <div className="p-3 border-b border-zinc-800 space-y-2">
            <div className="grid grid-cols-1 gap-1.5">
              <select
                aria-label="Platform"
                value={activePlatform}
                onChange={(e) => {
                  setActivePlatform(e.target.value);
                  navigate('/');
                }}
                className="w-full h-8 bg-zinc-900 border border-zinc-800 rounded-md px-2.5 text-xs font-medium text-zinc-100 focus:outline-none focus:border-zinc-600 cursor-pointer"
              >
                {PLATFORM_OPTIONS.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name} Workspace
                  </option>
                ))}
              </select>

              {isYouTube ? (
                user?.youtubeAccounts?.length > 0 ? (
                  <select
                    aria-label="YouTube Channel"
                    value={activeAccountId || ''}
                    onChange={(e) => setActiveAccountId(e.target.value)}
                    className="w-full h-8 bg-zinc-900 border border-zinc-800 rounded-md px-2.5 text-xs font-medium text-zinc-200 focus:outline-none focus:border-zinc-600 cursor-pointer"
                  >
                    {user.youtubeAccounts.map((acc) => (
                      <option key={acc.id} value={acc.id}>
                        {acc.channelTitle}
                      </option>
                    ))}
                  </select>
                ) : null
              ) : platformSocialAccounts.length > 0 ? (
                <select
                  aria-label="Social Account"
                  value={activeSocialAccountId || ''}
                  onChange={(e) => setActiveSocialAccountId(e.target.value)}
                  className="w-full h-8 bg-zinc-900 border border-zinc-800 rounded-md px-2.5 text-xs font-medium text-zinc-200 focus:outline-none focus:border-zinc-600 cursor-pointer"
                >
                  {platformSocialAccounts.map((acc) => (
                    <option key={acc.id} value={acc.id}>
                      {acc.accountName}
                    </option>
                  ))}
                </select>
              ) : null}
            </div>

            <button
              type="button"
              onClick={handleConnectPlatformAccount}
              className="w-full h-8 flex items-center justify-center gap-1.5 text-[11px] font-semibold text-zinc-200 hover:text-zinc-100 bg-zinc-800/80 hover:bg-zinc-800 border border-zinc-700 px-2.5 rounded-md transition-colors cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5 text-emerald-400" />
              Connect {isYouTube ? 'Channel' : `${activePlatformLabel} Account`}
            </button>
          </div>
        )}

        {/* Grouped Navigation Sections */}
        <nav className="flex-1 px-2.5 py-3 space-y-4">
          {navGroups.map((group) => (
            <div key={group.section} className="space-y-0.5">
              {!sidebarCollapsed && (
                <p className="px-2.5 pb-1 text-[10px] font-semibold uppercase tracking-wider text-zinc-500">
                  {group.section}
                </p>
              )}
              {group.items.map(({ to, label, icon: Icon, iconColor, end }) => (
                <NavLink
                  key={to}
                  to={to}
                  end={end}
                  title={sidebarCollapsed ? label : undefined}
                  className={({ isActive }) =>
                    `nav-rail-link flex items-center ${
                      sidebarCollapsed ? 'justify-center px-2' : 'gap-2.5 px-2.5'
                    } py-2 rounded-lg text-[13px] font-medium transition-colors ${
                      isActive
                        ? 'nav-rail-active bg-indigo-500/15 text-indigo-300 border border-indigo-500/30 font-semibold'
                        : 'text-zinc-400 hover:bg-zinc-900 hover:text-zinc-100 border border-transparent'
                    }`
                  }
                >
                  <Icon className={`w-4 h-4 shrink-0 ${iconColor || 'text-zinc-400'}`} />
                  {!sidebarCollapsed && <span className="truncate">{label}</span>}
                </NavLink>
              ))}
            </div>
          ))}
        </nav>

        {/* Compact Profile Footer */}
        <div className="p-3 border-t border-zinc-800 space-y-2">
          <div className={`flex items-center ${sidebarCollapsed ? 'justify-center' : 'gap-2.5'}`}>
            {user?.avatarUrl ? (
              <img
                src={user.avatarUrl}
                alt={user.name || 'User'}
                referrerPolicy="no-referrer"
                className="w-7 h-7 rounded-md border border-zinc-700 shrink-0"
              />
            ) : (
              <div className="w-7 h-7 rounded-md bg-zinc-800 flex items-center justify-center text-xs font-semibold shrink-0">
                {(user?.email || 'U')[0].toUpperCase()}
              </div>
            )}
            {!sidebarCollapsed && (
              <div className="min-w-0 flex-1">
                <p className="text-xs font-medium text-zinc-100 truncate">{user?.name || 'Creator'}</p>
                <p className="text-[11px] text-zinc-500 truncate">{user?.email}</p>
              </div>
            )}
          </div>
          <button
            onClick={logout}
            title="Sign Out"
            className="w-full h-8 flex items-center justify-center gap-1.5 text-[11px] font-medium text-zinc-400 hover:text-zinc-100 bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 rounded-md transition-colors cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5" />
            {!sidebarCollapsed && <span>Sign Out</span>}
          </button>
        </div>
      </aside>

      {/* Main Content Workspace */}
      <div className="flex-1 h-full flex flex-col min-w-0 overflow-hidden">
        <header className="h-14 shrink-0 border-b border-zinc-800 bg-zinc-900 backdrop-blur px-5 flex items-center justify-between gap-4 shadow-2xs">
          {/* Left: Expand Trigger (when collapsed) + Account Context */}
          <div className="flex items-center gap-3 min-w-0">
            {sidebarCollapsed && (
              <button
                type="button"
                onClick={() => setSidebarCollapsed(false)}
                title="Expand sidebar"
                className="p-1.5 rounded-md border border-zinc-800 bg-zinc-950 text-zinc-400 hover:text-zinc-100 hover:bg-zinc-800 shrink-0 cursor-pointer"
              >
                <PanelLeftOpen className="w-4 h-4" />
              </button>
            )}
            {currentAvatar ? (
              <img
                src={currentAvatar}
                alt={currentAccountName}
                referrerPolicy="no-referrer"
                className="w-7 h-7 rounded-full border border-zinc-700 object-cover shrink-0"
              />
            ) : (
              <div className="w-7 h-7 rounded-full bg-zinc-800 flex items-center justify-center text-[10px] font-semibold shrink-0">
                {activePlatform.slice(0, 2)}
              </div>
            )}
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <p className="text-xs font-semibold text-zinc-100 truncate">{currentAccountName}</p>
                <span className="text-[10px] font-medium uppercase px-1.5 py-0.5 rounded bg-zinc-800 text-zinc-300 border border-zinc-700">
                  {activePlatformLabel}
                </span>
              </div>
              <p className="text-[11px] text-zinc-400 flex items-center gap-1.5">
                <span
                  className={`inline-block w-1.5 h-1.5 rounded-full ${
                    syncing ? 'bg-amber-400 animate-pulse' : 'bg-emerald-500'
                  }`}
                />
                {syncing
                  ? `Syncing ${activePlatformLabel}...`
                  : currentLastSynced
                    ? `Last Synced · ${formatRelativeTime(currentLastSynced)}`
                    : `${activePlatformLabel} Ready`}
              </p>
            </div>
          </div>

          {/* Center: Quick-Jump Search Bar */}
          <form onSubmit={handleQuickSearch} className="hidden md:block flex-1 max-w-md">
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-zinc-500 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={quickQuery}
                onChange={(e) => setQuickQuery(e.target.value)}
                placeholder="Jump to reports, studio, chats, posts, scripts..."
                className="w-full h-8 bg-zinc-900 border border-zinc-800 rounded-md pl-8 pr-3 text-xs text-zinc-100 placeholder:text-zinc-500 focus:outline-none focus:border-zinc-600"
              />
            </div>
          </form>

          {/* Right: Sync Status + Theme + Refresh + Quick Create */}
          <div className="flex items-center gap-2 shrink-0">
            {syncMessage && (
              <span className="hidden xl:inline-block text-[11px] text-emerald-400 bg-emerald-500/10 border border-emerald-500/20 px-2.5 py-1 rounded-md max-w-xs truncate">
                {syncMessage}
              </span>
            )}

            <button
              type="button"
              onClick={toggleTheme}
              title={`Switch to ${theme === 'dark' ? 'Light' : 'Dark'} Mode`}
              className="h-8 inline-flex items-center gap-1.5 bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 text-zinc-200 text-xs font-medium px-2.5 rounded-md transition-colors cursor-pointer"
            >
              {theme === 'dark' ? (
                <>
                  <Sun className="w-3.5 h-3.5 text-amber-400" />
                  <span className="hidden sm:inline">Light</span>
                </>
              ) : (
                <>
                  <Moon className="w-3.5 h-3.5 text-zinc-500" />
                  <span className="hidden sm:inline">Dark</span>
                </>
              )}
            </button>

            <button
              type="button"
              onClick={() => performSync(false)}
              disabled={syncing || (isYouTube ? !activeAccountId : !activeSocialAccountId)}
              className="h-8 inline-flex items-center gap-1.5 bg-zinc-900 hover:bg-zinc-800 disabled:opacity-50 border border-zinc-800 text-zinc-200 text-xs font-medium px-2.5 rounded-md transition-colors cursor-pointer"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${syncing ? 'animate-spin text-emerald-400' : ''}`} />
              <span className="hidden sm:inline">{syncing ? 'Syncing' : 'Refresh'}</span>
            </button>

            <button
              type="button"
              onClick={() => navigate('/shorts-studio')}
              className="btn-primary-ink h-8 inline-flex items-center gap-1.5 text-xs font-semibold px-3 rounded-md transition-colors cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">New Clip</span>
            </button>
          </div>
        </header>

        <main className="app-workspace-bg flex-1 px-6 py-6 overflow-y-auto w-full">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
