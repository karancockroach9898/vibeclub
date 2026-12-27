import { createContext, useContext, useEffect, useState, useCallback, useMemo } from 'react';
import { apiFetch, invalidateCache, getToken, setToken } from '../lib/api';

const onGroupsChanged = () => invalidateCache('/api/groups');
const onArticlesChanged = () => invalidateCache('/api/articles');
import { createRoomSocket } from '../lib/socket';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(() => Boolean(getToken()));
  const [bannedMessage, setBannedMessage] = useState('');
  const [socket, setSocket] = useState(null);
  const [socketConnected, setSocketConnected] = useState(false);
  const [onlineUsers, setOnlineUsers] = useState(() => new Set());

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

  const userId = user?._id || '';

  useEffect(() => {
    if (!userId || !getToken()) {
      setSocket(null);
      setSocketConnected(false);
      return undefined;
    }

    const s = createRoomSocket();
    setSocket(s);
    setSocketConnected(s.connected);

    const onConnect = () => setSocketConnected(true);
    const onDisconnect = () => setSocketConnected(false);
    const onPresenceUsers = (userIds) => {
      setOnlineUsers(new Set(Array.isArray(userIds) ? userIds.map(String) : []));
    };
    const onConnectError = (err) => {
      setSocketConnected(false);
      if (err?.message === 'Account is banned') {
        setBannedMessage('Account is banned.');
        setToken('');
        setUser(null);
      }
    };

    s.on('connect', onConnect);
    s.on('disconnect', onDisconnect);
    s.on('presence:users', onPresenceUsers);
    s.on('connect_error', onConnectError);
    s.on('groups:changed', onGroupsChanged);
    s.on('articles:changed', onArticlesChanged);

    return () => {
      s.off('connect', onConnect);
      s.off('disconnect', onDisconnect);
      s.off('presence:users', onPresenceUsers);
      s.off('connect_error', onConnectError);
      s.off('groups:changed', onGroupsChanged);
      s.off('articles:changed', onArticlesChanged);
      s.disconnect();
      setOnlineUsers(new Set());
      setSocket(null);
      setSocketConnected(false);
    };
  }, [userId]);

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

  const value = useMemo(() => ({
    user,
    setUser,
    loading,
    bannedMessage,
    setBannedMessage,
    login,
    signup,
    logout,
    loadMe,
    socket,
    socketConnected,
    onlineUsers,
  }), [user, loading, bannedMessage, login, signup, logout, loadMe, socket, socketConnected, onlineUsers]);
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
