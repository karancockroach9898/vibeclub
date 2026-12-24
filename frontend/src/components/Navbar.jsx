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
  ShieldCheck,
  Sparkles,
  Sun,
  UserRound,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import { MobileInstallBanner, useInstallPrompt } from './InstallPrompt';
import Avatar from './Avatar';
import NotificationBell from './NotificationBell';

function openCreateGroup(user, navigate) {
  if (!user) {
    navigate('/auth');
    return;
  }
  navigate('/');
  window.setTimeout(() => window.dispatchEvent(new Event('vibeclub:create-group')), 50);
}

function ThemeButton({ isDark, toggleTheme, className = '' }) {
  const Icon = isDark ? Sun : Moon;
  return (
    <button
      type="button"
      onClick={toggleTheme}
      aria-label={`Switch to ${isDark ? 'light' : 'dark'} mode`}
      title={`Switch to ${isDark ? 'light' : 'dark'} mode`}
      className={`inline-flex items-center justify-center gap-2 rounded-full border border-line bg-surface text-muted transition hover:bg-accent-soft hover:text-accent ${className}`}
    >
      <Icon size={18} strokeWidth={1.8} />
      <span className="hidden text-sm font-medium md:inline">{isDark ? 'Light mode' : 'Dark mode'}</span>
    </button>
  );
}

const desktopNav = [
  { to: '/', label: 'Explore', icon: Compass, end: true },
  { to: '/articles', label: 'Articles', icon: BookOpen },
  { to: '/ai', label: 'AI Co-Pilot', icon: Sparkles },
];

