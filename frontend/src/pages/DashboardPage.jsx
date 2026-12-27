import { useEffect, useState } from 'react';
import { MessageCircle, Newspaper, Plus, Radio, Video } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { apiFetch } from '../lib/api';
import Avatar from '../components/Avatar';
import GroupCard from '../components/GroupCard';
import BuilderBrief from '../components/BuilderBrief';
import { Button, EmptyState } from '../components/ui';
import { PeopleList } from './SocialPage';

const SHORTCUTS = [
  ['Create room', '/rooms/create', Plus],
  ['Join rooms', '/rooms', Radio],
  ['Voice calls', '/calls', Radio],
  ['Video calls', '/video', Video],
  ['Messages', '/messages', MessageCircle],
  ['News', '/news', Newspaper],
];

export default function DashboardPage() {
  const { user, onlineUsers } = useAuth();
  const [rooms, setRooms] = useState([]);
  const [people, setPeople] = useState([]);
  const [conversations, setConversations] = useState([]);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!user) return undefined;
    let active = true;
    const controller = new AbortController();
    Promise.allSettled([
      apiFetch('/api/groups?openOnly=true', { signal: controller.signal }),
      apiFetch('/api/social/people', { signal: controller.signal }),
      apiFetch('/api/social/conversations', { signal: controller.signal }),
    ]).then(([r, p, c]) => {
      if (!active) return;
      if (r.status === 'fulfilled') setRooms(r.value.groups || []);
      if (p.status === 'fulfilled') setPeople(p.value.users || []);
      if (c.status === 'fulfilled') setConversations(c.value.conversations || []);
      if ([r, p, c].some((v) => v.status === 'rejected' && v.reason?.name !== 'AbortError')) {
        setError('Some dashboard sections are unavailable. Refresh to retry.');
      }
    });
    return () => { active = false; controller.abort(); };
  }, [user?._id]);

  if (!user) {
    return (
      <div className="mx-auto max-w-xl px-4 py-12">
        <EmptyState
          title="Welcome to VibeClub"
          description="Sign in to your personalized workspace, or explore open rooms and builder stories first."
          action={<div className="flex flex-wrap justify-center gap-2"><Button to="/auth">Sign in</Button><Button to="/discover" variant="secondary">Discover</Button></div>}
        />
      </div>
    );
  }

  return <div className="mx-auto max-w-[1400px] space-y-7 px-4 py-6 sm:px-7 xl:px-10">
    <header className="flex flex-wrap items-center gap-4 rounded-3xl border border-line bg-surface p-6 shadow-card">
      <Avatar user={user} size="xl" showOnline />
      <div className="min-w-0 flex-1">
        <p className="brief-eyebrow">Your workspace</p>
        <h1 className="text-display-md font-bold text-ink">Welcome, {user.name.split(' ')[0]}</h1>
        <p className="mt-1 text-sm text-muted">Your communities and conversations, in one place.</p>
      </div>
      <Button to="/profile" variant="secondary" size="sm" rightIcon={<Plus size={15} className="rotate-45" />}>Your profile</Button>
    </header>

    <div className="flex flex-wrap gap-2">
      {SHORTCUTS.map(([label, path, Icon]) => (
        <Button key={path} to={path} variant="secondary" size="sm" leftIcon={<Icon size={16} />}>{label}</Button>
      ))}
    </div>
    {error && <p role="status" className="text-sm text-muted">{error}</p>}

    <BuilderBrief />

    <section>
      <div className="mb-4 flex items-center justify-between">
        <h2 className="text-xl font-bold text-ink">Explore communities</h2>
        <Button to="/rooms" variant="ghost" size="sm" rightIcon={<Plus size={14} className="rotate-45" />}>All rooms</Button>
      </div>
      <div className="group-grid gap-4">{rooms.slice(0, 3).map((room) => <GroupCard key={room._id} group={room} onlineUsers={onlineUsers} />)}</div>
      {!rooms.length && <EmptyState title="No open rooms to show yet" description="Create a room or check back as builders launch new communities." action={<Button to="/rooms/create" size="sm">Create a room</Button>} />}
    </section>

    <section>
      <h2 className="mb-4 text-xl font-bold text-ink">Recent conversations</h2>
      {conversations.length ? (
        <div className="space-y-2">
          {conversations.slice(0, 5).map(({ user: peer, last }) => (
            <Button key={peer._id} to={'/messages/' + peer._id} variant="secondary" className="justify-start !px-3 !py-2.5 text-left">
              <Avatar user={peer} size="sm" showOnline />
              <span className="min-w-0 flex-1">
                <strong className="block truncate text-sm text-ink">{peer.name}</strong>
                <span className="block truncate text-xs text-muted">{last?.text || (last?.hasAttachment ? `Attachment: ${last.attachmentName || 'File'}` : 'No messages yet')}</span>
              </span>
            </Button>
          ))}
        </div>
      ) : <p className="text-sm text-muted">No conversations yet. Discover someone below.</p>}
    </section>

    <section>
      <div className="mb-4 flex justify-between">
        <h2 className="text-xl font-bold text-ink">People to discover</h2>
        <Button to="/people" variant="ghost" size="sm">View all</Button>
      </div>
      <PeopleList users={people.slice(0, 4)} />
    </section>
  </div>;
}
