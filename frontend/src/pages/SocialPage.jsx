import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  ArrowRight,
  MessageCircle,
  Paperclip,
  Phone,
  Search,
  Send,
  Users,
  UserPlus,
  Video,
  X,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { apiFetch } from '../lib/api';
import Avatar from '../components/Avatar';
import ConfirmDialog from '../components/ConfirmDialog';
import { Badge, Button, Card, EmptyState, Input, PageHeader, Skeleton } from '../components/ui';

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
  return <div className="grid gap-3 sm:grid-cols-2">
    {users.map((person) => (
      <Link
        key={person._id}
        to={'/profile/' + (person.username || 'builder-' + person._id)}
        className="flex items-center gap-3 rounded-2xl border border-line bg-surface p-4 transition-colors hover:border-accent"
      >
        <Avatar user={person} showOnline />
        <span className="min-w-0 flex-1">
          <strong className="block truncate text-sm text-ink">{person.name}</strong>
          <span className="mt-0.5 block truncate text-xs text-muted">{person.roleBadge || 'Builder'}</span>
        </span>
        <ArrowRight size={16} aria-hidden="true" className="shrink-0 text-subtle" />
      </Link>
    ))}
  </div>;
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

  const title = type === 'people' ? 'Discover people' : type === 'followers' ? 'Followers' : 'Following';

  return (
    <div className="mx-auto max-w-5xl space-y-5 px-4 py-8 sm:px-7">
      <PageHeader
        eyebrow="Community"
        title={title}
        description={type === 'people' ? 'Find builders to collaborate with, follow, or message.' : 'People in your network.'}
        badge={users.length ? `${users.length} builders` : undefined}
      />
      {type === 'people' && (
        <div className="relative max-w-md">
          <Search size={16} aria-hidden="true" className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-subtle" />
          <Input
            type="search"
            className="pl-10"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search names or interests"
            aria-label="Search people"
          />
        </div>
      )}
      {error && (
        <div role="alert" className="rounded-xl border border-danger/40 bg-danger-soft px-4 py-3 text-sm text-danger">
          {error} — Sign in to view your connections.
        </div>
      )}
      {loading ? (
        <div className="grid gap-3 sm:grid-cols-2">
          {Array.from({ length: 4 }, (_, index) => <Skeleton key={index} className="h-20 w-full rounded-2xl" />)}
        </div>
      ) : users.length ? (
        <PeopleList users={users} />
      ) : !error ? (
        <EmptyState
          icon={Users}
          title="No people found yet"
          description={query ? 'Try a different name or interest.' : 'Check back soon as more builders join.'}
          action={query ? <Button variant="secondary" onClick={() => setQuery('')}>Clear search</Button> : undefined}
        />
      ) : null}
    </div>
  );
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

  if (!profile) {
    return <div className="mx-auto max-w-4xl space-y-4 px-4 py-8 sm:px-7">
      {error ? <div role="alert" className="rounded-xl border border-danger/40 bg-danger-soft px-4 py-3 text-sm text-danger">{error}</div> : <Skeleton className="h-72 w-full rounded-3xl" />}
    </div>;
  }

  const person = profile.user;
  const isSelf = String(user?._id) === String(person._id);

  return (
    <div className="mx-auto max-w-4xl space-y-6 px-4 py-8 sm:px-7">
      <Card as="section" className="overflow-hidden">
        <div className={'profile-cover profile-cover-' + (person.coverStyle || 'violet') + ' h-36'} />
        <div className="space-y-4 p-6">
          <Avatar user={person} size="xl" showOnline />
          <div>
            <h1 className="text-display-md font-bold text-ink">{person.name}</h1>
            <p className="mt-0.5 text-sm text-muted">@{person.username} · {person.roleBadge || 'Builder'}</p>
          </div>
          {person.bio && <p className="text-sm leading-6 text-ink">{person.bio}</p>}
          {person.skills?.length > 0 && (
            <div className="flex flex-wrap gap-2">
              {person.skills.map((skill) => <Badge key={skill} tone="accent" size="md">{skill}</Badge>)}
            </div>
          )}
          <p className="text-xs font-medium text-muted">
            <strong className="text-ink">{profile.followers}</strong> followers · <strong className="text-ink">{profile.following}</strong> following
          </p>
          {isSelf ? (
            <Button to="/profile" variant="secondary" leftIcon={<ArrowLeft size={15} className="rotate-180" />}>Edit profile</Button>
          ) : (
            <div className="flex flex-wrap gap-2">
              <Button variant={profile.follows ? 'secondary' : 'primary'} loading={busy} leftIcon={<UserPlus size={16} />} onClick={follow}>
                {profile.follows ? 'Unfollow' : 'Follow'}
              </Button>
              <Button variant="secondary" leftIcon={<MessageCircle size={16} />} onClick={() => navigate('/messages/' + person._id)}>Message</Button>
              <Button variant="secondary" size="icon" disabled={!socketConnected} aria-label="Start voice call" title="Start voice call" onClick={() => startCall(person, 'voice')} leftIcon={<Phone size={16} />} />
              <Button variant="secondary" size="icon" disabled={!socketConnected} aria-label="Start video call" title="Start video call" onClick={() => startCall(person, 'video')} leftIcon={<Video size={16} />} />
            </div>
          )}
          {error && <p role="alert" className="text-sm text-danger">{error}</p>}
        </div>
      </Card>
      <section className="space-y-3">
        <h2 className="text-base font-bold text-ink">Communities</h2>
        {profile.rooms?.length ? (
          <div className="grid gap-2 sm:grid-cols-2">
            {profile.rooms.map((room) => (
              <Link key={room._id} to={'/rooms/' + room._id} className="flex items-center justify-between gap-3 rounded-xl border border-line bg-surface p-4 text-sm font-semibold text-ink transition-colors hover:border-accent">
                <span className="truncate">{room.title}</span>
                <ArrowRight size={15} className="shrink-0 text-subtle" />
              </Link>
            ))}
          </div>
        ) : <EmptyState icon={Users} title="No rooms yet" description="This builder hasn't joined any rooms." />}
      </section>
    </div>
  );
}

