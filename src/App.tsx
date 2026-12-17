import type { ReactNode } from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AppShell } from './components/AppShell';
import { WorkspaceProvider } from './components/WorkspaceProvider';
import { useWorkspace } from './lib/workspaceContext';
import { AllLeadsPage } from './pages/AllLeadsPage';
import { AnalyticsPage } from './pages/AnalyticsPage';
import { CohortsPage } from './pages/CohortsPage';
import { DailyQueuePage } from './pages/DailyQueuePage';
import { ImportCsvPage } from './pages/ImportCsvPage';
import { LoginPage } from './pages/LoginPage';
import { SettingsPage } from './pages/SettingsPage';

function RequireAuth({ children }: { children: ReactNode }) {
  const { isAuthenticated } = useWorkspace();
  if (!isAuthenticated) {
    return <Navigate to="/login" replace />;
  }
  return children;
}

function AppRoutes() {
  return (
    <Routes>
      <Route path="/login" element={<LoginPage />} />
      <Route
        element={
          <RequireAuth>
            <AppShell />
          </RequireAuth>
        }
      >
        <Route path="/" element={<Navigate to="/queue" replace />} />
        <Route path="/queue" element={<DailyQueuePage />} />
        <Route path="/leads" element={<AllLeadsPage />} />
        <Route path="/cohorts" element={<CohortsPage />} />
        <Route path="/import" element={<ImportCsvPage />} />
        <Route path="/analytics" element={<AnalyticsPage />} />
        <Route path="/settings" element={<SettingsPage />} />
      </Route>
      <Route path="*" element={<Navigate to="/queue" replace />} />
    </Routes>
  );
}

export function App() {
  return (
    <WorkspaceProvider>
      <BrowserRouter>
        <AppRoutes />
      </BrowserRouter>
    </WorkspaceProvider>
  );
}

export default App;
