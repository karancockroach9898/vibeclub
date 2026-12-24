import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AuthProvider, useAuth } from './context/AuthContext';
import { ThemeProvider } from './context/ThemeContext';
import { InstallPromptProvider } from './components/InstallPrompt';
import Navbar from './components/Navbar';
import AuthPage from './pages/AuthPage';
import ExplorePage from './pages/ExplorePage';
import GroupRoomPage from './pages/GroupRoomPage';
import ArticlesPage from './pages/ArticlesPage';
import AiPage from './pages/AiPage';
import AdminPage from './pages/AdminPage';
import ProfilePage from './pages/ProfilePage';

function AppRoutes() {
  const { loading } = useAuth();
  if (loading) {
    return (
      <div className="flex min-h-[100dvh] items-center justify-center bg-canvas text-sm text-muted">
        Loading VibeClub...
      </div>
    );
  }
  return (
    <div className="min-h-[100dvh] bg-canvas text-ink">
      <Navbar />
      <main className="min-h-[100dvh] pb-20 md:pb-6 md:pl-[220px]">
        <Routes>
          <Route path="/" element={<ExplorePage />} />
          <Route path="/auth" element={<AuthPage />} />
          <Route path="/groups/:id" element={<GroupRoomPage />} />
          <Route path="/articles" element={<ArticlesPage />} />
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
    <ThemeProvider>
      <InstallPromptProvider>
        <BrowserRouter>
          <AuthProvider>
            <AppRoutes />
          </AuthProvider>
        </BrowserRouter>
      </InstallPromptProvider>
    </ThemeProvider>
  );
}
