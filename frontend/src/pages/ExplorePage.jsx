import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Bookmark, BookOpen, Flag, MapPin, Plus, Radio, Search, Sparkles, Users } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { apiFetch } from '../lib/api';
import JoinGroupModal from '../components/JoinGroupModal';
import ReportModal from '../components/ReportModal';
import Avatar from '../components/Avatar';
import { getVibeStyle } from '../utils/vibeTheme';
import Skeleton from '../components/Skeleton';

const STAGES = ['Idea', 'Building', 'Launched'];
const FEATURES = [
  { label: 'Groups', icon: Users, tone: 'bg-violet-100 text-violet-600 dark:bg-violet-950/40 dark:text-violet-300', action: 'groups' },
  { label: 'Live Calls', icon: Radio, tone: 'bg-emerald-100 text-emerald-600 dark:bg-emerald-950/40 dark:text-emerald-300', action: 'live' },
  { label: 'Moments', icon: BookOpen, tone: 'bg-teal-100 text-teal-600 dark:bg-teal-950/40 dark:text-teal-300', action: 'moments' },
  { label: 'AI Match', icon: Sparkles, tone: 'bg-amber-100 text-amber-700 dark:bg-amber-950/40 dark:text-amber-300', action: 'ai' },
  { label: 'Saved', icon: Bookmark, tone: 'bg-rose-100 text-rose-600 dark:bg-rose-950/40 dark:text-rose-300', action: 'saved' },
];

function stageBadge(stage) {
  if (stage === 'Launched') return 'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-300 dark:border-emerald-900';
  if (stage === 'Building') return 'bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-950/40 dark:text-amber-300 dark:border-amber-900';
  return 'bg-accent-soft text-accent border-line';
}

