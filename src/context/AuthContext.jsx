import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { api, getAuthToken, setAuthToken } from '../lib/api';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [profile, setProfile] = useState(null);
  const [loading, setLoading] = useState(true);

  const refreshProfile = useCallback(async () => {
    const token = getAuthToken();
    if (!token) {
      setProfile(null);
      return null;
    }
    try {
      const { profile: loaded } = await api.get('/api/auth/me');
      setProfile(loaded);
      return loaded;
    } catch {
      setAuthToken('');
      setProfile(null);
      return null;
    }
  }, []);

  useEffect(() => {
    let mounted = true;
    refreshProfile().finally(() => {
      if (mounted) setLoading(false);
    });
    return () => {
      mounted = false;
    };
  }, [refreshProfile]);

  const signIn = async ({ email, password }) => {
    const { token, profile: signedProfile } = await api.post('/api/auth/signin', {
      email,
      password,
    });
    setAuthToken(token);
    setProfile(signedProfile);
    return { profile: signedProfile };
  };

  const signUp = async ({ email, password, firstName, lastName }) => {
    const { token, profile: createdProfile } = await api.post('/api/auth/signup', {
      email,
      password,
      firstName,
      lastName,
    });
    setAuthToken(token);
    setProfile(createdProfile);
    return { session: true, profile: createdProfile };
  };

  const signOut = async () => {
    setAuthToken('');
    setProfile(null);
  };

  const updateProfileNames = async ({ first_name, last_name }) => {
    const { profile: updated } = await api.patch('/api/auth/profile', {
      first_name: first_name.trim(),
      last_name: last_name.trim(),
    });
    setProfile(updated);
    return updated;
  };

  const changePassword = async ({ currentPassword, newPassword }) => {
    await api.post('/api/auth/change-password', { currentPassword, newPassword });
  };

  const displayName = profile
    ? [profile.first_name, profile.last_name].filter(Boolean).join(' ') ||
      profile.email ||
      'Parishioner'
    : 'Parishioner';

  const initials = profile
    ? ((profile.first_name?.[0] || '') + (profile.last_name?.[0] || '')).toUpperCase() ||
      (profile.email?.[0] || 'P').toUpperCase()
    : 'P';

  return (
    <AuthContext.Provider
      value={{
        session: profile ? { user: profile } : null,
        user: profile,
        profile,
        isAdmin: profile?.role === 'admin',
        isPriest: profile?.role === 'priest',
        isServer: profile?.role === 'server',
        isStaff:
          profile?.role === 'priest' ||
          profile?.role === 'server' ||
          profile?.role === 'admin',
        loading,
        displayName,
        initials,
        signIn,
        signUp,
        signOut,
        updateProfileNames,
        changePassword,
        refreshProfile,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
