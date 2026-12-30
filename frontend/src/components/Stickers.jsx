import { Brain, CheckCircle2, Coffee, Crown, Flame, Gem, Handshake, Heart, Lightbulb, Moon, Rocket, Sparkles, Star, Sun, Target, ThumbsUp, TrendingUp, Trophy, Zap } from 'lucide-react';
import { Modal } from './ui';

/* Pro reaction system (formerly stickers): crisp 1px pills + iOS squircles.
   IDs are kept for stored-data compatibility; all visuals are flat/pro. */
export const STICKERS = [
  { id: 'ship', label: 'Launching', emoji: '', icon: Rocket, bg: '#4F46E5', mood: 'Launching' },
  { id: 'brain', label: 'Insightful', emoji: '', icon: Lightbulb, bg: '#D97706', mood: 'Insightful' },
  { id: 'fire', label: 'Trending', emoji: '', icon: Flame, bg: '#334155', mood: 'Trending' },
  { id: 'coffee', label: 'Open to Chat', emoji: '', icon: Coffee, bg: '#475569', mood: 'Open to Chat' },
  { id: 'party', label: 'Milestone', emoji: '', icon: Sparkles, bg: '#4F46E5', mood: 'Milestone' },
  { id: 'collab', label: 'Open to Collab', emoji: '', icon: Handshake, bg: '#2563EB', mood: 'Open to Collab' },
  { id: 'gem', label: 'Strong Idea', emoji: '', icon: Gem, bg: '#0F766E', mood: 'Strong Idea' },
  { id: 'building', label: 'In Build', emoji: '', icon: Zap, bg: '#10B981', mood: 'In Build' },
  { id: 'fast', label: 'Fast MVP', emoji: '', icon: Zap, bg: '#2563EB', mood: 'Fast MVP' },
  { id: 'nailed', label: 'Validated', emoji: '', icon: Target, bg: '#0F766E', mood: 'Validated' },
  { id: 'ai', label: 'AI', emoji: '', icon: Brain, bg: '#5E6AD2', mood: 'AI Engineer' },
  { id: 'winner', label: 'Milestone', emoji: '', icon: Trophy, bg: '#D97706', mood: 'Milestone' },
  { id: 'love', label: 'Support', emoji: '', icon: Heart, bg: '#334155', mood: 'Support' },
  { id: 'star', label: 'Featured', emoji: '', icon: Star, bg: '#D97706', mood: 'Featured' },
  { id: 'yes', label: 'Agree', emoji: '', icon: ThumbsUp, bg: '#10B981', mood: 'Agree' },
  { id: 'wow', label: 'Insightful', emoji: '', icon: Brain, bg: '#5E6AD2', mood: 'Insightful' },
  { id: 'happy', label: 'Support', emoji: '', icon: CheckCircle2, bg: '#475569', mood: 'Support' },
  { id: 'growth', label: 'Growth', emoji: '', icon: TrendingUp, bg: '#10B981', mood: 'Growth' },
  { id: 'crown', label: 'Founder', emoji: '', icon: Crown, bg: '#1C1917', mood: 'Founder' },
  { id: 'gift', label: 'Featured', emoji: '', icon: Star, bg: '#334155', mood: 'Featured' },
  { id: 'done', label: 'Shipped', emoji: '', icon: CheckCircle2, bg: '#10B981', mood: 'Shipped' },
  { id: 'sunny', label: 'Featured', emoji: '', icon: Sun, bg: '#D97706', mood: 'Featured' },
  { id: 'night', label: 'AI Engineer', emoji: '', icon: Moon, bg: '#5E6AD2', mood: 'AI Engineer' },
  { id: 'sparkle', label: 'AI', emoji: '', icon: Sparkles, bg: '#5E6AD2', mood: 'AI' },
];

export const stickerById = (id) => STICKERS.find((s) => s.id === id) || STICKERS[0];

export function StickerArt({ sticker, size = 30 }) {
  const Icon = sticker.icon;
  return (
    <span className="tool-tile-icon shrink-0" style={{ width: size, height: size, background: sticker.bg, borderRadius: Math.max(6, size * 0.28) }} aria-hidden="true">
      <Icon size={Math.round(size * 0.56)} strokeWidth={1.9} color="#fff" />
    </span>
  );
}

export function StickerBadge({ stickerId, count = 0, active = false, onReact, size = 28 }) {
  const sticker = stickerById(stickerId);
  const inner = (
    <>
      <StickerArt sticker={sticker} size={Math.min(size, 22)} />
      <span className="text-[12px] font-semibold leading-none text-ink">{sticker.label}</span>
      {count > 0 && <span className="font-mono text-[11px] font-semibold leading-none text-muted" style={{ fontVariantNumeric: 'tabular-nums' }}>{count}</span>}
    </>
  );
  const cls = `inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 transition-colors active:scale-[0.98] ${active ? 'border-accent bg-accent-soft' : 'border-line bg-surface hover:border-[#D0D7E2]'}`;
  return onReact ? (
    <button type="button" onClick={() => onReact(sticker.id)} aria-label={`React: ${sticker.label}`} aria-pressed={active} className={cls}>{inner}</button>
  ) : (
    <span className={cls}>{inner}</span>
  );
}

export function StickerGrid({ selected = [], onToggle, max = 3, mode = 'multi' }) {
  return (
    <div className="grid grid-cols-3 gap-2 sm:grid-cols-4" role="group" aria-label="Reactions">
      {STICKERS.map((s) => {
        const on = selected.includes(s.id);
        return (
          <button key={s.id} type="button" aria-pressed={on} onClick={() => onToggle(s.id)} title={s.label}
            className={`flex flex-col items-center gap-1.5 rounded-xl border p-3 transition-colors active:scale-[0.98] ${on ? 'border-accent bg-accent-soft' : 'border-line bg-surface hover:border-[#D0D7E2]'}`}>
            <StickerArt sticker={s} size={32} />
            <span className="text-center text-[11px] font-semibold leading-tight text-ink">{s.label}</span>
          </button>
        );
      })}
    </div>
  );
}

export function StickerPickerModal({ open, onClose, title = 'Add a reaction', selected = [], onToggle, max = 3, mode = 'multi', footerNote }) {
  return (
    <Modal open={open} onClose={onClose} size="lg" showCloseButton>
      <h2 className="text-[17px] font-semibold tracking-[-0.025em] text-ink">{title}</h2>
      <p className="mt-1 text-[13px] text-muted">
        {mode === 'single' ? 'Choose one reaction.' : `Select up to ${max} — ${selected.length}/${max} picked.`}
        {footerNote ? ` ${footerNote}` : ''}
      </p>
      <div className="mt-4 max-h-[52vh] overflow-y-auto pr-1"><StickerGrid selected={selected} onToggle={onToggle} max={max} mode={mode} /></div>
    </Modal>
  );
}

export const MOOD_STICKERS = STICKERS.filter((s) => ['ship', 'collab', 'building', 'ai', 'growth', 'fire', 'crown', 'gem'].includes(s.id));
