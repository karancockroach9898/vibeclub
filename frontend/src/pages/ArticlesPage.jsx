import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { apiFetch } from '../lib/api';
import JoinGroupModal from '../components/JoinGroupModal';
import ReportModal from '../components/ReportModal';

export default function ArticlesPage() {
  const { user, socket } = useAuth();
  const navigate = useNavigate();

  const [articles, setArticles] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [q, setQ] = useState('');
  const [tag, setTag] = useState('');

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

  return (
    <div className="mx-auto max-w-5xl px-4 py-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Articles</h1>
          <p className="text-sm text-slate-600">
            Founder notes, build logs, and lessons—join the author&apos;s group directly.
          </p>
        </div>
        <button
          onClick={() => (user ? setShowCreate(true) : navigate('/auth'))}
          className="rounded-md bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700"
        >
          + Write Article
        </button>
      </div>

      <div className="mt-5 grid grid-cols-1 gap-3 rounded-xl border border-slate-200 bg-white p-4 sm:grid-cols-3">
        <input
          type="text"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="Search articles..."
          className="rounded-md border border-slate-300 px-3 py-1.5 text-sm focus:border-indigo-500 focus:outline-none sm:col-span-2"
        />
        <input
          type="text"
          value={tag}
          onChange={(e) => setTag(e.target.value)}
          placeholder="Filter by tag..."
          className="rounded-md border border-slate-300 px-3 py-1.5 text-sm focus:border-indigo-500 focus:outline-none"
        />
      </div>

      {error && (
        <div className="mt-4 rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">
          {error}
        </div>
      )}

      {loading ? (
        <div className="mt-8 text-sm text-slate-500">Loading articles...</div>
      ) : articles.length === 0 ? (
        <div className="mt-8 rounded-xl border border-dashed border-slate-300 bg-white p-10 text-center text-sm text-slate-500">
          No articles found yet.
        </div>
      ) : (
        <div className="mt-5 space-y-4">
          {articles.map((article) => {
            const canDelete =
              user &&
              (String(article.authorId?._id || article.authorId) === String(user._id) ||
                user.role === 'admin');

            return (
              <article
                key={article._id}
                className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm"
              >
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <span className="rounded bg-indigo-50 px-2 py-0.5 text-xs font-medium text-indigo-700">
                      #{article.tag}
                    </span>
                    <h2 className="mt-1.5 text-lg font-semibold text-slate-900">
                      {article.title}
                    </h2>
                    <div className="mt-0.5 text-xs text-slate-500">
                      by {article.authorId?.name || 'Unknown'}
                      {article.authorId?.vibeTag ? ` · #${article.authorId.vibeTag}` : ''}
                    </div>
                  </div>
                  <div className="flex items-center gap-3 text-xs">
                    {user && (
                      <button
                        onClick={() =>
                          setReportTarget({
                            type: 'article',
                            id: article._id,
                            label: article.title,
                          })
                        }
                        className="text-slate-400 hover:text-red-600"
                      >
                        Report
                      </button>
                    )}
                    {canDelete && (
                      <button
                        onClick={() => handleDelete(article._id)}
                        className="text-red-600 hover:underline"
                      >
                        Delete
                      </button>
                    )}
                  </div>
                </div>

                <p className="mt-3 whitespace-pre-wrap text-sm leading-relaxed text-slate-700">
                  {article.content}
                </p>

                {article.authorGroups?.length > 0 && (
                  <div className="mt-4 border-t border-slate-100 pt-3">
                    <div className="mb-2 text-xs font-medium text-slate-500">
                      Author&apos;s Groups
                    </div>
                    <div className="flex flex-wrap gap-2">
                      {article.authorGroups.map((g) => {
                        const full = g.memberCount >= g.maxMembers;
                        return (
                          <div
                            key={g._id}
                            className="flex items-center gap-2 rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs"
                          >
                            <Link
                              to={`/groups/${g._id}`}
                              className="font-medium text-slate-800 hover:text-indigo-600"
                            >
                              {g.title}
                            </Link>
                            <span className="text-slate-400">
                              {g.memberCount}/{g.maxMembers}
                            </span>
                            {g.myStatus === 'accepted' ? (
                              <Link
                                to={`/groups/${g._id}`}
                                className="rounded bg-slate-900 px-2 py-0.5 font-medium text-white"
                              >
                                Room
                              </Link>
                            ) : g.myStatus === 'pending' ? (
                              <span className="rounded bg-amber-100 px-2 py-0.5 font-medium text-amber-800">
                                Pending
                              </span>
                            ) : g.isOpen && !full ? (
                              <button
                                onClick={() => (user ? setJoinTarget(g) : navigate('/auth'))}
                                className="rounded bg-indigo-600 px-2 py-0.5 font-medium text-white hover:bg-indigo-700"
                              >
                                Join
                              </button>
                            ) : (
                              <span className="text-slate-400">{full ? 'Full' : 'Closed'}</span>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}
              </article>
            );
          })}
        </div>
      )}

      {showCreate && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4">
          <div className="w-full max-w-lg rounded-xl border border-slate-200 bg-white p-5 shadow-lg">
            <h2 className="text-lg font-semibold text-slate-900">Publish Article</h2>
            <form onSubmit={handleCreate} className="mt-4 space-y-3">
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-700">Title</label>
                <input
                  type="text"
                  required
                  maxLength={160}
                  value={form.title}
                  onChange={(e) => setForm((p) => ({ ...p, title: e.target.value }))}
                  className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-700">Tag</label>
                <input
                  type="text"
                  required
                  maxLength={40}
                  placeholder="MVP, Growth, Fundraising"
                  value={form.tag}
                  onChange={(e) => setForm((p) => ({ ...p, tag: e.target.value }))}
                  className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-700">Content</label>
                <textarea
                  rows={6}
                  required
                  maxLength={10000}
                  value={form.content}
                  onChange={(e) => setForm((p) => ({ ...p, content: e.target.value }))}
                  className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
                />
              </div>
              {createError && <p className="text-xs text-red-600">{createError}</p>}
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowCreate(false)}
                  className="rounded-md border border-slate-300 px-3 py-1.5 text-sm text-slate-700"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={creating}
                  className="rounded-md bg-indigo-600 px-4 py-1.5 text-sm font-medium text-white hover:bg-indigo-700 disabled:opacity-50"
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
