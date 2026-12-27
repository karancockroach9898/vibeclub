import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ArrowRight, MessageCircle, Paperclip, Phone, Send, Users, UserPlus, Video, X } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { apiFetch } from '../lib/api';
import Avatar from '../components/Avatar';
import Skeleton from '../components/Skeleton';

function startCall(person, kind) {
  window.dispatchEvent(new CustomEvent('vibeclub:direct-call', { detail: { id: person._id, name: person.name, kind } }));
}

export function PeopleList({ users = [] }) {
  return <div className="grid gap-3 sm:grid-cols-2">{users.map((person) => (
    <Link key={person._id} to={'/profile/' + (person.username || 'builder-' + person._id)} className="flex items-center gap-3 rounded-2xl border border-line bg-surface p-4 hover:border-accent">
      <Avatar user={person} showOnline /><span className="min-w-0 flex-1"><strong className="block truncate text-sm text-ink">{person.name}</strong><span className="text-xs text-muted">{person.roleBadge || 'Builder'}</span></span><ArrowRight size={16} className="text-muted" />
    </Link>
  ))}</div>;
}

export function PeoplePage({ type = 'people' }) {
  const [query, setQuery] = useState('');
  const [users, setUsers] = useState([]);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  useEffect(() => {
    let active = true;
    const timer = setTimeout(() => {
      setLoading(true);
      apiFetch(type === 'people' ? '/api/social/people?q=' + encodeURIComponent(query) : '/api/social/connections/' + type)
        .then((data) => { if (active) { setUsers(data.users); setError(''); } })
        .catch((err) => { if (active) setError(err.message); })
        .finally(() => { if (active) setLoading(false); });
    }, 150);
    return () => { active = false; clearTimeout(timer); };
  }, [query, type]);
  return <div className="mx-auto max-w-5xl space-y-5 px-4 py-8 sm:px-7">
    <h1 className="text-3xl font-bold text-ink">{type === 'people' ? 'Discover people' : type === 'followers' ? 'Followers' : 'Following'}</h1>
    {type === 'people' && <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search names or interests" aria-label="Search people" className="profile-field" />}
    {error && <p role="alert" className="text-sm text-muted">{error} · Sign in to view your connections.</p>}
    {loading ? <Skeleton className="h-24" /> : users.length ? <PeopleList users={users} /> : !error && <p className="text-muted">No people found yet.</p>}
  </div>;
}

export function PublicProfile() {
  const { username } = useParams();
  const { user, socketConnected } = useAuth();
  const navigate = useNavigate();
  const [profile, setProfile] = useState(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    let active = true;
    apiFetch('/api/social/profile/' + encodeURIComponent(username)).then((data) => { if (active) setProfile(data); })
      .catch((err) => { if (active) setError(err.message); });
    return () => { active = false; };
  }, [username]);
  async function follow() {
    setBusy(true);
    try {
      const data = await apiFetch('/api/social/follow/' + profile.user._id, { method: 'POST' });
      setProfile((p) => ({ ...p, follows: data.follows, followers: p.followers + (data.follows ? 1 : -1) }));
    } catch (err) { setError(err.message); } finally { setBusy(false); }
  }
  if (!profile) return <div className="mx-auto max-w-4xl p-6">{error || <Skeleton className="h-48" />}</div>;
  const person = profile.user;
  return <div className="mx-auto max-w-4xl space-y-5 px-4 py-8">
    <section className="overflow-hidden rounded-3xl border border-line bg-surface">
      <div className={'profile-cover profile-cover-' + (person.coverStyle || 'violet') + ' h-36'} />
      <div className="space-y-4 p-6">
        <Avatar user={person} size="xl" showOnline />
        <h1 className="text-3xl font-bold text-ink">{person.name}</h1>
        <p className="text-sm text-muted">@{person.username} · {person.roleBadge || 'Builder'}</p>
        <p className="text-sm leading-6 text-muted">{person.bio}</p>
        <div className="flex flex-wrap gap-2">{person.skills?.map((skill) => <span key={skill} className="rounded-full bg-accent-soft px-3 py-1 text-xs text-accent">{skill}</span>)}</div>
        <p className="text-sm text-muted">{profile.followers} followers · {profile.following} following</p>
        {String(user?._id) === String(person._id) ? <Link to="/profile" className="profile-upload">Edit profile</Link> : <div className="flex gap-2">
          <button disabled={busy} onClick={follow} className="profile-upload"><UserPlus size={16} />{profile.follows ? 'Unfollow' : 'Follow'}</button>
          <button onClick={() => navigate('/messages/' + person._id)} className="profile-upload"><MessageCircle size={16} />Message</button>
          <button disabled={!socketConnected} onClick={() => startCall(person, 'voice')} className="profile-upload" aria-label="Start voice call"><Phone size={16} /></button>
          <button disabled={!socketConnected} onClick={() => startCall(person, 'video')} className="profile-upload" aria-label="Start video call"><Video size={16} /></button>
        </div>}
        {error && <p role="alert" className="text-sm text-red-600">{error}</p>}
      </div>
    </section>
    <h2 className="text-xl font-bold text-ink">Communities</h2>
    {profile.rooms.map((room) => <Link key={room._id} to={'/rooms/' + room._id} className="block rounded-xl border border-line bg-surface p-4 text-ink">{room.title}</Link>)}
  </div>;
}

