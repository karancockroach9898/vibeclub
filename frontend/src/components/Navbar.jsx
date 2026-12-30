import { useEffect, useRef, useState } from 'react';
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom';
import { LogOut, Menu, PanelLeftClose, PanelLeftOpen, Plus, Search, X } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import useUnreadDirectCount from '../hooks/useUnreadDirectCount';
import { PRIMARY_NAV, pageTitle, primaryActionFor } from '../lib/navigation';
import { prefetchRoute } from '../lib/routePrefetch';
import { MobileInstallBanner } from './InstallPrompt';
import Avatar from './Avatar';
import NotificationBell from './NotificationBell';
import BrandMark from './BrandMark';
import ThemeStudioModal, { ThemesButton } from './ThemeStudio';
import { RoleBadge, BUILDER_ROLES } from './BuilderBadges';
import { stickerById } from './Stickers';
import { loadLocal } from '../lib/localStore';

const openCommandPalette = () => window.dispatchEvent(new Event('vibeclub:command-open'));

function NavItem({ item, collapsed = false, onClick }) {
  const Icon = item.icon;
  return (
    <NavLink
      to={item.to}
      end={item.end}
      title={collapsed ? item.label : undefined}
      aria-label={item.label}
      onClick={onClick}
      onMouseEnter={() => prefetchRoute(item.to)}
      onFocus={() => prefetchRoute(item.to)}
      className={({ isActive }) => `flex items-center gap-3 rounded-xl px-3 py-2.5 text-[14px] transition-colors active:scale-[0.98] ${collapsed ? 'justify-center' : ''} ${isActive ? 'bg-accent-soft font-bold text-accent' : 'font-medium text-muted hover:bg-canvas hover:text-ink'}`}
    >
      <Icon size={19} strokeWidth={1.9} aria-hidden="true" className="shrink-0" />
      {!collapsed && <span className="flex-1 truncate">{item.label}</span>}
    </NavLink>
  );
}

function UserCard({ onNavigate }) {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  if (!user) {
    return (
      <Link to="/auth" onClick={onNavigate} className="flex items-center gap-2.5 rounded-2xl border border-line bg-canvas px-3 py-2.5 text-sm font-semibold text-ink transition-colors hover:border-accent">
        <span className="grid h-8 w-8 place-items-center rounded-full bg-accent text-xs font-bold text-white">{'S'}</span>
        <span className="flex-1">Sign in</span>
        <span className="text-[11px] font-medium text-muted">Join</span>
      </Link>
    );
  }
  return (
    <div className="flex items-center gap-2 rounded-2xl p-1.5 transition-colors hover:bg-canvas">
      <Link to="/profile" onClick={onNavigate} className="flex min-w-0 flex-1 items-center gap-2.5" aria-label="Open your profile">
        <Avatar user={user} size="sm" showOnline />
        <span className="min-w-0 flex-1 text-left">
          <span className="flex items-center gap-1.5">
            <span className="truncate text-[13px] font-bold text-ink">{user.name}</span>
            {(() => { const role = loadLocal('vibeclub_builder_role', null) || (BUILDER_ROLES.includes(user.profileSticker) ? user.profileSticker : null) || (loadLocal('vibeclub_mood_sticker', null) ? stickerById(loadLocal('vibeclub_mood_sticker', null)).label : null); return role ? <RoleBadge>{role}</RoleBadge> : null; })()}
          </span>
          <span className="block truncate text-[11px] text-muted">{user.roleBadge || user.role || 'Builder'}</span>
        </span>
      </Link>
      <button
        type="button"
        onClick={() => { logout(); navigate('/auth'); }}
        aria-label="Log out" title="Log out"
        className="rounded-full p-2 text-muted transition-colors hover:bg-surface hover:text-ink"
      >
        <LogOut size={16} strokeWidth={1.75} />
      </button>
    </div>
  );
}

