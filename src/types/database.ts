export type SubscriptionStatus = 'trial' | 'active' | 'past_due' | 'canceled';

export type DbLeadStatus =
  | 'queued'
  | 'connected'
  | 'touch1_sent'
  | 'touch2_sent'
  | 'touch3_sent'
  | 'replied_positive'
  | 'replied_negative'
  | 'booked'
  | 'archived';

export type DbLinkedInStatus = 'not_sent' | 'pending' | 'accepted';
export type DbZohoRegion = 'com' | 'in' | 'eu' | 'com.au' | 'uk' | 'jp';

export interface DbTouchTemplateItem {
  subject: string;
  body: string;
}

export interface DbTouchTemplatesJson {
  touch1?: DbTouchTemplateItem;
  touch2?: DbTouchTemplateItem;
  touch3?: DbTouchTemplateItem;
}

export interface ProfileRow {
  id: string;
  email: string | null;
  full_name: string | null;
  subscription_status: SubscriptionStatus;
  trial_ends_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface ProfileInsert {
  id: string;
  email?: string | null;
  full_name?: string | null;
  subscription_status?: SubscriptionStatus;
  trial_ends_at?: string | null;
  created_at?: string;
  updated_at?: string;
}

export interface ProfileUpdate {
  email?: string | null;
  full_name?: string | null;
  subscription_status?: SubscriptionStatus;
  trial_ends_at?: string | null;
  updated_at?: string;
}

export interface WorkspaceRow {
  id: string;
  user_id: string;
  name: string;
  daily_send_cap: number;
  cadence_t1_t2_days: number;
  cadence_t2_t3_days: number;
  touch_templates: DbTouchTemplatesJson | null;
  zoho_region: DbZohoRegion;
  created_at: string;
  updated_at: string;
}

export interface WorkspaceInsert {
  id?: string;
  user_id: string;
  name: string;
  daily_send_cap?: number;
  cadence_t1_t2_days?: number;
  cadence_t2_t3_days?: number;
  touch_templates?: DbTouchTemplatesJson | null;
  zoho_region?: DbZohoRegion;
  created_at?: string;
  updated_at?: string;
}

export interface WorkspaceUpdate {
  name?: string;
  daily_send_cap?: number;
  cadence_t1_t2_days?: number;
  cadence_t2_t3_days?: number;
  touch_templates?: DbTouchTemplatesJson | null;
  zoho_region?: DbZohoRegion;
  updated_at?: string;
}

export interface CohortRow {
  id: string;
  workspace_id: string;
  user_id: string;
  name: string;
  target_description: string | null;
  created_at: string;
  updated_at: string;
}

export interface CohortInsert {
  id?: string;
  workspace_id: string;
  user_id: string;
  name: string;
  target_description?: string | null;
  created_at?: string;
  updated_at?: string;
}

export interface CohortUpdate {
  workspace_id?: string;
  name?: string;
  target_description?: string | null;
  updated_at?: string;
}

export interface LeadRow {
  id: string;
  workspace_id: string;
  cohort_id: string | null;
  user_id: string;
  full_name: string;
  company: string | null;
  title: string | null;
  email: string | null;
  linkedin_url: string | null;
  linkedin_status: DbLinkedInStatus;
  linkedin_connected_on: string | null;
  signal_note: string | null;
  status: DbLeadStatus;
  touch1_at: string | null;
  touch2_at: string | null;
  touch3_at: string | null;
  next_followup_date: string | null;
  notes: string | null;
  created_at: string;
  updated_at: string;
}

export interface LeadInsert {
  id?: string;
  workspace_id: string;
  cohort_id?: string | null;
  user_id: string;
  full_name: string;
  company?: string | null;
  title?: string | null;
  email?: string | null;
  linkedin_url?: string | null;
  linkedin_status?: DbLinkedInStatus;
  linkedin_connected_on?: string | null;
  signal_note?: string | null;
  status?: DbLeadStatus;
  touch1_at?: string | null;
  touch2_at?: string | null;
  touch3_at?: string | null;
  next_followup_date?: string | null;
  notes?: string | null;
  created_at?: string;
  updated_at?: string;
}

export interface LeadUpdate {
  workspace_id?: string;
  cohort_id?: string | null;
  full_name?: string;
  company?: string | null;
  title?: string | null;
  email?: string | null;
  linkedin_url?: string | null;
  linkedin_status?: DbLinkedInStatus;
  linkedin_connected_on?: string | null;
  signal_note?: string | null;
  status?: DbLeadStatus;
  touch1_at?: string | null;
  touch2_at?: string | null;
  touch3_at?: string | null;
  next_followup_date?: string | null;
  notes?: string | null;
  updated_at?: string;
}

type TableShape<T> = {
  [K in keyof T]: T[K];
};

export interface Database {
  public: {
    Tables: {
      profiles: {
        Row: TableShape<ProfileRow>;
        Insert: TableShape<ProfileInsert>;
        Update: TableShape<ProfileUpdate>;
        Relationships: [];
      };
      workspaces: {
        Row: TableShape<WorkspaceRow>;
        Insert: TableShape<WorkspaceInsert>;
        Update: TableShape<WorkspaceUpdate>;
        Relationships: [];
      };
      cohorts: {
        Row: TableShape<CohortRow>;
        Insert: TableShape<CohortInsert>;
        Update: TableShape<CohortUpdate>;
        Relationships: [
          {
            foreignKeyName: 'cohorts_workspace_id_fkey';
            columns: ['workspace_id'];
            isOneToOne: false;
            referencedRelation: 'workspaces';
            referencedColumns: ['id'];
          },
        ];
      };
      leads: {
        Row: TableShape<LeadRow>;
        Insert: TableShape<LeadInsert>;
        Update: TableShape<LeadUpdate>;
        Relationships: [
          {
            foreignKeyName: 'leads_workspace_id_fkey';
            columns: ['workspace_id'];
            isOneToOne: false;
            referencedRelation: 'workspaces';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'leads_cohort_id_fkey';
            columns: ['cohort_id'];
            isOneToOne: false;
            referencedRelation: 'cohorts';
            referencedColumns: ['id'];
          },
        ];
      };
    };
    Views: Record<string, never>;
    Functions: Record<string, never>;
    Enums: Record<string, never>;
    CompositeTypes: Record<string, never>;
  };
}
