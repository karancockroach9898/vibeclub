import { Check, Palette } from 'lucide-react';
import { useTheme, THEMES, ACCENTS } from '../context/ThemeContext';
import { Modal } from './ui';

export function ThemeStudioPanel({ compact = false }) {
  const { themeId, setTheme, accentKey, setAccent, roundness, setRoundness } = useTheme();
  return (
    <div>
      <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3" role="radiogroup" aria-label="App theme">
        {THEMES.map((t) => {
          const active = themeId === t.id;
          return (
            <button
              key={t.id} type="button" role="radio" aria-checked={active}
              onClick={() => setTheme(t.id)}
              className={`relative rounded-[20px] border-[3px] p-3 text-left transition-all hover:-translate-y-0.5 active:scale-[0.98] ${active ? 'border-accent shadow-[0_10px_24px_rgba(0,0,0,0.08)]' : 'border-line'}`}
              style={{ background: t.canvas }}
            >
              {active && (
                <span className="absolute right-2 top-2 grid h-5 w-5 place-items-center rounded-full bg-accent text-white">
                  <Check size={12} strokeWidth={3.5} />
                </span>
              )}
              <span className="flex gap-1.5" aria-hidden="true">
                <span className="h-7 w-7 rounded-[10px] border-b-[3px] border-black/15" style={{ background: t.accent }} />
                <span className="h-7 w-7 rounded-[10px] border-b-[3px] border-black/15" style={{ background: t.accent2 }} />
                <span className="grid h-7 w-7 place-items-center rounded-full text-[11px] font-extrabold text-ink" style={{ background: t.chip }}>V</span>
              </span>
              <span className="mt-2 block font-display text-[13px] font-semibold leading-tight" style={{ color: t.id === 'midnight' ? '#F2F3FF' : '#111827' }}>{t.name}</span>
              {!compact && <span className="block text-[11px]" style={{ color: t.id === 'midnight' ? '#A7ABCF' : '#64748B' }}>{t.desc}</span>}
            </button>
          );
        })}
      </div>

      <div className="mt-5">
        <p className="font-display text-sm font-semibold text-ink">Card roundness</p>
        <div className="mt-2 inline-flex rounded-full border-2 border-line bg-surface p-1" role="radiogroup" aria-label="Card roundness">
          {[['cozy', 'Cozy Rounded'], ['bubbly', 'Extra Bubbly']].map(([id, label]) => (
            <button
              key={id} type="button" role="radio" aria-checked={roundness === id}
              onClick={() => setRoundness(id)}
              className={`rounded-full px-4 py-2 font-display text-[13px] font-medium transition-all active:scale-95 ${roundness === id ? 'bg-accent text-white' : 'text-muted hover:text-ink'}`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      <div className="mt-5">
        <p className="font-display text-sm font-semibold text-ink">Accent color</p>
        <div className="mt-2 flex flex-wrap gap-2" role="radiogroup" aria-label="Accent color">
          {Object.entries(ACCENTS).map(([key, a]) => {
            const active = accentKey === key;
            return (
              <button
                key={key} type="button" role="radio" aria-checked={active}
                onClick={() => setAccent(key)}
                className={`inline-flex items-center gap-2 rounded-full border-2 px-3 py-2 font-display text-[13px] font-medium transition-all hover:-translate-y-0.5 active:scale-95 ${active ? 'border-accent bg-accent-soft text-accent' : 'border-line bg-surface text-muted hover:text-ink'}`}
              >
                <span className="h-4 w-4 rounded-full border-b-2 border-black/20" style={{ background: key === 'theme' ? `linear-gradient(135deg, ${THEMES.find((t) => t.id === themeId)?.accent || '#7357FF'} 55%, ${THEMES.find((t) => t.id === themeId)?.accent2 || '#2D8CFF'})` : a.color }} aria-hidden="true" />
                {a.name}
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}

export function ThemesButton({ onClick, className = '' }) {
  return (
    <button
      type="button" onClick={onClick}
      aria-label="Open themes"
      className={`juicy-secondary inline-flex min-h-10 shrink-0 items-center gap-1.5 rounded-full bg-surface px-3.5 font-display text-[13px] font-medium text-ink transition-all hover:-translate-y-0.5 active:scale-95 ${className}`}
    >
      <Palette size={16} strokeWidth={2.1} className="text-accent" aria-hidden="true" />
      <span className="hidden sm:inline">🎨 Themes</span><span className="sm:hidden">Themes</span>
    </button>
  );
}

export default function ThemeStudioModal({ open, onClose }) {
  return (
    <Modal open={open} onClose={onClose} size="lg" showCloseButton>
      <h2 className="flex items-center gap-2 text-lg font-extrabold tracking-tight text-ink">
        <span className="tool-tile-icon !h-9 !w-9 !rounded-[12px]" style={{ background: '#FF4D8D' }}><Palette size={18} color="#fff" /></span>
        🎨 Themes — pick your vibe
      </h2>
      <p className="mt-1.5 text-[13px] text-muted">Live preview — tap a theme and the whole app restyles instantly. Saved on this device.</p>
      <div className="mt-4 max-h-[62vh] overflow-y-auto pr-1">
        <ThemeStudioPanel />
      </div>
    </Modal>
  );
}
