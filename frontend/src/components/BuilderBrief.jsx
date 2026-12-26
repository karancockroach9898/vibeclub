import { useEffect, useState } from 'react';
import { ArrowUpRight, BookOpen, BriefcaseBusiness, Newspaper, X } from 'lucide-react';
import { Link } from 'react-router-dom';
import { apiFetch } from '../lib/api';

let cached;
let pending;
function loadBriefs() {
  if (cached && Date.now() - cached.time < 600000) return Promise.resolve(cached.items);
  if (!pending) pending = apiFetch('/api/briefs').then(({ items }) => {
    cached = { time: Date.now(), items };
    return items;
  }).finally(() => { pending = null; });
  return pending;
}

export default function BuilderBrief({ full = false }) {
  const [items, setItems] = useState(cached?.items || []);
  const [error, setError] = useState('');
  const [category, setCategory] = useState('All');
  const [selected, setSelected] = useState(null);
  const [attempt, setAttempt] = useState(0);
  const [loading, setLoading] = useState(!cached);
  useEffect(() => {
    let active = true;
    loadBriefs().then((data) => { if (active) { setItems(data); setError(''); } })
      .catch((err) => { if (active) setError(err.message); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [attempt]);
  const filtered = items.filter((item) => category === 'All' || item.category === category);
  const ordered = category === 'All' ? ['Business', 'Technology', 'Internships'].flatMap((c) => items.filter((i) => i.category === c).slice(0, full ? 12 : 1)) : filtered;
  return (
    <section className="builder-brief">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div><p className="brief-eyebrow"><Newspaper size={15} /> Daily briefing</p><h2 className="mt-1 text-xl font-bold text-ink">Builder Brief</h2></div>
        {!full && <Link to="/briefs" className="text-sm font-semibold text-accent">View all <span aria-hidden="true">→</span></Link>}
      </div>
      {full && <div className="mt-4 flex flex-wrap gap-2">{['All', 'Business', 'Technology', 'Internships'].map((c) => <button key={c} onClick={() => setCategory(c)} aria-pressed={category === c} className={`rounded-full border px-3 py-1.5 text-xs font-semibold ${category === c ? 'border-accent bg-accent-soft text-accent' : 'border-line text-muted'}`}>{c}</button>)}</div>}
      {error && <p role="status" className="mt-3 text-sm text-muted">{error} <button className="text-accent underline" onClick={() => setAttempt((n) => n + 1)}>Retry</button></p>}
      <div className="brief-grid">
        {loading && [0, 1, 2].map((n) => <div key={n} className="skeleton h-24 rounded-xl" aria-hidden="true" />)}
        {(full ? ordered : ordered.slice(0, 3)).map((item) => <button key={item.id} type="button" className="brief-card" onClick={() => setSelected(item)}>
          <span className="brief-category">{item.category === 'Internships' ? <BriefcaseBusiness size={14} /> : <BookOpen size={14} />}{item.category}</span>
          <strong>{item.title}</strong><span className="brief-source">{item.source} · Read brief →</span>
        </button>)}
      </div>
      {!loading && !error && !ordered.length && <p className="mt-3 text-sm text-muted">No current briefs in this category.</p>}
      {selected && <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4" onMouseDown={(e) => { if (e.target === e.currentTarget) setSelected(null); }}>
        <article role="dialog" aria-modal="true" aria-label="Brief details" className="w-full max-w-lg rounded-2xl border border-line bg-surface p-6 shadow-popover">
          <div className="flex items-center justify-between"><span className="brief-category">{selected.category}</span><button onClick={() => setSelected(null)} aria-label="Close brief"><X size={20} /></button></div>
          <h3 className="mt-4 text-2xl font-bold text-ink">{selected.title}</h3>
          <p className="mt-3 text-sm leading-6 text-muted">{selected.summary || 'Open the original source for details.'}</p>
          <a href={selected.url} target="_blank" rel="noreferrer" className="mt-5 inline-flex items-center gap-2 rounded-xl bg-accent px-4 py-2.5 text-sm font-semibold text-white">Read at {selected.source} <ArrowUpRight size={16} /></a>
        </article>
      </div>}
    </section>
  );
}
