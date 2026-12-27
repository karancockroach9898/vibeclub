import {
  BookOpen,
  Compass,
  House,
  MessageCircle,
  Newspaper,
  Radio,
  Settings2,
  ShieldCheck,
  Sparkles,
  Users,
  Video,
} from 'lucide-react';

export const NAV_GROUPS = [
  {
    label: 'Discover',
    items: [
      { to: '/', label: 'Dashboard', icon: House, end: true },
      { to: '/discover', label: 'Discover', icon: Compass, end: true },
      { to: '/rooms', label: 'Rooms', icon: Users },
      { to: '/news', label: 'News', icon: Newspaper },
    ],
  },
  {
    label: 'Your space',
    auth: true,
    items: [
      { to: '/groups/mine', label: 'My groups', icon: Users },
      { to: '/people', label: 'People', icon: Users },
      { to: '/messages', label: 'Messages', icon: MessageCircle, unread: true },
      { to: '/calls', label: 'Voice calls', icon: Radio },
      { to: '/video', label: 'Video calls', icon: Video },
      { to: '/articles', label: 'Articles', icon: BookOpen },
    ],
  },
  {
    label: 'Library',
    guest: true,
    items: [{ to: '/articles', label: 'Articles', icon: BookOpen }],
  },
  {
    label: 'Community',
    items: [
      { to: '/ai', label: 'AI Co-Pilot', icon: Sparkles },
      { to: '/notifications', label: 'Notification center', icon: ShieldCheck, auth: true },
      { to: '/settings', label: 'Settings', icon: Settings2 },
      { to: '/admin', label: 'Admin tools', icon: ShieldCheck, admin: true },
    ],
  },
];

export const COLLAPSED_NAV = [
  { to: '/', label: 'Dashboard', icon: House, end: true },
  { to: '/discover', label: 'Discover', icon: Compass, end: true },
  { to: '/rooms', label: 'Rooms', icon: Users },
  { to: '/news', label: 'News', icon: Newspaper },
  { to: '/messages', label: 'Messages', icon: MessageCircle, auth: true, unread: true },
  { to: '/profile', label: 'Profile', icon: Users, auth: true },
];

export function visibleNavGroups({ user }) {
  return NAV_GROUPS.filter((group) => {
    if (group.auth && !user) return false;
    if (group.guest && user) return false;
    return true;
  }).map((group) => ({
    ...group,
    items: group.items.filter((item) => {
      if (item.auth && !user) return false;
      if (item.admin && user?.role !== 'admin') return false;
      return true;
    }),
  }));
}

export const ROUTE_TITLES = [
  ['/', 'Dashboard'],
  ['/discover', 'Discover'],
  ['/explore', 'Explore'],
  ['/rooms', 'Rooms'],
  ['/rooms/create', 'Create a room'],
  ['/groups/new', 'Create a room'],
  ['/groups/mine', 'My rooms'],
  ['/rooms/:id/edit', 'Edit room'],
  ['/articles', 'Articles'],
  ['/articles/new', 'Write an article'],
  ['/articles/:id', 'Article'],
  ['/news', 'Builder Brief'],
  ['/ai', 'AI Co-Pilot'],
  ['/messages', 'Messages'],
  ['/people', 'People'],
  ['/profile', 'Profile'],
  ['/followers', 'Followers'],
  ['/following', 'Following'],
  ['/calls', 'Voice calls'],
  ['/video', 'Video calls'],
  ['/notifications', 'Notifications'],
  ['/settings', 'Settings'],
  ['/briefs', 'Builder Brief'],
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
  if (path.startsWith('/news/')) return 'Brief';
  if (path.startsWith('/groups/') || path.startsWith('/rooms/')) return 'Room';
  if (path.startsWith('/settings/')) return 'Settings';
  return 'Workspace';
}