export function MessagesPage() {
  const { id } = useParams();
  const { user, socket, socketConnected } = useAuth();
  const [conversations, setConversations] = useState([]);
  const [peer, setPeer] = useState(null);
  const [messages, setMessages] = useState([]);
  const [hasMore, setHasMore] = useState(false);
  const [loadingEarlier, setLoadingEarlier] = useState(false);
  const [peerQuery, setPeerQuery] = useState('');
  const [text, setText] = useState('');
  const [error, setError] = useState('');
  const [sending, setSending] = useState(false);
  const [attachment, setAttachment] = useState(null);
  const [reply, setReply] = useState(null);
  const [editing, setEditing] = useState(null);
  const [confirmTarget, setConfirmTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);
  const scrollRef = useRef(null);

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
      const data = await apiFetch('/api/social/messages/' + id + (editing ? '/' + editing._id : ''), {
        method: editing ? 'PATCH' : 'POST',
        body: { text: text.trim(), attachment, replyTo: reply?._id },
      });
      setMessages((current) => editing
        ? current.map((m) => String(m._id) === String(data.message._id) ? data.message : m)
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

  if (!user) {
    return <div className="mx-auto max-w-3xl px-4 py-10">
      <EmptyState icon={MessageCircle} title="Sign in to view messages" description="Chat with builders, share files and start voice or video calls." action={<Button to="/auth">Sign in</Button>} />
    </div>;
  }

  const filteredConversations = conversations.filter(({ user: person }) =>
    `${person?.name || ''} ${person?.username || ''}`.toLowerCase().includes(peerQuery.trim().toLowerCase())
  );

  return (
    <div className="mx-auto max-w-6xl space-y-5 px-4 py-8 sm:px-7">
      <PageHeader
        eyebrow="Your space"
        title="Messages"
        badge={conversations.length ? `${conversations.length} chats` : undefined}
        actions={<Button to="/people" size="sm" variant="secondary" leftIcon={<Users size={15} />}>Find people</Button>}
      />
      {error && (
        <div role="alert" className="flex items-center justify-between gap-3 rounded-xl border border-danger/40 bg-danger-soft px-4 py-3 text-sm text-danger">
          <span>{error}</span>
          <button type="button" onClick={() => setError('')} aria-label="Dismiss error" className="rounded-full p-1 hover:bg-black/5"><X size={15} /></button>
        </div>
      )}
      <Card className="grid min-h-[480px] overflow-hidden md:grid-cols-[268px_1fr]">
        <aside className={`${id ? 'hidden md:flex' : 'flex'} flex-col border-b border-line p-3 md:border-b-0 md:border-r`}>
          <div className="relative mb-3">
            <Search size={15} aria-hidden="true" className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-subtle" />
            <Input type="search" className="pl-9" placeholder="Search chats" aria-label="Search conversations" value={peerQuery} onChange={(e) => setPeerQuery(e.target.value)} />
          </div>
          <div className="flex-1 space-y-1 overflow-y-auto">
            {filteredConversations.map(({ user: person, last, unreadCount }) => (
              <Link
                key={person._id}
                to={'/messages/' + person._id}
                aria-current={String(id) === String(person._id) ? 'page' : undefined}
                className={`flex items-center gap-3 rounded-xl p-3 transition-colors ${String(id) === String(person._id) ? 'bg-accent-soft' : 'hover:bg-canvas'}`}
              >
                <Avatar user={person} showOnline />
                <span className="min-w-0 flex-1">
                  <strong className="block truncate text-sm text-ink">{person.name}</strong>
                  <span className="block truncate text-xs text-muted">{previewText(last)}</span>
                </span>
                {unreadCount > 0 && <span className="unread-badge shrink-0" aria-label={`${unreadCount} unread messages`}>{unreadCount > 99 ? '99+' : unreadCount}</span>}
              </Link>
            ))}
            {!filteredConversations.length && (
              <p className="p-3 text-xs leading-5 text-muted">{peerQuery ? 'No matching conversations.' : 'Start a conversation from a profile.'}</p>
            )}
          </div>
        </aside>

        <section className={`${id ? 'flex' : 'hidden md:flex'} min-w-0 flex-col`}>
          {id && peer ? (
            <>
              <header className="flex items-center gap-3 border-b border-line px-4 py-3">
                <Link to="/messages" className="inline-flex items-center gap-1 text-xs font-semibold text-accent md:hidden"><ArrowLeft size={15} />Back</Link>
                <Avatar user={peer} showOnline />
                <div className="min-w-0 flex-1">
                  <strong className="block truncate text-sm text-ink">{peer.name}</strong>
                  <span className="block truncate text-[11px] text-muted">@{peer.username}</span>
                </div>
                <Button variant="secondary" size="icon" disabled={!socketConnected} aria-label="Start voice call" title="Start voice call" onClick={() => startCall(peer, 'voice')} leftIcon={<Phone size={16} />} />
                <Button variant="secondary" size="icon" disabled={!socketConnected} aria-label="Start video call" title="Start video call" onClick={() => startCall(peer, 'video')} leftIcon={<Video size={16} />} />
              </header>
              <div ref={scrollRef} className="flex max-h-[60vh] min-h-64 flex-1 flex-col gap-3 overflow-y-auto p-4">
                {hasMore && (
                  <button type="button" onClick={loadEarlier} disabled={loadingEarlier} className="mx-auto rounded-full border border-line px-3 py-1.5 text-xs font-semibold text-muted transition-colors hover:border-accent hover:text-accent disabled:opacity-50">
                    {loadingEarlier ? 'Loading…' : 'Load earlier messages'}
                  </button>
                )}
                {messages.map((message) => {
                  const mine = String(message.sender?._id || message.sender) === String(user._id);
                  const parent = messages.find((m) => String(m._id) === String(message.replyTo));
                  return (
                    <div key={message._id} className={`max-w-[85%] ${mine ? 'self-end' : 'self-start'}`}>
                      <div className={`rounded-2xl px-4 py-2 text-sm ${mine ? 'chat-bubble-mine' : 'chat-bubble-other'}`}>
                        {parent && <p className="mb-2 border-l-2 border-current pl-2 text-xs opacity-70">{parent.text || 'Attachment'}</p>}
                        {message.text}
                        {message.attachment?.data && (message.attachment.type?.startsWith('image/')
                          ? <img src={message.attachment.data} alt={message.attachment.name || 'Attachment'} className="mt-2 max-h-48 max-w-full rounded-lg object-cover" />
                          : <a href={message.attachment.data} download={message.attachment.name} className="mt-2 block underline">{message.attachment.name || 'Attachment'}</a>)}
                        <time className="mt-1 block text-[10px] opacity-60">
                          {new Date(message.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                          {mine && (message.read || String(message.recipient?._id || message.recipient) !== String(id)) ? ' · Read' : ''}
                        </time>
                      </div>
                      <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-muted">
                        <button type="button" onClick={() => { setReply(message); setEditing(null); }} className="hover:text-accent">Reply</button>
                        {[{ v: '👍', label: 'Agree' }, { v: '🔥', label: 'Trending' }, { v: '❤️', label: 'Support' }, { v: '🎉', label: 'Milestone' }].map(({ v, label }) => (
                          <button
                            key={v}
                            type="button"
                            aria-label={`React: ${label}`}
                            onClick={() => updateMessage(message, v)}
                            className="inline-flex items-center gap-1 rounded-full border border-line bg-surface px-2 py-0.5 text-[11px] font-semibold tabular-nums transition-colors hover:border-[#D0D7E2]"
                          >
                            {label}{message.reactions?.filter((r) => r.emoji === v).length ? ` ${message.reactions.filter((r) => r.emoji === v).length}` : ''}
                          </button>
                        ))}
                        {mine && (
                          <>
                            <button type="button" onClick={() => { setEditing(message); setReply(null); setText(message.text); }} className="hover:text-accent">Edit</button>
                            <button type="button" onClick={() => setConfirmTarget(message)} className="hover:text-danger">Delete</button>
                          </>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
              <form onSubmit={send} className="border-t border-line p-3">
                {(reply || editing || attachment) && (
                  <div className="mb-2 flex items-center gap-2 text-xs text-muted">
                    <span className="min-w-0 flex-1 truncate">{editing ? 'Editing message' : reply ? 'Replying to: ' + (reply.text || 'Attachment') : attachment?.name}</span>
                    <button type="button" onClick={() => { setReply(null); setEditing(null); setAttachment(null); setText(''); }} aria-label="Cancel" className="rounded-full p-1 hover:bg-canvas hover:text-ink"><X size={15} /></button>
                  </div>
                )}
                <div className="flex gap-2">
                  <label className="inline-flex h-10 w-10 shrink-0 cursor-pointer items-center justify-center rounded-xl border border-line bg-surface text-muted transition-colors hover:border-accent hover:text-accent focus-within:outline focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-accent">
                    <Paperclip size={17} aria-hidden="true" />
                    <input type="file" className="sr-only" onChange={attach} aria-label="Attach file" />
                  </label>
                  <input
                    value={text}
                    maxLength={4000}
                    onChange={(e) => setText(e.target.value)}
                    placeholder="Write a message"
                    aria-label="Write a message"
                    className="control-field min-w-0 flex-1"
                  />
                  <Button type="submit" size="icon" loading={sending} disabled={!text.trim() && !attachment} aria-label="Send message" leftIcon={sending ? null : <Send size={17} />} />
                </div>
              </form>
            </>
          ) : (
            <EmptyState
              icon={MessageCircle}
              title="Select a conversation"
              description="Choose a chat on the left, or find people to start a new one."
              action={<Button to="/people" variant="secondary" size="sm">Find people</Button>}
              className="m-auto max-w-sm border-0 bg-transparent"
            />
          )}
        </section>
      </Card>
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
    </div>
  );
}
