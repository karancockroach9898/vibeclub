import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AuthProvider, useAuth } from './context/AuthContext';
import Navbar from './components/Navbar';
import AuthPage from './pages/AuthPage';
import ExplorePage from './pages/ExplorePage';
import GroupRoomPage from './pages/GroupRoomPage';
import ArticlesPage from './pages/ArticlesPage';
import AiPage from './pages/AiPage';
import AdminPage from './pages/AdminPage';

function AppRoutes() {
  const { loading } = useAuth();
  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center text-sm text-slate-500">
        Loading VibeClub...
      </div>
    );
  }
  return (
    <div className="min-h-screen bg-slate-50">
      <Navbar />
      <Routes>
        <Route path="/" element={<ExplorePage />} />
        <Route path="/auth" element={<AuthPage />} />
        <Route path="/groups/:id" element={<GroupRoomPage />} />
        <Route path="/articles" element={<ArticlesPage />} />
        <Route path="/ai" element={<AiPage />} />
        <Route path="/admin" element={<AdminPage />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </div>
  );
}

export default function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <AppRoutes />
      </AuthProvider>
    </BrowserRouter>
  );
}
