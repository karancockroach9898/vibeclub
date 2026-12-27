import { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { apiFetch } from '../lib/api';
import RoomAppearance from '../components/RoomAppearance';
import { Button, Card, Field, Input, PageHeader, Select, Textarea } from '../components/ui';

export default function RoomEditPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [group, setGroup] = useState(null);
  const [appearance, setAppearance] = useState(false);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  useEffect(() => {
    let active = true;
    const controller = new AbortController();
    apiFetch('/api/groups/' + id, { signal: controller.signal }).then((data) => {
      if (!active) return;
      if (!data.group.isCreator) { setError('Only the room host can edit this room.'); return; }
      setGroup(data.group);
    }).catch((e) => { if (active && e.name !== 'AbortError') setError(e.message); });
    return () => { active = false; controller.abort(); };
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

  return (
    <div className="mx-auto max-w-2xl space-y-5 px-4 py-8 sm:px-7">
      <PageHeader backTo={'/rooms/' + id} backLabel="Back to room" eyebrow="Room settings" title="Edit room" description="Update room details, capacity and artwork." />
      {error && <div role="alert" className="rounded-xl border border-danger/40 bg-danger-soft px-4 py-3 text-sm text-danger">{error}</div>}
      {group && (
        <Card as="form" padded onSubmit={save} className="space-y-4">
          <Field label="Room name" htmlFor="room-title" required>
            {({ id: fieldId }) => <Input id={fieldId} required maxLength={120} value={group.title} onChange={(e) => update('title', e.target.value)} />}
          </Field>
          <Field label="Description" htmlFor="room-description" required>
            {({ id: fieldId }) => <Textarea id={fieldId} required rows={4} maxLength={2000} value={group.description} onChange={(e) => update('description', e.target.value)} />}
          </Field>
          <Field label="Category" htmlFor="room-vibe" required>
            {({ id: fieldId }) => <Input id={fieldId} required maxLength={40} value={group.vibeTag} onChange={(e) => update('vibeTag', e.target.value)} />}
          </Field>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Stage" htmlFor="room-stage">
              {({ id: fieldId }) => (
                <Select id={fieldId} value={group.stage} onChange={(e) => update('stage', e.target.value)}>
                  {['Idea', 'Building', 'Launched'].map((option) => <option key={option}>{option}</option>)}
                </Select>
              )}
            </Field>
            <Field label="Capacity" htmlFor="room-capacity">
              {({ id: fieldId }) => <Input id={fieldId} type="number" min="2" max="100" required value={group.maxMembers} onChange={(e) => update('maxMembers', e.target.value)} />}
            </Field>
          </div>
          <label className="flex items-center gap-2 text-sm text-ink">
            <input type="checkbox" checked={group.isOpen} onChange={(e) => update('isOpen', e.target.checked)} className="h-4 w-4 accent-accent" />
            Accept join requests
          </label>
          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-line pt-4">
            <Button variant="secondary" onClick={() => setAppearance(true)}>Customize cover and logo</Button>
            <Button type="submit" loading={saving}>{saving ? 'Saving…' : 'Save room'}</Button>
          </div>
        </Card>
      )}
      {appearance && group && <RoomAppearance group={group} onClose={() => setAppearance(false)} onSaved={(data) => setGroup((g) => ({ ...g, ...data }))} />}
    </div>
  );
}
