import { useMemo, useState, type ReactNode } from 'react';
import {
  INITIAL_COHORTS,
  INITIAL_LEADS,
  INITIAL_WORKSPACES,
  MOCK_USER,
} from '../lib/mockData';
import { WorkspaceContext } from '../lib/workspaceContext';
import type {
  Cohort,
  Lead,
  TouchStage,
  UserProfile,
  Workspace,
} from '../types/outbound';

const NEXT_TOUCH: Record<TouchStage, TouchStage> = {
  touch_1: 'touch_2',
  touch_2: 'touch_3',
  touch_3: 'completed',
  completed: 'completed',
};

export function WorkspaceProvider({ children }: { children: ReactNode }) {
  const [isAuthenticated, setIsAuthenticated] = useState(true);
  const [user, setUser] = useState<UserProfile>(MOCK_USER);
  const [workspaces, setWorkspaces] = useState<Workspace[]>(INITIAL_WORKSPACES);
  const [activeWorkspaceId, setActiveWorkspaceId] = useState<string>(
    INITIAL_WORKSPACES[0].id
  );
  const [allCohorts] = useState<Cohort[]>(INITIAL_COHORTS);
  const [allLeads, setAllLeads] = useState<Lead[]>(INITIAL_LEADS);

  const activeWorkspace = useMemo(
    () =>
      workspaces.find((ws) => ws.id === activeWorkspaceId) ?? workspaces[0],
    [workspaces, activeWorkspaceId]
  );

  const cohorts = useMemo(
    () => allCohorts.filter((c) => c.workspaceId === activeWorkspace.id),
    [allCohorts, activeWorkspace.id]
  );

  const leads = useMemo(
    () => allLeads.filter((l) => l.workspaceId === activeWorkspace.id),
    [allLeads, activeWorkspace.id]
  );

  const login = (email?: string) => {
    if (email && email.trim()) {
      const localPart = email.split('@')[0] || 'User';
      const initials = localPart.slice(0, 2).toUpperCase();
      setUser((prev) => ({
        ...prev,
        email: email.trim(),
        initials,
      }));
    }
    setIsAuthenticated(true);
  };

  const logout = () => {
    setIsAuthenticated(false);
  };

  const markLeadSent = (leadId: string) => {
    const target = allLeads.find((l) => l.id === leadId);
    if (!target) return;

    setAllLeads((prev) =>
      prev.map((lead) => {
        if (lead.id !== leadId) return lead;
        const nextTouch = NEXT_TOUCH[lead.currentTouch];
        return {
          ...lead,
          currentTouch: nextTouch,
          status: 'sent',
          lastTouchedAt: '2026-12-17',
        };
      })
    );

    setWorkspaces((prev) =>
      prev.map((ws) =>
        ws.id === target.workspaceId
          ? { ...ws, sentToday: ws.sentToday + 1 }
          : ws
      )
    );
  };

  const updateWorkspaceCap = (workspaceId: string, dailySendCap: number) => {
    setWorkspaces((prev) =>
      prev.map((ws) =>
        ws.id === workspaceId
          ? { ...ws, dailySendCap: Math.max(1, dailySendCap) }
          : ws
      )
    );
  };

  return (
    <WorkspaceContext.Provider
      value={{
        user,
        isAuthenticated,
        login,
        logout,
        workspaces,
        activeWorkspace,
        setActiveWorkspaceId,
        cohorts,
        leads,
        markLeadSent,
        updateWorkspaceCap,
      }}
    >
      {children}
    </WorkspaceContext.Provider>
  );
}