export function MessagesPage() {
  const { id } = useParams();
  const { user, socket, socketConnected } = useAuth();
  const [conversations, setConversations] = useState([]);
  const [peer, setPeer] = useState(null);
  const [messages, setMessages] = useState([]);
  const [text, setText] = useState('');
  const [error, setError] = useState('');
  const [sending, setSending] = useState(false);
  const [attachment, setAttachment] = useState(null);
  const [reply, setReply] = useState(null);
  const [editing, setEditing] = useState(null);
  useEffect(() => {
    if (!user) return;
    let active = true;
    function refresh() {
      apiFetch('/api/social/conversations').then((data) => { if (active) setConversations(data.conversations); }).catch((e) => { if (active) setError(e.message); });
      if (id) apiFetch('/api/social/messages/' + id).then((data) => { if (active) { setPeer(data.user); setMessages(data.messages); } }).catch((e) => { if (active) setError(e.message); });
    }
    refresh();
    socket?.on('direct:message', refresh);
    return () => { active = false; socket?.off('direct:message', refresh); };
  }, [id, user?._id, socket]);
  async function send(event) {
    event.preventDefault();
    if ((!text.trim() && !attachment) || sending) return;
    setSending(true);
    try {
      const data = await apiFetch('/api/social/messages/' + id + (editing ? '/' + editing._id : ''), { method: editing ? 'PATCH' : 'POST',
        body: { text: text.trim(), attachment, replyTo: reply?._id } });
      setMessages((current) => editing ? current.map((m) => m._id === data.message._id ? data.message : m)
        : [...current.filter((m) => m._id !== data.message._id), data.message]);
      setText(''); setAttachment(null); setReply(null); setEditing(null); setError('');
    } catch (e) { setError(e.message); } finally { setSending(false); }
  }
  async function updateMessage(message, emoji) {
    try {
      const data = await apiFetch('/api/social/messages/' + id + '/' + message._id, { method: 'PATCH', body: { emoji } });
      setMessages((list) => list.map((m) => m._id === message._id ? data.message : m));
    } catch (e) { setError(e.message); }
  }
  async function deleteMessage(message) {
    if (!window.confirm('Delete this message?')) return;
    try {
      await apiFetch('/api/social/messages/' + id + '/' + message._id, { method: 'DELETE' });
      setMessages((list) => list.filter((m) => m._id !== message._id));
    } catch (e) { setError(e.message); }
  }
  function attach(event) {
    const file = event.target.files?.[0]; event.target.value = '';
    if (!file) return;
    if (file.size > 500 * 1024) { setError('Choose a file smaller than 500 KB.'); return; }
    const reader = new FileReader();
    reader.onload = () => { setAttachment({ name: file.name, type: file.type || 'application/octet-stream', data: reader.result }); setError(''); };
    reader.onerror = () => setError('Could not read attachment.');
    reader.readAsDataURL(file);
  }
  if (!user) return <div className="p-8"><Link to="/auth">Sign in to view messages</Link></div>;
  return <div className="mx-auto max-w-6xl px-4 py-8">
    <h1 className="mb-5 text-3xl font-bold text-ink">Messages</h1>
    {error && <p role="alert" className="mb-3 text-sm text-red-600">{error}</p>}
    <div className="grid min-h-[480px] overflow-hidden rounded-2xl border border-line bg-surface md:grid-cols-[260px_1fr]">
      <aside className={`${id ? 'hidden md:block' : ''} border-r border-line p-3`}>
        <Link to="/people" className="profile-upload mb-3"><Users size={16} />Find people</Link>
        {conversations.map(({ user: person, last }) => <Link key={person._id} to={'/messages/' + person._id} className={`mb-1 flex items-center gap-3 rounded-xl p-3 ${id === person._id ? 'bg-accent-soft' : 'hover:bg-canvas'}`}>
          <Avatar user={person} /><span className="min-w-0"><strong className="block truncate text-sm text-ink">{person.name}</strong><span className="block truncate text-xs text-muted">{last.text}</span></span>
        </Link>)}
        {!conversations.length && <p className="p-3 text-sm text-muted">Start a conversation from a profile.</p>}
      </aside>
      <section className={`${id ? 'flex' : 'hidden md:flex'} min-w-0 flex-col`}>
        {id && peer ? <>
          <header className="flex items-center gap-3 border-b border-line p-4"><Link to="/messages" className="text-sm text-accent md:hidden">Back</Link><Avatar user={peer} /><strong className="flex-1 text-ink">{peer.name}</strong>
            <button disabled={!socketConnected} onClick={() => startCall(peer, 'voice')} className="profile-upload" aria-label="Start voice call"><Phone size={16} /></button>
            <button disabled={!socketConnected} onClick={() => startCall(peer, 'video')} className="profile-upload" aria-label="Start video call"><Video size={16} /></button>
          </header>
          <div className="flex max-h-[60vh] min-h-64 flex-1 flex-col gap-3 overflow-y-auto p-4">{messages.map((message) => {
            const mine = String(message.sender) === String(user._id);
            const parent = messages.find((m) => m._id === message.replyTo);
            return <div key={message._id} className={`max-w-[85%] ${mine ? 'self-end' : 'self-start'}`}>
              <div className={`rounded-2xl px-4 py-2 text-sm ${mine ? 'chat-bubble-mine' : 'chat-bubble-other'}`}>
                {parent && <p className="mb-2 border-l-2 border-current pl-2 text-xs opacity-70">{parent.text || 'Attachment'}</p>}
                {message.text}
                {message.attachment?.data && <a href={message.attachment.data} download={message.attachment.name} className="mt-2 block underline">{message.attachment.name}</a>}
                <time className="mt-1 block text-[10px] opacity-60">{new Date(message.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}{mine && message.read ? ' · Read' : ''}</time>
              </div>
              <div className="mt-1 flex flex-wrap gap-2 text-xs text-muted">
                <button onClick={() => { setReply(message); setEditing(null); }}>Reply</button>
                {['👍', '❤️', '🔥', '👏'].map((emoji) => <button key={emoji} onClick={() => updateMessage(message, emoji)}>{emoji}{message.reactions?.filter((r) => r.emoji === emoji).length || ''}</button>)}
                {mine && <><button onClick={() => { setEditing(message); setReply(null); setText(message.text); }}>Edit</button><button onClick={() => deleteMessage(message)}>Delete</button></>}
              </div>
            </div>;
          })}</div>
          <form onSubmit={send} className="border-t border-line p-3">
            {(reply || editing || attachment) && <div className="mb-2 flex items-center gap-2 text-xs text-muted"><span className="flex-1">{editing ? 'Editing message' : reply ? 'Replying to: ' + (reply.text || 'Attachment') : attachment?.name}</span><button type="button" onClick={() => { setReply(null); setEditing(null); setAttachment(null); }} aria-label="Cancel"><X size={15} /></button></div>}
            <div className="flex gap-2"><label className="profile-upload"><Paperclip size={16} /><input type="file" className="sr-only" onChange={attach} aria-label="Attach file" /></label><input value={text} maxLength={4000} onChange={(e) => setText(e.target.value)} placeholder="Write a message" className="min-w-0 flex-1 rounded-xl bg-canvas px-3 text-sm text-ink" /><button disabled={sending || (!text.trim() && !attachment)} className="rounded-xl bg-accent p-3 text-white disabled:opacity-50" aria-label="Send message"><Send size={18} /></button></div>
          </form>
        </> : <p className="m-auto p-5 text-sm text-muted">Select a conversation.</p>}
      </section>
    </div>
  </div>;
}
