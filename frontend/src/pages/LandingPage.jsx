import { useCallback, useEffect, useState } from 'react';
import { ArrowRight, BookOpen, Compass, Users } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { apiFetch } from '../lib/api';
import GroupCard from '../components/GroupCard';
import Skeleton from '../components/Skeleton';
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
            <div><p className="font-mono text-2xl font-semibold text-ink">{loading || groupError ? '—' : groups.length}</p><p className="mt-1 text-xs text-muted">Rooms listed</p></div>
            <div><p className="font-mono text-2xl font-semibold text-ink">{socketConnected ? onlineUsers.size : '—'}</p><p className="mt-1 text-xs text-muted">{socketConnected ? 'Builders online' : 'Live presence'}</p></div>
            <div><p className="font-mono text-2xl font-semibold text-ink">{loading || articleError ? '—' : articles.length}</p><p className="mt-1 text-xs text-muted">Notes listed</p></div>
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
                {!groups.length && !articles.length && !groupError && !articleError && <p className="py-2 text-sm text-muted">The next room or idea could start with you.</p>}
              </>
            )}
          </div>
          {(groupError || articleError) && (
            <p role="status" className="mt-3 flex flex-wrap items-center justify-between gap-2 text-xs text-red-600">
              <span>Some community activity could not be loaded.</span>
              <button type="button" onClick={loadProof} className="font-semibold underline underline-offset-2">Try again</button>
            </p>
          )}
        </div>
      </section>

      <section className="py-10">
        <div className="mb-5 flex items-end justify-between gap-4">
          <div><p className="text-xs font-semibold uppercase tracking-[0.14em] text-muted">Start with a room</p><h2 className="mt-2 text-2xl font-bold tracking-tight text-ink">Builders are looking for their people.</h2></div>
          <Link to="/explore" className="hidden items-center gap-1 text-sm font-semibold text-accent hover:underline sm:inline-flex">Browse all <ArrowRight size={16} /></Link>
        </div>
        {loading ? (
          <div className="grid gap-4 md:grid-cols-2">{[0, 1].map((item) => <Skeleton key={item} className="h-72 rounded-2xl" />)}</div>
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
          <div className="grid gap-3 sm:grid-cols-3">{[0, 1, 2].map((item) => <Skeleton key={item} className="h-44 rounded-2xl" />)}</div>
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
