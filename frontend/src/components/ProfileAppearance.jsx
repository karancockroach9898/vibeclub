import { ImagePlus, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { prepareProfileImage, profileMediaUrl } from '../lib/profileMedia';
import Avatar from './Avatar';

export const COVER_STYLES = ['violet', 'ocean', 'sunset', 'forest'];
const STICKERS = ['🚀', '✨', '🔥', '🎨', '💻', '🌱', '⚡', '🛠️', '🎯', '🌈', '🪐', '💡'];

export function ProfileCover({ user, className = '' }) {
  const photo = profileMediaUrl(user, 'cover');
  return <div data-photo={photo ? true : undefined} className={`profile-cover profile-cover-${user?.coverStyle || 'violet'} ${className}`} style={photo ? { backgroundImage: `url("${photo}")`, backgroundSize: 'cover', backgroundPosition: 'center' } : undefined} />;
}

export default function ProfileAppearance({ user, onChange, onBusyChange }) {
  const [busy, setBusy] = useState('');
  const [error, setError] = useState('');
  async function selectPhoto(event, kind) {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    setBusy(kind);
    onBusyChange?.(true);
    setError('');
    try {
      onChange(kind === 'avatar' ? 'avatarPhoto' : 'coverPhoto', await prepareProfileImage(file, kind));
    } catch (err) {
      setError(err.message || 'Could not read this image.');
    } finally {
      setBusy('');
      onBusyChange?.(false);
    }
  }
  return (
    <fieldset className="profile-appearance space-y-4 rounded-2xl border border-line bg-canvas/60 p-4">
      <legend className="px-1 text-sm font-bold text-ink">Profile appearance</legend>
      <div className="flex items-center gap-4">
        <Avatar user={user} size="lg" />
        <div className="min-w-0 flex-1">
          <p className="text-sm font-semibold text-ink">Profile photo</p>
          <div className="mt-2 flex flex-wrap items-center gap-2">
            <label className="profile-upload"><ImagePlus size={15} />{busy === 'avatar' ? 'Preparing…' : 'Upload photo'}<input type="file" accept="image/jpeg,image/png,image/webp" disabled={Boolean(busy)} onChange={(e) => selectPhoto(e, 'avatar')} /></label>
            {profileMediaUrl(user, 'avatar') && <button type="button" className="profile-remove" onClick={() => onChange('avatarPhoto', '')} aria-label="Remove profile photo"><Trash2 size={15} /></button>}
          </div>
        </div>
      </div>
      <div>
        <p className="mb-2 text-sm font-semibold text-ink">Cover image</p>
        <ProfileCover user={user} className="h-20 rounded-xl" />
        <div className="mt-2 flex flex-wrap items-center gap-2">
          <label className="profile-upload"><ImagePlus size={15} />{busy === 'cover' ? 'Preparing…' : 'Upload cover'}<input type="file" accept="image/jpeg,image/png,image/webp" disabled={Boolean(busy)} onChange={(e) => selectPhoto(e, 'cover')} /></label>
          {profileMediaUrl(user, 'cover') && <button type="button" className="profile-remove" onClick={() => onChange('coverPhoto', '')} aria-label="Remove cover"><Trash2 size={15} /></button>}
        </div>
        <div className="mt-3 flex flex-wrap gap-2">
          {COVER_STYLES.map((style) => <button key={style} type="button" aria-pressed={user.coverStyle === style} onClick={() => { onChange('coverStyle', style); onChange('coverPhoto', ''); }} className={`cover-swatch profile-cover-${style} ${user.coverStyle === style ? 'selected' : ''}`} aria-label={`${style} cover`} />)}
        </div>
      </div>
      <div>
        <p className="mb-2 text-sm font-semibold text-ink">Profile sticker</p>
        <div className="flex flex-wrap gap-2">
          {['', ...STICKERS].map((sticker) => <button key={sticker || 'none'} type="button" aria-label={sticker ? `Select ${sticker} sticker` : 'No sticker'} aria-pressed={(user.profileSticker || '') === sticker} onClick={() => onChange('profileSticker', sticker)} className={`sticker-option ${(user.profileSticker || '') === sticker ? 'selected' : ''}`}>{sticker || 'None'}</button>)}
        </div>
      </div>
      {error && <p role="alert" className="text-sm text-red-600 dark:text-red-300">{error}</p>}
    </fieldset>
  );
}
