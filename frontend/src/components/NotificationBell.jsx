import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Bell, Volume2, VolumeX } from 'lucide-react';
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

export default function NotificationBell({ align = 'right', label = '' }) {
  const { user, socket } = useAuth();
  const navigate = useNavigate();
  const [notifications, setNotifications] = useState([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [open, setOpen] = useState(false);
  const [muted, setMuted] = useState(() => localStorage.getItem(MUTE_KEY) === 'true');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  const containerRef = useRef(null);
  const triggerRef = useRef(null);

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

  useEffect(() => {
    if (!open) return undefined;
    function handlePointerDown(event) {
      if (!containerRef.current?.contains(event.target)) setOpen(false);
    }
    function handleKeyDown(event) {
      if (event.key === 'Escape') {
        setOpen(false);
        triggerRef.current?.focus();
      }
    }
    document.addEventListener('pointerdown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('pointerdown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [open]);

  if (!user) return null;

  function retryLoad() {
    setLoading(true);
    setError('');
    apiFetch('/api/notifications')
      .then((data) => {
        setNotifications(data.notifications || []);
        setUnreadCount(data.unreadCount || 0);
      })
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false));
  }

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
    <div ref={containerRef} className="relative">
      <button
        ref={triggerRef}
        type="button"
        aria-label={`Notifications${unreadCount ? `, ${unreadCount} unread` : ''}`}
        aria-controls="notifications-popover"
        aria-expanded={open}
        onClick={() => setOpen((value) => !value)}
        title="Notifications"
        className={`relative inline-flex h-10 items-center gap-3 rounded-xl px-3 text-muted transition-colors hover:bg-canvas hover:text-ink ${label ? 'w-full' : 'w-10 justify-center'}`}
      >
        <Bell size={21} strokeWidth={1.8} aria-hidden="true" />
        {label && <span className="flex-1 text-left text-sm">{label}</span>}
        {unreadCount > 0 && (
          <span className="absolute -right-1 -top-1 min-w-[18px] rounded-full bg-red-600 px-1 text-[10px] font-bold leading-[18px] text-white">
            {unreadCount > 99 ? '99+' : unreadCount}
          </span>
        )}
      </button>
      {open && (
        <section id="notifications-popover" aria-label="Recent notifications" className={`absolute ${align === 'left' ? 'left-0' : 'right-0'} top-11 z-50 w-[min(22rem,calc(100vw-1.5rem))] overflow-hidden rounded-2xl border border-line bg-elevated text-left shadow-popover max-sm:fixed max-sm:right-3 max-sm:top-16`}>
          <div className="flex items-center justify-between border-b border-line px-4 py-3.5">
            <div><h2 className="text-sm font-semibold text-ink">Notifications</h2><p className="mt-0.5 text-[10px] text-muted">{unreadCount ? `${unreadCount} unread` : 'You’re all caught up'}</p></div>
            <div className="flex items-center gap-3">
              <button onClick={toggleMuted} aria-label={muted ? 'Unmute notifications' : 'Mute notifications'} title={muted ? 'Unmute notifications' : 'Mute notifications'} className="inline-flex items-center gap-1 rounded-lg px-2 py-1.5 text-xs text-muted hover:bg-canvas hover:text-ink">
                {muted ? <VolumeX size={15} /> : <Volume2 size={15} />}
                <span>{muted ? 'Unmute' : 'Mute'}</span>
              </button>
              <button onClick={markAllRead} disabled={!unreadCount} className="rounded-lg px-2 py-1.5 text-xs font-medium text-accent transition-colors hover:bg-accent-soft disabled:opacity-40">
                Mark all read
              </button>
            </div>
          </div>
          {error && <div role="alert" className="flex items-center justify-between gap-2 px-4 py-2 text-xs text-red-600 dark:text-red-400"><span>{error}</span><button type="button" onClick={retryLoad} className="shrink-0 font-semibold underline underline-offset-2">Retry</button></div>}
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
                className={`flex w-full items-start gap-3 border-b border-line px-4 py-3.5 text-left transition-colors hover:bg-canvas ${notification.read ? '' : 'bg-accent-soft/35'}`}
              >
                <span className={`mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full ${notification.read ? 'bg-transparent' : 'bg-accent'}`} />
                <span className="min-w-0 flex-1"><span className="block text-sm leading-5 text-ink">{notification.text}</span><span className="mt-1 block font-mono text-[9px] text-muted">{relativeTime(notification.createdAt)}</span></span>
              </button>
            )) : (
              <div className="px-4 py-10 text-center"><span className="mx-auto flex h-10 w-10 items-center justify-center rounded-full bg-canvas text-muted"><Bell size={17} strokeWidth={1.75} /></span><p className="mt-3 text-sm font-semibold text-ink">All caught up</p><p className="mt-1 text-xs text-muted">New room activity will appear here.</p></div>
            )}
          </div>
        </section>
      )}
    </div>
  );
}
