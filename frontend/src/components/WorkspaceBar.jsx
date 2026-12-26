import { useLocation } from 'react-router-dom';
import { ChevronRight, Command, Search, Sun, Moon } from 'lucide-react';
import { useTheme } from '../context/ThemeContext';
import { useAuth } from '../context/AuthContext';
import Avatar from './Avatar';
import { Link } from 'react-router-dom';
import { prefetchRoute } from '../lib/routePrefetch';

function pageName(path) {
  if (path === '/' || path === '/explore') return 'Explore';
  if (path === '/groups/mine') return 'My rooms';
  if (path === '/groups/new') return 'Create a room';
  if (path.startsWith('/groups/')) return 'Room';
  if (path === '/articles/new') return 'Write an article';
  if (path === '/articles') return 'Articles';
  if (path.startsWith('/articles/')) return 'Article';
  return ({ '/profile': 'Profile', '/ai': 'AI Co-Pilot', '/briefs': 'Builder Brief', '/auth': 'Sign in', '/admin': 'Admin tools' })[path] || 'Workspace';
}

export default function WorkspaceBar() {
  const { pathname } = useLocation();
  const { isDark, toggleTheme } = useTheme();
  const { user } = useAuth();
  const ThemeIcon = isDark ? Sun : Moon;
  return (
    <div className="workspace-bar">
      <div className="flex min-w-0 items-center gap-2 text-sm">
        <span className="text-muted">Workspace</span><ChevronRight size={14} className="text-subtle" />
        <span className="truncate font-semibold text-ink">{pageName(pathname)}</span>
      </div>
      <div className="flex items-center gap-2">
        <button type="button" className="workspace-search" onClick={() => window.dispatchEvent(new Event('vibeclub:command-open'))}>
          <Search size={16} /> <span>Search</span><kbd><Command size={11} /> K</kbd>
        </button>
        <button type="button" aria-label={`Switch to ${isDark ? 'light' : 'dark'} mode`} onClick={toggleTheme} className="workspace-icon"><ThemeIcon size={17} /></button>
        {user && <Link to="/profile" aria-label="Open your profile" onMouseEnter={() => prefetchRoute('/profile')} onFocus={() => prefetchRoute('/profile')}><Avatar user={user} size="sm" showOnline /></Link>}
      </div>
    </div>
  );
}
