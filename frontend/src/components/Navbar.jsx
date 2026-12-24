import { useState } from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import { MobileInstallBanner, useInstallPrompt } from './InstallPrompt';
import Avatar from './Avatar';
import NotificationBell from './NotificationBell';

function IconExplore() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
      <circle cx="12" cy="12" r="9" />
      <polygon points="16.2 7.8 14.1 14.1 7.8 16.2 9.9 9.9 16.2 7.8" />
    </svg>
  );
}

function IconArticles() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
      <path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20" />
      <path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z" />
      <path d="M8 7h8M8 11h6" />
    </svg>
  );
}

function IconAi() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
      <path d="M12 3l1.9 5.1L19 10l-5.1 1.9L12 17l-1.9-5.1L5 10l5.1-1.9L12 3z" />
      <path d="M19 16l.8 2.2L22 19l-2.2.8L19 22l-.8-2.2L16 19l2.2-.8L19 16z" />
    </svg>
  );
}

function IconAdmin() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
      <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
      <path d="m9 12 2 2 4-4" />
    </svg>
  );
}

function IconProfile() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
      <circle cx="12" cy="8" r="4" />
      <path d="M4 20a8 8 0 0 1 16 0" />
    </svg>
  );
}

function IconSun() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
      <circle cx="12" cy="12" r="4" />
      <path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M6.34 17.66l-1.41 1.41M19.07 4.93l-1.41 1.41" />
    </svg>
  );
}

function IconMoon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
      <path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z" />
    </svg>
  );
}

function IconDownload() {
  return (
    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M12 3v12m0 0-4-4m4 4 4-4" />
      <path d="M4 17v2a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-2" />
    </svg>
  );
}

function IconLogout() {
  return (
    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
      <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
      <polyline points="16 17 21 12 16 7" />
      <line x1="21" y1="12" x2="9" y2="12" />
    </svg>
  );
}

