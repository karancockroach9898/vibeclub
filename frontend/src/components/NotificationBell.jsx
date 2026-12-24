import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { apiFetch } from '../lib/api';
import Skeleton from './Skeleton';

const MUTE_KEY = 'vibeclub_notifications_muted';

function relativeTime(value) {
  const elapsed = Math.max(0, Date.now() - new Date(value).getTime());
  const minutes = Math.floor(elapsed / 60000);
  if (minutes < 1) return 'Just now';
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  return `${Math.floor(hours / 24)}d ago`;
}

function playChime() {
  const AudioContextClass = window.AudioContext || window.webkitAudioContext;
  if (!AudioContextClass) return;
  const context = new AudioContextClass();
  const oscillator = context.createOscillator();
  const gain = context.createGain();
  oscillator.type = 'sine';
  oscillator.frequency.value = 740;
  gain.gain.setValueAtTime(0.08, context.currentTime);
  gain.gain.exponentialRampToValueAtTime(0.001, context.currentTime + 0.13);
  oscillator.connect(gain);
  gain.connect(context.destination);
  oscillator.start();
  oscillator.stop(context.currentTime + 0.13);
  oscillator.onended = () => context.close();
}

export default function NotificationBell({ align = 'right' }) {
  const { user, socket } = useAuth();
  const navigate = useNavigate();
  const [notifications, setNotifications] = useState([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [open, setOpen] = useState(false);
  const [muted, setMuted] = useState(() => localStorage.getItem(MUTE_KEY) === 'true');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    if (!user) {
      setNotifications([]);
      setUnreadCount(0);
      setLoading(false);
      return () => {
        active = false;
      };
    }
    setLoading(true);
    apiFetch('/api/notifications')
      .then((data) => {
        if (!active) return;
        setNotifications(data.notifications || []);
        setUnreadCount(data.unreadCount || 0);
        setError('');
      })
      .catch((err) => {
        if (active) setError(err.message);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [user?._id]);

  useEffect(() => {
    if (!socket) return undefined;
    const onNotification = (notification) => {
      setNotifications((current) => [
        notification,
        ...current.filter((item) => item._id !== notification._id),
      ].slice(0, 30));
      if (!notification.read) setUnreadCount((count) => count + 1);
      if (!muted) playChime();
    };
    socket.on('notification:new', onNotification);
    return () => socket.off('notification:new', onNotification);
  }, [socket, muted]);

  if (!user) return null;

  async function markAllRead() {
    setError('');
    try {
      await apiFetch('/api/notifications/read-all', { method: 'PATCH' });
      setNotifications((current) => current.map((item) => ({ ...item, read: true })));
      setUnreadCount(0);
    } catch (err) {
      setError(err.message);
    }
  }

  function toggleMuted() {
    setMuted((current) => {
      const next = !current;
      localStorage.setItem(MUTE_KEY, String(next));
      return next;
    });
  }

  return (
    <div className="relative">
      <button
        type="button"
        aria-label={`Notifications${unreadCount ? `, ${unreadCount} unread` : ''}`}
        aria-expanded={open}
        onClick={() => setOpen((value) => !value)}
        className="relative inline-flex h-9 w-9 items-center justify-center rounded-lg border border-line bg-surface text-muted hover:bg-canvas hover:text-ink"
      >
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9" />
          <path d="M10 21h4" />
        </svg>
        {unreadCount > 0 && (
          <span className="absolute -right-1 -top-1 min-w-[18px] rounded-full bg-red-600 px-1 text-[10px] font-bold leading-[18px] text-white">
            {unreadCount > 99 ? '99+' : unreadCount}
          </span>
        )}
      </button>
      {open && (
        <section className={`absolute ${align === 'left' ? 'left-0' : 'right-0'} top-11 z-50 w-[min(22rem,calc(100vw-1.5rem))] overflow-hidden rounded-xl border border-line bg-surface text-left shadow-xl`}>
          <div className="flex items-center justify-between border-b border-line px-4 py-3">
            <h2 className="text-sm font-semibold text-ink">Notifications</h2>
            <div className="flex items-center gap-3">
              <button onClick={toggleMuted} className="text-xs text-muted hover:text-ink">
                {muted ? 'Unmute' : 'Mute'}
              </button>
              <button onClick={markAllRead} disabled={!unreadCount} className="text-xs font-medium text-accent disabled:opacity-40">
                Mark all read
              </button>
            </div>
          </div>
          {error && <p className="px-4 py-2 text-xs text-red-600 dark:text-red-400">{error}</p>}
          <div className="max-h-80 overflow-y-auto">
            {loading ? (
              <div className="space-y-2 p-4"><Skeleton className="h-12 w-full" /><Skeleton className="h-12 w-full" /></div>
            ) : notifications.length ? notifications.map((notification) => (
              <button
                key={notification._id}
                onClick={() => {
                  setOpen(false);
                  navigate(notification.link || '/');
                }}
                className={`block w-full border-b border-line px-4 py-3 text-left hover:bg-canvas ${notification.read ? '' : 'bg-accent-soft/40'}`}
              >
                <span className="block text-sm text-ink">{notification.text}</span>
                <span className="mt-1 block text-[11px] text-muted">{relativeTime(notification.createdAt)}</span>
              </button>
            )) : (
              <p className="px-4 py-8 text-center text-sm text-muted">You&apos;re all caught up.</p>
            )}
          </div>
        </section>
      )}
    </div>
  );
}
