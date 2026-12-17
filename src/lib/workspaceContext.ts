import { createContext, useContext } from 'react';
import type { Cohort, Lead, UserProfile, Workspace } from '../types/outbound';

export interface WorkspaceContextValue {
  user: UserProfile;
  isAuthenticated: boolean;
  login: (email?: string) => void;
  logout: () => void;
  workspaces: Workspace[];
  activeWorkspace: Workspace;
  setActiveWorkspaceId: (id: string) => void;
  cohorts: Cohort[];
  leads: Lead[];
  markLeadSent: (leadId: string) => void;
  updateWorkspaceCap: (workspaceId: string, dailySendCap: number) => void;
}

export const WorkspaceContext = createContext<WorkspaceContextValue | null>(
  null
);

export function useWorkspace() {
  const ctx = useContext(WorkspaceContext);
  if (!ctx) {
    throw new Error('useWorkspace must be used within a WorkspaceProvider');
  }
  return ctx;
}
