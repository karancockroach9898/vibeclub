import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { apiFetch } from '../lib/api';

export default function AiPage() {
  const { user } = useAuth();
  const [mode, setMode] = useState('match');
  const [action, setAction] = useState('plan');
  const [query, setQuery] = useState('');
  const [reply, setReply] = useState('');
  const [openGroups, setOpenGroups] = useState([]);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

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
        <div className="rounded-xl border border-slate-200 bg-white p-8">
          <h1 className="text-xl font-bold text-slate-900">AI Co-Pilot</h1>
          <p className="mt-2 text-sm text-slate-600">
            Sign in to match with open startup groups or generate a 3-step MVP plan.
          </p>
          <Link
            to="/auth"
            className="mt-4 inline-block rounded-md bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700"
          >
            Sign in
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-4xl px-4 py-6">
      <h1 className="text-2xl font-bold text-slate-900">AI Co-Pilot</h1>
      <p className="text-sm text-slate-600">
        Powered by Gemini via the VibeClub backend (API key stays server-side).
      </p>

      <div className="mt-5 rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => {
              setMode('match');
              setError('');
              setReply('');
            }}
            className={`rounded-md px-3.5 py-1.5 text-sm font-medium ${
              mode === 'match'
                ? 'bg-slate-900 text-white'
                : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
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
            className={`rounded-md px-3.5 py-1.5 text-sm font-medium ${
              mode === 'startup'
                ? 'bg-slate-900 text-white'
                : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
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
                className={`rounded-full border px-3 py-1 font-medium ${
                  action === item.id
                    ? 'border-indigo-600 bg-indigo-50 text-indigo-700'
                    : 'border-slate-200 text-slate-600 hover:bg-slate-50'
                }`}
              >
                {item.label}
              </button>
            ))}
          </div>
        )}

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
            className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
          />
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs text-slate-400">{query.length}/1000</span>
            <button
              type="submit"
              disabled={loading || !query.trim()}
              className="rounded-md bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700 disabled:opacity-50"
            >
              {loading ? 'Thinking...' : mode === 'match' ? 'Find Matches' : 'Generate'}
            </button>
          </div>
        </form>

        {error && (
          <div className="mt-4 rounded-md border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-800">
            {error}
          </div>
        )}

        {reply && (
          <div className="mt-5 rounded-lg border border-slate-200 bg-slate-50 p-4">
            <div className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-500">
              Gemini Response
            </div>
            <div className="whitespace-pre-wrap text-sm leading-relaxed text-slate-800">
              {reply}
            </div>
          </div>
        )}

        {openGroups.length > 0 && (
          <div className="mt-5">
            <div className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-500">
              Open Groups Checked
            </div>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              {openGroups.map((g) => (
                <Link
                  key={g._id}
                  to={`/groups/${g._id}`}
                  className="flex items-center justify-between rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm hover:border-indigo-300"
                >
                  <div className="min-w-0">
                    <div className="truncate font-medium text-slate-900">{g.title}</div>
                    <div className="text-xs text-slate-500">
                      #{g.vibeTag} · {g.stage}
                    </div>
                  </div>
                  <span className="shrink-0 text-xs font-medium text-emerald-700">
                    {g.spotsLeft} left
                  </span>
                </Link>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
