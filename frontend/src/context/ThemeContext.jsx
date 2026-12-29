import { createContext, useCallback, useContext, useEffect, useState } from 'react';

export const THEMES = [
  { id: 'hellotalk', name: 'HelloTalk Classic', desc: 'Soft cloud canvas', canvas: '#F6F7FB', accent: '#7357FF', accent2: '#2D8CFF', chip: '#F1EDFF' },
  { id: 'candy', name: 'Candy Pop', desc: 'Warm cream & bubblegum', canvas: '#FFFBF2', accent: '#FF4D8D', accent2: '#FFB800', chip: '#FFEAF3' },
  { id: 'mint', name: 'Mint Fresh', desc: 'Duolingo vibe', canvas: '#F2FBF6', accent: '#58CC02', accent2: '#FFC800', chip: '#E9FAD2' },
  { id: 'peach', name: 'Cozy Peach', desc: 'Soft apricot cream', canvas: '#FFF7F2', accent: '#FF7849', accent2: '#14B8A6', chip: '#FFEEE6' },
  { id: 'lavender', name: 'Lavender Berry', desc: 'Lilac & grape', canvas: '#F6F3FF', accent: '#6D4AFF', accent2: '#EC4899', chip: '#EEE9FF' },
  { id: 'midnight', name: 'Midnight Candy', desc: 'Eye-care dark navy', canvas: '#131624', accent: '#8B74FF', accent2: '#2CE58F', chip: '#232842' },
];

export const ACCENTS = {
  theme: { name: 'Theme Default', color: '#7357FF' },
  purple: { name: 'Royal Purple', color: '#7357FF' },
  ocean: { name: 'Ocean Blue', color: '#2D8CFF' },
  mint: { name: 'Mint Green', color: '#10C971' },
  candy: { name: 'Bubblegum', color: '#FF4D8D' },
  coral: { name: 'Coral', color: '#FF4D6D' },
  sunny: { name: 'Sunny Amber', color: '#FFB020' },
};

const LEGACY_MAP = { light: 'hellotalk', warm: 'peach', dark: 'midnight', system: 'hellotalk' };
const ThemeContext = createContext(null);

function getInitialTheme() {
  if (typeof window === 'undefined') return 'hellotalk';
  const stored = localStorage.getItem('vibeclub_theme_v2');
  if (THEMES.some((t) => t.id === stored)) return stored;
  return LEGACY_MAP[localStorage.getItem('vibeclub_theme')] || 'hellotalk';
}

export function ThemeProvider({ children }) {
  const [themeId, setThemeId] = useState(getInitialTheme);
  const [accentKey, setAccentKey] = useState(() => localStorage.getItem('vibeclub_accent_key') || 'theme');
  const [roundness, setRoundnessState] = useState(() => localStorage.getItem('vibeclub_roundness') || 'cozy');
  const isDark = themeId === 'midnight';

  const setTheme = useCallback((value) => {
    const id = THEMES.some((t) => t.id === value) ? value : LEGACY_MAP[value];
    if (id) setThemeId(id);
  }, []);
  const setAccent = useCallback((key) => { if (ACCENTS[key]) setAccentKey(key); }, []);
  const setRoundness = useCallback((value) => {
    if (['cozy', 'bubbly'].includes(value)) setRoundnessState(value);
  }, []);
  const toggleTheme = useCallback(() => setThemeId(isDark ? 'hellotalk' : 'midnight'), [isDark]);

  useEffect(() => {
    const root = document.documentElement;
    root.dataset.theme = themeId;
    root.dataset.themeMode = themeId;
    root.classList.toggle('dark', isDark);
    localStorage.setItem('vibeclub_theme_v2', themeId);
    localStorage.setItem('vibeclub_theme', isDark ? 'dark' : 'light');
    const meta = document.querySelector('meta[name="theme-color"]');
    const active = THEMES.find((t) => t.id === themeId);
    if (meta && active) meta.setAttribute('content', active.canvas);
  }, [themeId, isDark]);

  useEffect(() => {
    const root = document.documentElement;
    root.dataset.roundness = roundness;
    localStorage.setItem('vibeclub_roundness', roundness);
  }, [roundness]);

  useEffect(() => {
    const root = document.documentElement;
    localStorage.setItem('vibeclub_accent_key', accentKey);
    if (accentKey === 'theme' || !ACCENTS[accentKey]) {
      for (const prop of ['--accent', '--accent-rgb', '--accent-hover', '--accent-lip', '--accent-soft', '--accent-soft-rgb']) {
        root.style.removeProperty(prop);
      }
      return;
    }
    const color = ACCENTS[accentKey].color;
    const rgb = [1, 3, 5].map((i) => parseInt(color.slice(i, i + 2), 16));
    root.style.setProperty('--accent', color);
    root.style.setProperty('--accent-rgb', rgb.join(' '));
    root.style.setProperty('--accent-hover', `color-mix(in srgb, ${color} 88%, black)`);
    root.style.setProperty('--accent-lip', `color-mix(in srgb, ${color} 72%, black)`);
    root.style.setProperty('--accent-soft-rgb', rgb.join(' '));
    root.style.setProperty('--accent-soft', `color-mix(in srgb, ${color} 13%, white)`);
    localStorage.setItem('vibeclub_accent', color);
  }, [accentKey, themeId]);

  const value = {
    theme: themeId,
    themeId,
    mode: themeId,
    isDark,
    accentKey,
    accent: ACCENTS[accentKey] || ACCENTS.theme,
    roundness,
    setTheme,
    setAccent,
    setRoundness,
    toggleTheme,
  };
  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useTheme() {
  const ctx = useContext(ThemeContext);
  if (!ctx) throw new Error('useTheme must be used inside ThemeProvider');
  return ctx;
}
