import { clsx } from 'clsx';
import { twMerge } from 'tailwind-merge';

export function cn(...inputs) {
  return twMerge(clsx(inputs));
}

export const KASHTRIX_BRAND = {
  deep: '#09090b',
  surface: '#111114',
  accent: '#18181b',
  emerald: '#10b981',
};

export const PLATFORM_THEMES = {
  YOUTUBE: {
    id: 'YOUTUBE',
    label: 'YouTube',
    hex: '#dc2626',
    softBg: 'bg-red-500/10',
    border: 'border-red-500/25',
    text: 'text-red-500',
    pill: 'bg-red-500/10 text-red-400 border-red-500/25',
    solid: 'bg-red-600 text-white hover:bg-red-500',
  },
  FACEBOOK: {
    id: 'FACEBOOK',
    label: 'Facebook',
    hex: '#2563eb',
    softBg: 'bg-blue-500/10',
    border: 'border-blue-500/25',
    text: 'text-blue-500',
    pill: 'bg-blue-500/10 text-blue-400 border-blue-500/25',
    solid: 'bg-blue-600 text-white hover:bg-blue-500',
  },
  INSTAGRAM: {
    id: 'INSTAGRAM',
    label: 'Instagram',
    hex: '#db2777',
    softBg: 'bg-pink-500/10',
    border: 'border-pink-500/25',
    text: 'text-pink-500',
    pill: 'bg-pink-500/10 text-pink-400 border-pink-500/25',
    solid: 'bg-pink-600 text-white hover:bg-pink-500',
  },
  TIKTOK: {
    id: 'TIKTOK',
    label: 'TikTok',
    hex: '#0891b2',
    softBg: 'bg-cyan-500/10',
    border: 'border-cyan-500/25',
    text: 'text-cyan-400',
    pill: 'bg-cyan-500/10 text-cyan-400 border-cyan-500/25',
    solid: 'bg-zinc-900 text-white border border-zinc-700 hover:bg-zinc-800',
  },
};

export function getPlatformTheme(platform) {
  return PLATFORM_THEMES[String(platform || 'YOUTUBE').toUpperCase()] || PLATFORM_THEMES.YOUTUBE;
}

export function formatRelativeTime(ts) {
  if (!ts) return 'Never synced';
  const d = new Date(ts);
  if (Number.isNaN(d.getTime())) return 'Never synced';
  const diffSec = Math.max(0, Math.floor((Date.now() - d.getTime()) / 1000));
  if (diffSec < 60) return 'Just now';
  if (diffSec < 3600) return `${Math.floor(diffSec / 60)}m ago`;
  if (diffSec < 86400) return `${Math.floor(diffSec / 3600)}h ago`;
  return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' });
}
