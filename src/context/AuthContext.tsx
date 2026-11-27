import React, { createContext, useCallback, useContext, useState } from 'react';
import { apiRequest, setAuthToken } from '../lib/api';
import { NGOProfile, UserProfile, UserRole } from '../types';

interface AuthContextValue {
  user: UserProfile | null;
  ngo: NGOProfile | null;
  isAuthenticated: boolean;
  login: (email: string, password: string) => Promise<UserProfile>;
  register: (payload: Record<string, unknown>) => Promise<UserProfile>;
  claimAdmin: (payload: { name: string; email: string; password: string }) => Promise<UserProfile>;
  enterSandboxRole: (role: 'donor' | 'volunteer' | 'ngo') => Promise<UserProfile>;
  refreshSession: () => Promise<void>;
  logout: () => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<UserProfile | null>(null);
  const [ngo, setNgo] = useState<NGOProfile | null>(null);

  const applySession = useCallback(
    (token: string, nextUser: UserProfile, nextNgo: NGOProfile | null) => {
      setAuthToken(token);
      setUser(nextUser);
      setNgo(nextNgo);
    },
    []
  );

  const login = useCallback(
    async (email: string, password: string) => {
      const res = await apiRequest<{ token: string; user: UserProfile; ngo: NGOProfile | null }>(
        '/auth/login',
        {
          method: 'POST',
          body: JSON.stringify({ email, password }),
        }
      );
      applySession(res.token, res.user, res.ngo);
      return res.user;
    },
    [applySession]
  );

  const register = useCallback(
    async (payload: Record<string, unknown>) => {
      const res = await apiRequest<{ token: string; user: UserProfile; ngo: NGOProfile | null }>(
        '/auth/register',
        {
          method: 'POST',
          body: JSON.stringify(payload),
        }
      );
      applySession(res.token, res.user, res.ngo);
      return res.user;
    },
    [applySession]
  );

  const claimAdmin = useCallback(
    async (payload: { name: string; email: string; password: string }) => {
      const res = await apiRequest<{ token: string; user: UserProfile }>('/auth/admin-claim', {
        method: 'POST',
        body: JSON.stringify(payload),
      });
      applySession(res.token, res.user, null);
      return res.user;
    },
    [applySession]
  );

  const enterSandboxRole = useCallback(
    async (role: 'donor' | 'volunteer' | 'ngo') => {
      const res = await apiRequest<{ token: string; user: UserProfile; ngo: NGOProfile | null }>(
        '/auth/sandbox-role',
        {
          method: 'POST',
          body: JSON.stringify({ role }),
        }
      );
      applySession(res.token, res.user, res.ngo);
      return res.user;
    },
    [applySession]
  );

  const refreshSession = useCallback(async () => {
    const res = await apiRequest<{ user: UserProfile; ngo: NGOProfile | null }>('/auth/me');
    setUser(res.user);
    setNgo(res.ngo);
  }, []);

  const logout = useCallback(() => {
    setAuthToken(null);
    setUser(null);
    setNgo(null);
  }, []);

  return (
    <AuthContext.Provider
      value={{
        user,
        ngo,
        isAuthenticated: Boolean(user),
        login,
        register,
        claimAdmin,
        enterSandboxRole,
        refreshSession,
        logout,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}

export function getDashboardRouteForRole(role: UserRole) {
  switch (role) {
    case 'admin':
      return 'admin-dashboard' as const;
    case 'donor':
      return 'donor-dashboard' as const;
    case 'volunteer':
      return 'volunteer-dashboard' as const;
    case 'ngo':
      return 'ngo-dashboard' as const;
  }
}
