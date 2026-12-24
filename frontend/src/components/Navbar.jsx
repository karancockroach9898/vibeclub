import { useState } from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import {
  BookOpen,
  Compass,
  Download,
  Home,
  LogOut,
  Moon,
  Plus,
  Search,
  Settings2,
  ShieldCheck,
  Sparkles,
  Sun,
  UserRound,
  Users,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import { MobileInstallBanner, useInstallPrompt } from './InstallPrompt';
import Avatar from './Avatar';
import NotificationBell from './NotificationBell';

function openCreateGroup(user, navigate) {
  navigate(user ? '/groups/new' : '/auth');
}

function BrandMark() {
  return (
    <svg aria-hidden="true" viewBox="0 0 32 32" className="h-8 w-8 shrink-0 text-ink" fill="none">
      <path d="M5 8.5 16 2l11 6.5v15L16 30 5 23.5v-15Z" stroke="currentColor" strokeWidth="1.75" />
      <path d="M11 12h10M11 16h7M11 20h10" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" />
    </svg>
  );
}

function ThemeButton({ isDark, toggleTheme, className = '' }) {
  const Icon = isDark ? Sun : Moon;
  return (
    <button
      type="button"
      onClick={toggleTheme}
      aria-label={`Switch to ${isDark ? 'light' : 'dark'} mode`}
      title={`Switch to ${isDark ? 'light' : 'dark'} mode`}
      className={`inline-flex items-center gap-2 rounded-xl px-3 py-2.5 text-sm text-muted transition-colors hover:bg-canvas hover:text-ink ${className}`}
    >
      <Icon size={18} strokeWidth={1.75} />
      <span className="hidden font-medium md:inline">{isDark ? 'Light appearance' : 'Dark appearance'}</span>
    </button>
  );
}

const desktopNav = [
  { to: '/explore', label: 'Explore', icon: Compass },
  { to: '/groups/mine', label: 'My Groups', icon: Users, authenticated: true },
  { to: '/articles', label: 'Articles', icon: BookOpen },
  { to: '/ai', label: 'AI Co-Pilot', icon: Sparkles },
];

export default function Navbar() {
  const { user, logout } = useAuth();
  const { isDark, toggleTheme } = useTheme();
  const { canInstall, promptInstall } = useInstallPrompt();
  const navigate = useNavigate();
  const [settingsOpen, setSettingsOpen] = useState(false);
  const openCommandPalette = () => window.dispatchEvent(new Event('vibeclub:command-open'));
  const createGroup = () => openCreateGroup(user, navigate);

  function handleLogout() {
    logout();
    navigate('/auth');
  }

  return (
    <>
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-[240px] flex-col border-r border-line bg-surface/75 px-4 py-6 backdrop-blur-xl md:flex">
        <Link to={user ? '/explore' : '/'} className="mb-8 flex items-center gap-3 px-2 text-ink">
          <BrandMark />
          <span className="text-[19px] font-bold tracking-[-0.04em]">VibeClub</span>
        </Link>

        <button onClick={openCommandPalette} className="mb-6 flex items-center gap-3 rounded-xl border border-line bg-canvas/70 px-3 py-2.5 text-left text-sm text-muted transition-colors hover:text-ink">
          <Search size={18} strokeWidth={1.75} />
          <span className="flex-1">Quick Find</span>
          <kbd className="rounded-md border border-line bg-surface px-1.5 py-0.5 font-mono text-[10px]">Ctrl K</kbd>
        </button>

        <nav className="flex-1 space-y-1">
          {desktopNav.filter((item) => !item.authenticated || user).map(({ to, label, icon: Icon }) => (
            <NavLink
              key={to}
              to={to}
              className={({ isActive }) => `flex items-center gap-3 rounded-xl px-3 py-3 text-sm transition-colors ${isActive ? 'bg-accent-soft font-semibold text-accent' : 'text-ink hover:bg-canvas'}`}
            >
              <Icon size={19} strokeWidth={1.75} />
              {label}
            </NavLink>
          ))}
          <button onClick={createGroup} className="flex w-full items-center gap-3 rounded-xl px-3 py-3 text-left text-sm text-ink transition-colors hover:bg-canvas">
            <Plus size={19} strokeWidth={1.75} />
            Create Group
          </button>
          <div className="flex items-center rounded-xl text-sm text-ink transition-colors hover:bg-canvas">
            <NotificationBell align="left" label="Notifications" />
          </div>
          {user && (
            <NavLink to="/profile" className={({ isActive }) => `flex items-center gap-3 rounded-xl px-3 py-3 text-sm transition-colors ${isActive ? 'bg-accent-soft font-semibold text-accent' : 'text-ink hover:bg-canvas'}`}>
              <UserRound size={19} strokeWidth={1.75} />
              Profile
            </NavLink>
          )}
          {user?.role === 'admin' && (
            <NavLink to="/admin" className={({ isActive }) => `flex items-center gap-3 rounded-xl px-3 py-3 text-sm transition-colors ${isActive ? 'bg-accent-soft font-semibold text-accent' : 'text-ink hover:bg-canvas'}`}>
              <ShieldCheck size={19} strokeWidth={1.75} />
              Admin
            </NavLink>
          )}
        </nav>

        <div className="space-y-2 border-t border-line pt-4">
          <button type="button" onClick={() => setSettingsOpen((open) => !open)} aria-expanded={settingsOpen} className="flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium text-muted transition-colors hover:bg-canvas hover:text-ink">
            <Settings2 size={18} strokeWidth={1.75} /> Quick settings
          </button>
          {settingsOpen && (
            <div className="rounded-xl bg-canvas/70 p-1">
              <ThemeButton isDark={isDark} toggleTheme={toggleTheme} className="w-full" />
              {canInstall && (
                <button onClick={promptInstall} className="flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-sm text-muted transition-colors hover:bg-canvas hover:text-ink">
                  <Download size={18} strokeWidth={1.75} /> Install App
                </button>
              )}
            </div>
          )}
          {user ? (
            <div className="flex items-center gap-3 rounded-2xl bg-canvas/70 p-3">
              <Avatar user={user} size="md" showOnline />
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-semibold text-ink">{user.name}</p>
                <p className="truncate text-xs text-muted">{user.roleBadge || user.role || 'Builder'}</p>
              </div>
              <button onClick={handleLogout} aria-label="Log out" className="rounded-full p-2 text-muted hover:bg-surface hover:text-ink">
                <LogOut size={17} strokeWidth={1.75} />
              </button>
            </div>
          ) : (
            <Link to="/auth" className="block rounded-full bg-accent px-4 py-2.5 text-center text-sm font-semibold text-white hover:bg-accent-hover">Sign in</Link>
          )}
        </div>
      </aside>

      <header className="sticky top-0 z-30 border-b border-line bg-surface/75 backdrop-blur-xl md:hidden">
        <div className="flex h-[52px] items-center justify-between px-4">
          <Link to={user ? '/explore' : '/'} className="flex items-center gap-2 text-ink">
            <BrandMark />
            <span className="text-[17px] font-bold tracking-[-0.04em]">VibeClub</span>
          </Link>
          <div className="flex items-center gap-1">
            <NotificationBell align="right" />
            <ThemeButton isDark={isDark} toggleTheme={toggleTheme} className="h-9 w-9 justify-center rounded-full px-0" />
            {canInstall && (
              <button onClick={promptInstall} aria-label="Install VibeClub" className="inline-flex h-9 w-9 items-center justify-center rounded-full text-muted hover:bg-canvas hover:text-ink">
                <Download size={18} strokeWidth={1.75} />
              </button>
            )}
          </div>
        </div>
        <MobileInstallBanner />
      </header>

      <nav aria-label="Main navigation" className="pb-safe fixed inset-x-0 bottom-0 z-30 border-t border-line bg-surface/90 backdrop-blur-xl md:hidden">
        <div className="mx-auto flex h-16 max-w-lg items-center justify-around px-2">
          <NavLink to="/explore" className={({ isActive }) => `flex h-full flex-1 items-center justify-center ${isActive ? 'text-accent' : 'text-muted'}`} aria-label="Home">
            <Home size={21} strokeWidth={1.75} />
          </NavLink>
          <button onClick={openCommandPalette} aria-label="Search" className="flex h-full flex-1 items-center justify-center text-muted hover:text-ink">
            <Search size={21} strokeWidth={1.75} />
          </button>
          <button onClick={createGroup} aria-label="Create Group" className="flex h-11 w-11 items-center justify-center rounded-full bg-accent text-white transition-transform active:scale-[0.98]">
            <Plus size={23} strokeWidth={1.75} />
          </button>
          <NavLink to="/articles" className={({ isActive }) => `flex h-full flex-1 items-center justify-center ${isActive ? 'text-accent' : 'text-muted'}`} aria-label="Articles">
            <BookOpen size={21} strokeWidth={1.75} />
          </NavLink>
          <NavLink to={user ? '/profile' : '/auth'} className={({ isActive }) => `flex h-full flex-1 items-center justify-center ${isActive ? 'text-accent' : 'text-muted'}`} aria-label="Profile">
            <UserRound size={21} strokeWidth={1.75} />
          </NavLink>
        </div>
      </nav>
    </>
  );
}
