import { useEffect, useState } from 'react';
import { Link, Navigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import Avatar from '../components/Avatar';
import { apiFetch } from '../lib/api';

const COLOR_SWATCHES = ['#0F766E', '#B45309', '#9A3412', '#4D7C0F', '#1D4ED8', '#BE123C'];
const TABS = ['My Groups', 'My Articles', 'Saved'];

export default function ProfilePage() {
  const { user, setUser } = useAuth();
  const [form, setForm] = useState(null);
  const [groups, setGroups] = useState([]);
  const [articles, setArticles] = useState([]);
  const [savedGroupItems, setSavedGroupItems] = useState([]);
  const [savedArticleItems, setSavedArticleItems] = useState([]);
  const [activeTab, setActiveTab] = useState(TABS[0]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  useEffect(() => {
    let active = true;
    apiFetch('/api/users/me')
      .then((data) => {
        if (!active) return;
        const profile = data.user;
        setUser(profile);
        setForm({
          name: profile.name || '',
          roleBadge: profile.roleBadge || 'Builder',
          location: profile.location || '',
          currentlyBuilding: profile.currentlyBuilding || '',
          vibeTag: profile.vibeTag || '',
          skills: (profile.skills || []).join(', '),
          bio: profile.bio || '',
          avatarColor: profile.avatarColor || '#0F766E',
        });
        setGroups(data.groups || []);
        setArticles(data.articles || []);
        setSavedGroupItems(data.savedGroupItems || []);
        setSavedArticleItems(data.savedArticleItems || []);
      })
      .catch((err) => setError(err.message))
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [setUser]);

  if (!user) return <Navigate to="/auth" replace />;
  if (loading) {
    return <div className="mx-auto max-w-4xl px-4 py-10 text-sm text-muted">Loading profile...</div>;
  }
  if (!form) {
    return <div className="mx-auto max-w-4xl px-4 py-10 text-sm text-red-600">{error || 'Unable to load profile.'}</div>;
  }

  function updateField(field, value) {
    setForm((current) => ({ ...current, [field]: value }));
  }

  async function handleSubmit(event) {
    event.preventDefault();
    setSaving(true);
    setError('');
    setNotice('');
    try {
      const payload = {
        ...form,
        skills: form.skills.split(',').map((skill) => skill.trim()).filter(Boolean),
      };
      const data = await apiFetch('/api/users/me', { method: 'PATCH', body: payload });
      setUser(data.user);
      setForm((current) => ({ ...current, skills: (data.user.skills || []).join(', ') }));
      setNotice('Profile saved.');
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="mx-auto max-w-4xl px-4 py-6 sm:py-10">
      <header className="mb-6 flex items-center gap-4">
        <Avatar user={{ ...user, ...form }} size="lg" />
        <div>
          <p className="text-xs font-semibold uppercase tracking-wide text-accent">Builder profile</p>
          <h1 className="text-2xl font-bold text-ink">Make your work visible.</h1>
          <p className="mt-1 text-sm text-muted">Help the right people find you and build together.</p>
        </div>
      </header>

      <form onSubmit={handleSubmit} className="rounded-2xl border border-line bg-surface p-4 shadow-sm sm:p-6">
        <div className="grid gap-4 sm:grid-cols-2">
          <label className="text-sm font-medium text-ink">
            Name
            <input required maxLength={80} value={form.name} onChange={(e) => updateField('name', e.target.value)} className="mt-1.5 w-full rounded-lg border border-line bg-canvas px-3 py-2 text-sm text-ink focus:border-accent focus:outline-none" />
          </label>
          <label className="text-sm font-medium text-ink">
            Role badge
            <input maxLength={40} value={form.roleBadge} onChange={(e) => updateField('roleBadge', e.target.value)} placeholder="Builder" className="mt-1.5 w-full rounded-lg border border-line bg-canvas px-3 py-2 text-sm text-ink focus:border-accent focus:outline-none" />
          </label>
          <label className="text-sm font-medium text-ink">
            Location
            <input maxLength={100} value={form.location} onChange={(e) => updateField('location', e.target.value)} placeholder="City, Country" className="mt-1.5 w-full rounded-lg border border-line bg-canvas px-3 py-2 text-sm text-ink focus:border-accent focus:outline-none" />
          </label>
          <label className="text-sm font-medium text-ink">
            Currently building
            <input maxLength={160} value={form.currentlyBuilding} onChange={(e) => updateField('currentlyBuilding', e.target.value)} placeholder="What are you working on?" className="mt-1.5 w-full rounded-lg border border-line bg-canvas px-3 py-2 text-sm text-ink focus:border-accent focus:outline-none" />
          </label>
          <label className="text-sm font-medium text-ink">
            Vibe
            <input maxLength={40} value={form.vibeTag} onChange={(e) => updateField('vibeTag', e.target.value)} placeholder="AI, climate, indie..." className="mt-1.5 w-full rounded-lg border border-line bg-canvas px-3 py-2 text-sm text-ink focus:border-accent focus:outline-none" />
          </label>
          <label className="text-sm font-medium text-ink">
            Skills <span className="font-normal text-muted">(comma separated)</span>
            <input value={form.skills} onChange={(e) => updateField('skills', e.target.value)} placeholder="Design, React, marketing" className="mt-1.5 w-full rounded-lg border border-line bg-canvas px-3 py-2 text-sm text-ink focus:border-accent focus:outline-none" />
          </label>
          <label className="text-sm font-medium text-ink sm:col-span-2">
            Bio
            <textarea rows={4} maxLength={500} value={form.bio} onChange={(e) => updateField('bio', e.target.value)} className="mt-1.5 w-full resize-y rounded-lg border border-line bg-canvas px-3 py-2 text-sm text-ink focus:border-accent focus:outline-none" />
          </label>
        </div>

        <fieldset className="mt-5">
          <legend className="text-sm font-medium text-ink">Avatar color</legend>
          <div className="mt-2 flex flex-wrap gap-3">
            {COLOR_SWATCHES.map((color) => (
              <button
                key={color}
                type="button"
                aria-label={`Select avatar color ${color}`}
                aria-pressed={form.avatarColor === color}
                onClick={() => updateField('avatarColor', color)}
                className={`h-8 w-8 rounded-full ring-offset-2 ring-offset-surface ${form.avatarColor === color ? 'ring-2 ring-accent' : 'ring-1 ring-line'}`}
                style={{ backgroundColor: color }}
              />
            ))}
          </div>
        </fieldset>

        {(error || notice) && <p className={`mt-4 text-sm ${error ? 'text-red-600 dark:text-red-400' : 'text-accent'}`}>{error || notice}</p>}
        <div className="mt-5 flex justify-end">
          <button type="submit" disabled={saving} className="rounded-lg bg-accent px-4 py-2 text-sm font-semibold text-white hover:bg-accent-hover disabled:opacity-50">
            {saving ? 'Saving...' : 'Save profile'}
          </button>
        </div>
      </form>

      <section className="mt-8">
        <div className="flex gap-2 border-b border-line">
          {TABS.map((tab) => (
            <button key={tab} onClick={() => setActiveTab(tab)} className={`border-b-2 px-3 py-2 text-sm font-medium ${activeTab === tab ? 'border-accent text-accent' : 'border-transparent text-muted hover:text-ink'}`}>
              {tab}
            </button>
          ))}
        </div>
        {activeTab === 'My Groups' ? (
          <div className="grid gap-3 py-4 sm:grid-cols-2">
            {groups.length ? groups.map((group) => (
              <Link key={group._id} to={`/groups/${group._id}`} className="rounded-xl border border-line bg-surface p-4 hover:border-accent">
                <h2 className="font-semibold text-ink">{group.title}</h2>
                <p className="mt-1 text-xs text-muted">#{group.vibeTag} · {group.stage}</p>
              </Link>
            )) : <p className="py-3 text-sm text-muted">No accepted group memberships yet.</p>}
          </div>
        ) : activeTab === 'My Articles' ? (
          <div className="space-y-3 py-4">
            {articles.length ? articles.map((article) => (
              <article key={article._id} className="rounded-xl border border-line bg-surface p-4">
                <h2 className="font-semibold text-ink">{article.title}</h2>
                <p className="mt-1 text-xs text-muted">#{article.tag}</p>
                <p className="mt-2 line-clamp-3 text-sm text-muted">{article.content}</p>
              </article>
            )) : <p className="py-3 text-sm text-muted">No articles published yet.</p>}
          </div>
        ) : (
          <div className="grid gap-5 py-4 sm:grid-cols-2">
            <div className="space-y-2">
              <h2 className="text-sm font-semibold text-ink">Saved groups</h2>
              {savedGroupItems.length ? savedGroupItems.map((group) => (
                <Link key={group._id} to={`/groups/${group._id}`} className="block rounded-xl border border-line bg-surface p-3 hover:border-accent">
                  <span className="text-sm font-medium text-ink">{group.title}</span>
                  <span className="mt-1 block text-xs text-muted">#{group.vibeTag} · {group.stage}</span>
                </Link>
              )) : <p className="text-sm text-muted">No saved groups yet.</p>}
            </div>
            <div className="space-y-2">
              <h2 className="text-sm font-semibold text-ink">Saved articles</h2>
              {savedArticleItems.length ? savedArticleItems.map((article) => (
                <Link key={article._id} to={`/articles#article-${article._id}`} className="block rounded-xl border border-line bg-surface p-3 hover:border-accent">
                  <span className="text-sm font-medium text-ink">{article.title}</span>
                  <span className="mt-1 block text-xs text-muted">#{article.tag}</span>
                </Link>
              )) : <p className="text-sm text-muted">No saved articles yet.</p>}
            </div>
          </div>
        )}
      </section>
    </div>
  );
}
