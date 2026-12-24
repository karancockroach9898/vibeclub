import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AuthProvider, useAuth } from './context/AuthContext';
import { ThemeProvider } from './context/ThemeContext';
import { InstallPromptProvider } from './components/InstallPrompt';
import Navbar from './components/Navbar';
import AuthPage from './pages/AuthPage';
import ExplorePage from './pages/ExplorePage';
import LandingPage from './pages/LandingPage';
import GroupCreatePage from './pages/GroupCreatePage';
import ArticleCreatePage from './pages/ArticleCreatePage';
import ArticleReaderPage from './pages/ArticleReaderPage';
import GroupRoomPage from './pages/GroupRoomPage';
import ArticlesPage from './pages/ArticlesPage';
import AiPage from './pages/AiPage';
import AdminPage from './pages/AdminPage';
import ProfilePage from './pages/ProfilePage';
import CommandPalette from './components/CommandPalette';
import Skeleton from './components/Skeleton';
import { ToastProvider } from './components/Toast';

function AppRoutes() {
  const { loading, user } = useAuth();
  if (loading) {
    return (
      <div className="flex min-h-[100dvh] items-center justify-center bg-canvas text-sm text-muted">
        <div className="flex w-64 items-center gap-3">
          <Skeleton className="h-10 w-10 rounded-xl" />
          <Skeleton className="h-4 flex-1" />
        </div>
      </div>
    );
  }
  return (
    <div className="min-h-[100dvh] bg-canvas text-ink">
      <Navbar />
      <CommandPalette />
      <main className="mobile-nav-space min-h-[100dvh] md:pb-6 md:pl-[248px]">
        <Routes>
          <Route path="/" element={user ? <Navigate to="/explore" replace /> : <LandingPage />} />
          <Route path="/explore" element={<ExplorePage />} />
          <Route path="/auth" element={<AuthPage />} />
          <Route path="/groups/new" element={<GroupCreatePage />} />
          <Route path="/groups/mine" element={<ExplorePage mineOnly />} />
          <Route path="/groups/:id" element={<GroupRoomPage />} />
          <Route path="/articles" element={<ArticlesPage />} />
          <Route path="/articles/new" element={<ArticleCreatePage />} />
          <Route path="/articles/:id" element={<ArticleReaderPage />} />
          <Route path="/ai" element={<AiPage />} />
          <Route path="/admin" element={<AdminPage />} />
          <Route path="/profile" element={<ProfilePage />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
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
