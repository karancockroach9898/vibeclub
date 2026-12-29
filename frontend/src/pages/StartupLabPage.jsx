import { useEffect, useMemo, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import {
  Bookmark, Bot, Check, ChevronRight, Lightbulb, Map, Megaphone, Plus, Rocket, Send, Sparkles, Trash2,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../components/Toast';
import { apiFetch } from '../lib/api';
import { Button, EmptyState, Field, Input, Modal, Select, Textarea } from '../components/ui';
import { useLocalState, uid } from '../lib/localStore';
import { StickerBadge } from '../components/Stickers';

const CONFETTI_COLORS = ['#FF4D6D', '#FFB020', '#2D8CFF', '#10C971', '#7B61FF', '#FFC800'];
function ConfettiBurst({ burstKey, stickerId = 'party' }) {
  const pieces = useMemo(() => Array.from({ length: 28 }, (_, i) => ({
    left: `${(i * 37 + 5) % 96}%`,
    delay: `${((i * 13) % 40) / 100}s`,
    color: CONFETTI_COLORS[i % CONFETTI_COLORS.length],
    round: i % 3 === 0,
  })), [burstKey]);
  return (
    <div key={burstKey} className="pointer-events-none fixed inset-x-0 top-0 z-[90] h-[46vh] overflow-visible" aria-hidden="true">
      <div className="award-in absolute left-1/2 top-3 -translate-x-1/2">
        <StickerBadge stickerId={stickerId} size={34} />
      </div>
      {pieces.map((p, i) => (
        <span key={i} className="confetti-piece" style={{ left: p.left, background: p.color, animationDelay: p.delay, borderRadius: p.round ? '50%' : '3px' }} />
      ))}
    </div>
  );
}

const TOOLS = [
  { id: 'ideas', label: 'Idea Generator', desc: 'Skills + budget → structured ideas', icon: Lightbulb, tile: 'tool-tile-green' },
  { id: 'guide', label: '0-to-1 Startup Guide', desc: 'The full roadmap, India + global', icon: Map, tile: 'tool-tile-purple' },
  { id: 'mvp', label: 'MVP Tech & Cost Planner', desc: 'Simplest ₹0 stack for your idea', icon: Rocket, tile: 'tool-tile-blue' },
  { id: 'pitch', label: 'Pitch & Roast Coach', desc: 'SWOT, competitors, 60-sec pitch', icon: Megaphone, tile: 'tool-tile-coral' },
];

const GUIDE = [
  {
    id: 'validate', title: '1. Find & Validate the Problem',
    tasks: ['Write the problem in one sentence (who hurts, how often, what it costs them)', 'Interview 5 people with that problem — ask about past behaviour, not opinions', 'Charge test: pre-sell, collect ₹99 deposits, or get 10 waitlist emails with a price shown'],
  },
  {
    id: 'mvp', title: '2. Build the MVP Fast',
    tasks: ['Pick ONE core action the product must do well; cut everything else', 'Build on a ₹0 stack (free tiers) and ship in 7–14 days', 'Put it in front of your interviewees the day it works'],
  },
  {
    id: 'legal', title: '3. Legal & Registration Basics',
    tasks: ['India: register as OPC / Private Limited or start as a proprietor; GST only above thresholds / for interstate sales', 'Global: simple LLC or your local equivalent + a privacy policy page', 'Open a separate bank account and keep invoices from day one'],
  },
  {
    id: 'users', title: '4. Get Your First 100 Users for ₹0',
    tasks: ['Post build logs in 3 communities where your users already hang out', 'Offer free onboarding calls to the first 20 users; fix what breaks', 'Ask every happy user for ONE introduction'],
  },
  {
    id: 'pricing', title: '5. Pricing & Pitching',
    tasks: ['Price from value, not cost — start higher than feels comfortable', 'Write a 60-second pitch: problem → demo → price → ask', 'Close with a specific next step and a date'],
  },
];

function Badge({ children, tone = 'bg-accent-soft text-accent' }) {
  return <span className={`inline-flex items-center rounded-full px-2.5 py-1 text-[11px] font-bold ${tone}`}>{children}</span>;
}
function PanelCard({ title, children }) {
  return (
    <section className="rounded-2xl border border-line bg-surface p-4 sm:p-5">
      <h3 className="text-[15px] font-extrabold tracking-tight text-ink">{title}</h3>
      <div className="mt-2">{children}</div>
    </section>
  );
}

async function askAi(user, query, action = 'plan') {
  if (!user) return null;
  try {
    const data = await apiFetch('/api/ai', { method: 'POST', body: { mode: 'startup', action, query: String(query).slice(0, 1000) } });
    return data?.reply || null;
  } catch { return null; }
}

function generateIdeas({ skills, interests, budget }) {
  const s = (skills || 'general tech').trim();
  const i = (interests || 'everyday problems').trim();
  const b = budget || '₹0–₹10k';
  const bases = [
    {
      title: `Micro-tool for ${i.split(',')[0].trim() || 'busy teams'}`,
      problem: `People in ${i} waste hours on a repetitive manual task every week.`,
      solution: `A single-purpose web tool that automates that task using ${s}.`,
      users: `Small teams and freelancers in ${i}.`,
      revenue: '₹199–₹499/month subscription after a free tier.',
      difficulty: 'Easy · 2–3 weeks',
    },
    {
      title: `${i.split(',')[0].trim() || 'Local'} concierge on WhatsApp first`,
      problem: 'Existing apps charge commissions and feel complicated for first-time buyers.',
      solution: `Start with a WhatsApp intake + ${s} automation behind the scenes; a website only after repeat orders.`,
      users: `Local customers in ${i} who already buy on chat.`,
      revenue: '5–10% commission or a flat ₹99/order management fee.',
      difficulty: 'Medium · 3–4 weeks',
    },
    {
      title: `Template + dashboard pack for ${s.split(',')[0].trim()} beginners`,
      problem: 'Beginners copy random tutorials and get stuck on setup, pricing and first users.',
      solution: `Sell a done-for-you kit: starter template, checklist, and a simple tracker — built with ${s}.`,
      users: `Students and career-switchers learning ${s}.`,
      revenue: 'One-time ₹999–₹2,999 kit, then ₹299/month updates.',
      difficulty: 'Easy · 1–2 weeks',
    },
  ];
  return bases.map((x) => ({ ...x, budget: b }));
}

export default function StartupLabPage() {
  const { user } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const [tool, setTool] = useState('ideas');
  const [ideas, setIdeas] = useLocalState('vibeclub_startup_ideas_v1', []);
  const [roadmap, setRoadmap] = useLocalState('vibeclub_roadmap_v1', { done: {}, custom: [] });
  const [ideaModal, setIdeaModal] = useState(false);
  const [ideaForm, setIdeaForm] = useState({ title: '', problem: '', audience: '', revenue: '', difficulty: 'Medium', notes: '' });
  const [selectedIdea, setSelectedIdea] = useState(null);
  const [award, setAward] = useState(null);
  function celebrate(stickerId = 'party') {
    setAward({ stickerId, key: Date.now() });
    window.setTimeout(() => setAward(null), 2400);
  }

  // Idea generator inputs
  const [gen, setGen] = useState({ skills: '', interests: '', budget: '₹0–₹10k' });
  const [generated, setGenerated] = useState([]);
  const [genNote, setGenNote] = useState('');

  // MVP + Pitch inputs
  const [ideaText, setIdeaText] = useState('');
  const [pitchText, setPitchText] = useState('');
  const [mvpType, setMvpType] = useState('Web app');
  const [aiNote, setAiNote] = useState('');
  const [busy, setBusy] = useState(false);

  // Guide custom task
  const [customTask, setCustomTask] = useState('');
  const [customStage, setCustomStage] = useState('validate');

  // Chat
  const [messages, setMessages] = useState([
    { role: 'ai', title: 'Hey, I am your co-pilot', steps: ['Tell me your idea in one line — or tap a quick action below.', 'I will break it into validation, MVP, pricing and first-users steps.', 'Sign in anytime for live AI answers on top of these playbooks.'] },
  ]);
  const [chatDraft, setChatDraft] = useState('');

  useEffect(() => {
    const open = () => { setIdeaModal(true); };
    window.addEventListener('vibeclub:startup:add-idea', open);
    return () => window.removeEventListener('vibeclub:startup:add-idea', open);
  }, []);
  useEffect(() => {
    if (params.get('add') === 'idea') {
      setIdeaModal(true);
      params.delete('add'); setParams(params, { replace: true });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const doneCount = useMemo(() => {
    let n = 0; let total = 0;
    for (const stage of GUIDE) {
      const tasks = [...stage.tasks, ...(roadmap.custom || []).filter((t) => t.stageId === stage.id).map((t) => t.text)];
      total += tasks.length;
      tasks.forEach((t) => { if (roadmap.done?.[`${stage.id}:${t}`]) n += 1; });
    }
    return { n, total };
  }, [roadmap]);

  function toggleTask(stageId, text) {
    const key = `${stageId}:${text}`;
    const willDone = !roadmap.done?.[key];
    setRoadmap((c) => ({ ...c, done: { ...(c.done || {}), [key]: willDone } }));
    if (willDone) celebrate('nailed');
  }
  function addCustomTask(e) {
    e.preventDefault();
    if (!customTask.trim()) return;
    setRoadmap((c) => ({ ...c, custom: [...(c.custom || []), { id: uid(), stageId: customStage, text: customTask.trim() }] }));
    setCustomTask('');
    toast('Added to your roadmap.', 'success');
  }
  function removeCustom(id) {
    setRoadmap((c) => ({ ...c, custom: (c.custom || []).filter((t) => t.id !== id) }));
  }

  async function runGenerator(e) {
    e.preventDefault();
    setGenerated(generateIdeas(gen));
    setGenNote('');
    const live = await askAi(user, `Generate 3 startup ideas for someone with skills: ${gen.skills}, interests: ${gen.interests}, budget: ${gen.budget}. Each: problem, solution, target users, revenue model, difficulty.`, 'idea');
    if (live) setGenNote(live);
  }
  function saveIdea(idea) {
    setIdeas((c) => [{ id: uid(), ...idea, notes: idea.notes || '', createdAt: new Date().toISOString() }, ...c]);
    toast('Saved to My Ideas.', 'success');
    celebrate('gem');
    setTool('ideas');
    document.getElementById('my-ideas')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }
  function addManualIdea(e) {
    e.preventDefault();
    if (!ideaForm.title.trim()) return;
    saveIdea({ ...ideaForm, title: ideaForm.title.trim() });
    setIdeaModal(false);
    setIdeaForm({ title: '', problem: '', audience: '', revenue: '', difficulty: 'Medium', notes: '' });
  }
  function deleteIdea(id) { setIdeas((c) => c.filter((i) => i.id !== id)); if (selectedIdea?.id === id) setSelectedIdea(null); }
  function updateNotes(id, notes) { setIdeas((c) => c.map((i) => i.id === id ? { ...i, notes } : i)); }

  function runToolOnIdea(idea, target) {
    setSelectedIdea(idea);
    const text = `${idea.title}. Problem: ${idea.problem || ''} For: ${idea.audience || ''}`;
    if (target === 'mvp') { setIdeaText(text); setTool('mvp'); }
    if (target === 'pitch') { setPitchText(text); setTool('pitch'); }
    if (target === 'chat') { sendChat(`Help me validate this idea: ${text}`); setTool('chat'); }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  async function runPlanner(kind) {
    setBusy(true); setAiNote('');
    const src = kind === 'pitch' ? pitchText : ideaText;
    const live = await askAi(user,
      kind === 'pitch'
        ? `Roast and improve this startup idea with a SWOT, top 3 competitor types, monetization strategy and a 60-second elevator pitch: ${src}`
        : `Recommend the simplest ${mvpType} stack (frontend, backend, database, free hosting) and a 2-week build plan for: ${src}`, kind === 'pitch' ? 'pitch' : 'plan');
    if (live) setAiNote(live);
    setBusy(false);
  }

  function localChatReply(q) {
    const t = q.toLowerCase();
    if (t.includes('price') || t.includes('pricing') || t.includes('revenue') || t.includes('money')) {
      return { title: 'Pricing playbook', steps: ['Price from the outcome: what is this worth if it saves 2 hours/week?', 'Start with 3 tiers; anchor high, discount only the annual plan.', 'Charge the first 10 users something — free feedback is the expensive kind.', 'Target math: 100 users × ₹299 = ₹29,900/month before ads.'] };
    }
    if (t.includes('legal') || t.includes('register') || t.includes('india') || t.includes('gst')) {
      return { title: 'Legal basics (India + global)', steps: ['Start lean: proprietor/freelance invoicing is fine until revenue is real.', 'OPC / Private Limited when you need co-founders, funding, or liability cover.', 'GST registration applies at thresholds and for interstate/e-commerce sales — check yours before selling online.', 'Globally: a local sole-trader or LLC + a clear privacy policy covers most early MVPs.'] };
    }
    if (t.includes('user') || t.includes('customer') || t.includes('launch') || t.includes('100')) {
      return { title: 'First 100 users for ₹0', steps: ['List 10 communities where your users already ask questions.', 'Post one honest build log per week; reply to every comment within a day.', 'Offer a free 15-minute onboarding call to the first 20 users.', 'Turn every happy user into one introduction. Referrals beat ads at this stage.'] };
    }
    if (t.includes('mvp') || t.includes('build') || t.includes('tech') || t.includes('stack')) {
      return { title: 'Build the MVP in 2 weeks', steps: ['Week 1: auth + the ONE core screen. Nothing else.', 'Ship on free tiers (hosting + database) so cost stays ₹0.', 'Week 2: payments or waitlist email capture, then launch to your interview list.'] };
    }
    if (t.includes('validate') || t.includes('idea')) {
      return { title: 'Validate before you build', steps: ['Talk to 5 people with the problem this week — ask what they tried last, not what they would buy.', 'Show a landing page with a price and a "Join" button; measure clicks.', 'Ask for a refundable ₹99 deposit. Money answers what opinions cannot.'] };
    }
    return { title: 'Your next 3 moves', steps: [`Restate it: "${q.slice(0, 120)}" — can a stranger repeat it back?`, 'Book 5 problem interviews in the next 7 days.', 'Ship one ugly-but-working version to those 5 people within 14 days.'] };
  }

  async function sendChat(raw) {
    const q = String(raw || '').trim();
    if (!q) return;
    setMessages((c) => [...c, { role: 'me', title: q, steps: [] }]);
    setChatDraft('');
    const live = await askAi(user, q, 'plan');
    if (live) {
      setMessages((c) => [...c, { role: 'ai', title: 'Co-pilot reply', steps: live.split(/\n+/).map((s) => s.replace(/^[-*•]\s*/, '').trim()).filter(Boolean).slice(0, 8) }]);
    } else {
      setMessages((c) => [...c, { role: 'ai', ...localChatReply(q) }]);
    }
  }

  const pitch = pitchText.trim();
  const pitchLines = pitch ? pitch.replace(/\s+/g, ' ') : '';

  return (
    <div className="mx-auto w-full max-w-4xl px-4 py-5 md:py-6">
      {award && <ConfettiBurst burstKey={award.key} stickerId={award.stickerId} />}
      {/* Tools hub */}
      <section className="rounded-2xl border border-line bg-surface p-4 sm:p-5" aria-label="Startup tools">
        <div className="flex items-center justify-between gap-3">
          <div>
            <h2 className="text-[16px] font-extrabold tracking-tight text-ink">Startup Lab</h2>
            <p className="text-[12px] text-muted">Playbooks, planners and a co-pilot for going 0 to 1.</p>
          </div>
          {selectedIdea && <Badge>{`Working on: ${selectedIdea.title.slice(0, 28)}`}</Badge>}
        </div>
        <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-4">
          {TOOLS.map((t) => {
            const Icon = t.icon;
            const active = tool === t.id;
            return (
              <button key={t.id} type="button" onClick={() => setTool(t.id)} aria-pressed={active}
                className={`tool-tile !items-start !gap-2 !p-3 text-left ${active ? 'bg-canvas ring-2 ring-accent/40' : ''}`}>
                <span className={`tool-tile-icon ${t.tile}`}><Icon size={22} strokeWidth={1.9} aria-hidden="true" /></span>
                <span className="text-[13px] font-bold leading-tight text-ink">{t.label}</span>
                <span className="text-[11px] leading-snug text-muted">{t.desc}</span>
              </button>
            );
          })}
        </div>
        <button type="button" onClick={() => setTool('chat')} aria-pressed={tool === 'chat'}
          className={`mt-3 flex w-full items-center gap-3 rounded-2xl border px-4 py-3 text-left transition-all active:scale-[0.99] ${tool === 'chat' ? 'border-accent bg-accent-soft' : 'border-line bg-canvas hover:border-accent/50'}`}>
          <span className="tool-tile-icon tool-tile-amber !h-10 !w-10"><Bot size={19} /></span>
          <span className="flex-1">
            <span className="block text-sm font-bold text-ink">AI Co-Pilot Chat</span>
            <span className="block text-xs text-muted">Ask anything — validation, pricing, legal, first users.</span>
          </span>
          <ChevronRight size={16} className="text-subtle" />
        </button>
      </section>

      <div className="mt-4 space-y-4">
        {tool === 'ideas' && (
          <>
            <PanelCard title="Idea Generator">
              <form onSubmit={runGenerator} className="grid gap-3 sm:grid-cols-3">
                <Field label="Your skills" htmlFor="gen-skills">
                  {({ id }) => <Input id={id} value={gen.skills} onChange={(e) => setGen({ ...gen, skills: e.target.value })} placeholder="React, sales, video…" />}
                </Field>
                <Field label="Your interests / market" htmlFor="gen-interests">
                  {({ id }) => <Input id={id} value={gen.interests} onChange={(e) => setGen({ ...gen, interests: e.target.value })} placeholder="Hostels, kirana stores, study groups…" />}
                </Field>
                <Field label="Budget" htmlFor="gen-budget">
                  {({ id }) => (
                    <Select id={id} value={gen.budget} onChange={(e) => setGen({ ...gen, budget: e.target.value })}>
                      <option>₹0–₹10k</option><option>₹10k–₹50k</option><option>₹50k+</option><option>Just my time</option>
                    </Select>
                  )}
                </Field>
                <div className="sm:col-span-3">
                  <Button type="submit" leftIcon={<Sparkles size={16} />}>Generate ideas</Button>
                  {!user && <span className="ml-3 text-xs text-muted">Sign in for live AI ideas on top of these.</span>}
                </div>
              </form>
              {genNote && <p className="mt-3 whitespace-pre-wrap rounded-2xl bg-canvas p-3 text-sm leading-relaxed text-ink">{genNote}</p>}
              <div className="mt-4 grid gap-3 md:grid-cols-3">
                {generated.map((idea) => (
                  <article key={idea.title} className="flex flex-col rounded-2xl border border-line bg-canvas p-4">
                    <h4 className="text-sm font-extrabold text-ink">{idea.title}</h4>
                    <dl className="mt-2 flex-1 space-y-2 text-[13px] leading-relaxed">
                      <div><dt className="font-bold text-muted">Problem</dt><dd className="text-ink">{idea.problem}</dd></div>
                      <div><dt className="font-bold text-muted">Solution</dt><dd className="text-ink">{idea.solution}</dd></div>
                      <div><dt className="font-bold text-muted">Target users</dt><dd className="text-ink">{idea.users}</dd></div>
                      <div><dt className="font-bold text-muted">Revenue model</dt><dd className="text-ink">{idea.revenue}</dd></div>
                    </dl>
                    <div className="mt-3 flex flex-wrap gap-1.5">
                      <Badge>{idea.difficulty}</Badge><Badge tone="bg-[#E6F9F0] text-[#0B7A4B]">{idea.budget}</Badge>
                    </div>
                    <Button size="sm" className="mt-3" variant="secondary" leftIcon={<Bookmark size={14} />} onClick={() => saveIdea({ title: idea.title, problem: idea.problem, audience: idea.users, revenue: idea.revenue, difficulty: idea.difficulty })}>Save to My Ideas</Button>
                  </article>
                ))}
              </div>
              {!generated.length && <p className="mt-2 text-sm text-muted">Add your skills and tap Generate — you will get 3 structured ideas you can save and roast.</p>}
            </PanelCard>
          </>
        )}

        {tool === 'guide' && (
          <PanelCard title="0-to-1 Startup Guide">
            <div className="flex flex-wrap items-center gap-2">
              <p className="text-sm text-muted">Your roadmap progress</p>
              <Badge>{doneCount.n}/{doneCount.total} done</Badge>
              <div className="h-2 min-w-32 flex-1 overflow-hidden rounded-full bg-line">
                <div className="h-full rounded-full bg-accent transition-[width]" style={{ width: `${doneCount.total ? Math.round((doneCount.n / doneCount.total) * 100) : 0}%` }} />
              </div>
            </div>
            <div className="mt-4 space-y-5">
              {GUIDE.map((stage) => {
                const custom = (roadmap.custom || []).filter((t) => t.stageId === stage.id);
                return (
                  <div key={stage.id}>
                    <h4 className="text-sm font-extrabold text-ink">{stage.title}</h4>
                    <ul className="mt-2 space-y-1.5">
                      {stage.tasks.map((task) => {
                        const done = Boolean(roadmap.done?.[`${stage.id}:${task}`]);
                        return (
                          <li key={task}>
                            <label className="flex cursor-pointer items-start gap-2.5 rounded-xl px-2 py-1.5 hover:bg-canvas">
                              <input type="checkbox" checked={done} onChange={() => toggleTask(stage.id, task)} className="mt-0.5 h-4.5 w-4.5 shrink-0 accent-[#7357FF]" />
                              <span className={`text-sm leading-relaxed ${done ? 'text-subtle line-through' : 'text-ink'}`}>{task}</span>
                            </label>
                          </li>
                        );
                      })}
                      {custom.map((task) => {
                        const done = Boolean(roadmap.done?.[`${stage.id}:${task.text}`]);
                        return (
                          <li key={task.id} className="flex items-center gap-1">
                            <label className="flex min-w-0 flex-1 cursor-pointer items-start gap-2.5 rounded-xl px-2 py-1.5 hover:bg-canvas">
                              <input type="checkbox" checked={done} onChange={() => toggleTask(stage.id, task.text)} className="mt-0.5 shrink-0 accent-[#7357FF]" />
                              <span className={`min-w-0 flex-1 text-sm leading-relaxed ${done ? 'text-subtle line-through' : 'text-ink'}`}>{task.text} <span className="rounded-full bg-accent-soft px-1.5 py-0.5 text-[10px] font-bold text-accent">Yours</span></span>
                            </label>
                            <button type="button" onClick={() => removeCustom(task.id)} aria-label="Remove task" className="rounded-full p-1.5 text-subtle hover:bg-canvas hover:text-danger"><Trash2 size={14} /></button>
                          </li>
                        );
                      })}
                    </ul>
                  </div>
                );
              })}
            </div>
            <form onSubmit={addCustomTask} className="mt-5 flex flex-col gap-2 rounded-2xl border border-dashed border-line bg-canvas p-3 sm:flex-row sm:items-end">
              <div className="sm:w-52">
                <Field label="Add to stage" htmlFor="custom-stage">
                  {({ id }) => (
                    <Select id={id} value={customStage} onChange={(e) => setCustomStage(e.target.value)}>
                      {GUIDE.map((s) => <option key={s.id} value={s.id}>{s.title}</option>)}
                    </Select>
                  )}
                </Field>
              </div>
              <div className="flex-1">
                <Field label="Your own task" htmlFor="custom-task">
                  {({ id }) => <Input id={id} value={customTask} onChange={(e) => setCustomTask(e.target.value)} placeholder="e.g. Interview 3 hostel wardens by Friday" />}
                </Field>
              </div>
              <Button type="submit" size="sm" disabled={!customTask.trim()} leftIcon={<Plus size={15} />}>Add task</Button>
            </form>
          </PanelCard>
        )}

        {tool === 'mvp' && (
          <PanelCard title="MVP Tech & Cost Planner">
            <form onSubmit={(e) => { e.preventDefault(); runPlanner('mvp'); }} className="space-y-3">
              <Field label="Your idea" htmlFor="mvp-idea">
                {({ id }) => <Textarea id={id} rows={2} value={ideaText} onChange={(e) => setIdeaText(e.target.value)} placeholder="One line: what it does, for whom…" />}
              </Field>
              <div className="flex flex-wrap items-end gap-3">
                <div className="w-48">
                  <Field label="Product type" htmlFor="mvp-type">
                    {({ id }) => (<Select id={id} value={mvpType} onChange={(e) => setMvpType(e.target.value)}><option>Web app</option><option>Mobile app</option><option>AI tool</option><option>Marketplace</option><option>WhatsApp-first</option></Select>)}
                  </Field>
                </div>
                <Button type="submit" loading={busy} disabled={!ideaText.trim()} leftIcon={<Rocket size={15} />}>Plan my stack</Button>
              </div>
            </form>
            <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              {[
                ['Frontend', mvpType === 'Mobile app' ? 'Flutter (one codebase) or React Native' : 'React + Vite (fast, free hosting)', '₹0'],
                ['Backend', 'Node/Express API — or Supabase if you want auth built-in', '₹0 on free tier'],
                ['Database', 'MongoDB Atlas / Postgres (Supabase) free tier', '₹0'],
                ['Hosting & Domain', 'Render / Railway free tier + a .com when you charge money', '₹0 → ~₹800/yr'],
              ].map(([k, v, cost]) => (
                <article key={k} className="rounded-2xl border border-line bg-canvas p-3.5">
                  <p className="text-xs font-bold uppercase tracking-wide text-muted">{k}</p>
                  <p className="mt-1.5 text-sm font-semibold leading-relaxed text-ink">{v}</p>
                  <span className="mt-2 inline-block"><Badge tone="bg-[#E6F9F0] text-[#0B7A4B]">{cost}</Badge></span>
                </article>
              ))}
            </div>
            <ol className="mt-4 list-decimal space-y-1.5 pl-5 text-sm leading-relaxed text-ink">
              <li><strong>Days 1–3:</strong> auth + the one core screen.</li>
              <li><strong>Days 4–8:</strong> the main workflow end-to-end (create → save → share).</li>
              <li><strong>Days 9–12:</strong> payments or email capture, error states, mobile polish.</li>
              <li><strong>Days 13–14:</strong> put it in front of 5 real users; fix the top 3 complaints.</li>
            </ol>
            {aiNote && <p className="mt-3 whitespace-pre-wrap rounded-2xl bg-canvas p-3 text-sm leading-relaxed text-ink">{aiNote}</p>}
          </PanelCard>
        )}

        {tool === 'pitch' && (
          <PanelCard title="Pitch & Roast Coach">
            <form onSubmit={(e) => { e.preventDefault(); runPlanner('pitch'); }} className="space-y-3">
              <Field label="Your idea / current pitch" htmlFor="pitch-idea">
                {({ id }) => <Textarea id={id} rows={3} value={pitchText} onChange={(e) => setPitchText(e.target.value)} placeholder="Paste your idea or pitch — honesty incoming…" />}
              </Field>
              <Button type="submit" loading={busy} disabled={!pitchText.trim()} leftIcon={<Megaphone size={15} />}>Roast & sharpen it</Button>
            </form>
            {pitch && (
              <div className="mt-4 space-y-3">
                <div className="grid gap-3 sm:grid-cols-2">
                  <div className="rounded-2xl border border-line bg-[#E6F9F0] p-3.5">
                    <p className="text-xs font-bold uppercase tracking-wide text-[#0B7A4B]">Strengths</p>
                    <ul className="mt-1.5 list-disc space-y-1 pl-4 text-sm text-ink"><li>Solves a named, frequent problem: “{pitchLines.slice(0, 90)}”</li><li>Can start with a ₹0 stack and a chat-first launch</li><li>Clear first customer type to interview this week</li></ul>
                  </div>
                  <div className="rounded-2xl border border-line bg-[#FFEAF0] p-3.5">
                    <p className="text-xs font-bold uppercase tracking-wide text-[#C2255C]">Weaknesses to fix</p>
                    <ul className="mt-1.5 list-disc space-y-1 pl-4 text-sm text-ink"><li>No proof anyone pays yet — run the ₹99 deposit test</li><li>Scope risk: cut to one core action for the MVP</li><li>Distribution is unproven — list 10 communities today</li></ul>
                  </div>
                  <div className="rounded-2xl border border-line bg-canvas p-3.5">
                    <p className="text-xs font-bold uppercase tracking-wide text-muted">Opportunities</p>
                    <ul className="mt-1.5 list-disc space-y-1 pl-4 text-sm text-ink"><li>Under-served local / niche segment incumbents ignore</li><li>WhatsApp + community distribution at near-zero cost</li><li>Expand from one problem to the neighbouring workflow</li></ul>
                  </div>
                  <div className="rounded-2xl border border-line bg-canvas p-3.5">
                    <p className="text-xs font-bold uppercase tracking-wide text-muted">Threats</p>
                    <ul className="mt-1.5 list-disc space-y-1 pl-4 text-sm text-ink"><li>Big platforms copy the wedge once it works</li><li>Users love free — pricing must prove saved money/time</li><li>Support load if onboarding is not self-serve</li></ul>
                  </div>
                </div>
                <div className="rounded-2xl border border-line bg-canvas p-4">
                  <p className="text-xs font-bold uppercase tracking-wide text-muted">Top competitor types & monetization</p>
                  <p className="mt-1.5 text-sm leading-relaxed text-ink">Direct: incumbents serving the same job. Indirect: spreadsheets, WhatsApp groups, “we just do it manually”. Your wedge: one painful step, 10× simpler. Monetize with a subscription (₹199–₹499/mo), a usage pack, or a % fee on the money your product moves — pick one before launch.</p>
                </div>
                <blockquote className="rounded-2xl border border-line bg-surface p-4">
                  <p className="text-xs font-bold uppercase tracking-wide text-muted">Your 60-second pitch</p>
                  <p className="mt-1.5 text-[15px] italic leading-relaxed text-ink">“{pitchLines.slice(0, 220)}{pitchLines.length > 220 ? '…' : ''} We are launching a simple first version in two weeks for our first 30 users at ₹299 a month, and I am looking for introductions to people who live this problem every day.”</p>
                </blockquote>
                {aiNote && <p className="whitespace-pre-wrap rounded-2xl bg-canvas p-3 text-sm leading-relaxed text-ink">{aiNote}</p>}
              </div>
            )}
          </PanelCard>
        )}

        {tool === 'chat' && (
          <PanelCard title="AI Co-Pilot">
            <div className="flex flex-wrap gap-2">
              {['How do I price my MVP?', 'First 100 users for ₹0', 'Legal basics in India', 'Validate my idea this week', 'MVP tech stack for ₹0'].map((chip) => (
                <button key={chip} type="button" onClick={() => sendChat(chip)} className="rounded-full border border-line bg-canvas px-3.5 py-2 text-[13px] font-semibold text-muted transition-all hover:border-accent hover:text-ink active:scale-[0.98]">{chip}</button>
              ))}
            </div>
            <div className="mt-4 space-y-3" aria-live="polite">
              {messages.map((m, idx) => m.role === 'me' ? (
                <div key={idx} className="flex justify-end"><p className="max-w-[85%] rounded-2xl rounded-br-md bg-accent px-4 py-2.5 text-sm font-medium text-white">{m.title}</p></div>
              ) : (
                <div key={idx} className="max-w-[92%] rounded-2xl rounded-tl-md border border-line bg-canvas p-4">
                  <p className="flex items-center gap-2 text-sm font-extrabold text-ink"><Bot size={16} className="text-accent" />{m.title}</p>
                  <ul className="mt-2 space-y-1.5">
                    {(m.steps || []).map((s) => <li key={s} className="flex gap-2 text-sm leading-relaxed text-ink"><Check size={15} className="mt-0.5 shrink-0 text-[#10C971]" /><span>{s}</span></li>)}
                  </ul>
                </div>
              ))}
            </div>
            <form onSubmit={(e) => { e.preventDefault(); sendChat(chatDraft); }} className="mt-4 flex items-center gap-2">
              <input value={chatDraft} onChange={(e) => setChatDraft(e.target.value)} placeholder="Ask your co-pilot…" aria-label="Message your co-pilot"
                className="min-h-11 min-w-0 flex-1 rounded-full bg-canvas px-4 text-sm text-ink outline-none placeholder:text-subtle focus:ring-2 focus:ring-accent/30" />
              <Button type="submit" disabled={!chatDraft.trim()} leftIcon={<Send size={15} />}>Ask</Button>
            </form>
            {!user && <p className="mt-2 text-xs text-muted">You are browsing as a guest — <button type="button" className="font-bold text-accent underline underline-offset-2" onClick={() => navigate('/auth')}>sign in</button> for live AI answers (20/day).</p>}
          </PanelCard>
        )}
      </div>

      {/* My Saved Ideas */}
      <section id="my-ideas" className="mt-6 scroll-mt-24" aria-label="My saved ideas">
        <div className="flex items-center justify-between gap-3">
          <div>
            <h2 className="text-lg font-extrabold tracking-tight text-ink">My Saved Ideas</h2>
            <p className="text-[13px] text-muted">{ideas.length ? `${ideas.length} idea${ideas.length === 1 ? '' : 's'} — run any co-pilot tool on them.` : 'Your personal idea board. Add one to get started.'}</p>
          </div>
          <Button size="sm" leftIcon={<Plus size={15} strokeWidth={2.2} />} onClick={() => setIdeaModal(true)}>Add Idea</Button>
        </div>
        {ideas.length ? (
          <div className="mt-4 grid gap-3 md:grid-cols-2">
            {ideas.map((idea) => (
              <article key={idea.id} className={`rounded-2xl border bg-surface p-4 ${selectedIdea?.id === idea.id ? 'border-accent' : 'border-line'}`}>
                <div className="flex items-start gap-2">
                  <h3 className="min-w-0 flex-1 text-[15px] font-extrabold leading-snug text-ink">{idea.title}</h3>
                  <button type="button" onClick={() => deleteIdea(idea.id)} aria-label="Delete idea" className="rounded-full p-1.5 text-subtle hover:bg-canvas hover:text-danger"><Trash2 size={15} /></button>
                </div>
                {idea.problem && <p className="mt-1.5 text-sm leading-relaxed text-muted"><strong className="text-ink">Problem:</strong> {idea.problem}</p>}
                {idea.audience && <p className="mt-1 text-sm leading-relaxed text-muted"><strong className="text-ink">For:</strong> {idea.audience}</p>}
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {idea.revenue && <Badge tone="bg-[#E6F9F0] text-[#0B7A4B]">{idea.revenue}</Badge>}
                  {idea.difficulty && <Badge>{idea.difficulty}</Badge>}
                </div>
                <Field label="Your notes" htmlFor={`notes-${idea.id}`}>
                  {({ id }) => <Textarea id={id} rows={2} value={idea.notes || ''} onChange={(e) => updateNotes(idea.id, e.target.value)} placeholder="Key insight, next step, who to talk to…" className="mt-2" />}
                </Field>
                <div className="mt-3 flex flex-wrap gap-1.5">
                  <Button size="sm" variant="secondary" onClick={() => runToolOnIdea(idea, 'mvp')}>MVP Plan</Button>
                  <Button size="sm" variant="secondary" onClick={() => runToolOnIdea(idea, 'pitch')}>Pitch & Roast</Button>
                  <Button size="sm" variant="ghost" onClick={() => runToolOnIdea(idea, 'chat')}>Ask Co-Pilot</Button>
                </div>
              </article>
            ))}
          </div>
        ) : (
          <div className="mt-4"><EmptyState icon={Lightbulb} title="No ideas saved yet" description="Generate one above, or add your own — then run the planners on it." action={<Button size="sm" leftIcon={<Plus size={15} />} onClick={() => setIdeaModal(true)}>Add Idea</Button>} /></div>
        )}
      </section>

      <Modal open={ideaModal} onClose={() => setIdeaModal(false)} size="lg" showCloseButton>
        <h2 className="text-lg font-extrabold tracking-tight text-ink">Add an idea</h2>
        <p className="mt-1 text-[13px] text-muted">It lands on your board — editable, roastable, plannable.</p>
        <form onSubmit={addManualIdea} className="mt-4 space-y-3">
          <Field label="Idea title" htmlFor="idea-title">
            {({ id }) => <Input id={id} value={ideaForm.title} onChange={(e) => setIdeaForm({ ...ideaForm, title: e.target.value })} placeholder="e.g. Mess-menu → grocery splitter" autoFocus />}
          </Field>
          <Field label="Problem it solves" htmlFor="idea-problem">
            {({ id }) => <Textarea id={id} rows={2} value={ideaForm.problem} onChange={(e) => setIdeaForm({ ...ideaForm, problem: e.target.value })} placeholder="Who hurts, how often, what it costs…" />}
          </Field>
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="Target users" htmlFor="idea-audience">
              {({ id }) => <Input id={id} value={ideaForm.audience} onChange={(e) => setIdeaForm({ ...ideaForm, audience: e.target.value })} placeholder="e.g. Hostel students" />}
            </Field>
            <Field label="Revenue idea" htmlFor="idea-revenue">
              {({ id }) => <Input id={id} value={ideaForm.revenue} onChange={(e) => setIdeaForm({ ...ideaForm, revenue: e.target.value })} placeholder="e.g. ₹199/month" />}
            </Field>
          </div>
          <Field label="Difficulty" htmlFor="idea-difficulty">
            {({ id }) => (
              <Select id={id} value={ideaForm.difficulty} onChange={(e) => setIdeaForm({ ...ideaForm, difficulty: e.target.value })}>
                <option>Easy</option><option>Medium</option><option>Hard</option>
              </Select>
            )}
          </Field>
          <Field label="Notes" htmlFor="idea-notes">
            {({ id }) => <Textarea id={id} rows={2} value={ideaForm.notes} onChange={(e) => setIdeaForm({ ...ideaForm, notes: e.target.value })} placeholder="First validation step…" />}
          </Field>
          <div className="flex items-center justify-end gap-2 pt-1">
            <Button variant="ghost" size="sm" onClick={() => setIdeaModal(false)}>Cancel</Button>
            <Button type="submit" size="sm" disabled={!ideaForm.title.trim()} leftIcon={<Plus size={15} />}>Add Idea</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
