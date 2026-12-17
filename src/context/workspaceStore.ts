import { createContext, useContext } from 'react';
import type { Cohort, Lead, LeadStatus, Workspace } from '../types/outbound';

export interface CreateWorkspaceResult {
  workspace: Workspace | null;
  error: string | null;
}

export interface CreateCohortResult {
  cohort: Cohort | null;
  error: string | null;
}

export interface CadenceSettings {
  touch1ToTouch2Days: number;
  touch2ToTouch3Days: number;
}

export interface NewLeadInput {
  cohortId: string | null;
  fullName: string;
  company?: string;
  title?: string;
  email?: string;
  linkedinUrl?: string;
  signalNote?: string;
  notes?: string;
  status?: LeadStatus;
  nextFollowupDate?: string | null;
}

export interface LeadPatch {
  cohortId?: string | null;
  fullName?: string;
  company?: string;
  title?: string;
  email?: string;
  linkedinUrl?: string;
  signalNote?: string;
  status?: LeadStatus;
  touch1At?: string | null;
  touch2At?: string | null;
  touch3At?: string | null;
  nextFollowupDate?: string | null;
  notes?: string;
}

export interface WorkspaceContextValue {
  workspaces: Workspace[];
  activeWorkspace: Workspace | null;
  loading: boolean;
  leadsLoading: boolean;
  error: string | null;
  setActiveWorkspaceId: (id: string) => void;
  createWorkspace: (
    name: string,
    dailySendCap?: number
  ) => Promise<CreateWorkspaceResult>;
  updateWorkspace: (
    workspaceId: string,
    patch: { name?: string; dailySendCap?: number }
  ) => Promise<{ error: string | null }>;
  updateWorkspaceCap: (
    workspaceId: string,
    dailySendCap: number
  ) => Promise<void>;
  cadence: CadenceSettings;
  updateCadence: (workspaceId: string, next: CadenceSettings) => void;
  createCohort: (
    name: string,
    targetDescription?: string
  ) => Promise<CreateCohortResult>;
  renameCohort: (
    cohortId: string,
    name: string
  ) => Promise<{ error: string | null }>;
  deleteCohort: (cohortId: string) => Promise<{ error: string | null }>;
  appendImportedLeads: (imported: Lead[], cohortId: string) => void;
  createLead: (
    input: NewLeadInput
  ) => Promise<{ lead: Lead | null; error: string | null }>;
  updateLead: (
    leadId: string,
    patch: LeadPatch
  ) => Promise<{ error: string | null }>;
  bulkUpdateLeads: (
    leadIds: string[],
    patch: LeadPatch
  ) => Promise<{ error: string | null }>;
  bulkDeleteLeads: (leadIds: string[]) => Promise<{ error: string | null }>;
  refreshWorkspaceData: () => Promise<void>;
  loadAllWorkspacesData: () => Promise<void>;
  cohorts: Cohort[];
  leads: Lead[];
  allWorkspacesCohorts: Cohort[];
  allWorkspacesLeads: Lead[];
}

export const WorkspaceContext = createContext<WorkspaceContextValue | null>(
  null
);

export function useWorkspace(): WorkspaceContextValue {
  const ctx = useContext(WorkspaceContext);
  if (!ctx) {
    throw new Error('useWorkspace must be used within a WorkspaceProvider');
  }
  return ctx;
}
