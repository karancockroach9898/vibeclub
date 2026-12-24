const VIBE_COLORS = {
  'startup hustle': '#D4FF3F',
  'website selling': '#FF5C35',
  'tech builders': '#38BDF8',
  'design & growth': '#FBBF24',
  'chill brainstorm': '#FB7185',
};

export function getVibeColor(vibeTag) {
  const tag = String(vibeTag || '').trim().toLowerCase();
  const match = Object.keys(VIBE_COLORS).find((key) => tag === key || tag.includes(key));
  return match ? VIBE_COLORS[match] : '#A78BFA';
}

export function getVibeStyle(vibeTag) {
  return { '--vibe-color': getVibeColor(vibeTag) };
}

export { VIBE_COLORS };
