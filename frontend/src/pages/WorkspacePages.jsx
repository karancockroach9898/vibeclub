import { useEffect, useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, ArrowUpRight, Bookmark, BookmarkCheck, Newspaper, RefreshCw, Search } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import { useToast } from '../components/Toast';
import { apiFetch, invalidateCache } from '../lib/api';
import { relativeTime, safeJsonParse } from '../utils/format';
import { Badge, Button, Card, EmptyState, Input, PageHeader, Skeleton } from '../components/ui';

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
  useEffect(() => { if (user) apiFetch('/api/groups?mine=true').then((d) => setRooms(d.groups || [])).catch((e) => setError(e.message)); }, [user?._id]);
  return <div className="mx-auto max-w-4xl space-y-4 p-6"><h1 className="text-3xl font-bold text-ink">{video ? 'Video calls' : 'Voice calls'}</h1><p className="text-sm text-muted">Open a joined room to enter its live stage.</p>
    {error && <p role="alert">{error}</p>}{rooms.map((r) => <Link key={r._id} to={'/rooms/' + r._id + '?stage=1'} className="block rounded-xl border border-line bg-surface p-4 text-ink">{r.title} →</Link>)}
    <Link to="/rooms" className="profile-upload">Browse rooms</Link></div>;
}

export function SettingsPage() {
  const { theme, setTheme } = useTheme();
  const { user } = useAuth();
  const [devices, setDevices] = useState([]);
  const [deviceError, setDeviceError] = useState('');
  const [accent, setAccent] = useState(() => localStorage.getItem('vibeclub_accent') || '#5546db');
  async function discoverDevices() {
    try { setDevices(await navigator.mediaDevices.enumerateDevices()); setDeviceError(''); }
    catch { setDeviceError('Device list unavailable in this browser.'); }
  }
  function changeAccent(value) {
    setAccent(value); localStorage.setItem('vibeclub_accent', value);
    window.dispatchEvent(new Event('vibeclub:accent'));
  }
  return <div className="mx-auto max-w-3xl space-y-5 p-6"><h1 className="text-3xl font-bold text-ink">Settings</h1>
    <section className="rounded-2xl border border-line bg-surface p-5"><h2 className="font-bold text-ink">Appearance</h2><div className="mt-3 flex gap-2">{['light', 'dark', 'system'].map((t) => <button key={t} aria-pressed={theme === t} onClick={() => setTheme(t)} className={`profile-upload ${theme === t ? 'text-accent' : ''}`}>{t}</button>)}</div></section>
    <section className="rounded-2xl border border-line bg-surface p-5"><h2 className="font-bold text-ink">Accent color</h2><div className="mt-3 flex gap-3">{['#5546db', '#087e79', '#a13f79', '#a34c20'].map((color) => <button key={color} aria-label={'Choose ' + color} aria-pressed={accent === color} onClick={() => changeAccent(color)} className={`cover-swatch ${accent === color ? 'selected' : ''}`} style={{ background: color }} />)}</div></section>
    <section className="rounded-2xl border border-line bg-surface p-5"><h2 className="font-bold text-ink">Audio and camera</h2>
      <button onClick={discoverDevices} className="profile-upload mt-3">List devices</button>
      {deviceError && <p role="alert">{deviceError}</p>}
      {['audioinput', 'videoinput'].map((kind) => <label key={kind} className="mt-3 block text-sm text-ink">{kind === 'audioinput' ? 'Microphone' : 'Camera'}
        <select className="profile-field" defaultValue={localStorage.getItem(kind === 'audioinput' ? 'vibeclub_mic_device' : 'vibeclub_camera_device') || ''} onChange={(e) => localStorage.setItem(kind === 'audioinput' ? 'vibeclub_mic_device' : 'vibeclub_camera_device', e.target.value)}>
          <option value="">System default</option>{devices.filter((d) => d.kind === kind && d.deviceId !== 'default').map((d, i) => <option key={d.deviceId || i} value={d.deviceId}>{d.label || `Device ${i + 1}`}</option>)}
        </select>
      </label>)}
    </section>
    {user && <Link to="/profile" className="profile-upload">Edit profile</Link>}
  </div>;
}

export function NotificationCenter() {
  const { user, socket } = useAuth();
  const [items, setItems] = useState([]);
  const [error, setError] = useState('');
  useEffect(() => {
    if (!user) return;
    const load = () => apiFetch('/api/notifications').then((d) => setItems(d.notifications || [])).catch((e) => setError(e.message));
    load(); socket?.on('notification:new', load);
    return () => socket?.off('notification:new', load);
  }, [user?._id, socket]);
  async function readAll() {
    try { await apiFetch('/api/notifications/read-all', { method: 'PATCH' }); setItems((a) => a.map((i) => ({ ...i, read: true }))); }
    catch (e) { setError(e.message); }
  }
  return <div className="mx-auto max-w-3xl space-y-4 p-6"><div className="flex justify-between"><h1 className="text-3xl font-bold text-ink">Notifications</h1><button onClick={readAll} className="profile-upload">Mark all read</button></div>
    {error && <p role="alert">{error}</p>}{items.map((i) => <Link key={i._id} to={i.link || '/'} className="block rounded-xl border border-line bg-surface p-4 text-sm text-ink">{!i.read && '● '}{i.text}</Link>)}
    {!items.length && <p className="text-muted">No notifications yet.</p>}</div>;
}
