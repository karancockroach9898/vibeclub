import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, MessageCircle, Paperclip, Phone, Send, Users, UserPlus, Video, X } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { apiFetch } from '../lib/api';
import Avatar from '../components/Avatar';
import ConfirmDialog from '../components/ConfirmDialog';
import Skeleton from '../components/Skeleton';

function startCall(person, kind) {
  window.dispatchEvent(new CustomEvent('vibeclub:direct-call', { detail: { id: person._id, name: person.name, kind } }));
}

function previewText(last) {
  if (!last) return 'No messages yet';
  if (last.text) return last.text;
  if (last.hasAttachment) return `Attachment: ${last.attachmentName || 'File'}`;
  return 'Attachment';
}

export function PeopleList({ users = [] }) {
  return <div className="grid gap-3 sm:grid-cols-2">{users.map((person) => (
    <Link key={person._id} to={'/profile/' + (person.username || 'builder-' + person._id)} className="flex items-center gap-3 rounded-2xl border border-line bg-surface p-4 hover:border-accent">
      <Avatar user={person} showOnline /><span className="min-w-0 flex-1"><strong className="block truncate text-sm text-ink">{person.name}</strong><span className="text-xs text-muted">{person.roleBadge || 'Builder'}</span></span><ArrowLeft size={16} className="rotate-180 text-muted" />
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
    const controller = new AbortController();
    const timer = setTimeout(() => {
      setLoading(true);
      apiFetch(type === 'people' ? '/api/social/people?q=' + encodeURIComponent(query) : '/api/social/connections/' + type, { signal: controller.signal })
        .then((data) => { if (active) { setUsers(data.users); setError(''); } })
        .catch((err) => { if (active && err.name !== 'AbortError') setError(err.message); })
        .finally(() => { if (active) setLoading(false); });
    }, 150);
    return () => { active = false; clearTimeout(timer); controller.abort(); };
  }, [query, type]);
  return <div className="mx-auto max-w-5xl space-y-5 px-4 py-8 sm:px-7">
    <h1 className="text-3xl font-bold text-ink">{type === 'people' ? 'Discover people' : type === 'followers' ? 'Followers' : 'Following'}</h1>
    {type === 'people' && <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search names or interests" aria-label="Search people" className="profile-field" />}
    {error && <p role="alert" className="text-sm text-muted">{error} — Sign in to view your connections.</p>}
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
    const controller = new AbortController();
    setProfile(null);
    setError('');
    apiFetch('/api/social/profile/' + encodeURIComponent(username), { signal: controller.signal })
      .then((data) => { if (active) setProfile(data); })
      .catch((err) => { if (active && err.name !== 'AbortError') setError(err.message); });
    return () => { active = false; controller.abort(); };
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
  const [hasMore, setHasMore] = useState(false);
  const [loadingEarlier, setLoadingEarlier] = useState(false);
  const [text, setText] = useState('');
  const [error, setError] = useState('');
  const [sending, setSending] = useState(false);
  const [attachment, setAttachment] = useState(null);
  const [reply, setReply] = useState(null);
  const [editing, setEditing] = useState(null);
  const [confirmTarget, setConfirmTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);
  const scrollRef = useRef(null);
  const messagesRef = useRef(messages);
  messagesRef.current = messages;

  const scrollToBottom = useCallback(() => {
    const el = scrollRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, []);

  useEffect(() => {
    if (!user) return undefined;
    let active = true;
    const controller = new AbortController();
    apiFetch('/api/social/conversations', { signal: controller.signal })
      .then((data) => { if (active) setConversations(data.conversations || []); })
      .catch((e) => { if (active && e.name !== 'AbortError') setError(e.message); });
    return () => { active = false; controller.abort(); };
  }, [user?._id]);

  useEffect(() => {
    if (!user || !id) { setPeer(null); setMessages([]); return undefined; }
    let active = true;
    const controller = new AbortController();
    setPeer(null);
    setMessages([]);
    apiFetch('/api/social/messages/' + id + '?limit=40', { signal: controller.signal })
      .then((data) => {
        if (!active) return;
        setPeer(data.user);
        setMessages(data.messages || []);
        setHasMore(Boolean(data.hasMore));
        setConversations((current) => current.map((c) => String(c.user._id) === String(id) ? { ...c, unreadCount: 0 } : c));
        scrollToBottom();
      })
      .catch((e) => { if (active && e.name !== 'AbortError') setError(e.message); });
    return () => { active = false; controller.abort(); };
  }, [id, user?._id, scrollToBottom]);

  useEffect(() => {
    if (!socket || !user) return undefined;
    const onMessage = (payload) => {
      if (!payload) return;
      const peerIds = payload.peerIds || [String(payload.sender?._id || payload.sender), String(payload.recipient?._id || payload.recipient)];
      if (payload.deleted) {
        setMessages((current) => current.filter((m) => String(m._id) !== String(payload.deleted)));
        return;
      }
      const deletedId = String(payload._id);
      const isMyMessage = String(payload.sender?._id || payload.sender) === String(user._id);
      const otherId = String(peerIds.find((pid) => pid && pid !== String(user._id)) || '');
      if (id && otherId && String(id) === otherId) {
        setMessages((current) => {
          const exists = current.some((m) => String(m._id) === deletedId);
          const next = exists ? current.map((m) => String(m._id) === deletedId ? payload : m) : [...current, payload];
          return next.sort((a, b) => Date.parse(a.createdAt) - Date.parse(b.createdAt));
        });
        if (isMyMessage) scrollToBottom();
      }
      setConversations((current) => {
        const others = current.filter((c) => String(c.user._id) !== otherId);
        const existing = current.find((c) => String(c.user._id) === otherId);
        if (!otherId) return current;
        const unread = !isMyMessage && String(id) !== otherId ? (existing?.unreadCount || 0) + 1 : (existing?.unreadCount || 0);
        const updated = {
          user: existing?.user || payload.sender || payload.recipient,
          last: {
            _id: payload._id,
            text: String(payload.text || '').slice(0, 180),
            sender: payload.sender,
            recipient: payload.recipient,
            read: payload.read,
            createdAt: payload.createdAt,
            hasAttachment: Boolean(payload.attachment?.data),
            attachmentName: payload.attachment?.name,
          },
          unreadCount: unread,
        };
        return [updated, ...others];
      });
    };
    const onRead = (payload) => {
      if (!payload) return;
      const reader = String(payload.readBy || payload.peerIds?.[0] || '');
      if (id && reader && String(id) === reader) {
        setMessages((current) => current.map((m) => String(m.sender?._id || m.sender) === String(user._id) ? { ...m, read: true } : m));
      }
      setConversations((current) => current.map((c) =>
        String(c.user._id) === reader && c.last ? { ...c, last: { ...c.last, read: true } } : c
      ));
    };
    socket.on('direct:message', onMessage);
    socket.on('direct:read', onRead);
    return () => {
      socket.off('direct:message', onMessage);
      socket.off('direct:read', onRead);
    };
  }, [socket, user?._id, id, scrollToBottom]);

  useEffect(() => {
    if (id) scrollToBottom();
  }, [messages.length, id, scrollToBottom]);

  async function loadEarlier() {
    if (!hasMore || !messages.length || loadingEarlier) return;
    setLoadingEarlier(true);
    try {
      const data = await apiFetch('/api/social/messages/' + id + '?limit=40&before=' + encodeURIComponent(messages[0].createdAt));
      setMessages((current) => [...(data.messages || []), ...current]);
      setHasMore(Boolean(data.hasMore));
    } catch (e) { setError(e.message); } finally { setLoadingEarlier(false); }
  }

  async function send(event) {
    event.preventDefault();
    if ((!text.trim() && !attachment) || sending) return;
    setSending(true);
    try {
      const data = await apiFetch('/api/social/messages/' + id + (editing ? '/' + editing._id : ''), { method: editing ? 'PATCH' : 'POST',
        body: { text: text.trim(), attachment, replyTo: reply?._id } });
      setMessages((current) => editing ? current.map((m) => String(m._id) === String(data.message._id) ? data.message : m)
        : [...current.filter((m) => String(m._id) !== String(data.message._id)), data.message]);
      setText(''); setAttachment(null); setReply(null); setEditing(null); setError('');
      scrollToBottom();
    } catch (e) { setError(e.message); } finally { setSending(false); }
  }

  async function updateMessage(message, emoji) {
    try {
      const data = await apiFetch('/api/social/messages/' + id + '/' + message._id, { method: 'PATCH', body: { emoji } });
      setMessages((list) => list.map((m) => String(m._id) === String(message._id) ? data.message : m));
    } catch (e) { setError(e.message); }
  }

  async function confirmDelete() {
    if (!confirmTarget) return;
    setDeleting(true);
    try {
      await apiFetch('/api/social/messages/' + id + '/' + confirmTarget._id, { method: 'DELETE' });
      setMessages((list) => list.filter((m) => String(m._id) !== String(confirmTarget._id)));
    } catch (e) { setError(e.message); } finally { setConfirmTarget(null); setDeleting(false); }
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
        {conversations.map(({ user: person, last, unreadCount }) => <Link key={person._id} to={'/messages/' + person._id} className={`mb-1 flex items-center gap-3 rounded-xl p-3 ${String(id) === String(person._id) ? 'bg-accent-soft' : 'hover:bg-canvas'}`}>
          <Avatar user={person} showOnline />
          <span className="min-w-0 flex-1"><strong className="block truncate text-sm text-ink">{person.name}</strong><span className="block truncate text-xs text-muted">{previewText(last)}</span></span>
          {unreadCount > 0 && <span className="shrink-0 rounded-full bg-accent px-2 py-0.5 font-mono text-[10px] font-semibold text-white">{unreadCount}</span>}
        </Link>)}
        {!conversations.length && <p className="p-3 text-sm text-muted">Start a conversation from a profile.</p>}
      </aside>
      <section className={`${id ? 'flex' : 'hidden md:flex'} min-w-0 flex-col`}>
        {id && peer ? <>
          <header className="flex items-center gap-3 border-b border-line p-4"><Link to="/messages" className="text-sm text-accent md:hidden">Back</Link><Avatar user={peer} showOnline /><strong className="flex-1 text-ink">{peer.name}</strong>
            <button disabled={!socketConnected} onClick={() => startCall(peer, 'voice')} className="profile-upload" aria-label="Start voice call"><Phone size={16} /></button>
            <button disabled={!socketConnected} onClick={() => startCall(peer, 'video')} className="profile-upload" aria-label="Start video call"><Video size={16} /></button>
          </header>
          <div ref={scrollRef} className="flex max-h-[60vh] min-h-64 flex-1 flex-col gap-3 overflow-y-auto p-4">
            {hasMore && <button type="button" onClick={loadEarlier} disabled={loadingEarlier} className="mx-auto rounded-full border border-line px-3 py-1.5 text-xs font-semibold text-muted hover:text-ink">{loadingEarlier ? 'Loading…' : 'Load earlier messages'}</button>}
            {messages.map((message) => {
              const mine = String(message.sender?._id || message.sender) === String(user._id);
              const parent = messages.find((m) => String(m._id) === String(message.replyTo));
              return <div key={message._id} className={`max-w-[85%] ${mine ? 'self-end' : 'self-start'}`}>
                <div className={`rounded-2xl px-4 py-2 text-sm ${mine ? 'chat-bubble-mine' : 'chat-bubble-other'}`}>
                  {parent && <p className="mb-2 border-l-2 border-current pl-2 text-xs opacity-70">{parent.text || 'Attachment'}</p>}
                  {message.text}
                  {message.attachment?.data && (message.attachment.type?.startsWith('image/')
                    ? <img src={message.attachment.data} alt={message.attachment.name || 'Attachment'} className="mt-2 max-h-48 max-w-full rounded-lg object-cover" />
                    : <a href={message.attachment.data} download={message.attachment.name} className="mt-2 block underline">{message.attachment.name || 'Attachment'}</a>)}
                  <time className="mt-1 block text-[10px] opacity-60">{new Date(message.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}{mine && (message.read || String(message.recipient?._id || message.recipient) !== String(id)) ? ' · Read' : ''}</time>
                </div>
                <div className="mt-1 flex flex-wrap gap-2 text-xs text-muted">
                  <button type="button" onClick={() => { setReply(message); setEditing(null); }}>Reply</button>
                  {['👍', '🔥', '❤️', '🎉'].map((emoji) => <button key={emoji} type="button" onClick={() => updateMessage(message, emoji)}>{emoji}{message.reactions?.filter((r) => r.emoji === emoji).length || ''}</button>)}
                  {mine && <><button type="button" onClick={() => { setEditing(message); setReply(null); setText(message.text); }}>Edit</button><button type="button" onClick={() => setConfirmTarget(message)}>Delete</button></>}
                </div>
              </div>;
            })}
          </div>
          <form onSubmit={send} className="border-t border-line p-3">
            {(reply || editing || attachment) && <div className="mb-2 flex items-center gap-2 text-xs text-muted"><span className="flex-1">{editing ? 'Editing message' : reply ? 'Replying to: ' + (reply.text || 'Attachment') : attachment?.name}</span><button type="button" onClick={() => { setReply(null); setEditing(null); setAttachment(null); setText(''); }} aria-label="Cancel"><X size={15} /></button></div>}
            <div className="flex gap-2"><label className="profile-upload"><Paperclip size={16} /><input type="file" className="sr-only" onChange={attach} aria-label="Attach file" /></label><input value={text} maxLength={4000} onChange={(e) => setText(e.target.value)} placeholder="Write a message" className="min-w-0 flex-1 rounded-xl bg-canvas px-3 text-sm text-ink" /><button type="submit" disabled={sending || (!text.trim() && !attachment)} className="rounded-xl bg-accent p-3 text-white disabled:opacity-50" aria-label="Send message"><Send size={18} /></button></div>
          </form>
        </> : <p className="m-auto p-5 text-sm text-muted">Select a conversation.</p>}
      </section>
    </div>
    <ConfirmDialog
      open={Boolean(confirmTarget)}
      title="Delete this message?"
      description="This message will be permanently removed from the conversation."
      confirmLabel="Delete"
      destructive
      busy={deleting}
      onConfirm={confirmDelete}
      onClose={() => setConfirmTarget(null)}
    />
  </div>;
}
