import { useEffect, useRef, useState } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import { Bookmark, BookOpen, Compass, Grid3X3, LogOut, MapPin, Pencil, ShieldCheck, X } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import Avatar from '../components/Avatar';
import { apiFetch } from '../lib/api';
import Skeleton from '../components/Skeleton';
import { useToast } from '../components/Toast';
import GroupArtwork from '../components/GroupArtwork';
import GroupCard from '../components/GroupCard';

const COLOR_SWATCHES = ['#0F766E', '#B45309', '#9A3412', '#4D7C0F', '#1D4ED8', '#BE123C'];
const TABS = ['My Rooms', 'My Articles', 'Bookmarks'];

export default function ProfilePage() {
  const { user, setUser, logout, onlineUsers } = useAuth();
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
  const [editing, setEditing] = useState(false);
  const [loadAttempt, setLoadAttempt] = useState(0);
  const editDialogRef = useRef(null);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError('');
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
  }, [setUser, loadAttempt]);

  useEffect(() => {
    if (!editing) return undefined;
    const previousFocus = document.activeElement;
    const firstField = editDialogRef.current?.querySelector('input, textarea, button');
    firstField?.focus();
    function handleKeyDown(event) {
      if (event.key === 'Escape') {
        event.preventDefault();
        setEditing(false);
        return;
      }
      if (event.key !== 'Tab') return;
      const focusable = editDialogRef.current?.querySelectorAll('button:not(:disabled), input:not(:disabled), textarea:not(:disabled)');
      if (!focusable?.length) return;
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    }
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('keydown', handleKeyDown);
      previousFocus?.focus?.();
    };
  }, [editing]);

  if (!user) return <Navigate to="/auth" replace />;
  if (loading) {
    return <div className="mx-auto max-w-4xl space-y-4 px-4 py-10"><Skeleton className="h-52 rounded-3xl" /><Skeleton className="h-96 rounded-3xl" /></div>;
  }
  if (!form) {
    return (
      <div className="mx-auto max-w-4xl px-4 py-10">
        <div className="rounded-2xl border border-line bg-surface px-6 py-12 text-center shadow-card">
          <h1 className="text-lg font-bold text-ink">Your profile couldn’t load</h1>
          <p role="alert" className="mt-2 text-sm text-muted">{error || 'Please try again in a moment.'}</p>
          <button type="button" onClick={() => setLoadAttempt((attempt) => attempt + 1)} className="mt-5 rounded-xl bg-accent px-4 py-2.5 text-sm font-semibold text-white hover:bg-accent-hover">Try again</button>
        </div>
      </div>
    );
  }

  function updateField(field, value) {
    setForm((current) => ({ ...current, [field]: value }));
  }

  async function handleSubmit(event) {
    event.preventDefault();
    setSaving(true);
    setError('');
    try {
      const payload = {
        ...form,
        skills: form.skills.split(',').map((skill) => skill.trim()).filter(Boolean),
      };
      const data = await apiFetch('/api/users/me', { method: 'PATCH', body: payload });
      setUser(data.user);
      setForm((current) => ({ ...current, skills: (data.user.skills || []).join(', ') }));
      setEditing(false);
      showToast('Profile updated.');
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  }

  function handleLogout() {
    logout();
    navigate('/auth');
  }

  const createdGroupsCount = groups.filter((group) => (
    String(group.creatorId?._id || group.creatorId) === String(user._id)
  )).length;

  async function removeSavedGroup(groupId) {
    try {
      const data = await apiFetch(`/api/users/me/save-group/${groupId}`, { method: 'POST' });
      setUser((current) => ({ ...current, ...data }));
      setSavedGroupItems((current) => current.filter((group) => String(group._id) !== String(groupId)));
      showToast('Group removed from saved.');
    } catch (err) {
      setError(err.message || 'Could not update saved groups.');
    }
  }

  async function removeSavedArticle(articleId) {
    try {
      const data = await apiFetch(`/api/users/me/save-article/${articleId}`, { method: 'POST' });
      setUser((current) => ({ ...current, ...data }));
      setSavedArticleItems((current) => current.filter((article) => String(article._id) !== String(articleId)));
      showToast('Article removed from saved.');
    } catch (err) {
      setError(err.message || 'Could not update saved articles.');
    }
  }

  return (
    <div className="mx-auto max-w-4xl px-4 py-6 sm:py-10">
      <header className="overflow-hidden rounded-[24px] border border-line bg-surface shadow-card">
        <div className="profile-cover relative h-28 px-5 sm:h-36 sm:px-7">
          <span className="absolute right-5 top-5 font-mono text-[9px] font-semibold uppercase tracking-[0.2em] text-accent/70 sm:right-7 sm:top-7">VibeClub · builder profile</span>
        </div>
        <div className="px-5 pb-5 sm:px-7 sm:pb-7">
          <div className="-mt-10 flex items-end justify-between gap-3">
            <Avatar user={{ ...user, ...form }} size="xl" showOnline showRing />
            <button type="button" onClick={() => setEditing(true)} className="mb-1 inline-flex items-center gap-2 rounded-xl bg-accent px-4 py-2.5 text-xs font-semibold text-white transition-colors hover:bg-accent-hover">
              <Pencil size={15} strokeWidth={1.75} />Edit profile
            </button>
          </div>
          <div className="mt-4">
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-2xl font-bold tracking-[-0.04em] text-ink">{form.name}</h1>
            <span className="rounded-md bg-accent-soft px-2.5 py-1 text-[11px] font-semibold text-accent">{form.roleBadge || 'Builder'}</span>
          </div>
          {form.location && <p className="mt-1.5 inline-flex items-center gap-1.5 text-xs text-muted"><MapPin size={13} strokeWidth={1.75} />{form.location}</p>}
          <p className="mt-3 text-sm font-medium text-ink">Currently building <span className="font-normal text-muted">{form.currentlyBuilding || 'Not shared yet'}</span></p>
          {form.vibeTag && <p className="mt-1.5 text-sm text-muted">Into <span className="font-medium text-ink">{form.vibeTag}</span></p>}
          {form.bio && <p className="mt-3 max-w-3xl whitespace-pre-wrap text-sm leading-6 text-muted">{form.bio}</p>}
          {(form.skills || '').split(',').map((skill) => skill.trim()).filter(Boolean).length > 0 && (
            <div className="mt-3 flex flex-wrap gap-2">
              {(form.skills || '').split(',').map((skill) => skill.trim()).filter(Boolean).map((skill) => <span key={skill} className="rounded-md border border-line bg-canvas px-2.5 py-1.5 text-[11px] font-medium text-muted">{skill}</span>)}
            </div>
          )}
          </div>
          <div className="mt-5 grid grid-cols-3 border-y border-line py-4">
            {[['Rooms created', createdGroupsCount], ['Articles', articles.length], ['Saved items', savedGroupItems.length + savedArticleItems.length]].map(([label, count]) => (
              <div key={label} className="px-2 text-center first:border-r first:border-line last:border-l last:border-line">
                <p className="font-mono text-lg font-semibold text-ink sm:text-xl">{count}</p>
                <p className="mt-1 text-[10px] font-medium uppercase tracking-wide text-muted">{label}</p>
              </div>
            ))}
          </div>
          <div className="mt-3 flex items-center gap-4">
            {user.role === 'admin' && <Link to="/admin" className="inline-flex items-center gap-1.5 text-xs font-semibold text-muted hover:text-accent"><ShieldCheck size={15} />Admin tools</Link>}
            <button onClick={handleLogout} className="inline-flex items-center gap-1.5 text-xs font-semibold text-muted transition-colors hover:text-red-500"><LogOut size={15} />Log out</button>
          </div>
        </div>
      </header>

      {error && !editing && <p role="alert" className="mt-4 rounded-xl border border-red-500/20 bg-red-500/5 px-4 py-3 text-sm text-red-700 dark:text-red-300">{error}</p>}

      {editing && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/45 p-0 backdrop-blur-sm sm:items-center sm:p-4" onMouseDown={(event) => { if (event.target === event.currentTarget) setEditing(false); }}>
          <div ref={editDialogRef} role="dialog" aria-modal="true" aria-labelledby="edit-profile-title" className="max-h-[92dvh] w-full max-w-2xl overflow-y-auto rounded-t-3xl border border-line bg-elevated p-5 pb-safe shadow-popover sm:rounded-3xl sm:p-7">
            <div className="mb-5 flex items-center justify-between">
              <div><h2 id="edit-profile-title" className="text-xl font-bold tracking-tight text-ink">Edit your profile</h2><p className="mt-1 text-xs text-muted">Make it easier for the right builders to find you.</p></div>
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

        {error && <p role="alert" className="mt-4 text-sm text-red-600 dark:text-red-400">{error}</p>}
        <div className="mt-5 flex justify-end">
          <button type="submit" disabled={saving} className="rounded-lg bg-accent px-4 py-2 text-sm font-semibold text-white hover:bg-accent-hover disabled:opacity-50">
            {saving ? 'Saving...' : 'Save profile'}
          </button>
        </div>
      </form>
          </div>
        </div>
      )}

      <section className="mt-9">
        <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
          <div>
            <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-muted">Your activity</p>
            <h2 className="mt-1 text-xl font-bold tracking-tight text-ink">A little more about your build.</h2>
          </div>
        </div>
        <div className="flex gap-1 overflow-x-auto border-b border-line pb-2">
          {TABS.map((tab) => (
            <button key={tab} onClick={() => setActiveTab(tab)} aria-pressed={activeTab === tab} className={`inline-flex shrink-0 items-center justify-center gap-2 rounded-lg px-3.5 py-2.5 text-xs font-semibold transition ${activeTab === tab ? 'bg-accent-soft text-accent' : 'text-muted hover:bg-canvas hover:text-ink'}`}>
              {tab === 'My Rooms' ? <Grid3X3 size={15} strokeWidth={1.75} /> : tab === 'My Articles' ? <BookOpen size={15} strokeWidth={1.75} /> : <Bookmark size={15} strokeWidth={1.75} />}
              {tab}
            </button>
          ))}
        </div>
        {activeTab === 'My Rooms' ? (
          <div className="group-grid gap-4 py-4">
            {groups.length ? groups.map((group) => (
              <GroupCard key={group._id} group={group} onlineUsers={onlineUsers} />
            )) : (
              <div className="col-span-full rounded-2xl border border-dashed border-line bg-surface px-6 py-10 text-center">
                <Grid3X3 size={20} className="mx-auto text-muted" strokeWidth={1.75} />
                <p className="mt-3 text-sm font-semibold text-ink">No rooms joined yet</p>
                <p className="mt-1 text-xs text-muted">Find a small team that fits the way you like to build.</p>
                <Link to="/explore" className="mt-4 inline-flex items-center gap-2 rounded-xl bg-accent px-4 py-2.5 text-xs font-semibold text-white hover:bg-accent-hover"><Compass size={15} />Explore rooms</Link>
              </div>
            )}
          </div>
        ) : activeTab === 'My Articles' ? (
          <div className="grid gap-3 py-4 sm:grid-cols-2">
            {articles.length ? articles.map((article) => (
              <Link key={article._id} to={`/articles/${article._id}`} className="group block rounded-2xl border border-line bg-surface p-5 transition-colors hover:border-accent/30 hover:bg-canvas">
                <div className="flex items-center justify-between gap-3">
                  <span className="rounded-md bg-accent-soft px-2 py-1 text-[10px] font-semibold text-accent">#{article.tag}</span>
                  <BookOpen size={16} className="text-muted transition-colors group-hover:text-accent" strokeWidth={1.75} />
                </div>
                <h3 className="mt-4 line-clamp-2 text-base font-bold tracking-tight text-ink">{article.title}</h3>
                <p className="mt-2 line-clamp-3 text-sm leading-6 text-muted">{article.content}</p>
              </Link>
            )) : (
              <div className="rounded-2xl border border-dashed border-line bg-surface px-6 py-10 text-center sm:col-span-2">
                <BookOpen size={20} className="mx-auto text-muted" strokeWidth={1.75} />
                <p className="mt-3 text-sm font-semibold text-ink">Your notes will show up here</p>
                <p className="mt-1 text-xs text-muted">Share what you learn while bringing an idea to life.</p>
                <Link to="/articles/new" className="mt-4 inline-flex items-center gap-2 rounded-xl border border-line px-4 py-2.5 text-xs font-semibold text-ink hover:bg-canvas"><Pencil size={14} />Write an article</Link>
              </div>
            )}
          </div>
        ) : (
          <div className="grid gap-6 py-4 xl:grid-cols-2">
            <div>
              <div className="mb-3 flex items-center justify-between"><h2 className="text-sm font-semibold text-ink">Saved groups</h2><span className="font-mono text-[10px] text-muted">{String(savedGroupItems.length).padStart(2, '0')}</span></div>
              {savedGroupItems.length ? savedGroupItems.map((group) => (
                <div key={group._id} className="mb-3 flex overflow-hidden rounded-2xl border border-line bg-surface">
                  <Link to={`/groups/${group._id}`} className="min-w-0 flex-1">
                    <GroupArtwork group={group} className="h-20 sm:h-24" />
                    <div className="p-3.5"><span className="block truncate text-sm font-semibold text-ink">{group.title}</span><span className="mt-1 block text-xs text-muted">#{group.vibeTag} · {group.stage}</span></div>
                  </Link>
                  <button type="button" onClick={() => removeSavedGroup(group._id)} aria-label={`Remove ${group.title} from saved groups`} title="Remove from saved" className="self-start m-2 rounded-lg p-2 text-accent hover:bg-accent-soft"><Bookmark size={16} fill="currentColor" /></button>
                </div>
              )) : <p className="rounded-xl border border-dashed border-line p-4 text-sm text-muted">Rooms you save will be collected here.</p>}
            </div>
            <div>
              <div className="mb-3 flex items-center justify-between"><h2 className="text-sm font-semibold text-ink">Saved articles</h2><span className="font-mono text-[10px] text-muted">{String(savedArticleItems.length).padStart(2, '0')}</span></div>
              {savedArticleItems.length ? savedArticleItems.map((article) => (
                <div key={article._id} className="mb-3 flex items-start justify-between gap-3 rounded-2xl border border-line bg-surface p-4 transition-colors hover:border-accent/30">
                  <Link to={`/articles/${article._id}`} className="min-w-0 flex-1">
                    <span className="block line-clamp-2 text-sm font-semibold leading-5 text-ink">{article.title}</span>
                    <span className="mt-2 block text-[10px] font-semibold uppercase tracking-wide text-accent">#{article.tag}</span>
                  </Link>
                  <button type="button" onClick={() => removeSavedArticle(article._id)} aria-label={`Remove ${article.title} from saved articles`} title="Remove from saved" className="shrink-0 rounded-lg p-2 text-accent hover:bg-accent-soft"><Bookmark size={16} fill="currentColor" /></button>
                </div>
              )) : <p className="rounded-xl border border-dashed border-line p-4 text-sm text-muted">Articles you save will be collected here.</p>}
            </div>
          </div>
        )}
      </section>
    </div>
  );
}
