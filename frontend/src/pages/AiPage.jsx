import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { apiFetch } from '../lib/api';
import Skeleton from '../components/Skeleton';

export default function AiPage() {
  const { user } = useAuth();
  const [mode, setMode] = useState('match');
  const [action, setAction] = useState('plan');
  const [query, setQuery] = useState('');
  const [reply, setReply] = useState('');
  const [openGroups, setOpenGroups] = useState([]);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const starterPrompts = [
    { label: 'Find a SaaS co-founder group', mode: 'match', action: 'plan', query: 'Find a SaaS co-founder group' },
    { label: 'Roast my startup idea', mode: 'startup', action: 'idea', query: 'Roast this startup idea: ' },
    { label: '3-day launch plan', mode: 'startup', action: 'plan', query: 'Create a 3-day launch plan for ' },
  ];

  async function handleSubmit(e) {
    e.preventDefault();
    if (!query.trim()) return;
    setLoading(true);
    setError('');
    setReply('');
    setOpenGroups([]);
    try {
      const data = await apiFetch('/api/ai', {
        method: 'POST',
        body: { mode, action, query: query.trim() },
      });
      setReply(data.reply || '');
      if (data.openGroups) setOpenGroups(data.openGroups);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  if (!user) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-12 text-center">
        <div className="rounded-xl border border-line bg-surface p-8">
          <h1 className="text-xl font-bold text-ink">AI Co-Pilot</h1>
          <p className="mt-2 text-sm text-muted">
            Sign in to match with open startup groups or generate a 3-step MVP plan.
          </p>
          <Link
            to="/auth"
            className="mt-4 inline-block rounded-lg bg-accent px-4 py-2 text-sm font-medium text-white hover:bg-accent-hover"
          >
            Sign in
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-[1180px] px-4 py-6 sm:px-7 md:py-10">
      <div className="mb-6 grid gap-5 md:grid-cols-[1fr_auto] md:items-end">
        <div>
          <div className="mb-3 font-mono text-[10px] uppercase tracking-[0.2em] text-accent">VIBECLUB / INTELLIGENCE</div>
          <h1 className="font-display text-4xl font-extrabold tracking-tight text-ink sm:text-6xl">A little less blank page.</h1>
          <p className="mt-2 max-w-xl text-sm text-muted">Find your people, stress-test the idea, and make the next move.</p>
        </div>
        <div className="font-mono text-[10px] text-muted">COPILOT v1.0 <span className="text-emerald-500">● READY</span></div>
      </div>

      <div className="overflow-hidden rounded-[1.75rem] border border-line bg-surface shadow-sm">
        <div className="flex items-center gap-2 border-b border-line bg-elevated px-5 py-3 font-mono text-[10px] text-muted">
          <span className="h-2 w-2 rounded-full bg-red-500" /><span className="h-2 w-2 rounded-full bg-amber-400" /><span className="h-2 w-2 rounded-full bg-emerald-500" />
          <span className="ml-2">idea-terminal — your next move</span>
        </div>
        <div className="p-5 sm:p-7">
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => {
              setMode('match');
              setError('');
              setReply('');
            }}
            className={`rounded-lg px-3.5 py-1.5 text-sm font-medium transition-colors ${
              mode === 'match'
                ? 'bg-accent-soft text-accent'
                : 'border border-line bg-canvas text-muted hover:text-ink'
            }`}
          >
            Match Groups
          </button>
          <button
            type="button"
            onClick={() => {
              setMode('startup');
              setError('');
              setReply('');
              setOpenGroups([]);
            }}
            className={`rounded-lg px-3.5 py-1.5 text-sm font-medium transition-colors ${
              mode === 'startup'
                ? 'bg-accent-soft text-accent'
                : 'border border-line bg-canvas text-muted hover:text-ink'
            }`}
          >
            Startup Helper
          </button>
        </div>

        {mode === 'startup' && (
          <div className="mt-3 flex flex-wrap gap-2 text-xs">
            {[
              { id: 'idea', label: 'Refine Idea' },
              { id: 'pitch', label: 'Elevator Pitch' },
              { id: 'plan', label: '3-Step Plan' },
            ].map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => setAction(item.id)}
                className={`rounded-full border px-3 py-1 font-medium transition-colors ${
                  action === item.id
                    ? 'border-accent bg-accent-soft text-accent'
                    : 'border-line text-muted hover:text-ink'
                }`}
              >
                {item.label}
              </button>
            ))}
          </div>
        )}

        <div className="mt-5">
          <p className="mb-2 font-mono text-[10px] uppercase tracking-wider text-muted">Try a starting point</p>
          <div className="flex flex-wrap gap-2">
            {starterPrompts.map((prompt) => (
              <button
                key={prompt.label}
                type="button"
                onClick={() => {
                  setMode(prompt.mode);
                  setAction(prompt.action);
                  setQuery(prompt.query);
                  setError('');
                  setReply('');
                  setOpenGroups([]);
                }}
                className="rounded-full border border-line bg-canvas px-3 py-2 text-xs font-medium text-muted transition hover:border-accent hover:text-ink"
              >
                {prompt.label} ↗
              </button>
            ))}
          </div>
        </div>

        <form onSubmit={handleSubmit} className="mt-4 space-y-3">
          <textarea
            rows={3}
            maxLength={1000}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={
              mode === 'match'
                ? 'e.g., I am a React + Python builder looking for an early AI or fintech team.'
                : 'e.g., A hyperlocal tool for college hostels to split bulk grocery orders.'
            }
            className="w-full rounded-lg border border-line bg-canvas px-3 py-2 text-sm text-ink placeholder:text-muted focus:border-accent focus:outline-none"
          />
          <div className="flex items-center justify-between gap-2">
            <span className="font-mono text-[10px] text-muted">{query.length}/1000</span>
            <button
              type="submit"
              disabled={loading || !query.trim()}
              className="rounded-full bg-accent px-5 py-2.5 text-sm font-bold text-accent-ink transition-colors hover:bg-accent-hover disabled:opacity-50"
            >
              {loading ? 'Working...' : mode === 'match' ? 'Find my crew ↗' : 'Make a plan ↗'}
            </button>
          </div>
        </form>

        {error && (
          <div className="mt-4 rounded-lg border border-amber-300/60 bg-amber-50 px-3 py-2 text-sm text-amber-800 dark:border-amber-700/60 dark:bg-amber-950/40 dark:text-amber-300">
            {error}
          </div>
        )}

        {reply && (
          <div className="mt-5 rounded-2xl border border-line bg-canvas p-5">
            <div className="mb-3 flex items-center justify-between border-b border-line pb-3 font-mono text-[10px] uppercase tracking-wide text-muted">
              <span>Co-Pilot / Output</span><span className="text-emerald-500">COMPLETE</span>
            </div>
            <div className="whitespace-pre-wrap text-sm leading-relaxed text-ink">
              {reply}
            </div>
          </div>
        )}

        {openGroups.length > 0 && (
          <div className="mt-5">
            <div className="mb-2 text-xs font-semibold uppercase tracking-wide text-muted">
              Open Groups Checked
            </div>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              {openGroups.map((g) => (
                <Link
                  key={g._id}
                  to={`/groups/${g._id}`}
                  className="flex items-center justify-between rounded-xl border border-line bg-canvas px-3 py-2 text-sm transition-colors hover:border-accent"
                >
                  <div className="min-w-0">
                    <div className="truncate font-medium text-ink">{g.title}</div>
                    <div className="text-xs text-muted">
                      #{g.vibeTag} · {g.stage}
                    </div>
                  </div>
                  <span className="shrink-0 text-xs font-medium text-accent">
                    {g.spotsLeft} left
                  </span>
                </Link>
              ))}
            </div>
          </div>
        )}
        {loading && <div className="mt-5 space-y-3"><Skeleton className="h-5 w-32" /><Skeleton className="h-24 w-full rounded-2xl" /></div>}
        </div>
      </div>
    </div>
  );
}
