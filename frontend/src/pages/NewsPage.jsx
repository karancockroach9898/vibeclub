import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { ArrowUpRight, Bookmark, BookmarkCheck, Clock, Plus, RefreshCw, Rss, Search, Trash2 } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../components/Toast';
import { apiFetch, invalidateCache } from '../lib/api';
import { Button, EmptyState, Field, Input, Modal, Skeleton } from '../components/ui';
import { relativeTime } from '../utils/format';
import { useLocalState, uid } from '../lib/localStore';
import { DEFAULT_SOURCES, loadCustomSources, loadSourcePrefs, enabledSourceIds, saveCustomSources, saveSourcePrefs } from '../lib/newsSources';

const CATEGORIES = ['All', 'Startups', 'Tech & AI', 'India', 'World'];
const SOURCE_STYLES = {
  TechCrunch: 'bg-[#E6F9F0] text-[#0B7A4B]',
  YourStory: 'bg-[#E8F2FF] text-[#1D5FD6]',
  Inc42: 'bg-[#F1EDFF] text-[#6246EA]',
  'Hacker News': 'bg-[#FFF3E0] text-[#B25B00]',
  BBC: 'bg-[#FFEAF0] text-[#C2255C]',
  LiveMint: 'bg-[#E6F8FA] text-[#0E7490]',
  'Economic Times': 'bg-[#F1EDFF] text-[#6246EA]',
};

function Toggle({ checked, onChange, label }) {
  return (
    <button type="button" role="switch" aria-checked={checked} aria-label={label} onClick={() => onChange(!checked)}
      className={`relative h-7 w-12 shrink-0 rounded-full transition-colors ${checked ? 'bg-accent' : 'bg-line'}`}>
      <span className={`absolute top-1 h-5 w-5 rounded-full bg-white transition-all ${checked ? 'left-6' : 'left-1'}`} />
    </button>
  );
}

function NewsCard({ item, saved, onToggleSave, deep = false }) {
  const sourceStyle = SOURCE_STYLES[item.source] || 'bg-canvas text-muted';
  return (
    <article className="group flex flex-col overflow-hidden rounded-2xl border border-line bg-surface transition-colors hover:border-accent/60">
      {item.image && (
        <a href={item.url} target="_blank" rel="noreferrer" className="block overflow-hidden bg-canvas" aria-label={item.title}>
          <img src={item.image} alt="" loading="lazy" className="h-40 w-full object-cover transition-transform duration-300 group-hover:scale-[1.03]" onError={(e) => { e.currentTarget.style.display = 'none'; }} />
        </a>
      )}
      <div className="flex flex-1 flex-col p-4">
        <div className="flex flex-wrap items-center gap-2">
          <span className={`rounded-full px-2.5 py-1 text-[11px] font-bold ${sourceStyle}`}>{item.source}</span>
          <span className="rounded-full bg-accent-soft px-2.5 py-1 text-[11px] font-bold text-accent">{item.category}</span>
          {item.date && Number.isFinite(Date.parse(item.date)) && (
            <span className="ml-auto inline-flex items-center gap-1 text-[11px] font-medium text-subtle"><Clock size={11} />{relativeTime(item.date)}</span>
          )}
        </div>
        <a href={item.url} target="_blank" rel="noreferrer" className="mt-2.5 text-[15px] font-extrabold leading-snug tracking-tight text-ink hover:text-accent">{item.title}</a>
        <p className={`mt-1.5 flex-1 text-sm leading-relaxed text-muted ${deep ? '' : 'line-clamp-4'}`}>{deep ? (item.fullSummary || item.summary) : item.summary}</p>
        <div className="mt-3 flex items-center gap-2 border-t border-line pt-3">
          <a href={item.url} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 rounded-full bg-accent px-3.5 py-2 text-xs font-bold text-white transition-all hover:bg-accent-hover active:scale-[0.98]">
            Read Full Story <ArrowUpRight size={13} />
          </a>
          <button type="button" onClick={() => onToggleSave(item)} aria-pressed={saved} aria-label={saved ? 'Remove bookmark' : 'Bookmark story'}
            className={`ml-auto inline-flex items-center gap-1.5 rounded-full px-3 py-2 text-xs font-bold transition-all active:scale-[0.98] ${saved ? 'bg-accent-soft text-accent' : 'border border-line text-muted hover:text-ink'}`}>
            {saved ? <BookmarkCheck size={14} /> : <Bookmark size={14} />}{saved ? 'Saved' : 'Save'}
          </button>
        </div>
      </div>
    </article>
  );
}

