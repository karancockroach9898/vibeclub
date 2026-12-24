import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ArrowRight, Compass, Plus, Search, SlidersHorizontal, X } from 'lucide-react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { apiFetch } from '../lib/api';
import GroupCard from '../components/GroupCard';
import JoinGroupModal from '../components/JoinGroupModal';
import ReportModal from '../components/ReportModal';
import Skeleton from '../components/Skeleton';

const STAGES = ['Idea', 'Building', 'Launched'];
const VIBES = [
  ['Startup', 'Startup Hustle'],
  ['Tech', 'Tech Builders'],
  ['Design', 'Design & Growth'],
  ['Commerce', 'Website Selling'],
  ['Brainstorm', 'Chill Brainstorm'],
];

export default function ExplorePage({ mineOnly = false }) {
  const { user, setUser, socket, onlineUsers } = useAuth();
  const navigate = useNavigate();
  const searchRef = useRef(null);
  const [groups, setGroups] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [actionError, setActionError] = useState('');
  const [query, setQuery] = useState('');
  const [vibeTag, setVibeTag] = useState('');
  const [stage, setStage] = useState('');
  const [activeOnly, setActiveOnly] = useState(false);
  const [savedOnly, setSavedOnly] = useState(false);
  const [joinTarget, setJoinTarget] = useState(null);
  const [reportTarget, setReportTarget] = useState(null);

  const fetchGroups = useCallback(async (silent = false) => {
    if (mineOnly && !user) return;
    if (!silent) setLoading(true);
    setError('');
    try {
      const params = new URLSearchParams();
      if (query.trim()) params.set('q', query.trim());
      if (stage) params.set('stage', stage);
      if (vibeTag) params.set('vibeTag', vibeTag);
      if (mineOnly) params.set('mine', 'true');
      else params.set('openOnly', 'true');
      const data = await apiFetch(`/api/groups?${params.toString()}`);
      setGroups(data.groups || []);
    } catch (err) {
      setError(err.message || 'Could not load groups.');
    } finally {
      if (!silent) setLoading(false);
    }
  }, [query, stage, vibeTag, mineOnly, user]);

  const fetchGroupsRef = useRef(fetchGroups);
  useEffect(() => { fetchGroupsRef.current = fetchGroups; }, [fetchGroups]);
  useEffect(() => {
    const timer = window.setTimeout(() => fetchGroups(false), 180);
    return () => window.clearTimeout(timer);
  }, [fetchGroups]);
  useEffect(() => {
    if (!socket) return undefined;
    const onChanged = () => fetchGroupsRef.current(true);
    socket.on('groups:changed', onChanged);
    return () => socket.off('groups:changed', onChanged);
  }, [socket]);

  useEffect(() => {
    const handleSlash = (event) => {
      if (event.key === '/' && !event.metaKey && !event.ctrlKey && !['INPUT', 'TEXTAREA'].includes(document.activeElement?.tagName)) {
        event.preventDefault();
        searchRef.current?.focus();
      }
    };
    window.addEventListener('keydown', handleSlash);
    return () => window.removeEventListener('keydown', handleSlash);
  }, []);

  const savedIds = useMemo(() => new Set((user?.savedGroups || []).map(String)), [user]);
  const visibleGroups = useMemo(() => groups.filter((group) => {
    const hasActiveMember = (group.memberPreviews || []).some((member) => onlineUsers.has(String(member._id)));
    if (activeOnly && !hasActiveMember) return false;
    if (savedOnly && !savedIds.has(String(group._id))) return false;
    return true;
  }), [groups, activeOnly, savedOnly, savedIds, onlineUsers]);

  async function toggleSaved(groupId) {
    if (!user) {
      navigate('/auth');
      return;
    }
    setActionError('');
    try {
      const data = await apiFetch(`/api/users/me/save-group/${groupId}`, { method: 'POST' });
      setUser((current) => ({ ...current, ...data }));
    } catch (err) {
      setActionError(err.message || 'Could not update saved groups.');
    }
  }

  function openJoin(group) {
    if (!user) {
      navigate('/auth');
      return;
    }
    setJoinTarget(group);
  }

  function onJoined(groupId) {
    setGroups((current) => current.map((group) => group._id === groupId ? { ...group, myStatus: 'pending' } : group));
  }

  function clearFilters() {
    setQuery('');
    setStage('');
    setVibeTag('');
    setActiveOnly(false);
    setSavedOnly(false);
  }

  if (mineOnly && !user) return <Navigate to="/auth" replace />;

  return (
    <div className="mx-auto max-w-[1320px] px-4 py-7 sm:px-7 sm:py-10 xl:px-10">
      <header className="mb-8 flex flex-wrap items-end justify-between gap-5">
        <div className="max-w-2xl">
          <div className="mb-3 inline-flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.17em] text-muted">
            <Compass size={14} strokeWidth={1.75} /> The builder network
          </div>
          <h1 className="text-[34px] font-bold leading-tight tracking-[-0.045em] text-ink sm:text-[42px]">
            {mineOnly ? 'Your rooms.' : 'Find your people.'}
          </h1>
          <p className="mt-2 max-w-xl text-sm leading-6 text-muted sm:text-[15px]">
            {mineOnly
              ? 'The small, focused spaces where you share progress and build together.'
              : 'Join a focused room, trade momentum, and turn an early idea into something real.'}
          </p>
        </div>
        <div className="flex items-center gap-2">
          {user && (
            <Link to="/groups/mine" className={`hidden rounded-xl border px-4 py-2.5 text-sm font-semibold transition-colors sm:inline-flex ${mineOnly ? 'border-accent/30 bg-accent-soft text-accent' : 'border-line bg-surface text-ink hover:bg-canvas'}`}>
              My groups
            </Link>
          )}
          <Link to="/groups/new" className="inline-flex items-center gap-2 rounded-xl bg-accent px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition-all hover:bg-accent-hover">
            <Plus size={17} strokeWidth={1.8} /> Create a room
          </Link>
        </div>
      </header>

      {actionError && <p role="alert" className="mb-4 rounded-xl border border-red-500/20 bg-red-500/5 px-4 py-3 text-sm text-red-700 dark:text-red-300">{actionError}</p>}

      <section aria-label="Search and filter groups" className="mb-8 rounded-2xl border border-line bg-surface p-3 shadow-card sm:p-4">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center">
          <label className="flex min-w-0 flex-1 items-center gap-3 rounded-xl border border-line bg-canvas px-4 py-3 transition-colors focus-within:border-accent/60 focus-within:bg-surface">
            <Search size={18} className="shrink-0 text-muted" strokeWidth={1.75} />
            <input
              ref={searchRef}
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              aria-label="Search groups"
              placeholder="Search rooms, ideas, people"
              className="min-w-0 flex-1 bg-transparent text-sm text-ink outline-none placeholder:text-muted"
            />
            {query && <button type="button" onClick={() => setQuery('')} aria-label="Clear search" className="rounded-full p-1 text-muted hover:bg-canvas hover:text-ink"><X size={15} /></button>}
            <kbd className="hidden rounded-md border border-line bg-surface px-2 py-1 font-mono text-[10px] text-muted sm:inline">/</kbd>
          </label>
          <label className="flex items-center gap-2 rounded-xl border border-line bg-canvas px-3.5 py-3 text-sm text-ink lg:w-48">
            <SlidersHorizontal size={16} className="shrink-0 text-muted" strokeWidth={1.75} />
            <span className="shrink-0 text-xs text-muted">Stage</span>
            <select value={stage} onChange={(event) => setStage(event.target.value)} aria-label="Filter by startup stage" className="min-w-0 flex-1 bg-transparent text-sm outline-none">
              <option value="">All stages</option>
              {STAGES.map((item) => <option key={item} value={item}>{item}</option>)}
            </select>
          </label>
        </div>
        {!mineOnly && (
          <div className="mt-3 flex gap-2 overflow-x-auto border-t border-line pt-3 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
            <button type="button" onClick={() => { setVibeTag(''); setActiveOnly(false); setSavedOnly(false); }} aria-pressed={!vibeTag && !activeOnly && !savedOnly} className={`shrink-0 rounded-lg px-3.5 py-2 text-xs font-semibold transition-colors ${!vibeTag && !activeOnly && !savedOnly ? 'bg-ink text-surface' : 'text-muted hover:bg-canvas hover:text-ink'}`}>All rooms</button>
            {VIBES.map(([label, value]) => (
              <button key={value} type="button" onClick={() => setVibeTag((current) => current === value ? '' : value)} aria-pressed={vibeTag === value} className={`shrink-0 rounded-lg px-3.5 py-2 text-xs font-semibold transition-colors ${vibeTag === value ? 'bg-accent-soft text-accent' : 'text-muted hover:bg-canvas hover:text-ink'}`}>{label}</button>
            ))}
            <span className="mx-1 my-1 w-px shrink-0 bg-line" aria-hidden="true" />
            <button type="button" onClick={() => setActiveOnly((current) => !current)} aria-pressed={activeOnly} className={`shrink-0 rounded-lg px-3.5 py-2 text-xs font-semibold transition-colors ${activeOnly ? 'bg-accent-soft text-accent' : 'text-muted hover:bg-canvas hover:text-ink'}`}>
              <span className="mr-1.5 inline-block h-1.5 w-1.5 rounded-full bg-active align-middle" />Active now
            </button>
            {user && <button type="button" onClick={() => setSavedOnly((current) => !current)} aria-pressed={savedOnly} className={`shrink-0 rounded-lg px-3.5 py-2 text-xs font-semibold transition-colors ${savedOnly ? 'bg-accent-soft text-accent' : 'text-muted hover:bg-canvas hover:text-ink'}`}>Saved</button>}
          </div>
        )}
      </section>

      {error && visibleGroups.length > 0 && (
        <div role="status" className="mb-5 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-red-500/20 bg-red-500/5 px-4 py-3 text-sm text-red-700 dark:text-red-300">
          <span>{error} Showing the last loaded results.</span>
          <button type="button" onClick={() => fetchGroups(false)} className="font-semibold underline underline-offset-2">Retry</button>
        </div>
      )}

      <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold tracking-tight text-ink">{mineOnly ? 'Your memberships' : activeOnly ? 'Rooms with someone online' : savedOnly ? 'Saved rooms' : 'Open to new members'}</h2>
          <p className="mt-1 text-xs text-muted">{mineOnly ? 'Pick up where your team left off.' : 'Small teams, real progress, room to contribute.'}</p>
        </div>
        {!loading && !error && <span className="font-mono text-[11px] text-muted">{String(visibleGroups.length).padStart(2, '0')} listed</span>}
      </div>

      {loading ? (
        <div className="group-grid gap-4">
          {[0, 1, 2, 3, 4, 5].map((item) => <Skeleton key={item} className="h-[390px] rounded-[22px]" />)}
        </div>
      ) : visibleGroups.length ? (
        <div className="group-grid items-stretch gap-4">
          {visibleGroups.map((group) => (
            <GroupCard
              key={group._id}
              group={group}
              onlineUsers={onlineUsers}
              isSaved={savedIds.has(String(group._id))}
              onToggleSave={toggleSaved}
              onJoin={openJoin}
              onReport={user ? (item) => setReportTarget({ type: 'group', id: item._id, label: item.title }) : undefined}
            />
          ))}
        </div>
      ) : error ? (
        <div className="rounded-2xl border border-line bg-surface px-6 py-16 text-center">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-canvas text-muted"><Search size={20} strokeWidth={1.75} /></div>
          <h2 className="mt-4 text-lg font-bold text-ink">Rooms could not be loaded</h2>
          <p className="mt-1 text-sm text-muted">Check your connection and try again.</p>
          <button type="button" onClick={() => fetchGroups(false)} className="mt-5 rounded-xl bg-accent px-4 py-2.5 text-sm font-semibold text-white hover:bg-accent-hover">Try again</button>
        </div>
      ) : (
        <div className="rounded-2xl border border-line bg-surface px-6 py-16 text-center">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-canvas text-muted"><Compass size={20} strokeWidth={1.75} /></div>
          <h2 className="mt-4 text-lg font-bold text-ink">{mineOnly ? 'Your next room is waiting' : 'No rooms match those filters'}</h2>
          <p className="mx-auto mt-1 max-w-md text-sm leading-6 text-muted">{mineOnly ? 'Join a group that fits what you are building, or start a new one with your own direction.' : 'Clear a filter or try a broader search to find a room that fits.'}</p>
          {mineOnly ? (
            <Link to="/groups/new" className="mt-5 inline-flex items-center gap-2 rounded-xl bg-accent px-4 py-2.5 text-sm font-semibold text-white hover:bg-accent-hover"><Plus size={16} />Create a room</Link>
          ) : (
            <button type="button" onClick={clearFilters} className="mt-5 inline-flex items-center gap-2 rounded-xl border border-line px-4 py-2.5 text-sm font-semibold text-ink hover:bg-canvas">Clear filters <ArrowRight size={15} /></button>
          )}
        </div>
      )}

      <JoinGroupModal group={joinTarget} onClose={() => setJoinTarget(null)} onJoined={onJoined} />
      <ReportModal target={reportTarget} onClose={() => setReportTarget(null)} />
    </div>
  );
}
