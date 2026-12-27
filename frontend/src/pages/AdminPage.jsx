import { useCallback, useEffect, useRef, useState } from 'react';
import { BookOpen, Flag, MessageCircle, Users, UsersRound, UserRound } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { apiFetch } from '../lib/api';
import { Skeleton } from '../components/ui';
import ConfirmDialog from '../components/ConfirmDialog';
import { useToast } from '../components/Toast';

const TABS = ['reports', 'users', 'groups', 'articles', 'messages'];
const STAT_ICONS = [Users, UsersRound, UserRound, MessageCircle, BookOpen, Flag];

export default function AdminPage() {
  const { user, socket } = useAuth();
  const showToast = useToast();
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
  const [confirmTarget, setConfirmTarget] = useState(null);
  const [confirmBusy, setConfirmBusy] = useState(false);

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
        <div className="rounded-xl border border-line bg-surface p-8">
          <h1 className="text-xl font-bold text-ink">Admin access required</h1>
          <p className="mt-2 text-sm text-muted">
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
      return true;
    } catch (err) {
      setError(err.message);
      return false;
    }
  }

  function requestDeleteTarget(type, targetId, label) {
    setConfirmTarget({ kind: 'delete', type, targetId, label });
  }

  async function toggleBan(targetUser) {
    try {
      const data = await apiFetch(`/api/admin/users/${targetUser._id}/ban`, {
        method: 'PATCH',
        body: { isBanned: !targetUser.isBanned },
      });
      setUsers((prev) => prev.map((u) => (u._id === targetUser._id ? data.user : u)));
      return true;
    } catch (err) {
      setError(err.message);
      return false;
    }
  }

  async function handleConfirmAction() {
    if (!confirmTarget) return;
    setConfirmBusy(true);
    const succeeded = confirmTarget.kind === 'ban'
      ? await toggleBan(confirmTarget.targetUser)
      : await deleteTarget(confirmTarget.type, confirmTarget.targetId);
    if (succeeded) {
      showToast(confirmTarget.kind === 'ban'
        ? confirmTarget.targetUser.isBanned ? 'Account unbanned.' : 'Account banned.'
        : `${confirmTarget.type} deleted.`);
    }
    setConfirmTarget(null);
    setConfirmBusy(false);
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
      <h1 className="text-2xl font-extrabold text-ink">Admin Monitor</h1>
      <p className="text-sm text-muted">Community metrics, moderation queue, and user controls.</p>

      {statItems.length > 0 && (
        <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
          {statItems.map((s, index) => {
            const Icon = STAT_ICONS[index];
            return (
            <div key={s.label} className="rounded-2xl border border-line bg-surface p-4 shadow-card">
              <div className="flex items-center justify-between"><div className="text-xs font-medium text-muted">{s.label}</div><span className="rounded-xl bg-accent-soft p-2 text-accent"><Icon size={17} /></span></div>
              <div className="mt-2 text-xl font-extrabold text-ink">{s.value}</div>
            </div>
            );
          })}
        </div>
      )}

      <div className="mt-6 flex flex-wrap gap-2 border-b border-line pb-3">
        {TABS.map((t) => (
          <button
            key={t}
            onClick={() => setTab(t)}
            className={`rounded-full px-4 py-2 text-xs font-semibold capitalize ${
              tab === t ? 'bg-accent text-white' : 'bg-surface text-muted hover:bg-canvas'
            }`}
          >
            {t}
          </button>
        ))}
      </div>

      {error && (
        <div role="alert" className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-danger/40 bg-danger-soft px-3 py-2 text-sm text-danger">
          {error}
          <button type="button" onClick={() => { loadTab(false); loadOverview(); }} className="font-semibold underline underline-offset-2">Try again</button>
        </div>
      )}

      <div className="mt-4 rounded-2xl border border-line bg-surface p-4 shadow-card sm:p-5">
        {tab === 'reports' && (
          <div>
            <div className="mb-3 flex items-center gap-2 text-xs">
              {['open', 'resolved', ''].map((s) => (
                <button
                  key={s || 'all'}
                  onClick={() => setReportFilter(s)}
                  className={`rounded-full px-3 py-1 font-medium capitalize ${
                    reportFilter === s ? 'bg-accent text-white' : 'bg-canvas text-ink'
                  }`}
                >
                  {s || 'All'}
                </button>
              ))}
            </div>
            {loading ? (
              <div className="space-y-2"><Skeleton className="h-14 w-full" /><Skeleton className="h-14 w-full" /></div>
            ) : reports.length === 0 ? (
              <p className="text-sm text-muted">No reports in this view.</p>
            ) : (
              <div className="space-y-3">
                {reports.map((r) => (
                  <div
                    key={r._id}
                    className="flex flex-wrap items-start justify-between gap-3 rounded-lg border border-line bg-canvas p-3"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2 text-xs">
                        <span className="rounded border border-line bg-surface px-2 py-0.5 font-medium uppercase text-ink">
                          {r.targetType}
                        </span>
                        <span
                          className={`rounded px-2 py-0.5 font-medium ${
                            r.status === 'open'
                              ? 'bg-warning/15 text-warning'
                              : 'bg-success/12 text-success'
                          }`}
                        >
                          {r.status}
                        </span>
                        <span className="text-muted">
                          by {r.reporterId?.name || 'User'}
                        </span>
                      </div>
                      <div className="mt-1 truncate text-sm font-medium text-ink">
                        {r.targetPreview}
                      </div>
                      <div className="mt-0.5 text-sm text-muted">{r.reason}</div>
                    </div>
                    <div className="flex shrink-0 gap-2">
                      <button
                        onClick={() =>
                          resolveReport(r._id, r.status === 'open' ? 'resolved' : 'open')
                        }
                        className="rounded-md border border-line bg-surface px-2.5 py-1 text-xs font-medium text-ink hover:bg-canvas"
                      >
                        {r.status === 'open' ? 'Resolve' : 'Reopen'}
                      </button>
                      {r.targetPreview !== '[deleted]' && (
                        <button
                          onClick={() => requestDeleteTarget(r.targetType, r.targetId, r.targetPreview)}
                          className="rounded-md bg-danger-strong px-2.5 py-1 text-xs font-medium text-white hover:bg-danger-strong-hover"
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
              className="mb-3 w-full max-w-sm rounded-md border border-line bg-canvas px-3 py-1.5 text-sm text-ink focus:border-accent focus:outline-none"
            />
            {loading ? (
              <div className="space-y-2"><Skeleton className="h-10 w-full" /><Skeleton className="h-10 w-full" /></div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="border-b border-line text-xs text-muted">
                    <tr>
                      <th className="py-2 pr-3">Name</th>
                      <th className="py-2 pr-3">Email</th>
                      <th className="py-2 pr-3">Role</th>
                      <th className="py-2 pr-3">Status</th>
                      <th className="py-2 text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-line">
                    {users.map((u) => (
                      <tr key={u._id}>
                        <td className="py-2 pr-3 font-medium text-ink">{u.name}</td>
                        <td className="py-2 pr-3 text-muted">{u.email}</td>
                        <td className="py-2 pr-3 text-xs uppercase text-muted">{u.role}</td>
                        <td className="py-2 pr-3">
                          <span
                            className={`rounded px-2 py-0.5 text-xs font-medium ${
                              u.isBanned
                                ? 'bg-danger-soft text-danger'
                                : 'bg-success/12 text-success'
                            }`}
                          >
                            {u.isBanned ? 'Banned' : 'Active'}
                          </span>
                        </td>
                        <td className="py-2 text-right">
                          {String(u._id) !== String(user._id) && (
                            <button
                              onClick={() => setConfirmTarget({ kind: 'ban', targetUser: u })}
                              className={`rounded-md px-2.5 py-1 text-xs font-medium ${
                                u.isBanned
                                  ? 'bg-emerald-600 text-white hover:bg-emerald-700'
                                  : 'bg-danger-strong text-white hover:bg-danger-strong-hover'
                              }`}
                            >
                              {u.isBanned ? 'Unban' : 'Ban'}
                            </button>
                          )}
                        </td>
                      </tr>
                    ))}
                    {!users.length && <tr><td colSpan="5" className="py-8 text-center text-sm text-muted">No builders match this search.</td></tr>}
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
                  className="flex items-center justify-between gap-3 rounded-lg border border-line px-3 py-2 text-sm"
                >
                  <div className="min-w-0">
                    <div className="truncate font-medium text-ink">{g.title}</div>
                    <div className="text-xs text-muted">
                      #{g.vibeTag} · {g.stage} · {g.memberCount}/{g.maxMembers} · by{' '}
                      {g.creatorId?.name || 'Unknown'}
                    </div>
                  </div>
                  <button
                    onClick={() => requestDeleteTarget('group', g._id, g.title)}
                    className="shrink-0 rounded-md bg-danger-strong px-2.5 py-1 text-xs font-medium text-white hover:bg-danger-strong-hover"
                  >
                    Delete
                  </button>
                </div>
              ))}
              {!groups.length && <p className="py-8 text-center text-sm text-muted">No groups to review.</p>}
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
                  className="flex items-center justify-between gap-3 rounded-lg border border-line px-3 py-2 text-sm"
                >
                  <div className="min-w-0">
                    <div className="truncate font-medium text-ink">{a.title}</div>
                    <div className="text-xs text-muted">
                      #{a.tag} · by {a.authorId?.name || 'Unknown'}
                    </div>
                  </div>
                  <button
                    onClick={() => requestDeleteTarget('article', a._id, a.title)}
                    className="shrink-0 rounded-md bg-danger-strong px-2.5 py-1 text-xs font-medium text-white hover:bg-danger-strong-hover"
                  >
                    Delete
                  </button>
                </div>
              ))}
              {!articles.length && <p className="py-8 text-center text-sm text-muted">No articles to review.</p>}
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
                  className="flex items-start justify-between gap-3 rounded-lg border border-line px-3 py-2 text-sm"
                >
                  <div className="min-w-0">
                    <div className="text-xs text-muted">
                      {m.senderId?.name || 'User'} in{' '}
                      <span className="font-medium text-ink">
                        {m.groupId?.title || 'Group'}
                      </span>
                    </div>
                    <div className="mt-0.5 text-ink">{m.text}</div>
                  </div>
                  <button
                    onClick={() => requestDeleteTarget('message', m._id, m.text)}
                    className="shrink-0 rounded-md bg-danger-strong px-2.5 py-1 text-xs font-medium text-white hover:bg-danger-strong-hover"
                  >
                    Delete
                  </button>
                </div>
              ))}
              {!messages.length && <p className="py-8 text-center text-sm text-muted">No messages to review.</p>}
            </div>
          )
        )}
      </div>
      <ConfirmDialog
        open={Boolean(confirmTarget)}
        title={confirmTarget?.kind === 'ban'
          ? `${confirmTarget.targetUser?.isBanned ? 'Unban' : 'Ban'} this account?`
          : `Delete this ${confirmTarget?.type}?`}
        description={confirmTarget?.kind === 'ban'
          ? confirmTarget.targetUser?.isBanned
            ? `${confirmTarget.targetUser?.name} will be able to access VibeClub again.`
            : `${confirmTarget.targetUser?.name} will lose access to VibeClub.`
          : `“${confirmTarget?.label || 'This item'}” will be permanently removed.`}
        confirmLabel={confirmTarget?.kind === 'ban' && confirmTarget.targetUser?.isBanned ? 'Unban account' : confirmTarget?.kind === 'ban' ? 'Ban account' : 'Delete'}
        destructive={confirmTarget?.kind !== 'ban' || !confirmTarget.targetUser?.isBanned}
        busy={confirmBusy}
        onConfirm={handleConfirmAction}
        onClose={() => setConfirmTarget(null)}
      />
    </div>
  );
}
