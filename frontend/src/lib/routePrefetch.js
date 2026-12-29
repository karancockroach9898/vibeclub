const pages = {
  '/': () => import('../pages/FeedPage'),
  '/rooms': () => import('../pages/RoomsPage'),
  '/startup-lab': () => import('../pages/StartupLabPage'),
  '/news': () => import('../pages/NewsPage'),
  '/settings': () => import('../pages/SettingsPage'),
  '/rooms/create': () => import('../pages/GroupCreatePage'),
  '/groups/new': () => import('../pages/GroupCreatePage'),
  '/articles/new': () => import('../pages/ArticleCreatePage'),
  '/articles/:id': () => import('../pages/ArticleReaderPage'),
  '/messages': () => import('../pages/SocialPage'),
  '/people': () => import('../pages/SocialPage'),
  '/calls': () => import('../pages/WorkspacePages'),
  '/video': () => import('../pages/WorkspacePages'),
  '/notifications': () => import('../pages/WorkspacePages'),
  '/auth': () => import('../pages/AuthPage'),
  '/profile': () => import('../pages/ProfilePage'),
  '/admin': () => import('../pages/AdminPage'),
};

const prefetched = new Set();

function loaderFor(path) {
  const clean = String(path || '').split('?')[0].replace(/\/+$/, '') || '/';
  if (pages[clean]) return pages[clean];
  const dynamic = Object.entries(pages).find(([pattern]) => {
    if (!pattern.includes(':')) return false;
    const rx = new RegExp('^' + pattern.replace(/:[^/]+/g, '[^/]+') + '$');
    return rx.test(clean);
  });
  return dynamic?.[1];
}

export function prefetchRoute(path) {
  const key = String(path || '').split('?')[0];
  if (prefetched.has(key)) return;
  const loader = loaderFor(key);
  if (!loader) return;
  prefetched.add(key);
  loader().catch(() => { prefetched.delete(key); });
}

export function prefetchMajorRoutes() {
  const routes = ['/', '/rooms', '/startup-lab', '/news', '/settings'];
  if (typeof window !== 'undefined' && 'requestIdleCallback' in window) {
    window.requestIdleCallback(() => routes.forEach(prefetchRoute), { timeout: 2500 });
  } else {
    routes.forEach(prefetchRoute);
  }
}
