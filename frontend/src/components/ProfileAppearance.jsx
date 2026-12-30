import { ImagePlus, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { prepareProfileImage, profileMediaUrl } from '../lib/profileMedia';
import Avatar from './Avatar';
import { Button } from './ui';

export const COVER_STYLES = ['violet', 'ocean', 'sunset', 'forest'];
const BUILDER_ROLES = ['', 'Founder', 'AI Engineer', 'Product Designer', 'Open to Collab', 'Raising Pre-Seed'];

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
            <label className="upload-control"><ImagePlus size={15} />{busy === 'avatar' ? 'Preparing…' : 'Upload photo'}<input type="file" accept="image/jpeg,image/png,image/webp" disabled={Boolean(busy)} onChange={(e) => selectPhoto(e, 'avatar')} /></label>
            {profileMediaUrl(user, 'avatar') && <Button variant="ghost" size="icon" onClick={() => onChange('avatarPhoto', '')} aria-label="Remove profile photo" leftIcon={<Trash2 size={15} />} />}
          </div>
        </div>
      </div>
      <div>
        <p className="mb-2 text-sm font-semibold text-ink">Cover image</p>
        <ProfileCover user={user} className="h-20 rounded-xl" />
        <div className="mt-2 flex flex-wrap items-center gap-2">
          <label className="upload-control"><ImagePlus size={15} />{busy === 'cover' ? 'Preparing…' : 'Upload cover'}<input type="file" accept="image/jpeg,image/png,image/webp" disabled={Boolean(busy)} onChange={(e) => selectPhoto(e, 'cover')} /></label>
          {profileMediaUrl(user, 'cover') && <Button variant="ghost" size="icon" onClick={() => onChange('coverPhoto', '')} aria-label="Remove cover" leftIcon={<Trash2 size={15} />} />}
        </div>
        <div className="mt-3 flex flex-wrap gap-2">
          {COVER_STYLES.map((style) => <button key={style} type="button" aria-pressed={user.coverStyle === style} onClick={() => { onChange('coverStyle', style); onChange('coverPhoto', ''); }} className={`cover-swatch profile-cover-${style} ${user.coverStyle === style ? 'selected' : ''}`} aria-label={`${style} cover`} />)}
        </div>
      </div>
      <div>
        <p className="mb-2 text-sm font-semibold text-ink">Builder badge</p>
        <div className="flex flex-wrap gap-2">
          {BUILDER_ROLES.map((role) => <button key={role || 'none'} type="button" aria-label={role ? `Select ${role} badge` : 'No badge'} aria-pressed={(user.profileSticker || '') === role} onClick={() => onChange('profileSticker', role)} className={`role-option ${(user.profileSticker || '') === role ? 'selected' : ''}`}>{role || 'None'}</button>)}
        </div>
      </div>
      {error && <p role="alert" className="text-sm text-danger">{error}</p>}
    </fieldset>
  );
}
