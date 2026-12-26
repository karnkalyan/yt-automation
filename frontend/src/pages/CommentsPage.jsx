import { useEffect, useState, useCallback } from 'react';
import { Sparkles, Send, CheckCircle2 } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { api } from '../services/api';

export default function CommentsPage() {
  const { activeAccountId } = useAuth();
  const [comments, setComments] = useState([]);
  const [filterReplied, setFilterReplied] = useState('false');
  const [loading, setLoading] = useState(true);
  const [replyDrafts, setReplyDrafts] = useState({});
  const [busyId, setBusyId] = useState(null);
  const [statusMsg, setStatusMsg] = useState('');

  const loadComments = useCallback(async () => {
    if (!activeAccountId) {
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const res = await api.listComments({
        accountId: activeAccountId,
        isReplied: filterReplied === 'all' ? undefined : filterReplied,
      });
      setComments(res.comments || []);
    } catch (err) {
      setStatusMsg(`Error: ${err.message}`);
    } finally {
      setLoading(false);
    }
  }, [activeAccountId, filterReplied]);

  useEffect(() => {
    loadComments();
    window.addEventListener('yt:synced', loadComments);
    return () => window.removeEventListener('yt:synced', loadComments);
  }, [loadComments]);

  const handleAiDraft = async (commentId) => {
    setBusyId(commentId);
    try {
      const res = await api.draftAiReply(commentId);
      setReplyDrafts((prev) => ({ ...prev, [commentId]: res.draft }));
    } catch (err) {
      setStatusMsg(`AI draft error: ${err.message}`);
    } finally {
      setBusyId(null);
    }
  };

  const handleSendReply = async (commentId) => {
    const text = (replyDrafts[commentId] || '').trim();
    if (!text) return;
    setBusyId(commentId);
    setStatusMsg('');
    try {
      await api.replyToComment(commentId, text);
      setReplyDrafts((prev) => ({ ...prev, [commentId]: '' }));
      setStatusMsg('Reply published live to YouTube.');
      await loadComments();
    } catch (err) {
      setStatusMsg(`Reply failed: ${err.message}`);
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="w-full max-w-[1680px] mx-auto space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold tracking-tight">Comments & AI Auto-Reply Inbox</h2>
          <p className="text-sm text-slate-400">
            Draft replies with Gemini AI and post directly to YouTube comments
          </p>
        </div>

        <select
          value={filterReplied}
          onChange={(e) => setFilterReplied(e.target.value)}
          className="bg-slate-900 border border-slate-800 rounded-xl px-3.5 py-2 text-sm text-slate-200"
        >
          <option value="false">Unanswered Comments</option>
          <option value="true">Replied Comments</option>
          <option value="all">All Comments</option>
        </select>
      </div>

      {statusMsg && (
        <div className="p-3 rounded-xl bg-slate-900 border border-slate-700 text-xs text-emerald-300">
          {statusMsg}
        </div>
      )}

      {loading ? (
        <p className="text-sm text-slate-400">Loading comments...</p>
      ) : comments.length === 0 ? (
        <div className="bg-slate-900 border border-slate-800 rounded-2xl p-8 text-center text-sm text-slate-400">
          No comments match this filter.
        </div>
      ) : (
        <div className="space-y-4">
          {comments.map((c) => (
            <div
              key={c.id}
              className="bg-slate-900 border border-slate-800 rounded-2xl p-5 space-y-3"
            >
              <div className="flex items-start justify-between gap-4">
                <div className="flex items-center gap-3">
                  {c.authorAvatar ? (
                    <img
                      src={c.authorAvatar}
                      alt={c.authorName}
                      className="w-9 h-9 rounded-full border border-slate-700"
                    />
                  ) : (
                    <div className="w-9 h-9 rounded-full bg-slate-800 flex items-center justify-center text-xs font-bold">
                      {c.authorName[0]}
                    </div>
                  )}
                  <div>
                    <p className="text-sm font-semibold">{c.authorName}</p>
                    <p className="text-xs text-slate-400">
                      On: <span className="text-slate-300">{c.video?.title}</span> ·{' '}
                      {c.publishedAt ? new Date(c.publishedAt).toLocaleString() : ''}
                    </p>
                  </div>
                </div>
                {c.isReplied && (
                  <span className="inline-flex items-center gap-1 text-xs text-emerald-300 bg-emerald-500/10 border border-emerald-500/20 px-2.5 py-0.5 rounded-full">
                    <CheckCircle2 className="w-3.5 h-3.5" /> Replied
                  </span>
                )}
              </div>

              <p className="text-sm text-slate-200 bg-slate-950/60 p-3.5 rounded-xl border border-slate-800">
                {c.text}
              </p>

              <div className="flex flex-col sm:flex-row gap-2">
                <input
                  type="text"
                  value={replyDrafts[c.id] || ''}
                  onChange={(e) =>
                    setReplyDrafts((prev) => ({ ...prev, [c.id]: e.target.value }))
                  }
                  placeholder="Write a reply or generate one with Gemini AI..."
                  className="flex-1 bg-slate-950 border border-slate-700 rounded-xl px-3.5 py-2 text-sm"
                />
                <button
                  onClick={() => handleAiDraft(c.id)}
                  disabled={busyId === c.id}
                  className="inline-flex items-center justify-center gap-1.5 bg-purple-600/20 hover:bg-purple-600/30 border border-purple-500/30 text-purple-300 text-xs font-medium px-3.5 py-2 rounded-xl"
                >
                  <Sparkles className="w-3.5 h-3.5" />
                  AI Draft
                </button>
                <button
                  onClick={() => handleSendReply(c.id)}
                  disabled={busyId === c.id || !(replyDrafts[c.id] || '').trim()}
                  className="inline-flex items-center justify-center gap-1.5 bg-red-600 hover:bg-red-500 disabled:opacity-50 text-white text-xs font-semibold px-4 py-2 rounded-xl"
                >
                  <Send className="w-3.5 h-3.5" />
                  Post Reply
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
