import { House, Newspaper, Radio, Settings2, Sparkles } from 'lucide-react';

// The whole app has exactly five primary sections — no duplicates anywhere.
export const PRIMARY_NAV = [
  { to: '/', label: 'Feed', icon: House, end: true, hint: 'Moments, ideas & build logs' },
  { to: '/rooms', label: 'Rooms', icon: Radio, hint: 'Topic-based builder rooms' },
  { to: '/startup-lab', label: 'Startup Lab', icon: Sparkles, hint: 'Guide, AI tools & your ideas' },
  { to: '/news', label: 'News & Digest', icon: Newspaper, hint: '60-word multi-source shorts' },
  { to: '/settings', label: 'Settings', icon: Settings2, hint: 'Account, themes & preferences' },
];

export const NAV_GROUPS = [
  { label: 'VibeClub', items: PRIMARY_NAV },
];

export const COLLAPSED_NAV = PRIMARY_NAV;

export function visibleNavGroups() {
  return NAV_GROUPS;
}

export const ROUTE_TITLES = [
  ['/', 'Feed'],
  ['/discover', 'Rooms'],
  ['/explore', 'Rooms'],
  ['/rooms', 'Rooms'],
  ['/rooms/create', 'Create a room'],
  ['/groups/new', 'Create a room'],
  ['/groups/mine', 'My rooms'],
  ['/rooms/:id/edit', 'Edit room'],
  ['/startup-lab', 'Startup Lab'],
  ['/ai', 'Startup Lab'],
  ['/articles', 'News & Digest'],
  ['/articles/new', 'Write an article'],
  ['/articles/:id', 'Article'],
  ['/news', 'News & Digest'],
  ['/messages', 'Messages'],
  ['/people', 'People'],
  ['/profile', 'Profile'],
  ['/followers', 'Followers'],
  ['/following', 'Following'],
  ['/calls', 'Voice calls'],
  ['/video', 'Video calls'],
  ['/notifications', 'Notifications'],
  ['/settings', 'Settings'],
  ['/settings/appearance', 'Settings'],
  ['/briefs', 'News & Digest'],
  ['/auth', 'Sign in'],
  ['/admin', 'Admin tools'],
];

export function pageTitle(pathname) {
  const path = String(pathname || '').replace(/\/+$/, '') || '/';
  const exact = ROUTE_TITLES.find(([pattern]) => pattern === path);
  if (exact) return exact[1];
  const dynamic = ROUTE_TITLES.find(([pattern]) => pattern.includes(':') && new RegExp('^' + pattern.replace(/:[^/]+/g, '[^/]+') + '$').test(path));
  if (dynamic) return dynamic[1];
  if (path.startsWith('/messages/')) return 'Conversation';
  if (path.startsWith('/profile/')) return 'Builder profile';
  if (path.startsWith('/news/')) return 'News & Digest';
  if (path.startsWith('/groups/') || path.startsWith('/rooms/')) return 'Room';
  if (path.startsWith('/settings/')) return 'Settings';
  if (path.startsWith('/startup-lab')) return 'Startup Lab';
  return 'Feed';
}

// Maps a route to the single smart header action for that page.
export function primaryActionFor(pathname) {
  const path = String(pathname || '');
  if (path === '/' || path === '/feed') return { label: 'New Post', event: 'vibeclub:feed:new', path: '/', query: 'new=post' };
  if (path.startsWith('/rooms') || path.startsWith('/discover') || path.startsWith('/explore')) return { label: 'Create Room', event: 'vibeclub:rooms:create', path: '/rooms', query: 'create=room' };
  if (path.startsWith('/startup-lab') || path.startsWith('/ai')) return { label: 'Add Idea', event: 'vibeclub:startup:add-idea', path: '/startup-lab', query: 'add=idea' };
  if (path.startsWith('/news') || path.startsWith('/articles') || path.startsWith('/briefs')) return { label: 'Add Source', event: 'vibeclub:news:add-source', path: '/news', query: 'add=source' };
  return null;
}
