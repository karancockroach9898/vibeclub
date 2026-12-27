import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, MessageCircle, Plus, Radio, Video, Newspaper } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { apiFetch } from '../lib/api';
import Avatar from '../components/Avatar';
import GroupCard from '../components/GroupCard';
import BuilderBrief from '../components/BuilderBrief';
import { PeopleList } from './SocialPage';

export default function DashboardPage() {
  const { user, onlineUsers } = useAuth();
  const [rooms, setRooms] = useState([]);
  const [people, setPeople] = useState([]);
  const [conversations, setConversations] = useState([]);
  const [error, setError] = useState('');
  useEffect(() => {
    if (!user) return;
    let active = true;
    Promise.allSettled([apiFetch('/api/groups?openOnly=true'), apiFetch('/api/social/people'), apiFetch('/api/social/conversations')]).then(([r, p, c]) => {
      if (!active) return;
      if (r.status === 'fulfilled') setRooms(r.value.groups || []);
      if (p.status === 'fulfilled') setPeople(p.value.users || []);
      if (c.status === 'fulfilled') setConversations(c.value.conversations || []);
      if ([r, p, c].some((v) => v.status === 'rejected')) setError('Some dashboard sections are unavailable. Refresh to retry.');
    });
    return () => { active = false; };
  }, [user?._id]);
  if (!user) return <div className="mx-auto max-w-xl p-8"><h1 className="text-3xl font-bold text-ink">Welcome to VibeClub</h1><p className="mt-3 text-muted">Sign in to your personalized workspace.</p><Link to="/auth" className="discovery-primary mt-5">Sign in</Link> <Link to="/discover" className="profile-upload">Discover</Link></div>;
  return <div className="mx-auto max-w-[1400px] space-y-7 px-4 py-6 sm:px-7 xl:px-10">
    <header className="flex flex-wrap items-center gap-4 rounded-3xl border border-line bg-surface p-6 shadow-card">
      <Avatar user={user} size="xl" showOnline />
      <div className="flex-1"><p className="brief-eyebrow">Your workspace</p><h1 className="text-3xl font-bold tracking-tight text-ink">Welcome, {user.name.split(' ')[0]}</h1><p className="mt-1 text-sm text-muted">Your communities and conversations, in one place.</p></div>
      <Link to="/profile" className="profile-upload">Your profile <ArrowRight size={15} /></Link>
    </header>
    <div className="flex flex-wrap gap-2">
      {[['Create room', '/rooms/create', Plus], ['Join rooms', '/rooms', Radio], ['Voice calls', '/calls', Radio], ['Video calls', '/video', Video], ['Messages', '/messages', MessageCircle], ['News', '/news', Newspaper]].map(([label, path, Icon]) => <Link key={path} to={path} className="profile-upload"><Icon size={16} />{label}</Link>)}
    </div>
    {error && <p role="status" className="text-sm text-muted">{error}</p>}
    <BuilderBrief />
    <section><div className="mb-4 flex items-center justify-between"><h2 className="text-xl font-bold text-ink">Explore communities</h2><Link to="/rooms" className="text-sm font-semibold text-accent">All rooms →</Link></div>
      <div className="group-grid gap-4">{rooms.slice(0, 3).map((room) => <GroupCard key={room._id} group={room} onlineUsers={onlineUsers} />)}</div>
      {!rooms.length && <p className="text-sm text-muted">No open rooms to show yet.</p>}
    </section>
    <section><h2 className="mb-4 text-xl font-bold text-ink">Recent conversations</h2>{conversations.length ? conversations.slice(0, 5).map(({ user: peer, last }) => <Link key={peer._id} to={'/messages/' + peer._id} className="mb-2 flex items-center gap-3 rounded-xl border border-line bg-surface p-3"><Avatar user={peer} /><span className="min-w-0"><strong className="block text-sm text-ink">{peer.name}</strong><span className="block truncate text-xs text-muted">{last.text}</span></span></Link>) : <p className="text-sm text-muted">No conversations yet. Discover someone below.</p>}</section>
    <section><div className="mb-4 flex justify-between"><h2 className="text-xl font-bold text-ink">People to discover</h2><Link to="/people" className="text-sm text-accent">View all →</Link></div><PeopleList users={people.slice(0, 4)} /></section>
  </div>;
}
