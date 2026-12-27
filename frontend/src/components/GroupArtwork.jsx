import { roomArtUrl } from '../lib/roomAppearance';

const PALETTES = [
  { base: '#E8E7F2', accent: '#5146E5', soft: '#B9B7D9', highlight: '#D5A77A', ink: '#29264B' },
  { base: '#E4EEE9', accent: '#34796C', soft: '#A8C9BB', highlight: '#D6B87D', ink: '#1F403B' },
  { base: '#F3E7DC', accent: '#A45D3B', soft: '#E3BFA4', highlight: '#C4A45E', ink: '#4B3028' },
  { base: '#E5EBF0', accent: '#4B6681', soft: '#AFC2D1', highlight: '#D2B27C', ink: '#253B50' },
];

function getArtworkIndex(group) {
  const seed = `${group?.title || ''}${group?.vibeTag || ''}`;
  return [...seed].reduce((total, character) => total + character.charCodeAt(0), 0) % PALETTES.length;
}

export default function GroupArtwork({ group, className = '' }) {
  const themeIndex = { violet: 0, forest: 1, sunset: 2, ocean: 3 };
  const index = themeIndex[group?.roomTheme] ?? getArtworkIndex(group);
  const palette = PALETTES[index];
  const cover = group?.roomCoverPreview || roomArtUrl(group, 'cover');
  if (cover) return <div aria-hidden="true" className={`group-artwork relative overflow-hidden ${className}`}><img src={cover} alt="" loading="lazy" decoding="async" className="h-full w-full object-cover" /></div>;

  return (
    <div
      aria-hidden="true"
      className={`group-artwork relative isolate overflow-hidden ${className}`}
      style={{
        '--art-base': palette.base,
        '--art-accent': palette.accent,
        '--art-soft': palette.soft,
        '--art-highlight': palette.highlight,
        '--art-ink': palette.ink,
      }}
    >
      <div
        className="absolute inset-0"
        style={{ backgroundImage: 'radial-gradient(ellipse at 76% 18%, rgba(255,255,255,.8), transparent 42%), linear-gradient(135deg, var(--art-base), var(--art-soft))' }}
      />
      {index === 0 && (
        <svg viewBox="0 0 600 190" preserveAspectRatio="xMidYMid slice" className="absolute inset-0 h-full w-full">
          <circle cx="448" cy="96" r="95" fill="var(--art-accent)" opacity=".12" />
          <circle cx="448" cy="96" r="68" fill="none" stroke="var(--art-ink)" strokeOpacity=".36" />
          <circle cx="448" cy="96" r="45" fill="var(--art-soft)" />
          <circle cx="448" cy="96" r="23" fill="var(--art-accent)" />
          <path d="M317 142c49-84 102-115 162-94 36 13 62 47 78 100" fill="none" stroke="var(--art-ink)" strokeOpacity=".5" strokeWidth="1.5" />
          <path d="M0 158h300M42 130h179M84 102h137" stroke="var(--art-accent)" strokeOpacity=".32" strokeWidth="1" />
          <circle cx="318" cy="142" r="4" fill="var(--art-highlight)" />
        </svg>
      )}
      {index === 1 && (
        <svg viewBox="0 0 600 190" preserveAspectRatio="xMidYMid slice" className="absolute inset-0 h-full w-full">
          <path d="M0 35h600M0 75h600M0 115h600M0 155h600M70 0v190M150 0v190M230 0v190M310 0v190M390 0v190M470 0v190M550 0v190" stroke="var(--art-ink)" strokeOpacity=".12" strokeWidth="1" />
          <path d="M300 190 420 55l85 92 61-74 34 31v86Z" fill="var(--art-accent)" opacity=".68" />
          <path d="m347 190 91-83 55 54 44-38 63 55v12Z" fill="var(--art-soft)" />
          <circle cx="464" cy="55" r="23" fill="var(--art-highlight)" />
          <path d="M0 160c74-31 147-34 219-8" fill="none" stroke="var(--art-accent)" strokeWidth="2" opacity=".58" />
        </svg>
      )}
      {index === 2 && (
        <svg viewBox="0 0 600 190" preserveAspectRatio="xMidYMid slice" className="absolute inset-0 h-full w-full">
          <rect x="354" y="24" width="172" height="142" rx="74" fill="var(--art-accent)" opacity=".78" />
          <rect x="388" y="50" width="106" height="92" rx="46" fill="var(--art-base)" />
          <path d="M0 145c61-42 121-42 180 0s119 42 180 0" fill="none" stroke="var(--art-ink)" strokeWidth="1.5" opacity=".45" />
          <path d="M0 160c61-42 121-42 180 0s119 42 180 0" fill="none" stroke="var(--art-accent)" strokeWidth="8" opacity=".32" />
          <circle cx="440" cy="96" r="22" fill="var(--art-highlight)" />
          <path d="M490 33v24m-12-12h24M60 42v18M51 51h18" stroke="var(--art-accent)" strokeWidth="2" strokeLinecap="round" />
        </svg>
      )}
      {index === 3 && (
        <svg viewBox="0 0 600 190" preserveAspectRatio="xMidYMid slice" className="absolute inset-0 h-full w-full">
          <path d="M323 190V68l44-36 45 36v122Z" fill="var(--art-accent)" opacity=".76" />
          <path d="M416 190V96l42-35 42 35v94Z" fill="var(--art-soft)" />
          <path d="M497 190v-57l37-31 39 31v57Z" fill="var(--art-highlight)" opacity=".86" />
          <path d="M0 162h290M30 136h234M60 110h178M90 84h122" stroke="var(--art-ink)" strokeOpacity=".28" strokeWidth="1.5" />
          <circle cx="369" cy="83" r="8" fill="var(--art-base)" opacity=".82" />
        </svg>
      )}
      <div className="absolute inset-0 bg-gradient-to-t from-black/10 via-transparent to-white/10" />
    </div>
  );
}
