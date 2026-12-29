import { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { Bookmark, Heart, ImagePlus, MessageCircle, Plus, Send, Share2, Smile, Trash2, X } from 'lucide-react';
import { StickerBadge, StickerPickerModal } from '../components/Stickers';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../components/Toast';
import Avatar from '../components/Avatar';
import { Button, EmptyState, Field, Input, Modal, Select, Textarea } from '../components/ui';
import { relativeTime, formatCount } from '../utils/format';
import { useLocalState, uid, loadLocal } from '../lib/localStore';

const FILTERS = ['For You', 'Following', 'Startup Ideas', 'Build Logs', 'Need Help'];
const CATEGORIES = ['Startup Ideas', 'Build Logs', 'Need Help', 'Show & Tell', 'General'];
const ROLE_COLORS = ['#7B61FF', '#2D8CFF', '#10C971', '#FFB020', '#FF4D6D'];

function seedPosts() {
  const now = Date.now();
  return [
    {
      id: 'seed-1', authorId: 'seed-aarav', author: 'Aarav Mehta', role: 'Indie Hacker', color: '#7B61FF',
      category: 'Startup Ideas', text: 'Idea: a tiny tool that turns hostel mess menus into a weekly grocery list students actually split and pay for. Validating this week — would you pay ₹49/month to never argue over subscriptions again?',
      image: '', stickers: [{ id: 'gem', count: 5 }, { id: 'brain', count: 3 }], myReactions: [],
      poll: { question: 'Would you use this?', options: ['Yes, take my money', 'Maybe — depends', 'Not for me'], votes: [18, 9, 3], myVote: -1 },
      likes: 42, liked: false, bookmarked: false, createdAt: new Date(now - 2 * 3600000).toISOString(),
      comments: [{ id: 'c1', author: 'Sana Khan', text: 'This would have saved my hostel group so many UPI screenshots.', createdAt: new Date(now - 3600000).toISOString() }],
    },
    {
      id: 'seed-2', authorId: 'seed-sana', author: 'Sana Khan', role: 'Designer', color: '#FF4D6D',
      category: 'Build Logs', text: 'Day 12 of building my portfolio site: shipped the case-study reader, cut load time from 4.1s to 0.9s, and finally added the ₹0 analytics setup. Next: first 100 visitors from communities, not ads.',
      image: 'https://images.unsplash.com/photo-1467232004584-a241de8bcf5d?auto=format&fit=crop&w=1200&q=70',
      poll: null, stickers: [{ id: 'fire', count: 9 }, { id: 'winner', count: 4 }], myReactions: [], likes: 87, liked: false, bookmarked: false, createdAt: new Date(now - 6 * 3600000).toISOString(),
      comments: [],
    },
    {
      id: 'seed-3', authorId: 'seed-rohan', author: 'Rohan Verma', role: 'Full-stack Builder', color: '#10C971',
      category: 'Need Help', text: 'Need help: my MVP works on localhost but payments fail in production with a CORS error. Using a single server for API + frontend. What would you check first — env vars, proxy, or cookie settings?',
      image: '', stickers: [{ id: 'collab', count: 2 }], myReactions: [], poll: null, likes: 19, liked: false, bookmarked: false, createdAt: new Date(now - 20 * 3600000).toISOString(),
      comments: [{ id: 'c2', author: 'Aarav Mehta', text: 'Start with the redirect URI in your payment dashboard — 9/10 times it is that.', createdAt: new Date(now - 18000000).toISOString() }],
    },
    {
      id: 'seed-4', authorId: 'seed-meera', author: 'Meera Iyer', role: 'Founder', color: '#2D8CFF',
      category: 'Startup Ideas', text: 'Steal this idea: AI voice notes → GST-ready expense sheets for Kirana stores. Problem is real, distribution is WhatsApp groups, pricing is ₹199/month. Roast it in the comments, please.',
      image: '', poll: null, likes: 63, liked: false, bookmarked: false, createdAt: new Date(now - 30 * 3600000).toISOString(),
      comments: [],
    },
  ];
}

function PostCard({ post, user, following, onToggleFollow, onUpdate, moodStickerId }) {
  const toast = useToast();
  const [showComments, setShowComments] = useState(false);
  const [draft, setDraft] = useState('');
  const [stickerPickerOpen, setStickerPickerOpen] = useState(false);
  const postStickers = post.stickers || [];
  const myReactions = post.myReactions || [];
  function reactSticker(id) {
    if (!user) { toast('Sign in to react with stickers.', 'error'); return; }
    const mine = myReactions.includes(id);
    const nextStickers = postStickers.some((s) => s.id === id)
      ? postStickers.map((s) => s.id === id ? { ...s, count: Math.max(0, s.count + (mine ? -1 : 1)) } : s)
      : [...postStickers, { id, count: 1 }];
    patch({ stickers: nextStickers, myReactions: mine ? myReactions.filter((x) => x !== id) : [...myReactions, id] });
  }
  const isMine = user && (post.authorId === user._id || post.authorId === 'me');
  const isFollowing = following.includes(post.authorId);
  const poll = post.poll;
  const totalVotes = poll ? poll.votes.reduce((a, b) => a + b, 0) : 0;

  function patch(next) { onUpdate(post.id, next); }
  function vote(i) {
    if (!poll || poll.myVote >= 0) return;
    const votes = [...poll.votes]; votes[i] += 1;
    patch({ poll: { ...poll, votes, myVote: i } });
  }
  function addComment(e) {
    e.preventDefault();
    const text = draft.trim(); if (!text) return;
    patch({ comments: [...(post.comments || []), { id: uid(), author: user?.name || 'You', text, createdAt: new Date().toISOString() }] });
    setDraft('');
  }
  function share() {
    const url = `${location.origin}/?post=${post.id}`;
    if (navigator.clipboard) navigator.clipboard.writeText(url).catch(() => {});
    toast('Post link copied.', 'success');
  }

  return (
    <article className="rounded-2xl border border-line bg-surface p-4 sm:p-5">
      <div className="flex items-start gap-3">
        <Avatar user={{ name: post.author, avatarColor: isMine ? user?.avatarColor : post.color, _id: post.authorId }} size="feed" />
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <span className="truncate text-[15px] font-bold text-ink">{post.author}</span>
            {isMine && moodStickerId && <StickerBadge stickerId={moodStickerId} size={22} />}
            {post.role && (
              <span className="rounded-full px-2 py-0.5 text-[10px] font-bold text-white" style={{ background: post.color || '#7B61FF' }}>{post.role}</span>
            )}
          </div>
          <p className="mt-0.5 text-xs text-muted">{post.category} · {relativeTime(post.createdAt)}</p>
        </div>
        {!isMine && user && (
          <button type="button" onClick={() => onToggleFollow(post.authorId)} aria-pressed={isFollowing}
            className={`shrink-0 rounded-full px-3.5 py-1.5 text-xs font-bold transition-all active:scale-[0.98] ${isFollowing ? 'bg-accent-soft text-accent' : 'bg-accent text-white hover:bg-accent-hover'}`}>
            {isFollowing ? 'Following' : 'Follow'}
          </button>
        )}
        {isMine && (
          <button type="button" onClick={() => patch(null)} aria-label="Delete post" title="Delete post" className="rounded-full p-2 text-subtle hover:bg-canvas hover:text-danger"><Trash2 size={16} /></button>
        )}
      </div>

      <p className="mt-3 whitespace-pre-wrap text-[15px] leading-relaxed text-ink">{post.text}</p>

      {post.image && (
        <img src={post.image} alt="" loading="lazy" className="mt-3 max-h-[420px] w-full rounded-2xl border border-line object-cover" onError={(e) => { e.currentTarget.style.display = 'none'; }} />
      )}

      {poll && (
        <div className="mt-3 rounded-2xl border border-line bg-canvas p-3">
          <p className="text-sm font-bold text-ink">{poll.question}</p>
          <div className="mt-2 space-y-2">
            {poll.options.map((opt, i) => {
              const pct = totalVotes ? Math.round((poll.votes[i] / totalVotes) * 100) : 0;
              const voted = poll.myVote === i;
              return (
                <button key={opt} type="button" onClick={() => vote(i)} disabled={poll.myVote >= 0}
                  className={`relative w-full overflow-hidden rounded-full border px-3.5 py-2 text-left text-[13px] font-semibold transition-all active:scale-[0.99] ${poll.myVote >= 0 ? 'cursor-default border-line bg-surface text-ink' : 'border-line bg-surface text-ink hover:border-accent'}`}>
                  {poll.myVote >= 0 && <span className="absolute inset-y-0 left-0 bg-accent-soft" style={{ width: `${pct}%` }} aria-hidden="true" />}
                  <span className="relative flex items-center gap-2"><span className="flex-1 truncate">{opt}{voted ? ' ✓' : ''}</span>{poll.myVote >= 0 && <span className="text-xs text-muted">{poll.votes[i]} · {pct}%</span>}</span>
                </button>
              );
            })}
          </div>
          <p className="mt-2 text-[11px] text-muted">{totalVotes} vote{totalVotes === 1 ? '' : 's'}{poll.myVote >= 0 ? ' · Thanks for voting' : ' · Tap to vote'}</p>
        </div>
      )}

      {(postStickers.length > 0 || user) && (
        <div className="mt-3 flex flex-wrap items-center gap-1.5">
          {postStickers.map((s) => (
            <StickerBadge key={s.id} stickerId={s.id} count={s.count} active={myReactions.includes(s.id)} onReact={reactSticker} />
          ))}
          {user && (
            <button type="button" onClick={() => setStickerPickerOpen(true)} aria-label="React with a sticker"
              className="inline-flex items-center gap-1 rounded-full border-2 border-dashed border-line px-2.5 py-1.5 font-display text-[12px] font-medium text-muted transition-all hover:-translate-y-0.5 hover:border-accent hover:text-accent active:scale-95">
              <Smile size={14} /> Sticker react
            </button>
          )}
        </div>
      )}
      <StickerPickerModal
        open={stickerPickerOpen}
        onClose={() => setStickerPickerOpen(false)}
        title={`React to ${post.author.split(' ')[0]}'s post`}
        mode="single"
        selected={myReactions}
        onToggle={(id) => { reactSticker(id); setStickerPickerOpen(false); }}
      />

      <div className="mt-3 flex items-center gap-1 border-t border-line pt-2.5">
        <button type="button" onClick={() => patch({ likes: post.likes + (post.liked ? -1 : 1), liked: !post.liked })} aria-pressed={post.liked}
          className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-[13px] font-semibold transition-colors ${post.liked ? 'text-danger' : 'text-muted hover:bg-canvas hover:text-ink'}`}>
          <Heart size={17} strokeWidth={1.9} fill={post.liked ? 'currentColor' : 'none'} />{formatCount(post.likes)}
        </button>
        <button type="button" onClick={() => setShowComments((v) => !v)} aria-expanded={showComments}
          className="inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-[13px] font-semibold text-muted transition-colors hover:bg-canvas hover:text-ink">
          <MessageCircle size={17} strokeWidth={1.9} />{(post.comments || []).length}
        </button>
        <button type="button" onClick={() => patch({ bookmarked: !post.bookmarked })} aria-pressed={post.bookmarked} aria-label="Bookmark post"
          className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-[13px] font-semibold transition-colors ${post.bookmarked ? 'text-accent' : 'text-muted hover:bg-canvas hover:text-ink'}`}>
          <Bookmark size={17} strokeWidth={1.9} fill={post.bookmarked ? 'currentColor' : 'none'} />{post.bookmarked ? 'Saved' : 'Save'}
        </button>
        <button type="button" onClick={share} className="ml-auto inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-[13px] font-semibold text-muted transition-colors hover:bg-canvas hover:text-ink">
          <Share2 size={16} strokeWidth={1.9} />Share
        </button>
      </div>

      {showComments && (
        <div className="mt-2 space-y-3 border-t border-line pt-3">
          {(post.comments || []).map((c) => (
            <div key={c.id} className="flex gap-2.5">
              <Avatar user={{ name: c.author }} size="sm" />
              <div className="min-w-0 flex-1 rounded-2xl rounded-tl-md bg-canvas px-3 py-2">
                <p className="text-xs font-bold text-ink">{c.author} <span className="ml-1 font-medium text-subtle">{relativeTime(c.createdAt)}</span></p>
                <p className="mt-0.5 text-sm leading-relaxed text-ink">{c.text}</p>
              </div>
            </div>
          ))}
          {user ? (
            <form onSubmit={addComment} className="flex items-center gap-2">
              <Avatar user={user} size="sm" />
              <input value={draft} onChange={(e) => setDraft(e.target.value)} placeholder="Add a comment…" aria-label="Add a comment"
                className="min-h-10 min-w-0 flex-1 rounded-full bg-canvas px-4 text-sm text-ink outline-none placeholder:text-subtle focus:ring-2 focus:ring-accent/30" />
              <button type="submit" disabled={!draft.trim()} className="inline-flex h-10 items-center gap-1.5 rounded-full bg-accent px-4 text-sm font-bold text-white transition-all hover:bg-accent-hover active:scale-[0.98] disabled:opacity-40">
                <Send size={15} />Post
              </button>
            </form>
          ) : (
            <p className="text-[13px] text-muted">Sign in to join the conversation.</p>
          )}
        </div>
      )}
    </article>
  );
}

