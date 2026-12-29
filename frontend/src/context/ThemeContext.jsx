import { createContext, useContext, useEffect, useState, useCallback } from 'react';

const THEME_KEY = 'vibeclub_theme';
const ACCENTS = {
  purple: { name: 'Royal Purple', color: '#7357FF' },
  ocean: { name: 'Ocean Blue', color: '#2D8CFF' },
  mint: { name: 'Mint Green', color: '#10C971' },
  coral: { name: 'Coral', color: '#FF4D6D' },
};
export { ACCENTS };
const ThemeContext = createContext(null);

function getInitialTheme() {
  if (typeof window === 'undefined') return 'light';
  const stored = localStorage.getItem(THEME_KEY);
  if (['light', 'warm', 'dark', 'system'].includes(stored)) return stored;
  return 'light';
}
function getInitialAccent() {
  const stored = localStorage.getItem('vibeclub_accent_key');
  if (ACCENTS[stored]) return stored;
  const legacy = localStorage.getItem('vibeclub_accent');
  const hit = Object.entries(ACCENTS).find(([, v]) => v.color.toLowerCase() === String(legacy || '').toLowerCase());
  return hit ? hit[0] : 'purple';
}

export function ThemeProvider({ children }) {
  const [theme, setThemeState] = useState(getInitialTheme);
  const [accentKey, setAccentKey] = useState(getInitialAccent);
  const [systemDark, setSystemDark] = useState(() => typeof window !== 'undefined' && window.matchMedia('(prefers-color-scheme: dark)').matches);
  const dark = theme === 'dark' || (theme === 'system' && systemDark);
  const mode = theme === 'system' ? (systemDark ? 'dark' : 'light') : theme;

  useEffect(() => {
    const media = window.matchMedia('(prefers-color-scheme: dark)');
    const update = () => setSystemDark(media.matches);
    media.addEventListener('change', update);
    return () => media.removeEventListener('change', update);
  }, []);

  useEffect(() => {
    const root = document.documentElement;
    root.classList.toggle('dark', dark);
    root.dataset.theme = dark ? 'dark' : 'light';
    root.dataset.themeMode = mode;
    localStorage.setItem(THEME_KEY, theme);
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute('content', dark ? '#111318' : mode === 'warm' ? '#FAF7F2' : '#F6F7FB');
  }, [theme, dark, mode]);

  useEffect(() => {
    const root = document.documentElement;
    const color = ACCENTS[accentKey]?.color || '#7357FF';
    const rgb = [1, 3, 5].map((i) => parseInt(color.slice(i, i + 2), 16));
    root.style.setProperty('--accent', color);
    root.style.setProperty('--accent-rgb', rgb.join(' '));
    root.style.setProperty('--accent-hover', `color-mix(in srgb, ${color} 84%, black)`);
    root.style.setProperty('--accent-soft-rgb', rgb.join(' '));
    root.style.setProperty('--accent-soft', `color-mix(in srgb, ${color} 12%, white)`);
    localStorage.setItem('vibeclub_accent', color);
    localStorage.setItem('vibeclub_accent_key', accentKey);
  }, [accentKey]);

  const setTheme = useCallback((value) => setThemeState(value), []);
  const setAccent = useCallback((key) => { if (ACCENTS[key]) setAccentKey(key); }, []);
  const toggleTheme = useCallback(() => setThemeState(dark ? 'light' : 'dark'), [dark]);

  return (
    <ThemeContext.Provider value={{ theme, mode, isDark: dark, accentKey, accent: ACCENTS[accentKey], setTheme, setAccent, toggleTheme }}>
      {children}
    </ThemeContext.Provider>
  );
}

export function useTheme() {
  const ctx = useContext(ThemeContext);
  if (!ctx) throw new Error('useTheme must be used inside ThemeProvider');
  return ctx;
}
