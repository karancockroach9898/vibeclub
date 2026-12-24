import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ArrowRight, Search } from 'lucide-react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { apiFetch } from '../lib/api';
import GroupCard from '../components/GroupCard';
import JoinGroupModal from '../components/JoinGroupModal';
import ReportModal from '../components/ReportModal';
import Skeleton from '../components/Skeleton';

const STAGES = ['Idea', 'Building', 'Launched'];

export default function ExplorePage({ mineOnly = false }) {
  const { user, setUser, socket, onlineUsers } = useAuth();
  const navigate = useNavigate();
  const searchRef = useRef(null);
  const [groups, setGroups] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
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
    const isOnline = (group.memberPreviews || []).some((member) => onlineUsers.has(String(member._id)));
    if (activeOnly && !isOnline) return false;
    if (savedOnly && !savedIds.has(String(group._id))) return false;
    return true;
  }), [groups, activeOnly, savedOnly, savedIds, onlineUsers]);

  async function toggleSaved(groupId) {
    if (!user) {
      navigate('/auth');
      return;
    }
    try {
      const data = await apiFetch(`/api/users/me/save-group/${groupId}`, { method: 'POST' });
      setUser((current) => ({ ...current, ...data }));
    } catch (err) {
      setError(err.message || 'Could not update saved groups.');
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

  if (mineOnly && !user) return <Navigate to="/auth" replace />;

  return (
    <div className="mx-auto max-w-6xl px-4 py-6 sm:px-7 md:py-10">
      <header className="mb-7">
        <p className="text-xs font-semibold uppercase tracking-[0.14em] text-muted">{mineOnly ? 'Your spaces' : 'Discover'}</p>
        <div className="mt-2 flex flex-wrap items-end justify-between gap-4">
          <div>
            <h1 className="text-3xl font-bold tracking-tight text-ink sm:text-4xl">{mineOnly ? 'My Groups' : 'Find your next room.'}</h1>
            <p className="mt-2 max-w-2xl text-sm leading-6 text-muted">{mineOnly ? 'The rooms you have joined and build with.' : 'Small, focused groups for people turning early ideas into real work.'}</p>
          </div>
          <Link to="/groups/new" className="inline-flex items-center gap-2 rounded-full bg-accent px-5 py-3 text-sm font-semibold text-white hover:bg-accent-hover">
            Create group <ArrowRight size={17} strokeWidth={1.75} />
          </Link>
        </div>
      </header>

      <section className="rounded-2xl border border-line bg-surface p-4 shadow-card sm:p-5">
        <div className="flex flex-col gap-3 sm:flex-row">
          <label className="flex min-w-0 flex-1 items-center gap-3 rounded-xl border border-line bg-canvas px-4 py-3 focus-within:border-accent">
            <Search size={18} className="shrink-0 text-muted" strokeWidth={1.75} />
            <input ref={searchRef} value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search rooms, ideas, people" className="min-w-0 flex-1 bg-transparent text-sm text-ink outline-none placeholder:text-muted" />
            <kbd className="hidden rounded-md border border-line bg-surface px-2 py-1 font-mono text-[10px] text-muted sm:inline">/</kbd>
          </label>
          <label className="flex items-center gap-2 rounded-xl border border-line bg-canvas px-4 py-3 text-sm text-ink sm:w-44">
            <span className="shrink-0 text-xs text-muted">Stage</span>
            <select value={stage} onChange={(event) => setStage(event.target.value)} className="min-w-0 flex-1 bg-transparent text-sm outline-none">
              <option value="">All</option>
              {STAGES.map((item) => <option key={item} value={item}>{item}</option>)}
            </select>
          </label>
        </div>
        {!mineOnly && <div className="mt-3 flex gap-2 overflow-x-auto pb-1">
          <button onClick={() => { setActiveOnly(false); setSavedOnly(false); }} aria-pressed={!activeOnly && !savedOnly} className={`shrink-0 rounded-full px-4 py-2 text-xs font-semibold ${!activeOnly && !savedOnly ? 'bg-accent text-white' : 'border border-line bg-surface text-muted hover:text-ink'}`}>All groups</button>
          <button onClick={() => setActiveOnly((value) => !value)} aria-pressed={activeOnly} className={`shrink-0 rounded-full px-4 py-2 text-xs font-semibold ${activeOnly ? 'bg-accent text-white' : 'border border-line bg-surface text-muted hover:text-ink'}`}>Active now</button>
          {[
            ['Hustle', 'Startup Hustle'],
            ['Tech', 'Tech Builders'],
            ['Design', 'Design & Growth'],
          ].map(([label, value]) => (
            <button key={value} onClick={() => setVibeTag(vibeTag === value ? '' : value)} aria-pressed={vibeTag === value} className={`shrink-0 rounded-full px-4 py-2 text-xs font-semibold ${vibeTag === value ? 'bg-accent text-white' : 'border border-line bg-surface text-muted hover:text-ink'}`}>{label}</button>
          ))}
          {user && <button onClick={() => setSavedOnly((value) => !value)} aria-pressed={savedOnly} className={`shrink-0 rounded-full px-4 py-2 text-xs font-semibold ${savedOnly ? 'bg-accent text-white' : 'border border-line bg-surface text-muted hover:text-ink'}`}>Saved</button>}
        </div>}
      </section>

      {error && visibleGroups.length > 0 && <p role="status" className="mt-4 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">{error} Showing the last loaded results.</p>}
      <div className="mb-3 mt-7 flex items-center justify-between">
        <h2 className="text-lg font-bold tracking-tight text-ink">{mineOnly ? 'Joined rooms' : activeOnly ? 'Active rooms' : savedOnly ? 'Saved rooms' : 'Open to new members'}</h2>
        {!loading && <span className="font-mono text-xs text-muted">{String(visibleGroups.length).padStart(2, '0')} rooms</span>}
      </div>
      {loading ? (
        <div className="grid gap-4 md:grid-cols-2">{[0, 1, 2, 3].map((item) => <Skeleton key={item} className="h-72 rounded-2xl" />)}</div>
      ) : visibleGroups.length ? (
        <div className="grid gap-4 md:grid-cols-2">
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
        <div className="rounded-2xl border border-line bg-surface px-6 py-14 text-center">
          <Search size={22} className="mx-auto text-muted" strokeWidth={1.75} />
          <h2 className="mt-4 text-lg font-bold text-ink">Rooms could not be loaded</h2>
          <p className="mt-1 text-sm text-muted">Check your connection and try again.</p>
          <button type="button" onClick={() => fetchGroups(false)} className="mt-4 rounded-full bg-accent px-4 py-2 text-sm font-semibold text-white hover:bg-accent-hover">Try again</button>
        </div>
      ) : (
        <div className="rounded-2xl border border-line bg-surface px-6 py-14 text-center">
          <Search size={22} className="mx-auto text-muted" strokeWidth={1.75} />
          <h2 className="mt-4 text-lg font-bold text-ink">No matching rooms</h2>
          <p className="mt-1 text-sm text-muted">Try another search or create the space you want to find.</p>
          <Link to="/groups/new" className="mt-4 inline-flex rounded-full border border-line px-4 py-2 text-sm font-semibold text-ink hover:bg-canvas">Create a group</Link>
        </div>
      )}
      <JoinGroupModal group={joinTarget} onClose={() => setJoinTarget(null)} onJoined={onJoined} />
      <ReportModal target={reportTarget} onClose={() => setReportTarget(null)} />
    </div>
  );
}
