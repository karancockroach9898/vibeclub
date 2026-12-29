import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { Lock, Plus, Radio, Search, Users } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../components/Toast';
import { apiFetch } from '../lib/api';
import Avatar from '../components/Avatar';
import GroupArtwork from '../components/GroupArtwork';
import JoinGroupModal from '../components/JoinGroupModal';
import ReportModal from '../components/ReportModal';
import { Button, EmptyState, Field, Input, Modal, Select, Skeleton, Textarea } from '../components/ui';
import { useLocalState, uid } from '../lib/localStore';
import { StickerBadge } from '../components/Stickers';

const ROOM_TRAY = ['ship', 'coffee', 'gem', 'fire'];

const CATEGORIES = ['All', 'Tech & AI', 'Startups', 'Design', 'Indie Hackers'];
const THEMES = [
  ['violet', 'Royal Violet', '#7B61FF'],
  ['ocean', 'Sky Blue', '#2D8CFF'],
  ['forest', 'Emerald Mint', '#10C971'],
  ['sunset', 'Coral Pink', '#FF4D6D'],
];
const CATEGORY_VIBES = {
  'Tech & AI': ['ai', 'tech', 'software', 'code', 'ml', 'data', 'saas'],
  Startups: ['startup', 'founder', 'business', 'venture', 'marketing', 'growth'],
  Design: ['design', 'ui', 'ux', 'figma', 'brand', 'product design'],
  'Indie Hackers': ['indie', 'hacker', 'maker', 'solopreneur', 'build in public', 'nocode'],
};
export function roomCategory(group) {
  const tag = String(group.vibeTag || group.category || '').toLowerCase();
  if (CATEGORIES.includes(group.category)) return group.category;
  if (CATEGORIES.slice(1).some((c) => c.toLowerCase() === tag)) return CATEGORIES.find((c) => c.toLowerCase() === tag);
  const hay = `${tag} ${group.title || ''} ${group.description || ''}`.toLowerCase();
  for (const [cat, keys] of Object.entries(CATEGORY_VIBES)) if (keys.some((k) => hay.includes(k))) return cat;
  return 'Indie Hackers';
}

