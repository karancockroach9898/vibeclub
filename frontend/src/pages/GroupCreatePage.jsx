import { useMemo, useState } from 'react';
import { ArrowLeft, ArrowRight, Users } from 'lucide-react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { apiFetch } from '../lib/api';
import GroupCard from '../components/GroupCard';
import { prepareProfileImage } from '../lib/profileMedia';

const INITIAL_FORM = {
  title: '',
  description: '',
  vibeTag: 'Tech Builders',
  stage: 'Idea',
  requiredRoles: '',
  maxMembers: 8,
};

export default function GroupCreatePage() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [form, setForm] = useState(INITIAL_FORM);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const [appearance, setAppearance] = useState({ roomTheme: 'violet' });
  const [preparing, setPreparing] = useState(false);

  const previewGroup = useMemo(() => ({
    ...form,
    ...appearance,
    roomCoverPreview: appearance.roomCover,
    title: form.title || 'Your group title',
    description: form.requiredRoles
      ? `Looking for: ${form.requiredRoles}\n${form.description}`
      : form.description,
    creatorId: user,
    memberCount: user ? 1 : 0,
    memberPreviews: user ? [user] : [],
    maxMembers: Number(form.maxMembers) || 8,
    isOpen: true,
  }), [form, user, appearance]);

  if (!user) return <Navigate to="/auth" replace />;

  function updateField(field, value) {
    setForm((current) => ({ ...current, [field]: value }));
  }

  async function uploadArt(event, field) {
    const file = event.target.files?.[0]; event.target.value = '';
    if (!file) return;
    setPreparing(true);
    try {
      const image = await prepareProfileImage(file, field === 'roomLogo' ? 'avatar' : 'cover');
      setAppearance((current) => ({ ...current, [field]: image }));
      setError('');
    } catch (e) { setError(e.message); } finally { setPreparing(false); }
  }

  async function handleSubmit(event) {
    event.preventDefault();
    if (!user) {
      navigate('/auth');
      return;
    }
    setError('');
    setSaving(true);
    try {
      const description = [
        form.requiredRoles.trim() ? `Looking for: ${form.requiredRoles.trim()}` : '',
        form.description.trim(),
      ].filter(Boolean).join('\n');
      const data = await apiFetch('/api/groups', {
        method: 'POST',
        body: {
          title: form.title.trim(),
          description,
          vibeTag: form.vibeTag,
          stage: form.stage,
          maxMembers: Number(form.maxMembers) || 8,
          ...appearance,
        },
      });
      navigate(`/groups/${data.group._id}`);
    } catch (err) {
      setError(err.message || 'Could not create the group.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="mx-auto max-w-6xl px-4 py-6 sm:px-7 md:py-10">
      <Link to="/explore" className="inline-flex items-center gap-2 text-sm font-medium text-muted hover:text-ink"><ArrowLeft size={17} />Back to explore</Link>
      <div className="mt-6 grid items-start gap-8 lg:grid-cols-[minmax(0,1fr)_minmax(340px,0.9fr)]">
        <section>
          <div className="mb-6">
            <p className="text-xs font-semibold uppercase tracking-[0.14em] text-muted">Create a focused space</p>
            <h1 className="mt-2 text-3xl font-bold tracking-tight text-ink">Make room to build.</h1>
            <p className="mt-2 text-sm leading-6 text-muted">Set a clear direction and invite the right collaborators.</p>
          </div>
          <form onSubmit={handleSubmit} className="space-y-5 rounded-2xl border border-line bg-surface p-5 shadow-card sm:p-7">
            <label className="block">
              <span className="mb-1.5 block text-sm font-semibold text-ink">Group name</span>
              <input required maxLength={120} value={form.title} onChange={(event) => updateField('title', event.target.value)} placeholder="e.g. Build a better finance app" className="w-full rounded-xl border border-line bg-canvas px-4 py-3 text-sm text-ink outline-none focus:border-accent" />
            </label>
            <label className="block">
              <span className="mb-1.5 block text-sm font-semibold text-ink">What are you building?</span>
              <textarea required maxLength={1000} rows={4} value={form.description} onChange={(event) => updateField('description', event.target.value)} placeholder="Share the purpose, pace, and kind of collaboration you have in mind." className="w-full resize-y rounded-xl border border-line bg-canvas px-4 py-3 text-sm leading-6 text-ink outline-none focus:border-accent" />
            </label>
            <div className="grid gap-4 sm:grid-cols-2">
              <label className="block">
                <span className="mb-1.5 block text-sm font-semibold text-ink">Vibe</span>
                <select value={form.vibeTag} onChange={(event) => updateField('vibeTag', event.target.value)} className="w-full rounded-xl border border-line bg-canvas px-4 py-3 text-sm text-ink outline-none focus:border-accent">
                  {['Startup Hustle', 'Website Selling', 'Tech Builders', 'Design & Growth', 'Chill Brainstorm', 'Technology', 'Artificial Intelligence', 'Gaming', 'Music', 'Education', 'Study Groups', 'Startups', 'Design', 'Entertainment', 'Science', 'General Discussion'].map((vibe) => <option key={vibe}>{vibe}</option>)}
                </select>
              </label>
              <label className="block">
                <span className="mb-1.5 block text-sm font-semibold text-ink">Target stage</span>
                <select value={form.stage} onChange={(event) => updateField('stage', event.target.value)} className="w-full rounded-xl border border-line bg-canvas px-4 py-3 text-sm text-ink outline-none focus:border-accent">
                  {['Idea', 'Building', 'Launched'].map((stage) => <option key={stage}>{stage}</option>)}
                </select>
              </label>
            </div>
            <fieldset className="space-y-3 rounded-xl border border-line p-4">
              <legend className="px-1 text-sm font-semibold text-ink">Room appearance</legend>
              <div className="flex gap-3">{['violet', 'ocean', 'sunset', 'forest'].map((theme) => <button key={theme} type="button" aria-label={theme} aria-pressed={appearance.roomTheme === theme} onClick={() => setAppearance((a) => ({ ...a, roomTheme: theme }))} className={`cover-swatch profile-cover-${theme} ${appearance.roomTheme === theme ? 'selected' : ''}`} />)}</div>
              {['roomCover', 'roomLogo'].map((field) => <label key={field} className="upload-control mr-2">{field === 'roomCover' ? 'Upload cover' : 'Upload logo'}<input type="file" accept="image/jpeg,image/png,image/webp" disabled={preparing} onChange={(e) => uploadArt(e, field)} /></label>)}
              {appearance.roomLogo && <img src={appearance.roomLogo} alt="Room logo preview" className="h-12 w-12 rounded-xl object-cover" />}
            </fieldset>
            <div className="grid gap-4 sm:grid-cols-2">
              <label className="block">
                <span className="mb-1.5 block text-sm font-semibold text-ink">Roles you need</span>
                <input maxLength={120} value={form.requiredRoles} onChange={(event) => updateField('requiredRoles', event.target.value)} placeholder="e.g. design, growth" className="w-full rounded-xl border border-line bg-canvas px-4 py-3 text-sm text-ink outline-none focus:border-accent" />
                <span className="mt-1 block text-xs text-muted">Shown in your group description.</span>
              </label>
              <label className="block">
                <span className="mb-1.5 block text-sm font-semibold text-ink">Member capacity</span>
                <select value={form.maxMembers} onChange={(event) => updateField('maxMembers', event.target.value)} className="w-full rounded-xl border border-line bg-canvas px-4 py-3 text-sm text-ink outline-none focus:border-accent">
                  {[3, 4, 5, 6, 8, 10, 12, 16].map((count) => <option key={count} value={count}>{count} members</option>)}
                </select>
              </label>
            </div>
            {error && <p role="alert" className="rounded-xl border border-danger/40 bg-danger-soft px-3 py-2 text-sm text-danger">{error}</p>}
            <button disabled={saving || preparing} className="inline-flex w-full items-center justify-center gap-2 rounded-full bg-accent px-5 py-3 text-sm font-semibold text-white hover:bg-accent-hover disabled:opacity-60">
              <Users size={17} strokeWidth={1.75} />{saving ? 'Creating group…' : 'Create group'}<ArrowRight size={17} strokeWidth={1.75} />
            </button>
          </form>
        </section>
        <aside className="lg:sticky lg:top-8">
          <div className="mb-3">
            <h2 className="text-base font-semibold text-ink">Live preview</h2>
            <p className="mt-1 text-sm text-muted">This is how your room will appear in Explore.</p>
          </div>
          <GroupCard group={previewGroup} preview />
          <p className="mt-3 text-xs leading-5 text-muted">You can edit your room details after it is created.</p>
        </aside>
      </div>
    </div>
  );
}
