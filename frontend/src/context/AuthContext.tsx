import React, { createContext, useContext, useEffect, useState } from 'react';
import { apiRequest, getToken, setToken } from '../lib/api';
import { User } from '../types';

interface AuthContextValue {
  user: User | null;
  loading: boolean;
  login: (email: string, password: string) => Promise<void>;
  loginWithGoogle: (payload: {
    credential?: string;
    demo_email?: string;
    demo_name?: string;
  }) => Promise<void>;
  loginWithSupabase: (accessToken: string) => Promise<void>;
  signup: (payload: {
    name: string;
    email: string;
    password: string;
    phone: string;
    blood_group: string;
    medical_notes: string;
  }) => Promise<void>;
  logout: () => void;
  refreshUser: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);

  const refreshUser = async () => {
    const token = getToken();
    if (!token) {
      setUser(null);
      setLoading(false);
      return;
    }
    try {
      const me = await apiRequest<User>('/api/auth/me');
      setUser(me);
    } catch {
      setToken(null);
      setUser(null);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    refreshUser();
  }, []);

  const login = async (email: string, password: string) => {
    const res = await apiRequest<{ access_token: string; user: User }>('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    });
    setToken(res.access_token);
    setUser(res.user);
  };

  const loginWithGoogle = async (payload: {
    credential?: string;
    demo_email?: string;
    demo_name?: string;
  }) => {
    const res = await apiRequest<{ access_token: string; user: User }>('/api/auth/google', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
    setToken(res.access_token);
    setUser(res.user);
  };

  const loginWithSupabase = async (accessToken: string) => {
    const res = await apiRequest<{ access_token: string; user: User }>('/api/auth/supabase', {
      method: 'POST',
      body: JSON.stringify({ access_token: accessToken }),
    });
    setToken(res.access_token);
    setUser(res.user);
  };

  const signup = async (payload: {
    name: string;
    email: string;
    password: string;
    phone: string;
    blood_group: string;
    medical_notes: string;
  }) => {
    const res = await apiRequest<{ access_token: string; user: User }>('/api/auth/signup', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
    setToken(res.access_token);
    setUser(res.user);
  };

  const logout = () => {
    setToken(null);
    setUser(null);
  };

  return (
    <AuthContext.Provider
      value={{ user, loading, login, loginWithGoogle, loginWithSupabase, signup, logout, refreshUser }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
