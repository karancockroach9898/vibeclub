import { useCallback, useEffect, useRef, useState } from 'react';
import { BookOpen, Flag, MessageCircle, Users, UsersRound, UserRound } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { apiFetch } from '../lib/api';
import Skeleton from '../components/Skeleton';

const TABS = ['reports', 'users', 'groups', 'articles', 'messages'];
const STAT_ICONS = [Users, UsersRound, UserRound, MessageCircle, BookOpen, Flag];

export default function AdminPage() {
  const { user, socket } = useAuth();
  const [tab, setTab] = useState('reports');
  const [counts, setCounts] = useState(null);
  const [reports, setReports] = useState([]);
  const [reportFilter, setReportFilter] = useState('open');
  const [users, setUsers] = useState([]);
  const [userSearch, setUserSearch] = useState('');
  const [groups, setGroups] = useState([]);
  const [articles, setArticles] = useState([]);
  const [messages, setMessages] = useState([]);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const loadOverview = useCallback(async () => {
    try {
      const data = await apiFetch('/api/admin/overview');
      setCounts(data.counts);
    } catch (err) {
      setError(err.message);
    }
  }, []);

  const loadTab = useCallback(async (silent = false) => {
    if (!silent) setLoading(true);
    setError('');
    try {
      if (tab === 'reports') {
        const qs = reportFilter ? `?status=${reportFilter}` : '';
        const data = await apiFetch(`/api/admin/reports${qs}`);
        setReports(data.reports || []);
      } else if (tab === 'users') {
        const qs = userSearch.trim() ? `?q=${encodeURIComponent(userSearch.trim())}` : '';
        const data = await apiFetch(`/api/admin/users${qs}`);
        setUsers(data.users || []);
      } else if (tab === 'groups') {
        const data = await apiFetch('/api/admin/groups');
        setGroups(data.groups || []);
      } else if (tab === 'articles') {
        const data = await apiFetch('/api/admin/articles');
        setArticles(data.articles || []);
      } else if (tab === 'messages') {
        const data = await apiFetch('/api/admin/messages');
        setMessages(data.messages || []);
      }
    } catch (err) {
      setError(err.message);
    } finally {
      if (!silent) setLoading(false);
    }
  }, [tab, reportFilter, userSearch]);

  const loadOverviewRef = useRef(loadOverview);
  const loadTabRef = useRef(loadTab);
  useEffect(() => {
    loadOverviewRef.current = loadOverview;
  }, [loadOverview]);
  useEffect(() => {
    loadTabRef.current = loadTab;
  }, [loadTab]);

  useEffect(() => {
    if (user?.role === 'admin') loadOverview();
  }, [user, loadOverview]);

  useEffect(() => {
    if (user?.role === 'admin') loadTab(false);
  }, [user, loadTab]);

  useEffect(() => {
    if (!socket || user?.role !== 'admin') return undefined;
    const onChanged = () => {
      loadOverviewRef.current();
      loadTabRef.current(true);
    };
    socket.on('admin:changed', onChanged);
    socket.on('groups:changed', onChanged);
    socket.on('articles:changed', onChanged);
    return () => {
      socket.off('admin:changed', onChanged);
      socket.off('groups:changed', onChanged);
      socket.off('articles:changed', onChanged);
    };
  }, [socket, user?.role]);

  if (!user || user.role !== 'admin') {
    return (
      <div className="mx-auto max-w-2xl px-4 py-12 text-center">
        <div className="rounded-xl border border-slate-200 bg-white p-8">
          <h1 className="text-xl font-bold text-slate-900">Admin access required</h1>
          <p className="mt-2 text-sm text-slate-600">
            This dashboard is restricted to VibeClub administrators.
          </p>
        </div>
      </div>
    );
  }

  async function resolveReport(reportId, status) {
    try {
      await apiFetch(`/api/admin/reports/${reportId}`, {
        method: 'PATCH',
        body: { status },
      });
      await Promise.all([loadTab(true), loadOverview()]);
    } catch (err) {
      setError(err.message);
    }
  }

  async function deleteTarget(type, targetId) {
    const endpointMap = {
      group: `/api/admin/groups/${targetId}`,
      article: `/api/admin/articles/${targetId}`,
      message: `/api/admin/messages/${targetId}`,
    };
    const path = endpointMap[type];
    if (!path) return;
    try {
      await apiFetch(path, { method: 'DELETE' });
      await Promise.all([loadTab(true), loadOverview()]);
    } catch (err) {
      setError(err.message);
    }
  }

  async function toggleBan(targetUser) {
    try {
      const data = await apiFetch(`/api/admin/users/${targetUser._id}/ban`, {
        method: 'PATCH',
        body: { isBanned: !targetUser.isBanned },
      });
      setUsers((prev) => prev.map((u) => (u._id === targetUser._id ? data.user : u)));
    } catch (err) {
      setError(err.message);
    }
  }

  const statItems = counts
    ? [
        { label: 'Users', value: counts.users },
        { label: 'Groups', value: counts.groups },
        { label: 'Pending Requests', value: counts.requests },
        { label: 'Messages', value: counts.messages },
        { label: 'Articles', value: counts.articles },
        { label: 'Open Reports', value: `${counts.openReports} / ${counts.totalReports}` },
      ]
    : [];

  return (
    <div className="mx-auto max-w-6xl px-4 py-6">
      <h1 className="text-2xl font-extrabold text-slate-900">Admin Monitor</h1>
      <p className="text-sm text-slate-600">Community metrics, moderation queue, and user controls.</p>

      {statItems.length > 0 && (
        <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
          {statItems.map((s, index) => {
            const Icon = STAT_ICONS[index];
            return (
            <div key={s.label} className="rounded-2xl border border-slate-200 bg-white p-4 shadow-card">
              <div className="flex items-center justify-between"><div className="text-xs font-medium text-slate-500">{s.label}</div><span className="rounded-xl bg-accent-soft p-2 text-accent"><Icon size={17} /></span></div>
              <div className="mt-2 text-xl font-extrabold text-slate-900">{s.value}</div>
            </div>
            );
          })}
        </div>
      )}

      <div className="mt-6 flex flex-wrap gap-2 border-b border-slate-200 pb-3">
        {TABS.map((t) => (
          <button
            key={t}
            onClick={() => setTab(t)}
            className={`rounded-full px-4 py-2 text-xs font-semibold capitalize ${
              tab === t ? 'bg-accent text-white' : 'bg-white text-slate-600 hover:bg-slate-100'
            }`}
          >
            {t}
          </button>
        ))}
      </div>

      {error && (
        <div className="mt-4 rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">
          {error}
        </div>
      )}

      <div className="mt-4 rounded-2xl border border-slate-200 bg-white p-4 shadow-card sm:p-5">
        {tab === 'reports' && (
          <div>
            <div className="mb-3 flex items-center gap-2 text-xs">
              {['open', 'resolved', ''].map((s) => (
                <button
                  key={s || 'all'}
                  onClick={() => setReportFilter(s)}
                  className={`rounded-full px-3 py-1 font-medium capitalize ${
                    reportFilter === s ? 'bg-indigo-600 text-white' : 'bg-slate-100 text-slate-700'
                  }`}
                >
                  {s || 'All'}
                </button>
              ))}
            </div>
            {loading ? (
              <div className="space-y-2"><Skeleton className="h-14 w-full" /><Skeleton className="h-14 w-full" /></div>
            ) : reports.length === 0 ? (
              <p className="text-sm text-slate-500">No reports in this view.</p>
            ) : (
              <div className="space-y-3">
                {reports.map((r) => (
                  <div
                    key={r._id}
                    className="flex flex-wrap items-start justify-between gap-3 rounded-lg border border-slate-200 bg-slate-50 p-3"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2 text-xs">
                        <span className="rounded bg-white px-2 py-0.5 font-medium uppercase text-slate-700 border border-slate-200">
                          {r.targetType}
                        </span>
                        <span
                          className={`rounded px-2 py-0.5 font-medium ${
                            r.status === 'open'
                              ? 'bg-amber-100 text-amber-800'
                              : 'bg-emerald-100 text-emerald-800'
                          }`}
                        >
                          {r.status}
                        </span>
                        <span className="text-slate-500">
                          by {r.reporterId?.name || 'User'}
                        </span>
                      </div>
                      <div className="mt-1 truncate text-sm font-medium text-slate-900">
                        {r.targetPreview}
                      </div>
                      <div className="mt-0.5 text-sm text-slate-600">{r.reason}</div>
                    </div>
                    <div className="flex shrink-0 gap-2">
                      <button
                        onClick={() =>
                          resolveReport(r._id, r.status === 'open' ? 'resolved' : 'open')
                        }
                        className="rounded-md border border-slate-300 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-100"
                      >
                        {r.status === 'open' ? 'Resolve' : 'Reopen'}
                      </button>
                      {r.targetPreview !== '[deleted]' && (
                        <button
                          onClick={() => deleteTarget(r.targetType, r.targetId)}
                          className="rounded-md bg-red-600 px-2.5 py-1 text-xs font-medium text-white hover:bg-red-700"
                        >
                          Delete {r.targetType}
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {tab === 'users' && (
          <div>
            <input
              type="text"
              value={userSearch}
              onChange={(e) => setUserSearch(e.target.value)}
              placeholder="Search users by name or email..."
              className="mb-3 w-full max-w-sm rounded-md border border-slate-300 px-3 py-1.5 text-sm focus:border-indigo-500 focus:outline-none"
            />
            {loading ? (
              <div className="space-y-2"><Skeleton className="h-10 w-full" /><Skeleton className="h-10 w-full" /></div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="border-b border-slate-200 text-xs text-slate-500">
                    <tr>
                      <th className="py-2 pr-3">Name</th>
                      <th className="py-2 pr-3">Email</th>
                      <th className="py-2 pr-3">Role</th>
                      <th className="py-2 pr-3">Status</th>
                      <th className="py-2 text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {users.map((u) => (
                      <tr key={u._id}>
                        <td className="py-2 pr-3 font-medium text-slate-900">{u.name}</td>
                        <td className="py-2 pr-3 text-slate-600">{u.email}</td>
                        <td className="py-2 pr-3 text-xs uppercase text-slate-500">{u.role}</td>
                        <td className="py-2 pr-3">
                          <span
                            className={`rounded px-2 py-0.5 text-xs font-medium ${
                              u.isBanned
                                ? 'bg-red-100 text-red-700'
                                : 'bg-emerald-50 text-emerald-700'
                            }`}
                          >
                            {u.isBanned ? 'Banned' : 'Active'}
                          </span>
                        </td>
                        <td className="py-2 text-right">
                          {String(u._id) !== String(user._id) && (
                            <button
                              onClick={() => toggleBan(u)}
                              className={`rounded-md px-2.5 py-1 text-xs font-medium ${
                                u.isBanned
                                  ? 'bg-emerald-600 text-white hover:bg-emerald-700'
                                  : 'bg-red-600 text-white hover:bg-red-700'
                              }`}
                            >
                              {u.isBanned ? 'Unban' : 'Ban'}
                            </button>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}

        {tab === 'groups' && (
          loading ? (
            <div className="space-y-2"><Skeleton className="h-12 w-full" /><Skeleton className="h-12 w-full" /></div>
          ) : (
            <div className="space-y-2">
              {groups.map((g) => (
                <div
                  key={g._id}
                  className="flex items-center justify-between gap-3 rounded-lg border border-slate-200 px-3 py-2 text-sm"
                >
                  <div className="min-w-0">
                    <div className="truncate font-medium text-slate-900">{g.title}</div>
                    <div className="text-xs text-slate-500">
                      #{g.vibeTag} · {g.stage} · {g.memberCount}/{g.maxMembers} · by{' '}
                      {g.creatorId?.name || 'Unknown'}
                    </div>
                  </div>
                  <button
                    onClick={() => deleteTarget('group', g._id)}
                    className="shrink-0 rounded-md bg-red-600 px-2.5 py-1 text-xs font-medium text-white hover:bg-red-700"
                  >
                    Delete
                  </button>
                </div>
              ))}
            </div>
          )
        )}

        {tab === 'articles' && (
          loading ? (
            <div className="space-y-2"><Skeleton className="h-12 w-full" /><Skeleton className="h-12 w-full" /></div>
          ) : (
            <div className="space-y-2">
              {articles.map((a) => (
                <div
                  key={a._id}
                  className="flex items-center justify-between gap-3 rounded-lg border border-slate-200 px-3 py-2 text-sm"
                >
                  <div className="min-w-0">
                    <div className="truncate font-medium text-slate-900">{a.title}</div>
                    <div className="text-xs text-slate-500">
                      #{a.tag} · by {a.authorId?.name || 'Unknown'}
                    </div>
                  </div>
                  <button
                    onClick={() => deleteTarget('article', a._id)}
                    className="shrink-0 rounded-md bg-red-600 px-2.5 py-1 text-xs font-medium text-white hover:bg-red-700"
                  >
                    Delete
                  </button>
                </div>
              ))}
            </div>
          )
        )}

        {tab === 'messages' && (
          loading ? (
            <div className="space-y-2"><Skeleton className="h-12 w-full" /><Skeleton className="h-12 w-full" /></div>
          ) : (
            <div className="space-y-2">
              {messages.map((m) => (
                <div
                  key={m._id}
                  className="flex items-start justify-between gap-3 rounded-lg border border-slate-200 px-3 py-2 text-sm"
                >
                  <div className="min-w-0">
                    <div className="text-xs text-slate-500">
                      {m.senderId?.name || 'User'} in{' '}
                      <span className="font-medium text-slate-700">
                        {m.groupId?.title || 'Group'}
                      </span>
                    </div>
                    <div className="mt-0.5 text-slate-800">{m.text}</div>
                  </div>
                  <button
                    onClick={() => deleteTarget('message', m._id)}
                    className="shrink-0 rounded-md bg-red-600 px-2.5 py-1 text-xs font-medium text-white hover:bg-red-700"
                  >
                    Delete
                  </button>
                </div>
              ))}
            </div>
          )
        )}
      </div>
    </div>
  );
}
