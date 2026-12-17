export type TouchStage = 'touch_1' | 'touch_2' | 'touch_3' | 'completed';

export type LeadStatus =
  | 'queued'
  | 'sent'
  | 'replied'
  | 'booked'
  | 'bounced'
  | 'unsubscribed';

export type CohortStatus = 'active' | 'paused' | 'completed';

export interface Workspace {
  id: string;
  name: string;
  slug: string;
  clientLabel: string;
  dailySendCap: number;
  sentToday: number;
  senderEmail: string;
  timezone: string;
}

export interface Cohort {
  id: string;
  workspaceId: string;
  name: string;
  createdAt: string;
  status: CohortStatus;
  totalLeads: number;
  touch1Count: number;
  touch2Count: number;
  touch3Count: number;
  repliedCount: number;
  bookedCount: number;
}

export interface Lead {
  id: string;
  workspaceId: string;
  cohortId: string;
  cohortName: string;
  fullName: string;
  firstName: string;
  role: string;
  company: string;
  email: string;
  linkedinUrl?: string;
  currentTouch: TouchStage;
  status: LeadStatus;
  nextDueDate: string;
  lastTouchedAt?: string;
  notes?: string;
}

export interface UserProfile {
  id: string;
  name: string;
  email: string;
  initials: string;
  role: string;
}
