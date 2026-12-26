import { useState, useEffect } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import {
  Youtube,
  Sparkles,
  ShieldCheck,
  Activity,
  Terminal,
  Sun,
  Moon,
  Mail,
  Lock,
  User,
  LogIn,
  UserPlus,
  Loader2,
  Eye,
  EyeOff,
  CheckCircle2,
  Layers,
} from 'lucide-react';
import { api, getGoogleLoginUrl, setAuthToken } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';

export default function LoginPage() {
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const { user, refreshUser } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const oauthError = params.get('error');

  const [mode, setMode] = useState('login'); // 'login' | 'register'
  const [setupStatus, setSetupStatus] = useState({ hasUsers: true, googleOAuthConfigured: false });
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (user) {
      navigate('/', { replace: true });
    }
  }, [user, navigate]);

  useEffect(() => {
    api
      .getAuthSetupStatus()
      .then((res) => {
        setSetupStatus(res);
        if (res && res.hasUsers === false) {
          setMode('register');
        }
      })
      .catch(() => {});
  }, []);

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      const res =
        mode === 'register'
          ? await api.registerWithEmail({ name, email, password })
          : await api.loginWithEmail({ email, password });

      if (res?.token) {
        setAuthToken(res.token);
        await refreshUser();
        navigate('/', { replace: true });
      }
    } catch (err) {
      setError(err.message || 'Authentication failed.');
    } finally {
      setSubmitting(false);
    }
  }

  const isDark = theme === 'dark';

  return (
    <div
      className={`min-h-screen flex items-center justify-center p-6 relative transition-colors ${
        isDark ? 'bg-slate-950 text-slate-100' : 'bg-slate-100 text-slate-900'
      }`}
    >
      <button
        type="button"
        onClick={toggleTheme}
        className={`absolute top-5 right-5 inline-flex items-center gap-1.5 border px-3 py-2 rounded-xl text-xs font-medium cursor-pointer transition-colors ${
          isDark
            ? 'bg-slate-900 border-slate-800 text-slate-200 hover:bg-slate-800'
            : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50 shadow-sm'
        }`}
      >
        {isDark ? (
          <>
            <Sun className="w-4 h-4 text-amber-400" /> Light Mode
          </>
        ) : (
          <>
            <Moon className="w-4 h-4 text-indigo-600" /> Dark Mode
          </>
        )}
      </button>

      <div className="max-w-5xl w-full grid md:grid-cols-2 gap-10 items-center">
        <div>
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-indigo-500/10 border border-indigo-500/30 text-indigo-500 text-xs font-semibold mb-4">
            <Sparkles className="w-3.5 h-3.5" />
            Kashtrix · Omni-Channel Automation Studio
          </div>
          <h1 className="text-4xl font-bold tracking-tight mb-4 leading-tight">
            One Studio for YouTube, Facebook, Instagram & TikTok
          </h1>
          <p className={`text-sm leading-relaxed mb-6 ${isDark ? 'text-slate-400' : 'text-slate-600'}`}>
            Sign in to your Kashtrix workspace first, then connect YouTube, Facebook, Instagram,
            and TikTok anytime from your Admin & Integrations Panel — with full control over OAuth
            credentials, AI diagnostics, video editing, and scheduled publishing.
          </p>

          <div className={`space-y-3 text-sm ${isDark ? 'text-slate-300' : 'text-slate-700'}`}>
            <div className="flex items-center gap-3">
              <Layers className="w-4 h-4 text-indigo-500 shrink-0" />
              <span>Connect YouTube, Facebook, Instagram & TikTok after login</span>
            </div>
            <div className="flex items-center gap-3">
              <Activity className="w-4 h-4 text-amber-500 shrink-0" />
              <span>CTR × APV Diagnostic Engine + YT Skills Channel Auditor</span>
            </div>
            <div className="flex items-center gap-3">
              <Sparkles className="w-4 h-4 text-purple-500 shrink-0" />
              <span>AI Motion Studio, Multi-Track Video Editor & Script Lab</span>
            </div>
            <div className="flex items-center gap-3">
              <Terminal className="w-4 h-4 text-emerald-500 shrink-0" />
              <span>Dynamic Admin Integration Settings + Built-in MCP Server</span>
            </div>
            <div className="flex items-center gap-3">
              <ShieldCheck className="w-4 h-4 text-sky-500 shrink-0" />
              <span>AES-256-GCM Encrypted Credentials & OAuth Auto-Refresh</span>
            </div>
          </div>
        </div>

        <div
          className={`border rounded-2xl p-7 shadow-2xl ${
            isDark ? 'bg-slate-900 border-slate-800' : 'bg-white border-slate-200'
          }`}
        >
          {/* Mode Tabs */}
          <div
            className={`grid grid-cols-2 gap-1 p-1 rounded-xl mb-6 ${
              isDark ? 'bg-slate-950 border border-slate-800' : 'bg-slate-100 border border-slate-200'
            }`}
          >
            <button
              type="button"
              onClick={() => {
                setMode('login');
                setError('');
              }}
              className={`flex items-center justify-center gap-2 py-2.5 text-xs font-semibold rounded-lg transition-all cursor-pointer ${
                mode === 'login'
                  ? 'bg-indigo-600 text-white shadow'
                  : isDark
                    ? 'text-slate-400 hover:text-slate-200'
                    : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <LogIn className="w-3.5 h-3.5" /> Sign In
            </button>
            <button
              type="button"
              onClick={() => {
                setMode('register');
                setError('');
              }}
              className={`flex items-center justify-center gap-2 py-2.5 text-xs font-semibold rounded-lg transition-all cursor-pointer ${
                mode === 'register'
                  ? 'bg-indigo-600 text-white shadow'
                  : isDark
                    ? 'text-slate-400 hover:text-slate-200'
                    : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <UserPlus className="w-3.5 h-3.5" /> Create Account
            </button>
          </div>

          <h2 className="text-xl font-bold mb-1">
            {mode === 'register'
              ? setupStatus.hasUsers === false
                ? 'Create Admin Account'
                : 'Create Your Account'
              : 'Welcome Back'}
          </h2>
          <p className={`text-xs mb-5 ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>
            {mode === 'register'
              ? setupStatus.hasUsers === false
                ? 'First account automatically receives Admin privileges to manage all platform integrations.'
                : 'Sign up with email & password, then link YouTube, Facebook, Instagram, or TikTok inside.'
              : 'Sign in with your email and password to access your Kashtrix workspace.'}
          </p>

          {setupStatus.hasUsers === false && mode === 'register' && (
            <div className="mb-4 p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-500 text-xs flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              Fresh setup detected — this account will be created as workspace Administrator.
            </div>
          )}

          {(error || oauthError) && (
            <div className="mb-4 p-3 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-400 text-xs">
              {error || `OAuth error: ${oauthError}`}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            {mode === 'register' && (
              <div>
                <label className={`block text-xs font-semibold mb-1.5 ${isDark ? 'text-slate-300' : 'text-slate-700'}`}>
                  Full Name
                </label>
                <div className="relative">
                  <User className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Kalyan Karn"
                    required
                    className={`w-full pl-10 pr-3.5 py-2.5 rounded-xl border text-sm outline-none focus:ring-2 focus:ring-indigo-500/40 ${
                      isDark
                        ? 'bg-slate-950 border-slate-700 text-slate-100 placeholder:text-slate-500'
                        : 'bg-slate-50 border-slate-300 text-slate-900 placeholder:text-slate-400'
                    }`}
                  />
                </div>
              </div>
            )}

            <div>
              <label className={`block text-xs font-semibold mb-1.5 ${isDark ? 'text-slate-300' : 'text-slate-700'}`}>
                Email Address
              </label>
              <div className="relative">
                <Mail className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="admin@yourdomain.com"
                  required
                  className={`w-full pl-10 pr-3.5 py-2.5 rounded-xl border text-sm outline-none focus:ring-2 focus:ring-indigo-500/40 ${
                    isDark
                      ? 'bg-slate-950 border-slate-700 text-slate-100 placeholder:text-slate-500'
                      : 'bg-slate-50 border-slate-300 text-slate-900 placeholder:text-slate-400'
                  }`}
                />
              </div>
            </div>

            <div>
              <label className={`block text-xs font-semibold mb-1.5 ${isDark ? 'text-slate-300' : 'text-slate-700'}`}>
                Password
              </label>
              <div className="relative">
                <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type={showPassword ? 'text' : 'password'}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder={mode === 'register' ? 'Minimum 6 characters' : 'Enter your password'}
                  minLength={6}
                  required
                  className={`w-full pl-10 pr-10 py-2.5 rounded-xl border text-sm outline-none focus:ring-2 focus:ring-indigo-500/40 ${
                    isDark
                      ? 'bg-slate-950 border-slate-700 text-slate-100 placeholder:text-slate-500'
                      : 'bg-slate-50 border-slate-300 text-slate-900 placeholder:text-slate-400'
                  }`}
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((v) => !v)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-200 cursor-pointer"
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="w-full flex items-center justify-center gap-2 bg-indigo-600 hover:bg-indigo-500 disabled:opacity-60 text-white font-semibold py-3 px-4 rounded-xl transition-colors shadow-lg shadow-indigo-600/25 cursor-pointer"
            >
              {submitting ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : mode === 'register' ? (
                <UserPlus className="w-4 h-4" />
              ) : (
                <LogIn className="w-4 h-4" />
              )}
              {submitting
                ? 'Please wait...'
                : mode === 'register'
                  ? 'Create Account & Enter Studio'
                  : 'Sign In to Studio'}
            </button>
          </form>

          {setupStatus.googleOAuthConfigured && (
            <>
              <div className="my-5 flex items-center gap-3">
                <div className={`h-px flex-1 ${isDark ? 'bg-slate-800' : 'bg-slate-200'}`} />
                <span className="text-[11px] uppercase tracking-wider text-slate-500 font-medium">
                  Or quick sign in
                </span>
                <div className={`h-px flex-1 ${isDark ? 'bg-slate-800' : 'bg-slate-200'}`} />
              </div>

              <a
                href={getGoogleLoginUrl()}
                className={`w-full flex items-center justify-center gap-2.5 border font-semibold py-2.5 px-4 rounded-xl text-xs transition-colors ${
                  isDark
                    ? 'bg-slate-950 border-slate-700 hover:bg-slate-800 text-slate-200'
                    : 'bg-slate-50 border-slate-300 hover:bg-slate-100 text-slate-800'
                }`}
              >
                <Youtube className="w-4 h-4 text-red-500" />
                Continue with Google / YouTube
              </a>
            </>
          )}

          <p className="text-[11px] text-slate-500 mt-5 leading-relaxed">
            After signing in, connect YouTube, Facebook, Instagram, and TikTok or customize API
            credentials anytime inside <strong>Admin &amp; Integrations</strong>.
          </p>
        </div>
      </div>
    </div>
  );
}