export default function FeedPage() {
  const { user } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const [posts, setPosts] = useLocalState('vibeclub_feed_v2', seedPosts);
  const [following, setFollowing] = useLocalState('vibeclub_following_v1', []);
  const [filter, setFilter] = useState('For You');
  const [composerOpen, setComposerOpen] = useState(false);
  const [text, setText] = useState('');
  const [category, setCategory] = useState('Startup Ideas');
  const [imageUrl, setImageUrl] = useState('');
  const [withPoll, setWithPoll] = useState(false);
  const [pollQ, setPollQ] = useState('');
  const [pollOpts, setPollOpts] = useState(['Yes', 'No']);
  const [postStickers, setPostStickers] = useState([]);
  const [stickerPickerOpen, setStickerPickerOpen] = useState(false);
  const moodStickerId = loadLocal('vibeclub_mood_sticker', null);
  function togglePostSticker(id) {
    setPostStickers((c) => c.includes(id) ? c.filter((x) => x !== id) : (c.length >= 3 ? c : [...c, id]));
  }
  const fileRef = useRef(null);
  const query = (params.get('q') || '').toLowerCase();

  function openComposer() {
    if (!user) { navigate('/auth'); return; }
    setComposerOpen(true);
  }
  useEffect(() => {
    const onNew = () => openComposer();
    window.addEventListener('vibeclub:feed:new', onNew);
    return () => window.removeEventListener('vibeclub:feed:new', onNew);
  }, [user]);
  useEffect(() => {
    if (params.get('new') === 'post') {
      openComposer();
      params.delete('new'); setParams(params, { replace: true });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const visible = useMemo(() => {
    let list = [...posts].sort((a, b) => (Date.parse(b.createdAt) || 0) - (Date.parse(a.createdAt) || 0));
    if (filter === 'Following') list = list.filter((p) => p.authorId === 'me' || p.authorId === user?._id || following.includes(p.authorId));
    else if (filter !== 'For You') list = list.filter((p) => p.category === filter);
    if (query) list = list.filter((p) => `${p.text} ${p.author} ${p.category}`.toLowerCase().includes(query));
    return list;
  }, [posts, filter, following, user, query]);

  function updatePost(id, next) {
    setPosts((current) => next === null ? current.filter((p) => p.id !== id) : current.map((p) => p.id === id ? { ...p, ...next } : p));
    if (next === null) toast('Post deleted.', 'success');
  }
  function toggleFollow(authorId) {
    setFollowing((current) => current.includes(authorId) ? current.filter((a) => a !== authorId) : [...current, authorId]);
  }
  function onFile(e) {
    const file = e.target.files?.[0]; if (!file) return;
    const reader = new FileReader();
    reader.onload = () => setImageUrl(String(reader.result || ''));
    reader.readAsDataURL(file);
  }
  function publish(e) {
    e.preventDefault();
    if (!text.trim()) return;
    const post = {
      id: uid(), authorId: 'me', author: user?.name || 'You', role: user?.roleBadge || user?.role || 'Builder',
      color: user?.avatarColor || ROLE_COLORS[0], category, text: text.trim(), image: imageUrl.trim(),
      stickers: postStickers.map((id) => ({ id, count: 0 })), myReactions: [],
      poll: withPoll && pollQ.trim() ? { question: pollQ.trim(), options: pollOpts.map((o) => o.trim()).filter(Boolean).slice(0, 4), votes: pollOpts.map((o) => o.trim()).filter(Boolean).slice(0, 4).map(() => 0), myVote: -1 } : null,
      likes: 0, liked: false, bookmarked: false, createdAt: new Date().toISOString(), comments: [],
    };
    if (post.poll && post.poll.options.length < 2) post.poll = null;
    setPosts((current) => [post, ...current]);
    setComposerOpen(false); setText(''); setImageUrl(''); setPollQ(''); setPollOpts(['Yes', 'No']); setWithPoll(false); setPostStickers([]);
    setFilter('For You');
    toast('Your post is live.', 'success');
  }

  return (
    <div className="mx-auto w-full max-w-[680px] px-4 py-5 md:py-6">
      {/* Filter pills */}
      <div className="no-scrollbar -mx-4 flex gap-2 overflow-x-auto px-4 pb-1" role="tablist" aria-label="Feed filters">
        {FILTERS.map((f) => (
          <button key={f} type="button" role="tab" aria-selected={filter === f} onClick={() => setFilter(f)}
            className={`min-h-9 shrink-0 rounded-full px-4 text-[13px] transition-all active:scale-[0.98] ${filter === f ? 'bg-accent font-bold text-white' : 'border border-line bg-surface font-semibold text-muted hover:text-ink'}`}>
            {f}
          </button>
        ))}
        <button type="button" onClick={openComposer} className="ml-auto inline-flex min-h-9 shrink-0 items-center gap-1 rounded-full bg-accent px-4 text-[13px] font-bold text-white transition-all hover:bg-accent-hover active:scale-[0.98] md:hidden">
          <Plus size={15} strokeWidth={2.4} />New Post
        </button>
      </div>

      <div className="mt-4 space-y-4">
        {visible.map((post) => (
          <PostCard key={post.id} post={post} user={user} following={following} onToggleFollow={toggleFollow} onUpdate={updatePost} moodStickerId={moodStickerId} />
        ))}
        {!visible.length && (
          <EmptyState icon={MessageCircle} title={filter === 'Following' ? 'No posts from people you follow yet' : 'Nothing here yet'}
            description={filter === 'Following' ? 'Tap Follow on any post and their moments will appear here.' : 'Be the first to share an idea, build log or question with the community.'}
            action={<Button size="sm" leftIcon={<Plus size={15} />} onClick={openComposer}>New Post</Button>} />
        )}
      </div>

      <Modal open={composerOpen} onClose={() => setComposerOpen(false)} size="lg" showCloseButton>
        <h2 id="composer-title" className="text-lg font-extrabold tracking-tight text-ink">New post</h2>
        <p className="mt-1 text-[13px] text-muted">Share an idea, a build log, or ask for help.</p>
        <form onSubmit={publish} className="mt-4 space-y-3">
          <Field label="What's happening?" htmlFor="post-text">
            {({ id }) => <Textarea id={id} rows={4} value={text} onChange={(e) => setText(e.target.value)} placeholder="I am building… I need help with… My idea is…" autoFocus />}
          </Field>
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="Category" htmlFor="post-category">
              {({ id }) => (
                <Select id={id} value={category} onChange={(e) => setCategory(e.target.value)}>
                  {CATEGORIES.map((c) => <option key={c}>{c}</option>)}
                </Select>
              )}
            </Field>
            <Field label="Image URL (optional)" htmlFor="post-image">
              {({ id }) => <Input id={id} value={imageUrl.startsWith('data:') ? '' : imageUrl} onChange={(e) => setImageUrl(e.target.value)} placeholder="https://… or upload →" />}
            </Field>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button type="button" onClick={() => fileRef.current?.click()} className="inline-flex min-h-9 items-center gap-1.5 rounded-full border border-line bg-surface px-3.5 text-[13px] font-semibold text-muted hover:text-ink">
              <ImagePlus size={15} />Upload image
            </button>
            <button type="button" onClick={() => setStickerPickerOpen(true)} className="inline-flex min-h-9 items-center gap-1.5 rounded-full border-2 border-dashed border-line bg-surface px-3.5 font-display text-[13px] font-medium text-muted transition-all hover:-translate-y-0.5 hover:border-accent hover:text-accent active:scale-95">
              <Smile size={15} />Stickers ({postStickers.length}/3)
            </button>
            {postStickers.map((id) => <StickerBadge key={id} stickerId={id} size={24} />)}
            <input ref={fileRef} type="file" accept="image/*" className="sr-only" onChange={onFile} aria-label="Upload post image" />
            {imageUrl && (
              <span className="inline-flex items-center gap-2 text-[12px] font-medium text-muted">
                <img src={imageUrl} alt="" className="h-9 w-9 rounded-lg border border-line object-cover" />
                Image attached
                <button type="button" onClick={() => setImageUrl('')} aria-label="Remove image" className="rounded-full p-1 hover:bg-canvas"><X size={13} /></button>
              </span>
            )}
            <label className="ml-auto inline-flex cursor-pointer items-center gap-2 text-[13px] font-semibold text-muted">
              <input type="checkbox" checked={withPoll} onChange={(e) => setWithPoll(e.target.checked)} className="h-4 w-4 accent-[#7357FF]" />
              Add a quick poll
            </label>
          </div>
          {withPoll && (
            <div className="space-y-2 rounded-2xl border border-line bg-canvas p-3">
              <Input value={pollQ} onChange={(e) => setPollQ(e.target.value)} placeholder="Poll question — e.g. Would you pay for this?" aria-label="Poll question" />
              {pollOpts.map((opt, i) => (
                <Input key={i} value={opt} onChange={(e) => setPollOpts((c) => c.map((v, j) => j === i ? e.target.value : v))} placeholder={`Option ${i + 1}`} aria-label={`Poll option ${i + 1}`} />
              ))}
              {pollOpts.length < 4 && (
                <button type="button" onClick={() => setPollOpts((c) => [...c, ''])} className="text-[13px] font-bold text-accent">+ Add option</button>
              )}
            </div>
          )}
          <div className="flex items-center justify-end gap-2 pt-1">
            <Button variant="ghost" size="sm" onClick={() => setComposerOpen(false)}>Cancel</Button>
            <Button type="submit" size="sm" disabled={!text.trim()} leftIcon={<Send size={14} />}>Post</Button>
          </div>
        </form>
      </Modal>
      <StickerPickerModal
        open={stickerPickerOpen}
        onClose={() => setStickerPickerOpen(false)}
        title="Attach stickers to your post"
        selected={postStickers}
        onToggle={togglePostSticker}
        max={3}
        footerNote="Stickers show on your post — friends tap them to react."
      />
    </div>
  );
}
