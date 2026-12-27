import { useCallback, useEffect, useRef, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { apiFetch } from '../lib/api';

export default function useUnreadDirectCount() {
  const { user, socket } = useAuth();
  const { pathname } = useLocation();
  const [count, setCount] = useState(0);
  const activePeerRef = useRef('');

  const activePeer = pathname.startsWith('/messages/') ? pathname.slice('/messages/'.length).split('/')[0] : '';
  activePeerRef.current = activePeer;

  const refresh = useCallback(async (signal) => {
    if (!user?._id) {
      setCount(0);
      return;
    }
    try {
      const data = await apiFetch('/api/social/unread-count', { signal });
      setCount(Math.max(0, Number(data.count) || 0));
    } catch {
      // Keep the last known count on transient failures.
    }
  }, [user?._id]);

  useEffect(() => {
    if (!user?._id) {
      setCount(0);
      return undefined;
    }
    const controller = new AbortController();
    const timer = window.setTimeout(() => refresh(controller.signal), activePeer ? 250 : 0);
    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [user?._id, pathname, refresh, activePeer]);

  useEffect(() => {
    if (!socket || !user?._id) return undefined;
    const onMessage = (payload) => {
      if (!payload?.deleted) return;
      const senderId = String(payload.sender?._id || payload.sender || '');
      if (senderId === String(user._id)) return;
      if (activePeerRef.current && activePeerRef.current === senderId) return;
      setCount((current) => current + 1);
    };
    socket.on('direct:message', onMessage);
    return () => socket.off('direct:message', onMessage);
  }, [socket, user?._id]);

  return count;
}
