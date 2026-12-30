import { Check, SunMoon } from 'lucide-react';
import { useTheme, THEMES, ACCENTS } from '../context/ThemeContext';
import { Modal } from './ui';

export function ThemeStudioPanel({ compact = false }) {
  const { themeId, setTheme, accentKey, setAccent } = useTheme();
  return (
    <div>
      <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3" role="radiogroup" aria-label="Appearance theme">
        {THEMES.map((t) => {
          const active = themeId === t.id;
          const darkText = t.id === 'obsidian';
          return (
            <button
              key={t.id} type="button" role="radio" aria-checked={active}
              onClick={() => setTheme(t.id)}
              className={`relative rounded-2xl border p-3 text-left transition-colors ${active ? 'border-accent ring-2 ring-accent/20' : 'border-line hover:border-[#D0D7E2]'}`}
              style={{ background: t.canvas }}
            >
              {active && (
                <span className="absolute right-2 top-2 grid h-5 w-5 place-items-center rounded-full bg-accent text-white">
                  <Check size={12} strokeWidth={3} />
                </span>
              )}
              <span className="flex gap-1.5" aria-hidden="true">
                <span className="h-6 w-6 rounded-[7px]" style={{ background: t.accent }} />
                <span className="h-6 w-6 rounded-[7px]" style={{ background: t.accent2 }} />
                <span className="grid h-6 w-6 place-items-center rounded-full text-[10px] font-bold" style={{ background: '#FFFFFF', color: '#0F172A', border: '1px solid rgba(15,23,42,0.12)' }}>V</span>
              </span>
              <span className="mt-2 block text-[13px] font-semibold leading-tight tracking-[-0.01em]" style={{ color: darkText ? '#F8FAFC' : '#0F172A' }}>{t.name}</span>
              {!compact && <span className="block text-[11px] leading-snug" style={{ color: darkText ? '#94A3B8' : '#64748B' }}>{t.desc}</span>}
              {active && <span className="mt-1 block text-[11px] font-semibold" style={{ color: t.accent }}>Active</span>}
            </button>
          );
        })}
      </div>

      <div className="mt-5 border-t border-line pt-4">
        <p className="text-sm font-semibold text-ink">Accent color</p>
        <p className="mt-0.5 text-xs text-muted">Primary actions, links and highlights across VibeClub.</p>
        <div className="mt-3 flex flex-wrap gap-2" role="radiogroup" aria-label="Accent color">
          {Object.entries(ACCENTS).map(([key, a]) => {
            const active = accentKey === key;
            const current = THEMES.find((t) => t.id === themeId);
            return (
              <button
                key={key} type="button" role="radio" aria-checked={active}
                onClick={() => setAccent(key)}
                className={`inline-flex items-center gap-2 rounded-full border px-3 py-1.5 text-[13px] font-semibold transition-colors ${active ? 'border-accent bg-accent-soft text-accent' : 'border-line bg-surface text-muted hover:border-[#D0D7E2] hover:text-ink'}`}
              >
                <span className="h-3.5 w-3.5 rounded-full" style={{ background: key === 'theme' ? `linear-gradient(135deg, ${current?.accent} 55%, ${current?.accent2})` : a.color }} aria-hidden="true" />
                {a.name}
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}

export function AppearanceButton({ onClick, className = '' }) {
  return (
    <button
      type="button" onClick={onClick}
      aria-label="Open appearance settings"
      className={`pro-secondary inline-flex min-h-9 shrink-0 items-center gap-1.5 rounded-full px-3.5 text-[13px] font-semibold text-ink ${className}`}
    >
      <SunMoon size={15} strokeWidth={2} className="text-muted" aria-hidden="true" />
      <span className="hidden sm:inline">Appearance</span>
    </button>
  );
}
// Backwards-compatible alias
export const ThemesButton = AppearanceButton;

export default function ThemeStudioModal({ open, onClose }) {
  return (
    <Modal open={open} onClose={onClose} size="lg" showCloseButton>
      <h2 className="flex items-center gap-2.5 text-[17px] font-semibold tracking-[-0.025em] text-ink">
        <span className="tool-tile-icon !h-8 !w-8" style={{ background: '#4F46E5' }}><SunMoon size={16} color="#fff" /></span>
        Appearance
      </h2>
      <p className="mt-1.5 text-[13px] leading-relaxed text-muted">Five executive themes, applied instantly and saved on this device.</p>
      <div className="mt-4 max-h-[62vh] overflow-y-auto pr-1">
        <ThemeStudioPanel />
      </div>
    </Modal>
  );
}
