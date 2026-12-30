import { createContext, useCallback, useContext, useEffect, useState } from 'react';

export const THEMES = [
  { id: 'apple', name: 'Apple Daylight', desc: 'Clean Indigo · #F7F8FA', canvas: '#F7F8FA', accent: '#4F46E5', accent2: '#1DBF73' },
  { id: 'linear', name: 'Linear Minimal', desc: 'Electric Violet-Blue · Zinc', canvas: '#F3F4F6', accent: '#5E6AD2', accent2: '#18181B' },
  { id: 'fiverr', name: 'Fiverr Crisp', desc: 'Signature Emerald · Charcoal', canvas: '#F7F7F7', accent: '#1DBF73', accent2: '#222325' },
  { id: 'editorial', name: 'Editorial Warm', desc: 'Amber-Rust · Ivory paper', canvas: '#FAF9F6', accent: '#D97706', accent2: '#1C1917' },
  { id: 'obsidian', name: 'Obsidian Pro', desc: 'Deep graphite · Indigo', canvas: '#0B0D12', accent: '#6366F1', accent2: '#1DBF73' },
];

export const ACCENTS = {
  theme: { name: 'Theme Default', color: '#4F46E5' },
  indigo: { name: 'Electric Indigo', color: '#4F46E5' },
  emerald: { name: 'Verified Emerald', color: '#1DBF73' },
  violet: { name: 'Linear Violet', color: '#5E6AD2' },
  rust: { name: 'Amber Rust', color: '#D97706' },
  obsidian: { name: 'Obsidian', color: '#111827' },
  cobalt: { name: 'Cobalt Blue', color: '#2563EB' },
};

const LEGACY_MAP = {
  light: 'apple', warm: 'editorial', dark: 'obsidian', system: 'apple',
  hellotalk: 'apple', candy: 'fiverr', mint: 'apple', peach: 'editorial', lavender: 'linear', midnight: 'obsidian',
};
const ThemeContext = createContext(null);

function getInitialTheme() {
  if (typeof window === 'undefined') return 'apple';
  const stored = localStorage.getItem('vibeclub_theme_v2');
  if (THEMES.some((t) => t.id === stored)) return stored;
  return LEGACY_MAP[stored] || LEGACY_MAP[localStorage.getItem('vibeclub_theme')] || 'apple';
}

export function ThemeProvider({ children }) {
  const [themeId, setThemeId] = useState(getInitialTheme);
  const [accentKey, setAccentKey] = useState(() => {
    const stored = localStorage.getItem('vibeclub_accent_key');
    return ACCENTS[stored] ? stored : 'theme';
  });
  const isDark = themeId === 'obsidian';

  const setTheme = useCallback((value) => {
    const id = THEMES.some((t) => t.id === value) ? value : LEGACY_MAP[value];
    if (id) setThemeId(id);
  }, []);
  const setAccent = useCallback((key) => { if (ACCENTS[key]) setAccentKey(key); }, []);
  const setRoundness = useCallback(() => {}, []); // pro system: fixed 16px radius
  const toggleTheme = useCallback(() => setThemeId(isDark ? 'apple' : 'obsidian'), [isDark]);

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
    localStorage.setItem('vibeclub_accent_key', accentKey);
    if (accentKey === 'theme' || !ACCENTS[accentKey]) {
      for (const prop of ['--accent', '--accent-rgb', '--accent-hover', '--accent-soft', '--accent-soft-rgb']) {
        root.style.removeProperty(prop);
      }
      return;
    }
    const color = ACCENTS[accentKey].color;
    const rgb = [1, 3, 5].map((i) => parseInt(color.slice(i, i + 2), 16));
    root.style.setProperty('--accent', color);
    root.style.setProperty('--accent-rgb', rgb.join(' '));
    root.style.setProperty('--accent-hover', `color-mix(in srgb, ${color} 88%, black)`);
    root.style.setProperty('--accent-soft-rgb', rgb.join(' '));
    root.style.setProperty('--accent-soft', `color-mix(in srgb, ${color} 10%, white)`);
    localStorage.setItem('vibeclub_accent', color);
  }, [accentKey, themeId]);

  const value = {
    theme: themeId,
    themeId,
    mode: themeId,
    isDark,
    accentKey,
    accent: ACCENTS[accentKey] || ACCENTS.theme,
    roundness: 'cozy',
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
