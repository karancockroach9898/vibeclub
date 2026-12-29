import { useAuth } from '../context/AuthContext';
import { profileMediaUrl } from '../lib/profileMedia';

const SIZE_CLASSES = {
  xs: 'h-7 w-7 text-[10px]',
  sm: 'h-8 w-8 text-xs',
  md: 'h-10 w-10 text-sm',
  feed: 'h-[42px] w-[42px] text-sm',
  lg: 'h-16 w-16 text-xl',
  xl: 'h-[84px] w-[84px] text-3xl',
};

export default function Avatar({ user, size = 'md', showOnline = false, showRing = false }) {
  const { onlineUsers } = useAuth();
  const name = user?.name || 'Builder';
  const initials = name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part.charAt(0).toUpperCase())
    .join('') || 'B';
  const isOnline = showOnline && user?._id && onlineUsers.has(String(user._id));
  const photo = profileMediaUrl(user, 'avatar');

  const ringColor = user?.avatarColor || '#7B61FF';
  const avatar = (
    <span
      className={`relative inline-flex shrink-0 items-center justify-center rounded-full p-[2.5px] ${SIZE_CLASSES[size] || SIZE_CLASSES.md}`}
      style={{ background: `conic-gradient(from 210deg, ${ringColor}, #FFB020, #FF4D6D, #2D8CFF, ${ringColor})` }}
      aria-label={name}
      title={name}
    >
    <span
      className="relative inline-flex h-full w-full items-center justify-center rounded-full font-display font-semibold text-white"
      style={{ backgroundColor: ringColor }}
    >
      {initials}
      {photo && <img key={photo} src={photo} alt="" loading={size === 'xl' ? 'eager' : 'lazy'} decoding="async" onError={(event) => { event.currentTarget.style.display = 'none'; }} className="absolute inset-0 h-full w-full rounded-full object-cover" />}
    </span>
      {user?.profileSticker && ['md', 'lg', 'xl'].includes(size) && <span className={`profile-sticker-badge ${size === 'md' ? 'profile-sticker-small' : ''}`} aria-label="Profile sticker">{user.profileSticker}</span>}
      {isOnline && (
        <span
          className="absolute bottom-0 right-0 h-2.5 w-2.5 rounded-full border-2 border-surface bg-active"
          aria-label="Online"
        />
      )}
    </span>
  );
  return showRing ? <span className="social-ring inline-flex shrink-0 rounded-full">{avatar}</span> : avatar;
}
