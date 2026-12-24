import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { apiFetch } from '../lib/api';
import JoinGroupModal from '../components/JoinGroupModal';
import ReportModal from '../components/ReportModal';
import Avatar from '../components/Avatar';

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

  return (
    <div className="mx-auto max-w-6xl px-4 py-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Explore Groups</h1>
          <p className="text-sm text-slate-600">
            Find small startup squads, send a 1-line intro, and build together.
          </p>
        </div>
        <button
          onClick={() => (user ? setShowCreate(true) : navigate('/auth'))}
          className="rounded-md bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700"
        >
          + Create Group
        </button>
      </div>

      <div className="mt-5 grid grid-cols-1 gap-3 rounded-xl border border-slate-200 bg-white p-4 sm:grid-cols-2 lg:grid-cols-5">
        <input
          type="text"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="Search groups..."
          className="rounded-md border border-slate-300 px-3 py-1.5 text-sm focus:border-indigo-500 focus:outline-none lg:col-span-2"
        />
        <input
          type="text"
          value={vibeTag}
          onChange={(e) => setVibeTag(e.target.value)}
          placeholder="Vibe tag (e.g., AI, SaaS)"
          className="rounded-md border border-slate-300 px-3 py-1.5 text-sm focus:border-indigo-500 focus:outline-none"
        />
        <select
          value={stage}
          onChange={(e) => setStage(e.target.value)}
          className="rounded-md border border-slate-300 px-3 py-1.5 text-sm focus:border-indigo-500 focus:outline-none"
        >
          <option value="">All stages</option>
          {STAGES.map((s) => (
            <option key={s} value={s}>
              {s}
            </option>
          ))}
        </select>
        <div className="flex items-center gap-4 text-sm text-slate-700">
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
              className={`rounded-full border px-3 py-1 text-xs font-medium ${savedOnly ? 'border-accent bg-accent-soft text-accent' : 'border-slate-300 text-slate-600 hover:bg-white'}`}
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
        <div className="mt-8 text-sm text-slate-500">Loading groups...</div>
      ) : visibleGroups.length === 0 ? (
        <div className="mt-8 rounded-xl border border-dashed border-slate-300 bg-white p-10 text-center text-sm text-slate-500">
          No groups match your filters yet.
        </div>
      ) : (
        <div className="mt-5 grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
          {visibleGroups.map((group) => {
            const full = group.memberCount >= group.maxMembers;
            const canJoin = !group.myStatus || group.myStatus === 'rejected';
            return (
              <div
                key={group._id}
                className="flex flex-col rounded-2xl border border-line bg-surface p-4 transition-shadow hover:shadow-md"
              >
                <div className="flex items-start justify-between gap-2">
                  <Link to={`/groups/${group._id}`} className="text-base font-semibold text-ink hover:text-accent">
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
                    <span className={`rounded-full border px-2 py-0.5 text-xs font-medium ${stageBadge(group.stage)}`}>
                      {group.stage}
                    </span>
                  </div>
                </div>

                <p className="mt-2 line-clamp-3 flex-1 text-sm text-muted">
                  {group.description}
                </p>

                <div className="mt-3 flex flex-wrap items-center gap-2 text-xs text-muted">
                  <span className="rounded-full border border-line bg-canvas px-2.5 py-1 font-medium text-ink">
                    #{group.vibeTag}
                  </span>
                  <span className={`rounded-full border px-2.5 py-1 font-medium ${group.isOpen && !full ? 'border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-900 dark:bg-emerald-950/40 dark:text-emerald-300' : 'border-line bg-canvas text-muted'}`}>
                    {group.isOpen ? (full ? 'Full' : 'Open') : 'Closed'}
                  </span>
                  <span className="rounded-full border border-line bg-canvas px-2.5 py-1">{group.memberCount}/{group.maxMembers} members</span>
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
                    <Avatar user={group.creatorId} size="xs" />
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
                        className="rounded-lg bg-accent px-3 py-1.5 text-xs font-medium text-white hover:bg-accent-hover"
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
                        className="rounded-lg bg-accent px-3 py-1.5 text-xs font-medium text-white hover:bg-accent-hover"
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
