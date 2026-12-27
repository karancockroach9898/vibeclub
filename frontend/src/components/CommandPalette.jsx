import { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowDownUp, Search } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { apiFetch } from '../lib/api';
import Skeleton from './Skeleton';

const RESULTS_TTL = 60000;
const resultsCache = new Map(); // auth state -> { time, data }

function isEditableTarget(target) {
  if (!target) return false;
  const tag = target.tagName;
  return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || target.isContentEditable;
}

export default function CommandPalette() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [groups, setGroups] = useState([]);
  const [articles, setArticles] = useState([]);
  const [people, setPeople] = useState([]);
  const [news, setNews] = useState([]);
  const [conversations, setConversations] = useState([]);
  const [loaded, setLoaded] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [activeIndex, setActiveIndex] = useState(0);
  const inputRef = useRef(null);
  const liveSearchRef = useRef(null);

  useEffect(() => {
    if (!open || loaded) return undefined;
    let active = true;
    const controller = new AbortController();
    setLoading(true);
    const cacheKey = user ? 'auth' : 'guest';
    const hit = resultsCache.get(cacheKey);
    if (hit && Date.now() - hit.time < RESULTS_TTL) {
      const data = hit.data;
      setGroups(data.groups || []);
      setArticles(data.articles || []);
      setNews(data.news || []);
      setPeople(data.people || []);
      setConversations(data.conversations || []);
      setLoaded(true);
      setLoading(false);
      return undefined;
    }

    Promise.all([
      apiFetch('/api/groups', { signal: controller.signal }),
      apiFetch('/api/articles', { signal: controller.signal }),
      apiFetch('/api/briefs', { signal: controller.signal }),
      user ? apiFetch('/api/social/people', { signal: controller.signal }) : Promise.resolve({ users: [] }),
      user ? apiFetch('/api/social/conversations', { signal: controller.signal }) : Promise.resolve({ conversations: [] }),
    ])
      .then(([groupData, articleData, newsData, peopleData, conversationData]) => {
        if (!active) return;
        const data = {
          groups: groupData.groups || [],
          articles: articleData.articles || [],
          news: newsData.items || [],
          people: peopleData.users || [],
          conversations: conversationData.conversations || [],
        };
        setGroups(data.groups);
        setArticles(data.articles);
        setNews(data.news);
        setPeople(data.people);
        setConversations(data.conversations);
        resultsCache.set(cacheKey, { time: Date.now(), data });
        setError('');
        setLoaded(true);
      })
      .catch((err) => {
        if (active && err.name !== 'AbortError') setError(err.message);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
      controller.abort();
    };
  }, [open, loaded, user?._id]);

  useEffect(() => {
    if (!open || !user || !query.trim()) return undefined;
    let active = true;
    liveSearchRef.current?.abort();
    const controller = new AbortController();
    liveSearchRef.current = controller;
    const timer = setTimeout(() => {
      apiFetch('/api/social/people?q=' + encodeURIComponent(query.trim()), { signal: controller.signal })
        .then((data) => { if (active) setPeople(data.users || []); })
        .catch(() => {});
    }, 180);
    return () => {
      active = false;
      clearTimeout(timer);
      controller.abort();
    };
  }, [open, user?._id, query]);

  useEffect(() => {
    const show = () => {
      setQuery('');
      setActiveIndex(0);
      setOpen(true);
    };
    const onKeyDown = (event) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault();
        show();
      } else if (event.key === '/' && !open && !isEditableTarget(event.target)) {
        event.preventDefault();
        show();
      } else if (event.key === 'Escape') {
        setOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('vibeclub:command-open', show);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('vibeclub:command-open', show);
    };
  }, [open]);

  useEffect(() => {
    if (open) inputRef.current?.focus();
  }, [open]);

  const items = useMemo(() => {
    const commands = [
      { kind: 'route', label: 'Explore', detail: 'Find builder crews', path: '/explore' },
      { kind: 'route', label: 'News', detail: 'Latest technology and business', path: '/news' },
      ...(user ? [{ kind: 'route', label: 'Messages', detail: 'Direct conversations', path: '/messages' }, { kind: 'route', label: 'People', detail: 'Discover builders', path: '/people' }] : []),
      { kind: 'route', label: 'Articles', detail: 'Read build notes', path: '/articles' },
      { kind: 'route', label: 'AI Co-Pilot', detail: 'Match or plan', path: '/ai' },
      ...(user ? [{ kind: 'route', label: 'My Groups', detail: 'Your joined rooms', path: '/groups/mine' }] : []),
      ...(user ? [{ kind: 'route', label: 'Profile', detail: 'Your builder card', path: '/profile' }] : []),
      ...(user?.role === 'admin' ? [{ kind: 'route', label: 'Admin', detail: 'Community controls', path: '/admin' }] : []),
      { kind: 'create', label: 'Create Group', detail: 'Start a new room', path: '/groups/new' },
      { kind: 'create', label: 'Write an Article', detail: 'Publish a build note', path: '/articles/new' },
      ...groups.map((group) => ({
        kind: 'route',
        label: group.title,
        detail: `Group · #${group.vibeTag}`,
        path: `/groups/${group._id}`,
      })),
      ...articles.map((article) => ({
        kind: 'route',
        label: article.title,
        detail: `Article · #${article.tag}`,
        path: `/articles/${article._id}`,
      })),
      ...(user ? people.map((person) => ({ kind: 'route', label: person.name, detail: 'Person · ' + (person.roleBadge || 'Builder'), path: '/profile/' + (person.username || 'builder-' + person._id) })) : []),
      ...news.map((item) => ({ kind: 'route', label: item.title, detail: 'News · ' + item.source, path: '/news/' + item.id })),
      ...(user ? conversations.map(({ user: peer }) => ({ kind: 'route', label: peer.name, detail: 'Conversation', path: '/messages/' + peer._id })) : []),
    ];
    const cleanQuery = query.trim().toLowerCase();
    return cleanQuery
      ? commands.filter((item) => `${item.label} ${item.detail}`.toLowerCase().includes(cleanQuery))
      : commands;
  }, [articles, groups, people, news, conversations, query, user]);

  function choose(item) {
    setOpen(false);
    if (item.kind === 'create' && !user) {
      navigate('/auth');
      return;
    }
    navigate(item.path);
  }

  function handleKeyDown(event) {
    if (event.key === 'ArrowDown') {
      event.preventDefault();
      setActiveIndex((index) => Math.min(index + 1, items.length - 1));
    } else if (event.key === 'ArrowUp') {
      event.preventDefault();
      setActiveIndex((index) => Math.max(index - 1, 0));
    } else if (event.key === 'Enter' && items[activeIndex]) {
      event.preventDefault();
      choose(items[activeIndex]);
    }
  }

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-[90] flex items-start justify-center bg-black/55 px-3 pt-[12vh] backdrop-blur-sm" onMouseDown={() => setOpen(false)}>
      <section
        role="dialog"
        aria-modal="true"
        aria-label="Quick search"
        className="w-full max-w-xl overflow-hidden rounded-2xl border border-line bg-elevated shadow-2xl"
        onMouseDown={(event) => event.stopPropagation()}
      >
        <div className="flex items-center gap-3 border-b border-line px-4">
          <Search size={19} className="shrink-0 text-muted" />
          <input
            ref={inputRef}
            value={query}
            onChange={(event) => {
              setQuery(event.target.value);
              setActiveIndex(0);
            }}
            onKeyDown={handleKeyDown}
            placeholder="Search rooms, articles, and actions..."
            className="h-14 min-w-0 flex-1 bg-transparent text-sm text-ink outline-none placeholder:text-muted"
          />
          <kbd className="kbd-key">ESC</kbd>
        </div>
        <div className="max-h-[55vh] overflow-y-auto p-2">
          {loading && <div className="space-y-2 px-3 py-4"><Skeleton className="h-12 w-full" /><Skeleton className="h-12 w-full" /><Skeleton className="h-12 w-full" /></div>}
          {error && <p className="px-3 py-3 text-xs text-red-500">{error}</p>}
          {!loading && items.map((item, index) => (
            <button
              key={`${item.kind}-${item.path}-${item.label}`}
              onMouseEnter={() => setActiveIndex(index)}
              onClick={() => choose(item)}
              aria-current={index === activeIndex ? 'true' : undefined}
              className={`flex w-full items-center justify-between gap-4 rounded-xl px-3 py-2.5 text-left ${index === activeIndex ? 'bg-accent-soft' : 'hover:bg-canvas'}`}
            >
              <span className="min-w-0">
                <span className="block truncate text-sm font-medium text-ink">{item.label}</span>
                <span className="mt-0.5 block truncate text-xs text-muted">{item.detail}</span>
              </span>
              <span className="shrink-0 font-mono text-[10px] uppercase tracking-wide text-muted">
                {item.kind === 'create' ? 'Action' : item.path.startsWith('/groups/') ? 'Room' : 'Go'}
              </span>
            </button>
          ))}
          {!loading && !items.length && <p className="px-3 py-8 text-center text-sm text-muted">No matching rooms or stories.</p>}
        </div>
        <div className="flex items-center gap-4 border-t border-line px-4 py-2 font-mono text-[10px] text-muted">
          <span className="inline-flex items-center gap-1"><ArrowDownUp size={13} /> navigate</span><span>↵ open</span><span>ESC close</span>
        </div>
      </section>
    </div>
  );
}
