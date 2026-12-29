import { useEffect, useState } from 'react';
import { BookOpen, MessageCircle, Newspaper, Phone, Plus, Radio, Users, Video } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { apiFetch } from '../lib/api';
import Avatar from '../components/Avatar';
import GroupCard from '../components/GroupCard';
import BuilderBrief from '../components/BuilderBrief';
import { Button, EmptyState } from '../components/ui';
import { PeopleList } from './SocialPage';

const SHORTCUTS = [
  ['Create', '/rooms/create', Plus, 'tool-tile-green'],
  ['Rooms', '/rooms', Radio, 'tool-tile-blue'],
  ['Voice', '/calls', Phone, 'tool-tile-purple'],
  ['Video', '/video', Video, 'tool-tile-coral'],
  ['Messages', '/messages', MessageCircle, 'tool-tile-teal'],
  ['Articles', '/articles', BookOpen, 'tool-tile-amber'],
  ['People', '/people', Users, 'tool-tile-purple'],
  ['News', '/news', Newspaper, 'tool-tile-blue'],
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

  return <div className="app-frame app-frame-wide space-y-4 px-4 py-4 md:py-6">
    <header className="rounded-[18px] border border-line bg-surface p-5">
      <div className="flex items-center gap-3">
        <Avatar user={user} size="feed" showOnline />
        <div className="min-w-0 flex-1">
          <h1 className="truncate text-lg font-bold tracking-tight text-ink">Welcome, {user.name.split(' ')[0]}</h1>
          <p className="mt-0.5 truncate text-[13px] text-muted">{user.roleBadge || user.role || 'Builder'} · Your communities and conversations</p>
        </div>
        <Button to="/profile" variant="secondary" size="sm">Profile</Button>
      </div>
      <div className="mt-5 grid grid-cols-3 gap-2 border-t border-[#F1F2F6] pt-4 text-center">
        {[[Radio, rooms.length, 'Rooms'], [Users, people.length, 'People'], [MessageCircle, conversations.length, 'Chats']].map(([Icon, value, label]) => (
          <div key={label} className="flex flex-col items-center gap-1">
            <Icon size={18} strokeWidth={1.75} className="text-muted" aria-hidden="true" />
            <strong className="text-[15px] font-bold text-ink">{value}</strong>
            <span className="text-xs font-medium text-muted">{label}</span>
          </div>
        ))}
      </div>
      <Button to="/rooms/create" size="lg" fullWidth className="mt-4" leftIcon={<Plus size={18} strokeWidth={1.9} />}>Create a room</Button>
    </header>

    <section aria-label="Tools" className="rounded-[18px] border border-line bg-surface p-4">
      <div className="grid grid-cols-4 gap-1">
        {SHORTCUTS.map(([label, path, Icon, tileClass]) => (
          <Link key={label} to={path} className="tool-tile">
            <span className={`tool-tile-icon ${tileClass}`}><Icon size={22} strokeWidth={1.9} aria-hidden="true" /></span>
            <span>{label}</span>
          </Link>
        ))}
      </div>
    </section>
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
