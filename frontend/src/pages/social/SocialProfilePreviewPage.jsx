import { useEffect, useState, useCallback } from 'react';
import { Link } from 'react-router-dom';
import { Monitor, Smartphone, Heart, MessageCircle, Eye } from 'lucide-react';
import { usePlatform } from '../../context/PlatformContext';
import { api } from '../../services/api';
import { DashboardSkeleton } from '../../components/ui/Skeleton';

export default function SocialProfilePreviewPage() {
  const { activePlatform, activeSocialAccountId } = usePlatform();
  const [loading, setLoading] = useState(true);
  const [data, setData] = useState(null);
  const [viewport, setViewport] = useState('desktop');

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.getPlatformOverview(activePlatform, activeSocialAccountId || undefined);
      setData(res);
    } finally {
      setLoading(false);
    }
  }, [activePlatform, activeSocialAccountId]);

  useEffect(() => {
    load();
  }, [load]);

  if (loading) return <DashboardSkeleton />;
  const acc = data?.activeAccount;
  const posts = data?.posts || [];
  if (!acc) {
    return (
      <div className="p-8 text-center text-sm text-slate-400">
        Connect a {activePlatform} account to preview its live profile grid.
      </div>
    );
  }

  return (
    <div className="w-full max-w-[1680px] mx-auto space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold">{activePlatform} Profile Preview</h2>
          <p className="text-xs text-slate-400">
            Live visual preview of {acc.accountName} ({acc.handle || activePlatform})
          </p>
        </div>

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
      </div>

      <div
        className={`mx-auto bg-slate-900 border border-slate-800 rounded-2xl p-6 space-y-6 ${
          viewport === 'mobile' ? 'max-w-[420px]' : 'w-full'
        }`}
      >
        {/* Profile Header */}
        <div className="flex items-center gap-5 border-b border-slate-800 pb-6">
          {acc.avatarUrl ? (
            <img
              src={acc.avatarUrl}
              alt={acc.accountName}
              referrerPolicy="no-referrer"
              className="w-20 h-20 rounded-full object-cover border-2 border-slate-700"
            />
          ) : (
            <div className="w-20 h-20 rounded-full bg-red-600 text-white flex items-center justify-center text-2xl font-bold">
              {acc.accountName?.[0] || 'S'}
            </div>
          )}
          <div className="space-y-1">
            <h3 className="text-xl font-bold">{acc.accountName}</h3>
            {acc.handle && <p className="text-xs text-slate-400">{acc.handle}</p>}
            <div className="flex items-center gap-4 text-xs pt-1">
              <span>
                <strong>{posts.length}</strong> posts
              </span>
              <span>
                <strong>{Number(acc.followerCount || 0).toLocaleString()}</strong> followers
              </span>
            </div>
          </div>
        </div>

        {/* 3-Col Instagram / TikTok Style Grid */}
        <div
          className={`grid gap-3 ${
            viewport === 'mobile' ? 'grid-cols-3' : 'grid-cols-2 sm:grid-cols-3'
          }`}
        >
          {posts.map((p) => (
            <Link
              key={p.id}
              to={`/social/posts/${p.id}`}
              className="group relative aspect-square rounded-xl overflow-hidden bg-slate-950 border border-slate-800 block"
            >
              {p.mediaUrl ? (
                <img
                  src={p.mediaUrl}
                  alt={p.caption || 'Post'}
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                />
              ) : (
                <div className="p-3 text-xs text-slate-300 line-clamp-5">{p.caption}</div>
              )}
              <div className="absolute inset-0 bg-black/0 group-hover:bg-black/55 transition-colors flex items-center justify-center gap-4 text-white text-xs font-bold opacity-0 group-hover:opacity-100">
                <span className="inline-flex items-center gap-1">
                  <Eye className="w-3.5 h-3.5" /> {Number(p.views || 0)}
                </span>
                <span className="inline-flex items-center gap-1">
                  <Heart className="w-3.5 h-3.5" /> {Number(p.likes || 0)}
                </span>
                <span className="inline-flex items-center gap-1">
                  <MessageCircle className="w-3.5 h-3.5" /> {Number(p.comments || 0)}
                </span>
              </div>
            </Link>
          ))}
        </div>
      </div>
    </div>
  );
}
