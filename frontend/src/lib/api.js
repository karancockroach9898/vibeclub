export const API_URL = (import.meta.env.VITE_API_URL || 'http://localhost:5000').replace(/\/$/, '');

const TOKEN_KEY = 'vibeclub_token';
const FRESH_MS = 20000;
const STALE_MS = 120000;
const MAX_ENTRIES = 60;

const CACHE_PREFIXES = [
  '/api/briefs',
  '/api/news',
  '/api/groups',
  '/api/articles',
  '/api/thoughts',
  '/api/social/people',
];

const discoveryCache = new Map();
const pendingReads = new Map();
const invalidations = new Map();

function cacheKey(path, token) {
  return JSON.stringify([token, path.replace(/\?$/, '')]);
}

function isCacheable(method, path) {
  if (method !== 'GET') return false;
  const clean = path.replace(/\?$/, '');
  return CACHE_PREFIXES.some((prefix) => clean === prefix || clean.startsWith(prefix + '?'));
}

function wasInvalidated(path, time) {
  for (const [prefix, at] of invalidations.entries()) {
    if ((path === prefix || path.startsWith(prefix)) && at > time) return true;
  }
  return false;
}

export function invalidateCache(prefix) {
  const at = Date.now();
  if (prefix) invalidations.set(prefix, at);
  for (const [key, entry] of discoveryCache.entries()) {
    if (!prefix || entry.path === prefix || entry.path.startsWith(prefix)) {
      discoveryCache.delete(key);
    }
  }
  if (!prefix) {
    invalidations.clear();
    pendingReads.clear();
  } else {
    for (const [key, entry] of pendingReads.entries()) {
      if (entry.path === prefix || entry.path.startsWith(prefix)) pendingReads.delete(key);
    }
  }
}

export function clearDiscoveryCache() {
  invalidateCache();
}

export function getCachedDiscovery(path) {
  const entry = discoveryCache.get(cacheKey(path, getToken()));
  return entry && Date.now() - entry.time < STALE_MS ? entry.data : undefined;
}

export function getToken() {
  return localStorage.getItem(TOKEN_KEY) || '';
}

export function setToken(token) {
  clearDiscoveryCache();
  if (token) localStorage.setItem(TOKEN_KEY, token);
  else localStorage.removeItem(TOKEN_KEY);
}

function invalidationPrefixForMutation(path) {
  if (path.startsWith('/api/groups')) return '/api/groups';
  if (path.startsWith('/api/articles')) return '/api/articles';
  if (path.startsWith('/api/briefs') || path.startsWith('/api/news')) return '/api/briefs';
  if (path.startsWith('/api/thoughts')) return '/api/thoughts';
  if (path.startsWith('/api/social/follow')) return '/api/social/people';
  return null;
}

async function executeFetch(path, { method, body, token, signal }) {
  const headers = { 'Content-Type': 'application/json' };
  if (token) headers.Authorization = `Bearer ${token}`;

  const res = await fetch(`${API_URL}${path}`, {
    method,
    headers,
    body: body !== undefined ? JSON.stringify(body) : undefined,
    signal,
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const err = new Error(data.error || `Request failed (${res.status})`);
    err.status = res.status;
    throw err;
  }
  return data;
}

export async function apiFetch(path, { method = 'GET', body, token, signal, cache = true } = {}) {
  const authToken = token !== undefined ? token : getToken();
  const cacheable = cache && isCacheable(method, path);
  const key = cacheKey(path, authToken);

  if (!cacheable) {
    const request = executeFetch(path, { method, body, token: authToken, signal });
    const prefix = method !== 'GET' && method !== 'HEAD' ? invalidationPrefixForMutation(path) : null;
    if (prefix) {
      try {
        const data = await request;
        invalidateCache(prefix);
        return data;
      } catch (err) {
        throw err;
      }
    }
    return request;
  }

  const now = Date.now();
  const cached = discoveryCache.get(key);
  if (cached && now - cached.time < FRESH_MS && !wasInvalidated(path, cached.time)) {
    return cached.data;
  }

  if (pendingReads.has(key)) return pendingReads.get(key);

  const store = (data) => {
    const time = Date.now();
    if (!wasInvalidated(path, time)) {
      if (discoveryCache.size >= MAX_ENTRIES) discoveryCache.delete(discoveryCache.keys().next().value);
      discoveryCache.set(key, { data, time, path });
    }
    return data;
  };

  // Stale-while-revalidate: return stale data instantly and refresh in the background.
  if (cached && now - cached.time < STALE_MS && !signal?.aborted) {
    const request = executeFetch(path, { method, body, token: authToken })
      .then(store)
      .catch(() => cached.data)
      .finally(() => {
        if (pendingReads.get(key) === request) pendingReads.delete(key);
      });
    pendingReads.set(key, request);
    return cached.data;
  }

  const request = executeFetch(path, { method, body, token: authToken, signal })
    .then(store)
    .finally(() => {
      if (pendingReads.get(key) === request) pendingReads.delete(key);
    });
  pendingReads.set(key, request);
  return request;
}
