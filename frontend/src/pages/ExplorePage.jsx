import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { apiFetch } from '../lib/api';
import JoinGroupModal from '../components/JoinGroupModal';
import ReportModal from '../components/ReportModal';
import Avatar from '../components/Avatar';
import { getVibeStyle } from '../utils/vibeTheme';
import Skeleton from '../components/Skeleton';

const STAGES = ['Idea', 'Building', 'Launched'];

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
  const vibePills = [...new Set(groups.map((group) => group.vibeTag).filter(Boolean))].slice(0, 8);

  return (
    <div className="mx-auto max-w-[1440px] px-4 py-5 sm:px-7 md:py-9">
      <section className="vibe-glow relative overflow-hidden rounded-[2rem] border border-line bg-surface px-5 py-8 sm:px-9 sm:py-11" style={{ '--vibe-color': '#D4FF3F' }}>
        <div className="absolute -right-10 -top-20 h-64 w-64 rounded-full border border-accent/20" />
        <div className="absolute -right-2 -top-12 h-48 w-48 rounded-full border border-accent/20" />
        <div className="relative max-w-3xl">
          <div className="mb-4 inline-flex items-center gap-2 rounded-full border border-line bg-canvas px-3 py-1 font-mono text-[10px] uppercase tracking-[0.18em] text-muted">
            <span className="pulse-dot h-1.5 w-1.5 rounded-full bg-accent" />
            A clubhouse for people who ship
          </div>
          <h1 className="font-display text-5xl font-extrabold leading-[0.95] tracking-[-0.07em] text-ink sm:text-7xl">
            Find your <span className="font-editorial font-normal tracking-normal text-accent">crew.</span>
          </h1>
          <p className="mt-4 max-w-xl text-sm leading-6 text-muted sm:text-base">
            Small rooms, big momentum. Meet builders who care about the same weird, ambitious things you do.
          </p>
          <div className="mt-7 flex flex-wrap items-center gap-3">
            <button onClick={() => (user ? setShowCreate(true) : navigate('/auth'))} className="rounded-full bg-accent px-5 py-3 text-sm font-bold text-accent-ink transition active:scale-[0.98]">
              Start a room <span aria-hidden="true">↗</span>
            </button>
            <button onClick={() => window.dispatchEvent(new Event('vibeclub:command-open'))} className="rounded-full border border-line bg-canvas px-5 py-3 text-sm font-medium text-ink hover:border-accent">
              Find a crew
            </button>
          </div>
        </div>
        <div className="relative mt-8 flex flex-wrap gap-x-6 gap-y-2 border-t border-line pt-4 font-mono text-[10px] tracking-wide text-muted sm:absolute sm:bottom-7 sm:right-8 sm:mt-0 sm:border-0 sm:pt-0">
          <span><span className="mr-1.5 text-accent">●</span>{openRoomCount} OPEN ROOMS</span>
          <span><span className="mr-1.5 text-emerald-500">●</span>{onlineUsers.size} BUILDERS ONLINE</span>
        </div>
      </section>

      {liveGroups.length > 0 && (
        <section className="mt-8">
          <div className="mb-3 flex items-end justify-between">
            <div>
              <p className="font-mono text-[10px] uppercase tracking-[0.2em] text-muted">Right now</p>
              <h2 className="mt-1 text-xl font-bold text-ink">Active &amp; Live Rooms</h2>
            </div>
            <span className="font-mono text-[10px] text-muted">{liveGroups.length} LIVE</span>
          </div>
          <div className="flex snap-x gap-3 overflow-x-auto pb-2">
            {liveGroups.map((group) => (
              <Link key={group._id} to={`/groups/${group._id}`} style={getVibeStyle(group.vibeTag)} className="vibe-glow min-w-[250px] snap-start rounded-2xl border border-line bg-surface p-4 transition hover:-translate-y-0.5 sm:min-w-[290px]">
                <div className="flex items-center justify-between">
                  <span className="vibe-pill rounded-full border px-2.5 py-1 font-mono text-[10px] uppercase tracking-wider">#{group.vibeTag}</span>
                  <span className="flex items-center gap-1.5 font-mono text-[10px] text-emerald-500">
                    <span className="pulse-dot h-1.5 w-1.5 rounded-full bg-emerald-500" /> LIVE
                  </span>
                </div>
                <h3 className="mt-3 truncate text-base font-bold text-ink">{group.title}</h3>
                <div className="mt-4 flex items-center justify-between">
                  <div className="flex -space-x-2">
                    {(group.memberPreviews || []).filter((member) => onlineUsers.has(String(member._id))).slice(0, 4).map((member) => (
                      <Avatar key={member._id} user={member} size="sm" showOnline />
                    ))}
                  </div>
                  <span className="font-mono text-[10px] text-muted">{(group.memberPreviews || []).filter((member) => onlineUsers.has(String(member._id))).length} online →</span>
                </div>
              </Link>
            ))}
          </div>
        </section>
      )}

      <div className="mt-8 flex gap-2 overflow-x-auto pb-1">
        <button onClick={() => setVibeTag('')} className={`shrink-0 rounded-full border px-4 py-2 text-xs font-semibold ${!vibeTag ? 'border-accent bg-accent text-accent-ink' : 'border-line bg-surface text-muted hover:text-ink'}`}>All rooms</button>
        {vibePills.map((vibe) => (
          <button key={vibe} onClick={() => setVibeTag(vibeTag === vibe ? '' : vibe)} className={`shrink-0 rounded-full border px-4 py-2 text-xs font-semibold ${vibeTag === vibe ? 'border-accent bg-accent text-accent-ink' : 'border-line bg-surface text-muted hover:text-ink'}`}>
            <span className="mr-1.5 inline-block h-1.5 w-1.5 rounded-full" style={{ backgroundColor: getVibeStyle(vibe)['--vibe-color'] }} />{vibe}
          </button>
        ))}
      </div>

      <div className="mt-4 grid grid-cols-1 gap-3 rounded-2xl border border-line bg-surface p-3 sm:grid-cols-2 lg:grid-cols-5">
        <input
          type="text"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="Search groups..."
          className="rounded-xl border border-line bg-canvas px-3 py-2 text-sm text-ink focus:border-accent focus:outline-none lg:col-span-2"
        />
        <input
          type="text"
          value={vibeTag}
          onChange={(e) => setVibeTag(e.target.value)}
          placeholder="Vibe tag (e.g., AI, SaaS)"
          className="rounded-xl border border-line bg-canvas px-3 py-2 text-sm text-ink focus:border-accent focus:outline-none"
        />
        <select
          value={stage}
          onChange={(e) => setStage(e.target.value)}
          className="rounded-xl border border-line bg-canvas px-3 py-2 text-sm text-ink focus:border-accent focus:outline-none"
        >
          <option value="">All stages</option>
          {STAGES.map((s) => (
            <option key={s} value={s}>
              {s}
            </option>
          ))}
        </select>
        <div className="flex flex-wrap items-center gap-3 text-xs text-muted">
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
          {user && (
            <button
              type="button"
              onClick={() => setSavedOnly((value) => !value)}
              aria-pressed={savedOnly}
              className={`rounded-full border px-3 py-1 text-xs font-medium ${savedOnly ? 'border-accent bg-accent-soft text-accent' : 'border-line text-muted hover:bg-canvas'}`}
            >
              Saved
            </button>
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
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-accent-soft text-2xl text-accent">⌁</div>
          <h2 className="mt-4 text-xl font-bold text-ink">No rooms in this orbit</h2>
          <p className="mt-1 text-sm text-muted">Try another vibe or start the room you wish existed.</p>
        </div>
      ) : (
        <div className="mt-5 grid grid-cols-1 gap-4 md:grid-cols-3">
          {visibleGroups.map((group, index) => {
            const full = group.memberCount >= group.maxMembers;
            const canJoin = !group.myStatus || group.myStatus === 'rejected';
            const capacity = Math.min(100, Math.round((group.memberCount / Math.max(group.maxMembers, 1)) * 100));
            return (
              <div
                key={group._id}
                style={getVibeStyle(group.vibeTag)}
                className={`vibe-glow relative flex flex-col overflow-hidden rounded-[1.65rem] border border-line border-t-2 bg-surface p-5 transition duration-200 hover:-translate-y-0.5 hover:shadow-lg ${index === 0 ? 'md:col-span-2 md:min-h-[330px] md:p-7' : 'min-h-[280px]'}`}
              >
                <div className="absolute inset-y-0 left-0 w-1 bg-[var(--vibe-color)]" />
                <div className="flex items-start justify-between gap-2">
                  <Link to={`/groups/${group._id}`} className={`font-display font-bold leading-tight text-ink hover:text-accent ${index === 0 ? 'text-2xl sm:text-3xl' : 'text-lg'}`}>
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
                      <svg width="17" height="17" viewBox="0 0 24 24" fill={savedGroupIds.has(String(group._id)) ? 'currentColor' : 'none'} stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                        <path d="M6 4.75A1.75 1.75 0 0 1 7.75 3h8.5A1.75 1.75 0 0 1 18 4.75V21l-6-3.75L6 21V4.75z" />
                      </svg>
                    </button>
                    <span className={`rounded-full border px-2.5 py-1 font-mono text-[9px] uppercase tracking-wider ${stageBadge(group.stage)}`}>
                      {group.stage}
                    </span>
                  </div>
                </div>

                <div className="mt-2 font-mono text-[10px] uppercase tracking-wider text-muted">
                  ROOM / {String(group._id).slice(-5)} <span className="mx-1.5 opacity-40">·</span> {group.isOpen && !full ? 'OPEN' : full ? 'AT CAPACITY' : 'CLOSED'}
                </div>
                <p className={`mt-4 flex-1 text-sm leading-6 text-muted ${index === 0 ? 'max-w-2xl line-clamp-4' : 'line-clamp-3'}`}>
                  {group.description}
                </p>

                <div className="mt-4 flex items-end justify-between gap-3">
                  <div className="min-w-0 flex-1">
                    <div className="mb-1.5 flex items-center justify-between font-mono text-[10px] text-muted">
                      <span>{group.memberCount}/{group.maxMembers} BUILDERS</span>
                      <span>{Math.max(0, group.maxMembers - group.memberCount)} SPOTS</span>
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
                    <span className="whitespace-nowrap text-xs text-muted">
                      <span className="font-medium text-ink">{(group.memberPreviews || []).filter((member) => onlineUsers.has(String(member._id))).length}</span> online
                    </span>
                  </div>
                  <div className="flex min-w-0 items-center gap-2">
                    <Avatar user={group.creatorId} size="xs" showOnline />
                    <span className="truncate text-xs text-muted">
                      {group.creatorId?.name || 'Unknown'}{group.creatorId?.roleBadge ? ` · ${group.creatorId.roleBadge}` : ''}
                    </span>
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
                        className="text-xs text-muted hover:text-red-600"
                      >
                        Report
                      </button>
                    )}

                    {group.myStatus === 'accepted' ? (
                      <Link
                        to={`/groups/${group._id}`}
                        className="rounded-full bg-accent px-4 py-2 text-xs font-bold text-accent-ink transition active:scale-[0.98] hover:bg-accent-hover"
                      >
                        Open Room
                      </Link>
                    ) : group.myStatus === 'pending' ? (
                      <span className="rounded-lg bg-amber-50 px-3 py-1.5 text-xs font-medium text-amber-700 dark:bg-amber-950/40 dark:text-amber-300">
                        Pending
                      </span>
                    ) : canJoin && group.isOpen && !full ? (
                      <button
                        onClick={() => handleJoinClick(group)}
                        className="rounded-full bg-accent px-4 py-2 text-xs font-bold text-accent-ink transition active:scale-[0.98] hover:bg-accent-hover"
                      >
                        Request Join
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