function RoomCard({ group, onlineUsers, isLocal, onJoin }) {
  const [reactions, setReactions] = useLocalState(`vibeclub_room_stickers_${group._id || 'local'}`, {});
  function reactSticker(id) {
    setReactions((c) => {
      const cur = c[id] || { count: 0, mine: false };
      return { ...c, [id]: { count: Math.max(0, cur.count + (cur.mine ? -1 : 1)), mine: !cur.mine } };
    });
  }
  const memberCount = Number(group.memberCount) || (isLocal ? 1 : 0);
  const myStatus = group.myStatus;
  const cat = roomCategory(group);
  const active = (group.memberPreviews || []).some((m) => onlineUsers?.has?.(String(m._id)));
  return (
    <article className="flex min-w-0 flex-col overflow-hidden rounded-2xl border border-line bg-surface transition-colors hover:border-accent/60">
      <div className="relative">
        {group._id && !isLocal ? (
          <GroupArtwork group={group} className="h-32" />
        ) : (
          <div className="flex h-32 items-end p-4" style={{ background: group.coverColor || '#F1EDFF' }}>
            <span className="text-[34px] font-extrabold tracking-tight" style={{ color: group.coverInk || '#7B61FF' }}>{String(group.title || 'R').slice(0, 1)}</span>
          </div>
        )}
        <span className="absolute left-3 top-3 rounded-full bg-white px-2.5 py-1 text-[11px] font-bold text-ink shadow-none">{cat}</span>
        <span className="absolute right-3 top-3 inline-flex items-center gap-1 rounded-full bg-white px-2.5 py-1 text-[11px] font-bold text-ink">
          {group.isOpen === false ? <><Lock size={11} />Private</> : <><span className={`h-1.5 w-1.5 rounded-full ${active ? 'bg-[#10C971]' : 'bg-subtle'}`} />{active ? 'Live now' : 'Open'}</>}
        </span>
      </div>
      <div className="flex flex-1 flex-col p-4">
        <div className="flex items-center gap-2.5">
          <Avatar user={group.creatorId || { name: group.creatorName || 'You', avatarColor: group.coverColor || '#7B61FF' }} size="sm" showOnline />
          <div className="min-w-0 flex-1">
            <p className="truncate text-[13px] font-semibold text-muted">{group.creatorId?.name || group.creatorName || 'VibeClub member'}</p>
          </div>
          <span className="inline-flex items-center gap-1 rounded-full bg-canvas px-2.5 py-1 text-[11px] font-bold text-muted">
            <Users size={12} />{memberCount} member{memberCount === 1 ? '' : 's'}
          </span>
        </div>
        <h3 className="mt-3 line-clamp-1 text-[16px] font-extrabold tracking-tight text-ink">{group.title}</h3>
        <p className="mt-1 line-clamp-2 min-h-10 text-sm leading-relaxed text-muted">{group.description}</p>
        <div className="mt-3 flex flex-wrap gap-1.5" aria-label="Room stickers">
          {ROOM_TRAY.map((id) => (
            <StickerBadge key={id} stickerId={id} count={reactions[id]?.count || 0} active={Boolean(reactions[id]?.mine)} onReact={reactSticker} size={24} />
          ))}
        </div>
        <div className="mt-4 flex items-center gap-2">
          {(group.memberPreviews || []).slice(0, 4).map((m) => <span key={m._id} className="-mr-2"><Avatar user={m} size="xs" showOnline /></span>)}
          <span className="flex-1" />
          {isLocal ? (
            <span className="rounded-full bg-accent-soft px-4 py-2 text-xs font-bold text-accent">On this device</span>
          ) : myStatus === 'accepted' ? (
            <Link to={`/groups/${group._id}`} className="inline-flex items-center gap-1.5 rounded-full bg-accent px-4 py-2 text-xs font-bold text-white transition-all hover:bg-accent-hover active:scale-[0.98]"><Radio size={13} />Open Chat</Link>
          ) : myStatus === 'pending' ? (
            <span className="rounded-full bg-canvas px-4 py-2 text-xs font-bold text-muted">Request sent</span>
          ) : (
            <button type="button" onClick={() => onJoin(group)} className="rounded-full bg-accent px-4 py-2 text-xs font-bold text-white transition-all hover:bg-accent-hover active:scale-[0.98]">Join Room</button>
          )}
        </div>
      </div>
    </article>
  );
}

