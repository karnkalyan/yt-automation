import { useEffect, useState, useCallback, useRef } from 'react';
import {
  MessageCircle,
  Send,
  Sparkles,
  RefreshCw,
  Search,
  ExternalLink,
  Info,
  CheckCircle2,
  User,
  Copy,
  Check,
} from 'lucide-react';
import { usePlatform } from '../../context/PlatformContext';
import { api } from '../../services/api';
import { Skeleton } from '../../components/ui/Skeleton';

const PLATFORM_NAMES = {
  FACEBOOK: 'Facebook Messenger',
  INSTAGRAM: 'Instagram Direct',
  TIKTOK: 'TikTok Inbox',
};

export default function SocialMessagesPage() {
  const { activePlatform, activeSocialAccountId, activeSocialAccount } = usePlatform();
  const [loading, setLoading] = useState(true);
  const [syncing, setSyncing] = useState(false);
  const [conversations, setConversations] = useState([]);
  const [selectedId, setSelectedId] = useState(null);
  const [messages, setMessages] = useState([]);
  const [loadingMsgs, setLoadingMsgs] = useState(false);
  const [search, setSearch] = useState('');
  const [draft, setDraft] = useState('');
  const [sending, setSending] = useState(false);
  const [draftingAi, setDraftingAi] = useState(false);
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');
  const [copiedDraft, setCopiedDraft] = useState(false);
  const [livePolling, setLivePolling] = useState(true);
  const endRef = useRef(null);

  const platformTitle = PLATFORM_NAMES[activePlatform] || `${activePlatform} Messages`;

  const loadConversations = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.listSocialConversations(
        activePlatform,
        activeSocialAccountId || undefined
      );
      const list = res.conversations || [];
      setConversations(list);
      setSelectedId((prev) => (prev && list.some((c) => c.id === prev) ? prev : list[0]?.id || null));
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [activePlatform, activeSocialAccountId]);

  const loadMessages = useCallback(async (convId) => {
    if (!convId) {
      setMessages([]);
      return;
    }
    setLoadingMsgs(true);
    try {
      const res = await api.getConversationMessages(convId);
      setMessages(res.messages || []);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoadingMsgs(false);
    }
  }, []);

  useEffect(() => {
    loadConversations();
    window.addEventListener('yt:synced', loadConversations);
    return () => window.removeEventListener('yt:synced', loadConversations);
  }, [loadConversations]);

  useEffect(() => {
    loadMessages(selectedId);
  }, [selectedId, loadMessages]);

  // Real-time auto-sync every 15s while inbox is open (no manual Sync Chats click needed!)
  useEffect(() => {
    if (!livePolling || !activeSocialAccountId || activePlatform === 'TIKTOK') return;
    let active = true;
    const tick = async () => {
      try {
        await api.syncSocialAccountChats(activeSocialAccountId);
        if (!active) return;
        const res = await api.listSocialConversations(activePlatform, activeSocialAccountId);
        if (!active) return;
        setConversations(res.conversations || []);
        if (selectedId) {
          const msgRes = await api.getConversationMessages(selectedId);
          if (active) setMessages(msgRes.messages || []);
        }
      } catch {
        // silent background poll
      }
    };
    const timer = setInterval(tick, 15000);
    return () => {
      active = false;
      clearInterval(timer);
    };
  }, [livePolling, activePlatform, activeSocialAccountId, selectedId]);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages.length]);

  const handleSyncChats = async () => {
    if (!activeSocialAccountId) return;
    setSyncing(true);
    setNotice('');
    setError('');
    try {
      const res = await api.syncSocialAccountChats(activeSocialAccountId);
      if (res.permissionNeeded) {
        setError(res.message);
      } else {
        setNotice(res.message);
      }
      await loadConversations();
      if (selectedId) await loadMessages(selectedId);
    } catch (err) {
      setError(err.message);
    } finally {
      setSyncing(false);
    }
  };

  const handleReconnectMeta = async () => {
    try {
      const res = await api.getMetaAuthUrl();
      if (res.url) window.location.href = res.url;
    } catch (err) {
      setError(err.message);
    }
  };

  const handleAiDraft = async () => {
    if (!selectedId) return;
    setDraftingAi(true);
    setError('');
    try {
      const res = await api.draftSocialChatReply(selectedId);
      setDraft(res.draft || '');
    } catch (err) {
      setError(err.message);
    } finally {
      setDraftingAi(false);
    }
  };

  const handleSend = async (e) => {
    e.preventDefault();
    if (!selectedId || !draft.trim()) return;
    setSending(true);
    setError('');
    setNotice('');
    try {
      await api.sendSocialChatReply(selectedId, draft.trim());
      setDraft('');
      setNotice('Message sent live!');
      await loadMessages(selectedId);
      await loadConversations();
      setTimeout(() => setNotice(''), 3000);
    } catch (err) {
      setError(err.message);
    } finally {
      setSending(false);
    }
  };

  const activeConv = conversations.find((c) => c.id === selectedId) || null;

  // Compute Meta 24-hour / 7-day messaging window status from last customer message
  const lastCustomerMsg = [...messages].reverse().find((m) => !m.isFromPage);
  const lastInboundTime = lastCustomerMsg?.sentAt
    ? new Date(lastCustomerMsg.sentAt).getTime()
    : activeConv?.lastMessageAt
      ? new Date(activeConv.lastMessageAt).getTime()
      : 0;
  const hoursSinceInbound = lastInboundTime ? (Date.now() - lastInboundTime) / (1000 * 60 * 60) : 999;
  const windowStatus =
    hoursSinceInbound <= 24 ? 'OPEN_24H' : hoursSinceInbound <= 168 ? 'HUMAN_AGENT_7D' : 'EXPIRED';

  const handleCopyDraft = () => {
    if (!draft.trim()) return;
    navigator.clipboard.writeText(draft.trim());
    setCopiedDraft(true);
    setTimeout(() => setCopiedDraft(false), 1800);
  };
  const filteredConvs = conversations.filter((c) => {
    if (!search.trim()) return true;
    const q = search.toLowerCase();
    return (
      (c.participantName || '').toLowerCase().includes(q) ||
      (c.snippet || '').toLowerCase().includes(q)
    );
  });

  return (
    <div className="w-full max-w-[1680px] mx-auto space-y-4">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-2xl font-bold tracking-tight">{platformTitle} &amp; Chats</h2>
          <p className="text-sm text-slate-400">
            Live direct messages, AI smart replies &amp; customer inbox for{' '}
            <span className="font-medium text-slate-200">
              {activeSocialAccount?.accountName || activePlatform}
            </span>
          </p>
        </div>

        <div className="flex items-center gap-2">
          {activePlatform !== 'TIKTOK' && (
            <>
              <button
                type="button"
                onClick={() => setLivePolling((p) => !p)}
                className={`inline-flex items-center gap-1.5 text-xs font-semibold px-3 py-2 rounded-xl border ${
                  livePolling
                    ? 'bg-emerald-500/15 text-emerald-400 border-emerald-500/30'
                    : 'bg-slate-800 text-slate-400 border-slate-700'
                }`}
              >
                <span
                  className={`w-2 h-2 rounded-full ${
                    livePolling ? 'bg-emerald-400 animate-pulse' : 'bg-slate-500'
                  }`}
                />
                {livePolling ? 'Auto-Live (15s)' : 'Auto-Live Paused'}
              </button>
              <button
                type="button"
                onClick={handleSyncChats}
                disabled={syncing || !activeSocialAccountId}
                className="inline-flex items-center gap-1.5 bg-slate-800 hover:bg-slate-700 disabled:opacity-50 border border-slate-700 text-xs font-semibold px-3.5 py-2 rounded-xl"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${syncing ? 'animate-spin' : ''}`} />
                {syncing ? 'Syncing Chats...' : 'Sync Now'}
              </button>
              <button
                type="button"
                onClick={handleReconnectMeta}
                className="inline-flex items-center gap-1.5 bg-red-600 hover:bg-red-500 text-white text-xs font-semibold px-3.5 py-2 rounded-xl"
              >
                Reconnect Meta Permissions
              </button>
            </>
          )}
        </div>
      </div>

      {/* Platform transparency note for TikTok */}
      {activePlatform === 'TIKTOK' && (
        <div className="p-4 rounded-2xl bg-slate-900 border border-slate-800 flex flex-wrap items-center justify-between gap-3 text-xs">
          <div className="flex items-start gap-2.5 text-slate-300">
            <Info className="w-4 h-4 text-sky-400 shrink-0 mt-0.5" />
            <div>
              <p className="font-semibold text-slate-100">
                TikTok Official Open API v2 Limitation
              </p>
              <p className="text-slate-400 mt-0.5">
                TikTok&apos;s official Developer API does not provide third-party access to Direct
                Messages or Comment reading. Your 400+ TikTok videos &amp; stats sync automatically;
                for DMs, open TikTok Business Inbox directly.
              </p>
            </div>
          </div>
          <a
            href="https://www.tiktok.com/messages"
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-1.5 bg-red-600 hover:bg-red-500 text-white font-semibold px-3.5 py-2 rounded-lg shrink-0"
          >
            Open TikTok Messages <ExternalLink className="w-3.5 h-3.5" />
          </a>
        </div>
      )}

      {notice && (
        <div className="p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-xs text-emerald-300 flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{notice}</span>
        </div>
      )}

      {error && (
        <div className="p-3.5 rounded-xl bg-rose-500/10 border border-rose-500/30 text-xs text-rose-300 flex flex-wrap items-center justify-between gap-2">
          <span>{error}</span>
          {/permission|pages_messaging|instagram_manage_messages/i.test(error) && (
            <button
              type="button"
              onClick={handleReconnectMeta}
              className="bg-red-600 hover:bg-red-500 text-white px-3 py-1 rounded-lg font-semibold"
            >
              Grant Messaging Permission
            </button>
          )}
        </div>
      )}

      {/* 2-Pane Modern Chat Inbox */}
      <div className="grid grid-cols-1 lg:grid-cols-12 bg-slate-900 border border-slate-800 rounded-2xl overflow-hidden min-h-[560px]">
        {/* Left: Conversations List */}
        <div className="lg:col-span-4 border-b lg:border-b-0 lg:border-r border-slate-800 flex flex-col">
          <div className="p-3 border-b border-slate-800">
            <div className="relative">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search chats..."
                className="w-full bg-slate-950 border border-slate-800 rounded-xl pl-9 pr-3 py-2 text-xs focus:outline-none focus:border-red-500"
              />
            </div>
          </div>

          <div className="flex-1 overflow-y-auto divide-y divide-slate-800/80 max-h-[520px]">
            {loading ? (
              <div className="p-3 space-y-2.5">
                {[1, 2, 3, 4].map((i) => (
                  <Skeleton key={i} className="h-14 w-full" />
                ))}
              </div>
            ) : filteredConvs.length === 0 ? (
              <div className="p-8 text-center text-xs text-slate-400 space-y-2">
                <MessageCircle className="w-7 h-7 mx-auto text-slate-500" />
                <p className="font-medium">No conversations synced yet.</p>
                {activePlatform !== 'TIKTOK' && (
                  <p className="text-[11px]">
                    Click <strong>Sync Chats</strong> or{' '}
                    <strong>Reconnect Meta Permissions</strong> above if this Page needs{' '}
                    <code>pages_messaging</code> / <code>instagram_manage_messages</code>.
                  </p>
                )}
              </div>
            ) : (
              filteredConvs.map((c) => {
                const active = c.id === selectedId;
                return (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => setSelectedId(c.id)}
                    className={`w-full text-left p-3.5 flex items-start gap-3 transition-colors ${
                      active ? 'bg-red-600/10 border-l-2 border-l-red-500' : 'hover:bg-slate-800/40'
                    }`}
                  >
                    <div className="w-10 h-10 rounded-full bg-slate-800 border border-slate-700 flex items-center justify-center text-xs font-bold shrink-0">
                      {(c.participantName || 'U')[0].toUpperCase()}
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-2">
                        <p className="text-xs font-semibold truncate">{c.participantName}</p>
                        <span className="text-[10px] text-slate-400 shrink-0">
                          {c.lastMessageAt
                            ? new Date(c.lastMessageAt).toLocaleDateString(undefined, {
                                month: 'short',
                                day: 'numeric',
                              })
                            : ''}
                        </span>
                      </div>
                      <p className="text-xs text-slate-400 truncate mt-0.5">
                        {c.snippet || `${c._count?.messages || c.messageCount || 0} messages`}
                      </p>
                    </div>
                    {c.unreadCount > 0 && (
                      <span className="bg-red-600 text-white text-[10px] font-bold px-1.5 py-0.5 rounded-full">
                        {c.unreadCount}
                      </span>
                    )}
                  </button>
                );
              })
            )}
          </div>
        </div>

        {/* Right: Active Chat Thread */}
        <div className="lg:col-span-8 flex flex-col">
          {!activeConv ? (
            <div className="flex-1 flex flex-col items-center justify-center p-10 text-center text-slate-400 space-y-2">
              <MessageCircle className="w-9 h-9 text-slate-600" />
              <p className="text-sm font-medium">Select a conversation to view &amp; reply</p>
              <p className="text-xs max-w-sm">
                Messages synced from Facebook Messenger and Instagram Direct appear here with
                1-click AI Smart Replies.
              </p>
            </div>
          ) : (
            <>
              {/* Thread Header */}
              <div className="px-5 py-3.5 border-b border-slate-800 flex items-center justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-9 h-9 rounded-full bg-slate-800 border border-slate-700 flex items-center justify-center text-xs font-bold shrink-0">
                    <User className="w-4 h-4 text-slate-300" />
                  </div>
                  <div className="min-w-0">
                    <p className="text-sm font-bold truncate">{activeConv.participantName}</p>
                    <p className="text-[11px] text-slate-400">
                      {activeConv.platform} · {messages.length} messages synced
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  {windowStatus === 'OPEN_24H' ? (
                    <span className="text-[10px] font-semibold uppercase px-2.5 py-1 rounded-full bg-emerald-500/15 text-emerald-400 border border-emerald-500/30">
                      24h Live Window Open
                    </span>
                  ) : windowStatus === 'HUMAN_AGENT_7D' ? (
                    <span className="text-[10px] font-semibold uppercase px-2.5 py-1 rounded-full bg-amber-500/15 text-amber-400 border border-amber-500/30">
                      7d Human Agent Tag
                    </span>
                  ) : (
                    <a
                      href="https://business.facebook.com/latest/inbox/all"
                      target="_blank"
                      rel="noreferrer"
                      title="Meta blocks third-party API replies after 24h. Click to reply in Meta Business Suite."
                      className="inline-flex items-center gap-1 text-[10px] font-semibold uppercase px-2.5 py-1 rounded-full bg-rose-500/15 text-rose-400 border border-rose-500/30 hover:bg-rose-500/25"
                    >
                      Window Expired · Open Meta Inbox
                      <ExternalLink className="w-3 h-3" />
                    </a>
                  )}
                </div>
              </div>

              {/* Messages Feed */}
              <div className="flex-1 overflow-y-auto p-5 space-y-3 max-h-[400px] bg-slate-950/40">
                {loadingMsgs ? (
                  <div className="space-y-3">
                    <Skeleton className="h-12 w-2/3" />
                    <Skeleton className="h-12 w-2/3 ml-auto" />
                  </div>
                ) : messages.length === 0 ? (
                  <p className="text-xs text-slate-400 text-center py-8">No messages loaded.</p>
                ) : (
                  messages.map((m) => (
                    <div
                      key={m.id}
                      className={`flex flex-col ${m.isFromPage ? 'items-end' : 'items-start'}`}
                    >
                      <div
                        className={`max-w-[78%] rounded-2xl px-4 py-2.5 text-sm leading-relaxed ${
                          m.isFromPage
                            ? 'bg-red-600 text-white rounded-br-sm'
                            : 'bg-slate-800 text-slate-100 border border-slate-700 rounded-bl-sm'
                        }`}
                      >
                        <p className="whitespace-pre-wrap break-words">{m.text}</p>
                      </div>
                      <span className="text-[10px] text-slate-400 mt-1 px-1">
                        {m.senderName} ·{' '}
                        {m.sentAt
                          ? new Date(m.sentAt).toLocaleString(undefined, {
                              month: 'short',
                              day: 'numeric',
                              hour: '2-digit',
                              minute: '2-digit',
                            })
                          : ''}
                      </span>
                    </div>
                  ))
                )}
                <div ref={endRef} />
              </div>

              {/* Composer */}
              <form
                onSubmit={handleSend}
                className="p-3.5 border-t border-slate-800 flex items-center gap-2"
              >
                <button
                  type="button"
                  onClick={handleAiDraft}
                  disabled={draftingAi}
                  title="Generate AI Smart Reply"
                  className="inline-flex items-center gap-1.5 bg-slate-800 hover:bg-slate-700 disabled:opacity-50 border border-slate-700 text-xs font-medium px-3 py-2.5 rounded-xl shrink-0"
                >
                  <Sparkles className="w-3.5 h-3.5 text-purple-400" />
                  <span className="hidden sm:inline">
                    {draftingAi ? 'Drafting...' : 'AI Reply'}
                  </span>
                </button>
                <input
                  type="text"
                  value={draft}
                  onChange={(e) => setDraft(e.target.value)}
                  placeholder={`Reply to ${activeConv.participantName}...`}
                  className="flex-1 bg-slate-950 border border-slate-700 rounded-xl px-3.5 py-2.5 text-xs focus:outline-none focus:border-red-500"
                />
                {draft.trim() && (
                  <button
                    type="button"
                    onClick={handleCopyDraft}
                    title="Copy reply text"
                    className="inline-flex items-center gap-1 bg-slate-800 hover:bg-slate-700 border border-slate-700 text-xs font-medium px-3 py-2.5 rounded-xl shrink-0"
                  >
                    {copiedDraft ? (
                      <Check className="w-3.5 h-3.5 text-emerald-400" />
                    ) : (
                      <Copy className="w-3.5 h-3.5" />
                    )}
                  </button>
                )}
                <button
                  type="submit"
                  disabled={sending || !draft.trim()}
                  className="inline-flex items-center gap-1.5 bg-red-600 hover:bg-red-500 disabled:opacity-50 text-white text-xs font-semibold px-4 py-2.5 rounded-xl shrink-0"
                >
                  <Send className="w-3.5 h-3.5" />
                  {sending ? 'Sending...' : 'Send'}
                </button>
              </form>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
