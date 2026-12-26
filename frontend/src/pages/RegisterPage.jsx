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
  ArrowLeft,
  UserPlus,
  Activity,
  Clapperboard,
  Layers,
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
    <div className="min-h-screen w-full grid lg:grid-cols-2 relative">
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

      {/* LEFT 50% — Matching Deep Violet Panel */}
      <div
        className="relative flex flex-col justify-center px-8 py-12 sm:px-14 lg:px-16 overflow-hidden"
        style={{
          background:
            'radial-gradient(circle at 18% 18%, #4c1d95 0%, #2e1065 38%, #1a0736 78%, #110424 100%)',
        }}
      >
        <div className="relative z-10 max-w-lg mx-auto w-full">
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
              <div className="text-base font-extrabold tracking-[0.22em]" style={{ color: '#1e1b4b' }}>
                KASHTRIX
              </div>
              <div className="text-[10px] font-semibold tracking-[0.28em] mt-1" style={{ color: '#6b7280' }}>
                GROWTH STUDIO
              </div>
            </div>
          </div>

          <h1 className="text-3xl sm:text-4xl font-bold tracking-tight leading-tight mb-4" style={{ color: '#ffffff' }}>
            Request Operator Access
          </h1>
          <p className="text-sm leading-relaxed mb-8" style={{ color: 'rgba(233, 213, 255, 0.78)' }}>
            New registrations are held in pending status until verified by a Kashtrix
            Administrator.
          </p>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            {[
              { icon: ShieldCheck, label: 'STEP 1', value: 'Submit Access Request' },
              { icon: Clock, label: 'STEP 2', value: 'Admin Verification' },
              { icon: Layers, label: 'STEP 3', value: 'Connect Channels' },
              { icon: Activity, label: 'STEP 4', value: 'Automate & Publish' },
            ].map((item) => {
              const Icon = item.icon;
              return (
                <div
                  key={item.label}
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
                    <div className="text-[10px] font-bold tracking-wider" style={{ color: 'rgba(216, 180, 254, 0.72)' }}>
                      {item.label}
                    </div>
                    <div className="text-xs font-semibold truncate mt-0.5" style={{ color: '#ffffff' }}>
                      {item.value}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* RIGHT 50% — Registration Form / Pending Verification State */}
      <div
        className="flex flex-col justify-center items-center px-6 py-12 sm:px-12"
        style={{ backgroundColor: isDark ? '#090d16' : '#ffffff' }}
      >
        <div className="w-full max-w-sm">
          {pendingUser ? (
            <div className="text-center space-y-4">
              <div
                className="w-14 h-14 rounded-2xl flex items-center justify-center mx-auto"
                style={{
                  backgroundColor: isDark ? 'rgba(245, 158, 11, 0.14)' : '#fffbeb',
                  border: '1px solid rgba(245, 158, 11, 0.4)',
                }}
              >
                <Clock className="w-7 h-7 text-amber-500" />
              </div>
              <h2 className="text-2xl font-bold" style={{ color: isDark ? '#f8fafc' : '#0f172a' }}>
                Not Verified Yet
              </h2>
              <p className="text-xs leading-relaxed" style={{ color: isDark ? '#94a3b8' : '#64748b' }}>
                Account <strong>{pendingUser.email}</strong> has been created and is waiting for
                Administrator verification. Only verified users can access the studio.
              </p>
              <Link
                to="/login"
                className="inline-flex items-center justify-center gap-2 w-full py-2.5 px-4 rounded-xl text-sm font-semibold"
                style={{ backgroundColor: '#3b0d54', color: '#ffffff' }}
              >
                <ArrowLeft className="w-4 h-4" />
                Back to Sign In
              </Link>
            </div>
          ) : (
            <>
              <div className="flex items-center justify-between mb-5">
                <div
                  className="inline-flex items-center gap-2 px-3 py-1 rounded-full text-[11px] font-semibold"
                  style={{
                    backgroundColor: isDark ? 'rgba(245, 158, 11, 0.15)' : '#fef3c7',
                    color: isDark ? '#fcd34d' : '#b45309',
                  }}
                >
                  <Clapperboard className="w-3 h-3" /> Admin Approval Required
                </div>
                <Link
                  to="/login"
                  className="inline-flex items-center gap-1 text-xs font-semibold text-purple-600 hover:text-purple-500"
                >
                  <ArrowLeft className="w-3.5 h-3.5" /> Sign In
                </Link>
              </div>

              <h2 className="text-2xl font-bold tracking-tight mb-1" style={{ color: isDark ? '#f8fafc' : '#0f172a' }}>
                Register Account
              </h2>
              <p className="text-xs mb-6" style={{ color: isDark ? '#94a3b8' : '#64748b' }}>
                Submit your details for Administrator verification.
              </p>

              {error && (
                <div
                  className="mb-4 p-3 rounded-xl text-xs"
                  style={{
                    backgroundColor: isDark ? 'rgba(239, 68, 68, 0.12)' : '#fef2f2',
                    border: '1px solid rgba(239, 68, 68, 0.35)',
                    color: isDark ? '#fca5a5' : '#b91c1c',
                  }}
                >
                  {error}
                </div>
              )}

              <form onSubmit={handleSubmit} className="space-y-4">
                <div>
                  <label className="block text-xs font-semibold mb-1.5" style={{ color: isDark ? '#cbd5e1' : '#334155' }}>
                    Full Name
                  </label>
                  <div className="relative">
                    <User className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      placeholder="Enter your name"
                      required
                      className="w-full pl-10 pr-4 py-2.5 rounded-xl border text-sm outline-none focus:ring-2 focus:ring-purple-600/30"
                      style={{
                        backgroundColor: isDark ? '#111827' : '#ffffff',
                        borderColor: isDark ? '#1f2937' : '#e2e8f0',
                        color: isDark ? '#f8fafc' : '#0f172a',
                      }}
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold mb-1.5" style={{ color: isDark ? '#cbd5e1' : '#334155' }}>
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
                      className="w-full pl-10 pr-4 py-2.5 rounded-xl border text-sm outline-none focus:ring-2 focus:ring-purple-600/30"
                      style={{
                        backgroundColor: isDark ? '#111827' : '#ffffff',
                        borderColor: isDark ? '#1f2937' : '#e2e8f0',
                        color: isDark ? '#f8fafc' : '#0f172a',
                      }}
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold mb-1.5" style={{ color: isDark ? '#cbd5e1' : '#334155' }}>
                    Password
                  </label>
                  <div className="relative">
                    <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                    <input
                      type={showPassword ? 'text' : 'password'}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="Minimum 6 characters"
                      minLength={6}
                      required
                      className="w-full pl-10 pr-10 py-2.5 rounded-xl border text-sm outline-none focus:ring-2 focus:ring-purple-600/30"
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
                  style={{ backgroundColor: '#3b0d54', color: '#ffffff' }}
                >
                  {submitting ? (
                    <Loader2 className="w-4 h-4 animate-spin" style={{ color: '#ffffff' }} />
                  ) : (
                    <>
                      <UserPlus className="w-4 h-4" style={{ color: '#ffffff' }} />
                      <span style={{ color: '#ffffff' }}>Submit Registration</span>
                    </>
                  )}
                </button>
              </form>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
