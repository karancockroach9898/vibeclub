const pages = {
  '/profile': () => import('../pages/ProfilePage'),
  '/articles': () => import('../pages/ArticlesPage'),
  '/ai': () => import('../pages/AiPage'),
  '/groups/new': () => import('../pages/GroupCreatePage'),
  '/auth': () => import('../pages/AuthPage'),
};

export function prefetchRoute(path) {
  pages[path]?.().catch(() => {});
}
