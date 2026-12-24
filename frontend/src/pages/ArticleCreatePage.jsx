import { useState } from 'react';
import { ArrowLeft, ArrowRight } from 'lucide-react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { apiFetch } from '../lib/api';

export default function ArticleCreatePage() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [form, setForm] = useState({ title: '', tag: '', content: '' });
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  if (!user) return <Navigate to="/auth" replace />;

  async function handleSubmit(event) {
    event.preventDefault();
    if (!user) {
      navigate('/auth');
      return;
    }
    setError('');
    setSaving(true);
    try {
      const data = await apiFetch('/api/articles', {
        method: 'POST',
        body: {
          title: form.title.trim(),
          tag: form.tag.trim(),
          content: form.content.trim(),
        },
      });
      window.dispatchEvent(new CustomEvent('vibeclub:toast', { detail: { message: 'Your note is published.' } }));
      navigate(`/articles#article-${data.article._id}`);
    } catch (err) {
      setError(err.message || 'Could not publish your note.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="mx-auto max-w-3xl px-4 py-6 sm:px-7 md:py-10">
      <Link to="/articles" className="inline-flex items-center gap-2 text-sm font-medium text-muted hover:text-ink"><ArrowLeft size={17} />Back to articles</Link>
      <form onSubmit={handleSubmit} className="mt-8 rounded-2xl border border-line bg-surface p-5 shadow-card sm:p-9">
        <p className="text-xs font-semibold uppercase tracking-[0.14em] text-muted">Field notes</p>
        <h1 className="mt-2 text-3xl font-bold tracking-tight text-ink">Write what you learned.</h1>
        <p className="mt-2 text-sm leading-6 text-muted">A launch note, a useful lesson, or an honest progress update.</p>
        <label className="mt-8 block">
          <span className="sr-only">Article title</span>
          <input required maxLength={160} value={form.title} onChange={(event) => setForm((current) => ({ ...current, title: event.target.value }))} placeholder="Give your note a clear title" className="w-full border-0 border-b border-line bg-transparent px-0 py-4 text-2xl font-bold tracking-tight text-ink outline-none placeholder:text-muted focus:border-accent sm:text-3xl" />
        </label>
        <label className="mt-5 block max-w-xs">
          <span className="mb-1.5 block text-xs font-semibold text-muted">Topic</span>
          <input required maxLength={40} value={form.tag} onChange={(event) => setForm((current) => ({ ...current, tag: event.target.value }))} placeholder="e.g. Product, Growth, Learning" className="w-full rounded-xl border border-line bg-canvas px-4 py-3 text-sm text-ink outline-none focus:border-accent" />
        </label>
        <label className="mt-6 block">
          <span className="sr-only">Article content</span>
          <textarea required maxLength={10000} rows={15} value={form.content} onChange={(event) => setForm((current) => ({ ...current, content: event.target.value }))} placeholder="Start with the context. What did you try, what happened, and what would you tell another builder?" className="w-full resize-y rounded-xl border border-line bg-canvas px-4 py-4 text-base leading-7 text-ink outline-none placeholder:text-muted focus:border-accent" />
        </label>
        {error && <p role="alert" className="mt-4 rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p>}
        <div className="mt-5 flex flex-wrap items-center justify-between gap-3">
          <p className="text-xs text-muted">{form.content.length}/10,000 characters</p>
          <button disabled={saving} className="inline-flex items-center gap-2 rounded-full bg-accent px-6 py-3 text-sm font-semibold text-white hover:bg-accent-hover disabled:opacity-60">
            {saving ? 'Publishing…' : 'Publish note'}<ArrowRight size={17} strokeWidth={1.75} />
          </button>
        </div>
      </form>
    </div>
  );
}
