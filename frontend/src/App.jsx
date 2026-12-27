import { BrowserRouter, Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { lazy, Suspense, useEffect, useState } from 'react';
import { AuthProvider, useAuth } from './context/AuthContext';
import { ThemeProvider } from './context/ThemeContext';
import { InstallPromptProvider } from './components/InstallPrompt';
import ErrorBoundary from './components/ErrorBoundary';
import Navbar from './components/Navbar';
import { pageTitle } from './lib/navigation';
import { prefetchMajorRoutes } from './lib/routePrefetch';
const ExplorePage = lazy(() => import('./pages/ExplorePage'));
const LandingPage = lazy(() => import('./pages/LandingPage'));
const AuthPage = lazy(() => import('./pages/AuthPage'));
const GroupCreatePage = lazy(() => import('./pages/GroupCreatePage'));
const ArticleCreatePage = lazy(() => import('./pages/ArticleCreatePage'));
const ArticleReaderPage = lazy(() => import('./pages/ArticleReaderPage'));
const GroupRoomPage = lazy(() => import('./pages/GroupRoomPage'));
const ArticlesPage = lazy(() => import('./pages/ArticlesPage'));
const AiPage = lazy(() => import('./pages/AiPage'));
const AdminPage = lazy(() => import('./pages/AdminPage'));
const ProfilePage = lazy(() => import('./pages/ProfilePage'));
import CommandPalette from './components/CommandPalette';
import Skeleton from './components/Skeleton';
import WorkspaceBar from './components/WorkspaceBar';
import BuilderBrief from './components/BuilderBrief';
import { ToastProvider } from './components/Toast';
const DirectCallOverlay = lazy(() => import('./components/DirectCallOverlay'));
const namedPage = (loader, name) => lazy(() => loader().then((module) => ({ default: module[name] })));
const DashboardPage = lazy(() => import('./pages/DashboardPage'));
const RoomEditPage = lazy(() => import('./pages/RoomEditPage'));
const Social = (name) => namedPage(() => import('./pages/SocialPage'), name);
const Workspace = (name) => namedPage(() => import('./pages/WorkspacePages'), name);
const PeoplePage = Social('PeoplePage');
const PublicProfile = Social('PublicProfile');
const MessagesPage = Social('MessagesPage');
const NewsPage = Workspace('NewsPage');
const CallsPage = Workspace('CallsPage');
const SettingsPage = Workspace('SettingsPage');
const NotificationCenter = Workspace('NotificationCenter');

function PagePending() {
  return <div role="status" aria-label="Loading page" className="mx-auto max-w-5xl space-y-4 px-4 py-8"><Skeleton className="h-10 w-48" /><Skeleton className="h-48 rounded-2xl" /><Skeleton className="h-32 rounded-2xl" /></div>;
}

function WaitForSession({ children }) {
  const { loading } = useAuth();
  return loading ? <PagePending /> : children;
}

function RouteEffects() {
  const { pathname, hash } = useLocation();
  const title = pageTitle(pathname);
  useEffect(() => {
    document.title = `${title} · VibeClub`;
    if (!hash) window.scrollTo({ top: 0, behavior: 'instant' });
  }, [pathname, hash, title]);
  return <span role="status" aria-live="polite" className="sr-only">{title} page</span>;
}

function AppRoutes() {
  const { user, loading } = useAuth();
  const [collapsed, setCollapsed] = useState(() => localStorage.getItem('vibeclub_sidebar_collapsed') === 'true');
  useEffect(() => { prefetchMajorRoutes(); }, []);
  function toggleSidebar() {
    setCollapsed((value) => { localStorage.setItem('vibeclub_sidebar_collapsed', String(!value)); return !value; });
  }
  return (
    <ErrorBoundary>
    <div className="min-h-[100dvh] bg-canvas text-ink">
      <a href="#main-content" className="skip-link">Skip to content</a>
      <RouteEffects />
      <Navbar collapsed={collapsed} onToggleSidebar={toggleSidebar} />
      <CommandPalette />
      <Suspense fallback={null}><DirectCallOverlay /></Suspense>
      <main id="main-content" tabIndex={-1} className={`mobile-nav-space min-h-[100dvh] outline-none md:pb-6 ${collapsed ? 'md:pl-[72px]' : 'md:pl-[248px]'}`}>
        <WorkspaceBar />
        <Suspense fallback={<PagePending />}><Routes>
          <Route path="/" element={user || loading ? <DashboardPage /> : <LandingPage />} />
          <Route path="/discover" element={<ExplorePage />} />
          <Route path="/rooms" element={<ExplorePage />} />
          <Route path="/rooms/create" element={<WaitForSession><GroupCreatePage /></WaitForSession>} />
          <Route path="/rooms/:id" element={<GroupRoomPage />} />
          <Route path="/rooms/:id/edit" element={<WaitForSession><RoomEditPage /></WaitForSession>} />
          <Route path="/calls" element={<WaitForSession><CallsPage /></WaitForSession>} />
          <Route path="/video" element={<WaitForSession><CallsPage video /></WaitForSession>} />
          <Route path="/people" element={<WaitForSession><PeoplePage /></WaitForSession>} />
          <Route path="/profile/:username" element={<WaitForSession><PublicProfile /></WaitForSession>} />
          <Route path="/followers" element={<WaitForSession><PeoplePage type="followers" /></WaitForSession>} />
          <Route path="/following" element={<WaitForSession><PeoplePage type="following" /></WaitForSession>} />
          <Route path="/messages" element={<WaitForSession><MessagesPage /></WaitForSession>} />
          <Route path="/messages/:id" element={<WaitForSession><MessagesPage /></WaitForSession>} />
          <Route path="/news" element={<NewsPage />} />
          <Route path="/news/:id" element={<NewsPage />} />
          <Route path="/notifications" element={<WaitForSession><NotificationCenter /></WaitForSession>} />
          <Route path="/settings" element={<SettingsPage />} />
          <Route path="/settings/appearance" element={<SettingsPage />} />
          <Route path="/explore" element={<ExplorePage />} />
          <Route path="/briefs" element={<div className="mx-auto max-w-6xl px-4 py-8"><BuilderBrief full /></div>} />
          <Route path="/auth" element={<AuthPage />} />
          <Route path="/groups/new" element={<WaitForSession><GroupCreatePage /></WaitForSession>} />
          <Route path="/groups/mine" element={<WaitForSession><ExplorePage mineOnly /></WaitForSession>} />
          <Route path="/groups/:id" element={<GroupRoomPage />} />
          <Route path="/articles" element={<ArticlesPage />} />
          <Route path="/articles/new" element={<WaitForSession><ArticleCreatePage /></WaitForSession>} />
          <Route path="/articles/:id" element={<ArticleReaderPage />} />
          <Route path="/ai" element={<AiPage />} />
          <Route path="/admin" element={<WaitForSession><AdminPage /></WaitForSession>} />
          <Route path="/profile" element={<WaitForSession><ProfilePage /></WaitForSession>} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes></Suspense>
      </main>
    </div>
    </ErrorBoundary>
  );
}

export default function App() {
  return (
    <ToastProvider>
      <ThemeProvider>
        <InstallPromptProvider>
          <BrowserRouter>
            <AuthProvider>
              <AppRoutes />
            </AuthProvider>
          </BrowserRouter>
        </InstallPromptProvider>
      </ThemeProvider>
    </ToastProvider>
  );
}
