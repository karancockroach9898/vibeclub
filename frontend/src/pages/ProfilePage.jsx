import { useEffect, useState } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import { Bookmark, BookOpen, Grid3X3, LogOut, MapPin, Pencil, Share2, ShieldCheck, X } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import Avatar from '../components/Avatar';
import { apiFetch } from '../lib/api';
import Skeleton from '../components/Skeleton';
import { useToast } from '../components/Toast';

const COLOR_SWATCHES = ['#0F766E', '#B45309', '#9A3412', '#4D7C0F', '#1D4ED8', '#BE123C'];
const TABS = ['My Rooms', 'My Articles', 'Bookmarks'];

export default function ProfilePage() {
  const { user, setUser, logout } = useAuth();
  const navigate = useNavigate();
  const showToast = useToast();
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
  const [editing, setEditing] = useState(false);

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
    return <div className="mx-auto max-w-4xl space-y-4 px-4 py-10"><Skeleton className="h-52 rounded-3xl" /><Skeleton className="h-96 rounded-3xl" /></div>;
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
      setEditing(false);
      showToast('Profile updated.');
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  }

  async function handleShareProfile() {
    try {
      await navigator.clipboard.writeText(`${window.location.origin}/profile`);
      showToast('Profile link copied.');
    } catch (err) {
      showToast(err.message || 'Could not copy profile link.', 'error');
    }
  }

  function handleLogout() {
    logout();
    navigate('/auth');
  }

  const createdGroupsCount = groups.filter((group) => (
    String(group.creatorId?._id || group.creatorId) === String(user._id)
  )).length;

  return (
    <div className="mx-auto max-w-4xl px-4 py-6 sm:py-10">
      <header className="rounded-2xl border border-line bg-surface p-5 shadow-card sm:p-8">
        <div className="flex items-center gap-5 sm:gap-9">
          <Avatar user={{ ...user, ...form }} size="xl" showOnline showRing />
          <div className="grid min-w-0 flex-1 grid-cols-3 text-center">
            {[['Groups Created', createdGroupsCount], ['Articles Authored', articles.length], ['Saved Items', savedGroupItems.length + savedArticleItems.length]].map(([label, count]) => (
              <div key={label}><p className="text-xl font-extrabold text-ink sm:text-2xl">{count}</p><p className="mt-1 text-xs text-muted">{label}</p></div>
            ))}
          </div>
        </div>
        <div className="mt-5">
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-xl font-extrabold text-ink">{form.name}</h1>
            <span className="rounded-full bg-accent-soft px-3 py-1 text-xs font-semibold text-accent">{form.roleBadge || 'Builder'}</span>
          </div>
          {form.location && <p className="mt-1 inline-flex items-center gap-1 text-xs text-muted"><MapPin size={13} />{form.location}</p>}
          <p className="mt-3 text-sm font-semibold text-ink">Currently building: <span className="font-medium text-muted">{form.currentlyBuilding || 'Something new'}</span></p>
          {form.vibeTag && <p className="mt-2 text-sm text-muted">Vibe: <span className="font-medium text-ink">{form.vibeTag}</span></p>}
          {form.bio && <p className="mt-2 whitespace-pre-wrap text-sm leading-6 text-muted">{form.bio}</p>}
          {(form.skills || '').split(',').map((skill) => skill.trim()).filter(Boolean).length > 0 && (
            <div className="mt-3 flex flex-wrap gap-2">
              {(form.skills || '').split(',').map((skill) => skill.trim()).filter(Boolean).map((skill) => <span key={skill} className="rounded-full bg-canvas px-3 py-1.5 text-xs font-medium text-muted">{skill}</span>)}
            </div>
          )}
        </div>
        <div className="mt-5 grid grid-cols-2 gap-2">
          <button onClick={() => setEditing(true)} className="inline-flex items-center justify-center gap-2 rounded-full bg-accent px-4 py-2.5 text-sm font-bold text-white hover:bg-accent-hover"><Pencil size={16} />Edit profile</button>
          <button onClick={handleShareProfile} className="inline-flex items-center justify-center gap-2 rounded-full border border-line bg-surface px-4 py-2.5 text-sm font-semibold text-ink hover:bg-canvas"><Share2 size={16} />Share profile</button>
        </div>
        <div className="mt-3 flex items-center justify-center gap-5">
          {user.role === 'admin' && <Link to="/admin" className="inline-flex items-center gap-1.5 text-xs font-semibold text-muted hover:text-accent"><ShieldCheck size={15} />Admin tools</Link>}
          <button onClick={handleLogout} className="inline-flex items-center gap-1.5 text-xs font-semibold text-muted hover:text-red-500"><LogOut size={15} />Log out</button>
        </div>
      </header>

      {editing && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/45 p-0 sm:items-center sm:p-4" onMouseDown={() => setEditing(false)}>
          <div className="max-h-[92dvh] w-full max-w-2xl overflow-y-auto rounded-t-3xl border border-line bg-surface p-5 pb-safe shadow-2xl sm:rounded-3xl sm:p-7" onMouseDown={(event) => event.stopPropagation()}>
            <div className="mb-5 flex items-center justify-between">
              <div><h2 className="text-xl font-extrabold text-ink">Edit profile</h2><p className="mt-1 text-xs text-muted">Make it feel like you.</p></div>
              <button onClick={() => setEditing(false)} aria-label="Close edit profile" className="rounded-full p-2 text-muted hover:bg-canvas"><X size={20} /></button>
            </div>
      <form onSubmit={handleSubmit} className="space-y-4">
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
          </div>
        </div>
      )}

      <section className="mt-8">
        <div className="grid grid-cols-3 gap-2 border-b border-line pb-2">
          {TABS.map((tab) => (
            <button key={tab} onClick={() => setActiveTab(tab)} className={`inline-flex items-center justify-center gap-2 rounded-full px-3 py-2.5 text-xs font-semibold transition ${activeTab === tab ? 'bg-accent text-white' : 'bg-surface text-muted hover:bg-canvas hover:text-ink'}`}>
              {tab === 'My Rooms' ? <Grid3X3 size={16} /> : tab === 'My Articles' ? <BookOpen size={16} /> : <Bookmark size={16} />}
              {tab}
            </button>
          ))}
        </div>
        {activeTab === 'My Rooms' ? (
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
              <Link key={article._id} to={`/articles/${article._id}`} className="block rounded-xl border border-line bg-surface p-4 hover:border-accent">
                <h2 className="font-semibold text-ink">{article.title}</h2>
                <p className="mt-1 text-xs text-muted">#{article.tag}</p>
                <p className="mt-2 line-clamp-3 text-sm text-muted">{article.content}</p>
              </Link>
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
                <Link key={article._id} to={`/articles/${article._id}`} className="block rounded-xl border border-line bg-surface p-3 hover:border-accent">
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
