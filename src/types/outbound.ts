import type { DbLeadStatus, DbLinkedInStatus } from './database';
import type { TouchTemplates, ZohoRegion } from '../lib/emailTemplates';

export type LeadStatus = DbLeadStatus;
export type LinkedInStatus = DbLinkedInStatus;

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
  cadenceT1T2Days?: number;
  cadenceT2T3Days?: number;
  touchTemplates?: TouchTemplates;
  zohoRegion?: ZohoRegion;
}

export interface Cohort {
  id: string;
  workspaceId: string;
  name: string;
  targetDescription?: string;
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
  cohortId: string | null;
  cohortName: string;
  userId: string;
  fullName: string;
  company: string;
  title: string;
  email: string;
  linkedinUrl: string;
  linkedinStatus?: LinkedInStatus;
  linkedinConnectedOn?: string | null;
  signalNote: string;
  status: LeadStatus;
  touch1At: string | null;
  touch2At: string | null;
  touch3At: string | null;
  nextFollowupDate: string | null;
  notes: string;
  createdAt: string;
}

export interface UserProfile {
  id: string;
  name: string;
  email: string;
  initials: string;
  role: string;
}