export default function NewsPage() {
  const { user } = useAuth();
  const toast = useToast();
  const [params, setParams] = useSearchParams();
  const [tab, setTab] = useState('shorts'); // shorts | deep | saved
  const [category, setCategory] = useState('All');
  const [query, setQuery] = useState('');
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState('');
  const [version, setVersion] = useState(0);
  const [saved, setSaved] = useLocalState('vibeclub_saved_news_v1', []);
  const [sourceModal, setSourceModal] = useState(false);
  const [prefs, setPrefs] = useState(loadSourcePrefs);
  const [customSources, setCustomSources] = useState(loadCustomSources);
  const [customForm, setCustomForm] = useState({ name: '', url: '', keyword: '' });
  const [formError, setFormError] = useState('');
  const [articles, setArticles] = useState([]);

  const load = useCallback(async (force = false) => {
    if (force) { invalidateCache('/api/news'); invalidateCache('/api/briefs'); setRefreshing(true); }
    else setLoading(true);
    setError('');
    const enabled = enabledSourceIds(prefs);
    const qs = new URLSearchParams();
    if (enabled.length) qs.set('sources', enabled.join(','));
    if (customSources.length) qs.set('custom', JSON.stringify(customSources.map((c) => ({ name: c.name, url: c.url, keyword: c.keyword || '' }))));
    try {
      const data = await apiFetch(`/api/news?${qs.toString()}${force ? '&refresh=1' : ''}`, { cache: !force });
      setItems(data.items || []);
      if (!(data.items || []).length) throw new Error('No stories came back from your enabled sources.');
    } catch (err) {
      // Fallback to the legacy briefs aggregator so the page never goes blank.
      try {
        const legacy = await apiFetch('/api/briefs', { cache: !force });
        setItems((legacy.items || []).map((i) => ({ ...i, fullSummary: i.summary })));
        setError('Live multi-source feed is warming up — showing the latest briefs in the meantime.');
      } catch {
        setError(err.message || 'News sources are temporarily unavailable.');
      }
    } finally { setLoading(false); setRefreshing(false); }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [version, JSON.stringify(prefs), JSON.stringify(customSources)]);

  useEffect(() => { load(version > 0); }, [load]);

  useEffect(() => {
    const controller = new AbortController();
    apiFetch('/api/articles?limit=30', { signal: controller.signal })
      .then((d) => setArticles(d.articles || d.items || []))
      .catch(() => {});
    return () => controller.abort();
  }, []);

  useEffect(() => {
    const open = () => setSourceModal(true);
    window.addEventListener('vibeclub:news:add-source', open);
    return () => window.removeEventListener('vibeclub:news:add-source', open);
  }, []);
  useEffect(() => {
    if (params.get('add') === 'source') {
      setSourceModal(true);
      params.delete('add'); setParams(params, { replace: true });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const savedIds = useMemo(() => new Set(saved.map((s) => s.id)), [saved]);

  async function toggleSave(item) {
    const isSaved = savedIds.has(item.id);
    setSaved((c) => isSaved ? c.filter((s) => s.id !== item.id) : [{ ...item }, ...c]);
    if (user) {
      try { await apiFetch(`/api/briefs/${encodeURIComponent(item.id)}/bookmark`, { method: 'POST', body: item }); } catch { /* local copy kept */ }
    }
    toast(isSaved ? 'Removed from saved stories.' : 'Saved for later.', 'success');
  }

  function togglePref(id, value) {
    const next = { ...prefs, [id]: value };
    setPrefs(next); saveSourcePrefs(next);
  }
  function addCustom(e) {
    e.preventDefault();
    setFormError('');
    let url;
    try { url = new URL(customForm.url.trim()); if (!['http:', 'https:'].includes(url.protocol)) throw new Error(); }
    catch { setFormError('Enter a valid http(s) RSS feed URL.'); return; }
    const entry = { id: uid(), name: customForm.name.trim() || url.hostname.replace(/^www\./, ''), url: url.href, keyword: customForm.keyword.trim().toLowerCase() };
    const next = [...customSources, entry];
    setCustomSources(next); saveCustomSources(next);
    setCustomForm({ name: '', url: '', keyword: '' });
    toast('Source added to your feed.', 'success');
  }
  function removeCustom(id) {
    const next = customSources.filter((c) => c.id !== id);
    setCustomSources(next); saveCustomSources(next);
  }
  function applySources() {
    setSourceModal(false);
    setVersion((v) => v + 1);
    toast('Your news feed is updated.', 'success');
  }

  const filtered = useMemo(() => {
    const base = tab === 'saved' ? saved : items;
    const catItems = base.filter((i) => category === 'All' || i.category === category);
    if (!query.trim()) return catItems;
    const q = query.trim().toLowerCase();
    return catItems.filter((i) => `${i.title} ${i.summary} ${i.source}`.toLowerCase().includes(q));
  }, [items, saved, tab, category, query]);

  const deepArticles = useMemo(() => articles.map((a) => ({
    id: a._id || a.id, title: a.title, summary: a.excerpt || String(a.content || '').slice(0, 400),
    fullSummary: a.excerpt || String(a.content || '').slice(0, 800),
    url: a._id ? `/articles/${a._id}` : (a.url || '/articles'),
    source: a.author?.name ? a.author.name : 'VibeClub', category: a.category || 'Tech & AI', date: a.createdAt || a.date, image: a.coverImage || a.image || '',
    internal: Boolean(a._id),
  })), [articles]);

  return (
    <div className="mx-auto w-full max-w-6xl px-4 py-5 md:py-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
        <label className="search-pill min-w-0 flex-1 max-w-md">
          <Search size={16} className="shrink-0" />
          <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search headlines, sources, topics…" aria-label="Search news" className="min-w-0 flex-1 bg-transparent text-sm text-ink outline-none placeholder:text-subtle" />
        </label>
        <div className="flex items-center gap-2 sm:ml-auto">
          <Button variant="secondary" size="sm" loading={refreshing} leftIcon={!refreshing ? <RefreshCw size={14} /> : null} onClick={() => setVersion((v) => v + 1)}>Refresh</Button>
          <Button size="sm" leftIcon={<Plus size={15} strokeWidth={2.2} />} onClick={() => setSourceModal(true)}>Add Source</Button>
        </div>
      </div>

      {/* Tabs */}
      <div className="mt-4 flex flex-wrap items-center gap-2">
        <div className="inline-flex rounded-full border border-line bg-surface p-1" role="tablist" aria-label="News views">
          {[['shorts', '60-Word Shorts'], ['deep', 'Deep Articles'], ['saved', `Saved (${saved.length})`]].map(([id, label]) => (
            <button key={id} type="button" role="tab" aria-selected={tab === id} onClick={() => setTab(id)}
              className={`rounded-full px-4 py-2 text-[13px] transition-all active:scale-[0.98] ${tab === id ? 'bg-accent font-bold text-white' : 'font-semibold text-muted hover:text-ink'}`}>
              {label}
            </button>
          ))}
        </div>
        <div className="no-scrollbar flex gap-2 overflow-x-auto" role="tablist" aria-label="News categories">
          {CATEGORIES.map((c) => (
            <button key={c} type="button" aria-pressed={category === c} onClick={() => setCategory(c)}
              className={`min-h-9 shrink-0 rounded-full px-3.5 text-[13px] transition-all active:scale-[0.98] ${category === c ? 'bg-accent-soft font-bold text-accent' : 'font-semibold text-muted hover:bg-surface hover:text-ink'}`}>
              {c}
            </button>
          ))}
        </div>
      </div>

      {error && (
        <p role="status" className="mt-4 rounded-2xl border border-line bg-surface px-4 py-3 text-sm text-muted">{error}</p>
      )}

      <div className="mt-5">
        {tab === 'deep' ? (
          deepArticles.length && category !== 'All' ? (
            deepArticles.filter((a) => a.category === category).length ? (
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {deepArticles.filter((a) => a.category === category).map((a) => a.internal ? (
                  <article key={a.id} className="flex flex-col rounded-2xl border border-line bg-surface p-4">
                    <span className="w-fit rounded-full bg-[#E8F2FF] px-2.5 py-1 text-[11px] font-bold text-[#1D5FD6]">VibeClub Article</span>
                    <Link to={a.url} className="mt-2.5 text-[15px] font-extrabold leading-snug text-ink hover:text-accent">{a.title}</Link>
                    <p className="mt-1.5 flex-1 text-sm leading-relaxed text-muted">{a.summary}</p>
                    <Link to={a.url} className="mt-3 inline-flex w-fit items-center gap-1 rounded-full bg-accent px-3.5 py-2 text-xs font-bold text-white transition-all hover:bg-accent-hover active:scale-[0.98]">Read Article <ArrowUpRight size={13} /></Link>
                  </article>
                ) : <NewsCard key={a.id} item={a} deep saved={savedIds.has(a.id)} onToggleSave={toggleSave} />)}
              </div>
            ) : <EmptyState icon={Rss} title="No deep articles in this category yet" description="Try another category, or publish the first article." action={<Button size="sm" to="/articles/new">Write an article</Button>} />
          ) : (
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {deepArticles.map((a) => a.internal ? (
                <article key={a.id} className="flex flex-col rounded-2xl border border-line bg-surface p-4">
                  <span className="w-fit rounded-full bg-[#E8F2FF] px-2.5 py-1 text-[11px] font-bold text-[#1D5FD6]">VibeClub Article</span>
                  <Link to={a.url} className="mt-2.5 text-[15px] font-extrabold leading-snug text-ink hover:text-accent">{a.title}</Link>
                  <p className="mt-1.5 flex-1 text-sm leading-relaxed text-muted">{a.summary}</p>
                  <Link to={a.url} className="mt-3 inline-flex w-fit items-center gap-1 rounded-full bg-accent px-3.5 py-2 text-xs font-bold text-white transition-all hover:bg-accent-hover active:scale-[0.98]">Read Article <ArrowUpRight size={13} /></Link>
                </article>
              ) : <NewsCard key={a.id} item={a} deep saved={savedIds.has(a.id)} onToggleSave={toggleSave} />)}
              {!deepArticles.length && (loading ? Array.from({ length: 3 }, (_, i) => <Skeleton key={i} className="h-56 rounded-2xl" />) : null)}
            </div>
          )
        ) : loading && !filtered.length ? (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3" role="status" aria-label="Loading news">
            {[0, 1, 2, 3, 4, 5].map((i) => <Skeleton key={i} className="h-64 rounded-2xl" />)}
          </div>
        ) : filtered.length ? (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {filtered.map((item) => <NewsCard key={item.id} item={item} saved={savedIds.has(item.id)} onToggleSave={toggleSave} />)}
          </div>
        ) : (
          <EmptyState icon={tab === 'saved' ? Bookmark : Rss}
            title={tab === 'saved' ? 'No saved stories yet' : 'No stories match those filters'}
            description={tab === 'saved' ? 'Tap Save on any 60-word short and it will live here.' : 'Try another category, widen your search, or enable more sources.'}
            action={tab === 'saved' ? <Button size="sm" onClick={() => setTab('shorts')}>Browse Shorts</Button> : <Button size="sm" variant="secondary" onClick={() => { setQuery(''); setCategory('All'); }}>Clear filters</Button>} />
        )}
      </div>

      <Modal open={sourceModal} onClose={() => setSourceModal(false)} size="lg" showCloseButton>
        <h2 className="text-lg font-extrabold tracking-tight text-ink">Your news sources</h2>
        <p className="mt-1 text-[13px] text-muted">Toggle feeds on/off, or add any RSS feed + keyword filter. Changes apply when you tap Done.</p>
        <div className="mt-4 max-h-64 overflow-y-auto rounded-2xl border border-line">
          {DEFAULT_SOURCES.map((s) => (
            <div key={s.id} className="flex items-center justify-between gap-3 border-b border-line px-4 py-3 last:border-b-0">
              <span className="flex items-center gap-2.5"><span className={`settings-badge ${SOURCE_STYLES[s.name] || 'settings-badge-gray'} !h-8 !w-8 text-[10px] font-extrabold`}>{s.name.slice(0, 2).toUpperCase()}</span><span className="text-sm font-semibold text-ink">{s.name}</span></span>
              <Toggle checked={prefs[s.id] !== false} onChange={(v) => togglePref(s.id, v)} label={`Toggle ${s.name}`} />
            </div>
          ))}
        </div>

        <form onSubmit={addCustom} className="mt-4 space-y-3 rounded-2xl border border-dashed border-line bg-canvas p-3.5">
          <p className="text-sm font-bold text-ink">Add your own RSS feed</p>
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="Feed name (optional)" htmlFor="custom-name">
              {({ id }) => <Input id={id} value={customForm.name} onChange={(e) => setCustomForm({ ...customForm, name: e.target.value })} placeholder="e.g. My blog" />}
            </Field>
            <Field label="Keyword filter (optional)" htmlFor="custom-keyword">
              {({ id }) => <Input id={id} value={customForm.keyword} onChange={(e) => setCustomForm({ ...customForm, keyword: e.target.value })} placeholder="e.g. india, ai, fintech" />}
            </Field>
          </div>
          <Field label="RSS feed URL" htmlFor="custom-url">
            {({ id }) => <Input id={id} value={customForm.url} onChange={(e) => setCustomForm({ ...customForm, url: e.target.value })} placeholder="https://example.com/feed.xml" />}
          </Field>
          {formError && <p role="alert" className="text-sm text-danger">{formError}</p>}
          <Button type="submit" size="sm" disabled={!customForm.url.trim()} leftIcon={<Plus size={14} />}>Add Source</Button>
        </form>

        {customSources.length > 0 && (
          <div className="mt-3 space-y-2">
            {customSources.map((c) => (
              <div key={c.id} className="flex items-center gap-2.5 rounded-2xl border border-line bg-surface px-3.5 py-2.5">
                <Rss size={16} className="shrink-0 text-accent" />
                <span className="min-w-0 flex-1"><span className="block truncate text-sm font-bold text-ink">{c.name}</span><span className="block truncate text-xs text-muted">{c.url}{c.keyword ? ` · “${c.keyword}”` : ''}</span></span>
                <button type="button" onClick={() => removeCustom(c.id)} aria-label={`Remove ${c.name}`} className="rounded-full p-1.5 text-subtle hover:bg-canvas hover:text-danger"><Trash2 size={15} /></button>
              </div>
            ))}
          </div>
        )}

        <div className="mt-4 flex items-center justify-end gap-2">
          <Button variant="ghost" size="sm" onClick={() => setSourceModal(false)}>Cancel</Button>
          <Button size="sm" onClick={applySources}>Done — refresh feed</Button>
        </div>
      </Modal>
    </div>
  );
}
