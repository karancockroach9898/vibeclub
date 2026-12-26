export const API_URL = (import.meta.env.VITE_API_URL || 'http://localhost:5000').replace(/\/$/, '');

const TOKEN_KEY = 'vibeclub_token';
const discoveryCache = new Map();
const pendingReads = new Map();
const CACHE_MS = 15000;
let cacheGeneration = 0;

function cacheKey(path, token) {
  return JSON.stringify([token, path.replace(/\?$/, '')]);
}

export function clearDiscoveryCache() {
  cacheGeneration += 1;
  discoveryCache.clear();
  pendingReads.clear();
}

export function getCachedDiscovery(path) {
  const entry = discoveryCache.get(cacheKey(path, getToken()));
  return entry && Date.now() - entry.time < CACHE_MS ? entry.data : undefined;
}

export function getToken() {
  return localStorage.getItem(TOKEN_KEY) || '';
}

export function setToken(token) {
  clearDiscoveryCache();
  if (token) localStorage.setItem(TOKEN_KEY, token);
  else localStorage.removeItem(TOKEN_KEY);
}

export async function apiFetch(path, { method = 'GET', body, token } = {}) {
  const authToken = token !== undefined ? token : getToken();
  const cacheable = method === 'GET' && /^\/api\/(groups|articles)\??(?:[^/]*)$/.test(path);
  const key = cacheKey(path, authToken);
  const generation = cacheGeneration;
  const cached = cacheable && discoveryCache.get(key);
  if (cached && Date.now() - cached.time < CACHE_MS) return cached.data;
  if (cacheable && pendingReads.has(key)) return pendingReads.get(key);
  const request = (async () => {
  const headers = { 'Content-Type': 'application/json' };
  if (authToken) headers.Authorization = `Bearer ${authToken}`;

  const res = await fetch(`${API_URL}${path}`, {
    method,
    headers,
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const err = new Error(data.error || `Request failed (${res.status})`);
    err.status = res.status;
    throw err;
  }
  if (cacheable && generation === cacheGeneration) {
    if (discoveryCache.size >= 40) discoveryCache.delete(discoveryCache.keys().next().value);
    discoveryCache.set(key, { data, time: Date.now() });
  } else if (method !== 'GET' && method !== 'HEAD') {
    clearDiscoveryCache();
  }
  return data;
  })();
  if (!cacheable) return request;
  pendingReads.set(key, request);
  try {
    return await request;
  } finally {
    if (pendingReads.get(key) === request) pendingReads.delete(key);
  }
}
