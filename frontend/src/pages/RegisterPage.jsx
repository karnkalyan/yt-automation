import { useState, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  User,
  Mail,
  Lock,
  Eye,
  EyeOff,
  Loader2,
  Clock,
  ShieldCheck,
  Sun,
  Moon,
  Clapperboard,
  ArrowLeft,
  UserPlus,
} from 'lucide-react';
import { api, setAuthToken } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';

export default function RegisterPage() {
  const navigate = useNavigate();
  const { user, refreshUser } = useAuth();
  const { theme, toggleTheme } = useTheme();

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [pendingUser, setPendingUser] = useState(null);

  useEffect(() => {
    if (user) {
      navigate('/', { replace: true });
    }
  }, [user, navigate]);

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      const res = await api.registerWithEmail({ name, email, password });
      if (res?.pendingVerification) {
        setPendingUser(res.user || { email, name });
        return;
      }
      if (res?.token) {
        setAuthToken(res.token);
        await refreshUser();
        navigate('/', { replace: true });
      }
    } catch (err) {
      setError(err.message || 'Registration failed.');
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
      <div className="pointer-events-none absolute -top-36 right-0 w-[480px] h-[480px] rounded-full bg-violet-600/20 blur-[130px]" />
      <div className="pointer-events-none absolute -bottom-36 left-0 w-[440px] h-[440px] rounded-full bg-emerald-500/15 blur-[130px]" />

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

      <div
        className={`relative z-10 w-full max-w-md rounded-3xl border shadow-2xl p-8 sm:p-10 ${
          isDark
            ? 'bg-slate-950/90 border-slate-800 backdrop-blur-xl'
            : 'bg-white border-slate-200'
        }`}
      >
        <div className="flex items-center justify-between mb-7">
          <div className="inline-flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-gradient-to-tr from-indigo-500 to-cyan-400 flex items-center justify-center shadow">
              <Clapperboard className="w-4 h-4 text-white" />
            </div>
            <span className="font-bold text-sm tracking-tight">Kashtrix Studio</span>
          </div>

          <Link
            to="/login"
            className="inline-flex items-center gap-1 text-xs font-semibold text-indigo-500 hover:text-indigo-400"
          >
            <ArrowLeft className="w-3.5 h-3.5" /> Back to Sign In
          </Link>
        </div>

        {pendingUser ? (
          <div className="text-center py-4 space-y-4">
            <div className="w-14 h-14 rounded-2xl bg-amber-500/15 border border-amber-500/30 flex items-center justify-center mx-auto">
              <Clock className="w-7 h-7 text-amber-400" />
            </div>
            <h1 className="text-xl font-bold">Account Not Verified Yet</h1>
            <p className={`text-xs leading-relaxed ${isDark ? 'text-slate-400' : 'text-slate-600'}`}>
              Your registration for <strong className="text-indigo-400">{pendingUser.email}</strong>{' '}
              has been received. Only <strong>Admin-verified users</strong> can access the studio.
              Once an Administrator approves your account, you can sign in on the Login page.
            </p>
            <div className="pt-2">
              <Link
                to="/login"
                className="inline-flex items-center justify-center gap-2 w-full py-3 px-4 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold transition-colors"
              >
                Return to Sign In
              </Link>
            </div>
          </div>
        ) : (
          <>
            <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-amber-500/10 border border-amber-500/25 text-amber-500 text-[11px] font-semibold mb-3">
              <ShieldCheck className="w-3 h-3" /> Requires Admin Verification
            </div>
            <h1 className="text-2xl font-bold tracking-tight mb-1.5">Request Studio Access</h1>
            <p className={`text-xs mb-6 ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>
              Submit your account details. An Administrator must verify your account before you can
              sign in.
            </p>

            {error && (
              <div className="mb-4 p-3 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-400 text-xs">
                {error}
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold mb-1.5">Full Name</label>
                <div className="relative">
                  <User className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Your full name"
                    required
                    className={`w-full pl-10 pr-4 py-3 rounded-xl border text-sm outline-none focus:ring-2 focus:ring-indigo-500/40 ${
                      isDark
                        ? 'bg-slate-900 border-slate-800 text-slate-100 placeholder:text-slate-500'
                        : 'bg-slate-50 border-slate-200 text-slate-900 placeholder:text-slate-400'
                    }`}
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold mb-1.5">Email Address</label>
                <div className="relative">
                  <Mail className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="you@domain.com"
                    required
                    className={`w-full pl-10 pr-4 py-3 rounded-xl border text-sm outline-none focus:ring-2 focus:ring-indigo-500/40 ${
                      isDark
                        ? 'bg-slate-900 border-slate-800 text-slate-100 placeholder:text-slate-500'
                        : 'bg-slate-50 border-slate-200 text-slate-900 placeholder:text-slate-400'
                    }`}
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold mb-1.5">Password</label>
                <div className="relative">
                  <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type={showPassword ? 'text' : 'password'}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Minimum 6 characters"
                    minLength={6}
                    required
                    className={`w-full pl-10 pr-11 py-3 rounded-xl border text-sm outline-none focus:ring-2 focus:ring-indigo-500/40 ${
                      isDark
                        ? 'bg-slate-900 border-slate-800 text-slate-100 placeholder:text-slate-500'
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
                    <UserPlus className="w-4 h-4" />
                    <span>Submit for Admin Verification</span>
                  </>
                )}
              </button>
            </form>
          </>
        )}
      </div>
    </div>
  );
}
