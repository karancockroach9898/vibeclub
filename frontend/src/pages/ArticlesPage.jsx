import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowRight, Bookmark, Flag, MessageCircle, Plus, Search, Send, Share2, ThumbsUp, Trash2 } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { apiFetch } from '../lib/api';
import JoinGroupModal from '../components/JoinGroupModal';
import ReportModal from '../components/ReportModal';
import Avatar from '../components/Avatar';
import { getVibeStyle } from '../utils/vibeTheme';
import Skeleton from '../components/Skeleton';

function relativeTime(value) {
  const minutes = Math.max(0, Math.floor((Date.now() - new Date(value).getTime()) / 60000));
  if (minutes < 1) return 'Just now';
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  return days < 7 ? `${days}d ago` : new Date(value).toLocaleDateString();
}

export default function ArticlesPage() {
  const { user, setUser, socket } = useAuth();
  const navigate = useNavigate();

  const [articles, setArticles] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [q, setQ] = useState('');
  const [tag, setTag] = useState('');
  const [savedOnly, setSavedOnly] = useState(false);
  const [expandedComments, setExpandedComments] = useState(() => new Set());
  const [commentDrafts, setCommentDrafts] = useState({});
  const [commentSaving, setCommentSaving] = useState('');

  const [showCreate, setShowCreate] = useState(false);
  const [form, setForm] = useState({ title: '', tag: '', content: '' });
  const [createError, setCreateError] = useState('');
  const [creating, setCreating] = useState(false);

  const [joinTarget, setJoinTarget] = useState(null);
  const [reportTarget, setReportTarget] = useState(null);

  const fetchArticles = useCallback(async (silent = false) => {
    if (!silent) setLoading(true);
    setError('');
    try {
      const params = new URLSearchParams();
      if (q.trim()) params.set('q', q.trim());
      if (tag.trim()) params.set('tag', tag.trim());
      const data = await apiFetch(`/api/articles?${params.toString()}`);
      setArticles(data.articles || []);
    } catch (err) {
      setError(err.message);
    } finally {
      if (!silent) setLoading(false);
    }
  }, [q, tag]);

  const fetchArticlesRef = useRef(fetchArticles);
  useEffect(() => {
    fetchArticlesRef.current = fetchArticles;
  }, [fetchArticles]);

  useEffect(() => {
    const timer = setTimeout(() => fetchArticles(false), 180);
    return () => clearTimeout(timer);
  }, [fetchArticles]);

  useEffect(() => {
    if (!socket) return undefined;
    const onChanged = () => {
      fetchArticlesRef.current(true);
    };
    socket.on('articles:changed', onChanged);
    socket.on('groups:changed', onChanged);
    return () => {
      socket.off('articles:changed', onChanged);
      socket.off('groups:changed', onChanged);
    };
  }, [socket]);

  async function handleCreate(e) {
    e.preventDefault();
    setCreateError('');
    setCreating(true);
    try {
      const data = await apiFetch('/api/articles', {
        method: 'POST',
        body: form,
      });
      setArticles((prev) => [data.article, ...prev]);
      setForm({ title: '', tag: '', content: '' });
      setShowCreate(false);
    } catch (err) {
      setCreateError(err.message);
    } finally {
      setCreating(false);
    }
  }

  async function handleDelete(articleId) {
    try {
      await apiFetch(`/api/articles/${articleId}`, { method: 'DELETE' });
      setArticles((prev) => prev.filter((a) => a._id !== articleId));
    } catch (err) {
      setError(err.message);
    }
  }

  async function handleUpvote(articleId) {
    if (!user) {
      navigate('/auth');
      return;
    }
    try {
      const data = await apiFetch(`/api/articles/${articleId}/upvote`, { method: 'POST' });
      setArticles((current) => current.map((article) => article._id === articleId
        ? { ...article, upvotes: data.upvotes }
        : article));
    } catch (err) {
      setError(err.message);
    }
  }

  async function handleBookmark(articleId) {
    if (!user) {
      navigate('/auth');
      return;
    }
    try {
      const data = await apiFetch(`/api/users/me/save-article/${articleId}`, { method: 'POST' });
      setUser((current) => ({ ...current, ...data }));
    } catch (err) {
      setError(err.message);
    }
  }

  async function handleCommentSubmit(articleId, event) {
    event.preventDefault();
    const text = String(commentDrafts[articleId] || '').trim();
    if (!text) return;
    if (!user) {
      navigate('/auth');
      return;
    }
    setCommentSaving(articleId);
    setError('');
    try {
      const data = await apiFetch(`/api/articles/${articleId}/comments`, {
        method: 'POST',
        body: { text },
      });
      setArticles((current) => current.map((article) => article._id === articleId
        ? { ...article, comments: [...(article.comments || []), data.comment] }
        : article));
      setCommentDrafts((current) => ({ ...current, [articleId]: '' }));
    } catch (err) {
      setError(err.message);
    } finally {
      setCommentSaving('');
    }
  }

  async function handleCommentDelete(articleId, commentId) {
    try {
      await apiFetch(`/api/articles/${articleId}/comments/${commentId}`, { method: 'DELETE' });
      setArticles((current) => current.map((article) => article._id === articleId
        ? { ...article, comments: (article.comments || []).filter((comment) => comment._id !== commentId) }
        : article));
    } catch (err) {
      setError(err.message);
    }
  }

  function handleJoinedGroup(groupId) {
    setArticles((prev) =>
      prev.map((a) => ({
        ...a,
        authorGroups: (a.authorGroups || []).map((g) =>
          g._id === groupId ? { ...g, myStatus: 'pending' } : g
        ),
      }))
    );
  }

  async function shareArticle(article) {
    try {
      await navigator.clipboard.writeText(`${window.location.origin}/articles#article-${article._id}`);
      window.dispatchEvent(new CustomEvent('vibeclub:toast', { detail: { message: 'Moment link copied.' } }));
    } catch (err) {
      setError(err.message || 'Could not copy the article link.');
    }
  }

  const savedArticleIds = new Set((user?.savedArticles || []).map(String));
  const visibleArticles = savedOnly
    ? articles.filter((article) => savedArticleIds.has(String(article._id)))
    : articles;

  return (
    <div className="mx-auto max-w-[600px] px-3 py-5 sm:px-5 sm:py-8">
      <div className="flex items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold text-ink">Moments</h1>
          <p className="mt-1 text-xs text-muted">Little updates from people building things.</p>
        </div>
        <button
          onClick={() => (user ? setShowCreate(true) : navigate('/auth'))}
          aria-label="Write a Moment"
          className="inline-flex h-10 items-center gap-2 rounded-full bg-accent px-4 text-sm font-bold text-white hover:bg-accent-hover"
        >
          <Plus size={17} /> <span className="hidden sm:inline">Write</span>
        </button>
      </div>

      <div className="mt-4 flex flex-wrap items-center gap-2">
        <label className="flex min-w-[180px] flex-1 items-center gap-2 rounded-full border border-line bg-surface px-4 py-2.5 shadow-card focus-within:border-accent">
          <Search size={17} className="shrink-0 text-muted" />
          <input type="text" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search Moments" className="min-w-0 flex-1 bg-transparent text-sm text-ink outline-none placeholder:text-muted" />
        </label>
        <input type="text" value={tag} onChange={(e) => setTag(e.target.value)} placeholder="Tag" className="w-24 rounded-full border border-line bg-surface px-3 py-2.5 text-sm text-ink outline-none focus:border-accent" />
        <button
          type="button"
          onClick={() => user ? setSavedOnly((value) => !value) : navigate('/auth')}
          aria-pressed={savedOnly}
          className={`inline-flex items-center gap-1.5 rounded-full border px-3.5 py-2.5 text-xs font-semibold ${savedOnly ? 'border-accent bg-accent-soft text-accent' : 'border-line bg-surface text-muted hover:text-ink'}`}
        >
          <Bookmark size={15} />{savedOnly ? 'Saved moments' : 'Saved'}
        </button>
      </div>

      {error && (
        <div className="mt-4 rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">
          {error}
        </div>
      )}

      {loading ? (
        <div className="mt-5 space-y-4"><Skeleton className="h-[420px] rounded-2xl" /><Skeleton className="h-64 rounded-2xl" /></div>
      ) : visibleArticles.length === 0 ? (
        <div className="mt-5 rounded-2xl border border-line bg-surface px-6 py-14 text-center shadow-card">
          <div className="text-xl font-bold text-ink">A moment waiting to happen.</div>
          <p className="mt-3 text-sm text-muted">No stories here yet. Share a lesson from your build.</p>
        </div>
      ) : (
        <div className="mt-5 space-y-4">
          {visibleArticles.map((article) => {
            const canDelete =
              user &&
              (String(article.authorId?._id || article.authorId) === String(user._id) ||
                user.role === 'admin');
            const isUpvoted = Boolean(user && (article.upvotes || []).some((id) => String(id?._id || id) === String(user._id)));
            const isSaved = savedArticleIds.has(String(article._id));
            const commentsOpen = expandedComments.has(article._id);

            return (
              <article
                key={article._id}
                id={`article-${article._id}`}
                style={getVibeStyle(article.tag)}
                className="rounded-2xl border border-line bg-surface p-4 shadow-card sm:p-5"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="flex min-w-0 items-center gap-3">
                    <Avatar user={article.authorId} size="md" showOnline />
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="truncate text-sm font-semibold text-ink">{article.authorId?.name || 'Unknown'}</span>
                        <span className="border-b-2 border-accent pb-0.5 text-[10px] font-semibold text-muted">{article.authorId?.roleBadge || 'Builder'} ⇄ {article.tag}</span>
                      </div>
                      <div className="text-xs text-muted">
                        {article.authorId?.location ? `${article.authorId.location} · ` : ''}{relativeTime(article.createdAt)}
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center gap-2 text-xs">
                    {user && (
                      <button
                        onClick={() =>
                          setReportTarget({
                            type: 'article',
                            id: article._id,
                            label: article.title,
                          })
                        }
                        aria-label="Report Moment"
                        className="rounded-full p-2 text-muted hover:bg-canvas hover:text-red-600"
                      >
                        <Flag size={16} />
                      </button>
                    )}
                    {canDelete && (
                      <button
                        onClick={() => handleDelete(article._id)}
                        aria-label="Delete Moment"
                        className="rounded-full p-2 text-muted hover:bg-canvas hover:text-red-600"
                      >
                        <Trash2 size={16} />
                      </button>
                    )}
                  </div>
                </div>

                <div className="mt-4 flex flex-wrap items-center justify-between gap-2">
                  <span className="rounded-full bg-accent-soft px-3 py-1 text-[10px] font-semibold text-accent">#{article.tag}</span>
                  <span className="text-[10px] text-muted">{Math.max(1, Math.ceil((article.content || '').trim().split(/\s+/).filter(Boolean).length / 220))} min read</span>
                </div>
                <h2 className="mt-3 text-xl font-extrabold leading-snug text-ink">{article.title}</h2>
                <p className="mt-3 break-words whitespace-pre-wrap text-sm leading-6 text-muted">
                  {article.content}
                </p>

                {article.authorGroups?.length > 0 && (
                  <div className="mt-4 flex flex-wrap gap-2">
                    {article.authorGroups.map((g) => {
                        const full = g.memberCount >= g.maxMembers;
                        return (
                          <div
                            key={g._id}
                            className="flex flex-wrap items-center gap-2 rounded-2xl bg-canvas p-2.5 text-xs"
                          >
                            <Link
                              to={`/groups/${g._id}`}
                              className="font-semibold text-ink hover:text-accent"
                            >
                              {g.title}
                            </Link>
                            {g.myStatus === 'accepted' ? (
                              <Link
                                to={`/groups/${g._id}`}
                                className="inline-flex items-center gap-1 rounded-full bg-accent px-3 py-1.5 font-semibold text-white"
                              >
                                Open room <ArrowRight size={14} />
                              </Link>
                            ) : g.myStatus === 'pending' ? (
                              <span className="rounded-full bg-amber-100 px-3 py-1.5 font-medium text-amber-800 dark:bg-amber-950/40 dark:text-amber-300">
                                Request pending
                              </span>
                            ) : g.isOpen && !full ? (
                              <button
                                onClick={() => (user ? setJoinTarget(g) : navigate('/auth'))}
                                className="inline-flex items-center gap-1 rounded-full bg-accent px-3 py-1.5 font-semibold text-white hover:bg-accent-hover"
                              >
                                Join author&apos;s room <ArrowRight size={14} />
                              </button>
                            ) : (
                              <span className="text-muted">{full ? 'Full' : 'Closed'}</span>
                            )}
                          </div>
                      );
                    })}
                  </div>
                )}

                <div className="mt-4 flex items-center justify-between border-t border-line pt-3">
                  <button
                    onClick={() => handleUpvote(article._id)}
                    aria-pressed={isUpvoted}
                    className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-2 text-xs font-semibold ${isUpvoted ? 'bg-accent-soft text-accent' : 'text-muted hover:bg-canvas hover:text-accent'}`}
                  >
                    <ThumbsUp size={18} strokeWidth={1.8} /> <span>{article.upvotes?.length || 0}</span>
                  </button>
                  <button
                    onClick={() => setExpandedComments((current) => {
                      const next = new Set(current);
                      if (next.has(article._id)) next.delete(article._id);
                      else next.add(article._id);
                      return next;
                    })}
                    aria-expanded={commentsOpen}
                    className="inline-flex items-center gap-1.5 rounded-full px-2.5 py-2 text-xs font-semibold text-muted hover:bg-canvas hover:text-ink"
                  >
                    <MessageCircle size={18} strokeWidth={1.8} /> <span>{article.comments?.length || 0}</span>
                  </button>
                  <button onClick={() => handleBookmark(article._id)} aria-label={isSaved ? 'Remove bookmark' : 'Bookmark Moment'} aria-pressed={isSaved} className={`inline-flex items-center justify-center rounded-full p-2 ${isSaved ? 'bg-accent-soft text-accent' : 'text-muted hover:bg-canvas hover:text-accent'}`}>
                    <Bookmark size={18} fill={isSaved ? 'currentColor' : 'none'} strokeWidth={1.8} />
                  </button>
                  <button onClick={() => shareArticle(article)} aria-label="Share Moment" className="inline-flex items-center justify-center rounded-full p-2 text-muted hover:bg-canvas hover:text-accent">
                    <Share2 size={18} strokeWidth={1.8} />
                  </button>
                </div>

                {commentsOpen && (
                  <section className="mt-3 rounded-xl bg-canvas p-3">
                    <div className="space-y-3">
                      {(article.comments || []).map((comment) => {
                        const canRemove = user && (String(comment.authorId?._id || comment.authorId) === String(user._id) || user.role === 'admin');
                        return (
                          <div key={comment._id} className="flex items-start gap-2.5">
                            <Avatar user={comment.authorId} size="sm" showOnline />
                            <div className="min-w-0 flex-1">
                              <div className="flex items-center gap-2">
                                <span className="text-xs font-semibold text-ink">{comment.authorId?.name || 'Builder'}</span>
                                {comment.authorId?.roleBadge && <span className="text-[10px] text-muted">{comment.authorId.roleBadge}</span>}
                                {canRemove && (
                                  <button aria-label="Delete comment" onClick={() => handleCommentDelete(article._id, comment._id)} className="ml-auto text-muted hover:text-red-600"><Trash2 size={14} /></button>
                                )}
                              </div>
                              <p className="mt-0.5 whitespace-pre-wrap text-sm text-ink">{comment.text}</p>
                            </div>
                          </div>
                        );
                      })}
                      {!article.comments?.length && <p className="text-xs text-muted">Start the conversation.</p>}
                    </div>
                    <form onSubmit={(event) => handleCommentSubmit(article._id, event)} className="mt-3 flex gap-2">
                      <input
                        maxLength={500}
                        value={commentDrafts[article._id] || ''}
                        onChange={(event) => setCommentDrafts((current) => ({ ...current, [article._id]: event.target.value }))}
                        placeholder="Write a comment..."
                        className="min-w-0 flex-1 rounded-full border border-line bg-surface px-4 py-2.5 text-sm text-ink focus:border-accent focus:outline-none"
                      />
                      <button type="submit" aria-label="Send comment" disabled={commentSaving === article._id || !commentDrafts[article._id]?.trim()} className="inline-flex h-10 w-10 items-center justify-center rounded-full bg-accent text-white hover:bg-accent-hover disabled:opacity-50">
                        <Send size={17} />
                      </button>
                    </form>
                  </section>
                )}
              </article>
            );
          })}
        </div>
      )}

      {showCreate && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="w-full max-w-lg rounded-xl border border-line bg-surface p-5 shadow-lg">
            <h2 className="text-lg font-semibold text-ink">Publish Article</h2>
            <form onSubmit={handleCreate} className="mt-4 space-y-3">
              <div>
                <label className="mb-1 block text-xs font-medium text-ink">Title</label>
                <input
                  type="text"
                  required
                  maxLength={160}
                  value={form.title}
                  onChange={(e) => setForm((p) => ({ ...p, title: e.target.value }))}
                  className="w-full rounded-lg border border-line bg-canvas px-3 py-2 text-sm text-ink focus:border-accent focus:outline-none"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-ink">Tag</label>
                <input
                  type="text"
                  required
                  maxLength={40}
                  placeholder="MVP, Growth, Fundraising"
                  value={form.tag}
                  onChange={(e) => setForm((p) => ({ ...p, tag: e.target.value }))}
                  className="w-full rounded-lg border border-line bg-canvas px-3 py-2 text-sm text-ink focus:border-accent focus:outline-none"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-ink">Content</label>
                <textarea
                  rows={6}
                  required
                  maxLength={10000}
                  value={form.content}
                  onChange={(e) => setForm((p) => ({ ...p, content: e.target.value }))}
                  className="w-full rounded-lg border border-line bg-canvas px-3 py-2 text-sm text-ink focus:border-accent focus:outline-none"
                />
              </div>
              {createError && <p className="text-xs text-red-600">{createError}</p>}
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowCreate(false)}
                  className="rounded-lg border border-line bg-canvas px-3 py-1.5 text-sm text-muted"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={creating}
                  className="rounded-lg bg-accent px-4 py-1.5 text-sm font-medium text-white hover:bg-accent-hover disabled:opacity-50"
                >
                  {creating ? 'Publishing...' : 'Publish'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <JoinGroupModal
        group={joinTarget}
        onClose={() => setJoinTarget(null)}
        onJoined={handleJoinedGroup}
      />
      <ReportModal target={reportTarget} onClose={() => setReportTarget(null)} />
    </div>
  );
}
