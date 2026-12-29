/** VibeClub brand mark: flat cluster of colorful speech bubbles/shapes on white. */
export default function BrandMark({ size = 'md', stacked = false }) {
  const dims = { sm: 'h-8 w-8', md: 'h-9 w-9', lg: 'h-16 w-16', xl: 'h-20 w-20' };
  const mark = (
    <svg aria-hidden="true" viewBox="0 0 64 64" className={`${dims[size] || dims.md} shrink-0`} fill="none">
      <rect width="64" height="64" rx="16" fill="#FFFFFF" />
      <rect x="8" y="10" width="26" height="20" rx="10" fill="#7357FF" />
      <ellipse cx="17" cy="16.5" rx="5.5" ry="2.6" fill="#FFFFFF" opacity="0.35" transform="rotate(-14 17 16.5)" />
      <ellipse cx="41" cy="27.5" rx="5" ry="2.2" fill="#FFFFFF" opacity="0.35" transform="rotate(-14 41 27.5)" />
      <path d="M16 28v7l8-6" fill="#7357FF" />
      <circle cx="17" cy="20" r="2.4" fill="#fff" /><circle cx="25" cy="20" r="2.4" fill="#fff" />
      <rect x="32" y="22" width="24" height="18" rx="9" fill="#2D8CFF" />
      <path d="M48 38v6l-8-5" fill="#2D8CFF" />
      <circle cx="40" cy="31" r="2.2" fill="#fff" /><circle cx="47" cy="31" r="2.2" fill="#fff" />
      <circle cx="20" cy="46" r="8" fill="#10C971" />
      <circle cx="44" cy="48" r="6" fill="#FF4D6D" />
      <rect x="28" y="42" width="10" height="10" rx="3" fill="#FFC53D" transform="rotate(18 33 47)" />
    </svg>
  );
  if (!stacked) return mark;
  return (
    <span className="flex flex-col items-center gap-3">
      {mark}
      <span className="text-2xl font-bold tracking-tight text-ink">VibeClub</span>
    </span>
  );
}
