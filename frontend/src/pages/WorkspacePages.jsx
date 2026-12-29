import { useEffect, useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, ArrowRight, ArrowUpRight, Bell, Bookmark, BookmarkCheck, CheckCheck, ChevronRight, Mic, MonitorSmartphone, Newspaper, Palette, RefreshCw, Search, Sun, Video } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import { useToast } from '../components/Toast';
import { apiFetch, invalidateCache } from '../lib/api';
import { relativeTime, safeJsonParse } from '../utils/format';
import { Badge, Button, Card, EmptyState, Field, Input, PageHeader, Select, Skeleton, Tabs } from '../components/ui';

const topics = {
  'Artificial Intelligence': /\b(ai|artificial intelligence|chatgpt|machine learning)\b/i,
  Startups: /\b(startup|start-up|founder|venture capital)\b/i,
  Gadgets: /\b(gadget|phone|tablet|headset|device)\b/i,
  Software: /\b(software|app|windows|android|ios)\b/i,
  Space: /\b(space|nasa|moon|mars|satellite|astronomy)\b/i,
  Gaming: /\b(gaming|game|games|nintendo|xbox|playstation)\b/i,
};

export function NewsPage() {
  const { id } = useParams();
  const { user } = useAuth();
  const showToast = useToast();
  const isSavedPage = id === 'saved';
  const isDetail = Boolean(id && !isSavedPage);
  const [items, setItems] = useState([]);
  const [categories, setCategories] = useState([]);
  const [saved, setSaved] = useState(() => safeJsonParse(localStorage.getItem('vibeclub_saved_briefs'), []));
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState('');
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState('All');
  const [version, setVersion] = useState(0);

  useEffect(() => {
    let active = true;
    const controller = new AbortController();
    const force = version > 0;
    if (force) {
      invalidateCache('/api/briefs');
      setRefreshing(true);
    } else setLoading(true);

    const briefsRequest = apiFetch(force ? '/api/briefs?refresh=1' : '/api/briefs', {
      signal: controller.signal,
      cache: !force,
    });
    const bookmarksRequest = user
      ? apiFetch('/api/briefs/bookmarks', { signal: controller.signal, cache: false }).catch(() => null)
      : Promise.resolve(null);

    Promise.all([briefsRequest, bookmarksRequest])
      .then(([data, bookmarks]) => {
        if (!active) return;
        setItems(data.items || []);
        setCategories(data.categories || []);
        if (bookmarks) setSaved(bookmarks.items || []);
        else if (Array.isArray(data.savedIds) && data.savedIds.length) {
          setSaved((current) => {
            const known = new Map(current.map((entry) => [entry.id, entry]));
            return data.savedIds.map((itemId) => known.get(itemId)).filter(Boolean);
          });
        }
        setError('');
      })
      .catch((err) => {
        if (active && err.name !== 'AbortError') setError(err.message);
      })
      .finally(() => {
        if (active) { setLoading(false); setRefreshing(false); }
      });
    return () => { active = false; controller.abort(); };
  }, [version, user?._id]);

  const savedIds = useMemo(() => new Set(saved.map((entry) => entry.id)), [saved]);

  async function toggle(item) {
    const isCurrentlySaved = savedIds.has(item.id);
    const next = isCurrentlySaved
      ? saved.filter((entry) => entry.id !== item.id)
      : [{ ...item, saved: true, date: item.date || new Date().toISOString() }, ...saved];
    setSaved(next);
    try {
      if (user) {
        await apiFetch(`/api/briefs/${encodeURIComponent(item.id)}/bookmark`, {
          method: 'POST',
          body: item,
        });
        const bookmarks = await apiFetch('/api/briefs/bookmarks', { cache: false });
        setSaved(bookmarks.items || []);
      } else {
        localStorage.setItem('vibeclub_saved_briefs', JSON.stringify(next));
      }
      showToast(isCurrentlySaved ? 'Removed from saved news.' : 'Saved for later.', 'success');
    } catch (err) {
      if (user) {
        apiFetch('/api/briefs/bookmarks', { cache: false })
          .then((data) => setSaved(data.items || []))
          .catch(() => setSaved(saved));
      } else {
        localStorage.setItem('vibeclub_saved_briefs', JSON.stringify(saved));
        setSaved(saved);
      }
      showToast(err.message, 'error');
    }
  }

  if (isDetail) {
    const article = items.find((entry) => entry.id === id) || saved.find((entry) => entry.id === id);
    if (loading && !article) {
      return <div className="mx-auto max-w-3xl space-y-4 px-4 py-8 sm:px-7">
        <Skeleton className="h-8 w-32" />
        <Skeleton className="h-10 w-3/4" />
        <Skeleton className="h-56 w-full" />
      </div>;
    }
    return <div className="mx-auto max-w-3xl space-y-5 px-4 py-8 sm:px-7">
      <PageHeader
        backTo="/news"
        backLabel="News desk"
        eyebrow={article ? `${article.source} · ${article.category}` : 'Brief'}
        title={article?.title || 'Brief not found'}
        description={article?.summary}
        badge={article?.category}
        actions={article && (
          <>
            <Button
              variant={savedIds.has(article.id) ? 'subtle' : 'secondary'}
              leftIcon={savedIds.has(article.id) ? <BookmarkCheck size={16} /> : <Bookmark size={16} />}
              onClick={() => toggle(article)}
            >
              {savedIds.has(article.id) ? 'Saved' : 'Save'}
            </Button>
            <Button href={article.url} target="_blank" rel="noreferrer" rightIcon={<ArrowUpRight size={16} />}>
              Read original
            </Button>
          </>
        )}
      />
      {article ? (
        <Card padded className="space-y-4">
          {article.image && (
            <img
              src={article.image}
              alt=""
              loading="lazy"
              className="h-56 w-full rounded-xl object-cover"
              onError={(event) => { event.currentTarget.style.display = 'none'; }}
            />
          )}
          <div className="flex flex-wrap items-center gap-2 text-xs text-muted">
            <Badge tone="accent">{article.category}</Badge>
            <span>{article.source}</span>
            {article.date && <span>· {Number.isFinite(Date.parse(article.date)) ? relativeTime(article.date) : article.date}</span>}
          </div>
          <p className="text-base leading-8 text-ink">{article.summary}</p>
          {error && <p role="alert" className="text-xs text-danger">{error}</p>}
        </Card>
      ) : (
        <EmptyState icon={Newspaper} title="This brief is no longer available" description={error || 'It may have rotated out of the feed or the link may be incorrect.'} action={<Button to="/news">Back to News desk</Button>} />
      )}
    </div>;
  }

  const sourceItems = isSavedPage ? saved : items;
  const tabs = useMemo(() => {
    const names = ['All', ...categories.filter((name) => name !== 'Internships' && name !== 'All')];
    if (categories.includes('Internships') || sourceItems.some((entry) => entry.category === 'Internships')) {
      names.push('Internships');
    }
    names.push(...Object.keys(topics));
    return [...new Set(names)].map((name) => ({ id: name, label: name }));
  }, [categories, sourceItems]);

  const list = sourceItems.filter((item) => {
    const matchesCategory = category === 'All' || item.category === category || topics[category]?.test(`${item.title} ${item.summary}`);
    const text = `${item.title} ${item.summary} ${item.source || ''}`.toLowerCase();
    return matchesCategory && text.includes(query.trim().toLowerCase());
  });

  return (
    <div className="mx-auto max-w-6xl space-y-5 px-4 py-8 sm:px-7">
      <PageHeader
        eyebrow="Builder Brief"
        title={isSavedPage ? 'Saved news' : 'News desk'}
        description="Business, technology, science and internships — refreshed from live feeds."
        badge={isSavedPage ? `${saved.length} saved` : `${items.length} stories`}
        actions={
          <>
            <Button to={isSavedPage ? '/news' : '/news/saved'} variant="secondary" size="sm" leftIcon={<Bookmark size={15} />}>
              {isSavedPage ? 'All news' : 'Saved news'}
            </Button>
            <Button size="sm" variant="secondary" loading={refreshing} leftIcon={refreshing ? null : <RefreshCw size={15} />} onClick={() => setVersion((n) => n + 1)}>
              {refreshing ? 'Refreshing…' : 'Refresh'}
            </Button>
          </>
        }
      />

      <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
        <div className="relative flex-1">
          <Search size={16} aria-hidden="true" className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-subtle" />
          <Input
            type="search"
            className="pl-10"
            placeholder="Search stories, sources, topics…"
            aria-label="Search news"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
          />
        </div>
      </div>

      <Tabs items={tabs} active={category} onChange={setCategory} label="News categories" />

      {error && (
        <div role="alert" className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-danger/40 bg-danger-soft px-4 py-3 text-sm text-danger">
          <span>{error} · Showing the latest available stories.</span>
          <Button size="sm" variant="danger-outline" onClick={() => setVersion((n) => n + 1)}>Try again</Button>
        </div>
      )}

      {loading && !items.length ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {Array.from({ length: 6 }, (_, index) => (
            <Card key={index} className="space-y-3 p-5">
              <Skeleton className="h-3 w-24" />
              <Skeleton className="h-5 w-full" />
              <Skeleton className="h-4 w-11/12" />
              <Skeleton className="h-4 w-3/4" />
            </Card>
          ))}
        </div>
      ) : list.length ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {list.map((item) => {
            const isSaved = savedIds.has(item.id);
            return (
              <Card key={item.id} as="article" className="group flex flex-col gap-3 p-5 transition-colors hover:border-accent">
                {item.image && (
                  <Link to={`/news/${item.id}`} className="block overflow-hidden rounded-xl bg-canvas">
                    <img src={item.image} alt="" loading="lazy" className="h-36 w-full object-cover transition-transform duration-300 group-hover:scale-[1.03]" onError={(event) => { event.currentTarget.style.display = 'none'; }} />
                  </Link>
                )}
                <div className="flex flex-wrap items-center gap-2">
                  <Badge tone="accent">{item.category}</Badge>
                  <span className="truncate text-[11px] font-medium text-muted">{item.source}</span>
                  {item.date && Number.isFinite(Date.parse(item.date)) && (
                    <span className="ml-auto text-[11px] text-subtle">{relativeTime(item.date)}</span>
                  )}
                </div>
                <Link to={`/news/${item.id}`} className="text-[15px] font-bold leading-snug tracking-tight text-ink hover:text-accent">
                  {item.title}
                </Link>
                <p className="line-clamp-3 flex-1 text-sm leading-6 text-muted">{item.summary}</p>
                <div className="flex items-center justify-between gap-2 border-t border-line pt-3">
                  <Button to={`/news/${item.id}`} variant="ghost" size="sm" rightIcon={<ArrowUpRight size={14} />}>Read brief</Button>
                  <Button
                    variant={isSaved ? 'subtle' : 'ghost'}
                    size="sm"
                    aria-label={isSaved ? 'Remove bookmark' : 'Save brief'}
                    leftIcon={isSaved ? <BookmarkCheck size={15} /> : <Bookmark size={15} />}
                    onClick={() => toggle(item)}
                  >
                    {isSaved ? 'Saved' : 'Save'}
                  </Button>
                </div>
              </Card>
            );
          })}
        </div>
      ) : (
        <EmptyState
          icon={isSavedPage ? Bookmark : Search}
          title={isSavedPage ? 'No saved briefs yet' : 'No matching stories'}
          description={isSavedPage ? 'Bookmark a story to keep it here for later.' : 'Try another category or clear your search.'}
          action={query || category !== 'All' ? <Button variant="secondary" onClick={() => { setQuery(''); setCategory('All'); }}>Clear filters</Button> : <Button to="/news">Browse News desk</Button>}
        />
      )}
    </div>
  );
}

