import { useState, useEffect } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import {
  Youtube,
  ShieldCheck,
  Activity,
  Sun,
  Moon,
  Mail,
  Lock,
  LogIn,
  Loader2,
  Eye,
  EyeOff,
  ShieldAlert,
  Clapperboard,
  Layers,
  Sparkles,
  Zap,
} from 'lucide-react';
import { api, getGoogleLoginUrl, setAuthToken } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';

function KashtrixLogoCard() {
  return (
    <div
      className="inline-flex items-center gap-3.5 rounded-2xl px-5 py-3 shadow-xl mb-7"
      style={{ backgroundColor: '#ffffff' }}
    >
      <svg width="42" height="32" viewBox="0 0 42 32" fill="none" xmlns="http://www.w3.org/2000/svg">
        <path
          d="M2 8C10 8 13 24 21 24C29 24 32 8 40 8"
          stroke="#6d28d9"
          strokeWidth="2.4"
          strokeLinecap="round"
        />
        <path
          d="M2 24C10 24 13 8 21 8C29 8 32 24 40 24"
          stroke="#ec4899"
          strokeWidth="2.4"
          strokeLinecap="round"
        />
        <circle cx="21" cy="16" r="5" fill="#3b0764" />
        <polygon points="19.5,13.5 19.5,18.5 23.8,16" fill="#ffffff" />
      </svg>
      <div className="leading-none">
        <div
          className="text-base font-extrabold tracking-[0.22em]"
          style={{ color: '#1e1b4b' }}
        >
          KASHTRIX
        </div>
        <div
          className="text-[10px] font-semibold tracking-[0.28em] mt-1"
          style={{ color: '#6b7280' }}
        >
          GROWTH STUDIO
        </div>
      </div>
    </div>
  );
}

