import { useState } from 'react';
import {
  Brain, CheckCircle2, Coffee, Crown, Flame, Gem, Gift, Hammer, Handshake, Heart, Lightbulb, Moon,
  PartyPopper, Rocket, Smile, Sparkles, Star, Sun, Target, ThumbsUp, TrendingUp, Trophy, Zap,
} from 'lucide-react';
import { Modal } from './ui';

/* 24 chunky glossy sticker badges. Each renders a bold white vector icon
   on a candy squircle with a 3D lip — playful badges, not OS emojis. */
export const STICKERS = [
  { id: 'ship', label: "Let's Ship!", emoji: '🚀', icon: Rocket, bg: '#FF4D6D', mood: '🚀 Launching Soon' },
  { id: 'brain', label: 'Big Brain', emoji: '💡', icon: Lightbulb, bg: '#FFB020', mood: '💡 Big Brain Mode' },
  { id: 'fire', label: 'On Fire', emoji: '🔥', icon: Flame, bg: '#FF7849', mood: '🔥 On Fire' },
  { id: 'coffee', label: 'Coffee Fuel', emoji: '☕', icon: Coffee, bg: '#B0764A', mood: '☕ Open to Chat' },
  { id: 'party', label: 'Congrats!', emoji: '🎉', icon: PartyPopper, bg: '#7B61FF', mood: '🎉 Celebrating' },
  { id: 'collab', label: 'Collab?', emoji: '🤝', icon: Handshake, bg: '#2D8CFF', mood: '🤝 Open to Collab' },
  { id: 'gem', label: 'Gem Idea', emoji: '💎', icon: Gem, bg: '#06B6D4', mood: '💎 Idea Hunter' },
  { id: 'building', label: 'Building', emoji: '🛠️', icon: Hammer, bg: '#10C971', mood: '🛠️ In Build Mode' },
  { id: 'fast', label: 'Fast MVP', emoji: '⚡', icon: Zap, bg: '#FFC800', mood: '⚡ Shipping Fast' },
  { id: 'nailed', label: 'Nailed It!', emoji: '🎯', icon: Target, bg: '#FF4D8D', mood: '🎯 Locked In' },
  { id: 'ai', label: 'AI Magic', emoji: '🧠', icon: Sparkles, bg: '#6D4AFF', mood: '🧠 AI Mode' },
  { id: 'winner', label: 'Winner', emoji: '🏆', icon: Trophy, bg: '#F5A623', mood: '🏆 On a Streak' },
  { id: 'love', label: 'Love It', emoji: '💖', icon: Heart, bg: '#FF4D6D', mood: '💖 Good Vibes' },
  { id: 'star', label: 'Superstar', emoji: '⭐', icon: Star, bg: '#FFB020', mood: '⭐ Shining' },
  { id: 'yes', label: 'Yes!', emoji: '👍', icon: ThumbsUp, bg: '#58CC02', mood: '👍 Say Yes' },
  { id: 'wow', label: 'Mind Blown', emoji: '🤯', icon: Brain, bg: '#EC4899', mood: '🤯 Mind Blown' },
  { id: 'happy', label: 'Happy', emoji: '😄', icon: Smile, bg: '#2D8CFF', mood: '😄 Happy' },
  { id: 'growth', label: 'Growth', emoji: '📈', icon: TrendingUp, bg: '#10C971', mood: '📈 Growing' },
  { id: 'crown', label: 'Boss Mode', emoji: '👑', icon: Crown, bg: '#FF7849', mood: '👑 Boss Mode' },
  { id: 'gift', label: 'Gift', emoji: '🎁', icon: Gift, bg: '#FF4D8D', mood: '🎁 Surprise Me' },
  { id: 'done', label: 'Done!', emoji: '✅', icon: CheckCircle2, bg: '#10C971', mood: '✅ Getting Things Done' },
  { id: 'sunny', label: 'Sunny Day', emoji: '☀️', icon: Sun, bg: '#FFB020', mood: '☀️ Sunny Vibes' },
  { id: 'night', label: 'Night Owl', emoji: '🌙', icon: Moon, bg: '#6D4AFF', mood: '🌙 Night Owl' },
  { id: 'sparkle', label: 'Magic', emoji: '✨', icon: Sparkles, bg: '#7B61FF', mood: '✨ Making Magic' },
];

