import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { lazy, Suspense } from 'react';
import { AuthProvider, useAuth } from './context/AuthContext';
import { ThemeProvider } from './context/ThemeContext';
import { InstallPromptProvider } from './components/InstallPrompt';
import Navbar from './components/Navbar';
import ExplorePage from './pages/ExplorePage';
import LandingPage from './pages/LandingPage';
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

function PagePending() {
  return <div role="status" aria-label="Loading page" className="mx-auto max-w-5xl space-y-4 px-4 py-8"><Skeleton className="h-10 w-48" /><Skeleton className="h-48 rounded-2xl" /><Skeleton className="h-32 rounded-2xl" /></div>;
}

function WaitForSession({ children }) {
  const { loading } = useAuth();
  return loading ? <PagePending /> : children;
}

function AppRoutes() {
  const { user, loading } = useAuth();
  return (
    <div className="min-h-[100dvh] bg-canvas text-ink">
      <Navbar />
      <CommandPalette />
      <main className="mobile-nav-space min-h-[100dvh] md:pb-6 md:pl-[248px]">
        <WorkspaceBar />
        <Suspense fallback={<PagePending />}><Routes>
          <Route path="/" element={user || loading ? <Navigate to="/explore" replace /> : <LandingPage />} />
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
