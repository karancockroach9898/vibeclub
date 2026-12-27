import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import { apiFetch } from '../lib/api';
import { safeJsonParse } from '../utils/format';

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
  const [items, setItems] = useState([]);
  const [error, setError] = useState('');
  const [saved, setSaved] = useState(() => safeJsonParse(localStorage.getItem('vibeclub_saved_briefs'), []));
  const isSavedPage = id === 'saved';
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState('All');
  const [refresh, setRefresh] = useState(0);
  useEffect(() => {
    let active = true;
    const controller = new AbortController();
    apiFetch('/api/briefs', { signal: controller.signal }).then((data) => { if (active) { setItems(data.items); setError(''); } }).catch((e) => { if (active && e.name !== 'AbortError') setError(e.message); });
    if (user) {
      apiFetch('/api/briefs/bookmarks', { signal: controller.signal })
        .then((data) => { if (active) setSaved(data.items || []); })
        .catch(() => {});
    }
    return () => { active = false; controller.abort(); };
  }, [refresh, user?._id]);
  async function toggle(item) {
    const isCurrentlySaved = saved.some((s) => s.id === item.id);
    const next = isCurrentlySaved ? saved.filter((s) => s.id !== item.id) : [{ ...item, saved: true }, ...saved];
    setSaved(next);
    localStorage.setItem('vibeclub_saved_briefs', JSON.stringify(next));
    if (user) {
      try {
        await apiFetch('/api/briefs/' + encodeURIComponent(item.id) + '/bookmark', {
          method: 'POST',
          body: item,
        });
      } catch (e) { setError(e.message); }
    }
  }
  const article = id && !isSavedPage ? [...items, ...saved].find((i) => i.id === id) : null;
  if (id && !isSavedPage) return <div className="mx-auto max-w-2xl space-y-4 p-6 sm:py-10">
    <Link to="/news" className="text-sm text-accent">← News</Link>
    {article ? <><p className="brief-eyebrow">{article.source} · {article.category}</p><h1 className="text-3xl font-bold text-ink">{article.title}</h1><p className="text-sm text-muted">{Number.isFinite(Date.parse(article.date)) ? new Date(article.date).toLocaleString() : 'Publication time unavailable'}</p><p className="text-lg leading-8 text-ink">{article.summary}</p><a href={article.url} target="_blank" rel="noreferrer" className="profile-upload">Read original</a><button onClick={() => toggle(article)} className="profile-upload">{saved.some((s) => s.id === article.id) ? 'Remove bookmark' : 'Save article'}</button></> : <p>{error || (!items.length ? 'Loading article…' : 'Article is no longer available.')}</p>}
  </div>;
  const list = (isSavedPage ? saved : items).filter((i) => (category === 'All' || i.category === category || topics[category]?.test(i.title + ' ' + i.summary)) && (i.title + ' ' + i.summary).toLowerCase().includes(query.toLowerCase()));
  return <div className="mx-auto max-w-6xl space-y-4 px-4 py-8 sm:px-7">
    <div className="flex flex-wrap items-center justify-between gap-3"><h1 className="text-3xl font-bold text-ink">{isSavedPage ? 'Saved news' : 'News desk'}</h1><div className="flex gap-2"><Link to={isSavedPage ? '/news' : '/news/saved'} className="profile-upload">{isSavedPage ? 'All news' : 'Saved news'}</Link><button onClick={() => setRefresh((n) => n + 1)} className="profile-upload">Refresh</button></div></div>
    <input className="profile-field" placeholder="Search news" aria-label="Search news" value={query} onChange={(e) => setQuery(e.target.value)} />
    <div className="flex flex-wrap gap-2">{['All', 'Business', 'Technology', 'Science', ...Object.keys(topics), 'Internships'].map((c) => <button key={c} onClick={() => setCategory(c)} aria-pressed={category === c} className={`profile-upload ${category === c ? 'text-accent' : ''}`}>{c}</button>)}</div>
    {error && <p role="alert" className="text-sm text-muted">{error} · Showing available saved results.</p>}
    <div className="brief-grid">{list.map((item) => <article key={item.id} className="brief-card"><span className="brief-category">{item.category} · {item.source}</span><Link to={'/news/' + item.id}><strong>{item.title}</strong></Link><p className="line-clamp-3 text-sm text-muted">{item.summary}</p><button onClick={() => toggle(item)} className="text-xs font-semibold text-accent">{saved.some((s) => s.id === item.id) ? 'Saved ✓' : 'Save'}</button></article>)}</div>
    {!list.length && <p className="text-sm text-muted">No matching stories yet.</p>}
  </div>;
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
