import React from 'react';
import { BrowserRouter, Route, Routes } from 'react-router-dom';
import { CountdownModal } from './components/CountdownModal';
import { Layout } from './components/Layout';
import { AuthProvider } from './context/AuthContext';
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

export function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <SafetyProvider>
          <Layout>
            <CountdownModal />
            <Routes>
              <Route path="/" element={<HomePage />} />
              <Route path="/auth" element={<AuthPage />} />
              <Route path="/contacts" element={<ContactsPage />} />
              <Route path="/incident/:id" element={<LiveIncidentPage />} />
              <Route path="/track/:id" element={<PublicTrackPage />} />
              <Route path="/history" element={<HistoryPage />} />
              <Route path="/chat" element={<ChatbotPage />} />
              <Route path="/admin" element={<AdminPage />} />
              <Route path="/settings" element={<SettingsPage />} />
            </Routes>
          </Layout>
        </SafetyProvider>
      </AuthProvider>
    </BrowserRouter>
  );
}

export default App;
