import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowRight, BookOpen, Eye, EyeOff, MessageCircle, UsersRound } from 'lucide-react';
import { useAuth } from '../context/AuthContext';

const COMMUNITY_PILLARS = [
  { icon: UsersRound, title: 'Find your circle', detail: 'Small rooms built around shared momentum.' },
  { icon: MessageCircle, title: 'Build in the open', detail: 'Trade feedback and keep each other moving.' },
  { icon: BookOpen, title: 'Share what you learn', detail: 'Turn the messy middle into useful notes.' },
];

export default function AuthPage() {
  const { login, signup, bannedMessage } = useAuth();
  const navigate = useNavigate();

  const [mode, setMode] = useState('login');
  const [showPassword, setShowPassword] = useState(false);
  const [form, setForm] = useState({
    name: '',
    email: '',
    password: '',
    skills: '',
    vibeTag: '',
    bio: '',
  });
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  function update(field, value) {
    setForm((prev) => ({ ...prev, [field]: value }));
  }

  function changeMode(nextMode) {
    setMode(nextMode);
    setError('');
    setShowPassword(false);
  }

  async function handleSubmit(event) {
    event.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      if (mode === 'login') {
        await login(form.email, form.password);
      } else {
        await signup({
          name: form.name,
          email: form.email,
          password: form.password,
          skills: form.skills,
          vibeTag: form.vibeTag,
          bio: form.bio,
        });
      }
      navigate('/explore');
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="mx-auto max-w-[1050px] px-4 py-6 sm:px-7 sm:py-10">
      <div className="mb-5 flex items-center gap-2.5 px-1 md:hidden">
        <span className="flex h-8 w-8 items-center justify-center rounded-[11px] bg-accent text-sm font-bold text-white">V</span>
        <span className="text-sm font-bold tracking-tight text-ink">VibeClub</span>
      </div>
      <div className="grid overflow-hidden rounded-[26px] border border-line bg-surface shadow-card md:min-h-[640px] md:grid-cols-[0.95fr_1.05fr]">
        <aside className="auth-artwork relative hidden flex-col justify-between overflow-hidden p-9 md:flex lg:p-11">
          <div className="relative z-10 flex items-center gap-3 text-ink">
            <span className="flex h-9 w-9 items-center justify-center rounded-[12px] bg-accent text-base font-bold text-white">V</span>
            <span className="text-lg font-bold tracking-tight">VibeClub</span>
          </div>
          <div className="auth-artwork-orbit absolute -right-24 top-20 h-80 w-80 rounded-full border border-accent/20" aria-hidden="true" />
          <div className="auth-artwork-orbit absolute -right-10 top-32 h-52 w-52 rounded-full border border-accent/20" aria-hidden="true" />
          <div className="relative z-10 max-w-md">
            <p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-accent">For the people who make things</p>
            <h1 className="mt-4 text-4xl font-bold leading-[1.08] tracking-[-0.05em] text-ink lg:text-[46px]">
              Good ideas grow better together.
            </h1>
            <p className="mt-4 max-w-sm text-sm leading-6 text-muted">
              A calm corner of the internet for early builders to meet, make progress, and share the work.
            </p>
          </div>
          <div className="relative z-10 space-y-4">
            {COMMUNITY_PILLARS.map(({ icon: Icon, title, detail }) => (
              <div key={title} className="flex items-start gap-3">
                <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-line bg-surface/70 text-accent"><Icon size={16} strokeWidth={1.75} /></span>
                <div><p className="text-xs font-semibold text-ink">{title}</p><p className="mt-0.5 text-[11px] leading-5 text-muted">{detail}</p></div>
              </div>
            ))}
          </div>
          <span className="absolute -bottom-28 -left-20 h-64 w-64 rounded-full bg-[#34796C]/10 blur-2xl" aria-hidden="true" />
        </aside>

        <section className="flex items-center justify-center p-5 sm:p-8 md:p-10 lg:p-14">
          <div className="w-full max-w-[390px]">
            <p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-muted">{mode === 'login' ? 'Welcome back' : 'Get started'}</p>
            <h2 className="mt-2 text-[28px] font-bold leading-tight tracking-[-0.04em] text-ink">
              {mode === 'login' ? 'Pick up where you left off.' : 'Make room for what’s next.'}
            </h2>
            <p className="mt-2 text-sm leading-6 text-muted">
              {mode === 'login' ? 'Your rooms, conversations, and build notes are right here.' : 'Create your builder profile and find a good team to build with.'}
            </p>

            <div className="mt-7 flex gap-1 border-b border-line">
              {[
                ['login', 'Log in'],
                ['signup', 'Create account'],
              ].map(([value, label]) => (
                <button
                  key={value}
                  type="button"
                  onClick={() => changeMode(value)}
                  aria-pressed={mode === value}
                  className={`relative -mb-px rounded-t-lg px-4 py-3 text-xs font-semibold transition-colors ${mode === value ? 'border-b-2 border-accent text-accent' : 'text-muted hover:text-ink'}`}
                >
                  {label}
                </button>
              ))}
            </div>

            {(bannedMessage || error) && (
              <div role="alert" className="mt-5 rounded-xl border border-red-500/20 bg-red-500/5 px-3.5 py-3 text-sm text-red-700 dark:text-red-300">
                {error || bannedMessage}
              </div>
            )}

            <form onSubmit={handleSubmit} className="mt-5 space-y-4">
              {mode === 'signup' && (
                <label className="block text-xs font-semibold text-ink">
                  Your name
                  <input
                    type="text"
                    required
                    autoComplete="name"
                    value={form.name}
                    onChange={(event) => update('name', event.target.value)}
                    className="mt-1.5 w-full rounded-xl border border-line bg-canvas px-3.5 py-3 text-sm font-normal text-ink placeholder:text-muted focus:border-accent focus:bg-surface focus:outline-none"
                    placeholder="How people know you"
                  />
                </label>
              )}

              <label className="block text-xs font-semibold text-ink">
                Email address
                <input
                  type="email"
                  required
                  autoComplete="email"
                  value={form.email}
                  onChange={(event) => update('email', event.target.value)}
                  className="mt-1.5 w-full rounded-xl border border-line bg-canvas px-3.5 py-3 text-sm font-normal text-ink placeholder:text-muted focus:border-accent focus:bg-surface focus:outline-none"
                  placeholder="you@example.com"
                />
              </label>

              <label className="block text-xs font-semibold text-ink">
                Password
                <span className="relative mt-1.5 block">
                  <input
                    type={showPassword ? 'text' : 'password'}
                    required
                    minLength={6}
                    autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
                    value={form.password}
                    onChange={(event) => update('password', event.target.value)}
                    className="w-full rounded-xl border border-line bg-canvas px-3.5 py-3 pr-11 text-sm font-normal text-ink placeholder:text-muted focus:border-accent focus:bg-surface focus:outline-none"
                    placeholder="At least 6 characters"
                  />
                  <button type="button" onClick={() => setShowPassword((visible) => !visible)} aria-label={showPassword ? 'Hide password' : 'Show password'} title={showPassword ? 'Hide password' : 'Show password'} className="absolute inset-y-0 right-1 inline-flex w-9 items-center justify-center rounded-lg text-muted hover:bg-surface hover:text-ink">
                    {showPassword ? <EyeOff size={17} strokeWidth={1.75} /> : <Eye size={17} strokeWidth={1.75} />}
                  </button>
                </span>
              </label>

              {mode === 'signup' && (
                <>
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <label className="block text-xs font-semibold text-ink">
                      Vibe
                      <input type="text" value={form.vibeTag} onChange={(event) => update('vibeTag', event.target.value)} placeholder="e.g. Climate tech" className="mt-1.5 w-full rounded-xl border border-line bg-canvas px-3.5 py-3 text-sm font-normal text-ink placeholder:text-muted focus:border-accent focus:bg-surface focus:outline-none" />
                    </label>
                    <label className="block text-xs font-semibold text-ink">
                      Skills
                      <input type="text" value={form.skills} onChange={(event) => update('skills', event.target.value)} placeholder="React, product..." className="mt-1.5 w-full rounded-xl border border-line bg-canvas px-3.5 py-3 text-sm font-normal text-ink placeholder:text-muted focus:border-accent focus:bg-surface focus:outline-none" />
                    </label>
                  </div>
                  <label className="block text-xs font-semibold text-ink">
                    A little about you <span className="font-normal text-muted">(optional)</span>
                    <textarea rows={3} maxLength={500} value={form.bio} onChange={(event) => update('bio', event.target.value)} placeholder="What are you building or hoping to find?" className="mt-1.5 w-full resize-y rounded-xl border border-line bg-canvas px-3.5 py-3 text-sm font-normal leading-5 text-ink placeholder:text-muted focus:border-accent focus:bg-surface focus:outline-none" />
                  </label>
                </>
              )}

              <button type="submit" disabled={submitting} className="mt-1 inline-flex w-full items-center justify-center gap-2 rounded-xl bg-accent px-4 py-3 text-sm font-semibold text-white transition-colors hover:bg-accent-hover disabled:cursor-wait disabled:opacity-60">
                {submitting ? 'One moment…' : mode === 'login' ? 'Log in to VibeClub' : 'Create your account'}
                {!submitting && <ArrowRight size={16} strokeWidth={1.8} />}
              </button>
            </form>
            <p className="mt-5 text-center text-[11px] leading-5 text-muted">A thoughtful community for early-stage builders. No noise, just progress.</p>
          </div>
        </section>
      </div>
    </div>
  );
}