export default function Navbar() {
  const { user, logout } = useAuth();
  const { isDark, toggleTheme } = useTheme();
  const { canInstall, promptInstall } = useInstallPrompt();
  const navigate = useNavigate();
  const [menuOpen, setMenuOpen] = useState(false);
  const openCommandPalette = () => window.dispatchEvent(new Event('vibeclub:command-open'));

  const navItems = [
    { to: '/', label: 'Explore', shortLabel: 'Explore', icon: IconExplore, end: true },
    { to: '/articles', label: 'Articles', shortLabel: 'Articles', icon: IconArticles },
    { to: '/ai', label: 'AI Co-Pilot', shortLabel: 'AI', icon: IconAi },
    ...(user ? [{ to: '/profile', label: 'Profile', shortLabel: 'Profile', icon: IconProfile }] : []),
    ...(user?.role === 'admin'
      ? [{ to: '/admin', label: 'Admin', shortLabel: 'Admin', icon: IconAdmin }]
      : []),
  ];

  function handleLogout() {
    setMenuOpen(false);
    logout();
    navigate('/auth');
  }

  return (
    <>
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-[232px] flex-col border-r border-line bg-surface px-3 md:flex">
        <div className="flex h-16 items-center justify-between px-2">
          <Link to="/" className="flex items-center gap-2.5 text-[15px] font-bold tracking-tight text-ink">
            <span className="relative flex h-8 w-8 items-center justify-center">
              <span className="absolute inset-0 rotate-45 rounded-[9px] bg-accent" />
              <span className="relative font-display text-lg font-extrabold text-accent-ink">V</span>
            </span>
            <span className="font-display text-lg font-extrabold tracking-[-0.06em]">vibeclub<span className="text-accent">.</span></span>
          </Link>
          <NotificationBell align="left" />
        </div>

        <button
          onClick={openCommandPalette}
          className="mx-1 mb-5 flex h-10 items-center gap-2 rounded-xl border border-line bg-canvas px-3 text-xs text-muted transition hover:border-accent/50 hover:text-ink"
        >
          <span className="text-base">⌕</span>
          <span className="flex-1 text-left">Quick search</span>
          <kbd className="rounded border border-line px-1 py-0.5 font-mono text-[8px]">⌘ / CTRL K</kbd>
        </button>

        <nav className="flex-1 space-y-1 px-1 py-1">
          {navItems.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                className={({ isActive }) =>
                  `relative flex items-center gap-2.5 rounded-xl px-3 py-2.5 text-sm font-medium transition-colors ${
                    isActive
                      ? 'bg-accent text-accent-ink shadow-sm'
                      : 'text-muted hover:bg-canvas hover:text-ink'
                  }`
                }
              >
                <Icon />
                <span>{item.label}</span>
              </NavLink>
            );
          })}
        </nav>

        <div className="space-y-2 border-t border-line px-1 py-3">
          {canInstall && (
            <button
              onClick={promptInstall}
              className="flex w-full items-center justify-center gap-2 rounded-xl border border-line bg-canvas px-3 py-2 text-xs font-semibold text-ink transition-colors hover:border-accent"
            >
              <IconDownload />
              <span>Install App</span>
            </button>
          )}

          <button
            onClick={toggleTheme}
            className="flex w-full items-center justify-between rounded-xl border border-line bg-canvas px-3 py-2 text-xs font-medium text-muted transition-colors hover:text-ink"
          >
            <span>{isDark ? 'Midnight Loft' : 'Editorial Paper'}</span>
            {isDark ? <IconSun /> : <IconMoon />}
          </button>

          {user ? (
            <div className="rounded-2xl border border-line bg-canvas p-3">
              <div className="flex items-center gap-2.5">
                <Avatar user={user} size="sm" showOnline />
                <div className="min-w-0 flex-1">
                  <div className="truncate text-xs font-semibold text-ink">{user.name}</div>
                  <div className="truncate text-[11px] text-muted">
                    {user.vibeTag ? `#${user.vibeTag}` : user.role}
                  </div>
                </div>
              </div>
              <button
                onClick={handleLogout}
                className="mt-2.5 flex w-full items-center justify-center gap-1.5 rounded-lg border border-line bg-surface py-1.5 text-xs font-medium text-muted transition-colors hover:text-red-600 dark:hover:text-red-400"
              >
                <IconLogout />
                <span>Log out</span>
              </button>
            </div>
          ) : (
            <Link
              to="/auth"
              className="block w-full rounded-lg bg-accent py-2 text-center text-sm font-medium text-white transition-colors hover:bg-accent-hover"
            >
              Sign in
            </Link>
          )}
        </div>
      </aside>

      <header className="sticky top-0 z-30 border-b border-line bg-surface/90 backdrop-blur-xl md:hidden">
        <div className="flex h-14 items-center justify-between px-4 py-2.5 backdrop-blur-xl">
          <Link to="/" className="flex items-center gap-2 text-base font-bold tracking-tight text-ink">
            <span className="relative flex h-7 w-7 items-center justify-center">
              <span className="absolute inset-0 rotate-45 rounded-[8px] bg-accent" />
              <span className="relative font-display text-sm font-extrabold text-accent-ink">V</span>
            </span>
            <span className="font-display font-extrabold tracking-tight">vibeclub<span className="text-accent">.</span></span>
          </Link>
          <div className="flex items-center gap-1.5">
            <button onClick={openCommandPalette} aria-label="Quick search" className="rounded-lg border border-line bg-canvas p-1.5 text-muted">
              <span className="text-lg leading-none">⌕</span>
            </button>
            <NotificationBell align="right" />
            {canInstall && (
              <button
                onClick={promptInstall}
                className="inline-flex items-center gap-1 rounded-lg bg-accent px-2.5 py-1.5 text-xs font-medium text-white"
              >
                <IconDownload />
                <span>Install</span>
              </button>
            )}
            <button
              onClick={toggleTheme}
              aria-label="Toggle theme"
              className="rounded-lg border border-line bg-canvas p-1.5 text-muted hover:text-ink"
            >
              {isDark ? <IconSun /> : <IconMoon />}
            </button>
          </div>
        </div>
        <MobileInstallBanner />
      </header>

      <nav className="pb-safe fixed inset-x-3 bottom-3 z-30 rounded-2xl border border-line bg-surface/90 shadow-xl backdrop-blur-xl md:hidden">
        <div className="flex min-h-14 items-center justify-around px-1">
          {navItems.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                className={({ isActive }) =>
                  `flex flex-1 flex-col items-center justify-center gap-0.5 py-1 text-[11px] font-medium transition-colors ${
                    isActive ? 'text-accent' : 'text-muted'
                  }`
                }
              >
                <Icon />
                <span>{item.shortLabel}</span>
              </NavLink>
            );
          })}
          <button
            onClick={() => setMenuOpen(true)}
            className="flex flex-1 flex-col items-center justify-center gap-0.5 py-1 text-[11px] font-medium text-muted"
          >
            <span className="flex h-[18px] w-[18px] items-center justify-center text-base leading-none">···</span>
            <span>Menu</span>
          </button>
        </div>
      </nav>

      {menuOpen && (
        <div
          className="fixed inset-0 z-50 flex items-end bg-black/50 md:hidden"
          onClick={() => setMenuOpen(false)}
        >
          <div
            className="pb-safe w-full rounded-t-xl border-t border-line bg-surface p-5"
            onClick={(e) => e.stopPropagation()}
          >
            {user ? (
              <div className="mb-4 flex items-center gap-3">
                <Avatar user={user} size="md" showOnline />
                <div className="min-w-0">
                  <div className="truncate text-sm font-semibold text-ink">{user.name}</div>
                  <div className="truncate text-xs text-muted">
                    {user.email} · {user.vibeTag ? `#${user.vibeTag}` : user.role}
                  </div>
                </div>
              </div>
            ) : (
              <div className="mb-4 text-sm font-semibold text-ink">Welcome to VibeClub</div>
            )}

            <div className="space-y-2">
              <button
                onClick={toggleTheme}
                className="flex w-full items-center justify-between rounded-lg border border-line bg-canvas px-3.5 py-2.5 text-sm font-medium text-ink"
              >
                <span>Theme: {isDark ? 'Midnight Loft' : 'Editorial Paper'}</span>
                {isDark ? <IconSun /> : <IconMoon />}
              </button>

              {canInstall && (
                <button
                  onClick={() => {
                    setMenuOpen(false);
                    promptInstall();
                  }}
                  className="flex w-full items-center justify-center gap-2 rounded-lg bg-accent py-2.5 text-sm font-medium text-white"
                >
                  <IconDownload />
                  <span>Install VibeClub App</span>
                </button>
              )}

              {user ? (
                <button
                  onClick={handleLogout}
                  className="flex w-full items-center justify-center gap-2 rounded-lg border border-red-200 bg-red-50 py-2.5 text-sm font-medium text-red-700 dark:border-red-900/60 dark:bg-red-950/40 dark:text-red-300"
                >
                  <IconLogout />
                  <span>Log out</span>
                </button>
              ) : (
                <Link
                  to="/auth"
                  onClick={() => setMenuOpen(false)}
                  className="block w-full rounded-lg bg-accent py-2.5 text-center text-sm font-medium text-white"
                >
                  Sign in / Sign up
                </Link>
              )}
            </div>
          </div>
        </div>
      )}
    </>
  );
}
