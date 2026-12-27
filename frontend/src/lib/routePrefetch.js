const pages = {
  '/': () => import('../pages/DashboardPage'),
  '/auth': () => import('../pages/AuthPage'),
  '/profile': () => import('../pages/ProfilePage'),
  '/articles': () => import('../pages/ArticlesPage'),
  '/articles/new': () => import('../pages/ArticleCreatePage'),
  '/ai': () => import('../pages/AiPage'),
  '/news': () => import('../pages/WorkspacePages'),
  '/messages': () => import('../pages/SocialPage'),
  '/people': () => import('../pages/SocialPage'),
  '/calls': () => import('../pages/WorkspacePages'),
  '/explore': () => import('../pages/ExplorePage'),
  '/rooms': () => import('../pages/ExplorePage'),
  '/rooms/create': () => import('../pages/GroupCreatePage'),
  '/groups/new': () => import('../pages/GroupCreatePage'),
  '/settings': () => import('../pages/WorkspacePages'),
};

export function prefetchRoute(path) {
  pages[path]?.().catch(() => {});
}

export function prefetchMajorRoutes() {
  const routes = ['/', '/articles', '/ai', '/news', '/explore'];
  if (typeof window !== 'undefined' && 'requestIdleCallback' in window) {
    window.requestIdleCallback(() => routes.forEach(prefetchRoute), { timeout: 2500 });
  } else {
    routes.forEach(prefetchRoute);
  }
}
