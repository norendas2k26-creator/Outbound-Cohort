import type { ReactNode } from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '../context/authStore';

export function ProtectedRoute({ children }: { children: ReactNode }) {
  const { user, loading, passwordRecovery } = useAuth();
  const location = useLocation();

  if (loading) {
    return (
      <div className="min-h-screen bg-[#fafafa] flex items-center justify-center">
        <div className="text-[12px] text-zinc-500 font-medium">
          Checking session...
        </div>
      </div>
    );
  }

  if (passwordRecovery) {
    return <Navigate to="/login" replace />;
  }

  if (!user) {
    return <Navigate to="/login" state={{ from: location }} replace />;
  }

  return children;
}
