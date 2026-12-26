import { useSearchParams } from 'react-router-dom';
import { Youtube, Sparkles, ShieldCheck, Activity, Terminal, Sun, Moon } from 'lucide-react';
import { getGoogleLoginUrl } from '../services/api';
import { useTheme } from '../context/ThemeContext';

export default function LoginPage() {
  const [params] = useSearchParams();
  const { theme, toggleTheme } = useTheme();
  const oauthError = params.get('error');

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 flex items-center justify-center p-6 relative">
      <button
        type="button"
        onClick={toggleTheme}
        className="absolute top-5 right-5 inline-flex items-center gap-1.5 bg-slate-900 border border-slate-800 px-3 py-2 rounded-xl text-xs font-medium"
      >
        {theme === 'dark' ? (
          <>
            <Sun className="w-4 h-4 text-amber-400" /> Light Mode
          </>
        ) : (
          <>
            <Moon className="w-4 h-4 text-sky-600" /> Dark Mode
          </>
        )}
      </button>
      <div className="max-w-4xl w-full grid md:grid-cols-2 gap-8 items-center">
        <div>
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-red-500/10 border border-red-500/30 text-red-400 text-xs font-medium mb-4">
            <Sparkles className="w-3.5 h-3.5" />
            Kashtrix - YT Automation + MCP Server
          </div>
          <h1 className="text-4xl font-bold tracking-tight mb-4">
            Fix Stuck YouTube Videos & Automate Your Channel
          </h1>
          <p className="text-slate-400 text-sm leading-relaxed mb-6">
            Connect your YouTube channel securely via Google OAuth 2.0. Automatically pull
            Analytics v2 retention curves, run our CTR × APV Diagnostic Matrix, generate Gemini AI
            titles & thumbnail concepts, and apply fixes in 1 click.
          </p>

          <div className="space-y-3 text-sm text-slate-300">
            <div className="flex items-center gap-3">
              <Activity className="w-4 h-4 text-amber-400 shrink-0" />
              <span>CTR × APV Diagnostic Engine + SEO Keyword Audit</span>
            </div>
            <div className="flex items-center gap-3">
              <Sparkles className="w-4 h-4 text-purple-400 shrink-0" />
              <span>Gemini AI Title, Description, 15 Tags & Thumbnail Prompts</span>
            </div>
            <div className="flex items-center gap-3">
              <Terminal className="w-4 h-4 text-emerald-400 shrink-0" />
              <span>Built-in Multi-User MCP Server (X-MCP-API-Key)</span>
            </div>
            <div className="flex items-center gap-3">
              <ShieldCheck className="w-4 h-4 text-sky-400 shrink-0" />
              <span>AES-256-GCM Encrypted OAuth Tokens & Auto-Refresh</span>
            </div>
          </div>
        </div>

        <div className="bg-slate-900 border border-slate-800 rounded-2xl p-8 shadow-2xl">
          <div className="w-12 h-12 rounded-2xl bg-red-600 flex items-center justify-center mb-5 shadow-lg shadow-red-600/30">
            <Youtube className="w-6 h-6 text-white" />
          </div>
          <h2 className="text-xl font-bold mb-2">Sign in with YouTube</h2>
          <p className="text-sm text-slate-400 mb-6">
            Grant offline access to YouTube Data API v3 & Analytics API v2 to unlock full
            automation.
          </p>

          {oauthError && (
            <div className="mb-4 p-3 rounded-lg bg-rose-500/10 border border-rose-500/30 text-rose-300 text-xs">
              Google OAuth error: {oauthError}
            </div>
          )}

          <a
            href={getGoogleLoginUrl()}
            className="w-full flex items-center justify-center gap-3 bg-red-600 hover:bg-red-500 text-white font-semibold py-3 px-4 rounded-xl transition-colors shadow-lg shadow-red-600/20"
          >
            <Youtube className="w-5 h-5" />
            Login with YouTube (Google OAuth 2.0)
          </a>

          <p className="text-[11px] text-slate-500 mt-5 leading-relaxed">
            Scopes requested: youtube, youtube.upload, youtube.force-ssl, yt-analytics.readonly,
            openid, email, profile. Tokens are encrypted at rest with AES-256-GCM.
          </p>
        </div>
      </div>
    </div>
  );
}
