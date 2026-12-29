import { loadLocal, saveLocal } from './localStore';

export const NEWS_SOURCES_KEY = 'vibeclub_news_sources_v1';
export const CUSTOM_SOURCES_KEY = 'vibeclub_news_custom_v1';
export const DEFAULT_SOURCES = [
  { id: 'techcrunch', name: 'TechCrunch' },
  { id: 'yourstory', name: 'YourStory' },
  { id: 'inc42', name: 'Inc42' },
  { id: 'bbc-tech', name: 'BBC Technology' },
  { id: 'bbc-world', name: 'BBC World' },
  { id: 'livemint', name: 'LiveMint' },
  { id: 'et-tech', name: 'Economic Times' },
  { id: 'hacker-news', name: 'Hacker News' },
];

export function loadSourcePrefs() {
  const saved = loadLocal(NEWS_SOURCES_KEY, null);
  const prefs = {};
  for (const s of DEFAULT_SOURCES) prefs[s.id] = saved ? saved[s.id] !== false : true;
  return prefs;
}
export function saveSourcePrefs(prefs) { saveLocal(NEWS_SOURCES_KEY, prefs); }
export function loadCustomSources() { return loadLocal(CUSTOM_SOURCES_KEY, []); }
export function saveCustomSources(list) { saveLocal(CUSTOM_SOURCES_KEY, list); }
export function enabledSourceIds(prefs) {
  return DEFAULT_SOURCES.filter((s) => prefs[s.id] !== false).map((s) => s.id);
}
