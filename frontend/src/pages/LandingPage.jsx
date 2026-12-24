import { useCallback, useEffect, useState } from 'react';
import { ArrowRight, BookOpen, Compass, Users } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { apiFetch } from '../lib/api';
import GroupCard from '../components/GroupCard';
import Skeleton from '../components/Skeleton';
import Avatar from '../components/Avatar';

export default function LandingPage() {
  const { socket, onlineUsers } = useAuth();
  const [groups, setGroups] = useState([]);
  const [articles, setArticles] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadProof = useCallback(async () => {
    setError('');
    try {
      const [groupData, articleData] = await Promise.all([
        apiFetch('/api/groups?openOnly=true'),
        apiFetch('/api/articles'),
      ]);
      setGroups(groupData.groups || []);
      setArticles(articleData.articles || []);
    } catch (err) {
      setError(err.message || 'Could not load the latest community activity.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadProof();
  }, [loadProof]);

  useEffect(() => {
    const interval = window.setInterval(loadProof, 30000);
    return () => window.clearInterval(interval);
  }, [loadProof]);

  useEffect(() => {
    if (!socket) return undefined;
    socket.on('groups:changed', loadProof);
    socket.on('articles:changed', loadProof);
    return () => {
      socket.off('groups:changed', loadProof);
      socket.off('articles:changed', loadProof);
    };
  }, [socket, loadProof]);

  return (
    <div className="mx-auto max-w-6xl px-4 py-8 sm:px-7 md:py-14">
      <section className="grid items-center gap-10 border-b border-line pb-12 md:grid-cols-[1.15fr_0.85fr] md:pb-16">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.16em] text-muted">VibeClub · builder community</p>
          <h1 className="mt-5 max-w-3xl text-4xl font-bold leading-[1.08] tracking-tight text-ink sm:text-6xl">
            Where early-stage builders <span className="font-editorial font-medium">assemble.</span>
          </h1>
          <p className="mt-5 max-w-xl text-base leading-7 text-muted">
            Find thoughtful collaborators, make consistent progress, and share what you learn along the way.
          </p>
          <div className="mt-8 flex flex-wrap gap-3">
            <Link to="/auth" className="inline-flex items-center gap-2 rounded-full bg-accent px-6 py-3 text-sm font-semibold text-white hover:bg-accent-hover">
              Claim your builder profile <ArrowRight size={17} strokeWidth={1.75} />
            </Link>
            <Link to="/explore" className="inline-flex items-center gap-2 rounded-full border border-line bg-surface px-6 py-3 text-sm font-semibold text-ink hover:bg-canvas">
              <Compass size={17} strokeWidth={1.75} /> Explore groups
            </Link>
          </div>
        </div>
        <div className="rounded-2xl border border-line bg-surface p-5 shadow-card sm:p-7">
          <div className="flex items-center justify-between border-b border-line pb-4">
            <div>
              <p className="text-sm font-semibold text-ink">Community, in motion</p>
              <p className="mt-1 text-xs text-muted">A live snapshot of public activity</p>
            </div>
            <span className="pulse-dot h-2.5 w-2.5 rounded-full bg-active" />
          </div>
          <div className="grid grid-cols-3 gap-3 py-5">
            <div><p className="font-mono text-2xl font-semibold text-ink">{loading ? '—' : groups.length}</p><p className="mt-1 text-xs text-muted">Open groups</p></div>
            <div><p className="font-mono text-2xl font-semibold text-ink">{onlineUsers.size}</p><p className="mt-1 text-xs text-muted">Builders online</p></div>
            <div><p className="font-mono text-2xl font-semibold text-ink">{loading ? '—' : articles.length}</p><p className="mt-1 text-xs text-muted">Published notes</p></div>
          </div>
          <div className="space-y-3 border-t border-line pt-4">
            {loading ? (
              [0, 1, 2].map((item) => <Skeleton key={item} className="h-12 w-full rounded-xl" />)
            ) : (
              <>
                {groups.slice(0, 2).map((group) => (
                  <Link key={group._id} to={`/groups/${group._id}`} className="flex items-center gap-3 rounded-xl p-2 hover:bg-canvas">
                    <Avatar user={group.creatorId} size="sm" showOnline />
                    <span className="min-w-0 flex-1 truncate text-sm font-medium text-ink">{group.title}</span>
                    <span className="text-xs text-muted">{group.memberCount}/{group.maxMembers}</span>
                  </Link>
                ))}
                {articles.slice(0, 1).map((article) => (
                  <Link key={article._id} to={`/articles/${article._id}`} className="flex items-center gap-3 rounded-xl p-2 hover:bg-canvas">
                    <span className="flex h-8 w-8 items-center justify-center rounded-full bg-canvas text-muted"><BookOpen size={16} strokeWidth={1.75} /></span>
                    <span className="min-w-0 flex-1 truncate text-sm font-medium text-ink">{article.title}</span>
                    <span className="text-xs text-muted">New note</span>
                  </Link>
                ))}
                {!groups.length && !articles.length && <p className="py-2 text-sm text-muted">The next room or idea could start with you.</p>}
              </>
            )}
          </div>
          {error && <p role="status" className="mt-3 text-xs text-red-600">{error}</p>}
        </div>
      </section>

      <section className="py-10">
        <div className="mb-5 flex items-end justify-between gap-4">
          <div><p className="text-xs font-semibold uppercase tracking-[0.14em] text-muted">Start with a room</p><h2 className="mt-2 text-2xl font-bold tracking-tight text-ink">Builders are looking for their people.</h2></div>
          <Link to="/explore" className="hidden items-center gap-1 text-sm font-semibold text-accent hover:underline sm:inline-flex">Browse all <ArrowRight size={16} /></Link>
        </div>
        {loading ? (
          <div className="grid gap-4 md:grid-cols-2">{[0, 1].map((item) => <Skeleton key={item} className="h-72 rounded-2xl" />)}</div>
        ) : groups.length ? (
          <div className="grid gap-4 md:grid-cols-2">
            {groups.slice(0, 2).map((group) => <GroupCard key={group._id} group={group} onlineUsers={onlineUsers} preview />)}
          </div>
        ) : (
          <div className="rounded-2xl border border-line bg-surface p-8 text-center">
            <Users size={22} className="mx-auto text-muted" strokeWidth={1.75} />
            <p className="mt-3 text-sm font-semibold text-ink">No open groups just yet</p>
            <p className="mt-1 text-sm text-muted">Sign in and start a focused room for your next idea.</p>
          </div>
        )}
      </section>
    </div>
  );
}
