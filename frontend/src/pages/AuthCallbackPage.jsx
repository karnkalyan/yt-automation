import { useEffect } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { setAuthToken } from '../services/api';
import { useAuth } from '../context/AuthContext';

export default function AuthCallbackPage() {
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const { refreshUser } = useAuth();

  useEffect(() => {
    const token = params.get('token');
    if (!token) {
      navigate('/login?error=missing_token', { replace: true });
      return;
    }

    setAuthToken(token);
    refreshUser().then((u) => {
      if (u) {
        navigate('/', { replace: true });
      } else {
        navigate('/login?error=invalid_session', { replace: true });
      }
    });
  }, [params, navigate, refreshUser]);

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 flex items-center justify-center">
      <div className="text-center">
        <div className="w-10 h-10 border-4 border-red-600 border-t-transparent rounded-full animate-spin mx-auto mb-4" />
        <p className="text-sm text-slate-300">Completing YouTube OAuth sign-in...</p>
      </div>
    </div>
  );
}
