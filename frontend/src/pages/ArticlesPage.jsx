import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { apiFetch } from '../lib/api';
import JoinGroupModal from '../components/JoinGroupModal';
import ReportModal from '../components/ReportModal';
import Avatar from '../components/Avatar';
import { getVibeStyle } from '../utils/vibeTheme';
import Skeleton from '../components/Skeleton';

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

  const savedArticleIds = new Set((user?.savedArticles || []).map(String));
  const visibleArticles = savedOnly
    ? articles.filter((article) => savedArticleIds.has(String(article._id)))
    : articles;

  return (
    <div className="mx-auto max-w-[1380px] px-4 py-6 sm:px-7 md:py-9">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="mb-2 font-mono text-[10px] uppercase tracking-[0.2em] text-accent">FIELD NOTES / PEOPLE MAKING THINGS</div>
          <h1 className="font-display text-4xl font-extrabold text-ink sm:text-5xl">Moments from the messy middle.</h1>
          <p className="mt-1 text-sm text-muted">
            Build logs, sharp lessons, and notes from people in the arena.
          </p>
        </div>
        <button
          onClick={() => (user ? setShowCreate(true) : navigate('/auth'))}
          className="rounded-full bg-accent px-5 py-2.5 text-sm font-bold text-accent-ink hover:bg-accent-hover"
        >
          + Write Article
        </button>
      </div>

      <div className="mt-5 grid grid-cols-1 gap-3 rounded-xl border border-line bg-surface p-4 sm:grid-cols-3">
        <input
          type="text"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="Search articles..."
          className="rounded-lg border border-line bg-canvas px-3 py-2 text-sm text-ink focus:border-accent focus:outline-none sm:col-span-2"
        />
        <input
          type="text"
          value={tag}
          onChange={(e) => setTag(e.target.value)}
          placeholder="Filter by tag..."
          className="rounded-lg border border-line bg-canvas px-3 py-2 text-sm text-ink focus:border-accent focus:outline-none"
        />
        <button
          type="button"
          onClick={() => user ? setSavedOnly((value) => !value) : navigate('/auth')}
          aria-pressed={savedOnly}
          className={`rounded-lg border px-3 py-2 text-sm font-medium sm:col-span-3 ${savedOnly ? 'border-accent bg-accent-soft text-accent' : 'border-line bg-canvas text-muted hover:text-ink'}`}
        >
          {savedOnly ? 'Showing saved articles' : 'Saved'}
        </button>
      </div>

      {error && (
        <div className="mt-4 rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">
          {error}
        </div>
      )}

      {loading ? (
        <div className="mt-5 grid gap-5 lg:grid-cols-[minmax(0,1.55fr)_minmax(250px,.65fr)]">
          <div className="space-y-4"><Skeleton className="h-[420px] rounded-3xl" /><Skeleton className="h-64 rounded-3xl" /></div>
          <Skeleton className="hidden h-80 rounded-3xl lg:block" />
        </div>
      ) : visibleArticles.length === 0 ? (
        <div className="mt-6 rounded-[2rem] border border-line bg-surface px-6 py-14 text-center">
          <div className="font-editorial text-5xl text-accent">A page waiting to happen.</div>
          <p className="mt-3 text-sm text-muted">No stories here yet. Share a lesson from your build.</p>
        </div>
      ) : (
        <div className="mt-5 grid items-start gap-6 lg:grid-cols-[minmax(0,1.55fr)_minmax(250px,.65fr)]">
          <div className="space-y-4">
          {visibleArticles.map((article, articleIndex) => {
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
                className={`vibe-glow rounded-[1.65rem] border border-line bg-surface shadow-sm ${articleIndex === 0 ? 'p-6 sm:p-8' : 'p-5'}`}
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="flex min-w-0 items-center gap-3">
                    <Avatar user={article.authorId} size="md" showOnline />
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="truncate text-sm font-semibold text-ink">{article.authorId?.name || 'Unknown'}</span>
                        {article.authorId?.roleBadge && <span className="rounded-full bg-accent-soft px-2 py-0.5 text-[10px] font-medium text-accent">{article.authorId.roleBadge}</span>}
                      </div>
                      <div className="text-xs text-muted">
                        {article.authorId?.vibeTag ? `#${article.authorId.vibeTag} · ` : ''}{new Date(article.createdAt).toLocaleDateString()}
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
                        className="text-muted hover:text-red-600"
                      >
                        Report
                      </button>
                    )}
                    {canDelete && (
                      <button
                        onClick={() => handleDelete(article._id)}
                        className="text-red-600 hover:underline dark:text-red-400"
                      >
                        Delete
                      </button>
                    )}
                  </div>
                </div>

                <div className="mt-5 flex flex-wrap items-center justify-between gap-2">
                  <span className="vibe-pill rounded-full border px-2.5 py-1 font-mono text-[10px] font-medium">#{article.tag}</span>
                  <span className="font-mono text-[9px] uppercase tracking-wider text-muted">{Math.max(1, Math.ceil((article.content || '').trim().split(/\s+/).filter(Boolean).length / 220))} min read</span>
                </div>
                <h2 className={`mt-4 font-display font-bold leading-[1.04] text-ink ${articleIndex === 0 ? 'text-3xl sm:text-5xl' : 'text-2xl'}`}>
                  {articleIndex === 0 ? <span className="font-editorial font-normal">{article.title}</span> : article.title}
                </h2>
                <p className={`mt-4 whitespace-pre-wrap leading-relaxed text-muted ${articleIndex === 0 ? 'text-base sm:text-lg' : 'text-sm'}`}>
                  {article.content}
                </p>

                {article.authorGroups?.length > 0 && (
                  <div className="mt-4 border-t border-line pt-3">
                    <div className="mb-2 text-xs font-medium text-muted">Build with the author</div>
                    <div className="flex flex-wrap gap-2">
                      {article.authorGroups.map((g) => {
                        const full = g.memberCount >= g.maxMembers;
                        return (
                          <div
                            key={g._id}
                            className="flex items-center gap-2 rounded-lg border border-line bg-canvas px-3 py-1.5 text-xs"
                          >
                            <Link
                              to={`/groups/${g._id}`}
                              className="font-medium text-ink hover:text-accent"
                            >
                              {g.title}
                            </Link>
                            <span className="text-muted">
                              {g.memberCount}/{g.maxMembers}
                            </span>
                            {g.myStatus === 'accepted' ? (
                              <Link
                                to={`/groups/${g._id}`}
                                className="rounded bg-accent px-2 py-0.5 font-medium text-white"
                              >
                                Knock on room →
                              </Link>
                            ) : g.myStatus === 'pending' ? (
                              <span className="rounded bg-amber-100 px-2 py-0.5 font-medium text-amber-800 dark:bg-amber-950/40 dark:text-amber-300">
                                Pending
                              </span>
                            ) : g.isOpen && !full ? (
                              <button
                                onClick={() => (user ? setJoinTarget(g) : navigate('/auth'))}
                                className="rounded bg-accent px-2 py-0.5 font-medium text-white hover:bg-accent-hover"
                              >
                                Knock on room →
                              </button>
                            ) : (
                              <span className="text-muted">{full ? 'Full' : 'Closed'}</span>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}

                <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-line pt-3">
                  <button
                    onClick={() => handleUpvote(article._id)}
                    aria-pressed={isUpvoted}
                    className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-medium ${isUpvoted ? 'border-accent bg-accent-soft text-accent' : 'border-line text-muted hover:text-accent'}`}
                  >
                    <span aria-hidden="true">👏</span> Applaud <span>{article.upvotes?.length || 0}</span>
                  </button>
                  <button
                    onClick={() => handleBookmark(article._id)}
                    aria-label={isSaved ? 'Remove bookmark' : 'Bookmark article'}
                    aria-pressed={isSaved}
                    className={`rounded-full border px-3 py-1.5 text-xs font-medium ${isSaved ? 'border-accent bg-accent-soft text-accent' : 'border-line text-muted hover:text-accent'}`}
                  >
                    {isSaved ? 'Saved' : 'Bookmark'}
                  </button>
                  <button
                    onClick={() => setExpandedComments((current) => {
                      const next = new Set(current);
                      if (next.has(article._id)) next.delete(article._id);
                      else next.add(article._id);
                      return next;
                    })}
                    aria-expanded={commentsOpen}
                    className="rounded-full border border-line px-3 py-1.5 text-xs font-medium text-muted hover:text-ink"
                  >
                    Comments · {article.comments?.length || 0}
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
                                  <button onClick={() => handleCommentDelete(article._id, comment._id)} className="ml-auto text-[11px] text-muted hover:text-red-600">Delete</button>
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
                        className="min-w-0 flex-1 rounded-lg border border-line bg-surface px-3 py-2 text-sm text-ink focus:border-accent focus:outline-none"
                      />
                      <button type="submit" disabled={commentSaving === article._id || !commentDrafts[article._id]?.trim()} className="rounded-lg bg-accent px-3 py-2 text-xs font-semibold text-white hover:bg-accent-hover disabled:opacity-50">
                        Send
                      </button>
                    </form>
                  </section>
                )}
              </article>
            );
          })}
          </div>
          <aside className="sticky top-6 hidden space-y-4 lg:block">
            <section className="vibe-glow rounded-[1.65rem] border border-line bg-surface p-6" style={{ '--vibe-color': '#FF5C35' }}>
              <p className="font-mono text-[10px] uppercase tracking-[0.18em] text-accent">The build log</p>
              <h2 className="mt-3 font-display text-2xl font-bold leading-tight text-ink">Progress is a story, too.</h2>
              <p className="mt-2 text-sm leading-6 text-muted">Write the thing you wish you could have read before you started.</p>
              <button onClick={() => (user ? setShowCreate(true) : navigate('/auth'))} className="mt-5 w-full rounded-full bg-accent px-4 py-3 text-sm font-bold text-accent-ink transition active:scale-[0.98]">
                Publish a field note ↗
              </button>
            </section>
            <section className="rounded-[1.65rem] border border-line bg-elevated p-5">
              <p className="font-mono text-[10px] uppercase tracking-[0.18em] text-muted">Around the clubhouse</p>
              <div className="mt-4 space-y-3 text-sm">
                <Link to="/" className="flex items-center justify-between text-ink hover:text-accent"><span>Find a room</span><span>↗</span></Link>
                <Link to="/ai" className="flex items-center justify-between text-ink hover:text-accent"><span>Ask the co-pilot</span><span>↗</span></Link>
              </div>
            </section>
          </aside>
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