export default function ExplorePage() {
  const { user, setUser, socket, onlineUsers } = useAuth();
  const navigate = useNavigate();

  const [groups, setGroups] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [q, setQ] = useState('');
  const [vibeTag, setVibeTag] = useState('');
  const [stage, setStage] = useState('');
  const [openOnly, setOpenOnly] = useState(false);
  const [mine, setMine] = useState(false);
  const [savedOnly, setSavedOnly] = useState(false);

  const [showCreate, setShowCreate] = useState(false);
  const [createForm, setCreateForm] = useState({
    title: '',
    description: '',
    vibeTag: '',
    stage: 'Idea',
    maxMembers: 8,
  });
  const [createError, setCreateError] = useState('');
  const [creating, setCreating] = useState(false);

  const [joinTarget, setJoinTarget] = useState(null);
  const [reportTarget, setReportTarget] = useState(null);

  const fetchGroups = useCallback(async (silent = false) => {
    if (!silent) setLoading(true);
    setError('');
    try {
      const params = new URLSearchParams();
      if (q.trim()) params.set('q', q.trim());
      if (vibeTag.trim()) params.set('vibeTag', vibeTag.trim());
      if (stage) params.set('stage', stage);
      if (openOnly) params.set('openOnly', 'true');
      if (mine && user) params.set('mine', 'true');
      const data = await apiFetch(`/api/groups?${params.toString()}`);
      setGroups(data.groups || []);
    } catch (err) {
      setError(err.message);
    } finally {
      if (!silent) setLoading(false);
    }
  }, [q, vibeTag, stage, openOnly, mine, user]);

  const fetchGroupsRef = useRef(fetchGroups);
  useEffect(() => {
    fetchGroupsRef.current = fetchGroups;
  }, [fetchGroups]);

  useEffect(() => {
    const timer = setTimeout(() => fetchGroups(false), 180);
    return () => clearTimeout(timer);
  }, [fetchGroups]);

  useEffect(() => {
    if (!socket) return undefined;
    const onGroupsChanged = () => {
      fetchGroupsRef.current(true);
    };
    socket.on('groups:changed', onGroupsChanged);
    return () => {
      socket.off('groups:changed', onGroupsChanged);
    };
  }, [socket]);

  useEffect(() => {
    const onCreateGroup = () => {
      if (user) setShowCreate(true);
    };
    window.addEventListener('vibeclub:create-group', onCreateGroup);
    return () => window.removeEventListener('vibeclub:create-group', onCreateGroup);
  }, [user]);

  async function handleCreate(e) {
    e.preventDefault();
    setCreateError('');
    setCreating(true);
    try {
      const data = await apiFetch('/api/groups', {
        method: 'POST',
        body: {
          ...createForm,
          maxMembers: Number(createForm.maxMembers) || 8,
        },
      });
      setShowCreate(false);
      setCreateForm({ title: '', description: '', vibeTag: '', stage: 'Idea', maxMembers: 8 });
      navigate(`/groups/${data.group._id}`);
    } catch (err) {
      setCreateError(err.message);
    } finally {
      setCreating(false);
    }
  }

  function handleJoinClick(group) {
    if (!user) {
      navigate('/auth');
      return;
    }
    setJoinTarget(group);
  }

  function handleJoined(groupId) {
    setGroups((prev) =>
      prev.map((g) => (g._id === groupId ? { ...g, myStatus: 'pending' } : g))
    );
  }

  async function toggleSavedGroup(groupId) {
    if (!user) {
      navigate('/auth');
      return;
    }
    try {
      const data = await apiFetch(`/api/users/me/save-group/${groupId}`, { method: 'POST' });
      setUser((current) => ({ ...current, ...data }));
    } catch (err) {
      setError(err.message);
    }
  }

  const savedGroupIds = new Set((user?.savedGroups || []).map(String));
  const visibleGroups = savedOnly
    ? groups.filter((group) => savedGroupIds.has(String(group._id)))
    : groups;
  const liveGroups = groups.filter((group) =>
    (group.memberPreviews || []).some((member) => onlineUsers.has(String(member._id)))
  ).slice(0, 8);
  const openRoomCount = groups.filter((group) => group.isOpen && group.memberCount < group.maxMembers).length;
  const vibePills = ['Startup Hustle', 'Website Selling', 'Tech Builders', 'Design & Growth'];

  function handleFeature(action) {
    if (action === 'groups') document.getElementById('group-feed')?.scrollIntoView({ behavior: 'smooth' });
    if (action === 'live') document.getElementById('story-row')?.scrollIntoView({ behavior: 'smooth' });
    if (action === 'moments') navigate('/articles');
    if (action === 'ai') navigate('/ai');
    if (action === 'saved') {
      if (!user) navigate('/auth');
      else setSavedOnly((value) => !value);
    }
  }

  return (
    <div className="mx-auto max-w-[1440px] px-4 py-5 sm:px-7 md:py-9">
      <section className="rounded-2xl border border-line bg-surface px-5 py-6 shadow-card sm:px-7">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <p className="text-sm font-semibold text-accent">A clubhouse for people who build</p>
            <h1 className="mt-1 text-3xl font-extrabold leading-tight tracking-tight text-ink sm:text-4xl">Find your people.</h1>
            <p className="mt-2 max-w-xl text-sm text-muted">Good ideas get better when you build them together.</p>
          </div>
          <button onClick={() => (user ? setShowCreate(true) : navigate('/auth'))} className="inline-flex items-center gap-2 rounded-full bg-accent px-5 py-3 text-sm font-bold text-white transition hover:bg-accent-hover active:scale-[0.98]">
            <Plus size={18} /> Create a group
          </button>
        </div>
        <div className="mt-4 flex items-center gap-4 border-t border-line pt-4 text-xs text-muted">
          <span><strong className="text-ink">{openRoomCount}</strong> open groups</span>
          <span className="h-1 w-1 rounded-full bg-muted" />
          <span><strong className="text-ink">{onlineUsers.size}</strong> people online</span>
        </div>
      </section>

      <section id="story-row" className="mt-5 rounded-2xl border border-line bg-surface px-4 py-4 shadow-card">
        <div className="mb-3 flex items-center justify-between">
          <h2 className="text-sm font-bold text-ink">Your circles</h2>
          <span className="text-xs text-muted">Online now</span>
        </div>
        <div className="flex gap-4 overflow-x-auto pb-1">
          <button onClick={() => (user ? setShowCreate(true) : navigate('/auth'))} className="flex w-[68px] shrink-0 flex-col items-center gap-1.5">
            <span className="social-ring rounded-full"><span className="flex h-[60px] w-[60px] items-center justify-center rounded-full bg-surface text-accent"><Plus size={24} /></span></span>
            <span className="max-w-full truncate text-[11px] font-medium text-ink">Create</span>
          </button>
          {liveGroups.map((group) => {
            const hasLiveCall = Number(group.callCount || group.liveCallCount || 0) > 0;
            return (
              <Link key={group._id} to={`/groups/${group._id}`} className="relative flex w-[68px] shrink-0 flex-col items-center gap-1.5">
                <Avatar user={group.creatorId} size="lg" showOnline showRing />
                <span className="max-w-full truncate text-[11px] font-medium text-ink">{group.title}</span>
                {hasLiveCall && <span className="absolute right-0 top-0 rounded-full bg-[#FF526F] px-1.5 py-0.5 text-[8px] font-extrabold tracking-wide text-white">LIVE</span>}
              </Link>
            );
          })}
          {!liveGroups.length && <p className="py-5 text-xs text-muted">Groups with online members will show up here.</p>}
        </div>
      </section>

      <div className="mt-4 grid grid-cols-5 gap-1.5 sm:gap-3">
        {FEATURES.map(({ label, icon: Icon, tone, action }) => (
          <button key={label} onClick={() => handleFeature(action)} className="flex min-w-0 flex-col items-center gap-1.5 rounded-2xl border border-line bg-surface p-2 shadow-card transition hover:-translate-y-0.5 sm:p-3">
            <span className={`flex h-10 w-10 items-center justify-center rounded-2xl ${tone}`}><Icon size={20} strokeWidth={1.8} /></span>
            <span className="truncate text-[10px] font-semibold text-ink sm:text-xs">{label}</span>
          </button>
        ))}
      </div>

      <div className="mt-5">
        <label className="flex items-center gap-2 rounded-full border border-line bg-surface px-4 py-3 shadow-card focus-within:border-accent">
          <Search size={18} className="shrink-0 text-muted" />
          <input type="text" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search groups and people" className="min-w-0 flex-1 bg-transparent text-sm text-ink outline-none placeholder:text-muted" />
        </label>
        <div className="mt-3 flex gap-2 overflow-x-auto pb-1">
          <button onClick={() => setVibeTag('')} className={`shrink-0 rounded-full px-4 py-2 text-xs font-semibold ${!vibeTag ? 'bg-accent text-white' : 'border border-line bg-surface text-muted hover:text-ink'}`}>All</button>
          {vibePills.map((vibe) => (
            <button key={vibe} onClick={() => setVibeTag(vibeTag === vibe ? '' : vibe)} className={`shrink-0 rounded-full px-4 py-2 text-xs font-semibold ${vibeTag === vibe ? 'bg-accent text-white' : 'border border-line bg-surface text-muted hover:text-ink'}`}>{vibe}</button>
          ))}
          {user && <button onClick={() => setSavedOnly((value) => !value)} aria-pressed={savedOnly} className={`shrink-0 rounded-full px-4 py-2 text-xs font-semibold ${savedOnly ? 'bg-accent text-white' : 'border border-line bg-surface text-muted hover:text-ink'}`}>Saved</button>}
        </div>
        <div className="mt-3 flex flex-wrap items-center gap-2 text-xs text-muted">
          <select value={stage} onChange={(e) => setStage(e.target.value)} className="rounded-full border border-line bg-surface px-3 py-2 text-xs text-ink">
            <option value="">All stages</option>{STAGES.map((item) => <option key={item} value={item}>{item}</option>)}
          </select>
          <label className="flex items-center gap-1.5">
            <input
              type="checkbox"
              checked={openOnly}
              onChange={(e) => setOpenOnly(e.target.checked)}
              className="rounded border-slate-300"
            />
            Open
          </label>
          {user && (
            <label className="flex items-center gap-1.5">
              <input
                type="checkbox"
                checked={mine}
                onChange={(e) => setMine(e.target.checked)}
                className="rounded border-slate-300"
              />
              Mine
            </label>
          )}
        </div>
      </div>

      {error && (
        <div className="mt-4 rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">
          {error}
        </div>
      )}

      {loading ? (
        <div className="mt-5 grid gap-4 md:grid-cols-3">
          {[0, 1, 2, 3].map((item) => <Skeleton key={item} className={`h-64 rounded-2xl ${item === 0 ? 'md:col-span-2' : ''}`} />)}
        </div>
      ) : visibleGroups.length === 0 ? (
        <div className="mt-6 rounded-[2rem] border border-line bg-surface px-6 py-14 text-center">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-accent-soft text-accent"><Search size={22} /></div>
          <h2 className="mt-4 text-xl font-bold text-ink">No rooms in this orbit</h2>
          <p className="mt-1 text-sm text-muted">Try another vibe or start the room you wish existed.</p>
        </div>
      ) : (
        <div id="group-feed" className="mt-5 grid grid-cols-1 gap-4 md:grid-cols-3">
          {visibleGroups.map((group, index) => {
            const full = group.memberCount >= group.maxMembers;
            const canJoin = !group.myStatus || group.myStatus === 'rejected';
            const capacity = Math.min(100, Math.round((group.memberCount / Math.max(group.maxMembers, 1)) * 100));
            return (
              <div
                key={group._id}
                style={getVibeStyle(group.vibeTag)}
                className={`vibe-glow relative flex flex-col overflow-hidden rounded-2xl border border-line bg-surface p-5 shadow-card transition duration-200 hover:-translate-y-0.5 ${index === 0 ? 'md:col-span-2 md:min-h-[330px] md:p-7' : 'min-h-[280px]'}`}
              >
                <div className="absolute inset-y-0 left-0 w-1 bg-[var(--vibe-color)]" />
                <div className="flex items-start justify-between gap-2">
                  <Link to={`/groups/${group._id}`} className={`break-words font-display font-bold leading-tight text-ink hover:text-accent ${index === 0 ? 'text-2xl sm:text-3xl' : 'text-lg'}`}>
                    {group.title}
                  </Link>
                  <div className="flex shrink-0 items-center gap-2">
                    <button
                      type="button"
                      onClick={() => toggleSavedGroup(group._id)}
                      aria-label={savedGroupIds.has(String(group._id)) ? 'Remove saved group' : 'Save group'}
                      aria-pressed={savedGroupIds.has(String(group._id))}
                      className={`rounded-full p-1 ${savedGroupIds.has(String(group._id)) ? 'text-accent' : 'text-muted hover:text-accent'}`}
                    >
                      <Bookmark size={18} fill={savedGroupIds.has(String(group._id)) ? 'currentColor' : 'none'} strokeWidth={1.8} />
                    </button>
                    <span className={`rounded-full border px-2.5 py-1 text-[10px] font-semibold ${stageBadge(group.stage)}`}>
                      {group.stage}
                    </span>
                  </div>
                </div>

                <div className="mt-2 font-mono text-[10px] uppercase tracking-wider text-muted">
                  <span className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[10px] font-semibold ${group.isOpen && !full ? 'bg-emerald-50 text-emerald-700' : 'bg-canvas text-muted'}`}>
                    <span className={`h-1.5 w-1.5 rounded-full ${group.isOpen && !full ? 'bg-emerald-500' : 'bg-muted'}`} />
                    {group.isOpen && !full ? 'Open' : full ? 'Full' : 'Closed'}
                  </span>
                </div>
                <p className={`mt-4 flex-1 text-sm leading-6 text-muted ${index === 0 ? 'max-w-2xl line-clamp-4' : 'line-clamp-3'}`}>
                  {group.description}
                </p>

                <div className="mt-4 flex items-end justify-between gap-3">
                  <div className="min-w-0 flex-1">
                    <div className="mb-1.5 flex items-center justify-between font-mono text-[10px] text-muted">
                      <span>{group.memberCount}/{group.maxMembers} BUILDERS</span>
                      <span>{Math.max(0, group.maxMembers - group.memberCount)} spots left</span>
                    </div>
                    <div className="h-1.5 overflow-hidden rounded-full bg-canvas">
                      <div className="h-full rounded-full transition-all" style={{ width: `${capacity}%`, backgroundColor: 'var(--vibe-color)' }} />
                    </div>
                  </div>
                  <span className="vibe-pill rounded-full border px-2.5 py-1 font-mono text-[9px] uppercase tracking-wider">#{group.vibeTag}</span>
                </div>

                <div className="mt-4 flex items-center justify-between gap-3 border-t border-line pt-3">
                  <div className="flex min-w-0 items-center gap-2">
                    <div className="flex -space-x-2">
                      {(group.memberPreviews || []).slice(0, 4).map((member) => (
                        <Avatar key={member._id} user={member} size="sm" showOnline />
                      ))}
                    </div>
                    <span className="whitespace-nowrap text-xs text-muted">{(group.memberPreviews || []).filter((member) => onlineUsers.has(String(member._id))).length} online · {Math.max(0, group.maxMembers - group.memberCount)} spots left</span>
                  </div>
                  <div className="flex min-w-0 items-center gap-2">
                    <Avatar user={group.creatorId} size="xs" showOnline />
                    <div className="min-w-0">
                      <span className="block truncate text-xs font-semibold text-ink">{group.creatorId?.name || 'Unknown'}</span>
                      <span className="inline-flex items-center gap-1 border-b-2 border-accent pb-0.5 text-[9px] font-semibold text-muted">{group.creatorId?.roleBadge || 'Builder'} ⇄ {group.stage}{group.creatorId?.location && <><MapPin size={10} />{group.creatorId.location}</>}</span>
                    </div>
                  </div>
                </div>

                <div className="mt-3 flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    {user && (
                      <button
                        onClick={() =>
                          setReportTarget({
                            type: 'group',
                            id: group._id,
                            label: group.title,
                          })
                        }
                        aria-label="Report group"
                        className="rounded-full p-2 text-muted hover:bg-canvas hover:text-red-600"
                      >
                        <Flag size={16} />
                      </button>
                    )}

                    {group.myStatus === 'accepted' ? (
                      <Link
                        to={`/groups/${group._id}`}
                        className="rounded-full bg-accent px-4 py-2 text-xs font-bold text-accent-ink transition active:scale-[0.98] hover:bg-accent-hover"
                      >
                        Open
                      </Link>
                    ) : group.myStatus === 'pending' ? (
                      <span className="rounded-full bg-amber-50 px-3 py-1.5 text-xs font-medium text-amber-700 dark:bg-amber-950/40 dark:text-amber-300">
                        Pending
                      </span>
                    ) : canJoin && group.isOpen && !full ? (
                      <button
                        onClick={() => handleJoinClick(group)}
                        className="rounded-full bg-accent px-4 py-2 text-xs font-bold text-white transition active:scale-[0.98] hover:bg-accent-hover"
                      >
                        Join
                      </button>
                    ) : (
                      <span className="rounded-lg bg-canvas px-3 py-1.5 text-xs font-medium text-muted">
                        {full ? 'Full' : 'Closed'}
                      </span>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {showCreate && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4">
          <div className="w-full max-w-lg rounded-xl border border-slate-200 bg-white p-5 shadow-lg">
            <h2 className="text-lg font-semibold text-slate-900">Create a startup group</h2>
            <form onSubmit={handleCreate} className="mt-4 space-y-3">
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-700">Title</label>
                <input
                  type="text"
                  required
                  maxLength={120}
                  value={createForm.title}
                  onChange={(e) => setCreateForm((p) => ({ ...p, title: e.target.value }))}
                  className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-700">Description</label>
                <textarea
                  rows={3}
                  required
                  maxLength={2000}
                  value={createForm.description}
                  onChange={(e) => setCreateForm((p) => ({ ...p, description: e.target.value }))}
                  className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
                />
              </div>
              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-700">Vibe tag</label>
                  <input
                    type="text"
                    required
                    maxLength={40}
                    placeholder="AI / SaaS"
                    value={createForm.vibeTag}
                    onChange={(e) => setCreateForm((p) => ({ ...p, vibeTag: e.target.value }))}
                    className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-700">Stage</label>
                  <select
                    value={createForm.stage}
                    onChange={(e) => setCreateForm((p) => ({ ...p, stage: e.target.value }))}
                    className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
                  >
                    {STAGES.map((s) => (
                      <option key={s} value={s}>
                        {s}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-700">Max size</label>
                  <input
                    type="number"
                    min={2}
                    max={100}
                    value={createForm.maxMembers}
                    onChange={(e) => setCreateForm((p) => ({ ...p, maxMembers: e.target.value }))}
                    className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
                  />
                </div>
              </div>
              {createError && <p className="text-xs text-red-600">{createError}</p>}
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowCreate(false)}
                  className="rounded-md border border-slate-300 px-3 py-1.5 text-sm text-slate-700"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={creating}
                  className="rounded-md bg-indigo-600 px-4 py-1.5 text-sm font-medium text-white hover:bg-indigo-700 disabled:opacity-50"
                >
                  {creating ? 'Creating...' : 'Create'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <JoinGroupModal
        group={joinTarget}
        onClose={() => setJoinTarget(null)}
        onJoined={handleJoined}
      />
      <ReportModal target={reportTarget} onClose={() => setReportTarget(null)} />
    </div>
  );
}
