import { Link, useLocation } from 'react-router-dom';
import { ChevronRight, Command, Moon, Search, Sun } from 'lucide-react';
import { useTheme } from '../context/ThemeContext';
import { useAuth } from '../context/AuthContext';
import { pageTitle } from '../lib/navigation';
import { prefetchRoute } from '../lib/routePrefetch';
import Avatar from './Avatar';
import { Button } from './ui';

export default function WorkspaceBar() {
  const { pathname } = useLocation();
  const { isDark, toggleTheme } = useTheme();
  const { user } = useAuth();
  const ThemeIcon = isDark ? Sun : Moon;
  return (
    <div className="workspace-bar">
      <div className="flex min-w-0 items-center gap-2 text-sm" aria-label="Current section">
        <span className="text-muted">Workspace</span><ChevronRight size={14} className="text-subtle" aria-hidden="true" />
        <span className="truncate font-semibold text-ink">{pageTitle(pathname)}</span>
      </div>
      <div className="flex items-center gap-2">
        <Button
          variant="secondary"
          size="sm"
          aria-label="Search VibeClub"
          onClick={() => window.dispatchEvent(new Event('vibeclub:command-open'))}
          leftIcon={<Search size={15} />}
          className="workspace-search"
        >
          <span className="hidden sm:inline">Search</span>
          <kbd className="kbd-key hidden sm:inline-flex"><Command size={10} /> K</kbd>
        </Button>
        <Button
          variant="secondary"
          size="icon"
          aria-label={`Switch to ${isDark ? 'light' : 'dark'} mode`}
          title={`Switch to ${isDark ? 'light' : 'dark'} mode`}
          onClick={toggleTheme}
          leftIcon={<ThemeIcon size={17} />}
        />
        {user && (
          <Link to="/profile" aria-label="Open your profile" onMouseEnter={() => prefetchRoute('/profile')} onFocus={() => prefetchRoute('/profile')}>
            <Avatar user={user} size="sm" showOnline />
          </Link>
        )}
      </div>
    </div>
  );
}