export default function RoomsPage() {
  const { user, onlineUsers } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const [groups, setGroups] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [category, setCategory] = useState('All');
  const [query, setQuery] = useState('');
  const [joinTarget, setJoinTarget] = useState(null);
  const [reportTarget, setReportTarget] = useState(null);
  const [createOpen, setCreateOpen] = useState(false);
  const [localRooms, setLocalRooms] = useLocalState('vibeclub_rooms_local_v1', []);
  const [joinedLocal, setJoinedLocal] = useLocalState('vibeclub_rooms_joined_v1', []);
  const [form, setForm] = useState({ title: '', description: '', category: 'Tech & AI', theme: 'violet', isOpen: true });
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const data = await apiFetch('/api/groups?openOnly=true&limit=50');
      setGroups(data.groups || []);
      setError('');
    } catch (err) {
      setError(err.message || 'Could not load rooms.');
    } finally { setLoading(false); }
  }, []);
  useEffect(() => { load(); }, [load]);

  function openCreate() {
    if (!user && !createOpen) { setCreateOpen(true); return; }
    setCreateOpen(true);
  }
  useEffect(() => {
    const onCreate = () => setCreateOpen(true);
    window.addEventListener('vibeclub:rooms:create', onCreate);
    return () => window.removeEventListener('vibeclub:rooms:create', onCreate);
  }, []);
  useEffect(() => {
    if (params.get('create') === 'room') {
      setCreateOpen(true);
      params.delete('create'); setParams(params, { replace: true });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const merged = useMemo(() => {
    const local = localRooms.map((r) => ({ ...r, _id: r._id, myStatus: 'accepted' }));
    const all = [...local, ...groups];
    return all.filter((g) => {
      const catOk = category === 'All' || roomCategory(g) === category;
      const qOk = !query.trim() || `${g.title} ${g.description} ${g.vibeTag}`.toLowerCase().includes(query.trim().toLowerCase());
      return catOk && qOk;
    });
  }, [groups, localRooms, category, query]);

  async function createRoom(e) {
    e.preventDefault();
    setFormError('');
    if (!form.title.trim() || !form.description.trim()) { setFormError('Give your room a name and a short description.'); return; }
    setSaving(true);
    try {
      if (user) {
        const data = await apiFetch('/api/groups', {
          method: 'POST',
          body: { title: form.title.trim(), description: form.description.trim(), vibeTag: form.category, stage: 'Idea', isOpen: form.isOpen, roomTheme: form.theme },
        });
        setGroups((c) => [data.group, ...c]);
        toast('Room created. Welcome in!', 'success');
      } else {
        const theme = THEMES.find((t) => t[0] === form.theme) || THEMES[0];
        const room = {
          _id: `local-${uid()}`, title: form.title.trim(), description: form.description.trim(),
          category: form.category, vibeTag: form.category, isOpen: form.isOpen,
          creatorName: 'You (guest)', memberCount: 1, coverColor: theme[2] + '22', coverInk: theme[2],
          createdAt: new Date().toISOString(),
        };
        setLocalRooms((c) => [room, ...c]);
        toast('Room created on this device. Sign in to sync it everywhere.', 'success');
      }
      setCreateOpen(false);
      setForm({ title: '', description: '', category: 'Tech & AI', theme: 'violet', isOpen: true });
      setCategory('All');
    } catch (err) {
      setFormError(err.message || 'Could not create the room.');
    } finally { setSaving(false); }
  }

  function handleJoin(group) {
    if (String(group._id).startsWith('local-')) {
      setJoinedLocal((c) => [...c, group._id]);
      toast('You are in! Say hello in the room feed.', 'success');
      return;
    }
    if (!user) { navigate('/auth'); return; }
    setJoinTarget(group);
  }
  function onJoined(groupId) {
    setGroups((c) => c.map((g) => g._id === groupId ? { ...g, myStatus: 'pending' } : g));
  }

  return (
    <div className="mx-auto w-full max-w-6xl px-4 py-5 md:py-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
        <label className="search-pill min-w-0 flex-1 max-w-md">
          <Search size={16} className="shrink-0" />
          <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search rooms, topics, builders…" aria-label="Search rooms" className="min-w-0 flex-1 bg-transparent text-sm text-ink outline-none placeholder:text-subtle" />
        </label>
        <Button className="sm:ml-auto" leftIcon={<Plus size={16} strokeWidth={2.2} />} onClick={openCreate}>Create Room</Button>
      </div>

      <div className="no-scrollbar -mx-4 mt-4 flex gap-2 overflow-x-auto px-4 pb-1" role="tablist" aria-label="Room categories">
        {CATEGORIES.map((c) => (
          <button key={c} type="button" role="tab" aria-selected={category === c} onClick={() => setCategory(c)}
            className={`min-h-9 shrink-0 rounded-full px-4 text-[13px] transition-all active:scale-[0.98] ${category === c ? 'bg-accent font-bold text-white' : 'border border-line bg-surface font-semibold text-muted hover:text-ink'}`}>
            {c}
          </button>
        ))}
      </div>

      {error && merged.length === 0 && (
        <div role="alert" className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-danger/40 bg-danger-soft px-4 py-3 text-sm text-danger">
          <span>{error} Showing rooms saved on this device.</span>
          <button type="button" onClick={load} className="font-bold underline underline-offset-2">Retry</button>
        </div>
      )}

      <div className="mt-5">
        {loading && !merged.length ? (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3" role="status" aria-label="Loading rooms">
            {[0, 1, 2, 3, 4, 5].map((i) => <Skeleton key={i} className="h-64 rounded-2xl" />)}
          </div>
        ) : merged.length ? (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {merged.map((g) => (
              <RoomCard key={g._id} group={g} onlineUsers={onlineUsers} isLocal={String(g._id).startsWith('local-')} onJoin={handleJoin} />
            ))}
          </div>
        ) : (
          <EmptyState icon={Radio} title={query || category !== 'All' ? 'No rooms match that yet' : 'No rooms yet — start the first one'}
            description="Create a focused room for what you're building and invite people to join."
            action={<Button size="sm" leftIcon={<Plus size={15} />} onClick={openCreate}>Create Room</Button>} />
        )}
      </div>

      <JoinGroupModal group={joinTarget} onClose={() => setJoinTarget(null)} onJoined={onJoined} />
      <ReportModal target={reportTarget} onClose={() => setReportTarget(null)} />

      <Modal open={createOpen} onClose={() => setCreateOpen(false)} size="lg" showCloseButton>
        <h2 className="text-lg font-extrabold tracking-tight text-ink">Create a room</h2>
        <p className="mt-1 text-[13px] text-muted">A focused space for builders working on the same thing.{!user ? ' You can create now — sign in later to sync it.' : ''}</p>
        <form onSubmit={createRoom} className="mt-4 space-y-3">
          <Field label="Room name" htmlFor="room-name">
            {({ id }) => <Input id={id} value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} placeholder="e.g. AI Builders Circle" autoFocus />}
          </Field>
          <Field label="What is this room about?" htmlFor="room-desc">
            {({ id }) => <Textarea id={id} rows={3} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} placeholder="Who it is for, what members share, what success looks like…" />}
          </Field>
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="Category" htmlFor="room-cat">
              {({ id }) => (
                <Select id={id} value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })}>
                  {CATEGORIES.slice(1).map((c) => <option key={c}>{c}</option>)}
                </Select>
              )}
            </Field>
            <div>
              <span className="mb-1.5 block text-[13px] font-semibold text-ink">Cover color</span>
              <div className="flex gap-2">
                {THEMES.map(([key, label, color]) => (
                  <button key={key} type="button" aria-label={label} aria-pressed={form.theme === key} onClick={() => setForm({ ...form, theme: key })}
                    className={`h-10 w-10 rounded-2xl transition-all active:scale-95 ${form.theme === key ? 'ring-2 ring-accent ring-offset-2' : ''}`} style={{ background: color }} />
                ))}
              </div>
            </div>
          </div>
          <label className="flex cursor-pointer items-center justify-between rounded-2xl border border-line bg-canvas px-4 py-3">
            <span>
              <span className="block text-sm font-bold text-ink">Open room</span>
              <span className="block text-xs text-muted">Anyone can discover and request to join. Turn off for a private room.</span>
            </span>
            <input type="checkbox" checked={form.isOpen} onChange={(e) => setForm({ ...form, isOpen: e.target.checked })} className="h-5 w-5 shrink-0 accent-[#7357FF]" aria-label="Open room" />
          </label>
          {formError && <p role="alert" className="rounded-xl border border-danger/40 bg-danger-soft px-3 py-2.5 text-sm text-danger">{formError}</p>}
          {!user && (
            <p className="text-xs text-muted">Tip: <button type="button" className="font-bold text-accent underline underline-offset-2" onClick={() => navigate('/auth')}>Sign in first</button> to publish this room for everyone and unlock chat.</p>
          )}
          <div className="flex items-center justify-end gap-2 pt-1">
            <Button variant="ghost" size="sm" onClick={() => setCreateOpen(false)}>Cancel</Button>
            <Button type="submit" size="sm" loading={saving} disabled={!form.title.trim() || !form.description.trim()} leftIcon={<Plus size={15} strokeWidth={2.2} />}>Create Room</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
