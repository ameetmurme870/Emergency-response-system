import React from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { Shield } from 'lucide-react';
import { CountdownModal } from './components/CountdownModal';
import { Layout } from './components/Layout';
import { AuthProvider, useAuth } from './context/AuthContext';
import { SafetyProvider } from './context/SafetyContext';
import { AdminPage } from './pages/AdminPage';
import { AuthPage } from './pages/AuthPage';
import { ChatbotPage } from './pages/ChatbotPage';
import { ContactsPage } from './pages/ContactsPage';
import { HistoryPage } from './pages/HistoryPage';
import { HomePage } from './pages/HomePage';
import { LiveIncidentPage } from './pages/LiveIncidentPage';
import { PublicTrackPage } from './pages/PublicTrackPage';
import { SettingsPage } from './pages/SettingsPage';

const AppSplash: React.FC = () => (
  <div className="min-h-[60vh] flex flex-col items-center justify-center gap-3 text-center">
    <div className="relative">
      <span className="absolute inset-0 rounded-2xl bg-rose-500/30 sos-radar-ring" />
      <div className="relative w-14 h-14 rounded-2xl bg-gradient-to-br from-rose-600 to-red-700 text-white flex items-center justify-center shadow-lg shadow-rose-600/30">
        <Shield className="w-7 h-7" />
      </div>
    </div>
    <p className="text-sm font-bold text-slate-600 dark:text-slate-300">Loading SurakshaSathi…</p>
  </div>
);

const ProtectedRoute: React.FC<{ children: React.ReactElement }> = ({ children }) => {
  const { user, loading } = useAuth();
  if (loading) return <AppSplash />;
  if (!user) return <Navigate to="/auth" replace />;
  return children;
};

const AppRoutes: React.FC = () => (
  <Routes>
    <Route path="/auth" element={<AuthPage />} />
    <Route path="/track/:id" element={<PublicTrackPage />} />
    <Route
      path="/"
      element={
        <ProtectedRoute>
          <HomePage />
        </ProtectedRoute>
      }
    />
    <Route
      path="/contacts"
      element={
        <ProtectedRoute>
          <ContactsPage />
        </ProtectedRoute>
      }
    />
    <Route
      path="/incident/:id"
      element={
        <ProtectedRoute>
          <LiveIncidentPage />
        </ProtectedRoute>
      }
    />
    <Route
      path="/history"
      element={
        <ProtectedRoute>
          <HistoryPage />
        </ProtectedRoute>
      }
    />
    <Route
      path="/chat"
      element={
        <ProtectedRoute>
          <ChatbotPage />
        </ProtectedRoute>
      }
    />
    <Route
      path="/admin"
      element={
        <ProtectedRoute>
          <AdminPage />
        </ProtectedRoute>
      }
    />
    <Route
      path="/settings"
      element={
        <ProtectedRoute>
          <SettingsPage />
        </ProtectedRoute>
      }
    />
    <Route path="*" element={<Navigate to="/" replace />} />
  </Routes>
);

export function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <SafetyProvider>
          <Layout>
            <CountdownModal />
            <AppRoutes />
          </Layout>
        </SafetyProvider>
      </AuthProvider>
    </BrowserRouter>
  );
}

export default App;
