import { createContext, useContext, useEffect, useState, useCallback } from 'react';
import { apiFetch, getToken, setToken } from '../lib/api';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const [bannedMessage, setBannedMessage] = useState('');

  const logout = useCallback(() => {
    setToken('');
    setUser(null);
  }, []);

  const loadMe = useCallback(async () => {
    const token = getToken();
    if (!token) {
      setUser(null);
      setLoading(false);
      return;
    }
    try {
      const data = await apiFetch('/api/auth/me', { token });
      setUser(data.user);
      setBannedMessage('');
    } catch (err) {
      if (err.status === 403) {
        setBannedMessage(err.message || 'Account is banned.');
      }
      setToken('');
      setUser(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadMe();
  }, [loadMe]);

  const login = useCallback(async (email, password) => {
    const data = await apiFetch('/api/auth/login', {
      method: 'POST',
      body: { email, password },
      token: '',
    });
    setToken(data.token);
    setUser(data.user);
    setBannedMessage('');
    return data.user;
  }, []);

  const signup = useCallback(async (payload) => {
    const data = await apiFetch('/api/auth/signup', {
      method: 'POST',
      body: payload,
      token: '',
    });
    setToken(data.token);
    setUser(data.user);
    setBannedMessage('');
    return data.user;
  }, []);

  const value = { user, setUser, loading, bannedMessage, setBannedMessage, login, signup, logout, loadMe };
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
