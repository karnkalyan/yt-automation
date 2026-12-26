import { useEffect, useState, useCallback } from 'react';
import { Link } from 'react-router-dom';
import { Sparkles, Send, CheckCircle2, MessageSquare, Mail, ExternalLink, Info } from 'lucide-react';
import { usePlatform } from '../../context/PlatformContext';
import { api } from '../../services/api';
import { DashboardSkeleton } from '../../components/ui/Skeleton';

export default function SocialCommentsPage() {
  const { activePlatform, activeSocialAccountId } = usePlatform();
  const [loading, setLoading] = useState(true);
  const [comments, setComments] = useState([]);
  const [filter, setFilter] = useState('all');
  const [drafts, setDrafts] = useState({});
  const [busyId, setBusyId] = useState(null);
  const [notice, setNotice] = useState('');

  const loadComments = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.getPlatformOverview(activePlatform, activeSocialAccountId || undefined);
      setComments(res.comments || []);
    } finally {
      setLoading(false);
    }
  }, [activePlatform, activeSocialAccountId]);

  useEffect(() => {
    loadComments();
    window.addEventListener('yt:synced', loadComments);
    return () => window.removeEventListener('yt:synced', loadComments);
  }, [loadComments]);

  const handleDraft = async (id) => {
    setBusyId(id);
    try {
      const res = await api.draftSocialCommentReply(id);
      setDrafts((p) => ({ ...p, [id]: res.draft }));
    } catch (err) {
      setNotice(`AI draft error: ${err.message}`);
    } finally {
      setBusyId(null);
    }
  };

  const handleReply = async (id) => {
    const text = (drafts[id] || '').trim();
    if (!text) return;
    setBusyId(id);
    setNotice('');
    try {
      await api.replySocialComment(id, text);
      setDrafts((p) => ({ ...p, [id]: '' }));
      setNotice('Reply posted live!');
      await loadComments();
    } catch (err) {
      setNotice(`Reply error: ${err.message}`);
    } finally {
      setBusyId(null);
    }
  };

  if (loading) return <DashboardSkeleton />;

  const visible = comments.filter((c) => {
    if (filter === 'unanswered') return !c.isReplied;
    if (filter === 'replied') return c.isReplied;
    return true;
  });

  return (
    <div className="w-full max-w-[1680px] mx-auto space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-2xl font-bold tracking-tight">{activePlatform} Comments &amp; Replies</h2>
          <p className="text-sm text-slate-400">
            AI-draft and post replies directly to your {activePlatform} audience
          </p>
        </div>

        <div className="flex items-center gap-2">
          <Link
            to="/messages"
            className="inline-flex items-center gap-1.5 bg-slate-800 hover:bg-slate-700 border border-slate-700 rounded-xl px-3.5 py-2 text-xs font-semibold"
          >
            <Mail className="w-3.5 h-3.5 text-red-400" />
            Open Direct Chats / DMs
          </Link>
          <select
            value={filter}
            onChange={(e) => setFilter(e.target.value)}
            className="bg-slate-900 border border-slate-800 rounded-xl px-3 py-2 text-xs font-medium"
          >
            <option value="all">All Comments ({comments.length})</option>
            <option value="unanswered">Unanswered</option>
            <option value="replied">Replied</option>
          </select>
        </div>
      </div>

      {activePlatform === 'TIKTOK' && (
        <div className="p-4 rounded-2xl bg-slate-900 border border-slate-800 flex flex-wrap items-center justify-between gap-3 text-xs">
          <div className="flex items-start gap-2.5 text-slate-300">
            <Info className="w-4 h-4 text-sky-400 shrink-0 mt-0.5" />
            <div>
              <p className="font-semibold text-slate-100">TikTok Open API v2 Note</p>
              <p className="text-slate-400 mt-0.5">
                TikTok&apos;s official Developer API returns comment counts per video but does not
                expose comment text or DM threads to third-party apps. Open TikTok Studio to reply
                to comments directly.
              </p>
            </div>
          </div>
          <a
            href="https://www.tiktok.com/tiktokstudio/comment"
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-1.5 bg-red-600 hover:bg-red-500 text-white font-semibold px-3.5 py-2 rounded-lg shrink-0"
          >
            TikTok Comment Studio <ExternalLink className="w-3.5 h-3.5" />
          </a>
        </div>
      )}

      {notice && (
        <div className="p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-xs text-emerald-300">
          {notice}
        </div>
      )}

      {visible.length === 0 ? (
        <div className="bg-slate-900 border border-slate-800 rounded-2xl p-10 text-center text-sm text-slate-400 flex flex-col items-center gap-2">
          <MessageSquare className="w-6 h-6 text-slate-500" />
          <p>No {filter === 'all' ? '' : filter} comments synced for {activePlatform} yet.</p>
          <p className="text-xs">Click Refresh in the top bar to sync latest comments.</p>
        </div>
      ) : (
        <div className="space-y-3">
          {visible.map((c) => (
            <div
              key={c.id}
              className="bg-slate-900 border border-slate-800 rounded-2xl p-5 space-y-3 text-xs"
            >
              <div className="flex items-center justify-between">
                <div>
                  <p className="font-semibold text-sm">{c.authorName}</p>
                  <p className="text-slate-400 line-clamp-1">
                    On: {c.socialPost?.caption?.slice(0, 70)}
                  </p>
                </div>
                {c.isReplied && (
                  <span className="inline-flex items-center gap-1 text-emerald-400 font-semibold">
                    <CheckCircle2 className="w-3.5 h-3.5" /> Replied
                  </span>
                )}
              </div>

              <p className="text-sm bg-slate-950/70 p-3.5 rounded-xl border border-slate-800">
                {c.text}
              </p>

              <div className="flex flex-col sm:flex-row gap-2">
                <input
                  type="text"
                  value={drafts[c.id] || ''}
                  onChange={(e) => setDrafts((p) => ({ ...p, [c.id]: e.target.value }))}
                  placeholder="Write a reply or click AI Draft..."
                  className="flex-1 bg-slate-950 border border-slate-700 rounded-xl px-3.5 py-2 text-xs"
                />
                <button
                  type="button"
                  onClick={() => handleDraft(c.id)}
                  disabled={busyId === c.id}
                  className="inline-flex items-center justify-center gap-1 bg-slate-800 hover:bg-slate-700 px-3.5 py-2 rounded-xl font-medium"
                >
                  <Sparkles className="w-3.5 h-3.5 text-purple-400" /> AI Draft
                </button>
                <button
                  type="button"
                  onClick={() => handleReply(c.id)}
                  disabled={busyId === c.id || !(drafts[c.id] || '').trim()}
                  className="inline-flex items-center justify-center gap-1 bg-red-600 hover:bg-red-500 disabled:opacity-50 text-white px-4 py-2 rounded-xl font-semibold"
                >
                  <Send className="w-3.5 h-3.5" /> Post Reply
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
