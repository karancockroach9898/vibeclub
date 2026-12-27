import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { apiFetch } from '../lib/api';
import RoomAppearance from '../components/RoomAppearance';

export default function RoomEditPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [group, setGroup] = useState(null);
  const [appearance, setAppearance] = useState(false);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  useEffect(() => {
    let active = true;
    apiFetch('/api/groups/' + id).then((data) => {
      if (!active) return;
      if (!data.group.isCreator) { setError('Only the room host can edit this room.'); return; }
      setGroup(data.group);
    }).catch((e) => { if (active) setError(e.message); });
    return () => { active = false; };
  }, [id]);
  async function save(event) {
    event.preventDefault(); setSaving(true); setError('');
    try {
      const { title, description, vibeTag, stage, maxMembers, isOpen } = group;
      await apiFetch('/api/groups/' + id, { method: 'PATCH', body: { title, description, vibeTag, stage, maxMembers, isOpen } });
      navigate('/rooms/' + id);
    } catch (e) { setError(e.message); } finally { setSaving(false); }
  }
  const update = (key, value) => setGroup((g) => ({ ...g, [key]: value }));
  return <div className="mx-auto max-w-2xl space-y-5 p-6">
    <Link to={'/rooms/' + id} className="text-sm text-accent">← Room</Link>
    <h1 className="text-3xl font-bold text-ink">Edit room</h1>
    {error && <p role="alert" className="text-sm text-red-600">{error}</p>}
    {group && <form onSubmit={save} className="space-y-4 rounded-2xl border border-line bg-surface p-5">
      {[['title', 'Room name', 120], ['description', 'Description', 2000], ['vibeTag', 'Category', 40]].map(([key, label, max]) => <label key={key} className="block text-sm font-semibold text-ink">{label}
        {key === 'description' ? <textarea required rows={4} maxLength={max} value={group[key]} onChange={(e) => update(key, e.target.value)} className="profile-field" /> : <input required maxLength={max} value={group[key]} onChange={(e) => update(key, e.target.value)} className="profile-field" />}
      </label>)}
      <label className="block text-sm text-ink">Stage<select value={group.stage} onChange={(e) => update('stage', e.target.value)} className="profile-field">{['Idea', 'Building', 'Launched'].map((s) => <option key={s}>{s}</option>)}</select></label>
      <label className="block text-sm text-ink">Capacity<input type="number" min="2" max="100" required value={group.maxMembers} onChange={(e) => update('maxMembers', e.target.value)} className="profile-field" /></label>
      <label className="flex items-center gap-2 text-sm text-ink"><input type="checkbox" checked={group.isOpen} onChange={(e) => update('isOpen', e.target.checked)} />Accept join requests</label>
      <button type="button" onClick={() => setAppearance(true)} className="profile-upload">Customize cover and logo</button>
      <button disabled={saving} className="rounded-xl bg-accent px-4 py-3 text-sm font-bold text-white">{saving ? 'Saving…' : 'Save room'}</button>
    </form>}
    {appearance && group && <RoomAppearance group={group} onClose={() => setAppearance(false)} onSaved={(data) => setGroup((g) => ({ ...g, ...data }))} />}
  </div>;
}