export default function LoginPage() {
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const { user, refreshUser } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const oauthError = params.get('error');

  const [googleEnabled, setGoogleEnabled] = useState(false);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [notVerified, setNotVerified] = useState(false);

  useEffect(() => {
    if (user) {
      navigate('/', { replace: true });
    }
  }, [user, navigate]);

  useEffect(() => {
    api
      .getAuthSetupStatus()
      .then((res) => {
        setGoogleEnabled(Boolean(res?.googleOAuthConfigured));
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    if (oauthError && /not verified/i.test(oauthError)) {
      setNotVerified(true);
    }
  }, [oauthError]);

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');
    setNotVerified(false);
    setSubmitting(true);
    try {
      const res = await api.loginWithEmail({ email, password });
      if (res?.token) {
        setAuthToken(res.token);
        await refreshUser();
        navigate('/', { replace: true });
      }
    } catch (err) {
      const msg = err.message || 'Sign in failed.';
      setError(msg);
      if (/not verified|admin/i.test(msg)) {
        setNotVerified(true);
      }
    } finally {
      setSubmitting(false);
    }
  }

  const isDark = theme === 'dark';

  const featureCards = [
    {
      icon: Activity,
      label: 'AI DIAGNOSTICS',
      value: 'CTR × Retention & SEO',
    },
    {
      icon: Clapperboard,
      label: 'MOTION STUDIO',
      value: 'HyperFrames & FFmpeg 4K',
    },
    {
      icon: Layers,
      label: 'OMNI-CHANNEL',
      value: 'YouTube, Meta & TikTok',
    },
    {
      icon: ShieldCheck,
      label: 'ADMIN CONTROL',
      value: 'Verified Access & Vault',
    },
  ];

  return (
    <div className="min-h-screen w-full grid lg:grid-cols-2 relative">
      {/* Theme Toggle */}
      <button
        type="button"
        onClick={toggleTheme}
        className={`fixed top-5 right-5 z-30 inline-flex items-center gap-1.5 border px-3 py-1.5 rounded-full text-xs font-semibold transition-all cursor-pointer ${
          isDark
            ? 'bg-slate-900 border-slate-700 text-slate-200 hover:bg-slate-800'
            : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50 shadow-sm'
        }`}
      >
        {isDark ? (
          <>
            <Sun className="w-3.5 h-3.5 text-amber-400" /> Light
          </>
        ) : (
          <>
            <Moon className="w-3.5 h-3.5 text-purple-700" /> Dark
          </>
        )}
      </button>

      {/* LEFT 50% — Deep Violet Enterprise Gradient Panel */}
      <div
        className="relative flex flex-col justify-center px-8 py-12 sm:px-14 lg:px-16 overflow-hidden"
        style={{
          background:
            'radial-gradient(circle at 18% 18%, #4c1d95 0%, #2e1065 38%, #1a0736 78%, #110424 100%)',
        }}
      >
        <div
          className="pointer-events-none absolute -bottom-32 -right-24 w-96 h-96 rounded-full blur-3xl opacity-30"
          style={{ background: '#7e22ce' }}
        />

        <div className="relative z-10 max-w-lg mx-auto w-full">
          <KashtrixLogoCard />

          <div>
            <div
              className="inline-flex items-center gap-2 px-3 py-1 rounded-full text-[11px] font-medium mb-4"
              style={{
                backgroundColor: 'rgba(255, 255, 255, 0.08)',
                border: '1px solid rgba(255, 255, 255, 0.12)',
                color: '#e9d5ff',
              }}
            >
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" />
              Enterprise Creator &amp; Automation Plane
            </div>
          </div>

          <h1
            className="text-3xl sm:text-4xl font-bold tracking-tight leading-tight mb-4"
            style={{ color: '#ffffff' }}
          >
            Creator Growth · Motion · Automation
          </h1>

          <p
            className="text-sm leading-relaxed mb-8"
            style={{ color: 'rgba(233, 213, 255, 0.78)' }}
          >
            Enterprise-grade YouTube, Facebook, Instagram &amp; TikTok analytics, AI video
            production, and scheduled publishing control plane.
          </p>

          {/* 2x2 Feature Cards matching reference */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            {featureCards.map((card) => {
              const Icon = card.icon;
              return (
                <div
                  key={card.label}
                  className="rounded-xl p-4 flex items-center gap-3.5"
                  style={{
                    backgroundColor: 'rgba(255, 255, 255, 0.05)',
                    border: '1px solid rgba(255, 255, 255, 0.11)',
                  }}
                >
                  <div
                    className="w-9 h-9 rounded-lg flex items-center justify-center shrink-0"
                    style={{
                      backgroundColor: 'rgba(255, 255, 255, 0.08)',
                      border: '1px solid rgba(255, 255, 255, 0.12)',
                    }}
                  >
                    <Icon className="w-4 h-4" style={{ color: '#d8b4fe' }} />
                  </div>
                  <div className="min-w-0">
                    <div
                      className="text-[10px] font-bold tracking-wider uppercase"
                      style={{ color: 'rgba(216, 180, 254, 0.72)' }}
                    >
                      {card.label}
                    </div>
                    <div
                      className="text-xs font-semibold truncate mt-0.5"
                      style={{ color: '#ffffff' }}
                    >
                      {card.value}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* RIGHT 50% — Clean White / Dark Sign-In Panel */}
      <div
        className="flex flex-col justify-center items-center px-6 py-12 sm:px-12"
        style={{ backgroundColor: isDark ? '#090d16' : '#ffffff' }}
      >
        <div className="w-full max-w-sm">
          <div
            className="inline-flex items-center gap-2 px-3 py-1 rounded-full text-[11px] font-semibold mb-4"
            style={{
              backgroundColor: isDark ? 'rgba(139, 92, 246, 0.16)' : '#f3e8ff',
              color: isDark ? '#d8b4fe' : '#6b21a8',
            }}
          >
            <span className="w-1.5 h-1.5 rounded-full bg-purple-500" />
            Growth Studio Control Plane
          </div>

          <h2
            className="text-2xl font-bold tracking-tight mb-1"
            style={{ color: isDark ? '#f8fafc' : '#0f172a' }}
          >
            Welcome back
          </h2>
          <p
            className="text-xs mb-6"
            style={{ color: isDark ? '#94a3b8' : '#64748b' }}
          >
            Sign in to KASHTRIX Growth Studio operations console
          </p>

          {notVerified && (
            <div
              className="mb-5 p-3.5 rounded-xl text-xs flex items-start gap-2.5"
              style={{
                backgroundColor: isDark ? 'rgba(245, 158, 11, 0.12)' : '#fffbeb',
                border: '1px solid rgba(245, 158, 11, 0.4)',
                color: isDark ? '#fcd34d' : '#b45309',
              }}
            >
              <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5" />
              <div>
                <div className="font-bold">Not Verified User</div>
                <div className="mt-0.5 opacity-90">
                  Only admin-verified users can access this console. Please wait for Administrator
                  verification.
                </div>
              </div>
            </div>
          )}

          {!notVerified && (error || oauthError) && (
            <div
              className="mb-5 p-3.5 rounded-xl text-xs"
              style={{
                backgroundColor: isDark ? 'rgba(239, 68, 68, 0.12)' : '#fef2f2',
                border: '1px solid rgba(239, 68, 68, 0.35)',
                color: isDark ? '#fca5a5' : '#b91c1c',
              }}
            >
              {error || `Authentication error: ${oauthError}`}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label
                className="block text-xs font-semibold mb-1.5"
                style={{ color: isDark ? '#cbd5e1' : '#334155' }}
              >
                Email
              </label>
              <div className="relative">
                <Mail className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="Enter your email"
                  required
                  className="w-full pl-10 pr-4 py-2.5 rounded-xl border text-sm outline-none transition-all focus:ring-2 focus:ring-purple-600/30"
                  style={{
                    backgroundColor: isDark ? '#111827' : '#ffffff',
                    borderColor: isDark ? '#1f2937' : '#e2e8f0',
                    color: isDark ? '#f8fafc' : '#0f172a',
                  }}
                />
              </div>
            </div>

            <div>
              <label
                className="block text-xs font-semibold mb-1.5"
                style={{ color: isDark ? '#cbd5e1' : '#334155' }}
              >
                Password
              </label>
              <div className="relative">
                <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type={showPassword ? 'text' : 'password'}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Enter your password"
                  minLength={6}
                  required
                  className="w-full pl-10 pr-10 py-2.5 rounded-xl border text-sm outline-none transition-all focus:ring-2 focus:ring-purple-600/30"
                  style={{
                    backgroundColor: isDark ? '#111827' : '#ffffff',
                    borderColor: isDark ? '#1f2937' : '#e2e8f0',
                    color: isDark ? '#f8fafc' : '#0f172a',
                  }}
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((v) => !v)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 cursor-pointer"
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="w-full flex items-center justify-center gap-2 font-semibold py-2.5 px-4 rounded-xl text-sm transition-all shadow-md cursor-pointer disabled:opacity-60"
              style={{
                backgroundColor: '#3b0d54',
                color: '#ffffff',
              }}
            >
              {submitting ? (
                <Loader2 className="w-4 h-4 animate-spin" style={{ color: '#ffffff' }} />
              ) : (
                <>
                  <LogIn className="w-4 h-4" style={{ color: '#ffffff' }} />
                  <span style={{ color: '#ffffff' }}>Sign In to Console</span>
                </>
              )}
            </button>
          </form>

          {googleEnabled && (
            <>
              <div className="my-4 flex items-center gap-3">
                <div
                  className="h-px flex-1"
                  style={{ backgroundColor: isDark ? '#1f2937' : '#e2e8f0' }}
                />
                <span className="text-[10px] uppercase tracking-wider text-slate-400 font-semibold">
                  Or
                </span>
                <div
                  className="h-px flex-1"
                  style={{ backgroundColor: isDark ? '#1f2937' : '#e2e8f0' }}
                />
              </div>

              <a
                href={getGoogleLoginUrl()}
                className="w-full flex items-center justify-center gap-2 border font-semibold py-2.5 px-4 rounded-xl text-xs transition-colors"
                style={{
                  backgroundColor: isDark ? '#111827' : '#f8fafc',
                  borderColor: isDark ? '#1f2937' : '#e2e8f0',
                  color: isDark ? '#e2e8f0' : '#1e293b',
                }}
              >
                <Youtube className="w-4 h-4 text-red-500" />
                Sign in with Verified Google Account
              </a>
            </>
          )}

          {/* Bottom Status Chips matching reference */}
          <div className="mt-6 flex flex-wrap items-center justify-center gap-2">
            <span
              className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border text-[11px] font-medium"
              style={{
                borderColor: isDark ? '#1f2937' : '#e2e8f0',
                color: isDark ? '#cbd5e1' : '#475569',
                backgroundColor: isDark ? '#111827' : '#f8fafc',
              }}
            >
              <Sparkles className="w-3 h-3 text-rose-500" /> AI Studio
            </span>
            <span
              className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border text-[11px] font-medium"
              style={{
                borderColor: isDark ? '#1f2937' : '#e2e8f0',
                color: isDark ? '#cbd5e1' : '#475569',
                backgroundColor: isDark ? '#111827' : '#f8fafc',
              }}
            >
              <Zap className="w-3 h-3 text-purple-500" /> Omni-Channel
            </span>
            <span
              className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border text-[11px] font-medium"
              style={{
                borderColor: isDark ? '#1f2937' : '#e2e8f0',
                color: isDark ? '#cbd5e1' : '#475569',
                backgroundColor: isDark ? '#111827' : '#f8fafc',
              }}
            >
              <ShieldCheck className="w-3 h-3 text-emerald-500" /> Verified Only
            </span>
          </div>

          <div
            className="mt-3 flex items-center justify-center gap-3 text-[11px]"
            style={{ color: '#94a3b8' }}
          >
            <span className="inline-flex items-center gap-1">
              <Lock className="w-3 h-3" /> Encrypted Operator Session
            </span>
            <span>·</span>
            <Link to="/privacy" className="hover:underline" style={{ color: '#94a3b8' }}>
              Privacy Policy
            </Link>
            <span>·</span>
            <Link to="/terms" className="hover:underline" style={{ color: '#94a3b8' }}>
              Terms
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