export default function Navbar({ collapsed = false, onToggleSidebar }) {
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const { user } = useAuth();
  const unreadDirect = useUnreadDirectCount();
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [themesOpen, setThemesOpen] = useState(false);
  const closeRef = useRef(null);
  const action = primaryActionFor(pathname);
  const title = pageTitle(pathname);

  function runPrimaryAction() {
    if (!action) return;
    if (pathname === action.path) {
      window.dispatchEvent(new CustomEvent(action.event));
    } else {
      navigate(`${action.path}?${action.query}`);
    }
  }

  useEffect(() => {
    if (!drawerOpen) return undefined;
    closeRef.current?.focus();
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    function onKey(e) { if (e.key === 'Escape') setDrawerOpen(false); }
    document.addEventListener('keydown', onKey);
    return () => { document.body.style.overflow = prevOverflow; document.removeEventListener('keydown', onKey); };
  }, [drawerOpen]);

  const closeDrawer = () => setDrawerOpen(false);

  return (
    <>
      {/* ---------- Desktop sidebar: exactly 5 sections + profile card ---------- */}
      <aside aria-label="Primary sidebar" className={`fixed inset-y-0 left-0 z-header hidden flex-col border-r border-line bg-surface px-3 py-5 md:flex ${collapsed ? 'w-[76px] items-center' : 'w-[248px]'}`}>
        <div className={`mb-7 flex w-full items-center ${collapsed ? 'justify-center' : 'px-2'}`}>
          <Link to="/" className="flex items-center gap-2.5 text-ink" aria-label="VibeClub home">
            <BrandMark size="sm" />
            {!collapsed && <span className="font-display text-[20px] font-semibold tracking-[-0.02em]">VibeClub</span>}
          </Link>
          {!collapsed && (
            <button type="button" onClick={onToggleSidebar} aria-label="Collapse sidebar" title="Collapse sidebar" className="ml-auto rounded-full p-1.5 text-subtle transition-colors hover:bg-canvas hover:text-ink">
              <PanelLeftClose size={16} />
            </button>
          )}
        </div>

        <nav aria-label="Primary navigation" className={`flex-1 space-y-1.5 ${collapsed ? 'w-full' : ''}`}>
          {PRIMARY_NAV.map((item) => <NavItem key={item.to} item={item} collapsed={collapsed} />)}
          {collapsed && (
            <button type="button" onClick={onToggleSidebar} aria-label="Expand sidebar" title="Expand sidebar" className="flex w-full items-center justify-center rounded-xl px-3 py-2.5 text-muted transition-colors hover:bg-canvas hover:text-ink">
              <PanelLeftOpen size={19} />
            </button>
          )}
        </nav>

        {/* Bottom: ONLY the profile / sign-in card */}
        {collapsed ? (
          <div className="mt-4 flex flex-col items-center gap-2 border-t border-line pt-4">
            {user ? (
              <Link to="/profile" aria-label="Open your profile"><Avatar user={user} size="sm" showOnline /></Link>
            ) : (
              <Link to="/auth" aria-label="Sign in" className="grid h-9 w-9 place-items-center rounded-full bg-accent text-sm font-bold text-white">S</Link>
            )}
          </div>
        ) : (
          <div className="mt-4 border-t border-line pt-3"><UserCard /></div>
        )}
      </aside>

      {/* ---------- Sticky header (desktop) ---------- */}
      <header className={`sticky top-0 z-30 hidden border-b border-line bg-surface/95 backdrop-blur md:block ${collapsed ? 'md:ml-[76px]' : 'md:ml-[248px]'}`}>
        <div className="flex h-16 items-center gap-3 px-5 lg:px-7">
          <div className="min-w-0">
            <p className="truncate text-[15px] font-extrabold tracking-tight text-ink">{title}</p>
            <p className="truncate text-[11px] text-muted">VibeClub</p>
          </div>
          <button type="button" onClick={openCommandPalette} aria-label="Search VibeClub" className="search-pill mx-auto w-full max-w-md transition-colors hover:bg-[#ECEEF4]">
            <Search size={16} strokeWidth={1.9} aria-hidden="true" />
            <span className="flex-1 text-left text-[13px]">Search posts, rooms, news…</span>
            <kbd className="kbd-key">⌘K</kbd>
          </button>
          <div className="ml-auto flex items-center gap-2">
            <ThemesButton onClick={() => setThemesOpen(true)} />
            {user && <NotificationBell align="right" />}
            {action && (
              <button type="button" onClick={runPrimaryAction} className="juicy-primary inline-flex min-h-10 items-center gap-1.5 rounded-full px-4 font-display text-sm font-medium text-white transition-all">
                <Plus size={17} strokeWidth={2.4} />{action.label}
              </button>
            )}
            {user && (
              <Link to="/profile" aria-label="Open your profile" className="ml-1 hidden lg:block"><Avatar user={user} size="sm" showOnline /></Link>
            )}
          </div>
        </div>
      </header>

      {/* ---------- Mobile header ---------- */}
      <header className="sticky top-0 z-header border-b border-line bg-surface md:hidden">
        <div className="flex items-center gap-2 px-4 py-2.5">
          <button type="button" onClick={() => setDrawerOpen(true)} aria-label="Open menu" className="inline-flex h-10 w-10 items-center justify-center rounded-full text-muted hover:bg-canvas">
            <Menu size={20} />
          </button>
          <Link to="/" aria-label="VibeClub home" className="flex items-center gap-2">
            <BrandMark size="sm" />
            <span className="text-[16px] font-extrabold tracking-tight text-ink">VibeClub</span>
          </Link>
          <button type="button" onClick={openCommandPalette} aria-label="Search VibeClub" className="search-pill min-w-0 flex-1">
            <Search size={17} aria-hidden="true" /><span className="truncate text-[13px]">Search</span>
          </button>
          <ThemesButton onClick={() => setThemesOpen(true)} className="!px-2.5" />
          {user && <NotificationBell align="right" />}
        </div>
        <MobileInstallBanner />
      </header>

      {/* ---------- Mobile bottom tabs: the same 5 sections ---------- */}
      <nav aria-label="Main navigation" className="fixed inset-x-0 bottom-0 z-header border-t border-line bg-surface pb-[env(safe-area-inset-bottom)] md:hidden">
        <div className="mx-auto flex h-[62px] max-w-[520px] items-stretch justify-around px-1">
          {PRIMARY_NAV.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.to} to={item.to} end={item.end}
                className={({ isActive }) => `relative flex flex-1 flex-col items-center justify-center gap-1 ${isActive ? 'text-accent' : 'text-subtle'}`}
                aria-label={item.label}
              >
                <span className="relative">
                  <Icon size={21} strokeWidth={1.9} />
                  {item.to === '/rooms' && unreadDirect > 0 && <span className="absolute -right-2.5 -top-1.5 inline-flex h-[17px] min-w-[17px] items-center justify-center rounded-full bg-danger px-1 text-[9px] font-bold text-white">{unreadDirect > 99 ? '99+' : unreadDirect}</span>}
                </span>
                <span className="text-[10px] font-semibold leading-none">{item.label.replace('News & Digest', 'News').replace('Startup Lab', 'Lab')}</span>
              </NavLink>
            );
          })}
        </div>
      </nav>

      {/* ---------- Mobile drawer ---------- */}
      {drawerOpen && (
        <div className="fixed inset-0 z-drawer md:hidden">
          <button type="button" aria-label="Close menu" onClick={closeDrawer} className="absolute inset-0 bg-black/35" />
          <aside data-mobile-drawer role="dialog" aria-modal="true" aria-label="Menu" className="absolute inset-y-0 left-0 flex w-[min(300px,86vw)] flex-col border-r border-line bg-surface p-4">
            <div className="flex items-center justify-between pb-4">
              <span className="flex items-center gap-2"><BrandMark size="sm" /><span className="text-base font-extrabold tracking-tight">VibeClub</span></span>
              <button ref={closeRef} type="button" onClick={closeDrawer} aria-label="Close menu" className="inline-flex h-9 w-9 items-center justify-center rounded-full text-muted hover:bg-canvas"><X size={18} /></button>
            </div>
            <button type="button" onClick={() => { closeDrawer(); openCommandPalette(); }} className="search-pill mb-4 text-left">
              <Search size={16} /><span className="flex-1 text-[13px]">Search VibeClub</span><kbd className="kbd-key">⌘K</kbd>
            </button>
            <nav aria-label="Mobile menu" className="flex-1 space-y-1.5">
              {PRIMARY_NAV.map((item) => <NavItem key={item.to} item={item} onClick={closeDrawer} />)}
            </nav>
            <div className="border-t border-line pt-3"><UserCard onNavigate={closeDrawer} /></div>
          </aside>
        </div>
      )}
      <ThemeStudioModal open={themesOpen} onClose={() => setThemesOpen(false)} />
    </>
  );
}
