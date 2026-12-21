import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react';
import { apiRequest, setAuthToken, setUnauthorizedHandler } from '../../shared/api.ts';
import type { User } from '../../shared/types.ts';

interface AuthContextValue {
  user: User | null;
  storageMode: 'mongodb' | 'local';
  login: (email: string, password: string) => Promise<void>;
  signup: (name: string, email: string, password: string) => Promise<void>;
  logout: () => Promise<void>;
  updateUser: (patch: { name?: string; githubUsername?: string }) => Promise<User>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [storageMode, setStorageMode] = useState<'mongodb' | 'local'>('local');

  useEffect(() => {
    setUnauthorizedHandler(() => {
      setUser(null);
    });
    return () => setUnauthorizedHandler(null);
  }, []);

  const fetchProfileMeta = useCallback(async () => {
    try {
      const data = await apiRequest<{ user: User; storageMode: 'mongodb' | 'local' }>('/auth/me');
      setUser(data.user);
      setStorageMode(data.storageMode);
    } catch {
      // Ignore meta refresh error after login
    }
  }, []);

  const login = useCallback(
    async (email: string, password: string) => {
      const data = await apiRequest<{ token: string; user: User }>('/auth/login', {
        method: 'POST',
        body: JSON.stringify({ email, password }),
      });
      setAuthToken(data.token);
      setUser(data.user);
      await fetchProfileMeta();
    },
    [fetchProfileMeta]
  );

  const signup = useCallback(
    async (name: string, email: string, password: string) => {
      const data = await apiRequest<{ token: string; user: User }>('/auth/signup', {
        method: 'POST',
        body: JSON.stringify({ name, email, password }),
      });
      setAuthToken(data.token);
      setUser(data.user);
      await fetchProfileMeta();
    },
    [fetchProfileMeta]
  );

  const logout = useCallback(async () => {
    try {
      await apiRequest('/auth/logout', { method: 'POST' });
    } catch {
      // Clear local session regardless
    }
    setAuthToken(null);
    setUser(null);
  }, []);

  const updateUser = useCallback(async (patch: { name?: string; githubUsername?: string }) => {
    const data = await apiRequest<{ user: User }>('/auth/me', {
      method: 'PATCH',
      body: JSON.stringify(patch),
    });
    setUser(data.user);
    return data.user;
  }, []);

  return (
    <AuthContext.Provider value={{ user, storageMode, login, signup, logout, updateUser }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
}
