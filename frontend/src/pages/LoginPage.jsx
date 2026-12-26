import { useState, useEffect } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import {
  Youtube,
  Sparkles,
  ShieldCheck,
  Activity,
  Sun,
  Moon,
  Mail,
  Lock,
  ArrowRight,
  Loader2,
  Eye,
  EyeOff,
  ShieldAlert,
  Clapperboard,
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

  return (
    <div
      className={`min-h-screen relative overflow-hidden flex items-center justify-center p-4 sm:p-8 transition-colors ${
        isDark ? 'bg-[#07090f] text-slate-100' : 'bg-[#f4f6fb] text-slate-900'
      }`}
    >
      {/* Ambient Background Glows */}
      <div className="pointer-events-none absolute -top-40 -left-40 w-[520px] h-[520px] rounded-full bg-indigo-600/20 blur-[130px]" />
      <div className="pointer-events-none absolute -bottom-40 -right-32 w-[480px] h-[480px] rounded-full bg-cyan-500/15 blur-[130px]" />

      {/* Theme Toggle */}
      <button
        type="button"
        onClick={toggleTheme}
        className={`fixed top-5 right-5 z-20 inline-flex items-center gap-1.5 border px-3.5 py-2 rounded-full text-xs font-semibold backdrop-blur-md transition-all cursor-pointer ${
          isDark
            ? 'bg-slate-900/80 border-slate-800 text-slate-200 hover:bg-slate-800'
            : 'bg-white/90 border-slate-200 text-slate-700 hover:bg-white shadow-sm'
        }`}
      >
        {isDark ? (
          <>
            <Sun className="w-3.5 h-3.5 text-amber-400" /> Light
          </>
        ) : (
          <>
            <Moon className="w-3.5 h-3.5 text-indigo-600" /> Dark
          </>
        )}
      </button>

      {/* Main Split Card */}
      <div
        className={`relative z-10 w-full max-w-5xl rounded-3xl border shadow-2xl overflow-hidden grid lg:grid-cols-12 ${
          isDark
            ? 'bg-slate-950/90 border-slate-800/90 backdrop-blur-xl'
            : 'bg-white border-slate-200/90'
        }`}
      >
        {/* Left Brand Showcase */}
        <div
          className={`lg:col-span-6 p-8 sm:p-11 flex flex-col justify-between relative overflow-hidden ${
            isDark
              ? 'bg-gradient-to-br from-indigo-950/70 via-slate-900 to-slate-950 border-b lg:border-b-0 lg:border-r border-slate-800/80'
              : 'bg-gradient-to-br from-slate-900 via-indigo-950 to-slate-950 text-white'
          }`}
        >
          <div className="pointer-events-none absolute -right-20 -bottom-20 w-72 h-72 rounded-full bg-indigo-500/20 blur-3xl" />

          <div>
            <div className="inline-flex items-center gap-2.5 mb-8">
              <div className="w-10 h-10 rounded-2xl bg-gradient-to-tr from-indigo-500 to-cyan-400 flex items-center justify-center shadow-lg shadow-indigo-500/30">
                <Clapperboard className="w-5 h-5 text-white" />
              </div>
              <div>
                <div className="text-base font-bold tracking-tight text-white">Kashtrix Studio</div>
                <div className="text-[11px] text-indigo-300/80 font-medium">
                  Growth &amp; Motion Automation
                </div>
              </div>
            </div>

            <h1 className="text-3xl sm:text-4xl font-extrabold tracking-tight text-white leading-[1.15] mb-4">
              Command Every Channel From One Studio.
            </h1>
            <p className="text-sm text-slate-300/85 leading-relaxed max-w-md">
              Private workspace for verified creators and operators. Manage YouTube, Facebook,
              Instagram &amp; TikTok analytics, AI video production, and scheduled publishing.
            </p>
          </div>

          <div className="mt-10 space-y-3.5">
            <div className="flex items-center gap-3.5 text-xs text-slate-200/90">
              <span className="w-8 h-8 rounded-xl bg-white/10 border border-white/10 flex items-center justify-center shrink-0">
                <ShieldCheck className="w-4 h-4 text-emerald-400" />
              </span>
              <span>Admin-verified access control &amp; encrypted OAuth vault</span>
            </div>
            <div className="flex items-center gap-3.5 text-xs text-slate-200/90">
              <span className="w-8 h-8 rounded-xl bg-white/10 border border-white/10 flex items-center justify-center shrink-0">
                <Layers className="w-4 h-4 text-cyan-400" />
              </span>
              <span>Link YouTube, Meta &amp; TikTok inside after verification</span>
            </div>
            <div className="flex items-center gap-3.5 text-xs text-slate-200/90">
              <span className="w-8 h-8 rounded-xl bg-white/10 border border-white/10 flex items-center justify-center shrink-0">
                <Activity className="w-4 h-4 text-amber-400" />
              </span>
              <span>Real-time CTR × Retention diagnostics &amp; AI Motion Studio</span>
            </div>
          </div>
        </div>

        {/* Right Sign-In Form (Login Only — No Register UI) */}
        <div className="lg:col-span-6 p-8 sm:p-11 flex flex-col justify-center">
          <div className="max-w-sm w-full mx-auto">
            <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-indigo-500/10 border border-indigo-500/25 text-indigo-500 text-[11px] font-semibold mb-4">
              <Sparkles className="w-3 h-3" /> Verified Member Sign In
            </div>

            <h2 className="text-2xl font-bold tracking-tight mb-1.5">Sign in to your account</h2>
            <p className={`text-xs mb-6 ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>
              Only admin-verified users can access the Kashtrix workspace.
            </p>

            {notVerified && (
              <div className="mb-5 p-3.5 rounded-2xl bg-amber-500/10 border border-amber-500/35 text-amber-400 text-xs flex items-start gap-2.5">
                <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5" />
                <div>
                  <div className="font-bold text-amber-300">Account Not Verified</div>
                  <div className="mt-0.5 opacity-90">
                    Your account is pending Administrator verification. Contact your Admin to
                    approve your access.
                  </div>
                </div>
              </div>
            )}

            {!notVerified && (error || oauthError) && (
              <div className="mb-5 p-3.5 rounded-2xl bg-rose-500/10 border border-rose-500/30 text-rose-400 text-xs">
                {error || `Authentication error: ${oauthError}`}
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label
                  className={`block text-xs font-semibold mb-1.5 ${
                    isDark ? 'text-slate-300' : 'text-slate-700'
                  }`}
                >
                  Work Email
                </label>
                <div className="relative">
                  <Mail className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="name@kashtrix.com"
                    required
                    className={`w-full pl-10 pr-4 py-3 rounded-xl border text-sm outline-none transition-all focus:ring-2 focus:ring-indigo-500/40 ${
                      isDark
                        ? 'bg-slate-900/90 border-slate-800 text-slate-100 placeholder:text-slate-500'
                        : 'bg-slate-50 border-slate-200 text-slate-900 placeholder:text-slate-400'
                    }`}
                  />
                </div>
              </div>

              <div>
                <label
                  className={`block text-xs font-semibold mb-1.5 ${
                    isDark ? 'text-slate-300' : 'text-slate-700'
                  }`}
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
                    className={`w-full pl-10 pr-11 py-3 rounded-xl border text-sm outline-none transition-all focus:ring-2 focus:ring-indigo-500/40 ${
                      isDark
                        ? 'bg-slate-900/90 border-slate-800 text-slate-100 placeholder:text-slate-500'
                        : 'bg-slate-50 border-slate-200 text-slate-900 placeholder:text-slate-400'
                    }`}
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((v) => !v)}
                    className="absolute right-3.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-200 cursor-pointer"
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="w-full flex items-center justify-center gap-2 bg-gradient-to-r from-indigo-600 to-violet-600 hover:from-indigo-500 hover:to-violet-500 disabled:opacity-60 text-white font-semibold py-3 px-4 rounded-xl transition-all shadow-lg shadow-indigo-600/25 cursor-pointer"
              >
                {submitting ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <>
                    <span>Sign In</span>
                    <ArrowRight className="w-4 h-4" />
                  </>
                )}
              </button>
            </form>

            {googleEnabled && (
              <>
                <div className="my-5 flex items-center gap-3">
                  <div className={`h-px flex-1 ${isDark ? 'bg-slate-800' : 'bg-slate-200'}`} />
                  <span className="text-[11px] uppercase tracking-wider text-slate-500 font-semibold">
                    Or
                  </span>
                  <div className={`h-px flex-1 ${isDark ? 'bg-slate-800' : 'bg-slate-200'}`} />
                </div>

                <a
                  href={getGoogleLoginUrl()}
                  className={`w-full flex items-center justify-center gap-2.5 border font-semibold py-2.5 px-4 rounded-xl text-xs transition-colors ${
                    isDark
                      ? 'bg-slate-900 border-slate-800 hover:bg-slate-800 text-slate-200'
                      : 'bg-slate-50 border-slate-200 hover:bg-slate-100 text-slate-800'
                  }`}
                >
                  <Youtube className="w-4 h-4 text-red-500" />
                  Sign in with Verified Google Account
                </a>
              </>
            )}

            <p className={`text-[11px] mt-6 text-center ${isDark ? 'text-slate-500' : 'text-slate-400'}`}>
              Protected workspace · Access requires administrator approval.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