export default function Navbar() {
  const { user, logout } = useAuth();
  const { isDark, toggleTheme } = useTheme();
  const { canInstall, promptInstall } = useInstallPrompt();
  const navigate = useNavigate();
  const [menuOpen, setMenuOpen] = useState(false);
  const openCommandPalette = () => window.dispatchEvent(new Event('vibeclub:command-open'));
  const createGroup = () => openCreateGroup(user, navigate);

  function handleLogout() {
    setMenuOpen(false);
    logout();
    navigate('/auth');
  }

  return (
    <>
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-[240px] flex-col border-r border-line bg-surface px-4 py-6 md:flex">
        <Link to="/" className="mb-9 flex items-center gap-2.5 px-2 text-ink">
          <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-accent text-lg font-extrabold text-white">V</span>
          <span className="text-xl font-extrabold tracking-[-0.06em]">VibeClub</span>
        </Link>

        <button onClick={openCommandPalette} className="mb-5 flex items-center gap-3 rounded-xl bg-canvas px-3 py-3 text-left text-sm text-muted transition hover:text-ink">
          <Search size={20} strokeWidth={1.8} />
          <span className="flex-1">Quick Find</span>
          <kbd className="rounded-md border border-line bg-surface px-1.5 py-0.5 text-[10px]">⌘K</kbd>
        </button>

        <nav className="flex-1 space-y-1">
          {desktopNav.map(({ to, label, icon: Icon, end }) => (
            <NavLink
              key={to}
              to={to}
              end={end}
              className={({ isActive }) => `flex items-center gap-3 rounded-xl px-3 py-3 text-sm transition ${isActive ? 'bg-accent-soft font-bold text-accent' : 'text-ink hover:bg-canvas'}`}
            >
              <Icon size={21} strokeWidth={1.8} />
              {label}
            </NavLink>
          ))}
          <button onClick={createGroup} className="flex w-full items-center gap-3 rounded-xl px-3 py-3 text-left text-sm text-ink transition hover:bg-canvas">
            <Plus size={21} strokeWidth={1.8} />
            Create Group
          </button>
          <div className="flex items-center rounded-xl text-sm text-ink transition hover:bg-canvas">
            <NotificationBell align="left" label="Notifications" />
          </div>
          {user && (
            <NavLink to="/profile" className={({ isActive }) => `flex items-center gap-3 rounded-xl px-3 py-3 text-sm transition ${isActive ? 'bg-accent-soft font-bold text-accent' : 'text-ink hover:bg-canvas'}`}>
              <UserRound size={21} strokeWidth={1.8} />
              Profile
            </NavLink>
          )}
          {user?.role === 'admin' && (
            <NavLink to="/admin" className={({ isActive }) => `flex items-center gap-3 rounded-xl px-3 py-3 text-sm transition ${isActive ? 'bg-accent-soft font-bold text-accent' : 'text-ink hover:bg-canvas'}`}>
              <ShieldCheck size={21} strokeWidth={1.8} />
              Admin
            </NavLink>
          )}
        </nav>

        <div className="space-y-2 border-t border-line pt-4">
          <ThemeButton isDark={isDark} toggleTheme={toggleTheme} className="w-full justify-start px-3 py-2.5" />
          {canInstall && (
            <button onClick={promptInstall} className="flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-sm text-muted transition hover:bg-canvas hover:text-ink">
              <Download size={19} strokeWidth={1.8} /> Install App
            </button>
          )}
          {user ? (
            <div className="flex items-center gap-3 rounded-2xl bg-canvas p-3">
              <Avatar user={user} size="md" showOnline />
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-bold text-ink">{user.name}</p>
                <p className="truncate text-xs text-muted">{user.roleBadge || user.role || 'Builder'}</p>
              </div>
              <button onClick={handleLogout} aria-label="Log out" className="rounded-full p-2 text-muted hover:bg-surface hover:text-ink">
                <LogOut size={17} strokeWidth={1.8} />
              </button>
            </div>
          ) : (
            <Link to="/auth" className="block rounded-full bg-accent px-4 py-2.5 text-center text-sm font-bold text-white hover:bg-accent-hover">Sign in</Link>
          )}
        </div>
      </aside>

      <header className="sticky top-0 z-30 border-b border-line bg-surface/90 backdrop-blur-xl md:hidden">
        <div className="flex h-14 items-center justify-between px-4">
          <Link to="/" className="text-lg font-extrabold tracking-[-0.06em] text-ink">VibeClub</Link>
          <div className="flex items-center gap-1">
            <NotificationBell align="right" />
            <ThemeButton isDark={isDark} toggleTheme={toggleTheme} className="h-9 w-9 border-0 bg-transparent" />
            <Link to="/ai" aria-label="AI Co-Pilot" className="inline-flex h-9 w-9 items-center justify-center rounded-full text-muted hover:bg-accent-soft hover:text-accent">
              <Sparkles size={20} strokeWidth={1.8} />
            </Link>
            {canInstall && (
              <button onClick={promptInstall} aria-label="Install VibeClub" className="inline-flex h-9 w-9 items-center justify-center rounded-full text-muted hover:bg-accent-soft hover:text-accent">
                <Download size={19} strokeWidth={1.8} />
              </button>
            )}
          </div>
        </div>
        <MobileInstallBanner />
      </header>

      <nav aria-label="Main navigation" className="pb-safe fixed inset-x-0 bottom-0 z-30 border-t border-line bg-surface/95 backdrop-blur-xl md:hidden">
        <div className="mx-auto flex h-[60px] max-w-lg items-center justify-around px-2">
          <NavLink to="/" end className={({ isActive }) => `flex h-full flex-1 items-center justify-center ${isActive ? 'text-accent' : 'text-muted'}`} aria-label="Home">
            <Home size={23} strokeWidth={1.8} />
          </NavLink>
          <button onClick={openCommandPalette} aria-label="Search" className="flex h-full flex-1 items-center justify-center text-muted hover:text-accent">
            <Search size={23} strokeWidth={1.8} />
          </button>
          <button onClick={createGroup} aria-label="Create Group" className="flex h-10 w-10 items-center justify-center rounded-2xl bg-accent text-white shadow-sm active:scale-95">
            <Plus size={24} strokeWidth={2} />
          </button>
          <NavLink to="/articles" className={({ isActive }) => `flex h-full flex-1 items-center justify-center ${isActive ? 'text-accent' : 'text-muted'}`} aria-label="Articles">
            <BookOpen size={23} strokeWidth={1.8} />
          </NavLink>
          <NavLink to={user ? '/profile' : '/auth'} className={({ isActive }) => `flex h-full flex-1 items-center justify-center ${isActive ? 'text-accent' : 'text-muted'}`} aria-label="Profile">
            <UserRound size={23} strokeWidth={1.8} />
          </NavLink>
        </div>
      </nav>
    </>
  );
}
