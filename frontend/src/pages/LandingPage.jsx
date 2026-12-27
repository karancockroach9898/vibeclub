import { useCallback, useEffect, useState } from 'react';
import { ArrowRight, BookOpen, Users } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { apiFetch } from '../lib/api';
import GroupCard from '../components/GroupCard';
import { ArticleSkeleton, GroupCardSkeleton } from '../components/Skeleton';
import DiscoveryHero from '../components/DiscoveryHero';
import Avatar from '../components/Avatar';

export default function LandingPage() {
  const { socket, socketConnected, onlineUsers } = useAuth();
  const [groups, setGroups] = useState([]);
  const [articles, setArticles] = useState([]);
  const [loading, setLoading] = useState(true);
  const [groupError, setGroupError] = useState('');
  const [articleError, setArticleError] = useState('');

  const loadProof = useCallback(async () => {
    const [groupResult, articleResult] = await Promise.allSettled([
      apiFetch('/api/groups?openOnly=true'),
      apiFetch('/api/articles'),
    ]);
    if (groupResult.status === 'fulfilled') {
      setGroups(groupResult.value.groups || []);
      setGroupError('');
    } else {
      setGroupError(groupResult.reason?.message || 'Could not load open groups.');
    }
    if (articleResult.status === 'fulfilled') {
      setArticles(articleResult.value.articles || []);
      setArticleError('');
    } else {
      setArticleError(articleResult.reason?.message || 'Could not load recent articles.');
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    loadProof();
  }, [loadProof]);

  useEffect(() => {
    const interval = window.setInterval(() => {
      if (socketConnected || document.hidden) return;
      loadProof();
    }, 60000);
    return () => window.clearInterval(interval);
  }, [loadProof, socketConnected]);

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
      <DiscoveryHero landing />
      <section aria-label="Community snapshot" className="community-snapshot">
        <div><span>Rooms listed</span><strong>{loading || groupError ? '—' : groups.length}</strong></div>
        <div><span>Builders online</span><strong>{socketConnected ? onlineUsers.size : '—'}</strong></div>
        <div><span>Notes published</span><strong>{loading || articleError ? '—' : articles.length}</strong></div>
      </section>

      <section className="py-10">
        <div className="mb-5 flex items-end justify-between gap-4">
          <div><p className="text-xs font-semibold uppercase tracking-[0.14em] text-muted">Start with a room</p><h2 className="mt-2 text-2xl font-bold tracking-tight text-ink">Builders are looking for their people.</h2></div>
          <Link to="/explore" className="hidden items-center gap-1 text-sm font-semibold text-accent hover:underline sm:inline-flex">Browse all <ArrowRight size={16} /></Link>
        </div>
        {loading ? (
          <div role="status" aria-label="Loading rooms" className="grid gap-4 md:grid-cols-2">{[0, 1].map((item) => <GroupCardSkeleton key={item} />)}</div>
        ) : groupError && !groups.length ? (
          <div className="rounded-2xl border border-line bg-surface p-8 text-center">
            <p role="alert" className="text-sm text-muted">Featured rooms are unavailable right now.</p>
            <button type="button" onClick={loadProof} className="mt-3 rounded-full border border-line px-4 py-2 text-sm font-semibold text-ink hover:bg-canvas">Try again</button>
          </div>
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

      <section className="border-t border-line py-10">
        <div className="mb-5 flex items-end justify-between gap-4">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.14em] text-muted">Field notes</p>
            <h2 className="mt-2 text-2xl font-bold tracking-tight text-ink">Fresh from the builders.</h2>
          </div>
          <Link to="/articles" className="inline-flex items-center gap-1 text-sm font-semibold text-accent hover:underline">
            All notes <ArrowRight size={16} strokeWidth={1.75} />
          </Link>
        </div>
        {loading ? (
          <div role="status" aria-label="Loading notes" className="grid gap-3 sm:grid-cols-3">{[0, 1, 2].map((item) => <ArticleSkeleton key={item} />)}</div>
        ) : articleError && !articles.length ? (
          <div className="rounded-2xl border border-line bg-surface p-7 text-center">
            <p role="alert" className="text-sm text-muted">Recent notes are unavailable right now.</p>
            <button type="button" onClick={loadProof} className="mt-3 rounded-full border border-line px-4 py-2 text-sm font-semibold text-ink hover:bg-canvas">Try again</button>
          </div>
        ) : articles.length ? (
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {articles.slice(0, 3).map((article) => (
              <Link key={article._id} to={`/articles/${article._id}`} className="group flex min-h-44 flex-col rounded-2xl border border-line bg-surface p-5 transition-colors hover:border-accent/40 hover:bg-canvas">
                <div className="flex items-center gap-2.5">
                  <Avatar user={article.authorId} size="sm" showOnline />
                  <div className="min-w-0">
                    <p className="truncate text-xs font-semibold text-ink">{article.authorId?.name || 'VibeClub builder'}</p>
                    <p className="truncate text-[10px] text-muted">{article.authorId?.roleBadge || 'Builder'} · {article.tag}</p>
                  </div>
                  <BookOpen className="ml-auto shrink-0 text-muted group-hover:text-accent" size={17} strokeWidth={1.75} />
                </div>
                <h3 className="mt-4 line-clamp-2 text-base font-bold leading-snug tracking-tight text-ink group-hover:text-accent">{article.title}</h3>
                <p className="mt-2 line-clamp-2 text-xs leading-5 text-muted">{article.content}</p>
              </Link>
            ))}
          </div>
        ) : (
          <div className="rounded-2xl border border-line bg-surface p-8 text-center">
            <BookOpen size={20} className="mx-auto text-muted" strokeWidth={1.75} />
            <p className="mt-3 text-sm font-semibold text-ink">No notes published yet</p>
            <p className="mt-1 text-sm text-muted">Share what you are learning as you build.</p>
            <Link to="/articles/new" className="mt-4 inline-flex rounded-full border border-line px-4 py-2 text-sm font-semibold text-ink hover:bg-canvas">Write a note</Link>
          </div>
        )}
      </section>
    </div>
  );
}
