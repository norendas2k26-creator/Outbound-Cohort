import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AppShell } from './components/AppShell';
import { ProtectedRoute } from './components/ProtectedRoute';
import { AuthProvider } from './context/AuthContext';
import { WorkspaceProvider } from './context/WorkspaceContext';
import { AllLeadsPage } from './pages/AllLeadsPage';
import { AnalyticsPage } from './pages/AnalyticsPage';
import { CohortsPage } from './pages/CohortsPage';
import { DailyQueuePage } from './pages/DailyQueuePage';
import { ImportCsv } from './pages/ImportCsv';
import { LoginPage } from './pages/LoginPage';
import { SettingsPage } from './pages/SettingsPage';

function AppRoutes() {
  return (
    <Routes>
      <Route path="/login" element={<LoginPage />} />
      <Route
        element={
          <ProtectedRoute>
            <AppShell />
          </ProtectedRoute>
        }
      >
        <Route path="/" element={<DailyQueuePage />} />
        <Route path="/queue" element={<DailyQueuePage />} />
        <Route path="/leads" element={<AllLeadsPage />} />
        <Route path="/cohorts" element={<CohortsPage />} />
        <Route path="/import" element={<ImportCsv />} />
        <Route path="/analytics" element={<AnalyticsPage />} />
        <Route path="/settings" element={<SettingsPage />} />
      </Route>
      <Route path="*" element={<Navigate to="/queue" replace />} />
    </Routes>
  );
}

export function App() {
  return (
    <AuthProvider>
      <WorkspaceProvider>
        <BrowserRouter>
          <AppRoutes />
        </BrowserRouter>
      </WorkspaceProvider>
    </AuthProvider>
  );
}

export default App;