export function CallsPage({ video = false }) {
  const { user } = useAuth();
  const [rooms, setRooms] = useState([]);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  useEffect(() => {
    if (!user) { setLoading(false); return undefined; }
    let active = true;
    const controller = new AbortController();
    apiFetch('/api/groups?mine=true', { signal: controller.signal })
      .then((d) => { if (active) { setRooms(d.groups || []); setError(''); } })
      .catch((e) => { if (active && e.name !== 'AbortError') setError(e.message); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; controller.abort(); };
  }, [user?._id]);

  const title = video ? 'Video calls' : 'Voice calls';
  return <div className="mx-auto max-w-4xl space-y-5 px-4 py-8 sm:px-7">
    <PageHeader
      eyebrow="Live"
      title={title}
      description="Open a joined room to enter its live stage."
      actions={<Button to="/rooms" variant="secondary" size="sm">Browse rooms</Button>}
    />
    {!user ? (
      <EmptyState icon={Video} title="Sign in to join a call" description="You need an account to enter room stages." action={<Button to="/auth">Sign in</Button>} />
    ) : error ? (
      <div role="alert" className="rounded-xl border border-danger/40 bg-danger-soft px-4 py-3 text-sm text-danger">{error}</div>
    ) : loading ? (
      <div className="space-y-2">{Array.from({ length: 3 }, (_, index) => <Skeleton key={index} className="h-16 w-full rounded-2xl" />)}</div>
    ) : rooms.length ? (
      <div className="space-y-2">
        {rooms.map((room) => (
          <Link key={room._id} to={'/rooms/' + room._id + '?stage=1'} className="flex items-center justify-between gap-3 rounded-2xl border border-line bg-surface p-4 text-sm font-semibold text-ink transition-colors hover:border-accent">
            <span className="min-w-0 truncate">{room.title}</span>
            <span className="inline-flex shrink-0 items-center gap-1.5 text-xs font-semibold text-accent">Enter stage <ArrowRight size={14} /></span>
          </Link>
        ))}
      </div>
    ) : (
      <EmptyState icon={Video} title="No joined rooms yet" description="Join a room to unlock its voice and video stage." action={<Button to="/rooms" variant="secondary">Browse rooms</Button>} />
    )}
  </div>;
}

export function SettingsPage() {
  const { theme, setTheme } = useTheme();
  const { user } = useAuth();
  const [devices, setDevices] = useState([]);
  const [deviceError, setDeviceError] = useState('');
  const [accent, setAccent] = useState(() => localStorage.getItem('vibeclub_accent') || '#7357FF');
  async function discoverDevices() {
    try { setDevices(await navigator.mediaDevices.enumerateDevices()); setDeviceError(''); }
    catch { setDeviceError('Device list unavailable in this browser.'); }
  }
  function changeAccent(value) {
    setAccent(value); localStorage.setItem('vibeclub_accent', value);
    window.dispatchEvent(new Event('vibeclub:accent'));
  }
  return <div className="app-frame space-y-4 px-4 py-4 md:py-6">
    <PageHeader eyebrow="Preferences" title="Settings" description="Personalize appearance and choose your media devices." />
    <section aria-label="Appearance" className="settings-group">
      <div className="settings-row">
        <span className="settings-badge settings-badge-lavender"><Sun size={17} strokeWidth={1.75} /></span>
        <span className="flex-1">Appearance</span>
        <span className="flex gap-1">
          {['light', 'dark', 'system'].map((option) => (
            <button key={option} type="button" aria-pressed={theme === option} onClick={() => setTheme(option)} className={`filter-chip ${theme === option ? 'is-active' : ''}`}>
              {option.charAt(0).toUpperCase() + option.slice(1)}
            </button>
          ))}
        </span>
      </div>
    </section>
    <section aria-label="Accent color" className="settings-group">
      <div className="settings-row">
        <span className="settings-badge settings-badge-coral"><Palette size={17} strokeWidth={1.75} /></span>
        <span className="flex-1">Accent color</span>
      </div>
      <div className="flex flex-wrap gap-3 px-4 pb-4 pt-1">
        {['#7357FF', '#10B981', '#2D8CFF', '#FF4D6D'].map((color) => (
          <button
            key={color}
            type="button"
            aria-label={'Choose ' + color}
            aria-pressed={accent === color}
            onClick={() => changeAccent(color)}
            className={`cover-swatch ${accent === color ? 'selected' : ''}`}
            style={{ background: color }}
          />
        ))}
      </div>
    </section>
    <section aria-label="Audio and camera" className="settings-group">
      <div className="settings-row">
        <span className="settings-badge settings-badge-mint"><Mic size={17} strokeWidth={1.75} /></span>
        <span className="flex-1">Audio and camera</span>
        <button type="button" onClick={discoverDevices} className="text-sm font-semibold text-accent">List devices</button>
      </div>
      <div className="space-y-3 px-4 pb-4 pt-1">
        {deviceError && <p role="alert" className="text-xs text-danger">{deviceError}</p>}
        {['audioinput', 'videoinput'].map((kind) => {
          const storageKey = kind === 'audioinput' ? 'vibeclub_mic_device' : 'vibeclub_camera_device';
          return (
            <Field key={kind} label={kind === 'audioinput' ? 'Microphone' : 'Camera'} htmlFor={'device-' + kind}>
              {({ id }) => (
                <Select
                  id={id}
                  defaultValue={localStorage.getItem(storageKey) || ''}
                  onChange={(e) => localStorage.setItem(storageKey, e.target.value)}
                >
                  <option value="">System default</option>
                  {devices.filter((d) => d.kind === kind && d.deviceId !== 'default').map((d, i) => (
                    <option key={d.deviceId || i} value={d.deviceId}>{d.label || `Device ${i + 1}`}</option>
                  ))}
                </Select>
              )}
            </Field>
          );
        })}
      </div>
    </section>
    {user && (
      <Link to="/profile" className="settings-group flex items-center">
        <span className="settings-row">
          <span className="settings-badge settings-badge-sky"><MonitorSmartphone size={17} strokeWidth={1.75} /></span>
          <span className="flex-1">Edit profile</span>
          <ChevronRight size={17} className="text-subtle" aria-hidden="true" />
        </span>
      </Link>
    )}
  </div>;
}

export function NotificationCenter() {
  const { user, socket } = useAuth();
  const [items, setItems] = useState([]);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  useEffect(() => {
    if (!user) { setLoading(false); return undefined; }
    let active = true;
    const load = () => apiFetch('/api/notifications')
      .then((d) => { if (active) { setItems(d.notifications || []); setError(''); } })
      .catch((e) => { if (active && e.name !== 'AbortError') setError(e.message); })
      .finally(() => { if (active) setLoading(false); });
    load();
    socket?.on('notification:new', load);
    return () => { active = false; socket?.off('notification:new', load); };
  }, [user?._id, socket]);

  const unread = items.filter((item) => !item.read).length;

  async function readAll() {
    try {
      await apiFetch('/api/notifications/read-all', { method: 'PATCH' });
      setItems((current) => current.map((item) => ({ ...item, read: true })));
    } catch (e) { setError(e.message); }
  }

  return <div className="mx-auto max-w-3xl space-y-5 px-4 py-8 sm:px-7">
    <PageHeader
      eyebrow="Inbox"
      title="Notifications"
      badge={unread ? `${unread} unread` : undefined}
      actions={<Button variant="secondary" size="sm" disabled={!unread} leftIcon={<CheckCheck size={15} />} onClick={readAll}>Mark all read</Button>}
    />
    {!user ? (
      <EmptyState icon={Bell} title="Sign in to see notifications" description="Get updates when builders interact with your rooms and articles." action={<Button to="/auth">Sign in</Button>} />
    ) : error ? (
      <div role="alert" className="rounded-xl border border-danger/40 bg-danger-soft px-4 py-3 text-sm text-danger">{error}</div>
    ) : loading ? (
      <div className="space-y-2">{Array.from({ length: 3 }, (_, index) => <Skeleton key={index} className="h-16 w-full rounded-xl" />)}</div>
    ) : items.length ? (
      <div className="space-y-2">
        {items.map((item) => (
          <Link key={item._id} to={item.link || '/'} className={`flex items-center gap-3 rounded-xl border p-4 text-sm transition-colors hover:border-accent ${item.read ? 'border-line bg-surface text-muted' : 'border-accent/30 bg-accent-soft/40 font-medium text-ink'}`}>
            {!item.read && <span aria-hidden="true" className="h-2 w-2 shrink-0 rounded-full bg-accent" />}
            <span className="min-w-0 flex-1">{item.text}</span>
            <ArrowRight size={14} aria-hidden="true" className="shrink-0 text-subtle" />
          </Link>
        ))}
      </div>
    ) : (
      <EmptyState icon={Bell} title="All caught up" description="Notifications about your rooms, articles and connections will appear here." />
    )}
  </div>;
}
