import { createContext, useContext, useEffect, useState, useCallback } from 'react';

const THEME_KEY = 'vibeclub_theme';
const ThemeContext = createContext(null);

function getInitialTheme() {
  if (typeof window === 'undefined') return 'light';
  const stored = localStorage.getItem(THEME_KEY);
  if (['light', 'dark', 'system'].includes(stored)) return stored;
  return 'system';
}

export function ThemeProvider({ children }) {
  const [theme, setTheme] = useState(getInitialTheme);
  const [systemDark, setSystemDark] = useState(() => window.matchMedia('(prefers-color-scheme: dark)').matches);
  const dark = theme === 'dark' || (theme === 'system' && systemDark);
  useEffect(() => {
    const media = window.matchMedia('(prefers-color-scheme: dark)');
    const update = () => setSystemDark(media.matches);
    media.addEventListener('change', update);
    return () => media.removeEventListener('change', update);
  }, []);

  useEffect(() => {
    const root = document.documentElement;
    if (dark) {
      root.classList.add('dark');
      root.dataset.theme = 'dark';
    } else {
      root.classList.remove('dark');
      root.dataset.theme = 'light';
    }
    localStorage.setItem(THEME_KEY, theme);
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) {
      meta.setAttribute('content', dark ? '#14141D' : '#F5F5F8');
    }
  }, [theme, dark]);

  useEffect(() => {
    function applyAccent() {
      const root = document.documentElement;
      const color = localStorage.getItem('vibeclub_accent');
      if (!color || !/^#[0-9a-f]{6}$/i.test(color)) return;
      root.style.setProperty('--accent', color);
      root.style.setProperty('--accent-hover', 'color-mix(in srgb, ' + color + ' 82%, black)');
      root.style.setProperty('--accent-soft', 'color-mix(in srgb, ' + color + ' 15%, var(--bg-surface))');
    }
    applyAccent();
    window.addEventListener('vibeclub:accent', applyAccent);
    return () => window.removeEventListener('vibeclub:accent', applyAccent);
  }, []);

  const toggleTheme = useCallback(() => {
    setTheme(dark ? 'light' : 'dark');
  }, [dark]);

  return (
    <ThemeContext.Provider value={{ theme, isDark: dark, setTheme, toggleTheme }}>
      {children}
    </ThemeContext.Provider>
  );
}

export function useTheme() {
  const ctx = useContext(ThemeContext);
  if (!ctx) throw new Error('useTheme must be used inside ThemeProvider');
  return ctx;
}
