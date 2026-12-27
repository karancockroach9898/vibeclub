import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Sparkles } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { apiFetch } from '../lib/api';
import Skeleton from '../components/Skeleton';

function InlineMarkdown({ text }) {
  return String(text).split(/(\*\*[^*]+\*\*|`[^`]+`)/g).map((part, index) => {
    if (part.startsWith('**') && part.endsWith('**')) {
      return <strong key={index} className="font-semibold text-ink">{part.slice(2, -2)}</strong>;
    }
    if (part.startsWith('`') && part.endsWith('`')) {
      return <code key={index} className="rounded bg-canvas px-1.5 py-0.5 font-mono text-xs text-ink">{part.slice(1, -1)}</code>;
    }
    return <span key={index}>{part}</span>;
  });
}

function MarkdownReply({ content }) {
  return String(content).split(/```/).map((block, blockIndex) => {
    if (blockIndex % 2 === 1) {
      const newline = block.indexOf('\n');
      const firstLine = newline < 0 ? '' : block.slice(0, newline).trim();
      const code = newline >= 0 && /^[a-z0-9+#.-]+$/i.test(firstLine) ? block.slice(newline + 1) : block;
      return <pre key={blockIndex} className="my-3 overflow-x-auto rounded-xl border border-line bg-[#09090B] p-4 font-mono text-xs leading-6 text-[#FAFAFA]"><code>{code.trim()}</code></pre>;
    }
    return block.split('\n').map((line, lineIndex) => {
      const text = line.replace(/^#{1,3}\s+/, '').replace(/^[-*]\s+/, '');
      if (!text.trim()) return <div key={`${blockIndex}-${lineIndex}`} className="h-2" />;
      const isHeading = /^#{1,3}\s+/.test(line);
      const isBullet = /^[-*]\s+/.test(line);
      return (
        <p key={`${blockIndex}-${lineIndex}`} className={`${isHeading ? 'mt-4 font-semibold text-ink' : ''} ${isBullet ? 'pl-4 before:mr-2 before:content-["•"]' : ''}`}>
          <InlineMarkdown text={text} />
        </p>
      );
    });
  });
}

export default function AiPage() {
  const { user } = useAuth();
  const [mode, setMode] = useState('match');
  const [action, setAction] = useState('plan');
  const [query, setQuery] = useState('');
  const [reply, setReply] = useState('');
  const [openGroups, setOpenGroups] = useState([]);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [usage, setUsage] = useState(null);
  useEffect(() => {
    if (!user) return;
    const controller = new AbortController();
    apiFetch('/api/ai/usage', { signal: controller.signal }).then(setUsage).catch(() => {});
    return () => controller.abort();
  }, [user?._id]);
  const starterPrompts = [
    { label: 'Find me a SaaS co-founder', mode: 'match', action: 'plan', query: 'Find me a SaaS co-founder' },
    { label: 'Critique my landing page pitch', mode: 'startup', action: 'idea', query: 'Critique my landing page pitch: ' },
    { label: 'Generate a 3-day launch plan', mode: 'startup', action: 'plan', query: 'Generate a 3-day launch plan for ' },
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
      if (data.usage) setUsage(data.usage);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  if (!user) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-12 text-center">
        <div className="rounded-2xl border border-line bg-surface p-8 shadow-card">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-accent-soft text-accent"><Sparkles size={23} /></div>
          <h1 className="mt-4 text-xl font-extrabold text-ink">Meet your AI Co-Pilot</h1>
          <p className="mt-2 text-sm text-muted">
            Sign in to match with open startup groups or generate a 3-step MVP plan.
          </p>
          <Link
            to="/auth"
            className="mt-4 inline-flex items-center gap-2 rounded-full bg-accent px-5 py-2.5 text-sm font-bold text-white hover:bg-accent-hover"
          >
            Sign in <ArrowRight size={16} />
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-3xl px-4 py-6 sm:px-7 md:py-10">
      <div className="mb-5">
        <div>
          <div className="mb-2 inline-flex items-center gap-2 rounded-full bg-accent-soft px-3 py-1.5 text-xs font-semibold text-accent"><Sparkles size={14} />AI Co-Pilot</div>
          <h1 className="text-3xl font-extrabold tracking-tight text-ink sm:text-4xl">What are you dreaming up?</h1>
          <p className="mt-2 max-w-xl text-sm text-muted">Find your people, explore an idea, or make a plan for what comes next.</p>
        </div>
      </div>

      <div className="rounded-2xl border border-line bg-surface p-4 shadow-card sm:p-6">
        {usage && <div className="mb-5 rounded-xl border border-line bg-canvas p-3">
          <div className="flex justify-between text-xs font-semibold text-muted"><span>Daily AI allowance</span><span>{Math.max(0, usage.limit - usage.used)} of {usage.limit} remaining</span></div>
          <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-line"><div className="h-full rounded-full bg-accent" style={{ width: `${Math.min(100, usage.used / usage.limit * 100)}%` }} /></div>
          <p className="mt-1 text-[10px] text-muted">Resets at UTC midnight</p>
        </div>}
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => {
              setMode('match');
              setError('');
              setReply('');
            }}
            className={`rounded-full px-4 py-2 text-sm font-semibold transition-colors ${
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
            className={`rounded-full px-4 py-2 text-sm font-semibold transition-colors ${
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
                className="inline-flex items-center gap-2 rounded-2xl border border-line bg-canvas px-3 py-2.5 text-xs font-semibold text-muted transition hover:border-accent hover:text-ink"
              >
                <span>{prompt.label}</span><ArrowRight size={14} />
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
            className="w-full rounded-2xl border border-line bg-canvas px-4 py-3 text-sm text-ink placeholder:text-muted focus:border-accent focus:outline-none"
          />
          <div className="flex items-center justify-between gap-2">
            <span className="font-mono text-[10px] text-muted">{query.length}/1000</span>
            <button
              type="submit"
              disabled={loading || !query.trim()}
              className="rounded-full bg-accent px-5 py-2.5 text-sm font-bold text-accent-ink transition-colors hover:bg-accent-hover disabled:opacity-50"
            >
              {loading ? 'Working...' : mode === 'match' ? 'Find my crew' : 'Make a plan'} <ArrowRight size={16} />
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
            <div className="mb-3 flex items-center gap-2 border-b border-line pb-3 text-sm font-bold text-ink"><Sparkles size={17} className="text-accent" />A thought to get you started</div>
            <div className="whitespace-pre-wrap text-sm leading-relaxed text-ink">
              <MarkdownReply content={reply} />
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
                  className="flex items-center justify-between rounded-2xl border border-line bg-canvas px-4 py-3 text-sm transition-colors hover:border-accent"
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
  );
}
