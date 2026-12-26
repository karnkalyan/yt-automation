import { createContext, useContext, useEffect, useState, useCallback } from 'react';
import { api } from '../services/api';
import { useAuth } from './AuthContext';

const PlatformContext = createContext(null);

export const PLATFORMS = [
  { id: 'YOUTUBE', label: 'YouTube', short: 'YT' },
  { id: 'INSTAGRAM', label: 'Instagram', short: 'IG' },
  { id: 'FACEBOOK', label: 'Facebook', short: 'FB' },
  { id: 'TIKTOK', label: 'TikTok', short: 'TT' },
];

export function PlatformProvider({ children }) {
  const { user } = useAuth();
  const [activePlatform, setActivePlatformState] = useState(() => {
    const saved = localStorage.getItem('kashtrix_platform');
    return ['YOUTUBE', 'INSTAGRAM', 'FACEBOOK', 'TIKTOK'].includes(saved) ? saved : 'YOUTUBE';
  });

  const [socialAccounts, setSocialAccounts] = useState([]);
  const [activeSocialAccountByPlatform, setActiveSocialAccountByPlatform] = useState({});
  const [loadingSocial, setLoadingSocial] = useState(false);

  const setActivePlatform = (platform) => {
    setActivePlatformState(platform);
    localStorage.setItem('kashtrix_platform', platform);
  };

  const refreshSocialAccounts = useCallback(async () => {
    if (!user) {
      setSocialAccounts([]);
      return [];
    }
    setLoadingSocial(true);
    try {
      const res = await api.getSocialOverview();
      const accounts = res.accounts || [];
      setSocialAccounts(accounts);
      setActiveSocialAccountByPlatform((prev) => {
        const next = { ...prev };
        for (const p of ['INSTAGRAM', 'FACEBOOK', 'TIKTOK']) {
          const matching = accounts.filter((a) => a.platform === p);
          if (matching.length > 0 && (!next[p] || !matching.some((m) => m.id === next[p]))) {
            next[p] = matching[0].id;
          }
        }
        return next;
      });
      return accounts;
    } catch {
      return [];
    } finally {
      setLoadingSocial(false);
    }
  }, [user]);

  useEffect(() => {
    refreshSocialAccounts();
  }, [refreshSocialAccounts]);

  const platformSocialAccounts = socialAccounts.filter((a) => a.platform === activePlatform);
  const activeSocialAccountId =
    activeSocialAccountByPlatform[activePlatform] || platformSocialAccounts[0]?.id || null;
  const activeSocialAccount =
    platformSocialAccounts.find((a) => a.id === activeSocialAccountId) ||
    platformSocialAccounts[0] ||
    null;

  const setActiveSocialAccountId = (accountId) => {
    setActiveSocialAccountByPlatform((prev) => ({
      ...prev,
      [activePlatform]: accountId,
    }));
  };

  return (
    <PlatformContext.Provider
      value={{
        activePlatform,
        setActivePlatform,
        socialAccounts,
        platformSocialAccounts,
        activeSocialAccountId,
        activeSocialAccount,
        setActiveSocialAccountId,
        refreshSocialAccounts,
        loadingSocial,
      }}
    >
      {children}
    </PlatformContext.Provider>
  );
}

export function usePlatform() {
  const ctx = useContext(PlatformContext);
  if (!ctx) throw new Error('usePlatform must be used within PlatformProvider');
  return ctx;
}
