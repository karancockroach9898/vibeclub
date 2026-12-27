const pages = {
  '/': () => import('../pages/DashboardPage'),
  '/discover': () => import('../pages/ExplorePage'),
  '/explore': () => import('../pages/ExplorePage'),
  '/rooms': () => import('../pages/ExplorePage'),
  '/rooms/create': () => import('../pages/GroupCreatePage'),
  '/groups/new': () => import('../pages/GroupCreatePage'),
  '/groups/mine': () => import('../pages/ExplorePage'),
  '/articles': () => import('../pages/ArticlesPage'),
  '/articles/new': () => import('../pages/ArticleCreatePage'),
  '/articles/:id': () => import('../pages/ArticleReaderPage'),
  '/ai': () => import('../pages/AiPage'),
  '/news': () => import('../pages/WorkspacePages'),
  '/messages': () => import('../pages/SocialPage'),
  '/people': () => import('../pages/SocialPage'),
  '/calls': () => import('../pages/WorkspacePages'),
  '/video': () => import('../pages/WorkspacePages'),
  '/settings': () => import('../pages/WorkspacePages'),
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
  const routes = ['/', '/rooms', '/articles', '/ai', '/news'];
  if (typeof window !== 'undefined' && 'requestIdleCallback' in window) {
    window.requestIdleCallback(() => routes.forEach(prefetchRoute), { timeout: 2500 });
  } else {
    routes.forEach(prefetchRoute);
  }
}
