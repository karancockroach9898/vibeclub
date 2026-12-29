import { useState, useCallback } from 'react';
import { safeJsonParse } from '../utils/format';

export function loadLocal(key, fallback) {
  if (typeof window === 'undefined') return fallback;
  return safeJsonParse(localStorage.getItem(key), fallback);
}
export function saveLocal(key, value) {
  try { localStorage.setItem(key, JSON.stringify(value)); } catch { /* quota/unavailable */ }
}
export function useLocalState(key, initial) {
  const [value, setValue] = useState(() => {
    const loaded = loadLocal(key, undefined);
    return loaded === undefined ? (typeof initial === 'function' ? initial() : initial) : loaded;
  });
  const set = useCallback((next) => {
    setValue((current) => {
      const resolved = typeof next === 'function' ? next(current) : next;
      saveLocal(key, resolved);
      return resolved;
    });
  }, [key]);
  return [value, set];
}
export const uid = () => `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 9)}`;
