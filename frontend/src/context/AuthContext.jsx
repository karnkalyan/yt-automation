import { createContext, useContext, useEffect, useState, useCallback } from 'react';
import { api, getAuthToken, setAuthToken } from '../services/api';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [activeAccountId, setActiveAccountId] = useState(null);
  const [loading, setLoading] = useState(true);

  const refreshUser = useCallback(async () => {
    const token = getAuthToken();
    if (!token) {
      setUser(null);
      setActiveAccountId(null);
      setLoading(false);
      return null;
    }

    try {
      const { user: fetched } = await api.getMe();
      setUser(fetched);
      if (fetched.youtubeAccounts?.length > 0) {
        setActiveAccountId((prev) =>
          prev && fetched.youtubeAccounts.some((a) => a.id === prev)
            ? prev
            : fetched.youtubeAccounts[0].id
        );
      }
      return fetched;
    } catch {
      setAuthToken(null);
      setUser(null);
      setActiveAccountId(null);
      return null;
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    refreshUser();
  }, [refreshUser]);

  const logout = () => {
    setAuthToken(null);
    setUser(null);
    setActiveAccountId(null);
  };

  const activeAccount =
    user?.youtubeAccounts?.find((a) => a.id === activeAccountId) ||
    user?.youtubeAccounts?.[0] ||
    null;

  return (
    <AuthContext.Provider
      value={{
        user,
        loading,
        activeAccount,
        activeAccountId: activeAccount?.id || null,
        setActiveAccountId,
        refreshUser,
        logout,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
}
