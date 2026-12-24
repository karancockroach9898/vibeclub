import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { apiFetch } from '../lib/api';
import { createRoomSocket } from '../lib/socket';
import JoinGroupModal from '../components/JoinGroupModal';
import ReportModal from '../components/ReportModal';

const STAGES = ['Idea', 'Building', 'Launched'];

function stageBadge(stage) {
  if (stage === 'Launched') return 'bg-emerald-50 text-emerald-700 border-emerald-200';
  if (stage === 'Building') return 'bg-amber-50 text-amber-700 border-amber-200';
  return 'bg-indigo-50 text-indigo-700 border-indigo-200';
}

export default function ExplorePage() {
  const { user } = useAuth();
  const navigate = useNavigate();

  const [groups, setGroups] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [q, setQ] = useState('');
  const [vibeTag, setVibeTag] = useState('');
  const [stage, setStage] = useState('');
  const [openOnly, setOpenOnly] = useState(false);
  const [mine, setMine] = useState(false);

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
    if (!user) return undefined;
    const socket = createRoomSocket();
    socket.on('groups:changed', () => {
      fetchGroupsRef.current(true);
    });
    return () => {
      socket.disconnect();
    };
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
        </div>
      </div>

      {error && (
        <div className="mt-4 rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">
          {error}
        </div>
      )}

      {loading ? (
        <div className="mt-8 text-sm text-slate-500">Loading groups...</div>
      ) : groups.length === 0 ? (
        <div className="mt-8 rounded-xl border border-dashed border-slate-300 bg-white p-10 text-center text-sm text-slate-500">
          No groups match your filters yet.
        </div>
      ) : (
        <div className="mt-5 grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
          {groups.map((group) => {
            const full = group.memberCount >= group.maxMembers;
            const canJoin = !group.myStatus || group.myStatus === 'rejected';
            return (
              <div
                key={group._id}
                className="flex flex-col rounded-xl border border-slate-200 bg-white p-4 shadow-sm"
              >
                <div className="flex items-start justify-between gap-2">
                  <Link
                    to={`/groups/${group._id}`}
                    className="text-base font-semibold text-slate-900 hover:text-indigo-600"
                  >
                    {group.title}
                  </Link>
                  <span
                    className={`shrink-0 rounded-full border px-2 py-0.5 text-xs font-medium ${stageBadge(
                      group.stage
                    )}`}
                  >
                    {group.stage}
                  </span>
                </div>

                <p className="mt-2 line-clamp-3 flex-1 text-sm text-slate-600">
                  {group.description}
                </p>

                <div className="mt-3 flex flex-wrap items-center gap-2 text-xs text-slate-600">
                  <span className="rounded bg-slate-100 px-2 py-0.5 font-medium text-slate-700">
                    #{group.vibeTag}
                  </span>
                  <span>
                    {group.memberCount}/{group.maxMembers} members
                  </span>
                  <span
                    className={`font-medium ${
                      group.isOpen && !full ? 'text-emerald-600' : 'text-slate-400'
                    }`}
                  >
                    {group.isOpen ? (full ? 'Full' : 'Open') : 'Closed'}
                  </span>
                </div>

                <div className="mt-4 flex items-center justify-between gap-2 border-t border-slate-100 pt-3">
                  <span className="truncate text-xs text-slate-500">
                    by {group.creatorId?.name || 'Unknown'}
                  </span>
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
                        className="text-xs text-slate-400 hover:text-red-600"
                      >
                        Report
                      </button>
                    )}

                    {group.myStatus === 'accepted' ? (
                      <Link
                        to={`/groups/${group._id}`}
                        className="rounded-md bg-slate-900 px-3 py-1.5 text-xs font-medium text-white hover:bg-slate-800"
                      >
                        Open Room
                      </Link>
                    ) : group.myStatus === 'pending' ? (
                      <span className="rounded-md bg-amber-50 px-3 py-1.5 text-xs font-medium text-amber-700">
                        Pending
                      </span>
                    ) : canJoin && group.isOpen && !full ? (
                      <button
                        onClick={() => handleJoinClick(group)}
                        className="rounded-md bg-indigo-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-indigo-700"
                      >
                        Request Join
                      </button>
                    ) : (
                      <span className="rounded-md bg-slate-100 px-3 py-1.5 text-xs font-medium text-slate-400">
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
