import { useState } from 'react';
import { ImagePlus, X } from 'lucide-react';
import { prepareProfileImage } from '../lib/profileMedia';
import { apiFetch } from '../lib/api';

export default function RoomAppearance({ group, onClose, onSaved }) {
  const [theme, setTheme] = useState(group.roomTheme || 'violet');
  const [images, setImages] = useState({});
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  async function upload(event, kind) {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    setBusy(true);
    try {
      const image = await prepareProfileImage(file, kind === 'roomLogo' ? 'avatar' : 'cover');
      setImages((current) => ({ ...current, [kind]: image }));
      setError('');
    } catch (err) { setError(err.message); }
    finally { setBusy(false); }
  }
  async function save() {
    setBusy(true);
    try {
      const result = await apiFetch(`/api/groups/${group._id}/appearance`, { method: 'PATCH', body: { roomTheme: theme, ...images } });
      onSaved(result);
      onClose();
    } catch (err) { setError(err.message); }
    finally { setBusy(false); }
  }
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4" onMouseDown={(e) => { if (e.target === e.currentTarget && !busy) onClose(); }}>
      <section role="dialog" aria-modal="true" aria-label="Room appearance" className="w-full max-w-md space-y-5 rounded-2xl border border-line bg-surface p-5 shadow-popover">
        <div className="flex items-center justify-between"><h2 className="text-lg font-bold text-ink">Room appearance</h2><button disabled={busy} onClick={onClose} aria-label="Close"><X size={20} /></button></div>
        <div className="flex gap-2">
          {['violet', 'ocean', 'sunset', 'forest'].map((item) => <button type="button" key={item} aria-label={item} aria-pressed={theme === item} onClick={() => setTheme(item)} className={`cover-swatch profile-cover-${item} ${theme === item ? 'selected' : ''}`} />)}
        </div>
        {['roomCover', 'roomLogo'].map((kind) => <div key={kind} className="flex flex-wrap items-center gap-2">
          {images[kind] && <img src={images[kind]} alt="Preview" className="h-12 w-16 rounded-lg object-cover" />}
          <label className="profile-upload"><ImagePlus size={15} />{kind === 'roomCover' ? 'Upload cover' : 'Upload logo'}<input type="file" accept="image/jpeg,image/png,image/webp" disabled={busy} onChange={(e) => upload(e, kind)} /></label>
          <button type="button" className="text-xs text-muted" onClick={() => setImages((current) => ({ ...current, [kind]: '' }))}>Use default</button>
        </div>)}
        {error && <p role="alert" className="text-sm text-red-600">{error}</p>}
        <button disabled={busy} onClick={save} className="w-full rounded-xl bg-accent px-4 py-3 text-sm font-bold text-white disabled:opacity-50">{busy ? 'Working…' : 'Save appearance'}</button>
      </section>
    </div>
  );
}
