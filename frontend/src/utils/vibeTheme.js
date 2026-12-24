const VIBE_COLORS = {
  'startup hustle': '#7C5CFF',
  'website selling': '#F07858',
  'tech builders': '#2B9E99',
  'design & growth': '#CC9B28',
  'chill brainstorm': '#D85A7B',
};

export function getVibeColor(vibeTag) {
  const tag = String(vibeTag || '').trim().toLowerCase();
  const match = Object.keys(VIBE_COLORS).find((key) => tag === key || tag.includes(key));
  return match ? VIBE_COLORS[match] : '#7868C8';
}

export function getVibeStyle(vibeTag) {
  return { '--vibe-color': getVibeColor(vibeTag) };
}

export { VIBE_COLORS };
