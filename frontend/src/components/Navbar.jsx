import { useEffect, useRef, useState } from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import {
  BookOpen,
  ChevronDown,
  Compass,
  Download,
  House,
  LogOut,
  Menu,
  MessageCircle,
  Radio,
  Video,
  PanelLeftClose,
  PanelLeftOpen,
  Newspaper,
  Moon,
  Plus,
  Search,
  Settings2,
  ShieldCheck,
  Sparkles,
  Sun,
  UserRound,
  Users,
  X,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import { MobileInstallBanner, useInstallPrompt } from './InstallPrompt';
import Avatar from './Avatar';
import NotificationBell from './NotificationBell';
import { prefetchRoute } from '../lib/routePrefetch';

function BrandMark() {
  return (
    <svg aria-hidden="true" viewBox="0 0 34 34" className="h-8 w-8 shrink-0" fill="none">
      <rect x="1" y="1" width="32" height="32" rx="11" fill="currentColor" className="text-accent" />
      <path d="m8 12 4.1 11h2.1L17 16.4 19.8 23h2.1L26 12h-2.6l-2.4 7.3-2.9-7.3h-2.2l-2.9 7.3L10.6 12H8Z" fill="white" />
    </svg>
  );
}

function NavItem({ to, label, icon: Icon, onClick, end = false }) {
  return (
    <NavLink
      to={to}
      end={end}
      onClick={onClick}
      onMouseEnter={() => prefetchRoute(to)}
      onFocus={() => prefetchRoute(to)}
      className={({ isActive }) => `nav-entry flex items-center gap-3 rounded-xl px-3 py-2.5 text-[13px] transition-colors ${isActive ? 'is-active bg-accent-soft font-semibold text-accent' : 'text-muted hover:bg-canvas hover:text-ink'}`}
    >
      <Icon size={18} strokeWidth={1.75} />
      <span>{label}</span>
    </NavLink>
  );
}

function ThemeButton({ isDark, toggleTheme, className = '' }) {
  const Icon = isDark ? Sun : Moon;
  const label = isDark ? 'Light appearance' : 'Dark appearance';
  return (
    <button
      type="button"
      onClick={toggleTheme}
      aria-label={`Switch to ${isDark ? 'light' : 'dark'} mode`}
      title={`Switch to ${isDark ? 'light' : 'dark'} mode`}
      className={`inline-flex items-center gap-2 rounded-xl px-3 py-2.5 text-sm text-muted transition-colors hover:bg-canvas hover:text-ink ${className}`}
    >
      <Icon size={17} strokeWidth={1.75} />
      <span>{label}</span>
    </button>
  );
}

export default function Navbar({ collapsed = false, onToggleSidebar }) {
  const { user, logout } = useAuth();
  const { isDark, toggleTheme } = useTheme();
  const { canInstall, promptInstall } = useInstallPrompt();
  const navigate = useNavigate();
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const closeButtonRef = useRef(null);
  const openCommandPalette = () => window.dispatchEvent(new Event('vibeclub:command-open'));
  const createGroup = () => {
    setMobileMenuOpen(false);
    navigate(user ? '/groups/new' : '/auth');
  };
  const closeDrawer = () => setMobileMenuOpen(false);

  useEffect(() => {
    if (!mobileMenuOpen) return undefined;
    const previousFocus = document.activeElement;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    closeButtonRef.current?.focus();
    function handleKeyDown(event) {
      if (event.key === 'Escape') {
        event.preventDefault();
        setMobileMenuOpen(false);
        return;
      }
      if (event.key !== 'Tab') return;
      const focusable = document.querySelectorAll('[data-mobile-drawer] button:not(:disabled), [data-mobile-drawer] a[href]');
      if (!focusable.length) return;
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    }
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.body.style.overflow = previousOverflow;
      document.removeEventListener('keydown', handleKeyDown);
      previousFocus?.focus?.();
    };
  }, [mobileMenuOpen]);

  function handleLogout() {
    closeDrawer();
    logout();
    navigate('/auth');
  }

  const navGroups = (
    <>
      <div className="space-y-1">
        <p className="sidebar-label">Discover</p>
        <NavItem to="/" end label="Dashboard" icon={House} onClick={closeDrawer} />
        <NavItem to="/discover" end label="Discover" icon={Compass} onClick={closeDrawer} />
        <NavItem to="/rooms" label="Rooms" icon={Users} onClick={closeDrawer} />
        <NavItem to="/news" label="News" icon={Newspaper} onClick={closeDrawer} />
      </div>
      {user && (
        <div className="mt-6 space-y-1">
          <p className="sidebar-label">Your space</p>
          <NavItem to="/groups/mine" label="My groups" icon={Users} onClick={closeDrawer} />
          <NavItem to="/people" label="People" icon={Users} onClick={closeDrawer} />
          <NavItem to="/messages" label="Messages" icon={MessageCircle} onClick={closeDrawer} />
          <NavItem to="/calls" label="Voice calls" icon={Radio} onClick={closeDrawer} />
          <NavItem to="/video" label="Video calls" icon={Video} onClick={closeDrawer} />
          <NavItem to="/articles" label="Articles" icon={BookOpen} onClick={closeDrawer} />
        </div>
      )}
      {!user && (
        <div className="mt-6 space-y-1">
          <p className="sidebar-label">Library</p>
          <NavItem to="/articles" label="Articles" icon={BookOpen} onClick={closeDrawer} />
        </div>
      )}
      <div className="mt-6 space-y-1">
        <p className="sidebar-label">Community</p>
        <NavItem to="/ai" label="AI Co-Pilot" icon={Sparkles} onClick={closeDrawer} />
        {user && <div className="px-1"><NotificationBell align="left" label="Notifications" /></div>}
        {user && <NavItem to="/notifications" label="Notification center" icon={ShieldCheck} onClick={closeDrawer} />}
        <NavItem to="/settings" label="Settings" icon={Settings2} onClick={closeDrawer} />
        {user?.role === 'admin' && <NavItem to="/admin" label="Admin tools" icon={ShieldCheck} onClick={closeDrawer} />}
      </div>
    </>
  );

  return (
    <>
      {collapsed && <aside className="desktop-sidebar fixed inset-y-0 left-0 z-30 hidden w-[72px] flex-col items-center gap-3 border-r border-line bg-surface py-5 md:flex">
        <button onClick={onToggleSidebar} aria-label="Expand sidebar" className="workspace-icon"><PanelLeftOpen size={19} /></button>
        {[[ '/', House, 'Dashboard'], ['/discover', Compass, 'Discover'], ['/rooms', Users, 'Rooms'], ['/news', Newspaper, 'News'], ...(user ? [['/messages', MessageCircle, 'Messages'], ['/profile', UserRound, 'Profile']] : [])].map(([path, Icon, label]) => <NavLink key={path} to={path} end={path === '/'} title={label} aria-label={label} className={({ isActive }) => `workspace-icon ${isActive ? 'text-accent' : ''}`}><Icon size={19} /></NavLink>)}
        <button onClick={openCommandPalette} aria-label="Search" className="workspace-icon"><Search size={18} /></button>
      </aside>}
      {!collapsed && <aside className="desktop-sidebar fixed inset-y-0 left-0 z-30 hidden w-[248px] flex-col border-r border-line bg-surface px-3.5 py-5 md:flex">
        <Link to={user ? '/explore' : '/'} className="mb-6 flex items-center gap-2.5 px-2.5 text-ink">
          <BrandMark />
          <span className="text-[18px] font-bold tracking-[-0.045em]">VibeClub</span>
          <span className="ml-auto rounded-md border border-line px-1.5 py-0.5 font-mono text-[9px] text-subtle">BETA</span>
        </Link>
        <button onClick={onToggleSidebar} aria-label="Collapse sidebar" className="mb-3 inline-flex items-center gap-2 self-end rounded-lg px-2 py-1 text-xs text-muted hover:bg-canvas"><PanelLeftClose size={15} />Collapse</button>

        <nav aria-label="Primary navigation" className="flex-1 overflow-y-auto">
          {navGroups}
        </nav>

        <div className="mt-4 border-t border-line pt-3">
          <button onClick={createGroup} className="flex w-full items-center justify-center gap-2 rounded-xl bg-accent px-3 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-accent-hover">
            <Plus size={17} strokeWidth={1.9} /> Create a room
          </button>
          <button type="button" onClick={() => setSettingsOpen((open) => !open)} aria-expanded={settingsOpen} className="mt-3 flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-xs font-medium text-muted transition-colors hover:bg-canvas hover:text-ink">
            <Settings2 size={17} strokeWidth={1.75} />
            <span className="flex-1 text-left">Appearance & settings</span>
            <ChevronDown size={14} className={`transition-transform ${settingsOpen ? 'rotate-180' : ''}`} />
          </button>
          {settingsOpen && (
            <div className="mb-2 mt-1 rounded-xl bg-canvas/70 p-1">
              <ThemeButton isDark={isDark} toggleTheme={toggleTheme} className="w-full text-xs" />
              {canInstall && (
                <button onClick={promptInstall} className="flex w-full items-center gap-2 rounded-xl px-3 py-2.5 text-xs text-muted transition-colors hover:bg-surface hover:text-ink">
                  <Download size={16} strokeWidth={1.75} /> Install VibeClub
                </button>
              )}
            </div>
          )}
          {user ? (
            <div className="mt-1 flex items-center gap-2 rounded-xl p-2 transition-colors hover:bg-canvas">
              <Link to="/profile" className="flex min-w-0 flex-1 items-center gap-2.5 rounded-lg text-left" aria-label="Open your profile">
                <Avatar user={user} size="sm" showOnline />
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-xs font-semibold text-ink">{user.name}</span>
                  <span className="mt-0.5 block truncate text-[10px] text-muted">{user.roleBadge || user.role || 'Builder'}</span>
                </span>
              </Link>
              <button onClick={handleLogout} aria-label="Log out" title="Log out" className="rounded-lg p-2 text-muted hover:bg-surface hover:text-ink">
                <LogOut size={16} strokeWidth={1.75} />
              </button>
            </div>
          ) : (
            <Link to="/auth" className="mt-2 flex items-center gap-2 rounded-xl px-3 py-2.5 text-sm font-semibold text-ink transition-colors hover:bg-canvas">
              <UserRound size={17} strokeWidth={1.75} /> Sign in
            </Link>
          )}
        </div>
      </aside>}

      <header className="mobile-header sticky top-0 z-30 border-b border-line bg-surface/90 backdrop-blur-xl md:hidden">
        <div className="flex h-[54px] items-center justify-between px-4">
          <Link to={user ? '/explore' : '/'} className="flex items-center gap-2 text-ink">
            <BrandMark />
            <span className="text-[17px] font-bold tracking-[-0.045em]">VibeClub</span>
          </Link>
          <div className="flex items-center gap-1">
            {user && <NotificationBell align="right" />}
            <button type="button" onClick={() => setMobileMenuOpen(true)} aria-label="Open navigation menu" title="Menu" aria-expanded={mobileMenuOpen} className="inline-flex h-9 w-9 items-center justify-center rounded-full text-muted hover:bg-canvas hover:text-ink">
              <Menu size={19} strokeWidth={1.75} />
            </button>
          </div>
        </div>
        <MobileInstallBanner />
      </header>

      <nav aria-label="Main navigation" className="mobile-tabbar pb-safe fixed inset-x-0 bottom-0 z-30 border-t border-line bg-surface/95 backdrop-blur-xl md:hidden">
        <div className="mx-auto flex h-[62px] max-w-lg items-center justify-around px-2">
          <NavLink to="/explore" end className={({ isActive }) => `mobile-tab flex h-full flex-1 flex-col items-center justify-center gap-1 ${isActive ? 'text-accent' : 'text-muted'}`} aria-label="Explore" title="Explore">
            <House size={20} strokeWidth={1.75} /><span>Explore</span>
          </NavLink>
          <button onClick={openCommandPalette} aria-label="Search" title="Search" className="mobile-tab flex h-full flex-1 flex-col items-center justify-center gap-1 text-muted hover:text-ink">
            <Search size={20} strokeWidth={1.75} /><span>Search</span>
          </button>
          <button onClick={createGroup} aria-label="Create a room" title="Create a room" className="mobile-tab flex h-full flex-1 flex-col items-center justify-center gap-1 text-accent">
            <span className="mobile-create flex h-9 w-9 items-center justify-center rounded-[13px] bg-accent text-white shadow-sm transition-transform hover:bg-accent-hover active:scale-95">
              <Plus size={20} strokeWidth={1.9} />
            </span>
            <span>Create</span>
          </button>
          <NavLink to="/articles" className={({ isActive }) => `mobile-tab flex h-full flex-1 flex-col items-center justify-center gap-1 ${isActive ? 'text-accent' : 'text-muted'}`} aria-label="Articles" title="Articles">
            <BookOpen size={20} strokeWidth={1.75} /><span>Articles</span>
          </NavLink>
          <NavLink to={user ? '/profile' : '/auth'} className={({ isActive }) => `mobile-tab flex h-full flex-1 flex-col items-center justify-center gap-1 ${isActive ? 'text-accent' : 'text-muted'}`} aria-label="Profile" title="Profile">
            <UserRound size={20} strokeWidth={1.75} /><span>Profile</span>
          </NavLink>
        </div>
      </nav>

      {mobileMenuOpen && (
        <div className="fixed inset-0 z-[60] md:hidden">
          <button type="button" aria-label="Close navigation menu" onClick={closeDrawer} className="absolute inset-0 bg-black/35 backdrop-blur-[2px]" />
          <aside data-mobile-drawer role="dialog" aria-modal="true" aria-label="Navigation menu" className="absolute inset-y-0 left-0 flex w-[min(330px,88vw)] flex-col border-r border-line bg-surface p-4 shadow-popover">
            <div className="flex items-center justify-between border-b border-line pb-4">
              <Link to={user ? '/explore' : '/'} onClick={closeDrawer} className="flex items-center gap-2.5 text-ink">
                <BrandMark /><span className="text-base font-bold tracking-tight">VibeClub</span>
              </Link>
              <button ref={closeButtonRef} type="button" onClick={closeDrawer} aria-label="Close menu" title="Close menu" className="inline-flex h-9 w-9 items-center justify-center rounded-full text-muted hover:bg-canvas hover:text-ink"><X size={18} /></button>
            </div>
            <button onClick={() => { closeDrawer(); openCommandPalette(); }} className="mt-4 flex items-center gap-3 rounded-xl border border-line bg-canvas px-3 py-3 text-left text-sm text-muted">
              <Search size={17} /> Search VibeClub <kbd className="ml-auto font-mono text-[10px]">/</kbd>
            </button>
            <nav aria-label="Mobile menu" className="mt-5 flex-1 space-y-6 overflow-y-auto">
              {navGroups}
            </nav>
            <div className="border-t border-line pt-3">
              <ThemeButton isDark={isDark} toggleTheme={toggleTheme} className="w-full text-sm" />
              {canInstall && <button onClick={promptInstall} className="flex w-full items-center gap-2 rounded-xl px-3 py-2.5 text-sm text-muted hover:bg-canvas"><Download size={17} />Install VibeClub</button>}
              {user ? (
                <div className="mt-2 flex items-center gap-3 rounded-xl bg-canvas p-3">
                  <Avatar user={user} size="sm" showOnline />
                  <Link to="/profile" onClick={closeDrawer} className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-semibold text-ink">{user.name}</span>
                    <span className="block truncate text-xs text-muted">{user.roleBadge || 'Builder'}</span>
                  </Link>
                  <button type="button" onClick={handleLogout} aria-label="Log out" title="Log out" className="rounded-lg p-2 text-muted hover:bg-surface"><LogOut size={16} /></button>
                </div>
              ) : <Link to="/auth" onClick={closeDrawer} className="mt-2 flex items-center gap-2 rounded-xl bg-accent px-3 py-3 text-sm font-semibold text-white"><UserRound size={17} />Sign in</Link>}
            </div>
          </aside>
        </div>
      )}
    </>
  );
}