export const stickerById = (id) => STICKERS.find((s) => s.id === id) || STICKERS[0];

export function StickerArt({ sticker, size = 30 }) {
  const Icon = sticker.icon;
  return (
    <span className="sticker-art shrink-0" style={{ width: size, height: size, background: sticker.bg }} aria-hidden="true">
      <Icon size={Math.round(size * 0.58)} strokeWidth={2.4} color="#fff" />
    </span>
  );
}

/* A placed sticker: icon + label + reaction count. Clicking pops + reacts. */
export function StickerBadge({ stickerId, count = 0, active = false, onReact, size = 30 }) {
  const sticker = stickerById(stickerId);
  const [popping, setPopping] = useState(false);
  function handleClick() {
    setPopping(true);
    window.setTimeout(() => setPopping(false), 440);
    onReact?.(sticker.id);
  }
  const inner = (
    <>
      <StickerArt sticker={sticker} size={size} />
      <span className="font-display text-[12px] font-medium leading-none text-ink">{sticker.label}</span>
      {count > 0 && <span className="rounded-full bg-white/80 px-1.5 py-0.5 text-[10px] font-extrabold leading-none text-muted">{count}</span>}
    </>
  );
  const cls = `sticker-badge inline-flex items-center gap-1.5 rounded-full border-2 py-1 pl-1 pr-2.5 transition-transform hover:-translate-y-0.5 active:scale-95 ${popping ? 'sticker-pop' : ''} ${active ? 'border-accent bg-accent-soft' : 'border-line bg-surface'}`;
  return onReact ? (
    <button type="button" onClick={handleClick} aria-label={`React with ${sticker.label}`} aria-pressed={active} className={cls}>{inner}</button>
  ) : (
    <span className={cls}>{inner}</span>
  );
}

/* Grid picker. mode='multi' honours max (posts: 3); mode='single' picks one (reactions/moods). */
export function StickerGrid({ selected = [], onToggle, max = 3, mode = 'multi' }) {
  const isOn = (id) => selected.includes(id);
  return (
    <div className="grid grid-cols-3 gap-2 sm:grid-cols-4" role="group" aria-label="Sticker pack">
      {STICKERS.map((s) => {
        const on = isOn(s.id);
        return (
          <button
            key={s.id} type="button" aria-pressed={on}
            onClick={() => onToggle(s.id)}
            title={s.label}
            className={`flex flex-col items-center gap-1.5 rounded-2xl border-2 p-2.5 transition-all hover:-translate-y-0.5 active:scale-95 ${on ? 'border-accent bg-accent-soft' : 'border-line bg-surface hover:border-accent/50'}`}
          >
            <StickerArt sticker={s} size={38} />
            <span className="text-center font-display text-[11px] font-medium leading-tight text-ink">{s.label}</span>
            {on && <span className="rounded-full bg-accent px-1.5 text-[9px] font-bold leading-4 text-white">ON</span>}
          </button>
        );
      })}
    </div>
  );
}

export function StickerPickerModal({ open, onClose, title = 'Pick stickers', selected = [], onToggle, max = 3, mode = 'multi', footerNote }) {
  return (
    <Modal open={open} onClose={onClose} size="lg" showCloseButton>
      <h2 className="text-lg font-extrabold tracking-tight text-ink">{title}</h2>
      <p className="mt-1 text-[13px] text-muted">
        {mode === 'single' ? 'Tap one sticker.' : `Tap up to ${max} — ${selected.length}/${max} picked.`}
        {footerNote ? ` ${footerNote}` : ''}
      </p>
      <div className="mt-4 max-h-[52vh] overflow-y-auto pr-1">
        <StickerGrid selected={selected} onToggle={onToggle} max={max} mode={mode} />
      </div>
    </Modal>
  );
}

/* Mood stickers for profiles (short text stored in profileSticker, ≤16 chars) */
export const MOOD_STICKERS = STICKERS.filter((s) => ['ship', 'brain', 'fire', 'coffee', 'collab', 'building', 'fast', 'winner', 'happy', 'growth', 'crown', 'night'].includes(s.id));
