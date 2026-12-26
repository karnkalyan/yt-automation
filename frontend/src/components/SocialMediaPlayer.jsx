import { useState } from 'react';
import { Film, Image as ImageIcon, ExternalLink, AlertCircle } from 'lucide-react';

function isDirectVideoUrl(url) {
  if (!url) return false;
  return (
    /\.mp4(\?|$)/i.test(url) ||
    url.includes('fbcdn.net') ||
    url.includes('cdninstagram.com') ||
    url.startsWith('/uploads/')
  );
}

function getFallbackEmbedUrl(post) {
  if (!post) return null;
  if (post.platform === 'TIKTOK' && post.externalPostId) {
    return `https://www.tiktok.com/embed/v2/${post.externalPostId}`;
  }
  if (post.platform === 'FACEBOOK') {
    const href =
      post.permalink ||
      (post.externalPostId ? `https://www.facebook.com/watch/?v=${post.externalPostId}` : null);
    if (href) {
      return `https://www.facebook.com/plugins/video.php?href=${encodeURIComponent(
        href
      )}&show_text=false&autoplay=true`;
    }
  }
  if (post.platform === 'INSTAGRAM' && post.permalink) {
    const clean = post.permalink.replace(/\/?$/, '/');
    return `${clean}embed/`;
  }
  return null;
}

export default function SocialMediaPlayer({ post, autoPlay = false, className = '' }) {
  const [videoFailed, setVideoFailed] = useState(false);

  if (!post) return null;

  const isVideo = ['VIDEO', 'REEL', 'REELS'].includes(String(post.mediaType || '').toUpperCase());
  const externalLink =
    post.permalink ||
    (post.platform === 'FACEBOOK' && post.externalPostId
      ? `https://www.facebook.com/${post.externalPostId}`
      : post.platform === 'TIKTOK' && post.externalPostId
        ? `https://www.tiktok.com/video/${post.externalPostId}`
        : null);

  // 1. Direct native MP4 stream (Facebook Videos/Reels & Instagram Reels/Videos)
  if (isVideo && post.videoUrl && isDirectVideoUrl(post.videoUrl) && !videoFailed) {
    return (
      <div className={`relative bg-black rounded-xl overflow-hidden ${className}`}>
        <video
          key={post.videoUrl}
          src={post.videoUrl}
          poster={post.mediaUrl || undefined}
          controls
          autoPlay={autoPlay}
          playsInline
          className="w-full h-full max-h-[520px] object-contain"
          onError={() => setVideoFailed(true)}
        />
      </div>
    );
  }

  // 2. Official Platform Embed Iframe (TikTok v2 Embed / Facebook Video Plugin / Instagram Reel Embed)
  if (isVideo) {
    const embedUrl =
      post.videoUrl && post.videoUrl.includes('/embed')
        ? post.videoUrl
        : getFallbackEmbedUrl(post);

    if (embedUrl) {
      const isVertical = post.platform === 'TIKTOK' || post.mediaType === 'REEL';
      return (
        <div
          className={`relative bg-black rounded-xl overflow-hidden flex items-center justify-center ${
            isVertical ? 'min-h-[480px]' : 'aspect-video'
          } ${className}`}
        >
          <iframe
            key={embedUrl}
            src={embedUrl}
            title={post.caption?.slice(0, 60) || `${post.platform} Video`}
            className={`w-full ${isVertical ? 'h-[520px] max-w-[340px]' : 'h-full min-h-[320px]'}`}
            allow="autoplay; encrypted-media; fullscreen; picture-in-picture"
            allowFullScreen
            referrerPolicy="no-referrer-when-downgrade"
          />
        </div>
      );
    }

    return (
      <div
        className={`bg-slate-950 border border-slate-800 rounded-xl p-6 text-center space-y-2 ${className}`}
      >
        <AlertCircle className="w-7 h-7 mx-auto text-amber-400" />
        <p className="text-xs text-slate-300">
          Direct stream unavailable. Click Refresh in the header to sync fresh video links.
        </p>
        {externalLink && (
          <a
            href={externalLink}
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-1 text-xs bg-red-600 hover:bg-red-500 text-white px-3 py-1.5 rounded-lg font-semibold"
          >
            Watch on {post.platform} <ExternalLink className="w-3.5 h-3.5" />
          </a>
        )}
      </div>
    );
  }

  // 3. Photo / Image / Carousel Post
  if (post.mediaUrl) {
    return (
      <div className={`relative bg-slate-950 rounded-xl overflow-hidden ${className}`}>
        <img
          src={post.mediaUrl}
          alt={post.caption || 'Post media'}
          referrerPolicy="no-referrer"
          className="w-full h-full max-h-[520px] object-contain mx-auto"
        />
      </div>
    );
  }

  return (
    <div
      className={`bg-slate-950 border border-slate-800 rounded-xl p-8 text-center text-slate-400 space-y-1.5 ${className}`}
    >
      {isVideo ? (
        <Film className="w-8 h-8 mx-auto opacity-60" />
      ) : (
        <ImageIcon className="w-8 h-8 mx-auto opacity-60" />
      )}
      <p className="text-xs">Text / Media Post</p>
    </div>
  );
}
